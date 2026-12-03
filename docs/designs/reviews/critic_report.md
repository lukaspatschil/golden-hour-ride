# Stufe 7: Kritischer Review. Bericht zu `docs/designs/group-riding.md`, Zeilen 1–487

Drei Reviewer haben diesen Teil geprüft, alle drei sind abgeschlossen:

- **egm-design** (Standard: feature-spec)
- **egm-structural** (Standard: feature-spec)
- **egm-style**

**Ergebnis:** Der Feature-Teil besteht den Feature-Spec-Standard noch nicht. Es gibt 2 Blocker, 15 Major-Befunde und Nits.

## 🔴 Blocker

### CR-1: Ablehnungen nur mit „Vom Autor abgelehnt“ begründet

Dieser Befund kam von Design, Struktur und Stil gleichermaßen. Betroffen sind die Zeilen 390, 401, 410, 416, 428, 440, 446 und 456.

- **Was der Standard verlangt:** Eine Ablehnung, die einer Person zugeschrieben wird, braucht einen Link auf eine Diskussion. Außerdem verlangt der Standard für jede Ablehnung einen konkreten technischen oder fachlichen Zielkonflikt.
- **Was fehlt:** Bei A, B, F, H, I und J steht nur eine Vorliebe:
  - A: „soll auf eigenem Supabase liegen“
  - F: „unbedenklich“
  - H: „vorerst nicht relevant“
  - I: „reicht“
  - J: „zugunsten von TypeScript“
- **Korrektur:** Die Zuschreibung streichen und je einen Zielkonflikt nennen. Beispiele:
  - **A:** Das Relay kennt keine Konten und fragt nur ab. Für Login und das Strava-Secret braucht es also ohnehin ein zweites Backend.
  - **J:** Zwei UI-Stile im Code. JSDoc veraltet, weil kein Compiler es erzwingt.
  - **F:** Begründen, warum der Punkt unkritisch ist, zum Beispiel weil er öffentlich ist und keine Wohnadresse.

### CR-2: Das Datenschutzversprechen für Positionen ist nicht umgesetzt

Gemeldet von Design. Betroffen sind die Zeilen 468, 298, 302, 317 und 484.

- **Kanäle sind offen:** Supabase-Realtime-Kanäle sind standardmäßig öffentlich. Wer den Anon-Key aus dem Bundle hat, kann `ride:*` und `lobby` mitlesen.
- **Identität ist fälschbar:** `uid` in der Nachricht setzt der Client selbst. Jeder kann also unter fremder ID senden.
- **Registrierung ist offen:** Damit kann jeder Fremde sehen, wer online ist, und den selbst betriebenen SMTP-Server für Spam benutzen.
- **Korrektur:**
  - Private Kanäle mit RLS auf `realtime.messages` einrichten.
  - Die Identität des Absenders aus dem Presence-Key oder dem JWT nehmen, nicht aus der Nachricht.
  - Für v1 entscheiden: Registrierung abschalten (`GOTRUE_DISABLE_SIGNUP`) oder nur auf Einladung.

## 🟡 Major

### Struktur

- **CR-3: Es fehlt ein Abschnitt „Risiken und Gegenmaßnahmen“.** Gemeldet von Struktur und Design.
  - Risiken sind über Ziele, offene Fragen und NFRs verstreut.
  - Für mehrere fehlen Gegenmaßnahmen: Strava-Limit, Spacefast verarbeitet keinen Vite-Build, kein Docker, Ausfall oder Kompromittierung des selbst gehosteten Supabase, Patches für rund 10 Container, Zustellbarkeit der Mails, geleakte Strava-Tokens, Reconnect-Stürme nach einem Ausfall, IndexedDB-Daten, die der Browser verwirft.
  - Vorschlag: eine Tabelle mit den Spalten Risiko, Wirkung, Gegenmaßnahme, Meilenstein.
- **CR-4: „siehe M7“ für Backups verweist ins Leere** (Zeile 416). Die Zeile M7 in der Tabelle (Zeile 375) nennt weder Backups noch einen Uptime-Check, und im Plan kommen Backups gar nicht vor. Z2 verspricht aber, dass keine Daten verloren gehen.
- **CR-5: „Künftige Verbesserungen“ steht unter den NFRs** (Zeile 478). Der Abschnitt sollte eine eigene H2 werden.

### Design

- **CR-6: Alternative D begründet die Ablehnung mit Kosten, ohne Zahlen** (Zeile 415). Gemeldet von Design. Stufe 5 hatte dasselbe in ZO-9 gemeldet.
  - Rechnung: 5 Fahrer, je 1 Nachricht pro Sekunde an 4 andere, ergibt rund 72.000 Zustellungen pro Stunde. Laut Brief, Zeile 25, ist das kein Problem.
  - Die Kosten für Selbst-Hosting sind nicht beziffert.
  - Korrektur: beide Seiten beziffern, oder mit einem anderen Grund ablehnen.
