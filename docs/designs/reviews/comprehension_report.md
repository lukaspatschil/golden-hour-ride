# Stufe 6: Verständnistest. Bericht zu `docs/designs/group-riding.md`

Reviewer: egm-comprehension (abgeschlossen). Der Reviewer hatte nur das Dokument selbst, ohne Zusatzkontext. Bereiche: FeatureRange 1–487, DetailedRange 488–1166.

## What this proposes

Golden Hour Ride ist eine Indoor-Radfahrt im Browser. Sie wird zu einer App für eine kleine Gruppe von 2–5 Freunden. Wer auf demselben Kurs fährt, sieht die anderen live. Man kann direkt neben einem Freund einsteigen, der gerade online ist, ihn überholen und ihm folgen.

Dazu kommen Login, ein Titelbildschirm mit den letzten Fahrten, Herzfrequenz und Trittfrequenz, eine Minimap, Strava-Upload und eine neue Wienerwald-Strecke mit österreichischen Geländehöhen.

Die ersten Meilensteine bringen noch keine neuen Funktionen:

- Das heutige Verhalten wird mit Playwright-Tests und einer Deploy-Sperre festgehalten.
- Die Design-Werte werden als Tokens herausgezogen.
- Der Code zieht auf Vite und TypeScript um und wird in getestete Module zerlegt.

Danach kommt ein gemeinsames Kursdatenformat (v2). Die eigentlichen Funktionen folgen in M6 bis M9.

Ein selbst gehostetes Supabase übernimmt Login, das Hochladen der Fahrten und die Live-Positionen über Realtime. Das Netz bleibt immer optional: Solo-Fahren muss auch ohne Server funktionieren.

## How the existing system works, per this document

Heute steckt die ganze App in einer `index.html` mit etwa 2400 Zeilen:

- Three.js kommt von einem CDN.
- Der Smart-Trainer ist über Web Bluetooth verbunden.
- Fahrtenliste, Ghosts und Einstellungen liegen in `localStorage` unter festen Schlüsseln.

Es gibt zwei Kurse. Das Bergtal ist erfunden und wird aus Formeln erzeugt. Leckhampton ist eine echte Runde in England und wird von Python-Skripten aus Höhendaten gebaut, die nur für Großbritannien vorliegen.

Der Handy-Schalthebel (`remote.html` und `remote-laptop.js`) spricht über ein Spacefast-Relay mit dem Laptop und hängt sich an `window.ride` und an interne DOM-IDs.

`deploy.sh` kopiert Dateien nach `dist/` und ruft `sf publish` auf, ohne irgendetwas zu prüfen. Es gibt keine Tests, und rund 40 leere `catch {}`-Blöcke verbergen Fehler. Die Trittfrequenz, die der Trainer mitschickt, wird weggeworfen.

Jeder Abschnitt ließ sich nacherzählen, daher gibt es keinen Blocker.

## Befunde

### 🟡 Major

- **CO-1: Verweise auf den Brief, der nicht beiliegt** (Zeilen 587, 658, 765, 1098).
  - Gemeint sind „Risiko 5 aus dem Brief“, „Risiken beim Deploy aus dem Brief“, „Risiko 4“ und „Tests: alle Fälle aus dem Brief“.
  - Am schwersten wiegt Zeile 1098: Der gesamte Testumfang von `src/net/join.ts` ist nur dort festgelegt.
  - Die Risiken und die Testfälle müssen hier selbst stehen.
- **CO-2: „Option A“ zeigt auf das Falsche** (Zeile 670). Im Dokument ist „Alternative A“ das abgelehnte Spacefast-Relay. TypeScript kommt nur als Grund vor, warum Alternative J abgelehnt wurde.
- **CO-3: Spacefast, Relay, `sf` und `dist/` werden nie erklärt** (Zeilen 17, 101, 107, 354, 598, 717–720, 728).
  - Unerklärt bleiben: Warum `dist/` die Ordner `.git` und `.spacefast` enthält, warum `deploy.sh` committet, was `sf publish` und `sf rollback` tun, und wozu der Eintrag `client` in `sf.jsonc` dient.
  - Ein Absatz dazu, wie Spacefast veröffentlicht, schließt die Lücke.
