# Stufe 8: Zwischen-Zoom-Out zu `docs/designs/group-riding.md`

Reviewer: egm-zoom-out (abgeschlossen). Geprüft hat er das ganze Dokument zusammen mit den Berichten der Stufen 5 bis 7.

**Ergebnis:** Kein neuer Blocker. Die Korrekturen aus den Stufen 5 bis 7 würden den Entwurf verschlechtern, wenn man sie einzeln anwendet. Drei Gruppen widersprechen sich gegenseitig:

- Positionsmodell der Mitfahrer
- Server-Sync
- Gelände

Einige Korrekturen werden überflüssig, sobald eine einfachere umgesetzt ist. Unten steht der kleinste stimmige Satz an Änderungen.

## 🟡 Major

### IZ-1: Sync streichen (ZO-4) ist eine Entscheidung des Autors, und daran hängen rund sechs andere Korrekturen

- **Widerspruch zum Brief:** Der Brief nennt „Login und Sync“ ausdrücklich als Umfang (Brief, Zeile 114).
- **Kein Leser:** Keine Benutzerreise liest die hochgeladenen Fahrten zurück.
- **Davon abhängige Korrekturen:** CO-6, CR-16 (Ausgang-Teil), CR-17, der Großteil von CR-4, die `user_id` im Ausgang und die Abfrage beim ersten Login.
- **Option (a), Sync streichen:** Das ist die Empfehlung des Reviewers. Damit entfallen `rides`, `tracks`, der Ausgang, `net/sync.ts` und die Abfrage beim ersten Login. Zeile 66 und CUJ 1 werden umformuliert.
- **Option (b), Sync behalten:**
  - Nur Fahrten mit Login kommen in den Ausgang.
  - Der Ausgang speichert die `user_id`.
  - Die Formulierung zur Herzfrequenz wird ehrlich.
  - „siehe M7“ verweist auf Eintrag 74.
  - Kein Schreiben in den Ausgang bei `pagehide`.

### IZ-2: Die drei Korrekturen zur Position (ZO-1, ZO-2, CR-10) widersprechen sich und Z2

- **Der Konflikt:**
  - ZO-1 (Zeitreihe `{t,u}`) bringt eine Verzögerung zurück, ZO-2 entfernt sie wieder.
  - ZO-1 ändert außerdem das Ghost-Format, das laut Z2 eingefroren ist.
  - Die Physik-Vorhersage aus ZO-2 ist mehr als nötig.
- **Minimales Modell:**
  - Position = `s + spd × min(alter, 2 s)`, wobei das Alter aus der lokalen Empfangszeit kommt.
  - Eine neue Meldung wird über etwa 0,5 s eingeblendet.
  - Lücke, Minimap und Einstieg nutzen dasselbe Modell.
  - `displayPos` und die Verzögerung von 1 s entfallen.
- **Vereinheitlichen nur beim Lesen:** Pacer, Ghost und Mitfahrer liefern je `sAt(now)`, Farbe und Fahrlinie. Szene, Minimap und HUD lesen eine gemeinsame Liste. Das Speicherformat der Ghosts bleibt unverändert.
- **Felder, die wegfallen:**
  - `ts`: Ersatz ist die Empfangszeit, die Reihenfolge regelt `seq`.
  - `paused`: Ein Tab im Hintergrund sendet einfach nicht mehr. Die Regeln 2 s, 5 s und 30 s reichen. Damit ist auch CR-11 erledigt.
  - `jump`: Ab etwa 50 m Korrektur wird gesprungen.
  - `lap`: wird nirgends benutzt.

### IZ-3: Private Kanäle (CR-2) wirken nur zusammen mit geschlossener Registrierung, die Identitätsprüfung ist unnötig

- **Beides zusammen umsetzen:**
  - `GOTRUE_DISABLE_SIGNUP=true`, der Autor legt die 5 Konten selbst im Studio an.
  - Private Kanäle mit einer einzigen Policy „authenticated“ auf `realtime.messages`.
- **Weitere Vereinfachung:**
  - Nur Passwort, kein Magic Link. Damit entfallen SMTP, SPF/DKIM, die Registrierungs-UI und ihre Tests.
  - „Konten auf Einladung“ in Zeile 484 entfällt.
- **Identitätsprüfung streichen:**
  - Realtime stempelt Broadcast-Nachrichten nicht mit dem Absender.
  - Auch der Presence-Key kommt vom Client.
  - Anti-Cheat ist ohnehin ein Nicht-Ziel. Dazu ein Satz im Dokument.
- **Preis:** Passwörter müssen von Hand zurückgesetzt werden. Das gehört in die Risiko-Tabelle.

### IZ-4: Beide Korrekturen am Gelände (ZO-8, CR-15) sind überzogen

- **Heutiger Stand:** Leckhampton nutzt ein gleichmäßiges Raster mit 10 m (`build_leckhampton.py:163`). Die Straße hat ihre eigene Höhenlinie.
- **Das Format v2 kann das schon:** `route.y[]` für die Straße und ein gleichmäßiges `terrain`.
- **Nur ein Satz ist falsch:** „Nahe der Straße voll, außen gröber“ in Zeile 262 und 880. Ihn streichen.
- **Größe:** 10 × 6 km bei 10 m ergeben rund 1,2 MB, also weit unter 4 MB.

### IZ-5: ZO-5 und CR-12 zusammenführen und nur einen Kanal nutzen

ZO-10 wird damit von Nit auf Major hochgestuft.

