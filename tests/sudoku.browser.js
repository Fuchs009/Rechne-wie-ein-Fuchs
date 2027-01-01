// Spielt Sudoku im Browser durch: alle Spielarten, Notizen, Tipp, Zurück, Speichern, Sieg, Karte, Wechsel, Breiten.
// Aufruf: NODE_PATH=$(npm root -g) node tests/sudoku.browser.js [Ordner für Bilder]
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..'), BILDER = process.argv[2];
const typ = {html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', webmanifest: 'application/manifest+json'};
const server = http.createServer((q, r) => {
  const f = q.url.split('?')[0].slice(1) || 'index.html';
  try { const b = fs.readFileSync(path.join(ROOT, f)); r.writeHead(200, {'content-type': typ[f.split('.').pop()] || 'text/plain'}); r.end(b); } catch { r.writeHead(404); r.end(); }
});
(async () => {
  await new Promise(ok => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/`, b = await chromium.launch(), fehler = [];
  const offen = async (w, h) => {
    const c = await b.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 2, acceptDownloads: true, serviceWorkers: 'block'}), p = await c.newPage();
    p.setDefaultTimeout(9000);
    p.on('pageerror', e => fehler.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) fehler.push(m.text()); });
    p.fragen = [];
    p.antwort = true;
    p.on('dialog', d => { p.fragen.push(d.message()); p.antwort ? d.accept() : d.dismiss(); });
    await p.goto(url);
    return p;
  };
  const stand = p => p.evaluate(() => { dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('rechne-wie-ein-fuchs-sudoku-v1')); });
  const fertig = p => p.waitForFunction(() => document.querySelector('.s-cell') && !document.querySelector('.s-board.busy'));
  const feld = (p, i) => p.locator('.s-cell').nth(i).click();
  const zahl = (p, d) => p.locator('#sDigits button').nth(d - 1).click();
  const spiel = async (p, name) => { await p.click('#gamesButton'); await p.click(`#gamesDialog [data-play=${name}]`); };
  const bild = (p, n, fullPage) => BILDER && p.screenshot({path: path.join(BILDER, n + '.png'), fullPage});
  const quer = async (p, wo) => assert(await p.evaluate(() => { const d = document.querySelector('dialog[open]') || document.documentElement; return d.scrollWidth - d.clientWidth; }) <= 0, 'zu breit: ' + wo);
  const loesen = async p => { const {game} = await stand(p); for (let i = 0; i < game.values.length; i++) if (game.values[i] !== game.solution[i]) { await feld(p, i); await zahl(p, +game.solution[i]); } };

  async function ablauf() {
    const p = await offen(390, 844);
    await bild(p, 'rechnen');
    await p.keyboard.press('1');
    const rechnen = await p.evaluate(() => localStorage.getItem('rechne-wie-ein-fuchs-v1'));
    await spiel(p, 'sudoku'); await fertig(p);
    assert(!await p.isVisible('#board')); await bild(p, 'sudoku-start');
    let {game} = await stand(p); const leer = [...game.values].flatMap((c, i) => c === '0' ? [i] : []), [a, c] = leer, falsch = d => d % 9 + 1;
    // Falsche Zahl, Zurück, Vorgabe geschützt
    await feld(p, a); await zahl(p, falsch(+game.solution[a]));
    assert.match(await p.innerText('#sStatus'), /passt hier nicht/); assert.equal(await p.locator('.s-cell.wrong').count(), 1);
    await p.click('#sUndo'); assert.equal((await stand(p)).game.values, game.given);
    await feld(p, [...game.given].findIndex(x => x !== '0')); await zahl(p, 1); assert.match(await p.innerText('#sStatus'), /vorgegeben/);
    // Notizen: setzen, verschwinden nach passender Zahl, kommen mit Zurück wieder
    const nachbar = await p.evaluate(([i, v]) => Sudoku.geo('k9').peers[i].find(k => v[k] === '0'), [a, game.values]);
    await p.click('#sNote'); await feld(p, nachbar); await zahl(p, +game.solution[a]); await zahl(p, falsch(+game.solution[a]));
    await bild(p, 'sudoku-notizen');
    const notiz = (await stand(p)).game.notes[nachbar]; assert(notiz);
    await p.click('#sNote'); await feld(p, a); await zahl(p, +game.solution[a]);
    assert.equal((await stand(p)).game.notes[nachbar], notiz & ~(1 << game.solution[a] - 1));
    await p.click('#sUndo'); assert.equal((await stand(p)).game.notes[nachbar], notiz);
    // Tipp: erst Fehler verbessern, dann gewähltes Feld, dann selbst suchen; Tipps bleiben bei Zurück
    await feld(p, a); await zahl(p, falsch(+game.solution[a])); await feld(p, c); await p.click('#sTip');
    assert.match(await p.innerText('#sStatus'), /falsche Zahl/); assert.equal((await stand(p)).game.tips[0], a);
    await feld(p, c); await p.click('#sTip'); await p.click('#sTip');
    assert.equal((await stand(p)).game.tips.length, 3); assert.equal(await p.innerText('#sTips'), '3');
    while (await p.isEnabled('#sUndo')) await p.click('#sUndo');
    let s = (await stand(p)).game; assert.equal(s.values[a], s.solution[a]); assert.equal([...s.values].filter(x => x !== '0').length, [...s.given].filter(x => x !== '0').length + 3);
    // Zeit läuft, steht im Info-Fenster
    await p.waitForTimeout(2300); const t1 = (await stand(p)).game.time; assert(t1 >= 1);
    await p.click('#infoButton'); assert(await p.isVisible('#sudokuInfo')); await bild(p, 'sudoku-info'); await p.waitForTimeout(2200);
    assert((await stand(p)).game.time - t1 <= 1, 'Zeit steht im Fenster'); await p.locator('#sudokuInfo .primary').click();
    // Abbrechen beim Wechsel der Stufe behält alles; Neuladen auch
    p.antwort = false; await p.click('[data-toggle=sSettings]'); await p.selectOption('#sLevel', 'schwer');
    assert.equal(p.fragen.length, 1); assert.equal(await p.inputValue('#sLevel'), 'leicht'); await bild(p, 'sudoku-einstellungen'); p.antwort = true;
    s = (await stand(p)).game; await p.reload(); await fertig(p); const nach = (await stand(p)).game;
    assert.equal(nach.values, s.values); assert.deepEqual(nach.tips, s.tips); assert.match(await p.innerText('#sStatus'), /Willkommen zurück/);
    // Wechsel zurück: Rechenrätsel unverändert, Tasten wirken nur im sichtbaren Spiel
    await p.keyboard.press('5');
    await spiel(p, 'rechnen'); const r2 = await p.evaluate(() => localStorage.getItem('rechne-wie-ein-fuchs-v1')); assert.deepEqual(JSON.parse(r2), JSON.parse(rechnen));
    await spiel(p, 'sudoku');
    // Sieg und Karte
    await loesen(p); assert.match(await p.innerText('#sStatus'), /Geschafft in .* mit 3 Tipps/); await bild(p, 'sudoku-sieg');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#sSave')]);
    assert.equal(d.suggestedFilename(), 'Sudoku-Fuchs.png'); if (BILDER) await d.saveAs(path.join(BILDER, 'karte.png'));
    await p.reload(); assert.match(await p.innerText('#sStatus'), /Geschafft/); assert(await p.isVisible('#sAgain'));
    // Lösung anzeigen
    await p.click('#sAgain'); await p.waitForFunction(() => !document.querySelector('#sKeyboard').hidden); await p.click('#sReveal');
    assert(await p.locator('.s-cell.revealed').count() > 30); assert(!await p.isVisible('#sSave')); await bild(p, 'sudoku-loesung');
    // Kaputter Spielstand: neues Rätsel statt Absturz
    await p.evaluate(() => { addEventListener('pagehide', () => localStorage.setItem('rechne-wie-ein-fuchs-sudoku-v1', '{"opts":{"variant":"toString","level":"x"},"game":{"variant":"k9"}}')); });
    await p.reload(); await fertig(p); assert.equal((await stand(p)).opts.variant, 'k9');
  }
  async function arten(w, h) {
    const p = await offen(w, h);
    await spiel(p, 'sudoku'); await fertig(p); await p.click('[data-toggle=sSettings]');
    for (const art of ['k4', 'k6', 'k9', 'x9']) {
      await p.selectOption('#sVariant', art); await fertig(p);
      for (const stufe of await p.$$eval('#sLevel option', l => l.map(o => o.value))) {
        await p.selectOption('#sLevel', stufe); await p.waitForFunction(([a, l]) => { const g = JSON.parse(localStorage.getItem('rechne-wie-ein-fuchs-sudoku-v1')).game; return g.variant === a && g.level === l && !document.querySelector('.s-board.busy'); }, [art, stufe]);
      }
      const box = await p.locator('#sBoard').boundingBox(); assert(Math.abs(box.width - box.height) < 3, `${art} nicht quadratisch ${box.width}×${box.height}`);
      await quer(p, art + w); await p.click('[data-toggle=sSettings]'); await bild(p, `${art}-${w}`); await p.click('[data-toggle=sSettings]');
    }
    await p.uncheck('#sErrors'); await p.uncheck('#sClock'); assert(!await p.isVisible('#sTime'));
    await p.selectOption('#sVariant', 'k4'); await p.waitForFunction(() => document.querySelectorAll('.s-cell').length === 16 && !document.querySelector('.s-board.busy'));
    await p.click('#sNote'); for (const d of [1, 2, 3, 4]) await p.keyboard.press(String(d)); await p.keyboard.press('n'); await bild(p, `k4-notizen-${w}`);
    await loesen(p); assert.match(await p.innerText('#sStatus'), /^Geschafft – ohne Tipps!$/);
    await p.click('[data-toggle=rulesPanel]'); await quer(p, 'Regeln'); await bild(p, `regeln-${w}`, true);
    await p.click('[data-toggle=updatePanel]'); await quer(p, 'Update');
    await p.click('#infoButton'); await quer(p, 'Info');
    if (BILDER) { await p.setViewportSize({width: w, height: 2600}); await bild(p, `info-${w}`); }
  }
  await Promise.all([ablauf(), arten(320, 640), arten(400, 860), arten(1000, 800)]);
  assert.deepEqual(fehler, []);
  console.log('Sudoku: alles in Ordnung'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
