'use strict';
// Reine Logik für Gitterfuchs ohne Oberfläche (auch unter Node testbar). Felder sind von 0 an zeilenweise nummeriert, 0 = leer.
const Sudoku = (() => {
  // bw × bh = Breite und Höhe eines Blocks; givens = Zahl der Vorgaben, bei der das Leeren je Stufe aufhört.
  // anyTier: 4×4 ist immer mit den einfachsten Schritten lösbar, dort unterscheidet nur die Zahl der Vorgaben die Stufen.
  const VARIANTS = {
    k4: {name: 'Klein 4×4', n: 4, bw: 2, bh: 2, givens: {leicht: 8, mittel: 4}, anyTier: true},
    k6: {name: 'Mittel 6×6', n: 6, bw: 3, bh: 2, givens: {leicht: 18, mittel: 11}},
    k9: {name: 'Klassisch 9×9', n: 9, bw: 3, bh: 3, givens: {leicht: 38, mittel: 30, schwer: 25, profi: 0}},
    x9: {name: 'Diagonal 9×9', n: 9, bw: 3, bh: 3, diagonal: true, givens: {leicht: 36, mittel: 27, schwer: 21, profi: 0}}
  };
  // tier = schwierigster Denkschritt, den ein Rätsel dieser Stufe braucht (siehe solve)
  const LEVELS = {leicht: {name: 'Leicht', tier: 1}, mittel: {name: 'Mittel', tier: 2}, schwer: {name: 'Schwer', tier: 3}, profi: {name: 'Fuchs-Profi', tier: 4}};

  const range = n => Array.from({length: n}, (_, i) => i);
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const bits = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const digit = m => 32 - Math.clz32(m); // Zahl zu einer Maske mit genau einem Bit

  const geos = {};
  function geo(key) {
    if (geos[key]) return geos[key];
    const {n, bw, bh, diagonal} = VARIANTS[key], r = range(n);
    const rows = r.map(y => r.map(x => y * n + x)), cols = r.map(x => r.map(y => y * n + x));
    const boxes = r.map(b => r.map(k => (Math.floor(b / bh) * bh + Math.floor(k / bw)) * n + b % bh * bw + k % bw));
    const diags = diagonal ? [r.map(i => i * n + i), r.map(i => i * n + n - 1 - i)] : [];
    const units = [...boxes, ...rows, ...cols, ...diags];
    const sets = range(n * n).map(i => new Set(units.filter(u => u.includes(i)).flat()));
    sets.forEach((s, i) => s.delete(i));
    return geos[key] = {n, bw, bh, cells: n * n, all: (1 << n) - 1, rows, cols, boxes, units, lines: units.slice(n), onDiag: new Set(diags.flat()),
      sees: sets, peers: sets.map(s => [...s])};
  }

  // Löst wie ein Mensch, ohne Raten. Ein so gelöstes Rätsel hat deshalb immer genau eine Lösung.
  // 1: Zahl passt im Block nur in ein Feld. 2: einzige Zahl im Feld oder einziges Feld in Zeile/Spalte/Diagonale.
  // 3: Block und Linie sperren sich, Paare. 4: Dreiergruppen, X-Wing, XY-Wing.
  // onlyNext: liefert nur das nächste Feld, das sich sicher füllen lässt.
  function solve(key, start, maxTier = 4, onlyNext = false) {
    const g = geo(key), {n} = g, v = [...start], c = new Array(g.cells);
    let left = 0, tier = 0, next = null;
    for (let i = 0; i < g.cells; i++) {
      c[i] = 0;
      if (v[i]) continue;
      left++;
      c[i] = g.all;
      for (const p of g.peers[i]) if (v[p]) c[i] &= ~(1 << v[p] - 1);
    }
    const place = (i, bit, why) => {
      v[i] = digit(bit);
      c[i] = 0;
      left--;
      for (const p of g.peers[i]) c[p] &= ~bit;
      next = {i, d: v[i], why};
      return true;
    };
    const drop = (i, mask) => { if (!(c[i] & mask)) return false; c[i] &= ~mask; return true; };
    const where = (u, bit) => u.filter(i => c[i] & bit);

    function single(units, why) {
      for (const u of units) {
        let once = 0, twice = 0;
        for (const i of u) { twice |= once & c[i]; once |= c[i]; }
        once &= ~twice;
        if (once) { const bit = once & -once; return place(u.find(i => c[i] & bit), bit, why); }
      }
      return false;
    }
    function naked() {
      for (let i = 0; i < g.cells; i++) if (c[i] && !(c[i] & c[i] - 1)) return place(i, c[i], 'feld');
      return false;
    }
    function locked() {
      for (const u of g.units) for (let d = 0; d < n; d++) {
        const bit = 1 << d, w = where(u, bit);
        if (w.length < 2 || w.length > 3) continue;
        let hit = false;
        for (const p of g.peers[w[0]]) if (c[p] & bit && w.every(i => g.sees[p].has(i))) hit = drop(p, bit) || hit;
        if (hit) return true;
      }
      return false;
    }
    // k Felder mit zusammen nur k Zahlen (offen) oder k Zahlen in nur k Feldern (versteckt)
    function groups(k) {
      for (const u of g.units) {
        const open = u.filter(i => c[i]);
        if (open.length <= k) continue;
        const pick = (from, mask, got) => {
          if (got.length === k) {
            let hit = false;
            for (const i of open) if (!got.includes(i)) hit = drop(i, mask) || hit;
            return hit;
          }
          for (let j = from; j < open.length; j++) {
            const m = mask | c[open[j]];
            if (bits(m) <= k && pick(j + 1, m, [...got, open[j]])) return true;
          }
          return false;
        };
        if (pick(0, 0, [])) return true;
        const spots = range(n).map(d => open.reduce((m, i, j) => c[i] >> d & 1 ? m | 1 << j : m, 0));
        const hide = (from, mask, cells, count) => {
          if (count === k) {
            let hit = false;
            open.forEach((i, j) => { if (cells >> j & 1) hit = drop(i, ~mask) || hit; });
            return hit;
          }
          for (let d = from; d < n; d++) if (spots[d] && bits(cells | spots[d]) <= k && hide(d + 1, mask | 1 << d, cells | spots[d], count + 1)) return true;
          return false;
        };
        if (hide(0, 0, 0, 0)) return true;
      }
      return false;
    }
    function xWing() {
      for (const [A, B] of [[g.rows, g.cols], [g.cols, g.rows]]) for (let d = 0; d < n; d++) {
        const bit = 1 << d, at = A.map(u => u.reduce((m, i, j) => c[i] & bit ? m | 1 << j : m, 0));
        for (let a = 0; a < n; a++) if (bits(at[a]) === 2) for (let b = a + 1; b < n; b++) if (at[a] === at[b]) {
          let hit = false;
          B.forEach((u, j) => { if (at[a] >> j & 1) u.forEach((i, k) => { if (k !== a && k !== b) hit = drop(i, bit) || hit; }); });
          if (hit) return true;
        }
      }
      return false;
    }
    function xyWing() {
      for (let p = 0; p < g.cells; p++) {
        if (bits(c[p]) !== 2) continue;
        const arms = g.peers[p].filter(i => bits(c[i]) === 2 && bits(c[i] & c[p]) === 1);
        for (const a of arms) for (const b of arms) {
          const z = c[a] & c[b] & ~c[p];
          if (a >= b || !z || (c[a] & c[p]) === (c[b] & c[p])) continue;
          let hit = false;
          for (const i of g.peers[a]) if (i !== p && g.sees[b].has(i)) hit = drop(i, z) || hit;
          if (hit) return true;
        }
      }
      return false;
    }
    const steps = [[1, () => single(g.boxes, 'block')], [2, naked], [2, () => single(g.lines, 'linie')],
      [3, locked], [3, () => groups(2)], [4, () => groups(3)], [4, xWing], [4, xyWing]].filter(s => s[0] <= maxTier);
    while (left) {
      const step = steps.find(s => s[1]());
      if (!step) break;
      tier = Math.max(tier, step[0]);
      if (onlyNext && next) return next;
    }
    return onlyNext ? null : {solved: !left, tier, values: v};
  }

  // Zufälliges, vollständig gefülltes Feld
  function fill(key) {
    const g = geo(key), v = Array(g.cells).fill(0), c = Array(g.cells).fill(g.all);
    const run = () => {
      let best = -1, min = 99;
      for (let i = 0; i < g.cells; i++) if (!v[i]) { const b = bits(c[i]); if (b < min) { min = b; best = i; } }
      if (best < 0) return true;
      for (const d of shuffle(range(g.n))) {
        const bit = 1 << d;
        if (!(c[best] & bit)) continue;
        v[best] = d + 1;
        const changed = g.peers[best].filter(p => !v[p] && c[p] & bit);
        for (const p of changed) c[p] &= ~bit;
        if (run()) return true;
        v[best] = 0;
        for (const p of changed) c[p] |= bit;
      }
      return false;
    };
    run();
    return v;
  }

  // Ein Versuch: leert Felder paarweise (punktsymmetrisch), solange das Rätsel mit den Denkschritten der Stufe lösbar bleibt.
  // Braucht das Ergebnis nicht wirklich die Denkschritte der Stufe, kommt null zurück.
  function attempt(key, level) {
    const g = geo(key), {tier} = LEVELS[level], stop = VARIANTS[key].givens[level], solution = fill(key), given = [...solution];
    let count = g.cells;
    for (const i of shuffle(range(Math.ceil(g.cells / 2)))) {
      if (count <= stop) break;
      const j = g.cells - 1 - i;
      given[i] = given[j] = 0;
      if (solve(key, given, tier).solved) count -= i === j ? 1 : 2;
      else { given[i] = solution[i]; given[j] = solution[j]; }
    }
    return VARIANTS[key].anyTier || solve(key, given, tier).tier === tier ? {given, solution} : null;
  }

  // Ist das Feld vollständig und regelgerecht?
  const correct = (key, v) => v.length === geo(key).cells && geo(key).units.every(u => u.reduce((m, i) => v[i] ? m | 1 << v[i] - 1 : m, 0) === geo(key).all);
  const levelsOf = key => Object.keys(VARIANTS[key].givens);

  return {VARIANTS, LEVELS, geo, solve, fill, attempt, correct, levelsOf};
})();

if (typeof module !== 'undefined') module.exports = Sudoku;
