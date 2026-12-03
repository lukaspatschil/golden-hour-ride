# Gesamtbericht zum Review von `docs/designs/group-riding.md`

* **Modus:** Gesamtbericht, alle Stufen
* **Datum:** 2026-12-02
* **Bereiche:** FeatureRange 1–487, DetailedRange 488–1166
* **Kontext:** `index.html`, `deploy.sh`, `remote/remote-laptop.js`, `remote/server/index.ts`, `tools/build_leckhampton.py`, `README.md`, `concepts_brief.md`

| Stufe | Reviewer | Status | Bericht |
| --- | --- | --- | --- |
| 5: Zoom Out | zoom-out, inventive-catalyst | abgeschlossen | `zoom_out_report.md` |
| 6: Verständnis | comprehension | abgeschlossen | `comprehension_report.md` |
| 7: Kritik | design, structural, style | abgeschlossen | `critic_report.md` |
| 8: Zwischen-Zoom-Out | zoom-out | abgeschlossen | `intermediate_zoom_out_report.md` |
| 9: Umsetzungsreife | implementation-readiness, codebase-details, style | abgeschlossen | `implementation_readiness_report.md` |

## Urteil

Das Dokument ist **noch nicht freigabereif.**

**Was trägt:**

- die Problembeschreibung;
- die Ziele und Benutzerreisen;
- die Reihenfolge der Meilensteine: erst testen, dann Vite, dann zerlegen;
- die Grundsätze: eingefrorene Adresse und Schlüssel, Netz optional, Kursregister.

**Was nicht trägt:**

- **Vier Entscheidungen fehlen:** Sync, Registrierung, Positionsmodell und Kanäle. An ihnen hängen rund 20 Einzelbefunde.
- **Die Gates schlagen fehl:** M1 und M3 würden so, wie sie beschrieben sind, beim ersten Lauf rot.
- **Formate fehlen:** Kursdaten v2, IndexedDB und Storage sowie das DB-Schema sind nicht festgelegt.
- **Alternativen ohne Begründung:** Abgelehnte Alternativen stehen ohne technischen Zielkonflikt da. Laut Standard ist das ein Blocker.

Stufe 8 hat gezeigt, dass mehrere Korrekturen aus den Stufen 5 bis 7 sich widersprechen. Die Liste unten folgt deshalb dem **kleinsten stimmigen Satz an Änderungen** aus Stufe 8, nicht der Summe aller Vorschläge.

## A. Entscheidungen des Autors (vor allen anderen Korrekturen)

| # | Frage | Optionen | Empfehlung der Reviewer | Folgen |
| --- | --- | --- | --- | --- |
| D1 | Sollen fertige Fahrten auf den Server hochgeladen werden? | (a) streichen; (b) behalten | (a), weil keine Benutzerreise die Daten liest | (a) streicht `rides`, `tracks`, Ausgang, `net/sync.ts`, die Abfrage beim ersten Login, CO-6, CR-17, CR-4, IR-26 (zum Teil) und IR-27. (b) braucht: Ausgang nur mit Login, `user_id` im Eintrag, ehrlicher Text zur Herzfrequenz, Backups. |
| D2 | Registrierung offen oder geschlossen? | offen; geschlossen (`GOTRUE_DISABLE_SIGNUP`), Konten legt der Autor an | geschlossen, nur Passwort, kein Magic Link | Damit entfallen SMTP, SPF/DKIM, die Registrierungs-UI und „Konten auf Einladung“. Der Preis ist ein manueller Passwort-Reset. Private Realtime-Kanäle mit Policy „authenticated“ werden Pflicht. |
| D3 | Positionsmodell für Mitfahrer | Vorausrechnung, Verzögerung oder Zeitreihe `{t,u}` | Ein Modell: `s + spd × min(alter, 2 s)`, Alter ab lokaler Empfangszeit, eingeblendet über 0,5 s. Gegner liefern `sAt(now)`. Das Ghost-Format bleibt. | Damit entfallen `displayPos`, `ts`, `paused`, `jump` und `lap` sowie CR-11. ZO-1 wird nur beim Lesen umgesetzt. |
| D4 | Ein Kanal oder zwei (`ride:*` und `lobby`)? | zwei, wie im Abgleich gewählt; einer (`riders`) | einer, Presence trägt Kurs und Version | Damit entfallen das Lobby-Protokoll und die Kanaltrennung nach einem Deploy. Der Einstieg kommt über den Link mit `s`, `spd`, Empfangszeit und Version. **Achtung:** Der Autor hat beim Abgleich den Lobby-Kanal bestätigt. Das ist also ein Widerspruch zu einer bereits getroffenen Entscheidung. |