- **CO-4: Die zwei Schrittlisten für `deploy.sh` stimmen nicht überein** (Zeilen 348–358, 714–723, 648, 746, 1155).
  - Der Architekturteil nennt andere Schritte als M3.
  - Was `verify` genau enthält, ist unklar. Möglicherweise laufen die E2E-Tests doppelt.
  - `e2e:net` fehlt in beiden Listen, obwohl Zeile 1155 es für jeden Deploy vorschreibt.
- **CO-5: Die TCX-Datei auf dem Server hat keine Quelle für die Koordinaten** (Zeilen 817, 1128).
  - Ungeklärt ist, wie die Edge Function an die Kursdaten für `latLonAt` kommt.
  - Ebenso, wie Deno aus dem Vite-Baum `src/` importiert.
  - Und ob ein Upload ohne Karte akzeptabel ist.
- **CO-6: In CUJ 1 fehlt der Login-Zustand** (Zeilen 117–123, 1053, 1057, 1065).
  - Der Statuspunkt ist ausgeblendet, wenn man nicht eingeloggt ist. CUJ 1 erwartet aber einen gelben Punkt und einen Eintrag im Ausgang.
  - Unklar ist, ob Fahrten ohne Login überhaupt in den Ausgang kommen.
- **CO-7: Die Abdeckungsregel in Z3 passt nicht zur Konfiguration** (Zeile 57 gegen Zeile 664). In `vitest.config.ts` fehlen `net/join.ts`, `ui/minimap-math.ts`, `ui/title-logic.ts` und `state.ts`.
- **CO-8: In der Abhängigkeitstabelle fehlen Einträge** (Zeilen 376–377). M8 und M9 ändern `ui/title.ts` aus M6c, führen M6c aber nicht als Abhängigkeit.
- **CO-9: „Skip“ und `jump` werden nie definiert** (Zeilen 299, 302, 310, 319, 1085). „Bei X starten“ läuft „über dieselbe Funktion wie Skip“, ohne zu sagen, was Skip heute tut und wann `jump` gesetzt wird.
- **CO-10: Handy-Schalthebel, Ghost und Pacer werden nie vorgestellt** (Zeilen 32, 40, 220, 315). Was der Pacer ist, lässt sich gar nicht erschließen. Je ein Satz im Überblick reicht.

### 🟢 Nit

- **CO-11: „Spur“ steht für zwei Dinge** (Zeilen 208, 273, 315, 1102 gegen 180, 828). Gemeint ist einmal die Sekundenspur der Fahrt, einmal die Fahrspur auf der Straße. Für die Fahrspur besser „Fahrspur“ oder „Lane“.
- **CO-12: Der Längenvergleich bei alten Ghosts hat kein Gegenstück** (Zeilen 263, 918). Das Register hat kein Feld für die Länge, und alte Ghosts speichern keine.
- **CO-13: Der Modulbaum ist unvollständig** (Zeilen 190–218). Es fehlen `net/join.ts`, `ui/minimap-math.ts`, `ui/title-logic.ts` und `types/web-bluetooth.d.ts`.
- **CO-14: Offene Fragen werden mit Nummer zitiert, sind aber nicht nummeriert** (Zeilen 105–111, 728, 987).
- **CO-15: Bezeichner aus dem heutigen Code bleiben unerklärt.** Das sind `real`, `COURSE`, `START`, „Alps“, „Steigungsanteil“, `totalU`, die Felder `w` und `src` und das `...` im Spurformat.
- **CO-16: Rate und Quelle der Lobby-Meldungen sind unklar** (Zeilen 317–320, 1086, 1095–1097). Es fehlt, wie oft man im `lobby`-Kanal meldet und worauf `awaitPeer` wartet. Außerdem ist unklar, wie die 3 s Wartezeit und die Grenze von 5 s zusammenwirken.
- **CO-17: Begriffe aus der Datenquelle werden nicht erklärt** (Zeilen 109, 267, 875). Das sind „Lenker-Controller“, „Niederösterreich ALS“, „BEV DGM“ und „ea-lidar-wcs“.
