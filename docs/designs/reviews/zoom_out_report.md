# Stufe 5: Zoom Out. Bericht zu `docs/designs/group-riding.md`

Reviewer: egm-zoom-out (abgeschlossen), egm-inventive-catalyst (abgeschlossen). Gelesen wurde die ganze Datei, Zeilen 1–1166.

Kein Blocker. Fast alle Major-Befunde laufen auf zwei Muster hinaus. Erstens baut der Entwurf Infrastruktur, die keine Benutzerreise braucht. Zweitens kommt er an mehreren Stellen nicht auf die einfachere Lösung, die der Brief oder der bestehende Code schon bietet.

## 🟡 Major

### ZO-1: Ghost, Pacer und Live-Fahrer sind drei getrennte Systeme

Beide Reviewer melden das.

- **Stellen:** Zeilen 194–195, 205, 308–315, 772–775, 916–918, 1077–1080. Laut Brief, Zeile 81, ist ein Live-Fahrer ein Ghost, dessen Spur noch ankommt. Beide sollten ein Format `{t, u}` und eine Darstellung teilen.
- **Befund:** Der Entwurf übernimmt das nicht und sagt auch nicht, warum. Ghost (`{t,d[]}`), Pacer und `net/peers.ts` platzieren Fahrer und berechnen Lücken jeweils auf eigene Weise.
- **Vorschlag:** Eine gemeinsame Gegner-Quelle, die aus einer Zeitreihe von `(t, u)`-Werten eine Position berechnet. Der Ghost ist eine aufgezeichnete, der Mitfahrer eine laufende, der Pacer eine selbst erzeugte Zeitreihe. Darstellung, Minimap, HUD und `signedGap` lesen dieselbe Liste. Alternativ die Abweichung als verworfene Alternative mit Begründung dokumentieren.

### ZO-2: Zwei Positionsmodelle für Mitfahrer, die sich widersprechen

Beide Reviewer melden das.

- **Stellen:** Zeilen 309–311, 1079.
- **Befund:** `predict` rechnet bis zu 2 s voraus, `displayPos` zeigt den Fahrer 1 s verzögert. Bei 8–10 m/s steht der Fahrer auf dem Bildschirm also rund 8–10 m hinter der Stelle, die Lückenanzeige und Einstieg verwenden. Das ist die Hälfte der Toleranz von 20 m aus CUJ 2. Wann das Überholen sichtbar wird und wann das Vorzeichen der Lücke wechselt, passt nicht mehr zusammen.
- **Vorschlag:** Ein Modell. Die Position wird aus der letzten Meldung vorausgerechnet, über `physics.ts` mit den gemeldeten Watt und der lokalen Steigung. Neue Meldungen werden über 300–500 ms eingeblendet. `jump` bleibt der harte Sprung.

### ZO-3: Strava-Upload baut die TCX-Datei auf dem Server neu

Beide Reviewer melden das.

- **Stellen:** Zeilen 289, 1123–1134, 817.
- **Befund:**
  - Die Edge Function braucht `src/export/tcx.ts` über zwei Laufzeitumgebungen hinweg und die Kursdaten für `latLonAt`, bis zu 4 MB, ohne dass festgelegt ist, wie diese zum Server kommen.
  - Sie hängt außerdem davon ab, dass der Sync schon hochgeladen hat.
- **Vorschlag:** Der Client schickt seine fertige TCX-Datei, dieselbe wie für den Download, an `strava-upload`. Die Funktion prüft dann nur noch Sitzung und Besitz, erneuert das Token, leitet die Datei weiter und speichert den Status. Nötig ist dafür ein Größenlimit für den Request-Body.

### ZO-4: Der Sync zum Server hat keinen Abnehmer

- **Stellen:** Zeilen 64–66, 180, 283–293, 1041–1047, 1063–1073.
- **Befund:** Kein Ziel und keine Benutzerreise liest hochgeladene Fahrten wieder. Der Titelbildschirm zeigt die lokale Fahrtenliste. Der einzige Abnehmer ist Strava, und der fällt mit ZO-3 weg. Damit sind folgende Teile spekulativ:
  - die Tabelle `rides` und der Bucket `tracks`;
  - der Ausgang (`outbox`) und `net/sync.ts`;
  - die Frage beim ersten Login, ob lokale Fahrten hochgeladen werden sollen;
  - Teile von CUJ 1 und der Test aus Eintrag 81.
- **Vorschlag:** Den Upload-Teil von Z5 streichen. „Der Start wartet nie auf das Netz“ bleibt. Der Sync kommt zurück, sobald etwas die Daten liest.

### ZO-5: Einstieg bei einem Fahrer kämpft gegen das verzögerte Laden

- **Stellen:** Zeilen 182, 317–320, 1044, 1095.
- **Befund:** Nach dem Neuladen bleiben 3 s, um das Supabase-Modul zu laden (eigenes Zeitlimit 5 s), die Sitzung zu öffnen, dem Kanal beizutreten und auf die nächste Meldung zu warten, die einmal pro Sekunde kommt. Ohne Cache scheitert das oft. Dann sagt der Toast „X ist nicht mehr online“, obwohl X fährt.
- **Vorschlag:**
  - Die letzten bekannten Werte von X kommen mit in die URL: `s`, `ts`, `spd` und Version.
  - Die Fahrt startet sofort an der vorausgerechneten Position.
  - Die erste frische Meldung korrigiert die Position einmal über `jump`.
  - „Nicht online“ heißt erst: keine Meldung in N Sekunden *nach* dem Kanalbeitritt.
  - Eine veraltete `ts` in einem gespeicherten Link wird ignoriert.

