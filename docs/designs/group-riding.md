# Golden Hour Ride: Gruppenfahrten

*   **Autor:** Lukas Spatschil
*   **Status:** Proposed
*   **Datum:** 2026-12-03 (überarbeitet nach dem Review vom 2026-12-02)

--------------------------------------------------------------------------------

## Überblick

Golden Hour Ride ist eine Indoor-Radfahrt im Browser. Die ganze App steckt heute in einer einzigen Datei, `index.html`, mit rund 2400 Zeilen:

*   Three.js für die 3D-Welt, geladen über das CDN jsDelivr.
*   Web Bluetooth für den Smart-Trainer und einen Lenker-Controller (Zwift-Ride-Lenker oder die App BikeControl, sichtbar mit `?controller`).
*   `localStorage` für Ghosts, Fahrtenliste und Einstellungen.

Begriffe aus dem heutigen Code:

*   **Ghost:** die eigene schnellste Fahrt auf einem Kurs, die als durchsichtiger Fahrer noch einmal neben einem fährt. Gespeichert wird nur die gefahrene Distanz pro Sekunde, `{t, d[]}`.
*   **Pacer:** ein computergesteuerter Fahrer mit gelb-orangem Trikot, der eine eingestellte Leistung fährt.
*   **Skip:** Die Pfeiltasten links und rechts versetzen den Fahrer um 250 m auf der Runde (`skip` in `index.html`).
*   **Handy-Schalthebel:** `remote/remote.html` läuft auf dem Handy, `remote/remote-laptop.js` im Browser der Fahrt. Beide tauschen Taps über ein kleines Relay aus, damit man vom Handy aus schaltet. Das Skript greift auf `window.ride` und auf feste DOM-IDs zu.

> **Stand 5. 12. 2026:** Die App wird nicht mehr auf Spacefast veröffentlicht. `deploy.sh` und die Abhängigkeit `spacefast` sind entfernt; wo sie gehostet wird und wo das Relay des Schalthebels läuft, ist offen. Was unten zu Spacefast, `deploy.sh` und `golden-hour-ride.space.fast` steht, ist überholt.

**Spacefast** war der Hosting-Dienst der App, `sf` sein Kommandozeilenwerkzeug. Spacefast baut auf seinen eigenen Servern aus einem Git-Repository. Deshalb macht `deploy.sh` aus `dist/` ein Git-Repository, committet dort und ruft `sf publish . --remote -y -m "<Nachricht>" --wait` auf. `dist/.spacefast` verknüpft den Ordner mit dem Live-Space. Jede Veröffentlichung geht sofort live. `sf rollback v<N>` stellt eine frühere Version wieder her. Das Relay für den Schalthebel ist ein kleiner Server (`remote/server/index.ts`) auf Spacefasts „Zero“-Laufzeit, konfiguriert in `remote/sf.jsonc`. Die Adresse ist `golden-hour-ride.space.fast`.

Dieses Dokument beschreibt, wie daraus eine App für eine kleine Gruppe von 2–5 Freunden wird. Wer gerade fährt, sieht die anderen auf der Strecke, kann bei ihnen einsteigen, sie überholen und ihnen folgen. Dazu kommen:

*   Login mit Konten, die der Autor anlegt, und Fahrten auf dem eigenen Server
*   Titelbildschirm mit den letzten Fahrten
*   Herzfrequenz und Trittfrequenz
*   Minimap
*   Strava-Upload
*   eine neue Strecke im Wienerwald

Die Arbeit ist in Meilensteine geteilt. Jeder lässt sich einzeln ausliefern, testen und zurückrollen. Die ersten Meilensteine bauen nichts Neues. Sie sichern das Bestehende mit Tests ab, stellen auf Vite um und zerlegen den Code in Module.

## Das Problem

*   **Fahren ist heute allein.** Der einzige Gegner ist der eigene Ghost oder der Pacer. Freunde, die zur selben Zeit fahren, sehen voneinander nichts.
*   **Herzfrequenz und Trittfrequenz fehlen.** Für Training und für Strava sind das Standardwerte. Trainer und Leistungsmesser liefern die Trittfrequenz oft schon mit, der Code wirft sie weg.
*   **Fahrten hängen am Browser.** Fahrtenliste und Ghost liegen nur im `localStorage` eines Geräts. Ein anderes Gerät, später auch die iOS-App, sieht sie nicht. Ein Upload zu Strava geht nur von Hand über eine heruntergeladene TCX-Datei.
*   **Es gibt keine Strecke in Österreich.** Vorhanden sind ein erfundenes Tal und eine Runde in England. Die Werkzeuge für echte Strecken funktionieren nur mit britischen Daten.
*   **Der Code lässt sich so nicht sicher erweitern.**
    *   Es gibt keinen einzigen Test.
    *   17 leere `catch {}`-Blöcke schlucken Fehler.
    *   `deploy.sh` veröffentlicht ohne Prüfung direkt live.
    *   Der Handy-Schalthebel hängt an internen IDs und an `window.ride`, ohne dass das irgendwo festgehalten ist.

    Wer darauf sechs Funktionen baut, riskiert genau das, was auf keinen Fall passieren darf: Das Programm geht nicht mehr.

**Lösung in einem Satz:** Erst das Bestehende mit Tests einfrieren und in testbare Module mit Vite zerlegen. Dann ein gemeinsames Kursdatenformat einführen, die Fahrten auf das eigene Supabase legen und darauf die Funktionen aufbauen.

## Ziele

*   **Z1, nichts geht kaputt.** Jede Auslieferung besteht automatisch die Prüfung „Programm geht noch“, bevor sie live geht. Ohne Bluetooth und mit einem Fake-Supabase gilt:
    *   Alle Kurse und Varianten (`/`, `?course=valley`, `?course=leckhampton`, `?course=wienerwald` ab M6d, `?course=seasons`, `?course=coast`, `?theme=christmas`, `?scenery`) laden ohne unbehandelten Fehler.
    *   Die Distanz steigt bei 200 W.
    *   „Stop“ zeigt die Zusammenfassung.
    *   Die TCX-Datei lässt sich einlesen.
*   **Z2, keine Fahrt geht verloren.**
    *   Bis M7 überstehen Fahrtenliste, Ghosts, Steigungsanteil, zuletzt verbundener Trainer und Willkommens-Merker jeden Meilenstein unverändert. Nachweis ist ein E2E-Test, der mit Speicherdaten im heutigen Format startet.
    *   Ab M7 liegen Fahrten und Ghosts nur auf dem Server. Eine Fahrt bleibt lokal im Puffer, bis der Server den Upload bestätigt hat. Ein Abbruch der Verbindung, ein Neuladen oder ein Absturz kostet höchstens die letzten 30 s.
    *   Die alten Schlüssel `golden-hour-ride-log` und `golden-hour-ride-ghost-*` werden beim ersten Login gelöscht, ohne Import. Das ist eine Entscheidung des Autors.
    *   Die Adresse `golden-hour-ride.space.fast` und die Schlüssel `golden-hour-ride-hills`, `-trainer` und `-welcomed` bleiben gleich.
*   **Z3, getestet.**
    *   Jedes Modul, das im Modulbaum als „rein“ markiert ist (ohne `three`, ohne DOM, ohne Netz), hat Unit-Tests mit mindestens 90 % Zeilenabdeckung. Die Liste in `vitest.config.ts` ist genau diese Menge.
    *   Jede Benutzerreise in diesem Dokument hat mindestens einen Playwright-Test.
    *   Bluetooth und Supabase werden in der Deploy-Prüfung durch Fakes ersetzt.
*   **Z4, einheitliches Aussehen.**
    *   `DESIGN.md` beschreibt Farben, Schrift, Panels, Knöpfe, Beschriftungen und Zahlen so, wie sie heute aussehen.
    *   Alle Farbwerte liegen als CSS-Variablen in `:root`.
    *   Ein Test schlägt fehl, wenn in CSS, `style`-Attributen oder `cssText` ein Farbwert außerhalb des Token-Blocks steht.
*   **Z5, Konto und Server.**
    *   Jede Fahrt braucht ein Konto. Konten legt der Autor an, es gibt keine Registrierung.
    *   Fahrtenliste, Ghost und Strava-Status kommen vom Server, auf jedem Gerät gleich.
    *   Fällt der Server während einer Fahrt aus, fährt man weiter. Die Fahrt wird hochgeladen, sobald er wieder da ist.
*   **Z6, Mitfahrer.**
    *   Eingeloggte Fahrer auf demselben Kurs sehen einander in der Welt und auf der Minimap.
    *   Die Abstände stimmen auch über die Startlinie hinweg.
    *   Welt, Minimap, Lücke im HUD und „Bei X starten“ nutzen dieselbe Position.
    *   Fahrer, deren letzte Meldung älter als 5 s ist, werden blass angezeigt und nach 30 s entfernt.
*   **Z7, bei einem Fahrer starten.**
    *   Aus einer Liste der Fahrer, die online sind, startet man direkt an der Position eines anderen.
    *   Der Startpunkt liegt höchstens 20 m hinter dem Fahrer, gemessen in einem E2E-Test mit zwei Browsern.
*   **Z8, Sensoren.**
    *   Die Herzfrequenz kommt von einem Bluetooth-Brustgurt.
    *   Die Trittfrequenz kommt aus Trainer oder Leistungsmesser.
    *   Beide stehen im HUD und landen in der TCX-Datei.
    *   Ein Gurt, der nicht mehr erreichbar ist, wird automatisch neu verbunden, so wie der Trainer heute.
*   **Z9, Titelbildschirm.** Beim Öffnen von `/` ohne Parameter erscheint eine Übersicht mit:
    *   den letzten 10 Fahrten vom Server (Kurs, Datum, Distanz, Zeit, Ø Watt, Höhenmeter);
    *   der Kurswahl;
    *   „Ride again“;
    *   der Liste der Fahrer, die online sind.
*   **Z10, Strava.**
    *   Wer sein Strava-Konto verbunden hat, lädt eine Fahrt mit einem Klick als virtuelle Fahrt hoch.
    *   Der TCX-Download steht immer und für alle zur Verfügung, auch für ältere Fahrten.
*   **Z11, Wienerwald.**
    *   Die rund 30 km lange Runde aus der GPX ist als dritter Kurs wählbar.
    *   Die Höhen stammen aus österreichischen Geländedaten.
    *   Gefahren wird rechts.
    *   `course.json` und `heights.bin` sind zusammen höchstens 4 MB groß.

## Nicht-Ziele

*   Pixelvergleiche und Unit-Tests der 3D-Darstellung selbst.
*   Fahren ohne Konto oder ohne erreichbaren Server beim Start.
*   Import der bisherigen lokalen Fahrten und Ghosts.
*   Registrierung, Magic Links, Passwort-Reset per Mail.
*   FIT-Export, denn Strava nimmt TCX.
*   Windschatten, Kollisionen, „Gruppe zusammenhalten“, Anti-Cheat und Server-seitige Positionsberechnung. Ein eingeloggter Fahrer kann fremde Positionen fälschen, das wird bewusst nicht verhindert.
*   Freundeslisten, Einladungen, Session-Links und Ghosts von Freunden.
*   Login über Strava oder andere Anbieter, und Strava-Daten zurücklesen.
*   Herzfrequenz an Mitfahrer senden.
*   Umzug des Handy-Schalthebels weg vom Spacefast-Relay.
*   Die iOS-App selbst. Hier werden nur die Datenformate so gewählt, dass sie sie nicht blockieren.
*   Öffnen der App direkt von der Festplatte (`file://`). `assets/textures.js` entfällt.

## Kritische Benutzerreisen (CUJs)

### CUJ 1: Solo fahren, der Server fällt unterwegs aus

*   **Given:** Ein Fahrer ist eingeloggt und hat auf Leckhampton schon eine Fahrt über 5 Minuten.
*   **When:** Er öffnet die Seite, wählt Leckhampton und den Ghost, verbindet den Trainer und fährt 10 Minuten. Nach 5 Minuten fällt der Server aus.
*   **Then:**
    *   Der Ghost seiner besten Fahrt fährt mit.
    *   Die Fahrt läuft ohne Unterbrechung weiter, der Statuspunkt wird gelb.
    *   Nach „Stop“ funktioniert der TCX-Download sofort. Die Zusammenfassung zeigt „Will upload when online“.
    *   Ist der Server wieder da, wird die Fahrt hochgeladen und erscheint auf dem Titelbildschirm, auch auf einem anderen Gerät.

### CUJ 2: Bei einem Freund einsteigen