### Entscheidungen des Autors (2026-12-03)

- **D1, weder (a) noch (b): Der Server ist die einzige Quelle für Fahrten.**
  - **D1a:** Login ist Pflicht für jede Fahrt. Damit entfallen Solo ohne Konto und Offline-Fahren. Ziel „Netz optional“ und der Skip auf dem Titelbildschirm werden gestrichen.
  - **D1b:** Die laufende Fahrt liegt lokal nur als Puffer, bis der Server den Upload bestätigt hat. Danach wird sie gelöscht. Es gibt keinen lokalen Verlauf. Der Titelbildschirm zeigt nur Serverdaten und höchstens den Hinweis „Fahrt wartet auf Upload“.
  - **D1c:** Der Ghost kommt vom Server, als Sekundenspur der besten eigenen Fahrt pro Kurs.
  - **D1d:** Alte localStorage-Daten (`golden-hour-ride-log`, `-ghost-*`) werden verworfen und nicht importiert.
  - **Folgen:** A21 gilt jetzt als hätte D1 = (b): Schema, Track-Format und Backups. Die Abfrage beim ersten Login entfällt, weil nichts importiert wird. Der Datenschutz-Text zur Herzfrequenz (A23) muss sagen, dass sie auf dem eigenen Server liegt.
- **D2:** Geschlossen, nur Passwort, private Kanäle (Empfehlung).
- **D3:** Ein Modell mit Vorhersage (Empfehlung).
- **D4:** Ein Kanal `riders` (Empfehlung). Der Autor hebt damit seine frühere Lobby-Entscheidung bewusst auf.

## B. Aktionsliste

### 🔴 Blocker

| ID | Aktion | Bereich |
| --- | --- | --- |
| A1 | Alle Alternativen mit einem technischen Zielkonflikt begründen und „Vom Autor abgelehnt“ streichen. Für F angeben, warum der Punkt unkritisch ist. | Feature |
| A2 | Positionen schützen: private Kanäle und D2. Ein Satz: Absender-Identität wird nicht erzwungen (Anti-Cheat ist ein Nicht-Ziel). | Feature |
| A3 | M1 gegen die echte UI: Texte „Reconnect“ und „Bike: power only“. Das CDN (jsDelivr, cdnjs) bei `legacy` und `live` freigeben. Fixture-Formate für `hills`, `trainer` und `welcomed`. | Plan M1 |
| A4 | M3 grün machen: `@ts-nocheck` und eine ESLint-Ausnahme für `src/main.ts` bis M4, `passWithNoTests`, `build.target: 'es2022'` oder Vite ab 7 fest pinnen, Ladepfade für Texturen und Kurse auf `public/` umstellen. | Plan M3 |
| A5 | Kursdaten v2 vollständig festlegen: JSON-Schema plus Binärlayout `heights.bin` als ein gleichmäßiges Raster mit 10 m. Den Satz „nahe der Straße voll“ streichen. Die Ebene aus OSM übernehmen (Gebäude, Bäume, Hecken, Mauern, Wald) samt Abhängigkeit vom Cache. | Feature und Plan M5 |
| A6 | M6d als blockiert markieren, bis Höhendatensatz und GPX-Pfad im Repo feststehen. | Plan M6d |

### 🟡 Major

