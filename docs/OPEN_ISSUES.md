# Open issues and decisions

Problems and decisions taken without asking during the autonomous run through the milestones of `docs/designs/group-riding.md` (from 5 December 2026). Newest at the bottom of each section.

## Decisions

- **Hosting:** Hetzner (or similar), not Spacefast. `deploy.sh` and the `spacefast` CLI are gone (commit 9224760). The site address is not fixed yet: anything that needs it (Supabase `site_url`, redirects, Strava callback) reads it from configuration instead of using `golden-hour-ride.space.fast`.
- **M4 commits:** grouped (pure modules, storage and diagnostics, the rest of the split, clean-up) instead of one commit per module, so each commit passes `npm run verify` without stubs.
- **M4 `course/route.ts`:** stays pure (no three.js): it takes the points sampled from the CatmullRom curve, which stays in `scene/road.ts` until M5 brings `course.json`.
- **M4 TCX positions:** the track has no `s` until M6a, so `rideToTcx` takes `course.latLon(x, z)` (through `bngToLatLon`) instead of `latLonAt(s)`. Output is byte for byte as before.
- **M4 `physics.speedFor`:** the speed model is a step, not a closed form, so it is `speedFor(watts, slope, v, dt)`; `step(state, dt, {slope, scenery})` moves the whole ride.
- **M4 legacy course loader:** loading `courses/legacy/*.js` needs the DOM, so it lives in `scene/legacy-course.ts`, not under the pure `course/`. M5 replaces it.
- **M4 pacer and ghost:** their menu buttons, labels and per-frame placement live in `ui/pacer.ts` and `ui/ghost.ts` (the spec gives them no home before `core/opponents.ts`); the sums are in `core/pacer.ts` and `core/ghost-rules.ts`.
- **M4 controller:** uses `DeviceConnection` for its state only and does not rejoin on its own, because it never did and behaviour must stay the same.
- **M4 `window.ride.grade`:** the smoothed gradient (a loose variable before) is now a field of the ride state, read by the HUD and the trainer.
- **M4 small helpers outside the spec's tree:** `ui/dom.ts` (`$`), `scene/util.ts` (seeded random, noise, shared uniforms, textures), `storage/local.ts` (localStorage that reports instead of throwing). The ride log ("Fahrtenliste") is `ui/ride-log.ts`.
- **M4 dead code dropped:** the unused `speckleTex` and the switched-off (`if (false)`) Christmas pole lights; neither drew anything.
- **M4 coverage:** thresholds are per file and only `.ts` files of the pure globs count; `storage/prefs`, `log` and `ghost` touch localStorage, so they have tests but are not in the 90 % gate.
- **M4 "Copy diagnostics":** a second button in Help, next to Close. Storage read errors (not only write errors) also go to the ring.
- **M5 route spacing:** `course.json` keeps the points the browser used up to M4 (`N = floor(length / 1.5)`, about 1.5 m apart, positions to 0.1 mm) instead of re-sampling at 2 m, so the ride stays the same point for point.
- **M5 `origin`:** `course.json` carries an extra `origin` (BNG of x = z = 0) so the ride file keeps `latLon(x, z)` byte for byte until M6a switches to `latLonAt(s)`.
- **M5 `osm.credit` and `features: {}`:** the OSM block keeps its own `credit`, as `build_leckhampton_osm.py` writes it; the valley has empty `features`.
- **M5 scenery tags:** valley `['chalets']` (it has the Christmas look), Leckhampton `['sheep', 'quarry-smoke']` (`sheep` also brings the hay stooks); ground, woods, buildings and broadleaf trees follow from `terrain`/`osm` in `course.json`, not from tags. The valley's registry name is "the valley" (loading text and ride file stay as before).
- **M5 tests without the legacy files:** the Leckhampton road's control points stay in `tools/fixtures/leckhampton-road.json`, so the tool test can check the committed track against the M4 curve; heights and OSM were checked equal to the legacy files once before deletion.
- **M6a cadence tile:** appears once the trainer has sent a cadence, not on connection, so a power-only meter without crank data shows no empty tile. Cadence comes from the trainer only (no separate cadence sensor).
- **M6a `s` in the ride file:** the TCX takes positions from `latLonAt(s)` on the road's centre line, without the ±1.75 m lane offset: under GPS accuracy, and the same for both sides. Tracks are not persisted, so old rows without `s`/`hr`/`cad` only matter in tests; the type keeps those columns optional.
- **M6a strap rejoin:** after a reload the strap button tries only the remembered strap's id from `getDevices()`, so it never reaches for the trainer.
- **M6a coasting:** Cycling Power cadence falls to 0 after 3 s without a new crank event (wall clock), as the review asked.
- **M6b minimap place:** bottom left sits above the HUD tiles (`bottom: 96px`), not on them; on phones the < 700 × 500 rule hides it, so the 390px layout is unchanged. Colours: road `--white-60`, you `--c-white`, pacer `--c-warn`, ghost `--c-ghost`, read once via `getComputedStyle`.
- **M6b opponents:** `core/opponents.ts` lists pacer and ghost (you are drawn separately); only the minimap reads it so far; design item 57 now says scene and HUD switch in M8.
- **M6b e2e:** the "own dot moves" check compares the canvas's `toDataURL()` instead of a screenshot, because the scene shows through the panel and never holds still.
- **M6d Austrian heights (open question 3):** BEV "ALS DTM Höhenraster 1 m" (Austria-wide, Stichtag 15.09.2025), licence CC BY 4.0 (per the BEV catalogue record ec12896e-1ecd-47ad-8d48-44d236e383cc). Source: `https://data.bev.gv.at/download/ALS/DTM/20250915/ALS_DTM_CRS3035RES50000mN2750000E4750000.tif`, a 50 km cloud-optimised GeoTIFF in EPSG:3035, read by HTTP range requests (road from the 2 m overview, ground from the 8 m overview). Attribution used: "Datenquelle BEV – Bundesamt für Eich- und Vermessungswesen, ALS DTM 1 m, CC BY 4.0."
- **M6d no GDAL:** the installed GDAL fails to start (missing `libsimdjson.37`), so `build_course.py` decodes the COG itself (LZW, float predictor) in stdlib Python; GDAL is not needed.
- **M6d GPX copy:** besides `<time>`, the `<extensions>` (heart rate, power, cadence, temperature) are dropped too: health data with no use for the course.
- **M6d scenery:** Wienerwald's `scenery` is `[]`; trees and buildings come from `osm` in `course.json`, as for Leckhampton (M5 decision). Start at 0 m, the GPX start.
- **M6d ride file positions:** a course without `origin` (not on the British grid) takes TCX positions from `route.lat/lon` (`latLonAlong`); Leckhampton keeps its BNG path.
- **M6d multipolygons:** forest relations' member ways are joined into rings before the woodland fill (in `build_course.py`), instead of filling each member way on its own.
- **M6d snow:** the valley's height-based snowline (330–430 m) no longer applies to real courses; the Wienerwald reaches 670 m and was white.
- **M6d coarser ground:** Wienerwald's grid is 20 m with a 600 m margin (514 × 427 points, 0.22 M, was 10 m / 1 km / 1.1 M); road heights stay at 2 m. First frame (SwiftShader, median of 3) 1.87 s before, 0.96 s after, against a budget of 1.76 s (M1's 1.26 s + 0.5 s). The spec's 10 m / 1 km figures are superseded; files now 1.1 MB + 0.47 MB.
- **M6d first-frame gate:** `e2e/smoke.spec.ts` also measures `/?course=wienerwald` and fails above the baseline + 500 ms.
- **M6d trees near the road:** on real courses 70 % of the tree tries fall within 300 m of the road (same 26 000 cap), so the Wienerwald reads as forest where you ride. Leckhampton's woods shift a little toward the road too.
- **M6d `close_loop`:** a track that runs past its start is cut at the tail point (second half) nearest the start; the 50 m gap check comes after the cut.
- **M6d `npm run verify`:** gains `npm run test:tools` (`python3 -m unittest discover tools`) after the unit tests.

