# Stufe 9: Umsetzungsreife von `docs/designs/group-riding.md`, Zeilen 488–1166

Drei Reviewer haben geprüft, alle drei sind abgeschlossen:

- **egm-implementation-readiness:** Standard für Umsetzungsreife.
- **egm-codebase-details:** Standard für Umsetzungsreife, abgeglichen mit dem echten Code.
- **egm-style:** Sprache und Formulierungen.

**Ergebnis: nicht umsetzungsreif.** M1 und M3 kommen in der aktuellen Form nicht auf grün. M5 und M6d brauchen vorher Designentscheidungen. M7 bis M9 lassen gemeinsame Formate offen.

## 🔴 Blocker

### IR-1: M1-Tests prüfen Texte, die es nicht gibt

- **Quelle:** codebase-details.
- **Plan:** Zeilen 568–569 und 576.
- **Code heute:** `#bt` zeigt „Reconnect“. `#ds-trainer` zeigt „Power only: no gears or hills“. Der Chip zeigt „Bike: power only“ (`index.html:1624-1626`).
- **Ursache:** Der Plan hat die Texte aus der veralteten `README.md:13` übernommen.
- **Folge:** Die Deploy-Sperre in M1 schlägt gegen unveränderten Code fehl.

### IR-2: Das `offline`-Projekt sperrt das CDN, das die heutige Seite braucht

- **Quelle:** implementation-readiness.
- **Plan:** Zeilen 518 und 597.
- **Problem:** `three` wird von `cdn.jsdelivr.net` geladen. Ist das CDN gesperrt, startet unter `TARGET=legacy` keine Szene, und jeder M1-Test schlägt fehl.
- **Korrektur:** Für `legacy` und `live` das CDN freigeben, außerdem cdnjs für das QR-Skript.

### IR-3: M3 kann seine eigene Prüfung `verify` nicht bestehen

- **Quelle:** beide Reviewer.
- **Plan:** Zeilen 646, 672–677, 691 und 715.
- **Problem:** Der Code wird 1:1 übernommen. Er enthält 17 leere `catch {}` und `innerHTML` (`index.html:1556, 1558, 1945`, `remote-laptop.js:11, 18, 82`). Genau das verbietet die Lint-Konfiguration ab M3.
- **Weitere Ursachen:**
  - `strict` mit `noUncheckedIndexedAccess` auf untypisiertem Code erzeugt Hunderte Fehler.
  - `vitest run --coverage` hat in M3 keine Testdateien.
- **Korrektur:**
  - Bis M4 für `src/main.ts` `// @ts-nocheck` und eine Ausnahme in der ESLint-Konfiguration.
  - `passWithNoTests` in Vitest.
  - Festlegen, ob `public/remote-laptop.js` gelintet wird.

### IR-4: M3 verschiebt Dateien, ohne die Ladepfade anzupassen

- **Quelle:** codebase-details.
- **Plan:** Zeilen 691 und 694–698.
- **Problem:** Der Code lädt `assets/${n}.jpg` (`index.html:233`) und `assets/${COURSE}.js?v=${DATA}` (`:327-328`). Die Dateien wandern nach `public/textures/` und `public/courses/legacy/`, die Pfade im Code ändert aber kein Schritt. Den einzigen Fallback, `textures.js`, löscht Eintrag 25.
- **Folge:** Schwarzer Bildschirm.

### IR-5: Top-level `await` bricht den Vite-Build

- **Quelle:** codebase-details.
- **Plan:** Zeilen 618 und 691.
- **Problem:** Das Modul nutzt top-level `await` (`index.html:233, 236, 327`). Das Standard-Ziel von Vite ≤6 (es2020) lehnt das ab.
- **Korrektur:** `build.target: 'es2022'` setzen oder Vite ab Version 7 fest pinnen.

### IR-6: Die Kursdaten v2 und `heights.bin` sind nicht definiert

- **Quelle:** implementation-readiness.
- **Plan:** Zeilen 260–262, 873–881 und 908.
- **Problem:** Es fehlen Header, Byte-Reihenfolge, die Bedeutung von `y[]` und die Formate für `lane`, `start` und `osm.{buildings, woods, hedges, bridges}`. Das Python-Skript, das die Daten schreibt, und der TypeScript-Code, der sie liest, müssen Byte für Byte übereinstimmen.
- **Korrektur:** Ein vollständiges Schema und Binärlayout festlegen. Laut IZ-4 reicht ein gleichmäßiges Raster mit 10 m.

### IR-7: M6d lässt sich nicht bauen

