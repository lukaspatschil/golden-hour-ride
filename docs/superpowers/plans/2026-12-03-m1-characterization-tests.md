# M1: Tests gegen das heutige Verhalten – Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Das heutige Verhalten von `index.html` und `remote/remote-laptop.js` wird mit Playwright-Tests festgehalten. `deploy.sh` veröffentlicht erst, wenn diese Tests grün sind.

**Architecture:**
- Es wird kein Produktionscode geändert.
- Playwright startet `python3 -m http.server 8791` im Repo-Root.
- Eine gemeinsame Test-Fixture `e2e/fixtures/test.ts` übernimmt vier Aufgaben:
  - Sie blockiert fremde Hosts.
  - Sie sammelt `pageerror`.
  - Sie setzt vor dem Laden die Speicherinhalte.
  - Sie installiert auf Wunsch ein gefaktes `navigator.bluetooth`.
- Die Tests steuern die App über den bestehenden Test-Hook `window.ride` (`index.html:1453`).

**Tech Stack:** Node ≥ 22 (lokal ist 26 installiert), `@playwright/test` (aktuelle Version), Chromium mit SwiftShader, Python 3 `http.server`.

**Spec:** `docs/designs/group-riding.md`, Abschnitt „M1: Tests gegen das heutige Verhalten“ (Einträge 1–12) sowie die Ziele Z1 und Z2.

## Global Constraints

- Der Produktionscode (`index.html`, `assets/`, `remote/`, `tools/`) bleibt in M1 unverändert.
- Port `8791` für `serve:legacy`, so wie in der README.
- Chromium-Startargumente: `--use-gl=swiftshader`, `--enable-unsafe-swiftshader`.
- Projekt `gate`:
  - Erlaubt sind nur `localhost:8791`, `cdn.jsdelivr.net` (three@0.160.0) und `cdnjs.cloudflare.com` (QR-Code). Alles andere wird mit `abort` blockiert.
  - Ein Wiederholungsversuch, Trace bei Fehler.
- Die Speicherschlüssel und ihre Formate sind exakt die heutigen: `golden-hour-ride-log`, `-ghost-valley`, `-ghost-leckhampton`, `-hills`, `-trainer`, `-welcomed`.
- Die UI-Texte, wie sie im Code stehen:
  - `#bt`: „Connect“, „Reconnect“, „Change“ und „Retry“.
  - `#devlabel`: „Bike connected“ und „Bike: power only“.
  - `#ds-trainer`: „Power and gradient“, „Power only: no gears or hills“ und „Reconnecting…“.
  - `#hval`: „Hills N %“.
  - `#gval`: „Gear N“.
  - Ghost-Knopf: „Ghost: X km/h“.
- `npm run e2e:legacy` ist der Befehl, der am Ende von M1 grün sein muss.

## Review Focus

1. **Erster Besuch ohne `golden-hour-ride-welcomed`:** Das Geräte-Panel öffnet sich von selbst (`index.html:2292`). Die Smoke-Tests müssen trotzdem bestehen. → Task 2 testet `/` einmal mit leerem Speicher.
2. **Ladezeit in SwiftShader:** Leckhampton lädt große Assets (`assets/leckhampton*.js`). Unter SwiftShader kann der erste Frame lange dauern, und knappe Timeouts machen die Deploy-Sperre unzuverlässig. → Test-Timeout 90 s, Warten auf `#loading` bis 60 s (Task 1 und 2).
3. **Antworten des Fake-Trainers müssen asynchron kommen.** `ftmsAsk` hört erst nach dem Schreiben auf die Antwort (`index.html:1636–1645`). Eine Antwort, die synchron noch innerhalb von `writeValueWithResponse` kommt, ginge zwar auch, verdeckt aber Timing-Fehler. → Der Fake antwortet per `setTimeout(…, 10)` (Task 3).
4. **Fahrten unter 100 m werden nicht gespeichert** (`MIN = 100`, `index.html:1924`). Ein Test mit zu kurzer Distanz würde „nichts gespeichert“ fälschlich als Fehler werten. → Tasks 4 und 5 setzen die Distanz auf mindestens 500 m.
5. **Die Fahrt läuft während der Tests weiter.** Ab 220 W kommt innerhalb von rund 12 s eine vierte Fahrt ins Log. → Task 4 setzt `ride.stopped = true`, bevor das Log geprüft wird.

