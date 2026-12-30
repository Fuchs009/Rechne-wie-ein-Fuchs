// Start: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const {OPS, MIN_LENGTH, MAX_LENGTH, maxOps, validate, generate, score, keyHints} = require('../game.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('Gleichungen prüfen', () => {
  for (const ok of ['2+3*4=14', '12-4-3=5', '9+1=10', '1/2+1/2=1', '2-5+4=1']) assert.equal(validate(ok, OPS), '', ok);
  for (const bad of ['9+1=11', '5/0=0', '05+1=6', '5=5', '2+3=5=5', '2+-3=1', '3-5=-2']) assert.notEqual(validate(bad, OPS), '', bad);
  assert.notEqual(validate('2*3=6', ['+']), '');
});

test('Farbsignale mit doppelten Zeichen', () => {
  assert.equal(score([...'3+3=6'], '2+3=5').join(''), 'rgggr');
  assert.equal(score([...'3+2=5'], '2+3=5').join(''), 'ygygg');
  const h = [...'3+3=6'];
  assert.deepEqual(keyHints([{g: h, m: score(h, '2+3=5')}]), {3: 'g', '+': 'g', '=': 'g', 6: 'r'});
});

test('Jede Einstellung erzeugt gültige, abwechslungsreiche Rätsel', () => {
  for (let mask = 1; mask < 16; mask++) {
    const allowed = OPS.filter((_, i) => mask >> i & 1);
    for (let len = MIN_LENGTH; len <= MAX_LENGTH; len++) for (let k = 1; k <= maxOps(len); k++) {
      let last = '', zeros = 0;
      for (let i = 0; i < 20; i++) {
        const eq = generate(len, last, String(k), allowed);
        assert.equal(eq.length, len);
        assert.equal(validate(eq, allowed), '', eq);
        assert.equal(eq.match(/[+*/-]/g).length, k);
        if (/(^|[+*/-])0[+*/=-]/.test(eq)) zeros++;
        last = eq;
      }
      assert.ok(zeros <= 2, `${allowed} Länge ${len}, ${k} Zeichen: ${zeros}/20 mit 0`);
    }
  }
});

test('App und Service Worker haben dieselbe Version, Projektnotizen sind aktuell, alle Dateien existieren', () => {
  const app = read('app.js').match(/APP_VERSION = '([^']+)'/)[1], sw = read('sw.js');
  assert.equal(sw.match(/VERSION = '([^']+)'/)[1], app);
  assert.ok(read('CLAUDE.md').includes(`Aktueller Stand (Version ${app},`), 'Aktueller Stand in CLAUDE.md anpassen');
  for (const f of sw.match(/ASSETS = \[([^\]]+)\]/)[1].match(/'[^']+'/g)) assert.ok(fs.existsSync(path.join(__dirname, '..', f.slice(1, -1))), f);
});