*   **Given:** Anna fährt seit 20 Minuten Wienerwald. Lukas ist eingeloggt und steht auf dem Titelbildschirm.
*   **When:** Lukas wählt in der Liste der Fahrer, die online sind, „Start with Anna“.
*   **Then:**
    *   Der Wienerwald lädt, und Lukas steht höchstens 20 m hinter Anna.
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
*   **When:** Der Fahrer verbindet beide im Geräte-Panel und fährt.
*   **Then:**
    *   Das HUD zeigt Puls und Trittfrequenz.
    *   Die TCX-Datei enthält `HeartRateBpm` und `Cadence`.
    *   Nach einem Neuladen zeigen beide Geräte „Reconnect“.

### CUJ 5: Strava-Upload

*   **Given:** Ein Fahrer hat Strava einmal verbunden.
*   **When:** Er beendet eine Fahrt und tippt „Upload to Strava“.
*   **Then:**
    *   Die Fahrt erscheint auf Strava als virtuelle Fahrt.
    *   Ein zweiter Klick lädt sie nicht doppelt hoch.
    *   Ohne Strava-Verbindung gibt es nur „Download .tcx“.

### CUJ 6: Titelbildschirm

*   **Given:** Ein Fahrer hat fünf Fahrten auf dem Server.
*   **When:** Er öffnet `/` auf einem beliebigen Gerät und loggt sich ein.
*   **Then:**
    *   Er sieht die fünf Fahrten mit ihren Kennzahlen, die Kurswahl, „Ride again“ und die Fahrer, die online sind.
    *   Öffnet er stattdessen `/?course=leckhampton`, startet die Fahrt nach dem Login direkt wie heute, ohne Titelbildschirm.

## Technischer Plan (Architektur)

### Grundentscheidungen

*   **Sprache:** TypeScript im Modus `strict` für allen Code unter `src/`. Die UI wird mit DOM-APIs gebaut, wie heute. Text, der vom Server oder von anderen Fahrern kommt, wird nur über `textContent` geschrieben. ESLint verbietet `innerHTML`, `outerHTML` und `insertAdjacentHTML`.
*   **Build und Tests:**
    *   Vite baut die App, Vitest prüft die reine Logik, und Playwright testet in Chromium mit Software-WebGL (SwiftShader).
    *   `three` ist in `package.json` exakt auf `0.160.0` festgelegt, ohne `^`.
*   **Eine Adresse.** Die App bleibt auf `golden-hour-ride.space.fast`. Alle Zugriffe auf `localStorage` und IndexedDB laufen über `src/storage/`.
*   **Server als Quelle der Fahrten.** Fahrten, Spuren und Ghosts liegen in Supabase. Lokal liegen nur Einstellungen und der Upload-Puffer.
*   **Supabase nur an einer Stelle.** Nur `src/net/client.ts` importiert `@supabase/supabase-js`. Jeder Netzaufruf hat ein Zeitlimit. Ein Netzfehler hält die laufende Fahrt nie an.

### Modulstruktur

Die heutigen Abschnitte von `index.html` werden einzeln in Module verschoben. „Rein“ heißt: ohne `three`, ohne DOM und ohne Netz. Nur diese Module zählen für die Abdeckung von 90 % (Z3).

```text
src/
  main.ts                 Startreihenfolge
  state.ts                Fahrzustand `st` (heute global), als ein Objekt mit Typ
  core/        (rein)     physics.ts, loop.ts (Lücke modulo Runde), gap-text.ts,
                          ghost-rules.ts, pacer.ts, opponents.ts (Pacer, Ghost, Mitfahrer als eine Liste)
  course/      (rein)     registry.ts, route.ts (at(s), Länge, latLonAt(s)), format.ts (Kursdatei prüfen)
  devices/     parse/ftms.ts, parse/cycling-power.ts, parse/heart-rate.ts (rein, Bytes → Werte),
               connection.ts (rein, Zustand eines Geräts), trainer.ts, heart-rate.ts, controller.ts (Bluetooth)
  export/      (rein)     tcx.ts
  storage/     keys.ts (rein), prefs.ts, pending.ts (Upload-Puffer in IndexedDB),
               bis M7 auch log.ts und ghost.ts
  net/         client.ts, auth.ts, rides.ts (Fahrten, Spuren, Ghost), live.ts (Kanal),
               peers.ts (rein), join.ts (rein)
  strava/      strava.ts
  scene/       renderer, sky, terrain, road, grass, pasture, sheep, christmas, christmas-sky, pines, buildings,
               clouds, quarry-smoke, dust, weather, cockpit, lens, riders.ts
  ui/          hud.ts, menu.ts, help.ts, devices-panel.ts, title.ts, title-logic.ts (rein), done.ts,
               minimap.ts, minimap-math.ts (rein), toast.ts, login.ts, status-dot.ts, name-tags.ts
  audio/       wind.ts, christmas.ts
  voice/       voice.ts
  diag/        ring.ts (rein), build-id.ts (rein)
  styles/      tokens.css, app.css
public/
  courses/<id>/course.json, heights.bin   statische Kursdaten, nicht gebündelt
  textures/*.jpg
  remote.html, remote-laptop.js           Handy-Schalthebel
```

`window.ride` bleibt als dokumentierte Schnittstelle für `remote-laptop.js` und die E2E-Tests bestehen, ebenso die IDs, die das Skript benutzt. Was es braucht, steht bei `src/state.ts` im Plan. Ein E2E-Test lädt den Schalthebel mit und prüft alle Andockpunkte.

### Datenfluss

```text
Trainer (FTMS / Cycling Power) ─► devices/parse ─► Leistung, Trittfrequenz ─┐
Brustgurt (0x180D) ────────────► devices/parse ─► Herzfrequenz ────────────┤
Schieberegler ─────────────────────────────────────────────────────────────┤
                                                                           ▼
course.json ─► course/route ─► Steigung ─► core/physics ─► st (s, dist, Tempo) ─► Trainer (FTMS)
                                                             │
                     core/opponents ◄── Pacer, Ghost ◄── net/rides (beste Fahrt)
                           │      ◄── net/peers ◄── net/live ◄──► Realtime-Kanal `riders`
                           ▼
              scene (Welt), ui (HUD, Minimap)
                                                             │
                                              Spur (1/s) ─► storage/pending (alle 30 s, bei Stop)
                                                             │
                                                             ▼
                              net/rides ─► Storage `tracks` + Tabelle `rides` ─► Titelbildschirm
                              export/tcx ─► Download, oder strava ─► Edge Function ─► Strava
```

### Kursdaten (Kursregister)

*   **`course/registry.ts`** ist die einzige Stelle, die Kurse kennt. Jeder Eintrag hat:

    | Feld | Bedeutung |
    | --- | --- |
    | `id` | `valley`, `leckhampton` oder `wienerwald` |
    | `name` | Anzeigename |
    | `version` | muss gleich dem `version` in `course.json` sein |
    | `dataUrl` | Pfad zur Kursdatei |
    | `side` | `left` oder `right`, die Straßenseite |
    | `scenery` | Kennungen, zum Beispiel `sheep`, `hay`, `chalets`, `quarry-smoke` |
    | `region` | Text für die Fahrtenliste |

    Damit verschwinden `real` (heute „ist Leckhampton“), das fest verdrahtete `COURSE`, `START` und das Label „Alps“, das jeder Kurs außer Leckhampton heute in der Fahrtenliste bekommt.
*   **`course.json`, Format 2.** Vom Bauwerkzeug erzeugt, im Browser nur gelesen. Koordinaten sind lokale Meter, `x` nach Osten, `z` nach Süden, wie heute.

    ```text
    {
      "format": 2,
      "id": "leckhampton",
      "version": 1,
      "length": 12873.4,            Rundenlänge in m
      "start": 850,                 Startposition in m
      "credit": "…",                Namensnennung der Datenquellen
      "route": {                    gleich lange Arrays, Abstand 2 m, geschlossene Runde
        "s": [...], "x": [...], "y": [...], "z": [...],
        "lat": [...] | null, "lon": [...] | null
      },
      "terrain": null | { "cell": 10, "nx": 621, "nz": 621, "x0": -3100, "z0": -3100,
                          "min": 44.68, "max": 297.98, "heights": "heights.bin" },
      "features": { "quarry": [x, z] },
      "osm": null | { "buildings": [[x, z, w, d, rot, h, kind]], "trees": [[x, z]],
                      "lines": [[x1, z1, x2, z2, kind]], "woods": "<Kodierung wie heute>" }
    }
    ```

    *   `y[]` ist die Höhe der Straße. Sie wird getrennt vom Gelände geglättet.
    *   `terrain: null` heißt: Die Szene erzeugt das Gelände wie heute aus Formeln (Valley).
    *   `osm` übernimmt die heutige Ausgabe von `build_leckhampton_osm.py` unverändert.
    *   `version` steigt bei jeder Änderung der Strecke. Fahrten und Live-Nachrichten tragen sie mit.
*   **`heights.bin`:** `nx · nz` Werte `Uint16`, Little Endian, zeilenweise. Zeile 0 liegt bei `z0` (Nordrand), Spalte 0 bei `x0`. Höhe in m = `min + wert / 65535 · (max − min)`. Das ist genau die Kodierung des heutigen Felds `dem`, nur als Binärdatei statt Base64. Das Raster ist gleichmäßig mit 10 m, wie heute bei Leckhampton.
*   **Bestehende Kurse:** Valley und Leckhampton werden einmal mit `tools/export-legacy-courses.ts` umgewandelt. Das Skript nutzt `three` aus npm und tastet die heutige Kurve genau so ab, wie der Browser sie heute berechnet. Gelände und OSM von Leckhampton werden aus den heutigen Dateien übernommen. Die Python-Skripte für Leckhampton bleiben im Repo.
*   **Ghosts** sind unabhängig von der Rundenlänge. Sie spielen die gefahrene Distanz ab der Startposition ab.

### Sensoren

*   **`devices/connection.ts`** löst die heutige Logik aus `useTrainer`, `rejoin`, `within` und `knownTrainers` heraus. Ein Gerät kennt die Zustände `idle → connecting → live → stale → retrying → failed` und den Zeitpunkt seiner letzten Daten.
    *   `stale` heißt: seit 3 s keine Daten.
    *   Neu verbunden wird wie heute: bis zu 6 Versuche im Abstand von 2,5 s. Ein Klick auf den Knopf übernimmt sofort und beendet die automatischen Versuche.
    *   Trainer, Brustgurt und Lenker-Controller benutzen dieselbe Logik.
*   **Trittfrequenz:**
    *   Bei FTMS liest der Parser das Feld für die Trittfrequenz, das heute übersprungen wird (Flag-Bit 2, in Einheiten von 0,5 rpm).
    *   Beim Cycling-Power-Profil gibt es einen neuen Parser, der alle Flags auswertet. Kurbelumdrehungen und Zeit (in 1/1024 s) werden aus zwei Messungen in rpm umgerechnet, auch wenn ein Zähler überläuft.
    *   Die Liste `optionalServices` bleibt unverändert, damit niemand seinen Trainer neu koppeln muss.
*   **Herzfrequenz:** Service `0x180D`, Characteristic `0x2A37`, Werte in 8 oder 16 Bit. `requestDevice` filtert auf den Service `heart_rate`. Der zuletzt verbundene Gurt wird unter `golden-hour-ride-hr` gespeichert, als `{id, name}` wie beim Trainer.
*   **HUD:** Die Kacheln für Puls und Trittfrequenz erscheinen, sobald ihre Quelle einmal verbunden war. Bei `stale` oder `retrying` zeigen sie „–“.
*   **Spur:** Eine Zeile pro Sekunde, `[t, x, y, z, d, v, w, s, hr, cad]`:

    | Feld | Bedeutung |
    | --- | --- |
    | `t` | Zeit in ms seit 1970 (`Date.now()`, wie heute) |
    | `x`, `y`, `z` | Position in lokalen Metern |
    | `d` | gefahrene Distanz in m |
    | `v` | Tempo in m/s |
    | `w` | Leistung in W |
    | `s` | Position auf der Runde in m (neu, für lat/lon im TCX) |
    | `hr`, `cad` | Puls in bpm und Trittfrequenz in rpm, sonst `null` (neu) |

### Server (selbst gehostetes Supabase)

Der Autor betreibt Supabase selbst, damit Herzfrequenz, Spuren und Positionen auf eigener Hardware liegen. Nötig sind die Container für Postgres, Auth (GoTrue), PostgREST, Realtime, Storage, die Edge-Runtime für Strava, das API-Gateway (Kong) und das Studio.

*   **Auth:**
    *   `GOTRUE_DISABLE_SIGNUP=true`. Der Autor legt die Konten im Studio an.
    *   Login nur mit E-Mail und Passwort. Kein Magic Link, kein Mailversand.
    *   Ein vergessenes Passwort setzt der Autor im Studio zurück.
    *   Die Sitzung speichert supabase-js unter dem festen Schlüssel `golden-hour-ride-auth`.