---

## Dateistruktur

| Datei | Verantwortung |
| --- | --- |
| `package.json`, `package-lock.json` | Dev-Abhängigkeit `@playwright/test`, Skripte `serve:legacy` und `e2e:legacy` |
| `playwright.config.ts` | Server, Projekt `gate`, Chromium-Argumente, Timeouts |
| `e2e/fixtures/test.ts` | Erweitertes `test`: Host-Sperre, `pageErrors`, Optionen `storage` und `bt` |
| `e2e/fixtures/bluetooth.ts` | Init-Skript für den Bluetooth-Fake plus Steuerung über `window.__bt` |
| `e2e/fixtures/storage.ts` | Speicherinhalte im heutigen Format |
| `e2e/fixtures/pixels.ts` | Streuung der Helligkeit eines PNG, ohne zusätzliche Abhängigkeit |
| `e2e/smoke.spec.ts`, `e2e/ride-end.spec.ts`, `e2e/legacy-data.spec.ts`, `e2e/trainer.spec.ts`, `e2e/remote-hooks.spec.ts` | Die Prüfungen aus Spec-Einträgen 6–10 |
| `e2e/first-frame-baseline.json` | Messwert aus M1. M3 vergleicht dagegen. |
| `.gitignore`, `deploy.sh` | Spec-Einträge 11 und 12 |

Abweichung vom Spec-Eintrag 4: Der Fake für den Brustgurt (`0x2A37`) kommt erst in M6a. Heute liest kein Code eine Herzfrequenz, ein Fake dafür hätte also keinen Test.

---

### Task 1: Gerüst und erster Smoke-Test

**Files:**
- Create: `package.json`, `package-lock.json`, `playwright.config.ts`, `e2e/fixtures/test.ts`, `e2e/fixtures/pixels.ts`, `e2e/smoke.spec.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces:
  - `e2e/fixtures/test.ts` exportiert `test` und `expect`. `test` ist `base.extend` mit folgenden Teilen:
    - Option `storage: Record<string, string> | null` (Default `{ 'golden-hour-ride-welcomed': '1' }`), gesetzt per `addInitScript`, aber nur, wenn `sessionStorage['e2e-seeded']` noch fehlt. So überschreibt ein Neuladen den Speicher nicht.
    - Option `bt: 'none' | 'ftms' | 'power'` (Default `'none'`). Das Gerüst kommt in Task 3.
    - Fixture `pageErrors: Error[]`. Sie ist `auto` und hängt an `page.on('pageerror')`.
    - Die Host-Sperre ist eine `auto`-Fixture über `context.route('**/*')`. Sie lässt die drei erlaubten Hosts durch und bricht alles andere mit `abort('blockedbyclient')` ab.
  - `e2e/fixtures/test.ts` exportiert außerdem `waitForFirstFrame(page): Promise<number>`. Die Funktion wartet, bis `#loading` die Opacity `'0'` hat oder entfernt ist (Timeout 60 s), und gibt `performance.now()` der Seite zurück.
  - `e2e/fixtures/pixels.ts` exportiert `lumaStdDev(page: Page, png: Buffer): Promise<number>`. Die Funktion öffnet `about:blank` im selben Context, malt das PNG als Data-URL auf ein Canvas und gibt die Standardabweichung von `0.2126R + 0.7152G + 0.0722B` zurück (0–255).