- **M7 login never blocks riding:** the task's rule beats the spec. Without `VITE_SUPABASE_*` there is no client, no login and no title screen (the app is as before M7). Signed out, the sign-in shows over the ride with "Ride without signing in"; a server that is down shows "Server not reachable" with Retry and "Ride offline" (the spec says riding is then impossible).
- **M7 signed out keeps the local log and ghost:** `storage/log.ts` and `ghost.ts` stay (the spec deletes them) as the store for riders without an account; signed in, rides go to the buffer and the server, and the log panel and ghost read from there.
- **M7 legacy data:** at sign-in the old log entries and ghosts are queued in the pending buffer as rides (a ghost becomes its ride's track; ids are derived from course and start, so a repeat is harmless; a ghost joins the log entry of its course that began within a minute, as the two were stamped a moment apart), and the old keys are deleted only after every entry is in IndexedDB. Old rides have `work_kj = 0`, `climb_m = 0`; log-only rides have an empty track and are skipped as ghosts.
- **M7 buffer latch:** once a page has seen a session, its rides go to the buffer even after the session ends (sign-out, refused token), and wait for the next sign-in.
- **M7 ride segments:** a stopped ride on the server cannot change (no update policy), so "Keep riding" after "Saved" starts a new ride from the stop; before the upload it carries on the same ride.
- **M7 sync every 30 s:** the buffer write and the retry share one 30 s timer (the spec has 60 s for retries); with nothing to send it asks the server once, which drives the status dot. The ride being ridden is never sent before Stop.
- **M7 config:** the CLI (3.5) writes `supabase/config.jsonc`, not `config.toml`. Ports are 554xx so another local Supabase on 543xx keeps running. `site_url` is `env(SITE_URL)`, default `http://localhost:8791` in the npm scripts; the redirect list adds the dev ports.
- **M7 columns:** `rides` inserts are limited to the client's columns (no Strava ids), `track_path` must be `<uid>/<id>.json.gz`, and `profiles` updates only `display_name` and `jersey`. Storage has select, insert and update policies on the rider's folder (upsert needs all three).
- **M7 title screen:** the scene behind it is the default course (no "last course" key), per-ride "Download .tcx" and the Strava tick wait for M9, and the first-visit Devices panel still opens on its own (the top bar stays above the title). The place menu now always links `?course=<id>`, as bare `/` is the title.
- **M7 gate build:** `playwright.config.ts` sets `VITE_SUPABASE_URL=http://fake-supabase.invalid` for `gate` (process env beats `.env.local`); `net` (`NET=1`) builds with `--mode e2e`. Realtime (`routeWebSocket`) in the fake comes with M8, the first user of the channel. `supabase-js` retries are off (`db.retry: false`); the buffer retries.
- **M7 review fixes:** buffered rides carry their rider's `uid` (signed-out rides are claimed by the next sign-in, other riders' rides wait); a ride the server refuses for good (4xx other than 401/408/429, or an id that does not read back as yours) is kept aside as `held` and the rest go on; flushes take a Web Lock and each tab locks the rides it is riding (without `navigator.locks`, tabs are not kept apart); the ride going on at sign-in is not moved from the old log; new profiles are named "Rider <jersey>"; test builds go to `build-e2e/` and `build-e2e-offline/` (the latter, with no Supabase settings, serves `e2e/offline.spec.ts` on port 8793). Held rides are not shown or retried anywhere yet.
- **M7 `verify:net`:** no `deno test` step yet; the edge functions come with Strava (M9, now added).
- **M8 `verify:net`:** adds `e2e/multiplayer.spec.ts` (CUJ 2 and 3 in two browser contexts, real timers and clock; A goes offline with `context.setOffline`) and a raw-socket check that a rider cannot send positions as another.

