/* test/build3d.test.js — the 3D transistor must follow the lab's own process order.
 * The scene itself needs WebGL, so this checks its data: the stages are the engine's
 * steps in the engine's order, and every lesson that shows the scene opens on a stage. */
const test = require('node:test');
const assert = require('node:assert');
const B = require('../js/build3d.js');
const { STEPS } = require('../engine/sim.js');
require('../js/content.js');
const { LESSONS } = globalThis.FABLAB;

test('stages follow the engine\'s process steps, in order', () => {
  const engine = STEPS.map(s => s.id).filter(id => id !== 'START');
  const scene = B.STAGES.filter(s => s.step).map(s => s.step);
  assert.deepStrictEqual(scene, engine);
  assert.strictEqual(B.STAGES[0].id, 'BARE');
  for (const s of B.STAGES) assert.ok(s.title && s.short && s.text.length > 60, `${s.id} is described`);
});

test('every lesson that shows the 3D scene opens on a real stage', () => {
  const uses = LESSONS.filter(l => l.figure === 'build3d' || l.steps.some(s => s.figure === 'build3d')).map(l => l.id).sort();
  assert.deepStrictEqual(uses, Object.keys(B.LESSON_STAGE).sort(), 'the mapping and the course agree');
  for (const [lid, st] of Object.entries(B.LESSON_STAGE)) assert.ok(B.indexOf(st) >= 0, `${lid} → ${st}`);
});

test('the three.js bundle is vendored with its licence', () => {
  const fs = require('fs'), path = require('path');
  const dir = path.join(__dirname, '..', 'vendor', 'three');
  assert.ok(fs.existsSync(path.join(dir, 'LICENSE')));
  const head = fs.readFileSync(path.join(dir, 'fab-three.min.js'), 'utf8').slice(0, 200);
  assert.match(head, /three\.js .*MIT/);
});