- [ ] **Step 1:** In `package.json` stehen `"private": true`, `"type": "module"`, `"engines": { "node": ">=22" }` und die Skripte `"serve:legacy": "python3 -m http.server 8791"` und `"e2e:legacy": "TARGET=legacy playwright test --project=gate"`. Danach `npm i -D @playwright/test` und `npx playwright install chromium` ausführen.

- [ ] **Step 2:** `playwright.config.ts` anlegen:
  - `testDir: 'e2e'`, `timeout: 90_000`, `retries: 1`, `use.trace: 'retain-on-failure'`.
  - Ein Projekt `gate` mit `use.browserName: 'chromium'` und `launchOptions.args` wie in den Global Constraints.
  - `TARGET === 'legacy'` (Default):
    - `webServer: { command: 'npm run serve:legacy', url: 'http://localhost:8791', reuseExistingServer: true }`
    - `baseURL: 'http://localhost:8791'`
  - `TARGET === 'live'`: kein `webServer`, `baseURL: 'https://golden-hour-ride.space.fast'`. Die Host-Sperre lässt dann diesen Host statt `localhost:8791` durch.

- [ ] **Step 3:** In `.gitignore` folgende Einträge ergänzen: `node_modules/`, `build/`, `coverage/`, `test-results/`, `playwright-report/`, `.env.local`, `supabase/.temp/`, `tools/.cache/`.

- [ ] **Step 4: Failing test schreiben.** Er schlägt fehl, solange die Fixtures fehlen.

```ts
// e2e/smoke.spec.ts
import { test, expect, waitForFirstFrame } from './fixtures/test';
import { lumaStdDev } from './fixtures/pixels';

test('/ lädt, zeichnet und fährt', async ({ page, pageErrors }) => {
  await page.goto('/');
  await waitForFirstFrame(page);
  expect(await lumaStdDev(page, await page.locator('#c').screenshot())).toBeGreaterThan(8);
  await page.locator('#pwr').fill('200');
  const d0 = await page.evaluate(() => (window as any).ride.dist);
  await expect.poll(() => page.evaluate(() => (window as any).ride.dist), { timeout: 5_000 }).toBeGreaterThan(d0);
  expect(pageErrors).toEqual([]);
});
```

- [ ] **Step 5:** `npx playwright test e2e/smoke.spec.ts` laufen lassen. Erwartet: FAIL (Modul `./fixtures/test` fehlt).

- [ ] **Step 6:** `e2e/fixtures/test.ts` und `e2e/fixtures/pixels.ts` nach dem Interfaces-Block umsetzen.

- [ ] **Step 7:** `npm run e2e:legacy` laufen lassen. Erwartet: 1 passed.

- [ ] **Step 8: Gegenprobe.** In `lumaStdDev` vorübergehend einen einfarbigen PNG-Buffer übergeben. Der Test muss dann rot werden. Danach zurücksetzen.

- [ ] **Step 9: Commit.** `git add package.json package-lock.json playwright.config.ts e2e .gitignore && git commit -m "Smoke test for the ride with Playwright"`

### Task 2: Smoke für alle URLs und Messung des ersten Frames

**Files:**
- Modify: `e2e/smoke.spec.ts`
- Create: `e2e/first-frame-baseline.json`

**Interfaces:**
- Consumes: `test`, `waitForFirstFrame`, `lumaStdDev` aus Task 1.
- Produces: `e2e/first-frame-baseline.json` mit `{ "ms": <Median>, "measured": "<ISO-Datum>", "target": "legacy" }`. M3 liest diese Datei.

