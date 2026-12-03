# Golden Hour Ride: Gruppenfahrten

*   **Autor:** Lukas Spatschil
*   **Status:** Draft
*   **Datum:** 2026-12-02

--------------------------------------------------------------------------------

## Überblick

Golden Hour Ride ist eine Indoor-Radfahrt im Browser. Die ganze App steckt heute in einer einzigen Datei, `index.html`, mit rund 2400 Zeilen:

*   Three.js für die 3D-Welt, geladen über ein CDN.
*   Web Bluetooth für den Trainer.
*   `localStorage` für Ghosts und Fahrtenliste.

Gehostet wird auf Spacefast unter `golden-hour-ride.space.fast`.

Dieses Dokument beschreibt, wie daraus eine App für eine kleine Gruppe von 2–5 Freunden wird. Wer gerade fährt, sieht die anderen auf der Strecke, kann bei ihnen einsteigen, sie überholen und ihnen folgen. Dazu kommen:

*   Login
*   Titelbildschirm mit den letzten Fahrten
*   Herzfrequenz und Trittfrequenz
*   Minimap
*   Strava-Upload
*   eine neue Strecke im Wienerwald

Die Arbeit ist in Meilensteine geteilt. Jeder lässt sich einzeln ausliefern, testen und zurückrollen. Die ersten Meilensteine bauen nichts Neues. Sie sichern das Bestehende mit Tests ab, stellen auf Vite um und zerlegen den Code in Module.

## Das Problem

*   **Fahren ist heute allein.** Der einzige Gegner ist der eigene Ghost oder der Pacer. Freunde, die zur selben Zeit fahren, sehen voneinander nichts.
*   **Herzfrequenz und Trittfrequenz fehlen.** Für Training und für Strava sind das Standardwerte. Trainer und Leistungsmesser liefern die Trittfrequenz oft schon mit, der Code wirft sie weg.
*   **Es gibt keine Übersicht über frühere Fahrten.** Die Fahrtenliste ist ein kleines Panel im Menü. Ein Upload zu Strava geht nur von Hand über eine heruntergeladene TCX-Datei.
*   **Es gibt keine Strecke in Österreich.** Vorhanden sind ein erfundenes Tal und eine Runde in England. Die Werkzeuge für echte Strecken funktionieren nur mit britischen Daten.
*   **Der Code lässt sich so nicht sicher erweitern.**
    *   Es gibt keinen einzigen Test.
    *   Rund 40 leere `catch {}`-Blöcke schlucken Fehler.
    *   `deploy.sh` veröffentlicht ohne Prüfung direkt live.
    *   Der Handy-Schalthebel hängt an internen IDs und an `window.ride`, ohne dass das irgendwo festgehalten ist.

    Wer darauf sechs Funktionen baut, riskiert genau das, was auf keinen Fall passieren darf: Das Programm geht nicht mehr, oder Fahrer verlieren still ihre gespeicherten Daten.

**Lösung in einem Satz:** Erst das Bestehende mit Tests einfrieren und in testbare Module mit Vite zerlegen. Dann ein gemeinsames Kursdatenformat einführen und darauf die Funktionen aufbauen, wobei das Netz immer optional bleibt.

## Ziele

*   **Z1, nichts geht kaputt.** Jede Auslieferung besteht automatisch die Prüfung „Programm geht noch“, bevor sie live geht. Ohne Login, ohne Bluetooth und mit gesperrtem Supabase-Server gilt:
    *   Alle Kurse und Varianten (`/`, `?course=leckhampton`, `?course=wienerwald`, `?theme=christmas`, `?scenery`) laden ohne unbehandelten Fehler.
    *   Die Distanz steigt bei 200 W.
    *   „Stop“ zeigt die Zusammenfassung.
    *   Die TCX-Datei lässt sich einlesen.
*   **Z2, keine Daten gehen verloren.** Fahrtenliste, Ghosts, Steigungsanteil und zuletzt verbundener Trainer überstehen jeden Meilenstein unverändert.
    *   Der Nachweis ist ein E2E-Test, der mit Speicherdaten im heutigen Format startet.
    *   Die Adresse `golden-hour-ride.space.fast` und die Speicherschlüssel bleiben gleich.
*   **Z3, getestet.**
    *   Jede Datei unter `src/`, die keinen Render- oder DOM-Code enthält, hat Unit-Tests mit mindestens 90 % Zeilenabdeckung.
    *   Jede Benutzerreise in diesem Dokument hat mindestens einen Playwright-Test.
    *   Bluetooth und Supabase werden in E2E-Tests durch Fakes ersetzt.
*   **Z4, einheitliches Aussehen.**
    *   `DESIGN.md` beschreibt Farben, Schrift, Panels, Knöpfe, Beschriftungen und Zahlen so, wie sie heute aussehen.
    *   Alle Werte liegen als CSS-Variablen in `:root`.
    *   Jedes neue UI-Element nutzt nur diese Variablen. Ein Lint-Test schlägt fehl, wenn in neuem CSS Farbwerte direkt stehen.
*   **Z5, Solo ohne Server.**
    *   Der Start wartet nie auf das Netz.
    *   Fällt Supabase aus, kann man trotzdem fahren und speichern. Fertige Fahrten werden hochgeladen, sobald der Server wieder da ist.
*   **Z6, Mitfahrer.**
    *   Eingeloggte Fahrer auf demselben Kurs sehen einander in der Welt und auf der Minimap.
    *   Die Abstände stimmen auch über die Startlinie hinweg.
    *   Fahrer, deren letzte Meldung älter als 5 s ist, werden blass angezeigt und nach 30 s entfernt.
*   **Z7, bei einem Fahrer starten.**
    *   Aus einer Liste der Fahrer, die online sind, startet man direkt an der Position eines anderen.
    *   Der Startpunkt liegt höchstens 20 m neben dem Fahrer, gemessen in einem E2E-Test mit zwei Browsern.
*   **Z8, Sensoren.**
    *   Die Herzfrequenz kommt von einem Bluetooth-Brustgurt.
    *   Die Trittfrequenz kommt aus Trainer oder Leistungsmesser.
    *   Beide stehen im HUD, sobald ihre Quelle verbunden ist, und landen in der TCX-Datei.
    *   Ein Gurt, der nicht mehr erreichbar ist, wird automatisch neu verbunden, so wie der Trainer heute.
*   **Z9, Titelbildschirm.** Beim Öffnen von `/` ohne Parameter erscheint eine Übersicht mit:
    *   den letzten Fahrten (Kurs, Datum, Distanz, Zeit, Ø Watt, Höhenmeter);
    *   der Kurswahl;
    *   „Nochmal fahren“;
    *   der Liste der Fahrer, die online sind.
*   **Z10, Strava.**
    *   Wer sein Strava-Konto verbunden hat, kann eine Fahrt mit einem Klick als virtuelle Fahrt hochladen.
    *   Der TCX-Download steht immer und für alle zur Verfügung.
*   **Z11, Wienerwald.**
    *   Die 30,4 km lange Runde aus der GPX ist als dritter Kurs wählbar.
    *   Die Höhen stammen aus österreichischen Geländedaten.
    *   Gefahren wird rechts.
    *   Die Kursdatei ist höchstens 4 MB groß.

## Nicht-Ziele

*   Pixelvergleiche und Unit-Tests der 3D-Darstellung selbst.
*   FIT-Export, denn Strava nimmt TCX.
*   Windschatten, Kollisionen, „Gruppe zusammenhalten“, Anti-Cheat und Server-seitige Positionsberechnung.
*   Freundeslisten, Einladungen, Session-Links und Ghosts von Freunden.
*   Login über Strava oder andere Anbieter, und Strava-Daten zurücklesen.
*   Herzfrequenz an Mitfahrer senden. Sie bleibt lokal und geht nur in den eigenen Export.
*   Umzug des Handy-Schalthebels weg vom Spacefast-Relay.
*   Die iOS-App selbst. Hier werden nur die Datenformate so gewählt, dass sie sie nicht blockieren.
*   Öffnen der App direkt von der Festplatte (`file://`). `assets/textures.js` entfällt.

## Offene Fragen

*   **Spacefast und Vite:** Verarbeitet Spacefast einen Vite-Build zusammen mit dem Zero-Relay? `sf.jsonc` verweist auf `client/index.tsx`, und diese Datei gibt es nicht. Eine Probe-Veröffentlichung muss das klären, bevor M3 abgeschlossen wird.
*   **Strava-Freigabe:** Wie viele Athleten darf die neue Strava-App verbinden, und wie lange dauert die Freigabe? Bis dahin funktioniert der Upload nur für den Besitzer der App.
*   **Österreichische Höhendaten:** Welcher Datensatz wird es (Niederösterreich ALS 1 m oder BEV DGM 10 m), unter welcher Lizenz, und mit welchem Namensnennungstext?
*   **Docker auf dem Deploy-Rechner:** Ab M7 laufen die Netz-E2E-Tests gegen einen lokalen Supabase (`supabase start`, Docker). Läuft Docker auf dem Rechner, von dem aus `deploy.sh` startet? Falls nicht, braucht es CI, zum Beispiel GitHub Actions, als Deploy-Ort.
*   **Erreichbarkeit von Supabase:** Unter welcher Domain läuft das selbst gehostete Supabase, und ist es über HTTPS und WSS erreichbar?

## Kritische Benutzerreisen (CUJs)

### CUJ 1: Solo fahren, Server ist aus

*   **Given:** Ein Fahrer hat früher schon gefahren. Fahrtenliste und Ghost liegen im Browser, Supabase ist nicht erreichbar.
*   **When:** Er öffnet die Seite, wählt Leckhampton, verbindet den Trainer und fährt 10 Minuten.
*   **Then:**
    *   Die Fahrt startet ohne Wartezeit, und sein alter Ghost ist wählbar.
    *   Ein gelber Statuspunkt zeigt „offline“.
    *   Nach „Stop“ steht die Fahrt in der Fahrtenliste, und der TCX-Download funktioniert.
    *   Die Fahrt liegt im Ausgang zum späteren Hochladen.

### CUJ 2: Bei einem Freund einsteigen

*   **Given:** Anna ist eingeloggt und fährt seit 20 Minuten Wienerwald. Lukas ist eingeloggt und steht auf dem Titelbildschirm.
*   **When:** Lukas wählt in der Liste der Fahrer, die online sind, „Bei Anna starten“.
*   **Then:**
    *   Der Wienerwald lädt, und Lukas steht höchstens 20 m neben Anna.
    *   Beide sehen einander mit Namensschild in der Welt und als Punkt auf der Minimap.
    *   Fährt Lukas schneller, überholt er Anna, und die angezeigte Lücke wechselt das Vorzeichen.