- **Quelle:** implementation-readiness.
- **Plan:** Zeilen 109, 975 und 987.
- **Problem:** Der Höhendatensatz ist nicht gewählt (offene Frage 3), und die GPX liegt nicht im Repo, sondern nur unter `~/.t3/userdata/attachments/`.
- **Korrektur:** M6d als blockiert markieren, bis die Frage beantwortet ist. Datensatz, Zugriffsweg und Quellpfad der GPX festlegen.

## 🟡 Major

### Tests und Prüfungen

- **IR-8: Der Design-Test sieht keine Inline-Styles.** Plan Zeilen 626–631.
  - `remote-laptop.js` setzt `style.cssText` (7 Stellen, 5 Werte), also keine Regeln in einem Stylesheet. Ein Test über `document.styleSheets` findet diese Werte nicht.
  - Die Begründung mit `remote.html` ist falsch, denn `remote.html` lädt das Skript nicht.
  - In M2 hat der Block mit den Tokens keine Markierung. Nach `vite build` sind die CSS-Dateien zusammengeführt.
  - Fehlende Fundstellen: das Inline-`rgba(10,9,8,.8)` in `index.html:258` und `style="margin-top:8px"` in Zeile 192 und 1948.
- **IR-9: Die Werte in `DESIGN.md` stimmen nicht mit dem CSS überein.** Plan Zeilen 608–614.
  - Panel-Deckkraft: Im CSS kommen .45, .7, .72, .74 und .8 vor. Den Wert .9 gibt es nur in `remote-laptop.js`.
  - Farben, die in der Liste fehlen: `#ffc46b`, `#2a1b0a`, `#ffdcae`, Schatten `rgba(0,0,0,.55/.6/.7)` und weitere Weiß-Stufen.
  - Weitere Abweichungen: Blur 6 und 10 px, Zahlen in 22 px, Laufweite .1 und .08em.
  - Die 6 Trikotfarben sind nicht festgelegt.
- **IR-10: Der Test, ob der Canvas leer ist, hat keine Methode.** Plan Zeile 549. Es gibt kein `preserveDrawingBuffer`, deshalb gibt das Auslesen der Pixel ein leeres Bild. Der Test muss `page.screenshot` auf `#c` mit einem Schwellenwert nutzen.
- **IR-11: Eine 6-minütige Fahrt mit Fake-Uhr ist nicht praktikabel.** Plan Zeile 556. Weil `dt ≤ 0.05` gilt, sind das mindestens 7.200 Frames in SwiftShader. Nötig ist ein Test-Hook über `window.ride`: Spur und Zeit direkt setzen oder einen Zeitfaktor einführen.
- **IR-12: Dem Test für den Schalthebel fehlt der Klick auf „Pair“.** Plan Zeilen 582–586. Gepollt wird erst nach einem Klick auf `#rm-btn`. Gemockte Taps müssen `at > after` erfüllen.
- **IR-13: Fake-Uhr mit echtem Realtime-Server ist riskant.** Plan Zeile 1113. `page.clock` stört die Heartbeats von supabase-js. Es braucht eine Methode, etwa nur `Date` faken oder kürzere Schwellenwerte.
- **IR-14: Der Umfang von Abdeckung und Lint ist unvollständig.** Plan Zeilen 664 und 677.
  - In der 90-%-Liste fehlen `devices/connection.ts`, `net/join.ts`, `ui/minimap-math.ts` und `ui/title-logic.ts`.
  - Das Verbot von `@supabase/*` muss überall gelten außer in `net/client.ts`.

### Deploy

- **IR-15: `verify` und `deploy.sh` sind nicht genau beschrieben.** Plan Zeilen 490, 598, 648, 713–723, 1150 und 1155.
  - Die Reihenfolge innerhalb von `verify` ist nicht festgelegt.
  - Die E2E-Tests laufen doppelt.
  - `e2e:net`, `supabase test db` und `deno test` stehen in keinem Deploy-Schritt.
  - Der `sf`-Befehl für die Live-Version fehlt.
  - In M1 und M2 gibt es `verify` noch gar nicht.
- **IR-16: Im neuen `deploy.sh` fehlen bestehende Schritte.**
  - `dist/.gitignore` mit `.spacefast` (`deploy.sh:23`); ohne diese Datei wird `.spacefast` committet.
  - `git init -q -b main` und `mkdir -p dist/server`.
  - Die genauen Flags von `sf publish`.
- **IR-17: Ein Build, zwei Supabase-Ziele.** Plan Zeile 1035. `VITE_SUPABASE_URL` ist zur Build-Zeit fest eingebaut. `e2e:net` braucht aber ein lokales Ziel. Entweder zwei Builds, eine Konfiguration zur Laufzeit oder ein Override für die Tests.
- **IR-18: `.env.local` wird nicht in `.gitignore` aufgenommen.** Plan Zeilen 591 und 1035.