- **M8 topics:** presence stays on the private `riders`, but each rider's `pos` goes on `riders:<uid>`, where the policy (migration 0002) lets only that rider send; receivers also require the payload `uid` to equal the topic's. Checked live: Realtime silently drops a send on someone else's topic. The spec's single topic and its "forging is not prevented" are superseded.
- **M8 presence untrusted:** name and jersey come from `profiles` (looked up once per new key, cached until sign-out, so a rename shows after a reload); a presence key with no profile is dropped. A signed-in account can still announce a real rider as online under their key, but not rename them or send their positions.
- **M8 title screen:** with no course (the title, and "Ride offline" from it on the same page) riders are listed online but never drawn on the road.
- **M8 untrusted input:** `pos` and presence entries over 512 bytes of JSON, with wrong types or a bad uid/course are dropped; numbers are clamped (s 0–1e6 m, spd 0–30 m/s, w 0–3000 W); at most 8 other riders are kept; `?join&s&spd&at` are checked the same way.
- **M8 seq:** starts from the clock in seconds, and a message from a rider who went stale is taken whatever its seq, so a reload does not silence anyone.
- **M8 who is listed:** riders are aged only by their last `pos` (a presence leave does not remove them early), so a lost connection fades at 5 s and goes at 30 s as CUJ 3 says; name and jersey are kept until then.
- **M8 lanes mirrored:** on `side: right` (Wienerwald) every line is mirrored toward the middle, so the pacer and ghost there now ride 0.85 m right of the middle, not 2.65 m (that was off the line the spec gives).
- **M8 HUD:** one tile, the number of riders drawn (at most 5) and "ahead N m" / "behind N m" to the nearest, stacked so the tile stays clear of the map credit (now at most 34vw wide); in metres, as the gap to a live rider has no shared clock for seconds.
- **M8 online list:** on the title screen only (not in the settings menu); "Start with" is blocked with "not riding", "stale", "unknown course" or "other version" beside it. The link is built at the click from the newest position.
- **M8 name tags:** only the 3 nearest riders get a tag; farther ones stacked unreadably.
- **M8 sign-out then sign-in:** connecting waits for the old channels to be removed, as supabase-js hands back a channel of the same topic while it is still leaving.
- **M8 status dot:** Realtime channel states go to diag only; the dot still shows the server and uploads.
- **M8 frame time:** `window.ride.frameMs` is the main-thread time of the last frame; `multiplayer-gate.spec.ts` measures 300 frames solo and with 5 riders (on this Mac: median 0.5 → 0.8 ms, p95 0.7 → 1.0 ms; rAF stays at 16.7 ms).

