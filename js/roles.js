/* roles.js — who does what in a semiconductor company: a map of engineering roles.
 *
 * Two views of the same list. "Along a product's life" puts the design, product, test and
 * quality roles on the six phases a chip goes through. "Across the industry" groups every
 * role by where it works: design, wafer fab, product and test, assembly, quality, and the
 * roles that span the factory. Tap a role for what it does, the other titles it goes by,
 * and the lesson that teaches its side of the work.
 *
 * Titles differ between companies, so `aka` lists the common alternatives. The data is
 * exported under node so the tests can check every lesson link and phase.
 */
(function (root) {
  'use strict';

  const PHASES = [
    { id: 'design', name: 'Design', sub: 'RTL, verification, DFT' },
    { id: 'bringup', name: 'Bring-up', sub: 'first silicon' },
    { id: 'char', name: 'Characterise', sub: 'shmoo, corners, limits' },
    { id: 'prod', name: 'Production test', sub: 'the program that runs for years' },
    { id: 'hvm', name: 'Ramp and volume', sub: 'yield, cost, excursions' },
    { id: 'returns', name: 'Returns', sub: 'RMA, failure analysis' },
  ];

  const AREAS = [
    { id: 'design', name: 'Chip design', sub: 'before there is silicon' },
    { id: 'fab', name: 'Wafer fab', sub: 'front end: making the wafer' },
    { id: 'test', name: 'Product and test', sub: 'sort and final test' },
    { id: 'assembly', name: 'Assembly', sub: 'back end: making the package' },
    { id: 'quality', name: 'Quality and reliability', sub: 'proving it lasts' },
    { id: 'factory', name: 'Across the factory', sub: 'data, flow, systems' },
  ];

  // phases: indices into PHASES (empty for fab and assembly roles, which run under every phase)
  const ROLES = [
    // ---- design
    { id: 'design-eng', area: 'design', title: 'Design engineer', phases: [0],
      aka: 'RTL / logic design engineer, circuit design engineer',
      does: 'Writes the chip\'s logic in a hardware language (RTL) or designs analogue and memory circuits, and owns how the block behaves.', lesson: 'test-phases' },
    { id: 'verif', area: 'design', title: 'Design verification engineer', phases: [0],
      aka: 'DV engineer, pre-silicon validation',
      does: 'Proves the design does what the spec says before it is built, with simulation and emulation test benches.', lesson: 'test-phases' },
    { id: 'pd', area: 'design', title: 'Physical design engineer', phases: [0],
      aka: 'place-and-route engineer, backend design',
      does: 'Turns the logic into a layout that meets timing, power and area, and hands the final layout to the fab.', lesson: 'test-phases' },
    { id: 'dft', area: 'design', title: 'DFT engineer', phases: [0, 1],
      aka: 'design-for-test engineer',
      does: 'Builds the test hardware into the chip (scan chains, memory BIST, compression) and generates the ATPG patterns the tester will run.', lesson: 'logic-test' },

    // ---- product and test
    { id: 'psv', area: 'test', title: 'Post-silicon validation engineer', phases: [1, 2],
      aka: 'SoC validation engineer, functional validation; at some CPU and GPU makers also titled product development engineer',
      does: 'Runs the first chips in lab systems with real firmware and software to find design bugs the simulations missed.', lesson: 'first-silicon' },
    { id: 'pde', area: 'test', title: 'Product development engineer (PDE)', phases: [1, 2, 3],
      aka: 'test development engineer; a common entry title at CPU and GPU makers',
      does: 'Brings up test patterns and test programs on first silicon, characterises the part across voltage, frequency and temperature, and hands a production-ready test flow to manufacturing.', lesson: 'first-silicon' },
    { id: 'tpe', area: 'test', title: 'Test program engineer', phases: [2, 3, 4],
      aka: 'test development engineer, test solution engineer, test program development engineer',
      does: 'Writes and maintains the test program on the ATE: the tests, their limits and order, the bins, and the work to cut test time without letting bad parts through.', lesson: 'test-program' },
    { id: 'te', area: 'test', title: 'Test engineer (production)', phases: [3, 4],
      aka: 'manufacturing test engineer, test process engineer',
      does: 'Keeps the production test floor running: test yield and cycle time, new equipment and product qualification, deviations and excursions.', lesson: 'test-data' },
    { id: 'thw', area: 'test', title: 'Test hardware engineer', phases: [1, 3],
      aka: 'test equipment engineer, probe card / load board engineer',
      does: 'Designs and maintains what connects the tester to the chip: probe cards, load boards, sockets, and the handlers and probers around them.', lesson: 'test-program' },
    { id: 'pe', area: 'test', title: 'Product engineer', phases: [2, 4, 5],
      aka: 'product / yield engineer for one product',
      does: 'Owns one product in production: its yield, bins and quality. Decides what happens to suspect lots, with the fab and test teams.', lesson: 'sort-test' },

    // ---- wafer fab
    { id: 'proc', area: 'fab', title: 'Process engineer', phases: [],
      aka: 'module engineer: litho, etch, diffusion, thin films, CMP, implant',
      does: 'Owns one process step\'s recipe and control charts, qualifies changes, and decides what happens to lots that go out of spec.', lesson: 'oxidation' },
    { id: 'equip', area: 'fab', title: 'Equipment engineer', phases: [],
      aka: 'equipment / maintenance engineer, tool owner',
      does: 'Keeps the tools running and matched: PM schedules, sensor and alarm set-up (FDC), repairs, and chamber qualification.', lesson: 'fdc' },
    { id: 'pie', area: 'fab', title: 'Process integration engineer', phases: [],
      aka: 'integration engineer, device engineer',
      does: 'Owns how all the steps fit together into a working transistor, and is who the step owners call when a change in one breaks another.', lesson: 'what-a-fab-does' },
    { id: 'metro', area: 'fab', title: 'Metrology and defect engineer', phases: [],
      aka: 'inspection engineer, defect reduction engineer',
      does: 'Runs the measurement and inspection tools, sets sampling plans, and classifies defects so they can be traced to a tool.', lesson: 'wafer-maps' },
    { id: 'apc', area: 'fab', title: 'APC engineer', phases: [],
      aka: 'advanced process control engineer, R2R engineer',
      does: 'Builds and tunes the run-to-run controllers and watches the size of each correction for signs of a tired tool.', lesson: 'r2r' },

    // ---- assembly
    { id: 'apeng', area: 'assembly', title: 'Assembly process engineer', phases: [],
      aka: 'back-end / packaging process engineer: grind, saw, die attach, bond, mold',
      does: 'Owns one assembly step\'s recipe and yield, and chases parts damaged between sort and final test.', lesson: 'assembly-test' },
    { id: 'pkg', area: 'assembly', title: 'Package design engineer', phases: [],
      aka: 'packaging engineer, substrate design',
      does: 'Designs the package: substrate or leadframe, bond or bump layout, and its electrical and thermal behaviour.', lesson: 'assembly-test' },
    { id: 'aequip', area: 'assembly', title: 'Assembly equipment engineer', phases: [],
      aka: 'equipment engineer (bonders, saws, molds)',
      does: 'Keeps the wire bonders, dicing saws, die attachers and mold presses running, calibrated and matched.', lesson: 'assembly-test' },

    // ---- quality and reliability
    { id: 'rel', area: 'quality', title: 'Reliability engineer', phases: [2, 5],
      aka: 'qualification engineer, Q&R engineer',
      does: 'Proves the product lasts: stress tests such as burn-in, temperature cycling and humidity, and the early-life failure rate.', lesson: 'assembly-test' },
    { id: 'qe', area: 'quality', title: 'Quality engineer', phases: [4, 5],
      aka: 'quality assurance engineer, customer quality engineer',
      does: 'Owns outgoing quality (DPPM), audits, and the response to a customer complaint, from containment to corrective action.', lesson: 'ai-in-test' },
    { id: 'fa', area: 'quality', title: 'Failure analysis engineer', phases: [1, 5],
      aka: 'FA engineer',
      does: 'Opens failing parts with X-ray, cross-sections and electrical probing to find the physical defect, and hands the cause back.', lesson: 'logic-test' },

    // ---- across the factory
    { id: 'yield', area: 'factory', title: 'Yield engineer', phases: [4],
      aka: 'yield enhancement engineer',
      does: 'Owns the yield number: works down the loss Pareto, reads wafer maps and splits, and names the step or tool behind a drop.', lesson: 'find-the-fault' },
    { id: 'data', area: 'factory', title: 'Data engineer / data scientist', phases: [4],
      aka: 'yield data engineer, test data analytics, ML engineer',
      does: 'Parses STDF and fab data, builds the tables and dashboards, and the models: wafer-map classifiers, anomaly detection, adaptive test.', lesson: 'test-data' },
    { id: 'ie', area: 'factory', title: 'Industrial engineer', phases: [],
      aka: 'capacity / manufacturing engineer',
      does: 'Models capacity, WIP and cycle time, finds the bottleneck tool, and argues for where the next tool should go.', lesson: 'six-hours-weeks' },
    { id: 'mes', area: 'factory', title: 'MES and automation engineer', phases: [],
      aka: 'CIM engineer, factory automation',
      does: 'Maintains the routes, dispatch rules, holds and the automated transport. When MES is down, the factory stops.', lesson: 'mes' },
    { id: 'fac', area: 'factory', title: 'Facilities engineer', phases: [],
      aka: 'cleanroom / utilities engineer',
      does: 'Keeps the cleanroom air, ultra-pure water, gases, chemicals and power running, with no interruptions.', lesson: 'what-a-fab-does' },
    { id: 'scm', area: 'factory', title: 'Supply chain and procurement', phases: [],
      aka: 'buyer, commodity manager, supplier quality',
      does: 'Buys and qualifies materials, spare parts and equipment, and keeps suppliers on cost, quality and delivery.', lesson: null },
  ];

  const DATA = { PHASES, AREAS, ROLES };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let view = 'phases', picked = null;

  /** Render into `box`. opts.view: 'phases' | 'areas'; opts.lessonTitle(id) → title; opts.highlight: [role ids] */
  function render(box, opts = {}) {
    if (opts.view) view = opts.view;
    const hi = new Set(opts.highlight || []);
    const titleOf = opts.lessonTitle || (id => id);
    const cols = view === 'phases' ? PHASES.map((p, i) => ({ ...p, roles: ROLES.filter(r => r.phases.includes(i)) }))
      : AREAS.map(a => ({ ...a, roles: ROLES.filter(r => r.area === a.id) }));
    const role = picked && ROLES.find(r => r.id === picked);
    box.innerHTML = `
      <div class="rm-top">
        <div class="rm-tabs" role="tablist" aria-label="Map view">
          <button class="rm-tab${view === 'phases' ? ' on' : ''}" data-v="phases" role="tab" aria-selected="${view === 'phases'}">Along a product's life</button>
          <button class="rm-tab${view === 'areas' ? ' on' : ''}" data-v="areas" role="tab" aria-selected="${view === 'areas'}">Across the industry</button>
        </div>
        <span class="rm-hint">Tap a role</span>
      </div>
      <div class="rm-cols ${view}">${cols.map((c, i) => `
        <section class="rm-col">
          <h4>${view === 'phases' ? `<span class="rm-n">${i + 1}</span>` : ''}${esc(c.name)}</h4>
          <p class="rm-sub">${esc(c.sub)}</p>
          ${c.roles.map(r => `<button class="rm-role${hi.has(r.id) ? ' hi' : ''}${picked === r.id ? ' on' : ''}" data-r="${r.id}">${esc(r.title)}</button>`).join('')}
        </section>`).join('')}
      </div>
      ${view === 'phases' ? '<p class="rm-note">The fab, assembly and factory engineers are under all six phases: they make every wafer and package, whatever stage the product is in. Switch to <b>Across the industry</b> to see them.</p>' : ''}
      <div class="rm-card" aria-live="polite">${role ? `
        <b>${esc(role.title)}</b> · <span class="rm-area">${esc(AREAS.find(a => a.id === role.area).name)}</span>
        <p>${esc(role.does)}</p>
        <p class="rm-aka">Also called: ${esc(role.aka)}</p>
        ${role.lesson ? `<a class="rm-link" href="#/${role.lesson}/1">In this course: ${esc(titleOf(role.lesson))} →</a>` : '<span class="rm-aka">Not covered by a lesson here.</span>'}`
        : '<p class="rm-empty">Pick a role to see what it does and which lesson covers it.</p>'}</div>`;
    box.querySelectorAll('.rm-tab').forEach(b => b.onclick = () => { view = b.dataset.v; render(box, opts); });
    box.querySelectorAll('.rm-role').forEach(b => b.onclick = () => { picked = picked === b.dataset.r ? null : b.dataset.r; render(box, opts); });
  }

  root.FabRoles = Object.assign(DATA, { render });
})(typeof window !== 'undefined' ? window : globalThis);
