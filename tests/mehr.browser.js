// Spielt die zehn weiteren Spiele im Browser: jede Einstellung, Sieg, Karte, Neuladen, Info, Regeln, Breiten.
// Aufruf: NODE_PATH=$(npm root -g) node tests/mehr.browser.js [Ordner für Bilder]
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
  const stand = (p, id) => p.evaluate(k => JSON.parse(localStorage.getItem(`rechne-wie-ein-fuchs-${k}-v1`)), id);
  const fertig = (p, id) => p.waitForFunction(k => { const d = JSON.parse(localStorage.getItem(`rechne-wie-ein-fuchs-${k}-v1`)); return d && d.s && !d.s.moved && !document.querySelector('.m-board.busy'); }, id);
  // Mehrere Schritte auf einmal im Browser antippen: ['i', 3] = Feld 3, ['k', 'ok'] = Taste
  const tipp = (p, ...l) => p.evaluate(l => { for (const [a, x] of l) { const e = document.querySelector(a === 'i' ? `#mBoard [data-i="${x}"]` : `#mKeys [data-key="${x}"]`); if (!e) throw Error('fehlt: ' + a + x); e.click(); } }, l);
  const feld = s => s.val.flatMap((x, i) => s.sol[i] && !x ? [['i', i], ['k', s.sol[i]]] : []);
  const M = require('../mehr-logik.js');
  const loesen = {
    async z2048(p, s, o) { // kurz vor das Ziel stellen, dann ein Zug
      await p.evaluate(z => { const k = 'rechne-wie-ein-fuchs-z2048-v1', d = JSON.parse(localStorage.getItem(k)); d.s.v = d.s.v.map((_, i) => i < 2 ? z / 2 : 0); localStorage.setItem(k, JSON.stringify(d)); }, o.ziel);
      await p.reload(); await p.keyboard.press('ArrowLeft');
    },
    async ziel(p, s) { for (const [a, op, b] of s.steps) { const {pool, a: gewaehlt} = (await stand(p, 'ziel')).s; const i = pool.indexOf(a), j = pool.findIndex((x, k) => x === b && k !== i); await tipp(p, ...(gewaehlt === i ? [] : [['i', i]]), ['k', op], ['i', j]); } },
    rechensudoku: (p, s) => tipp(p, ...feld(s)), kakuro: (p, s) => tipp(p, ...feld(s)),
    async minen(p, s) { await tipp(p, ['i', 30]); for (let t; (t = (await stand(p, 'minen')).s) && !t.done;) await tipp(p, ['i', t.open.findIndex((x, i) => !x && !t.mine[i])]); },
    bild: (p, s) => tipp(p, ...s.sol.flatMap((x, i) => x ? [['i', i]] : [])),
    schloss: (p, s, o) => tipp(p, ...[...s.code].reverse().map(c => ['k', c]), ['k', 'ok'], ...[...s.code].map(c => ['k', c]), ['k', 'ok']),
    reihe: (p, s) => tipp(p, ...s.list.flatMap(r => [...String(r.row[5]).split('').map(c => ['k', c]), ['k', 'ok']])),
    memory: (p, s) => tipp(p, ...[...new Set(s.cards.map(c => c.r))].flatMap(r => s.cards.flatMap((c, i) => c.r === r ? [['i', i]] : []))),
    async schieben(p, s, o) { await p.evaluate(n => { const k = 'rechne-wie-ein-fuchs-schieben-v1', d = JSON.parse(localStorage.getItem(k)), v = d.s.v.map((_, i) => (i + 1) % (n * n)); v[n * n - 1] = n * n - 1; v[n * n - 2] = 0; d.s.v = v; localStorage.setItem(k, JSON.stringify(d)); }, o.n); await p.reload(); await tipp(p, ['i', o.n * o.n - 1]); }
  };
  const ids = Object.keys(loesen);

  // Geschützte oder heikle Spielnamen dürfen nirgends sichtbar sein (Wunsch des Besitzers)
  async function namen() {
    const p = await offen(400, 860), alle = await p.$$eval('#gamesDialog [data-play]', l => l.map(e => e.dataset.play));
    assert.equal(alle.length, 13);
    const verboten = /memory|sudoku|kakuro|kenken|mastermind|minesweeper|nonogramm?|picross|wordle|2048/i;
    for (const id of alle) {
      await p.evaluate(x => document.querySelector(`#gamesDialog [data-play=${x}]`).click(), id);
      if (ids.includes(id)) await fertig(p, id);
      await p.evaluate(() => document.querySelector('.info-button, #infoButton')?.click());
      const text = await p.evaluate(() => {
        const d = document.documentElement.cloneNode(true);
        d.querySelectorAll('script,style').forEach(e => e.remove());
        return [document.title, d.textContent, JSON.stringify(window.FUCHS_NEUIGKEITEN || ''), ...[...d.querySelectorAll('*')].flatMap(e => ['aria-label', 'title', 'alt', 'content', 'placeholder'].map(a => e.getAttribute(a) || ''))].join('\n');
      });
      assert(text.length > 5000 && /Impressum/.test(text) && /Datenschutz/.test(text));
      // Jedes Spiel wird mit Zeichnungen erklärt: in der Kurzanleitung und in den ausführlichen Regeln
      const bilder = await p.evaluate(() => { const r = document.getElementById('rulesPanel'); return [document.querySelectorAll('dialog[open] [role=img]').length, [...r.querySelectorAll('[role=img]')].filter(e => !e.closest('[data-game][hidden]') && e.closest('[data-game]')).length, r.querySelectorAll('.plan').length]; });
      assert(bilder[0] >= 2 && bilder[1] >= 1 && bilder[2] === 1, `${id}: zu wenige Zeichnungen ${bilder}`);
      const t = text.match(verboten);
      assert(!t, `${id}: verbotener Name „${t && text.slice(Math.max(0, t.index - 40), t.index + 30)}“`);
      await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    }
    for (const f of ['neuigkeiten.js', 'manifest.webmanifest']) assert(!verboten.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f);
    await p.context().close();
  }

  // Jede Einstellung jedes Spiels einmal gewinnen
  async function gewinnen(id) {
    const p = await offen(400, 860);
    await spiel(p, id); await fertig(p, id);
    const wahl = await p.$$eval('#mFields select', l => l.map(s => [s.dataset.opt, [...s.options].map(o => o.value)]));
    await p.click('[data-toggle=mSettings]');
    for (const [k, werte] of wahl) for (const w of werte) {
      await p.selectOption(`[data-opt=${k}]`, w); await p.waitForTimeout(30); await fertig(p, id);
      const {s, o} = await stand(p, id);
      await loesen[id](p, s, o);
      const nach = await stand(p, id);
      assert.equal(nach.s.done, 'won', `${id} ${k}=${w}: ${await p.innerText('#mStatus')}`);
      assert(await p.isVisible('#mSave')); await quer(p, id + w); await bild(p, `sieg-${id}-${k}-${w}`);
      if (await p.locator('[data-toggle=mSettings][aria-expanded=false]').count()) await p.click('[data-toggle=mSettings]');
    }
    await p.waitForTimeout(100);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#mSave')]); if (BILDER) await d.saveAs(path.join(BILDER, `karte-${id}.png`));
    assert.match(d.suggestedFilename(), /^Rechne wie ein Fuchs - [\wäöü-]+\.png$/i);
    await p.reload(); assert(await p.isVisible('#mAgain')); assert.equal((await stand(p, id)).s.done, 'won');
    // Lösung anzeigen, kaputter Spielstand
    await p.click('#mAgain'); await fertig(p, id);
    if (await p.isVisible('#mReveal')) { await p.click('#mReveal'); assert.equal((await stand(p, id)).s.done, 'shown'); assert(!await p.isVisible('#mSave')); await bild(p, 'loesung-' + id); }
    for (const kaputt of ['{"o":{},"s":{"done":"","val":1}}', '{', '{"o":{"n":99},"best":{"a":"<b>"},"s":{"done":"","v":["<img>"],"g":"<b>","log":[[1]]}}']) {
      await p.evaluate(([k, t]) => localStorage.setItem(`rechne-wie-ein-fuchs-${k}-v1`, t), [id, kaputt]); await p.reload(); await p.waitForFunction(() => document.querySelector('#mBoard').innerHTML && !document.querySelector('.m-board.busy')); await fertig(p, id);
    }
    await p.context().close();
  }
  // Ansicht, Info und Regeln in allen Breiten, größte Einstellung
  async function ansicht(w, h) {
    const p = await offen(w, h);
    for (const n of await p.$$eval('#gamesDialog b', l => l.map(b => b.textContent))) assert(await p.evaluate(t => { const s = document.querySelector('#gameName'), alt = s.textContent; s.textContent = t; const ok = s.getBoundingClientRect().width <= s.parentElement.clientWidth; s.textContent = alt; return ok; }, n), 'Name ragt heraus: ' + n);
    await p.click('#gamesButton'); await quer(p, 'Auswahl'); await bild(p, `auswahl-${w}`); await p.click('#gamesDialog [data-close]');
    for (const id of ids) {
      await spiel(p, id); await fertig(p, id); await quer(p, id); await bild(p, `start-${id}-${w}`);
      await p.click('#infoButton'); assert(await p.isVisible('#mInfo')); await quer(p, id + ' Info');
      assert(await p.locator('#mInfoBody :is(.fig,.demo)').count() >= 2, id + ': Bilder in der Anleitung');
      assert.deepEqual(await p.$$eval('#mInfoBody .fig', l => l.filter(f => f.scrollWidth > f.clientWidth + 1 || f.getBoundingClientRect().right > f.parentElement.closest('.rule-example,#mInfoBody').getBoundingClientRect().right + 1).map(f => f.ariaLabel)), [], id + ': Zeichnung zu breit ' + w);
      if (BILDER && w === 400) { await p.setViewportSize({width: w, height: 2300}); await bild(p, `info-${id}`); await p.setViewportSize({width: w, height: h}); }
      await p.locator('#mInfo .primary').click();
      await p.click('[data-toggle=rulesPanel]'); await quer(p, id + ' Regeln'); assert((await p.innerText('#mRules')).length > 400); if (w === 400) await bild(p, 'regeln-' + id, true); await p.click('[data-toggle=rulesPanel]');
      await p.click('[data-toggle=mSettings]'); await quer(p, id + ' Einstellungen');
      for (const s of await p.$$('#mFields select')) { if (await s.getAttribute('data-opt') === 'fehler') continue; await s.selectOption({index: await s.evaluate(e => e.options.length - 1)}); await p.waitForTimeout(30); await fertig(p, id); }
      await quer(p, id + ' groß'); await p.click('[data-toggle=mSettings]'); await p.evaluate(() => scrollTo(0, 0)); await bild(p, `gross-${id}-${w}`);
    }
  }
  // Besondere Bedienung
  async function bedienung() {
    const p = await offen(390, 844), s = id => stand(p, id).then(d => d.s);
    const wisch = async (x1, y1, x2, y2) => { const b = await p.locator('#mBoard').boundingBox(); await p.mouse.move(b.x + x1 * b.width, b.y + y1 * b.height); await p.mouse.down(); await p.mouse.move(b.x + x2 * b.width, b.y + y2 * b.height, {steps: 12}); await p.mouse.up(); };
    await spiel(p, 'z2048'); await fertig(p, 'z2048'); let v = (await s('z2048')).v;
    for (let i = 0; i < 4 && !(await s('z2048')).moved; i++) await wisch(.5, .5, [.9, .1, .5, .5][i], [.5, .5, .9, .1][i]);
    assert((await s('z2048')).moved, 'Wischen'); await tipp(p, ['k', 'undo']); assert.deepEqual((await s('z2048')).v, v);
    // Ablehnen behält das Spiel
    await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowUp'); v = (await s('z2048')).v; p.antwort = false; await p.click('#mNew'); assert.deepEqual((await s('z2048')).v, v); p.antwort = true;
    // Zahlenbild: Ziehen malt, erneutes Ziehen radiert, Tipp zählt
    await spiel(p, 'bild'); await fertig(p, 'bild'); const c = async i => { const b = await p.locator(`#mBoard [data-i="${i}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const zieh = async (a, b) => { await p.mouse.move(...await c(a)); await p.mouse.down(); await p.mouse.move(...await c(b), {steps: 10}); await p.mouse.up(); };
    await zieh(20, 23); assert.deepEqual((await s('bild')).v.slice(20), [1, 1, 1, 1, 0]); await zieh(20, 21); assert.deepEqual((await s('bild')).v.slice(20), [0, 0, 1, 1, 0]);
    await p.mouse.click(...await c(24)); assert.equal((await s('bild')).v[24], 1); await tipp(p, ['k', 'cross']); await p.mouse.click(...await c(0)); assert.equal((await s('bild')).v[0], 2); await bild(p, 'bild-mitte');
    for (let i = 0; i < 40 && !(await s('bild')).done; i++) await tipp(p, ['k', 'tip']); assert.equal((await s('bild')).done, 'won');
    // Minen: langes Drücken setzt Fahne und deckt nichts auf; Mine beendet
    await spiel(p, 'minen'); await fertig(p, 'minen'); await p.locator('#mBoard [data-i="0"]').click(); let m = await s('minen'); const mine = m.mine.findIndex(Boolean);
    await p.mouse.move(...await c(mine)); await p.mouse.down(); await p.waitForTimeout(600); await p.mouse.up(); m = await s('minen'); assert.equal(m.flag[mine], 1); assert.equal(m.done, ''); await bild(p, 'minen-mitte');
    await p.locator(`#mBoard [data-i="${mine}"]`).click(); assert.match(await p.innerText('#mStatus'), /Fahne/); await tipp(p, ['k', 'flag'], ['i', mine], ['k', 'dig'], ['i', mine]); assert.equal((await s('minen')).done, 'lost'); await bild(p, 'minen-bumm');
    // Zahlenfeld: Fehler rot, Zurück, Notizen, Tipp verbessert
    for (const id of ['rechensudoku', 'kakuro']) {
      await spiel(p, id); await fertig(p, id); let k = await s(id); const i = k.sel, f = k.sol[i] === 1 ? 2 : 1;
      await tipp(p, ['k', f]); assert.equal(await p.locator('#mBoard .wrong').count(), 1); await bild(p, id + '-fehler'); await tipp(p, ['k', 'undo']); assert.equal((await s(id)).val[i], 0);
      await tipp(p, ['k', 'note'], ['k', 1], ['k', 3], ['k', 'note']); assert.equal((await s(id)).note[i], 5); await bild(p, id + '-notizen');
      await tipp(p, ['k', f], ['k', 'tip']); k = await s(id); assert.equal(k.val[i], k.sol[i]); await tipp(p, ['k', f]); assert.equal((await s(id)).val[i], k.sol[i]);
      for (let n = 0; n < 40 && !(await s(id)).done; n++) await tipp(p, ['k', 'tip']); assert.equal((await s(id)).done, 'won');
    }
    // Zahlen-Ziel: Tipps führen zum Ziel, Zurück stellt Zahlen wieder her
    await spiel(p, 'ziel'); await fertig(p, 'ziel'); let z = await s('ziel'); const sort = a => [...a].sort((x, y) => x - y);
    await tipp(p, ['i', 0], ['k', '+'], ['i', 1]); await bild(p, 'ziel-mitte'); if (!(await s('ziel')).done) { await tipp(p, ['k', 'undo']); z = await s('ziel'); assert.deepEqual(sort(z.pool), sort(z.nums)); await tipp(p, ['k', 'tip']); assert.match(await p.innerText('#mStatus'), /anfangen/); }
    // Zahlenreihe: Fehler zählt nicht als auf Anhieb; Zahlenschloss: gleicher Code nur einmal
    await spiel(p, 'reihe'); await fertig(p, 'reihe'); await tipp(p, ['k', 0], ['k', 'ok'], ...[...String((await s('reihe')).list[0].row[5])].map(x => ['k', x]), ['k', 'ok']); assert.deepEqual((await s('reihe')).res, [1]); await bild(p, 'reihe-mitte');
    await spiel(p, 'schloss'); await fertig(p, 'schloss'); const code = (await s('schloss')).code, t = [...code].reverse().join(''); await tipp(p, ...[...t, 'ok', ...t, 'ok'].map(x => ['k', x])); assert.equal((await s('schloss')).log.length, 1); assert.match(await p.innerText('#mStatus'), /hattest du schon/); await bild(p, 'schloss-mitte');
    for (const breite of [320, 390]) {
      await p.setViewportSize({width: breite, height: 844}); await p.evaluate(() => localStorage.setItem('rechne-wie-ein-fuchs-schloss-v1', JSON.stringify({o: {len: 12, max: 10}, best: {}, s: {done: '', moved: true, code: '012345678900', g: '', log: ['111111111111']}}))); await p.reload();
      await tipp(p, ...[...'0098765432100'].map(x => ['k', x])); assert.equal((await s('schloss')).g, '009876543210'); await tipp(p, ['k', 'del']); await p.keyboard.press('0'); await p.keyboard.press('Enter'); await tipp(p, ...[...'01234'].map(x => ['k', x]));
      assert.equal((await s('schloss')).log.length, 2); assert.equal(await p.locator('#mBoard .pins.zahl').first().getAttribute('aria-label'), '1 richtig, 0 am falschen Platz'); await quer(p, 'Zahlenschloss 12'); assert.equal(await p.evaluate(() => [...document.querySelectorAll('#mBoard .m-cell')].filter(c => c.scrollWidth > c.clientWidth + 1).length), 0); await p.evaluate(() => scrollTo(0, 0)); await bild(p, 'schloss-lang-' + breite);
      await tipp(p, ...[...'56789'].map(x => ['k', x]), ['k', 0], ['k', 0], ['k', 'ok']); assert.equal((await s('schloss')).done, 'won');
    }
    await p.setViewportSize({width: 390, height: 844}); await p.click('#mAgain'); await fertig(p, 'schloss'); await tipp(p, ['k', 1]);
    await spiel(p, 'memory'); await fertig(p, 'memory'); const cards = (await s('memory')).cards; assert.equal(await p.evaluate(() => new Set([...document.querySelectorAll('#mBoard .m-cell')].map(c => c.className + getComputedStyle(c).fontSize + c.ariaLabel.replace(/\d+/, ''))).size), 1, 'Rückseiten verraten nichts'); await tipp(p, ['i', 0], ['i', cards.findIndex((x, i) => i && x.r !== cards[0].r)]); assert.equal((await s('memory')).got.length, 0); await bild(p, 'memory-mitte');
    // Zurück zum Rechenrätsel: Name und Anleitung passen, das andere Spiel bleibt
    await spiel(p, 'rechnen'); assert.equal(await p.innerText('#gameName'), 'Rechenrätsel'); await p.click('#infoButton'); assert(await p.isVisible('#infoDialog')); await p.locator('#infoDialog .primary').click();
    await p.reload(); await spiel(p, 'schloss'); assert.match(await p.innerText('#mStatus'), /Willkommen zurück/);
  }
  const teil = process.argv[3]; // optional nur ein Spiel
  await Promise.all(teil ? [gewinnen(teil)] : [ansicht(320, 640), ansicht(400, 860), ansicht(1000, 800), bedienung(), namen()]);
  if (!teil) for (let i = 0; i < ids.length; i += 4) await Promise.all(ids.slice(i, i + 4).map(gewinnen));
  assert.deepEqual(fehler, []);
  console.log('Weitere Spiele: alles in Ordnung'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