### Daten und Formate

- **IR-19: Die Ride-ID zerstört die Anzeige der Ghosts.** Plan Zeile 769. `t` ist heute ein ISO-Zeitstempel und wird mit `new Date(t)` angezeigt (`index.html:2249`, `:1933`). Wird daraus eine UUID, steht dort „Invalid Date“. Korrektur: `t` behalten und ein eigenes Feld `id` ergänzen.
- **IR-20: `RideState` nennt Felder, die es nicht gibt.** Plan Zeile 750.
  - `w` und `src` fehlen in `st`. Die echten Felder sind `s, v, power, target, dist, trainer, stopped, time, work, climb, track, sampled` (`:1452`).
  - Es fehlen die Methoden, die `remote-laptop.js` benutzt: `toast`, `say`, `stopped`, `bike.point`, `pacer.*`, `setPacer` und `setDevices`.
- **IR-21: Es gibt keinen eigenen Fahrer mit Beinen.** Plan Zeilen 847 und 936. Der Spieler sieht aus dem Cockpit. Nur Pacer und Ghost treten. `kind:'self'` und „Beine folgen der Trittfrequenz“ beziehen sich auf etwas, das nicht existiert.
- **IR-22: Das Format der Spur ist falsch und nicht festgelegt.** Plan Zeile 273. Richtig ist `[t, x, y, z, d, v, w]` (`index.html:2315`). Es fehlen:
  - die Reihenfolge der neuen Spalten `hr`, `cad` und `s`;
  - Name, Version und Keys der IndexedDB;
  - die Form eines Eintrags im Ausgang;
  - das JSON in `tracks/*.json.gz` und die Komprimierung.
- **IR-23: Die Felder der Fahrtenliste haben keine Einheiten,** und `migrate.ts` hat keinen Inhalt. Plan Zeilen 824 und 827. Die Mindestdistanz von 100 m (`MIN`) ist nicht übernommen.
- **IR-24: Für die Ghost-Länge fehlt der Vergleichswert, und die Valley-Portierung ist ungenau.** Plan Zeilen 263, 874, 894 und 918.
  - Die Länge von Catmull-Rom unterscheidet sich systematisch von linearer Interpolation.
  - Das Rauschen für Valley mit `Math.sin` müsste nach Python portiert werden.
  - Siehe IN-1: die Regel streichen und mit `three` abtasten.
- **IR-25: `build_course.py` verliert die OSM-Ebene.** Plan Zeilen 870–882 und 896.
  - `build_leckhampton_osm.py` erzeugt Gebäude, Bäume, Hecken, Mauern und Wald aus einem lokalen Overpass-Cache (`~/real-ride/osm-cache`).
  - Eintrag 50 löscht das Skript, ohne dass das abgedeckt ist.
  - „Drei Kopien“ stimmt nicht, es sind zwei.
- **IR-26: Das Datenbankschema ist unvollständig.** Plan Zeilen 283 und 1011–1015.
  - Es fehlen Typen, Primärschlüssel, Defaults und die erlaubten Werte von `strava_status`.
  - Es fehlt ein Default für `display_name` beim Trigger.
  - Unklar ist, wie `jersey` vergeben wird.
- **IR-27: Das Hochladen alter lokaler Fahrten ist undefiniert.** Plan Zeilen 293, 1046 und 1073. Alte Einträge haben weder `id` noch Spur. Fahrten ohne Login stehen im Konflikt mit der Abfrage.

### Geräte

- **IR-28: Es gibt keinen Schwellenwert für `stale`, und das Reconnect ändert sich unbemerkt.** Plan Zeilen 804–806 und 932.
  - Heute: 6 Versuche alle 2,5 s, ein Klick übernimmt (`bike.tries = 99`, `:1722-1724, 1752`).
  - Der Plan sieht 1/2/4/8/15 s vor und lässt die Übernahme durch einen Klick weg. Das widerspricht „1:1“.
  - Wiederverwendbare Funktionen sind nicht genannt: `within`, `rejoin` und `knownTrainers`.
- **IR-29: HUD-Kacheln sind „nur bei Daten sichtbar“, zeigen bei `stale` aber „–“.** Plan Zeile 932. Beides gleichzeitig geht nicht.
- **IR-30: Ein Fixture fehlt.** Plan Zeilen 537–539. Für 3 der 6 Schlüssel fehlen die Formate: `hills` ist ein String mit einer Prozentzahl, `trainer` ist `{id,name}`, `welcomed` ist `'1'`. „Reconnect“ setzt außerdem `getDevices` voraus.

### Netz und Strava