- **CR-7: Die Kompatibilitätsregel für alte Ghosts widerspricht Z2** (Zeile 263). Stufe 5 hatte das in ZO-7 gemeldet.
  - Alte Ghosts `{t,d[]}` speichern die kumulierte Distanz. Ihre Position ist `st.s + gap`, das hängt nicht von der Rundenlänge ab.
  - Die Längenprüfung auf 1 m hat nichts zu vergleichen und würde im Zweifel alle Ghosts verwerfen.
  - Korrektur: Ghosts sind unabhängig von Version und Länge und bleiben immer erhalten. Die Version gilt nur für Live-Kanäle.
- **CR-8: Die Spur speichert keine Kursposition** (Zeilen 201, 273, 289).
  - Eine Zeile der Spur ist heute `[t, x, y, z, d, v, w]`. lat/lon kommt aus `bngToLatLon`, das nur in Großbritannien funktioniert.
  - Ohne `s` pro Zeile lässt sich lat/lon für den Wienerwald und auf dem Server nicht zuverlässig bestimmen.
  - Korrektur: `s` (oder lat/lon) an jede Zeile anhängen.
- **CR-9: Der Strava-Upload hängt vom Sync ab und hat zwei TCX-Erzeuger** (Zeilen 289–292). Stufe 5 hatte das in ZO-3 gemeldet.
  - Ist der Ausgang noch nicht hochgeladen, fehlt auf dem Server die Spur.
  - Strava verarbeitet Uploads asynchron, der Status muss abgefragt werden. Das fehlt.
  - Korrektur: Der Client schickt seine TCX-Datei. Der Upload bekommt die Zustände `pending`, `polling`, `done`, `failed` und `duplicate`.
- **CR-10: Zeitmodell der Mitfahrer unklar, gerechnet wird mit der Uhr des Senders** (Zeilen 306, 309–312). Stufe 5 hatte das in ZO-2 gemeldet.
  - Es ist offen, welches Modell die Lücke bestimmt und welches die Darstellung.
  - Weil das Alter aus dem `ts` des Senders berechnet wird, lässt eine Uhrenabweichung Fahrer fälschlich verblassen.
  - Korrektur: das Alter aus der lokalen Empfangszeit berechnen, ein einziges Modell festlegen, und einen Test mit Uhrenabweichung schreiben.
- **CR-11: Hintergrund-Tabs und `paused` sind nicht abgestimmt** (Zeilen 307, 312).
  - Nach `paused: true` ist der Fahrer still und verschwindet nach 30 s.
  - Offen ist, ob er stehen bleibt, ob er weiter vorausgerechnet wird (`spd = 0`), und ob er bleibt, solange Presence ihn noch zeigt.
- **CR-12: „Bei X starten“ kämpft gegen das verzögerte Laden** (Zeilen 182, 317–320). Stufe 5 hatte das in ZO-5 gemeldet.
  - Ein falscher Toast „nicht online“ ist möglich.
  - Der Join-Link enthält keine Version.
  - Die Sperre bei veralteten Fahrern und anderer Version aus dem Brief fehlt.
  - Korrektur: den Timer erst ab erfolgreichem Kanalbeitritt starten, die Version in die URL schreiben, den Knopf bei anderer Version sperren.
- **CR-13: Der Handy-Schalthebel bleibt weder unverändert noch still** (Zeilen 217, 220, 359).
  - `remote-laptop.js` erkennt kein fehlendes Relay. Es fügt immer „Pair phone“ ein und zeigt „Lost the relay, retrying…“.
  - Als klassisches `<script>` läuft es vor den Vite-Modulen. Ob `#devices`, `#devbtn` und `#dd-voice` dann schon existieren, ist offen.
  - Korrektur: diese Elemente als statisches HTML anlegen oder das Skript erst nach `main.ts` laden. Die Aussagen „unverändert“ und „still“ korrigieren.
- **CR-14: Der Smoke-Test läuft erst nach dem Live-Gang, und getestet wird vielleicht ein anderes Artefakt** (Zeilen 348–358).
  - `sf publish` ist sofort live.
  - Spacefast baut auf eigenen Servern, also womöglich ein anderes Artefakt als das getestete.
  - Schritt 6 lässt aus, was das Relay heute braucht: `sf.jsonc`, `package.json`, `server/index.ts` und den Commit in `dist/`.
  - Korrektur: bei einem fehlgeschlagenen Smoke-Test automatisch zurückrollen und den Inhalt von `dist/` vollständig auflisten.
- **CR-15: Das Höhenraster passt nicht zu Budget und Auflösung** (Zeilen 260, 262, 91). Stufe 5 hatte das in ZO-8 gemeldet.
  - Ein Raster mit 1 m entlang 30,4 km bei ±100 m ergibt rund 12 MB.
  - Das Format kennt keine zweite Auflösung.
  - Für `valley` ist offen, ob es überhaupt eine `heights.bin` gibt.
- **CR-16: Leerlauf hinter dem Titelbildschirm und Fahrten ohne Stop** (Zeilen 324, 291).
  - Fährt die Szene im Leerlauf, zählen Fahrtenliste, Ghost-Spur und Live-Senden mit.
  - Eine Fahrt, deren Tab nur geschlossen wird, landet nie im Ausgang.
  - Korrektur: Der Leerlauf zeichnet nichts auf und sendet nichts. Bei `pagehide` kommt die laufende Fahrt in den Ausgang.

