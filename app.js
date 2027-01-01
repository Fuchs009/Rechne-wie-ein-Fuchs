'use strict';
const APP_VERSION = '1.5.0'; // muss zu VERSION in sw.js passen
const STORAGE_KEY = 'rechne-wie-ein-fuchs-v1';
const SHARE_FILENAME = 'Rechne wie ein Fuchs.png';
const $ = id => document.getElementById(id);
const opInputs = [...document.querySelectorAll('#settings .choices input')];
const checkedOps = () => opInputs.filter(e => e.checked).map(e => e.value);

let state = {n: 9, mode: 'mixed', allowed: [...OPS], secret: '', guess: [], history: [], done: false, won: false, cursor: 0, finishedAt: 0};

// ---------- Speichern und Wiederherstellen ----------
function saveState() {
  const {history, ...rest} = state;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({...rest, history: history.map(h => h.g.join(''))})); } catch { /* z. B. privater Modus */ }
}
// Übernimmt nur vollständig gültige Daten; Farbsignale werden neu berechnet.
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!s || !Number.isInteger(s.n) || s.n < MIN_LENGTH || s.n > MAX_LENGTH) return false;
    const allowed = OPS.filter(op => s.allowed.includes(op));
    const modeOk = s.mode === 'mixed' || (Number(s.mode) >= 1 && Number(s.mode) <= maxOps(s.n));
    if (!allowed.length || !modeOk || s.secret.length !== s.n || validate(s.secret, allowed)) return false;
    if (!s.history.every(g => g.length === s.n && !validate(g, allowed))) return false;
    if (s.guess.length !== s.n || !s.guess.every(c => c === '' || (c.length === 1 && SYMBOLS.includes(c)))) return false;
    const history = s.history.map(g => ({g: [...g], m: score([...g], s.secret)}));
    const won = history.length > 0 && s.history.at(-1) === s.secret;
    state = {n: s.n, mode: String(s.mode), allowed, secret: s.secret, guess: s.guess, history, won, done: won || s.done === true,
      cursor: Math.min(s.n - 1, Math.max(0, Number(s.cursor) || 0)), finishedAt: Number(s.finishedAt) || 0};
    return true;
  } catch { return false; }
}

// ---------- Anzeige ----------
function say(text, type = '') { $('status').textContent = text; $('status').dataset.type = type; }
const attempts = count => count + (count === 1 ? ' Versuch' : ' Versuche');
const modeLabel = () => state.mode === 'mixed' ? 'Gemischt' : state.mode + ' Rechenzeichen';
const solutionText = () => [...state.secret].map(display).join('');

function setModes(len, preferred) {
  const sel = $('opCount');
  sel.replaceChildren(new Option('Gemischt', 'mixed'));
  for (let k = 1; k <= maxOps(len); k++) sel.add(new Option(k === 1 ? '1 Rechenzeichen' : k + ' Rechenzeichen', String(k)));
  sel.value = preferred === 'mixed' || Number(preferred) <= maxOps(len) ? preferred : 'mixed';
}
function syncSettings() {
  $('length').value = state.n;
  setModes(state.n, state.mode);
  opInputs.forEach(e => e.checked = state.allowed.includes(e.value));
}

