# Recherche: offene Fragen zu `group-riding.md`

Stand: 3. Dezember 2026. Alle Angaben stammen aus Primärquellen: offizielle Dokumentation, Quellcode in den offiziellen GitHub-Repos und Metadaten der Datenanbieter. Einige Punkte wurden zusätzlich direkt geprüft: Vite-Builds, `gdalinfo` auf den Rasterdateien, HTTP-HEAD auf die Downloads. Bei diesen Punkten steht „geprüft“.

Sicherheit: **hoch** heißt, die Quelle sagt es ausdrücklich oder es wurde geprüft. **mittel** heißt, es ist aus Code oder Doku abgeleitet, aber nicht wörtlich dokumentiert. **niedrig** heißt, die Antwort ist unsicher oder nicht gefunden.

## Was das Design ändern sollte (Kurzfassung)

1. **Kong ist nicht mehr das Standard-Gateway.** Seit Self-Hosted 0.8.0 (11. 8. 2026) ist es Envoy. Der Dienst heißt `api-gw` und behält `kong` als Netzwerk-Alias. Der Abschnitt „Server“ sollte „API-Gateway (Envoy)“ sagen.
2. **Private Realtime-Kanäle allein reichen nicht.** Öffentliche Kanäle bleiben für jeden mit dem anon key offen. Das lässt sich nur mit dem Tenant-Flag `private_only` abschalten. Self-hosted setzt das Seed-Skript es bei jedem Neustart des Containers zurück (siehe 1a). Für `riders` ist das egal, solange der Client `private: true` setzt. Das Design sollte aber nicht annehmen, dass nur Eingeloggte Realtime nutzen können.
3. **Edge Functions müssen CORS selbst beantworten.** Seit Self-Hosted 0.8.4 tut das Gateway es nicht mehr. Davon betroffen sind `strava-connect` und `strava-upload`, weil der Browser sie aufruft.
4. **Strava: `sport_type=VirtualRide` direkt beim Upload setzen.** Das nachträgliche `PUT /activities/{id}` ist dann nur noch ein Fallback.
5. **Strava-Freigabe (offene Frage 2) ist gelöst.** Eine neue App kann sich im API-Dashboard selbst auf 10 Athleten hochstufen. Eine Prüfung durch Strava braucht es erst ab 11 Athleten.
6. **Spacefast-Live-Version:** `sf versions list` oder `sf versions inspect` (ohne Argument, mit `--json`). `sf rollback` braucht ohne Terminal-Dialog `--yes`.
7. **Vite ≥ 7** baut top-level `await` ohne Konfiguration. Mit Vite 6 bricht der Build ab (geprüft). Aktuell ist Vite 8.
8. **Höhendaten (offene Frage 3):** Empfohlen wird das BEV ALS-DTM 1 m als COG, Stichtag 15.09.2025, mit CC BY 4.0. Der benötigte Ausschnitt wird per HTTP-Range gelesen und auf 10 m gemittelt. Als einfachere Alternative gibt es das NÖ-DGM 10 m (EPSG:31259).

---

## 1. Supabase selbst gehostet

### 1a) Realtime: öffentliche und private Kanäle, Realtime Authorization

**Öffentliche Kanäle (ohne `private: true`).** Realtime prüft hier keine RLS-Policy. Jeder Client mit gültigem JWT kann beitreten, empfangen und senden. Der anon key ist so ein JWT. Im Server-Code ist `private?` nur für private Kanäle an die Policy-Prüfung gebunden. Die Doku sagt: „To enforce private channels you need to disable the 'Allow public access' setting in Realtime Settings.“ Daraus folgt: Ohne diese Einstellung sind öffentliche Kanäle erlaubt.
- Quelle: https://supabase.com/docs/guides/realtime/authorization (Admonition am Anfang)
- Quelle: https://github.com/supabase/realtime/blob/main/lib/realtime_web/channels/realtime_channel.ex (`only_private?`, `handle_in("broadcast", …, private?: false)`)
- Sicherheit: **hoch**.
- Hinweis: Self-Hosted 0.8.3 hat eine Lücke geschlossen. Mit binären Broadcasts konnte man auf öffentlichen Kanälen „nur mit dem anon key“ gefälschte Protokollnachrichten einschleusen (GHSA-9vjf-j9f7-j42c). Quelle: https://github.com/supabase/supabase/blob/master/docker/CHANGELOG.md