*   **Tabellen.** Alle haben RLS. Das Schema steht vollständig in der Migration, siehe Eintrag 67.

    | Tabelle | Inhalt | Zugriff vom Client |
    | --- | --- | --- |
    | `profiles` | Anzeigename, Trikot 1–6 | alle Eingeloggten lesen, jeder schreibt nur sich selbst |
    | `rides` | eine Zeile pro Fahrt, mit Kennzahlen, Pfad zur Spur und Strava-IDs | nur der Besitzer, lesen und einfügen |
    | `strava_tokens` | OAuth-Tokens pro Nutzer | keiner, nur die Edge Functions |

*   **Storage:** Privater Bucket `tracks`, Pfad `<user_id>/<ride_id>.json.gz`. Inhalt ist die mit gzip gepackte Spur, `{"v": 1, "rows": [[t, x, y, z, d, v, w, s, hr, cad], …]}`. Gepackt wird im Browser mit `CompressionStream('gzip')`.
*   **Fahrt speichern:**
    *   Während der Fahrt schreibt `storage/pending.ts` die Fahrt alle 30 s und bei „Stop“ in den Puffer (IndexedDB).
    *   Nach „Stop“ lädt `net/rides.ts` erst die Spur nach Storage (überschreibend), dann die Zeile in `rides` (bei gleicher `id` ohne Fehler übergangen). Beides ist dadurch wiederholbar.
    *   Erst danach wird der Eintrag im Puffer gelöscht.
    *   Ein neuer Versuch startet beim `online`-Event, nach dem Login und alle 60 s, solange der Puffer nicht leer ist.
    *   Fahrten unter 100 m werden wie heute nicht gespeichert.
*   **Ghost:** Beim Start einer Fahrt holt `net/rides.ts` die beste eigene Fahrt auf dem Kurs: Dauer zwischen 300 s und 10.800 s, höchstes Durchschnittstempo. Aus ihrer Spur wird `{t, d[]}` gebaut, wie heute.
*   **Edge Functions:** `strava-connect` und `strava-upload`, siehe Strava.
*   **Datenbankänderungen** fügen nur Spalten oder Tabellen hinzu. `sf rollback` stellt die App zurück, aber nicht die Datenbank.
*   **Betrieb:** Nächtlicher `pg_dump` und eine Kopie des Storage-Volumes an einen anderen Ort, ein Wiederherstellungstest pro Quartal, ein Uptime-Check. Details in `supabase/README.md`.

### Live-Mitfahrer

*   **Kanal:** ein einziger privater Realtime-Kanal, `riders`.
    *   Er ist privat (`config: { private: true }`). Eine Policy auf `realtime.messages` erlaubt Lesen und Senden für die Rolle `authenticated`. Weil es keine Registrierung gibt, sind das genau die Konten des Autors.
    *   Presence meldet `{uid, name, jersey, course, cv, build}`. Auf dem Titelbildschirm sind `course` und `cv` `null`.
    *   Positionen gehen per Broadcast und werden nie in Postgres gespeichert.
    *   Jeder Empfänger filtert selbst auf seinen Kurs und seine Kursversion.
*   **Nachricht `pos`:** einmal pro Sekunde, solange man fährt.

    ```text
    { v: 1, uid, c, cv, s, spd, w, src: "trainer"|"slider", seq }
    ```

    *   `c` und `cv` sind Kurs und Kursversion, `s` die Position auf der Runde in m, `spd` das Tempo in m/s, `w` die Leistung in W, `src` die Quelle der Leistung.
    *   `seq` zählt pro Sitzung hoch. Kleinere oder gleiche `seq` werden verworfen.
    *   Ein Tab im Hintergrund hält die Fahrt an und sendet nichts mehr. Die Mitfahrer sehen ihn nach 5 s blass.
    *   Im Modus `?scenery` wird nie gesendet.
*   **Position eines Mitfahrers (`net/peers.ts`, rein).** Ein Modell für Welt, Minimap, Lücke und Einstieg:
    *   `predict(peer, now) = wrap(s + spd · min(now − empfangen, 2 s), L)`. `empfangen` ist die lokale Uhrzeit beim Eintreffen der Meldung. Die Uhr des Senders wird nie benutzt.
    *   Trifft eine neue Meldung ein, wird über 0,5 s von der alten zur neuen Vorhersage übergeblendet. Liegen beide mehr als 50 m auseinander (zum Beispiel nach Skip), springt der Fahrer.
    *   Lücke zu mir: `((s_peer − s_ich + L/2) mod L) − L/2`, also zwischen −L/2 und +L/2.
    *   Ab 5 s ohne Meldung ist der Fahrer `stale`, ab 30 s `gone`.
*   **Eine Gegnerliste (`core/opponents.ts`, rein).** Pacer, Ghost und Mitfahrer liefern je `sAt(now)`, Farbe, Fahrlinie und Deckkraft. Szene, Minimap und HUD lesen nur diese Liste. Das Speicherformat des Ghosts bleibt `{t, d[]}`.
*   **Darstellung:**
    *   `scene/riders.ts` baut Mitfahrer mit dem bestehenden `buildRider`, mit Trikotfarbe aus `DESIGN.md` und Schatten. Ab `stale` ist die Deckkraft 0,4.
    *   **Namensschild:** ein DOM-Label (`ui/name-tags.ts`), auf den Bildschirm projiziert, im Stil laut `DESIGN.md`. Es ist im Modus `body.clean` ausgeblendet.
    *   **Fahrlinien** relativ zu `LANE`, in m zur Straßenmitte hin: ich 0, Pacer +0,9, Ghost +0,9 oder +1,6 (wie heute). Mitfahrer nach ihrem Trikot: 1 → −0,7, 2 → +2,3, 3 → +3,0, 4 → +3,7, 5 → +4,4, 6 → −1,4. Alle liegen auf der 7 m breiten Straße. Bei `side: right` werden `LANE` und alle Werte gespiegelt.
    *   Gezeichnet werden höchstens 5 Mitfahrer.
*   **„Bei X starten“ (`net/join.ts`, rein):**
    *   Der Knopf ist gesperrt, mit Grund, wenn X `stale` ist, eine andere Kursversion fährt oder einen unbekannten Kurs.
    *   Sonst lädt er `?course=<id>&join=<uid>&s=<s>&spd=<spd>&at=<empfangen>`. `at` ist die lokale Empfangszeit der letzten Meldung von X.
    *   Nach dem Laden setzt die App `st.s` auf `predict` aus diesen Werten minus 5 m, über die Startlinie hinweg.
    *   Trifft die erste Meldung von X ein und liegt man mehr als 20 m daneben, wird `st.s` einmal auf X minus 5 m korrigiert. Kommt keine Meldung, fährt man einfach weiter.

### Strava

*   **Verbinden:** „Connect Strava“ im Profil leitet zu Strava mit Scope `activity:write`. Der Client erzeugt ein zufälliges `state`, legt es in `sessionStorage` und vergleicht es beim Rücksprung auf `/?strava=callback`. Dann ruft er `strava-connect` mit dem Code auf.
*   **Hochladen:**
    *   Der Client baut die TCX-Datei mit `export/tcx.ts`, packt sie mit gzip und schickt sie mit der `ride_id` an `strava-upload`. Größer als 5 MB wird abgelehnt.
    *   Die Function prüft, dass die Fahrt dem Nutzer gehört, erneuert bei Bedarf das Token und lädt mit `data_type=tcx.gz` und `external_id=<ride_id>` hoch.
    *   Sie fragt den Status alle 2 s ab, höchstens 30 s lang. Danach setzt sie den Typ der Aktivität auf `VirtualRide`.
    *   `strava_upload_id` und `strava_activity_id` landen in `rides`. Ist `strava_activity_id` schon gesetzt, lädt sie nichts mehr hoch. Ist nur `strava_upload_id` gesetzt, fragt sie diesen Upload weiter ab. Den Fehler „duplicate“ zählt sie als Erfolg.
*   **TCX-Download:** Für die gerade beendete Fahrt aus dem Speicher, für ältere Fahrten aus der Spur in Storage.

### Titelbildschirm

*   Ein Overlay über einer stehenden Szene des zuletzt gefahrenen Kurses.
*   Er erscheint nur bei `/` ohne einen der Parameter `course`, `theme`, `scenery`, `hills`, `join`, `controller` oder `stream`. So bleiben alle bestehenden Links unverändert.
*   Ohne Sitzung zeigt er nur das Login. Mit Parametern in der URL erscheint ohne Sitzung ebenfalls zuerst das Login, danach startet die Fahrt direkt.
*   Ist der Server beim Start nicht erreichbar, steht dort „Server not reachable“ mit „Retry“. Gefahren werden kann dann nicht.
*   **Inhalt:**
    *   die letzten 10 Fahrten vom Server, mit Strava-Haken und „Download .tcx“;
    *   ein Hinweis, wenn Fahrten im Puffer auf den Upload warten;
    *   die Kurswahl;
    *   „Ride again“ mit `?course=<id>` des letzten Kurses, auch für Valley;
    *   die Fahrer, die online sind, mit „Start with <Name>“;
    *   Profil (Anzeigename, Trikot, Strava, Logout) und Statuspunkt.
*   Die Willkommens- und Geräteabfrage beim ersten Besuch zieht hierher um.

### Minimap

*   Ein `<canvas>` mit 140 × 140 CSS-Pixeln unten links, gezeichnet aus `route.x/z`.
*   Die Strecke wird einmal in ein Offscreen-Canvas gezeichnet. Pro Frame kommen nur die Punkte aus der Gegnerliste und der eigene Punkt dazu.
*   Ausgeblendet wird sie mit H, im Modus `body.clean`, mit `?scenery` und bei Fenstern unter 700 × 500 CSS-Pixeln.

### Diagnose

*   **`diag/ring.ts`** sammelt die letzten 200 Ereignisse: `error` und `unhandledrejection`, Bluetooth-Verbindungen und Abbrüche, Kanalstatus, Speicherfehler und Upload-Ergebnisse. Die heutigen 17 leeren `catch {}` melden dorthin.
*   Im Hilfe-Panel kopiert „Copy diagnostics“ den Ringpuffer zusammen mit der Build-ID.
*   Die Schleife pro Frame fängt Fehler ab und meldet sie, statt stehen zu bleiben.

### Auslieferung

*   **`npm run verify`** (ab M3) prüft in dieser Reihenfolge: `typecheck`, `lint`, `test` (Vitest mit Abdeckungsgrenze), `python3 -m unittest discover tools`, `build` nach `build/`, `e2e` (Projekt `gate` gegen `build/`). Die E2E-Tests laufen nur hier.
*   **`deploy.sh`** (ab M3):
    1.  `npm ci`
    2.  `npm run verify`
    3.  Live-Version mit `sf` ausgeben und in `deploy.log` notieren
    4.  `dist/` leeren, außer `.git` und `.spacefast`
    5.  `cp -R build/. dist/`, `mkdir -p dist/server`, Relay-Dateien `remote/sf.jsonc`, `remote/package.json` nach `dist/` und `remote/server/index.ts` nach `dist/server/`
    6.  `dist/.gitignore` mit `node_modules/` und `.spacefast/` schreiben
    7.  in `dist/`: `git init -q -b main` falls nötig, `git add -A`, Commit
    8.  `sf publish . --remote -y -m "<Nachricht>" --wait`
    9.  `TARGET=live npx playwright test --project=gate e2e/smoke.spec.ts`

    Schlägt ein Schritt bis 8 fehl, wird nicht veröffentlicht. Schlägt Schritt 9 fehl, druckt das Skript `sf rollback v<N>` mit der notierten Version. Ein automatischer Rollback ist nicht vorgesehen, weil ein unzuverlässiger SwiftShader-Test eine gute Version zurückrollen könnte.
*   **Netz-Tests gegen echtes Supabase** (`npm run verify:net`, ab M7) laufen nicht im Deploy, sondern einmal pro Meilenstein auf dem Entwicklungsrechner mit Docker: `supabase start`, `supabase db reset`, `supabase test db`, `deno test supabase/functions`, `vite build --mode e2e`, Playwright-Projekt `net`. Das Ergebnis steht in der Commit-Nachricht des Meilensteins.
*   **Supabase-Ziel:** Der normale Build liest `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` aus `.env.local`. Das Projekt `gate` fängt alle Anfragen an diese Adresse mit `page.route` und `page.routeWebSocket` ab. Das Projekt `net` nutzt einen eigenen Build mit `--mode e2e` und `.env.e2e`, die auf `http://localhost:54321` zeigt.
*   Vite schreibt nach `build/`, nie nach `dist/`. `remote-laptop.js` wird nicht mehr per `sed` eingefügt, sondern steht als `<script>` im HTML. Lokal antwortet `/api/remote` nicht, der Schalthebel ist dann sichtbar, aber ohne Funktion.
*   Die Build-ID ist der Git-Hash plus Zeitstempel. Sie steht im Diagnose-Panel und in Presence.

## Meilensteine