function render() {
  const {n, allowed, history, guess, cursor, done, won} = state, board = $('board');
  board.style.setProperty('--n', n);
  board.dataset.long = String(n >= 11);
  board.dataset.extra = String(n > 12);
  document.querySelector('main').classList.toggle('wide', n > 12);

  const rows = history.map(h => ({chars: h.g, marks: h.m}));
  if (!done) rows.push({chars: guess, active: true});
  while (rows.length < 5) rows.push({chars: []});
  board.replaceChildren(...rows.map(row => {
    const el = document.createElement('div');
    el.className = 'row';
    for (let i = 0; i < n; i++) {
      const tile = document.createElement('div');
      tile.className = 'tile ' + (row.marks ? row.marks[i] : row.active ? 'current' + (i === cursor ? ' cursor' : '') : '');
      tile.textContent = display(row.chars[i] || '');
      if (row.active) tile.addEventListener('click', () => { state.cursor = i; render(); });
      if (row.marks) {
        tile.setAttribute('role', 'img');
        tile.setAttribute('aria-label', `${tile.textContent}: ${{g: 'richtige Position', y: 'falsche Position', r: 'kein weiterer Treffer'}[row.marks[i]]}`);
      }
      el.append(tile);
    }
    return el;
  }));

  $('count').textContent = history.length;
  $('keyboard').hidden = done;
  $('endActions').hidden = !done;
  $('share').hidden = !won || !canShareFiles;
  $('save').hidden = !won;
  $('reveal').hidden = done;
  const hints = keyHints(history);
  document.querySelectorAll('.keys button').forEach(b => {
    const c = b.dataset.key, hint = hints[c];
    b.disabled = OPS.includes(c) && !allowed.includes(c);
    b.classList.remove('g', 'y', 'r');
    if (hint) {
      b.classList.add(hint);
      b.setAttribute('aria-label', `${b.textContent}, ${{g: 'Position gefunden', y: 'kommt vor', r: 'kommt nicht vor'}[hint]}`);
    } else if (c.length === 1) b.removeAttribute('aria-label');
  });

  const view = $('boardScroll'), active = board.querySelector('.cursor');
  $('boardNote').hidden = view.scrollWidth <= view.clientWidth;
  if (active) {
    const a = active.getBoundingClientRect(), v = view.getBoundingClientRect();
    if (a.right > v.right) view.scrollLeft += a.right - v.right + 5;
    else if (a.left < v.left) view.scrollLeft -= v.left - a.left + 5;
  }
  saveState();
}

// Hält die aktuelle Zeile zwischen oberem Rand und Bildschirmtastatur sichtbar.
function revealRow() {
  const rows = $('board').children, row = rows[Math.max(0, state.history.length - (state.done ? 1 : 0))];
  const r = row.getBoundingClientRect(), bottom = $('status').parentElement.getBoundingClientRect().top;
  if (r.bottom > bottom - 6) scrollBy(0, r.bottom - bottom + 10);
  else if (r.top < 6) scrollBy(0, r.top - 10);
}

function celebrate(text = 'Rätsel gelöst') {
  const wrap = $('celebration'), badge = document.createElement('div'), note = document.createElement('small');
  badge.className = 'win-badge';
  note.textContent = text;
  badge.append('🦊 Fuchsstark!', note);
  const particles = Array.from({length: 34}, () => {
    const p = document.createElement('span');
    p.className = 'particle';
    p.textContent = ['🦊', '⭐', '✨', '🐾'][rand(0, 3)];
    p.style.cssText = `--dur:${2.2 + Math.random() * 1.7}s;--delay:${Math.random() * .55}s;--drift:${rand(-120, 120)}px;--spin:${rand(-270, 270)}deg;left:${rand(0, 95)}%;font-size:${rand(20, 38)}px`;
    return p;
  });
  wrap.replaceChildren(badge, ...particles);
  setTimeout(() => { if (badge.isConnected) wrap.replaceChildren(); }, 4600);
}

// ---------- Spielablauf ----------
function newGame(ask = true) {
  if (ask && !state.done && (state.history.length || state.guess.some(Boolean)) && !confirm('Aktuelles Spiel beenden und neu starten?')) {
    syncSettings();
    return;
  }
  const n = Number($('length').value);
  setModes(n, $('opCount').value);
  const mode = $('opCount').value, allowed = checkedOps();
  state = {n, mode, allowed, secret: generate(n, state.secret, mode, allowed), guess: Array(n).fill(''), history: [], done: false, won: false, cursor: 0, finishedAt: 0};
  say('');
  $('celebration').replaceChildren();
  render();
}