### CUJ 3: Freund verliert die Verbindung

*   **Given:** Lukas und Anna fahren gemeinsam.
*   **When:** Annas WLAN fällt aus.
*   **Then:**
    *   Annas Fahrer fährt höchstens 2 s mit vorausgerechnetem Tempo weiter.
    *   Nach 5 s wird er blass, nach 30 s verschwindet er.
    *   Lukas' Fahrt läuft ohne Unterbrechung weiter.

### CUJ 4: Herzfrequenz und Trittfrequenz

*   **Given:** Ein Trainer mit FTMS und ein Bluetooth-Brustgurt sind verfügbar.
*   **When:** Der Fahrer verbindet beide über „Connect bike“ und fährt.
*   **Then:**
    *   Das HUD zeigt Puls und Trittfrequenz.
    *   Die TCX-Datei enthält `HeartRateBpm` und `Cadence`.
    *   Nach einem Neuladen schlägt die App beide Geräte als „Reconnect“ vor.

### CUJ 5: Strava-Upload

*   **Given:** Ein Fahrer ist eingeloggt und hat Strava einmal verbunden.
*   **When:** Er beendet eine Fahrt und tippt „Upload to Strava“.
*   **Then:**
    *   Die Fahrt erscheint auf Strava als virtuelle Fahrt.
    *   Ein zweiter Klick lädt sie nicht doppelt hoch.
    *   Ohne Strava-Verbindung zeigt der Knopf stattdessen „Download .tcx“.

### CUJ 6: Titelbildschirm

*   **Given:** Ein Fahrer kommt zurück und hat fünf Fahrten im Browser.
*   **When:** Er öffnet `/`.
*   **Then:**
    *   Er sieht die fünf Fahrten mit ihren Kennzahlen, die Kurswahl, „Nochmal fahren“ und die Fahrer, die online sind.
    *   Öffnet er stattdessen `/?course=leckhampton`, startet die Fahrt direkt wie heute, ohne Titelbildschirm.

## Technischer Plan (Architektur)

### Grundentscheidungen

*   **Sprache:** TypeScript im Modus `strict` für allen Code unter `src/`. Die UI wird mit DOM-APIs gebaut, wie heute. Text, der vom Server oder von anderen Fahrern kommt, wird nur über `textContent` geschrieben, nie über `innerHTML`. Ein Lint-Test erzwingt das.
*   **Build und Tests:**
    *   Vite baut die App, Vitest prüft die reine Logik, und Playwright testet im echten Chrome mit Software-WebGL.
    *   `three` ist in `package.json` exakt auf `0.160.0` festgelegt, ohne `^`.
*   **Eine Adresse, eingefrorene Daten.**
    *   Die App bleibt auf `golden-hour-ride.space.fast`.
    *   Alle Zugriffe auf `localStorage` laufen über ein einziges Modul, `src/storage/`. Es kennt die heutigen Schlüssel, liest alte Formate und erweitert Einträge nur um neue Felder.
    *   Neue, große Daten liegen in IndexedDB statt in `localStorage`: die Sekundenspur einer Fahrt und der Ausgang zum Hochladen.
*   **Das Netz ist optional.**
    *   Kein Modul im Startpfad importiert `@supabase/supabase-js`. Der Client wird erst nach dem ersten gezeichneten Bild nachgeladen, mit `import()`, und nur wenn eine Sitzung gespeichert ist oder der Fahrer sich einloggt.
    *   Jeder Netzaufruf hat ein Zeitlimit.
    *   Ein Fehler beim Erneuern des Tokens meldet den Fahrer nicht ab und hält die Fahrt nie an.

### Modulstruktur

Die heutigen Abschnitte von `index.html` werden einzeln in Module verschoben. Reine Logik (`*.ts` ohne `three` und ohne DOM) steht getrennt vom Render- und UI-Code. Nur die reine Logik zählt für die Abdeckung von 90 % (Ziel Z3).

```text
src/
  main.ts                 Start: Kurs laden, Szene bauen, Schleife starten. Wartet nie auf das Netz.
  state.ts                Fahrzustand `st` (heute global), als ein Objekt mit Typ
  core/        (rein)     physics.ts (Tempo-Formel, Schritt), loop.ts (Lücke modulo Runde),
                          ride-id.ts, gap-text.ts, ghost-rules.ts, pacer.ts
  course/      (rein)     registry.ts (alle Kurse und ihre Eigenschaften), route.ts (at(s), Länge,
                          lat/lon aus s), format.ts (Kursdatei lesen und prüfen)
  devices/     (rein + BT) parse/ftms.ts, parse/cycling-power.ts, parse/heart-rate.ts (Bytes → Werte),
                          connection.ts (ein Gerät: verbinden, Daten, neu verbinden, Status),
                          trainer.ts, heart-rate.ts, controller.ts
  export/      (rein)     tcx.ts (Spur → TCX inkl. HF, Trittfrequenz, lat/lon)
  storage/     (rein + Browser) keys.ts (eingefrorene Schlüssel), log.ts, ghost.ts, prefs.ts,
                          migrate.ts, idb.ts (Spur und Ausgang)
  net/         (lazy)     client.ts (Supabase lazy), auth.ts, sync.ts (Ausgang → Server),
                          live.ts (Kanal, Senden, Empfangen), peers.ts (rein: Vorausrechnen, veraltet)
  strava/      (lazy)     strava.ts (Verbinden, Upload über die Edge Function)
  scene/                  renderer, sky, terrain, road, vegetation, christmas, weather, lens,
                          riders.ts (buildRider mit Farbe, Namensschild, Spur)
  ui/                     hud.ts, menu.ts, devices-panel.ts, title.ts, done.ts, minimap.ts,
                          toast.ts, login.ts, status-dot.ts
  audio/                  wind.ts, christmas.ts
  voice/                  voice.ts
  diag/                   ring.ts (letzte 200 Ereignisse und Fehler), build-id.ts
  styles/                 tokens.css (CSS-Variablen aus DESIGN.md), app.css
public/
  courses/<id>/course.json, heights.bin   statische Kursdaten, nicht gebündelt
  remote.html, remote-laptop.js           Handy-Schalthebel, unverändert ausgeliefert
```

`window.ride` bleibt als bewusste, dokumentierte Schnittstelle für `remote-laptop.js` bestehen, ebenso die IDs, die er benutzt. Ein E2E-Test lädt den Schalthebel mit und prüft, dass er alle seine Andockpunkte findet.

### Datenfluss

```text
                 ┌──────────── Bluetooth ────────────┐
   Trainer (FTMS/CP) ──► devices/parse ──► Leistung, Trittfrequenz ─┐
   Brustgurt (0x180D) ─► devices/parse ──► Herzfrequenz ─────────────┤
   Schieberegler ───────────────────────────────────────────────────┤
                                                                     ▼
   course.json ─► course/route ─► Steigung ─► core/physics ─► st.s, st.dist, Tempo
                                       │                          │
                                       └─► an Trainer (FTMS) ◄────┤
                                                                  ▼
               scene (Fahrer, Welt)  ◄──  ui (HUD, Minimap)  ◄── st ──► Spur (1/s) ──► IndexedDB
                        ▲                        ▲                                        │
                        │                        │                          Stop ─► Fahrtenliste
               net/peers (andere Fahrer) ◄── net/live ◄──► Supabase Realtime          │
                                                 ▲                                       ▼
                                          Presence-Liste ──► „Bei X starten“      Ausgang ─► net/sync ─► Supabase
                                                                                          └─► strava ─► Edge Function ─► Strava
```

### Kursdaten (Kursregister)

*   **`course/registry.ts`** ist die einzige Stelle, die Kurse kennt. Jeder Eintrag hat:

    | Feld | Bedeutung |
    | --- | --- |
    | `id` | `valley`, `leckhampton` oder `wienerwald` |
    | `name` | Anzeigename |
    | `dataUrl` | Pfad zur Kursdatei |
    | `side` | `left` oder `right`, die Straßenseite |
    | `scenery` | Kennungen für Schafe, Heuhaufen, Chalets, Steinbruchrauch |
    | `start` | Startposition in m (Leckhampton heute 850) |
    | `region` | Text für die Fahrtenliste |
    | `credits` | Namensnennung der Datenquellen |

    Damit verschwinden `real`, das fest verdrahtete `COURSE` und das Label „Alps“.
*   **`course.json` (Version 2)**, vom Bauskript erzeugt, nie im Browser berechnet:
    *   `{ id, version, length, start, lane, route: { s[], x[], z[], y[], lat[], lon[] }, terrain: { origin, cell, nx, nz, heightsUrl }, osm: { buildings, woods, hedges, bridges } }`
    *   `version` steigt bei jeder Änderung der Strecke. Ghosts und Live-Nachrichten tragen sie mit.
*   **`heights.bin`:** das Höhenraster als `Int16`, in Dezimetern. Nahe der Straße liegt es in voller Auflösung vor, außen gröber.
*   **Bestehende Kurse** werden einmal mit dem neuen Skript nach Version 2 umgewandelt. Für `valley` erzeugt das Skript die Route aus den bisherigen Formeln, die Länge steht danach fest in der Datei. Alte Ghosts ohne Version gelten als Version 1. Sie bleiben nutzbar, solange sich die Länge um höchstens 1 m unterscheidet.

### Sensoren

*   **`devices/connection.ts`** löst die heutige Logik aus `useTrainer` und `rejoin` aus dem `bike`-Objekt heraus. Ein Gerät durchläuft die Zustände `idle → connecting → live → stale → retrying → failed` und kennt den Zeitpunkt seiner letzten Daten. Trainer, Brustgurt und Lenker-Controller benutzen alle dieselbe Hilfsfunktion.
*   **Trittfrequenz:**
    *   Bei FTMS liest der Parser das Feld für die Trittfrequenz, das heute übersprungen wird (Flag-Bit 2, in Einheiten von 0,5 rpm).
    *   Beim Cycling-Power-Profil gibt es einen neuen Parser, der alle Flags auswertet. Kurbelumdrehungen und Zeit (in 1/1024 s) werden aus zwei Messungen in rpm umgerechnet, auch wenn ein Zähler überläuft.
    *   Die Liste `optionalServices` bleibt unverändert, damit niemand seinen Trainer neu koppeln muss.
