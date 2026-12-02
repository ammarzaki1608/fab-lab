/* incident.js — "You are the engineer on shift": a guided root-cause investigation.
 *
 * Two parts in one file:
 *   - the model (CASES, snapshot, evidence): pure functions over the engine state, no DOM,
 *     so node tests run the same code the page runs and check every clue really appears;
 *   - the guide (FabIncident): a side panel that walks the six questions a yield engineer
 *     asks, opens the tab where the answer lives, and shows the numbers computed live.
 *
 * Each case is a real engine fault injected on a pinned seed after a clean warm-up, so the
 * evidence is reproducible. The fault stays hidden (no banner, no fault list) until the
 * reveal: finding it is the exercise.
 */
(function (root) {
  'use strict';

  const WARMUP = 3000;     // sim minutes of clean running: SPC Phase I is frozen by then
  const AFTER = 1500;      // sim minutes with the fault active before the page "rings"
  const WINDOW = 15;       // lots compared before / after

  // Every claim in a case's text was checked against the engine on its seed:
  // test/incident.test.js re-runs each case and asserts the clues are there.
  const CASES = [
    {
      id: 'overnight-drop', seed: 9, fault: 'etchSeason', answer: 'ETCH-03A',
      title: 'Yield dropped overnight',
      pager: 'Night shift handover: lot yield fell from about 99% to under 90% in the last day. No one has touched a recipe. Find the tool before more lots go through it.',
      options: [
        { tool: 'ETCH-03A', why: 'Right. Three chambers look bad in the split, but only ETCH-03A is alarming in FDC, and its SPC (final gate length) went out of control.' },
        { tool: 'PECVD-02A', why: 'Not this one. PECVD-02A looks bad in the chamber split only because it ran the same lots as ETCH-03A. Its own sensors are quiet.' },
        { tool: 'CMP-01A', why: 'Not this one. CMP-01A shares the same lots as ETCH-03A, so it inherits the bad yield. Its FDC is clean.' },
        { tool: 'FURN-01', why: 'Not this one. Every lot runs through FURN-01, so a furnace problem would hit both halves of the fab equally. The split says only half the lots are bad.' },
      ],
      fix: { label: 'Send the etch chambers for a wet clean (PM)', act: 'pm:ETCH' },
      cause: 'Polymer built up on the walls of etch chamber A. The etch bias grew, gates came out too narrow, and drive current (Idsat) went out of the speed window.',
    },
    {
      id: 'speed-bins', seed: 9, fault: 'furnaceDrift', answer: 'FURN-01',
      title: 'Parts are failing the speed test',
      pager: 'Product engineering is asking why so many dies are failing the drive-current (speed) test this week. Yield is down about 7 points and still falling.',
      options: [
        { tool: 'FURN-01', why: 'Right. Every lot is affected equally, so it is a single-path tool. FDC alarms on FURN-01, and the gate-oxide SPC chart is out of control.' },
        { tool: 'SCAN-02', why: 'Not this one. A focus problem would move the litho CD chart. The chart that moved is gate-oxide thickness, which the furnace owns.' },
        { tool: 'ETCH-03A', why: 'Not this one. Both etch chambers show the same yield, so it is not a chamber problem.' },
        { tool: 'IMP-01', why: 'Not this one. The implanter is quiet in FDC, and its sheet-resistance chart is in control.' },
      ],
      fix: { label: 'Recalibrate the furnace thermocouple', act: 'clear' },
      cause: 'The furnace thermocouple drifted, so the real temperature ran hot. Oxide grew thicker, which raised threshold voltage and cut drive current.',
    },
    {
      id: 'random-kills', seed: 21, fault: 'particles', answer: 'PECVD-02A',
      title: 'Dead dies, but every chart is green',
      pager: 'Yield is down about 2 points. SPC looks normal, but the test floor reports more dies failing as shorts. Something is killing dies without moving any measurement.',
      options: [
        { tool: 'PECVD-02A', why: 'Right. The defect bin leads, the map shows spots, and PECVD-02A is the one tool alarming in FDC. Particles do not move a thickness average, so SPC stays green.' },
        { tool: 'ETCH-03A', why: 'Not this one. ETCH-03A looks bad in the split only because it ran the same lots as PECVD-02A. Its FDC is clean.' },
        { tool: 'CMP-01A', why: 'Not this one. Scratches from CMP are also defects, but they make arcs, and CMP-01A is quiet in FDC.' },
        { tool: 'FURN-01', why: 'Not this one. A furnace problem moves oxide thickness and threshold voltage on every die. Here SPC is in control and the fails are local spots.' },
      ],
      fix: { label: 'Take PECVD-02A down for a chamber clean', act: 'clear' },
      cause: 'Particles flaked off the walls of PECVD chamber A and landed on the wafers. Each particle killed the die it landed on.',
    },
  ];

  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  /** What the engineer knew when the fault started: the comparison baseline. */
  function snapshot(S) {
    const last = S.sorted.slice(-WINDOW);
    const tools = {};
    for (const [k, v] of Object.entries(S.toolStats)) tools[k] = { dies: v.dies, pass: v.pass };
    return { n0: S.sorted.length, t0: S.t, yBefore: mean(last.map(x => x.yield)), tools };
  }

  /** Everything the guide shows, computed from engine state only. */
  function evidence(S, snap, api) {
    const { STEPS, BINS } = api;
    const after = S.sorted.slice(snap.n0);
    const recent = after.slice(-WINDOW);
    // Pareto of fails since the fault, as % of all dies
    const counts = {}; let dies = 0;
    recent.forEach(l => Object.entries(l.bins).forEach(([b, c]) => { dies += c; if (b !== '1') counts[b] = (counts[b] || 0) + c; }));
    const pareto = Object.entries(counts).map(([b, c]) => ({ bin: +b, name: BINS[b].name, pct: 100 * c / (dies || 1) }))
      .sort((a, b) => b.pct - a.pct);
    // SPC out-of-control points since the fault, by step
    const keyStep = Object.fromEntries(STEPS.filter(s => s.param).map(s => [s.param.key, s]));
    const spc = Object.entries(S.spc).map(([k, arr]) => ({
      step: keyStep[k].id, label: keyStep[k].param.label, n: arr.filter(p => p.t >= snap.t0 && p.ooc).length,
    })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
    // FDC alarms since the fault, by tool
    const fdcMap = {};
    Object.values(S.fdc).forEach(arr => arr.forEach(r => { if (r.t >= snap.t0 && r.alarm) fdcMap[r.tool] = (fdcMap[r.tool] || 0) + 1; }));
    const fdc = Object.entries(fdcMap).map(([tool, n]) => ({ tool, n })).sort((a, b) => b.n - a.n);
    // yield by chamber since the fault, multi-chamber steps only
    const chambers = [];
    STEPS.filter(s => s.tools.length > 1).forEach(s => s.tools.forEach(t => {
      const now = S.toolStats[t], was = snap.tools[t] || { dies: 0, pass: 0 };
      const d = now.dies - was.dies, p = now.pass - was.pass;
      if (d > 0) chambers.push({ tool: t, step: s.id, y: 100 * p / d });
    }));
    const ys = chambers.map(c => c.y);
    const spread = ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
    return {
      lots: after.length,
      yBefore: snap.yBefore == null ? null : 100 * snap.yBefore,
      yNow: recent.length ? 100 * mean(recent.map(x => x.yield)) : null,
      pareto, spc, fdc, chambers, chamberSpread: spread,
      // parametric bins (Vt, Idsat, leakage) shift whole wafers; defect bins are local spots
      failKind: pareto.length && [2, 3, 4].includes(pareto[0].bin) ? 'parametric' : pareto.length ? 'defect' : null,
    };
  }

  /** Run a case headless: what a test (or the page) sees when the pager goes off. */
  function stage(createSim, c) {
    const sim = createSim({ seed: c.seed, r2r: true, autoHold: true });
    sim.run(WARMUP);
    const snap = snapshot(sim.state);
    sim.setFault(c.fault, true);
    sim.run(AFTER);
    return { sim, snap };
  }

  const MODEL = { CASES, WARMUP, AFTER, WINDOW, snapshot, evidence, stage };
  if (typeof module !== 'undefined' && module.exports) { module.exports = MODEL; return; }
  root.FabIncidentModel = MODEL;

  // =====================================================================================
  // The guide (browser only)
  // =====================================================================================
  const doc = root.document;
  const $ = s => doc.querySelector(s);
  const fmt = v => v == null ? '—' : v.toFixed(1) + '%';
  let cur = null;           // { c, snap, step, picked, fixed }
  let panel, timer;

  // The six questions, in the order an engineer asks them. Each names the tab that answers it.
  const STEPS_Q = [
    { tab: 'yield', head: 'What changed?', who: 'Yield engineer',
      text: 'Start with the number that paged you. Compare yield now with yield before the problem started.',
      show: e => `<div class="ev-big"><span>Before</span><b>${fmt(e.yBefore)}</b><span>Now</span><b class="bad">${fmt(e.yNow)}</b></div>
        <p>Average of the last ${WINDOW} lots, before and after. ${e.lots} lots have been tested since it started.</p>` },
    { tab: 'yield', head: 'How are the dies failing?', who: 'Yield / product engineer',
      text: 'Read the fail-bin Pareto. The biggest bar is where to work first, and its type narrows the cause: a parametric bin (speed, Vt, leakage) means something drifted; a defect bin means something landed or broke.',
      show: e => `<table class="ev-t">${e.pareto.slice(0, 4).map(p => `<tr><td>Bin ${p.bin}</td><td>${p.name}</td><td>${p.pct.toFixed(1)}% of dies</td></tr>`).join('')}</table>
        <p>Top bin is <b>${e.failKind === 'parametric' ? 'parametric — a drift' : 'a defect — a local event'}</b>.</p>` },
    { tab: 'yield', head: 'Where on the wafer?', who: 'Yield engineer',
      text: 'Open a recent lot in the wafer map. Are the fails spread over the whole wafer, or grouped in spots, rings or arcs?',
      show: e => `<p>${e.failKind === 'parametric'
        ? 'With a parametric top bin, expect fails spread across the wafer: every die moved a little, and the ones near the limit fell out. Switch the map to <b>Idsat</b> or <b>Vt</b> to see the shift itself.'
        : 'With a defect top bin, expect fails in spots or clusters with clean dies around them. Leave <b>overlay defects</b> on to see what landed where.'}</p>` },
    { tab: 'spc', head: 'Which measurement moved?', who: 'Process engineer',
      text: 'Check the SPC charts. A chart out of control points at the step that owns that measurement. No chart moving is also a clue.',
      show: e => e.spc.length
        ? `<table class="ev-t">${e.spc.slice(0, 4).map(s => `<tr><td>${s.step}</td><td>${s.label}</td><td>${s.n} out-of-control points</td></tr>`).join('')}</table>
          <p>Counted since yield started dropping. ${e.spc.length > 1 ? 'A chart with one or two points is more likely noise than the one with many.' : ''}</p>`
        : '<p><b>No SPC chart has gone out of control since yield started dropping.</b> Whatever is killing dies is not moving any measured average.</p><p>If a chart shows an older out-of-control point, check its date: about 1 point in 370 falls outside 3σ by chance, so a single old point is normal noise.</p>' },
    { tab: 'chambers', head: 'Which tool ran the bad lots?', who: 'Yield engineer',
      text: 'Split yield by chamber. If one chamber is worse than its twin, the problem is in that half of the fab. Careful: lots that run chamber A at one step often run chamber A at the next steps too, so more than one tool can look guilty.',
      show: e => e.chamberSpread > 2
        ? `<table class="ev-t">${e.chambers.slice().sort((a, b) => a.y - b.y).map(c => `<tr class="${c.y < 95 ? 'bad' : ''}"><td>${c.tool}</td><td>${c.step}</td><td>${c.y.toFixed(1)}% yield</td></tr>`).join('')}</table>
          <p>The split narrows it to the low tools, but they ran the same lots. You need a second, independent signal.</p>`
        : `<p><b>No chamber split:</b> twins are within ${e.chamberSpread.toFixed(1)} points of each other. Every lot is hurt equally, so look at tools that every lot passes through.</p>` },
    { tab: 'step', head: 'What do the machines say?', who: 'Equipment engineer',
      text: 'FDC watches each tool\'s sensors on every run. A tool that is alarming while the yield drops is your strongest suspect. Click a step in the flow diagram to see its sensor traces.',
      show: e => e.fdc.length
        ? `<table class="ev-t">${e.fdc.slice(0, 4).map(f => `<tr><td>${f.tool}</td><td>${f.n} FDC alarms</td></tr>`).join('')}</table>`
        : '<p>No FDC alarms since the problem started.</p>' },
  ];

  function el(tag, cls, html) { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build() {
    panel = el('aside', 'incident', '');
    panel.setAttribute('aria-label', 'Guided incident');
    doc.body.appendChild(panel);
  }

  function chooser() {
    const ui = root.FabUI;
    panel.innerHTML = '';
    panel.appendChild(el('div', 'inc-h', `<span class="inc-tag">GUIDED INCIDENT</span><button class="inc-x" title="Close the guide">✕</button>`));
    panel.appendChild(el('h2', null, 'You are the engineer on shift'));
    panel.appendChild(el('p', 'inc-lead', 'Something went wrong in the fab. Pick a case: the simulator runs it, hides the cause, and walks you through the questions a real yield engineer asks, one tab at a time.'));
    CASES.forEach((c, i) => {
      const b = el('button', 'inc-case', `<b>Case ${i + 1}: ${c.title}</b><span>${c.pager}</span>`);
      b.onclick = () => start(c.id);
      panel.appendChild(b);
    });
    panel.querySelector('.inc-x').onclick = close;
    doc.body.classList.add('incident-open');
    ui && ui.relayout && ui.relayout();
  }

  function start(id) {
    const ui = root.FabUI, c = CASES.find(x => x.id === id);
    panel.innerHTML = '<p class="inc-lead">Running the fab for two simulated days…</p>';
    doc.body.classList.add('incident-open', 'blind');
    setTimeout(() => {   // let the message paint before the synchronous run
      ui.reset(c.seed);
      const sim = ui.sim();
      ui.fastForward(WARMUP);
      const snap = snapshot(sim.state);
      sim.setFault(c.fault, true);
      ui.fastForward(AFTER);
      ui.pause();
      cur = { c, snap, step: 0, picked: null, fixed: false };
      goStep(0);
      clearInterval(timer); timer = setInterval(() => { if (cur) refresh(); }, 800);
    }, 30);
  }

  function goStep(i) {
    cur.step = i;
    const q = STEPS_Q[i];
    if (q) root.FabUI.showTab(q.tab);
    render();
  }

  function render() {
    const ui = root.FabUI, c = cur.c, n = STEPS_Q.length;
    panel.innerHTML = '';
    panel.appendChild(el('div', 'inc-h', `<span class="inc-tag">CASE · ${c.title}</span><button class="inc-x" title="Close the guide">✕</button>`));
    const prog = el('div', 'inc-prog');
    for (let i = 0; i <= n; i++) {
      const d = el('button', 'inc-dot' + (i === cur.step ? ' on' : '') + (i < cur.step ? ' past' : ''));
      d.title = i < n ? STEPS_Q[i].head : 'Make the call';
      d.onclick = () => goStep(i);
      prog.appendChild(d);
    }
    panel.appendChild(prog);
    if (cur.step === 0) panel.appendChild(el('div', 'inc-pager', `<b>📟 Page received</b><span>${c.pager}</span>`));

    if (cur.step < n) {
      const q = STEPS_Q[cur.step];
      panel.appendChild(el('div', 'inc-q', `<span class="inc-n">Question ${cur.step + 1} of ${n}</span><h2>${q.head}</h2><span class="inc-who">The ${q.who.toLowerCase()}'s question</span>`));
      panel.appendChild(el('p', 'inc-lead', q.text));
      panel.appendChild(el('div', 'inc-where', `Look at: <b>${tabName(q.tab)}</b> tab (opened for you)`));
      const ev = el('div', 'inc-ev'); ev.dataset.live = '1'; panel.appendChild(ev);
      refresh();
    } else decide();

    const nav = el('div', 'inc-nav');
    const back = el('button', null, '← Back'); back.disabled = cur.step === 0; back.onclick = () => goStep(cur.step - 1);
    nav.appendChild(back);
    if (cur.step < n) { const nx = el('button', 'primary', cur.step === n - 1 ? 'Make the call →' : 'Next question →'); nx.onclick = () => goStep(cur.step + 1); nav.appendChild(nx); }
    else { const again = el('button', null, 'Try another case'); again.onclick = chooser; nav.appendChild(again); }
    panel.appendChild(nav);
    panel.querySelector('.inc-x').onclick = close;
    ui.relayout && ui.relayout();
  }

  function decide() {
    const c = cur.c;
    panel.appendChild(el('div', 'inc-q', `<span class="inc-n">Your call</span><h2>Which tool caused it?</h2><span class="inc-who">The decision the shift lead signs</span>`));
    panel.appendChild(el('p', 'inc-lead', 'Pick one. In a real fab this decision stops a tool, so you want two independent signals pointing at it, not one.'));
    const opts = el('div', 'inc-opts');
    c.options.forEach(o => {
      const b = el('button', 'inc-opt' + (cur.picked === o.tool ? (o.tool === c.answer ? ' right' : ' wrong') : ''), o.tool);
      b.onclick = () => { cur.picked = o.tool; render(); };
      opts.appendChild(b);
    });
    panel.appendChild(opts);
    if (!cur.picked) return;
    const o = c.options.find(x => x.tool === cur.picked);
    panel.appendChild(el('p', 'inc-why ' + (o.tool === c.answer ? 'right' : 'wrong'), o.why));
    if (o.tool !== c.answer) return;
    const r = el('div', 'inc-reveal');
    r.innerHTML = `<h3>What actually happened</h3><p>${c.cause}</p>
      <h3>What you would do next in a real fab</h3>
      <ol>
        <li><b>Contain:</b> put the tool on hold and hold the lots it ran since the problem began.</li>
        <li><b>Fix:</b> hand the tool to the equipment engineer for repair or maintenance.</li>
        <li><b>Qualify:</b> run test wafers and check they match the twin tool before releasing it.</li>
        <li><b>Disposition:</b> decide lot by lot whether held wafers ship, get re-tested or are scrapped.</li>
        <li><b>Prevent:</b> write up the root cause (an 8D or similar) and tighten the FDC limit that caught it.</li>
      </ol>`;
    const fx = el('button', 'primary', cur.fixed ? '✓ Fixed — watch the yield come back' : c.fix.label);
    fx.disabled = cur.fixed;
    fx.onclick = () => {
      const ui = root.FabUI, sim = ui.sim();
      if (c.fix.act.startsWith('pm:')) sim.pm(c.fix.act.slice(3)); else sim.setFault(c.fault, false);
      cur.fixed = true; cur.snap = snapshot(sim.state);
      doc.body.classList.remove('blind');
      ui.showTab('yield'); ui.play(3);
      render();
    };
    r.appendChild(fx);
    if (cur.fixed) r.appendChild(el('p', 'inc-live', '')).dataset.recovery = '1';
    panel.appendChild(r);
    refresh();
  }

  function refresh() {
    const api = root.FabSim, ui = root.FabUI;
    if (!cur || !panel) return;
    const e = evidence(ui.sim().state, cur.snap, api);
    const box = panel.querySelector('.inc-ev[data-live]');
    if (box && STEPS_Q[cur.step]) box.innerHTML = STEPS_Q[cur.step].show(e);
    const rec = panel.querySelector('[data-recovery]');
    if (rec) rec.innerHTML = e.yNow == null
      ? 'Waiting for the first lots made after the fix to reach wafer sort (about 7 simulated hours)…'
      : `Lots tested since the fix: ${e.lots}. Their average yield: <b>${fmt(e.yNow)}</b>. Lots that already ran the bad tool still come out first, so the number climbs over the next day.`;
  }

  function tabName(t) { const b = doc.querySelector(`#tabs button[data-tab="${t}"]`); return b ? b.textContent : t; }

  function close() {
    cur = null; clearInterval(timer);
    panel.innerHTML = '';
    doc.body.classList.remove('incident-open', 'blind');
    root.FabUI && root.FabUI.relayout && root.FabUI.relayout();
  }

  // ---- first visit: a three-way door instead of a wall of numbers ----
  function welcome() {
    const w = el('div', 'welcome');
    w.innerHTML = `<div class="welcome-card" role="dialog" aria-labelledby="wTitle">
      <h2 id="wTitle">FabSim: a small chip factory that runs in your browser</h2>
      <p>Lots of 25 wafers move through ten process steps. Sensors, measurements and test results stream out of every step, the same kinds of data a real fab runs on. What do you want to do?</p>
      <div class="welcome-opts">
        <button class="w-opt primary" data-w="incident"><b>🎯 Solve an incident</b><span>Yield dropped. Find the broken tool, step by step. About 5 minutes.</span></button>
        <button class="w-opt" data-w="sandbox"><b>🧪 Explore freely</b><span>Watch the fab run, inject faults, open every chart.</span></button>
        <a class="w-opt" data-w="course" href="../index.html"><b>📘 Learn the basics first</b><span>The course explains each step and system in short lessons.</span></a>
      </div>
      <label class="muted w-skip"><input type="checkbox" id="wSkip"> Don't show this again</label>
    </div>`;
    doc.body.appendChild(w);
    const done = () => { try { if ($('#wSkip').checked) root.localStorage.setItem('fabsim.welcome', 'off'); } catch (_) { /* storage blocked */ } w.remove(); };
    w.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', ev => {
      const k = b.dataset.w; if (k === 'course') { done(); return; }
      ev.preventDefault(); done(); if (k === 'incident') chooser();
    }));
  }

  root.FabIncident = { open: chooser, start, close, welcome, _build: build };
  if (doc) {
    build();
    const q = new URLSearchParams(root.location.search);
    let off = false; try { off = root.localStorage.getItem('fabsim.welcome') === 'off'; } catch (_) { off = false; }
    if (q.has('incident')) {
      const id = q.get('incident');
      if (CASES.some(c => c.id === id)) start(id); else chooser();
    } else if (![...q.keys()].length && !root.location.hash && !off) welcome();
  }
})(typeof window !== 'undefined' ? window : globalThis);