| ID | Aktion |
| --- | --- |
| A7 | Abschnitt „Risiken und Gegenmaßnahmen“ mit rund 6 Zeilen: die 5 Risiken aus dem Brief ausgeschrieben, Spacefast mit Vite, Ausfall oder Kompromittierung des eigenen Servers mit manuellem Reset. Bezüge auf den Brief durch eigenen Text ersetzen. Die 3 Join-Testfälle direkt bei `join.ts` eintragen. |
| A8 | Strava: Der Client sendet seine TCX-Datei (gzip, Größenlimit) mit `external_id = ride_id`. Scope `activity:write`, Prüfung von `state`, Polling mit Intervall und Timeout, Status lokal. `_shared/tcx.ts` und die Kursdaten auf dem Server entfallen. |
| A9 | `s` an jede Spurzeile anhängen. Das Spurformat vollständig ausschreiben: `[t, x, y, z, d, v, w, s, hr, cad]`. |
| A10 | Ghosts unabhängig von der Länge machen: die Regel mit 1 m und das Feld `v` streichen. Valley und Leckhampton für v2 einmal mit `three` aus npm aus der heutigen Kurve abtasten. `build_course.py` nur für den Wienerwald. Die alten Skripte nicht löschen. |
| A11 | Ride-ID: `t` bleibt ISO-Zeit, dazu kommt ein eigenes Feld `id`. |
| A12 | `deploy.sh` und `verify` genau festlegen. Reihenfolge der Prüfungen, keine doppelten E2E-Läufe. Bestehende Schritte erhalten: `dist/.gitignore`, `git init`, `mkdir dist/server`, die Flags von `sf publish`, den Befehl für die Live-Version. Die Deploy-Sperre läuft gegen ein Fake-Realtime, die Suite gegen echtes Supabase pro Meilenstein. Die Supabase-URL zur Laufzeit oder als Override für die Tests. |
| A13 | Design-Test und `DESIGN.md`: Werte vollständig aus dem echten CSS ableiten. Markierung für den Token-Block, Inline-Styles in die Prüfung aufnehmen oder ausschließen. 6 Trikotfarben als Hex-Werte festlegen. „Optisch ändert sich nichts“ mit einem Screenshot-Vergleich prüfen. |
| A14 | E2E-Methoden: `page.screenshot` statt Pixel-Auslesen. Ein Test-Hook über `window.ride` statt 7.200 Frames. Klick auf „Pair“ im Test für den Schalthebel. Uhr nur für `Date` faken, wenn mit echtem Supabase getestet wird. |
| A15 | `RideState` mit den echten Feldern. Die Methoden auflisten, die `remote-laptop.js` braucht. Kein `kind:'self'` mit Beinen: Die Trittfrequenz steuert nur das Cockpit oder nichts. |
| A16 | Geräte: Schwellenwert für `stale`. Das Reconnect-Verhalten bleibt wie heute (6 Versuche alle 2,5 s, ein Klick übernimmt), oder die Änderung wird bewusst begründet. Die Kacheln bei `stale` widerspruchsfrei beschreiben. |
| A17 | Den Lazy-Start mit einem festen `storageKey` der Sitzung umsetzen. Das Verbot von `@supabase/*` gilt überall außer in `net/client.ts`. |
| A18 | Titelbildschirm mit stehender Szene statt Leerlauf. Die bestehenden Speicherungen bei `pagehide` und `visibilitychange` unter E2E-Test stellen. |
| A19 | Die Abdeckungsliste um alle reinen Module ergänzen. Die Abhängigkeit von M6c bei M8 und M9 eintragen. `.env.local` in `.gitignore` aufnehmen. |
| A20 | Fahrlinien aus dem Profilfeld `jersey` ableiten, konkrete Werte pro Platz, Spiegelung bei `side: right`, keine Überschneidung mit Pacer und Ghost. |
| A21 | Wenn D1 = (b): DB-Schema vollständig (Typen, Primärschlüssel, Defaults, `strava_status`), Default-Name im Trigger, Formate für IndexedDB und Storage, Regel für alte lokale Fahrten. |
| A22 | Verständnis: Spacefast, `sf` und `dist/` in einem Absatz erklären. Skip, Ghost, Pacer und den Handy-Schalthebel je in einem Satz. „Option A“ korrigieren. CUJ 1 mit Login-Zustand. Die offenen Fragen nummerieren. |
| A23 | Datenschutz-Text zur Herzfrequenz ehrlich formulieren. Bei D1 = (a) reicht „nie an Mitfahrer; nur in der eigenen TCX und auf Strava“. |
| A24 | Begründung für das Selbst-Hosting richtigstellen: Datenhoheit oder Kontrolle statt Kosten. Die Container-Liste nennen, mit Edge-Runtime für Strava. |
| A25 | Struktur: Risiken als H2. „Künftige Verbesserungen“ als H2. Meilensteine als eigene H2. Reihenfolge Problem → Ziele → CUJs → Architektur → NFRs → Risiken → Alternativen → Fragen → Zukunft. Das Datenfluss-Diagramm neu zeichnen. |
| A26 | Unprüfbares prüfbar machen: Zeit bis zum ersten Frame höchstens X ms über dem Wert aus M1. Minimap ausblenden unter N px. Kein Lint-Versprechen ohne passende Regel. Namensschild festlegen (DOM-Label). |

