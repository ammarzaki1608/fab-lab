/* test/incident.test.js — the guided incident must not lie.
 *
 * Every case is re-run headless on its pinned seed, and each clue the guide's text relies
 * on (the yield drop, the top fail bin, which SPC chart moved, which tool alarms in FDC,
 * whether the chambers split) is asserted against the engine's own numbers. If the engine
 * changes and a clue disappears, this fails before a student is sent to look for it.
 */
const test = require('node:test');
const assert = require('node:assert');
const api = require('../engine/sim.js');
const M = require('../sim/js/incident.js');

const run = id => {
  const c = M.CASES.find(x => x.id === id);
  const { sim, snap } = M.stage(api.createSim, c);
  return { c, e: M.evidence(sim.state, snap, api) };
};
const low = (e, below) => e.chambers.filter(x => x.y < below).map(x => x.tool).sort();

test('every case is well formed', () => {
  assert.strictEqual(M.CASES.length, 3);
  const ids = new Set();
  for (const c of M.CASES) {
    assert.ok(!ids.has(c.id), 'unique id'); ids.add(c.id);
    assert.ok(api.FAULTS[c.fault], `${c.id}: fault exists`);
    assert.strictEqual(api.FAULTS[c.fault].tool, c.answer, `${c.id}: the answer is the faulted tool`);
    assert.ok(c.options.some(o => o.tool === c.answer), `${c.id}: answer is an option`);
    assert.strictEqual(new Set(c.options.map(o => o.tool)).size, c.options.length, `${c.id}: options distinct`);
    for (const o of c.options) assert.ok(api.createSim({ seed: 1 }).state.tools[o.tool], `${o.tool} is a real tool`);
    assert.ok(/^(pm:(ETCH|CMP)|clear)$/.test(c.fix.act), `${c.id}: fix action is known`);
  }
});

test('case 1: etch chamber A — big drop, three tools split low, only ETCH-03A alarms', () => {
  const { e } = run('overnight-drop');
  assert.ok(e.yBefore > 98 && e.yNow < 90, `yield ${e.yBefore.toFixed(1)} → ${e.yNow.toFixed(1)}`);
  assert.strictEqual(e.pareto[0].bin, 3, 'Idsat (speed) is the top fail bin');
  assert.strictEqual(e.failKind, 'parametric');
  assert.deepStrictEqual(low(e, 95), ['CMP-01A', 'ETCH-03A', 'PECVD-02A'], 'the confounded trio');
  assert.deepStrictEqual(e.fdc.map(f => f.tool), ['ETCH-03A'], 'only the etch chamber alarms');
  assert.ok(e.spc.some(s => s.step === 'ETCH'), 'final gate length goes out of control');
});

test('case 2: furnace — no chamber split, oxide SPC moves, FURN-01 alarms', () => {
  const { e } = run('speed-bins');
  const drop = e.yBefore - e.yNow;
  assert.ok(drop > 5 && drop < 9, `drop of ${drop.toFixed(1)} points ("about 7")`);
  assert.strictEqual(e.pareto[0].bin, 3, 'speed (Idsat) bin leads');
  assert.ok(e.chamberSpread <= 2, `twins within ${e.chamberSpread.toFixed(2)} points`);
  assert.strictEqual(e.spc[0].step, 'OX', 'gate-oxide chart moved most');
  assert.ok(!e.spc.some(s => ['IMPL', 'ANNEAL'].includes(s.step)), 'implant/anneal charts in control');
  assert.deepStrictEqual(e.fdc.map(f => f.tool), ['FURN-01']);
});

test('case 3: particles — defect bin, SPC quiet, PECVD-02A alarms', () => {
  const { e } = run('random-kills');
  const drop = e.yBefore - e.yNow;
  assert.ok(drop > 1 && drop < 4, `drop of ${drop.toFixed(1)} points ("about 2")`);
  assert.strictEqual(e.pareto[0].bin, 5, 'defect / short leads');
  assert.strictEqual(e.failKind, 'defect');
  assert.deepStrictEqual(e.spc, [], 'no SPC chart out of control');
  assert.deepStrictEqual(e.fdc.map(f => f.tool), ['PECVD-02A']);
  assert.deepStrictEqual(low(e, 97), ['CMP-01A', 'ETCH-03A', 'PECVD-02A'], 'the confounded trio again');
});

test('the fix works: yield recovers after the case\'s fix', () => {
  for (const c of M.CASES) {
    const { sim } = M.stage(api.createSim, c);
    if (c.fix.act.startsWith('pm:')) sim.pm(c.fix.act.slice(3)); else sim.setFault(c.fault, false);
    const snap = M.snapshot(sim.state);
    sim.run(1500);
    const e = M.evidence(sim.state, snap, api);
    // lots already past the bad tool still finish bad, so compare the newest lots only
    const newest = sim.state.sorted.slice(-5).map(x => x.yield * 100);
    const y = newest.reduce((a, b) => a + b, 0) / newest.length;
    assert.ok(y > 97, `${c.id}: newest lots back to ${y.toFixed(1)}% (window avg ${e.yNow.toFixed(1)}%)`);
  }
});
