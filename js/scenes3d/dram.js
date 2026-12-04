/* scenes3d/dram.js — a small DRAM array: march test, fail bitmap, spare-row repair.
 *
 * 8 rows × 12 columns of cells (a capacitor each), plus one spare row and one spare
 * column. Two faults are planted: one cell stuck at 0, and one row whose word line is
 * broken so none of its cells will take a 1. The test is the start of March C-:
 * w0 everywhere, then ⇑(r0, w1), then ⇑(r1, w0). A stuck-at-0 cell reads its 0 back
 * correctly, so it only fails when the test expects a 1.
 */
(function (root) {
  'use strict';

  const ROWS = 8, COLS = 12;
  const STUCK = { r: 2, c: 8 }, BAD_ROW = 5;
  const STAGES = [
    { id: 'ARRAY', short: 'Array', title: 'A DRAM array: rows and columns of cells',
      view: { target: [0, -1.4, 1.2], dist: 17 },
      text: 'Each cell is one transistor and one tiny capacitor; a charged capacitor is a 1. A word line runs along each row and turns its cells on; a bit line runs down each column and carries the data. This array also has a spare row and a spare column, kept unused for repair.' },
    { id: 'W0', short: 'w0', title: 'March step 1: write 0 everywhere', dur: 3000,
      text: 'The tester\'s pattern generator walks every address and writes a 0. March tests always start from a known state, so any later surprise is the cell\'s fault, not the test\'s.' },
    { id: 'R0W1', short: '⇑ r0 w1', title: 'March step 2: ⇑ read 0, write 1', dur: 3400,
      text: 'Going up through the addresses, each cell is read (expecting 0) and then written with a 1. Every cell reads its 0 correctly — including the two faulty ones, which simply never take the 1. Nothing has failed yet.' },
    { id: 'R1W0', short: '⇑ r1 w0', title: 'March step 3: ⇑ read 1, write 0', dur: 3400,
      text: 'Up again: read (expecting 1), then write 0. Now the faulty cells give themselves away: they read 0 where the test expects 1. March C- goes on with the same pair going down the addresses, which catches cells that disturb their neighbours.' },
    { id: 'MAP', short: 'Bitmap', title: 'The fail bitmap', view: { target: [0, -1.4, 1.2], dist: 16.5 },
      text: 'The tester records every failing address. Plotted as a bitmap, the shape points at the cause: one cell alone is usually a defect in that cell; a whole failing row points at its word line; a whole column would point at a bit line or sense amplifier.' },
    { id: 'REPAIR', short: 'Repair', title: 'Repair: swap in the spares',
      text: 'Repair analysis covers every failing cell with the spares it has: the failing row is replaced by the spare row, and the single bad cell\'s column by the spare column. Fuses are blown so those addresses are rerouted to the spares from now on.' },
    { id: 'RETEST', short: 'Retest', title: 'Retest: every address passes',
      text: 'The die is tested again through the new address map and every address passes, so it ships. With more failing lines than spares it would have been scrapped. That is why memory yield is counted after repair, and why engineers watch how many spares each die uses.' },
  ];
  const LESSONS = { 'memory-test': 'R0W1' };

  const DATA = { id: 'dram', title: 'A DRAM array', stages: STAGES, lessons: LESSONS, ROWS, COLS, STUCK, BAD_ROW,
    playLabel: '▶ Play', camera: { home: [7.5, 9.1, 13.1], target: [0, -1.4, 1.2], fit: 1.75 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, setOpacity, seg, I } = K;
    const items = [];
    const P = 0.82;                                     // cell pitch
    const R_ALL = ROWS + 1, C_ALL = COLS + 1;           // with the spare row / column
    const X = c => (c - (C_ALL - 1) / 2) * P, Z = r => (r - (R_ALL - 1) / 2) * P;
    const isSpareRow = r => r === ROWS, isSpareCol = c => c === COLS;
    const faulty = (r, c) => r === BAD_ROW && c < COLS || r === STUCK.r && c === STUCK.c;

    // substrate plate, word lines (rows) and bit lines (columns)
    block('plate', [X(0) - 0.6, X(C_ALL - 1) + 0.6], [-0.35, -0.12], [Z(0) - 0.6, Z(R_ALL - 1) + 0.6], 0xa7b5c2);
    const wl = [], bl = [];
    for (let r = 0; r < R_ALL; r++) wl.push(block('wl', [X(0) - 0.45, X(C_ALL - 1) + 0.45], [-0.12, -0.04], [Z(r) - 0.06, Z(r) + 0.06], isSpareRow(r) ? 0x8b95a1 : 0x4a78c2, { edges: false }));
    for (let c = 0; c < C_ALL; c++) bl.push(block('bl', [X(c) + 0.25, X(c) + 0.33], [-0.04, 0.02], [Z(0) - 0.45, Z(R_ALL - 1) + 0.45], isSpareCol(c) ? 0x8b95a1 : 0xc77b4a, { edges: false }));

    // the cells: one capacitor each, coloured by state
    const N = R_ALL * C_ALL;
    const capGeo = new T.CylinderGeometry(0.2, 0.2, 0.75, 16); capGeo.translate(0, 0.375 + 0.02, 0);
    const caps = new T.InstancedMesh(capGeo, new T.MeshStandardMaterial({ roughness: 0.45, metalness: 0.15 }), N);
    scene.add(caps);
    const dummy = new T.Object3D(), col = new T.Color();
    const idx = (r, c) => r * C_ALL + c;
    const C = { unknown: new T.Color(0x9aa5b1), zero: new T.Color(0x2b3a55), one: new T.Color(0x22c3ae),
      cursor: new T.Color(0xffe27a), fail: new T.Color(0xe5484d), ghost: new T.Color(0xe3e9ee),
      spare: new T.Color(0xc9d1d9), pass: new T.Color(0x2fbf71), off: new T.Color(0xb6bec7) };
    const place = (r, c, h) => { dummy.position.set(X(c), 0, Z(r)); dummy.scale.set(1, h, 1); dummy.updateMatrix(); caps.setMatrixAt(idx(r, c), dummy.matrix); };
    for (let r = 0; r < R_ALL; r++) for (let c = 0; c < C_ALL; c++) place(r, c, 1);

    // fuses at the array edge, blown at repair
    const fuses = [0, 1].map(k => block('fuse', [X(C_ALL - 1) + 1.0, X(C_ALL - 1) + 1.5], [-0.12, 0.2], [Z(k * 3) - 0.25, Z(k * 3) + 0.25], 0xe0b44c));
    const cursor = block('cursor', [-0.32, 0.32], [0, 0.05], [-0.32, 0.32], 0xffe27a, { edges: false });

    const main = [];                                     // addresses in order, main array only
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) main.push([r, c]);

    items.push({ update(s, p, t) {
      const sweep = s === I('W0') || s === I('R0W1') || s === I('R1W0');
      const at = sweep ? Math.min(main.length, Math.floor(seg(p, 0.03, 0.97) * main.length + (p > 0.97 ? 1 : 0))) : 0;
      cursor.visible = sweep && at < main.length;
      if (cursor.visible) { const [r, c] = main[at]; cursor.position.set(X(c), 0.85 + 0.03 * Math.sin(t / 50), Z(r)); }
      const done = k => k < at;                          // address k already passed this sweep
      const repaired = s >= I('REPAIR');
      const fuseOn = s === I('REPAIR') ? seg(p, 0.5, 0.7) : repaired ? 1 : 0;
      fuses.forEach(f => { f.material.color.set(fuseOn > 0.5 ? 0x5b2f12 : 0xe0b44c); f.scale.y = 1 - 0.6 * fuseOn; });

      for (let r = 0; r < R_ALL; r++) for (let c = 0; c < C_ALL; c++) {
        const k = r < ROWS && c < COLS ? r * COLS + c : -1;
        let cl = C.unknown, h = 1;
        const spare = isSpareRow(r) || isSpareCol(c);
        if (spare) {
          cl = repaired ? (s === I('RETEST') && seg(p, 0.2, 0.6) > 0 ? C.pass : C.one) : C.spare;
          if (s === I('REPAIR')) cl = col.copy(C.spare).lerp(C.one, seg(p, 0.4, 0.9)).clone();
          h = repaired ? 1 : 0.55;
        } else {
          const bad = faulty(r, c);
          if (s === I('ARRAY')) cl = C.unknown;
          else if (s === I('W0')) cl = done(k) ? C.zero : C.unknown;
          else if (s === I('R0W1')) cl = done(k) && !bad ? C.one : C.zero;
          else if (s === I('R1W0')) cl = done(k) ? (bad ? C.fail : C.zero) : (bad ? C.zero : C.one);
          else if (s === I('MAP')) cl = bad ? C.fail : col.copy(C.zero).lerp(C.ghost, seg(p, 0, 0.6)).clone();
          else {                                         // REPAIR / RETEST: the replaced lines switch off
            const off = r === BAD_ROW || c === STUCK.c;
            if (off) { cl = C.off; h = s === I('REPAIR') ? 1 - 0.6 * seg(p, 0.2, 0.6) : 0.4; }
            else cl = s === I('RETEST') && seg(p, 0.2, 0.6) > 0 ? C.pass : C.ghost;
          }
        }
        caps.setColorAt(idx(r, c), cl); place(r, c, h);
      }
      caps.instanceColor.needsUpdate = true; caps.instanceMatrix.needsUpdate = true;
      // dim the word line and bit line that were replaced
      wl[BAD_ROW].material.color.set(repaired ? 0xb6bec7 : 0x4a78c2);
      bl[STUCK.c].material.color.set(repaired ? 0xb6bec7 : 0xc77b4a);
      wl[ROWS].material.color.set(repaired ? 0x4a78c2 : 0x8b95a1);
      bl[COLS].material.color.set(repaired ? 0xc77b4a : 0x8b95a1);
    } });

    const top = 1.15;
    const labels = [
      ['Cell (capacitor)', [X(0), top, Z(ROWS - 1)], I('ARRAY'), I('W0')],
      ['Word line (row)', [X(0) - 1.6, 0, Z(1)], I('ARRAY'), I('ARRAY')],
      ['Bit line (column)', [X(3), 0, Z(R_ALL - 1) + 1.1], I('ARRAY'), I('ARRAY')],
      ['Spare row', [X(C_ALL - 1) + 1.6, 0.3, Z(ROWS)], I('ARRAY'), 99],
      ['Spare column', [X(COLS), top, Z(0) - 1.1], I('ARRAY'), 99],
      ['Single-bit fail', [X(STUCK.c), top + 0.3, Z(STUCK.r)], I('R1W0'), I('MAP')],
      ['Row fail: word line', [X(1), top + 0.3, Z(BAD_ROW)], I('R1W0'), I('MAP')],
      ['Fuses', [X(C_ALL - 1) + 1.3, 0.6, Z(1.5)], I('REPAIR'), I('REPAIR')],
      ['Row 6 → spare row', [X(1), top, Z(BAD_ROW)], I('REPAIR'), I('RETEST')],
      ['Column 9 → spare column', [X(STUCK.c), top, Z(0) - 0.9], I('REPAIR'), I('RETEST')],
    ];
    void setOpacity;
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