- **Join-Link:**
  - Der Link enthält `s`, `spd`, die Empfangszeit beim Klickenden und die Version.
  - Gestartet wird sofort, einmal korrigiert.
  - Die Empfangszeit des Klickenden wird genommen, nicht `ts` des Senders. Sonst kommt die Uhrenabweichung zurück.
  - Damit entfallen `awaitPeer`, die Frage 3 s gegen 5 s (CO-16) und der Timer aus CR-12.
- **Ein Kanal `riders`:**
  - Presence trägt Kurs und Version, die Empfänger filtern.
  - Damit entfallen das Lobby-Protokoll mit seiner Rate (CO-16) und die Kanaltrennung nach einem Deploy (ZO-12).

### IZ-6: Den Risiko-Abschnitt (CR-3) klein halten

Rund 6 Zeilen reichen:

- die 5 Risiken aus dem Brief, ausgeschrieben, damit CO-1 erledigt ist;
- Spacefast mit Vite;
- Ausfall oder Kompromittierung des selbst gehosteten Servers, mit manuellem Passwort-Reset.

Dazu kommen die 3 Testfälle für den Einstieg aus dem Brief direkt beim Eintrag `join.ts`. Mail, IndexedDB-Ausgang und Reconnect-Stürme entfallen durch IZ-1 und IZ-3 oder spielen bei 5 Leuten keine Rolle.

### IZ-7: `pagehide` gibt es schon, und die Leerlauf-Szene ist Spekulation

- **`pagehide`:**
  - `index.html` speichert Fahrtenliste und Ghost heute schon bei `pagehide` und `visibilitychange` (Zeilen 1954–1955, 2241–2242).
  - Das Verhalten muss nur durch M4 erhalten bleiben, mit einem E2E-Check.
  - Kein Schreiben in den Ausgang bei `pagehide`: IndexedDB ist asynchron.
- **Leerlauf-Szene:**
  - Die langsam fahrende Szene hinter dem Titelbildschirm hat niemand verlangt, und sie verursacht CR-16.
  - Stattdessen eine stehende Szene.

## 🟢 Nits

- **IN-1: Ghost-Länge.**
  - Ghosts hängen nicht von der Rundenlänge ab. Die Regel mit 1 m, der Punkt dazu in Test 49 und CO-12 entfallen.
  - Valley trotzdem mit `three` aus npm abtasten, weil die Formeln in JavaScript stehen. Das ist ZO-7 mit einem anderen Grund.
- **IN-2: Strava.**
  - Die TCX-Datei vom Client (ZO-3) ist nötig, `_shared/tcx.ts` und CO-5 entfallen.
  - Der Zustandsautomat aus CR-9 ist unnötig. Es reicht `done` oder `failed` im lokalen Fahrteneintrag plus `external_id = ride_id` für die Erkennung von Duplikaten. Das geht auch ohne die Tabelle `rides`.
  - Größenlimit setzen, bei Bedarf gzip. Strava nimmt `tcx.gz`.
- **IN-3: `s` in der Spur (CR-8).** Das bleibt nötig, aber nur auf dem Client. `bngToLatLon` funktioniert nur in Großbritannien. Heutige Spuren werden nicht gespeichert, es gibt also keine Kompatibilitätslast.
- **IN-4: Automatischer Rollback (CR-14).**
  - Er ist optional.
  - Ein unzuverlässiger SwiftShader-Test könnte eine gute Version zurückrollen. Deshalb höchstens nach einem Retry.
  - Den Rollback-Befehl auszugeben reicht.
- **IN-5: Container-Liste (ZO-9).** Für Strava braucht es auch die Edge-Runtime und das API-Gateway. Storage fällt nur bei IZ-1 (a) weg.
- **IN-6: Handy-Schalthebel (CR-13).**
  - Alle IDs stehen im statischen Markup, die Ladereihenfolge ist also kein Problem.
  - Es reicht, die Formulierung zu korrigieren: „lokal sichtbar, aber ohne Funktion“.
  - Keine Erkennung des Relays einbauen.
- **IN-7: Fahrlinien.** Aus dem Profilfeld `jersey` ableiten, nicht aus einem Hash oder einer sortierten Liste von `uid`. Bei einer sortierten Liste wird beim Beitritt umsortiert.

## Kleinster stimmiger Satz an Änderungen

1. Der Autor entscheidet über den Sync (IZ-1). Empfehlung: streichen.
2. Registrierung schließen, private Kanäle mit Policy „authenticated“, nur Passwort, keine Identitätsprüfung (IZ-3).
3. Ein einziges Positionsmodell mit dem Alter aus der Empfangszeit. Die Felder `displayPos`, `ts`, `paused`, `jump` und `lap` entfallen. Eine gemeinsame Gegnerliste mit `sAt(now)`, das Speicherformat der Ghosts bleibt (IZ-2).
4. Ein Kanal `riders` und ein Join-Link mit Positionsdaten und der Empfangszeit des Klickenden (IZ-5).
5. TCX vom Client mit `external_id`, Strava-Status lokal, `s` in der Spur (IN-2, IN-3).
6. Ein gleichmäßiges Raster mit 10 m (IZ-4).
7. Ghosts sind unabhängig von der Länge, die Regeln mit 1 m entfallen, Valley wird mit `three` abgetastet (IN-1).
8. Die vorhandenen `pagehide`-Speicherungen unter Test stellen, stehende Szene hinter dem Titel (IZ-7).
9. Eine Risiko-Tabelle mit rund 6 Zeilen und die Testfälle für den Einstieg direkt im Plan (IZ-6).
10. Die Deploy-Sperre läuft gegen ein Fake-Realtime, die Suite gegen echtes Supabase pro Meilenstein (ZO-6).

CR-1, CO-2, CO-3, CO-4 und die Stil-Korrekturen gelten unverändert und widersprechen dem nicht.
