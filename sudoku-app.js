'use strict';
// Oberfläche für Sudoku. Nutzt $, celebrate, exportCard, roundedRect, cardText und loadImage aus app.js und die Logik aus sudoku.js.
(() => {
  const {VARIANTS, LEVELS, geo, solve, attempt, correct, levelsOf} = Sudoku;
  const KEY = 'rechne-wie-ein-fuchs-sudoku-v1', GAME_KEY = 'rechne-wie-ein-fuchs-spiel', MAX_TIME = 359999;
  const opts = {variant: 'k9', level: 'leicht', errors: true, clock: true};
  let game = null, sel = 0, noteMode = false, undo = [], cells = [], job = 0, busy = false, active = false;
  // game: {variant, level, given, solution, values, notes (Bitmasken), tips (Feldnummern), time (Sekunden), done, won, finishedAt}

  // ---------- Speichern und Wiederherstellen ----------
  function save() {
    const g = game && {...game, given: game.given.join(''), solution: game.solution.join(''), values: game.values.join(''), time: Math.floor(game.time)};
    try { localStorage.setItem(KEY, JSON.stringify({opts, game: g, sel})); } catch { /* z. B. privater Modus */ }
  }
  const known = (variant, level) => Object.hasOwn(VARIANTS, variant) && levelsOf(variant).includes(level);
  // Übernimmt nur vollständig gültige Daten.
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s) return;
      if (known(s.opts.variant, s.opts.level)) { opts.variant = s.opts.variant; opts.level = s.opts.level; }
      opts.errors = s.opts.errors !== false;
      opts.clock = s.opts.clock !== false;
      const g = s.game;
      if (!g || !known(g.variant, g.level)) return;
      const {n, cells: size, all} = geo(g.variant), list = t => [...t].map(Number);
      const given = list(g.given), solution = list(g.solution), values = list(g.values);
      const ok = v => v.length === size && v.every(d => Number.isInteger(d) && d >= 0 && d <= n);
      if (![given, solution, values].every(ok) || !correct(g.variant, solution)) return;
      if (!given.every((d, i) => !d || (d === solution[i] && values[i] === d))) return;
      if (g.notes.length !== size || !g.notes.every(m => Number.isInteger(m) && m >= 0 && m <= all)) return;
      if (!g.tips.every(i => Number.isInteger(i) && i >= 0 && i < size && !given[i] && values[i] === solution[i])) return;
      const won = values.every((d, i) => d === solution[i]);
      game = {variant: g.variant, level: g.level, given, solution, values, notes: g.notes, tips: [...new Set(g.tips)], won, done: won || g.done === true,
        time: Math.min(MAX_TIME, Math.max(0, Number(g.time) || 0)), finishedAt: Number(g.finishedAt) || 0};
      sel = Number.isInteger(s.sel) && s.sel >= 0 && s.sel < size ? s.sel : 0;
    } catch { game = null; }
  }

  // ---------- Anzeige ----------
  function tell(text, type = '') { $('sStatus').textContent = text; $('sStatus').dataset.type = type; }
  const clock = t => { const s = Math.floor(t), h = Math.floor(s / 3600), two = x => String(x).padStart(2, '0'); return (h ? h + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60); };
  const tipText = k => k === 0 ? 'ohne Tipps' : k === 1 ? 'mit 1 Tipp' : `mit ${k} Tipps`;
  const winText = () => `Geschafft${opts.clock ? ' in ' + clock(game.time) : ''} – ${tipText(game.tips.length)}!`;
  const fixed = i => game.given[i] > 0 || game.tips.includes(i);

  function syncSettings() {
    $('sVariant').value = opts.variant;
    $('sLevel').replaceChildren(...levelsOf(opts.variant).map(l => new Option(LEVELS[l].name, l)));
    $('sLevel').value = opts.level;
    $('sErrors').checked = opts.errors;
    $('sClock').checked = opts.clock;
  }

  function build() {
    const g = geo(game.variant), {n, bw, bh} = g, board = $('sBoard');
    board.style.setProperty('--n', n);
    board.dataset.n = n;
    cells = Array.from({length: g.cells}, (_, i) => {
      const b = document.createElement('button'), x = i % n, y = Math.floor(i / n);
      b.type = 'button';
      b.dataset.i = i;
      b.dataset.base = 's-cell' + (x % bw === bw - 1 && x < n - 1 ? ' edge-r' : '') + (y % bh === bh - 1 && y < n - 1 ? ' edge-b' : '') + (g.onDiag.has(i) ? ' diag' : '');
      return b;
    });
    board.replaceChildren(...cells);
    $('sDigits').style.setProperty('--n', n);
    $('sDigits').replaceChildren(...Array.from({length: n}, (_, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.d = k + 1;
      return b;
    }));
  }

  function render() {
    $('sBoard').classList.toggle('busy', busy || !game);
    if (!game) return;
    const {variant, given, solution, values, notes, tips, done, won} = game, g = geo(variant), {n} = g;
    if (cells.length !== g.cells || $('sBoard').dataset.variant !== variant) { build(); $('sBoard').dataset.variant = variant; }
    const current = done ? 0 : values[sel];
    cells.forEach((b, i) => {
      const revealed = done && !won && values[i] !== solution[i], d = revealed ? solution[i] : values[i];
      const wrong = !done && opts.errors && d > 0 && d !== solution[i];
      const cls = [b.dataset.base];
      if (given[i]) cls.push('given');
      if (tips.includes(i)) cls.push('tip');
      if (revealed) cls.push('revealed');
      if (!done) {
        if (i === sel) cls.push('sel');
        else if (current && d === current) cls.push('same');
        else if (g.sees[sel].has(i)) cls.push('peer');
      }
      if (wrong) cls.push('wrong');
      b.className = cls.join(' ');
      b.tabIndex = i === sel ? 0 : -1;
      const marks = d ? [] : Array.from({length: n}, (_, k) => k + 1).filter(k => notes[i] >> k - 1 & 1);
      if (marks.length && !done) {
        const box = document.createElement('span');
        box.className = 's-notes';
        box.append(...Array.from({length: n}, (_, k) => {
          const s = document.createElement('span');
          s.textContent = marks.includes(k + 1) ? k + 1 : '';
          if (k + 1 === current) s.className = 'hit';
          return s;
        }));
        b.replaceChildren(box);
      } else b.textContent = d || '';
      b.setAttribute('aria-label', `Zeile ${Math.floor(i / n) + 1}, Spalte ${i % n + 1}: ${d || (marks.length ? 'Notizen ' + marks.join(' ') : 'leer')}${given[i] ? ', vorgegeben' : tips.includes(i) ? ', Tipp' : ''}${wrong ? ', passt nicht' : ''}`);
    });
    [...$('sDigits').children].forEach((b, k) => {
      const d = k + 1, rest = n - values.filter(x => x === d).length, small = document.createElement('small');
      small.textContent = rest > 0 ? rest : '✓';
      b.replaceChildren(String(d), small);
      b.classList.toggle('full', rest <= 0);
      b.classList.toggle('note', noteMode);
      b.setAttribute('aria-label', `${d}${noteMode ? ' als Notiz' : ''}, ${rest > 0 ? 'noch ' + rest : 'fertig'}`);
    });
    $('sKeyboard').hidden = done;
    $('sEnd').hidden = !done;
    $('sShare').hidden = !won || !canShareFiles;
    $('sSave').hidden = !won;
    $('sReveal').hidden = done;
    $('sUndo').disabled = !undo.length;
    $('sNote').setAttribute('aria-pressed', String(noteMode));
    renderCount();
    save();
  }
  function renderCount() {
    $('sTimeBox').hidden = !opts.clock;
    $('sTime').textContent = clock(game ? game.time : 0);
    $('sTips').textContent = game ? game.tips.length : 0;
  }
  // Hält das gewählte Feld zwischen oberem Rand und Tasten sichtbar.
  function revealCell() {
    const r = cells[sel].getBoundingClientRect(), bottom = $('sStatus').parentElement.getBoundingClientRect().top;
    if (r.bottom > bottom - 6) scrollBy(0, r.bottom - bottom + 10);
    else if (r.top < 6) scrollBy(0, r.top - 10);
  }

  // ---------- Spielablauf ----------
  const started = () => game && !game.done && (game.tips.length > 0 || game.values.some((d, i) => d && !game.given[i]) || game.notes.some(Boolean));

  // Sucht in kurzen Schritten, damit das Handy dabei bedienbar bleibt.
  async function newGame() {
    const id = ++job, {variant, level} = opts;
    busy = true;
    $('celebration').replaceChildren();
    render();
    tell('Sudoku wird erstellt …');
    let found = null;
    while (!found) {
      await new Promise(ok => setTimeout(ok));
      if (id !== job) return;
      for (const end = performance.now() + 40; !found && performance.now() < end;) found = attempt(variant, level);
    }
    busy = false;
    noteMode = false;
    undo = [];
    game = {variant, level, ...found, values: [...found.given], notes: found.given.map(() => 0), tips: [], time: 0, done: false, won: false, finishedAt: 0};
    sel = game.values.indexOf(0);
    tell('');
    render();
  }
  function askNew(variant, level) {
    if (started() && !confirm('Aktuelles Sudoku beenden und neu starten?')) { syncSettings(); return; }
    opts.variant = variant;
    opts.level = levelsOf(variant).includes(level) ? level : levelsOf(variant).at(-1);
    syncSettings();
    newGame();
  }

  function set(i, d, step) {
    const touch = k => { if (step && !step.some(s => s[0] === k)) step.push([k, game.values[k], game.notes[k]]); };
    touch(i);
    game.values[i] = d;
    game.notes[i] = 0;
    if (d) for (const p of geo(game.variant).peers[i]) if (game.notes[p] >> d - 1 & 1) { touch(p); game.notes[p] &= ~(1 << d - 1); }
  }
  function checkEnd() {
    if (game.values.includes(0)) return false;
    if (game.values.some((d, i) => d !== game.solution[i])) { tell('Alle Felder sind voll, aber etwas stimmt noch nicht.', 'error'); return false; }
    game.done = game.won = true;
    game.finishedAt = Date.now();
    undo = [];
    tell(winText(), 'ok');
    celebrate('Sudoku gelöst');
    return true;
  }
  const playable = () => game && !busy && !game.done;

  function press(d) {
    if (!playable() || d > geo(game.variant).n) return;
    if (fixed(sel)) { tell(game.given[sel] ? 'Diese Zahl ist vorgegeben.' : 'Dieses Feld hat der Fuchs schon richtig gefüllt.', 'error'); return; }
    const step = [];
    tell('');
    if (noteMode) {
      if (!d && !game.notes[sel] && !game.values[sel]) return;
      if (d && game.values[sel]) { tell('Lösche erst die Zahl, dann kannst du hier Notizen machen.', 'error'); return; }
      step.push([sel, game.values[sel], game.notes[sel]]);
      if (d) game.notes[sel] ^= 1 << d - 1;
      else { game.values[sel] = 0; game.notes[sel] = 0; }
    } else {
      const next = d === game.values[sel] ? 0 : d;
      if (!next && !game.values[sel] && !game.notes[sel]) return;
      set(sel, next, step);
    }
    undo.push(step);
    if (!noteMode && !checkEnd() && opts.errors && game.values[sel] && game.values[sel] !== game.solution[sel]) tell('Diese Zahl passt hier nicht.', 'error');
    render();
    revealCell();
  }
  function goBack() {
    if (!playable() || !undo.length) return;
    const step = undo.pop();
    for (const [i, v, m] of step) if (!fixed(i)) { game.values[i] = v; game.notes[i] = m; }
    // Tipps bleiben stehen, auch in den wiederhergestellten Notizen.
    for (const t of game.tips) for (const p of geo(game.variant).peers[t]) game.notes[p] &= ~(1 << game.solution[t] - 1);
    if (!fixed(step[0][0])) sel = step[0][0];
    tell('');
    render();
    revealCell();
  }
  // Erst Fehler verbessern, sonst das gewählte leere Feld füllen, sonst das nächste logisch lösbare Feld.
  function tip() {
    if (!playable()) return;
    const {values, solution, variant} = game;
    const wrong = values[sel] && values[sel] !== solution[sel] ? sel : values.findIndex((d, i) => d && d !== solution[i]);
    let i = wrong, text = 'Hier stand eine falsche Zahl. Richtig ist die ';
    if (i < 0 && !values[sel]) { i = sel; text = 'In dieses Feld gehört die '; }
    if (i < 0) {
      const next = solve(variant, values, 4, true);
      i = next ? next.i : values.indexOf(0);
      text = {block: 'Im Block ist nur hier Platz für die ', linie: 'In dieser Reihe ist nur hier Platz für die ', feld: 'Hier passt nur noch die '}[next && next.why] || 'In dieses Feld gehört die ';
    }
    set(i, solution[i]);
    game.tips.push(i);
    sel = i;
    tell(`${text}${solution[i]}.`, 'ok');
    checkEnd();
    render();
    revealCell();
  }
  function move(dx, dy) {
    const {n} = geo(game.variant), x = Math.min(n - 1, Math.max(0, sel % n + dx)), y = Math.min(n - 1, Math.max(0, Math.floor(sel / n) + dy));
    sel = y * n + x;
    render();
    revealCell();
  }

  // ---------- Ergebnis-Karte ----------
  async function buildCard() {
    const {variant, level, given, solution, tips, time, finishedAt} = game, {n, bw, bh, onDiag} = geo(variant);
    const facts = [['Spielart', VARIANTS[variant].name], ['Schwierigkeit', LEVELS[level].name], ...(opts.clock ? [['Zeit', clock(time)]] : []), ['Tipps', tips.length ? String(tips.length) : 'keine']];
    const width = 1080, height = 1920, pad = 60, inner = width - 2 * pad, canvas = document.createElement('canvas');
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
    const top = 110, stamp = new Date(finishedAt || Date.now()).toLocaleString('de-DE', {dateStyle: 'medium', timeStyle: 'short'});
    text('Rechne wie ein Fuchs', pad, top + 64, 60, '#f5f7fb', 750, inner - 236);
    text('Sudoku gelöst!', pad, top + 128, 42, '#dfeaf8', 650, inner - 236);
    text(stamp, pad, top + 180, 28, '#9fb0c5', 400, inner - 236);
    const old = document.querySelector('.fox-sticker'), img = old.complete && old.naturalWidth ? old : await loadImage(old.src);
    const scale = Math.min(210 / img.naturalWidth, 232 / img.naturalHeight);
    ctx.drawImage(img, width - pad - img.naturalWidth * scale, top, img.naturalWidth * scale, img.naturalHeight * scale);
    const cardW = (inner - 14) / 2, cardH = 112, boxTop = 400;
    facts.forEach(([name, value], i) => {
      const wide = facts.length % 2 && i === facts.length - 1, w = wide ? inner : cardW, x = pad + i % 2 * (cardW + 14), y = boxTop + Math.floor(i / 2) * (cardH + 14);
      roundedRect(ctx, x, y, w, cardH, 16, '#16202c', '#34475c');
      text(name, x + 20, y + 40, 26, '#9fb0c5', 500, w - 40);
      text(value, x + 20, y + 88, 40, '#f5f7fb', 700, w - 40);
    });
    const size = Math.floor(inner / n), side = size * n, x0 = (width - side) / 2, y0 = 720;
    for (let i = 0; i < n * n; i++) {
      const x = x0 + i % n * size, y = y0 + Math.floor(i / n) * size;
      ctx.fillStyle = tips.includes(i) ? '#6b5117' : given[i] ? '#2b3a4e' : '#1f5c3c';
      ctx.fillRect(x, y, size, size);
      if (onDiag.has(i)) { ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fillRect(x, y, size, size); }
      text(String(solution[i]), x + size / 2, y + size * .7, Math.floor(size * .56), '#fff', 700, size, 'center');
    }
    for (let k = 0; k <= n; k++) {
      const line = (bold, a, b, c, d) => { ctx.strokeStyle = bold ? '#a5bcd6' : '#4a5f78'; ctx.lineWidth = bold ? 6 : 2; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
      line(k % bw === 0, x0 + k * size, y0, x0 + k * size, y0 + side);
      line(k % bh === 0, x0, y0 + k * size, x0 + side, y0 + k * size);
    }
    const legend = [['#2b3a4e', 'Vorgegeben'], ['#1f5c3c', 'Selbst gelöst'], ...(tips.length ? [['#6b5117', 'Tipp']] : [])];
    legend.forEach(([color, name], i) => {
      const x = pad + i * 300;
      roundedRect(ctx, x, 1716, 32, 32, 7, color, '#4a5f78');
      text(name, x + 46, 1742, 28, '#bac7d7', 500, 240);
    });
    text('Rechnen • Knobeln • Teilen • Erstellt mit „Rechne wie ein Fuchs“', width / 2, 1826, 27, '#9fb0c5', 500, inner, 'center');
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
    if (!blob) throw Error('Bild konnte nicht erstellt werden.');
    return blob;
  }
  const exportSudoku = share => {
    if (!game.won) return;
    const round = game;
    exportCard(share, {build: buildCard, buttons: [$('sShare'), $('sSave')], filename: 'Sudoku-Fuchs.png', tell: (t, type) => { if (game === round) tell(t, type); }});
  };

  // ---------- Bedienung ----------
  // Maus-Klick nimmt keinen Fokus, sonst würden Tasten danach doppelt wirken.
  $('sKeyboard').addEventListener('mousedown', e => { if (e.target.closest('button')) { e.preventDefault(); if (document.activeElement.matches('select,input')) document.activeElement.blur(); } });
  $('sBoard').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !playable()) return;
    sel = Number(b.dataset.i);
    tell('');
    render();
    revealCell();
  });
  $('sDigits').addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(Number(b.dataset.d)); });
  $('sErase').onclick = () => press(0);
  $('sUndo').onclick = goBack;
  $('sTip').onclick = tip;
  const toggleNotes = () => { if (!playable()) return; noteMode = !noteMode; tell(noteMode ? 'Notizen sind an: Tippe kleine Merkzahlen ein.' : 'Notizen sind aus.'); render(); };
  $('sNote').onclick = toggleNotes;
  $('sNew').onclick = () => askNew(opts.variant, opts.level);
  $('sAgain').onclick = () => newGame();
  $('sVariant').onchange = $('sLevel').onchange = () => askNew($('sVariant').value, $('sLevel').value);
  $('sErrors').onchange = () => { opts.errors = $('sErrors').checked; render(); };
  $('sClock').onchange = () => { opts.clock = $('sClock').checked; if (game && game.won) tell(winText(), 'ok'); render(); };
  $('sReveal').onclick = () => {
    if (!playable() || !confirm('Möchtest du die Lösung wirklich sehen?')) return;
    game.done = true;
    undo = [];
    tell('Das ist die Lösung. Beim nächsten Mal klappt es!');
    render();
  };
  $('sShare').onclick = () => exportSudoku(true);
  $('sSave').onclick = () => exportSudoku(false);
  document.addEventListener('keydown', e => {
    if (!active || !playable() || e.altKey || document.querySelector('dialog[open]') || e.target.closest('select,input,a')) return;
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); goBack(); } return; }
    const arrow = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
    if (arrow) { move(...arrow); if (document.activeElement.closest('#sBoard')) cells[sel].focus({preventScroll: true}); }
    else if (/^[1-9]$/.test(e.key)) press(Number(e.key));
    else if (['Backspace', 'Delete', '0'].includes(e.key)) press(0);
    else if (e.key.toLowerCase() === 'n') toggleNotes();
    else return;
    e.preventDefault();
  });

  // ---------- Zeit: läuft nur, wenn das Sudoku wirklich zu sehen ist ----------
  let last = performance.now();
  setInterval(() => {
    const now = performance.now(), passed = Math.min(2, (now - last) / 1000);
    last = now;
    if (!active || !playable() || document.hidden || document.querySelector('dialog[open]')) return;
    game.time = Math.min(MAX_TIME, game.time + passed);
    renderCount();
  }, 1000);
  const keep = () => { if (active && game) save(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
  addEventListener('pagehide', keep);

  // ---------- Wechsel zwischen Rechenrätsel und Sudoku ----------
  function show(name) {
    keep();
    active = name === 'sudoku';
    document.querySelectorAll('[data-game]').forEach(el => { el.hidden = el.dataset.game !== name; });
    document.querySelectorAll('[data-play]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.play === name)));
    document.querySelector('main').classList.toggle('sudoku', active);
    $('infoButton').dataset.open = active ? 'sudokuInfo' : 'infoDialog';
    $('celebration').replaceChildren();
    try { localStorage.setItem(GAME_KEY, name); } catch { /* z. B. privater Modus */ }
    if (!active) window.dispatchEvent(new Event('rechnen-sichtbar'));
    else if (game) render();
    else if (!busy) newGame();
  }
  document.querySelectorAll('[data-play]').forEach(b => b.onclick = () => { if (b.getAttribute('aria-pressed') !== 'true') show(b.dataset.play); });

  // Kleine Beispielfelder in Anleitung und Regeln: data-mini = 16 Zeichen, Punkt = leer; data-hit = grün markierte Felder
  document.querySelectorAll('[data-mini]').forEach(el => {
    const hit = (el.dataset.hit || '').split(',').filter(Boolean).map(Number);
    el.classList.add('s-mini');
    el.setAttribute('role', 'img');
    el.append(...[...el.dataset.mini].map((c, i) => {
      const s = document.createElement('span');
      s.textContent = c === '.' ? '' : c;
      s.className = (i % 4 === 1 ? 'edge-r ' : '') + (i > 3 && i < 8 ? 'edge-b ' : '') + (hit.includes(i) ? 'hit' : '');
      return s;
    }));
  });

  // ---------- Start ----------
  $('sVariant').replaceChildren(...Object.entries(VARIANTS).map(([k, v]) => new Option(v.name, k)));
  load();
  syncSettings();
  if (game && game.won) tell(winText(), 'ok');
  else if (game && game.done) tell('Das ist die Lösung. Beim nächsten Mal klappt es!');
  else if (started()) tell('Willkommen zurück! Dein Sudoku wartet.');
  let first = 'rechnen';
  try { if (localStorage.getItem(GAME_KEY) === 'sudoku') first = 'sudoku'; } catch { /* z. B. privater Modus */ }
  show(first);
})();
