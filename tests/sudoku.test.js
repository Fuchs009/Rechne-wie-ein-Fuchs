// Start: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const S = require('../sudoku.js');

// Unabhängige Gegenprobe: zählt Lösungen durch stures Probieren (höchstens bis 2).
function count(key, start) {
  const {cells, n, peers} = S.geo(key), v = [...start];
  let found = 0;
  const run = () => {
    let best = -1, options = null;
    for (let i = 0; i < cells; i++) if (!v[i]) {
      const o = [];
      for (let d = 1; d <= n; d++) if (!peers[i].some(p => v[p] === d)) o.push(d);
      if (!options || o.length < options.length) { best = i; options = o; }
    }
    if (!options) { found++; return; }
    for (const d of options) { v[best] = d; run(); v[best] = 0; if (found > 1) return; }
  };
  run();
  return found;
}

for (const key in S.VARIANTS) for (const level of S.levelsOf(key)) test(`${key} ${level}: eindeutig, regelgerecht und passend schwer`, () => {
  const {tier} = S.LEVELS[level];
  for (let k = 0; k < 15; k++) {
    let p = null;
    for (let i = 0; i < 5000 && !p; i++) p = S.attempt(key, level);
    assert.ok(p, 'kein Rätsel gefunden');
    assert.ok(S.correct(key, p.solution));
    assert.ok(p.given.every((d, i) => !d || d === p.solution[i]));
    assert.equal(count(key, p.given), 1);
    const r = S.solve(key, p.given, tier);
    assert.deepEqual(r.values, p.solution);
    if (!S.VARIANTS[key].anyTier) {
      assert.equal(r.tier, tier);
      if (tier > 1) assert.ok(!S.solve(key, p.given, tier - 1).solved);
    }
    // Der Tipp führt Schritt für Schritt bis zur Lösung.
    const v = [...p.given];
    for (let t; v.includes(0) && (t = S.solve(key, v, 4, true));) { assert.equal(t.d, p.solution[t.i]); v[t.i] = t.d; }
    assert.ok(!v.includes(0));
  }
});

test('Aufbau der Felder', () => {
  for (const key in S.VARIANTS) {
    const g = S.geo(key);
    assert.ok(g.units.every(u => new Set(u).size === g.n));
    assert.equal(new Set(g.boxes.flat()).size, g.cells);
  }
  assert.deepEqual(S.geo('k6').boxes[1], [3, 4, 5, 9, 10, 11]);
  assert.equal(S.geo('k9').peers[0].length, 20);
  assert.equal(S.geo('x9').peers[40].length, 32);
  assert.ok(!S.correct('k4', [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 1, 2]));
});

test('Beispiel in der Kurzanleitung ist richtig und eindeutig', () => {
  const alle = [...fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').matchAll(/data-mini="([^"]+)"/g)].map(m => [...m[1]].map(c => Number(c) || 0)), [a, b] = alle;
  assert.ok(alle.length === 4 && alle.every(m => m.length === 16));
  assert.ok(S.correct('k4', b));
  assert.equal(count('k4', a), 1);
  assert.ok(a.every((d, i) => !d || d === b[i]));
});
