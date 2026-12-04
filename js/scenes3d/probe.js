/* scenes3d/probe.js — wafer sort on a prober: a 5-site probe card, step and repeat.
 *
 * The wafer is real: the simulator runs one lot with the particle fault on (seed 5) and
 * this scene tests its first wafer, so every bin it paints is the bin the engine gave
 * that die. The card stays still and the chuck moves, as on a real prober.
 */
(function (root) {
  'use strict';

  const SITES = 5;
  const STAGES = [
    { id: 'LOAD', short: 'Load', title: 'The wafer on the prober chuck',
      view: { target: [0, 0.4, 0], dist: 19 },
      text: 'The prober holds the wafer flat on a temperature-controlled chuck and lines it up with a camera. Above it sits the probe card: a circuit board with fine needles that land on each die\'s pads and connect them to the tester.' },
    { id: 'TOUCH', short: 'Touchdown', title: 'Touchdown: five dies at once',
      view: { target: [0, 1.2, 0], dist: 13 }, dur: 2200,
      text: 'The chuck lifts the wafer until the needles press on the pads of five dies: this card has five sites. The tester runs the test program on all five together, and each die gets a bin. Then the chuck drops and steps to the next five.' },
    { id: 'STEP', short: 'Step & repeat', title: 'Step and repeat across the wafer',
      view: { target: [0, 0.6, 0], dist: 17 }, dur: 6500,
      text: 'The chuck steps row by row until every die is tested. Rows hold a few dies each and do not divide evenly by five, so this wafer takes 44 touchdowns, not the 38 that 188 ÷ 5 suggests. On the short ones the prober simply leaves the extra sites off.' },
    { id: 'MAP', short: 'Wafer map', title: 'The result is a wafer map',
      view: { target: [0, 0, 0], dist: 16 },
      text: 'Every die now has a bin: green passes, every other colour is a fail reason. This wafer came from the simulator with the particle fault on, and the red defect bins sit in clusters where particles landed. In STDF this is one part record per die, with its x, y and bin.' },
  ];
  const LESSONS = { 'test-program': 'TOUCH', 'test-data': 'MAP' };

  // the step plan: row by row (serpentine), up to SITES neighbouring dies per touchdown
  function plan(DIES) {
    const rows = {};
    DIES.forEach((d, k) => (rows[d.j] = rows[d.j] || []).push(k));
    const out = [];
    Object.keys(rows).map(Number).sort((a, b) => a - b).forEach((j, r) => {
      const row = rows[j].sort((a, b) => DIES[a].i - DIES[b].i);
      if (r % 2) row.reverse();
      for (let s = 0; s < row.length; s += SITES) out.push(row.slice(s, s + SITES));
    });
    return out;
  }

  const DATA = { id: 'probe', title: 'Wafer sort on a prober', stages: STAGES, lessons: LESSONS, plan, SITES, SEED: 5,
    playLabel: '▶ Play', camera: { home: [8.5, 10.5, 13.5], target: [0, 0.4, 0], fit: 1.45 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, setOpacity, seg, I } = K;
    const F = root.FabSim, DIES = F.DIES, GRID = F.GRID;
    const R = 5, PITCH = 2 * R / GRID, DIE = PITCH * 0.9;
    const items = [];

    // a real wafer: run the engine until the first lot is sorted
    const sim = F.createSim({ seed: DATA.SEED });
    sim.setFault('particles', true);
    for (let n = 0; n < 3000 && !sim.state.sorted.length; n += 10) sim.run(10);
    const lot = sim.state.lots.find(l => l.id === sim.state.sorted[0].lot);
    const real = lot.wafers[0].dies;
    const binAt = {}; real.forEach(d => { binAt[d.i + ',' + d.j] = d.bin; });
    const bins = DIES.map(d => binAt[d.i + ',' + d.j] || 1);
    const steps = plan(DIES);
    const stepOf = new Array(DIES.length); steps.forEach((g, n) => g.forEach(k => { stepOf[k] = n; }));

    // chuck + wafer move together
    const stage3 = new T.Group(); scene.add(stage3);
    const chuck = new T.Mesh(new T.CylinderGeometry(R + 0.5, R + 0.7, 1.1, 96),
      new T.MeshStandardMaterial({ color: 0x8e99a6, metalness: 0.7, roughness: 0.35 }));
    chuck.position.y = -0.65; stage3.add(chuck);
    const disc = new T.Mesh(new T.CylinderGeometry(R, R, 0.1, 96), new T.MeshStandardMaterial({ color: 0xbcc6d8, metalness: 0.55, roughness: 0.28 }));
    disc.position.y = -0.05; stage3.add(disc);
    const dieGeo = new T.BoxGeometry(DIE, 0.05, DIE); dieGeo.translate(0, 0.025, 0);
    const dies = new T.InstancedMesh(dieGeo, new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1 }), DIES.length);
    stage3.add(dies);
    const dummy = new T.Object3D(), col = new T.Color();
    DIES.forEach((d, k) => { dummy.position.set(d.x * R, 0, d.y * R); dummy.updateMatrix(); dies.setMatrixAt(k, dummy.matrix); dies.setColorAt(k, col.set(0x7d8a99)); });
    const UNTESTED = new T.Color(0x7d8a99), TESTING = new T.Color(0xfff1a8);
    const BIN = Object.fromEntries(Object.entries(F.BINS).map(([b, v]) => [b, new T.Color(v.color)]));

    // the probe card: a board with a window, five needle clusters over a row of five dies
    const CARD_Y = 2.2;
    const card = new T.Group(); scene.add(card);
    const board = new T.Mesh(new T.CylinderGeometry(4.4, 4.4, 0.18, 64), new T.MeshStandardMaterial({ color: 0x2f6d4a, roughness: 0.6, transparent: true, opacity: 0.38, depthWrite: false }));
    board.position.y = CARD_Y + 0.6; card.add(board);
    const win = block('window', [-SITES * PITCH / 2 - 0.2, SITES * PITCH / 2 + 0.2], [CARD_Y + 0.5, CARD_Y + 0.72], [-0.7, 0.7], 0x1d2a33, { parent: card, opacity: 0.25 });
    const needleMat = new T.MeshStandardMaterial({ color: 0xd9dee3, metalness: 0.85, roughness: 0.25 });
    for (let s = 0; s < SITES; s++) {
      const x = (s - (SITES - 1) / 2) * PITCH;
      for (const dz of [-0.22, 0.22]) for (const dx of [-0.16, 0.16]) {
        const g = new T.CylinderGeometry(0.045, 0.015, CARD_Y + 0.5, 8); g.translate(0, (CARD_Y + 0.5) / 2, 0);
        const n = new T.Mesh(g, needleMat); n.position.set(x + dx, 0.06, dz); n.rotation.x = dz > 0 ? -0.12 : 0.12; card.add(n);
      }
    }

    // where the chuck must be for touchdown n: the group's leftmost die under site 1, the
    // rest under sites 2..5; a short group leaves the last sites with no die under them
    const siteX = k => (k - (SITES - 1) / 2) * PITCH;
    const offsetFor = n => {
      const g = steps[n];
      const left = Math.min(...g.map(k => DIES[k].x * R));
      return [siteX(0) - left, -DIES[g[0]].y * R];
    };

    let painted = -1;                        // touchdowns already painted
    const paintUpTo = n => {
      if (n === painted) return;
      DIES.forEach((d, k) => dies.setColorAt(k, stepOf[k] < n ? BIN[bins[k]] : UNTESTED));
      painted = n; dies.instanceColor.needsUpdate = true;
    };
    items.push({ update(s, p, t) {
      let n = 0, lift = 0, testing = -1;
      if (s === I('LOAD')) { n = 0; stage3.position.set(0, 0, 0); card.position.y = 0; }
      else if (s === I('TOUCH')) {
        const [ox, oz] = offsetFor(0);
        const mv = seg(p, 0.0, 0.3);
        stage3.position.set(ox * mv, 0, oz * mv);
        lift = seg(p, 0.3, 0.45) * (1 - seg(p, 0.85, 1));
        testing = p > 0.45 && p < 0.7 ? 0 : -1;
        n = p >= 0.7 ? 1 : 0;
      } else if (s === I('STEP')) {
        const f = 1 + p * (steps.length - 1);           // touchdowns 1..43 across the stage
        const k = Math.min(steps.length - 1, Math.floor(f)), frac = f - k;
        const [ax, az] = offsetFor(Math.max(0, k - 1)), [bx, bz] = offsetFor(k);
        const mv = Math.min(1, frac / 0.4);
        stage3.position.set(ax + (bx - ax) * mv, 0, az + (bz - az) * mv);
        lift = frac > 0.45 && frac < 0.9 ? 1 : 0;
        testing = lift ? k : -1;
        n = p >= 0.999 ? steps.length : k + (frac >= 0.9 ? 1 : 0);
      } else {
        n = steps.length;
        const back = seg(p, 0, 0.5);
        const [lx, lz] = offsetFor(steps.length - 1);
        stage3.position.set(lx * (1 - back), 0, lz * (1 - back));
      }
      stage3.position.y = lift * 0.35;
      card.visible = s !== I('MAP') || p < 0.6;
      card.position.y = s === I('MAP') ? seg(p, 0, 0.6) * 4 : 0;
      paintUpTo(n);
      if (testing >= 0) {
        const pulse = 0.5 + 0.5 * Math.sin(t / 60);
        steps[testing].forEach(k => dies.setColorAt(k, col.copy(UNTESTED).lerp(TESTING, pulse)));
        dies.instanceColor.needsUpdate = true; painted = -2;
      }
    } });

    const firstDefect = DIES.findIndex((d, k) => bins[k] === 5);
    const pass = DIES.findIndex((d, k) => bins[k] === 1 && d.r < 0.4);
    const at = k => [DIES[k].x * R, 0.3, DIES[k].y * R];
    const labels = [
      ['Probe card', [-3.4, CARD_Y + 0.9, 2.6], I('LOAD'), I('STEP')],
      ['Chuck', [-R - 0.2, -0.5, 1.5], I('LOAD'), I('LOAD')],
      ['5 sites = 5 dies per touchdown', [0, CARD_Y + 1.3, -1.2], I('TOUCH'), I('TOUCH')],
      ['Needles', [siteX(4) + 0.6, 1.2, 0.5], I('TOUCH'), I('STEP')],
      ['Bin 1: pass', at(pass), I('MAP'), I('MAP')],
    ];
    if (firstDefect >= 0) labels.push(['Bin 5: defect (particles)', at(firstDefect), I('MAP'), I('MAP')]);
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
