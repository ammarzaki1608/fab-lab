/* scenes3d/wafer.js — a wafer, one die, a lot of 25, and the FOUP that carries them.
 * The die layout is the engine's own (FabSim.DIES: 188 dies on a 16 × 16 grid), so this
 * wafer is the same wafer the simulator's maps draw.
 */
(function (root) {
  'use strict';

  const STAGES = [
    { id: 'WAFER', view: { target: [0, -1.1, 0], dist: 17.5 }, short: 'Wafer', title: 'One 300 mm wafer',
      text: 'A polished disc of single-crystal silicon, 300 mm across and under a millimetre thick. The lab\'s chip design fits 188 times on it. The small notch on the edge tells every tool which way the wafer is facing.' },
    { id: 'DIE', view: { target: [0, 0.6, 0], dist: 18 }, short: 'Die', title: 'Every square is a die',
      text: 'Each square is one die: one copy of the chip, built at the same time as all the others. The thin gaps between them are scribe lines, where test structures sit and where the saw cuts the wafer apart after testing.' },
    { id: 'LOT', view: { target: [0, 2.6, 0], dist: 17 }, short: 'Lot', title: '25 wafers make a lot',
      text: 'Wafers travel in lots of up to 25, stacked in slots in a FOUP (front-opening unified pod). The whole lot runs the same route and recipes, which is why one bad step can hit 4,700 dies at once.' },
    { id: 'FOUP', view: { target: [2.2, 5.2, 0], dist: 21 }, short: 'FOUP', title: 'The FOUP rides the rail',
      text: 'The FOUP closes and an overhead hoist lifts it onto the rail that runs between tools. The wafers never meet the fab air: a tool opens the FOUP at its load port, takes wafers in, and puts them back.' },
  ];
  const LESSONS = { 'wafers-lots-foups': 'WAFER' };

  const DATA = { id: 'wafer', title: 'A wafer and its lot', stages: STAGES, lessons: LESSONS, playLabel: '▶ Play',
    camera: { home: [10.5, 12.5, 17.5], target: [1.5, 2.6, 0], fit: 1.35 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, setOpacity, seg, I } = K;
    const DIES = root.FabSim.DIES, GRID = root.FabSim.GRID;
    const R = 5, PITCH = 2 * R / GRID, DIE = PITCH * 0.9;
    const items = [];

    // the wafer we follow: disc + its dies, in a group so it can be moved as one
    const wafer = new T.Group(); scene.add(wafer);
    const discMat = new T.MeshStandardMaterial({ color: 0xbcc6d8, metalness: 0.55, roughness: 0.28 });
    const disc = new T.Mesh(new T.CylinderGeometry(R, R, 0.1, 96), discMat); disc.position.y = -0.05; wafer.add(disc);
    const notch = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.12, 16), new T.MeshStandardMaterial({ color: 0x2b3440 }));
    notch.position.set(0, -0.05, R - 0.06); wafer.add(notch);
    const dieGeo = new T.BoxGeometry(DIE, 0.05, DIE); dieGeo.translate(0, 0.025, 0);
    const dieMat = new T.MeshStandardMaterial({ color: 0x4f7bb0, metalness: 0.2, roughness: 0.45 });
    const dies = new T.InstancedMesh(dieGeo, dieMat, DIES.length); wafer.add(dies);
    const dummy = new T.Object3D();
    const pos = d => [d.x * R, d.y * R];
    // the die we lift: the one nearest the centre
    const heroIdx = DIES.reduce((b, d, k) => (d.r < DIES[b].r ? k : b), 0);
    const hero = block('hero', [-DIE / 2, DIE / 2], [0, 0.05], [-DIE / 2, DIE / 2], 0x6f9ad0, { rough: 0.35, metal: 0.2, parent: wafer });
    // a faint grid on the lifted die: the blocks inside one chip
    const heroGrid = new T.Group(); hero.add(heroGrid);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      const s = DIE / 3 * 0.8;
      const m = new T.Mesh(new T.BoxGeometry(s, 0.02, s), new T.MeshStandardMaterial({ color: a === 1 && b === 1 ? 0xd9a441 : 0x93b4dc }));
      m.position.set((a - 1) * DIE / 3, 0.06, (b - 1) * DIE / 3); heroGrid.add(m);
    }
    const [hx, hz] = pos(DIES[heroIdx]);

    items.push({ update(s, p) {
      // dies appear from the centre outwards on the first stage
      const wave = s === I('WAFER') ? p : 1;
      DIES.forEach((d, k) => {
        const [x, z] = pos(d);
        const k01 = Math.max(0, Math.min(1, (wave * 1.25 - d.r) * 4));
        dummy.position.set(x, 0, z); dummy.scale.set(k01 || 0.001, 1, k01 || 0.001);
        if (k === heroIdx && s === I('DIE')) dummy.scale.set(0.001, 1, 0.001);
        dummy.updateMatrix(); dies.setMatrixAt(k, dummy.matrix);
      });
      dies.instanceMatrix.needsUpdate = true;
      // the hero die lifts and grows during DIE, settles back after
      const up = s === I('DIE') ? seg(p, 0.1, 0.7) : 0;
      hero.visible = s === I('DIE');
      hero.position.set(hx, 0.02 + up * 3.2, hz);
      hero.scale.setScalar(1 + up * 3.2);
      hero.rotation.y = up * 0.5;
    } });

    // the FOUP: a shell, 25 slots, and a door
    const FW = 6.4, FH = 5.4, FD = 6.4, slot = 0.19, base = 0.45;
    const foup = new T.Group(); scene.add(foup);
    const shell = block('shell', [-FW / 2, FW / 2], [0, FH], [-FD / 2, FD / 2], 0xd8e4ec, { opacity: 0.22, parent: foup });
    const handle = block('handle', [-1.2, 1.2], [FH, FH + 0.35], [-0.5, 0.5], 0x8a97a6, { parent: foup });
    const door = block('door', [-FW / 2, FW / 2], [0, FH], [FD / 2, FD / 2 + 0.12], 0x93a6b8, { opacity: 0.55, parent: foup });
    const others = new T.InstancedMesh(new T.CylinderGeometry(R * 0.55, R * 0.55, 0.03, 64),
      new T.MeshStandardMaterial({ color: 0xa9b6c9, metalness: 0.5, roughness: 0.3 }), 24);
    foup.add(others);
    const OUR = 12;                                  // our wafer is slot 13 of 25
    const slotY = k => base + k * slot;
    items.push({ update(s, p) {
      const inLot = s >= I('LOT');
      foup.visible = inLot;
      const pin = s === I('LOT') ? seg(p, 0, 0.35) : inLot ? 1 : 0;
      setOpacity(shell, pin); setOpacity(handle, pin);
      // the other 24 wafers slide in one after another
      let n = 0;
      for (let k = 0; k < 25; k++) {
        if (k === OUR) continue;
        const t = s === I('LOT') ? Math.max(0, Math.min(1, (p - 0.3 - k * 0.018) / 0.12)) : inLot ? 1 : 0;
        dummy.position.set(0, slotY(k), (1 - t) * 9); dummy.scale.setScalar(t ? 1 : 0.001);
        dummy.updateMatrix(); others.setMatrixAt(n++, dummy.matrix);
      }
      others.instanceMatrix.needsUpdate = true;
      // our wafer shrinks into its slot
      const w = s === I('LOT') ? seg(p, 0.05, 0.45) : inLot ? 1 : 0;
      wafer.scale.setScalar(1 - 0.45 * w);
      wafer.position.set(0, w * slotY(OUR) + (inLot ? 0 : 0), w * 0);
      // FOUP: door closes, then up to the rail and along it
      const close = s === I('FOUP') ? seg(p, 0, 0.25) : 0;
      door.visible = s === I('FOUP'); setOpacity(door, close);
      door.position.z = FD / 2 + (1 - close) * 3;
      const lift = s === I('FOUP') ? seg(p, 0.3, 0.6) : 0, slide = s === I('FOUP') ? seg(p, 0.6, 1) : 0;
      const y = lift * 2.6, x = slide * 4;
      foup.position.set(x, y, 0); wafer.position.x = x; wafer.position.y += y;
    } });

    // the overhead rail and its hoist
    const rail = block('rail', [-9, 12], [10.0, 10.4], [-0.4, 0.4], 0x5b6b7a, { rough: 0.6 });
    const hoist = block('hoist', [-1.4, 1.4], [9.1, 10.0], [-1, 1], 0xe0b44c, { rough: 0.5 });
    const cable = block('cable', [-0.05, 0.05], [FH + 0.35, 9.1], [-0.05, 0.05], 0x30363d, { edges: false });
    items.push({ update(s, p) {
      const on = s === I('FOUP');
      [rail, hoist].forEach(m => setOpacity(m, on ? 1 : 0));
      const slide = on ? seg(p, 0.6, 1) : 0, lift = on ? seg(p, 0.3, 0.6) : 0;
      hoist.position.x = slide * 4;
      cable.visible = on; cable.position.x = slide * 4; cable.position.y = FH + 0.35 + lift * 2.6;
      cable.scale.y = Math.max(0.001, (9.1 - (FH + 0.35 + lift * 2.6)) / (9.1 - FH - 0.35));
    } });

    const heroAt = new T.Vector3(hx, 4.2, hz);
    const labels = [
      ['300 mm', [R * 0.72, 0.1, R * 0.72], I('WAFER'), I('DIE')],
      ['Notch', [0, 0.1, R + 0.5], I('WAFER'), I('WAFER')],
      ['One die = one chip', heroAt, I('DIE'), I('DIE')],
      ['Scribe lines', [-R * 0.55, 0.1, R * 0.35], I('DIE'), I('DIE')],
      ['Our wafer: slot 13 of 25', [FW / 2 + 1.6, slotY(OUR), 0], I('LOT'), I('LOT')],
      ['FOUP', [-FW / 2, FH * 0.8, FD / 2], I('LOT'), I('LOT')],
      ['Overhead rail', [-6, 10.2, 0], I('FOUP'), I('FOUP')],
    ];
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
