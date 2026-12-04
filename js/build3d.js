/* build3d.js — one transistor, built in 3D, one process step at a time.
 *
 * A cut-away block of silicon. Each of the lab's process steps adds, cuts or changes a
 * layer, in the same order as the engine's STEPS: oxide grows, a gate layer and resist go
 * on, light through a mask patterns the resist, etch cuts the gate, ions dope the source
 * and drain, anneal activates them, dielectric covers it all, polish flattens it, contacts
 * and metal wire it up, and probe needles test it.
 *
 * Two parts:
 *   - STAGES and LESSON_STAGE: plain data, exported for node tests (no DOM, no WebGL);
 *   - the viewer: loads vendor/three/fab-three.min.js on first use, then mounts a scene
 *     into the lesson's figure box. Without WebGL the course falls back to the 2D
 *     'layers' drawing (see iso.js FIG.build3d).
 */
(function (root) {
  'use strict';

  // engine step ids, in process order; 'BARE' is the starting wafer
  const STAGES = [
    { id: 'BARE', step: null, short: 'Start', title: 'Bare silicon',
      text: 'A slice of a single silicon crystal, lightly doped p-type. Everything else is built on top of it or into it.' },
    { id: 'OX', step: 'OX', short: 'Oxidation', title: '1 · Oxidation: grow the gate oxide',
      text: 'In a hot furnace, oxygen reacts with the silicon surface and grows a thin layer of glass (SiO₂). This becomes the gate insulator: too thin and the transistor leaks, too thick and it switches slowly.' },
    { id: 'LITHO', step: 'LITHO', short: 'Litho', title: '2 · Lithography: draw the gate',
      text: 'A gate layer (polysilicon) is deposited and coated with resist. UV light through a mask exposes the resist everywhere except under the dark gate line, and the developer washes the exposed resist away. Only a stripe of resist is left, marking where the gate will be.' },
    { id: 'ETCH', step: 'ETCH', short: 'Etch', title: '3 · Etch: cut the gate',
      text: 'Plasma etch removes the gate layer wherever resist does not protect it, then the resist is stripped. What is left is the gate. Its width — the gate length — is the number litho and etch fight to hold.' },
    { id: 'IMPL', step: 'IMPL', short: 'Implant', title: '4 · Implant: dope source and drain',
      text: 'An ion beam fires dopant atoms into the silicon. The gate blocks them, so the doped regions line up on either side of it by themselves — the source and the drain.' },
    { id: 'ANNEAL', step: 'ANNEAL', short: 'Anneal', title: '5 · Anneal: switch the dopants on',
      text: 'A few seconds at about 1,050 °C repairs the crystal damage and moves the dopant atoms into the lattice, where they conduct. Too long, and they spread under the gate.' },
    { id: 'CVD', step: 'CVD', short: 'Deposition', title: '6 · Deposition: cover with insulator',
      text: 'A thick layer of insulator (the interlayer dielectric) is deposited over everything. It follows the shape underneath, so it bulges over the gate.' },
    { id: 'CMP', step: 'CMP', short: 'Polish', title: '7 · CMP: polish it flat',
      text: 'Chemical-mechanical polishing grinds the bump away and leaves a flat surface, so the next layer of wiring can be printed in focus.' },
    { id: 'METAL', step: 'METAL', short: 'Metal', title: '8 · Contacts and metal: wire it up',
      text: 'Holes are etched down to the source, drain and gate, filled with metal (tungsten plugs), and topped with the first layer of metal wiring. A real chip stacks ten or more wiring layers; the lab stops at one.' },
    { id: 'SORT', step: 'SORT', short: 'Sort', title: '9 · Wafer sort: test it',
      text: 'Probe needles land on the die\'s pads and the tester runs the program. A real probe card touches pads on the die, not single transistors; here the needles stand in for that test.' },
  ];

  // which stage a lesson opens on; the scene animates into it from the stage before
  const LESSON_STAGE = {
    'what-a-fab-does': 'SORT',
    'oxidation': 'OX',
    'lithography': 'LITHO',
    'etch': 'ETCH',
    'implant-anneal': 'IMPL',
    'deposit-polish': 'CVD',
    'sort-test': 'SORT',
  };

  const indexOf = id => STAGES.findIndex(s => s.id === id);
  const stageFor = lessonId => indexOf(LESSON_STAGE[lessonId] || 'SORT');

  const DATA = { STAGES, LESSON_STAGE, indexOf, stageFor };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  // ===================================================================================
  // Viewer (browser only)
  // ===================================================================================
  const doc = root.document;
  const SRC = 'vendor/three/fab-three.min.js?v=1';
  const DUR = 1700;                          // ms for one step's animation
  const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let T = null, loading = null;              // the three.js namespace, once loaded
  let V = null;                              // the live viewer, once built

  function supported() {
    try {
      const c = doc.createElement('canvas');
      return !!(root.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (_) { return false; }
  }

  function load() {
    if (T) return Promise.resolve(T);
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const s = doc.createElement('script');
      s.src = SRC; s.async = true;
      s.onload = () => (root.FabTHREE ? res(T = root.FabTHREE) : rej(new Error('three bundle missing')));
      s.onerror = () => rej(new Error('three bundle failed to load'));
      doc.head.appendChild(s);
    });
    return loading;
  }

  const css = (name, fb) => (getComputedStyle(doc.documentElement).getPropertyValue(name) || '').trim() || fb;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = x => { x = clamp01(x); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  const seg = (p, a, b) => ease((p - a) / (b - a));       // progress of a sub-phase [a,b] of p

  // ---------------------------------------------------------------- the scene
  function build(box) {
    const ink = css('--ink', '#10202A');
    const W = () => box.clientWidth || 640, H = () => box.clientHeight || 384;

    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    renderer.setSize(W(), H());
    renderer.domElement.className = 'b3d-canvas';
    renderer.domElement.setAttribute('aria-label', 'A transistor in 3D, built one process step at a time. Drag to rotate.');

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, W() / H(), 0.1, 200);
    const HOME = new T.Vector3(10.6, 8.8, 15.2);
    camera.position.copy(HOME);

    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -0.1, 0);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 10; controls.maxDistance = 48;
    controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.45;
    controls.update();

    scene.add(new T.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(6, 12, 8); scene.add(sun);
    const fill = new T.DirectionalLight(0xffffff, 0.5); fill.position.set(-8, 4, -6); scene.add(fill);
    const heat = new T.PointLight(0xff7a2f, 0, 14); heat.position.set(0, 3, 2); scene.add(heat);

    const edgeMat = new T.LineBasicMaterial({ color: new T.Color(ink), transparent: true, opacity: 0.55 });
    const items = [];                        // { obj, update(stageIndex, p, t) }

    function block(name, [x0, x1], [y0, y1], [z0, z1], color, o = {}) {
      const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      // grow from one face: pivot at the base (layers build up) or the top (doping goes down)
      const top = o.pivot === 'top';
      g.translate(0, top ? -(y1 - y0) / 2 : (y1 - y0) / 2, 0);
      const m = new T.MeshStandardMaterial({ color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0,
        transparent: o.opacity != null, opacity: o.opacity ?? 1, emissive: o.emissive || 0x000000 });
      const mesh = new T.Mesh(g, m);
      mesh.position.set((x0 + x1) / 2, top ? y1 : y0, (z0 + z1) / 2);
      if (o.edges !== false) mesh.add(new T.LineSegments(new T.EdgesGeometry(g), edgeMat.clone()));
      mesh.name = name;
      scene.add(mesh);
      return mesh;
    }
    const setOpacity = (mesh, a) => {
      mesh.visible = a > 0.01;
      const base = mesh.userData.baseOpacity ?? (mesh.userData.baseOpacity = mesh.material.opacity);
      mesh.material.transparent = true; mesh.material.opacity = base * a;
      mesh.children.forEach(c => { if (c.material) c.material.opacity = 0.55 * a; });
    };
    const grow = (mesh, k) => { mesh.visible = k > 0.01; mesh.scale.y = Math.max(0.001, k); };
    // a piece present from stage `from` (animated in by `inFn`) until removed during stage `until`
    function piece(mesh, from, until, inFn, outFn) {
      items.push({ obj: mesh, update(s, p) {
        if (s < from || (until != null && s > until)) { mesh.visible = false; return; }
        mesh.visible = true; mesh.scale.y = 1; setOpacity(mesh, 1);
        if (s === from && inFn) inFn(mesh, p);
        if (until != null && s === until && outFn) outFn(mesh, p);
      } });
    }
    const I = DATA.indexOf;
    const X = [-5, 5], Z = [-2.2, 2.2];
    const GATE = [-0.8, 0.8];
    const OXT = 0.14, POLY = 0.62, RES = 0.34;
    const yOx = OXT, yPoly = OXT + POLY, yIld = 1.75;

    // silicon
    block('silicon', X, [-2.2, 0], Z, 0x9fb3c1, { rough: 0.6 });
    // gate oxide grows (oxidation)
    piece(block('oxide', X, [0, yOx], Z, 0xf2f7f9, { opacity: 0.92 }), I('OX'), null, (m, p) => grow(m, ease(p)));
    // gate layer: three pieces, so etch can take the sides and leave the gate
    const polyIn = (m, p) => grow(m, seg(p, 0, 0.25));
    const polyL = block('polyL', [X[0], GATE[0]], [yOx, yPoly], Z, 0x7d8794, { rough: 0.5 });
    const polyC = block('polyC', GATE, [yOx, yPoly], Z, 0x7d8794, { rough: 0.5 });
    const polyR = block('polyR', [GATE[1], X[1]], [yOx, yPoly], Z, 0x7d8794, { rough: 0.5 });
    const etchOut = (m, p) => grow(m, 1 - seg(p, 0.1, 0.6));
    piece(polyL, I('LITHO'), I('ETCH'), polyIn, etchOut);
    piece(polyR, I('LITHO'), I('ETCH'), polyIn, etchOut);
    piece(polyC, I('LITHO'), null, polyIn);
    // resist: coated, exposed, developed (sides wash away), stripped after etch
    const resL = block('resL', [X[0], GATE[0]], [yPoly, yPoly + RES], Z, 0xe8a33d, { rough: 0.9 });
    const resC = block('resC', GATE, [yPoly, yPoly + RES], Z, 0xe8a33d, { rough: 0.9 });
    const resR = block('resR', [GATE[1], X[1]], [yPoly, yPoly + RES], Z, 0xe8a33d, { rough: 0.9 });
    const coat = (m, p) => grow(m, seg(p, 0.2, 0.4));
    const develop = (m, p) => { coat(m, p); if (p > 0.72) setOpacity(m, 1 - seg(p, 0.72, 0.95)); if (p >= 0.95) m.visible = false; };
    items.push({ obj: resL, update(s, p) { resL.visible = s === I('LITHO'); if (resL.visible) { resL.scale.y = 1; setOpacity(resL, 1); develop(resL, p); } } });
    items.push({ obj: resR, update(s, p) { resR.visible = s === I('LITHO'); if (resR.visible) { resR.scale.y = 1; setOpacity(resR, 1); develop(resR, p); } } });
    piece(resC, I('LITHO'), I('ETCH'), coat, (m, p) => { if (p > 0.65) setOpacity(m, 1 - seg(p, 0.65, 0.95)); });

    // the mask and the light, during litho only
    const mask = new T.Group();
    const glass = block('maskGlass', [-5.4, 5.4], [3.6, 3.75], [-2.6, 2.6], 0xdbe9f0, { opacity: 0.35 });
    const chrome = block('maskChrome', [GATE[0], GATE[1]], [3.55, 3.6], [-2.6, 2.6], 0x2e343b, { rough: 0.3, metal: 0.6 });
    mask.add(glass, chrome); scene.add(mask);
    const rayMat = new T.MeshBasicMaterial({ color: 0x8c6cff, transparent: true, opacity: 0.0, depthWrite: false });
    const rays = new T.Group();
    for (const [a, b] of [[X[0], GATE[0]], [GATE[1], X[1]]]) {
      const g = new T.BoxGeometry(b - a, 3.55 - (yPoly + RES), 4.2);
      const r = new T.Mesh(g, rayMat); r.position.set((a + b) / 2, (3.55 + yPoly + RES) / 2, 0); rays.add(r);
    }
    scene.add(rays);
    items.push({ obj: mask, update(s, p) {
      const on = s === I('LITHO');
      const a = on ? seg(p, 0.38, 0.5) * (1 - seg(p, 0.82, 0.98)) : 0;
      [glass, chrome].forEach(m => setOpacity(m, a));
      mask.visible = a > 0.01;
      rayMat.opacity = on ? 0.45 * seg(p, 0.48, 0.55) * (1 - seg(p, 0.66, 0.72)) : 0;
      rays.visible = rayMat.opacity > 0.01;
    } });

    // source and drain, doped by implant, activated by anneal
    const sdMat = c => block('sd', c, [-0.55, 0.004], [-2.21, 2.21], 0x2fa7a0, { pivot: 'top' });
    const src = sdMat([-4.2, GATE[0] + 0.05]), drn = sdMat([GATE[1] - 0.05, 4.2]);
    [src, drn].forEach(m => items.push({ obj: m, update(s, p) {
      if (s < I('IMPL')) { m.visible = false; return; }
      m.visible = true; setOpacity(m, 1);
      const depth = s === I('IMPL') ? seg(p, 0.15, 0.9) : 1;
      // anneal: the dopants spread a little and light up
      const spread = s === I('ANNEAL') ? 1 + 0.18 * seg(p, 0.2, 0.9) : s > I('ANNEAL') ? 1.18 : 1;
      m.scale.set(1, Math.max(0.001, depth * spread), 1);
      m.material.color.set(s >= I('ANNEAL') ? 0x19c2b4 : 0x2fa7a0);
    } }));
    // implant: ions rain down; the gate stops them
    const ionGeo = new T.SphereGeometry(0.06, 8, 6);
    const ionMat = new T.MeshBasicMaterial({ color: 0xff5a5f });
    const ions = new T.InstancedMesh(ionGeo, ionMat, 140);
    const ionSeed = []; for (let i = 0; i < 140; i++) ionSeed.push([Math.random() * 10 - 5, Math.random(), Math.random() * 4 - 2]);
    scene.add(ions);
    const dummy = new T.Object3D();
    items.push({ obj: ions, update(s, p, t) {
      ions.visible = s === I('IMPL') && p < 0.98;
      if (!ions.visible) return;
      ionSeed.forEach(([x, ph, z], i) => {
        const f = (t / 900 + ph) % 1;
        const blocked = x > GATE[0] && x < GATE[1];
        const stop = blocked ? yPoly : -0.3;
        dummy.position.set(x, 4 - f * (4 - stop), z);
        dummy.scale.setScalar(f > 0.97 ? 0.001 : 1);
        dummy.updateMatrix(); ions.setMatrixAt(i, dummy.matrix);
      });
      ions.instanceMatrix.needsUpdate = true;
    } });
    // anneal: the whole block glows
    items.push({ obj: heat, update(s, p, t) {
      const on = s === I('ANNEAL') && p < 0.98;
      heat.intensity = on ? 40 * (0.6 + 0.4 * Math.sin(t / 160)) * (1 - seg(p, 0.75, 0.98)) : 0;
    } });

    // dielectric: around and over the gate, plus a bump that CMP removes
    const ildIn = (m, p) => grow(m, seg(p, 0.05, 0.85));
    const ILD = 0xbfe3f2;
    piece(block('ildL', [X[0], GATE[0]], [yOx, yIld], Z, ILD, { opacity: 0.6, edges: false }), I('CVD'), null, ildIn);
    piece(block('ildR', [GATE[1], X[1]], [yOx, yIld], Z, ILD, { opacity: 0.6, edges: false }), I('CVD'), null, ildIn);
    piece(block('ildT', GATE, [yPoly, yIld], Z, ILD, { opacity: 0.6, edges: false }), I('CVD'), null, ildIn);
    piece(block('ildBump', [-1.7, 1.7], [yIld, yIld + 0.42], Z, ILD, { opacity: 0.6, edges: false }), I('CVD'), I('CMP'),
      (m, p) => grow(m, seg(p, 0.6, 0.95)), (m, p) => grow(m, 1 - seg(p, 0.25, 0.75)));
    // CMP: a pad sweeps across
    const pad = block('pad', [-2.4, 2.4], [yIld + 0.42, yIld + 0.62], [-2.6, 2.6], 0x5b6b7a, { rough: 0.95 });
    items.push({ obj: pad, update(s, p) {
      pad.visible = s === I('CMP') && p < 0.95;
      if (!pad.visible) return;
      pad.position.x = -8 + 16 * seg(p, 0.05, 0.9);
      pad.position.y = yIld + (p > 0.25 && p < 0.75 ? 0 : 0.42) - 0.42 * seg(p, 0.15, 0.3) + 0.42 * seg(p, 0.75, 0.85);
      setOpacity(pad, 1 - seg(p, 0.85, 0.95));
    } });

    // contacts and metal
    const W_ = 0.28;
    const plug = (x, z, y0) => block('plug', [x - W_, x + W_], [y0, yIld], [z - W_, z + W_], 0x8a929b, { rough: 0.4, metal: 0.5 });
    const plugs = [plug(-2.6, 0, 0), plug(2.6, 0, 0), plug(0, -1.3, yPoly)];
    plugs.forEach(m => piece(m, I('METAL'), null, (mm, p) => grow(mm, seg(p, 0.05, 0.5))));
    const CU = 0xc77b4a;
    const lines = [
      block('m1s', [-3.2, -2.0], [yIld, yIld + 0.34], [-2.2, 2.2], CU, { rough: 0.35, metal: 0.65 }),
      block('m1d', [2.0, 3.2], [yIld, yIld + 0.34], [-2.2, 2.2], CU, { rough: 0.35, metal: 0.65 }),
      block('m1g', [-0.6, 0.6], [yIld, yIld + 0.34], [-2.2, -0.6], CU, { rough: 0.35, metal: 0.65 }),
    ];
    lines.forEach(m => piece(m, I('METAL'), null, (mm, p) => grow(mm, seg(p, 0.5, 0.95))));

    // sort: probe needles land on the metal
    const needleMat = new T.MeshStandardMaterial({ color: 0xd9dee3, metalness: 0.8, roughness: 0.25 });
    const needles = [-2.6, 2.6].map(x => {
      const g = new T.CylinderGeometry(0.05, 0.02, 3.2, 10); g.translate(0, 1.6, 0);
      const n = new T.Mesh(g, needleMat); n.position.set(x, yIld + 0.34, 0.4); n.rotation.z = x < 0 ? 0.35 : -0.35;
      scene.add(n); return n;
    });
    items.push({ obj: needles[0], update(s, p) {
      const on = s === I('SORT');
      needles.forEach(n => { n.visible = on; n.position.y = yIld + 0.34 + (on ? 2.2 * (1 - seg(p, 0.1, 0.6)) : 0); });
    } });

    // labels: HTML, projected each frame
    const layer = doc.createElement('div'); layer.className = 'b3d-labels';
    const LABELS = [
      ['Silicon', [-4.2, -1.7, 2.2], 0, 99],
      ['Gate oxide', [-4.6, yOx * 0.5, 2.2], I('OX'), 99],
      ['Gate (poly)', [0, yPoly - 0.1, 2.2], I('LITHO'), 99],
      ['Resist', [2.2, yPoly + RES + 0.1, 2.2], I('LITHO'), I('LITHO')],
      ['Mask', [3.8, 3.7, 2.6], I('LITHO'), I('LITHO'), () => mask.visible],
      ['Source', [-3.4, -0.3, 2.2], I('IMPL'), 99],
      ['Drain', [3.4, -0.3, 2.2], I('IMPL'), 99],
      ['Insulator (ILD)', [4.2, 1.1, 2.2], I('CVD'), 99],
      ['Contact plug', [2.6, 1.0, 0.3], I('METAL'), 99],
      ['Metal 1', [-2.6, yIld + 0.5, -1.4], I('METAL'), 99],
      ['Probe needle', [-3.4, yIld + 2.0, 0.4], I('SORT'), I('SORT')],
    ].map(([text, at, from, until, when]) => {
      const e = doc.createElement('span'); e.className = 'b3d-label'; e.textContent = text; layer.appendChild(e);
      return { e, at: new T.Vector3(...at), from, until, when };
    });

    return { box, renderer, scene, camera, controls, items, layer, LABELS, HOME, W, H };
  }

  // ---------------------------------------------------------------- the viewer shell
  function mountUI(v) {
    const ui = doc.createElement('div'); ui.className = 'b3d-ui';
    ui.innerHTML = `
      <div class="b3d-top"><span class="b3d-title"></span>
        <span class="b3d-tools">
          <button class="b3d-btn" data-a="play" title="Build it from bare silicon">▶ Build</button>
          <button class="b3d-btn" data-a="home" title="Reset the view">⟲</button>
        </span></div>
      <div class="b3d-bottom">
        <div class="b3d-steps" role="tablist" aria-label="Process steps">${STAGES.map((s, i) =>
          `<button class="b3d-step" role="tab" data-i="${i}" title="${s.title}">${i ? i + ' ' : ''}${s.short}</button>`).join('')}</div>
        <p class="b3d-hint">Drag to turn · scroll or pinch to zoom</p>
      </div>`;
    v.box.append(v.renderer.domElement, v.layer, ui);
    ui.querySelectorAll('.b3d-step').forEach(b => b.addEventListener('click', () => { stopPlay(); go(+b.dataset.i, true); }));
    ui.querySelector('[data-a="play"]').onclick = () => play();
    ui.querySelector('[data-a="home"]').onclick = () => { v.camera.position.copy(v.HOME); v.controls.target.set(0, -0.1, 0); fitDistance(v); v.controls.update(); };
    v.ui = ui;
  }

  let stage = 0, from = 0, t0 = 0, raf = 0, playT = 0, onCaption = null, shownFor = null;
  function go(i, animate) {
    from = stage; stage = Math.max(0, Math.min(STAGES.length - 1, i));
    t0 = animate && !reduce ? performance.now() : performance.now() - DUR;
    if (V) {
      V.ui.querySelectorAll('.b3d-step').forEach((b, k) => { b.classList.toggle('on', k === stage); b.classList.toggle('done', k < stage); b.setAttribute('aria-selected', String(k === stage)); });
      V.ui.querySelector('.b3d-title').textContent = STAGES[stage].title;
    }
    if (onCaption) onCaption(STAGES[stage]);
  }
  function stopPlay() { clearTimeout(playT); playT = 0; if (V) V.ui.querySelector('[data-a="play"]').textContent = '▶ Build'; }
  function play() {
    if (playT) { stopPlay(); return; }
    V.ui.querySelector('[data-a="play"]').textContent = '❚❚ Stop';
    go(0, false);
    const next = () => {
      if (stage >= STAGES.length - 1) { stopPlay(); return; }
      go(stage + 1, true); playT = setTimeout(next, DUR + 900);
    };
    playT = setTimeout(next, 500);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!V || !V.box.isConnected || V.box.hidden) return;
    const p = clamp01((now - t0) / DUR);
    V.items.forEach(it => it.update(stage, p, now));
    V.controls.update();
    // size follows the box
    const w = V.W(), h = V.H();
    if (V.renderer.domElement.width !== Math.round(w * V.renderer.getPixelRatio())) {
      V.renderer.setSize(w, h); V.camera.aspect = w / h; V.camera.updateProjectionMatrix();
      fitDistance(V);
    }
    V.renderer.render(V.scene, V.camera);
    V.LABELS.forEach(L => {
      const on = stage >= L.from && stage <= L.until && (!L.when || L.when());
      L.e.style.display = on ? '' : 'none';
      if (!on) return;
      const q = L.at.clone().project(V.camera);
      L.e.style.transform = `translate(${(q.x * 0.5 + 0.5) * w}px, ${(-q.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    });
  }

  // the block is wide; on a narrow (phone) box move the camera back so all of it fits
  function fitDistance(v) {
    const k = Math.max(1, 1.55 / v.camera.aspect);
    const dir = v.camera.position.clone().sub(v.controls.target).normalize();
    v.camera.position.copy(v.controls.target).add(dir.multiplyScalar(v.HOME.length() * k));
  }

  /** Show the scene in `box` at the stage for `lessonId`, animating into it. */
  function show(box, opts = {}) {
    onCaption = opts.onCaption || null;
    const target = opts.stage != null ? opts.stage : stageFor(opts.lessonId);
    return load().then(() => {
      // same lesson again (a step change, a resize, a tone switch): keep the learner's place
      if (V && V.box === box && shownFor === (opts.lessonId || null)) {
        box.hidden = false; if (!raf) raf = requestAnimationFrame(frame);
        if (onCaption) onCaption(STAGES[stage]);
        return true;
      }
      shownFor = opts.lessonId || null;
      if (!V || V.box !== box) {
        if (V) hide(true);
        box.innerHTML = '';
        V = build(box); mountUI(V);
      }
      box.hidden = false;
      stopPlay();
      stage = Math.max(0, target - 1);   // start one step back, then animate the lesson's step
      go(target, true);
      if (!raf) raf = requestAnimationFrame(frame);
      return true;
    });
  }
  function hide(dispose) {
    stopPlay();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (dispose && V) { V.renderer.dispose(); V.box.innerHTML = ''; V = null; }
  }

  root.FabBuild3D = Object.assign({ supported, show, hide, go: i => go(i, true) }, DATA);
})(typeof window !== 'undefined' ? window : globalThis);