- [ ] **Step 1: Test erweitern.**
  - Den Test aus Task 1 in eine Schleife über `['/', '/?course=valley', '/?course=leckhampton', '/?theme=christmas', '/?scenery']` setzen, mit je einem Testnamen pro URL. Ab M6d kommt `/?course=wienerwald` dazu, nicht jetzt.
  - Einen weiteren Fall hinzufügen: `test.describe` mit `test.use({ storage: null })` lädt `/` mit leerem Speicher, aus Review Focus 1. Erwartet wird kein `pageerror` und eine steigende Distanz.
  - Einen weiteren Fall hinzufügen: `first frame`. Er lädt `/` dreimal und nimmt den Median aus `waitForFirstFrame`. Das Ergebnis schreibt er nach `test-results/first-frame.json`. Ist `process.env.UPDATE_BASELINE` gesetzt, schreibt er es zusätzlich nach `e2e/first-frame-baseline.json`.
- [ ] **Step 2:** `npm run e2e:legacy` laufen lassen. Erwartet: 7 passed. Schlägt Leckhampton nur wegen der Zeit fehl, den Timeout aus Review Focus 2 prüfen und nicht die Erwartung lockern.
- [ ] **Step 3:** `UPDATE_BASELINE=1 npx playwright test e2e/smoke.spec.ts -g "first frame"` laufen lassen. Danach muss `e2e/first-frame-baseline.json` einen Wert `ms` > 0 enthalten.
- [ ] **Step 4: Commit.** „Smoke test every course and theme, and record the first-frame baseline“

### Task 3: Bluetooth-Fake und Trainer-Tests

**Files:**
- Create: `e2e/fixtures/bluetooth.ts`, `e2e/trainer.spec.ts`
- Modify: `e2e/fixtures/test.ts` (Option `bt` verdrahten)

**Interfaces:**
- Consumes: `test` aus Task 1.
- Produces:
  - `bluetoothFake(kind: 'ftms' | 'power'): string`. Liefert Quelltext für `addInitScript`. Er definiert `navigator.bluetooth` per `Object.defineProperty(navigator, 'bluetooth', { value, configurable: true })` und `window.__bt`.
  - `window.__bt` (im Test über `page.evaluate`):
    - `setPower(w: number): void`: sendet sofort eine Messung und danach alle 250 ms.
    - `drop(): void`: `gatt.connected = false` und das Ereignis `gattserverdisconnected` auf dem Gerät.
    - `grades: number[]`: empfangene Steigungen in %.
    - `connects: number`: Zähler für `gatt.connect()`.
  - Fake-Gerät:
    - `id: 'fake-trainer-1'`, `name: 'Fake Kickr'`, erbt von `EventTarget`.
    - `requestDevice()` und `getDevices()` liefern beide dieses Gerät.

Verhalten, das der Fake genau so treffen muss (aus `index.html:1570–1790`):

- `getPrimaryService(uuid)`:
  - `'cycling_power'` gibt es nur bei `kind === 'power'`.
  - `0x1826` (FTMS) gibt es nur bei `kind === 'ftms'`.
  - Alles andere wird mit `DOMException('…', 'NotFoundError')` abgelehnt.
- `getCharacteristic`:
  - `'cycling_power_measurement'`: Flags `0x0020` mit Leistung als `int16` an Offset 2, danach Kurbeldaten (`uint16` Umdrehungen, `uint16` Zeit in 1/1024 s).
  - `0x2AD2` (Indoor Bike Data): Flags `0x0044` mit Geschwindigkeit (`uint16`, Offset 2), Trittfrequenz (`uint16`, Offset 4, in 0,5 rpm) und Leistung (`int16`, Offset 6).
  - `0x2AD9` (Control Point): Nach jedem `writeValueWithResponse(bytes)` antwortet er per `setTimeout(10)` mit einer Notification `[0x80, bytes[0], 0x01]`. Bei `bytes[0] === 0x11` legt er `getInt16(3, true) / 100` in `grades` ab.
- Characteristics sind `EventTarget`s mit `value: DataView`. Vor jedem `dispatchEvent(new Event('characteristicvaluechanged'))` wird `value` gesetzt.

- [ ] **Step 1: Failing tests schreiben.**

