'use strict';
// Die weiteren Spiele: Regeln, Anzeige und Bedienung. Gerüst in mehr.js, Logik in mehr-logik.js.
(() => {
  const M = Mehr, {range} = M, {add, api} = MehrSpiele, {tell, end} = api;

  // ---------- Bausteine ----------
  const btn = (k, icon, label, extra = '') => `<button type="button" data-key="${k}" ${extra}><span aria-hidden="true">${icon}</span><small>${label}</small></button>`;
  const tools = (...b) => `<div class="s-tools" style="grid-template-columns:repeat(${b.length},minmax(0,1fr))">${b.join('')}</div>`;
  const grid = (cols, cells, cls = '') => `<div class="m-grid ${cls}" style="--n:${cols}">${cells.join('')}</div>`;
  const cell = (i, cls, body, label, attrs = '') => `<button type="button" class="m-cell ${cls}" data-i="${i}" aria-label="${label}" ${attrs}>${body}</button>`;
  const at = (i, n) => `Zeile ${Math.floor(i / n) + 1}, Spalte ${i % n + 1}`;
  const ints = (a, len, lo, hi) => Array.isArray(a) && a.length === len && a.every(x => Number.isInteger(x) && x >= lo && x <= hi);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // Kasten mit Überschrift für die ausführlichen Regeln
  const kasten = (t, body) => `<div class="rule-example"><b>${t}</b>${body}</div>`;
  // Zeichnungen für die Anleitungen: fig(Spalten, 'Text:Farbe …') mit Farben g y r b (grün gelb rot blau), f (gefüllt), x (schwarz), o (ohne Rahmen), - (leer)
  const fig = (cols, text, label, size = 38) => `<div class="fig" role="img" aria-label="${label}" style="grid-template-columns:repeat(${cols},minmax(0,1fr));width:${cols * size + cols * 3 - 3}px">${text.trim().split(/\s+/).map(t => { const [a, c = ''] = t.split(':'); return `<span class="${[...c].map(q => 'f-' + q).join(' ')}">${a === '-' ? '' : a.replace(/_/g, ' ')}</span>`; }).join('')}</div>`;
  const flow = (...a) => `<div class="fig-row">${a.join('<b class="fig-arrow" aria-hidden="true">➜</b>')}</div>`;
  const ziel = t => `<h3>🎯 Dein Ziel</h3><p>${t}</p>`;
  const schritte = (...a) => `<h3>👣 So gehst du vor</h3><ol class="info-steps">${a.map(t => `<li>${t}</li>`).join('')}</ol>`;
  const beispiel = (t, body) => `<h3>🦊 ${t}</h3><div class="rule-example">${body}</div>`;
  const knoepfe = (...a) => `<h3>👆 Das kannst du nutzen</h3><ul class="info-list">${a.map(([i, n, t]) => `<li><span class="info-icon" aria-hidden="true">${i}</span><span><b>${n}:</b> ${t}</span></li>`).join('')}</ul>`;
  const passt = (...a) => `<h3>⭐ Was passt zu dir?</h3><ul class="info-list">${a.map(([i, n, t]) => `<li><span class="info-icon" aria-hidden="true">${i}</span><span><b>${n}:</b> ${t}</span></li>`).join('')}</ul>`;
  const STUFEN = [['leicht', 'Leicht'], ['mittel', 'Mittel'], ['schwer', 'Schwer']];
  const TIPP = ['💡', 'Tipp', 'Der Fuchs hilft dir einen Schritt weiter. Tipps werden gezählt.'];
  const ZURUECK = ['↩', 'Zurück', 'Macht deinen letzten Schritt ungeschehen.'];
  const tipps = s => ['Tipps', s.tips];

  // ---------- Doppelfuchs ----------
  const FARBE = {2: '#33465c', 4: '#3b5a7d', 8: '#2f6f9f', 16: '#1f7f8f', 32: '#21864e', 64: '#5b8c2a', 128: '#a3740f', 256: '#b85c1a', 512: '#a63840', 1024: '#8a3f9c', 2048: '#c79a1e', 4096: '#d9731a'};
  add('z2048', {
    name: 'Doppelfuchs', icon: '🔢', hint: 'Wische über das Feld oder nutze die Pfeile.',
    opts: [{k: 'ziel', label: 'Ziel', d: 1024, v: [[128, '128 (Kinder)'], [256, '256'], [512, '512'], [1024, '1024 (Profi)']]}, {k: 'n', label: 'Feld', d: 4, v: [[4, '4×4'], [5, '5×5 (leichter)']]}],
    create(o) { const v = Array(o.n * o.n).fill(0); M.z2048.add(v); M.z2048.add(v); return {v, points: 0, old: null, fresh: [], hit: []}; },
    valid: (s, o) => Array.isArray(s.v) && s.v.length === o.n * o.n && s.v.every(x => x === 0 || x in FARBE) && Number.isInteger(s.points) && Array.isArray(s.fresh) && Array.isArray(s.hit),
    board: (s, o) => grid(o.n, s.v.map((x, i) => `<div class="m-cell num${s.fresh.includes(i) ? ' fresh' : ''}${s.hit.includes(i) ? ' hit' : ''}" style="${x ? 'background:' + FARBE[x] : ''}${x > 999 ? ';font-size:calc(32cqw/var(--n))' : ''}" role="img" aria-label="${at(i, o.n)}: ${x || 'leer'}">${x || ''}</div>`), 'gap'),
    keys: s => tools(btn(0, '←', 'Links'), btn(1, '↑', 'Hoch'), btn(3, '↓', 'Runter'), btn(2, '→', 'Rechts'), btn('undo', '↩', 'Zurück', s.old ? '' : 'disabled')),
    tap() {},
    press(s, o, k) {
      if (k !== 'undo') { this.swipe(s, o, Number(k)); return; }
      if (s.old) { [s.v, s.points] = s.old; s.old = null; s.fresh = []; s.hit = []; }
    },
    swipe(s, o, dir) {
      const r = M.z2048.move(s.v, o.n, dir);
      if (!r.changed) { tell('In diese Richtung bewegt sich nichts.'); return; }
      s.old = [s.v, s.points];
      s.v = r.v;
      s.points += r.gain;
      s.moved = true;
      s.hit = r.merged;
      s.fresh = [M.z2048.add(s.v)];
      if (Math.max(...s.v) >= o.ziel) end('won', `Geschafft! Du hast die ${o.ziel}.`);
      else if (M.z2048.stuck(s.v, o.n)) end('lost', 'Kein Zug mehr möglich. Versuch es gleich noch einmal!');
    },
    stat: s => ['Punkte', s.points], score: s => s.points, always: true,
    card: (s, o) => ({cols: o.n, cells: s.v.map(x => ({t: x || '', f: FARBE[x] || '#1b2430', z: x > 999 ? .34 : .42}))}),
    info: ziel('Schiebe gleiche Zahlen zusammen, bis die Zielzahl entsteht.')
      + flow(fig(2, '2:b 2:b', 'Zwei Kacheln mit 2'), fig(1, '4:b', 'Eine Kachel mit 4'), fig(1, '8:b', 'Eine Kachel mit 8'), fig(1, '…:o', 'und so weiter', 30))
      + schritte('Wische nach links, rechts, oben oder unten. Alle Zahlen rutschen dorthin.', 'Treffen sich zwei gleiche Zahlen, werden sie zu einer doppelt so großen.', 'Nach jedem Zug kommt eine neue 2 oder 4 dazu.', 'Ist das Feld voll und nichts geht mehr, ist die Runde vorbei.')
      + beispiel('Beispiel: nach links wischen', flow(fig(4, '- 2:b - 2:b 4:b - 8:b -', 'Vorher: 2 und 2 in der ersten Reihe, 4 und 8 in der zweiten', 30), fig(4, '4:g - - - 4:b 8:b - -', 'Nachher: 4 in der ersten Reihe, 4 und 8 links in der zweiten', 30)) + '<p>Die beiden 2 werden zur 4. Die 4 und die 8 sind verschieden, sie rutschen nur nach links.</p>')
      + beispiel('Fuchs-Trick', fig(4, '64:y 32:y 16:b 8:b - 2:b 4:b 2:b', 'Die größten Zahlen liegen oben in einer Ecke', 38) + '<p>Halte deine größte Zahl immer in einer Ecke. So blockiert sie nicht.</p>')
      + knoepfe(['👉', 'Wischen', 'Mit dem Finger über das Feld. Die Pfeiltasten unten gehen auch.'], ZURUECK, ['🏆', 'Punkte', 'Jede zusammengeschobene Zahl bringt so viele Punkte, wie draufsteht.'])
      + passt(['🐣', 'Kinder', 'Ziel 128 auf 5×5'], ['🦊', 'Zum Knobeln', 'Ziel 256 oder 512'], ['🏆', 'Profis', 'Ziel 1024 auf 4×4']),
    regeln: '<h2>👉 So läuft ein Zug</h2><ul><li>Alle Zahlen rutschen so weit wie möglich in die gewählte Richtung.</li><li>Zwei gleiche Zahlen, die sich berühren, werden zu einer. Jede Zahl verbindet sich pro Zug höchstens einmal: Aus 2, 2, 2, 2 werden zwei 4.</li><li>Danach erscheint an einer zufälligen freien Stelle eine 2 oder seltener eine 4.</li><li><b>Zurück</b> nimmt genau einen Zug zurück.</li></ul>' + kasten('Vier gleiche Zahlen, nach links gewischt', flow(fig(4, '2:b 2:b 2:b 2:b', 'Vorher: viermal die 2', 30), fig(4, '4:g 4:g - -', 'Nachher: zweimal die 4', 30)) + '<p>Erst beim nächsten Wischen wird daraus eine 8.</p>') + '<h2>🏁 Ende</h2><p>Erreichst du die Zielzahl, hast du gewonnen. Ist alles voll und kein Zug mehr möglich, endet die Runde. Deine Punkte zählen in beiden Fällen für den Bestwert.</p>'
  });

  // ---------- Zahlen-Ziel ----------
  const stepText = ([a, op, b, r]) => `${a} ${M.sign(op)} ${b} = ${r}`;
  add('ziel', {
    name: 'Zahlen-Ziel', icon: '🎯', hint: 'Tippe: Zahl, Rechenzeichen, Zahl.',
    opts: [{k: 'stufe', label: 'Schwierigkeit', d: 'leicht', v: STUFEN}],
    create: o => { const z = M.ziel(o.stufe); return {...z, pool: [...z.nums], log: [], a: -1, op: '', tips: 0}; },
    valid: s => [s.nums, s.pool].every(a => Array.isArray(a) && a.every(Number.isInteger)) && Number.isInteger(s.target) && Array.isArray(s.log) && Array.isArray(s.steps) && Number.isInteger(s.tips),
    board(s) {
      const a = s.pool[s.a], done = (s.done === 'shown' ? s.steps : s.log).map(x => `<li>${stepText(x)}</li>`).join('');
      return `<div class="z-target"><small>Dein Ziel</small><strong>${s.target}</strong></div>
<div class="z-pool">${s.pool.map((x, i) => `<button type="button" class="m-cell z-num${i === s.a ? ' sel' : ''}" data-i="${i}" aria-pressed="${i === s.a}">${x}</button>`).join('')}</div>
<div class="z-line">${s.done ? '' : s.a < 0 ? 'Wähle eine Zahl' : `${a} ${s.op ? M.sign(s.op) + ' ?' : '…'}`}</div><ol class="z-log">${done}</ol>`;
    },
    keys: s => `<div class="z-ops">${[...'+-*/'].map(c => `<button type="button" data-key="${c}" class="${s.op === c ? 'on' : ''}" aria-label="${{'+': 'Plus', '-': 'Minus', '*': 'Mal', '/': 'Geteilt'}[c]}">${M.sign(c)}</button>`).join('')}</div>` + tools(btn('undo', '↩', 'Zurück', s.log.length || s.a >= 0 ? '' : 'disabled'), btn('reset', '⟲', 'Von vorn', s.log.length ? '' : 'disabled'), btn('tip', '💡', 'Tipp')),
    tap(s, o, i) {
      if (s.a < 0 || !s.op) { s.a = s.a === i ? -1 : i; return; }
      if (s.a === i) { s.a = -1; s.op = ''; return; }
      const a = s.pool[s.a], b = s.pool[i], r = M.calc(a, s.op, b);
      if (!r) { tell(s.op === '/' ? `${a} ÷ ${b} geht nicht auf.` : 'Das Ergebnis muss größer als 0 sein.', 'error'); return; }
      s.log.push([a, s.op, b, r]);
      s.pool = [...s.pool.filter((_, x) => x !== i && x !== s.a), r];
      s.moved = true;
      s.op = '';
      s.a = s.pool.length - 1;
      if (r === s.target) end('won', `Geschafft in ${plural(s.log.length, 'Schritt', 'Schritten')}!`);
      else if (s.pool.length === 1) tell('Knapp daneben. Mit „Zurück“ probierst du etwas anderes.', 'error');
    },
    press(s, o, k) {
      if (k === 'undo') {
        if (s.a >= 0 && (s.op || !s.log.length)) { s.op = ''; s.a = -1; return; }
        const x = s.log.pop();
        if (x) { s.pool.splice(s.pool.lastIndexOf(x[3]), 1); s.pool.push(x[0], x[2]); }
        s.a = -1;
      } else if (k === 'reset') { s.pool = [...s.nums]; s.log = []; s.a = -1; s.op = ''; }
      else if (k === 'tip') {
        const same = s.log.findIndex((x, i) => String(x) !== String(s.steps[i])), n = same < 0 ? s.log.length : 0;
        s.tips++;
        s.moved = true;
        tell(n ? `Gut so! Weiter mit ${stepText(s.steps[n])}` : `${s.log.length ? 'Ein sicherer Weg von vorn' : 'So kannst du anfangen'}: ${stepText(s.steps[0])}`, 'ok');
      } else if (s.a < 0) tell('Wähle zuerst eine Zahl.', 'error');
      else s.op = s.op === k ? '' : k;
    },
    solve: s => { s.log = []; return 'So geht es zum Beispiel.'; },
    stat: tipps,
    card: s => ({title: `Ziel ${s.target} aus ${s.nums.join(', ')}`, lines: s.log.map((x, i) => ({t: stepText(x), f: i === s.log.length - 1 ? '#21864e' : '#253346'}))}),
    info: ziel('Baue aus den Zahlen eine Rechnung, die genau das Ziel trifft. Du musst nicht alle Zahlen benutzen.')
      + schritte('Tippe auf eine Zahl.', 'Tippe auf ein Rechenzeichen.', 'Tippe auf die zweite Zahl. Das Ergebnis liegt jetzt als neue Zahl bereit.', 'Rechne weiter, bis das Ziel dasteht.')
      + beispiel('Beispiel: Ziel 365', fig(6, '3 5 7:b 10 25 50:b', 'Die Zahlen 3, 5, 7, 10, 25 und 50') + '<p>Erst <code>50 × 7 = 350</code>:</p>' + fig(5, '3:b 5:b 10 25 350:g', 'Übrig sind 3, 5, 10, 25 und die neue 350', 44) + '<p>Dann <code>3 × 5 = 15</code>:</p>' + fig(4, '10 25 350:b 15:b', 'Übrig sind 10, 25, 350 und 15', 44) + '<p>Und <code>350 + 15 = 365</code>. Geschafft! 🎉</p>')
      + beispiel('Was ist erlaubt?', '<p><span class="info-ok">✓</span> <code>12 ÷ 4 = 3</code> geht auf.</p><p><span class="info-no">✗</span> <code>12 ÷ 5</code> geht nicht auf.</p><p><span class="info-no">✗</span> <code>3 − 7</code> wäre kleiner als 0.</p>')
      + knoepfe(ZURUECK, ['⟲', 'Von vorn', 'Alle Zahlen sind wieder da.'], TIPP)
      + passt(['🐣', 'Einsteiger', 'Leicht: 4 kleine Zahlen, Ziel bis 60'], ['🦊', 'Fortgeschrittene', 'Mittel: 5 Zahlen, Ziel bis 400'], ['🏆', 'Profis', 'Schwer: 6 Zahlen, Ziel bis 999']),
    regeln: '<h2>🧮 Rechnen</h2><ul><li>Jede Zahl darfst du nur einmal benutzen. Jedes Zwischenergebnis wird eine neue Zahl und darf weiter benutzt werden.</li><li>Erlaubt sind Plus, Minus, Mal und Geteilt. Zwischenergebnisse müssen ganze Zahlen ab 1 sein.</li><li>Übrige Zahlen stören nicht. Es gibt oft mehrere richtige Wege, und jeder zählt.</li></ul>' + kasten('Zwei Wege zum Ziel 24', fig(5, '4:b ×:o 6:b =:o 24:g', '4 mal 6 gleich 24', 34) + fig(5, '3:b ×:o 8:b =:o 24:g', '3 mal 8 gleich 24', 34) + '<p>Beide Wege gewinnen.</p>') + '<h2>💡 Hilfe</h2><p>Der <b>Tipp</b> nennt dir einen Schritt eines sicheren Weges. Bist du schon auf diesem Weg, nennt er den nächsten. Jedes Ziel ist erreichbar.</p>'
  });

  // ---------- Gemeinsames Zahlenfeld für Rahmenfuchs und Summenfuchs ----------
  // s: val, note, fix (vorgegeben), tipAt, sel, noteOn, undo; d liefert: sol(s), cells(s), peers(s, i), max(s), w(s), deco(s, i)
  function zahlenfeld(d) {
    const start = (size, given) => ({val: given ? [...given] : Array(size).fill(0), note: Array(size).fill(0), tipAt: [], noteOn: false, undo: [], tips: 0});
    const fixed = (s, i) => s.tipAt.includes(i) || Boolean(s.given && s.given[i]);
    const put = (s, i, v, log) => {
      const touch = k => { if (log && !log.some(x => x[0] === k)) log.push([k, s.val[k], s.note[k]]); };
      touch(i);
      s.val[i] = v;
      s.note[i] = 0;
      if (v) for (const p of d.peers(s, i)) if (s.note[p] >> v - 1 & 1) { touch(p); s.note[p] &= ~(1 << v - 1); }
    };
    const check = s => {
      const cells = d.cells(s), sol = d.sol(s);
      if (cells.some(i => !s.val[i])) return;
      if (cells.every(i => s.val[i] === sol[i])) end('won', `Geschafft – ${s.tips ? 'mit ' + plural(s.tips, 'Tipp', 'Tipps') : 'ohne Tipps'}!`);
      else tell('Alles ist voll, aber etwas stimmt noch nicht.', 'error');
    };
    return {
      start,
      valid: (s, size) => ints(s.val, size, 0, 9) && ints(s.note, size, 0, 511) && Array.isArray(s.tipAt) && Array.isArray(s.undo) && Number.isInteger(s.sel) && Number.isInteger(s.tips) && ints(d.sol(s), size, 0, 9),
      body(s, o, i) {
        const sol = d.sol(s), shown = s.done === 'shown' && s.val[i] !== sol[i], v = shown ? sol[i] : s.val[i], cur = s.done ? 0 : s.val[s.sel], n = d.max(s);
        const wrong = !s.done && o.fehler && v && v !== sol[i];
        const cls = ['num', s.given && s.given[i] ? 'given' : 'own', s.tipAt.includes(i) || shown ? 'tip' : '', s.done ? '' : i === s.sel ? 'sel' : cur && v === cur ? 'same' : d.peers(s, s.sel).includes(i) ? 'peer' : '', wrong ? 'wrong' : ''].join(' ');
        const notes = !v && !s.done && s.note[i] ? `<span class="s-notes">${range(n).map(k => `<span>${s.note[i] >> k & 1 ? k + 1 : ''}</span>`).join('')}</span>` : '';
        return [cls, v || notes, `${v || (s.note[i] ? 'Notizen ' + range(n).filter(k => s.note[i] >> k & 1).map(k => k + 1).join(' ') : 'leer')}${wrong ? ', passt nicht' : ''}`];
      },
      keys(s) {
        const n = d.max(s);
        return `<div class="s-digits" style="--n:${n}">${range(n).map(k => `<button type="button" data-key="${k + 1}" class="${s.noteOn ? 'note' : ''}">${k + 1}</button>`).join('')}</div>`
          + tools(btn('undo', '↩', 'Zurück', s.undo.length ? '' : 'disabled'), btn('del', '⌫', 'Löschen'), btn('note', '✏️', 'Notizen', `aria-pressed="${s.noteOn}"`), btn('tip', '💡', 'Tipp'));
      },
      tap(s, o, i) { if (d.cells(s).includes(i)) s.sel = i; },
      arrow(s, o, dir) {
        const w = d.w(s), step = [-1, -w, 1, w][dir], cells = d.cells(s);
        for (let i = s.sel + step; i >= 0 && i < s.val.length && (dir % 2 || Math.floor(i / w) === Math.floor(s.sel / w)); i += step) if (cells.includes(i)) { s.sel = i; return; }
      },
      press(s, o, k) {
        const i = s.sel, sol = d.sol(s);
        if (k === 'note') { s.noteOn = !s.noteOn; tell(s.noteOn ? 'Notizen sind an: Tippe kleine Merkzahlen ein.' : 'Notizen sind aus.'); return; }
        if (k === 'undo') {
          const log = s.undo.pop();
          if (!log) return;
          for (const [c, v, m] of log) if (!fixed(s, c)) { s.val[c] = v; s.note[c] = m; }
          for (const t of s.tipAt) for (const p of d.peers(s, t)) s.note[p] &= ~(1 << sol[t] - 1);
          s.sel = log[0][0];
          return;
        }
        if (k === 'tip') {
          const cells = d.cells(s), bad = c => s.val[c] && s.val[c] !== sol[c];
          const c = bad(i) ? i : cells.find(bad) ?? (s.val[i] ? cells.find(x => !s.val[x]) : i), was = bad(c);
          put(s, c, sol[c]);
          s.tipAt.push(c);
          s.tips++;
          s.sel = c;
          s.moved = true;
          tell(`${was ? 'Hier stand eine falsche Zahl. Richtig ist die' : 'In dieses Feld gehört die'} ${sol[c]}.`, 'ok');
          check(s);
          return;
        }
        if (fixed(s, i)) { tell('Dieses Feld ist schon richtig gefüllt.', 'error'); return; }
        const v = k === 'del' ? 0 : Number(k), log = [];
        if (s.noteOn && v) {
          if (s.val[i]) { tell('Lösche erst die Zahl, dann kannst du hier Notizen machen.', 'error'); return; }
          log.push([i, 0, s.note[i]]);
          s.note[i] ^= 1 << v - 1;
        } else {
          const next = v === s.val[i] ? 0 : v;
          if (!next && !s.val[i] && !s.note[i]) return;
          put(s, i, next, log);
        }
        s.undo = [...s.undo, log].slice(-100);
        s.moved = true;
        if (s.val[i] && s.val[i] !== sol[i] && o.fehler) tell('Diese Zahl passt hier nicht.', 'error');
        check(s);
      }
    };
  }
  const FEHLER = {k: 'fehler', label: 'Fehler anzeigen', d: 1, v: [[1, 'Ja'], [0, 'Nein']], hide: true};
  const FELDHILFE = [['✏️', 'Notizen', 'Schreibe kleine Merkzahlen in ein Feld.'], TIPP, ZURUECK, ['⌫', 'Löschen', 'Leert das gewählte Feld.'], ['⚙️', 'Einstellungen', 'Wähle Größe und Schwierigkeit. „Fehler anzeigen“ färbt falsche Zahlen sofort rot.']];
  const FELDREGELN = '<h2>💡 Hilfen</h2><ul><li><b>Notizen:</b> Kleine Merkzahlen. Sie verschwinden, sobald du die Zahl an passender Stelle einsetzt.</li><li><b>Tipp:</b> Verbessert zuerst eine falsche Zahl. Sonst füllt er dein gewähltes Feld oder ein anderes leeres. Tipps sind gelb und bleiben stehen.</li><li><b>Fehler anzeigen:</b> In den Einstellungen abschaltbar, dann ist es schwerer.</li></ul>';

  // ---------- Rahmenfuchs ----------
  const ken = zahlenfeld({sol: s => s.sol, cells: s => range(s.n * s.n), max: s => s.n, w: s => s.n, peers: (s, i) => range(s.n * s.n).filter(j => j !== i && (j % s.n === i % s.n || Math.floor(j / s.n) === Math.floor(i / s.n)))});
  add('rechensudoku', {
    name: 'Rahmenfuchs', icon: '🧮', hint: '',
    opts: [{k: 'n', label: 'Größe', d: 4, v: [[4, '4×4'], [5, '5×5'], [6, '6×6']]}, {k: 'art', label: 'Rechenarten', d: 'pm', v: [['pm', 'Plus, Minus'], ['alle', 'Alle vier']]}, FEHLER],
    create: o => ({...M.rechensudoku(o.n, o.art === 'alle'), ...ken.start(o.n * o.n), sel: 0}),
    valid: (s, o) => s.n === o.n && ken.valid(s, o.n * o.n) && s.cages.flatMap(c => c.cells).length === o.n * o.n,
    board(s, o) {
      const {n} = s, of = [];
      s.cages.forEach((c, k) => c.cells.forEach(i => { of[i] = k; }));
      return grid(n, range(n * n).map(i => {
        const c = s.cages[of[i]], [cls, body, label] = ken.body(s, o, i), x = i % n, tag = c.cells[0] === i ? `<i class="k-tag">${c.t}${c.op === '=' ? '' : M.sign(c.op)}</i>` : '';
        const edge = (x && of[i - 1] !== of[i] ? ' el' : '') + (i >= n && of[i - n] !== of[i] ? ' et' : '');
        return cell(i, cls + edge, tag + body, `${at(i, n)}: ${label}. Rahmen: ${c.t} ${c.op === '=' ? '' : 'mit ' + {'+': 'Plus', '-': 'Minus', '*': 'Mal', '/': 'Geteilt'}[c.op]}`);
      }), 'lines');
    },
    keys: ken.keys, tap: ken.tap, press: ken.press, arrow: ken.arrow, solve: () => '', stat: tipps,
    card: s => ({cols: s.n, cells: s.sol.map((x, i) => ({t: x, f: s.tipAt.includes(i) ? '#6b5117' : '#1f5c3c'}))}),
    info: ziel('Fülle alle Felder. In jeder Zeile und jeder Spalte kommt jede Zahl genau einmal vor. Und: Jeder dicke Rahmen muss sein Ergebnis treffen.')
      + schritte('Schau auf die kleine Zahl oben links im Rahmen, zum Beispiel <b>5+</b>.', 'Die Zahlen in diesem Rahmen müssen zusammen 5 ergeben.', 'Tippe auf ein Feld und dann auf die passende Zahl.')
      + beispiel('Beispiel: Rahmen „5+“', flow(fig(2, '5+:y -:y', 'Zwei Felder mit dem Hinweis 5+', 46), fig(2, '2:g 3:g', '2 und 3 eingetragen', 46)) + '<p>2 + 3 = 5 passt. Auch 1 + 4 und die umgekehrte Reihenfolge ergeben 5. Welche richtig ist, verraten Zeile und Spalte.</p>')
      + beispiel('So liest du die Zeichen', `<div class="fig-list">${fig(1, '7+:y', 'Hinweis 7+', 46)}<p>Zusammenzählen: 3 + 4 = 7</p>${fig(1, '2−:y', 'Hinweis 2 Minus', 46)}<p>Große minus kleine Zahl: 4 − 2 = 2</p>${fig(1, '12×:y', 'Hinweis 12 Mal', 46)}<p>Malnehmen: 3 × 4 = 12</p>${fig(1, '2÷:y', 'Hinweis 2 Geteilt', 46)}<p>Große durch kleine Zahl: 4 ÷ 2 = 2</p>${fig(1, '3:y', 'Hinweis 3 ohne Zeichen', 46)}<p>Nur ein Feld: Hier steht einfach die 3.</p></div>`)
      + knoepfe(...FELDHILFE)
      + passt(['🐣', 'Einsteiger', '4×4 mit Plus und Minus'], ['🦊', 'Fortgeschrittene', '5×5 mit allen vier Rechenarten'], ['🏆', 'Profis', '6×6 mit allen vier Rechenarten']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Bei 4×4 benutzt du die Zahlen 1 bis 4, bei 5×5 die 1 bis 5 und bei 6×6 die 1 bis 6.</li><li>Jede Zahl steht in jeder Zeile und jeder Spalte genau einmal.</li><li>Die Zahlen in einem dicken Rahmen ergeben mit dem Rechenzeichen das angegebene Ergebnis. Die Reihenfolge ist egal. Bei Minus und Geteilt beginnst du mit der größeren Zahl.</li><li>Innerhalb eines Rahmens darf eine Zahl doppelt vorkommen, wenn sie nicht in derselben Zeile oder Spalte steht.</li><li>Jedes Rätsel hat genau eine Lösung.</li></ul>' + kasten('Doppelte Zahl im Rahmen „4+“', fig(2, '1:y 2:y - 1:y', 'Ein Rahmen über Eck: oben 1 und 2, unter der 2 eine 1', 36) + '<p>1 + 2 + 1 = 4. Die beiden Einsen stehen in verschiedenen Zeilen und Spalten, also ist das erlaubt.</p>') + FELDREGELN
  });

  // ---------- Summenfuchs ----------
  const kakPeers = (s, i) => s.runs.filter(r => r.cells.includes(i)).flatMap(r => r.cells).filter(j => j !== i);
  const kak = zahlenfeld({sol: s => s.sol, cells: s => s.cells, max: () => 9, w: s => s.w, peers: kakPeers});
  add('kakuro', {
    name: 'Summenfuchs', icon: '✳️', hint: '',
    opts: [{k: 'w', label: 'Größe', d: 5, v: [[5, 'Klein'], [7, 'Mittel'], [9, 'Groß']]}, FEHLER],
    create(o) { const k = M.kakuro(o.w); return {...k, ...kak.start(o.w * o.w, k.given), sel: k.cells.find(i => !k.given[i])}; },
    valid: (s, o) => s.w === o.w && kak.valid(s, o.w * o.w) && ints(s.given, o.w * o.w, 0, 9) && s.cells.includes(s.sel) && s.runs.every(r => Number.isInteger(r.sum) && Array.isArray(r.cells)),
    board(s, o) {
      const clue = {};
      s.runs.forEach(r => { (clue[r.clue] ||= {})[r.down ? 'd' : 'a'] = r.sum; });
      return grid(s.w, range(s.w * s.w).map(i => {
        if (!s.cells.includes(i)) { const c = clue[i]; return c ? `<div class="m-cell clue" role="img" aria-label="${[c.a && 'nach rechts ' + c.a, c.d && 'nach unten ' + c.d].filter(Boolean).join(', ')}"><i class="ka">${c.a || ''}</i><i class="kd">${c.d || ''}</i></div>` : '<div class="m-cell black"></div>'; }
        const [cls, body, label] = kak.body(s, o, i);
        return cell(i, cls, body, `${at(i, s.w)}: ${label}`);
      }), 'lines');
    },
    keys: kak.keys, tap: kak.tap, press: kak.press, arrow: kak.arrow, solve: () => '', stat: tipps,
    card: s => ({cols: s.w, cells: s.sol.map((x, i) => s.cells.includes(i) ? {t: x, f: s.tipAt.includes(i) ? '#6b5117' : s.given[i] ? '#2b3a4e' : '#1f5c3c'} : {f: '#0a0e14'})}),
    info: ziel('Ein Kreuzworträtsel mit Zahlen: Jede Reihe muss die angegebene Summe ergeben.')
      + schritte('Die Zahl <b>oben rechts</b> im schwarzen Feld gilt für die Reihe nach rechts.', 'Die Zahl <b>unten links</b> gilt für die Reihe nach unten.', 'Fülle die Felder mit 1 bis 9. In einer Reihe darf jede Zahl nur einmal vorkommen.')
      + beispiel('So liest du ein schwarzes Feld', '<div class="fig-row"><div class="m-grid lines demo" style="--n:3" role="img" aria-label="Schwarzes Feld mit 4 nach rechts und 9 nach unten"><div class="m-cell clue"><i class="ka">4</i><i class="kd">9</i></div><div class="m-cell num">1</div><div class="m-cell num">3</div><div class="m-cell num">7</div><div class="m-cell black"></div><div class="m-cell black"></div><div class="m-cell num">2</div><div class="m-cell black"></div><div class="m-cell black"></div></div></div><p><b>4 nach rechts ➡</b> 1 + 3 = 4</p><p><b>9 nach unten ⬇</b> 7 + 2 = 9</p>')
      + beispiel('Fuchs-Trick', fig(3, '3:y 1:g 2:g 4:y 1:g 3:g 17:y 8:g 9:g', 'Summe 3 ist 1 und 2, Summe 4 ist 1 und 3, Summe 17 ist 8 und 9', 44) + '<p>Manche Summen aus zwei Zahlen gehen nur auf eine Art: 3 ist immer 1+2. 4 ist immer 1+3, denn 2+2 ist verboten. 17 ist immer 8+9. Fang dort an!</p>')
      + knoepfe(...FELDHILFE)
      + passt(['🐣', 'Einsteiger', 'Klein'], ['🦊', 'Fortgeschrittene', 'Mittel'], ['🏆', 'Profis', 'Groß']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Jede weiße Reihe gehört zu einer Summe im schwarzen Feld davor oder darüber.</li><li>In jede Reihe kommen Zahlen von 1 bis 9, jede höchstens einmal.</li><li>Die meisten Felder gehören zu zwei Reihen: eine nach rechts und eine nach unten. Die Zahl muss in beide passen.</li><li>Jedes Rätsel hat genau eine Lösung. Bei größeren Feldern sind dafür manchmal einzelne Zahlen schon vorgegeben, sie sind weiß.</li></ul>' + kasten('Ein Feld, zwei Reihen', fig(3, '-:x 6↓:x -:x 4→:x 1:g 3:b -:x 5:b -:x', 'Die grüne 1 gehört zur Reihe nach rechts mit Summe 4 und zur Reihe nach unten mit Summe 6', 38) + '<p>Die grüne 1 zählt doppelt: nach rechts 1 + 3 = 4, nach unten 1 + 5 = 6.</p>') + FELDREGELN
  });

  // ---------- Minenfuchs ----------
  const numColor = ['', '#8fc7ff', '#8be0a4', '#ffb1b5', '#d0b3ff', '#f0c766', '#7fe0e0', '#fff', '#fff'];
  add('minen', {
    name: 'Minenfuchs', icon: '💣', hint: 'Tippe irgendwohin. Der erste Tipp ist immer sicher.',
    opts: [{k: 'stufe', label: 'Schwierigkeit', d: 'leicht', v: [['leicht', 'Leicht (8×8)'], ['mittel', 'Mittel (9×10)'], ['schwer', 'Schwer (10×13)']]}],
    create(o) { const [w, h, m] = M.MINEN[o.stufe]; return {w, h, m, mine: null, num: null, open: Array(w * h).fill(0), flag: Array(w * h).fill(0), flagOn: false, boom: -1, taps: 0}; },
    valid(s, o) { const [w, h, m] = M.MINEN[o.stufe], z = w * h; return s.w === w && s.h === h && s.m === m && ints(s.open, z, 0, 1) && ints(s.flag, z, 0, 1) && (s.mine === null || (ints(s.mine, z, 0, 1) && ints(s.num, z, 0, 8))); },
    board: s => grid(s.w, range(s.w * s.h).map(i => {
      const show = s.done && s.mine && s.mine[i], n = s.num ? s.num[i] : 0;
      const body = s.open[i] ? n || '' : show ? (s.flag[i] ? '🚩' : '💣') : s.flag[i] ? '🚩' : '';
      return cell(i, `mine ${s.open[i] ? 'open' : 'closed'}${i === s.boom ? ' wrong' : ''}`, body, `${at(i, s.w)}: ${s.open[i] ? n ? n + ' Minen daneben' : 'frei' : show ? 'Mine' : s.flag[i] ? 'Fahne' : 'verdeckt'}`, s.open[i] && n ? `style="color:${numColor[n]}"` : '');
    }), 'lines'),
    keys: s => `<div class="m-switch"><button type="button" data-key="dig" aria-pressed="${!s.flagOn}">👆 Aufdecken</button><button type="button" data-key="flag" aria-pressed="${s.flagOn}">🚩 Fahne</button></div>`,
    press(s, o, k) { s.flagOn = k === 'flag'; tell(s.flagOn ? 'Tippe auf Felder, unter denen du eine Mine vermutest.' : 'Tippe auf Felder, die du für sicher hältst.'); },
    hold(s, o, i) { if (s.open[i] || i < 0) return; s.flag[i] ^= 1; s.moved = true; },
    tap(s, o, i) {
      if (s.open[i]) return;
      if (s.flagOn) { this.hold(s, o, i); return; }
      if (s.flag[i]) { tell('Hier steht eine Fahne. Entferne sie zuerst.', 'error'); return; }
      if (!s.mine) { const f = M.minen(s.w, s.h, s.m, i); s.mine = f.mine; s.num = f.num; }
      s.moved = true;
      s.taps++;
      if (s.mine[i]) { s.boom = i; end('lost', 'Bumm! Das war eine Mine. Gleich noch einmal?'); return; }
      M.open(s.open, s.mine, s.num, i, s.w, s.h);
      s.open.forEach((x, j) => { if (x) s.flag[j] = 0; });
      if (s.open.every((x, j) => x || s.mine[j])) end('won', 'Geschafft! Alle Minen gefunden.');
    },
    solve: s => { if (!s.mine) return 'Du hast noch nicht angefangen, deshalb gibt es noch keine Minen.'; return 'Hier lagen die Minen.'; },
    stat: s => s.done === 'won' ? ['Tipps', s.taps] : ['💣 übrig', s.m - s.flag.filter(Boolean).length],
    score: s => s.taps, low: true,
    card: s => ({cols: s.w, cells: s.mine.map((x, i) => ({t: x ? '💣' : s.num[i] || '', f: x ? '#253346' : '#1f5c3c', c: x ? '#fff' : numColor[s.num[i]]}))}),
    info: ziel('Decke alle Felder auf, unter denen keine Mine liegt.')
      + schritte('Tippe auf ein Feld. Der erste Tipp ist immer sicher.', 'Eine Zahl sagt dir, wie viele Minen direkt daneben liegen, auch schräg.', 'Schließe daraus, wo die Minen sind, und setze dort eine Fahne 🚩.', 'Erwischst du eine Mine 💣, ist die Runde vorbei.')
      + beispiel('Was bedeutet die 1?', flow(fig(3, '-:x -:x -:x 1 1:y 1 - - -', 'Eine 1 in der Mitte, darüber drei verdeckte Felder', 34), fig(3, '-:x 💣:r -:x 1 1:y 1 - - -', 'Die Mine liegt direkt über der mittleren 1', 34)) + '<p>Die gelbe 1 berührt genau eine Mine. Hier liegt sie direkt darüber: Nur dort berührt sie alle drei Einsen.</p>')
      + beispiel('Sicher oder Mine?', fig(3, '🚩:y 1 - 1 1 -:g - - -', 'Eine Fahne oben links; das grüne verdeckte Feld rechts ist sicher', 38) + '<p>Die 1 in der Mitte hat ihre Mine schon gefunden, sie liegt unter der Fahne. Alle anderen Felder daneben sind sicher, auch das grüne.</p>')
      + knoepfe(['👆', 'Aufdecken', 'Jeder Tipp deckt ein Feld auf.'], ['🚩', 'Fahne', 'Jeder Tipp setzt oder entfernt eine Fahne. Schneller geht es, wenn du ein Feld lange drückst.'], ['💣', 'Übrig', 'So viele Minen hast du noch nicht markiert.'], ['🏆', 'Bestwert', 'Wie wenige Tipps du zum Aufdecken gebraucht hast.']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Leicht hat 9 Minen, Mittel 15 und Schwer 25.</li><li>Die Zahl in einem offenen Feld zählt die Minen in den bis zu acht Feldern rundherum.</li><li>Liegt daneben keine Mine, öffnen sich die Nachbarfelder von selbst.</li><li>Fahnen sind nur eine Merkhilfe. Auf ein Feld mit Fahne kannst du nicht aus Versehen tippen.</li><li>Gewonnen hast du, wenn alle Felder ohne Mine offen sind. Du musst nicht jede Mine markieren.</li><li>Die Felder sind so gebaut, dass du mit Nachdenken ans Ziel kommst.</li></ul>' + kasten('So zählt eine Zahl', fig(3, '💣:r - 💣:r - 3:y - - 💣:r -', 'Eine 3 in der Mitte, rundherum liegen drei Minen', 36) + '<p>Rund um die gelbe 3 liegen genau drei Minen. Auch schräg zählt.</p>')
  });

  // ---------- Zahlenbild ----------
  const painted = s => s.v.map(x => x === 1 ? 1 : 0);
  add('bild', {
    name: 'Zahlenbild', icon: '🖼️', hint: 'Tippe oder wische über die Felder.',
    opts: [{k: 'art', label: 'Bild', d: '5', v: [['5', 'Klein 5×5'], ['10', 'Groß 10×10'], ['zufall', 'Zufallsmuster 10×10']]}],
    create(o) { const b = M.bild(o.art, this.last); this.last = b.name; return {...b, v: Array(b.n * b.n).fill(0), cross: false, tips: 0}; },
    valid: (s, o) => s.n === (o.art === '5' ? 5 : 10) && ints(s.sol, s.n * s.n, 0, 1) && ints(s.v, s.n * s.n, 0, 2) && Number.isInteger(s.tips) && /^[\wäöüß]*$/i.test(s.name),
    board(s) {
      const {n} = s, soll = M.cluesOf(s.sol, n), ist = M.cluesOf(painted(s), n), ok = (a, b) => String(a) === String(b) ? ' ok' : '';
      const out = ['<div></div>', ...soll.cols.map((c, x) => `<div class="nc${ok(c, ist.cols[x])}">${c.map(k => `<span>${k}</span>`).join('')}</div>`)];
      for (let y = 0; y < n; y++) {
        out.push(`<div class="nr${ok(soll.rows[y], ist.rows[y])}">${soll.rows[y].map(k => `<span>${k}</span>`).join('')}</div>`);
        for (let x = 0; x < n; x++) { const i = y * n + x, v = s.done ? s.sol[i] : s.v[i]; out.push(cell(i, `px${v === 1 ? ' on' : ''}${x % 5 === 0 ? ' el' : ''}${y % 5 === 0 ? ' et' : ''}`, v === 2 ? '×' : '', `${at(i, n)}: ${v === 1 ? 'ausgemalt' : v === 2 ? 'Kreuz' : 'leer'}`)); }
      }
      return `<div class="nono" style="--n:${n}">${out.join('')}</div>${s.done && s.name ? `<p class="n-name">${s.name}</p>` : ''}`;
    },
    keys: s => `<div class="m-switch"><button type="button" data-key="fill" aria-pressed="${!s.cross}">⬛ Ausmalen</button><button type="button" data-key="cross" aria-pressed="${s.cross}">✕ Leer</button><button type="button" data-key="tip">💡 Tipp</button></div>`,
    paint(s, o, i, mode) { const want = s.cross ? 2 : 1, set = mode === undefined ? s.v[i] === want ? 0 : want : mode; if (mode === undefined || s.v[i] === 0 || set === 0) s.v[i] = set; s.moved = true; return set; },
    check(s) { if (painted(s).every((x, i) => x === s.sol[i])) end('won', s.name ? `Geschafft! Dein Bild: ${s.name}.` : 'Geschafft! Das Muster stimmt.'); },
    tap() {},
    press(s, o, k) {
      if (k !== 'tip') { s.cross = k === 'cross'; tell(s.cross ? 'Markiere Felder, die leer bleiben.' : 'Male Felder aus.'); return; }
      const bad = s.v.findIndex((x, i) => (x === 1) !== (s.sol[i] === 1) && x), i = bad >= 0 ? bad : M.any(range(s.v.length).filter(j => s.sol[j] && !s.v[j]));
      s.v[i] = s.sol[i] ? 1 : 2;
      s.tips++;
      s.moved = true;
      tell(`${bad >= 0 ? 'Verbessert' : 'Ausgemalt'}: ${at(i, s.n)}.`, 'ok');
      this.check(s);
    },
    solve: s => s.name ? `Das Bild war: ${s.name}.` : '', stat: tipps,
    card: s => ({title: s.name, cols: s.n, cells: s.sol.map(x => ({f: x ? '#e8833a' : '#1b2430'}))}),
    info: ziel('Male die richtigen Felder aus. Am Ende entsteht ein Bild.')
      + flow(fig(5, '- - - - - '.repeat(5), 'Leeres Feld', 20), fig(5, '- -:f - -:f - -:f -:f -:f -:f -:f -:f -:f -:f -:f -:f - -:f -:f -:f - - - -:f - -', 'Ein Herz aus ausgemalten Feldern', 20))
      + schritte('Die Zahlen links und oben sagen, wie viele Felder <b>am Stück</b> ausgemalt werden.', 'Mehrere Zahlen heißen: mehrere Stücke, mit mindestens einem leeren Feld dazwischen.', 'Tippe auf Felder oder wische darüber, um sie auszumalen.')
      + beispiel('Beispiel: „2 1“', fig(6, '2_1:o -:f -:f × -:f ×', 'Zwei ausgemalte Felder, eine Lücke, ein ausgemaltes Feld', 38) + '<p>Erst zwei Felder am Stück, dann eine Lücke, dann ein einzelnes.</p>')
      + beispiel('Fuchs-Trick', fig(6, '4:o - -:f -:f -:f -', 'Die 4 bedeckt in einer Fünferreihe immer die mittleren drei Felder', 38) + '<p>Eine 4 in fünf Feldern kann links oder rechts beginnen. Die mittleren drei Felder sind in jedem Fall ausgemalt.</p>')
      + knoepfe(['⬛', 'Ausmalen', 'Färbt Felder. Noch einmal tippen macht sie wieder leer.'], ['✕', 'Leer', 'Setzt ein Kreuz, damit du dir leere Felder merkst.'], ['✓', 'Graue Zahlen', 'Diese Reihe passt zu ihren Zahlen.'], TIPP)
      + passt(['🐣', 'Kinder', 'Klein 5×5'], ['🦊', 'Zum Knobeln', 'Groß 10×10'], ['🏆', 'Profis', 'Zufallsmuster, ohne Bild als Hilfe']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Die Zahlen links gelten für die Zeile, die Zahlen oben für die Spalte. Ihre Reihenfolge stimmt mit dem Bild überein.</li><li>Eine 0 heißt: Diese Reihe bleibt ganz leer.</li><li>Wird eine Zahl grau, passt die Reihe gerade zu ihren Zahlen. Das heißt noch nicht sicher, dass sie richtig liegt.</li><li>Beim Wischen werden nur leere Felder gefärbt, damit du nichts überschreibst. Beginnst du auf einem ausgemalten Feld, radierst du.</li><li>Jedes Bild ist ohne Raten lösbar. Sobald es stimmt, ist die Runde gewonnen. Kreuze brauchst du dafür nicht.</li></ul>' + kasten('„2 1“ richtig und falsch', fig(6, '✓:o -:f -:f - -:f -', 'Richtig: zwei Felder, Lücke, ein Feld', 30) + fig(6, '✗:o -:f -:f -:f - -', 'Falsch: drei Felder ohne Lücke', 30) + '<p>Unten fehlt die Lücke. Das wäre eine 3.</p>')
  });

  // ---------- Zahlenschloss ----------
  const pins = ([a, b], n) => `<span class="pins" role="img" aria-label="${a} richtig, ${b} am falschen Platz">${'<i class="pg"></i>'.repeat(a)}${'<i class="py"></i>'.repeat(b)}${'<i></i>'.repeat(n - a - b)}</span>`;
  // Ab 6 Ziffern stehen die Hinweise unter dem Code, als Punkt mit Anzahl
  const pinZahl = ([a, b], n) => `<span class="pins zahl" role="img" aria-label="${a} richtig, ${b} am falschen Platz"><i class="pg"></i>${a}<i class="py"></i>${b}<i></i>${n - a - b}</span>`;
  const doppelt = o => o.len > o.max;
  add('schloss', {
    name: 'Zahlenschloss', icon: '🔐', hint: 'Tippe einen Code ein und drücke OK.',
    opts: [{k: 'len', label: 'Länge', d: 3, v: range(10).map(i => [i + 3, `${i + 3} Ziffern`])}, {k: 'max', label: 'Ziffern', d: 6, v: [[6, '1 bis 6'], [9, '1 bis 9'], [10, '0 bis 9']]}],
    create: o => ({code: M.schloss(o.len, o.max), g: '', log: []}),
    valid: (s, o) => typeof s.code === 'string' && /^\d+$/.test(s.code) && s.code.length === o.len && Array.isArray(s.log) && s.log.every(g => /^\d+$/.test(g) && g.length === o.len) && /^\d*$/.test(s.g) && s.g.length <= o.len,
    board(s, o) {
      const row = (g, cls, extra) => `<div class="lock-row"><div class="m-grid gap" style="--n:${o.len}">${range(o.len).map(i => `<div class="m-cell num ${cls}">${g[i] || ''}</div>`).join('')}</div>${extra}</div>`;
      return `<div class="lock${o.len > 5 ? ' lang' : ''}" style="--n:${o.len}">${s.log.map(g => row(g, g === s.code ? 'good' : '', (o.len > 5 ? pinZahl : pins)(M.pruefe(g, s.code), o.len))).join('')}${s.done === 'shown' ? row(s.code, 'tip', '<span>Lösung</span>') : s.done ? '' : row(s.g, 'now', '<span class="pins sel"></span>')}${doppelt(o) && !s.done ? '<p class="lock-info">Ziffern dürfen mehrfach vorkommen.</p>' : ''}</div>`;
    },
    keys: (s, o) => `<div class="${o.max > 9 ? 'k-digits' : 's-digits'}" style="--n:${o.max}">${[...'1234567890'.slice(0, o.max)].map(k => `<button type="button" data-key="${k}" ${!doppelt(o) && s.g.includes(k) ? 'disabled' : ''}>${k}</button>`).join('')}</div><div class="m-switch"><button type="button" data-key="del">⌫ Löschen</button><button type="button" data-key="ok" class="primary">OK</button></div>`,
    tap() {},
    press(s, o, k) {
      if (k === 'del') { s.g = s.g.slice(0, -1); return; }
      if (k !== 'ok') { if (s.g.length < o.len && (doppelt(o) || !s.g.includes(k))) { s.g += k; s.moved = true; } return; }
      if (s.g.length < o.len) { tell(`Der Code hat ${o.len} Ziffern.`, 'error'); return; }
      if (s.log.includes(s.g)) { tell('Diesen Code hattest du schon.', 'error'); return; }
      const [a, b] = M.pruefe(s.g, s.code);
      s.log.push(s.g);
      s.g = '';
      if (a === o.len) end('won', `Klick! Geknackt in ${plural(s.log.length, 'Versuch', 'Versuchen')}.`);
      else tell(`${a} richtig, ${b} am falschen Platz.`);
    },
    solve: s => `Der Code war ${s.code}.`, stat: s => ['Versuche', s.log.length], score: s => s.log.length, low: true,
    card: (s, o) => ({cols: o.len + 2, cells: s.log.slice(-10).flatMap(g => { const [a, b] = M.pruefe(g, s.code); return [...[...g].map(c => ({t: c, f: g === s.code ? '#21864e' : '#253346'})), {t: a, f: '#1f5c3c'}, {t: b, f: '#a3740f'}]; })}),
    info: ziel('Knacke den geheimen Zahlencode. Er hat 3 bis 12 Ziffern, die Länge wählst du unter <b>Einstellungen</b>.')
      + schritte('Tippe einen Code ein und drücke <b>OK</b>.', 'Die Punkte neben oder unter dem Code zeigen, wie nah du dran bist.', 'Kombiniere und probiere weiter, bis alle Punkte grün sind.')
      + `<h3>🚦 Das bedeuten die Punkte</h3><ul class="info-list"><li>${pins([1, 0], 1)}<span><b>Grün:</b> Eine Ziffer stimmt und steht richtig.</span></li><li>${pins([0, 1], 1)}<span><b>Gelb:</b> Eine Ziffer kommt vor, steht aber falsch.</span></li><li>${pins([0, 0], 1)}<span><b>Grau:</b> Eine Ziffer kommt nicht vor.</span></li></ul><p>Achtung: Die Punkte verraten nicht, <b>welche</b> Ziffer gemeint ist. Das musst du herausfinden.</p><p>Ab 6 Ziffern steht neben jedem Punkt eine Zahl: ${pinZahl([3, 2], 8)} heißt 3 richtig, 2 am falschen Platz, 3 kommen nicht vor.</p>`
      + beispiel('Beispiel: Der Code ist 4 2 6', `<div class="fig-list two">${fig(3, '1 2 3', 'Versuch 1 2 3')}<p>${pins([1, 0], 3)} Die 2 steht richtig.</p>${fig(3, '6 2 5', 'Versuch 6 2 5')}<p>${pins([1, 1], 3)} Die 2 passt, die 6 steht falsch.</p>${fig(3, '4:g 2:g 6:g', 'Versuch 4 2 6, alles richtig')}<p>${pins([3, 0], 3)} Geknackt! 🎉</p></div>`)
      + '<h3>🔁 Kommen Ziffern doppelt vor?</h3><p>Meistens nicht. Nur wenn der Code länger ist, als es verschiedene Ziffern gibt, dürfen sie mehrfach vorkommen, zum Beispiel bei 12 Ziffern. Dann steht es unter dem Code.</p>'
      + knoepfe(['⌫', 'Löschen', 'Entfernt die letzte Ziffer.'], ['🏆', 'Bestwert', 'So wenige Versuche hast du schon einmal gebraucht.'])
      + passt(['🐣', 'Einsteiger', '3 Ziffern von 1 bis 6'], ['🦊', 'Fortgeschrittene', '4 Ziffern von 1 bis 6'], ['🏆', 'Profis', '5 Ziffern von 1 bis 9'], ['🔥', 'Ganz Mutige', '12 Ziffern von 0 bis 9']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Der Code hat 3 bis 12 Ziffern. Du wählst, ob sie von 1 bis 6, von 1 bis 9 oder von 0 bis 9 gehen. Die 0 darf auch vorne stehen.</li><li>Normalerweise kommt jede Ziffer höchstens einmal vor, auch in deinem Versuch.</li><li>Ist der Code länger, als es verschiedene Ziffern gibt, dürfen Ziffern mehrfach vorkommen. Das ist so ab 7 Ziffern bei 1 bis 6, ab 10 Ziffern bei 1 bis 9 und ab 11 Ziffern bei 0 bis 9.</li><li>Zuerst stehen die grünen Punkte, dann die gelben, dann die grauen. Ab 6 Ziffern steht stattdessen neben jeder Farbe die Anzahl. Die Reihenfolge der Punkte hat nichts mit der Stelle im Code zu tun.</li><li>Du hast beliebig viele Versuche. Denselben Code kannst du nicht zweimal prüfen.</li></ul>' + kasten('So schließt du etwas aus', fig(6, '1 2 3 🟢:o ⚪:o ⚪:o', 'Versuch 1 2 3: ein grüner Punkt', 30) + fig(6, '1 4 5 ⚪:o ⚪:o ⚪:o', 'Versuch 1 4 5: kein Treffer', 30) + '<p>Der zweite Versuch trifft nichts, also kommt die 1 nicht vor. Dann steht entweder die 2 oder die 3 schon richtig.</p>') + kasten('Wenn Ziffern doppelt vorkommen', fig(7, '3 3 5 ?:o ?:o ?:o ?:o', 'Der Code beginnt mit 3 3 5', 30) + fig(7, '3 5 5 ?:o ?:o ?:o ?:o', 'Der Versuch beginnt mit 3 5 5', 30) + '<p>Oben der Code, unten dein Versuch. Die 3 und die hintere 5 stehen richtig. Die andere 5 zählt nicht mehr, wenn im Code keine zweite 5 steckt.</p>') + '<p>Der Unterschied zum Rechenrätsel: Dort zeigt jedes Feld seine eigene Farbe, hier bekommst du nur die Anzahl.</p>'
  });

  // ---------- Zahlenreihe ----------
  add('reihe', {
    name: 'Zahlenreihe', icon: '📈', hint: 'Welche Zahl kommt als Nächstes?',
    opts: [{k: 'stufe', label: 'Schwierigkeit', d: 'leicht', v: STUFEN}],
    create: o => ({list: M.reihen(o.stufe), at: 0, g: '', slip: false, res: []}),
    valid: s => Array.isArray(s.list) && s.list.length === 10 && s.list.every(r => ints(r.row, 6, 0, 99999) && typeof r.why === 'string') && Number.isInteger(s.at) && s.at >= 0 && s.at <= 10 && /^\d*$/.test(s.g) && ints(s.res, s.at, 0, 2),
    board(s) {
      const dots = `<div class="dots" role="img" aria-label="${s.at} von 10 gelöst">${range(10).map(i => `<i class="${['r2', 'r1', 'r0'][s.res[i]] || (i === s.at ? 'cur' : '')}"></i>`).join('')}</div>`;
      if (s.at >= 10) return `${dots}<ul class="r-list">${s.list.map((r, i) => `<li class="${['skip', 'slip', 'ok'][s.res[i]]}"><b>${r.row.join(', ')}</b><small>${r.why.replace(/</g, '')}</small></li>`).join('')}</ul>`;
      const r = s.list[s.at];
      return `${dots}<div class="r-row">${r.row.slice(0, 5).map(x => `<span>${x}</span>`).join('')}<span class="r-ask sel">${s.g || '?'}</span></div>${s.last ? `<p class="r-last">${s.last.replace(/</g, '')}</p>` : ''}`;
    },
    keys: () => `<div class="k-digits">${[...'1234567890'].map(d => `<button type="button" data-key="${d}">${d}</button>`).join('')}</div><div class="m-switch"><button type="button" data-key="del">⌫ Löschen</button><button type="button" data-key="skip">Auflösen →</button><button type="button" data-key="ok" class="primary">OK</button></div>`,
    tap() {},
    press(s, o, k) {
      const r = s.list[s.at], next = v => {
        s.res.push(v);
        s.last = `${r.row.join(', ')} – ${r.why}`;
        s.at++;
        s.g = '';
        s.slip = false;
        s.moved = true;
        if (s.at === 10) { const n = s.res.filter(x => x === 2).length; end('won', `Fertig! ${n} von 10 auf Anhieb richtig.`); }
      };
      if (k === 'del') s.g = s.g.slice(0, -1);
      else if (k === 'skip') { tell(`Richtig wäre ${r.row[5]}.`); next(0); }
      else if (k !== 'ok') { if (s.g.length < 5) s.g += k; }
      else if (!s.g) tell('Tippe erst eine Zahl ein.', 'error');
      else if (Number(s.g) === r.row[5]) { tell('Richtig!', 'ok'); next(s.slip ? 1 : 2); }
      else { s.slip = true; s.g = ''; s.moved = true; tell('Noch nicht. Schau dir die Abstände an.', 'error'); }
    },
    stat: s => ['Aufgabe', `${Math.min(10, s.at + 1)}/10`], score: s => s.res.filter(x => x === 2).length,
    card: s => ({title: `${s.res.filter(x => x === 2).length} von 10 auf Anhieb richtig`, lines: s.list.map((r, i) => ({t: r.row.join('  '), f: ['#3a4a5e', '#a3740f', '#21864e'][s.res[i]]}))}),
    info: ziel('Finde heraus, nach welcher Regel die Reihe weitergeht, und tippe die nächste Zahl ein. Eine Runde hat 10 Reihen.')
      + schritte('Schau dir an, was von Zahl zu Zahl passiert.', 'Tippe die nächste Zahl ein und drücke <b>OK</b>.', 'Stimmt sie, zeigt dir der Fuchs die Regel und die nächste Reihe.')
      + beispiel('Beispiel 1: immer gleich viel dazu', fig(6, '2 5 8 11 14 17:g', 'Reihe 2, 5, 8, 11, 14, gesucht ist 17', 40) + fig(5, '+3:o +3:o +3:o +3:o +3:o', 'Immer plus 3', 42) + '<p>Jedes Mal kommen 3 dazu. Nach der 14 kommt die <b>17</b>.</p>')
      + beispiel('Beispiel 2: immer verdoppeln', fig(6, '1 2 4 8 16 32:g', 'Reihe 1, 2, 4, 8, 16, gesucht ist 32', 40) + fig(5, '×2:o ×2:o ×2:o ×2:o ×2:o', 'Immer mal 2', 42))
      + beispiel('Beispiel 3: abwechselnd', fig(6, '5 9 7 11 9 13:g', 'Reihe 5, 9, 7, 11, 9, gesucht ist 13', 40) + fig(5, '+4:o −2:o +4:o −2:o +4:o', 'Abwechselnd plus 4 und minus 2', 42))
      + `<h3>🚦 Die Punkte oben</h3><ul class="info-list"><li><span class="dots"><i class="r0"></i></span><span><b>Grün:</b> auf Anhieb richtig</span></li><li><span class="dots"><i class="r1"></i></span><span><b>Gelb:</b> nach einem Fehler richtig</span></li><li><span class="dots"><i class="r2"></i></span><span><b>Grau:</b> aufgelöst</span></li></ul>`
      + knoepfe(['⌫', 'Löschen', 'Entfernt die letzte Ziffer.'], ['→', 'Auflösen', 'Zeigt die richtige Zahl und geht weiter.'], ['🏆', 'Bestwert', 'So viele Reihen hattest du auf Anhieb richtig.']),
    regeln: '<h2>📈 Diese Regeln kommen vor</h2><ul><li><b>Leicht:</b> immer dasselbe dazu oder weg, oder verdoppeln.</li><li><b>Mittel:</b> größere Schritte, mal 3, abwechselnde Schritte oder Schritte, die jedes Mal um 1 wachsen.</li><li><b>Schwer:</b> Quadratzahlen, die letzten beiden Zahlen zusammenzählen, zwei Reihen im Wechsel, Verdoppeln mit Zusatz und Ähnliches.</li></ul>' + kasten('Die Schritte wachsen', fig(6, '1 2 4 7 11 16:g +1:o +2:o +3:o +4:o +5:o', 'Reihe 1, 2, 4, 7, 11, 16: erst plus 1, dann jedes Mal 1 mehr', 34)) + kasten('Quadratzahlen', fig(6, '1 4 9 16 25 36:g 1×1:o 2×2:o 3×3:o 4×4:o 5×5:o 6×6:o', 'Quadratzahlen 1, 4, 9, 16, 25, 36', 34)) + kasten('Die letzten beiden zusammenzählen', fig(6, '2 3 5 8:b 13:b 21:g', 'Reihe 2, 3, 5, 8, 13, 21: 8 plus 13 gleich 21', 34) + '<p>8 + 13 = 21.</p>') + '<h2>🏆 Wertung</h2><p>Du hast für jede Reihe beliebig viele Versuche. Als Bestwert zählen nur Reihen, die du auf Anhieb gelöst hast. Am Ende siehst du alle zehn Reihen mit ihrer Regel.</p>'
  });

  // ---------- Fuchspaare ----------
  add('memory', {
    name: 'Fuchspaare', icon: '🃏', hint: 'Decke zwei Karten auf.',
    opts: [{k: 'paare', label: 'Karten', d: 6, v: [[6, '12 Karten'], [8, '16 Karten'], [10, '20 Karten']]}, {k: 'art', label: 'Aufgaben', d: 'plus', v: [['plus', 'Plus und Minus'], ['mal', 'Einmaleins'], ['mix', 'Gemischt']]}],
    create: o => ({cards: M.memory(o.paare, o.art), up: [], got: [], moves: 0}),
    valid: (s, o) => Array.isArray(s.cards) && s.cards.length === o.paare * 2 && s.cards.every(c => Number.isInteger(c.r) && /^[\d +−×÷]+$/.test(c.t)) && [s.up, s.got].every(a => Array.isArray(a) && a.every(i => i in s.cards)) && Number.isInteger(s.moves),
    board: s => grid(4, s.cards.map((c, i) => {
      const got = s.got.includes(i) || s.done, up = got || s.up.includes(i);
      return cell(i, `card ${got ? 'good' : up ? s.up.length === 2 ? 'miss' : 'sel' : 'back'}${up && /\D/.test(c.t) ? ' small' : ''}`, up ? c.t : '🦊', `Karte ${i + 1}: ${up ? c.t : 'verdeckt'}${got ? ', gefunden' : ''}`);
    }), 'gap'),
    keys: () => '',
    press() {},
    tap(s, o, i) {
      if (s.got.includes(i)) return;
      if (s.up.length === 2) s.up = [];
      if (s.up.includes(i)) return;
      s.up.push(i);
      s.moved = true;
      if (s.up.length < 2) return;
      s.moves++;
      const [a, b] = s.up.map(x => s.cards[x]);
      if (a.r !== b.r) { tell('Passt nicht zusammen. Merk dir die Karten und tippe weiter.'); return; }
      s.got.push(...s.up);
      s.up = [];
      const task = /\D/.test(a.t) ? a : b;
      if (s.got.length === s.cards.length) end('won', `Alle Paare gefunden – in ${s.moves} Zügen!`);
      else tell(`Paar gefunden: ${task.t} = ${task.r}`, 'ok');
    },
    stat: s => ['Züge', s.moves], score: s => s.moves, low: true,
    card: s => ({cols: 4, cells: s.cards.map(c => ({t: c.t, f: /\D/.test(c.t) ? '#1f5c3c' : '#21864e', z: /\D/.test(c.t) ? .26 : .42}))}),
    info: ziel('Finde alle Paare aus Aufgabe und Ergebnis.')
      + flow(fig(2, '🦊:b 🦊:b', 'Zwei verdeckte Karten', 52), fig(2, '3×4:g 12:g', 'Aufgedeckt: 3 mal 4 und 12', 52))
      + schritte('Tippe auf zwei Karten.', 'Gehören Aufgabe und Ergebnis zusammen, bleiben sie offen.', 'Sonst schau genau hin und merk sie dir. Beim nächsten Tipp drehen sie sich wieder um.')
      + beispiel('Passt das?', `<div class="fig-list two">${fig(2, '5+3:g 8:g', '5 plus 3 und 8', 46)}<p><span class="info-ok">✓</span> 5 + 3 ist 8. Ein Paar!</p>${fig(2, '9−2:r 6:r', '9 minus 2 und 6', 46)}<p><span class="info-no">✗</span> 9 − 2 ist 7. Kein Paar.</p></div>`)
      + knoepfe(['🃏', 'Züge', 'Zwei aufgedeckte Karten sind ein Zug.'], ['🏆', 'Bestwert', 'Je weniger Züge, desto besser.'])
      + passt(['🐣', 'Kinder', '12 Karten mit Plus und Minus'], ['🦊', 'Zum Üben', '16 Karten mit Einmaleins'], ['🏆', 'Profis', '20 Karten gemischt']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Die Hälfte der Karten zeigt Aufgaben, die andere Hälfte Ergebnisse.</li><li>Jedes Ergebnis kommt genau einmal vor. Zu jeder Aufgabe passt also nur eine Karte.</li><li>Falsche Karten bleiben liegen, bis du weitertippst. Nimm dir zum Merken ruhig Zeit.</li></ul>' + kasten('Merk dir den Platz', fig(4, '🦊 12:g 🦊 🦊 🦊 🦊 3×4:g 🦊', 'Acht Karten, offen sind 12 oben und 3 mal 4 unten', 40) + '<p>Lag die 12 oben schon einmal offen? Dann tippe bei <code>3×4</code> gleich dorthin.</p>')
  });

  // ---------- Schiebepuzzle ----------
  add('schieben', {
    name: 'Schiebepuzzle', icon: '🧩', hint: 'Tippe auf einen Stein neben der Lücke.',
    opts: [{k: 'n', label: 'Größe', d: 3, v: [[3, '3×3 (1 bis 8)'], [4, '4×4 (1 bis 15)'], [5, '5×5 (1 bis 24)']]}],
    create: o => ({v: M.puzzle(o.n), moves: 0}),
    valid: (s, o) => Array.isArray(s.v) && [...s.v].sort((a, b) => a - b).every((x, i) => x === i) && s.v.length === o.n * o.n && Number.isInteger(s.moves),
    board: (s, o) => grid(o.n, s.v.map((x, i) => x ? cell(i, `num stone${x === i + 1 ? ' good' : ''}`, x, `${at(i, o.n)}: ${x}${x === i + 1 ? ', richtig' : ''}`) : '<div class="m-cell hole" role="img" aria-label="Lücke"></div>'), 'gap'),
    keys: () => '',
    press() {},
    tap(s, o, i) {
      const v = M.slide(s.v, o.n, i);
      if (!v) { tell('Nur Steine in einer Linie mit der Lücke lassen sich schieben.'); return; }
      s.v = v;
      s.moves++;
      s.moved = true;
      if (M.sorted(v)) end('won', `Geschafft in ${s.moves} Zügen!`);
    },
    // Pfeil = Richtung, in die der Stein rutscht
    arrow(s, o, dir) { const g = s.v.indexOf(0), i = g + [1, o.n, -1, -o.n][dir]; if (i >= 0 && i < s.v.length && (dir % 2 || Math.floor(i / o.n) === Math.floor(g / o.n))) this.tap(s, o, i); },
    stat: s => ['Züge', s.moves], score: s => s.moves, low: true,
    card: (s, o) => ({cols: o.n, cells: s.v.map(x => x ? {t: x, f: '#21864e'} : {f: '#0a0e14'})}),
    info: ziel('Schiebe die Steine, bis alle Zahlen in der richtigen Reihenfolge liegen. Die Lücke ist am Ende unten rechts.')
      + flow(fig(3, '1:g 2:g 3:g 4:g 5:g 6:g 7:g -:x 8:b', 'Fast fertig: Die 8 liegt rechts neben der Lücke', 34), fig(3, '1:g 2:g 3:g 4:g 5:g 6:g 7:g 8:g -:x', 'Fertig: 1 bis 8 in Reihe, Lücke unten rechts', 34))
      + schritte('Tippe auf einen Stein neben der Lücke. Er rutscht hinein.', 'Grüne Steine liegen schon richtig.', 'Schiebe weiter, bis alle grün sind.')
      + beispiel('Mehrere auf einmal', flow(fig(3, '4:b 7:b -:x', 'Steine 4 und 7, rechts die Lücke', 38), fig(3, '-:x 4:b 7:b', 'Beide Steine sind nach rechts gerutscht', 38)) + '<p>Tippst du auf die 4, rutscht die ganze Reihe. Das zählt als ein Zug.</p>')
      + beispiel('Fuchs-Trick', fig(3, '1:g 2:g 3:g - - - - - -', 'Zuerst die oberste Reihe lösen', 34) + '<p>Löse erst die oberste Reihe, dann die linke Spalte. Den Rest schiebst du im Kreis, bis er passt.</p>')
      + knoepfe(['👆', 'Tippen', 'Schiebt den Stein zur Lücke.'], ['🏆', 'Bestwert', 'Je weniger Züge, desto besser.']),
    regeln: '<h2>📖 Regeln</h2><ul><li>Schieben kannst du nur Steine, die mit der Lücke in einer Zeile oder Spalte liegen.</li><li>Liegen mehrere Steine dazwischen, rutschen alle mit. Auch das ist nur ein Zug.</li><li>Jedes Puzzle ist lösbar.</li><li>Am Computer gehen auch die Pfeiltasten.</li></ul>' + kasten('Diese Steine kannst du schieben', fig(3, '1 2:b 3 4:b -:o 5:b 6 7:b 8', 'Lücke in der Mitte, die Steine 2, 4, 5 und 7 daneben sind blau', 38) + '<p>Nur die blauen Steine liegen in einer Linie mit der Lücke.</p>')
  });
})();
