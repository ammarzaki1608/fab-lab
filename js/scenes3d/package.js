/* scenes3d/package.js — after sort: assembly, then final test.
 *
 * The wafer is the one the prober scene sorted (same seed, same particle fault), so the
 * dies left on the tape at the end are exactly the ones that failed sort. One good die
 * goes through a QFN-style flow: back-grind, dice, pick by the sort map, die attach,
 * wire bond, mold, then final test in a handler socket. The package is drawn larger than
 * the wafer's dies so the wires can be seen.
 */
(function (root) {
  'use strict';

  const WX = -6, LX = 3, SX = 17, R = 3.2;
  const STAGES = [
    { id: 'MAP', short: 'Sort map', title: 'Assembly starts from the sort map',
      view: { target: [WX, 0, 0], dist: 13 },
      text: 'This is the wafer the prober just tested. The sort results travel with it as an electronic wafer map: every die has its x, y and bin. Assembly never re-tests the dies here; it trusts the map, so a wrong map means good dies thrown away or bad dies packaged.' },
    { id: 'GRIND', short: 'Back-grind', title: 'Back-grind: thin the wafer', dur: 2600,
      view: { target: [WX, -0.6, 0], dist: 12 },
      text: 'A 300 mm wafer is about 775 µm thick, far too thick for most packages. The wafer is taped face-down and a diamond wheel grinds the back until it is a few hundred microns or less. It is drawn face-up here so you can keep watching the map.' },
    { id: 'SAW', short: 'Dice', title: 'Dicing: cut along the streets', dur: 4800,
      view: { target: [WX, 0, 0], dist: 12 },
      text: 'The thinned wafer is mounted on dicing tape stretched across a metal frame. A thin diamond blade (or a laser) cuts along the streets between the dies, first one way, then the other. The tape holds every die in place, so the map still lines up.' },
    { id: 'PICK', short: 'Pick', title: 'Pick only the dies the map passed', dur: 3600,
      view: { target: [-1.5, 0.6, 0], dist: 18 },
      text: 'A pick-and-place head reads the wafer map, pushes each passing die up from under the tape and lifts it with a collet. Dies that failed sort are simply left on the tape. The package on the right is drawn much larger than the wafer so the next steps are visible.' },
    { id: 'ATTACH', short: 'Die attach', title: 'Die attach onto the leadframe', dur: 2800,
      view: { target: [LX, 0.5, 0], dist: 10 },
      text: 'A dot of die-attach epoxy is dispensed on the leadframe\'s paddle and the die is pressed into it, then cured. Meanwhile the machine keeps picking: every passing die on the wafer goes the same way, until only the failed ones are left.' },
    { id: 'BOND', short: 'Wire bond', title: 'Wire bond: connect pads to leads', dur: 4200,
      view: { target: [LX, 0.5, 0], dist: 6.5 },
      text: 'A wire bonder welds a fine gold or copper wire to each pad on the die (a ball bond), loops it over and stitches it onto a lead of the leadframe. One wire per signal, power or ground pad. Many packages use flip-chip bumps instead of wires; the job is the same.' },
    { id: 'MOLD', short: 'Mold', title: 'Mold, mark and singulate', dur: 2600,
      view: { target: [LX, 0.6, 0], dist: 10 },
      text: 'Epoxy mold compound is pressed around the die and wires and cured, which protects them for life. The top is laser-marked with the part number and a lot code, and the strip is cut into single packages. Now it is a part, and it has to be tested again.' },
    { id: 'FINAL', short: 'Final test', title: 'Final test in the handler', dur: 5200,
      view: { target: [SX, 0.2, 3.8], dist: 22 },
      text: 'A handler moves each package into a socket on the load board and presses it down, so the tester can reach it through the leads. Final test runs at temperature and catches what sort could not: damage from assembly, and speed or power bins. The handler then drops the part into a tray by its bin.' },
  ];
  const LESSONS = { 'assembly-test': 'PICK' };

  const DATA = { id: 'package', title: 'Assembly and final test', stages: STAGES, lessons: LESSONS, SEED: 5,
    playLabel: '▶ Play', camera: { home: [2, 10.5, 15], target: [-1.5, 0.6, 0], fit: 1.6 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, setOpacity, grow, seg, I } = K;
    const F = root.FabSim, DIES = F.DIES, GRID = F.GRID;
    const PITCH = 2 * R / GRID, DIE = PITCH * 0.86;
    const items = [];
    const metal = (color, rough = 0.35) => new T.MeshStandardMaterial({ color, metalness: 0.7, roughness: rough });

    // the same wafer the prober sorted
    const sim = F.createSim({ seed: DATA.SEED });
    sim.setFault('particles', true);
    for (let n = 0; n < 3000 && !sim.state.sorted.length; n += 10) sim.run(10);
    const lot = sim.state.lots.find(l => l.id === sim.state.sorted[0].lot);
    const binAt = {}; lot.wafers[0].dies.forEach(d => { binAt[d.i + ',' + d.j] = d.bin; });
    const bins = DIES.map(d => binAt[d.i + ',' + d.j] || 1);
    const BIN = Object.fromEntries(Object.entries(F.BINS).map(([b, v]) => [b, new T.Color(v.color)]));

    // ---------------------------------------------------------------- wafer, wheel, tape, saw
    const wafer = new T.Group(); wafer.position.x = WX; scene.add(wafer);
    const discGeo = new T.CylinderGeometry(R, R, 0.45, 96); discGeo.translate(0, -0.225, 0);
    const disc = new T.Mesh(discGeo, new T.MeshStandardMaterial({ color: 0xbcc6d8, metalness: 0.55, roughness: 0.28 }));
    wafer.add(disc);
    const dieGeo = new T.BoxGeometry(DIE, 0.05, DIE); dieGeo.translate(0, 0.025, 0);
    const dies = new T.InstancedMesh(dieGeo, new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1 }), DIES.length);
    wafer.add(dies);
    const dummy = new T.Object3D();
    const placeDie = (k, on) => { dummy.position.set(DIES[k].x * R, 0, DIES[k].y * R); dummy.scale.setScalar(on ? 1 : 0.0001); dummy.updateMatrix(); dies.setMatrixAt(k, dummy.matrix); };
    DIES.forEach((d, k) => { placeDie(k, true); dies.setColorAt(k, BIN[bins[k]]); });

    const wheel = new T.Group(); wafer.add(wheel);
    const wheelBody = new T.Mesh(new T.CylinderGeometry(2.3, 2.3, 0.4, 64), metal(0x8e99a6));
    wheel.add(wheelBody);
    for (let n = 0; n < 16; n++) {
      const a = n / 16 * Math.PI * 2;
      const seg3 = new T.Mesh(new T.BoxGeometry(0.42, 0.12, 0.22), new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.8 }));
      seg3.position.set(Math.sin(a) * 2.05, 0.24, Math.cos(a) * 2.05); seg3.rotation.y = a; wheel.add(seg3);
    }
    wheel.position.set(1.7, -1, 0);

    const frame = new T.Mesh(new T.CylinderGeometry(R + 1.4, R + 1.4, 0.05, 96), metal(0x9aa5b1, 0.3));
    frame.position.y = -0.22; wafer.add(frame);
    const tape = new T.Mesh(new T.CylinderGeometry(R + 1.0, R + 1.0, 0.03, 96),
      new T.MeshStandardMaterial({ color: 0x9ec9ec, roughness: 0.6, transparent: true, opacity: 0.85 }));
    tape.position.y = -0.18; wafer.add(tape);

    // kerf cuts: one per street, x-direction first then z-direction
    const kerfMat = new T.MeshStandardMaterial({ color: 0x26303a, roughness: 0.9 });
    const cuts = [];
    for (const dir of ['x', 'z']) for (let k = 1; k < GRID; k++) {
      const off = k * PITCH - R, half = Math.sqrt(Math.max(0, R * R - off * off));
      const g = new T.BoxGeometry(2 * half, 0.07, 0.045); g.translate(half, 0.03, 0);
      const m = new T.Mesh(g, kerfMat);
      if (dir === 'x') m.position.set(-half, 0, off); else { m.rotation.y = -Math.PI / 2; m.position.set(off, 0, -half); }
      wafer.add(m); cuts.push({ m, dir, off, half });
    }
    const blade = new T.Mesh(new T.CylinderGeometry(0.95, 0.95, 0.04, 48), metal(0xd7dce1, 0.2));
    const bladeHub = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.3, 24), metal(0x5d6773));
    const bladeG = new T.Group(); bladeG.add(blade, bladeHub); blade.rotation.x = Math.PI / 2; bladeHub.rotation.x = Math.PI / 2;
    wafer.add(bladeG);

    // ---------------------------------------------------------------- the package (a group, so final test can move it)
    const pkg = new T.Group(); pkg.position.x = LX; scene.add(pkg);
    const copper = 0xc98a55;
    block('paddle', [-1.1, 1.1], [0, 0.12], [-1.1, 1.1], copper, { parent: pkg, metal: 0.6, rough: 0.35 });
    const LEAD_T = [-0.9, -0.3, 0.3, 0.9], PAD_T = [-0.5, -0.17, 0.17, 0.5];
    const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const at2 = ([sx, sz], r, t) => sx ? [sx * r, sz * r + t] : [t, sz * r];
    for (const sd of SIDES) for (const t of LEAD_T) {
      const [x, z] = at2(sd, 1.85, t), w = 0.16, l = 0.35;
      block('lead', sd[0] ? [x - l, x + l] : [x - w, x + w], [0, 0.12], sd[0] ? [z - w, z + w] : [z - l, z + l], copper, { parent: pkg, metal: 0.6, rough: 0.35 });
    }
    const epoxy = block('epoxy', [-0.7, 0.7], [0.12, 0.17], [-0.7, 0.7], 0xc0c6cc, { parent: pkg, edges: false });
    const mover = block('die', [-0.5, 0.5], [0, 1], [-0.5, 0.5], 0x5f7186, { parent: pkg, metal: 0.4, rough: 0.4 });
    const collet = new T.Mesh(new T.CylinderGeometry(0.22, 0.32, 1.6, 20), metal(0x7c8794));
    collet.geometry.translate(0, 0.8, 0); pkg.add(collet);
    const DIE_TOP = 0.17 + 0.25;
    const pads = [];
    for (const sd of SIDES) for (const t of PAD_T) {
      const [x, z] = at2(sd, 0.66, t);
      pads.push(block('pad', [x - 0.07, x + 0.07], [DIE_TOP, DIE_TOP + 0.015], [z - 0.07, z + 0.07], 0xe3b341, { parent: pkg, edges: false, metal: 0.8 }));
    }
    // wires: a loop from each pad up and over onto its lead, as short rods
    const wireMat = metal(0xe3b341, 0.25);
    const wires = [];
    SIDES.forEach(sd => PAD_T.forEach((t, n) => {
      const [px, pz] = at2(sd, 0.66, t), [lx, lz] = at2(sd, 1.75, LEAD_T[n]);
      const P0 = new T.Vector3(px, DIE_TOP, pz), P2 = new T.Vector3(lx, 0.12, lz);
      const P1 = P0.clone().lerp(P2, 0.35); P1.y = DIE_TOP + 0.75;
      const pts = []; for (let i = 0; i <= 10; i++) {
        const u = i / 10, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
        pts.push(new T.Vector3(a * P0.x + b * P1.x + c * P2.x, a * P0.y + b * P1.y + c * P2.y, a * P0.z + b * P1.z + c * P2.z));
      }
      const rods = [];
      for (let i = 0; i < 10; i++) {
        const len = pts[i].distanceTo(pts[i + 1]);
        const g = new T.CylinderGeometry(0.03, 0.03, len * 1.06, 6);
        const m = new T.Mesh(g, wireMat); m.position.copy(pts[i]).lerp(pts[i + 1], 0.5);
        m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), pts[i + 1].clone().sub(pts[i]).normalize());
        pkg.add(m); rods.push(m);
      }
      wires.push(rods);
    }));
    const mold = block('mold', [-2.3, 2.3], [0, 1.0], [-2.3, 2.3], 0x1c1f24, { parent: pkg, rough: 0.6 });
    const mark = block('mark', [-1.2, 1.2], [1.0, 1.012], [-0.35, 0.35], 0x8a939d, { parent: pkg, edges: false });

    // ---------------------------------------------------------------- final test: load board, socket, contactor, trays
    block('loadboard', [SX - 4.5, SX + 4.5], [-0.9, -0.6], [-3.4, 3.4], 0x2f6d4a);
    block('socket', [SX - 2.8, SX + 2.8], [-0.6, -0.05], [-2.8, 2.8], 0x2c3138);
    const contactor = block('contactor', [SX - 2, SX + 2], [0, 0.9], [-2, 2], 0x7c8794, { metal: 0.6, rough: 0.4 });
    const arm = block('arm', [SX - 0.35, SX + 0.35], [0.9, 4.5], [-0.35, 0.35], 0x5d6773, { parent: contactor, metal: 0.6 });
    arm.position.set(0, 0.9, 0);
    const PASS = [SX - 3.2, 7.6], FAIL = [SX + 3.2, 7.6];
    block('passTray', [PASS[0] - 2.8, PASS[0] + 2.8], [-0.8, -0.5], [PASS[1] - 2.8, PASS[1] + 2.8], 0x2fbf71);
    block('failTray', [FAIL[0] - 2.8, FAIL[0] + 2.8], [-0.8, -0.5], [FAIL[1] - 2.8, FAIL[1] + 2.8], 0xe5484d);

    // ---------------------------------------------------------------- which die gets followed
    const goods = DIES.map((d, k) => k).filter(k => bins[k] === 1);
    const pick = goods.reduce((a, k) => (DIES[k].x > DIES[a].x || (DIES[k].x === DIES[a].x && Math.abs(DIES[k].y) < Math.abs(DIES[a].y)) ? k : a), goods[0]);
    const order = goods.filter(k => k !== pick).sort((a, b) => DIES[b].x - DIES[a].x || DIES[a].y - DIES[b].y);
    const start = new T.Vector3(WX + DIES[pick].x * R - LX, 0, DIES[pick].y * R);
    const PAD_Y = 0.17, HOVER = 1.4;

    const lerp = (a, b, k) => a + (b - a) * k;
    let shown = '';
    items.push({ update(s, p, t) {
      // wafer: thickness, wheel, tape, cuts, blade
      const thin = s < I('GRIND') ? 1 : s === I('GRIND') ? 1 - 0.62 * seg(p, 0.15, 0.85) : 0.38;
      disc.scale.y = thin;
      wheel.visible = s === I('GRIND');
      wheel.position.y = -0.45 * thin - 0.31 - (s === I('GRIND') ? 1.2 * (1 - seg(p, 0, 0.15)) : 0);
      wheel.rotation.y = t / 140;
      const tapeOn = s < I('SAW') ? 0 : s === I('SAW') ? seg(p, 0, 0.12) : 1;
      setOpacity(tape, tapeOn); frame.visible = tapeOn > 0.01; frame.position.y = -0.22 - (1 - tapeOn) * 0.6;
      const cutK = s < I('SAW') ? 0 : s === I('SAW') ? seg(p, 0.12, 0.98) * cuts.length : cuts.length;
      cuts.forEach((c, n) => { const f = Math.max(0, Math.min(1, cutK - n)); c.m.visible = f > 0.001; c.m.scale.x = Math.max(0.001, f); });
      bladeG.visible = s === I('SAW') && cutK > 0 && cutK < cuts.length;
      if (bladeG.visible) {
        const n = Math.min(cuts.length - 1, Math.floor(cutK)), c = cuts[n], f = cutK - n;
        const along = -c.half + 2 * c.half * f;
        if (c.dir === 'x') { bladeG.position.set(along, 0.55, c.off); bladeG.rotation.y = 0; }
        else { bladeG.position.set(c.off, 0.55, along); bladeG.rotation.y = Math.PI / 2; }
        blade.rotation.y = t / 30;
      }

      // dies leaving the wafer: the followed one at PICK, the rest during ATTACH
      const gone = s < I('PICK') ? -1 : s === I('PICK') ? (p > 0.24 ? 0 : -1) : s === I('ATTACH') ? Math.floor(seg(p, 0.1, 0.95) * order.length) : order.length;
      const key = s + ':' + gone;
      if (key !== shown) {
        placeDie(pick, gone < 0);
        order.forEach((k, n) => placeDie(k, n >= gone));
        dies.instanceMatrix.needsUpdate = true; shown = key;
      }

      // the followed die: travel, attach
      const big = new T.Vector3(1.6, 0.25, 1.6), small = new T.Vector3(DIE, 0.05, DIE);
      let pos = null, sc = null, colletOn = false;
      if (s === I('PICK')) {
        const up = seg(p, 0.2, 0.3), go = seg(p, 0.3, 0.88);
        pos = start.clone(); pos.y = 0.9 * up;
        pos.x = lerp(start.x, 0, go); pos.z = lerp(start.z, 0, go);
        pos.y = lerp(pos.y, HOVER, go) + Math.sin(go * Math.PI) * 2.2;
        sc = small.clone().lerp(big, go);
        colletOn = true;
        if (p < 0.2) { collet.position.set(start.x, 0.05 + 2 * (1 - seg(p, 0, 0.2)), start.z); }
        mover.visible = p >= 0.2;
      } else if (s === I('ATTACH')) {
        pos = new T.Vector3(0, lerp(HOVER, PAD_Y, seg(p, 0.3, 0.7)), 0); sc = big; colletOn = true; mover.visible = true;
      } else if (s > I('ATTACH')) { pos = new T.Vector3(0, PAD_Y, 0); sc = big; mover.visible = true; }
      else mover.visible = false;
      if (pos) { mover.position.copy(pos); mover.scale.copy(sc); }
      collet.visible = colletOn;
      if (colletOn && !(s === I('PICK') && p < 0.2)) {
        const rise = s === I('ATTACH') ? seg(p, 0.72, 1) * 2 : 0;
        collet.position.set(mover.position.x, mover.position.y + mover.scale.y + rise, mover.position.z);
      }
      const epoxyOn = s < I('ATTACH') ? 0 : s === I('ATTACH') ? seg(p, 0, 0.3) : 1;
      grow(epoxy, epoxyOn);
      const padsOn = s > I('ATTACH') || (s === I('ATTACH') && p > 0.7);
      pads.forEach(m => { m.visible = padsOn; });

      // wires, one after another
      const wk = s < I('BOND') ? 0 : s === I('BOND') ? seg(p, 0.05, 0.95) * wires.length : wires.length;
      wires.forEach((rods, n) => { const f = Math.max(0, Math.min(1, wk - n)); rods.forEach((m, i) => { m.visible = i < Math.round(f * rods.length); }); });

      // mold and mark
      const mo = s < I('MOLD') ? 0 : s === I('MOLD') ? seg(p, 0.05, 0.6) : 1;
      setOpacity(mold, mo); grow(mold, Math.max(0.001, mo));
      mark.visible = s > I('MOLD') || (s === I('MOLD') && p > 0.75);

      // final test: to the socket, press, test hot, release, to the pass tray
      let px = LX, py = 0, pz = 0, press = 0, hot = 0;
      if (s === I('FINAL')) {
        const a = seg(p, 0, 0.22), b = seg(p, 0.8, 1);
        if (p < 0.8) { px = lerp(LX, SX, a); py = Math.sin(a * Math.PI) * 2.5 + lerp(0, -0.05, a); }
        else { px = lerp(SX, PASS[0], b); pz = lerp(0, PASS[1], b); py = lerp(-0.05, -0.5, b) + Math.sin(b * Math.PI) * 2.5; }
        press = seg(p, 0.24, 0.36) * (1 - seg(p, 0.68, 0.78));
        hot = p > 0.36 && p < 0.7 ? 0.5 + 0.5 * Math.sin(t / 90) : 0;
      } else if (s > I('FINAL')) { px = PASS[0]; pz = PASS[1]; py = -0.5; }
      pkg.position.set(px, py, pz);
      contactor.position.y = 3.6 - press * (3.6 - 0.95);
      contactor.material.color.setRGB(0.49 + 0.5 * hot, 0.53 - 0.12 * hot, 0.58 - 0.35 * hot);
    } });

    const bad = DIES.findIndex((d, k) => bins[k] !== 1 && d.x < 0);
    const labels = [
      ['Sort map: one bin per die', [WX, 0.5, -R - 0.7], I('MAP'), I('MAP')],
      ['Grinding wheel', [WX + R + 1.9, -0.6, 0.6], I('GRIND'), I('GRIND')],
      ['Dicing tape on a frame', [WX - R - 0.9, -0.2, 2.2], I('SAW'), I('SAW')],
      ['Dicing blade', [WX + R + 0.6, 1.4, -1], I('SAW'), I('SAW')],
      ['Leadframe', [LX, 0.3, 2.9], I('MAP'), I('ATTACH')],
      ['Package (drawn larger)', [LX, 3.2, 0], I('PICK'), I('PICK')],
      ['Die-attach epoxy', [LX + 1.5, 0.35, 1.5], I('ATTACH'), I('ATTACH'), () => epoxy.visible],
      ['Gold wire', [LX + 1.2, 1.1, 1.3], I('BOND'), I('BOND')],
      ['Lead', [LX + 2.4, 0.15, -0.3], I('BOND'), I('BOND')],
      ['Mold compound', [LX, 1.6, 2.2], I('MOLD'), I('MOLD')],
      ['Contactor (handler)', [SX + 2.6, 2.8, 0], I('FINAL'), I('FINAL')],
      ['Socket on load board', [SX + 3.6, -0.4, 2.6], I('FINAL'), I('FINAL')],
      ['Pass (bin 1)', [PASS[0], 0.2, PASS[1] + 3.2], I('FINAL'), 99],
      ['Fail bins', [FAIL[0], 0.2, FAIL[1] + 3.2], I('FINAL'), 99],
    ];
    if (bad >= 0) labels.push(['Failed at sort: left on the tape', [WX + DIES[bad].x * R, 0.5, DIES[bad].y * R], I('PICK'), I('MOLD')]);
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
