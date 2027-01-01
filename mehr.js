'use strict';
// Gemeinsames Gerüst der weiteren Spiele (mehr-spiele.js): Einstellungen, Spielstand, Bestwerte, Tasten, Regeln, Ergebnis-Karte.
// Nutzt $, celebrate, exportCard, roundedRect, cardText und loadImage aus app.js.
// Ein Spiel beschreibt: name, icon, kurz, opts, create(o), board(s, o), keys(s, o), tap(s, o, i), press(s, o, k), valid(s, o), card(s, o), info, regeln,
// dazu nach Bedarf solve, stat, score (Bestwert, low = weniger ist besser), swipe, paint, arrow, won, hint.
const MehrSpiele = (() => {
  const games = {}, KEY = id => `rechne-wie-ein-fuchs-${id}-v1`;
  let id = '', def = null, s = null, o = {}, best = {}, active = false, job = 0;

  const tell = (text, type = '') => { $('mStatus').textContent = text; $('mStatus').dataset.type = type; };
  const bestKey = () => def.opts.map(x => o[x.k]).join('-');
  const optName = (x, v) => x.v.find(y => y[0] === v)[1];
  const save = () => { if (def) try { localStorage.setItem(KEY(id), JSON.stringify({o, best, s})); } catch { /* z. B. privater Modus */ } };

  function load() {
    o = Object.fromEntries(def.opts.map(x => [x.k, x.d]));
    best = {};
    s = null;
    try {
      const d = JSON.parse(localStorage.getItem(KEY(id)));
      if (!d) return;
      for (const x of def.opts) if (x.v.some(v => v[0] === d.o[x.k])) o[x.k] = d.o[x.k];
      best = Object.fromEntries(Object.entries(d.best).filter(([, v]) => Number.isInteger(v) && v >= 0));
      if (d.s && ['', 'won', 'lost', 'shown'].includes(d.s.done) && def.valid(d.s, o)) { def.board(d.s, o); def.keys(d.s, o); s = d.s; }
    } catch { s = null; }
  }

  // ---------- Anzeige ----------
  function syncOpts() {
    $('mFields').replaceChildren(...def.opts.map(x => {
      const label = document.createElement('label'), span = document.createElement('span'), sel = document.createElement('select');
      label.className = 'field';
      span.textContent = x.label;
      sel.dataset.opt = x.k;
      sel.append(...x.v.map(([v, n]) => new Option(n, v)));
      sel.value = o[x.k];
      label.append(span, sel);
      return label;
    }));
  }
  function render() {
    if (!s) return;
    const focus = $('mBoard').contains(document.activeElement) ? document.activeElement.dataset.i : null;
    const key = $('mKeys').contains(document.activeElement) ? document.activeElement.dataset.key : null;
    $('mBoard').className = 'm-board m-' + id + (s.done ? ' done' : '');
    $('mBoard').innerHTML = def.board(s, o);
    $('mKeys').innerHTML = s.done ? '' : def.keys(s, o);
    if (focus) $('mBoard').querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
    if (key) $('mKeys').querySelector(`[data-key="${key}"]`)?.focus({preventScroll: true});
    $('mEnd').hidden = !s.done;
    $('mShare').hidden = s.done !== 'won' || !canShareFiles;
    $('mSave').hidden = s.done !== 'won';
    $('mReveal').hidden = Boolean(s.done) || !def.solve;
    const stats = [...(def.stat ? [def.stat(s, o)] : []), ...(def.score ? [['Bestwert', best[bestKey()] ?? '–']] : [])];
    $('mStats').innerHTML = stats.map(([n, v]) => `<span>${n} <strong>${v}</strong></span>`).join('');
    save();
  }
  function reveal() {
    const el = $('mBoard').querySelector('.sel');
    if (!el) return;
    const r = el.getBoundingClientRect(), bottom = $('mStatus').parentElement.getBoundingClientRect().top;
    if (r.bottom > bottom - 6) scrollBy(0, r.bottom - bottom + 10);
    else if (r.top < 6) scrollBy(0, r.top - 10);
  }

  // ---------- Spielablauf ----------
  async function newGame() {
    const mine = ++job;
    s = null;
    $('celebration').replaceChildren();
    $('mBoard').classList.add('busy');
    tell('Neues Spiel wird vorbereitet …');
    await new Promise(ok => setTimeout(ok, 20));
    if (mine !== job) return;
    s = {done: '', moved: false, ...def.create(o, best)};
    tell(def.hint || '');
    render();
  }
  const leave = () => !s || s.done || !s.moved || confirm('Aktuelles Spiel beenden und neu starten?');
  // Ende der Runde: how = won, lost oder shown
  function end(how, text) {
    s.done = how;
    s.endAt = Date.now();
    let record = false;
    if (def.score && (how === 'won' || (how === 'lost' && def.always))) {
      const v = def.score(s, o), old = best[bestKey()];
      if (v > 0 || def.low) { record = old === undefined || (def.low ? v < old : v > old); if (record) best[bestKey()] = v; }
    }
    if (how === 'won') celebrate(record ? 'Neuer Bestwert' : def.name + ' geschafft');
    tell(text + (record ? ' Neuer Bestwert!' : ''), how === 'won' ? 'ok' : how === 'lost' ? 'error' : '');
  }
  const api = {tell, end};
  function act(fn) {
    if (!s || s.done || !fn) return;
    tell('');
    fn();
    render();
    reveal();
  }

  // ---------- Ergebnis-Karte ----------
  async function buildCard() {
    const width = 1080, height = 1920, pad = 60, inner = width - 2 * pad, canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Kein Bildspeicher verfügbar.');
    const text = (...a) => cardText(ctx, ...a), c = def.card(s, o), stamp = new Date(s.endAt || Date.now()).toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'short'});
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#10151d');
    bg.addColorStop(1, '#15202d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    text('Rechne wie ein Fuchs', pad, 174, 60, '#f5f7fb', 750, inner - 236);
    text(`${def.name}: geschafft!`, pad, 238, 42, '#dfeaf8', 650, inner - 236);
    text(stamp, pad, 290, 28, '#9fb0c5', 400, inner - 236);
    const old = document.querySelector('.fox-sticker'), img = old.complete && old.naturalWidth ? old : await loadImage(old.src), scale = Math.min(210 / img.naturalWidth, 232 / img.naturalHeight);
    ctx.drawImage(img, width - pad - img.naturalWidth * scale, 110, img.naturalWidth * scale, img.naturalHeight * scale);
    const facts = [...def.opts.filter(x => !x.hide).map(x => [x.label, optName(x, o[x.k])]), ...(def.stat ? [def.stat(s, o)] : []), ...(def.score ? [['Bestwert', best[bestKey()] ?? '–']] : [])];
    facts.forEach(([n, v], i) => {
      const w = facts.length % 2 && i === facts.length - 1 ? inner : (inner - 14) / 2, x = pad + i % 2 * ((inner - 14) / 2 + 14), y = 400 + Math.floor(i / 2) * 126;
      roundedRect(ctx, x, y, w, 112, 16, '#16202c', '#34475c');
      text(n, x + 20, y + 40, 26, '#9fb0c5', 500, w - 40);
      text(String(v), x + 20, y + 88, 40, '#f5f7fb', 700, w - 40);
    });
    const top = 400 + Math.ceil(facts.length / 2) * 126 + 30, room = 1760 - top;
    if (c.title) text(c.title, width / 2, top + 34, 40, '#a7e7b9', 750, inner, 'center');
    const y0 = top + (c.title ? 66 : 0), free = room - (c.title ? 66 : 0);
    if (c.lines) {
      const h = Math.min(96, free / c.lines.length);
      c.lines.forEach((l, i) => { roundedRect(ctx, pad, y0 + i * h, inner, h - 12, 14, l.f || '#1b2430', null); text(l.t, width / 2, y0 + i * h + h / 2 + 8, Math.min(40, h * .45), '#fff', 650, inner - 40, 'center'); });
    } else {
      const rows = c.cells.length / c.cols, size = Math.floor(Math.min(inner / c.cols, free / rows, 220)), x0 = (width - size * c.cols) / 2, gap = c.cols > 9 ? 1 : 3;
      c.cells.forEach((q, i) => {
        const x = x0 + i % c.cols * size, y = y0 + Math.floor(i / c.cols) * size;
        if (q.f) roundedRect(ctx, x + gap, y + gap, size - 2 * gap, size - 2 * gap, Math.min(12, size / 8), q.f, null);
        if (q.t !== undefined && q.t !== '') text(String(q.t), x + size / 2, y + size * .66, Math.floor(size * (q.z || .48)), q.c || '#fff', 700, size * .88, 'center');
      });
    }
    text('Rechnen • Knobeln • Teilen • Erstellt mit „Rechne wie ein Fuchs“', width / 2, 1836, 27, '#9fb0c5', 500, inner, 'center');
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
    if (!blob) throw Error('Bild konnte nicht erstellt werden.');
    return blob;
  }
  const exportGame = share => {
    if (!s || s.done !== 'won') return;
    const round = s;
    exportCard(share, {build: buildCard, buttons: [$('mShare'), $('mSave')], filename: 'Rechne wie ein Fuchs - ' + def.name + '.png', tell: (t, type) => { if (s === round) tell(t, type); }});
  };

  // ---------- Bedienung ----------
  const cellAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('#mBoard [data-i]'); return el ? Number(el.dataset.i) : -1; };
  let drag = null, skipClick = false;
  $('mBoard').addEventListener('pointerdown', e => {
    if (!s || s.done || e.button) return;
    if (def.swipe) drag = {x: e.clientX, y: e.clientY};
    else if (def.paint) { const i = cellAt(e); if (i >= 0) { drag = {last: i, mode: def.paint(s, o, i)}; $('mBoard').setPointerCapture(e.pointerId); tell(''); def.check(s, o); render(); } }
    else if (def.hold) { const i = cellAt(e); skipClick = false; drag = {x: e.clientX, y: e.clientY, timer: setTimeout(() => { skipClick = true; drag = null; act(() => def.hold(s, o, i)); if (navigator.vibrate) navigator.vibrate(30); }, 420)}; }
  });
  $('mBoard').addEventListener('pointermove', e => {
    if (!drag || !s || s.done) return;
    if (drag.timer) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10) { clearTimeout(drag.timer); drag = null; } return; }
    if (def.paint) { const i = cellAt(e); if (i >= 0 && i !== drag.last) { drag.last = i; def.paint(s, o, i, drag.mode); def.check(s, o); render(); } return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    drag = null;
    act(() => def.swipe(s, o, Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 0 : 2 : dy < 0 ? 1 : 3));
  });
  const release = () => { if (drag && drag.timer) clearTimeout(drag.timer); drag = null; };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  $('mBoard').addEventListener('contextmenu', e => { if (def && (def.hold || def.paint)) e.preventDefault(); });
  $('mBoard').addEventListener('click', e => {
    const el = e.target.closest('[data-i]');
    if (skipClick) { skipClick = false; return; }
    if (!el || (def.paint && e.detail)) return;
    act(() => { if (def.paint) { def.paint(s, o, Number(el.dataset.i)); def.check(s, o); } else def.tap(s, o, Number(el.dataset.i)); });
  });
  $('mKeys').addEventListener('mousedown', e => { if (e.target.closest('button')) { e.preventDefault(); if (document.activeElement.matches('select')) document.activeElement.blur(); } });
  $('mKeys').addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) act(() => def.press(s, o, b.dataset.key)); });
  $('mNew').onclick = () => { if (leave()) newGame(); };
  $('mAgain').onclick = () => newGame();
  $('mFields').addEventListener('change', e => {
    if (!leave()) { syncOpts(); return; }
    const x = def.opts.find(y => y.k === e.target.dataset.opt);
    o[x.k] = x.v.find(v => String(v[0]) === e.target.value)[0];
    newGame();
  });
  $('mReveal').onclick = () => {
    if (!s || s.done || !confirm('Möchtest du die Lösung wirklich sehen?')) return;
    const text = def.solve(s, o);
    end('shown', text || 'Das ist die Lösung. Beim nächsten Mal klappt es!');
    render();
  };
  $('mShare').onclick = () => exportGame(true);
  $('mSave').onclick = () => exportGame(false);
  document.addEventListener('keydown', e => {
    if (!active || !s || s.done || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') || e.target.closest('select,input,a')) return;
    const dir = {ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3}[e.key];
    if (dir !== undefined) { if (!def.arrow && !def.swipe) return; act(() => (def.swipe || def.arrow)(s, o, dir)); }
    else {
      const k = /^[0-9]$/.test(e.key) ? e.key : {Backspace: 'del', Delete: 'del', Enter: 'ok', n: 'note', z: 'undo'}[e.key];
      const b = k && !(k === 'ok' && e.target.closest('button')) && $('mKeys').querySelector(`[data-key="${k}"]:not(:disabled)`);
      if (!b) return;
      act(() => def.press(s, o, k));
    }
    e.preventDefault();
  });

  // ---------- Regeln, Anleitung und Wechsel ----------
  const punkte = l => `<ul class="info-list">${l.map(([i, n, t]) => `<li><span class="info-icon" aria-hidden="true">${i}</span><span><b>${n}:</b> ${t}</span></li>`).join('')}</ul>`;
  const more = d => `<h2>⚙️ Einstellungen und neues Spiel</h2><p>Unter <b>Einstellungen</b> wählst du ${d.opts.map(x => `<b>${x.label}</b> (${x.v.map(v => v[1]).join(', ')})`).join(' und ')}. Die App merkt sich deine Auswahl. Eine Änderung startet ein neues Spiel. Hast du schon angefangen, wirst du vorher gefragt.</p>
<h2>🏁 Pause, Ende und Ergebnis-Karte</h2>${punkte([
    ['💾', 'Pause machen', 'Dein Spiel wird auf deinem Gerät gespeichert, getrennt von den anderen Spielen.'],
    ...(d.solve ? [['💡', 'Lösung anzeigen', 'Beendet die Runde und zählt nicht als Sieg.']] : []),
    ...(d.score ? [['🏆', 'Bestwert', `Die App merkt sich für jede Einstellung dein bestes Ergebnis${d.low ? ' – je weniger, desto besser' : ''}.`]] : []),
    ['🖼️', 'Teilen und Bild speichern', 'Nach einem Sieg bekommst du eine Ergebnis-Karte als Bild. Es wird nichts automatisch verschickt.']])}`;
  addEventListener('spiel', e => {
    active = Object.hasOwn(games, e.detail);
    if (!active) return;
    if (id !== e.detail) {
      job++;
      id = e.detail;
      def = games[id];
      $('mSettings').hidden = true;
      document.querySelector('[data-toggle="mSettings"]').setAttribute('aria-expanded', 'false');
      $('mBoard').innerHTML = $('mKeys').innerHTML = $('mStats').innerHTML = '';
      $('mBoard').setAttribute('aria-label', def.name);
      $('mRules').innerHTML = `<p>Eine kurze Anleitung mit Bildern öffnest du oben unter dem Titel mit dem <b>Info-Knopf (i)</b>.</p>${def.regeln}${more(def)}`;
      $('mInfoTitle').textContent = `${def.icon} ${def.name}`;
      $('mInfoBody').innerHTML = def.info;
      load();
      syncOpts();
      tell(s && s.done === 'won' ? 'Geschafft! Lust auf eine neue Runde?' : s && s.done ? 'Diese Runde ist beendet.' : s && s.moved ? 'Willkommen zurück! Dein Spiel wartet.' : def.hint || '');
    }
    if (s) render(); else newGame();
  });

  return {games, api, add(key, d) { games[key] = d; }};
})();
