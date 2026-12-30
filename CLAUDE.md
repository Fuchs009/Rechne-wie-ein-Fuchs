# Projektnotizen für neue Chats

„Rechne wie ein Fuchs“: Rechenrätsel als PWA, live unter https://rechnen.fuchs-boule.de.
Aufbau, Tests und lokaler Start stehen in `README.md`.

## Zusammenarbeit
- Auf Deutsch antworten, einfach und Schritt für Schritt. Der Besitzer ist kein Entwickler und arbeitet meist am Android-Handy.
- Das Repository ist öffentlich: keine Passwörter, Schlüssel oder privaten Daten ablegen.

## Veröffentlichung
- GitHub Pages liefert `main`, Ordner `/`, aus. Jeder Push auf `main` geht sofort live, deshalb vorher fragen.
- Bei jeder Änderung an der App `VERSION` in `sw.js` und `APP_VERSION` in `app.js` gleich erhöhen, sonst bekommen installierte Apps kein Update.
- Neue Dateien, die offline gebraucht werden, in `ASSETS` in `sw.js` eintragen.
- `CNAME` nicht löschen. DNS liegt bei Febas: `rechnen` als CNAME auf `fuchs009.github.io`. „Enforce HTTPS“ ist an.
- Bei einer neuen Subdomain zuerst den DNS-Eintrag anlegen, dann die Adresse bei GitHub eintragen. Andersherum merkt sich GitHub bis zu 24 Stunden die alte Antwort.

## Aktueller Stand (Version 1.2.0, Dezember 2026)
- Kopfzeile: Titel, Info-Knopf (i), Fuchs. Der Info-Knopf öffnet `infoDialog` („So wird gespielt“) mit bebilderter Kurzanleitung und 3 Beispielen.
- Darunter in einer Zeile: links „Einstellungen“ (aufklappbar), rechts „Neues Spiel“. Dann Spielfeld und Tastatur.
- Unter der Tastatur in einer Zeile: links „Lösung anzeigen“, rechts Versuche.
- Unten in einer Zeile: links „Spielregeln & Beispiele“ (ausführlich), rechts „Update“ (Offline-Status, Version, Update prüfen). Beide aufklappbar, es ist immer nur eines offen. Danach „App installieren“ (nur im Browser), Impressum und Datenschutz.
- Aufklappen: Knopf mit `data-toggle="<id>"`; der Inhalt öffnet sich in voller Breite unter der Zeile.
- Updates: Bei jedem Öffnen wird automatisch gesucht. Wartet eine neue Version, fragt `updateDialog` mit Ja/Nein. Nach „Nein“ aktiviert der Browser sie meist von selbst, sobald die App ganz geschlossen war.
- Diesen Abschnitt bei jeder neuen Version mitpflegen.

## Entscheidungen
- Startseite kurz halten: Der Besitzer hat Untertitel, Kurzinfo neben „Einstellungen“, Hinweistext unter den Rechenarten und den Fußzeilen-Spruch bewusst entfernen lassen. Erklärungen gehören in den Info-Knopf.
- Schlicht: kein Framework, kein Build-Schritt, keine Abhängigkeiten, kein Tracking.
- Spielstand nur lokal (`localStorage`, Schlüssel `rechne-wie-ein-fuchs-v1`). Alte Spielstände müssen nach Updates lesbar bleiben.
- App-Icon: ganzer Fuchs mit +, −, ×, ÷ auf schwarzem Hintergrund (Wunsch des Besitzers).
- Rätsel vermeiden die Zahl 0 in der Rechnung, damit nichts Triviales wie 0÷7÷3=0 entsteht.
- Ändert sich, welche Daten gespeichert oder übertragen werden, auch den Datenschutztext in `index.html` anpassen. Neue Funktionen in der Kurzanleitung (`infoDialog`) und in den Spielregeln ergänzen; Beispiele dort mit `score` und `validate` aus `game.js` nachprüfen.

## Ideen
- Statistik der gelösten Rätsel (noch nicht gebaut).
