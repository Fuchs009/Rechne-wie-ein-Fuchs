'use strict';
// Reine Logik fürs Kopfrechnen ohne Oberfläche (auch unter Node testbar).
const Kopf = (() => {
  const LEVELS = {leicht: 'Leicht', mittel: 'Mittel', schwer: 'Schwer'};
  const TIMES = [30, 60, 120];
  const SIGNS = ['+', '-', '*', '/'];
  // sum = größtes Ergebnis bei Plus und größte Zahl bei Minus, low = kleinste Zahl; a und b = Bereiche der Faktoren bei Mal und Geteilt
  const RANGE = {
    leicht: {sum: 20, low: 1, a: [2, 5], b: [2, 10]},
    mittel: {sum: 100, low: 6, a: [2, 10], b: [2, 10]},
    schwer: {sum: 1000, low: 25, a: [3, 9], b: [11, 25]}
  };
  const pick = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const symbol = c => ({'-': '−', '*': '×', '/': '÷'}[c] || c);

  function make(level, signs) {
    const r = RANGE[level], sign = signs[pick(0, signs.length - 1)];
    if (sign === '+' || sign === '-') {
      const total = pick(2 * r.low, r.sum), a = pick(r.low, total - r.low);
      return sign === '+' ? {a, sign, b: total - a, answer: total} : {a: total, sign, b: a, answer: total - a};
    }
    let a = pick(...r.a), b = pick(...r.b);
    if (Math.random() < .5) [a, b] = [b, a];
    return sign === '*' ? {a, sign, b, answer: a * b} : {a: a * b, sign, b: a, answer: b};
  }
  const text = t => `${t.a} ${symbol(t.sign)} ${t.b}`;
  // Nie zweimal dieselbe Aufgabe kurz hintereinander
  function task(level, signs, recent = []) {
    let t;
    for (let i = 0; i < 50; i++) { t = make(level, signs); if (!recent.includes(text(t))) break; }
    return t;
  }
  return {LEVELS, TIMES, SIGNS, symbol, task, text};
})();

if (typeof module !== 'undefined') module.exports = Kopf;