function submit() {
  const {guess, history, secret, n} = state;
  if (guess.some(c => !c)) { say(`Bitte fülle alle ${n} Felder.`, 'error'); return; }
  const problem = validate(guess.join(''), state.allowed);
  if (problem) { say(problem, 'error'); return; }
  history.push({g: [...guess], m: score(guess, secret)});
  if (guess.join('') === secret) {
    state.done = state.won = true;
    state.finishedAt = Date.now();
    say(`Geschafft! ${attempts(history.length)}.`, 'ok');
    celebrate();
  } else {
    state.guess = Array(n).fill('');
    state.cursor = 0;
    say('Weiter! Nutze die Farbsignale.');
  }
}

function press(c) {
  if (state.done) return;
  const {guess, n} = state;
  if (c === 'Enter') submit();
  else if (c === 'ArrowLeft') state.cursor = Math.max(0, state.cursor - 1);
  else if (c === 'ArrowRight') state.cursor = Math.min(n - 1, state.cursor + 1);
  else {
    if (c === 'Backspace') {
      if (!guess[state.cursor] && state.cursor > 0) state.cursor--;
      guess[state.cursor] = '';
    } else {
      if (OPS.includes(c) && !state.allowed.includes(c)) { say('Diese Rechenart ist nicht ausgewählt.', 'error'); return; }
      guess[state.cursor] = c;
      state.cursor = Math.min(n - 1, state.cursor + 1);
    }
    say('');
    if (guess.every(Boolean)) {
      const problem = validate(guess.join(''), state.allowed);
      say(problem || 'Gleichung stimmt – mit OK abschicken.', problem ? 'error' : 'ok');
    }
  }
  render();
  revealRow();
}

function addKey(parent, c, label, className = '', name = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.key = c;
  b.textContent = label;
  b.className = className;
  if (name) b.setAttribute('aria-label', name);
  // Maus-Klick nimmt keinen Fokus, sonst würde Enter danach diese Taste wiederholen.
  b.addEventListener('mousedown', e => e.preventDefault());
  b.addEventListener('click', () => press(c));
  parent.append(b);
}