*   **Herzfrequenz:** Service `0x180D`, Characteristic `0x2A37`, Werte in 8 oder 16 Bit. Der zuletzt verbundene Gurt wird unter einem neuen Schlüssel gespeichert, `golden-hour-ride-hr`.
*   **Spur:** Jede Zeile von `st.track` wird nur hinten erweitert: `[t, d, ..., hr|null, cad|null]`. Alte Spuren bleiben lesbar.

### Server (selbst gehostetes Supabase)

*   **Auth:** Login mit E-Mail und Passwort oder per Magic Link. Das Profil wird beim ersten Login angelegt.
*   **Tabellen.** Alle haben RLS, und es gibt nur Policies auf Basis von `auth.uid()`.

    | Tabelle | Felder | Zugriff |
    | --- | --- | --- |
    | `profiles` | `id uuid = auth.uid`, `display_name text` (1–24 Zeichen), `jersey smallint` | alle Eingeloggten lesen, jeder schreibt nur sich selbst |
    | `rides` | `id uuid` (auf dem Gerät erzeugt), `user_id`, `course_id`, `course_version`, `started_at`, `duration_s`, `distance_m`, `work_j`, `climb_m`, `has_power`, `has_hr`, `has_cadence`, `track_path`, `strava_status`, `strava_activity_id` | nur der Besitzer |
    | `strava_tokens` | `user_id`, `athlete_id`, `access_token`, `refresh_token`, `expires_at` | kein Zugriff vom Client, nur die Edge Function mit Service-Key |

*   **Storage:** Bucket `tracks`, Pfad `<user_id>/<ride_id>.json.gz`. Nur der Besitzer hat Zugriff.
*   **Edge Functions:**
    *   `strava-connect`: tauscht den OAuth-Code gegen Tokens.
    *   `strava-upload`: erneuert das Token, baut die TCX-Datei aus der Spur, lädt sie mit `data_type=tcx` und `sport_type=VirtualRide` hoch und setzt `strava_status`. Den Fehler „duplicate“ von Strava zählt sie als Erfolg.
*   **Hochladen fertiger Fahrten (Sync):**
    *   Nach „Stop“ geht die Fahrt zuerst in IndexedDB und in die Fahrtenliste, dann in den Ausgang.
    *   `net/sync.ts` leert den Ausgang mit Upsert auf die `ride_id`. Mehrfaches Senden ist dadurch harmlos.
    *   Beim ersten Login fragt die App, ob die bisherigen lokalen Fahrten hochgeladen werden sollen.
*   **Datenbankänderungen** fügen nur Spalten hinzu. Ein `sf rollback` stellt die App zurück, aber nicht die Datenbank.

### Live-Mitfahrer

*   **Kanal:** Pro Kurs und Kursversion ein Realtime-Kanal, `ride:<course>:<version>`. Er nutzt Presence (wer ist da, mit Name und Trikot) und Broadcast (Positionen). Positionen werden nie in Postgres gespeichert.
*   **Nachricht:** einmal pro Sekunde, und zusätzlich sofort bei Skip.

    ```text
    { v: 1, uid, s, lap, spd, w, src: "trainer"|"slider", ts, seq, paused, jump }
    ```

    *   `s` ist die Position auf der Runde in m, `lap` die Rundenzahl, `spd` das Tempo in m/s.
    *   `ts` ist die Sendezeit in ms, `seq` zählt hoch. Ältere `seq` werden verworfen.
    *   Ist der Tab im Hintergrund, wird einmal `paused: true` gesendet.
*   **Auf der Empfängerseite (`net/peers.ts`, rein):**
    *   Position jetzt: `s + spd × min(alter, 2 s)`.
    *   Angezeigt wird mit 1 s Verzögerung, weich zwischen den letzten zwei Meldungen eingeblendet. Bei `jump` wird nicht eingeblendet, der Fahrer springt.
    *   Lücke zu mir: `((s_peer − s_ich + L/2) mod L) − L/2`, also zwischen −L/2 und +L/2.
    *   Ab 5 s ohne Meldung wird der Fahrer blass, ab 30 s entfernt.
*   **Darstellung:**
    *   `scene/riders.ts` baut Mitfahrer mit Trikotfarbe aus der Palette in `DESIGN.md`, Namensschild und Schatten.
    *   Spuren werden fest vergeben: ich `LANE`, Pacer `+0.9`, Ghost `+1.6`, Mitfahrer `+0.45` bis `+2.2` nach Reihenfolge in Presence.
    *   Gezeichnet werden höchstens 5 Mitfahrer, mehr ist für die Gruppe nicht vorgesehen.
*   **„Bei X starten“:** Die Presence-Liste kommt aus einem Kanal-übergreifenden Lobby-Kanal `lobby`, in dem jeder Fahrer Kurs, Kursversion, `s` und `ts` meldet.
    *   Der Knopf lädt `?course=<id>&join=<uid>`.
    *   Nach dem Laden wartet die App höchstens 3 s auf eine frische Meldung von X. Dann setzt sie `st.s` auf X' vorausgerechnete Position minus 5 m, über dieselbe Funktion wie Skip.
    *   Kommt keine Meldung, startet die Fahrt normal, und ein Toast sagt „X ist nicht mehr online“.

### Titelbildschirm

*   Er ist ein Overlay über der laufenden Szene, die langsam im Leerlauf fährt.
*   Er erscheint nur bei `/` ohne einen der Parameter `course`, `theme`, `scenery`, `hills` oder `join`. So bleiben alle bestehenden Links unverändert.
*   **Inhalt:**
    *   die letzten 10 Fahrten aus der Fahrtenliste, alte Einträge mit leeren Feldern;
    *   die Kurswahl;
    *   „Nochmal fahren“ (der letzte Kurs);
    *   die Mitfahrer aus `lobby`, nur wenn man eingeloggt ist;
    *   Login- oder Profilknopf und Statuspunkt.
*   Die Willkommens- und Geräteabfrage beim ersten Besuch zieht hierher um.

### Minimap

*   Ein `<canvas>` mit 140 × 140 CSS-Pixeln unten links, gezeichnet aus `route.x/z`.
*   Die Strecke wird einmal in ein Offscreen-Canvas gezeichnet. Pro Bild kommen nur die Punkte dazu: ich, Ghost, Pacer und Mitfahrer in Trikotfarbe.
*   Ausgeblendet wird sie mit H, im Modus `?scenery` und bei sehr kleinen Fenstern.

### Diagnose

*   **`diag/ring.ts`** sammelt die letzten 200 Ereignisse: `error` und `unhandledrejection`, Bluetooth-Verbindungen und Abbrüche, Kanalstatus, Speicherfehler und Ergebnisse des Sync. Die heutigen leeren `catch {}` melden dorthin.
*   Im Hilfe-Panel kopiert „Diagnose kopieren“ den Ringpuffer zusammen mit der Build-ID.
*   Die Schleife pro Bild fängt Fehler ab und meldet sie, statt stehen zu bleiben.

### Auslieferung

*   **`deploy.sh` läuft in dieser Reihenfolge:**
    1.  `npm ci`
    2.  `npm run typecheck`, `npm run lint`
    3.  `npm test` (Vitest mit Abdeckungsgrenze)
    4.  `npm run build` nach `build/`
    5.  `npm run e2e` gegen `build/`
    6.  Kopie nach `dist/`, wobei `dist/.git` und `dist/.spacefast` erhalten bleiben
    7.  `sf publish`
    8.  Smoke-Test gegen die Live-URL

    Schlägt ein Schritt fehl, wird nicht veröffentlicht.
*   Vite schreibt nach `build/`, nie nach `dist/`. `remote-laptop.js` wird nicht mehr per `sed` eingefügt, sondern steht als `<script>` im HTML. Ohne Relay (lokal) bleibt es still.
*   Die Build-ID ist der Git-Hash plus Zeitstempel. Sie steht im Diagnose-Panel und in Presence.

### Meilensteine

| # | Inhalt | Liefert | Hängt ab von |
| --- | --- | --- | --- |
| M1 | Playwright-Tests gegen das heutige `index.html`, Deploy-Sperre, Live-Version notieren | Z1, Z2 als Prüfung | – |
| M2 | `DESIGN.md` und `tokens.css`, CSS stellt auf Variablen um | Z4 | M1 |
| M3 | Vite, TS, Vitest, three aus npm, Code noch in einer `main.ts`, neues `deploy.sh`, Probe-Veröffentlichung | Basis | M1 |
| M4 | Zerlegung in Module mit Unit-Tests, `storage/`, `diag/`, `window.ride` dokumentiert | Z3 | M3 |
| M5 | Kursregister, `course.json` v2, allgemeines `build_course.py`, bestehende Kurse umgewandelt | Basis | M4 |
| M6a | Herzfrequenz und Trittfrequenz | Z8 | M4 |
| M6b | Minimap (ich, Ghost, Pacer) | Teil von Z6 | M5 |
| M6c | Titelbildschirm, lokal | Z9 ohne Online-Liste | M4 |
| M6d | Wienerwald | Z11 | M5 |
| M7 | Supabase: Absicherung, Auth, Profile, Sync, Statuspunkt | Z5 | M4 |
| M8 | Live-Mitfahrer, Lobby, „Bei X starten“, Mitfahrer auf der Minimap | Z6, Z7, Z9 | M5, M6b, M7 |
| M9 | Strava-Verbindung und Upload | Z10 | M7, Strava-Freigabe |

## Verworfene Alternativen

### Alternative A: Live-Positionen über das bestehende Spacefast-Relay

*   **Vorteile:**
    *   Es läuft schon und speichert JSON pro Code (Tabelle `states`). Der Handy-Schalthebel fragt es heute alle 110 ms ab, also häufiger, als 5 Fahrer mit einer Meldung pro Sekunde es bräuchten.
    *   Kein zweiter Server, keine Supabase-Wartung.
*   **Nachteile:**
    *   Es gibt keine Konten. Login, gespeicherte Fahrten und das geheime Strava-Token bräuchten trotzdem ein Backend.
    *   Abfragen statt Push heißt höhere Verzögerung.
    *   Die Grenzen von Spacefast und die Unterstützung für Secrets sind ungeprüft.
*   **Grund der Ablehnung:** Vom Autor abgelehnt. Login und Fahrten sollen auf eigenem Supabase liegen, und Multiplayer soll dieselbe Anmeldung nutzen statt einer zweiten Infrastruktur.

### Alternative B: Kein Vite, `three.module.js` ins Repo kopieren

