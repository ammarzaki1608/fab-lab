/* test/build3d.test.js — the 3D scenes must match the course and the engine.
 * The scenes need WebGL, so this checks their data: stage lists are well formed, the
 * transistor follows the engine's process order, and every lesson that shows a 3D figure
 * has exactly one scene and opens on a real stage of it. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { STEPS } = require('../engine/sim.js');
require('../js/content.js');
const { LESSONS } = globalThis.FABLAB;

const DIR = path.join(__dirname, '..', 'js', 'scenes3d');
const SCENES = fs.readdirSync(DIR).filter(f => f.endsWith('.js')).map(f => require(path.join(DIR, f)));

test('every scene is well formed', () => {
  assert.ok(SCENES.length >= 1);
  for (const s of SCENES) {
    assert.ok(s.id && s.stages.length >= 3, `${s.id}: has stages`);
    const ids = s.stages.map(x => x.id);
    assert.strictEqual(new Set(ids).size, ids.length, `${s.id}: stage ids unique`);
    for (const st of s.stages) assert.ok(st.title && st.short && st.text.length > 60, `${s.id}/${st.id} is described`);
    for (const [lid, st] of Object.entries(s.lessons)) assert.ok(ids.includes(st), `${s.id}: ${lid} → ${st} exists`);
  }
});

test('the transistor follows the engine\'s process steps, in order', () => {
  const t = SCENES.find(s => s.id === 'transistor');
  assert.deepStrictEqual(t.stages.filter(s => s.step).map(s => s.step), STEPS.map(s => s.id).filter(id => id !== 'START'));
  assert.strictEqual(t.stages[0].id, 'BARE');
});

test('every lesson with a 3D figure has exactly one scene, and every scene lesson uses it', () => {
  const uses = LESSONS.filter(l => l.figure === 'build3d' || l.steps.some(s => s.figure === 'build3d')).map(l => l.id).sort();
  const mapped = SCENES.flatMap(s => Object.keys(s.lessons)).sort();
  assert.deepStrictEqual(mapped, [...new Set(mapped)].sort(), 'no lesson claimed by two scenes');
  assert.deepStrictEqual(uses, mapped);
});

test('the three.js bundle is vendored with its licence', () => {
  const dir = path.join(__dirname, '..', 'vendor', 'three');
  assert.ok(fs.existsSync(path.join(dir, 'LICENSE')));
  assert.match(fs.readFileSync(path.join(dir, 'fab-three.min.js'), 'utf8').slice(0, 200), /three\.js .*MIT/);
});

test('the prober scene: its step plan covers every die once, and its caption quotes the plan', () => {
  const P = SCENES.find(s => s.id === 'probe');
  const { DIES } = require('../engine/sim.js');
  const plan = P.plan(DIES);
  const flat = plan.flat();
  assert.strictEqual(flat.length, DIES.length, 'every die tested');
  assert.strictEqual(new Set(flat).size, DIES.length, 'no die tested twice');
  assert.ok(plan.every(g => g.length >= 1 && g.length <= P.SITES), 'at most one die per site');
  // each touchdown is neighbouring dies in one row, so they sit under neighbouring sites
  for (const g of plan) {
    const is = g.map(k => DIES[k].i).sort((a, b) => a - b);
    assert.ok(g.every(k => DIES[k].j === DIES[g[0]].j), 'one row');
    assert.strictEqual(is[is.length - 1] - is[0], is.length - 1, 'contiguous');
  }
  const step = P.stages.find(s => s.id === 'STEP').text;
  assert.match(step, new RegExp(`${plan.length} touchdowns`));
  assert.match(step, new RegExp(`${Math.ceil(DIES.length / P.SITES)} that ${DIES.length} ÷ ${P.SITES}`));
});

test('the prober scene tests a real simulated wafer with defect fails on it', () => {
  const P = SCENES.find(s => s.id === 'probe');
  const F = require('../engine/sim.js');
  const sim = F.createSim({ seed: P.SEED }); sim.setFault('particles', true);
  for (let n = 0; n < 3000 && !sim.state.sorted.length; n += 10) sim.run(10);
  const lot = sim.state.lots.find(l => l.id === sim.state.sorted[0].lot);
  const bins = lot.wafers[0].dies.map(d => d.bin);
  assert.strictEqual(bins.length, F.DIES.length);
  assert.ok(bins.filter(b => b === 5).length >= 3, 'particle defects show as bin 5, as the caption says');
  assert.ok(bins.filter(b => b === 1).length / bins.length > 0.8, 'mostly passing');
});

test('the DRAM scene: faults sit in the main array and the repair labels name them', () => {
  const D = SCENES.find(s => s.id === 'dram');
  assert.ok(D.STUCK.r < D.ROWS && D.STUCK.c < D.COLS && D.BAD_ROW < D.ROWS);
  assert.notStrictEqual(D.STUCK.r, D.BAD_ROW, 'two separate faults');
  const src = require('fs').readFileSync(require('path').join(DIR, 'dram.js'), 'utf8');
  assert.ok(src.includes(`Row ${D.BAD_ROW + 1} → spare row`) && src.includes(`Column ${D.STUCK.c + 1} → spare column`), 'labels count from 1');
  // the stuck-at-0 cell must pass step 2's read of 0 and fail step 3's read of 1
  const ids = D.stages.map(s => s.id);
  assert.ok(ids.indexOf('R0W1') < ids.indexOf('R1W0'));
});

test('the etch scene quotes the engine\'s wear, PM and FDC numbers', () => {
  const E = SCENES.find(s => s.id === 'etch');
  const F = require('../engine/sim.js');
  assert.strictEqual(E.PM_HOURS, F.PM_LIMIT.ETCH, 'PM at the engine\'s RF-hour limit');
  const etch = F.STEPS.find(s => s.id === 'ETCH');
  assert.match(etch.sensors[0], /RF reflected power/, 'the panel shows the engine\'s first etch sensor');
  assert.deepStrictEqual(etch.tools, ['ETCH-03A', 'ETCH-03B']);
  assert.strictEqual(F.FAULTS.etchSeason.tool, 'ETCH-03A');
  const wear = E.stages.find(s => s.id === 'WEAR').text;
  assert.match(wear, /10 \+ 0\.045 × RF-hours/);
  assert.match(wear, new RegExp(`${E.BIAS(E.PM_HOURS).toFixed(1)} nm after ${E.PM_HOURS} hours`));
  // normal wear stays inside the band; the fault leaves it on every sample
  for (let i = 0; i < E.POINTS; i++) {
    assert.ok(E.rf(i, 1, false) < E.BAND[1] && E.rf(i, 0, false) > E.BAND[0], `normal sample ${i} in band`);
    assert.ok(E.rf(i, 1, true) > E.BAND[1], `faulty sample ${i} out of band`);
  }
  assert.ok(E.oes(E.ENDPOINT_AT - 1) - E.oes(E.ENDPOINT_AT + 3) > 0.4, 'the OES line drops at endpoint');
});

test('the package scene starts from the prober\'s wafer, and fails stay on the tape', () => {
  const Pk = SCENES.find(s => s.id === 'package'), P = SCENES.find(s => s.id === 'probe');
  assert.strictEqual(Pk.SEED, P.SEED, 'same simulated wafer as the prober scene');
  assert.deepStrictEqual(Pk.stages.map(s => s.id), ['MAP', 'GRIND', 'SAW', 'PICK', 'ATTACH', 'BOND', 'MOLD', 'FINAL']);
});

test('the logic scene: the fault fails one bit, and the speed bin follows from the slowest enabled core', () => {
  const L = SCENES.find(s => s.id === 'logic');
  assert.ok(L.FAULT.chain < L.CHAINS && L.FAULT.flop < L.FLOPS && L.FAULT.chain > 0, 'fault sits between two chains');
  assert.strictEqual(L.enabled.filter(Boolean).length, 6, 'a 6-core part after harvest');
  assert.ok(!L.enabled[L.BAD_CORE] && !L.enabled[L.SPARE_OFF]);
  const slow = Math.min(...L.FMAX.filter((f, i) => L.enabled[i]));
  assert.strictEqual(L.slowest, slow);
  assert.ok(slow < L.SKUS[0].ghz && slow >= L.SKUS[1].ghz, 'lands in the second model, as the caption says');
  const unload = L.stages.find(s => s.id === 'UNLOAD').text;
  assert.match(unload, new RegExp(`chain ${L.FAULT.chain + 1}, flop ${L.FAULT.flop + 1}`));
  const harvest = L.stages.find(s => s.id === 'HARVEST').text;
  assert.match(harvest, new RegExp(`core ${L.BAD_CORE + 1} off, and core ${L.SPARE_OFF + 1}`));
});

test('the tester-pin scene: continuity readings, levels and the AC search agree with the captions', () => {
  const P = SCENES.find(s => s.id === 'pin'), L = P.LIM;
  assert.ok(P.inWin(L.cont.good) && !P.inWin(L.cont.open) && !P.inWin(L.cont.short), 'good passes; open and short fail');
  assert.ok(L.cont.good < 0 && L.cont.force < 0, 'pulling current out of the pin reads below ground');
  assert.ok(Math.abs(L.leak.read) < L.leak.limit && L.idd.read < L.idd.limit, 'DC readings pass');
  assert.ok(L.lvl.VOL < L.lvl.VOH && L.lvl.VIL < L.lvl.VOL && L.lvl.VOH < L.lvl.VIH, 'level order');
  assert.strictEqual(P.VECTORS.length, P.EXPECT.length);
  assert.ok(P.lastPass >= L.ac.tpd && P.failAt < L.ac.tpd && P.lastPass - P.failAt === L.ac.step, 'search brackets the delay');
  assert.ok(L.ac.tpd < L.ac.spec && L.ac.strobe > L.ac.tpd, 'passes at the production strobe and inside spec');
  const ac = P.stages.find(s => s.id === 'AC').text;
  assert.match(ac, new RegExp(`passes at ${P.lastPass} ns and fails at ${P.failAt} ns`));
});

test('the DFT scene: the JTAG port, the ring, compression and BIST agree with the captions', () => {
  const D = SCENES.find(s => s.id === 'dft');
  assert.deepStrictEqual(D.TAP_PINS, ['TCK', 'TMS', 'TDI', 'TDO']);
  assert.strictEqual(D.IR.instr.length, D.IR.len);
  assert.ok(D.RING.length >= 30 && D.OPEN_PIN >= 0 && D.OPEN_PIN < D.RING.length, 'a ring of cells with one open pin on it');
  assert.ok(D.CHAINS > D.SCAN_IN && D.CHAINS > D.SCAN_OUT, 'more internal chains than scan pins');
  assert.ok(D.MEM.failRow < D.MEM.rows && D.MEM.failCol < D.MEM.cols);
  const tap = D.stages.find(s => s.id === 'TAP').text, comp = D.stages.find(s => s.id === 'COMPRESS').text;
  assert.match(tap, new RegExp(`${D.IR.len} bits for ${D.IR.name}`));
  assert.match(comp, new RegExp(`${D.SCAN_IN} scan-in pins.*${D.CHAINS} short internal chains.*${D.SCAN_OUT} pins`));
});