```ts
// e2e/trainer.spec.ts
import { test, expect } from './fixtures/test';

test.describe('FTMS', () => {
  test.use({ bt: 'ftms' });
  test('verbindet, liest Leistung, sendet Steigung, verbindet neu', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => (window as any).ride.setDevices(true));
    await page.locator('#bt').click();
    await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient');
    await expect(page.locator('#devlabel')).toHaveText('Bike connected');
    await page.evaluate(() => (window as any).__bt.setPower(312));
    await expect(page.locator('#pwr')).toHaveValue('312');
    await expect.poll(() => page.evaluate(() => (window as any).__bt.grades.length)).toBeGreaterThan(0);
    await page.evaluate(() => (window as any).__bt.drop());
    await expect(page.locator('#ds-trainer')).toHaveText('Reconnecting…');
    await expect(page.locator('#ds-trainer')).toHaveText('Power and gradient', { timeout: 10_000 });
  });
});

test.describe('nur Cycling Power', () => {
  test.use({ bt: 'power' });
  test('zeigt power only', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => (window as any).ride.setDevices(true));
    await page.locator('#bt').click();
    await expect(page.locator('#devlabel')).toHaveText('Bike: power only');
    await expect(page.locator('#ds-trainer')).toHaveText('Power only: no gears or hills');
  });
});
```

- [ ] **Step 2:** `npx playwright test e2e/trainer.spec.ts` laufen lassen. Erwartet: FAIL (`#bt` zeigt „Needs Chrome or Edge“ oder der Import fehlt).
- [ ] **Step 3:** `e2e/fixtures/bluetooth.ts` umsetzen. In `test.ts` installiert `bt !== 'none'` den Fake per `page.addInitScript`.
- [ ] **Step 4:** Test erneut laufen lassen. Erwartet: 2 passed.
- [ ] **Step 5: Gegenprobe.** Im Fake die Antwort des Control Points vorübergehend auf `0x02` (abgelehnt) setzen. Der FTMS-Test muss dann bei „Power and gradient“ rot werden. Danach zurücksetzen.
- [ ] **Step 6: Commit.** „Fake Web Bluetooth trainer and trainer tests“

### Task 4: Alte Speicherdaten bleiben erhalten (Z2)

**Files:**
- Create: `e2e/fixtures/storage.ts`, `e2e/legacy-data.spec.ts`

**Interfaces:**
- Consumes: `test` (Option `storage`, `bt: 'ftms'` für „Reconnect“).
- Produces: `legacyStorage: Record<string, string>` mit genau diesen Werten:
  - `golden-hour-ride-log`: JSON von 3 Einträgen `{t, c, m, s}`:
    - `{t:'2026-11-02T17:00:00.000Z', c:'valley', m:12000, s:1500}`
    - `{t:'2026-11-09T17:00:00.000Z', c:'leckhampton', m:8500, s:1800}`
    - `{t:'2026-11-16T17:00:00.000Z', c:'valley', m:20500, s:2700}`
  - `golden-hour-ride-ghost-valley`: `{t:'2026-11-16T17:00:00.000Z', d:[0, 8, 16, …, 3192]}`, also 400 Werte mit `d[i] = i*8`. Daraus folgt die Anzeige „Ghost: 28.8 km/h“.
  - `golden-hour-ride-ghost-leckhampton`: dasselbe Format mit `d[i] = i*7`.
  - `golden-hour-ride-hills`: `'70'`
  - `golden-hour-ride-trainer`: `'{"id":"fake-trainer-1","name":"Fake Kickr"}'`
  - `golden-hour-ride-welcomed`: `'1'`