**„Nur private Kanäle“ self-hosted.** Hinter dem Dashboard-Schalter steht die Tenant-Spalte `private_only`. Ist sie gesetzt und tritt ein Client ohne `private` bei, gibt der Server den Fehler `:private_only` zurück.
- Die Spalte gibt es seit der Realtime-Migration `20241106103258_add_private_only_flag_column_to_tenant` vom 6. 11. 2024. Standardwert ist `false`.
- Self-hosted gibt es dafür keine Umgebungsvariable. Die `realtime`-Sektion in `docker-compose.yml` hat keine, und `CONFIG.md` und `ENVS.md` nennen keine.
- Der Compose-Stack setzt `SEED_SELF_HOST: "true"`. Dann führt `run.sh` bei jedem Start `priv/repo/seeds.exs` aus. Dieses Skript löscht den Tenant `realtime-dev` und legt ihn neu an, ohne `private_only`.
- Folge: Ein per SQL gesetztes `private_only` gilt nur bis zum nächsten Neustart des Containers.
- Quellen:
  - https://github.com/supabase/realtime/blob/main/priv/repo/seeds.exs
  - https://github.com/supabase/realtime/blob/main/run.sh
  - https://github.com/supabase/supabase/blob/master/docker/docker-compose.yml
- Sicherheit: **mittel** (aus dem Code abgeleitet, nicht dokumentiert).
- Für dieses Design reicht es, wenn der Client `private: true` setzt und die Policy unten existiert. Ein öffentlicher Kanal gleichen Namens wäre ein anderer Topic. Der Server hängt den Topic je nach öffentlich oder privat unterschiedlich an (`Tenants.tenant_topic(…, !private?)`), also sehen Fremde die privaten Nachrichten nicht. Sicherheit: **mittel**.

**Wie Realtime Authorization funktioniert.**
- RLS-Policies auf `realtime.messages` steuern Lesen (`select`) und Senden (`insert`). Die Spalte `extension` unterscheidet `'broadcast'` und `'presence'`. `realtime.topic()` liefert den Kanalnamen.
- Geprüft wird beim Beitritt. Realtime führt dafür eine Abfrage auf `realtime.messages` aus und rollt sie zurück. Das Ergebnis bleibt im Cache, solange die Verbindung besteht. Neu berechnet wird es nur beim nächsten Beitritt oder bei einer `access_token`-Nachricht.
- RLS ist auf `realtime.messages` schon aktiv. `ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY` in einer Migration schlägt fehl mit `42501 must be owner`.
- Quelle: https://supabase.com/docs/guides/realtime/authorization. Sicherheit: **hoch**.

