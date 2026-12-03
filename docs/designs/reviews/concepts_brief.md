# Golden Hour Ride als Gruppenfahrt-App

* **Autor:** Lukas Spatschil
* **Datum:** 2026-12-02

## Überblick

Golden Hour Ride (eine Indoor-Radfahrt im Browser, eine einzige `index.html` mit Three.js) wird die Grundlage einer kleinen Gruppenfahrt-App für 2–5 Freunde. Gefahren wird in Chrome am Desktop mit einem Bluetooth-Trainer. Eine iOS-App für iPad und Mac folgt später.

Neu dazu kommen:

- **Login** über selbst gehostetes Supabase.
- **Live-Mitfahrer** auf demselben Kurs: überholen, hinterherfahren, Minimap.
- **Titelbildschirm** mit den letzten Fahrten.
- **Herzfrequenz und Trittfrequenz** über Bluetooth.
- **Strava-Upload**, wenn das Konto verbunden ist, sonst Download der Datei.
- **Eine neue Strecke** im Wienerwald aus einer GPX-Aufzeichnung.

Zuerst wird der Code mit Vite in Module zerlegt und mit Vitest- und Playwright-Tests abgesichert. Ein verbindliches `DESIGN.md` hält die heutige Gestaltung fest.

Die wichtigste Regel: **Solo-Fahren funktioniert immer**, auch ohne Login und wenn der Server nicht erreichbar ist.

## Analyse

Sieben Reviewer haben das Konzept unabhängig geprüft. Ihr gemeinsames Urteil: Last und Kosten sind kein Problem, denn fünf Fahrer mit einer Nachricht pro Sekunde sind nichts. Die echten Risiken liegen woanders.

### Die fünf größten Risiken

1. **Gespeicherte Daten gehen still verloren.**
   - Ghosts, Fahrtenliste, Steigungsanteil und der zuletzt verbundene Trainer liegen in `localStorage`. Dieser Speicher gehört zur Adresse `golden-hour-ride.space.fast`.
   - Eine neue Domain oder ein umbenannter Schlüssel löscht alles, ohne Meldung.
   - Diese Schlüssel müssen unverändert bleiben: `golden-hour-ride-log`, `golden-hour-ride-ghost-valley`, `golden-hour-ride-ghost-leckhampton`, `golden-hour-ride-hills`, `golden-hour-ride-trainer` und `golden-hour-ride-welcomed`.
2. **Das Zerlegen ohne Tests ist der wahrscheinlichste Weg zu „das Programm geht nicht mehr“.**
   - Die Datei verlässt sich darauf, in einer bestimmten Reihenfolge zu laufen (top-level `await` in Zeile 233 und 327).
   - Sie nutzt gemeinsame globale Variablen: `st`, `real`, `LEN`, `bike`.
   - Rund 40 leere `catch {}`-Blöcke schlucken Fehler.
   - `deploy.sh` veröffentlicht ohne jede Prüfung direkt live.
3. **Der Start darf nie auf den Server warten.** Wartet der Start auf Supabase-Login oder Token-Erneuerung, verhindert ein Serverausfall das Solo-Fahren.
4. **Die gemeinsame Position auf der Runde ist nicht definiert.**
   - `st.s` springt an der Startlinie auf null zurück.
   - „Skip“ springt 250 m.
   - `LEN` wird im Browser aus einer Three.js-Kurve berechnet (Zeile 375), die iOS-App käme auf andere Werte.
   - Ein Tab im Hintergrund hält die Fahrt an.

   Ohne klare Regeln teleportieren oder driften die Mitfahrer.
5. **Der Handy-Schalthebel hängt an versteckten Seiteninterna.**
   - `deploy.sh` fügt `remote-laptop.js` per `sed` ein. Lokal und in Tests läuft er also nie.
   - Er nutzt `window.ride.*` und feste IDs wie `#wx`, `#gval` und `#devices`.
   - Benennt die Aufteilung davon etwas um, schaltet das Handy nichts mehr, und niemand merkt es.

### Weitere Befunde