- [ ] **Step 1: Failing tests schreiben.** Alle Tests nutzen `test.use({ storage: legacyStorage, bt: 'ftms' })`.
  - `liest alle alten Schlüssel`:
    - `page.goto('/')`, dann `ride.stopped = true; ride.dist = 0` (Review Focus 5: Die laufende Fahrt käme sonst ab 100 m als vierte Zeile dazu) und `#logbtn` klicken.
    - `#log` enthält `41.0` (km in total) und `3` (rides). `#log table tr` hat die Anzahl 3.
    - `#ghost` ist enabled und hat den Text `Ghost: 28.8 km/h`.
    - `#bt` hat den Text `Reconnect`.
    - `#hval` hat den Text `Hills 70 %`.
  - `pagehide speichert Log und Ghost`:
    - Per `page.evaluate`: `ride.dist = 500`, `ride.trace.length = 0`, dann 400 Werte `i*10` in `ride.trace` pushen. Das sind 36 km/h, schneller als der Ghost mit 28.8. Danach `dispatchEvent(new Event('pagehide'))`.
    - Erwartet: Das Log in `localStorage` hat 4 Einträge, der letzte mit `m >= 500`. `golden-hour-ride-ghost-valley` hat ein neues `t`, und `d.length >= 400`.
  - `visibilitychange speichert Log und Ghost`:
    - Wie oben, aber vor dem Event `Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })`, dann `document.dispatchEvent(new Event('visibilitychange'))`.
- [ ] **Step 2:** Laufen lassen. Erwartet: FAIL, solange `legacyStorage` fehlt.
- [ ] **Step 3:** `e2e/fixtures/storage.ts` umsetzen.
- [ ] **Step 4:** Laufen lassen. Erwartet: 3 passed.
- [ ] **Step 5: Commit.** „Test that old ride log, ghost and settings still load and save“

### Task 5: Fahrt beenden und TCX

**Files:**
- Create: `e2e/ride-end.spec.ts`

**Interfaces:**
- Consumes: `test` aus Task 1, `window.ride` mit den Feldern `time`, `dist`, `track`, `trace`, `rideFile` sowie dem Knopf `#stop`.

- [ ] **Step 1: Failing test `Stop zeigt Zusammenfassung, TCX und Log-Eintrag` schreiben.**
  - **Fahrt vorbereiten** mit `page.evaluate`:
    - `ride.time = 400`, `ride.dist = 2800`.
    - `ride.track` = 400 Zeilen `[Date.now() - (400 - i) * 1000, 0, 100, 0, i * 7, 7, 200]`.
    - `ride.trace.length = 0`, dann `ride.trace.push(i * 7)` für `i < 400`.
  - `#stop` klicken.
  - **Zusammenfassung:**
    - `#done` ist sichtbar.
    - `#d-km` beginnt mit `2.8`.
    - `#d-ghost` enthält `Your fastest ride here`, weil ohne Ghost im Speicher jede Fahrt ab 300 s gewinnt.
  - **TCX:**
    - `page.waitForEvent('download')` und `#tcx` klicken.
    - Der Dateiname passt auf `/^golden-hour-ride-\d{4}-\d{2}-\d{2}-\d{4}\.tcx$/`.
    - Der Inhalt, geparst mit `new DOMParser().parseFromString(xml, 'application/xml')` in `page.evaluate`, hat kein `parsererror`.
    - Die Zahl der `Trackpoint` ist gleich `ride.track.length`, gelesen nach dem Stopp.
  - **Speicher:**
    - `golden-hour-ride-log` enthält einen Eintrag mit `c === 'valley'` und `m >= 2800`.
    - `golden-hour-ride-ghost-valley` hat `d.length >= 400`.
- [ ] **Step 2:** Laufen lassen. Erwartet: zuerst FAIL, solange die Datei fehlt oder die Assertions unvollständig sind, danach PASS. Es wird kein Produktionscode geändert. Ist der Test sofort grün, die Gegenprobe machen: `#d-km` auf `9.9` erwarten, der Test muss rot werden. Danach zurücksetzen.
- [ ] **Step 3: Commit.** „Test stopping a ride: summary, TCX file, log entry and ghost“

### Task 6: Hooks für den Handy-Schalthebel

**Files:**
- Create: `e2e/remote-hooks.spec.ts`

