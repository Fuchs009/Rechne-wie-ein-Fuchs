# Projektnotizen für neue Chats

„Rechne wie ein Fuchs“: 13 Zahlenspiele in einer PWA, live unter https://rechnen.fuchs-boule.de.
Aufbau, Tests und lokaler Start stehen in `README.md`.

## Kurz für den Einstieg (auch nach langer Pause)
- **Was es ist:** Hobbyprojekt des Besitzers, kostenlos, ohne Werbung, läuft offline auf dem Handy. Anfangs nur das Rechenrätsel, seit 01.01.2027 mit Spiele-Auswahl.
- **Was am 01.01.2027 besprochen und gebaut wurde:** zuerst Sudoku (1.4.0), dann Kopfrechnen auf Zeit (1.4.0), dann die zehn weiteren Spiele und der eine Knopf „Spiele“ (1.5.0). Der Titel steht auf Wunsch des Besitzers in zwei Zeilen.
- **Was offen ist:** nichts Zugesagtes. Getestet wurde nur im Browser mit nachgestellten Handygrößen; eine Rückmeldung vom echten Handy steht noch aus. Danach zuerst fragen. Wünsche für später stehen unter „Ideen“.
- **Was dem Besitzer wichtig ist:** Jedes Spiel behält denselben Aufbau (siehe „Aktueller Stand“) und hat einen eigenen Info-Knopf mit Zeichnungen, Beispielen und Symbolen. Alles Besprochene wird hier festgehalten, damit ein neuer Chat ohne Vorwissen weitermachen kann.

## Zusammenarbeit
- Auf Deutsch antworten, einfach und Schritt für Schritt. Der Besitzer ist kein Entwickler und arbeitet meist am Android-Handy.
- Das Repository ist öffentlich: keine Passwörter, Schlüssel oder privaten Daten ablegen.

## Ablauf bei einer Änderung
1. Auf einem eigenen Branch arbeiten, vorher den neuesten Stand von `main` holen.
2. Betroffene Texte mit ändern: Kurzanleitung (`infoDialog`), Spielregeln (`rulesPanel`), bei Bedarf Datenschutz, „App installieren“ und „Aktueller Stand“ hier.
3. Versionsnummer in `sw.js`, `app.js` und unten bei „Aktueller Stand“ erhöhen, oben in `neuigkeiten.js` eintragen, was neu ist (nach dem Gleichheitszeichen reines JSON, Aufbau nie ändern: die alte Version liest es vor dem Update). Dann `node --test tests/*.test.js`, `NODE_PATH=$(npm root -g) node tests/sudoku.browser.js <Ordner für Bilder>`, ebenso `tests/kopfrechnen.browser.js` und `tests/mehr.browser.js` (alle gleichzeitig startbar, zusammen etwa eine halbe Minute), und `NODE_PATH=$(npm root -g) node tests/update.browser.js <Ordner für Bilder> origin/main`.
4. Im Browser prüfen: Breiten 320, 400 und 1000 px, alles Aufklappbare und alle Fenster. Bei Änderungen an `sw.js` oder den Updates ein echtes Update von einer Version auf die nächste durchspielen (Jetzt aktualisieren, Später, offline).
5. Dem Besitzer Bilder zeigen und fragen, ob es live gehen soll. Erst danach auf `main` pushen.
6. Prüfen, dass https://rechnen.fuchs-boule.de die neue Version ausliefert, und einfach erklären, wie das Update aufs Handy kommt. Danach auch die Übersicht `Fuchs_Apps_Uebersicht.txt` (alle fünf Apps, ohne Schlüssel und PIN) erneuern und mitschicken: Versionen, Offenes, was zu tun ist. Sie liegt nicht im Repository: neu schreiben und die Versionen auf den Seiten ablesen (`rechnen`, `gehalt`, `spielanalyse`, `arena`, `freischaltung` unter fuchs-boule.de; `neuigkeiten.js` oder `APP_VERSION` in der Seite). Alle Textdateien müssen auch nach einem Jahr ohne Vorwissen reichen (Wunsch des Eigentümers, 31.12.2026).

## Veröffentlichung
- GitHub Pages liefert `main`, Ordner `/`, aus. Jeder Push auf `main` geht sofort live, deshalb vorher fragen.
- Bei jeder Änderung an der App `VERSION` in `sw.js` und `APP_VERSION` in `app.js` gleich erhöhen, sonst bekommen installierte Apps kein Update.
- Neue Dateien, die offline gebraucht werden, in `ASSETS` in `sw.js` eintragen.
- `CNAME` nicht löschen. DNS liegt bei Febas: `rechnen` als CNAME auf `fuchs009.github.io`. „Enforce HTTPS“ ist an.
- Bei einer neuen Subdomain zuerst den DNS-Eintrag anlegen, dann die Adresse bei GitHub eintragen. Andersherum merkt sich GitHub bis zu 24 Stunden die alte Antwort.

