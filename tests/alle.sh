#!/bin/bash
# Startet alle Tests gleichzeitig (etwa eine halbe Minute). Aufruf: bash tests/alle.sh <leerer Ordner für Bilder>
# Der Update-Test spielt das Update von der Live-Version (origin/main) auf den aktuellen Stand durch.
cd "$(dirname "$0")/.." || exit 1
B=${1:?Bitte einen Ordner für Bilder außerhalb des Projekts angeben}; mkdir -p "$B"
export NODE_PATH=${NODE_PATH:-$(npm root -g)}
git fetch -q origin main
declare -A P
timeout 150 node --test tests/*.test.js >"$B/logik.log" 2>&1 & P[logik]=$!
for t in sudoku kopfrechnen mehr; do timeout 150 node "tests/$t.browser.js" "$B" >"$B/$t.log" 2>&1 & P[$t]=$!; done
timeout 150 node tests/update.browser.js "$B" origin/main >"$B/update.log" 2>&1 & P[update]=$!
fehler=0
for t in "${!P[@]}"; do if wait "${P[$t]}"; then echo "OK      $t"; else echo "FEHLER  $t (siehe $B/$t.log)"; fehler=1; fi; done
exit $fehler
