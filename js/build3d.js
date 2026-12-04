/* build3d.js — the 3D viewer the course's scenes run in.
 *
 * A scene is a small file in js/scenes3d/ that registers itself with FabBuild3D.register:
 *   { id, stages: [{ id, short, title, text }], lessons: { lessonId: stageId },
 *     camera: { home: [x,y,z], target: [x,y,z], fit }, numbered, playLabel,
 *     build(T, K) → { items: [{ update(stage, p, t) }], labels: [[text, at, from, until, when?]] } }
 * Each stage animates over DUR ms: `update` gets the stage index, the progress p (0→1) and
 * the clock t. K is a kit of helpers (blocks with outlines, grow, fade, easing).
 *
 * The scene files also export their data under node, so tests check the stages and the
 * lesson mapping without WebGL. three.js is loaded on first use from vendor/three/.
 */
(function (root) {
  'use strict';
  const doc = root.document;
  const SRC = 'vendor/three/fab-three.min.js?v=1';
  const DUR = 1700;
  const reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const SCENES = {};
  const register = def => { SCENES[def.id] = def; };
  const sceneFor = lessonId => Object.values(SCENES).find(s => s.lessons && s.lessons[lessonId]);

  let T = null, loading = null, V = null;
  let stage = 0, t0 = 0, raf = 0, playT = 0, onCaption = null, shownFor = null;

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
  const seg = (p, a, b) => ease((p - a) / (b - a));

  // ---------------------------------------------------------------- one live scene
  function build(box, def) {
    const W = () => box.clientWidth || 640, H = () => box.clientHeight || 384;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    renderer.setSize(W(), H());
    renderer.domElement.className = 'b3d-canvas';
    renderer.domElement.setAttribute('aria-label', `${def.title || def.id} in 3D. Drag to turn.`);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, W() / H(), 0.1, 300);
    const cam = def.camera || {};
    const HOME = new T.Vector3(...(cam.home || [10.6, 8.8, 15.2]));
    const TARGET = new T.Vector3(...(cam.target || [0, -0.1, 0]));
    camera.position.copy(HOME);
    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.target.copy(TARGET);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
    const d0 = HOME.distanceTo(TARGET);
    controls.minDistance = d0 * 0.6; controls.maxDistance = d0 * 3;
    controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.48;
    controls.update();

    scene.add(new T.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(6, 12, 8); scene.add(sun);
    const fill = new T.DirectionalLight(0xffffff, 0.5); fill.position.set(-8, 4, -6); scene.add(fill);

    const edgeMat = new T.LineBasicMaterial({ color: new T.Color(css('--ink', '#10202A')), transparent: true, opacity: 0.55 });
    // a box with its pivot on the bottom face (layers build up) or the top face (o.pivot 'top')
    function block(name, [x0, x1], [y0, y1], [z0, z1], color, o = {}) {
      const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      const top = o.pivot === 'top';
      g.translate(0, top ? -(y1 - y0) / 2 : (y1 - y0) / 2, 0);
      const m = new T.MeshStandardMaterial({ color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0,
        transparent: o.opacity != null, opacity: o.opacity ?? 1, emissive: o.emissive || 0x000000 });
      const mesh = new T.Mesh(g, m);
      mesh.position.set((x0 + x1) / 2, top ? y1 : y0, (z0 + z1) / 2);
      if (o.edges !== false) mesh.add(new T.LineSegments(new T.EdgesGeometry(g), edgeMat.clone()));
      mesh.name = name;
      (o.parent || scene).add(mesh);
      return mesh;
    }
    const setOpacity = (mesh, a) => {
      mesh.visible = a > 0.01;
      const base = mesh.userData.baseOpacity ?? (mesh.userData.baseOpacity = mesh.material.opacity);
      mesh.material.transparent = true; mesh.material.opacity = base * a;
      mesh.children.forEach(c => { if (c.material) c.material.opacity = 0.55 * a; });
    };
    const grow = (mesh, k) => { mesh.visible = k > 0.01; mesh.scale.y = Math.max(0.001, k); };
    const I = id => def.stages.findIndex(s => s.id === id);
    const K = { scene, camera, block, setOpacity, grow, seg, ease, clamp01, I, edgeMat, css };

    const made = def.build(T, K);
    const layer = doc.createElement('div'); layer.className = 'b3d-labels';
    const LABELS = (made.labels || []).map(([text, at, from, until, when]) => {
      const e = doc.createElement('span'); e.className = 'b3d-label'; e.textContent = text; layer.appendChild(e);
      return { e, at: Array.isArray(at) ? new T.Vector3(...at) : at, from, until, when };
    });
    return { def, box, renderer, scene, camera, controls, items: made.items || [], layer, LABELS, HOME, TARGET, W, H };
  }

  // a stage may carry a view { target: [x,y,z], dist }: the camera glides there as it plays
  function fitK(v) { return Math.max(1, (v.def.camera && v.def.camera.fit || 1.55) / v.camera.aspect); }
  function aimFor(v, i) {
    const view = v.def.stages[i] && v.def.stages[i].view;
    if (!view) { v.camTo = null; return; }
    v.camFrom = { t: v.controls.target.clone(), d: v.camera.position.distanceTo(v.controls.target) };
    v.camTo = { t: new T.Vector3(...view.target), dist: view.dist };
  }
  function glide(v, p) {
    if (!v.camTo) return;
    const k = ease(p);
    v.controls.target.lerpVectors(v.camFrom.t, v.camTo.t, k);
    const dir = v.camera.position.clone().sub(v.controls.target).normalize();
    const d = v.camTo.dist * fitK(v);   // live, so a resize mid-glide still frames it
    v.camera.position.copy(v.controls.target).add(dir.multiplyScalar(v.camFrom.d + (d - v.camFrom.d) * k));
    if (p >= 1) v.camTo = null;
  }

  function fitDistance(v) {
    const k = Math.max(1, (v.def.camera && v.def.camera.fit || 1.55) / v.camera.aspect);
    const dir = v.camera.position.clone().sub(v.controls.target).normalize();
    v.camera.position.copy(v.controls.target).add(dir.multiplyScalar(v.HOME.distanceTo(v.TARGET) * k));
  }

  function mountUI(v) {
    const def = v.def;
    const ui = doc.createElement('div'); ui.className = 'b3d-ui';
    ui.innerHTML = `
      <div class="b3d-top"><span class="b3d-title"></span>
        <span class="b3d-tools">
          <button class="b3d-btn" data-a="play" title="Play every step from the start">${def.playLabel || '▶ Play'}</button>
          <button class="b3d-btn" data-a="home" title="Reset the view">⟲</button>
        </span></div>
      <div class="b3d-bottom">
        <div class="b3d-steps" role="tablist" aria-label="Steps">${def.stages.map((s, i) =>
          `<button class="b3d-step" role="tab" data-i="${i}" title="${s.title}">${def.numbered && i ? i + ' ' : ''}${s.short}</button>`).join('')}</div>
        <p class="b3d-hint">Drag to turn · scroll or pinch to zoom</p>
      </div>`;
    v.box.append(v.renderer.domElement, v.layer, ui);
    ui.querySelectorAll('.b3d-step').forEach(b => b.addEventListener('click', () => { stopPlay(); go(+b.dataset.i, true); }));
    ui.querySelector('[data-a="play"]').onclick = () => play();
    ui.querySelector('[data-a="home"]').onclick = () => { v.camera.position.copy(v.HOME); v.controls.target.copy(v.TARGET); fitDistance(v); aimFor(v, stage); glide(v, 1); v.controls.update(); };
    v.ui = ui;
  }

  const durOf = i => (V && V.def.stages[i] && V.def.stages[i].dur) || (V && V.def.dur) || DUR;
  function go(i, animate) {
    if (!V) return;
    const stages = V.def.stages;
    stage = Math.max(0, Math.min(stages.length - 1, i));
    t0 = animate && !reduce ? performance.now() : performance.now() - durOf(stage);
    V.ui.querySelectorAll('.b3d-step').forEach((b, k) => { b.classList.toggle('on', k === stage); b.classList.toggle('done', k < stage); b.setAttribute('aria-selected', String(k === stage)); });
    V.ui.querySelector('.b3d-title').textContent = stages[stage].title;
    aimFor(V, stage);
    if (onCaption) onCaption(stages[stage]);
  }
  function stopPlay() { clearTimeout(playT); playT = 0; if (V) V.ui.querySelector('[data-a="play"]').textContent = V.def.playLabel || '▶ Play'; }
  function play() {
    if (playT) { stopPlay(); return; }
    V.ui.querySelector('[data-a="play"]').textContent = '❚❚ Stop';
    go(0, false);
    const next = () => {
      if (stage >= V.def.stages.length - 1) { stopPlay(); return; }
      go(stage + 1, true); playT = setTimeout(next, durOf(stage) + 900);
    };
    playT = setTimeout(next, 500);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!V || !V.box.isConnected || V.box.hidden) return;
    const p = clamp01((now - t0) / durOf(stage));
    V.items.forEach(it => it.update(stage, p, now));
    glide(V, p);
    V.controls.update();
    const w = V.W(), h = V.H();
    if (V.renderer.domElement.width !== Math.round(w * V.renderer.getPixelRatio())) {
      V.renderer.setSize(w, h); V.camera.aspect = w / h; V.camera.updateProjectionMatrix(); fitDistance(V);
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

  /** Show the scene for `lessonId` in `box`, animating into that lesson's stage. */
  function show(box, opts = {}) {
    const def = sceneFor(opts.lessonId);
    if (!def) return Promise.reject(new Error(`no 3D scene for ${opts.lessonId}`));
    onCaption = opts.onCaption || null;
    return load().then(() => {
      // the same lesson again (a step change, a resize, a tone switch): keep the learner's place
      if (V && V.box === box && V.def === def && shownFor === opts.lessonId) {
        box.hidden = false; if (!raf) raf = requestAnimationFrame(frame);
        if (onCaption) onCaption(def.stages[stage]);
        return true;
      }
      shownFor = opts.lessonId;
      if (!V || V.box !== box || V.def !== def) {
        if (V) hide(true);
        box.innerHTML = ''; box.hidden = false;   // visible first, so the renderer gets its real size
        V = build(box, def); mountUI(V); fitDistance(V);
      }
      box.hidden = false;
      stopPlay();
      const target = def.stages.findIndex(s => s.id === def.lessons[opts.lessonId]);
      stage = Math.max(0, target - 1);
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
  const has = lessonId => !!sceneFor(lessonId);

  root.FabBuild3D = { register, supported, show, hide, has, SCENES };
})(typeof window !== 'undefined' ? window : globalThis);