- **Kursregister fehlt im Plan, und fast alles hängt daran.**
  - Kurse sind an mehreren Stellen fest verdrahtet: `COURSE`, `real`, der Startpunkt, die TCX-Notizen und die Weihnachtsprüfung.
  - Die Fahrtenliste zeigt jeden Kurs außer Leckhampton als „Alps“ an (Zeile 1944). Der Wienerwald würde also als „Alps“ erscheinen.
  - Das Bauskript sollte die Strecke fertig in die Kursdatei schreiben: Punkte mit lat, lon und Höhe, kumulierte Distanz, Länge, Start und eine Kursversion. Das braucht das Programm für dieselbe Länge auf allen Geräten, Exporte außerhalb Großbritanniens (`bngToLatLon` kann nur britische Koordinaten), Minimap und Strava.
  - Die Fahrspur muss pro Kurs einstellbar sein. `LANE = -1.75` heißt Linksverkehr, in Österreich wird rechts gefahren.
- **Wienerwald-Strecke.**
  - Die Tools sind nur für Großbritannien gebaut. Statt einer dritten Kopie wird es ein allgemeines `build_course.py` mit Einstellungen pro Kurs.
  - Die Höhendaten kommen aus dem offenen Geländemodell Österreichs (Niederösterreich 1 m, BEV 10 m). Die Lizenz muss geprüft und genannt werden.
  - Eine aufgezeichnete GPX braucht Map-Matching oder Glättung statt Routing mit dem Auto-Profil.
  - An Brücken springt die Höhe, weil das Geländemodell darunter das Tal zeigt. Diese Stellen werden interpoliert.
  - Start und Ziel müssen sauber zu einer geschlossenen Runde verbunden werden.
  - Das Gelände in voller Auflösung ergibt rund 8,6 Millionen Dreiecke. Abseits der Straße braucht es gröbere Zellen und ein festes Größenbudget.
- **Trittfrequenz braucht kein neues Gerät.**
  - FTMS liefert sie bereits, der Code überspringt das Feld nur.
  - Beim Cycling-Power-Profil braucht es einen richtigen Parser für die Flags.
  - Der Dienst für Geschwindigkeits- und Trittfrequenzsensoren würde alle zwingen, ihren Trainer neu zu koppeln.
  - Nur die Herzfrequenz ist ein neues Gerät (0x180D). Die Neuverbindungs-Logik des Trainers wird dafür zu einer Hilfsfunktion pro Gerät.
- **Sicherheit.** Die Fahrtenliste wird mit `innerHTML` gebaut. Sobald Namen vom Server kommen, ist das ein Einfallstor für fremden Code, der den Supabase-Token stehlen kann. Ab dann gilt `textContent`.
- **Eine Fahrt-ID.** Log, Ghost und TCX haben heute drei verschiedene IDs. Künftig gibt es eine UUID, die auf dem Gerät erzeugt wird.
- **Überwachung gibt es keine.** Es braucht einen Ringpuffer der letzten Fehler und Ereignisse mit einem Knopf „Diagnose kopieren“, eine Build-ID und einen Verbindungsstatus im HUD.

### Gelöste Widersprüche

- **„Server nötig für Multiplayer“ gegen „Solo muss ohne Server gehen“.**
  - Das Netz wird optional: `supabase-js` wird erst nach dem ersten Bild und nur bei vorhandener Sitzung nachgeladen.
  - Fahrten werden zuerst lokal gespeichert und landen in einem Ausgang, der später hochlädt.
  - Ein Statuspunkt im bestehenden `.dd ok/warn`-Stil zeigt die Verbindung.
  - Ein E2E-Test fährt mit gesperrtem Server.
- **Ghost gegen Live-Fahrer.** Ein Live-Fahrer ist ein Ghost, dessen Spur noch ankommt. Beide nutzen ein Datenformat `{t, u}` mit `u = Runde × LEN + s` und eine gemeinsame Darstellung.
- **„Unit-Tests für alles“ gegen eine 3D-Szene.** Unit-Tests gibt es für die ganze reine Logik:
  - Physik und Tempo-Formel
  - Bluetooth-Byte-Parser, getestet mit aufgenommenen Bytes
  - TCX-Export
  - Lücken-Mathematik an der Startlinie
  - Ghost-Regel
  - Speicher-Migrationen

  Die Szene wird nur mit Playwright-Smoke-Tests geprüft: keine Fehler, Bilder laufen weiter, die Distanz steigt.

