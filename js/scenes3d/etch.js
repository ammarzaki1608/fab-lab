/* scenes3d/etch.js — an etch chamber, cut open: plasma, endpoint, FDC sensors, wear, PM,
 * and two twin chambers side by side.
 *
 * The numbers follow the simulator's ETCH step: bias = 10 + 0.045 · RF-hours, PM at 60
 * RF-hours, and the FDC trace is RF reflected power. Normal wall build-up only nudges that
 * trace; the etchSeason fault (abnormal build-up on ETCH-03A only) pushes it out of band.
 */
(function (root) {
  'use strict';

  const B_X = 15;
  const STAGES = [
    { id: 'CHAMBER', short: 'Chamber', title: 'An etch chamber, cut open',
      view: { target: [0, 3.4, 0], dist: 25 },
      text: 'A sealed vacuum chamber. The wafer sits on an electrostatic chuck that clamps it and cools it from behind with helium. Gas comes in through the showerhead at the top, a pump at the bottom takes it out, and an RF coil on the lid powers the plasma.' },
    { id: 'GAS', short: 'Gas in', title: 'Gas in, pressure set', dur: 2600,
      view: { target: [0, 3.0, 0], dist: 18 },
      text: 'Mass-flow controllers meter the recipe\'s gases, chlorine and HBr for a gate etch. The throttle valve above the pump opens or closes to hold the pressure at a few millitorr. Each of these is a number the tool reports every second.' },
    { id: 'PLASMA', short: 'Plasma', title: 'Plasma on: ions straight down', dur: 2600,
      view: { target: [0, 2.6, 0], dist: 16 },
      text: 'RF power in the coil turns the gas into a glowing plasma. A second RF supply on the chuck biases the wafer, so positive ions are pulled straight down onto it. That is why the etch is directional: the film is cut where the resist leaves it bare, and the resist lines protect what is under them.' },
    { id: 'ENDPOINT', short: 'Endpoint', title: 'Endpoint: the light changes when the film clears', dur: 4200,
      view: { target: [0, 4.6, 0], dist: 23 },
      text: 'The plasma\'s glow carries the colours of whatever is being etched. An optical emission spectrometer (OES) watches through a window; when the film between the lines is gone, the film\'s emission line drops. The tool calls endpoint there, then runs a short timed over-etch.' },
    { id: 'FDC', short: 'FDC', title: 'FDC: the sensors that watch the chamber', dur: 3600,
      view: { target: [0, 4.6, 0], dist: 23 },
      text: 'Every run, the tool streams traces from its sensors: RF forward and reflected power at the match, OES, pressure and valve position, gas flows, chuck temperature. FDC compares each run\'s trace to a reference band. This one is RF reflected power, and it sits inside the band: no alarm.' },
    { id: 'WEAR', short: 'RF-hours', title: 'Wear: polymer builds up on the walls', dur: 4000,
      view: { target: [0, 4.6, 0], dist: 23 },
      text: 'Each run leaves a little polymer on the chamber walls, and the plasma chemistry shifts with it. In the simulator the etch bias grows as 10 + 0.045 × RF-hours: from 10 nm to 12.7 nm after 60 hours. The FDC trace barely moves, because normal wear is slow; R2R trims the etch to hold the gate length.' },
    { id: 'PM', short: 'PM', title: 'PM: clean, season, requalify', dur: 3000,
      view: { target: [0, 4.6, 0], dist: 23 },
      text: 'At 60 RF-hours the chamber is taken down for preventive maintenance: opened, wet-cleaned and parts swapped. It then runs seasoning wafers to coat the walls to a stable state and a qualification wafer to prove it matches before it gets production lots again. The RF-hour count starts from zero.' },
    { id: 'TWINS', short: 'A vs B', title: 'Twin chambers: which one is wrong?', dur: 3600,
      view: { target: [B_X / 2, 4.2, 0], dist: 33 },
      text: 'ETCH-03A and ETCH-03B run the same recipe on alternating lots. Here 03A has abnormal wall build-up (the etchSeason fault): its reflected power leaves the band and its lots\' gate length moves, while 03B stays normal. Splitting by chamber is what names the tool; the fix is a PM on 03A.' },
  ];
  const LESSONS = { fdc: 'FDC', 'chamber-matching': 'TWINS' };
  const BIAS = h => 10 + 0.045 * h;
  const PM_HOURS = 60;
  const ENDPOINT_AT = 26, POINTS = 40;          // trace samples; the film clears at sample 26
  const BAND = [0.2, 0.45];                      // FDC reference band, in panel units

  // the two traces the panel shows, in panel units (0..1 of its height)
  const oes = i => (i < ENDPOINT_AT ? 0.78 : 0.78 - 0.55 * Math.min(1, (i - ENDPOINT_AT + 1) / 3)) + 0.02 * Math.sin(i * 2.3);
  const rf = (i, wear, bad) => 0.28 + 0.025 * Math.sin(i * 1.9) + 0.015 * Math.sin(i * 4.1) + 0.08 * wear
    + (bad ? 0.28 + 0.18 * Math.abs(Math.sin(i * 1.7)) : 0);

  const DATA = { id: 'etch', title: 'An etch chamber', stages: STAGES, lessons: LESSONS, BIAS, PM_HOURS, BAND, POINTS, ENDPOINT_AT, oes, rf,
    playLabel: '▶ Play', camera: { home: [10.5, 11.5, 18], target: [0, 3.4, 0], fit: 1.5 } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; return; }

  DATA.build = function (T, K) {
    const { scene, block, seg, I } = K;
    const DOUBLE = 2;                                   // THREE.DoubleSide
    const TH0 = Math.atan2(DATA.camera.home[0], DATA.camera.home[2]);               // the side the camera starts on
    const OPEN = 0.9 * Math.PI, START = TH0 + OPEN / 2, LEN = 2 * Math.PI - OPEN;
    const metal = (color, rough = 0.4, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, metalness: 0.6, roughness: rough }, o));
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    function chamber(cx) {
      const g = new T.Group(); g.position.x = cx; scene.add(g);
      const P = { parent: g };
      const cyl = (r, h, y, mat, o = {}) => {
        const geo = new T.CylinderGeometry(r, r, h, 72, 1, !!o.open, o.cut ? START : 0, o.cut ? LEN : Math.PI * 2);
        geo.translate(0, h / 2, 0);
        const m = new T.Mesh(geo, mat); m.position.y = y; g.add(m); return m;
      };
      cyl(4, 5, 0, metal(0x9aa7b4, 0.45, { side: DOUBLE }), { open: true, cut: true });
      cyl(4, 0.22, -0.22, metal(0x8a96a3));
      cyl(4, 0.25, 5, metal(0x8a96a3, 0.45, { side: DOUBLE }), { cut: true });
      const liner = cyl(3.93, 4.3, 0.15, new T.MeshStandardMaterial({ color: 0x7a5a2e, roughness: 0.9, side: DOUBLE, transparent: true, opacity: 0, depthWrite: false }), { open: true, cut: true });
      cyl(2.8, 0.18, 4.3, metal(0xb8c2cc, 0.35));                                   // showerhead
      cyl(2.3, 0.12, 5.25, metal(0xc98a55, 0.3), { open: true });                    // RF coil on the lid
      cyl(1.6, 0.12, 5.25, metal(0xc98a55, 0.3), { open: true });
      cyl(2.4, 1.4, 0, metal(0x7f8b97, 0.35));                                       // chuck
      cyl(2.0, 0.06, 1.4, new T.MeshStandardMaterial({ color: 0xbcc6d8, metalness: 0.55, roughness: 0.28 }));
      const film = block('film', [-2, 2], [1.46, 1.6], [-2, 2], 0x6b8fbf, Object.assign({ edges: false }, P));
      film.geometry.dispose(); film.geometry = new T.CylinderGeometry(2, 2, 0.14, 72); film.geometry.translate(0, 0.07, 0);
      for (let x = -1.5; x <= 1.51; x += 0.5) {
        const h = Math.sqrt(4 - x * x) - 0.05;
        block('lineFilm', [x - 0.08, x + 0.08], [1.46, 1.6], [-h, h], 0x6b8fbf, Object.assign({ edges: false }, P));
        block('resist', [x - 0.08, x + 0.08], [1.6, 1.72], [-h, h], 0xd0525d, Object.assign({ edges: false }, P));
      }
      // pump and throttle valve under the floor
      const pump = cyl(1.0, 2.4, -2.62, metal(0x6d7884, 0.5), { open: true }); pump.material.side = DOUBLE;
      const valve = new T.Mesh(new T.CylinderGeometry(0.95, 0.95, 0.06, 40), metal(0x4e5862)); valve.position.y = -0.9; g.add(valve);
      // gas: box of mass-flow controllers, pipe into the lid
      const mfc = block('mfc', [5.2, 6.6], [6.0, 7.2], [-0.9, 0.3], 0x58708a, Object.assign({ metal: 0.3 }, P));
      block('gasPipe', [0, 5.2], [6.5, 6.7], [-0.1, 0.1], 0xb8c2cc, Object.assign({ metal: 0.7, edges: false }, P));
      block('gasDrop', [-0.1, 0.1], [5.25, 6.7], [-0.1, 0.1], 0xb8c2cc, Object.assign({ metal: 0.7, edges: false }, P));
      // RF: generator and match for the coil, and for the chuck bias
      block('rfGen', [-7.4, -5.8], [5.0, 6.4], [-1.2, 0.4], 0x3d4a57, P);
      const match = block('match', [-5.2, -4.4], [5.3, 6.0], [-0.7, 0.1], 0x8a7a3a, Object.assign({ metal: 0.3 }, P));
      block('rfCable', [-5.8, -5.2], [5.55, 5.75], [-0.4, -0.2], 0x222a33, Object.assign({ edges: false }, P));
      block('rfCable2', [-4.4, -2.3], [5.55, 5.75], [-0.4, -0.2], 0x222a33, Object.assign({ edges: false }, P));
      block('biasGen', [-7.4, -5.8], [0.0, 1.2], [-1.2, 0.4], 0x3d4a57, P);
      block('biasCable', [-5.8, -2.4], [0.5, 0.7], [-0.5, -0.3], 0x222a33, Object.assign({ edges: false }, P));
      // OES window on the back wall, fibre out to the spectrometer
      const thB = TH0 + Math.PI + 0.35, ox = Math.sin(thB), oz = Math.cos(thB);
      const oesWin = new T.Mesh(new T.BoxGeometry(0.7, 0.7, 0.25), new T.MeshStandardMaterial({ color: 0x6fd3ff, roughness: 0.2, metalness: 0.2 }));
      oesWin.position.set(ox * 3.98, 2.9, oz * 3.98); oesWin.rotation.y = thB; g.add(oesWin);
      const fib = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 2.2), new T.MeshStandardMaterial({ color: 0x2a3440 }));
      fib.position.set(ox * 5.1, 2.9, oz * 5.1); fib.rotation.y = thB; g.add(fib);
      const spec = new T.Mesh(new T.BoxGeometry(1.2, 0.8, 0.8), metal(0x3d4a57, 0.5)); spec.position.set(ox * 6.5, 2.9, oz * 6.5); spec.rotation.y = thB; g.add(spec);
      const gauge = block('gauge', [-4.6, -3.95], [3.8, 4.4], [-1.6, -0.9], 0xe0b44c, Object.assign({ metal: 0.3 }, P));

      // plasma glow, and gas / ion particles
      const plasma = new T.Mesh(new T.CylinderGeometry(2.7, 2.7, 2.5, 48), new T.MeshBasicMaterial({ color: 0xb77bff, transparent: true, opacity: 0, depthWrite: false }));
      plasma.position.y = 3.0; g.add(plasma);
      const glow = new T.PointLight(0xb77bff, 0, 0, 2); glow.position.y = 3; g.add(glow);
      const N = 90;
      const parts = new T.InstancedMesh(new T.SphereGeometry(0.06, 8, 6), new T.MeshBasicMaterial({ color: 0x9ad1ff }), N); g.add(parts);
      const seeds = Array.from({ length: N }, () => { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 2.4; return [Math.sin(a) * r, Math.cos(a) * r, rnd()]; });

      // FDC screen above the chamber: 40 bars, a reference band, and an RF-hours gauge
      block('screen', [-3.5, 3.5], [6.4, 9.3], [-1.35, -1.2], 0x18222b, P);
      const BASE = 6.7, HT = 2.3;
      const barGeo = new T.BoxGeometry(0.12, 1, 0.05); barGeo.translate(0, 0.5, 0);
      const bars = new T.InstancedMesh(barGeo, new T.MeshBasicMaterial({ color: 0xffffff }), POINTS);
      bars.position.z = -1.15; g.add(bars);
      const band = block('band', [-3.15, 3.15], [BASE + BAND[0] * HT, BASE + BAND[1] * HT], [-1.17, -1.13], 0x2fbf71, Object.assign({ edges: false, opacity: 0.28 }, P));
      block('hoursFrame', [3.75, 4.15], [6.4, 9.3], [-1.3, -1.2], 0x3a4652, Object.assign({ edges: false }, P));
      const hours = block('hours', [3.8, 4.1], [6.4, 9.3], [-1.2, -1.15], 0xe0b44c, Object.assign({ edges: false }, P));
      return { g, liner, film, valve, mfc, match, oesWin, gauge, plasma, glow, parts, seeds, bars, band, hours, BASE, HT };
    }

    const A = chamber(0), Bc = chamber(B_X);
    const dummy = new T.Object3D(), col = new T.Color();
    const C = { gas: new T.Color(0x9ad1ff), ion: new T.Color(0xf4dcff), oes: new T.Color(0x6fd3ff), ok: new T.Color(0x22c3ae), bad: new T.Color(0xe5484d) };

    function drawTrace(ch, kind, upto, wear, bad) {
      for (let i = 0; i < POINTS; i++) {
        const v = kind === 'oes' ? oes(i) : rf(i, wear, bad);
        dummy.position.set(-3.0 + i * (6.0 / (POINTS - 1)), ch.BASE, 0);
        dummy.scale.set(1, i < upto ? Math.max(0.001, v * ch.HT) : 0.001, 1);
        dummy.updateMatrix(); ch.bars.setMatrixAt(i, dummy.matrix);
        ch.bars.setColorAt(i, kind === 'oes' ? C.oes : v > BAND[1] ? C.bad : C.ok);
      }
      ch.bars.instanceMatrix.needsUpdate = true; ch.bars.instanceColor.needsUpdate = true;
    }

    function drive(ch, s, p, t, o) {
      const plasmaOn = o.plasma, a = plasmaOn ? 0.26 + 0.06 * Math.sin(t / 120) : 0;
      ch.plasma.visible = a > 0; ch.plasma.material.opacity = a; ch.glow.intensity = plasmaOn ? 25 : 0;
      ch.parts.visible = o.flow;
      if (o.flow) {
        const speed = plasmaOn ? 1.4 : 0.35;
        ch.seeds.forEach(([x, z, ph], i) => {
          const f = (t / 1000 * speed + ph) % 1;
          dummy.position.set(x, 4.25 - f * 2.5, z); dummy.scale.setScalar(1); dummy.updateMatrix(); ch.parts.setMatrixAt(i, dummy.matrix);
        });
        ch.parts.instanceMatrix.needsUpdate = true;
        ch.parts.material.color.copy(plasmaOn ? C.ion : C.gas);
      }
      ch.film.scale.y = Math.max(0.001, o.film); ch.film.visible = o.film > 0.01;
      ch.liner.material.opacity = 0.85 * o.wall;
      ch.hours.scale.y = Math.max(0.001, o.hours); ch.hours.visible = o.hours > 0.005;
      ch.valve.rotation.x = o.flow ? 0.6 : 0;
      ch.band.visible = o.band;
      drawTrace(ch, o.trace, o.upto, o.wall, o.bad);
      const pulse = o.sensors ? 0.35 + 0.35 * Math.sin(t / 110) : 0;
      [ch.match, ch.oesWin, ch.gauge, ch.mfc].forEach(m => m.material.emissive.setRGB(pulse, pulse * 0.85, 0));
    }

    const items = [{ update(s, p, t) {
      const at = id => s === I(id);
      const o = { plasma: false, flow: false, film: 1, wall: 0, hours: 0, band: false, trace: 'rf', upto: 0, bad: false, sensors: false };
      if (at('GAS')) o.flow = true;
      if (at('PLASMA')) Object.assign(o, { flow: true, plasma: p > 0.15, film: 1 - 0.15 * seg(p, 0.3, 1) });
      if (at('ENDPOINT')) {
        const k = seg(p, 0.02, 0.98) * POINTS;
        Object.assign(o, { flow: true, plasma: true, trace: 'oes', upto: Math.floor(k), film: 0.85 * (1 - Math.min(1, k / ENDPOINT_AT)) });
      }
      if (s >= I('FDC')) Object.assign(o, { flow: true, plasma: true, film: 0, band: true, upto: POINTS });
      if (at('FDC')) Object.assign(o, { upto: Math.floor(seg(p, 0.05, 0.8) * POINTS), sensors: true });
      if (at('WEAR')) Object.assign(o, { wall: seg(p, 0.05, 0.95), hours: seg(p, 0.05, 0.95) });
      if (at('PM')) { const k = 1 - seg(p, 0.1, 0.6); Object.assign(o, { plasma: p > 0.8, flow: p > 0.8, wall: k, hours: k }); }
      if (at('TWINS')) Object.assign(o, { wall: 1, hours: 0.5, bad: true });
      drive(A, s, p, t, o);
      Bc.g.visible = at('TWINS');
      if (at('TWINS')) drive(Bc, s, p, t, Object.assign({}, o, { wall: 0.25, bad: false }));
      void col;
    } }];

    const labels = [
      ['Electrostatic chuck', [-2.6, 0.7, 2.4], I('CHAMBER'), I('CHAMBER')],
      ['Wafer', [1.2, 1.9, 1.6], I('CHAMBER'), I('CHAMBER')],
      ['Showerhead', [0, 4.1, 3.1], I('CHAMBER'), I('GAS')],
      ['RF coil', [-2.1, 5.9, 1.2], I('CHAMBER'), I('CHAMBER')],
      ['Gas box (flow controllers)', [5.9, 7.7, 0], I('CHAMBER'), I('GAS')],
      ['Throttle valve → pump', [2.6, -1.0, 1.2], I('CHAMBER'), I('CHAMBER')],
      ['RF generator + match', [-6.0, 6.9, 0], I('CHAMBER'), I('CHAMBER')],
      ['Bias RF', [-6.6, 1.7, 0], I('CHAMBER'), I('PLASMA')],
      ['Plasma', [1.7, 3.6, 2.2], I('PLASMA'), I('PLASMA')],
      ['Ions pulled down by the bias', [0, 2.2, 2.6], I('PLASMA'), I('PLASMA')],
      ['Resist lines protect the film', [0, 1.95, -0.4], I('PLASMA'), I('PLASMA')],
      ['OES window', [-1.2, 3.6, -3.6], I('ENDPOINT'), I('FDC')],
      ['OES signal: drops at endpoint', [0, 9.7, -1.2], I('ENDPOINT'), I('ENDPOINT')],
      ['RF reflected power, one run', [0, 9.7, -1.2], I('FDC'), I('PM')],
      ['Reference band', [-4.4, 7.4, -1.2], I('FDC'), I('FDC')],
      ['RF match: reflected power', [-4.8, 6.5, 0.4], I('FDC'), I('FDC')],
      ['Pressure gauge', [-4.9, 4.7, -1.2], I('FDC'), I('FDC')],
      [`RF-hours: 0 → ${PM_HOURS}`, [5.4, 7.6, -1.2], I('WEAR'), I('PM')],
      [`Bias ${BIAS(0)} → ${BIAS(PM_HOURS).toFixed(1)} nm`, [0, 5.7, 3.4], I('WEAR'), I('WEAR')],
      ['Polymer on the walls', [-3.2, 2.2, -1.8], I('WEAR'), I('WEAR')],
      ['Clean, season, qualify', [0, 5.7, 3.4], I('PM'), I('PM')],
      ['ETCH-03A: out of band', [0, 9.8, -1.2], I('TWINS'), I('TWINS')],
      ['ETCH-03B: normal', [B_X, 9.8, -1.2], I('TWINS'), I('TWINS')],
    ];
    return { items, labels };
  };
  root.FabBuild3D.register(DATA);
})(typeof window !== 'undefined' ? window : globalThis);