## Aktueller Stand (Version 1.5.2, Januar 2027)
- 13 Spiele in einer App: Der Knopf „Spiele“ in der Kopfzeile zeigt das laufende Spiel und öffnet die Auswahl `gamesDialog` mit Kacheln (`data-play`). Was nur zu einem Spiel gehört, steht in `index.html` in Blöcken mit `data-game`; `spiele.js` blendet sie um und meldet den Wechsel als Ereignis `spiel`. Update, Fußzeile und die Regeln zu Update und Weiterleiten gelten für alle.
- Eigene Blöcke haben Rechenrätsel (`rechnen`), Gitterfuchs (`sudoku`) und Kopfrechnen (`kopf`). Die zehn weiteren teilen sich den Block `mehr`: Doppelfuchs (`z2048`), Zahlen-Ziel (`ziel`), Rahmenfuchs (`rechensudoku`), Summenfuchs (`kakuro`), Minenfuchs (`minen`), Zahlenbild (`bild`), Zahlenschloss (`schloss`), Zahlenreihe (`reihe`), Fuchspaare (`memory`), Schiebepuzzle (`schieben`).
- Aufbau jedes Spiels: Einstellungen | Neues Spiel, Spielfeld, Statuszeile, Tasten, Lösung anzeigen | Zähler, Spielregeln | Update. Diese Reihenfolge beibehalten (Wunsch des Besitzers).
- Neues Spiel hinzufügen: Logik in `mehr-logik.js`, `add('<id>', {…})` in `mehr-spiele.js` (Felder oben in `mehr.js` erklärt; `info` mit mindestens zwei Zeichnungen über `fig`, `regeln`), Kachel im `gamesDialog`, Tests in `mehr.test.js` und `mehr.browser.js`. Im Spielstand `s` sind `done`, `moved` und `endAt` für das Gerüst reserviert.
- Alle erzeugten Rätsel sind lösbar: Rechen-Sudoku und Kakuro eindeutig (Kakuro notfalls mit vorgegebenen Zahlen), Zahlenbild und Minenfuchs ohne Raten, Schiebepuzzle nach Paritätsprüfung. Neue Bilder in `BILDER` prüft der Test.
- Kopfrechnen (`kopfrechnen.js`, `kopfrechnen-app.js`): 30, 60 oder 120 Sekunden, drei Stufen, wählbare Rechenarten, kein OK nötig. Gespeichert werden nur Einstellungen und Bestwerte, nicht die laufende Runde. Kurzanleitung `kopfInfo`.
- Doppelfuchs: Ziele 128 bis 1024. Höher absichtlich nicht, damit die Zahl 2048 (bekannter Spielname) nirgends vorkommt (Wunsch des Besitzers).
- Gitterfuchs: 4×4, 6×6, 9×9, Diagonal 9×9. Die Stufe richtet sich nach den nötigen Denkschritten (`solve` in `sudoku.js`), jedes Rätsel ist ohne Raten lösbar. Schwer und Fuchs-Profi nur bei 9×9. Notizen, Zurück, Tipp, Fehler und Zeit abschaltbar. Eigene Kurzanleitung `sudokuInfo`, eigene Regeln, eigene Ergebnis-Karte.
- Kopfzeile: links Titel in zwei Zeilen, darunter Info-Knopf (i), in der Mitte der Knopf „Spiele“, rechts der Fuchs. Der Info-Knopf öffnet die Anleitung des laufenden Spiels, beim Rechenrätsel `infoDialog` („So wird gespielt“) mit bebilderter Kurzanleitung und 3 Beispielen.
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
- Namen (Wunsch des Besitzers, 01.01.2027): Geschützte oder heikle Spielnamen nicht verwenden, lieber eigene mit „Fuchs“. Umbenannt in 1.5.1: Sudoku → Gitterfuchs, Rechen-Sudoku → Rahmenfuchs, Kakuro → Summenfuchs, 2048 → Doppelfuchs, Rechen-Memory → Fuchspaare („Memory“ ist eine Marke von Ravensburger). Die alten Namen dürfen nirgends in der App stehen, auch nicht beschreibend, in Impressum, Datenschutz oder Neuigkeiten (ausdrücklicher Wunsch); `mehr.browser.js` prüft das (`namen`). Die internen Kürzel und Speicherschlüssel heißen weiter wie früher, damit Spielstände erhalten bleiben: nicht umbenennen. Geprüft wurde nur per Websuche, nicht in den Markenregistern (DPMA, EUIPO) und ohne Anwalt.
- Schlicht: kein Framework, kein Build-Schritt, keine Abhängigkeiten, kein Tracking.
- Spielstand nur lokal (`localStorage`, Schlüssel `rechne-wie-ein-fuchs-v1`, Sudoku `rechne-wie-ein-fuchs-sudoku-v1`, Kopfrechnen `rechne-wie-ein-fuchs-kopfrechnen-v1`, die weiteren Spiele `rechne-wie-ein-fuchs-<id>-v1`, zuletzt gewähltes Spiel `rechne-wie-ein-fuchs-spiel`). Alte Spielstände müssen nach Updates lesbar bleiben.
- App-Icon: ganzer Fuchs mit +, −, ×, ÷ auf schwarzem Hintergrund (Wunsch des Besitzers).
- Rätsel vermeiden die Zahl 0 in der Rechnung, damit nichts Triviales wie 0÷7÷3=0 entsteht.
- Ändert sich, welche Daten gespeichert oder übertragen werden, auch den Datenschutztext in `index.html` anpassen. Neue Funktionen in der Kurzanleitung (`infoDialog`) und in den Spielregeln ergänzen; Beispiele dort mit `score` und `validate` aus `game.js` nachprüfen.

## Ideen
- Alle bis 01.01.2027 vorgeschlagenen Spiele sind gebaut. Neue Vorschläge erst machen, wenn der Besitzer fragt.
- Statistik der gelösten Rätsel, Bestzeiten und ein tägliches Rätsel (noch nicht gebaut).
