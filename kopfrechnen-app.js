'use strict';
// Oberfläche fürs Kopfrechnen auf Zeit. Nutzt $, celebrate, exportCard, roundedRect, cardText und loadImage aus app.js.
(() => {
  const {LEVELS, TIMES, SIGNS, symbol, task, text: taskText} = Kopf;
  const KEY = 'rechne-wie-ein-fuchs-kopfrechnen-v1';
  const opts = {time: 60, level: 'leicht', signs: [...SIGNS]};
  let best = {}, round = null, active = false, last = performance.now();
  // round: {…opts, left (ms), now (Aufgabe), typed, bad, slips (Fehler bei dieser Aufgabe), wrong, list: [{text, answer, state}], done, record, top, finishedAt}
  const signInputs = [...document.querySelectorAll('#kSettings .choices input')];
  const running = () => Boolean(round && !round.done);
  const bestKey = o => `${o.time}-${o.level}-${o.signs.join('')}`;
  const solved = r => r.list.filter(t => t.state !== 'skip').length;
  const skipped = r => r.list.length - solved(r);
  const timeName = s => s < 120 ? s + ' Sekunden' : s / 60 + ' Minuten';
  const mistakes = k => k === 1 ? '1 Fehler' : (k || 'keine') + ' Fehler';

  // ---------- Speichern: nur Einstellungen und Bestwerte ----------
  function save() { try { localStorage.setItem(KEY, JSON.stringify({opts, best})); } catch { /* z. B. privater Modus */ } }
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (TIMES.includes(s.opts.time)) opts.time = s.opts.time;
    if (Object.hasOwn(LEVELS, s.opts.level)) opts.level = s.opts.level;
    const signs = SIGNS.filter(c => s.opts.signs.includes(c));
    if (signs.length) opts.signs = signs;
    best = Object.fromEntries(Object.entries(s.best).filter(([, v]) => Number.isInteger(v) && v > 0));
  } catch { /* noch nichts gespeichert */ }

  // ---------- Anzeige ----------
  function tell(text, type = '') { $('kStatus').textContent = text; $('kStatus').dataset.type = type; }
  function syncSettings() {
    $('kTimeSel').value = opts.time;
    $('kLevel').value = opts.level;
    signInputs.forEach(e => { e.checked = opts.signs.includes(e.value); });
  }
  function renderTime() {
    const left = running() ? round.left : round ? 0 : opts.time * 1000, total = (round || opts).time * 1000;
    $('kLeft').textContent = Math.ceil(left / 1000);
    $('kBar').style.width = left / total * 100 + '%';
    $('kBar').classList.toggle('low', running() && left <= 10000);
  }
  function render() {
    const run = running(), done = Boolean(round && round.done);
    $('kIdle').hidden = Boolean(round);
    $('kTask').hidden = !run;
    $('kResult').hidden = !done;
    $('kKeyboard').hidden = !run;
    $('kEnd').hidden = !done;
    $('kStop').hidden = !run;
    $('kSolved').textContent = round ? solved(round) : 0;
    $('kBest').textContent = best[bestKey(opts)] || '–';
    $('kIntro').textContent = `Wie viele Aufgaben schaffst du in ${timeName(opts.time)}?`;
    if (run) {
      $('kQuestion').textContent = taskText(round.now) + ' =';
      $('kAnswer').textContent = round.bad || round.typed || '?';
      $('kAnswer').className = 'k-answer' + (round.bad ? ' bad' : round.typed ? '' : ' empty');
    }
    if (done) {
      $('kShare').hidden = !canShareFiles || !solved(round);
      $('kSave').hidden = !solved(round);
      $('kScore').textContent = solved(round);
      $('kScoreText').textContent = `richtig gelöst · ${mistakes(round.wrong)}${skipped(round) ? ` · ${skipped(round)} übersprungen` : ''}`;
      $('kRecord').hidden = !round.record;
      $('kList').replaceChildren(...round.list.map(t => {
        const li = document.createElement('li');
        li.className = t.state;
        li.textContent = `${{ok: '✓', slip: '↻', skip: '→'}[t.state]} ${t.text} = ${t.answer}`;
        li.setAttribute('aria-label', `${t.text} = ${t.answer}, ${{ok: 'sofort richtig', slip: 'nach einem Fehler richtig', skip: 'übersprungen'}[t.state]}`);
        return li;
      }));
      $('kLegend').hidden = !round.list.length;
    }
    renderTime();
  }

  // ---------- Spielablauf ----------
  function next() {
    round.now = task(round.level, round.signs, round.list.slice(-8).map(t => t.text));
    round.typed = round.bad = '';
    round.slips = 0;
  }
  function start() {
    round = {...opts, signs: [...opts.signs], left: opts.time * 1000, wrong: 0, list: [], done: false, record: false};
    last = performance.now();
    $('celebration').replaceChildren();
    next();
    tell('Tippe das Ergebnis ein.');
    render();
    const r = $('kCard').getBoundingClientRect();
    if (r.top < 0 || r.bottom > $('kStatus').parentElement.getBoundingClientRect().top) scrollBy(0, r.top - 8);
  }
  function finish() {
    const score = solved(round), key = bestKey(round);
    round.done = true;
    round.finishedAt = Date.now();
    round.record = score > (best[key] || 0);
    if (round.record) { best[key] = score; save(); celebrate('Neuer Bestwert'); }
    round.top = best[key] || 0;
    tell(round.record ? 'Neuer Bestwert!' : score ? 'Zeit um! Gut gerechnet.' : 'Zeit um! Versuch es gleich noch einmal.', 'ok');
    // Wer gerade noch tippt, soll nicht aus Versehen sofort die nächste Runde starten.
    const buttons = [$('kAgain'), $('kShare'), $('kSave')];
    buttons.forEach(b => { b.disabled = true; });
    setTimeout(() => buttons.forEach(b => { b.disabled = false; }), 800);
    render();
  }
  function stop() { round = null; tell(''); render(); }
  // Fragt nur während einer Runde nach; die Zeit steht dabei.
  function mayLeave(question) {
    if (!running()) return true;
    const ok = confirm(question);
    last = performance.now();
    return ok;
  }
  function press(d) {
    if (!running()) return;
    const goal = String(round.now.answer);
    round.bad = '';
    round.typed += d;
    if (round.typed === goal) {
      round.list.push({text: taskText(round.now), answer: round.now.answer, state: round.slips ? 'slip' : 'ok'});
      tell('Richtig!', 'ok');
      next();
    } else if (round.typed.length >= goal.length) {
      round.bad = round.typed;
      round.typed = '';
      round.slips++;
      round.wrong++;
      tell('Noch nicht richtig. Versuch es noch einmal.', 'error');
    }
    render();
  }
  function erase() {
    if (!running()) return;
    round.typed = round.bad ? '' : round.typed.slice(0, -1);
    round.bad = '';
    render();
  }
  function skip() {
    if (!running()) return;
    const t = {text: taskText(round.now), answer: round.now.answer, state: 'skip'};
    round.list.push(t);
    tell(`Übersprungen: ${t.text} = ${t.answer}`);
    next();
    render();
  }
  function change() {
    const signs = signInputs.filter(e => e.checked).map(e => e.value);
    if (!signs.length) { syncSettings(); tell('Bitte mindestens eine Rechenart auswählen.', 'error'); return; }
    if (!mayLeave('Aktuelle Runde beenden und die Einstellung ändern?')) { syncSettings(); return; }
    Object.assign(opts, {time: Number($('kTimeSel').value), level: $('kLevel').value, signs});
    save();
    stop();
  }

  // ---------- Ergebnis-Karte ----------
  async function buildCard() {
    const r = round, score = solved(r), width = 1080, height = 1920, pad = 60, inner = width - 2 * pad, canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Kein Bildspeicher verfügbar.');
    const text = (...a) => cardText(ctx, ...a);
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#10151d');
    bg.addColorStop(1, '#15202d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    const top = 110, stamp = new Date(r.finishedAt).toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'short'});
    text('Rechne wie ein Fuchs', pad, top + 64, 60, '#f5f7fb', 750, inner - 236);
    text('Kopfrechnen auf Zeit', pad, top + 128, 42, '#dfeaf8', 650, inner - 236);
    text(stamp, pad, top + 180, 28, '#9fb0c5', 400, inner - 236);
    const old = document.querySelector('.fox-sticker'), img = old.complete && old.naturalWidth ? old : await loadImage(old.src);
    const scale = Math.min(210 / img.naturalWidth, 232 / img.naturalHeight);
    ctx.drawImage(img, width - pad - img.naturalWidth * scale, top, img.naturalWidth * scale, img.naturalHeight * scale);
    roundedRect(ctx, pad, 390, inner, 270, 24, '#1f5c3c', '#3c8a60');
    text(String(score), width / 2, 540, 150, '#fff', 800, inner, 'center');
    text(`${score === 1 ? 'Aufgabe' : 'Aufgaben'} in ${timeName(r.time)}${r.record ? ' – neuer Bestwert!' : ''}`, width / 2, 615, 38, '#e3f5e8', 650, inner - 40, 'center');
    const facts = [['Schwierigkeit', LEVELS[r.level]], ['Rechenarten', r.signs.map(symbol).join(' ')], ['Fehler', r.wrong ? String(r.wrong) : 'keine'], ['Bestwert', String(r.top)]];
    facts.forEach(([name, value], i) => {
      const w = (inner - 14) / 2, x = pad + i % 2 * (w + 14), y = 690 + Math.floor(i / 2) * 126;
      roundedRect(ctx, x, y, w, 112, 16, '#16202c', '#34475c');
      text(name, x + 20, y + 40, 26, '#9fb0c5', 500, w - 40);
      text(value, x + 20, y + 88, 40, '#f5f7fb', 700, w - 40);
    });
    text('Deine Aufgaben', pad, 1010, 34, '#dbe8f9', 700);
    const max = 36, more = r.list.length - max, colW = (inner - 28) / 3;
    r.list.slice(0, max).forEach((t, i) => {
      const x = pad + i % 3 * (colW + 14), y = 1034 + Math.floor(i / 3) * 56;
      roundedRect(ctx, x, y, colW, 48, 10, {ok: '#21864e', slip: '#a3740f', skip: '#3a4a5e'}[t.state], null);
      text(`${t.text} = ${t.answer}`, x + colW / 2, y + 34, 28, '#fff', 650, colW - 20, 'center');
    });
    [['#21864e', 'Sofort richtig'], ['#a3740f', 'Nach Fehler richtig'], ['#3a4a5e', 'Übersprungen']].forEach(([color, name], i) => {
      const x = pad + i * (colW + 14);
      roundedRect(ctx, x, 1728, 28, 28, 7, color, null);
      text(name, x + 40, 1752, 26, '#bac7d7', 500, colW - 44);
    });
    if (more > 0) text(`… und ${more} weitere`, width - pad, 1010, 28, '#bac7d7', 500, 400, 'right');
    text('Rechnen • Knobeln • Teilen • Erstellt mit „Rechne wie ein Fuchs“', width / 2, 1836, 27, '#9fb0c5', 500, inner, 'center');
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
    if (!blob) throw Error('Bild konnte nicht erstellt werden.');
    return blob;
  }
  const exportKopf = share => {
    if (!round || !round.done) return;
    const r = round;
    exportCard(share, {build: buildCard, buttons: [$('kShare'), $('kSave')], filename: 'Kopfrechen-Fuchs.png', tell: (t, type) => { if (round === r) tell(t, type); }});
  };

  // ---------- Bedienung ----------
  $('kTimeSel').replaceChildren(...TIMES.map(t => new Option(t < 120 ? t + ' Sek.' : t / 60 + ' Min.', t)));
  $('kLevel').replaceChildren(...Object.entries(LEVELS).map(([k, v]) => new Option(v, k)));
  $('kDigits').replaceChildren(...[...'1234567890'].map(d => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = b.dataset.d = d;
    return b;
  }));
  // pointerdown reagiert sofort beim Berühren; click bleibt für Tastatur und Vorlesehilfen (detail 0).
  $('kDigits').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b && e.button === 0) press(b.dataset.d); });
  $('kDigits').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) press(b.dataset.d); });
  $('kKeyboard').addEventListener('mousedown', e => { if (e.target.closest('button')) { e.preventDefault(); if (document.activeElement.matches('select,input')) document.activeElement.blur(); } });
  $('kErase').onclick = erase;
  $('kSkip').onclick = skip;
  $('kStart').onclick = $('kAgain').onclick = start;
  $('kNew').onclick = () => { if (mayLeave('Aktuelle Runde beenden und neu starten?')) start(); };
  $('kStop').onclick = () => { if (mayLeave('Runde wirklich abbrechen? Sie wird nicht gewertet.')) stop(); };
  $('kTimeSel').onchange = $('kLevel').onchange = change;
  signInputs.forEach(e => e.addEventListener('change', change));
  $('kShare').onclick = () => exportKopf(true);
  $('kSave').onclick = () => exportKopf(false);
  document.addEventListener('keydown', e => {
    if (!active || !running() || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') || e.target.closest('select')) return;
    if (/^[0-9]$/.test(e.key)) { if (!e.repeat) press(e.key); }
    else if (e.key === 'Backspace') erase();
    else return;
    e.preventDefault();
  });

  // Die Zeit läuft nur, wenn die Aufgabe wirklich zu sehen ist.
  setInterval(() => {
    const now = performance.now(), passed = Math.min(1000, now - last);
    last = now;
    if (!active || !running() || document.hidden || document.querySelector('dialog[open]')) return;
    round.left -= passed;
    if (round.left <= 0) finish(); else renderTime();
  }, 100);
  addEventListener('spiel', e => { active = e.detail === 'kopf'; if (active) render(); });
  syncSettings();
  render();
})();