*   **Vorteile:**
    *   Die kleinste Änderung: Das bestehende Import-Map zeigt auf lokale Dateien, die CDN-Abhängigkeit fällt weg.
    *   Kein Build-Schritt, `deploy.sh` bleibt fast gleich.
*   **Nachteile:**
    *   Kein TypeScript.
    *   Das Zerlegen in Module und das Nachladen von Supabase muss man von Hand organisieren.
    *   npm-Pakete wie `@supabase/supabase-js` brauchen ohnehin einen Bundler oder ein CDN.
*   **Grund der Ablehnung:** Vom Autor abgelehnt. Vite und Vitest sind als Techstack gesetzt, und Supabase braucht einen Bundler.

### Alternative C: Login nur über Strava

*   **Vorteile:** Ein einziger OAuth-Ablauf für Identität und Upload. Keine Passwörter, keine E-Mail-Zustellung.
*   **Nachteile:**
    *   Eine neue Strava-App darf zunächst nur einen Athleten verbinden. Freunde könnten sich bis zur Freigabe gar nicht anmelden.
    *   Wer kein Strava hat, ist ausgeschlossen.
    *   Die iOS-App bräuchte später zusätzlich „Sign in with Apple“.
*   **Grund der Ablehnung:** Vom Autor abgelehnt. Freunde sollen sofort mitfahren können, ohne vom Athleten-Limit von Strava abzuhängen. Strava ist nur noch ein optionaler Upload-Weg.

### Alternative D: Gehostetes Supabase (supabase.com)

*   **Vorteile:** Backups, Updates, HTTPS und Mailversand sind bereits eingerichtet, und es gibt nichts selbst zu betreiben.
*   **Nachteile:** Realtime wird pro zugestellter Nachricht abgerechnet. Bei 1 Nachricht pro Sekunde an alle steigen die Kosten quadratisch mit der Gruppengröße.
*   **Grund der Ablehnung:** Vom Autor abgelehnt zugunsten von Selbst-Hosting, ohne Kosten pro Nachricht. Den Betrieb übernimmt der Autor: Absicherung, Backups, Uptime-Check (siehe M7).

### Alternative E: Höhen aus der GPX übernehmen

*   **Vorteile:** Kein Download von Geländedaten, die Pipeline ist einfach.
*   **Nachteile:** GPS-Höhen rauschen um mehrere Meter. Daraus berechnete Steigungen springen, und der Trainer würde ständig rucken. Außerdem fehlt dann das Gelände neben der Straße.
*   **Grund der Ablehnung:** Technisch untauglich für die Steigungssteuerung des Trainers.

### Alternative F: Startpunkt der GPX verlegen

*   **Vorteile:** Schützt einen eventuell privaten Ort, wenn die Strecke öffentlich wird.
*   **Nachteile:** Verändert die Runde und kostet zusätzliche Arbeit am Bauskript.
*   **Grund der Ablehnung:** Vom Autor abgelehnt. Der Punkt ist unbedenklich.

### Alternative G: Trittfrequenz über den CSC-Dienst (Cycling Speed & Cadence)

*   **Vorteile:** Deckt auch eigenständige Trittfrequenzsensoren ab, ohne Trainer mit Trittfrequenz.
*   **Nachteile:** Der Dienst müsste in `optionalServices` aufgenommen werden. Dann muss jeder Fahrer seinen Trainer neu koppeln, und die gespeicherte Erlaubnis für den Trainer verfällt.
*   **Grund der Ablehnung:** FTMS und Cycling Power liefern die Trittfrequenz bereits. Ein eigener Sensor kann später als eigenes Gerät dazukommen, siehe Künftige Verbesserungen.

### Alternative H: Freunde-Ghosts vor Live-Multiplayer

*   **Vorteile:** Bringt Gruppengefühl, auch wenn nie zwei Leute gleichzeitig fahren. Funktioniert ohne Server und mit vorhandenem Ghost-Code.
*   **Nachteile:** Es ist nicht das, was gewünscht ist: Man sieht keine echten Menschen fahren und kann nicht bei ihnen einsteigen.
*   **Grund der Ablehnung:** Vom Autor abgelehnt. Live-Mitfahrer mit „Bei X starten“ haben Vorrang. Freunde-Ghosts sind vorerst nicht relevant.

### Alternative I: Session-Links mit gemeinsamem Start

*   **Vorteile:** Fester Treffpunkt und gleicher Start, gut für verabredete Rennen.
*   **Nachteile:** Man braucht Einladungen, Wartezustände und den Umgang mit Nachzüglern. Das ist viel mehr Code als „Bei X starten“.
*   **Grund der Ablehnung:** Vom Autor abgelehnt. Direkt bei einem anderen Fahrer zu starten reicht.

### Alternative J: Preact oder JavaScript mit JSDoc für die UI

*   **Vorteile:**
    *   Preact vereinfacht Listen und Formulare mit Zuständen.
    *   JSDoc hält das Zerlegen fast mechanisch.
*   **Nachteile:**
    *   Preact bringt zwei UI-Stile ins Projekt.
    *   JSDoc ist umständlich und wird leicht nicht gepflegt.
*   **Grund der Ablehnung:** Vom Autor abgelehnt zugunsten von TypeScript mit Vanilla-DOM.

--------------------------------------------------------------------------------

## Nicht-funktionale Anforderungen

*   **Sicherheit:**
    *   RLS auf jeder Tabelle.
    *   Die Strava-Tokens sind für den Client unerreichbar.
    *   Kein `innerHTML` mit fremdem Text.
    *   Der JWT-Secret, die Anon- und Service-Keys und das Dashboard-Passwort des selbst gehosteten Supabase werden vor dem ersten Start im Internet ersetzt.
    *   Der Service-Key liegt nur in den Edge Functions.
*   **Datenschutz:** Die Herzfrequenz bleibt lokal und in der eigenen Spur. Positionen sehen nur eingeloggte Fahrer.
*   **Leistung:**
    *   Das erste Bild ist nicht langsamer als heute.
    *   Supabase und Strava liegen nicht im Start-Bundle.
    *   `course.json` und `heights.bin` sind zusammen höchstens 4 MB pro Kurs.
*   **Rollout und Rollback:**
    *   Jeder Meilenstein ist eine eigene Veröffentlichung.
    *   Vor jeder Veröffentlichung wird die Live-Version notiert. `sf rollback v<N>` stellt die App zurück.
    *   Datenbankänderungen fügen nur Spalten hinzu, damit ein Rollback der App mit der neueren Datenbank funktioniert.

### Künftige Verbesserungen

*   Eigenständige Trittfrequenz- und Geschwindigkeitssensoren über CSC als eigenes Gerät, mit eigener Koppel-Erlaubnis.
*   Windschatten bei weniger als 3 m Abstand, und ein „Gruppe zusammenhalten“-Modus.
*   Freunde-Ghosts aus den gespeicherten Spuren.
*   FIT-Export.
*   Nur Konten auf Einladung, falls Fremde dazukommen.

--------------------------------------------------------------------------------

## Detaillierter Implementierungsplan

Die Dateien sind nach Meilensteinen geordnet. Jeder Meilenstein endet mit grünem `npm run verify` und einer eigenen Veröffentlichung.

### Ziel-Dateien

#### M1: Tests gegen das heutige Verhalten

##### 1. `package.json` (Neu)

*   **Art:** Projektkonfiguration.
*   **Änderung:** Wird in M3 erweitert. In M1 enthält die Datei nur `@playwright/test` als Dev-Abhängigkeit und diese Skripte:
    *   `e2e`: Playwright
    *   `serve:legacy`: `python3 -m http.server`, um das heutige `index.html` zu testen

    `"private": true`, Node-Version in `engines`.
*   **Warum:** Playwright braucht npm. Die Tests müssen vor jedem Umbau bestehen.

##### 2. `package-lock.json` (Neu)

*   **Art:** Lockfile.
*   **Änderung:** Wird von npm erzeugt und mit committet.
*   **Warum:** `npm ci` in `deploy.sh` braucht reproduzierbare Versionen.

##### 3. `playwright.config.ts` (Neu)

*   **Art:** Testkonfiguration.
*   **Änderung:**
    *   Chromium mit `--use-gl=swiftshader` und `--enable-unsafe-swiftshader`.
    *   `webServer` startet je nach Umgebungsvariable `TARGET` (`legacy`, `build`, `live`) den passenden Server.
    *   Zwei Projekte: `offline` blockiert alle Anfragen außer an den eigenen Host. `net` braucht einen lokalen Supabase, ab M7.
    *   Retries 1, Trace bei Fehler.
*   **Warum:** Dieselben Tests laufen gegen alte Datei, Build und Live-Seite.

##### 4. `e2e/fixtures/bluetooth.ts` (Neu)

*   **Art:** E2E-Fake.
*   **Änderung:** Ein Skript für `addInitScript` ersetzt `navigator.bluetooth`. `requestDevice` und `getDevices` liefern Fake-Geräte mit GATT-Server, Services und Characteristics.
    *   Trainer mit FTMS: Indoor Bike Data mit Leistung und Trittfrequenz, Control Point nimmt Steigung an und protokolliert sie.
    *   Trainer nur mit Cycling Power: Messung mit Kurbeldaten.
    *   Brustgurt: `0x2A37`.

    Steuerbar aus dem Test über `window.__bt`: Werte setzen, Verbindung trennen, wiederverbinden.
*   **Warum:** Playwright hat keinen Ersatz für Web Bluetooth. Das ist Z3 und CUJ 4.

##### 5. `e2e/fixtures/storage.ts` (Neu)

*   **Art:** E2E-Fixture.
*   **Änderung:** Speicherinhalte im exakten heutigen Format:
    *   `golden-hour-ride-log` als `{t,c,m,s}`-Liste mit 3 Einträgen
    *   `golden-hour-ride-ghost-valley` und `golden-hour-ride-ghost-leckhampton` als `{t,d[]}` mit 400 Punkten
    *   `golden-hour-ride-hills`, `golden-hour-ride-trainer`, `golden-hour-ride-welcomed`

    Dazu eine Hilfsfunktion, die sie vor dem Laden setzt.
*   **Warum:** Z2, also der Nachweis, dass alte Daten jeden Umbau überleben.

##### 6. `e2e/smoke.spec.ts` (Neu)

*   **Art:** E2E-Test.
*   **Änderung:** Für jede der URLs `/`, `/?course=leckhampton`, `/?theme=christmas`, `/?scenery` und ab M6d `/?course=wienerwald`:
    *   kein `pageerror`;
    *   der Canvas ist nicht leer (ein Pixel-Mittelwert ungleich der Hintergrundfarbe);
    *   `window.ride.dist` steigt mit 200 W auf dem Schieberegler innerhalb von 5 s.
