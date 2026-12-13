/* scenes3d/dft.js — what design-for-test adds to a die.
 *
 * A die with: a JTAG port (TCK, TMS, TDI, TDO) and its TAP controller; a ring of boundary-
 * scan cells, one per I/O pin; scan compression (2 scan-in pins → decompressor → 12 internal
 * chains → compactor → 2 scan-out pins); two embedded memories with a memory-BIST
 * controller and a spare row; and logic BIST (an LFSR making patterns, a MISR folding the
 * answers into a signature). Bit values and the failing cells are the lab's.
 */
(function (root) {
  'use strict';

  const DIE = { x: [-6, 6], z: [-4.5, 4.5] };
  const RING_STEP = 0.8, INSET = 0.5;
  // boundary-scan cells: clockwise around the die, starting next to TDI on the left edge
  const RING = [];
  (function () {
    const x0 = DIE.x[0] + INSET, x1 = DIE.x[1] - INSET, z0 = DIE.z[0] + INSET, z1 = DIE.z[1] - INSET;
    for (let z = z1 - 1.6; z >= z0; z -= RING_STEP) RING.push([x0, z, 'W']);
    for (let x = x0 + RING_STEP; x <= x1; x += RING_STEP) RING.push([x, z0, 'N']);
    for (let z = z0 + RING_STEP; z <= z1; z += RING_STEP) RING.push([x1, z, 'E']);
    for (let x = x1 - RING_STEP; x >= x0 + 1.6; x -= RING_STEP) RING.push([x, z1, 'S']);
  })();
  const OPEN_PIN = RING.findIndex(c => c[2] === 'E') + 4;      // a pin with no solder joint
  const IR = { len: 4, instr: [0, 0, 1, 0], name: 'EXTEST' };
  const CHAINS = 12, SCAN_IN = 2, SCAN_OUT = 2;
  const MEM = { rows: 6, cols: 10, failRow: 3, failCol: 6 };
  const TAP_PINS = ['TCK', 'TMS', 'TDI', 'TDO'];

  const STAGES = [
    { id: 'DIE', short: 'DFT parts', title: 'What design-for-test adds to a chip',
      view: { target: [0, 0, 0], dist: 19 },
      text: 'None of these blocks makes the chip faster or smarter; they exist so it can be tested. A JTAG port, a ring of boundary-scan cells on the pins, scan compression around the internal chains, and self-test engines next to the memories and the logic. Together they cost a few percent of the die area, and the designers decide how much to spend.' },
    { id: 'TAP', short: 'JTAG port', title: 'JTAG: a four-wire door into the chip', dur: 3000,
      view: { target: [-3.2, 0, 2.2], dist: 15 },
      text: `IEEE 1149.1 (JTAG) gives every chip the same small port: a clock (TCK), a mode select (TMS), data in (TDI) and data out (TDO). TMS steps a small state machine, the TAP controller. First an instruction is shifted into the instruction register, here ${IR.len} bits for ${IR.name}; the instruction decides which register sits between TDI and TDO next.` },
    { id: 'BSCAN', short: 'Boundary scan', title: 'Boundary scan: test the pins without probes', dur: 4600,
      view: { target: [0, 0, 0], dist: 18 },
      text: 'With EXTEST loaded, a cell beside every I/O pin is linked into one long chain. A pattern is shifted all the way round, driven onto the pins, and what comes back is captured and shifted out. A pin whose solder joint is open captures the wrong value. On a circuit board this tests the joints without a probe; on the tester it reaches the whole chip through four wires.' },
    { id: 'COMPRESS', short: 'Compression', title: 'Scan compression: many chains, few pins', dur: 4000,
      view: { target: [0.6, 0, -0.2], dist: 15 },
      text: `The tester feeds ${SCAN_IN} scan-in pins; an on-chip decompressor spreads them across ${CHAINS} short internal chains (real chips: hundreds). On the way out, a compactor folds the chains back into ${SCAN_OUT} pins with XOR gates. Shorter chains shift faster and need far less tester memory, with the same coverage. The catch: one unknown (X) value can spoil a compacted output, so X values are masked.` },
    { id: 'MBIST', short: 'Memory BIST', title: 'Memory BIST: the memories test themselves', dur: 4200,
      view: { target: [0, 0, 2.4], dist: 15 },
      text: 'A memory-BIST controller beside the memories runs march algorithms on every address, at full speed, using no tester patterns at all. The tester only starts it and reads the result. Here one cell fails; the controller reports its address, repair analysis assigns the spare row, and the fix is written into fuses, as on a DRAM.' },
    { id: 'LBIST', short: 'Logic BIST', title: 'Logic BIST: patterns made on chip', dur: 4200,
      view: { target: [0.6, 0, -0.2], dist: 15 },
      text: 'Logic BIST replaces the tester as well: an LFSR, a small shift register with feedback, makes pseudo-random patterns for the chains, and a MISR folds every answer into one signature. If the final signature matches the expected one, the logic passed. Because it needs no tester, the same engine can run every time the chip powers up in a car or a server.' },
  ];
  const LESSONS = { dft: 'TAP' };

  const DATA = { id: 'dft', title: 'Design for test', stages: STAGES, lessons: LESSONS, RING, OPEN_PIN, IR, CHAINS, SCAN_IN, SCAN_OUT, MEM, TAP_PINS,
    playLabel: '▶ Play', camera: { home: [3, 13, 13], target: [0, 0, 0], fit: 1.4 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, seg, I } = K;
    const items = [];
    const dummy = new T.Object3D();
    const C = { idle: new T.Color(0x8a939d), one: new T.Color(0x22c3ae), zero: new T.Color(0x2b3a55), bad: new T.Color(0xe5484d),
      ok: new T.Color(0x2fbf71), glow: new T.Color(0xe0b44c), cell: new T.Color(0x5f7186) };

    block('pkg', [-7, 7], [-0.6, -0.3], [-5.5, 5.5], 0x2f6d4a);
    block('die', [DIE.x[0], DIE.x[1]], [-0.3, 0], [DIE.z[0], DIE.z[1]], 0x55606c, { metal: 0.4, rough: 0.45 });

    // ---- JTAG pins and TAP controller (left edge, front)
    const pins = TAP_PINS.map((n, i) => block('tapPin', [-7.0, -6.2], [-0.3, -0.15], [2.4 + i * 0.5 - 0.15, 2.4 + i * 0.5 + 0.15], 0xe3b341, { edges: false, metal: 0.8 }));
    const tap = block('tap', [-5.2, -3.8], [0, 0.45], [2.3, 3.9], 0xe0b44c, { metal: 0.2 });
    const irCells = Array.from({ length: IR.len }, (_, i) => block('ir', [-3.5 + i * 0.42, -3.15 + i * 0.42], [0, 0.35], [3.3, 3.65], 0x8a939d, { edges: false }));

    // ---- boundary-scan ring
    const ringMesh = new T.InstancedMesh(new T.BoxGeometry(0.42, 0.3, 0.42), new T.MeshStandardMaterial({ roughness: 0.45 }), RING.length);
    RING.forEach(([x, z], i) => { dummy.position.set(x, 0.15, z); dummy.updateMatrix(); ringMesh.setMatrixAt(i, dummy.matrix); ringMesh.setColorAt(i, C.idle); });
    scene.add(ringMesh);

    // ---- scan compression: 2 in → decompressor → 12 chains → compactor → 2 out
    const CX0 = -1.6, CX1 = 3.2, CZ0 = -3.3, CZ1 = 0.9;
    const chainZ = i => CZ0 + i * (CZ1 - CZ0) / (CHAINS - 1);
    const dec = block('decomp', [-2.5, -2.0], [0, 0.6], [CZ0 - 0.2, CZ1 + 0.2], 0x9b7bd4);
    const cmpct = block('compactor', [3.6, 4.1], [0, 0.6], [CZ0 - 0.2, CZ1 + 0.2], 0x9b7bd4);
    for (let i = 0; i < CHAINS; i++) block('chain', [CX0, CX1], [0.05, 0.12], [chainZ(i) - 0.05, chainZ(i) + 0.05], 0xd6b25c, { edges: false });
    for (let k = 0; k < SCAN_IN; k++) block('si', [-5.0, -2.5], [0.05, 0.1], [-2.0 + k * 1.4 - 0.04, -2.0 + k * 1.4 + 0.04], 0x6ea8ff, { edges: false });
    for (let k = 0; k < SCAN_OUT; k++) block('so', [4.1, 5.0], [0.05, 0.1], [-2.0 + k * 1.4 - 0.04, -2.0 + k * 1.4 + 0.04], 0x6ea8ff, { edges: false });
    const lfsr = block('lfsr', [-3.9, -2.9], [0, 0.55], [-3.72, -3.35], 0x22c3ae);
    const misr = block('misr', [4.3, 5.0], [0, 0.55], [-3.72, -3.35], 0x22c3ae);
    const NDOT = CHAINS * 4;
    const dots = new T.InstancedMesh(new T.SphereGeometry(0.08, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), NDOT);
    scene.add(dots);

    // ---- memories and MBIST controller (front)
    const MEMS = [[-1.2, 2.0], [2.3, 2.0]];
    const mcell = new T.InstancedMesh(new T.BoxGeometry(0.24, 0.12, 0.24), new T.MeshStandardMaterial({ roughness: 0.5 }), 2 * MEM.rows * MEM.cols);
    let n = 0;
    MEMS.forEach(([mx, mz]) => {
      for (let r = 0; r < MEM.rows; r++) for (let c = 0; c < MEM.cols; c++) {
        dummy.position.set(mx + c * 0.3, 0.06, mz + r * 0.3); dummy.updateMatrix(); mcell.setMatrixAt(n, dummy.matrix); mcell.setColorAt(n++, C.cell);
      }
    });
    scene.add(mcell);
    const spare = block('spare', [MEMS[0][0] - 0.12, MEMS[0][0] + (MEM.cols - 1) * 0.3 + 0.12], [0, 0.12], [MEMS[0][1] + MEM.rows * 0.3 - 0.12, MEMS[0][1] + MEM.rows * 0.3 + 0.12], 0x5f7186, { edges: false });
    const mbist = block('mbist', [-3.4, -2.2], [0, 0.5], [1.6, 2.9], 0xe5484d);
    mbist.material.color.set(0xc0566a);

    const setRing = (i, col) => ringMesh.setColorAt(i, col);

    items.push({ update(s, p, t) {
      // TAP + IR
      const tapOn = s === I('TAP') || s === I('BSCAN') || s === I('MBIST') || s === I('LBIST');
      [tap, ...pins].forEach(m => m.material.emissive.setRGB(tapOn ? 0.25 : 0, tapOn ? 0.2 : 0, 0));
      const irK = s < I('TAP') ? 0 : s === I('TAP') ? Math.floor(seg(p, 0.1, 0.9) * IR.len + (p > 0.9 ? 1 : 0)) : IR.len;
      irCells.forEach((m, i) => m.material.color.copy(i < irK ? (IR.instr[IR.len - irK + i] ? C.one : C.zero) : C.idle));

      // boundary ring: shift a pattern round, then capture; the open pin comes back wrong
      if (s === I('BSCAN')) {
        const k = Math.floor(seg(p, 0.05, 0.6) * RING.length), cap = p > 0.68;
        RING.forEach((c, i) => setRing(i, cap ? (i === OPEN_PIN ? C.bad : C.ok) : i < k ? (i % 3 ? C.one : C.zero) : C.idle));
      } else RING.forEach((c, i) => setRing(i, s > I('BSCAN') && i === OPEN_PIN ? C.bad : s > I('BSCAN') ? C.ok : C.idle));
      ringMesh.instanceColor.needsUpdate = true;

      // chains: dots flow in COMPRESS (from the scan pins) and in LBIST (from the LFSR)
      const flow = s === I('COMPRESS') || s === I('LBIST');
      dots.visible = flow;
      if (flow) {
        for (let i = 0; i < NDOT; i++) {
          const ch = i % CHAINS, u = ((t / 2600) + Math.floor(i / CHAINS) / 4 + ch * 0.013) % 1;
          dummy.position.set(CX0 + u * (CX1 - CX0), 0.2, chainZ(ch)); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix);
        }
        dots.instanceMatrix.needsUpdate = true;
        dots.material.color.set(s === I('LBIST') ? 0x22c3ae : 0x6ea8ff);
      }
      [dec, cmpct].forEach(m => m.material.emissive.setRGB(s === I('COMPRESS') ? 0.2 : 0, 0, s === I('COMPRESS') ? 0.25 : 0));
      [lfsr, misr].forEach(m => m.material.emissive.setRGB(0, s === I('LBIST') ? 0.3 : 0, s === I('LBIST') ? 0.25 : 0));

      // memory BIST: sweep the rows, one fail, then the spare row takes over
      let mi = 0;
      const sweep = s === I('MBIST') ? seg(p, 0.05, 0.6) * MEM.rows : s > I('MBIST') ? MEM.rows : -1;
      const repaired = s > I('MBIST') || (s === I('MBIST') && p > 0.75);
      MEMS.forEach((m, b) => {
        for (let r = 0; r < MEM.rows; r++) for (let c = 0; c < MEM.cols; c++) {
          const fail = b === 0 && r === MEM.failRow && c === MEM.failCol;
          let col = C.cell;
          if (sweep >= 0 && r < sweep) col = fail ? C.bad : C.ok;
          if (sweep >= 0 && Math.floor(sweep) === r && s === I('MBIST') && p < 0.6) col = C.glow;
          if (repaired && b === 0 && r === MEM.failRow) col = C.idle;
          mcell.setColorAt(mi++, col);
        }
      });
      mcell.instanceColor.needsUpdate = true;
      spare.material.color.copy(repaired ? C.ok : C.cell);
      mbist.material.emissive.setRGB(s === I('MBIST') ? 0.3 : 0, s === I('MBIST') ? 0.1 : 0, 0);
    } });

    const [ox, oz] = RING[OPEN_PIN];
    const labels = [
      ['JTAG port', [-6.6, 0.5, 4.5], I('DIE'), I('DIE')],
      ['TAP controller', [-4.5, 0.9, 3.1], I('DIE'), I('TAP')],
      ['Boundary-scan cells', [0, 0.7, DIE.z[0] + 0.2], I('DIE'), I('DIE')],
      ['Scan compression', [0.8, 0.8, -1.2], I('DIE'), I('DIE')],
      ['Memories + BIST', [0.5, 0.6, 4.2], I('DIE'), I('DIE')],
      ['TCK · TMS · TDI · TDO', [-6.6, 0.4, 4.6], I('TAP'), I('TAP')],
      [`Instruction register: ${IR.name}`, [-2.9, 0.9, 3.5], I('TAP'), I('TAP')],
      ['Open joint: wrong value captured', [ox + 0.3, 0.8, oz], I('BSCAN'), I('BSCAN'), () => true],
      [`${SCAN_IN} scan-in pins`, [-4.2, 0.5, -1.3], I('COMPRESS'), I('COMPRESS')],
      ['Decompressor', [-2.2, 1.0, CZ0 - 0.6], I('COMPRESS'), I('COMPRESS')],
      [`${CHAINS} short chains`, [0.8, 0.6, CZ1 + 0.4], I('COMPRESS'), I('COMPRESS')],
      ['Compactor (XOR)', [3.9, 1.0, CZ0 - 0.6], I('COMPRESS'), I('COMPRESS')],
      ['MBIST controller', [-2.8, 0.9, 1.9], I('MBIST'), I('MBIST')],
      ['Failing cell', [MEMS[0][0] + MEM.failCol * 0.3, 0.6, MEMS[0][1] + MEM.failRow * 0.3], I('MBIST'), I('MBIST')],
      ['Spare row takes over', [MEMS[0][0] + 1.3, 0.5, MEMS[0][1] + MEM.rows * 0.3 + 0.5], I('MBIST'), I('MBIST'), () => spare.material.color.g > 0.6],
      ['LFSR: makes patterns', [-3.4, 1.0, -4.5], I('LBIST'), I('LBIST')],
      ['MISR: signature matches → pass', [4.6, 1.0, -4.5], I('LBIST'), I('LBIST')],
    ];
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