**Verfügbarkeit self-hosted.**
- Die Funktion ist seit April 2024 in Public Beta (Changelog #22484). Laut Feature-Seite ist das immer noch der Status.
- Das aktuelle Self-Hosted-Image ist `supabase/realtime:v2.177.1` (Self-Hosted 0.8.6 vom 30. 11. 2026). Es enthält die Funktion. Seit Realtime v2.174.6 (Self-Hosted 0.8.5) gibt es zusätzlich „broadcast persistence“ für private Kanäle, ebenfalls über RLS.
- Eine Mindestversion von Realtime oder supabase-js steht in keiner offiziellen Quelle.
- Quellen:
  - https://supabase.com/changelog/22484-realtime-broadcast-and-presence-authorization
  - https://github.com/supabase/supabase/blob/master/docker/CHANGELOG.md
- Sicherheit: **hoch**, dass die Funktion im aktuellen Image enthalten ist. **niedrig** für die genaue Mindestversion.

**Beispiel-Policy „nur authenticated“.** Abgeleitet aus den Doku-Beispielen, die Raumprüfung wurde weggelassen:

```sql
create policy "riders: authenticated read"
on realtime.messages for select to authenticated
using ( (select realtime.topic()) = 'riders'
        and realtime.messages.extension in ('broadcast', 'presence') );

create policy "riders: authenticated write"
on realtime.messages for insert to authenticated
with check ( (select realtime.topic()) = 'riders'
             and realtime.messages.extension in ('broadcast', 'presence') );
```

Im Client: `supabase.channel('riders', { config: { private: true } })`. Sicherheit: **hoch** für das Muster. Die Policy selbst wurde nicht gegen eine laufende Instanz getestet.

### 1b) Registrierung abschalten, Konten im Studio anlegen

- **Docker:** In `docker/.env` steht `DISABLE_SIGNUP=false`. `docker-compose.yml` reicht den Wert weiter als `GOTRUE_DISABLE_SIGNUP: ${DISABLE_SIGNUP}`. Also setzt man in `.env` `DISABLE_SIGNUP=true` und erstellt den Auth-Container neu.
  - Daneben gibt es `ENABLE_EMAIL_SIGNUP`, `ENABLE_PHONE_SIGNUP` (Standard `true`) und `ENABLE_ANONYMOUS_USERS=false`.
  - Quellen:
    - https://github.com/supabase/supabase/blob/master/docker/.env.example
    - https://github.com/supabase/supabase/blob/master/docker/docker-compose.yml
  - Sicherheit: **hoch**.
- **Was die Einstellung bewirkt:** Laut Auth-README ist bei abgeschalteter Registrierung „the only way to create new users … through invites“.
  - Im Code prüfen `signup.go`, `external.go` (OAuth), `anonymous.go` und `hooks.go` den Wert `DisableSignup`. Die Admin-Endpunkte (`admin.go`) prüfen ihn nicht. Über die Admin-API, also mit dem service_role-Key, lassen sich Nutzer weiter anlegen. Das Studio verwendet diese API.
  - Quellen:
    - https://github.com/supabase/auth/blob/master/README.md
    - Code-Suche `DisableSignup` in https://github.com/supabase/auth
  - Sicherheit: **mittel** bis **hoch**. Die Code-Lage ist eindeutig, im Studio selbst wurde es nicht getestet.
- **Lokale CLI (`supabase/config.toml`):**
  - `[auth] enable_signup = false` heißt „Allow/disallow new user signups to your project“, Standard `true`.
  - Zusätzlich gibt es `[auth.email] enable_signup`, ebenfalls Standard `true`.
  - Die CLI-Quelle warnt: `auth.email.enabled = false` schaltet den E-Mail-Login ganz ab. Wer nur die Registrierung sperren will, setzt `auth.enable_signup = false` und lässt E-Mail an.
  - Quellen:
    - https://supabase.com/docs/guides/local-development/cli/config
    - https://github.com/supabase/cli (`apps/cli/src/commands/config/config.format.ts`)
  - Sicherheit: **hoch**.

### 1c) Edge Functions self-hosted

**Nötige Container:**
- `functions` mit Image `supabase/edge-runtime:v1.79.2`. Er mountet `./volumes/functions`, und `main/index.ts` ist der Router.
- Das API-Gateway: Standard ist `api-gw` = `envoyproxy/envoy:v1.39.6` mit Alias `kong`. Kong gibt es nur noch als Override (`sh run.sh config add kong`) und gilt als „Upcoming deprecation“.
- Für Aufrufe aus der Function heraus: `auth`, `rest`, `storage`, `db`. Dafür ist `SUPABASE_URL=http://api-gw:8000` gesetzt.
- Quellen:
  - https://github.com/supabase/supabase/blob/master/docker/docker-compose.yml
  - https://github.com/supabase/supabase/blob/master/docker/CHANGELOG.md (0.8.0, „Envoy is now the default API gateway“)
  - https://supabase.com/docs/guides/self-hosting/self-hosted-functions
- Sicherheit: **hoch**.

**Größenlimits für Requests:**
- Für self-hosted ist keine Obergrenze für den Request-Body dokumentiert. Der `functions`-Dienst hat keine Einstellung dafür. Envoy setzt nur `per_connection_buffer_limit_bytes: 32768`. Das ist ein Puffer für die Flusskontrolle, keine Body-Grenze.
- Dokumentierte Grenzen:
  - Speicher pro Worker 256 MiB (`memoryLimitMb`), für den Container 2 GiB (`FUNCTIONS_MEMORY_LIMIT`).
  - Leerlauf-Timeout pro Request 150 s.
  - Envoy: 160 s Leerlauf, 410 s Antwortzeit.
  - Lebensdauer eines Workers 400 s.
- Die 5 MB für TCX aus dem Design sind also nur durch Speicher und Zeit begrenzt.
- Quellen:
  - https://supabase.com/docs/guides/self-hosting/self-hosted-functions
  - https://supabase.com/docs/guides/self-hosting/self-hosted-envoy
  - https://supabase.com/docs/guides/functions/limits (gilt für die Plattform)
- Sicherheit: **mittel**. „Keine Grenze dokumentiert“ ist nicht dasselbe wie „keine Grenze“.

**Wichtig fürs Design:**
- Seit 0.8.4 lässt `/functions/v1/` CORS bei der Function. Das Gateway beantwortet keine Preflight-Anfragen mehr. Jede Function, die der Browser aufruft, muss `OPTIONS` und die CORS-Header selbst liefern. Quelle: CHANGELOG 0.8.4, https://supabase.com/docs/guides/functions/cors. Sicherheit: **hoch**.
- `FUNCTIONS_VERIFY_JWT` ist in `.env.example` auf `false` gesetzt und gilt für alle Functions. Die Functions müssen den Nutzer deshalb selbst prüfen, zum Beispiel mit `auth.getUser(jwt)`, oder man setzt die Variable auf `true`. Sicherheit: **hoch**.

### 1d) supabase-js: abgelehntes Refresh-Token, `auth.storageKey`

**Verhalten bei abgelehntem Refresh-Token** (`GoTrueClient._callRefreshToken`, aktuelles `master`, supabase-js 2.120.0):
- Bei einem Netzfehler (`isAuthRetryableFetchError`) bleibt die Session erhalten.
- Bei einem anderen Auth-Fehler, etwa einem ungültigen oder widerrufenen Refresh-Token, kommt es auf das Access-Token an:
  - Ist es **noch gültig**, bleibt die Session erhalten. Das ist der proaktive Refresh in den letzten 90 s vor Ablauf.
  - Ist es **abgelaufen**, ruft der Client `_removeSession()` auf. Das löscht den Storage-Eintrag `storageKey`, `storageKey-user` und die PKCE-Verifier. Danach feuert `onAuthStateChange` das Ereignis **`SIGNED_OUT`** mit der Session `null`.
- Fehlgeschlagene Refreshes werden kurz zwischengespeichert. Wer es mit demselben Token erneut versucht, löst so keinen Request-Sturm aus.
- Quelle: https://github.com/supabase/supabase-js/blob/master/packages/core/auth-js/src/GoTrueClient.ts
- Sicherheit: **hoch** (Quellcode). Das Verhalten hat sich zwischen Versionen geändert, deshalb die Version im Lockfile pinnen.

**`auth.storageKey`:**
- Die Option heißt `createClient(url, key, { auth: { storageKey: 'golden-hour-ride-auth' } })`.
- Standard ist `sb-${hostname.split('.')[0]}-auth-token`. Bei einer eigenen Domain wie `supabase.example.at` wäre das `sb-supabase-auth-token`. Ein fester eigener Schlüssel ist deshalb sinnvoll.
- Der Schlüssel benennt auch den `BroadcastChannel` für die Synchronisation zwischen Tabs und die Sperre `lock:<storageKey>`.
- Quellen:
  - https://github.com/supabase/supabase-js/blob/master/packages/core/supabase-js/src/SupabaseClient.ts
  - `GoTrueClient.ts`
- Sicherheit: **hoch**.

---

## 2. Strava API v3: Uploads

| Punkt | Antwort | Quelle | Sicherheit |
|---|---|---|---|
| `data_type` | `fit, fit.gz, tcx, tcx.gz, gpx, gpx.gz` (die Upload-Seite nennt zusätzlich `json`). `tcx.gz` ist erlaubt. Bei gzip muss `data_type` auf `.gz` enden. | https://developers.strava.com/docs/uploads/, https://developers.strava.com/docs/reference/#api-Uploads-createUpload | hoch |
| `external_id` | Optional: „data filename will be used by default but should be a unique identifier“. `<ride_id>` passt. | uploads | hoch |
| `sport_type` beim Upload | Laut Upload-Seite optional und case-sensitive. Überschreibt den aus der Datei erkannten Typ. Erlaubt ist auch **`VirtualRide`**. `activity_type` ist veraltet und wird ignoriert, wenn `sport_type` gesetzt ist. Die Referenzseite für `createUpload` listet `sport_type` nicht, nur die Upload-Seite. | uploads; reference | mittel bis hoch |
| Nachträglich ändern | `PUT /activities/{id}` mit `UpdatableActivity` braucht `activity:write`. Für „Only Me“-Aktivitäten zusätzlich `activity:read_all`. Nur noch als Fallback nötig. | reference (updateActivityById) | hoch |
| `trainer` | Ohne GPS-Koordinaten wird die Aktivität automatisch als stationär markiert. `trainer=1` erzwingt das. | uploads | hoch |
| Duplikate | „Initial checks will be done for malformed data and duplicates.“ Das Kriterium ist nicht dokumentiert. Die Fehlermeldung sieht so aus: `"… duplicate of activity 21234316"`. Ob gleiche `external_id` als Duplikat gilt, ist **nicht** dokumentiert. Das Design behandelt „duplicate“ als Erfolg. Das passt, wenn man die Aktivitäts-ID aus dem Text liest. | uploads | mittel |
| Asynchron | Das Hochladen gibt `201` zurück, mit Status „Your activity is still being processed.“ Danach `GET /uploads/{id}` abfragen, „one-second or longer polling interval“. Die Verarbeitung dauert im Mittel unter 2 s. Endzustände: „Your activity is ready.“ mit `activity_id`, „There was an error processing your activity.“ mit `error`, „The created activity has been deleted.“ Abfragen alle 2 s für 30 s sind konform. | uploads | hoch |
| Größenlimit | Für die API nicht dokumentiert. Der Strava-Support nennt 25 MB für Uploads über die Website. | uploads; https://support.strava.com/en-us/articles/15402173 | niedrig (für die API) |
| Scope | `activity:write` | uploads; reference | hoch |
| Athletenlimit | Neue Apps starten mit 1 Athleten („Single Player Mode“). „Once your app is configured, you can upgrade your access directly from your API Settings Dashboard“: dann 10 Athleten. Ab 11 Athleten braucht es eine Prüfung durch Strava. | https://developers.strava.com/docs/rate-limits/ | hoch |
| Rate Limits | Standard: insgesamt 200 / 15 min und 2.000 / Tag. Lesend („non-upload“) 100 / 15 min und 1.000 / Tag. Nach dem Upgrade auf 10 Athleten: 400 / 15 min und 4.000 / Tag insgesamt, lesend 200 / 15 min und 2.000 / Tag. | rate-limits | hoch |

---

## 3. Spacefast

**Spacefast ist ein reales Produkt mit öffentlicher Doku.** Es ist ein Publishing-Dienst von Automattic. Das CLI ist das npm-Paket `spacefast` (aktuell 0.11.2) mit den Befehlen `sf` und `spacefast`.
- Doku: https://spacefast.com/docs/
- CLI-Übersicht: https://spacefast.com/docs/cli/
- LLM-Index: https://spacefast.com/docs/llms.txt
- Sicherheit: **hoch**.

**`sf publish`** (https://spacefast.com/docs/cli/publish/):
- `sf publish` erzeugt eine unveränderliche Version, oder meldet, dass sich nichts geändert hat.
- Bei `--target production` (Standard) wird die Version live, wenn der Kanal automatisch umschaltet. Das ist die Voreinstellung.
- `--target preview` erzeugt eine Version, ohne den Live-Verkehr umzuschalten.
- `--remote` lädt den Quellordner hoch und baut auf Spacefast. In einem Git-Checkout bestimmt Git, welche Dateien hochgehen. Das erklärt, warum `deploy.sh` in `dist/` committet.
- `--wait` (Standard) wartet, bis die Version bereit und live ist.
- `-m`/`--message` speichert eine Nachricht an der Version.
- `--prebuilt` lädt ein fertig gebautes Verzeichnis ohne Build hoch. Es lässt sich nicht mit `--remote` kombinieren.
- Grenzen: 100.000 Dateien, 1 GiB pro Datei, 2 GiB insgesamt.
- Sicherheit: **hoch**.
- Im Repo steht dazu (`deploy.sh:10`): „Asking for a preview did not stop a build from the main branch going live.“ Das betrifft Builds aus `main` bei Git-Publish. Die Doku zu `sf channels set` (Promotion-Policy) könnte das steuern, wurde aber nicht geprüft. Sicherheit: **niedrig**.

**Live-Version ausgeben** (https://spacefast.com/docs/cli/versions/):
- `sf versions list` zeigt die Versionen, die neueste zuerst. Die Live-Version ist mit `*` und `(live)` markiert, etwa `* v13 (live) status=ready …`.
- `--json` liefert `{ space, runtime, versions }` mit `isCurrentProduction` und `ref` (z. B. `v13`) pro Version.
- `sf versions inspect` zeigt ohne Argument die Live-Version.
- Für `deploy.log` eignet sich z. B. `sf versions inspect --json` im Ordner `dist/`. Der Space ergibt sich dort aus `.spacefast`.
- Sicherheit: **hoch** (dokumentiert, nicht ausgeführt, `sf` ist lokal nicht installiert).

**`sf rollback [VERSION]`:**
- Setzt den Kanal `live` auf eine bestehende Version im Zustand `ready`.
- Gilt als destruktiv: Ohne Terminal-Dialog braucht der Befehl **`--yes`**. Für `deploy.sh` also `sf rollback v26 --yes`.
- Ist das Ziel älter als die Live-Version, wendet Spacefast die aktuellen Rewrites an und **erzeugt dabei eine neue Version**. Mit `--no-refresh-rewrites` wird die alte Version exakt live geschaltet.
- Gelöschte, abgelaufene und unfertige Versionen kommen als Ziel nicht in Frage.
- Für Zero gilt: Ein Rollback setzt Server-Bundle, Client-Bundle und Migrationsplan gemeinsam zurück (https://spacefast.com/docs/zero-runtime/).
- Sicherheit: **hoch**.

**Statischer Vite-Build:**
- Es gibt ein offizielles Vite-Rezept (https://spacefast.com/docs/recipes/vite/). Spacefast erkennt Vite an der `vite`-Abhängigkeit oder an einer `vite.config.*`. Ausgabe ist `dist`, veröffentlicht wird mit `sf publish`. Gehashte Dateinamen werden ein Jahr lang `immutable` gecacht.
- Optional gibt es `@spacefast/vite-plugin`, ab Vite 6. Es prüft den Build, und für eine SPA setzt man `mode: "spa"`.
- Sicherheit: **hoch**.

**Zusammen mit dem Zero-Relay (offene Frage 1):**
- Laut Zero-Doku gilt „Static bytes win. Anything committed in the version serves from disk without waking your code.“ Der Vite-Build in `dist/` wird also statisch ausgeliefert, und nur die Endpunkte (`/api/remote/*`) laufen im Relay.
- „The client entry is optional on disk. If no file backs it, the build generates a shell and the capsule is server-only.“ Das fehlende `client/index.tsx` aus `sf.jsonc` ist also gewollt und kein Fehler.
- Der Zero-Compile liest nur `client/`, `server/`, `shared/` und `package.json`.
- Quelle: https://spacefast.com/docs/zero-runtime/
- Sicherheit: **mittel** bis **hoch**. Dokumentiert, aber eine Probe-Veröffentlichung bleibt sinnvoll. Ungeklärt: Ob `--remote` mit einem `package.json` ohne `vite` den fertigen Build unverändert übernimmt. Laut Doku packt die Remote-Erkennung statische Inhalte unverändert, wenn sie keine App erkennt.

---

## 4. Vite und top-level `await`

| Vite | Standardwert von `build.target` | Top-level `await` ohne Konfiguration |
|---|---|---|
| 5, 6 | `'modules'` = `['es2020','edge88','firefox78','chrome87','safari14']` | **Nein.** Geprüft mit Vite 6.4.6: `ERROR: Top-level await is not available in the configured target environment ("chrome87", "edge88", "es2020", "firefox78", "safari14" …)` |
| 7 | `'baseline-widely-available'` = chrome107, edge107, firefox104, safari16.0 | **Ja.** Geprüft mit Vite 7.3.8: `✓ built` |
| 8 (aktuell) | `'baseline-widely-available'` = chrome111, edge111, firefox114, safari16.4, ios16.4 | **Ja.** Geprüft mit Vite 8.4.1: `✓ built` |

- Aktuelle Hauptversion ist **Vite 8**: 8.0.0 am 12. 3. 2026, die neueste ist 8.4.1. Vite 7.0.0 erschien am 24. 6. 2025.
- Browser mit top-level `await` laut MDN: Chrome und Firefox ab 89, Safari ab 15. Safari 15 bis 26 nur teilweise, wenn mehrere Module gleichzeitig ein Modul mit TLA importieren (WebKit-Bug 242740).
- Quellen:
  - https://vite.dev/config/build-options.html#build-target
  - https://github.com/vitejs/vite/blob/v7.0.0/docs/guide/migration.md
  - https://github.com/vitejs/vite/blob/v6.0.0/docs/config/build-options.md
  - https://registry.npmjs.org/vite
  - https://github.com/mdn/browser-compat-data/blob/main/javascript/operators/await.json
- Sicherheit: **hoch** (geprüft).

---

## 5. Höhendaten für den Wienerwald

Der Wienerwald westlich von Wien liegt grob bei 15,85–16,25° O und 48,10–48,25° N. In EPSG:3035 entspricht das etwa E 4 755 000–4 785 000 und N 2 794 000–2 813 000 (gerechnet mit `cs2cs`).

| Datensatz | Auflösung | Lizenz | Format, Koordinatensystem | Bezug | Stand |
|---|---|---|---|---|---|
| **BEV ALS DTM Höhenraster 1 m** | 1 m | CC BY 4.0 („Für dieses Produkt gilt die Standardlizenz CC-BY-4.0“) | GeoTIFF **COG** (LZW, Float32, NoData −9999, Overviews bis 195×195). Lage: **EPSG:3035**. Höhen: EVRF2000 Austria (EPSG:9274), ausgenommen Stichtag 2021 (Gebrauchshöhen, EPSG:5778). | 50-km-Kacheln, direkt per HTTP mit `Accept-Ranges`: `https://data.bev.gv.at/download/ALS/DTM/<Stichtag>/ALS_DTM_CRS3035RES50000mN<N>E<E>.tif`. Für den Wienerwald: **N2750000E4750000** und **N2800000E4750000** (je ca. 8 GB, Stichtag 20250915). WCS oder WMTS sind auf der Produktseite nicht genannt. | Stichtage 2022–2025 abrufbar. Ein Gesamtmosaik erscheint jährlich, aktualisiert wird regional im Abstand von bis zu 10 Jahren. |
| **Land NÖ, DGM 10 m** | 10 m | CC BY 4.0 | GeoTIFF, **EPSG:31259** (MGI / Austria GK M34). Band 1 Float32, Band 2 Alpha, NoData −9999, mit Overviews. | Eine ZIP-Datei für ganz NÖ, ca. 1,06 GB: `https://open-data.noe.gv.at/ogd-data/BD1/DTM_10x10.zip` | ZIP vom 12. 7. 2023 |
| **geoland.at, DGM Österreich 10 m** | 10 m | CC BY 4.0 | GeoTIFF, **EPSG:31287** (MGI / Austria Lambert), `dhm_at_lamb_10m_2018.tif` | Eine ZIP-Datei für ganz Österreich, ca. 1,94 GB: `https://gis.ktn.gv.at/OGD/Geographie_Planung/ogd-10m-at.zip` | 2018 (ZIP vom 18. 6. 2019) |

Quellen:
- BEV-Produktseite: https://www.bev.gv.at/Services/Produkte/Digitales-Gelaendehoehenmodell/ALS-Hoehenraster.html (Format, Koordinatensystem, Kacheln, kostenlos, Nutzungsbedingungen unter https://www.bev.gv.at/Services/Preisinformationen.html)
- BEV-Metadaten mit Lizenz: https://data.bev.gv.at/geonetwork/srv/api/records/82218b81-ad14-45e9-a92f-ee5835d275d5/formatters/xml
- data.gv.at, Datensatz `bb4425d1-c3ef-444a-b122-8e1b5662b3ca` (Lizenz-URL CC BY 4.0)
- Eigene Prüfung mit `gdalinfo /vsicurl/…N2800000E4750000.tif`: `LAYOUT=COG`, EPSG:3035, 50001×50001, 1 m. HEAD-Anfragen ergaben die Größen.
- NÖ: https://www.data.gv.at/katalog/dataset/46a7a06a-f69b-405e-aac2-77f775449ad3 (Beschreibung „EPSG:31259 als GeoTIFF“, Lizenz CC BY 4.0)
- geoland: https://www.data.gv.at/katalog/dataset/d88a1246-9684-480b-a480-ff63286b35b7. EPSG:31287 per `gdalinfo /vsizip//vsicurl/…` geprüft.

Sicherheit: **hoch** für Lizenz, Format, Koordinatensystem und URLs.

**Namensnennung:** Keine der Quellen nennt einen vorgeschriebenen Wortlaut. CC BY 4.0 verlangt Urheber, Lizenz und einen Hinweis auf Änderungen. Ein Vorschlag, nicht offiziell: „Höhendaten: © BEV, ALS-DTM 1 m, Stichtag 15.09.2025, CC BY 4.0, auf 10 m gemittelt“. Für NÖ entsprechend „Land Niederösterreich, DGM 10 m, CC BY 4.0“. Sicherheit: **niedrig**. Den genauen Wortlaut in den BEV-Nutzungsbedingungen nachlesen.

**Empfehlung für das 10-m-Raster:**
- Das BEV ALS-DTM (Stichtag 20250915) **direkt aus dem COG fensterweise lesen und auf 10 m mitteln**, ohne die 8 GB herunterzuladen. GDAL holt dabei nur die nötigen Blöcke, zum Beispiel:
  `gdalwarp -te <xmin ymin xmax ymax> -tr 10 10 -r average /vsicurl/https://data.bev.gv.at/download/ALS/DTM/20250915/ALS_DTM_CRS3035RES50000mN2800000E4750000.tif out.tif`
  Liegt der Kurs auf beiden Kacheln, beide Kacheln als Quelle angeben oder vorher ein VRT bauen.
- Gründe: Es ist der aktuellste Datensatz, hat eine Lizenz, deckt ganz Österreich in einem Schema ab, lässt sich per Skript abrufen, und EPSG:3035 ist metrisch.
- Einfachere Alternative ohne Range-Requests: das NÖ-DGM 10 m (EPSG:31259, 1 GB) einmal laden und zuschneiden.
- Das geoland-DGM von 2018 ist älter und braucht ein anderes Koordinatensystem. Es bringt hier keinen Vorteil.
- Sicherheit: **mittel**. Das ist eine Bewertung, auch wenn die Fakten dahinter geprüft sind.

---

## 6. Playwright `routeWebSocket` und Supabase Realtime

- **Grundsätzlich ja.** `page.routeWebSocket(url, handler)` und `browserContext.routeWebSocket` gibt es seit **v1.48**. Ruft der Handler `connectToServer()` nicht auf, verbindet Playwright nicht mit dem Server, und der Test spielt den Server selbst. `onMessage` liefert `string | Buffer`, `send` nimmt beides. Es werden nur WebSockets abgefangen, die nach dem Aufruf entstehen, also vor `goto` registrieren. Aktuell ist `@playwright/test` 1.65.2.
  - Quellen:
    - https://playwright.dev/docs/api/class-page#page-route-web-socket
    - https://playwright.dev/docs/api/class-websocketroute
  - Sicherheit: **hoch**.
- **Umsetzung:** Playwright ersetzt `WebSocket` im Seitenkontext durch ein eingeschleustes `WebSocketMock` (`packages/injected/src/webSocketMock.ts`). WebSockets aus Web Workern werden vermutlich nicht erfasst. realtime-js öffnet den Socket aber im Hauptthread. Die Option `worker: true` lagert nur den Heartbeat-Timer aus. Quellen: https://github.com/microsoft/playwright, `realtime-js/src/RealtimeClient.ts`. Sicherheit: **mittel**.
- **Was der Mock können muss** (Realtime-Protokoll, https://supabase.com/docs/guides/realtime/protocol):
  - URL: `wss://<host>/realtime/v1/websocket?apikey=…&vsn=2.0.0`, als Muster etwa `/\/realtime\/v1\/websocket/`.
  - realtime-js nutzt standardmäßig **`vsn` 2.0.0** (`DEFAULT_VSN`). Textframes sind JSON-Arrays `[join_ref, ref, topic, event, payload]`.
  - `phx_join` auf `realtime:riders` mit `phx_reply` beantworten: `{status:"ok", response:{…}}`.
  - Heartbeats kommen auf dem Topic `phoenix`. Sie brauchen ebenfalls ein `phx_reply`, sonst baut der Client die Verbindung neu auf.
  - Presence läuft über `presence_state` und `presence_diff`.
  - **Achtung:** Seit vsn 2.0.0 sendet realtime-js **Broadcasts vom Client als Binärframe** (Typ `userBroadcastPush` = 3, Payload als JSON, Encoding 1). Der Mock muss dieses Format dekodieren. Zum Client darf er Broadcasts als JSON-Textframe schicken, der Decoder akzeptiert beides.
  - Alternative: Im Test `realtime: { vsn: '1.0.0' }` setzen. Dann gehen alle Frames als JSON-Objekte. Damit testet man aber ein anderes Protokoll als in Produktion.
  - Quellen:
    - https://github.com/supabase/supabase-js/blob/master/packages/core/realtime-js/src/lib/serializer.ts
    - `…/realtime-js/src/lib/constants.ts`
  - Sicherheit: **hoch** für das Protokoll. Der Mock selbst wurde nicht gebaut.
- **Bekannte Beispiele:** Ein offizielles oder verbreitetes Beispiel für Playwright `routeWebSocket` mit Supabase Realtime wurde nicht gefunden. Es gibt nur allgemeine Phoenix-Mocks, etwa Gists. Sicherheit: **mittel**, weil die Suche begrenzt war.
- Einfachere Alternative fürs Design: Für die Deploy-Prüfung das Modul `src/net/client.ts` per Fake ersetzen statt den WebSocket. Gegen echtes lokales Supabase testet dann das Projekt `net`.

---

## Nicht geklärt

- Die genaue Mindestversion von Realtime oder supabase-js für Realtime Authorization.
- Eine Größengrenze für Uploads über die Strava-API, und ob gleiche `external_id` als Duplikat erkannt wird.
- Der vorgeschriebene Wortlaut der Namensnennung bei BEV und NÖ.
- Ob das Studio im Self-Hosting einen Schalter „Allow public access“ für Realtime hat. Laut Code wird er beim Neustart ohnehin vom Seed überschrieben.
- Das Verhalten von `sf publish --remote` mit einem Vite-Build neben dem Zero-Relay. Dokumentiert ist es, ausgeführt wurde es nicht, weil `sf` lokal nicht installiert ist.
