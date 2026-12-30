# Rechne wie ein Fuchs

Rechenrätsel als installierbare, offlinefähige Web-App (PWA). Kein Build-Schritt, keine Abhängigkeiten.

| Datei | Inhalt |
| --- | --- |
| `index.html`, `style.css` | Seite, Kurzanleitung (Info-Knopf), Spielregeln, Impressum, Datenschutz |
| `game.js` | Spiellogik: Rätsel erzeugen, prüfen, Farbsignale |
| `app.js` | Oberfläche, Speichern, Ergebnis-Karte, Installation, Updates |
| `sw.js` | Offline-Betrieb und Updates |

## Neue Version veröffentlichen

1. `VERSION` in `sw.js` und `APP_VERSION` in `app.js` auf dieselbe neue Nummer setzen. Sonst erhalten installierte Apps das Update nicht.
2. `node --test tests/*.test.js` ausführen.
3. „Aktueller Stand“ in `CLAUDE.md` anpassen (die Versionsnummer dort prüft der Test).
4. Auf `main` bringen (GitHub Pages, Ordner `/`). Damit ist die Version live.

## Lokal starten

`python3 -m http.server 8000` und dann <http://localhost:8000> öffnen.