- **M9 TCX on the client:** the client builds and gzips the TCX (`export/tcx.ts`, as the spec says); the functions do not port it. Title-screen rides load their course for the positions; a ride of an invented course has none.
- **M9 state:** the server signs `state` (HMAC over rider id and time with the client secret, 15 min), the client also keeps it in `sessionStorage` and compares; no table.
- **M9 status:** `strava-connect` also answers `{ action: 'status' }` (connected, and whether the server has a Strava app); unset secrets hide "Connect Strava". No "Disconnect" (revoke at strava.com).
- **M9 upload errors:** 401 none/bad session, 403 foreign ride, 409 not connected or revoked, 413 over 5 MB, 422 Strava's processing error (the upload id is cleared so the next click starts over), 429 Strava's rate limit, 502 Strava down, 202 still processing after 30 s (the next click resumes via `strava_upload_id`). Nothing retries by itself.
- **M9 summary:** "Upload to Strava" shows only once the ride reads "Saved" (a buffered ride is not on the server yet); its TCX is the saved segment, not the whole page's track.
- **M9 sport type:** set with `PUT /activities/{id} { sport_type: 'VirtualRide' }` after processing; if that call fails the ride stays a "Ride". A duplicate is taken as done without changing its type.
- **M9 deno tests:** run against the real local database and a fake Strava (not a mocked `fetch`), called as handlers; the edge runtime stays off locally. Function calls get a 45 s client timeout (others 10 s).
- **M9 rate limits:** the spec names none beyond polling every 2 s for 30 s; a 429 is passed on, nothing retries.
- **M9 unchecked against real Strava:** the fake's shapes (upload answer, "duplicate of activity N", `PUT sport_type`) follow Strava's docs from memory; the functions never ran in the edge runtime behind Kong. Check on the first real upload.
- **M9 state replay:** a `state` is not single-use; within 15 min only the same signed-in rider can use it again, with a fresh code.
- **M9 segment TCX:** fixed; trackpoint distances count from the segment's first point, and the lap has `<Calories>0</Calories>`.
- **M9 review fixes:** a Strava 401 or a refused refresh deletes the `strava_tokens` row (409, "Connect Strava" again); refresh at 10 min left, saved only over the refresh token it replaced, a loser waits up to 3 s for the winner's row; scope `activity:write,activity:read`; database errors are logged, not sent; state compared in constant time; 5 MB enforced while reading the body.
- **M9 title screen:** each ride has ".tcx" and, once connected, "Upload to Strava" or the tick (a link to the activity); the ride log has a ✓ column. M7's deferred per-ride download and tick are done.
- **Deploy layout:** Caddy and the relay in `deploy/docker-compose.yml`; Supabase from the official `supabase/docker` checkout in `/opt/supabase`, reached over its Docker network `supabase_default` (not vendored, not a compose include, so its upgrades stay its own).
- **Relay in memory:** the Node relay keeps taps and states in memory, not a database; a restart (each deploy) drops pairs, and the phone must re-pair. Limits: 2 kB bodies, 100 taps per code, 10,000 codes; when full the least recently used code is dropped; a code with no taps and no state is forgotten after a minute, one with a state after an hour idle (the Zero relay kept states forever). Invalid input still answers `{ ok: false }` with 200; the Zero `debug` query is dropped.
- **Relay runtime:** `node:24-alpine` runs `index.ts` directly (type stripping), so no build step and no Dockerfile.
- **Cache headers:** `assets/` immutable for a year, `courses/` a day (fetched with `?v=<version>`), everything else (HTML, `remote-laptop.js`, textures) `no-cache`.
- **Rollback:** one step, `www/build.prev` on the server; the live build carries its commit in `/.commit`. `deploy.sh` refuses uncommitted changes so that commit means something.
- **API surface:** `API_DOMAIN` passes only `/auth`, `/rest`, `/realtime`, `/storage`, `/functions` to Kong; Studio is reached by SSH tunnel. Both domains send HSTS, `nosniff` and `frame-ancestors 'none'`.
- **Live smoke:** `deploy.sh` runs `e2e/smoke.spec.ts` against `LIVE_URL` (default `https://$SITE_DOMAIN`); `/remote` and a relay tap are checked with curl first, and any failure swaps `build.prev` back. It passed locally against a build with an unreachable Supabase, not yet against the real one.
- **Restart (upstream 02):** restart keeps the ride exactly as Stop does (ghost check, then `saveRide`: the ride log signed out, the upload buffer and server signed in, held as finished) and then starts a new ride at the course start; it waits for that save (up to the 10 s client timeout when the server hangs). The summary is skipped, so "Upload to Strava" is reached from the ride on the title screen. Restart from the summary does not save again. Live riders just see you jump back to the start.
- **Restart on the phone:** a fourth button on the phone's bottom row; it asks once ("Sure?") like the menu button. Upstream put it on a ride summary sheet that our phone page does not have.

## Problems

- **Credit over the HUD:** at about 720 × 520 the wrapped map credit (bottom right, 46vw) runs into the KM tile. Needs a layout decision (move or shorten the credit), not a one-line fix.

- **BEV attribution wording unconfirmed:** the catalogue only states CC BY 4.0; the exact text BEV wants was not found online. Check before publishing.
- **Wienerwald horizon:** the pale band on the skyline is the sky and haze showing past the grid edge 600 m beyond the road, where real hills should be. Needs a coarse outer ring of terrain (e.g. 100 m cells a few km out), not a one-line fix.
- **Supabase domain (open question 4):** still open; the app reads `VITE_SUPABASE_URL`, Supabase reads `SITE_URL`.
- **M7 summary line:** "Will upload when online" stays on the summary after a later timer upload succeeds; only the status dot turns green.