### Ideales Endergebnis

Ein Freund öffnet einen Link, sieht den Titelbildschirm mit seinen letzten Fahrten und fährt los. Er sieht die anderen auf der Strecke und auf der Minimap, überholt sie und lädt danach auf Strava hoch oder die Datei herunter.

Fällt der Server aus, merkt er davon nur einen gelben Punkt. Alle alten Ghosts und Fahrten sind noch da.

## Ziele und Nicht-Ziele

**Im Umfang:**

- **Absicherung:**
  - Playwright-Tests gegen die heutige `index.html`, bevor irgendetwas umgebaut wird.
  - `deploy.sh` veröffentlicht nur, wenn die Tests grün sind.
- **Umbau:**
  - `DESIGN.md` mit CSS-Variablen in `:root`, aus dem tatsächlichen CSS abgeleitet und für alle Features verbindlich.
  - Vite (three exakt `0.160.0` aus npm), Vitest und Playwright.
  - Zerlegung in Module Schritt für Schritt, mit Unit-Tests für die ganze reine Logik.
  - Kursregister und fertig gebaute Streckendaten im JSON-Format mit Kursversion.
- **Strecke:** Wienerwald-Runde aus der GPX (Startpunkt laut Autor unbedenklich), mit österreichischen Höhendaten und Rechtsverkehr. Bergtal und Leckhampton bleiben.
- **Sensoren:** Herzfrequenz (neues Gerät) und Trittfrequenz (aus Trainer oder Leistungsmesser). Anzeige im HUD und im TCX-Export.
- **Minimap:** ein 2D-Canvas mit allen Fahrern.
- **Titelbildschirm:** Fahrtenliste, „Nochmal fahren“, Kurswahl.
- **Login und Sync:** Login über selbst gehostetes Supabase. Fahrten werden zuerst lokal gespeichert und später hochgeladen.
- **Live-Multiplayer:** Broadcast und Presence, Interpolation, veraltete Fahrer ausblenden, Lücken korrekt über die Startlinie hinweg, „Bei Fahrer starten“.
- **Strava:** Upload als virtuelle Fahrt, nur bei verbundenem Konto. TCX-Download bleibt immer verfügbar.
- **Diagnose:** Fehler-Ringpuffer, Build-ID und Verbindungsstatus.

**Außerhalb des Umfangs (vorerst):**

- Pixelvergleiche und Unit-Tests der 3D-Szene.
- FIT-Export, denn Strava akzeptiert TCX.
- Windschatten, „Gruppe zusammenhalten“, Kollisionen, Anti-Cheat und ein Server, der die Positionen bestimmt.
- Freundeslisten, Einladungssystem, Session-Links und Freunde-Ghosts. Zum Treffen dient nur „Bei Fahrer starten“.
- Strava-Daten zurücklesen oder Login über Strava.
- Umzug des Handy-Schalthebels weg von Spacefast.
- iOS-Arbeit über portable Datenformate hinaus.

## Verworfene Alternativen

- **Live-Positionen über das bestehende Spacefast-Relay statt Supabase.** Das Relay speichert schon JSON pro Code, und der Schalthebel fragt es heute alle 110 ms ab. Vom Autor abgelehnt: Login und Konten sollen über eigenes Supabase laufen, unabhängig von Strava.
- **Kein Vite, nur three.js lokal ins Repo kopieren.** Vom Autor abgelehnt: Vite und Vitest sind als Techstack gesetzt.
- **Login nur über Strava.** Vom Autor abgelehnt: Eine neue Strava-App darf zunächst nur einen Athleten verbinden, und Freunde sollen ohne Strava mitmachen können.
- **Gehostetes Supabase.** Vom Autor abgelehnt zugunsten von Selbst-Hosting, damit keine Kosten pro Nachricht anfallen.
- **Höhen aus der GPX.** Abgelehnt, weil die GPS-Höhen zu stark rauschen, um daraus Steigungen für den Trainer zu berechnen.
- **Startpunkt der GPX verlegen.** Vom Autor abgelehnt: Der Punkt ist unbedenklich.
- **Trittfrequenz über den CSC-Dienst.** Abgelehnt, weil alle ihren Trainer neu koppeln müssten. Trainer und Leistungsmesser liefern die Trittfrequenz bereits.

