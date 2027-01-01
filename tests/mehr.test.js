// Start: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), M = require('../mehr-logik.js');
const mal = (n, f) => { for (let i = 0; i < n; i++) f(i); };

test('Doppelfuchs: schieben, verbinden, Ende erkennen', () => {
  const {move, stuck} = M.z2048, zeile = (r, d = 0) => move([...r, ...Array(12).fill(0)], 4, d);
  assert.deepEqual(zeile([2, 2, 2, 2]).v.slice(0, 4), [4, 4, 0, 0]);
  assert.deepEqual(zeile([0, 2, 0, 2]).v.slice(0, 4), [4, 0, 0, 0]);
  assert.deepEqual(zeile([2, 2, 4, 0], 2).v.slice(0, 4), [0, 0, 4, 4]);
  assert.equal(zeile([4, 4, 8, 0]).gain, 8);
  assert.equal(zeile([2, 4, 0, 0]).changed, false);
  assert.deepEqual(move([2, 0, 2, 0], 2, 1).v, [4, 0, 0, 0]);
  assert.deepEqual(move([2, 0, 2, 0], 2, 3).v, [0, 0, 4, 0]);
  assert.ok(stuck([2, 4, 4, 2], 2)); assert.ok(!stuck([2, 2, 4, 8], 2));
});
test('Zahlen-Ziel: Lösung stimmt, jede Zahl höchstens einmal, nicht zu leicht', () => {
  for (const l of ['leicht', 'mittel', 'schwer']) mal(150, () => {
    const z = M.ziel(l), pool = [...z.nums];
    for (const [a, op, b, r] of z.steps) { for (const x of [a, b]) { assert.ok(pool.includes(x)); pool.splice(pool.indexOf(x), 1); } assert.equal(M.calc(a, op, b), r); assert.ok(r > 0); pool.push(r); }
    assert.equal(z.steps.at(-1)[3], z.target); assert.ok(!M.easy(z.nums, z.target, 1));
  });
  assert.equal(M.calc(3, '-', 7), 0); assert.equal(M.calc(12, '/', 5), 0);
});
test('Rechen-Sudoku: regelgerecht und eindeutig', () => {
  for (const n of [4, 5, 6]) for (const all of [false, true]) mal(12, () => {
    const k = M.rechensudoku(n, all);
    M.range(n).forEach(y => { assert.equal(new Set(k.sol.slice(y * n, y * n + n)).size, n); assert.equal(new Set(M.range(n).map(x => k.sol[x * n + y])).size, n); });
    assert.deepEqual(k.cages.flatMap(c => c.cells).sort((a, b) => a - b), M.range(n * n));
    assert.ok(k.cages.every(c => M.cageCheck(c, k.sol, n) && (all || '=+-'.includes(c.op))));
    assert.equal(M.kenOther(k), null);
  });
});
test('Kakuro: Summen stimmen, keine Doppelten, eindeutig', () => {
  for (const w of [5, 7, 9]) mal(4, () => {
    const k = M.kakuro(w);
    for (const r of k.runs) { const d = r.cells.map(i => k.sol[i]); assert.equal(d.reduce((a, b) => a + b), r.sum); assert.equal(new Set(d).size, d.length); assert.ok(d.length > 1); assert.ok(!k.cells.includes(r.clue)); }
    assert.ok(k.cells.every(i => k.runs.filter(r => r.cells.includes(i)).length === 2));
    assert.equal(M.kakOther(k), null); assert.ok(k.help <= (w < 9 ? 3 : 9), 'Hilfen ' + k.help);
  });
});
test('Minenfuchs: erster Tipp sicher, mit Logik lösbar', () => {
  for (const l in M.MINEN) mal(10, t => {
    const [w, h, m] = M.MINEN[l], first = (t * 17) % (w * h), f = M.minen(w, h, m, first);
    assert.equal(f.mine.filter(Boolean).length, m); assert.equal(f.num[first], 0); assert.ok(f.fair);
  });
});
test('Zahlenbild: alle Bilder und Zufallsmuster ohne Raten lösbar', () => {
  for (const n of [5, 10]) for (const [name, t] of M.BILDER[n]) { const p = [...t.replaceAll('|', '')].map(c => c === '#' ? 1 : 0); assert.equal(p.length, n * n, name); assert.deepEqual(M.lineSolve(M.cluesOf(p, n), n), p, name); }
  mal(20, () => { const b = M.bild('zufall'); assert.deepEqual(M.lineSolve(M.cluesOf(b.sol, 10), 10), b.sol); });
});
test('Zahlenschloss: Hinweise', () => {
  assert.deepEqual(M.pruefe('123', '426'), [1, 0]); assert.deepEqual(M.pruefe('625', '426'), [1, 1]); assert.deepEqual(M.pruefe('426', '426'), [3, 0]);
  mal(200, () => { const c = M.schloss(5, 6); assert.match(c, /^[1-6]{5}$/); assert.equal(new Set(c).size, 5); });
  // Doppelte Ziffern zählen nur so oft, wie sie im Code stehen
  assert.deepEqual(M.pruefe('355', '335'), [2, 0]); assert.deepEqual(M.pruefe('533', '335'), [1, 2]); assert.deepEqual(M.pruefe('1111', '1223'), [1, 0]); assert.deepEqual(M.pruefe('001', '100'), [1, 2]);
  for (const max of [6, 9, 10]) for (let len = 3; len <= 12; len++) mal(50, () => {
    const c = M.schloss(len, max); assert.match(c, max === 10 ? /^[0-9]+$/ : max === 9 ? /^[1-9]+$/ : /^[1-6]+$/); assert.equal(c.length, len); if (len <= max) assert.equal(new Set(c).size, len); assert.deepEqual(M.pruefe(c, c), [len, 0]);
  });
});
test('Zahlenreihe: zehn verschiedene Reihen mit ganzen Zahlen ab 0', () => {
  for (const l of ['leicht', 'mittel', 'schwer']) mal(200, () => { const r = M.reihen(l); assert.equal(r.length, 10); assert.ok(r.every(x => x.row.length === 6 && x.row.every(k => Number.isInteger(k) && k >= 0 && k < 100000)), JSON.stringify(r)); });
});
test('Rechen-Memory: jedes Ergebnis genau ein Paar', () => {
  for (const p of [6, 8, 10]) for (const art of ['plus', 'mal', 'mix']) mal(50, () => {
    const c = M.memory(p, art), by = Map.groupBy(c, x => x.r);
    assert.equal(c.length, 2 * p); assert.equal(by.size, p);
    for (const [r, two] of by) { assert.equal(two.length, 2); const [a, op, b] = two.find(x => /\D/.test(x.t)).t.split(' '); assert.equal(M.calc(+a, {'−': '-', '×': '*', '÷': '/'}[op] || op, +b), r); }
  });
});
test('Schiebepuzzle: lösbar, Schieben ganzer Reihen', () => {
  assert.deepEqual(M.slide([1, 2, 3, 4, 5, 6, 7, 8, 0], 3, 6), [1, 2, 3, 4, 5, 6, 0, 7, 8]);
  assert.equal(M.slide([1, 2, 3, 4, 5, 6, 7, 8, 0], 3, 4), null);
  // Zufälliges Schieben ab der Lösung muss immer als lösbar gelten, ein einzelner Tausch nie.
  for (const n of [3, 4, 5]) { let v = [...M.range(n * n).slice(1), 0]; mal(300, () => { v = M.slide(v, n, M.pick(0, n * n - 1)) || v; assert.ok(M.solvable(v, n)); }); const w = [...M.range(n * n).slice(1), 0]; [w[0], w[1]] = [w[1], w[0]]; assert.ok(!M.solvable(w, n)); assert.ok(M.solvable(M.puzzle(n), n)); }
});