// ---------- Ergebnis-Karte ----------
function settingsForCard() {
  return [
    ['Länge', String(state.n)],
    ['Rechenarten', state.allowed.map(display).join(' ')],
    ['Rechenzeichen', modeLabel()],
    ['Versuche', String(state.history.length)]
  ];
}
function roundedRect(ctx,x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke();}}
async function loadImage(src){return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src;});}
function cardText(ctx,str,x,y,size,color='#f5f7fb',weight=400,maxW=Infinity,align='left'){
  ctx.font=`${weight} ${size}px system-ui, sans-serif`;
  while(ctx.measureText(str).width>maxW&&size>12){size--;ctx.font=`${weight} ${size}px system-ui, sans-serif`;}
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(str,x,y);
  ctx.textAlign='left';
}
async function buildShareCardBlob(){
  // Capture the completed round before any asynchronous image work.
  const length=state.n, rows=state.history.map(h=>({g:[...h.g],m:[...h.m]})), settings=settingsForCard();
  const stamp=new Date(state.finishedAt||Date.now()).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'});
  const width=1080,pad=60,inner=width-2*pad, inset=24, gap=8, labelW=64;
  const tile=Math.min(84,Math.floor((inner-2*inset-labelW-gap*(length-1))/length));
  const gridW=length*tile+(length-1)*gap;
  const cardGap=14, cardW=(inner-2*inset-cardGap)/2,cardH=106;
  const settingsH=76+2*cardH+cardGap+inset;
  const topH=242,footerH=48,historyHead=80;
  const baseRowH=Math.max(66,tile+14);
  const baseHistoryH=historyHead+rows.length*baseRowH+inset;
  const baseGap=36,baseMargin=100;
  const baseH=2*baseMargin+topH+settingsH+baseHistoryH+footerH+3*baseGap;
  const totalH=Math.max(1920,baseH);
  const extra=totalH-baseH;
  // Distribute spare portrait space; keep the settings cards snug inside their panel.
  const sectionGap=baseGap+Math.floor(extra*.20);
  const margin=baseMargin+Math.floor(extra*.12);
  const historyH=totalH-2*margin-topH-settingsH-footerH-3*sectionGap;
  const rowH=(historyH-historyHead-inset)/rows.length;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=totalH;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Kein Bildspeicher verfügbar.');
  const text=(...a)=>cardText(ctx,...a);
  const bg=ctx.createLinearGradient(0,0,0,totalH);bg.addColorStop(0,'#10151d');bg.addColorStop(1,'#15202d');ctx.fillStyle=bg;ctx.fillRect(0,0,width,totalH);
  const fox=document.querySelector('.fox-sticker');
  let y=margin;
  text('Rechne wie ein Fuchs',pad,y+64,60,'#f5f7fb',750,inner-236);
  text(`Geschafft in ${rows.length} ${rows.length===1?'Versuch':'Versuchen'}`,pad,y+128,42,'#dfeaf8',650,inner-236);
  text(stamp,pad,y+180,28,'#9fb0c5',400,inner-236);
  if(fox){const img=fox.complete&&fox.naturalWidth?fox:await loadImage(fox.src);const scale=Math.min(210/img.naturalWidth,232/img.naturalHeight);const fw=img.naturalWidth*scale,fh=img.naturalHeight*scale;ctx.drawImage(img,width-pad-fw,y,fw,fh);}
  y+=topH+sectionGap;
  roundedRect(ctx,pad,y,inner,settingsH,24,'#1b2430','#364558');
  text('Einstellungen',pad+inset,y+46,34,'#dbe8f9',700);
  settings.forEach((item,i)=>{
    const x=pad+inset+(i%2)*(cardW+cardGap), sy=y+76+Math.floor(i/2)*(cardH+cardGap);
    roundedRect(ctx,x,sy,cardW,cardH,16,'#16202c','#34475c');
    text(item[0],x+18,sy+36,25,'#9fb0c5',500,cardW-36);
    text(item[1],x+18,sy+80,37,'#f5f7fb',700,cardW-36);
  });
  y+=settingsH+sectionGap;
  roundedRect(ctx,pad,y,inner,historyH,24,'#1b2430','#364558');
  text('Verlauf',pad+inset,y+46,34,'#dbe8f9',700);
  text('Deine gewerteten Eingaben',width-pad-inset,y+46,25,'#9fb0c5',400,inner-220,'right');
  const startX=pad+inset+labelW;
  rows.forEach((h,rowIndex)=>{
    const baseY=y+historyHead+rowIndex*rowH+(rowH-tile)/2;
    text(String(rowIndex+1)+'.',startX-14,baseY+tile/2+9,26,'#bac7d7',600,labelW-12,'right');
    for(let i=0;i<length;i++){
      const x=startX+i*(tile+gap),mark=h.m[i],ch=display(h.g[i]||'');
      const fill=mark==='g'?'#21864e':mark==='y'?'#a3740f':'#a63840';
      roundedRect(ctx,x,baseY,tile,tile,Math.min(10,tile/4),fill,null);
      ctx.fillStyle='#fff';ctx.font=`750 ${Math.floor(tile*.55)}px system-ui, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(ch,x+tile/2,baseY+tile/2+1);
    }
  });
  y+=historyH+sectionGap;
  text('Rechnen • Knobeln • Teilen • Erstellt mit „Rechne wie ein Fuchs“',width/2,y+32,27,'#9fb0c5',500,inner,'center');
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw Error('Bild konnte nicht erstellt werden.');return blob;
}

const canShareFiles = (() => {
  try { return navigator.canShare({files: [new File([''], 'test.png', {type: 'image/png'})]}); } catch { return false; }
})();
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
let creatingCard = false;
// Gemeinsam für alle Spiele
async function exportCard(share, {build, buttons, filename, tell}) {
  if (creatingCard) return;
  creatingCard = true;
  buttons.forEach(b => { b.disabled = true; });
  try {
    tell('Ergebnis-Karte wird erstellt …');
    const blob = await build();
    if (share) {
      try {
        await navigator.share({files: [new File([blob], filename, {type: 'image/png'})], title: 'Rechne wie ein Fuchs'});
        tell('Ergebnis-Karte geteilt.', 'ok');
        return;
      } catch (err) {
        if (err.name === 'AbortError') { tell('Teilen abgebrochen.'); return; }
        console.warn('Teilen nicht möglich, stattdessen Download:', err);
      }
    }
    downloadBlob(blob, filename);
    tell('Bild gespeichert.', 'ok');
  } catch (err) {
    console.error(err);
    tell('Die Ergebnis-Karte konnte nicht erstellt werden. Bitte versuche es erneut.', 'error');
  } finally {
    creatingCard = false;
    buttons.forEach(b => { b.disabled = false; });
  }
}
function exportRound(share) {
  if (!state.won) return;
  const round = state;
  exportCard(share, {build: buildShareCardBlob, buttons: [$('share'), $('save')], filename: SHARE_FILENAME, tell: (text, type) => { if (state === round) say(text, type); }});
}

// ---------- Bedienung ----------
for (const c of '1234567890') addKey($('digits'), c, c);
for (const c of '+-*/=') addKey($('ops'), c, display(c));
addKey($('ops'), 'Backspace', '⌫', 'action', 'Zeichen löschen');
addKey($('ops'), 'Enter', 'OK', 'action primary');
$('new').onclick = () => newGame();
$('again').onclick = () => { newGame(false); revealRow(); };
$('length').onchange = $('opCount').onchange = () => newGame();
opInputs.forEach(el => el.addEventListener('change', () => {
  if (!checkedOps().length) { el.checked = true; say('Bitte mindestens eine Rechenart auswählen.', 'error'); return; }
  newGame();
}));
$('reveal').onclick = () => {
  if (!confirm('Möchtest du die Lösung wirklich sehen?')) return;
  state.done = true;
  say('Lösung: ' + solutionText());
  render();
};
$('share').onclick = () => exportRound(true);
$('save').onclick = () => exportRound(false);
document.addEventListener('keydown', e => {
  if (document.querySelector('main').dataset.play !== 'rechnen' || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') || e.target.closest('select,input,summary,a')) return;
  if (e.key === 'Enter' && e.target.closest('button')) return;
  const c = {'×': '*', '÷': '/', ':': '/', '−': '-', x: '*', X: '*'}[e.key] || e.key;
  if (!(c.length === 1 && SYMBOLS.includes(c)) && !['Enter', 'Backspace', 'ArrowLeft', 'ArrowRight'].includes(c)) return;
  e.preventDefault();
  if (e.target.closest('button')) e.target.blur();
  press(c);
});
addEventListener('spiel', e => { if (e.detail === 'rechnen') render(); }); // Wechsel der Spiele, siehe spiele.js
// Auf-/Zuklappen; von zwei Knöpfen in derselben Zeile ist immer nur ein Bereich offen.
document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => {
  const open = b.getAttribute('aria-expanded') !== 'true';
  b.parentElement.querySelectorAll('[data-toggle]').forEach(other => {
    const show = open && other === b;
    other.setAttribute('aria-expanded', String(show));
    $(other.dataset.toggle).hidden = !show;
  });
});
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const d = $(b.dataset.open); d.showModal(); d.scrollTop = 0; });
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());

// ---------- Installation ----------
let installPrompt = null;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
$('installBtn').hidden = installed;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
addEventListener('appinstalled', () => { $('installBtn').hidden = true; });
$('installBtn').onclick = async () => {
  if (!installPrompt) { $('installDialog').showModal(); return; }
  const prompt = installPrompt;
  installPrompt = null;
  await prompt.prompt();
};

// ---------- Offline und Updates ----------
let registration = null, installRequested = false, lastCheck = Date.now();
$('appVersion').textContent = APP_VERSION;
const updateText = text => { $('updateStatus').textContent = text; };
function offlineText(text, ready) {
  $('offlineStatus').classList.toggle('ready', ready);
  $('offlineStatus').lastElementChild.textContent = text;
}
const updateWaiting = () => Boolean(registration && registration.waiting && navigator.serviceWorker.controller);
// Update-Fenster des Fuchses und „Weiterleiten“ (fuchsfenster.js): Das Update-Fenster wartet, bis kein anderes Fenster offen ist.
FuchsFenster.start({
  version: APP_VERSION, prefix: 'rechne-wie-ein-fuchs-', url: 'https://rechnen.fuchs-boule.de/', betreff: 'Rechne wie ein Fuchs',
  text: 'Kennst du schon „Rechne wie ein Fuchs“? 🦊 13 Zahlenspiele in einer App: Rechenrätsel, Sudoku, 2048 und viele mehr! Die App ist kostenlos und klappt auch ohne Internet:',
  sicher: 'Deine Spiele, Bestwerte und Einstellungen bleiben erhalten.',
  wartet: updateWaiting,
  installieren() { installRequested = true; updateText('Update wird installiert …'); registration.waiting.postMessage({type: 'SKIP_WAITING'}); }
});
$('newsBtn').onclick = FuchsFenster.neuigkeiten;
$('forwardBtn').onclick = FuchsFenster.teilen;
function showWaiting() {
  const waiting = updateWaiting();
  $('updateTitle').textContent = waiting ? 'Update verfügbar' : 'Update';
  $('updateTitle').parentElement.classList.toggle('available', waiting);
  $('updateBtn').textContent = waiting ? 'Update installieren' : 'Update prüfen';
  if (waiting) { updateText('Ein Update ist verfügbar.'); FuchsFenster.angebot(); }
  return waiting;
}
function watchInstalling() {
  const worker = registration.installing;
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed') showWaiting();
    if (worker.state === 'redundant' && !installRequested) updateText('Update konnte nicht geladen werden. Bitte später erneut prüfen.');
  });
}
async function checkOrInstallUpdate() {
  if (!registration) return;
  if (updateWaiting()) { FuchsFenster.angebot(true); return; }
  if (!navigator.onLine) { updateText('Für die Update-Prüfung brauchst du kurz eine Internetverbindung.'); return; }
  $('updateBtn').disabled = true;
  updateText('Suche nach neuer Version …');
  try {
    lastCheck = Date.now();
    await registration.update();
    if (registration.installing) updateText('Update wird geladen …');
    else if (!showWaiting()) updateText('Du verwendest die aktuelle Version.');
  } catch { updateText('Update-Prüfung nicht möglich. Bitte später erneut versuchen.'); }
  finally { $('updateBtn').disabled = false; }
}
$('updateBtn').onclick = checkOrInstallUpdate;

async function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) throw Error('Service Worker nicht unterstützt');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (installRequested) location.reload(); });
  registration = await navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'});
  showWaiting();
  watchInstalling();
  registration.addEventListener('updatefound', watchInstalling);
  if (navigator.onLine) registration.update().catch(() => {}); // bei jedem Öffnen prüfen
  // Installierte Apps bleiben oft lange offen: beim Zurückkehren stündlich prüfen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !navigator.onLine || Date.now() - lastCheck < 3600000) return;
    lastCheck = Date.now();
    registration.update().catch(() => {});
  });
  await navigator.serviceWorker.ready;
  offlineText('Offline bereit', true);
}
setupServiceWorker().catch(() => { offlineText('Offline nicht verfügbar', false); $('updateBtn').hidden = true; });

// ---------- Start ----------
if (loadState()) {
  syncSettings();
  if (state.won) say(`Geschafft! ${attempts(state.history.length)}.`, 'ok');
  else if (state.done) say('Lösung: ' + solutionText());
  else if (state.history.length || state.guess.some(Boolean)) say('Willkommen zurück! Dein Rätsel wartet.');
  render();
} else {
  syncSettings();
  newGame(false);
}
