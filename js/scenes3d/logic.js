/* scenes3d/logic.js — a CPU / GPU die at sort: scan test, a failing core, harvest, speed bin.
 *
 * An 8-core die with a shared cache. One core carries a stuck-at fault in its logic.
 * Scan view: four of that core's scan chains (real cores have hundreds), 12 flops each.
 * A pattern is shifted in, one capture clock fires, the result is shifted out and
 * compared with the expected values; the fault flips one captured bit. Then the bad core
 * is fused off (with one good core, to make a standard 6-core model), and an Fmax search
 * on the enabled cores sets the speed bin. Frequencies are the lab's, not a real product's.
 */
(function (root) {
  'use strict';

  const SX = 20;                                  // where the scan view sits
  const CHAINS = 4, FLOPS = 12;
  const FAULT = { chain: 2, flop: 7 };            // 0-based; labels count from 1
  const BAD_CORE = 5, SPARE_OFF = 7;              // core 6 is bad, core 8 is switched off to match
  const FMAX = [5.2, 5.05, 5.3, 4.82, 5.15, 0, 5.25, 5.1];   // GHz at nominal voltage
  const SKUS = [{ name: 'top model', ghz: 5.0 }, { name: 'next model', ghz: 4.6 }];
  const enabled = FMAX.map((f, i) => i !== BAD_CORE && i !== SPARE_OFF);
  const slowest = Math.min(...FMAX.filter((f, i) => enabled[i]));
  const sku = SKUS.find(s => slowest >= s.ghz);

  const STAGES = [
    { id: 'DIE', short: 'Die', title: 'A CPU die: eight cores and a cache',
      view: { target: [0, 0, 0], dist: 17 },
      text: 'A processor die is mostly logic: eight cores around a large shared cache, with I/O at the edges. GPUs are the same idea with many more, smaller compute units. The cache is memory, so it gets memory-style tests and repair; the cores need something else, because their billions of transistors sit behind a few thousand pins.' },
    { id: 'CHAINS', short: 'Scan chains', title: 'Inside a core: flops stitched into scan chains',
      view: { target: [SX + 0.6, 0, 0.3], dist: 19 },
      text: 'Logic is flip-flops with combinational logic between them. Design-for-test (DFT) adds a test mode that links the flops into long shift registers, the scan chains. This view shows four chains of twelve; a real core has hundreds of chains, each hundreds of flops long.' },
    { id: 'SHIFT', short: 'Shift in', title: 'Shift in: load a pattern into every flop', dur: 3200,
      view: { target: [SX + 0.6, 0, 0.3], dist: 19 },
      text: 'In scan mode the tester clocks a test pattern in through the scan-in pins, one bit per clock per chain, until every flop holds a chosen value. The patterns come from ATPG software, which picks them to reach as many possible faults as it can.' },
    { id: 'CAPTURE', short: 'Capture', title: 'Capture: one functional clock', dur: 2400,
      view: { target: [SX + 0.6, 0, 0.3], dist: 19 },
      text: 'The chip switches back to normal mode for one clock (two, launch and capture, for an at-speed test). The logic computes from the loaded values and every flop captures its answer. Here one node in the logic is stuck at 0, so one flop captures the wrong bit.' },
    { id: 'UNLOAD', short: 'Shift out', title: 'Shift out and compare', dur: 3400,
      view: { target: [SX + 2.6, 0, 0.3], dist: 21 },
      text: 'The captured values shift out through the scan-out pins while the next pattern shifts in, and the tester compares every bit with the expected value. One mismatch: chain 3, flop 8. Diagnosis software traces back through the logic that feeds that flop to list where the defect can be.' },
    { id: 'HARVEST', short: 'Harvest', title: 'Harvest: fuse off the bad core',
      view: { target: [0, 0, 0], dist: 17 },
      text: 'One failing core does not scrap the die. Fuses switch core 6 off, and core 8 with it, so the part matches a standard 6-core model. This is called harvesting, and it is why one die design becomes a whole product family. Before it, the cache ran memory BIST, and a few spare rows repaired it, as on a DRAM.' },
    { id: 'SPEED', short: 'Speed bin', title: 'Speed bin: the slowest core decides', dur: 4200,
      view: { target: [0, 1.4, 0], dist: 19 },
      text: `The tester raises the clock on each enabled core until it fails (an Fmax search; a Vmin search does the same with voltage). The slowest enabled core reaches ${slowest} GHz: too slow for the ${SKUS[0].name} at ${SKUS[0].ghz} GHz, enough for the ${sku.name} at ${sku.ghz} GHz. Sort measures it; final test on the packaged part confirms the bin.` },
  ];
  const LESSONS = { 'logic-test': 'SHIFT' };

  const DATA = { id: 'logic', title: 'A CPU die at test', stages: STAGES, lessons: LESSONS,
    CHAINS, FLOPS, FAULT, BAD_CORE, SPARE_OFF, FMAX, SKUS, enabled, slowest, sku,
    playLabel: '▶ Play', camera: { home: [6, 11, 14], target: [0, 0, 0], fit: 1.5 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, seg, I } = K;
    const items = [];
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ---------------------------------------------------------------- the die
    block('package', [-6, 6], [-0.6, -0.25], [-4.5, 4.5], 0x2f6d4a);
    block('die', [-5, 5], [-0.25, 0], [-3.6, 3.6], 0x55606c, { metal: 0.4, rough: 0.4 });
    block('io', [-4.85, 4.85], [0, 0.06], [-3.45, -3.0], 0x8a7a3a, { edges: false });
    block('io2', [-4.85, 4.85], [0, 0.06], [3.0, 3.45], 0x8a7a3a, { edges: false });
    const cache = block('cache', [-4.6, 4.6], [0, 0.22], [-0.7, 0.7], 0x7d6aa8, { rough: 0.5 });
    const cores = [];
    for (let i = 0; i < 8; i++) {
      const col = i % 4, row = i < 4 ? -1 : 1;
      const x0 = -4.6 + col * 2.35, z0 = row < 0 ? -2.8 : 0.95;
      cores.push(block('core', [x0, x0 + 2.15], [0, 0.4], [z0, z0 + 1.85], 0x4a78c2, { rough: 0.45 }));
    }
    const coreCenter = i => [cores[i].position.x, 0.4, cores[i].position.z];
    const C = { core: new T.Color(0x4a78c2), pass: new T.Color(0x2fbf71), fail: new T.Color(0xe5484d), off: new T.Color(0x6b7480),
      search: new T.Color(0xe0b44c), zero: new T.Color(0x2b3a55), one: new T.Color(0x22c3ae), unk: new T.Color(0x9aa5b1), flash: new T.Color(0xffffff) };

    // Fmax bars above each core, and the two model thresholds
    const H = f => Math.max(0.001, (f - 4.0) * 2.2);
    const bars = FMAX.map((f, i) => {
      const [x, , z] = coreCenter(i);
      return block('fmax', [x - 0.35, x + 0.35], [0.4, 1.4], [z - 0.35, z + 0.35], 0xe0b44c, { edges: false });
    });
    const planes = SKUS.map((s, k) => block('sku', [-5.2, 5.2], [0.4 + H(s.ghz), 0.42 + H(s.ghz)], [-3.8, 3.8], k ? 0x22c3ae : 0x2fbf71, { edges: false, opacity: 0.18 }));

    // ---------------------------------------------------------------- the scan view
    const DX = 0.95, DZ = 1.5;
    const X = i => SX - (FLOPS - 1) * DX / 2 + i * DX, Z = c => (c - (CHAINS - 1) / 2) * DZ;
    const flopGeo = new T.BoxGeometry(0.5, 0.5, 0.5); flopGeo.translate(0, 0.25, 0);
    const flops = new T.InstancedMesh(flopGeo, new T.MeshStandardMaterial({ roughness: 0.4 }), CHAINS * FLOPS);
    scene.add(flops);
    const dummy = new T.Object3D();
    for (let c = 0; c < CHAINS; c++) for (let i = 0; i < FLOPS; i++) {
      dummy.position.set(X(i), 0, Z(c)); dummy.updateMatrix(); flops.setMatrixAt(c * FLOPS + i, dummy.matrix);
    }
    block('board', [X(0) - 1.6, X(FLOPS - 1) + 6.0], [-0.2, 0], [Z(0) - 1.1, Z(CHAINS - 1) + 1.1], 0x3a4652);
    for (let c = 0; c < CHAINS; c++) {
      block('chain', [X(0) - 1.1, X(FLOPS - 1) + 1.1], [0.1, 0.16], [Z(c) - 0.04, Z(c) + 0.04], 0xe0b44c, { edges: false });
      block('si', [X(0) - 1.4, X(0) - 1.0], [0, 0.3], [Z(c) - 0.2, Z(c) + 0.2], 0x8a939d);
      block('so', [X(FLOPS - 1) + 1.0, X(FLOPS - 1) + 1.4], [0, 0.3], [Z(c) - 0.2, Z(c) + 0.2], 0x8a939d);
    }
    // combinational logic between the chains, and the fault in it
    const cloudMat = new T.MeshStandardMaterial({ color: 0x9b7bd4, transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.6 });
    const clouds = [];
    for (let c = 0; c < CHAINS - 1; c++) for (let k = 0; k < 4; k++) {
      const m = new T.Mesh(new T.SphereGeometry(1, 20, 14), cloudMat);
      m.scale.set(1.15, 0.28, 0.45); m.position.set(X(1.5 + k * 3), 0.35, (Z(c) + Z(c + 1)) / 2); scene.add(m); clouds.push(m);
    }
    const fault = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), new T.MeshStandardMaterial({ color: 0xe5484d, emissive: 0x5a0000 }));
    fault.position.set(X(FAULT.flop) - 0.5, 0.4, (Z(FAULT.chain) + Z(FAULT.chain - 1)) / 2); scene.add(fault);

    // compare tiles past scan-out: one per bit that comes out
    const tileGeo = new T.BoxGeometry(0.28, 0.14, 0.7); tileGeo.translate(0, 0.04, 0);
    const tiles = new T.InstancedMesh(tileGeo, new T.MeshStandardMaterial({ roughness: 0.5 }), CHAINS * FLOPS);
    scene.add(tiles);
    for (let c = 0; c < CHAINS; c++) for (let j = 0; j < FLOPS; j++) {
      dummy.position.set(X(FLOPS - 1) + 1.9 + j * 0.34, 0, Z(c)); dummy.updateMatrix(); tiles.setMatrixAt(c * FLOPS + j, dummy.matrix);
    }

    // the pattern, the good machine's response, and what this die captures
    const P = [], E = [], A = [];
    for (let c = 0; c < CHAINS; c++) {
      P.push([]); E.push([]); A.push([]);
      for (let i = 0; i < FLOPS; i++) {
        P[c].push(rnd() < 0.5 ? 1 : 0); E[c].push(rnd() < 0.5 ? 1 : 0);
        A[c].push(c === FAULT.chain && i === FAULT.flop ? 0 : E[c][i]);
      }
    }
    E[FAULT.chain][FAULT.flop] = 1;                     // the good machine expects 1; stuck-at-0 gives 0
    const bit = b => (b == null ? C.unk : b ? C.one : C.zero);

    items.push({ update(s, p, t) {
      const scanView = s >= I('CHAINS') && s <= I('UNLOAD');
      // ---- flops
      for (let c = 0; c < CHAINS; c++) for (let i = 0; i < FLOPS; i++) {
        let v = null, col = null;
        if (s === I('SHIFT')) { const k = Math.floor(seg(p, 0.03, 0.97) * FLOPS + (p > 0.97 ? 1 : 0)); v = i < k ? P[c][FLOPS - k + i] : null; }
        else if (s === I('CAPTURE')) {
          const f = seg(p, 0.25, 0.45);
          v = f < 1 ? P[c][i] : A[c][i];
          if (p > 0.25 && p < 0.5) col = C.flash;
        } else if (s === I('UNLOAD')) { const k = Math.floor(seg(p, 0.03, 0.97) * FLOPS + (p > 0.97 ? 1 : 0)); v = i >= k ? A[c][i - k] : P[c][(i + 5) % FLOPS]; }
        else if (s > I('UNLOAD')) v = A[c][i];
        flops.setColorAt(c * FLOPS + i, col || bit(v));
      }
      flops.instanceColor.needsUpdate = true;
      // ---- compare tiles: bits leave the last flop first
      const out = s === I('UNLOAD') ? Math.floor(seg(p, 0.03, 0.97) * FLOPS + (p > 0.97 ? 1 : 0)) : s > I('UNLOAD') ? FLOPS : 0;
      for (let c = 0; c < CHAINS; c++) for (let j = 0; j < FLOPS; j++) {
        const i = FLOPS - 1 - j;
        tiles.setColorAt(c * FLOPS + j, j < out ? (A[c][i] === E[c][i] ? C.pass : C.fail) : C.unk);
      }
      tiles.instanceColor.needsUpdate = true;
      tiles.visible = s >= I('UNLOAD');
      fault.visible = s >= I('CAPTURE') && scanView;
      fault.scale.setScalar(1 + 0.25 * Math.sin(t / 120));
      cloudMat.opacity = s === I('CAPTURE') && p > 0.25 && p < 0.5 ? 0.5 : 0.22;

      // ---- cores on the die
      cores.forEach((m, i) => {
        let c = C.core, h = 1;
        if (s === I('CHAINS') || s === I('SHIFT') || s === I('CAPTURE') || s === I('UNLOAD')) c = i === BAD_CORE ? C.search : C.core;
        if (s >= I('HARVEST')) {
          const off = i === BAD_CORE || i === SPARE_OFF;
          const k = s === I('HARVEST') ? seg(p, 0.35, 0.75) : 1;
          if (i === BAD_CORE) c = s === I('HARVEST') && k < 1 ? C.fail.clone().lerp(C.off, k) : C.off;
          else if (off) c = C.pass.clone().lerp(C.off, k);
          else c = C.pass;
          if (off) h = 1 - 0.6 * k;
        }
        m.material.color.copy(c); m.scale.y = h;
      });
      cache.material.color.set(s >= I('HARVEST') ? 0x2fbf71 : 0x7d6aa8);

      // ---- Fmax search
      bars.forEach((b, i) => {
        const on = s === I('SPEED') && enabled[i];
        b.visible = on || (s > I('SPEED') && enabled[i]);
        if (!b.visible) return;
        const k = s === I('SPEED') ? seg(p, 0.05 + i * 0.03, 0.75 + i * 0.03) : 1;
        const f = Math.min(FMAX[i], 4.0 + 0.1 * Math.floor(k * 14));
        b.scale.y = H(f); b.position.y = 0.4;
        const done = f >= FMAX[i] - 1e-9;
        b.material.color.copy(!done ? C.search : FMAX[i] === slowest && p > 0.8 ? C.fail : C.one);
      });
      planes.forEach(m => { m.visible = s === I('SPEED'); });
    } });

    const [lx, , lz] = coreCenter(BAD_CORE), [ox, , oz] = coreCenter(SPARE_OFF), [sx, , sz] = coreCenter(FMAX.indexOf(slowest));
    const labels = [
      ['Core', [cores[0].position.x, 0.9, cores[0].position.z], I('DIE'), I('DIE')],
      ['Shared cache (L3)', [0, 0.6, 0], I('DIE'), I('DIE')],
      ['I/O', [-4.2, 0.4, -3.9], I('DIE'), I('DIE')],
      [`Core ${BAD_CORE + 1}: scan view, 4 of its chains`, [SX, 0.4, Z(CHAINS - 1) + 1.6], I('CHAINS'), I('UNLOAD')],
      ['Flip-flop', [X(0), 0.9, Z(0) - 0.6], I('CHAINS'), I('CHAINS')],
      ['Logic between the flops', [X(5), 0.9, (Z(0) + Z(1)) / 2], I('CHAINS'), I('CHAINS')],
      ['Scan in', [X(0) - 1.2, 0.7, Z(0) - 0.9], I('CHAINS'), I('SHIFT')],
      ['Scan out', [X(FLOPS - 1) + 1.2, 0.7, Z(0) - 0.9], I('CHAINS'), I('CHAINS')],
      ['Stuck-at-0 node', [fault.position.x, 1.0, fault.position.z], I('CAPTURE'), I('CAPTURE')],
      [`Mismatch: chain ${FAULT.chain + 1}, flop ${FAULT.flop + 1}`, [X(FLOPS - 1) + 5.2, 0.9, Z(FAULT.chain)], I('UNLOAD'), I('UNLOAD'), () => true],
      ['Expected vs captured', [X(FLOPS - 1) + 3.8, 0.5, Z(CHAINS - 1) + 1.2], I('UNLOAD'), I('UNLOAD')],
      [`Core ${BAD_CORE + 1}: failed scan, fused off`, [lx, 0.8, lz + 1.2], I('HARVEST'), I('HARVEST')],
      [`Core ${SPARE_OFF + 1}: good, fused off to make 6 cores`, [ox, 0.8, oz + 1.2], I('HARVEST'), I('HARVEST')],
      ['Cache: MBIST, repaired', [-2.2, 0.6, 0], I('HARVEST'), I('HARVEST')],
      [`${SKUS[0].name}: ≥ ${SKUS[0].ghz} GHz`, [-5.6, 0.6 + H(SKUS[0].ghz), -3.6], I('SPEED'), I('SPEED')],
      [`${SKUS[1].name}: ≥ ${SKUS[1].ghz} GHz`, [-5.6, 0.6 + H(SKUS[1].ghz), -3.6], I('SPEED'), I('SPEED')],
      [`Slowest core: ${slowest} GHz`, [sx, 0.9 + H(slowest), sz], I('SPEED'), I('SPEED')],
    ];
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