### 🟢 Nits

| ID | Aktion |
| --- | --- |
| A27 | Begriffe: „Fahrlinie“ statt „Spur“ für die Lane, „Upload-Warteschlange (Ausgang)“, eine einheitliche Formulierung für „Supabase nicht erreichbar“, Deutsch und Englisch nicht mischen, Grammatik korrigieren. |
| A28 | Kleinkram im Code: rund 17 statt 40 leere `catch`, Minimap in `body.clean`, `?controller` im Titel-Check, `three/addons` beibehalten, `@types/web-bluetooth`, `happy-dom`, Node-Version, Ports, README-Credits, `menu.ts` und das Hilfe-Panel in der Dateiliste, `?course=valley` für „Ride again“, Mindestdistanz `MIN` von 100 m im Log. |
| A29 | Optional: automatischer Rollback nur nach einem Retry, sonst reicht es, den Rollback-Befehl auszugeben. |

## C. Zuordnung der Befunde

| Aktion | Ursprungsbefunde |
| --- | --- |
| D1 | ZO-4, IZ-1, CO-6, CR-16, CR-17, CR-4, IR-26, IR-27 |
| D2 | CR-2, ZO-9, IZ-3 |
| D3 | ZO-1, ZO-2, CR-10, CR-11, IZ-2 |
| D4 | ZO-10, ZO-12, IZ-5, CO-16, IR-32 |
| A1 | CR-1 (design, structural, style), Stil-Stufe 7 M7 |
| A2 | CR-2, IZ-3 |
| A3 | IR-1, IR-2, IR-30 |
| A4 | IR-3, IR-4, IR-5 |
| A5 | IR-6, IR-25, ZO-8, CR-15, IZ-4 |
| A6 | IR-7 |
| A7 | CR-3, CR-4, CO-1, IZ-6 |
| A8 | ZO-3, CR-9, CO-5, IN-2, IR-34 |
| A9 | CR-8, IN-3, IR-22 |
| A10 | ZO-7, CR-7, CO-12, IN-1, IR-24 |
| A11 | IR-19 |
| A12 | ZO-6, CO-4, CR-14, IR-15, IR-16, IR-17, IN-4 |
| A13 | IR-8, IR-9, IR-35, Stil-Stufe 9 M4/M5 |
| A14 | IR-10, IR-11, IR-12, IR-13 |
| A15 | IR-20, IR-21 |
| A16 | IR-28, IR-29 |
| A17 | IR-31, IR-14 |
| A18 | CR-16, IZ-7 |
| A19 | CO-7, CO-8, IR-14, IR-18 |
| A20 | ZO-11, IN-7, IR-33, Design-Nit Fahrlinien |
| A21 | IR-22, IR-26, IR-27 (nur bei D1 = b) |
| A22 | CO-2, CO-3, CO-6, CO-9, CO-10, CO-14, CR-21 |
| A23 | CR-17 |
| A24 | ZO-9, CR-6, IN-5 |
| A25 | CR-5, Struktur-Nits |
| A26 | CR-20, IR-35, IR-36 |
| A27 | CO-11, CR-18, CR-19, Stil-Nits Stufe 7 und 9 |
| A28 | Codebase-Nits Stufe 9, Design-Nits Stufe 7 |
| A29 | CR-14, IN-4 |

## D. Nicht geprüft

Diese Punkte haben die Reviewer aus allgemeinem Wissen angenommen. Sie sollten vor der Umsetzung gegen aktuelle Dokumentation geprüft werden:

- Strava: das Athleten-Limit, die Duplikat-Erkennung über `external_id` und ob die Verarbeitung asynchron ist.
- Supabase: ob Realtime-Kanäle öffentlich sind und wie Realtime Authorization funktioniert, das Löschen der Sitzung bei abgelehntem Refresh-Token, die Größenlimits der Edge Functions bei selbst gehostetem Betrieb.
- Spacefast: ob es Vite-Builds verarbeitet.
- Vite: ab welcher Version top-level `await` standardmäßig unterstützt wird.
- Der Szenen-Code in `index.html`, Zeilen 414 bis 1440, wurde nur teilweise gelesen.
