'use strict';
// Wechsel zwischen den Spielen. Blöcke mit data-game gehören zu einem Spiel; jedes Spiel hört auf das Ereignis „spiel“.
(() => {
  const KEY = 'rechne-wie-ein-fuchs-spiel', buttons = [...document.querySelectorAll('[data-play]')];
  function show(name) {
    document.querySelector('main').dataset.play = name;
    document.querySelectorAll('[data-game]').forEach(el => { el.hidden = el.dataset.game !== name; });
    buttons.forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.play === name));
      if (b.dataset.play === name) $('infoButton').dataset.open = b.dataset.info;
    });
    $('celebration').replaceChildren();
    try { localStorage.setItem(KEY, name); } catch { /* z. B. privater Modus */ }
    dispatchEvent(new CustomEvent('spiel', {detail: name}));
  }
  buttons.forEach(b => b.onclick = () => { if (b.getAttribute('aria-pressed') !== 'true') show(b.dataset.play); });
  let first = null;
  try { first = localStorage.getItem(KEY); } catch { /* z. B. privater Modus */ }
  show(buttons.some(b => b.dataset.play === first) ? first : 'rechnen');
})();