*   **Warum:** Die Prüfung „Programm geht noch“ aus Z1.

##### 7. `e2e/ride-end.spec.ts` (Neu)

*   **Art:** E2E-Test.
*   **Änderung:** Mit Fake-Uhr (`page.clock`) 6 Minuten fahren, dann „Stop“ drücken. Geprüft wird:
    *   Die Zusammenfassung ist sichtbar.
    *   Der TCX-Download lässt sich als XML einlesen und hat mindestens 300 Trackpoints.
    *   Der Eintrag in der Fahrtenliste ist da.
    *   Der Ghost ist gespeichert.
*   **Warum:** Z1 und CUJ 1.

##### 8. `e2e/legacy-data.spec.ts` (Neu)

*   **Art:** E2E-Test.
*   **Änderung:** Startet mit dem Fixture aus `storage.ts`. Geprüft wird:
    *   Die Fahrtenliste zeigt 3 Einträge mit den richtigen Summen.
    *   Der Ghost-Knopf ist aktiv.
    *   Der Trainer-Knopf zeigt „Reconnect trainer“.
    *   Der Steigungswert ist übernommen.
*   **Warum:** Z2.

##### 9. `e2e/trainer.spec.ts` (Neu)

*   **Art:** E2E-Test.
*   **Änderung:** Der Fake-Trainer (FTMS) verbindet sich, die angezeigte Leistung folgt den Fake-Werten, und am Control Point kommt eine Steigung an. Nach einer Trennung wird automatisch neu verbunden. Für den Trainer nur mit Cycling Power steht „Trainer: power only“.
*   **Warum:** Schützt die Trainer-Logik vor dem Zerlegen in M4.

##### 10. `e2e/remote-hooks.spec.ts` (Neu)

*   **Art:** E2E-Test.
*   **Änderung:** Lädt `remote/remote-laptop.js` zusätzlich, mit gemocktem `/api/remote/*`. Geprüft wird:
    *   `window.rideRemote` existiert.
    *   Ein gemockter Tap `gear+` ändert den Gang.
    *   `weather:rain` ändert das Wetter.
    *   Alle IDs, die der Schalthebel benutzt, existieren.
*   **Warum:** Risiko 5 aus dem Brief, damit der Schalthebel nicht still kaputtgeht.

##### 11. `.gitignore` (Ändern)

*   **Änderung:** Neu ignoriert werden `node_modules/`, `build/`, `coverage/`, `test-results/`, `playwright-report/`, `supabase/.temp/` und `tools/.cache/`.
*   **Warum:** Erzeugte Dateien gehören nicht ins Repo.

##### 12. `deploy.sh` (Ändern)

*   **Änderung:**
    *   In M1 kommt vor dem Kopieren `npm ci && TARGET=legacy npm run e2e` dazu. Bei Fehlern wird abgebrochen.
    *   Die aktuelle Live-Version wird vorher mit `sf` ausgegeben und in `deploy.log` notiert, damit `sf rollback` bereitsteht.
    *   Ab M3 komplett umgestellt, siehe dort.
*   **Warum:** Z1, die Deploy-Sperre.

#### M2: Design-Regeln

##### 13. `DESIGN.md` (Neu)

*   **Art:** Verbindliche Design-Regeln, eine Seite, auf Englisch wie die README.
*   **Änderung:** Aus dem tatsächlichen CSS abgeleitet:
    *   **Farben:** Hintergrund `#0b0a09`, Panel-Basis `rgb(20,16,12)` in den Stufen `.45`, `.72`, `.8` und `.9`, Text `#fff`, Akzent `#ffcf8f`, Warnung `#ffb347`, OK `#6fd6ae`, Ghost `#cfe4ff`, Ladetext `#cdb99a`.
    *   **Schrift:** System-Stack, 14 px / 500, `tabular-nums` für Zahlen.
    *   **Zahlen:** groß 28–30 px / 300.
    *   **Labels:** 10–11 px, uppercase, Laufweite `.12–.16em`, Deckkraft `.7–.75`.
    *   **Panels:** Radius 14 px (Dialog 18 px), Rand `1px rgba(255,255,255,.3)`, `backdrop-filter: blur(8px)`.
    *   **Knöpfe:** Pillenform `999px`, Zustände normal, hover, `.on` und primär (Akzent gefüllt, dunkler Text).
    *   **Abstände, Statuspunkte** (`.dd ok/warn`), **Toast**.
    *   **Neu:** sechs Trikotfarben für Mitfahrer, die sich gegen Gras, Asphalt und Himmel abheben und von Ghost und Pacer unterscheidbar sind, sowie das Namensschild (Panel-Stil, 11 px, uppercase).
    *   **Regeln:** Nur Variablen aus `tokens.css`. Kein neuer Farbwert ohne Eintrag hier. Neue Panels erweitern `.panel`. Texte auf Englisch und kurz, wie die bestehende UI.
*   **Warum:** Z4, damit jedes Feature gleich aussieht.

##### 14. `src/styles/tokens.css` (Neu, in M2 zuerst als `<style>`-Block in `index.html`)

*   **Änderung:** CSS-Variablen in `:root` für jeden Wert aus `DESIGN.md`, zum Beispiel `--c-accent`, `--panel-bg-2`, `--radius-panel`, `--font-label`, `--jersey-1` bis `--jersey-6`.
*   **Warum:** Eine Quelle für alle Werte.

##### 15. `index.html` und `remote/remote-laptop.js` (Ändern)

*   **Änderung:** Jede Farbe, jeder Radius und jede Laufweite im CSS wird durch `var(--…)` ersetzt. Das gilt auch für die 5 festen Farbwerte im CSS, das `remote-laptop.js` einfügt. Fehlt eine Variable, fällt das Skript auf seinen bisherigen Wert zurück (`var(--c-accent, #ffcf8f)`), damit die Handyseite `remote.html` ohne `tokens.css` gleich aussieht. Optisch ändert sich nichts.
*   **Warum:** Z4. Ohne die Umstellung von `remote-laptop.js` schlägt `e2e/design.spec.ts` ab M3 fehl, weil das Skript dann immer geladen wird. Die E2E-Tests aus M1 müssen weiter grün sein.

##### 16. `e2e/design.spec.ts` (Neu)

*   **Änderung:** Liest alle Stylesheets der Seite und schlägt fehl, wenn eine Regel einen Farbwert (`#…`, `rgb(`, `rgba(`) außerhalb von `tokens.css` enthält. Ersatzwerte innerhalb von `var(--name, …)` sind erlaubt.
*   **Warum:** Setzt Z4 automatisch durch.

#### M3: Vite, TypeScript, Vitest

##### 17. `package.json` (Ändern)

*   **Änderung:**
    *   **Abhängigkeiten:** `three@0.160.0` exakt.
    *   **Dev-Abhängigkeiten:** `vite`, `typescript`, `vitest`, `@vitest/coverage-v8`, `@types/three@0.160.0`, `eslint`, `typescript-eslint`, `fake-indexeddb`.
    *   **Skripte:**
        *   `dev`: Vite
        *   `build`: `vite build`
        *   `typecheck`: `tsc --noEmit`
        *   `lint`: eslint
        *   `test`: `vitest run --coverage`
        *   `e2e`: playwright
        *   `verify`: alle Prüfungen in Reihenfolge
*   **Warum:** Der gesetzte Techstack.

##### 18. `vite.config.ts` (Neu)

*   **Änderung:**
    *   `build.outDir = 'build'`, `emptyOutDir: true`. Es wird nur `build/` geleert, nie `dist/`.
    *   `publicDir = 'public'`.
    *   `define.__BUILD_ID__` aus Git-Hash und Zeit.
    *   Der Dev-Server leitet `/api/remote` nicht weiter, lokal bleibt der Schalthebel still.
*   **Warum:** Risiken beim Deploy aus dem Brief.

##### 19. `vitest.config.ts` (Neu)

*   **Änderung:**
    *   Die Umgebung ist `node`. Die Speicher-Tests nutzen `happy-dom` (als Dev-Abhängigkeit) und `fake-indexeddb`.
    *   Abdeckung `v8` mit Grenze 90 % Zeilen für `src/core`, `src/course`, `src/devices/parse`, `src/export`, `src/storage`, `src/net/peers.ts`, `src/net/sync.ts` und `src/diag`.
*   **Warum:** Z3.

##### 20. `tsconfig.json` (Neu)

*   **Änderung:** `strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`, `types: ["vite/client"]`, eigene Typen für `navigator.bluetooth` in `src/types/web-bluetooth.d.ts`.
*   **Warum:** Option A, TypeScript mit Typprüfung.

##### 21. `eslint.config.js` (Neu)

*   **Änderung:**
    *   `typescript-eslint` recommended.
    *   Verboten sind `innerHTML`, `outerHTML` und `insertAdjacentHTML` (über `no-restricted-properties`) und ein leeres `catch` ohne Meldung an `diag`.
    *   In `src/main.ts`, `src/scene/**` und `src/core/**` ist der Import von `@supabase/*` verboten.
*   **Warum:** Sicherheit und Z5, durchgesetzt durch Werkzeuge statt durch Disziplin.

##### 22. `index.html` (Ändern)

*   **Änderung:**
    *   Das Import-Map für das CDN und das Inline-Modul entfallen. Stattdessen `<script type="module" src="/src/main.ts">`.
    *   Das CSS wandert nach `src/styles/app.css`.
    *   Das Markup bleibt mit allen IDs erhalten.
    *   `<script src="/remote-laptop.js" defer>` steht fest im HTML.
*   **Warum:** Vite-Einstieg. Die IDs bleiben für den Schalthebel und die Tests erhalten.

##### 23. `src/main.ts` (Neu)

*   **Änderung:** Der bisherige Inline-Code wird 1:1 übernommen, mit Typen auf `any` nur dort, wo es in M3 nötig ist, plus `// TODO(M4)`. Three wird aus `three` importiert, die Addons aus `three/examples/jsm/…`. Der Zweig `?embedded` und `textures.js` entfallen.
*   **Warum:** Erst umziehen, dann zerlegen. So lässt sich ein Fehler eindeutig einem Schritt zuordnen.

##### 24. `public/textures/*.jpg`, `public/courses/…` (Verschieben aus `assets/`)

*   **Änderung:**
    *   Die Texturen werden mit `git mv` verschoben.
    *   `leckhampton.js` und `leckhampton_osm.js` liegen bis M5 unverändert unter `public/courses/legacy/`.
    *   Die URL `?v=DATA` bleibt.