## Entscheidungen und nächste Schritte

1. **Adresse und Speicherschlüssel bleiben eingefroren.** Die Seite bleibt auf `golden-hour-ride.space.fast`. Die `localStorage`-Schlüssel und die Kurs-IDs `valley` und `leckhampton` ändern sich nie. Alte Daten werden nur über ein getestetes Speichermodul mit Migrationen gelesen.
2. **Reihenfolge des Baus:**
   1. Live-Version notieren, damit `sf rollback vN` bereitsteht. Playwright-Tests gegen die heutige Datei schreiben: Fake-Trainer, Server gesperrt, eingefügter Schalthebel, alte Speicherdaten. Danach Deploy-Sperre, Diagnosepuffer und Build-ID.
   2. `DESIGN.md` und CSS-Variablen.
   3. Vite ohne Zerlegung, mit neuem `deploy.sh`. Vite darf `dist/.git` und `dist/.spacefast` nicht löschen. Ein Deploy muss nachweislich funktionieren.
   4. Reine Module einzeln herauslösen, jedes mit eigenen Unit-Tests.
   5. Kursregister und fertig gebaute Streckendaten.
   6. Parallel: Herzfrequenz und Trittfrequenz, Minimap, lokaler Titelbildschirm, Wienerwald-Pipeline.
   7. Supabase-Login und Sync über den Ausgang. Vorher absichern: eigene Secrets, Zugriffsregeln (RLS), HTTPS und WSS, Mailversand (SMTP), Backups, Uptime-Check.
   8. Live-Sessions und Mitfahrer auf der Minimap.
   9. Strava, sobald Strava die App für weitere Athleten freigegeben hat.
3. **Format der Live-Nachricht:** `{v, uid, course, dataV, s, lap, spd, w, src, ts, seq}`. Positionen werden nie in Postgres geschrieben. Fahrer gelten nach etwa 5 s als veraltet und verschwinden nach 15–30 s. Es wird nie mehr als 2 s vorausgerechnet.
4. **Ein neuer Fahrer bekommt eine Trikotfarbe, ein Namensschild und eine eigene Spur.** Gegner fahren mit Schatten, Ghosts ohne. Die Trikotfarben und das Namensschild werden in `DESIGN.md` ergänzt.

5. **Treffen (Entscheidung des Autors): Man startet direkt bei einem anderen Fahrer.**
   - Auf dem Titelbildschirm und im Menü steht eine Liste der Fahrer, die gerade online sind. „Bei Anna starten“ lädt Annas Kurs und setzt die eigene Position `s` auf Annas zuletzt gemeldete Position, vorausgerechnet auf jetzt.
   - Dafür wird das bestehende `goNear` bzw. der Sprung von Skip wiederverwendet.
   - Die Runden zählt jeder Fahrer selbst weiter. Der Abstand wird immer modulo der Rundenlänge berechnet (zwischen minus und plus einer halben Runde), daher ist das kein Problem.
   - Unit-Tests decken ab:
     - den Start kurz vor und kurz nach der Startlinie;
     - einen Fahrer, dessen letzte Meldung veraltet ist (dann ist der Knopf gesperrt);
     - eine abweichende Kursversion (dann ist der Knopf gesperrt).
6. **Für v1 vorerst nicht entschieden, daher die einfachste Lösung:**
   - Multiplayer setzt ein Konto voraus, als Name dient der Anzeigename des Kontos.
   - Skip bleibt erlaubt.
   - Der Pacer ist nur für einen selbst sichtbar und wird nicht übertragen.
   - Die Herzfrequenz wird nicht an Freunde gesendet.
   - Freunde-Ghosts gibt es nicht. Ein offener Raum pro Kurs mit Presence genügt.