| # | Inhalt | Liefert | Hängt ab von |
| --- | --- | --- | --- |
| M1 | Playwright-Tests gegen das heutige `index.html`, Deploy-Sperre, Live-Version notieren | Z1, Z2 als Prüfung | – |
| M2 | `DESIGN.md` und Token-Block, CSS stellt auf Variablen um | Z4 | M1 |
| M3 | Vite, TS, Vitest, three aus npm, Code noch in einer `main.ts`, neues `deploy.sh`, Probe-Veröffentlichung | Basis | M1 |
| M4 | Zerlegung in Module mit Unit-Tests, `window.ride` dokumentiert | Z3 | M3 |
| M5 | Kursregister, `course.json` Format 2, bestehende Kurse umgewandelt | Basis | M4 |
| M6a | Herzfrequenz, Trittfrequenz, neues Spurformat | Z8 | M4 |
| M6b | Minimap (ich, Ghost, Pacer) | Teil von Z6 | M5 |
| M6d | Wienerwald. **Blockiert**, bis offene Frage 3 beantwortet ist | Z11 | M5 |
| M7 | Supabase, Login, Fahrten und Ghost auf dem Server, Puffer, Titelbildschirm | Z2, Z5, Z9 ohne Online-Liste | M5, M6a |
| M8 | Live-Mitfahrer, „Bei X starten“, Mitfahrer auf der Minimap und im Titelbildschirm | Z6, Z7, Z9 | M6b, M7 |
| M9 | Strava-Verbindung und Upload | Z10 | M7, Strava-Freigabe |

Den früheren Meilenstein M6c (Titelbildschirm, lokal) gibt es nicht mehr. Der Titelbildschirm zeigt Serverdaten und ist Teil von M7.

## Nicht-funktionale Anforderungen

*   **Sicherheit:**
    *   Keine Registrierung, private Realtime-Kanäle, RLS auf jeder Tabelle.
    *   Die Strava-Tokens sind für den Client unerreichbar, der Service-Key liegt nur in den Edge Functions.
    *   Kein `innerHTML` mit fremdem Text.
    *   JWT-Secret, Anon- und Service-Key und das Studio-Passwort werden vor dem ersten Start im Internet ersetzt.
*   **Datenschutz:** Die Herzfrequenz liegt in der eigenen Spur auf dem eigenen Server und im eigenen Export. An Mitfahrer geht sie nie. Positionen sehen nur die Konten des Autors.
*   **Leistung:**
    *   Die Zeit bis zum ersten Frame liegt höchstens 500 ms über dem Wert, den M1 misst (Median aus 3 Läufen in SwiftShader, Messung in `e2e/smoke.spec.ts`).
    *   `course.json` und `heights.bin` sind zusammen höchstens 4 MB pro Kurs.
*   **Rollout und Rollback:**
    *   Jeder Meilenstein ist eine eigene Veröffentlichung.
    *   Vor jeder Veröffentlichung wird die Live-Version notiert. `sf rollback v<N>` stellt die App zurück.
    *   Datenbankänderungen fügen nur hinzu, damit ein Rollback der App mit der neueren Datenbank funktioniert.
    *   Ein Rollback hinter M7 bringt die gelöschten lokalen Fahrten nicht zurück.

## Risiken und Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
| --- | --- |
| Gespeicherte Einstellungen gehen still verloren, weil sich Domain oder Schlüssel ändern. | Domain und Schlüssel bleiben. `e2e/legacy-data.spec.ts` startet mit Daten im heutigen Format. |
| Das Zerlegen ohne Tests macht das Programm kaputt (feste Ausführungsreihenfolge, globale Variablen, leere `catch`). | M1 friert das Verhalten vor jedem Umbau ein. Ein Modul pro Commit, nach jedem `npm run verify`. |
| Der eigene Server fällt aus. Dann kann niemand eine neue Fahrt starten, und ohne Backup wären alle Fahrten weg. | Uptime-Check, nächtliches Backup an einen anderen Ort, Wiederherstellungstest. Laufende Fahrten warten im Puffer. |
| Der eigene Server wird kompromittiert. | Keine Registrierung, ersetzte Secrets, RLS, Service-Key nur in den Functions. Im Ernstfall Passwörter im Studio zurücksetzen und Strava-Zugriffe auf strava.com widerrufen. |
| Die Position auf der Runde ist an der Startlinie mehrdeutig, Mitfahrer springen oder driften. | Die Rundenlänge steht fest in `course.json`. Lücke immer modulo Runde, getestet in `core/loop.ts` und `net/peers.ts`. |
| Der Handy-Schalthebel geht still kaputt, weil eine ID oder ein Feld von `window.ride` umbenannt wird. | `e2e/remote-hooks.spec.ts` lädt das Skript und prüft jeden Andockpunkt. |
| Spacefast verarbeitet den Vite-Build nicht wie die heutigen statischen Dateien. | Probe-Veröffentlichung vor Abschluss von M3 (offene Frage 1). `build/` enthält nur statische Dateien wie heute. |

## Verworfene Alternativen

### Alternative A: Live-Positionen über das bestehende Spacefast-Relay

*   **Vorteile:** Es läuft schon und speichert JSON pro Code. Kein zweiter Kanal neben Supabase.
*   **Nachteile:**
    *   Das Relay hat keine Konten. Jeder, der einen Code errät, liest Positionen.
    *   Es arbeitet mit Abfragen statt Push. Für 5 Fahrer, die alle einander abfragen, steigt die Zahl der Anfragen quadratisch.
*   **Grund der Ablehnung:** Supabase ist für Login und Fahrten ohnehin da und bringt Push und die Prüfung der Anmeldung mit. Ein zweites System für dieselbe Gruppe hätte nur Nachteile.

### Alternative B: Kein Vite, `three.module.js` ins Repo kopieren

*   **Vorteile:** Kein Build-Schritt, `deploy.sh` bleibt fast gleich.
*   **Nachteile:** `@supabase/supabase-js` bräuchte dann ein ESM-CDN zur Laufzeit. TypeScript braucht trotzdem einen Übersetzungsschritt.
*   **Grund der Ablehnung:** Ein zweites CDN zur Laufzeit ist eine weitere Ausfallstelle, die die Deploy-Prüfung freigeben müsste. Ein Bundler löst beides.

### Alternative C: Login nur über Strava

*   **Vorteile:** Ein einziger OAuth-Ablauf für Identität und Upload.
*   **Nachteile:** Eine neue Strava-App darf zunächst nur einen Athleten verbinden. Wer kein Strava hat, ist ausgeschlossen.
*   **Grund der Ablehnung:** Bis zur Freigabe durch Strava könnte sich außer dem Autor niemand anmelden, und damit gäbe es keinen Multiplayer.

### Alternative D: Gehostetes Supabase (supabase.com)

*   **Vorteile:** Backups, Updates und HTTPS sind eingerichtet, es gibt nichts selbst zu betreiben.
*   **Nachteile:** Herzfrequenz, Spuren und Positionen liegen bei einem Dritten.
*   **Grund der Ablehnung:** Die Daten sollen auf eigener Hardware liegen. Der Preis ist der eigene Betrieb, siehe Risiken.

### Alternative E: Höhen aus der GPX übernehmen

*   **Vorteile:** Kein Download von Geländedaten.
*   **Nachteile:** GPS-Höhen rauschen um mehrere Meter. Daraus berechnete Steigungen springen, und der Trainer würde ständig rucken. Außerdem fehlt das Gelände neben der Straße.
*   **Grund der Ablehnung:** Untauglich für die Steigungssteuerung des Trainers.

### Alternative F: Startpunkt der GPX verlegen

*   **Vorteile:** Würde einen privaten Ort schützen, wenn die Strecke öffentlich wird.
*   **Nachteile:** Verändert die Runde und verkompliziert den Rundenschluss im Bauwerkzeug.
*   **Grund der Ablehnung:** Der Autor hat den Startpunkt geprüft. Er ist kein privater Ort, es gibt also nichts zu schützen.

### Alternative G: Trittfrequenz über den CSC-Dienst (Cycling Speed & Cadence)

*   **Vorteile:** Deckt auch eigenständige Trittfrequenzsensoren ab.
*   **Nachteile:** Der Dienst müsste in `optionalServices`. Dann muss jeder Fahrer seinen Trainer neu koppeln.
*   **Grund der Ablehnung:** FTMS und Cycling Power liefern die Trittfrequenz bereits, ohne neue Kopplung.

### Alternative H: Freunde-Ghosts vor Live-Multiplayer

*   **Vorteile:** Gruppengefühl auch ohne gleichzeitiges Fahren, mit vorhandenem Ghost-Code.
*   **Nachteile:** Ein Ghost ist eine Aufzeichnung. Man kann nicht bei ihm einsteigen und nicht live mit ihm fahren.
*   **Grund der Ablehnung:** Erfüllt Z6 und Z7 nicht.

### Alternative I: Session-Links mit gemeinsamem Start

*   **Vorteile:** Fester Treffpunkt und gleicher Start.
*   **Nachteile:** Braucht Einladungen, einen Wartezustand und Regeln für Nachzügler.
*   **Grund der Ablehnung:** „Bei X starten“ deckt das Treffen mit einem Bruchteil des Zustands ab.

### Alternative J: Preact oder JavaScript mit JSDoc für die UI

*   **Vorteile:** Preact vereinfacht Listen und Formulare. JSDoc hält das Zerlegen fast mechanisch.
*   **Nachteile:** Preact bringt neben der bestehenden DOM-UI einen zweiten UI-Stil. JSDoc-Typen sind für die Byte-Parser und die Datenformate umständlich und werden leicht nicht gepflegt.
*   **Grund der Ablehnung:** TypeScript prüft die Formate zwischen Python, Browser und Server, ohne die bestehende UI umzuschreiben.

## Offene Fragen

1.  **Spacefast und Vite:** Verarbeitet Spacefast einen Vite-Build zusammen mit dem Zero-Relay? `sf.jsonc` verweist mit `client` auf `client/index.tsx`, und diese Datei gibt es nicht. Welcher `sf`-Befehl gibt die Live-Version aus? Eine Probe-Veröffentlichung klärt das, bevor M3 abgeschlossen wird.
    *   **Stand 5. 12. 2026, lokal geprüft:** `spacefast build` packt den Vite-Build plus Relay (`client`-Eintrag fehlt, stört nicht). Statische Dateien bleiben byte-gleich, das Relay antwortet, und alle E2E-Tests laufen unter `spacefast dev` grün. Achtung: `sf` im PATH ist auf diesem Mac die Salesforce-CLI. `deploy.sh` nutzt deshalb `spacefast@0.13.0` aus `package.json`, nennt den Space mit `--space` und braucht `--message` statt `-m`. Offen bleibt nur, was `versions list` angemeldet ausgibt.
2.  **Strava-Freigabe:** Wie viele Athleten darf die neue Strava-App verbinden, und wie lange dauert die Freigabe? Bis dahin funktioniert der Upload nur für den Besitzer der App.
3.  **Österreichische Höhendaten:** Welcher Datensatz wird es (das 1-m-Geländemodell aus dem Airborne-Laserscanning des Landes Niederösterreich oder das 10-m-Geländemodell des BEV), wie kommt man automatisiert an die Kacheln, unter welcher Lizenz, und mit welchem Namensnennungstext? Bis zur Antwort ist M6d blockiert.
    *   **Antwort (6. 12. 2026):** BEV „ALS DTM Höhenraster 1 m“ (ganz Österreich), Lizenz CC BY 4.0. Die 50-km-Kacheln liegen als Cloud-optimierte GeoTIFFs unter `https://data.bev.gv.at/download/ALS/DTM/<Stichtag>/ALS_DTM_CRS3035RES50000mN<N>E<E>.tif` und werden per HTTP-Range gelesen (Straße aus der 2-m-, Gelände aus der 8-m-Übersicht). Namensnennung: „Datenquelle BEV – Bundesamt für Eich- und Vermessungswesen, ALS DTM 1 m, CC BY 4.0“. Details in `docs/OPEN_ISSUES.md`.
4.  **Erreichbarkeit von Supabase:** Unter welcher Domain läuft das selbst gehostete Supabase, und ist es über HTTPS und WSS erreichbar?

## Künftige Verbesserungen

*   Eigenständige Trittfrequenz- und Geschwindigkeitssensoren über CSC als eigenes Gerät, mit eigener Koppel-Erlaubnis.
*   Windschatten bei weniger als 3 m Abstand, und ein „Gruppe zusammenhalten“-Modus.
*   Freunde-Ghosts aus den gespeicherten Spuren.
*   FIT-Export.

--------------------------------------------------------------------------------

## Detaillierter Implementierungsplan

Die Dateien sind nach Meilensteinen geordnet. M1 und M2 enden mit grünem `npm run e2e:legacy`, ab M3 mit grünem `npm run verify`. Jeder Meilenstein ist eine eigene Veröffentlichung.

