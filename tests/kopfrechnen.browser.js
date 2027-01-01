// Spielt Kopfrechnen im Browser durch: richtig, falsch, überspringen, Pause, Zeitende, Bestwert, Karte, Breiten.
// Aufruf: NODE_PATH=$(npm root -g) node tests/kopfrechnen.browser.js [Ordner für Bilder]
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
  const spiel = async (p, name) => { await p.click('#gamesButton'); await p.click(`#gamesDialog [data-play=${name}]`); };
  const bild = (p, n, fullPage) => BILDER && p.screenshot({path: path.join(BILDER, n + '.png'), fullPage});
  const quer = async (p, wo) => assert(await p.evaluate(() => { const d = document.querySelector('dialog[open]') || document.documentElement; return d.scrollWidth - d.clientWidth; }) <= 0, 'zu breit: ' + wo);
  const ergebnis = async p => { const [, a, z, c] = (await p.innerText('#kQuestion')).match(/(\d+) (.) (\d+)/); return String({'+': +a + +c, '−': a - c, '×': a * c, '÷': a / c}[z]); };
  const tippen = async (p, w) => { for (const d of w) await p.locator(`#kDigits [data-d="${d}"]`).click(); };
  const rest = async p => Number(await p.innerText('#kLeft'));
  // Uhr vorstellen: höchstens 1 Sekunde je Schritt zählt, deshalb viele kleine Schritte
  const vor = (p, s) => p.clock.runFor(s * 1000);

  async function ablauf(w, h) {
    const p = await offen(w, h);
    await p.clock.install(); await p.reload();
    await spiel(p, 'kopf'); await quer(p, 'Start'); await bild(p, `kopf-start-${w}`);
    assert(!await p.isVisible('#kKeyboard')); assert.equal(await p.innerText('#kBest'), '–');
    await p.click('#kStart'); assert(await p.isVisible('#kDigits'));
    for (let i = 0; i < 4; i++) await tippen(p, await ergebnis(p));
    assert.equal(await p.innerText('#kSolved'), '4');
    // Falsch: rot, zählt als Fehler, danach trotzdem lösbar
    const r = await ergebnis(p), f = (r[0] === '9' ? '8' : '9') + r.slice(1);
    await tippen(p, f); assert.equal(await p.innerText('#kAnswer'), f); assert(await p.locator('#kAnswer.bad').count()); await quer(p, 'Aufgabe'); await bild(p, `kopf-falsch-${w}`);
    await tippen(p, r); assert.equal(await p.innerText('#kSolved'), '5');
    // Überspringen zeigt die Lösung und zählt nicht
    const ue = await ergebnis(p); await p.click('#kSkip'); assert((await p.innerText('#kStatus')).endsWith('= ' + ue)); assert.equal(await p.innerText('#kSolved'), '5');
    // Computertastatur
    for (const d of await ergebnis(p)) await p.keyboard.press(d); assert.equal(await p.innerText('#kSolved'), '6');
    // Zeit läuft, hält im Fenster und beim Spielwechsel an
    const t = await rest(p); await vor(p, 5); const t2 = await rest(p); assert(t - t2 >= 4 && t - t2 <= 6, `${t} → ${t2}`);
    await p.click('#infoButton'); assert(await p.isVisible('#kopfInfo')); await quer(p, 'Info'); await bild(p, `kopf-info-${w}`); await vor(p, 10); await p.locator('#kopfInfo .primary').click();
    await spiel(p, 'rechnen'); await vor(p, 10); await spiel(p, 'kopf'); assert(t2 - await rest(p) <= 1, 'Pause');
    // Einstellung ändern abgelehnt: Runde läuft weiter
    p.antwort = false; await p.click('[data-toggle=kSettings]'); await quer(p, 'Einstellungen'); await bild(p, `kopf-einstellungen-${w}`); await p.selectOption('#kLevel', 'schwer');
    assert.equal(p.fragen.length, 1); assert.equal(await p.inputValue('#kLevel'), 'leicht'); assert(await p.isVisible('#kTask')); p.antwort = true; await p.click('[data-toggle=kSettings]');
    // Zeitende, Bestwert, Karte
    await vor(p, 61); assert.equal(await p.innerText('#kScore'), '6'); assert.match(await p.innerText('#kScoreText'), /1 Fehler · 1 übersprungen/);
    assert(await p.isVisible('#kRecord')); assert.equal(await p.innerText('#kBest'), '6'); assert.equal(await p.locator('#kList li').count(), 7); await quer(p, 'Ergebnis'); await bild(p, `kopf-ergebnis-${w}`);
    await vor(p, 5); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#kSave')]);
    assert.equal(d.suggestedFilename(), 'Kopfrechen-Fuchs.png'); if (BILDER) await d.saveAs(path.join(BILDER, `kopf-karte-${w}.png`));
    // Zweite Runde ohne Lösung: Bestwert bleibt
    await p.click('#kAgain'); await vor(p, 62); assert.equal(await p.innerText('#kScore'), '0'); assert(!await p.isVisible('#kRecord')); assert.equal(await p.innerText('#kBest'), '6'); assert(!await p.isVisible('#kSave'));
    await vor(p, 2); await p.reload(); assert(await p.isVisible('#kIdle')); assert.equal(await p.innerText('#kBest'), '6');
    // Schwer: lange Aufgaben passen; Abbrechen zählt nicht; letzte Rechenart bleibt an
    await p.click('[data-toggle=kSettings]'); await p.selectOption('#kLevel', 'schwer'); await p.selectOption('#kTimeSel', '120');
    for (const z of ['-', '*', '/']) await p.locator(`#kSettings input[value="${z}"]`).uncheck();
    await p.locator('#kSettings input[value="+"]').click(); assert(await p.isChecked('#kSettings input[value="+"]')); assert.match(await p.innerText('#kStatus'), /mindestens eine/);
    await p.click('[data-toggle=kSettings]'); await p.click('#kNew');
    for (let i = 0; i < 45; i++) { await quer(p, 'Schwer'); await tippen(p, await ergebnis(p)); }
    await bild(p, `kopf-schwer-${w}`);
    await vor(p, 121); assert.equal(await p.innerText('#kBest'), '45'); await quer(p, 'viele Aufgaben');
    await vor(p, 2); const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#kSave')]); if (BILDER) await d2.saveAs(path.join(BILDER, `kopf-karte-voll-${w}.png`));
    await p.click('#kAgain'); await p.click('#kStop'); assert(await p.isVisible('#kIdle'));
    await p.click('[data-toggle=rulesPanel]'); await quer(p, 'Regeln'); await bild(p, `kopf-regeln-${w}`, true);
  }
  await Promise.all([ablauf(320, 640), ablauf(400, 860), ablauf(1000, 800)]);
  assert.deepEqual(fehler, []);
  console.log('Kopfrechnen: alles in Ordnung'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