### ZO-6: Docker und lokales Supabase in jedem Deploy

- **Stellen:** Zeilen 59, 110, 1059–1061, 1155.
- **Befund:** Laut Z3 wird Supabase in E2E-Tests durch Fakes ersetzt. M7 lässt aber in jedem Deploy einen echten Stack laufen. Dadurch kann selbst eine einzeilige CSS-Korrektur nicht live gehen, wenn Docker fehlt.
- **Vorschlag:** Die Deploy-Sperre läuft gegen einen Fake-Realtime. Die Suite gegen ein echtes Supabase und `supabase test db` laufen pro Meilenstein und bei Änderungen unter `supabase/`, `src/net/` oder `src/strava/`.

### ZO-7: Bestehende Kurse in Python neu bauen gefährdet die Ghosts

- **Stellen:** Zeilen 263, 874, 894, 896–900.
- **Befund:**
  - Für `valley` ist die Länge heute das Ergebnis von `CatmullRomCurve3(..., 'centripetal').getLength()`. Um auf 1 m genau zu bleiben, müsste die Kurvenlogik von three.js in Python nachgebaut werden.
  - Leckhampton fragt beim Neubau OSRM und die Environment Agency live ab, deren Daten sich geändert haben können.
  - Weicht die Länge mehr als 1 m ab, verschwinden alte Ghosts. Das verletzt Z2.
- **Vorschlag:** Die v2-Arrays für `valley` und `leckhampton` einmal mit `three` aus npm aus der bestehenden Kurve abtasten. `build_course.py` nur für den Wienerwald verwenden. `build_leckhampton*.py` nicht löschen.

### ZO-8: Das Geländeformat kann das versprochene Größenbudget nicht halten

- **Stellen:** Zeilen 91, 260, 262, 881.
- **Befund:** `terrain: {origin, cell, nx, nz}` beschreibt ein einziges gleichmäßiges Raster. „Nahe der Straße voll, außen gröber“ geht damit nicht. Die Grenze von 4 MB ist nur ein Abbruch, keine Eigenschaft des Formats.
- **Vorschlag:** Zwei Raster. Ein Korridor entlang der Straße, indiziert über `(s, Querabstand)`, etwa ±300 m bei 1–2 m Auflösung. Dazu ein grobes Weltraster mit 10–20 m.

### ZO-9: Die Begründung für Selbst-Hosting widerspricht dem Brief

Beide Reviewer melden das. Der Zoom-Out-Reviewer stuft es als Nit ein, der Catalyst als Major.

- **Stellen:** Zeilen 412–416, 1022–1031. Brief, Zeile 25.
- **Befund:** Alternative D lehnt gehostetes Supabase wegen quadratisch wachsender Kosten ab. Der Brief sagt dagegen: Last und Kosten sind bei 5 Fahrern kein Problem, das sind rund 72.000 Zustellungen pro Stunde Gruppenfahrt. Selbst-Hosting ist Entscheidung des Autors. Es fehlt aber die richtige Begründung oder eine echte Rechnung.
- **Vorschlag:**
  - Die Begründung korrigieren, zum Beispiel mit Datenhoheit, Kontrolle oder Lernziel.
  - Nur Passwort-Login ohne Magic Link spart SMTP, SPF und DKIM.
  - Selbst gehostet nur Auth, Postgres und Realtime betreiben.

## 🟢 Nit

- **ZO-10: Zwei Realtime-Kanäle für 5 Personen** (Zeilen 298, 317, 1084–1086). Ein Kanal `riders` würde reichen: Presence trägt Kurs und Version, Empfänger filtern. Der Autor hat den `lobby`-Kanal beim Abgleich bewusst übernommen. Der Befund bestätigt das nur als Vereinfachungsmöglichkeit.
- **ZO-11: Spur nach Reihenfolge in Presence** (Zeilen 315, 1102). Die Reihenfolge in Presence ist nicht stabil und auf jedem Client anders. Fahrer springen zwischen den Spuren. Die Spur sollte aus einem Hash der `uid` oder der Trikotnummer kommen.
- **ZO-12: Eine Kursänderung spaltet die Gruppe** (Zeilen 261, 298). Die Version steckt im Kanalnamen. Wer nach einem Deploy neu lädt, landet in einem anderen Kanal. Besser trennen nur, wenn sich die Länge geändert hat.
- **ZO-13: Zu viel Zerlegung** (Einträge 44–45). Himmel, Vegetation, Weihnachten, Audio und Sprache 1:1 zu verschieben erfüllt kein Ziel und kostet Risiko. Zerlegen sollte man nur, was die Features berühren.
- **ZO-14: Den Controller auf `DeviceConnection` umzustellen ist nicht nötig** (Zeilen 267, 809, 813).
- **ZO-15: Details am falschen Ort.**
  - Flag-Bits, Pixelmaße und Hex-Werte im Architekturteil gehören in den Implementierungsplan oder in `DESIGN.md`.
  - Bei `remote-laptop.js` wäre ein Ausschluss aus der Farbprüfung billiger als das Umschreiben.
  - Die Build-ID in Presence ist spekulativ.
