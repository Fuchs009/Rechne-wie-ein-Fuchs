'use strict';
// Reine Logik der weiteren Spiele ohne Oberfläche (auch unter Node testbar).
const Mehr = (() => {
  const range = n => Array.from({length: n}, (_, i) => i);
  const pick = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const any = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = pick(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bits = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const sign = c => ({'-': '−', '*': '×', '/': '÷'}[c] || c);
  const near = (i, w, h) => { const x = i % w, y = Math.floor(i / w), r = []; for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if ((a !== x || b !== y) && a >= 0 && b >= 0 && a < w && b < h) r.push(b * w + a); return r; };

  // ---------- Doppelfuchs ----------
  const z2048 = {
    add(v) { const free = range(v.length).filter(i => !v[i]); if (!free.length) return -1; const i = any(free); v[i] = Math.random() < .9 ? 2 : 4; return i; },
    // dir: 0 links, 1 oben, 2 rechts, 3 unten
    move(v, n, dir) {
      const out = Array(n * n).fill(0), merged = [];
      let gain = 0;
      for (let k = 0; k < n; k++) {
        const line = range(n).map(j => { const q = dir > 1 ? n - 1 - j : j; return dir % 2 ? q * n + k : k * n + q; });
        const nums = line.map(i => v[i]).filter(Boolean);
        for (let j = 0, to = 0; j < nums.length; j++, to++) {
          let x = nums[j];
          if (nums[j + 1] === x) { x *= 2; gain += x; j++; merged.push(line[to]); }
          out[line[to]] = x;
        }
      }
      return {v: out, gain, merged, changed: out.some((x, i) => x !== v[i])};
    },
    stuck: (v, n) => range(4).every(d => !z2048.move(v, n, d).changed)
  };

  // ---------- Zahlen-Ziel ----------
  const ZIEL = {leicht: {small: 4, big: 0, use: 3, lo: 10, hi: 60}, mittel: {small: 4, big: 1, use: 4, lo: 100, hi: 400}, schwer: {small: 4, big: 2, use: 5, lo: 200, hi: 999}};
  const calc = (a, op, b) => {
    const r = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : b && a % b === 0 ? a / b : 0;
    return Number.isInteger(r) && r > 0 ? r : 0; // 0 = nicht erlaubt
  };
  function ziel(level) {
    const c = ZIEL[level];
    for (;;) {
      const nums = [...shuffle(range(9).map(i => i + 2)).slice(0, c.small), ...shuffle([25, 50, 75, 100]).slice(0, c.big)].sort((a, b) => a - b);
      let pool = shuffle([...nums]).slice(0, c.use);
      const steps = [];
      while (pool.length > 1) {
        const [a, b] = shuffle(pool).slice(0, 2).sort((x, y) => y - x);
        const op = any(['+', '+', '-', '*', '*', '/'].filter(o => calc(a, o, b) && !((o === '*' || o === '/') && b === 1) && calc(a, o, b) < 2000 && calc(a, o, b) !== b));
        if (!op) break;
        steps.push([a, op, b, calc(a, op, b)]);
        pool = [...pool.slice(2), calc(a, op, b)];
      }
      if (pool.length > 1 || pool[0] < c.lo || pool[0] > c.hi || nums.includes(pool[0]) || easy(nums, pool[0], c.use - 2)) continue;
      return {nums, target: pool[0], steps};
    }
  }
  // Geht es schon mit höchstens k Rechenschritten?
  function easy(nums, target, k) {
    if (nums.includes(target)) return true;
    if (!k) return false;
    for (let i = 0; i < nums.length; i++) for (let j = 0; j < nums.length; j++) if (i !== j && nums[i] >= nums[j]) {
      const rest = nums.filter((_, x) => x !== i && x !== j);
      for (const op of '+-*/') { const r = calc(nums[i], op, nums[j]); if (r && easy([...rest, r], target, k - 1)) return true; }
    }
    return false;
  }

  // Sucht eine Lösung, die von sol abweicht. cand(i, v) liefert die möglichen Ziffern als Maske.
  // Ergebnis: null = eindeutig, Feldliste = zweite Lösung, 'limit' = zu aufwendig.
  function other(sol, start, cells, cand, limit) {
    const v = [...start];
    let nodes = 0;
    const run = () => {
      if (++nodes > limit) return 'limit';
      let best = -1, mask = 0, min = 99;
      for (const i of cells) if (!v[i]) {
        const m = cand(i, v), b = bits(m);
        if (b < min) { min = b; best = i; mask = m; if (b < 2) break; }
      }
      if (best < 0) return cells.some(i => v[i] !== sol[i]) ? [...v] : null;
      // Die bekannte Ziffer zuletzt: So findet sich eine zweite Lösung schneller.
      const known = 1 << sol[best] - 1;
      for (let rest = mask & ~known, turn = 0; turn < 2; rest = mask & known, turn++) while (rest) {
        const bit = rest & -rest;
        rest ^= bit;
        v[best] = 32 - Math.clz32(bit);
        const r = run();
        v[best] = 0;
        if (r) return r;
      }
      return null;
    };
    return run();
  }

  // ---------- Rahmenfuchs ----------
  function cageCheck(cage, v, n) {
    const nums = cage.cells.map(i => v[i]).filter(Boolean), rest = cage.cells.length - nums.length, {op, t} = cage;
    if (op === '=') return !nums.length || nums[0] === t;
    if (op === '+') { const s = nums.reduce((a, b) => a + b, 0); return s + rest <= t && s + rest * n >= t; }
    if (op === '*') { const p = nums.reduce((a, b) => a * b, 1); return t % p === 0 && p * n ** rest >= t; }
    if (rest) return !nums.length || range(n).some(d => cageCheck(cage, {[cage.cells[0]]: nums[0], [cage.cells[1]]: d + 1}, n));
    const [a, b] = nums.sort((x, y) => y - x);
    return op === '-' ? a - b === t : a === b * t;
  }
  function kenCage(cells, sol, all) {
    const nums = cells.map(i => sol[i]).sort((a, b) => b - a);
    if (cells.length === 1) return {cells, op: '=', t: nums[0]};
    const sum = {cells, op: '+', t: nums.reduce((a, b) => a + b)}, choice = [sum];
    if (cells.length === 2) choice.push({cells, op: '-', t: nums[0] - nums[1]}, {cells, op: '-', t: nums[0] - nums[1]});
    if (all) { choice.push({cells, op: '*', t: nums.reduce((a, b) => a * b)}); if (cells.length === 2 && nums[0] % nums[1] === 0) choice.push({cells, op: '/', t: nums[0] / nums[1]}, {cells, op: '/', t: nums[0] / nums[1]}); }
    return any(choice.filter(c => c.t > 0));
  }
  function kenOther(k) {
    const {n, sol, cages} = k, of = [], all = (1 << n) - 1;
    cages.forEach(c => c.cells.forEach(i => { of[i] = c; }));
    return other(sol, Array(n * n).fill(0), range(n * n), (i, v) => {
      let m = all;
      const y = Math.floor(i / n), x = i % n;
      for (let j = 0; j < n; j++) { if (v[y * n + j]) m &= ~(1 << v[y * n + j] - 1); if (v[j * n + x]) m &= ~(1 << v[j * n + x] - 1); }
      for (let d = 1; d <= n; d++) if (m >> d - 1 & 1) { v[i] = d; if (!cageCheck(of[i], v, n)) m &= ~(1 << d - 1); v[i] = 0; }
      return m;
    }, 20000);
  }
  function rechensudoku(n, all) {
    for (;;) {
      const a = shuffle(range(n)), b = shuffle(range(n)), d = shuffle(range(n));
      const sol = range(n * n).map(i => d[(a[Math.floor(i / n)] + b[i % n]) % n] + 1);
      const free = new Set(range(n * n));
      let cages = [];
      for (const i of shuffle(range(n * n))) {
        if (!free.delete(i)) continue;
        const cells = [i], size = any([2, 2, 2, 3, 3]);
        while (cells.length < size) {
          const next = cells.flatMap(c => [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n]).filter(c => free.has(c));
          if (!next.length) break;
          const c = any(next);
          free.delete(c);
          cells.push(c);
        }
        cages.push(kenCage(cells.sort((x, y) => x - y), sol, all));
      }
      // Bei zwei Lösungen: einen Käfig teilen, in dem sie sich unterscheiden.
      for (let t = 0; t < 30; t++) {
        const r = kenOther({n, sol, cages});
        if (!r) { if (cages.filter(c => c.cells.length === 1).length <= Math.ceil(n * n / 5)) return {n, sol, cages}; break; }
        if (r === 'limit') break;
        const c = any(cages.filter(q => q.cells.length > 1 && q.cells.some(i => r[i] !== sol[i])));
        const cut = c.cells.length === 3 ? any(c.cells.filter(i => adjacent(c.cells.filter(x => x !== i), n))) : c.cells[0];
        cages = [...cages.filter(q => q !== c), kenCage([cut], sol, all), kenCage(c.cells.filter(x => x !== cut), sol, all)];
      }
    }
  }
  const adjacent = ([a, b], n) => b - a === n || (b - a === 1 && b % n > 0);

  // ---------- Summenfuchs: Feld w × w, oberste Zeile und linke Spalte sind immer schwarz ----------
  const combos = (() => {
    const t = {};
    for (let m = 1; m < 512; m++) { let s = 0; for (let d = 0; d < 9; d++) if (m >> d & 1) s += d + 1; (t[bits(m) + '-' + s] ||= []).push(m); }
    return t;
  })();
  function runsOf(white, w) {
    const runs = [];
    for (const down of [false, true]) for (let a = 1; a < w; a++) {
      let cur = null;
      for (let b = 1; b < w; b++) {
        const i = down ? b * w + a : a * w + b;
        if (!white[i]) { cur = null; continue; }
        if (!cur) runs.push(cur = {down, clue: down ? i - w : i - 1, cells: []});
        cur.cells.push(i);
      }
    }
    return runs;
  }
  function pattern(w) {
    for (;;) {
      const white = range(w * w).map(i => i >= w && i % w > 0), flip = i => (w - Math.floor(i / w)) * w + w - i % w;
      for (const i of range(w * w)) if (white[i] && Math.random() < (w < 6 ? .1 : .16)) white[i] = white[flip(i)] = false;
      for (let again = true; again;) {
        again = false;
        for (const r of runsOf(white, w)) {
          if (r.cells.length === 1) { white[r.cells[0]] = white[flip(r.cells[0])] = false; again = true; break; }
          if (r.cells.length > 5) { const i = r.cells[2 + pick(0, r.cells.length - 5)]; white[i] = white[flip(i)] = false; again = true; break; }
        }
      }
      const cells = range(w * w).filter(i => white[i]), seen = new Set(cells.slice(0, 1));
      for (const i of seen) for (const j of [i - 1, i + 1, i - w, i + w]) if (white[j]) seen.add(j);
      if (cells.length >= (w - 1) ** 2 * .55 && seen.size === cells.length) return {white, cells};
    }
  }
  function kakOther(k) {
    const of = {};
    k.runs.forEach(r => r.cells.forEach(i => (of[i] ||= []).push(r)));
    return other(k.sol, k.given, k.cells, (i, v) => {
      let m = 511;
      for (const r of of[i]) {
        let used = 0, ok = 0;
        for (const j of r.cells) if (v[j]) { const bit = 1 << v[j] - 1; if (used & bit) return 0; used |= bit; }
        for (const c of combos[r.cells.length + '-' + r.sum] || []) if ((c & used) === used) ok |= c;
        m &= ok & ~used;
      }
      return m;
    }, 4000);
  }
  function kakuro(w, budget = 350) {
    let best = null;
    for (const end = Date.now() + budget; !best || Date.now() < end;) {
      const {white, cells} = pattern(w), runs = runsOf(white, w), sol = Array(w * w).fill(0);
      // Kleine und große Ziffern bevorzugt: Das ergibt eindeutigere Summen.
      const fill = k => {
        if (k === cells.length) return true;
        const i = cells[k], used = new Set(runs.filter(r => r.cells.includes(i)).flatMap(r => r.cells.map(j => sol[j])));
        for (const d of range(9).map(x => x + 1).sort((a, b) => Math.abs(b - 5) + Math.random() * 3 - Math.abs(a - 5) - Math.random() * 3)) if (!used.has(d)) { sol[i] = d; if (fill(k + 1)) return true; }
        sol[i] = 0;
        return false;
      };
      if (!fill(0)) continue;
      runs.forEach(r => { r.sum = r.cells.reduce((s, i) => s + sol[i], 0); });
      const k = {w, cells, runs, sol, given: Array(w * w).fill(0), help: 0};
      // Bleibt es mehrdeutig, wird ein strittiges Feld als Hilfe vorgegeben.
      for (let r; (r = kakOther(k));) {
        if (best && k.help >= best.help - 1) { k.help = 99; break; }
        const i = any(r === 'limit' ? cells.filter(c => !k.given[c]) : cells.filter(c => r[c] !== sol[c]));
        k.given[i] = sol[i];
        k.help++;
      }
      if (!best || k.help < best.help) best = k;
      if (!best.help) break;
    }
    return best;
  }

  // ---------- Minenfuchs ----------
  const MINEN = {leicht: [8, 8, 9], mittel: [9, 10, 15], schwer: [10, 13, 25]};
  const counts = (mine, w, h) => mine.map((_, i) => near(i, w, h).filter(j => mine[j]).length);
  function open(shown, mine, num, i, w, h) {
    const todo = [i];
    for (const c of todo) {
      if (shown[c] || mine[c]) continue;
      shown[c] = 1;
      if (!num[c]) todo.push(...near(c, w, h).filter(j => !shown[j]));
    }
  }
  // Lässt sich das Feld ab dem ersten Tipp allein mit Logik aufdecken?
  function logical(mine, num, first, w, h) {
    const size = w * h, shown = Array(size).fill(0), flag = Array(size).fill(false), total = mine.filter(Boolean).length;
    open(shown, mine, num, first, w, h);
    for (;;) {
      const sets = [];
      for (let i = 0; i < size; i++) if (shown[i] && num[i]) {
        const c = near(i, w, h), u = c.filter(j => !shown[j] && !flag[j]);
        if (u.length) sets.push({u, m: num[i] - c.filter(j => flag[j]).length});
      }
      const hidden = range(size).filter(i => !shown[i] && !flag[i]);
      if (!hidden.length) return true;
      sets.push({u: hidden, m: total - flag.filter(Boolean).length});
      let hit = false;
      const apply = s => {
        if (s.m === 0) { s.u.forEach(j => open(shown, mine, num, j, w, h)); return hit = true; }
        if (s.m === s.u.length) { s.u.forEach(j => { flag[j] = true; }); return hit = true; }
        return false;
      };
      if (!sets.some(apply)) for (const a of sets) {
        if (a.u.length > 8) continue;
        for (const b of sets) if (a !== b && a.u.length < b.u.length && a.u.every(j => b.u.includes(j)) && apply({u: b.u.filter(j => !a.u.includes(j)), m: b.m - a.m})) break;
        if (hit) break;
      }
      if (!hit) return false;
    }
  }
  function minen(w, h, total, first) {
    const safe = new Set([first, ...near(first, w, h)]), free = range(w * h).filter(i => !safe.has(i));
    for (const end = Date.now() + 2500; ;) {
      const mine = Array(w * h).fill(0);
      shuffle(free).slice(0, total).forEach(i => { mine[i] = 1; });
      const num = counts(mine, w, h), fair = logical(mine, num, first, w, h);
      if (fair || Date.now() > end) return {mine, num, fair};
    }
  }

  // ---------- Zahlenbild ----------
  const BILDER = {
    5: [['Herz', '.#.#.|#####|#####|.###.|..#..'], ['Haus', '..#..|.###.|#####|#.#.#|#.###'], ['Pfeil', '..#..|.###.|#####|..#..|..#..'], ['Baum', '..#..|.###.|#####|#####|..#..'], ['Pilz', '.###.|#####|#####|..#..|.###.'],
      ['Tasse', '.....|####.|#####|#####|####.'], ['Fisch', '.##.#|#####|#####|.##.#|.....'], ['Kreuz', '..#..|..#..|#####|..#..|..#..'], ['Krone', '#.#.#|#####|#####|#####|.....'], ['Hut', '.###.|.###.|.###.|#####|.....'], ['Sanduhr', '#####|.###.|..#..|.###.|#####']],
    10: [['Fuchs', '#........#|##......##|###....###|##########|##########|#..####..#|#..####..#|.########.|..######..|....##....'],
      ['Herz', '.##....##.|####..####|##########|##########|##########|.########.|..######..|...####...|....##....|..........'],
      ['Haus', '....##....|...####...|..######..|.########.|##########|.########.|.##..####.|.##..#..#.|.##..####.|.##..####.'],
      ['Baum', '....##....|...####...|..######..|...####...|..######..|.########.|..######..|##########|....##....|....##....'],
      ['Katze', '#.....#...|##...##...|#######...|#.###.#..#|#######..#|.#####...#|..######.#|..########|..#######.|..##..##..'],
      ['Fisch', '..........|...####..#|..######.#|.#.#######|##########|#########.|.#########|..######.#|...####..#|..........'],
      ['Segelboot', '....#.....|....##....|....###...|....####..|....#####.|....######|....#.....|##########|.########.|..######..'],
      ['Pilz', '...####...|..######..|.##..####.|.##..#####|##########|##########|...####...|...####...|...####...|..######..'],
      ['Blume', '...####...|..##..##..|..#.##.#..|..##..##..|...####...|##..##....|.##.##.##.|..####.##.|....####..|....##....'],
      ['Apfel', '.....##...|....##....|.###.####.|##########|##########|##########|##########|.########.|.########.|..###.##..'],
      ['Auto', '..........|..#####...|.##.#.##..|.#..#..#..|##########|##########|##########|.##....##.|.##....##.|..........'],
      ['Tasse', '..#..#....|...#..#...|..#..#....|..........|########..|##########|########.#|##########|########..|.######...'],
      ['Regenschirm', '....#.....|..#####...|.########.|##########|##########|#.#.##.#.#|....##....|....##....|..#.##....|..####....'],
      ['Hase', '.##...##..|.##...##..|.##...##..|.##...##..|.#######..|#########.|##.###.##.|#########.|.###.###..|..#####...'],
      ['Schlüssel', '..####....|.##..##...|.#....#...|.##..##...|..####....|...##.....|...##.....|...####...|...##.....|...####...'],
      ['Stern', '....##....|....##....|...####...|##########|.########.|..######..|..######..|.########.|.###..###.|##......##'],
      ['Krone', '..........|#...##...#|##..##..##|##.####.##|##########|##########|##########|##########|..........|##########']]
  };
  const clue = line => { const r = []; let c = 0; for (const x of [...line, 0]) if (x) c++; else { if (c) r.push(c); c = 0; } return r.length ? r : [0]; };
  const cluesOf = (p, n) => ({rows: range(n).map(y => clue(p.slice(y * n, y * n + n))), cols: range(n).map(x => clue(range(n).map(y => p[y * n + x])))});
  // Löst Linie für Linie ohne Raten: 1 = voll, 2 = sicher leer
  function lineSolve({rows, cols}, n) {
    const v = Array(n * n).fill(0);
    const step = (idx, cl) => {
      const now = idx.map(i => v[i]), on = Array(n).fill(0), off = Array(n).fill(0), blocks = cl[0] ? cl : [];
      const place = (k, from, line) => {
        if (k === blocks.length) { const full = [...line, ...Array(n - line.length).fill(2)]; if (full.every((x, i) => !now[i] || now[i] === x)) full.forEach((x, i) => { (x === 1 ? on : off)[i] = 1; }); return; }
        const rest = blocks.slice(k).reduce((a, b) => a + b + 1, -1);
        for (let s = from; s + rest <= n; s++) {
          const next = [...line, ...Array(s - line.length).fill(2), ...Array(blocks[k]).fill(1)];
          if (next.length < n) next.push(2);
          if (next.every((x, i) => !now[i] || now[i] === x)) place(k + 1, next.length, next);
        }
      };
      place(0, 0, []);
      let hit = false;
      idx.forEach((i, j) => { if (!v[i] && on[j] !== off[j]) { v[i] = on[j] ? 1 : 2; hit = true; } });
      return hit;
    };
    for (let hit = true; hit;) { hit = false; for (let k = 0; k < n; k++) { hit = step(range(n).map(x => k * n + x), rows[k]) || hit; hit = step(range(n).map(y => y * n + k), cols[k]) || hit; } }
    return v.includes(0) ? null : v.map(x => x === 1 ? 1 : 0);
  }
  function bild(kind, last = '') {
    if (kind === 'zufall') for (;;) {
      const p = range(100).map(() => Math.random() < .62 ? 1 : 0);
      if (lineSolve(cluesOf(p, 10), 10)) return {n: 10, name: '', sol: p};
    }
    const n = Number(kind), [name, t] = any(BILDER[n].filter(b => b[0] !== last)), mirror = Math.random() < .5;
    const sol = t.split('|').flatMap(r => (mirror ? [...r].reverse() : [...r]).map(c => c === '#' ? 1 : 0));
    return {n, name, sol};
  }

  // ---------- Zahlenschloss ----------
  // max 10 heißt 0 bis 9. Ist der Code länger, als es Ziffern gibt, dürfen Ziffern mehrfach vorkommen.
  const schloss = (len, max) => {
    const z = [...'1234567890'.slice(0, max)];
    return (len > max ? range(len).map(() => any(z)) : shuffle(z).slice(0, len)).join('');
  };
  // [richtige Ziffer am richtigen Platz, richtige Ziffer am falschen Platz]
  const pruefe = (g, code) => { const hit = [...g].filter((c, i) => c === code[i]).length; const zahl = (t, c) => t.split(c).length - 1; return [hit, [...new Set(g)].reduce((n, c) => n + Math.min(zahl(g, c), zahl(code, c)), 0) - hit]; };

  // ---------- Zahlenreihe ----------
  function reihe(level) {
    const grow = (a, f) => { const r = [a]; while (r.length < 6) r.push(f(r.at(-1), r.length, r)); return r; };
    const kinds = {
      leicht: [() => { const k = any([1, 2, 3, 4, 5, 10]); return [grow(pick(1, 12), x => x + k), `Immer +${k}`]; }, () => { const k = any([1, 2, 3, 5]); return [grow(pick(k * 5 + 1, 40), x => x - k), `Immer −${k}`]; }, () => [grow(pick(1, 4), x => x * 2), 'Immer verdoppeln']],
      mittel: [() => { const k = pick(6, 15); return [grow(pick(1, 30), x => x + k), `Immer +${k}`]; }, () => { const k = pick(4, 12); return [grow(pick(k * 5 + 1, 99), x => x - k), `Immer −${k}`]; }, () => [grow(pick(1, 3), x => x * 3), 'Immer mal 3'],
        () => { const s = pick(1, 4); return [grow(pick(1, 10), (x, i) => x + s + i - 1), `Erst +${s}, dann jedes Mal 1 mehr`]; }, () => { const a = pick(2, 9), b = pick(1, a - 1); return [grow(pick(1, 15), (x, i) => i % 2 ? x + a : x - b), `Abwechselnd +${a} und −${b}`]; }, () => { const a = pick(1, 5), b = a + pick(1, 5); return [grow(pick(1, 15), (x, i) => i % 2 ? x + a : x + b), `Abwechselnd +${a} und +${b}`]; }],
      schwer: [() => { const s = pick(1, 7); return [range(6).map(i => (i + s) ** 2), 'Quadratzahlen: 1×1, 2×2, 3×3 …']; }, () => { const a = pick(1, 6), b = pick(a, 9); return [grow(a, (x, i, r) => i === 1 ? b : x + r[i - 2]), 'Die letzten beiden Zahlen zusammenzählen']; }, () => { const k = pick(1, 5); return [grow(pick(1, 5), x => x * 2 + k), `Immer mal 2 und +${k}`]; },
        () => { const k = pick(2, 6); return [grow(pick(1, 9), (x, i) => x + k * i), `Erst +${k}, dann jedes Mal ${k} mehr`]; }, () => { const k = pick(1, 6); return [grow(pick(1, 9), (x, i) => i % 2 ? x * 2 : x + k), `Abwechselnd mal 2 und +${k}`]; }, () => { const a = pick(2, 9), b = pick(2, 9), s = pick(1, 20), t = pick(21, 40); return [range(6).map(i => i % 2 ? t + (i - 1) / 2 * b : s + i / 2 * a), `Zwei Reihen im Wechsel: +${a} und +${b}`]; }]
    };
    const [row, why] = any(kinds[level])();
    return {row, why};
  }
  function reihen(level, count = 10) {
    const out = [], seen = new Set();
    while (out.length < count) { const r = reihe(level), k = r.row.join(); if (!seen.has(k)) { seen.add(k); out.push(r); } }
    return out;
  }

  // ---------- Fuchspaare: jedes Ergebnis kommt genau einmal vor ----------
  function memory(pairs, kind) {
    const seen = new Set(), cards = [];
    while (seen.size < pairs) {
      const op = kind === 'plus' ? any('+-') : kind === 'mal' ? '*' : any('+-*/');
      let a = pick(1, 10), b = pick(1, 10);
      if (op === '*' || op === '/') { a = pick(2, 10); b = pick(2, 10); }
      if (op === '-') a += b;
      if (op === '/') a *= b;
      const r = calc(a, op, b);
      if (!r || seen.has(r)) continue;
      seen.add(r);
      cards.push({r, t: `${a} ${sign(op)} ${b}`}, {r, t: String(r)});
    }
    return shuffle(cards);
  }

  // ---------- Schiebepuzzle: 0 = Lücke ----------
  const sorted = v => v.every((x, i) => x === (i + 1) % v.length);
  function solvable(v, n) {
    const t = v.filter(Boolean);
    let inv = 0;
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (t[i] > t[j]) inv++;
    return n % 2 ? inv % 2 === 0 : (inv + n - 1 - Math.floor(v.indexOf(0) / n)) % 2 === 0;
  }
  function puzzle(n) { for (;;) { const v = shuffle(range(n * n)); if (solvable(v, n) && !sorted(v)) return v; } }
  // Schiebt alle Steine zwischen Feld i und der Lücke; null, wenn sie nicht in einer Linie liegen
  function slide(v, n, i) {
    const g = v.indexOf(0), same = Math.floor(i / n) === Math.floor(g / n), step = same ? Math.sign(i - g) : i % n === g % n ? Math.sign(i - g) * n : 0;
    if (!step) return null;
    const out = [...v];
    for (let k = g; k !== i; k += step) out[k] = out[k + step];
    out[i] = 0;
    return out;
  }

  return {range, pick, any, sign, near, z2048, calc, ziel, easy, rechensudoku, kenOther, cageCheck, kakuro, kakOther, MINEN, minen, logical, open, BILDER, bild, cluesOf, lineSolve, schloss, pruefe, reihen, memory, puzzle, slide, sorted, solvable};
})();

if (typeof module !== 'undefined') module.exports = Mehr;
