# Projektnotizen für neue Chats

„Rechne wie ein Fuchs“: Rechenrätsel als PWA, live unter https://rechnen.fuchs-boule.de.
Aufbau, Tests und lokaler Start stehen in `README.md`.

## Zusammenarbeit
- Auf Deutsch antworten, einfach und Schritt für Schritt. Der Besitzer ist kein Entwickler und arbeitet meist am Android-Handy.
- Das Repository ist öffentlich: keine Passwörter, Schlüssel oder privaten Daten ablegen.

## Ablauf bei einer Änderung
1. Auf einem eigenen Branch arbeiten, vorher den neuesten Stand von `main` holen.
2. Betroffene Texte mit ändern: Kurzanleitung (`infoDialog`), Spielregeln (`rulesPanel`), bei Bedarf Datenschutz, „App installieren“ und „Aktueller Stand“ hier.
3. Versionsnummer in `sw.js`, `app.js` und unten bei „Aktueller Stand“ erhöhen, oben in `neuigkeiten.js` eintragen, was neu ist (nach dem Gleichheitszeichen reines JSON, Aufbau nie ändern: die alte Version liest es vor dem Update). Dann `node --test tests/*.test.js`, `NODE_PATH=$(npm root -g) node tests/sudoku.browser.js <Ordner für Bilder>`, ebenso `tests/kopfrechnen.browser.js`, und `NODE_PATH=$(npm root -g) node tests/update.browser.js <Ordner für Bilder> origin/main`.
4. Im Browser prüfen: Breiten 320, 400 und 1000 px, alles Aufklappbare und alle Fenster. Bei Änderungen an `sw.js` oder den Updates ein echtes Update von einer Version auf die nächste durchspielen (Jetzt aktualisieren, Später, offline).
5. Dem Besitzer Bilder zeigen und fragen, ob es live gehen soll. Erst danach auf `main` pushen.
6. Prüfen, dass https://rechnen.fuchs-boule.de die neue Version ausliefert, und einfach erklären, wie das Update aufs Handy kommt. Danach auch die Übersicht `Fuchs_Apps_Uebersicht.txt` (alle fünf Apps, ohne Schlüssel und PIN) erneuern und mitschicken: Versionen, Offenes, was zu tun ist. Alle Textdateien müssen auch nach einem Jahr ohne Vorwissen reichen (Wunsch des Eigentümers, 31.12.2026).

## Veröffentlichung
- GitHub Pages liefert `main`, Ordner `/`, aus. Jeder Push auf `main` geht sofort live, deshalb vorher fragen.
- Bei jeder Änderung an der App `VERSION` in `sw.js` und `APP_VERSION` in `app.js` gleich erhöhen, sonst bekommen installierte Apps kein Update.
- Neue Dateien, die offline gebraucht werden, in `ASSETS` in `sw.js` eintragen.
- `CNAME` nicht löschen. DNS liegt bei Febas: `rechnen` als CNAME auf `fuchs009.github.io`. „Enforce HTTPS“ ist an.
- Bei einer neuen Subdomain zuerst den DNS-Eintrag anlegen, dann die Adresse bei GitHub eintragen. Andersherum merkt sich GitHub bis zu 24 Stunden die alte Antwort.

