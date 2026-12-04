/* test/roles.test.js — the roles map points at real lessons and covers every phase. */
const test = require('node:test');
const assert = require('node:assert');
require('../js/content.js');
const { LESSONS } = globalThis.FABLAB;
const { PHASES, AREAS, ROLES } = require('../js/roles.js');

test('every role is complete and links to a lesson that exists', () => {
  const ids = new Set();
  for (const r of ROLES) {
    assert.ok(!ids.has(r.id), `unique ${r.id}`); ids.add(r.id);
    assert.ok(AREAS.some(a => a.id === r.area), `${r.id}: area ${r.area}`);
    assert.ok(r.title && r.aka && r.does.length > 40, `${r.id} is described`);
    assert.ok(r.phases.every(i => i >= 0 && i < PHASES.length), `${r.id}: phases valid`);
    if (r.lesson !== null) assert.ok(LESSONS.some(l => l.id === r.lesson), `${r.id}: lesson ${r.lesson} exists`);
  }
});

test('every phase and every area has roles', () => {
  PHASES.forEach((p, i) => assert.ok(ROLES.some(r => r.phases.includes(i)), `phase ${p.name}`));
  AREAS.forEach(a => assert.ok(ROLES.filter(r => r.area === a.id).length >= 3, `area ${a.name}`));
});

test('lesson 19 names real job titles, not "graduate role", and shows the map', () => {
  const l = LESSONS.find(x => x.id === 'test-phases');
  const text = l.steps.flatMap(s => s.body.concat(s.note || '')).join(' ') + l.job.does;
  assert.doesNotMatch(text, /graduate (test|role)|graduate roles/i);
  assert.match(text, /Product Development Engineer/);
  assert.ok(l.steps.some(s => s.figure === 'roles'));
  // the six phases in the copy are the six in the map
  assert.doesNotMatch(JSON.stringify(ROLES), /\bAMD\b|Micron|Intel\b|TSMC|Samsung\b/, 'the map names roles, not employers');
  PHASES.forEach(p => assert.match(text, new RegExp(p.name.split(' ')[0], 'i'), p.name));
});

test('the whole site stays general: no employer or vendor is named anywhere', () => {
  const fs = require('fs'), path = require('path');
  const NAMES = /\b(AMD|Micron|Intel|TSMC|Samsung|Infineon|GlobalFoundries|NVIDIA|SK ?hynix|Qualcomm|Texas Instruments|ASML|Applied Materials|Lam Research|KLA|Teradyne|Advantest)\b/;
  const ROOT = path.join(__dirname, '..');
  const files = ['index.html', 'sim/index.html'];
  for (const dir of ['js', 'js/scenes3d', 'sim/js', 'engine']) {
    for (const f of fs.readdirSync(path.join(ROOT, dir))) if (f.endsWith('.js')) files.push(path.join(dir, f));
  }
  for (const f of files) {
    const m = fs.readFileSync(path.join(ROOT, f), 'utf8').match(NAMES);
    assert.ok(!m, `${f} names "${m && m[0]}"`);
  }
});