**Interfaces:**
- Consumes:
  - `test` aus Task 1.
  - `remote/remote-laptop.js`, geladen per `page.addScriptTag({ url: '/remote/remote-laptop.js' })` nach `waitForFirstFrame`.
  - Die Relay-API, gemockt mit `page.route`:
    - `**/api/remote/poll**` antwortet mit `{ now: Date.now(), taps: queue.splice(0) }`.
    - `**/api/remote/state` antwortet mit `{}`.
    - Taps haben die Form `{ at: Date.now(), action }`. `at` muss größer sein als das `after` beim Pairing, also `Date.now() - 1000` (`remote-laptop.js:45`).

- [ ] **Step 1: Failing test `Schalthebel steuert Gang und Wetter` schreiben.**
  - `ride.setDevices(true)`, dann `#rm-btn` klicken. Erst ab diesem Klick wird gepollt.
  - `window.rideRemote.code` ist ein String mit 8 Zeichen.
  - Tap `gear+`: `#gval` wird von `Gear 6` zu `Gear 7`.
  - Tap `weather:rain`: `#wx .on` hat den Text `Rain`.
  - Diese IDs existieren: `c`, `devices`, `devbtn`, `dd-voice`, `gval`, `pless`, `pmore`.
  - `typeof` ist `function` für `toast`, `say`, `setPacer` und `setDevices`. `typeof` ist `boolean` für `stopped`, `pacer.on` und `pacer.wait`. `typeof` ist `number` für `pacer.watts`. Der Schlüssel `point` existiert auf `ride.bike`.
- [ ] **Step 2:** Laufen lassen. Erwartet: FAIL, solange die Mocks fehlen (`#gval` bleibt „Gear 6“), danach PASS mit Mocks.
- [ ] **Step 3: Commit.** „Test the phone shifter's hooks into the ride“

### Task 7: Deploy-Sperre

**Files:**
- Modify: `deploy.sh`

**Interfaces:**
- Consumes: `npm run e2e:legacy` aus Task 1.

- [ ] **Step 1:** In `deploy.sh` direkt nach `cd "$(dirname "$0")"` einfügen:

```sh
npm ci
npx playwright install chromium
npm run e2e:legacy          # nothing goes live unless the ride still works
```

  `set -e` gilt bereits, ein Fehler bricht also vor `sf publish` ab.
- [ ] **Step 2: Live-Version notieren.** Vor `sf publish` in `dist/` aufrufen: `echo "$(date -u +%FT%TZ) live before: $(sf versions inspect --json)" >> ../deploy.log`. `deploy.log` kommt in `.gitignore`. Den Rollback-Hinweis im Kommentar von `deploy.sh` auf `sf rollback vN --yes` ändern. Quelle ist `docs/designs/reviews/research_open_questions.md`, Frage 3. Nicht ausgeführt, weil `sf` hier nicht installiert ist. Beim ersten echten Deploy prüfen, ob die JSON-Ausgabe die Versionsnummer enthält.
- [ ] **Step 3: Gegenprobe ohne Veröffentlichung.**
  - Mit `sh -n deploy.sh` die Syntax prüfen.
  - In einer Wegwerf-Kopie `sf publish` durch `echo PUBLISH` ersetzen.
  - Mit einem absichtlich roten Test (`expect(1).toBe(2)` in einer temporären Spec) prüfen, dass `PUBLISH` nicht erscheint.
  - Danach die temporäre Spec und die Kopie löschen.
- [ ] **Step 4: Commit.** „Deploy only when the end-to-end tests pass“

---

## Abschluss von M1

- [ ] `npm run e2e:legacy` zweimal hintereinander grün, ohne Wiederholungsversuch: `--retries=0`.
- [ ] `git status` sauber, `e2e/first-frame-baseline.json` committet.
- [ ] Die Veröffentlichung mit `./deploy.sh "M1: end-to-end tests guard every deploy"` macht der Autor selbst. Sie geht sofort live.