*   **Warum:** Statische Dateien werden nicht gebündelt.

##### 25. `assets/textures.js` (Löschen)

*   **Warum:** Wird nur für `file://` gebraucht, das ist ein Nicht-Ziel. Spart 21 MB.

##### 26. `public/remote.html`, `public/remote-laptop.js` (Verschieben aus `remote/`)

*   **Änderung:** `git mv`. `remote/server/index.ts`, `remote/sf.jsonc` und `remote/package.json` bleiben in `remote/`.
*   **Warum:** Vite liefert sie unverändert aus. Das Einfügen per `sed` entfällt.

##### 27. `deploy.sh` (Ändern)

*   **Änderung:**
    1.  `npm ci`
    2.  `npm run verify`
    3.  `TARGET=build npm run e2e`
    4.  Leeren von `dist/` außer `.git` und `.spacefast`
    5.  `cp -R build/. dist/`
    6.  Relay-Dateien aus `remote/` nach `dist/`: `sf.jsonc`, `package.json`, `server/index.ts`
    7.  Commit, `sf publish`
    8.  `TARGET=live npx playwright test e2e/smoke.spec.ts`

    Schlägt Schritt 8 fehl, druckt das Skript den Rollback-Befehl mit der notierten Version.
*   **Warum:** Z1. Die Live-Prüfung erkennt Probleme, die nur auf Spacefast auftreten.

##### 28. `remote/sf.jsonc` (Ändern, nur nach der Probe)

*   **Änderung:** Den Eintrag `client` auf den tatsächlichen Stand bringen oder entfernen. Das entscheidet die Probe-Veröffentlichung (offene Frage 1).
*   **Warum:** Er verweist heute auf eine Datei, die es nicht gibt.

##### 29. `README.md` (Ändern)

*   **Änderung:**
    *   „Run it locally“ wird zu `npm install`, `npm run dev`.
    *   Der Abschnitt „Layout“ wird auf `src/`, `public/`, `e2e/` und `supabase/` aktualisiert.
    *   `textures.js` wird nicht mehr erwähnt.
    *   Ein Verweis auf `DESIGN.md` kommt dazu.
*   **Warum:** Die Anleitung muss stimmen.

##### 30. `remote/README.md` (Ändern)

*   **Änderung:** Neue Pfade (`public/remote*.html|js`). Das `sed`-Einfügen entfällt.

#### M4: Zerlegung in Module mit Unit-Tests

Für jedes Modul gilt: Code aus `src/main.ts` herausschneiden, Typen ergänzen, Tests schreiben und danach `npm run verify` laufen lassen, inklusive der E2E-Tests aus M1. Ein Modul pro Commit.

##### 31. `src/state.ts` (Neu)

*   **Änderung:** Typ `RideState` für das heutige `st`, mit Feldern wie `s`, `dist`, `time`, `work`, `climb`, `track`, `w`, `src` und den Callback-Feldern. Dazu `createState()`. `window.ride = st` wird hier gesetzt, mit einem Kommentar, der auf die Schnittstelle in `public/remote-laptop.js` verweist.
*   **Warum:** Die globalen Variablen werden zu einem typisierten Objekt. Die Schnittstelle zum Schalthebel ist dokumentiert.

##### 32. `src/core/physics.ts` (Neu) und `src/core/physics.test.ts` (Neu)

*   **Änderung:**
    *   Die Tempo-Formel, die heute doppelt vorkommt (Zeilen ~2207 und ~2303), wird zu einer Funktion `speedFor(watts, grade, opts)`.
    *   `step(state, dt, input)` macht den Schritt der Physik: Gefälle zählt halb, gebremst wird über 54 km/h.
    *   **Tests:** flach, Anstieg, Abfahrt, Bremsgrenze, 0 W, sehr großes `dt`.
*   **Warum:** Eine Quelle für die Physik bei Fahrer, Pacer, Ghost und beim Vorausrechnen der Mitfahrer.

##### 33. `src/core/loop.ts` (Neu) und `src/core/loop.test.ts` (Neu)

*   **Änderung:** `wrap(s, L)`, `signedGap(a, b, L)` mit Ergebnis zwischen −L/2 und +L/2, und `totalU(lap, s, L)`.
*   **Tests:** beide Seiten der Startlinie, genau L/2, negative Werte und eine Rundenlänge, die keine ganze Zahl ist.
*   **Warum:** Risiko 4, die Naht an der Startlinie.

##### 34. `src/core/ride-id.ts` (Neu) und Test (Neu)

*   **Änderung:** `newRideId()` liefert eine UUID über `crypto.randomUUID`. Log, Ghost (`traceId`), TCX und Server benutzen dieselbe ID.
*   **Warum:** Eine ID für Fahrtenliste, Ghost, TCX, Sync und Strava.

##### 35. `src/core/ghost-rules.ts` (Neu) und Test (Neu)

*   **Änderung:** Die heutige Regel `keepGhost` als reine Funktion `shouldKeep(trace, best, sameRide)`: mindestens 300 s, höchstens 10800 s, schneller oder längere Spur derselben Fahrt. Dazu `ghostKmh`.
*   **Tests:** jede Bedingung einzeln.

##### 36. `src/core/pacer.ts`, `src/core/gap-text.ts` (Neu) und Tests (Neu)

*   **Änderung:** Pacer-Logik und Lückentext (`gapText`) als reine Funktionen.

##### 37. `src/course/route.ts` (Neu) und Test (Neu)

*   **Änderung:**
    *   In M4: Kapselung der heutigen Kurve (`at(s)`, `LEN`) und von `bngToLatLon`.
    *   In M5: Umstellung auf die Arrays aus `course.json`, mit Binärsuche über `s[]`, linearer Interpolation und `latLonAt(s)`.
*   **Tests:**
    *   `bngToLatLon` gegen 3 bekannte Punkte.
    *   `at(s)` an den Enden.
    *   Länge gleich dem letzten `s[]`.
    *   Wrap.

##### 38. `src/devices/parse/ftms.ts`, `cycling-power.ts`, `heart-rate.ts` (Neu) und Tests (Neu)

*   **Änderung:** Reine Funktionen `DataView → { watts?, cadence?, hr? }`.
    *   FTMS liest alle Flags in der richtigen Reihenfolge, inklusive Trittfrequenz.
    *   Cycling Power liest Flags und Kurbeldaten und rechnet die Trittfrequenz aus zwei Messungen, auch wenn ein Zähler überläuft (16 Bit).
    *   Heart Rate liest 8 oder 16 Bit.
*   **Tests:** mit festen Byte-Folgen nach der Bluetooth-Spezifikation, plus je einer echten Aufnahme, falls vorhanden.
*   **Warum:** Fehler in der Byte-Auswertung zeigen falsche Watt an, und das darf nicht passieren.

##### 39. `src/devices/connection.ts` (Neu) und Test (Neu)

*   **Änderung:** Eine Klasse `DeviceConnection` mit:
    *   Zustandsautomat `idle | connecting | live | stale | retrying | failed`;
    *   `lastDataAt`;
    *   Neuverbinden mit Backoff (1, 2, 4, 8 und 15 s, danach `failed`);
    *   `remember(key)` und `rejoin()` über `getDevices`.
*   **Tests:** mit einem Fake-Device, für jeden Zustandsübergang, mit Fake-Uhr.
*   **Warum:** Eine Logik für Trainer, Brustgurt und Controller.

##### 40. `src/devices/trainer.ts`, `controller.ts` (Neu)

*   **Änderung:** Der heutige Trainer-Code (`useTrainer`, Senden der Steigung, Steigungsanteil) und der Code des Lenker-Controllers, beide auf `DeviceConnection` umgestellt. `useTrainer` bleibt über `window.ride` erreichbar, weil die E2E-Tests es nutzen.

##### 41. `src/export/tcx.ts` (Neu) und Test (Neu)

*   **Änderung:** `rideToTcx(ride, course)` setzt Positionen über `course.latLonAt`, sonst ohne Position. `HeartRateBpm` und `Cadence` werden nur geschrieben, wenn vorhanden. `Notes` kommt aus dem Kursregister.
*   **Tests:** gültiges XML gegen die TCX-Schema-Struktur (Pflichtelemente), Fahrt mit und ohne Herzfrequenz, Valley ohne lat/lon.

##### 42. `src/storage/keys.ts`, `log.ts`, `ghost.ts`, `prefs.ts`, `migrate.ts`, `idb.ts` (Neu) und Tests (Neu)

*   **Änderung:**
    *   `keys.ts` listet die eingefrorenen Schlüssel als Konstanten.
    *   `log.ts` liest `{t,c,m,s}` und schreibt künftig `{t,c,m,s,id?,w?,climb?,hr?,cad?}`, mit höchstens 300 Einträgen.
    *   `ghost.ts` liest `{t,d[]}` und schreibt `{t,d[],v?}`.
    *   `prefs.ts` verwaltet Steigungsanteil, Trainer, Willkommen und Brustgurt.
    *   `migrate.ts` liest alte Formate, schreibt aber nie in altem Format zurück.
    *   `idb.ts` verwaltet in IndexedDB den Store `tracks` (ride id → Spur) und `outbox`.
    *   Jeder Schreibfehler geht an `diag`.
*   **Tests:**
    *   Ein Fixture mit den alten Formaten, das gleiche wie im E2E-Test.
    *   Lesen, dann Schreiben, dann Lesen ergibt dieselben Werte.
    *   Ein voller Speicher, also ein Fehler bei `setItem`, wird gemeldet und wirft nicht.
*   **Warum:** Z2.

##### 43. `src/diag/ring.ts`, `build-id.ts` (Neu) und Tests (Neu)

*   **Änderung:**
    *   Ein Ringpuffer mit 200 Einträgen `{t, kind, msg}`.
    *   `report(kind, err)`.
    *   Globale Handler für `error` und `unhandledrejection`.
    *   `copyText()`.
*   **Warum:** Beobachtbarkeit.

##### 44. `src/scene/*.ts` (Neu)

*   **Änderung:** Die Abschnitte für Renderer, Himmel, Gelände, Straße, Gras, Weide, Weihnachten, Kiefern, Gebäude, Wolken, Steinbruchrauch, Wetter, Cockpit und Linse werden 1:1 übernommen. Jedes Modul exportiert `build(scene, course, opts)` und gegebenenfalls `update(dt, st)`. `riders.ts` enthält `buildRider(who, { kind: 'self'|'pacer'|'ghost'|'peer', color, name })`.
*   **Warum:** Übersicht. Getestet wird über die E2E-Smoke-Tests, nicht mit Unit-Tests (Nicht-Ziel).

