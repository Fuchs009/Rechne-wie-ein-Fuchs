# Rechne wie ein Fuchs

13 Zahlenspiele (Rechenrätsel, Gitterfuchs, Kopfrechnen und mehr) als installierbare, offlinefähige Web-App (PWA). Kein Build-Schritt, keine Abhängigkeiten.

| Datei | Inhalt |
| --- | --- |
| `index.html`, `style.css` | Seite, Kurzanleitung (Info-Knopf), Spielregeln, Impressum, Datenschutz |
| `game.js` | Spiellogik: Rätsel erzeugen, prüfen, Farbsignale |
| `app.js` | Oberfläche, Speichern, Ergebnis-Karte, Installation, Updates |
| `sudoku.js` | Logik für „Gitterfuchs“: Rätsel erzeugen, Schwierigkeit bestimmen, Tipps |
| `sudoku-app.js` | Oberfläche für „Gitterfuchs“, Spielstand, Ergebnis-Karte |
| `kopfrechnen.js`, `kopfrechnen-app.js` | Kopfrechnen: Aufgaben, Oberfläche, Bestwerte |
| `mehr-logik.js` | Logik der zehn weiteren Spiele: Rätsel erzeugen und prüfen |
| `mehr.js` | Gemeinsames Gerüst dafür: Einstellungen, Spielstand, Bestwerte, Tasten, Ergebnis-Karte |
| `mehr-spiele.js` | Die zehn Spiele selbst: Anzeige, Bedienung, bebilderte Anleitung, Regeln |
| `spiele.js` | Spiele-Auswahl und Wechsel zwischen den Spielen |
| `fuchsfenster.js`, `fuchsfenster.css`, `fuchs.webp` | Update-Fenster, „Was ist neu?“, Weiterleiten (in allen Fuchs-Apps gleich) |
| `neuigkeiten.js` | Änderungen je Version |
| `sw.js` | Offline-Betrieb und Updates |

## Neue Version veröffentlichen

1. `VERSION` in `sw.js` und `APP_VERSION` in `app.js` auf dieselbe neue Nummer setzen und oben in `neuigkeiten.js` eintragen, was neu ist. Sonst erhalten installierte Apps das Update nicht.
2. `node --test tests/*.test.js` ausführen, dazu `NODE_PATH=$(npm root -g) node tests/sudoku.browser.js <Ordner für Bilder>` und `… node tests/kopfrechnen.browser.js <Ordner für Bilder>` und `… node tests/mehr.browser.js <Ordner für Bilder>`.
3. „Aktueller Stand“ in `CLAUDE.md` anpassen (die Versionsnummer dort prüft der Test).
4. Auf `main` bringen (GitHub Pages, Ordner `/`). Damit ist die Version live.

## Lokal starten

`python3 -m http.server 8000` und dann <http://localhost:8000> öffnen.