### Ziel-Dateien

#### M1: Tests gegen das heutige Verhalten

##### 1. `package.json` (Neu)

*   **Art:** Projektkonfiguration.
*   **Änderung:** `"private": true`, `"engines": { "node": ">=22" }`, Dev-Abhängigkeit `@playwright/test`. Skripte:
    *   `serve:legacy`: `python3 -m http.server 8791`, wie in der README
    *   `e2e:legacy`: `TARGET=legacy playwright test --project=gate`
*   **Warum:** Die Tests müssen vor jedem Umbau bestehen.

##### 2. `package-lock.json` (Neu)

*   **Änderung:** Von npm erzeugt und mit committet.
*   **Warum:** `npm ci` in `deploy.sh` braucht feste Versionen.

##### 3. `playwright.config.ts` (Neu)

*   **Änderung:**
    *   Chromium mit `--use-gl=swiftshader` und `--enable-unsafe-swiftshader`.
    *   `TARGET` wählt den Server: `legacy` (`serve:legacy`, Port 8791), `build` (`vite preview`, Port 4173, ab M3), `live` (kein Server, `baseURL` ist die Live-Adresse).
    *   Projekt `gate`: Anfragen an andere Hosts als den eigenen werden blockiert. Erlaubt sind bei `legacy` und `live` bis M3 `cdn.jsdelivr.net` für `three` und immer `cdnjs.cloudflare.com` für den QR-Code des Schalthebels. Ab M7 fängt `e2e/fixtures/fake-supabase.ts` die Supabase-Adresse ab.
    *   Projekt `net` (ab M7): echtes lokales Supabase.
    *   Ein Wiederholungsversuch, Trace bei Fehler.
*   **Warum:** Dieselben Tests laufen gegen die alte Datei, den Build und die Live-Seite.

##### 4. `e2e/fixtures/bluetooth.ts` (Neu)

*   **Art:** E2E-Fake.
*   **Änderung:** Ein Skript für `addInitScript` ersetzt `navigator.bluetooth`. `requestDevice` und `getDevices` liefern Fake-Geräte mit GATT-Server, Services und Characteristics.
    *   Trainer mit FTMS: Indoor Bike Data mit Leistung und Trittfrequenz, der Control Point nimmt Steigungen an und protokolliert sie.
    *   Trainer nur mit Cycling Power: Messung mit Kurbeldaten.
    *   Brustgurt: `0x2A37`.

    Gesteuert wird aus dem Test über `window.__bt`: Werte setzen, Verbindung trennen, wiederverbinden. `getDevices` liefert das gespeicherte Gerät, damit „Reconnect“ erscheint.
*   **Warum:** Playwright hat keinen Ersatz für Web Bluetooth. Das deckt Z3 und CUJ 4 ab.

##### 5. `e2e/fixtures/storage.ts` (Neu)

*   **Art:** E2E-Fixture.
*   **Änderung:** Speicherinhalte im exakten heutigen Format, gesetzt vor dem Laden:
    *   `golden-hour-ride-log`: Liste `{t, c, m, s}` mit 3 Einträgen (`t` ISO-Zeit, `c` Kurs, `m` Distanz in m, `s` Dauer in s)
    *   `golden-hour-ride-ghost-valley` und `-ghost-leckhampton`: `{t, d[]}` mit 400 Werten
    *   `golden-hour-ride-hills`: Prozentzahl als Text, zum Beispiel `"50"`
    *   `golden-hour-ride-trainer`: `{"id": "…", "name": "…"}`
    *   `golden-hour-ride-welcomed`: `"1"`
*   **Warum:** Nachweis für Z2.

##### 6. `e2e/smoke.spec.ts` (Neu)

*   **Änderung:** Für jede der URLs `/`, `/?course=valley`, `/?course=leckhampton`, `/?theme=christmas`, `/?scenery` ab M6d `/?course=wienerwald` und `/?course=seasons`:
    *   kein `pageerror`;
    *   `page.screenshot` von `#c` ist nicht einfarbig (Standardabweichung der Helligkeit über einem Schwellenwert);
    *   `window.ride.dist` steigt innerhalb von 5 s, wenn der Schieberegler `#pwr` auf 200 W steht.

    Dazu misst der Test die Zeit bis zum ersten Frame (Median aus 3 Läufen) und schreibt sie in `test-results/first-frame.json`. Ab M3 schlägt er fehl, wenn sie mehr als 500 ms über dem in M1 eingetragenen Wert liegt.
*   **Warum:** Die Prüfung „Programm geht noch“ aus Z1.

##### 7. `e2e/ride-end.spec.ts` (Neu)

*   **Änderung:** Statt 6 Minuten zu fahren, setzt der Test über `window.ride` die Felder `time`, `dist` und `track` und füllt `window.ride.trace` mit 400 Werten. Dann klickt er „Stop“. Geprüft wird:
    *   Die Zusammenfassung ist sichtbar.
    *   Der TCX-Download lässt sich als XML einlesen und hat so viele Trackpoints wie `track` Zeilen.
    *   Der Eintrag in der Fahrtenliste ist da.
    *   `window.ride.keepGhost()` hat den Ghost gespeichert.
*   **Warum:** Z1 und CUJ 1. 6 Minuten wären in SwiftShader über 7.200 Frames.

##### 8. `e2e/legacy-data.spec.ts` (Neu)

*   **Änderung:** Startet mit dem Fixture aus Eintrag 5. Geprüft wird:
    *   Die Fahrtenliste zeigt 3 Einträge mit den richtigen Summen.
    *   Der Ghost-Knopf ist aktiv.
    *   `#bt` zeigt „Reconnect“.
    *   Der Steigungsanteil ist übernommen.
    *   Nach `pagehide` und nach `visibilitychange` sind Fahrtenliste und Ghost gespeichert (heute `index.html:1954-1955` und `:2241-2242`).
*   **Warum:** Z2.

##### 9. `e2e/trainer.spec.ts` (Neu)

*   **Änderung:**
    *   Der Fake-Trainer (FTMS) verbindet sich, die angezeigte Leistung folgt den Fake-Werten, und am Control Point kommt eine Steigung an.
    *   Nach einer Trennung zeigt `#ds-trainer` „Reconnecting…“ und verbindet automatisch neu.
    *   Beim Trainer nur mit Cycling Power zeigt der Chip „Bike: power only“ und `#ds-trainer` „Power only: no gears or hills“.
*   **Warum:** Schützt die Trainer-Logik vor dem Zerlegen in M4.

##### 10. `e2e/remote-hooks.spec.ts` (Neu)

*   **Änderung:** Lädt `remote/remote-laptop.js` zusätzlich und mockt `/api/remote/*`. Der Test klickt `#rm-btn` („Pair phone“), erst danach wird gepollt. Gemockte Taps haben einen Zeitstempel `at` nach dem Pairing. Geprüft wird:
    *   `window.rideRemote` existiert.
    *   Ein Tap `gear+` ändert `#gval`.
    *   `weather:rain` ändert das Wetter.
    *   Die IDs `c`, `devices`, `devbtn`, `dd-voice`, `gval`, `pless` und `pmore` existieren.
    *   `window.ride` hat `toast`, `say`, `stopped`, `bike.point`, `pacer.on`, `pacer.wait`, `pacer.watts`, `setPacer` und `setDevices`.
*   **Warum:** Der Schalthebel darf nicht still kaputtgehen.

##### 11. `.gitignore` (Ändern)

*   **Änderung:** Neu ignoriert werden `node_modules/`, `build/`, `coverage/`, `test-results/`, `playwright-report/`, `.env.local`, `supabase/.temp/` und `tools/.cache/`.

##### 12. `deploy.sh` (Ändern)

*   **Änderung:** Am Anfang `npm ci && npm run e2e:legacy`, bei Fehlern Abbruch. Danach gibt das Skript die Live-Version mit `sf` aus und notiert sie in `deploy.log`. Der Rest bleibt bis M3 wie heute.
*   **Warum:** Z1, die Deploy-Sperre.

#### M2: Design-Regeln

##### 13. `DESIGN.md` (Neu)

*   **Art:** Verbindliche Design-Regeln, auf Englisch wie die README.
*   **Änderung:** Abgeleitet aus dem CSS in `index.html` und den `cssText`-Stellen in `index.html` und `remote-laptop.js`:
    *   **Farben:** Hintergrund `#0b0a09`, Text `#fff`, Akzent `#ffcf8f`, Akzent hell `#ffdcae`, Akzent kräftig `#ffc46b`, Text auf Akzent `#2a1b0a`, Warnung `#ffb347`, OK `#6fd6ae`, Ghost `#cfe4ff`, Ladetext `#cdb99a`, Ladehintergrund `rgba(10,9,8,.8)`.
    *   **Panel-Hintergrund:** `rgba(20,16,12,a)` mit `a` = .45, .7, .72, .74, .8 und .9.
    *   **Weiß-Stufen** für Ränder und Flächen: `rgba(255,255,255,a)` mit .1, .12, .14, .16, .18, .25, .3, .35, .4 und .6.
    *   **Schatten:** `rgba(0,0,0,a)` mit .55, .6 und .7.
    *   **Blur:** 6, 8 und 10 px. **Laufweite:** −.01 bis .18em, die vorkommenden Stufen.
    *   **Schrift, Zahlen, Labels, Radien, Knöpfe, Abstände, Statuspunkte (`.dd ok/warn`), Toast:** jeweils die Werte, die das Extraktionsskript aus Eintrag 16 im CSS findet, vollständig aufgelistet.
    *   **Neu, Trikotfarben 1–6:** `#e8453c` (Rot), `#2f6fed` (Blau), `#9b51e0` (Violett), `#ff5fa2` (Pink), `#00b8c8` (Türkis), `#f4f4f4` (Weiß). Sie unterscheiden sich vom Pacer-Trikot `#ffb347` und vom Ghost, und keine ist grün wie das Gras.
    *   **Neu, Namensschild:** Panel-Stil, 11 px, Großbuchstaben, Rand in Trikotfarbe.
    *   **Regeln:** Farben nur über Variablen. Kein neuer Wert ohne Eintrag hier. Neue Panels nutzen die Panel-Klasse. Texte auf Englisch und kurz, wie die bestehende UI.
*   **Warum:** Z4, damit jedes Feature gleich aussieht.

##### 14. Token-Block in `index.html` (Ändern), ab M3 `src/styles/tokens.css`

*   **Änderung:** Am Anfang des `<style>`-Blocks steht zwischen `/* tokens:start */` und `/* tokens:end */` ein `:root` mit einer Variable pro Wert aus `DESIGN.md`, zum Beispiel `--c-accent`, `--panel-bg-80`, `--blur-8`, `--jersey-1` bis `--jersey-6`. In M3 wandert der Block unverändert nach `tokens.css`.

##### 15. `index.html` und `remote/remote-laptop.js` (Ändern)

*   **Änderung:**
    *   Jede Farbe im CSS und in `cssText` wird durch `var(--…)` ersetzt, auch `rgba(10,9,8,.8)` an `index.html:258`.
    *   In `remote-laptop.js` (8 Stellen mit `cssText`) steht der bisherige Wert als Ersatz: `var(--c-accent, #ffcf8f)`.
*   **Prüfung „optisch unverändert“:** Vor der Umstellung macht `e2e/design-visual.spec.ts` Screenshots von Menü, Geräte-Panel, Hilfe, Zusammenfassung und Schalthebel-Panel (Canvas maskiert). Danach müssen sie pixelgleich sein. Der Test gilt nur in M2 und wird danach gelöscht.

##### 16. `e2e/design.spec.ts` (Neu)

*   **Änderung:** Liest die Quelldateien direkt, nicht `document.styleSheets`:
    *   CSS (`<style>` in `index.html`, ab M3 `src/styles/*.css`) außerhalb des Token-Blocks;
    *   `style="…"`-Attribute in `index.html`;
    *   jede Zeile mit `cssText` oder `.style.` in `index.html`, ab M3 in `src/**/*.ts` außer `src/scene/**`, und in `remote-laptop.js`.

    Er schlägt fehl bei `#…`, `rgb(` oder `rgba(` außerhalb von `var(--name, …)`. Zusätzlich gibt das Skript alle gefundenen Werte für Schrift, Radien und Abstände aus, als Grundlage für `DESIGN.md`.
*   **Warum:** Setzt Z4 automatisch durch. 3D-Farben in `src/scene` sind keine UI.

#### M3: Vite, TypeScript, Vitest

##### 17. `package.json` (Ändern)