##### 45. `src/ui/*.ts`, `src/audio/*.ts`, `src/voice/voice.ts` (Neu)

*   **Änderung:** HUD, Menü, Geräte-Panel, Zusammenfassung, Toast, Hilfe, Fahrtenliste, Geräusche und Sprachsteuerung werden 1:1 übernommen. Die Fahrtenliste wird dabei von `innerHTML` auf DOM mit `textContent` umgestellt.
*   **Warum:** Übersicht und Sicherheit.

##### 46. `src/main.ts` (Ändern)

*   **Änderung:** Am Ende von M4 nur noch die Startreihenfolge:
    1.  Diagnose
    2.  Kurs laden
    3.  Szene bauen
    4.  Zustand
    5.  Eingabe
    6.  UI
    7.  Schleife

    Jedes Bild läuft in `try/catch`, Fehler gehen an `diag`.

#### M5: Kursregister und Kursdaten v2

##### 47. `tools/build_course.py` (Neu)

*   **Art:** Python-Bauskript, nur Standardbibliothek wie heute.
*   **Änderung:** Liest eine Konfiguration pro Kurs aus `tools/courses/<id>.json` und erzeugt `public/courses/<id>/course.json` und `heights.bin` im Format v2.
    *   **Quelle der Strecke:** `gpx`, `osrm-waypoints` (heutiges Leckhampton) oder `procedural` (Valley, gleiche Formeln wie heute).
    *   **Höhenquelle über einen Adapter:** `ea-lidar-wcs` (heute) oder `at-dgm` (M6d).
    *   **Weitere Schritte:**
        *   Glätten der Strecke.
        *   Interpolation über Brücken aus OSM (`bridge=yes`).
        *   Rundenschluss: Start und Ende werden verbunden, wenn sie weniger als 50 m auseinanderliegen.
        *   Gröberes Gelände außerhalb von 300 m um die Straße.
        *   Größenprüfung: Abbruch bei mehr als 4 MB.
*   **Warum:** Ein Werkzeug statt drei Kopien. Das ist Ziel Z11.

##### 48. `tools/courses/valley.json`, `leckhampton.json` (Neu)

*   **Änderung:** Konfiguration der bestehenden Kurse. Leckhampton übernimmt Wegpunkte, Ausschnitt und Credits aus `build_leckhampton.py`.

##### 49. `tools/test_build_course.py` (Neu)

*   **Art:** Python-Unit-Test mit `unittest`, wird in `npm run verify` mit `python3 -m unittest` ausgeführt.
*   **Änderung:**
    *   Glättung, Rundenschluss und Brücken-Interpolation an synthetischen Strecken.
    *   Das Format von `course.json` wird gegen ein kleines Schema geprüft.
    *   Die umgewandelte Leckhampton-Länge weicht höchstens 1 m von der alten ab.

##### 50. `tools/build_leckhampton.py`, `tools/build_leckhampton_osm.py` (Löschen nach Umwandlung)

*   **Warum:** Durch `build_course.py` ersetzt. Erst löschen, wenn Test 49 grün ist.

##### 51. `public/courses/valley/*`, `public/courses/leckhampton/*` (Neu, erzeugt) und `public/courses/legacy/` (Löschen)

*   **Warum:** Kursdaten im neuen Format.

##### 52. `src/course/registry.ts`, `format.ts` (Neu) und Tests (Neu)

*   **Änderung:**
    *   `registry.ts` enthält das Register laut technischem Plan.
    *   `format.ts` lädt `course.json` und `heights.bin` und prüft Version, Arraylängen und monotones `s[]`. Bei Fehlern gibt es eine verständliche Meldung statt eines schwarzen Bildschirms.
    *   `?course=` mit einer unbekannten ID fällt auf `valley` zurück, wie heute.
*   **Warum:** Kursregister. Das Label „Alps“, `real` und `START` entfallen.

##### 53. `src/scene/*.ts`, `src/ui/*.ts` (Ändern)

*   **Änderung:** `real ? … : …` wird durch Eigenschaften aus dem Register ersetzt: `side`, `scenery[]` und `region`. `LANE` richtet sich nach `side`.

##### 54. `src/storage/ghost.ts` (Ändern)

*   **Änderung:** Ghosts tragen künftig `v`. Ein Ghost ohne `v` gilt als Version 1 und wird nur angeboten, wenn sich die Länge laut Register um höchstens 1 m unterscheidet.

#### M6a: Herzfrequenz und Trittfrequenz

##### 55. `src/devices/heart-rate.ts` (Neu)

*   **Änderung:** Der Brustgurt über `DeviceConnection` und `parse/heart-rate.ts`, gespeichert unter `golden-hour-ride-hr`.

##### 56. `src/ui/devices-panel.ts` (Ändern)

*   **Änderung:** Neue Zeile „Heart rate“ mit Statuspunkt und Knopf „Connect“, später „Reconnect“, im bestehenden Stil.

##### 57. `src/ui/hud.ts`, `index.html` (Ändern)

*   **Änderung:** Neue Kacheln `#h-hr` (bpm) und `#h-cad` (rpm), sichtbar nur bei einer Quelle, die gerade Daten liefert. Ist die Quelle `stale`, steht „–“.

##### 58. `src/state.ts`, `src/export/tcx.ts`, `src/scene/riders.ts` (Ändern)

*   **Änderung:** Die Spur bekommt die Felder `hr` und `cad`. TCX schreibt beide. Die Beinbewegung folgt der echten Trittfrequenz, sonst wie heute 85 rpm.

##### 59. `e2e/sensors.spec.ts` (Neu)

*   **Änderung:** CUJ 4 mit Fake-Trainer und Fake-Brustgurt. Geprüft werden die HUD-Werte, die Werte in TCX, das Neuladen mit „Reconnect“ und das Neuverbinden nach einer Trennung.

#### M6b: Minimap

##### 60. `src/ui/minimap.ts` (Neu) und `src/ui/minimap-math.ts` (Neu, rein) mit Test

*   **Änderung:**
    *   `minimap-math.ts` rechnet Kurs-x/z in Kartenpixel um, mit Rand, Seitenverhältnis und Drehung nach Norden.
    *   `minimap.ts` zeichnet die Strecke einmal in ein Offscreen-Canvas und pro Bild nur die Punkte. Es wird mit H und mit `?scenery` ausgeblendet.

##### 61. `index.html`, `src/styles/app.css` (Ändern)

*   **Änderung:** `<canvas id="minimap">` im Panel-Stil laut `DESIGN.md`.

##### 62. `e2e/minimap.spec.ts` (Neu)

*   **Änderung:** Die Minimap ist sichtbar und mit H wieder verborgen. Der eigene Punkt bewegt sich, wenn die Distanz steigt (Pixelvergleich nur innerhalb der Minimap).

#### M6c: Titelbildschirm (lokal)

##### 63. `src/ui/title.ts` (Neu) und `src/ui/title-logic.ts` (Neu, rein) mit Test

*   **Änderung:**
    *   `title-logic.ts` enthält `shouldShowTitle(url)` (keine der Parameter `course`, `theme`, `scenery`, `hills`, `join`) und `recentRides(log, n)` mit Formatierung und alten Einträgen.
    *   `title.ts` ist das Overlay mit Fahrtenliste, Kurswahl, „Ride again“ und einem Platzhalter für die Online-Liste und den Login. Die erste Willkommensabfrage zieht hierher um.

##### 64. `e2e/title.spec.ts` (Neu)

*   **Änderung:** CUJ 6. Mit dem Fixture zeigt `/` den Titelbildschirm. `/?course=leckhampton` zeigt ihn nicht. „Ride again“ lädt den letzten Kurs.

#### M6d: Wienerwald

##### 65. `tools/courses/wienerwald.json` (Neu)

*   **Änderung:**
    *   Quelle `gpx` mit `tools/sources/wienerwald.gpx`.
    *   Höhenquelle `at-dgm`.
    *   `side: right`.
    *   Scenery nur Bäume und Gebäude, keine Schafe und keine Heuhaufen.
    *   Credits für OSM und die österreichischen Geländedaten.

##### 66. `tools/sources/wienerwald.gpx` (Neu)

*   **Änderung:** Die hochgeladene GPX ohne `<time>`-Elemente. Ein Testfall in `test_build_course.py` prüft, dass keine Zeitstempel enthalten sind.

##### 67. `tools/build_course.py` (Ändern)

*   **Änderung:** Adapter `at-dgm`. Datensatz und Lizenz kommen aus offener Frage 3.

##### 68. `public/courses/wienerwald/*` (Neu, erzeugt)

##### 69. `src/course/registry.ts`, `README.md` (Ändern)

*   **Änderung:** Eintrag `wienerwald` im Register, Credits in der README.

##### 70. `e2e/smoke.spec.ts` (Ändern)

*   **Änderung:** `/?course=wienerwald` wird in die Liste der geprüften URLs aufgenommen. Geprüft wird außerdem, dass der Fahrer auf der rechten Straßenseite fährt (`window.ride` liefert das Vorzeichen der Spur).

#### M7: Supabase, Login, Sync

##### 71. `supabase/config.toml` (Neu)

*   **Änderung:**
    *   Lokale Entwicklung mit der Supabase-CLI.
    *   Auth mit E-Mail und Passwort sowie Magic Link.
    *   `site_url` und die Redirect-Allow-List auf `https://golden-hour-ride.space.fast` und `http://localhost:5173`.

##### 72. `supabase/migrations/0001_profiles_rides.sql` (Neu)

*   **Änderung:**
    *   Tabellen `profiles`, `rides` und `strava_tokens` laut technischem Plan.
    *   RLS ist überall aktiv, mit Policies nur über `auth.uid()`.
    *   `strava_tokens` bekommt keine Policy für `anon` oder `authenticated`.
    *   Storage-Bucket `tracks` mit Pfad-Policy `<auth.uid()>/…`.
    *   Ein Trigger legt beim Anlegen eines Nutzers das Profil an.

##### 73. `supabase/tests/rls.sql` (Neu)

*   **Art:** pgTAP-Test (`supabase test db`).
*   **Änderung:** User A kann Fahrten von B weder lesen noch schreiben. Niemand außer der Service-Rolle liest `strava_tokens`. Profile sind für Eingeloggte lesbar, aber nur selbst schreibbar.

##### 74. `supabase/README.md` (Neu)

