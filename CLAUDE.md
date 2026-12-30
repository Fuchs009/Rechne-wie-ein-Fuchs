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

## Entscheidungen
- Schlicht: kein Framework, kein Build-Schritt, keine Abhängigkeiten, kein Tracking.
- Spielstand nur lokal (`localStorage`, Schlüssel `rechne-wie-ein-fuchs-v1`). Alte Spielstände müssen nach Updates lesbar bleiben.
- App-Icon: ganzer Fuchs mit +, −, ×, ÷ auf schwarzem Hintergrund (Wunsch des Besitzers).
- Rätsel vermeiden die Zahl 0 in der Rechnung, damit nichts Triviales wie 0÷7÷3=0 entsteht.
- Ändert sich, welche Daten gespeichert oder übertragen werden, auch den Datenschutztext in `index.html` anpassen. Neue Funktionen in den Spielregeln ergänzen.

## Ideen
- Statistik der gelösten Rätsel (noch nicht gebaut).