- **IR-31: Für den Lazy-Start fehlt der Schlüssel der Sitzung.** Plan Zeile 182. Ohne Import lässt sich nur prüfen, ob eine Sitzung gespeichert ist, wenn der `storageKey` von supabase-js bekannt ist. Er muss festgelegt und in `keys.ts` aufgenommen werden.
- **IR-32: Den Lobby-Daten fehlt `spd`, Name und Trikot.** Plan Zeilen 317 und 1086. Außerdem fehlen Rate und Mechanismus (Presence oder Broadcast). Die Test-Hooks `window.ride.peers` und das Vorzeichen der Fahrlinie hat keine Datei.
- **IR-33: Die Fahrlinien der Mitfahrer sind nicht festgelegt.** Plan Zeile 315. Werte pro Platz fehlen, sie überschneiden sich mit Pacer (+0,9) und Ghost (+1,6), und die Spiegelung bei `side: right` fehlt.
- **IR-34: Bei Strava fehlt einiges.** Plan Zeilen 1121–1145.
  - Scope `activity:write`.
  - Wie `state` erzeugt und geprüft wird.
  - Intervall und Timeout für die Statusabfrage.
  - `external_id`.
  - Der Fall, dass noch nicht synchronisiert ist.
  - Kursdaten in der Function.
  - Ein Import von `_shared/tcx.ts` aus `src/` außerhalb von `supabase/functions/`, den die selbst gehostete Edge-Runtime nicht einbindet.
  - Der Name der Umgebungsvariable für den Mock.

### Sprache

- **IR-35: Unbelegte Behauptungen.**
  - „Optisch ändert sich nichts“ (Zeile 626) ist ungeprüft.
  - Eine ESLint-Regel „leeres `catch` ohne `diag`“ gibt es nicht. Entweder `no-empty` oder eine eigene Regel.
- **IR-36: Offene Entscheidung.** Das Namensschild ist entweder ein Sprite oder ein DOM-Label (Zeile 1102). Eine Variante wählen.
- **IR-37: Widersprüche.**
  - Eintrag 81 läuft im Projekt `offline`, prüft aber `net`.
  - Zeile 217 sagt „unverändert“, Eintrag 15 ändert die Datei.
  - In `tokens.css` steht in M2 „Neu“, die Datei gibt es da aber noch nicht.
- **IR-38: Unklare Bezüge.**
  - Zeilenangaben „~2207/~2303“ ohne Datei; nach M3 sind sie falsch.
  - „der Brief“ (Zeilen 587, 658, 1098) wird nicht erklärt.

## 🟢 Nits

### Werkzeuge und Abhängigkeiten

- Node-Version in `engines` fehlt.
- Ports und Server pro `TARGET` fehlen (README: 8791).
- `happy-dom` fehlt in Eintrag 17.
- `@types/web-bluetooth` statt eines eigenen `.d.ts`.
- Bei `three/addons/*` können die Imports 1:1 bleiben.
- „Spart 21 MB“ betrifft nur das Repo.

### Code-Bezüge

- Die Zeile mit „Ghost-Physik“ stimmt nicht: Der Ghost spielt nur eine Aufzeichnung ab.
- Die Grenze von 10.800 s greift beim Aufzeichnen.
- Die Minimap gehört in den Selektor `body.clean`.
- `shouldShowTitle` muss `?controller` beachten.
- In den Abschnittslisten fehlen Schafe und Staubpartikel.
- Was die README-Updates abdecken müssen:
  - jsDelivr-Credit;
  - „one `index.html`“;
  - „straight from a local folder“ in `remote/README.md`.

### Planlücken

- In der Abhängigkeitstabelle fehlt M6c als Voraussetzung für M8 und M9.
- `menu.ts` und das Hilfe-Panel („Copy diagnostics“) fehlen in der Dateiliste.
- „Ride again“ für Valley braucht `?course=valley`.
- Das Format der Lücke (m oder s) ist nicht festgelegt.
- Der Filter für `requestDevice` beim Brustgurt fehlt.

### Sprache

- Uneinheitliches Englisch und Deutsch: „Retries“, „Scenery“, „bricht den Build“.
- Grammatik: „das Import-Map“, „keine der Parameter“, „versucht es es“.
- Begründungen, die nur aus einem Kürzel bestehen, zum Beispiel „Warum: Z2“.
- Unerklärte Begriffe: `totalU`, „rein“, `?embedded`, `?v=DATA`, „Bild“ statt Frame.
- Eintrag 68 hat keinen Inhalt.
- Das Format der Einträge ist uneinheitlich.
- Zwei Varianten des Befehls `unittest`.
- „Echte Hardware pro Meilenstein“ gilt auch für Meilensteine ohne Hardware.