*   **Änderung:** Betriebsanleitung für das selbst gehostete Supabase:
    *   Secrets ersetzen.
    *   HTTPS und WSS über einen Reverse Proxy.
    *   SMTP mit SPF und DKIM.
    *   Nächtlicher `pg_dump` mit Kopie an einen anderen Ort und einem Wiederherstellungstest.
    *   Uptime-Check.
    *   Migrationen anwenden.
*   **Warum:** Der Autor betreibt den Server allein. Ohne Anleitung ist das ein Risiko.

##### 75. `.env.example` (Neu)

*   **Änderung:** `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY`. Die echten Werte stehen in `.env.local`, ignoriert über `.gitignore`.

##### 76. `package.json` (Ändern)

*   **Änderung:** Abhängigkeit `@supabase/supabase-js`. Dev-Abhängigkeit `supabase` (CLI). Skripte `db:start`, `db:reset`, `db:test` und `e2e:net`.

##### 77. `src/net/client.ts`, `auth.ts`, `sync.ts` (Neu) und Tests für `sync.ts` (Neu)

*   **Änderung:**
    *   `client.ts` liefert mit `getClient()` ein `import()` mit Zeitlimit von 5 s und gibt bei Fehlern `null` zurück.
    *   `auth.ts` enthält Login, Logout, Registrierung, die Sitzung und das Profil mit Anzeigename und Trikot.
    *   `sync.ts` leert den Ausgang mit Upsert auf `rides.id` und lädt die Spur nach Storage. Bei Fehlern versucht es es später wieder (Backoff, `online`-Event). Beim ersten Login wird gefragt, ob lokale Fahrten hochgeladen werden sollen.
*   **Tests:** `sync.ts` mit einem Fake-Client: Erfolg, Netzfehler, doppeltes Senden und Abbruch mitten im Ausgang.

##### 78. `src/ui/login.ts`, `status-dot.ts` (Neu)

*   **Änderung:**
    *   `login.ts` ist ein Panel im Stil laut `DESIGN.md` mit E-Mail, Passwort, „Send magic link“ und Anzeigename beim ersten Login.
    *   `status-dot.ts` zeigt `ok` (verbunden), `warn` (offline oder neuer Versuch), oder ist versteckt, wenn man nicht eingeloggt ist.

##### 79. `src/ui/done.ts` (Ändern)

*   **Änderung:** Nach „Stop“ geht die Fahrt in den Ausgang. Eine Zeile zeigt „Saved“, „Will upload when online“ oder ist leer, wenn man nicht eingeloggt ist.

##### 80. `e2e/fixtures/supabase.ts` (Neu)

*   **Änderung:** Hilfen für das Projekt `net`: `supabase db reset` vor der Suite, Testnutzer über die Admin-API anlegen, sich einloggen.

##### 81. `e2e/offline.spec.ts` (Neu)

*   **Änderung:** CUJ 1. Eine gespeicherte Sitzung ist vorhanden, der Supabase-Host ist blockiert. Geprüft wird:
    *   Das erste Bild kommt in unter 3 s.
    *   Der Statuspunkt ist `warn`.
    *   Nach einer Fahrt liegt sie im Ausgang.
    *   Nach dem Entsperren wird sie hochgeladen. Das prüft das Projekt `net`.

##### 82. `e2e/auth.spec.ts` (Neu, Projekt `net`)

*   **Änderung:** Registrierung, Login, Anzeigename setzen, Logout, ein abgelaufenes Token offline (keine Abmeldung) und der Upload lokaler Fahrten nach der Abfrage.

#### M8: Live-Mitfahrer

##### 83. `src/net/peers.ts` (Neu) und `peers.test.ts` (Neu)

*   **Änderung:** Rein. `ingest(msg)` mit Verwerfen veralteter `seq`, `predict(peer, now)` mit höchstens 2 s Vorausrechnung, `displayPos(peer, now)` mit 1 s Verzögerung, `status(peer, now)` mit `live`, `stale` (ab 5 s) und `gone` (ab 30 s), und die Behandlung von `jump`.
*   **Tests:** Naht an der Startlinie, veraltete und doppelte Nachrichten, Uhrenabweichung (der Empfänger rechnet mit der eigenen Empfangszeit), Sprung und Pause.

##### 84. `src/net/live.ts` (Neu)

*   **Änderung:**
    *   Kanal `ride:<course>:<version>` mit Presence (Name, Trikot, Build-ID) und Broadcast `pos` einmal pro Sekunde, zusätzlich sofort bei Skip.
    *   Kanal `lobby` mit `{course, version, s, ts}`.
    *   Über `visibilitychange` wird `paused` gesendet.
    *   Im Modus `?scenery` wird nie gesendet.
    *   Kanalzustände gehen an `diag`.

##### 85. `src/net/join.ts` (Neu) und Test (Neu)

*   **Änderung:**
    *   `joinTarget(url)` liest `join=<uid>`.
    *   `awaitPeer(uid, 3000)` wartet auf die Position.
    *   `joinPosition(peer, now, L)` gibt die vorausgerechnete Position minus 5 m zurück, über die Startlinie hinweg.
    *   Bei einer anderen Kursversion oder einem Fahrer ohne Meldung seit mehr als 5 s gibt es `null` mit Grund.
*   **Tests:** alle Fälle aus dem Brief.

##### 86. `src/scene/riders.ts` (Ändern)

*   **Änderung:** Mitfahrer bekommen Trikotfarbe, Namensschild (Sprite aus Canvas-Text oder ein DOM-Label, das auf den Bildschirm projiziert wird, im Stil laut `DESIGN.md`) und eine feste Spur nach der Reihenfolge in Presence. Ab `stale` wird ihre Deckkraft auf 0,4 gesetzt.

##### 87. `src/ui/hud.ts`, `minimap.ts`, `title.ts` (Ändern)

*   **Änderung:**
    *   Das HUD zeigt die Anzahl der Mitfahrer und die Lücke zum nächsten davor und dahinter.
    *   Die Minimap zeigt Punkte in Trikotfarbe.
    *   Der Titelbildschirm und das Menü bekommen eine Online-Liste mit „Start with <Name>“. Der Knopf ist deaktiviert, mit Grund, wenn `joinPosition` `null` liefert.

##### 88. `e2e/multiplayer.spec.ts` (Neu, Projekt `net`)

*   **Änderung:** Zwei Browserkontexte, A und B, mit Fake-Uhr pro Kontext.
    *   **CUJ 2:** B startet bei A. Der Abstand ist höchstens 20 m. Beide sehen einander in `window.ride.peers`. B überholt A, und das Vorzeichen der Lücke wechselt.
    *   **CUJ 3:** Das Netz von A wird blockiert. B sieht A nach 5 s `stale` und nach 30 s `gone`, und die Fahrt von B läuft weiter.

#### M9: Strava

##### 89. `supabase/functions/strava-connect/index.ts` (Neu)

*   **Änderung:** Tauscht den Code gegen Tokens (`POST https://www.strava.com/oauth/token`) und speichert sie in `strava_tokens`. Prüft das `state`-Feld gegen die Sitzung des Nutzers. `STRAVA_CLIENT_ID` und `STRAVA_CLIENT_SECRET` kommen aus den Secrets der Function.

##### 90. `supabase/functions/strava-upload/index.ts` (Neu)

*   **Änderung:**
    *   Prüft die Sitzung und dass die Fahrt dem Nutzer gehört.
    *   Erneuert das Token bei Bedarf.
    *   Lädt die Spur aus Storage und baut daraus TCX, mit derselben Logik wie `src/export/tcx.ts`, gemeinsam importiert über `supabase/functions/_shared/tcx.ts`, das aus `src/export/tcx.ts` reexportiert wird.
    *   `POST /api/v3/uploads` mit `data_type=tcx` und `sport_type=VirtualRide`, danach Status abfragen.
    *   Setzt `strava_status` und `strava_activity_id`. Den Fehler „duplicate“ zählt sie als Erfolg.

##### 91. `supabase/functions/_shared/tcx.ts` (Neu) und `supabase/functions/strava-upload/index.test.ts` (Neu, Deno-Test)

*   **Änderung:** Test mit gemocktem `fetch`: Erneuern des Tokens, Duplicate, fremde Fahrt (403), Strava nicht erreichbar.

##### 92. `src/strava/strava.ts` (Neu), `src/ui/done.ts`, `src/ui/title.ts` (Ändern)

*   **Änderung:**
    *   „Connect Strava“ im Profil startet den OAuth-Redirect zu Strava. Der Callback landet auf `/?strava=callback` und ruft `strava-connect` auf.
    *   Nach einer Fahrt zeigt „Upload to Strava“ den Status. „Download .tcx“ ist immer da.
    *   Der Titelbildschirm zeigt pro Fahrt einen Strava-Haken.

##### 93. `e2e/strava.spec.ts` (Neu, Projekt `net`)

*   **Änderung:** CUJ 5 mit gemockten Strava-Endpunkten (`page.route` und eine Mock-URL für die Function über eine Umgebungsvariable). Geprüft wird: verbinden, hochladen, beim zweiten Klick kein doppelter Upload, ohne Verbindung nur der Download.

### Verifikationsplan

*   **Build:** `npm run build`. Typprüfung mit `npm run typecheck` ohne Fehler.
*   **Unit-Tests:** `npm test` (Vitest mit Abdeckung), `python3 -m unittest discover tools`, `supabase test db` (RLS) und `deno test supabase/functions` (Strava).
*   **Statische Analyse:** `npm run lint` (eslint mit Verboten für `innerHTML`, leeres `catch` und Supabase im Startpfad) und `e2e/design.spec.ts` (keine Farbwerte außerhalb von `tokens.css`).
*   **Abdeckung:** mindestens 90 % Zeilen für die reinen Module, siehe `vitest.config.ts`. Die Grenze bricht den Build.
*   **E2E:**
    *   `npm run e2e` (Projekt `offline`) läuft in jedem Deploy.
    *   `npm run e2e:net` braucht `npm run db:start` (Docker) und läuft ab M7 ebenfalls in jedem Deploy.
    *   Nach der Veröffentlichung folgt ein Smoke-Test gegen die Live-URL.
*   **Manuell, einmal pro Meilenstein mit echter Hardware:**
    *   echter Trainer (FTMS) mit Steigung;
    *   echter Brustgurt (ab M6a);
    *   ab M8 zwei echte Rechner auf dem Wienerwald-Kurs.

    Die Ergebnisse werden in der Commit-Nachricht des Meilensteins festgehalten.
