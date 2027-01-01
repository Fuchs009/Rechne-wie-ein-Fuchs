'use strict';
// Spiele-Auswahl und Wechsel. Blöcke mit data-game gehören zu einem Spiel, data-game="mehr" gilt für alle Spiele aus mehr-spiele.js.
// Jedes Spiel hört auf das Ereignis „spiel“.
(() => {
  const KEY = 'rechne-wie-ein-fuchs-spiel', dialog = $('gamesDialog'), buttons = [...document.querySelectorAll('[data-play]')].filter(b => b !== document.querySelector('main'));
  function show(name) {
    const block = Object.hasOwn(MehrSpiele.games, name) ? 'mehr' : name;
    document.querySelector('main').dataset.play = name;
    document.querySelectorAll('[data-game]').forEach(el => { el.hidden = el.dataset.game !== block; });
    buttons.forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.play === name));
      if (b.dataset.play === name) { $('infoButton').dataset.open = b.dataset.info || 'mInfo'; $('gameName').textContent = b.querySelector('b').textContent; }
    });
    $('celebration').replaceChildren();
    try { localStorage.setItem(KEY, name); } catch { /* z. B. privater Modus */ }
    dispatchEvent(new CustomEvent('spiel', {detail: name}));
  }
  buttons.forEach(b => b.onclick = () => { dialog.close(); if (b.getAttribute('aria-pressed') !== 'true') { show(b.dataset.play); scrollTo(0, 0); } });
  let first = null;
  try { first = localStorage.getItem(KEY); } catch { /* z. B. privater Modus */ }
  show(buttons.some(b => b.dataset.play === first) ? first : 'rechnen');
})();
