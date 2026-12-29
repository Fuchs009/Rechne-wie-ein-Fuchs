'use strict';
// Reine Spiellogik ohne Oberfläche (auch unter Node testbar).
const OPS = ['+', '-', '*', '/'];
const SYMBOLS = '0123456789+-*/=';
const MIN_LENGTH = 5, MAX_LENGTH = 20;

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const display = c => ({'-': '−', '*': '×', '/': '÷'}[c] || c);
const maxOps = len => Math.min(5, Math.floor((len - 3) / 2));

// Exakte Bruchrechnung mit BigInt: keine Rundungsfehler, kein eval().
function gcd(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
}
function fraction(a, b = 1n) {
  if (b === 0n) throw Error('Division durch 0 ist nicht erlaubt.');
  if (b < 0n) { a = -a; b = -b; }
  const g = gcd(a, b);
  return [a / g, b / g];
}
const add = (a, b) => fraction(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);

function calculate(nums, signs) {
  let sum = [0n, 1n], term = [BigInt(nums[0]), 1n];
  signs.forEach((sign, i) => {
    const b = BigInt(nums[i + 1]);
    if (sign === '*') term = fraction(term[0] * b, term[1]);
    else if (sign === '/') term = fraction(term[0], term[1] * b);
    else { sum = add(sum, term); term = [sign === '+' ? b : -b, 1n]; }
  });
  return add(sum, term);
}

// Liefert '' bei einer gültigen Gleichung, sonst eine Fehlermeldung.
function validate(eq, permitted) {
  if (!/^[0-9+*/=-]+$/.test(eq)) return 'Nur Ziffern und die vier Rechenzeichen sind erlaubt.';
  const parts = eq.split('=');
  if (parts.length !== 2) return 'Die Gleichung braucht genau ein Gleichheitszeichen.';
  const [left, right] = parts;
  if (!/^\d+(?:[+*/-]\d+)+$/.test(left) || !/^\d+$/.test(right)) return 'Links muss eine Rechnung stehen, rechts eine ganze Zahl.';
  const nums = left.match(/\d+/g), signs = left.match(/[+*/-]/g);
  if (signs.some(c => !permitted.includes(c))) return 'Verwende nur die ausgewählten Rechenarten.';
  if ([...nums, right].some(v => v.length > 1 && v[0] === '0')) return 'Mehrstellige Zahlen dürfen nicht mit 0 beginnen.';
  try {
    const [a, b] = calculate(nums, signs);
    if (a !== BigInt(right) * b) return 'Die Gleichung stimmt nicht. Prüfe das Ergebnis!';
  } catch (e) { return e.message; }
  return '';
}

function randomInt(digits) {
  let s = String(rand(digits === 1 ? 0 : 1, 9));
  for (let i = 1; i < digits; i++) s += rand(0, 9);
  return BigInt(s);
}

function generate(len, previous, selected, permitted) {
  if (!permitted.length) throw Error('Mindestens eine Rechenart auswählen.');
  const k = selected === 'mixed' ? rand(1, maxOps(len)) : Number(selected);
  const extraMax = len - 2 * k - 3;
  const randomSigns = () => Array.from({length: k}, () => permitted[rand(0, permitted.length - 1)]);
  const make = (nums, signs) => {
    const [a, b] = calculate(nums, signs);
    if (b !== 1n || a < 0n) return '';
    const eq = nums.map((x, i) => (i ? signs[i - 1] : '') + x).join('') + '=' + a;
    return eq.length === len && eq !== previous ? eq : '';
  };

  // Zufällige Gleichungen ohne die Zahl 0 in der Rechnung (sonst entstehen
  // langweilige Rätsel wie 0÷7÷3=0). Vor Divisionen wird der erste Faktor
  // passend vervielfacht, damit die Division aufgeht.
  for (let i = 0; i < 4000; i++) {
    const sizes = Array(k + 1).fill(1);
    for (let extra = rand(0, extraMax); extra > 0; extra--) sizes[rand(0, k)]++;
    // Findet sich nichts, helfen kleine Ziffern nach der ersten Zahl (z. B. 9−1−2−1−3−1=1).
    const top = i < 1000 ? 0 : rand(1, 9);
    const nums = sizes.map((d, j) => top && j && d === 1 ? BigInt(rand(1, top)) : randomInt(d)), signs = randomSigns();
    if (nums.includes(0n)) continue;
    let head = 0;
    signs.forEach((sign, j) => {
      if (sign === '+' || sign === '-') head = j + 1;
      else if (sign === '/') nums[head] *= nums[j + 1];
    });
    const eq = make(nums, signs);
    if (eq) return eq;
  }

  // Garantierte Konstruktion für jede Länge und Anzahl: neutrale Zahlen (+0, ×1)
  // erhalten die Länge; ein Übertrag bzw. Verdoppeln/Halbieren löst gerade Längen.
  const signs = randomSigns(), neutral = c => c === '+' || c === '-' ? 0n : 1n;
  if (extraMax % 2 === 0) {
    for (let i = 0; i < 30; i++) {
      const eq = make([randomInt(1 + extraMax / 2), ...signs.map(neutral)], signs);
      if (eq) return eq;
    }
  } else {
    const base = 10n ** BigInt((extraMax + 1) / 2 - 1);
    const start = {'+': [10n * base - 1n, 1n], '-': [10n * base, 1n], '*': [5n * base, 2n], '/': [10n * base, 2n]};
    for (const op of permitted) for (let pos = 0; pos < k; pos++) {
      const ss = [...signs];
      ss[pos] = op;
      const tail = ss.map(neutral);
      tail[pos] = start[op][1];
      const eq = make([start[op][0], ...tail], ss);
      if (eq) return eq;
    }
  }
  // Ist die einzige Möglichkeit das vorige Rätsel, bleibt es gültig.
  if (previous.length === len && !validate(previous, permitted) && previous.match(/[+*/-]/g).length === k) return previous;
  throw Error('Kein passendes Rätsel gefunden.');
}

// g = richtige Position, y = falsche Position, r = nicht (so oft) vorhanden
function score(guess, solution) {
  const marks = Array(guess.length).fill('r'), pool = {};
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === solution[i]) marks[i] = 'g';
    else pool[solution[i]] = (pool[solution[i]] || 0) + 1;
  }
  for (let i = 0; i < guess.length; i++) {
    if (marks[i] !== 'g' && pool[guess[i]] > 0) { marks[i] = 'y'; pool[guess[i]]--; }
  }
  return marks;
}

// Bestes bisheriges Farbsignal je Zeichen für die Bildschirmtastatur.
function keyHints(history) {
  const rank = {r: 1, y: 2, g: 3}, best = {};
  for (const {g, m} of history) g.forEach((c, i) => { if (!best[c] || rank[m[i]] > rank[best[c]]) best[c] = m[i]; });
  return best;
}

if (typeof module !== 'undefined') module.exports = {OPS, MIN_LENGTH, MAX_LENGTH, maxOps, calculate, validate, generate, score, keyHints};
