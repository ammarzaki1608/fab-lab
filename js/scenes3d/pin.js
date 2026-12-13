/* scenes3d/pin.js — one tester channel wired to one chip pin, with a scope that shows
 * what the channel forces and measures.
 *
 * Left: the channel card (driver, comparator, PMU, relays) and a device power supply.
 * Right: the die, its pad, and the pad's two ESD diodes to the VDD and VSS rails.
 * Above: a scope screen, redrawn on a canvas, for each kind of test: continuity, its open
 * and short failures, DC (leakage and supply current), functional drive and compare, and an
 * AC strobe search. The levels and limits are the lab's, chosen to look like a typical
 * 1.8 V I/O; real values come from each product's datasheet.
 */
(function (root) {
  'use strict';

  const LIM = {
    cont: { force: -100, lo: -0.9, hi: -0.3, good: -0.62, open: -1.5, short: -0.02 },   // µA, V
    leak: { force: 1.8, limit: 1.0, read: 0.03 },                                        // V, µA
    idd: { limit: 5.0, read: 2.4 },                                                      // mA
    lvl: { VIL: 0, VIH: 1.8, VOL: 0.4, VOH: 1.4 },                                       // V
    ac: { period: 10, strobe: 7, step: 0.5, tpd: 3.1, spec: 5.0 },                       // ns
  };
  const VECTORS = ['1', '0', '1', '1', '0', '0', '1', '0'];
  const EXPECT = ['H', 'L', 'H', 'H', 'L', 'L', 'H', 'L'];
  // AC strobe search: move the strobe earlier in steps until the compare fails
  const strobes = [];
  for (let s = LIM.ac.strobe; s >= 0; s -= LIM.ac.step) strobes.push(+s.toFixed(2));
  const failAt = strobes.find(s => s < LIM.ac.tpd);
  const lastPass = strobes[strobes.indexOf(failAt) - 1];

  const inWin = v => v >= LIM.cont.lo && v <= LIM.cont.hi;
  const STAGES = [
    { id: 'CHANNEL', short: 'Channel', title: 'One tester channel for one chip pin',
      view: { target: [-1, 3.4, 0], dist: 25 },
      text: 'Every signal pin on the chip gets its own channel in the tester: a driver that puts a high or low voltage on the pin, a comparator that checks what the pin is doing, and a PMU that can force a voltage or a current and measure the other. Relays pick which one is connected. Power pins get a device power supply instead.' },
    { id: 'CONT', short: 'Continuity', title: 'Continuity: is the needle on the pad?', dur: 3200,
      view: { target: [-0.5, 3.2, 0], dist: 22 },
      text: `With the supplies held at 0 V, the PMU pulls ${-LIM.cont.force} µA out of the pin. The current can only come from ground, up through the pad's ESD diode, so the pin sits one diode drop below ground: about ${LIM.cont.good} V. Inside the window (${LIM.cont.lo} to ${LIM.cont.hi} V), the needle is on the pad. It takes milliseconds and runs first.` },
    { id: 'FAILS', short: 'Open, short', title: 'An open and a short look different', dur: 4400,
      view: { target: [-0.5, 3.2, 0], dist: 22 },
      text: `If the needle misses the pad (an open), no current can flow, so the PMU drives until it hits its voltage clamp, ${LIM.cont.open} V. If the pin is shorted to ground, the reading is about 0 V. Both are outside the window, both fail continuity, and no other test is run on that pin.` },
    { id: 'DC', short: 'DC', title: 'DC tests: leakage and supply current', dur: 3200,
      view: { target: [-1, 3.4, 0], dist: 23 },
      text: `Now the PMU forces ${LIM.leak.force} V on the pin and measures the current that leaks in: ${LIM.leak.read} µA against a ${LIM.leak.limit} µA limit. The device power supply powers VDD and measures the supply current with the chip sitting still (IDDQ): ${LIM.idd.read} mA, under ${LIM.idd.limit} mA. A defect that bridges two nodes makes these jump.` },
    { id: 'DRIVE', short: 'Drive', title: 'Functional: the driver plays the vectors', dur: 3800,
      view: { target: [-1.5, 4.0, 0], dist: 20 },
      text: `For functional tests the driver is connected. Each vector is one clock cycle: a 1 drives the pin to VIH (${LIM.lvl.VIH} V), a 0 drives VIL (${LIM.lvl.VIL} V), at the moment the timing set says. A test pattern is thousands or millions of these rows across every pin at once.` },
    { id: 'COMPARE', short: 'Compare', title: 'Functional: compare at the strobe', dur: 3800,
      view: { target: [-1.5, 4.0, 0], dist: 20 },
      text: `When the pin is an output, the chip drives it and the comparator judges it. At the strobe time in each cycle it checks: H means above VOH (${LIM.lvl.VOH} V), L means below VOL (${LIM.lvl.VOL} V). All eight match here. One wrong bit fails the test, and the tester logs the cycle and the pin.` },
    { id: 'AC', short: 'AC timing', title: 'AC: how fast does the output switch?', dur: 4600,
      view: { target: [-1.5, 4.0, 0], dist: 20 },
      text: `To measure delay, the tester moves the strobe earlier, ${LIM.ac.step} ns at a time, until the compare fails. It passes at ${lastPass} ns and fails at ${failAt} ns, so the output switches about ${LIM.ac.tpd} ns after the clock, inside the ${LIM.ac.spec} ns spec. That search is characterisation; production just checks once at the spec time.` },
  ];
  const LESSONS = { 'ate-basics': 'CHANNEL', 'test-types': 'CONT' };

  const DATA = { id: 'pin', title: 'One tester pin', stages: STAGES, lessons: LESSONS, LIM, VECTORS, EXPECT, strobes, failAt, lastPass, inWin,
    playLabel: '▶ Play', camera: { home: [5, 9, 18], target: [-1, 3.2, 0], fit: 1.5 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, seg, I, css } = K;
    const items = [];
    const metal = (color, rough = 0.4) => new T.MeshStandardMaterial({ color, metalness: 0.55, roughness: rough });
    const prism = (r, h, color) => {                  // a triangle: driver / comparator symbol
      const g = new T.CylinderGeometry(r, r, h, 3); g.rotateZ(-Math.PI / 2); g.rotateX(Math.PI / 2);
      return new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: 0.4 }));
    };

    // ---------------------------------------------------------------- tester channel card
    block('card', [-10, -3.2], [0, 0.25], [-2, 2], 0x2f6d4a);
    block('cardLabel', [-10, -3.2], [0.25, 0.27], [1.5, 2], 0x24563a, { edges: false });
    const drv = prism(0.55, 0.5, 0x4a78c2); drv.position.set(-7.6, 0.6, -1); scene.add(drv);
    const cmp = prism(0.55, 0.5, 0x9b7bd4); cmp.position.set(-7.6, 0.6, 0.15); cmp.rotation.y = Math.PI; scene.add(cmp);
    const pmu = block('pmu', [-8.4, -6.8], [0.25, 1.0], [0.9, 1.7], 0xe0b44c, { metal: 0.2 });
    const relays = [-1, 0.15, 1.3].map(z => {
      const r = block('relay', [-5.6, -4.8], [0.25, 0.35], [z - 0.08, z + 0.08], 0x9aa5b1, { edges: false });
      return r;
    });
    [-1, 0.15, 1.3].forEach(z => block('tr', [-7.0, -5.6], [0.25, 0.3], [z - 0.05, z + 0.05], 0xd6b25c, { edges: false }));
    block('bus', [-4.85, -4.75], [0.25, 0.3], [-1.05, 1.35], 0xd6b25c, { edges: false });
    block('trace', [-4.8, -3.2], [0.25, 0.3], [0.1, 0.2], 0xd6b25c, { edges: false });
    // probe arm and needle
    block('arm', [-3.2, 1.6], [1.9, 2.05], [0.05, 0.25], 0x8a939d, { metal: 0.6 });
    block('riser', [-3.3, -3.1], [0.25, 2.05], [0.05, 0.25], 0x8a939d, { metal: 0.6 });
    const needle = new T.Group(); scene.add(needle);
    const nd = new T.Mesh(new T.CylinderGeometry(0.03, 0.06, 1.6, 12), metal(0xd7dce1, 0.2));
    nd.position.set(0, 0.8, 0); needle.add(nd); needle.position.set(1.7, 0.42, 0.15);
    needle.rotation.z = 0.25;

    // ---------------------------------------------------------------- device power supply
    block('dps', [-10, -7.6], [0, 1.6], [-4.6, -3.0], 0x3d4a57);
    block('dpsLine', [-7.6, 3.2], [0.9, 1.0], [-3.85, -3.75], 0xe5484d, { edges: false });
    block('dpsDrop', [3.1, 3.2], [0.42, 1.0], [-3.85, -3.75], 0xe5484d, { edges: false });

    // ---------------------------------------------------------------- the die: pad, diodes, rails
    block('die', [0.8, 9], [0, 0.4], [-4.3, 3.0], 0x55606c, { metal: 0.4, rough: 0.45 });
    const pad = block('pad', [1.3, 2.1], [0.4, 0.45], [-0.25, 0.55], 0xe3b341, { edges: false, metal: 0.8 });
    block('vddPad', [2.8, 3.6], [0.4, 0.45], [-4.1, -3.5], 0xe3b341, { edges: false, metal: 0.8 });
    block('vddRail', [2.4, 8.6], [0.4, 0.46], [-1.75, -1.6], 0xe5484d, { edges: false });
    block('vddRailUp', [3.15, 3.25], [0.4, 0.46], [-3.5, -1.6], 0xe5484d, { edges: false });
    block('vssRail', [2.4, 8.6], [0.4, 0.46], [2.05, 2.2], 0x4a78c2, { edges: false });
    block('padLine', [2.1, 4.6], [0.4, 0.46], [0.1, 0.2], 0xd6b25c, { edges: false });
    const dUp = prism(0.32, 0.25, 0xe5484d); dUp.rotation.y = Math.PI / 2; dUp.position.set(3.2, 0.55, -0.75); scene.add(dUp);
    const dDn = prism(0.32, 0.25, 0x4a78c2); dDn.rotation.y = Math.PI / 2; dDn.position.set(3.2, 0.55, 1.05); scene.add(dDn);
    block('dl1', [3.15, 3.25], [0.4, 0.46], [-1.6, 0.15], 0xd6b25c, { edges: false });
    block('dl2', [3.15, 3.25], [0.4, 0.46], [0.15, 2.05], 0xd6b25c, { edges: false });
    block('buffer', [4.6, 6.2], [0.4, 0.9], [-0.4, 0.7], 0x7d6aa8);
    block('core', [6.6, 8.6], [0.4, 0.8], [-1.3, 1.6], 0x4a78c2, { rough: 0.5 });
    const shortBar = block('short', [1.95, 2.55], [0.45, 0.5], [0.45, 2.1], 0xe5484d, { edges: false });

    // ---------------------------------------------------------------- current flow (dots along a path)
    const PATH = [[3.2, 0.5, 2.15], [3.2, 0.5, 1.05], [3.2, 0.5, 0.15], [2.1, 0.5, 0.15], [1.7, 0.5, 0.15], [1.7, 1.95, 0.15], [-3.2, 1.95, 0.15], [-3.2, 0.3, 0.15], [-6.8, 0.3, 1.3]]
      .map(p => new T.Vector3(...p));
    const segLen = PATH.slice(1).map((p, i) => p.distanceTo(PATH[i])), total = segLen.reduce((a, b) => a + b, 0);
    const along = u => { let d = u * total; for (let i = 0; i < segLen.length; i++) { if (d <= segLen[i]) return PATH[i].clone().lerp(PATH[i + 1], d / segLen[i]); d -= segLen[i]; } return PATH[PATH.length - 1].clone(); };
    const NDOT = 26;
    const dots = new T.InstancedMesh(new T.SphereGeometry(0.09, 10, 8), new T.MeshBasicMaterial({ color: 0x22c3ae }), NDOT); scene.add(dots);
    const dummy = new T.Object3D();

    // ---------------------------------------------------------------- the scope screen
    const CW = 1024, CH = 440;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const g2 = cv.getContext('2d');
    const tex = new T.CanvasTexture(cv);
    const screen = new T.Mesh(new T.PlaneGeometry(11, 11 * CH / CW), new T.MeshBasicMaterial({ map: tex }));
    screen.position.set(-2.5, 5.4, -2.6); scene.add(screen);
    block('bezel', [-8.15, 3.15], [2.95, 7.85], [-2.75, -2.65], 0x18222b);
    const C = { bg: '#0f1a22', grid: '#1f2f3a', ink: '#e8f1f5', mute: '#8aa0ad', ok: '#2fbf71', bad: '#ff5a5f', drv: '#6ea8ff', out: '#c9a7ff', lim: '#e0b44c' };
    const font = (px, w = 600) => `${w} ${px}px ui-sans-serif, system-ui, Arial`;

    function meter(y, name, value, unit, lo, hi, scaleLo, scaleHi, show) {
      const x0 = 300, x1 = CW - 40, X = v => x0 + (v - scaleLo) / (scaleHi - scaleLo) * (x1 - x0);
      g2.fillStyle = C.ink; g2.font = font(36, 650); g2.textAlign = 'left'; g2.fillText(name, 30, y + 12);
      g2.fillStyle = C.grid; g2.fillRect(x0, y - 18, x1 - x0, 36);
      g2.fillStyle = 'rgba(47,191,113,.32)'; g2.fillRect(X(lo), y - 18, X(hi) - X(lo), 36);
      g2.fillStyle = C.mute; g2.font = font(26, 550); g2.textAlign = 'center';
      g2.fillText(`${lo}`, X(lo), y + 50); g2.fillText(`${hi}`, X(hi), y + 50);
      if (!show) return;
      const ok = value >= lo && value <= hi;
      g2.fillStyle = ok ? C.ok : C.bad; g2.beginPath(); g2.arc(X(Math.max(scaleLo, Math.min(scaleHi, value))), y, 17, 0, 7); g2.fill();
      g2.font = font(40, 750); g2.textAlign = 'right'; g2.fillText(`${value} ${unit}  ${ok ? 'PASS' : 'FAIL'}`, x1, y - 32);
    }
    function wave(kind, k, strobeAt) {
      const x0 = 120, x1 = CW - 40, yTop = 90, yBot = 330, cyc = (x1 - x0) / VECTORS.length;
      const V = v => yBot - (v / 1.8) * (yBot - yTop);
      g2.strokeStyle = C.grid; g2.lineWidth = 2;
      for (let i = 0; i <= VECTORS.length; i++) { g2.beginPath(); g2.moveTo(x0 + i * cyc, yTop - 20); g2.lineTo(x0 + i * cyc, yBot + 10); g2.stroke(); }
      const lines = kind === 'drive' ? [['VIH', LIM.lvl.VIH], ['VIL', LIM.lvl.VIL]] : [['VOH', LIM.lvl.VOH], ['VOL', LIM.lvl.VOL]];
      g2.setLineDash([10, 8]); g2.strokeStyle = C.lim; g2.fillStyle = C.lim; g2.font = font(28, 650); g2.textAlign = 'right';
      lines.forEach(([n, v]) => { g2.beginPath(); g2.moveTo(x0, V(v)); g2.lineTo(x1, V(v)); g2.stroke(); g2.fillText(n, x0 - 12, V(v) + 7); });
      g2.setLineDash([]);
      g2.font = font(34, 750); g2.textAlign = 'center';
      const n = Math.min(VECTORS.length, Math.floor(k * VECTORS.length + 1e-6));
      // the waveform, drawn up to cycle n (output edges are late by tpd, rising slowly)
      g2.strokeStyle = kind === 'drive' ? C.drv : C.out; g2.lineWidth = 5; g2.beginPath();
      let prev = kind === 'drive' ? 0 : 0;
      for (let i = 0; i < n; i++) {
        const bitv = (kind === 'drive' ? VECTORS[i] === '1' : EXPECT[i] === 'H') ? 1.8 : 0;
        const xs = x0 + i * cyc;
        if (i === 0) g2.moveTo(xs, V(prev));
        if (kind === 'drive') { const xe = xs + cyc * 0.1; g2.lineTo(xe, V(prev)); g2.lineTo(xe, V(bitv)); }
        else { const xa = xs + cyc * (LIM.ac.tpd - 1.2) / LIM.ac.period, xb = xs + cyc * (LIM.ac.tpd + 0.8) / LIM.ac.period; g2.lineTo(xa, V(prev)); g2.lineTo(xb, V(bitv)); }
        g2.lineTo(xs + cyc, V(bitv)); prev = bitv;
      }
      g2.stroke();
      for (let i = 0; i < VECTORS.length; i++) {
        const xs = x0 + i * cyc;
        g2.fillStyle = i < n ? C.ink : C.mute;
        g2.fillText(kind === 'drive' ? VECTORS[i] : EXPECT[i], xs + cyc / 2, 50);
        if (kind !== 'drive' && i < n) {
          const sx = xs + cyc * (strobeAt != null ? strobeAt : LIM.ac.strobe) / LIM.ac.period;
          const pass = strobeAt == null || strobeAt >= LIM.ac.tpd || EXPECT[i] === (i ? EXPECT[i - 1] : 'L');
          g2.strokeStyle = pass ? C.ok : C.bad; g2.lineWidth = 3; g2.beginPath(); g2.moveTo(sx, yTop - 14); g2.lineTo(sx, yBot + 6); g2.stroke();
          g2.fillStyle = pass ? C.ok : C.bad; g2.beginPath(); g2.arc(sx, yBot + 24, 9, 0, 7); g2.fill();
        }
      }
      g2.fillStyle = C.mute; g2.font = font(26, 550); g2.textAlign = 'left';
      g2.fillText(kind === 'drive' ? 'vector:' : 'expect:', 16, 50);
    }

    let lastKey = '';
    function drawScope(s, p) {
      const key = s + ':' + (Math.round(p * 60));
      if (key === lastKey) return; lastKey = key;
      g2.fillStyle = C.bg; g2.fillRect(0, 0, CW, CH);
      g2.fillStyle = C.ink; g2.font = font(38, 750); g2.textAlign = 'left';
      const L = LIM.cont;
      if (s === I('CHANNEL')) {
        g2.fillText('Channel 37 → pin A5', 40, 60);
        g2.font = font(34, 550); g2.fillStyle = C.mute;
        ['Driver: VIH / VIL at a set time', 'Comparator: VOH / VOL at the strobe', 'PMU: force V, measure I (or the reverse)', 'Device power supply: VDD and IDD'].forEach((t, i) => g2.fillText(t, 40, 140 + i * 72));
      } else if (s === I('CONT')) {
        g2.fillText(`Continuity · force ${L.force} µA · measure V`, 40, 60);
        meter(250, 'Pin A5', L.good, 'V', L.lo, L.hi, -2, 0.2, p > 0.45);
      } else if (s === I('FAILS')) {
        g2.fillText(`Continuity · force ${L.force} µA · measure V`, 40, 60);
        meter(190, 'Open', L.open, 'V', L.lo, L.hi, -2, 0.2, p > 0.25);
        meter(350, 'Short', L.short, 'V', L.lo, L.hi, -2, 0.2, p > 0.75);
      } else if (s === I('DC')) {
        g2.fillText('DC · leakage and supply current', 40, 60);
        meter(190, 'IIH', LIM.leak.read, 'µA', -LIM.leak.limit, LIM.leak.limit, -1.5, 1.5, p > 0.3);
        meter(350, 'IDDQ', LIM.idd.read, 'mA', 0, LIM.idd.limit, 0, 7, p > 0.65);
      } else if (s === I('DRIVE')) {
        wave('drive', seg(p, 0.05, 0.95));
      } else if (s === I('COMPARE')) {
        wave('compare', seg(p, 0.05, 0.95));
      } else if (s >= I('AC')) {
        const k = s > I('AC') ? strobes.length : Math.floor(seg(p, 0.05, 0.9) * (strobes.indexOf(failAt) + 1)) + 1;
        const st = strobes[Math.min(strobes.indexOf(failAt), k - 1)];
        wave('compare', 1, st);
        g2.fillStyle = st < LIM.ac.tpd ? C.bad : C.ok; g2.font = font(34, 750); g2.textAlign = 'right';
        g2.fillText(`strobe at ${st} ns · ${st < LIM.ac.tpd ? 'FAIL → delay ≈ ' + LIM.ac.tpd + ' ns' : 'pass'}`, CW - 40, CH - 30);
      }
      tex.needsUpdate = true;
    }

    items.push({ update(s, p, t) {
      // relays: which instrument is on the pin
      const on = s === I('CONT') || s === I('FAILS') || s === I('DC') ? 2 : s === I('DRIVE') ? 0 : s >= I('COMPARE') ? 1 : -1;
      relays.forEach((r, i) => { r.rotation.y = i === on ? 0 : 0.5; r.material.color.set(i === on ? 0x2fbf71 : 0x9aa5b1); });
      [drv, cmp, pmu].forEach((m, i) => m.material.emissive.setRGB(i === on ? 0.25 : 0, i === on ? 0.22 : 0, 0));
      // needle lifts for the open; short appears for the short
      const open = s === I('FAILS') && p < 0.5;
      needle.position.y = open ? 0.42 + 0.35 * seg(p, 0, 0.12) : 0.42;
      shortBar.visible = s === I('FAILS') && p >= 0.5;
      // current dots: continuity only, and not through an open
      const flowing = (s === I('CONT') && p > 0.15) || (s === I('FAILS') && !open);
      dots.visible = flowing;
      if (flowing) {
        for (let i = 0; i < NDOT; i++) {
          const u = ((t / 4200) + i / NDOT) % 1;
          dummy.position.copy(along(u)); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix);
        }
        dots.instanceMatrix.needsUpdate = true;
      }
      dDn.material.emissive.setRGB(flowing ? 0.3 : 0, flowing ? 0.3 : 0, flowing ? 0.5 : 0);
      drawScope(s, p);
    } });

    const labels = [
      ['Tester channel card', [-6.6, 0.6, 2.4], I('CHANNEL'), I('CHANNEL')],
      ['Driver', [-7.6, 2.5, -1], I('CHANNEL'), I('DRIVE')],
      ['Comparator', [-6.6, 1.6, 0.15], I('CHANNEL'), I('CHANNEL')],
      ['PMU', [-8.9, 0.9, 1.3], I('CHANNEL'), I('DC')],
      ['Relays', [-5.2, 0.9, -1.6], I('CHANNEL'), I('CHANNEL')],
      ['Device power supply', [-10.6, 0.3, -3.8], I('CHANNEL'), I('CHANNEL')],
      ['Probe needle', [1.0, 2.6, 0.2], I('CHANNEL'), I('CHANNEL')],
      ['Pad (pin A5)', [1.7, 0.9, 0.9], I('CHANNEL'), I('CONT')],
      ['ESD diode to VDD', [4.4, 0.9, -0.9], I('CHANNEL'), I('CHANNEL')],
      ['ESD diode to VSS', [4.4, 0.9, 1.25], I('CHANNEL'), I('CONT')],
      ['VDD rail (held at 0 V)', [6.5, 0.8, -1.95], I('CONT'), I('CONT')],
      ['Current comes up from ground', [5.4, 0.8, 2.7], I('CONT'), I('CONT')],
      ['Needle lifted: open', [1.7, 2.9, 0.2], I('FAILS'), I('FAILS'), () => needle.position.y > 0.5],
      ['Shorted to ground', [2.3, 0.9, 2.5], I('FAILS'), I('FAILS'), () => shortBar.visible],
      ['Input / output buffer', [5.4, 1.3, 0.2], I('DRIVE'), I('COMPARE')],
    ];
    void css;
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