## Aktueller Stand (Version 1.4.0, Januar 2027)
- Drei Spiele in einer App: In der Kopfzeile rechts neben dem Titel wechseln Knöpfe zwischen „Rechenrätsel“, „Sudoku“ und „Kopfrechnen“. Was nur zu einem Spiel gehört, steht in `index.html` in Blöcken mit `data-game`; `spiele.js` blendet sie um und meldet den Wechsel als Ereignis `spiel`. Update, Fußzeile und die Regeln 7 und 8 gelten für alle.
- Kopfrechnen (`kopfrechnen.js`, `kopfrechnen-app.js`): 30, 60 oder 120 Sekunden, drei Stufen, wählbare Rechenarten, kein OK nötig. Gespeichert werden nur Einstellungen und Bestwerte, nicht die laufende Runde. Kurzanleitung `kopfInfo`.
- Sudoku: 4×4, 6×6, 9×9, Diagonal 9×9. Die Stufe richtet sich nach den nötigen Denkschritten (`solve` in `sudoku.js`), jedes Rätsel ist ohne Raten lösbar. Schwer und Fuchs-Profi nur bei 9×9. Notizen, Zurück, Tipp, Fehler und Zeit abschaltbar. Eigene Kurzanleitung `sudokuInfo`, eigene Regeln, eigene Ergebnis-Karte.
- Kopfzeile: links Titel in zwei Zeilen, darunter Info-Knopf (i), in der Mitte die Spiel-Knöpfe, rechts der Fuchs. Der Info-Knopf öffnet `infoDialog` („So wird gespielt“) mit bebilderter Kurzanleitung und 3 Beispielen.
- Darunter in einer Zeile: links „Einstellungen“ (aufklappbar), rechts „Neues Spiel“. Dann Spielfeld und Tastatur.
- Unter der Tastatur in einer Zeile: links „Lösung anzeigen“, rechts Versuche.
- Unten in einer Zeile: links „Spielregeln & Beispiele“ (ausführlich), rechts „Update“ (Offline-Status, Version, Update prüfen). Beide aufklappbar, es ist immer nur eines offen. Danach „App installieren“ (nur im Browser), Impressum, Datenschutz und „Weiterleiten“. Bei „Update“ steht auch „Was ist neu?“.
- Aufklappen: Knopf mit `data-toggle="<id>"`; der Inhalt öffnet sich in voller Breite unter der Zeile.
- Updates: Bei jedem Öffnen wird automatisch gesucht. Wartet eine neue Version, zeigt `fuchsfenster.js` das große Fenster mit „Jetzt aktualisieren“ und „Später“. Kam jemand ohne dieses Fenster auf die neue Version, erscheint danach einmal „Update fertig!“ (`sw.js` merkt sich die alte Version unter `vorher`). Nach „Später“ aktiviert der Browser sie meist von selbst, sobald die App ganz geschlossen war.
- Diesen Abschnitt bei jeder neuen Version mitpflegen.

## Entscheidungen
- Gemeinsam in allen Fuchs-Apps (Wunsch des Eigentümers, 31.12.2026): großes Update-Fenster, unten Impressum, Datenschutz und rechts daneben „Weiterleiten“ (WhatsApp, E-Mail; nur Text und Link, nie Daten).
  `fuchsfenster.js`, `fuchsfenster.css` und `fuchs.webp` sind in Rechne wie ein Fuchs, Mein Gehalt, Freischaltwerkzeug und Boule Arena (`src/`) dieselben Dateien, die Spielanalyse hat eine eigene Fassung in `pwa.js` und `zentrale.js`. Änderungen überall übernehmen.
  Das Impressum ist in allen fünf Apps wortgleich, der Datenschutz je App angepasst.
- Startseite kurz halten: Der Besitzer hat Untertitel, Kurzinfo neben „Einstellungen“, Hinweistext unter den Rechenarten und den Fußzeilen-Spruch bewusst entfernen lassen. Erklärungen gehören in den Info-Knopf.
- Schlicht: kein Framework, kein Build-Schritt, keine Abhängigkeiten, kein Tracking.
- Spielstand nur lokal (`localStorage`, Schlüssel `rechne-wie-ein-fuchs-v1`, Sudoku `rechne-wie-ein-fuchs-sudoku-v1`, Kopfrechnen `rechne-wie-ein-fuchs-kopfrechnen-v1`, zuletzt gewähltes Spiel `rechne-wie-ein-fuchs-spiel`). Alte Spielstände müssen nach Updates lesbar bleiben.
- App-Icon: ganzer Fuchs mit +, −, ×, ÷ auf schwarzem Hintergrund (Wunsch des Besitzers).
- Rätsel vermeiden die Zahl 0 in der Rechnung, damit nichts Triviales wie 0÷7÷3=0 entsteht.
- Ändert sich, welche Daten gespeichert oder übertragen werden, auch den Datenschutztext in `index.html` anpassen. Neue Funktionen in der Kurzanleitung (`infoDialog`) und in den Spielregeln ergänzen; Beispiele dort mit `score` und `validate` aus `game.js` nachprüfen.

## Ideen
- Weitere Spiele, dem Besitzer schon vorgeschlagen: 2048 und Zahlen-Ziel.
- Statistik der gelösten Rätsel, Bestzeiten und ein tägliches Rätsel (noch nicht gebaut).