*   **Änderung:**
    *   **Abhängigkeiten:** `three@0.160.0` exakt.
    *   **Dev-Abhängigkeiten:** `vite`, `typescript`, `vitest`, `@vitest/coverage-v8`, `happy-dom`, `fake-indexeddb`, `@types/three@0.160.0`, `@types/web-bluetooth`, `eslint`, `typescript-eslint`, `vite-node`.
    *   **Skripte:** `dev`, `build` (`vite build`), `preview`, `typecheck` (`tsc --noEmit`), `lint`, `test` (`vitest run --coverage`), `e2e` (`TARGET=build playwright test --project=gate`), `verify` (Reihenfolge laut Abschnitt Auslieferung).

##### 18. `vite.config.ts` (Neu)

*   **Änderung:**
    *   `build.outDir = 'build'`, `emptyOutDir: true`. Geleert wird nur `build/`, nie `dist/`.
    *   `build.target = 'es2022'`, weil der Code top-level `await` nutzt (`index.html:233, 236, 327`).
    *   `publicDir = 'public'`.
    *   `define.__BUILD_ID__` aus Git-Hash und Zeit.

##### 19. `vitest.config.ts` (Neu)

*   **Änderung:**
    *   Umgebung `node`, Speicher-Tests mit `happy-dom` und `fake-indexeddb`.
    *   `passWithNoTests: true`, weil es in M3 noch keine Tests gibt.
    *   Abdeckung `v8`, Grenze 90 % Zeilen für genau die reinen Module: `src/core/**`, `src/course/**`, `src/devices/parse/**`, `src/devices/connection.ts`, `src/export/**`, `src/storage/keys.ts`, `src/net/peers.ts`, `src/net/join.ts`, `src/ui/title-logic.ts`, `src/ui/minimap-math.ts`, `src/diag/**`.

##### 20. `tsconfig.json` (Neu)

*   **Änderung:** `strict`, `noUncheckedIndexedAccess`, `moduleResolution: bundler`, `types: ["vite/client", "web-bluetooth"]`.
*   **Warum:** TypeScript mit voller Typprüfung, gewählt statt Alternative J.

##### 21. `eslint.config.js` (Neu)

*   **Änderung:**
    *   `typescript-eslint` recommended.
    *   `no-restricted-properties` für `innerHTML`, `outerHTML` und `insertAdjacentHTML`.
    *   `no-empty` mit `allowEmptyCatch: false`. Dass jedes `catch` an `diag` meldet, prüft das Review, nicht ESLint.
    *   `no-restricted-imports` für `@supabase/*` überall außer in `src/net/client.ts`.
    *   Bis zum Ende von M4 ist `src/main.ts` von `no-empty` und `no-restricted-properties` ausgenommen. `public/` wird nicht gelintet.

##### 22. `index.html` (Ändern)

*   **Änderung:**
    *   Die Import-Map für das CDN und das Inline-Modul entfallen. Stattdessen `<script type="module" src="/src/main.ts">`.
    *   Das CSS wandert nach `src/styles/app.css` und `tokens.css`.
    *   Das Markup bleibt mit allen IDs erhalten.
    *   `<script src="/remote-laptop.js" defer>` steht fest im HTML.

##### 23. `src/main.ts` (Neu)

*   **Änderung:** Der bisherige Inline-Code wird 1:1 übernommen, mit `// @ts-nocheck` in der ersten Zeile bis zum Ende von M4.
    *   `three` und `three/addons/…` kommen aus npm, die Import-Pfade bleiben gleich.
    *   Ladepfade: `assets/${n}.jpg` wird zu `textures/${n}.jpg` (`index.html:233`), `assets/${COURSE}.js?v=${DATA}` zu `courses/legacy/${COURSE}.js?v=${DATA}` (`:327-328`). `?v=DATA` ist der Cache-Brecher für die Kursdaten.
    *   Der Zweig für `textures.js` (nur für `file://`) und der Zweig `?embedded` entfallen.
*   **Warum:** Erst umziehen, dann zerlegen. So lässt sich ein Fehler eindeutig einem Schritt zuordnen.

##### 24. `public/textures/*.jpg`, `public/courses/legacy/*.js` (Verschieben aus `assets/`)

*   **Änderung:** `git mv`. `leckhampton.js` und `leckhampton_osm.js` liegen bis M5 unverändert unter `public/courses/legacy/`.

##### 25. `assets/textures.js` (Löschen)

*   **Warum:** Wird nur für `file://` gebraucht, das ist ein Nicht-Ziel. Das Repo wird 21 MB kleiner.

##### 26. `public/remote.html`, `public/remote-laptop.js` (Verschieben aus `remote/`)

*   **Änderung:** `git mv`. `remote/server/index.ts`, `remote/sf.jsonc` und `remote/package.json` bleiben in `remote/`.
*   **Warum:** Vite liefert sie unverändert aus. Das Einfügen per `sed` entfällt.

##### 27. `deploy.sh` (Ändern)

*   **Änderung:** Die 9 Schritte aus dem Abschnitt Auslieferung.

##### 28. `remote/sf.jsonc` (Ändern, nur nach der Probe)

*   **Änderung:** Den Eintrag `client` auf den tatsächlichen Stand bringen oder entfernen, je nach Ergebnis von offener Frage 1.

##### 29. `README.md` (Ändern)

*   **Änderung:**
    *   „Run it locally“ wird zu `npm install`, `npm run dev`.
    *   „one `index.html`“ und der Abschnitt „Layout“ werden auf `src/`, `public/`, `e2e/` und `supabase/` aktualisiert.
    *   `textures.js` und der jsDelivr-Credit entfallen.
    *   Ein Verweis auf `DESIGN.md` kommt dazu.

##### 30. `remote/README.md` (Ändern)

*   **Änderung:** Neue Pfade unter `public/`. Das `sed`-Einfügen und „straight from a local folder“ entfallen.

#### M4: Zerlegung in Module mit Unit-Tests

Für jedes Modul gilt: Code aus `src/main.ts` herausschneiden, Typen ergänzen, Tests schreiben, `npm run verify` laufen lassen. Ein Modul pro Commit. Am Ende von M4 entfallen `// @ts-nocheck` und die ESLint-Ausnahme.

##### 31. `src/state.ts` (Neu)

*   **Änderung:** Typ `RideState` für das heutige `st` mit den echten Feldern `s, v, power, target, dist, trainer, stopped, time, work, climb, track, sampled` (`index.html:1452`) und den angehängten Funktionen. `createState()` setzt `window.ride = st`.
*   **Schnittstelle für `remote-laptop.js`**, im Kommentar und im Typ festgehalten: `toast`, `say`, `stopped`, `bike.point`, `pacer.on`, `pacer.wait`, `pacer.watts`, `setPacer`, `setDevices`. Für die Tests zusätzlich `goNear`, `weather`, `trace`, `keepGhost`, `setGhost`, `useTrainer` und `pad`.

##### 32. `src/core/physics.ts` (Neu) und Test (Neu)

*   **Änderung:**
    *   Die Tempo-Formel, die heute an zwei Stellen in `index.html` steht (für den Fahrer und für den Pacer), wird zu `speedFor(watts, grade, opts)`.
    *   `step(state, dt, input)` macht den Schritt der Physik: Gefälle zählt halb, gebremst wird über 54 km/h.
*   **Tests:** flach, Anstieg, Abfahrt, Bremsgrenze, 0 W, sehr großes `dt`.

##### 33. `src/core/loop.ts` (Neu) und Test (Neu)

*   **Änderung:** `wrap(s, L)` und `signedGap(a, b, L)` mit Ergebnis zwischen −L/2 und +L/2.
*   **Tests:** beide Seiten der Startlinie, genau L/2, negative Werte, eine Rundenlänge, die keine ganze Zahl ist.

##### 34. `src/core/ghost-rules.ts` (Neu) und Test (Neu)

*   **Änderung:** Die heutige Regel `keepGhost` als reine Funktion `shouldKeep(trace, best, sameRide)`: mindestens 300 s, höchstens 10.800 s, schneller oder längere Spur derselben Fahrt. Dazu `ghostKmh`. Ab M7 kommt `pickBest(rides)` dazu.
*   **Tests:** jede Bedingung einzeln.

##### 35. `src/core/pacer.ts`, `src/core/gap-text.ts` (Neu) und Tests (Neu)

*   **Änderung:** Pacer-Logik und Lückentext (`gapText`) als reine Funktionen. Die Lücke wird wie heute angezeigt.

##### 36. `src/course/route.ts` (Neu) und Test (Neu)

*   **Änderung:**
    *   In M4: Kapselung der heutigen Kurve (`at(s)`, `LEN`) und von `bngToLatLon`.
    *   In M5: Umstellung auf die Arrays aus `course.json`, mit Binärsuche über `s[]`, linearer Interpolation und `latLonAt(s)`.
*   **Tests:** `bngToLatLon` gegen 3 bekannte Punkte, `at(s)` an den Enden, Länge gleich `length`, Wrap.

##### 37. `src/devices/parse/ftms.ts`, `cycling-power.ts`, `heart-rate.ts` (Neu) und Tests (Neu)

*   **Änderung:** Reine Funktionen `DataView → { watts?, cadence?, hr? }`.
    *   FTMS liest alle Flags in der richtigen Reihenfolge, inklusive Trittfrequenz.
    *   Cycling Power liest Flags und Kurbeldaten und rechnet die Trittfrequenz aus zwei Messungen, auch wenn ein 16-Bit-Zähler überläuft.
    *   Heart Rate liest 8 oder 16 Bit.
*   **Tests:** feste Byte-Folgen nach der Bluetooth-Spezifikation, dazu je eine echte Aufnahme, falls vorhanden.
*   **Warum:** Fehler in der Byte-Auswertung zeigen falsche Watt an.

##### 38. `src/devices/connection.ts` (Neu) und Test (Neu)

*   **Änderung:** `DeviceConnection` mit dem Zustandsautomaten aus dem Abschnitt Sensoren, `lastDataAt`, bis zu 6 Versuchen im Abstand von 2,5 s, Übernahme durch einen Klick, `remember(key)` und `rejoin()` über `getDevices`. Bluetooth wird als Interface übergeben, damit das Modul rein bleibt.
*   **Tests:** Fake-Device, jeder Zustandsübergang, Fake-Uhr.

##### 39. `src/devices/trainer.ts`, `controller.ts` (Neu)

*   **Änderung:** Der heutige Trainer-Code (`useTrainer`, Senden der Steigung, Steigungsanteil) und der Code des Lenker-Controllers, beide auf `DeviceConnection` umgestellt. `useTrainer` bleibt über `window.ride` erreichbar.

##### 40. `src/export/tcx.ts` (Neu) und Test (Neu)

*   **Änderung:** `rideToTcx(ride, course)` setzt Positionen über `course.latLonAt(s)`. Ohne lat/lon (Valley) gibt es keine Positionen. `HeartRateBpm` und `Cadence` werden nur geschrieben, wenn vorhanden. `Notes` kommt aus dem Kursregister.
*   **Tests:** Pflichtelemente der TCX-Struktur, Fahrt mit und ohne Herzfrequenz, Valley ohne Position.

##### 41. `src/storage/keys.ts`, `prefs.ts`, `log.ts`, `ghost.ts` (Neu) und Tests (Neu)

*   **Änderung:** 1:1 aus dem heutigen Code, ohne Formatänderung.
    *   `keys.ts` listet alle Schlüssel als Konstanten, auch `golden-hour-ride-auth` und `golden-hour-ride-hr` für später.
    *   `prefs.ts` verwaltet Steigungsanteil, Trainer und Willkommen.
    *   `log.ts` liest und schreibt `{t, c, m, s}`, mit der Mindestdistanz von 100 m und höchstens 300 Einträgen. `ghost.ts` liest und schreibt `{t, d[]}`. Beide entfallen in M7.
    *   Jeder Schreibfehler geht an `diag`.
*   **Tests:** dasselbe Fixture wie in Eintrag 5. Lesen, Schreiben, Lesen ergibt dieselben Werte. Ein Fehler bei `setItem` wird gemeldet und wirft nicht.

##### 42. `src/diag/ring.ts`, `build-id.ts` (Neu) und Tests (Neu)

*   **Änderung:** Ringpuffer mit 200 Einträgen `{t, kind, msg}`, `report(kind, err)`, globale Handler für `error` und `unhandledrejection`, `copyText()`.

##### 43. `src/scene/*.ts` (Neu)

*   **Änderung:** Die Abschnitte für Renderer, Himmel, Gelände, Straße, Gras, Weide, Schafe, Weihnachten, Kiefern, Gebäude, Wolken, Steinbruchrauch, Staub, Wetter, Cockpit und Linse werden 1:1 übernommen. Jedes Modul exportiert `build(scene, course, opts)` und gegebenenfalls `update(dt, st)`. `riders.ts` enthält das heutige `buildRider(who, ghost)`. Der eigene Fahrer hat kein Modell, man sieht aus dem Cockpit.
*   **Warum:** Getestet wird über die E2E-Smoke-Tests, nicht mit Unit-Tests (Nicht-Ziel).

