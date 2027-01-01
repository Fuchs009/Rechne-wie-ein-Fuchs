// Start: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert');
const K = require('../kopfrechnen.js');
const MAX = {leicht: 20, mittel: 100, schwer: 1000};

test('Aufgaben stimmen, bleiben im Zahlenraum und wiederholen sich nicht sofort', () => {
  for (const level in K.LEVELS) for (const sign of K.SIGNS) {
    let recent = [];
    for (let i = 0; i < 3000; i++) {
      const t = K.task(level, [sign], recent), {a, b, answer} = t;
      assert.equal(t.sign, sign);
      assert.equal(answer, {'+': a + b, '-': a - b, '*': a * b, '/': a / b}[sign]);
      assert.ok([a, b, answer].every(x => Number.isInteger(x) && x > 0), K.text(t));
      if (sign === '+') assert.ok(answer <= MAX[level]);
      if (sign === '-') assert.ok(a <= MAX[level]);
      assert.ok(!recent.includes(K.text(t)), K.text(t));
      recent = [...recent, K.text(t)].slice(-8);
    }
  }
});

test('Alle gewählten Rechenarten kommen vor, andere nicht', () => {
  const seen = new Set(Array.from({length: 500}, () => K.task('mittel', ['+', '/']).sign));
  assert.deepEqual([...seen].sort(), ['+', '/']);
});