### Stil

- **CR-17: Die Herzfrequenz bleibt nicht lokal** (Zeilen 100, 468). Gemeldet von Stil und Design.
  - Die Spur mit Herzfrequenz landet im Storage-Bucket `tracks` und auf Strava.
  - Herzfrequenz sind Gesundheitsdaten.
  - Korrektur: entweder ehrlich formulieren („nie an Mitfahrer; in der eigenen Spur auf dem Server, nur für den Besitzer, und auf Strava“) oder vor dem Upload entfernen.
- **CR-18: „Spur“ steht für zwei Dinge.** Gemeldet von Stil. Stufe 6 hatte das in CO-11 gemeldet. Für die Fahrspur auf der Straße „Fahrlinie“ oder „Lane“ verwenden.
- **CR-19: „Ausgang“ ist nicht definiert.** Beim ersten Vorkommen „Upload-Warteschlange (Ausgang)“ schreiben.
- **CR-20: Zwei Anforderungen sind nicht prüfbar.**
  - „Das erste Bild ist nicht langsamer als heute“ (Zeile 470): Korrektur „höchstens X ms über dem in M1 gemessenen Wert“.
  - „bei sehr kleinen Fenstern“ (Zeile 338): Korrektur „schmaler als N px“.
- **CR-21: „Skip“ ist nicht erklärt** (Zeilen 299, 319). Stufe 6 hatte das in CO-9 gemeldet.

## 🟢 Nits

### Struktur

- **Reihenfolge der Abschnitte:** Offene Fragen und NFRs stehen an ungünstiger Stelle. Vorschlag: Problem → Ziele → CUJs → Architektur → NFRs → Risiken → Alternativen → Offene Fragen → Zukunft.
- **Meilensteine:** Sie stehen unter „Architektur“ und sollten eine eigene H2 werden.
- **Datenfluss-Diagramm:** Es ist rechts unten verschoben, und die Klammer für Bluetooth ist nicht geschlossen.
- **Trennlinien:** Sie werden uneinheitlich gesetzt.
- **Überschrift:** „Technischer Plan (Architektur)“ besser „Architektur“, dann ist die Grenze zum Implementierungsplan eindeutig.

### Design

- **Zahl der `catch {}`:** Gezählt sind eher 20–26 leere Blöcke, nicht 40.
- **Spurformat:** richtig ist `[t, x, y, z, d, v, w]`, nicht `[t, d, ...]`.
- **Fahrlinien:**
  - nach sortierter `uid` vergeben statt nach Reihenfolge in Presence;
  - bei `side: right` spiegeln;
  - der Ghost liegt heute bei +0,9, wenn kein Pacer da ist.
- **Lückenberechnung:**
  - `mod` muss ein echtes Modulo sein, denn JavaScripts `%` kann negativ werden;
  - die Einheit der Lücke angeben;
  - eine volle Runde Vorsprung sieht aus wie „gleichauf“;
  - `lap` wird gesendet, aber nie benutzt.
- **Token-Erneuerung:** supabase-js löscht die Sitzung, wenn ein Refresh-Token abgelehnt wird. Die Aussage „meldet nie ab“ gilt also nur bei Netzfehlern.
- **Ausgang:** Er muss beim Stop die `user_id` mitspeichern. Sonst landen fremde Fahrten aus einem geteilten Browser beim nächsten Login.
- **Cache:** `public/courses` wird von Vite nicht mit Hash versehen. Die URL braucht eine Version, sonst liefert der Cache alte Kursdaten.
- **Abdeckung:** Unklar ist, ob Module mit Teilen für Bluetooth oder Browser zur 90-%-Abdeckung zählen.

### Stil

- **Wortwahl:** dramatische oder überflüssige Formulierungen in Zeile 42 und 40.
- **Synonyme:**
  - „absichern“, „einfrieren“ und „eingefroren“ für dasselbe;
  - fünf verschiedene Formulierungen für „Supabase nicht erreichbar“.
- **Ungenaue Angaben:**
  - Zeile 50: Woher kommen die 200 W?
  - Zeile 52: Womit wird die TCX-Datei eingelesen?
  - Zeile 28: „Zurückrollen“ gilt nur für die App, nicht für die Datenbank.
- **Wortgenauigkeit:**
  - Zeile 139: „vorausgerechnetes Tempo“, gemeint ist das letzte bekannte Tempo.
  - Zeile 310: „eingeblendet“, gemeint ist „interpoliert“.
  - Zeile 317: „Kanal-übergreifender Lobby-Kanal“.
  - Zeile 359: „bleibt still“.
  - Zeile 384: „pro Code“.
  - Zeile 395: „das Import-Map“ statt „die Import-Map“.
- **Wortpaare:** „tippt“ und „Klick“ werden gemischt.
- **Uneinheitlich:** Zeile 388 „höhere Verzögerung“ ohne Zahl.
- **Vage:** „viel mehr Code“.