##### 44. `src/ui/*.ts`, `src/audio/*.ts`, `src/voice/voice.ts` (Neu)

*   **Änderung:** HUD, Menü (`menu.ts`), Geräte-Panel, Zusammenfassung, Toast, Hilfe-Panel (`help.ts`, mit „Copy diagnostics“), Fahrtenliste, Geräusche und Sprachsteuerung werden 1:1 übernommen. Die drei Stellen mit `innerHTML` (`index.html:1556, 1558, 1945`) werden auf DOM mit `textContent` umgestellt.

##### 45. `src/main.ts` (Ändern)

*   **Änderung:** Am Ende von M4 nur noch die Startreihenfolge: Diagnose, Kurs laden, Szene bauen, Zustand, Eingabe, UI, Schleife. Jeder Frame läuft in `try/catch`, Fehler gehen an `diag`.

#### M5: Kursregister und Kursdaten Format 2

##### 46. `tools/export-legacy-courses.ts` (Neu)

*   **Art:** Einmaliges Node-Skript, ausgeführt mit `npx vite-node`.
*   **Änderung:**
    *   Lädt die heutige Kurvenberechnung aus `src/course/route.ts` (Stand M4) mit `three` aus npm und tastet Valley und Leckhampton im Abstand von 2 m ab: `s, x, y, z`, bei Leckhampton auch `lat, lon` über `bngToLatLon`.
    *   Übernimmt für Leckhampton `dem` als `heights.bin`, dazu `size`, `cells`, `demMin`, `demMax`, `quarry` und `credit` aus `public/courses/legacy/leckhampton.js` und `osm` aus `leckhampton_osm.js`.
    *   Schreibt `public/courses/valley/course.json` und `public/courses/leckhampton/{course.json, heights.bin}`.
*   **Warum:** Der Browser berechnet die Kurve heute mit `three`. Nur dasselbe Verfahren ergibt dieselbe Länge, und eine Portierung der Formeln nach Python entfällt.

##### 47. `tools/export-legacy-courses.test.ts` (Neu)

*   **Änderung:** Die Länge in `course.json` stimmt mit `LEN` aus der M4-Kurve auf 0,1 m überein. Die Höhen in `heights.bin` sind gleich den dekodierten Werten aus `dem`.

##### 48. `public/courses/valley/*`, `public/courses/leckhampton/*` (Neu, erzeugt) und `public/courses/legacy/` (Löschen)

*   **Warum:** Kursdaten im neuen Format. `tools/build_leckhampton.py` und `build_leckhampton_osm.py` bleiben, um die Rohdaten nachvollziehen zu können.

##### 49. `src/course/registry.ts`, `format.ts` (Neu) und Tests (Neu)

*   **Änderung:**
    *   `registry.ts` enthält das Register laut technischem Plan.
    *   `format.ts` lädt `course.json` und `heights.bin` und prüft `format`, `version` gegen das Register, gleiche Arraylängen, monotones `s[]` und die Größe von `heights.bin` (`nx · nz · 2` Byte). Bei Fehlern gibt es eine verständliche Meldung statt eines schwarzen Bildschirms.
    *   `?course=` mit einer unbekannten ID fällt auf `valley` zurück, wie heute.

##### 50. `src/scene/*.ts`, `src/ui/*.ts` (Ändern)

*   **Änderung:** `real ? … : …` wird durch Eigenschaften aus dem Register ersetzt: `side`, `scenery` und `region`. `LANE` ist `−1,75` bei `side: left` und `+1,75` bei `side: right`, für Tests lesbar als `window.ride.lane`. Gelände und OSM kommen aus `course.json`.

#### M6a: Herzfrequenz und Trittfrequenz

##### 51. `src/devices/heart-rate.ts` (Neu)

*   **Änderung:** Der Brustgurt über `DeviceConnection` und `parse/heart-rate.ts`, mit Filter auf `heart_rate`, gespeichert unter `golden-hour-ride-hr`.

##### 52. `src/ui/devices-panel.ts` (Ändern)

*   **Änderung:** Neue Zeile „Heart rate“ mit Statuspunkt und Knopf „Connect“ oder „Reconnect“, im bestehenden Stil.

##### 53. `src/ui/hud.ts`, `index.html` (Ändern)

*   **Änderung:** Neue Kacheln `#h-hr` (bpm) und `#h-cad` (rpm), sichtbar ab der ersten Verbindung ihrer Quelle. Bei `stale` oder `retrying` steht „–“.

##### 54. `src/state.ts`, `src/export/tcx.ts` (Ändern)

*   **Änderung:** Die Spur bekommt die Spalten `s`, `hr` und `cad` laut Abschnitt Sensoren. TCX schreibt Puls und Trittfrequenz.

##### 55. `e2e/sensors.spec.ts` (Neu)

*   **Änderung:** CUJ 4 mit Fake-Trainer und Fake-Brustgurt: HUD-Werte, Werte in der TCX-Datei, „Reconnect“ nach dem Neuladen, Neuverbinden nach einer Trennung.

#### M6b: Minimap

##### 56. `src/ui/minimap.ts` (Neu) und `src/ui/minimap-math.ts` (Neu, rein) mit Test

*   **Änderung:**
    *   `minimap-math.ts` rechnet Kurs-x/z in Kartenpixel um, mit Rand, Seitenverhältnis und Norden oben.
    *   `minimap.ts` zeichnet die Strecke einmal in ein Offscreen-Canvas und pro Frame die Punkte aus `core/opponents.ts` und den eigenen.

##### 57. `src/core/opponents.ts` (Neu) und Test (Neu)

*   **Änderung:** Die gemeinsame Gegnerliste aus Pacer und Ghost, ab M8 mit Mitfahrern. Ab M6b liest die Minimap daraus, Szene und HUD ab M8.

##### 58. `index.html`, `src/styles/app.css` (Ändern)

*   **Änderung:** `<canvas id="minimap">` im Panel-Stil laut `DESIGN.md`. `body.clean #minimap` und eine Media Query für Fenster unter 700 × 500 blenden sie aus.

##### 59. `e2e/minimap.spec.ts` (Neu)

*   **Änderung:** Die Minimap ist sichtbar und mit H wieder verborgen. Der eigene Punkt bewegt sich, wenn die Distanz steigt (Screenshot nur der Minimap).

#### M6d: Wienerwald (blockiert durch offene Frage 3)

##### 60. `tools/sources/wienerwald.gpx` (Neu)

*   **Änderung:** Quelle ist die hochgeladene Datei `~/.t3/userdata/attachments/68798846-b03f-4cc4-be22-9fd8f669d4a1-c63e9426-03c6-4e34-87a2-d4c0d4c6a3c6-gpx.gpx` (3889 Punkte, lat 48,019–48,087, lon 16,162–16,292). Sie wird ohne `<time>`-Elemente nach `tools/sources/wienerwald.gpx` kopiert.

##### 61. `tools/build_course.py` (Neu)

*   **Art:** Python-Bauwerkzeug, nur Standardbibliothek wie die heutigen Skripte. Zuerst nur für den Wienerwald.
*   **Änderung:** Liest `tools/courses/<id>.json` und schreibt `public/courses/<id>/course.json` und `heights.bin` im Format 2.
    *   Strecke aus der GPX, geglättet und im Abstand von 2 m neu abgetastet. Start und Ende werden verbunden, wenn sie weniger als 50 m auseinanderliegen.
    *   Lokale Meter über eine transversale Mercator-Projektion um die Mitte der Strecke.
    *   Höhen über den Adapter `at-dgm`. Das Raster ist gleichmäßig mit 10 m, mit 1 km Rand um die Strecke, also rund 11,7 × 9,5 km und 2,2 MB.
    *   Interpolation der Straßenhöhe über Brücken aus OSM (`bridge=yes`).
    *   OSM-Ebene mit den Funktionen aus `build_leckhampton_osm.py` (importiert, nicht kopiert), Cache unter `tools/.cache/osm/<id>`.
    *   Abbruch bei mehr als 4 MB.

##### 62. `tools/courses/wienerwald.json` (Neu)

*   **Änderung:** Quelle `tools/sources/wienerwald.gpx`, Höhenquelle `at-dgm`, `side: right`, Scenery nur Bäume und Gebäude, Credits für OSM und die österreichischen Geländedaten.

##### 63. `tools/test_build_course.py` (Neu)

*   **Art:** `unittest`, Teil von `npm run verify`.
*   **Änderung:** Glättung, Rundenschluss und Brücken-Interpolation an synthetischen Strecken. `course.json` gegen das Format 2. `wienerwald.gpx` enthält keine Zeitstempel.

##### 64. `public/courses/wienerwald/*` (Neu, erzeugt) und `src/course/registry.ts`, `README.md` (Ändern)

*   **Änderung:** Erzeugte Kursdaten, Eintrag `wienerwald` im Register, Credits in der README.

##### 65. `e2e/smoke.spec.ts` (Ändern)

*   **Änderung:** `/?course=wienerwald` kommt in die Liste der URLs. Geprüft wird außerdem, dass `window.ride.lane` positiv ist (rechte Straßenseite).

#### M7: Supabase, Login, Fahrten auf dem Server, Titelbildschirm

##### 66. `supabase/config.toml` (Neu)

*   **Änderung:** Lokale Entwicklung mit der Supabase-CLI. `enable_signup = false`, nur E-Mail und Passwort. `site_url` und Redirect-Liste auf `https://golden-hour-ride.space.fast` und `http://localhost:5173`.

##### 67. `supabase/migrations/0001_rides.sql` (Neu)

*   **Änderung:**

    ```sql
    create table profiles (
      id uuid primary key references auth.users on delete cascade,
      display_name text not null check (char_length(display_name) between 1 and 24),
      jersey smallint not null check (jersey between 1 and 6)
    );
    create table rides (
      id uuid primary key,                         -- auf dem Gerät erzeugt (crypto.randomUUID)
      user_id uuid not null default auth.uid() references auth.users on delete cascade,
      course_id text not null,
      course_version int not null,
      started_at timestamptz not null,
      duration_s int not null check (duration_s >= 0),
      distance_m real not null check (distance_m >= 0),
      avg_mps real generated always as (distance_m / nullif(duration_s, 0)) stored,
      work_kj real not null,
      climb_m real not null,
      avg_w real,
      has_hr boolean not null default false,
      has_cadence boolean not null default false,
      track_path text not null,                    -- <user_id>/<id>.json.gz
      strava_upload_id bigint,
      strava_activity_id bigint,
      created_at timestamptz not null default now()
    );
    create index rides_user_course on rides (user_id, course_id, started_at desc);
    create table strava_tokens (
      user_id uuid primary key references auth.users on delete cascade,
      athlete_id bigint not null,
      access_token text not null,
      refresh_token text not null,
      expires_at timestamptz not null
    );
    ```

    *   RLS auf allen drei Tabellen. `profiles`: Lesen für `authenticated`, Ändern nur bei `id = auth.uid()`. `rides`: Lesen und Einfügen nur bei `user_id = auth.uid()`, kein Ändern und Löschen vom Client. `strava_tokens`: keine Policy.
    *   Ein Trigger auf `auth.users` legt das Profil an: `display_name` ist der Teil der E-Mail vor dem `@`, gekürzt auf 24 Zeichen, `jersey` die kleinste freie Nummer, sonst 1.
    *   Privater Storage-Bucket `tracks`. Lesen und Schreiben nur, wenn der erste Ordner gleich `auth.uid()` ist.
    *   Policy auf `realtime.messages`: Lesen und Senden für `authenticated`.

##### 68. `supabase/tests/rls.sql` (Neu)

*   **Art:** pgTAP-Test (`supabase test db`).
*   **Änderung:** User A kann Fahrten und Spuren von B weder lesen noch schreiben. Niemand außer der Service-Rolle liest `strava_tokens`. Profile sind für Eingeloggte lesbar, aber nur selbst änderbar. `anon` sieht nichts.

##### 69. `supabase/README.md` (Neu)

*   **Änderung:** Betriebsanleitung: Container-Liste, Secrets ersetzen, `GOTRUE_DISABLE_SIGNUP=true`, Konten und Passwörter im Studio, HTTPS und WSS über einen Reverse Proxy, nächtlicher `pg_dump` und Kopie des Storage-Volumes an einen anderen Ort, Wiederherstellungstest pro Quartal, Uptime-Check, Migrationen anwenden.

##### 70. `.env.example`, `.env.e2e` (Neu)

*   **Änderung:** `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY`. Die echten Werte stehen in `.env.local`. `.env.e2e` zeigt auf das lokale Supabase der CLI, dessen Schlüssel nicht geheim sind.

##### 71. `package.json` (Ändern)

*   **Änderung:** Abhängigkeit `@supabase/supabase-js`. Dev-Abhängigkeit `supabase` (CLI). Skripte `db:start`, `db:reset`, `db:test` und `verify:net`.

##### 72. `src/net/client.ts`, `auth.ts` (Neu)

*   **Änderung:**
    *   `client.ts` erzeugt den Client mit `auth.storageKey = 'golden-hour-ride-auth'` und gibt jedem Aufruf ein Zeitlimit von 10 s.
    *   `auth.ts`: Login, Logout, Sitzung, Profil mit Anzeigename und Trikot. Lehnt der Server das Erneuern des Tokens ab, läuft die Fahrt weiter. Der Upload wartet im Puffer bis zum nächsten Login.

##### 73. `src/storage/pending.ts` (Neu) und Test (Neu)

*   **Änderung:** IndexedDB `golden-hour-ride`, Version 1, Store `pending` mit Schlüssel `id`. Ein Eintrag ist `{id, row, track}`: `row` die künftige Zeile in `rides` ohne `user_id`, `track` die Spur `{v: 1, rows}`. Geschrieben wird alle 30 s während der Fahrt und bei „Stop“, nie bei `pagehide`.
*   **Tests:** mit `fake-indexeddb`: Schreiben, Überschreiben, Löschen, Fehler beim Schreiben geht an `diag`.

##### 74. `src/net/rides.ts` (Neu) und Test (Neu)

*   **Änderung:**
    *   `flush()`: für jeden Eintrag im Puffer Spur nach Storage, Zeile nach `rides`, dann Eintrag löschen. Läuft nach „Stop“, nach dem Login, beim `online`-Event und alle 60 s, solange der Puffer nicht leer ist.
    *   `recent(10)`, `best(courseId)` mit `pickBest` aus `ghost-rules.ts`, `loadTrack(row)`.
    *   `ghostFrom(track)` baut `{t, d[]}`.
*   **Tests:** mit einem Fake-Client: Erfolg, Netzfehler, doppeltes Senden, Abbruch zwischen Spur und Zeile.

##### 75. `src/storage/log.ts`, `ghost.ts` (Löschen) und `src/storage/prefs.ts` (Ändern)

*   **Änderung:** Nach dem ersten erfolgreichen Login löscht `prefs.ts` einmal `golden-hour-ride-log` und alle `golden-hour-ride-ghost-*`. Fahrtenliste und Ghost kommen ab jetzt aus `net/rides.ts`.

##### 76. `src/ui/login.ts`, `status-dot.ts`, `title.ts`, `title-logic.ts` (Neu) und Test für `title-logic.ts` (Neu)

*   **Änderung:**
    *   `login.ts`: Panel laut `DESIGN.md` mit E-Mail und Passwort. Bei falschen Daten „Wrong email or password“.
    *   `status-dot.ts`: `ok` bei Verbindung und leerem Puffer, `warn` bei Verbindungsabbruch oder wenn Fahrten im Puffer warten.
    *   `title-logic.ts`: `shouldShowTitle(url)` (keiner der Parameter `course`, `theme`, `scenery`, `hills`, `join`, `controller`, `stream`) und `formatRides(rows)`.
    *   `title.ts`: Overlay laut Abschnitt Titelbildschirm, mit Platzhalter für die Online-Liste. Die erste Willkommensabfrage zieht hierher um.

##### 77. `src/ui/done.ts` (Ändern)

*   **Änderung:** Nach „Stop“ zeigt eine Zeile „Saved“ oder „Will upload when online“. „Download .tcx“ ist immer da.

##### 78. `e2e/fixtures/fake-supabase.ts` (Neu)

*   **Änderung:** Für das Projekt `gate`: ein Speicher im Test und `page.route` für `/auth/v1/token`, `/auth/v1/user`, `/rest/v1/profiles`, `/rest/v1/rides` und `/storage/v1/object/tracks/*`. `page.routeWebSocket` für `/realtime/v1/websocket` beantwortet `phx_join` und `heartbeat` mit `ok` und kann Broadcasts eines Test-Mitfahrers einspielen. `login(page)` legt eine Sitzung an. Ab M7 nutzen alle Tests im Projekt `gate` diese Fixture.

##### 79. `e2e/fixtures/supabase.ts` (Neu)

*   **Änderung:** Für das Projekt `net`: Testnutzer über die Admin-API anlegen, einloggen.

##### 80. Bestehende E2E-Tests (Ändern)

*   **Änderung:**
    *   `smoke.spec.ts`, `ride-end.spec.ts`, `sensors.spec.ts`, `minimap.spec.ts` loggen sich vorher über `fake-supabase.ts` ein.
    *   `ride-end.spec.ts` prüft statt der lokalen Fahrtenliste die Zeile im Fake-Server und den Ghost bei der nächsten Fahrt.
    *   `legacy-data.spec.ts` prüft nach dem Login, dass `log` und `ghost-*` gelöscht und `hills`, `trainer` und `welcomed` erhalten sind.

##### 81. `e2e/pending.spec.ts` (Neu)

*   **Änderung:** CUJ 1. Nach dem Start gibt der Fake-Server 503 zurück. Geprüft wird:
    *   Die Fahrt läuft weiter, der Statuspunkt ist `warn`.
    *   Nach 30 s steht die Fahrt im Puffer, auch nach einem Neuladen.
    *   Nach „Stop“ zeigt die Zusammenfassung „Will upload when online“, der TCX-Download funktioniert.
    *   Antwortet der Server wieder, ist die Fahrt dort und der Puffer leer.

##### 82. `e2e/title.spec.ts` (Neu)

*   **Änderung:** CUJ 6. Ohne Sitzung zeigt `/` das Login. Mit Sitzung und 5 Fahrten im Fake-Server zeigt `/` die Liste. `/?course=leckhampton` zeigt keinen Titelbildschirm. „Ride again“ lädt `?course=<letzter Kurs>`. Ist der Server nicht erreichbar, steht „Server not reachable“.

##### 83. `e2e/auth.spec.ts` (Neu, Projekt `net`)

*   **Änderung:** Login, falsches Passwort, Anzeigename ändern, Logout. Eine Registrierung über die API wird abgelehnt. Der Upload einer Fahrt kommt im echten Storage und in `rides` an.

#### M8: Live-Mitfahrer

##### 84. `src/net/peers.ts` (Neu) und Test (Neu)

*   **Änderung:** Rein. `ingest(msg, empfangen)` verwirft kleinere oder gleiche `seq`. `predict(peer, now)` mit höchstens 2 s Vorausrechnung. `sAt(peer, now)` mit 0,5 s Überblendung und Sprung ab 50 m. `status(peer, now)` mit `live`, `stale` (ab 5 s) und `gone` (ab 30 s).
*   **Tests:** Naht an der Startlinie, veraltete und doppelte Nachrichten, Grenze von 2 s, Überblendung, Sprung, `stale` und `gone`.

##### 85. `src/net/live.ts` (Neu)

*   **Änderung:** Privater Kanal `riders` mit Presence und Broadcast `pos` laut technischem Plan. Gesendet wird einmal pro Sekunde, solange man fährt, im Modus `?scenery` nie. Kanalzustände gehen an `diag` und an den Statuspunkt. `window.ride.peers` liefert die aktuelle Liste für die Tests.

##### 86. `src/net/join.ts` (Neu) und Test (Neu)

*   **Änderung:**
    *   `joinCheck(peer, now, registry)`: `null` oder ein Grund für die Sperre (`stale`, andere Kursversion, unbekannter Kurs).
    *   `joinLink(peer)` baut `?course&join&s&spd&at`.
    *   `joinStart(params, now, L)` gibt `predict − 5 m` zurück, über die Startlinie hinweg.
    *   `joinCorrect(own, peer, now, L)` gibt einmal eine neue Position zurück, wenn der Abstand größer als 20 m ist.
*   **Tests:** Start kurz vor und kurz nach der Startlinie. Veralteter Fahrer: Knopf gesperrt. Andere Kursversion: Knopf gesperrt. Korrektur nur einmal und nur über 20 m.

##### 87. `src/scene/riders.ts`, `src/ui/name-tags.ts` (Ändern, Neu)

*   **Änderung:** Mitfahrer mit Trikotfarbe, Fahrlinie nach Trikot und Deckkraft aus `core/opponents.ts`. Namensschilder als DOM-Label über `textContent`.

##### 88. `src/ui/hud.ts`, `minimap.ts`, `title.ts`, `menu.ts` (Ändern)

*   **Änderung:**
    *   Das HUD zeigt die Anzahl der Mitfahrer und die Lücke zum nächsten davor und dahinter.
    *   Die Minimap zeigt Punkte in Trikotfarbe.
    *   Titelbildschirm und Menü bekommen die Online-Liste mit „Start with <Name>“. Ist der Knopf gesperrt, steht der Grund daneben.

##### 89. `e2e/multiplayer-gate.spec.ts` (Neu, Projekt `gate`)

*   **Änderung:** `fake-supabase.ts` spielt einen Test-Mitfahrer ein. Er erscheint in `window.ride.peers`, auf der Minimap und mit Namensschild. Bleiben seine Meldungen aus, wird er nach 5 s blass und ist nach 30 s weg.

##### 90. `e2e/multiplayer.spec.ts` (Neu, Projekt `net`)

*   **Änderung:** Zwei Browserkontexte, A und B, gegen das echte lokale Supabase. Nur `Date` wird gefälscht, nicht die Timer, damit die Heartbeats von supabase-js weiterlaufen.
    *   **CUJ 2:** B startet bei A. Nach der Korrektur ist der Abstand höchstens 20 m. Beide sehen einander in `window.ride.peers`. B überholt A, und das Vorzeichen der Lücke wechselt.
    *   **CUJ 3:** Das Netz von A wird blockiert. B sieht A nach 5 s `stale` und nach 30 s `gone`, die Fahrt von B läuft weiter.

#### M9: Strava

##### 91. `supabase/functions/strava-connect/index.ts` (Neu)

*   **Änderung:** Prüft die Sitzung, tauscht den Code gegen Tokens (`POST https://www.strava.com/oauth/token`) und speichert sie in `strava_tokens`. `STRAVA_CLIENT_ID` und `STRAVA_CLIENT_SECRET` kommen aus den Secrets der Function.

##### 92. `supabase/functions/strava-upload/index.ts` (Neu) und `index.test.ts` (Neu, Deno-Test)

*   **Änderung:** Ablauf laut Abschnitt Strava: Größenlimit 5 MB, Besitz der Fahrt, Token erneuern, Upload mit `data_type=tcx.gz` und `external_id`, Status alle 2 s bis 30 s, Typ `VirtualRide`, IDs in `rides`, „duplicate“ als Erfolg.
*   **Tests:** mit gemocktem `fetch`: Token erneuern, Duplicate, fremde Fahrt (403), zu groß (413), Strava nicht erreichbar, Zeitüberschreitung beim Status und Fortsetzen über `strava_upload_id`.

##### 93. `src/strava/strava.ts` (Neu), `src/ui/done.ts`, `src/ui/title.ts` (Ändern)

*   **Änderung:**
    *   „Connect Strava“ im Profil, mit `state` in `sessionStorage` und Rücksprung auf `/?strava=callback`.
    *   Nach einer Fahrt und auf dem Titelbildschirm zeigt „Upload to Strava“ den Status, bei gesetztem `strava_activity_id` einen Haken. Ohne Verbindung gibt es nur „Download .tcx“.

##### 94. `e2e/strava.spec.ts` (Neu, Projekt `gate`)

*   **Änderung:** CUJ 5. `fake-supabase.ts` beantwortet `/functions/v1/strava-*`, `page.route` die Weiterleitung zu Strava. Geprüft wird: verbinden, hochladen, kein zweiter Upload beim zweiten Klick, ohne Verbindung nur der Download.

### Verifikationsplan

*   **Bei jeder Veröffentlichung (`deploy.sh`):** `npm run verify`, also Typprüfung, ESLint, Vitest mit 90 % Abdeckung der reinen Module, `python3 -m unittest discover tools`, Build und alle E2E-Tests im Projekt `gate` gegen `build/`, darunter `e2e/design.spec.ts`. Nach der Veröffentlichung `e2e/smoke.spec.ts` gegen die Live-Adresse.
*   **Einmal pro Meilenstein ab M7 (`npm run verify:net`, Docker auf dem Entwicklungsrechner):** `supabase test db` (RLS), `deno test supabase/functions` (Strava) und die E2E-Tests im Projekt `net` gegen das echte lokale Supabase.
*   **Manuell mit echter Hardware**, nur in den betroffenen Meilensteinen:
    *   M3, M4 und M6a: echter Trainer (FTMS) mit Steigung;
    *   M6a: echter Brustgurt;
    *   M8: zwei echte Rechner gegen das selbst gehostete Supabase auf dem Wienerwald, sonst auf Leckhampton.

    Die Ergebnisse stehen in der Commit-Nachricht des Meilensteins.

--------------------------------------------------------------------------------

*Drafted with EGM*
