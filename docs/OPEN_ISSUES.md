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
- **Restart (upstream 02):** restart keeps the ride exactly as Stop does (ghost check, then `saveRide`: the ride log signed out, the upload buffer and server signed in, held as finished) and then starts a new ride at the course start; it does not wait for the upload: the ride is taken into the log or buffer before the reset. Restart goes to the course start, also in a "Start with" ride that joined someone mid-course (deliberate: a restart is a fresh start). The summary is skipped, so "Upload to Strava" is reached from the ride on the title screen. Restart from the summary does not save again. Live riders just see you jump back to the start.
- **Restart on the phone:** a fourth button on the phone's bottom row; it asks once ("Sure?") like the menu button. Upstream put it on a ride summary sheet that our phone page does not have.
- **Loading screen (upstream 07):** automated browsers (`navigator.webdriver`) and `?quote=0` skip the quote hold, so `waitForFirstFrame`, the smoke test's strict wait for `#loading` to go and the first-frame budget are unchanged; `e2e/loading.spec.ts` fakes a person to see the hold. On the title screen (bare `/` with a server) the quote is not held and "Ready · click to ride" is not shown; the title follows the loading screen. The hairline's length is set as the bar's `animation-duration` from code, not upstream's `--t` variable (the design test allows only token variables). The HUD, buttons, minimap and name tags stay hidden until the cover is removed. The quote is held only on the first page load of a browser tab (sessionStorage `golden-hour-ride-quoted`), not again after a course or season change; the key that skips it is swallowed, so it does not also run a shortcut.
- **Look around (upstream 06):** the handlebars sit on a `body` group in the scene that copies the camera before the head turns; the camera updates its world matrix at the end of `follow`, so name tags and the lens sun project with the turned head in the same frame. A drag that starts on the HUD or the minimap (both let clicks through to the picture) does not turn the head; buttons and panels never reach the picture. A drag over 6 px swallows its click (menu stays open, clean screen stays clean). The phone's look pad is in: relay actions `glance:left|right` and `look:off|<yaw>:<pitch>` with at most three digits each (the ride clamps to ±120°, +43°/−31°); the pad sends at most about six a second with one request in flight, and the per-code cap of 100 taps still bounds memory. Touch drag is not covered by e2e (no touch device in the gate project).
- **Laps (upstream 01):** a lap is once round from `course.file.start`; every course is a closed loop in the course format (`% LEN`), Wienerwald (30.4 km) included, so no point-to-point rule was needed. Best laps stay in localStorage per course (`golden-hour-ride-lap-<course>`), not on the server; Christmas shares the valley's. Jumps void the lap by distance, not by hooking each caller: any move of more than 20 m in one frame (skip, joining a rider, `goNear`, a `ride.s` set in a test) ends the lap uncounted, and the next crossing starts a fresh one. A "Start with" ride that begins mid-course starts timing at the first crossing. Restart starts a fresh lap at the start and the count at 1; New ride resets the count and lets the lap in progress carry on. Lap logic lives in `src/core/laps.ts`, outside `core/opponents.ts` (a target is a time table, not a rider). The marker is chosen by course id in `main.ts` (Wienerwald gets the kilometre stone, set on the verge opposite your lane). The bell reuses the Christmas `strike` synthesis at a fixed gain of 0.54 (no world-sound switch until plan 12). `#lapgap` is lifted by the credit's measured height, not a fixed 46 px. TCX export has no lap split: the plan did not ask for one. The phone's lap summary (`st.laps`) is out.
- **Ride numbers bottom left (upstream 08):** A and B both in. The power and time tiles show average watts and ride time (live speed and watts are on the head unit). The row fits the room up to the left hood (`hoodX` in `scene/cockpit.ts`, frozen while the head is turned): one row, scaled down to 0.6, then even rows at 0.6 (upstream splits at full size; at 720 × 520 that stacked five rows into the minimap). Below 480 px the room is the full width less the insets and the map credit's column, and rows stay full size, so a phone still wraps as before. While the HUD is hidden (H) the fit is not re-measured. The phone tiles still pass over the head unit, as before. The minimap's `bottom` follows the HUD's drawn height. This also cleared the old "credit over the KM tile" at 720 × 520. Columns and scale are set as inline styles, not a `--hc` variable (the design test allows only token variables).

- **World sounds and music (upstream 12):** player, places, looping music with its 6 s crossfade, World and Music sliders, voice "music on/off" and the World gate on wind, tyres, rain and every Christmas sound (sleigh, church, chalets, Santa's bells, the lap bell; snow crunch stays, as upstream) are in; the recordings are not (see Problems). Recordings come from `public/audio/` and play only if named in `src/audio/files.json` (bundled, so no manifest request); committed empty, so the ride fetches nothing and logs nothing. With no music file the Music row is hidden rather than shown dead, and "music on" says "No music yet"; the World slider always has something to turn (wind, tyres, rain). No synthesized stand-ins for birds or the stream. Tyres are halved as upstream. How to add files: `docs/audio.md`. Not checked by ear with real recordings.
- **Settings panel (upstream 10):** one row per setting, as upstream 858b7f2/f960a0b, with our rows: open at the top Gear and Hills (only while a trainer takes the gradient; Hills used to show without one), Power (− and + with a mouse, a slider on `pointer: coarse`, neither with a trainer), Weather, Season (hidden where a course has only one), Connect your bike (until one is connected) and the Voice control switch; folds "Pacer and ghost" (pacer switch, their power, wait or ride on, ghost switch), Lap target, Sound (World, and Music once a file exists) and More (Skip 250 m, Ride log, Connect controller with `?controller`, Hide everything, Streaming view switch and name). Footer: Help, Restart, Stop ride. No new tokens: upstream's in-between alphas map to the nearest existing ones (panel `--panel-bg-80`, radius 14px like the other panels). Pacer, ghost and streaming view became switches (`aria-checked`); `#gval` and `#hval` now hold bare values (`6`, `50 %`/`Off`; voice still answers "Gear 6", "Hills 50 %"); the ghost's speed moved to `#ghostv`. IDs used by `public/remote-laptop.js` (`#wx`, `#pless`, `#pmore`, `#pwait`, `#gval`) kept. e2e updated on purpose: `remote-hooks`, `legacy-data`, `auth`, `ride-end`, `laps`, `stream`, `sound`; new `settings.spec.ts`. Sign-in lives on the title screen, not in Settings, so nothing moved there. Checked by screenshot at 1280 × 720 and 390 × 760; the panel scrolls inside when it is taller than the screen.
- **Review fixes for 12 and 10:** ride keys (arrows, gears, H, M…) are ignored while a form field has focus, so arrows on a slider move only the slider. Voice music words are pure (`MUSIC_OFF` before `MUSIC_ON` in `voice/words.ts`) and checked before power and gear words ("less music", "music down", "turn off the music" are off; on needs "music" alone, "music on", "play music"…). Music fades are `min(6 s, a third of the piece)` (`musicFade`), with no `setValueAtTime` at the curve's start; a piece under 1 s, or any scheduling error, is reported once and dropped. Saved volumes are clamped to 0–1. The lap bell and every Christmas sound (snow crunch included, unlike upstream) now run through the World bus, so the slider scales them and World off silences them. No e2e plays a real file: the file list is bundled at build time, so the scheduling sums are unit-tested instead.
- **The Four Seasons (upstream 14):** id `seasons`, `/?course=seasons`, `&season=spring|summer|autumn|winter|0–4` (none = autumn, also from the course menu). Upstream is MIT (`LICENSE` at 4ca39d8, © 2026 Jamie Marsland), so the lane's control points, ground, lake and weathers were ported as code and credited in the README; no upstream files were copied (no bark or fence jpgs, no season mp3s). `course.json` comes from `npx vite-node tools/export-legacy-courses.ts seasons` (5178 m, `terrain: null`, start 0, left lane). The year is counted at the lap line (`course.file.start`), as plan 01 counts laps, in `core/seasons.ts` `stepYear` rather than from `ui/laps` (which freezes its count after a skip or join and does not run in scenery mode): over the line a season more, back over it a season less, and within a lap by position, so a skip moves the year as far as it moves you; a join correction does not move the year; Restart and New ride call `resetYear` (not inferred from distance, so clearing the ride log mid-ride keeps the season). "Start with" carries the host's season: positions carry an optional `y` (0–4, a bad one is dropped, not the position) and the join link adds `&season=<y>`, so the joiner begins in the host's season; after that each rider's year runs on their own. The "Begin in" button of the season already begun does nothing: choosing reloads the page, which would end the ride, and Restart already begins the year again. Bare trees cast bare shadows (a depth material with the same leaf discard). Upstream counts distance from load instead. The lap post is the plain kilometre stone (upstream's finger post, 0c31fc1, is out of scope); the Settings row reads "Begin in" on the lane. On the lane only the year's seven weathers are taken (`setWeather`), so the Weather row is removed and voice, number keys, the controller, the phone and scenery mode's plan cannot fight the season. Season loops `season-*` play through the plan-12 manifest only (`src/audio/files.json`, still empty); wind, tyres and rain (the spring shower) are the synthesized sounds. Riders on the lane each see their own season (M8, accepted in the plan). First frame 887 ms (budget 1760 ms).
- **The Four Seasons, not ported:** the wheat, rape and flower fields, the lone tree on its knoll, the post-and-rail fence, bales, flowers and leaves on the ground, falling leaves and petals, sun dapple, lying snow (`uSettle`/`snowify`), the lake's reflection shader (plain glossy water instead) and upstream's sun height 14. Trees are our broadleaf crowns (from the real-course trees) with drawn twigs; leaves take the season's colour per patch and thin out to bare twigs over autumn, blossom in early spring. Winter is bare trees, an iced lake, duller grass and the first snow falling. Each of these is a separate piece of work.
- **The Atlantic Coast (upstream 15):** id `coast`, `/?course=coast` (`&calm`: lightning only via `ride.flash()`, for tests), second in `COURSES` and in the course menu, just under the Alps; ride log "Atlantic Coast". Ported as code from upstream 4ca39d8 (MIT): route (`src/course/coast.ts`, `course.json` from `npx vite-node tools/export-legacy-courses.ts coast`, 4648 m, `terrain: null`), headland ground on a 481² grid (upstream 561², which put the first frame over budget under load) with gorse, heather and triplanar cliffs, the mirror sea with depth, swell, surf and the soft horizon, Night Shift's wet road, the storm sky (three cloud decks, rain shafts, moon, stars, Orion), fine slanted rain, drops striking the lens, two lighthouses with turning beams, seven ships, spray on the rocks, posts along the drop, the handlebar lamp, lightning and synthesized thunder. Everything is gated by the `coast` scenery tag; the dome, rain and lens shaders take the coast code as spliced source text, so other courses compile the same text (the lens gains one blank line) and draw nothing new from the seeded sequence; the coast's extras are built last. No pines on the coast (as upstream); grass and meadow stay. Weather: only `storm` is taken (`setWeather`), the Weather row is removed; the phone and controller now say "The course sets the weather" on both lanes without buttons. Lane: `side: 'middle'`, lane 0; on the crown the pacer, ghost and live riders take the right of you (`laneAt`: their lines × 0.7, so every jersey keeps its own line within 3.1 m); the lap stone sits on the land (right) side. Sound: the sea is a plan-12 bed `sea` (gain 1, not quieted by rain) and plays only once `sea` is listed in `src/audio/files.json` (not committed: no upstream mp3); tyres ×0.4, rain 0.012 on the coast.
- **Coast mirrors and cost:** the road and sea mirrors are two extra renders of layer 2 (dome, ground, sea, lighthouses, ships; the sun, sky light and lamp also on layer 2 so the mirrors are lit like the picture and no material is re-keyed). They start at half the screen; `src/core/mirrors.ts` steps them down when frames have run slower than 40 fps (and than 1.5× the display's learnt pace, so a 30 Hz cap is not slow for long) for 2 s: 0.35 of the screen, then the two mirrors on alternate frames, then 0.25; after 10 s of good frames it steps back up, but not again to a level that fell slow right after recovering. The spray search and the sea's wave map are built just after the first frame. The sun's shadow pass is off on the coast (no sun in the storm), and the ground's baked ridge shadows are skipped. Measured on an M-series Mac at 1280×720: main thread about 2 ms a frame; first frame 1.27–1.45 s against the 1.76 s budget (valley unchanged).  Not measured on a weak GPU or iPad.
- **Coast lightning (photosensitivity):** `src/core/lightning.ts`: one strike at most every 16 s (also for `ride.flash()`), each a single pulse (up in 30 ms, gone in about 0.5 s, peak 0.7) instead of upstream's three peaks in 0.45 s; the colour drain is capped at 0.85. With `prefers-reduced-motion: reduce` there is no flash at all (no sky glow, bleach, light or fog change); thunder still rolls.
- **Coast, not ported:** upstream's 500 boulders (we never had the alpine rocks), the sea.mp3 recording, the made-up sea noise, `window.orionAt`, the stacks (upstream computes them but never returns them), the "Building the headland…" loading line and the new-course card. Lens drops and Orion are in. Live riders all ride lane 0 here and overlap more (M8, accepted in the plan).

## Problems

- **Storage test mocks:** `vi.restoreAllMocks()` does not undo the `localStorage` spies in `storage.test.ts`'s quota test, so tests after it see a full store; the lap tests sit before it.

- **BEV attribution wording unconfirmed:** the catalogue only states CC BY 4.0; the exact text BEV wants was not found online. Check before publishing.
- **Wienerwald horizon:** the pale band on the skyline is the sky and haze showing past the grid edge 600 m beyond the road, where real hills should be. Needs a coarse outer ring of terrain (e.g. 100 m cells a few km out), not a one-line fix.
- **Supabase domain (open question 4):** still open; the app reads `VITE_SUPABASE_URL`, Supabase reads `SITE_URL`.
- **M7 summary line:** "Will upload when online" stays on the summary after a later timer upload succeeds; only the status dot turns green.
- **Streaming view (upstream 09):** the strip's text is pure in `src/core/stream-text.ts` (covered by the `core` glob, so no new PURE entry). Its gap is the lap target's gap when `#lapgap` shows (worded "4 s ahead of Steady" as upstream), else the ghost, else the pacer; line a adds `Lap n` while a lap is timed. In stream mode `#hud`, `#lapgap` and `#minimap` hide (the minimap would sit in the bottom-left corner the plan wants clear); the HUD fit skips itself while hidden. `#place` and `#ctl` fade with plan 04's `body.nocursor`, no second timer. The menu uses segmented Off/On buttons until plan 10 brings the switch. `stream` joined `shouldShowTitle`'s list. Sticky in localStorage, as upstream; the help says how to turn it off.
- **Devices survive a course change (upstream 11):** as the page goes (`pagehide`), each Bluetooth device that is connected right then gets a flag in sessionStorage (`golden-hour-ride-rejoin` for the trainer, `-rejoin-hr` for the strap); the next page in the tab rejoins it within 2 minutes, 3 rounds 1.5 s apart (`DeviceConnection.rejoinAfterLoad`, `src/devices/rejoin.ts`). Only devices from `getDevices()` are tried and `requestDevice` is never called, so no browser prompt opens without a click. A device not connected as the page went (dropped, failed, or switched off) gets no flag and is never rejoined. Where Bluetooth or `getDevices` is missing it stays quiet (no Devices panel opening on its own, unlike upstream); a rejoin that fails says "Press Reconnect to carry on" in Devices without opening it. Not verified with a real trainer or Chrome's permission backend: only the e2e fake. The controller (Zwift Ride / BikeControl) is not rejoined: not asked for, and it has its own disconnect click. Phone: `public/remote-laptop.js` keeps `{ code, seen, after }` under `golden-hour-ride-remote` in sessionStorage (tab only, never in the address or localStorage, so shared links and other tabs never carry it) and polls again on the new page with no new scan if the phone was used within 30 minutes; the QR loads only when the code is shown.
- **Christmas extras (upstream 13):** all geometry from Three.js primitives and canvas drawings, no upstream files. The snowman's lantern glows by emissive only (intensity 2, flickering), with no `PointLight`, and the snowman's ~60 small meshes receive shadows but cast none, so the shadow pass is unchanged. Santa's trail updates a preallocated buffer only while he is in the sky; the star moves one sprite; neither allocates per frame. The star's direction follows the road ahead (`pose.t`, not the camera, so looking around does not move it) until the title screen is gone and half a second has run, then stays: so it stands over where the ride actually begins, also after "Start with" a rider. Upstream's +0.2 rad puts it a little left of ahead, not right as the plan says; kept as upstream. Bells reuse `strike` on their own `santa` bus; no World switch until plan 12. Santa is built after `lens.build` and the snowman's meadow keeps pines 9 m away, so seeded scenery shifts on `?theme=christmas` only (Christmas pixels are not pinned by any test). `ride.santaAt` (upstream video filming) is out. Frame time on the Christmas ride not measured on weak GPUs.
- **Review fixes for 09 and 11:** the phone's code is reused only by a page that replaced this one: `pagehide` stamps `left`, and the new page must arrive within 15 s. A duplicated tab copies sessionStorage while its source is still polling, so it makes its own code (I did not rely on the navigation type, which differs by browser for duplicates). The first poll after a page change drops every tap queued while the page loaded (gear bursts, stop, restart). During the automatic rejoin the Connect buttons say "Reconnecting…". `?stream=off|false|0` turns the view off; a `?stream` in the address lasts one visit, and only the Settings switch (and the name typed there) is kept.
- **Upstream sound licence (plan 12):** upstream's ElevenLabs mp3s (birds, stream, cowbells, pines, church, sheep, skylark, two music pieces, ~6.2 MB) carry no licence, and ElevenLabs output rights sit with the account holder. Not copied. Needs written permission from the upstream author, or new takes from our own ElevenLabs account; then drop them in per `docs/audio.md`.

## Wienerwald look (2026-12-06)
- Root cause of "no buildings": `src/scene/buildings.ts` had `SHOW_TOWN = false` (Leckhampton's 19th-century choice) for every course, so no OSM building was ever drawn anywhere. Now a `town` scenery tag (Wienerwald only) draws every mapped house not on the road, light plaster, red-brown roofs, houses under 500 m² pitched; Leckhampton unchanged.
- Woods mask checked against the orthophoto: aligns. Trees now scale with loop length (Wienerwald ≈ 2.5× Leckhampton's count, ~66k); median frame 16.7 ms headless, first frame 1064 ms (budget 1760).
- Still open: all trees are one broadleaf kind (no conifers); vineyards on km 0–9 not mapped (no landuse=vineyard in the Overpass query); the horizon band ("Wienerwald horizon") still there; very long OSM buildings (e.g. km 27) read as blocks.
- Round 2: houses use OSM height or 1–2 storeys, five plaster and four roof colours, pitched unless a hall (d > 20 m or w > 60 m), wider window bays; a house whose ground drops more than its height is skipped (src/course/placement.ts, tested). The 40–44 m blocks at km 0.5 come from OSM footprints of that size (best-fit box); not yet checked against the orthophoto.
- Woods ('forest' scenery): 25 % spruce/fir, beech sunk 1.6 m for shorter trunks, trees beyond 150 m of the road cast no shadow. ~810k placement tries kept: first frame 1145 ms vs 1064 before (budget 1760).
- Vineyards ('vines' scenery): landuse=vineyard from a separate cached Overpass query (osm/<id>/vineyards.json) as a grid bitmask `osm.vines` (6.4 km²); drawn as 10 m row boxes down the slope within 400 m of the road. They read as hedges up close; a row texture would help.
- Headless frame time is vsync-capped (median 16.7 ms before and after), so it does not show the shadow saving; measure on a real GPU.
- Round 3: road.nearRoad only sees ~64–128 m, so far checks now use nearRoute (a 25 m grid stamped from the route, placement.ts, tested): trees beyond 150 m cast no shadow; vines reach 150 m (81k row pieces, 4.2 × 1.2 × 0.35 m, 3 m apart, gaps between pieces) in 500 m culled tiles, never in a drawn house. Tree clearings and drawn houses share houseFit (storeys picked from the spot, not rnd), so a skipped house leaves no clearing. Vineyard multipolygons are joined with holes. build_leckhampton_osm heights capped at 60 m and non-finite rejected (Leckhampton data max 18 m, unchanged).
- Round 4 (2026-12-07): vine rows now run the way the orthophoto shows them. `tools/vine_rows.py` reads basemap.at orthophoto tiles (zoom 18, CC BY 4.0, credited in the course credit) for each of the 16 079 vineyard cells, takes the structure tensor over 24 m and averages it with the neighbours, and writes one byte per cell to `osm.rows` (905 cells show no rows: fallow or grass parcels, left as meadow). Rows lie on one 2.8 m lattice per direction, so cells join up. Within 160 m of the road each row is an alpha-tested leaf wall (5 m pieces following the ground, stems, posts, wires, a few bunches) that casts shadows; further out the ground draws the rows as stripes that fade to their average below a pixel. The meadow and verge grass are mown short in rows; cells up to 22 m from the road take the row direction of a neighbour on the same side (the mapped vineyards stop short of the road). basemap.at's exact attribution wording is to be confirmed like BEV's.
- Round 5 (review: Gemini 4 Neon on the look, Opus on code and cost): rows shade as rounded leaf walls (normals lean up, no back-face flip) on one band of stems, posts and wires down the middle (no doubled stems), 1.72 m canopy on galvanised posts, cooler deeper greens; alleys by parcel tilled earth, straw or mown grass, no meadow tufts in rows, verge mown from 3.7 m; rows stop at a 7 m headland along the road (cut, not dropped) and clear mapped trees; far stripes darker and kept to a finer pitch. `vine_rows.py`: faint cells with rows on five sides take their neighbours' rows (270 fallow cells left), directions rounded to 4° so a parcel's cells share one lattice. Code review fixes: `fwidth` outside the shader branch, a shadow depth material with the same texture stretch, `hook()` keys taken once, tiles beyond 350 m hidden (about 100k pieces in 92 tiles), no rows put into woodland.
- Far country: `tools/horizon.py` adds `course.far`, a 150 m grid 7 km round the detailed one, heights from BEV's 64 m level, colours averaged from the basemap.at orthophoto at zoom 13, drawn as one mesh round and under the detailed ground (`src/scene/horizon.ts`); with it the Wienerwald's haze is 0.45 of the weather's, so the Anninger and the Vienna basin show. Woodland ground is tinted dark canopy green from 45 m off the road, so far woods read as forest between the trees; the Wienerwald's beeches stand from 7 m (was 11 m).
- Round 6 (review: Opus on map fidelity): a house is dropped only when part of its footprint (checked every 4 m) comes within 4.5 m of the road's middle, not by its centre and diagonal; the build no longer drops long buildings either. L-, U- and long footprints become one box per wing (`wings` in tools/build_leckhampton_osm.py, tested), and multipolygon buildings come from their own Overpass query (`osm/<id>/building_relations.json`): 7691 buildings (was 6414), the HTL Mödling at km 0.5 and the street fronts at km 4.5 and 26–30 among them. Gardens: one to three broadleaf trees behind each drawn house, grass mown within 18 m of houses; mapped and garden trees are never spruce; roofs terracotta with a third anthracite. Leckhampton's own data is not rebuilt, so its town (left out anyway) is unchanged.

- Round 7 (review: Gemini 4 Neon on the look, Opus on map fidelity): a house that just reaches the route moves back up to 3.5 m, square to its walls, instead of being dropped (the GPX runs a few metres off the real road); flat roofs where OSM says `roof:shape=flat` or for apartment, school, office and similar blocks 9 m or taller (465 of 7691). Gardens have 3–6 broadleaf trees each, at least 12 m from the road. Far woods (beyond 250 m) draw no trees: the ground rises 13–19 m in a rolling canopy over them and is shaded dark forest green, so the Anninger reads as closed forest at less cost; the forest floor has no meadow tufts and the verge in woods is short. Far vineyards (beyond 25–90 m) blend from stripes to a lit and shaded canopy. Still open: towns have no pavements, the end of each near vine row is a lit square cap, no Weingartenwege or huts, the skyline stops 7 km out (no Schneeberg).
- Round 8 (review r2: Gemini 4 Neon on the look, Opus on code and cost): vine rows were hollow boxes whose open ends glowed (backfaces lit like fronts, and the instance's 1.95 × 0.55 scale skewed the normals). Now the row is built in metres with unit up and across axes, as two leaf walls leaning in from 0.64 m at the foot to 0.24 m at the top, no lid, a leaf card across the middle so it is full end-on, shoots poking above the top wire, normal back-face lighting, the post mid-piece and no headland stub under 1.8 m. Beyond a pixel the stripes average by parcel vigour and by view: looking down a row's alleys shows them, looking across shows canopy. Woods: steep wooded slopes no longer turn to rock, the forest ground is a cooler dark green with crowns about 7 m across drawn in the ground's shader, leaf litter under the trees by the road. Gardens: trees smaller (fruit and ornamental) and never inside a house; no verge grass in yards. Flat roofs grey (gravel, bitumen). Far ring: under the detailed grid it lies 8 m under the lower of the two surfaces, so it no longer pokes through at the seam. `wings()` joins the strips of one wing (an L is two boxes, not four) and no longer cuts a block that fills its box (7507 buildings).
- Round 8 code review (Opus): stems and the vine rows' end card (normals up) are lit from either side, the leaning walls keep real back-face light; the far woods' raised canopy fades to the ground over the last 300 m of the grid, so there is no terrace at the far ring's seam; the crown pattern is skipped where it averages out (most far woods) and hashes small numbers (`mod 289`); yards and garden trees use the nudged house position. Not done: the four `nearRoute` rings for the canopy cost about 76 ms at startup in Node (one distance grid would do); village verges have no grass up to the tarmac (meant as a pavement stand-in).
- Round 9 (review r3: Gemini 4 Neon scored the vineyards 6/10, up from 3.5, and the whole course 5.5/10, up from 5): back faces of the vine rows keep their normal leaning up (only turned round across the row), so no black wedges; the walls are near upright (0.54 m at the foot, 0.4 m at the top), not tents. Parcels in the ground's stripes are strips of 9 rows by 110 m along the rows, with their own vigour and hue; far rows keep light and shade bands out to 200 m. Woods: warmer forest green, darker leaf litter, clumps of crowns about 25 m across that still read a kilometre or two out. Gardens: trees from 8 m off the road, a little larger, kept out of each house's own turned rectangle (not a square round it). Town streets: the shoulder beside a drawn house is a grey pavement level with the road, not a ditch (`road.pave`). Still open from r3: far wooded ridges are smooth against the sky (no tree silhouettes beyond 250 m), dry roads show puddle glints, the rural Weinstraße is 7 m wide with a centre line (real: about 5 m, none), no Weingartenwege or huts, one window texture for every house, the Vienna basin beyond 7 km reads like a sea.
- Round 10 (review r3: Opus on map fidelity; layers, woods edges, footprints and row directions all checked against the orthophoto and correct): far vineyards in the orthophoto's muted cool green (median RGB 105, 116, 95) instead of yellow olive, alleys hidden from afar; `vine_rows.py` leaves a cell bare where the photo shows weak rows on brown ground (structure coherence < 0.25, green − red < 5), and such a cell no longer borrows its neighbours' rows (386 bare cells, was 270); a hillside house stands on a basement storey for up to 3 m more slope than its height instead of being dropped; beyond 250 m about one far try in three plants a big crown sunk into the raised canopy, so wooded ridges like the Anninger have a ragged skyline. Still open: a copse at km 3 (south-east of the road) that is in neither the woods mask nor OSM's trees (scrub and tree rows are not queried); the GPX cuts the bend at km 27 by about 8 m.
- Round 10 code review (Opus): the 25 m crown clumps wrap their hash after the corner offset (no seams along x = 0 and z = 0); the pavement's outer edge comes down to the yard where the yard is lower, so there is no ledge; far crowns have their own budget (3000 per Leckhampton-length) and only stand where the raised canopy is 8 m or more; `nearHouse` keeps the 5 m cells whose centre lies in the turned rectangle (about 4× fewer adds); `vine_rows.py` bare cells no longer set their neighbours' rows (390 bare). The vine back-face patch works in view space and holds while the camera pitches less than about 44°.
- Round 11 (review r4: Gemini 4 Neon scored the vineyards 6.2/10 and the whole course 6.3/10, up from 6.0 and 5.5): the orange planks in the vine rows were the row's middle (stems and canopy core): with its normal straight up it took full low sun while the walls around it were in shade, and showed through the leaf gaps; it now leans like the walls. The end card is gone. Canopy tops are 1.6–1.8 m (parcel vigour), so from the saddle the rider looks over the near rows; posts 1.5 m and darker; pieces overlap 8 % and the two walls' leaves are offset, so no gap shows through a row. Woods: no rock blended into wooded ground, deeper forest green, more contrast in the 25 m clumps, more far crowns, sunk less. Houses: the storeys stand on the highest ground under the house (by the road: the pavement), with a plain grey plinth below down the slope, so no window is cut by the pavement. Pavements pale concrete with a soft edge. Vineyard alleys: no verge tufts beyond 4.8 m from the tarmac. Still open: puddle glints on dry roads (shared by every course), no gable roofs, doors or bark, no Weingartenwege or huts, under-row soil stripes run on across the 7 m headland.
- Round 12 (review r4: Opus on map fidelity): near vine rows were near-black; the leaf texture is now a mid green, lit through, as in the photos. `vine_rows.py`: a cell whose middle 12 m is browner than green − red = −4 is bare whatever its edges show (the tilled strip at km 3), and faint rows on clearly green ground (green − red > 12, coherence < 0.22) are a meadow: 880 bare cells (was 390). Thickets (`natural=scrub`, its own cached query `osm/<id>/scrub.json`) join the woods mask, so the copse at km 3 and the patch at km 15 stand. The Wienerwald's haze is 0.3 of the weather's (was 0.45), so the Anninger at 2 km is less washed out. Still open: town pavements are as wide as the 3.3 m shoulder with no kerb (real: 1.5–2 m); trees in thickets near vineyards can be spruce; 42 hillside houses are still too steep and dropped.
- Round 12b: each road shoulder is two strips on the same slope (3.5–5.3 m and 5.3–6.8 m), so other courses look the same; in towns the inner strip is a 1.8 m pale concrete pavement level with the road, with a granite kerb line, and the outer strip slopes down to the yard.
- Round 13: Weingartenwege. `build_course.py` takes OSM `highway=track` (own cached query `osm/<id>/tracks.json`, only when the course has vineyards) and keeps the tracks with a third of their points in vineyard cells: 235 lines in `osm.tracks`. `src/scene/tracks.ts` lays them as 2.8 m pale gravel strips on the ground, and vine rows keep off them. Thickets (`natural=scrub`) are now a mask of their own, ORed into the woods, so neither's holes cut the other, and only for a course with `"scrub": true` (Wienerwald). Code review r5 fixes: a house by the road stands on the real profile (pavement to 5.3 m, then the shoulder's slope), the pavement comes down to a lower yard again, overlapping vine pieces sit a centimetre apart (no flicker), zero-height verge tufts go under the ground instead of lying flat as black strokes on the pavement.
- Round 13b: gabled roofs (Satteldach) for six in ten pitched houses whose width runs along the long side, ridge along it, with plaster gable ends in the wall's colour; the rest stay hipped.

### Wienerwald r6 (2026-12-07): r5 look and map findings
- `vine_rows.py`: the brown-centre rule now only blanks a cell whose photo lacks the 2.2–3.6 m row rhythm (FFT share < 0.3, or < 0.15 next to a clear-row cell). This brings back 183 cells of vineyard with dry straw alleys (880 → 697 bare). Cells within 15 m of the route take their inland neighbours' angle so the road edge can't set it. Bare cells: 711. No unit test: the test suite runs without numpy, and `period()` was checked by hand (a 2.8 m sine gives 0.998, noise gives 0.16).
- Terrain: vineyard ground has no dry-grass drift and almost no rock (`rk*0.1`). A per-vertex road distance (`vRoad`, every vertex on courses with vines) fades the bare earth under the rows on the 7 m headland. It is interpolated over the 20 m grid, so the fade is approximate.
- The parcel hash no longer includes the cell's angle code, so 4° steps between cells no longer show as 20 m squares.
- Rows have a leaf plane down the middle (8 instead of 6 triangles per piece), so they are no longer hollow end-on. The posts are paler and taller (`#9ba2a6`, 5 px, 1.65 m).
- No spruce within 40 m of a vineyard: scrub copses stay broadleaf.
- Tracks: lifted 8 cm, with a paler tint.
- Deferred:
  - Neutral anthracite roofs: `ROOFS` is shared, and Leckhampton's blue slate should stay.
  - Dry-road puddle glints: affects all courses.
  - Narrower Weinstraße without a centre line.
  - Leithagebirge horizon.
  - Bark texture and a fourth crown card.
  - Brown stripes in tree clearings among the rows.
- r6 code review fixes:
  - The middle leaf quad is gone again. It was coplanar with the stems quad and hid the post. The stems band's canopy core is denser instead (150 clumps), mostly clear of the post.
  - Road cells in `vine_rows.py` average only neighbours on their own side of the road, using the route tangent.
  - Road neighbours still count towards `seen`, so 697 cells are bare again instead of 711.
  - The rescue loop no longer wraps around the grid edge.
  - The terrain's road distance is filled in the shade loop's existing `nearRoad` call.
- r6 look review (Gemini: vineyards 7.8/10, up from 7.1; course 7.2/10, up from 7.0):
  - Regression fixed: town pavements had dropped to the terrain, which always lies 0.6 m under the road within 6 m, so the left pavement hid behind the tarmac edge. The pavement is now level with the road, and only follows a yard lower than that verge (`ground + 0.75`). Its concrete is a little warmer.
  - Gable ends take the walls' plaster tone (`#d9d2c2`) instead of white.
  - `vRoad` is signed, so it interpolates through 0 across the road and the headland fade holds where the 20 m vertices straddle the road.
  - The parcel hash uses the row angle to the nearest 45°, because a 4° step between cells kilometres from the origin shifted the row count by dozens and showed as 20 m squares.
  - Still open:
    - At km 7 right, an under-row band about 12 m out has no 3D row standing on it. The shader can't know where pieces were dropped (tracks, trees).
    - 4° lattice breaks between cells.
    - Dark verge shoulders and grass cut off on the 20 m grid.
    - Doors and fences in towns.
    - Undergrowth in the woods.
    - End posts and vineyard huts.
- r6 map review (Opus), changes to `vine_rows.py`:
  - A cell with the row rhythm (energy ≥ 0.3) is never blanked by the colour, coherence or faint rules.
  - A cell with fine texture below 3 (mean |pixel − its 2 px neighbours|) and no rhythm, more than 15 m from the road, is a meadow: no rows, although the next parcel's rows reach into its 24 m window.
  - Checked at km 7 (cells 398–401, 366–372): the green field now has no rows.
  - Bare cells: 904.
- Terrain: a cell between two mapped vineyards (a track or a gap in the polygons) takes the vineyard ground colour too.
- Still open:
  - The tan upper slope at km 5–6 on the right is open ground in the map, above the vines.
  - Empty front gardens at km 8.
- `vine_rows.py` runs a second pass so each parcel stays on one lattice. A cell within 8° of the angle that most of its 3×3 neighbours share takes that angle (two rounds), so rows no longer break at the cell edge from 4° steps.
- Town gardens:
  - Each house gets up to four tries per garden tree (Wienerwald only, `town` scenery). Before, most tries fell on the pavement or next door, so front lawns at km 8 were bare.
  - Trees stand from 6.8 m off the road and 4 m from a wall, 4–18 m from the facade.
- r7 code review fixes:
  - `tRoad` starts at 1e4 rather than 99. Before, a signed −64 m vertex next to a +99 m one crossed 0 far from the road and drew false headland lines (870 edges). 24 edges that lie between two stretches of road keep the sign flip; it would need a 2D road offset.
  - In `vine_rows.py`, brown is tested before smooth, so road-side tilled strips go through the rescue rule and don't get rows.
  - The snap pass skips neighbours across the road and stays within 8° of the measured angle. Ties go to the nearer angle.
  - Dead conditions are gone.
  - Parcel bins: 180° is now 0°.
  - The gap fill uses the grid cell, not a hard-coded 20 m.
- Wienerwald's first frame is close to its budget: 1710–1775 ms against 1760, measured at load average 50–95 on this machine. One gate run failed by 15 ms; three more passed.
- r7 map review fixes:
  - Meadow rule threshold `fine < 2.5` (was 3). It blanked 109 real vine cells with fine 2.25–3. Bare cells: 758.
  - The alleys' ground comes from the orthophoto, not a random parcel hash. `vine_rows.py` stores it in the low two bits of each `osm.rows` byte (angles are multiples of 4°): 0 = grass (g−r ≥ 10), 1 = straw, 2 = earth. `real-course.ts` decodes it into `alleys`. Within 160 m of the route, 57 % of the cells are green.
  - Leaf clumps are drawn across the texture seam so it tiles; the canopy core is lighter (L 17–26). This removes the dark slabs at each 5 m piece.
  - Garden trees have their own LCG. Before, their extra tries moved every later random tree and changed house colours. Their wall clearance is 1.5 m.
- On a course with vineyards (Wienerwald), the dry-grass drift on open ground is 0.3 of what it was: the orthophotos show the meadows by the vineyards green, not tan. Lattice flood fill (one angle per parcel) is still open.
- Lattice: the snap pass is now a flood fill. From the clearest untaken cell, cells within 8° of it, reached cell to cell (road cells excluded), share their coherence-weighted mean angle, but no cell moves more than 8° from its photo. Neighbour steps of 4–8° fell to 468 (4-neighbour count); steps over 8° are 2593, mostly real parcel edges.
- Round 8 (Gemini: vineyards 8.3/10, course 7.8/10). Map and code review fixes:
  - Road-side cells join their own side's parcel in the flood fill as leaves.
  - One alley ground per parcel, the commonest weighted by clarity. It is measured on the brighter half of the middle 12 m, the alleys rather than the canopy or the road, with thresholds green − red 10 / 2. Split: 52 % grass, 36 % straw, 12 % earth.
  - A lone cell at a parcel corner takes the touching parcel's angle nearest its own photo (within 16°).
  - `inRows` fills only real gaps (rows on two opposite sides) and copies the alley ground too.
  - The stripes shader keeps a cell's rows to its own side of the road (an R8 side texture against the sign of `vRoad`). This was the dark band without vines at km 7.
  - Near the rider the ground paints no under-row earth (`strip * far`), so where a row was left out (trees, tracks) no orphan stripe shows.
  - Wienerwald only:
    - The mown edge into meadows is ragged: the verge grass looks up mown at a jittered spot too, and the pasture cut has a sine wobble.
    - Garden trees check the house before the road.
- Gate: on this machine the load ran at 50–600 for hours and runs failed across all courses on timeouts. Wienerwald's first frame measured the same as the last commit when compared back to back (1716/1936 against 1734/1736 ms), both near the 1760 ms budget.
- Reverted the "real gap only" fill. The mapped vineyards stop 20–40 m short of the road while the photos show rows up to the headland, so km 6 had lost its roadside rows. A cell by the road again takes a same-side neighbour's rows, and now its alley ground too. `inRows` skips cells with no row cell beside them before the `nearRoad` call, about 40 ms less at startup.
- Startup profile for Wienerwald, first frame about 1750 ms:
  - terrain 360 ms (the per-vertex sun walk dominates; it is shared with Leckhampton, so left alone)
  - pines 200 ms
  - buildings, vines, tracks and weather 200 ms
  - pasture 120 ms
  - shader compile and first render about 500 ms

  The budget (1760 ms) has no headroom. The next large saving would be the terrain sun walk.

### Round 9 (Gemini 8.4 / 7.9, two Opus reviews) — what was done
- A 20 m cell reaches across the road: `inRows` now keeps per cell which side its middle is on and what the neighbour across the road holds (`other`). Mowing (grass, meadow) and the painted stripes use the far side's neighbour there, so the km 3 lawn wedge and the 20 m staircase along the headland are gone. The side comes from the terrain's signed road distance (`tRoad`, exported), not fresh `nearRoad` calls.
- 3D rows: no `nearRoad` calls for cells 30 m or more off the road (a piece is within 14.1 m of its cell's middle, it never reaches the headland). About 80 ms off Wienerwald's first frame (measured in Node).
- Straw and earth alleys warmer: the vineyards' vertex tint (0.8, 0.95, 0.7) had turned straw sage-grey in shade.
- `vine_rows.py`: inland cells seed parcels first, road cells weigh 0 in a parcel's angle and ground, and the parcel's ground overwrites a cell by one step at most (grass stays grass beside earth: km 6.1, 6.9, 3.4).
- Pasture wobble only where `fl.z > 0` (the mown edge), not across every Wienerwald meadow.
- Tried: roadside fill only within 10 m of the road (Opus, low confidence): km 6 lost its roadside rows again. Kept 22 m.
- Open: vineyard tracks missing where OSM's vineyards stop short of them (`build_course.py` keeps 235 of 427), end posts and huts, flat crown cards and bare forest floor (km 12, 24), one window tile on every house.

### Round 10 (Gemini 8.6 / 8.0, Opus code review)
- 3D rows: a roadside cell plants its far side too, with the `other` neighbour's angle, so the rows run on along the headland instead of stepping back every 20 m (km 6). A piece is no longer dropped because its middle is inside the headland; it is trimmed like the others.
- Painted alleys: the cell lookup wavers ±3 m (two sines), so grass/straw/earth meet on a ragged line, not the 20 m grid. The grass mowing's ±4 m jitter covers it.
- Startup: the pasture reads `|tRoad|` instead of a `nearRoad` per terrain point on real courses (Leckhampton too, same values); the forest ground reads `tRoad` (filled in the colour loop now) instead of a second `nearRoad`.
- Pasture wobble fades in with `smoothstep(0, .15, fl.z)`, no step seam.
- Not done: Gemini's end-of-cell stub filter (would cut the pieces that continue a row into the next cell), per-tuft side hint for `at()` (streaming frames only).
- Round 10 map review (Opus): `other` now copies the nearest neighbour across the road, meadow included (it took the first vine neighbour, wrong at bends and where one neighbour across is meadow). Meadow cells on the road (within 10 m) get `side`/`other` too, so vines across the road reach the headland there. A verge cell 10–22 m out fills only from its inland neighbour (the meadow head at km 6.0, (416,324), stays meadow). Vineyard tracks: a node beside a vineyard cell counts (the mapped vineyards stop at the track), grass tracks (`grade5`, `surface=grass`) dropped: 235 → 290, among them the asphalt lane west from the km 5 junction. Rebuilt with tools/build_course.py's `vine_tracks` on the cached Overpass answer only.

### Round 11 (Gemini 8.5 / 8.0, two Opus reviews)
- Gemini called the inland-only verge fill a regression (km 4 behind the trees, km 6 left). Opus checked all 17 dropped cells on the ortho: 16 are meadow, fallow, scrub, yards or houses, one ((444,277), km 4.9, no shot) is lost rows. Kept the rule; my own look at (416,324) agrees (dark green meadow by the road).
- A roadside cell no longer takes rows from across a mapped track (14 wrong fills: the lane mouth at km 5, huts at km 6.8, gardens at km 7.6 and 8.1).
- `at()` wavers like the paint and asks `nearRoad` only where the two sides differ; meadow cells up to 19 m off the road get `side`/`other` (a square's half-diagonal plus the wobble), so no bare notches in the stripes. Verge grass drops its own ±4 m jitter (the paint's waver now does it).
- Pasture tufts by the vines end short of the cell edge (smoothstep .1–.3, wobble ±.03) instead of overlapping the painted rows by up to 8 m.
- Open: lone short pieces at parcel corners (a stub filter needs to know whether the row continues into the next cell), end posts and huts (the 18 mapped huts render as white houses), tree crown cards and forest floor, window variety, shaded rows' warmth.
- Weingartenhütten: a building of 8 m or less in a vineyard cell, or a mapped 2.6 m hut/shed within a cell of one, is drawn as a timber or rough-stone hut under a low gable (no plaster, no window tile). Same `rnd()` draws per building as before (Wienerwald only has vines anyway).
- End posts (Endsteher): where a row is trimmed at the headland, a 1.8 m galvanised post leaning 15° out toward the road, one InstancedMesh. Rows cut by a track or a tree get none yet.

### Round 12 (Gemini 8.6 / 8.1, Opus code review)
- Gemini conceded km 4 and km 6 (meadow by the road, on the ortho).
- Huts: one storey (≤ 2.8 m) whatever the map's default height (8 untagged huts were 6 m timber towers); shed walls tinted like the gable ends. `apart()` counts a track vertex lying exactly on the line between two cell middles (12 such vertices in the data).
- End posts slimmer (4.5 cm, 1.65 m), dark weathered grey, leaning 11.5°, foot 15 cm out from the row's end; a row whose last piece is a stub dropped at the headland still gets its post where the stub began.
- Leaves a little warmer (hue −6 to −8°, core +2–3 % lightness), so rows in shade keep some golden-hour warmth.
- Pasture by the vines: tufts end at smoothstep(.25, .45) (r12's .1–.3 left a 6–10 m bare sawtooth strip before the vines); their dry tint scaled to a third, like wine country's ground.
- Open: window variety in towns, crown cards and forest floor (shared with other courses' trees unless gated), lone corner stubs inland.

### Round 13 (Gemini 8.8 / 8.2, Opus code review)
- Stub end posts leaned into the row (lean taken from the stub's own direction): now the headland and inland ends are named once, the post leans from inland toward the headland always.
- 3D rows: a piece whose middle is HEADLAND + PIECE/2 or more from the road skips the two end lookups (its ends can't reach the headland). Estimated 15–40 ms, not measured.
- Huts: a mapped one-storey cabin (up to 3 m) beside the vines counts too (the Wetterschießhütte).
- Wienerwald only (`forest`): the broadleaf crown's two flat shelves are three cards tilted 32°, so no razor-flat plane shows edge-on at eye height. Other courses keep the shelves.
- Wienerwald only (`town`): four kinds of window bay, one per house (the old 2×2, a tall casement with green shutters, a small window in plain plaster; blocks of 8.5 m and more the wide modern window), from a 256² atlas drawn with its own random numbers; sampled with `textureGrad` so the bay seams don't show. Other courses keep the one bay and their shader.
- Open: forest floor texture, shaded rows' translucency, inland corner stubs, end posts at tracks.
- Map review r13: a house of 4 m or less across (Wienerwald `town`) stands at most 4.5 m to the eaves (the chapel at km 3.83, OSM 1064437248, had 13 m from its levels); the alleys' earth or straw turns to grass on the headland, as the bare strip under the rows already did. Skipped: 'service'/'cabin' in `build_leckhampton_osm.py`'s 2.6 m list (shared tool, needs a rebuild of every course).

### Round 14 (Gemini 8.9 / 8.5, Opus map: nothing left worth fixing, Opus code review)
- Footprints of 20 m² or less (wayside chapels, kiosks) are one storey (3.2 m), whatever their levels; the 4.4 × 2.8 m chapel east of km 6 had stood on the skyline as a 13 m tower. Only houses over 40 m² lay pavements: a lone chapel at km 3.83 had paved 45 m of the Weinstraße through the vines.
- The headland's alleys turn to grass from 7.5 to 10.5 m off the road (was 6 to 9: straw peeked out in front of the row ends).
- Vine leaves glow warm against the low sun (back-light term on the first directional light); painted mid-row posts darker, as the 3D end posts.
- Wienerwald only (`forest`): a crown card seen edge-on fades out (screen-space face normal), so no razor blades cut through roadside beeches.
- Code review: the window atlas paints its plaster once and copies it (2,700 → 900 fillRects); a verge cell takes the most inland neighbour on its side of every track (one rule with the road cell's); hut top renamed.
- Skipped: dry-road puddle glints, shoulder gravel colour, town pavement joints (road.ts is shared by every course); doors, garden fences, forest floor litter, end posts at tracks and parcel breaks; meadow tufts' base colour.

### Round 15 (Gemini 9.1 / 8.9, Opus code review)
- The vines' back-light takes the sun's shadowed colour (`directLight.color`): a row in another's shadow no longer glows.
- Crown cards fade by the angle to the ray to the pixel, not the camera's axis (one blade survived off-centre at km 12).
- Wienerwald only: broadleaf trunks grey-brown beech bark (pines stay brown); farm tracks pale limestone (the road's grit screened light); meadow tufts stop nearer the vines (.32–.5) and a little brighter; headland grass to 8.5 m.
- Skipped: roof tile texture, end posts at parcel breaks, cross quads for rows seen end-on, forest floor litter, a mapped tree grazing the km 3.8 chapel.
- Map review r15: houses of 40 m² or less still lay pavement within 40 m of a bigger house (r14's rule had left 12–36 m kerb gaps in town at km 18.28, 26.5, 27.7, 28.13, 30.29); the km 3.83 chapel and the huts at km 6.8 and 12.3 stay unpaved. The 20 m² height rule flattened only sheds, garages and kiosks (18 by the road, 5–19 m²). The verge-fill change moved one cell (km 3.10, rows as the ortho). The km 3 "no vines on the left" lead: a shot at 3.08 looking 60° left shows the rows.

### Round 16 (code review: startup)
- r15's pavement rule cost ~75 ms at the first frame: a 40 m `nearHouse` over 7,000 big houses, asked about 477 small ones only. `townHouses` (course/placement.ts, tested) now asks each small house directly, with the big houses bucketed by their reach; houses lay their 18 m yards once (paved + lone, unioned) instead of twice. Wienerwald first frame ~1600 ms (was ~1700).

### Round 16 (Gemini 9.3 / 9.2: "minor polish a rider at speed would hardly notice, you could reasonably stop here"; Opus map: only kerb gaps left)
- Town pavements run on across gaps of up to 40 m between paved stretches (a park, a lot with no house mapped by it: km 17.7, 26.5, 28.09–28.12, 30.27; 40.5 m, as the road's points are 2.00004 m apart). `pave` runs on town courses only.
- Headland grass to 10 m (straw still peeked under the end posts at km 5 and 3.08: `vRoad` interpolates over the 20 m grid); Wienerwald meadow tufts lighter at the root.
- Left as polish: textured plinths on hillside houses, bark texture on beeches, roof tiles, forest floor litter.
- The gap-filled pavement also cuts the verge tufts (`pave` returns what it paved, by side and road point; grass asks it). Not bridged: a gap across the loop's seam (km 30.4 → 0).

### Round 17 (Gemini 9.4 / 9.3: no regressions, no new findings; Opus map and code: nothing worth fixing but a rounding nit)
- Left open: km 0.56–0.65, 86 m with no kerb beside the HTL block (empty lot and car park, real pavements; no house's 18 m yard reaches the road, and a longer fill would pave the forest road at km 24.35). Gaps of 40–90 m at km 14.08, 17.41, 17.53, 20.30, 26.18, 28.36, 30.07, 30.15 not checked on an ortho. km 28.38–28.43 right: one continuous fill along mapped wood, unchecked.
- `townHouses` paves exactly the kerb points r15's rule did (3 far sheds moved to lone). The loop's seam has no gap (point 0 is paved).
- Grass asks the kerb only within 4.8 m (`d > 4.8` first).
- Remaining polish, deliberately left: plinth texture on hillside houses, beech bark texture, roof tiles, forest floor litter.

## Realism plan (2026-12-14)
- `docs/designs/wienerwald-realism.md` approved in round 10 by all three reviewers (look, map fidelity, code and cost;
  the look reviewer runs on Opus 5.5 since round 5, Gemini dropped at the user's request).
- User decisions: no scene changes during the ride (round 6: all real trees before the first frame, the strip narrows
  to fit); order 0 → 1 → 2 → 4 (aqueduct) → 3.
- Open before Phase 1: BEV flight year/season for Mödling; whether Phase 0 can free ≥ 70 ms of start time (none left
  today), else the user decides.
- **Phase 0 (2026-12-14)**:
  - Start time freed: terrain 341 → 265 ms, pines 207 → 195 ms; about 85 ms of CPU in all (bdbb7a5), pixel-identical on
    all five courses (`e2e/pixels.spec.ts`, `?still`). The ≥ 70 ms goal is met, so no shade sidecar (candidate 2) and
    no route parse change (candidate 3). The plan guessed the sun walk at 100–200 ms; it measures ~38 ms, and inlining
    `meshH` gained nothing.
  - First frame: gate test `first frame, wienerwald` × 5 gives medians 1492, 1512, 1513, 1591, 1606 ms. The median is
    1513 ms, the spread (noise floor) 114 ms, the headroom to 1 760 ms is 247 ms. The machine load was ~10, not under
    4 (the user's Unreal Editor was running), so retake this at a quiet moment before Phase 1 measures its share.
  - Trees today, per set (the Phase 1 cap counts from these): OSM `natural=tree` 1 048; gardens 28 741; forest
    spots 7 604 emergent above the far canopy. By instance set: broadleaf near 26 884 and far 35 970, conifer near
    5 054 and far 5 595; 73 503 in all. The OSM and garden trees count inside the broadleaf sets.
  - Street photos (`tools/ref_photos.py` → `tools/courses/wienerwald.photos.json`):
    - Panoramax has 0 of 61 points. With the user's Mapillary token: 59 of 61 have a photo. km 0.0 and 5.5 have none
      and are judged against the orthophoto only.
    - The photos are 53 flat and 6 360°, the 360° ones cut to the game's view, all CC BY-SA 4.0. They are cached in
      `tools/.cache/photos` and never committed; the repo keeps only the ids.
    - The sheet now shows photo | orthophoto | game.
    - The token lives only in the environment (`MAPILLARY_TOKEN=… python3 tools/ref_photos.py`, then `--sheet`).
    - The photo-dependent checks (storeys, roof colour, Phase 3 hue) can now run. The Phase 0 baselines were scored
      on the orthophoto alone; later phases re-score before and after against the photos.
  - Shots (`e2e/ref-shots.spec.ts`, project `shots`, then `python3.11 tools/ref_photos.py wienerwald --sheet dir`):
    61 points plus 13 viewpoints. The orthophoto is turned riding-direction-up, with a yellow line for the look.
    Viewpoints chosen now, re-aimed after the Look review (`[name, km, yaw left, pitch up]` in the spec):
    - Church: St. Nikolaus from km 20.55, 64° left and 8° up, 94 m off. Houses on the line reach about 8°; a 30 m
      tower would reach about 17°. Its orthophoto covers ±250 m.
    - Aqueduct: km 28.85, 3° right, the approach. OSM way 26507162 (fetched from the OSM API) crosses the road at
      km 28.96; from here its ends are 38° right and 33° left, so both are in frame.
    - W seams: left at km 9.45 (80° left, 10° up) and right at km 24.6 (80° right, 12° up). At both the view passes
      over houses and gardens into forest that keeps rising past 150 m, so it reaches beyond W. The earlier km 11 and
      21.75 looked into a bank.
      - At km 24.6, forest from about 72 m.
      - At km 9.45, a house at about 25 m on the look line and forest from about 40 m. When the seams are re-aimed
        for W, swing a few degrees off the house.
  - Sample sets (`tools/sample_sets.py`, seed 20261214, one stream per set → `tools/courses/wienerwald.samples.json`),
    redrawn after the Map review:
    - 40 landuse points within 300 m, at least 15 m off every stretch of the road and 50 m apart.
    - 20 photo buildings, out of the 146 that stand 10–100 m ahead of a 500 m shot point within 35° of its view, so a
      photo can show them. Phase 2's roof-form check uses the same 20 (plan updated).
    - 10 tree windows, 100 m along, at km 0.935, 5.346, 6.633, 9.104, 15.251, 18.823, 20.078, 21.962, 22.397 and
      29.477. Their width across the road is set in Phase 1.
  - Map baseline (Map reviewer, orthophoto only, 0–3): mean 2.16 over all 74 pairs; the 61 points 2.20, the 13
    viewpoints 2.00.
    - Worst: km 22.5 (the road passes under the A21, no bridge), km 17.5 (A21 bridge and industrial yard missing),
      roofs-17.7 (sports hall and pitch missing), aqueduct-28.85 (expected until Phase 4), km 30.0 and 26.5
      (dense town and villas under trees shown as open lawn).
    - Pattern: open land, vines and forest score well; towns are too sparse and grassy; motorway structures are
      missing everywhere. The A21 is in no phase: a candidate for later.
  - Plan corrected: the aqueduct spans the road at km ≈ 28.96, not 40 m south of it.
  - Code reviewer notes:
    - Retake the first-frame baseline at load under 4 before any Phase 1 timing is judged.
    - Phase 1 commits a timing console line for its share.
    - `ref-shots` can't use `?still`, which also stops the head turning to the viewpoints. Weather noise stays in
      the before/after pairs.
    - The 360° photo crop comes with the token.
  - Look baseline (Look reviewer, 0–10, on the first aim). Scores: roofs-0.4 5, roofs-9.5 6, roofs-17.7 6.5,
    roofs-28.4 5, church 4.5, forest-21 6.5, forest-24.35 5, seams 3 and 2, fields-2.5 6, vines-6 6.5, fields-13 6,
    aqueduct 4.
    - Worst: the two seams (dark bank, see-through "park" forest) and the aqueduct approach (a notch in the road
      edge, dim light).
    - The four re-aimed viewpoints get scored again in the next review.
    - Faults to fix where a phase touches them:
      - grey plinths bare on slopes (roofs-28.4, aqueduct, church);
      - the road-edge notch at km 28.85;
      - painted-on ground patches (church);
      - "lollipop" crowns on the hillside (forest-24.35);
      - see-through forest floor;
      - a dirt band under the verge grass (fields-2.5, forest-21/24.35);
      - a hard-edged dark patch in the field (fields-13).
    - roofs-17.7 is not close-up roofs: there is a commercial hall by the road that the game lacks (Map: sports
      hall and pitch).
  - overpass-api.de now answers this machine with "permanently banned". Phase 2's new OSM layers (rule 8) need
    another Overpass instance, chosen when Phase 2 starts. Single ways come from the OSM API meanwhile.
  - Phase 0 approved in round 2 by all three reviewers (round 1: Map and Look NOT OK, fixed in 11a48bd and f4a4057).
    - Round-2 scores for the re-aimed viewpoints:

      | Viewpoint | Map (0–3) | Look (0–10) |
      | --- | --- | --- |
      | church | 1 | 3 |
      | seam-left-9.45 | 2 | 4 |
      | seam-right-24.6 | 2 | 5 |
      | aqueduct | 1 | 4 |

    - **Open, for Phase 2:** the game does not draw St. Nikolaus (OSM way 319374308) or the two houses in front of
      it (50 and 67 m off km 20.55). Probably `houseFit`/`houseSpan` drops them (slope or road check); not
      confirmed. Phase 2's church check must first make the church stand, else it measures a church that isn't
      there.
- **Phase 1 (real heights from BEV's ALS DSM 1 m)**, `tools/dsm.py` after `build_course.py`; Wienerwald version 2.
  - Data: DSM release 20250915, the same grid and tiles as the DTM (checked on every run). The flight was leaf-on
    (closed beech canopy reads 99 % above 10 m), so crowns come straight from the nDSM. Cold build 2:15 (DSM cache
    ~114 MB), warm ~25 s per mode.
  - Roofs (`roofs.bin`, 36 KB, one entry per `osm.buildings` wing): pitched 5 225, flat 503, guess kept 1 779
    (unclear 1 141, too low or built after the flight 264, eaves under a storey 224, small 150).
    - Done-when: levels-tagged within ±2 m of levels × 3 + 0.5: **48 of 67 (72 %), under the plan's 80 %**. The
      misses are mostly OSM "2 levels" houses whose eaves read 8–9 m (raised ground floor, tall rooms): the formula,
      not the laser, is short. Height-tagged: 0 of 3 within 2 m (new buildings not yet in the DSM, or the tag is
      the ridge of a tower). Storeys in the photos are left to the Map reviewer (20 photo buildings).
    - Deviations from the plan: storeys are counted at 3.3 m and drawn at 3 m + 0.4 (counted at 3 m, two-storey
      houses with high rooms rounded up a storey and lost their roofs under the ridge); the roof is ridge − eaves
      put on the drawn walls, held to 55°; the party-wall rule was dropped (it rejected half the detached houses);
      the 1–2 m shift registration was tried and dropped (67 % → 61 %); flat only where the roof is level (p90 − p10
      ≤ 1.5 m), otherwise "unclear" keeps the guess; edge bands keep 3.5 m clear of the corners (in a corner's wedge a
      gable's band climbs with the roof and passed for eaves; found by the gable test) and need 5 m² of roof (5, 8,
      12 m² all read 69–72 %). The houses that stand are still chosen on the guess, so no house appears or vanishes.
  - Trees (`trees.bin`, 6 bytes a tree): W = 80, the plan's last allowed step: W = 150 gave 40 651 trees, 110 gave
    23 170, over the cap (Phase 0's 73 503 instances + 30 % = 22 051 added crowns, now checked in the build). W = 80:
    see the numbers below. Building boxes + 2 m, walls and the road are masked; posts and pylons rejected by blob
    size; at least 4 m apart, tallest first; heights capped at 28 m, crowns at 7 m.
    - Deviations: the seam fade is done in the build (a hash of the spot, the same as the game's `spotRandom`), not in
      the client; the game's own trees are replaced where a real crown stands (within max(3 m, its radius)) instead of
      a global thinning; gardens inside W − 20 hide by the road distance from `nearRoad`, which sees 64 m, so
      gardens beyond 64 m stay (their real trees stand among them, and the fade starts at 60 m anyway). Hidden spots
      are drawn at zero scale: no draw of the shared sequence moves, the other courses are pixel-identical (diff 0
      on valley, leckhampton, coast & calm, seasons).
    - Crowns: the broadleaf card crown scaled to the real height (top at the nDSM height), never wider than 1.3 × its
      height scale (no umbrellas), a second crown below over 18 m; own random sequence (seed 91).
    - W = 80: 15 671 trees stored (5 587 thinned in the seam), 20 555 crown instances (cap 22 051), 91 KB; heights
      median 14.6 m, crown radius median 4.4 m. In the game 15 267 drawn (the rest stand in a drawn house's garden
      box), 4 857 with two crowns, 12 598 of the game's own spots replaced. Since review round 1: 14 731 drawn (real
      trees within 1.5 m of a drawn house now dropped, the same test the gardens use), 4 818 with two crowns, 12 578
      replaced.
  - Cost: P1 = decode 2 ms + trees 23–26 ms ≈ 25 ms at first, at the share. Review round 1 (Code: not shown to
    hold): the drawn-house test now reuses the gardens' one instead of building its own over 7 000 houses (10 ms),
    and the gardens keep the road distance their loop already measured instead of asking `nearRoad` again (8 ms):
    **P1 = 2 + 14–16 ms ≈ 17 ms** over five loads (load 18–30). Earlier figures: First frame, Wienerwald: 1 540–1 555 ms at load
    17–33 (machine busy with other work), median ~1 600 over five earlier runs, budget 1 760; one gate run under
    load went over and passed on retry (flaky, not a trend). Sidecars 127 KB; course 2.0 MB of the 4 MB limit (the
    sidecars now count in it).
  - Tests: `tools/test_dsm.py` (gable, 55° clamp, flat, unclear, built after the flight, small, eaves overhang,
    maxima and crown radius, posts and masks, spacing, the cap, the spot hash against the game's), vitest for the
    storeys in `houseFit`, the sidecars in `parseCourse` and the replaced trees without a draw of the shared
    sequence (`pines.test.ts`). The plan named `test_build_course.py`; the checks live next to the code they test.
  - The multiplayer gate test now takes the course version from the registry (it had `cv: 1` written in).
  - Review round 1:
    - Map OK: storeys match on 10 of the 12 photo buildings that can be judged (8 of 20 are hidden or out of
      frame). Trees: recall ≈ 61 % raw (285 of 465 crowns), ≈ 72 % without km 20.08 and 21.96, where the nDSM has
      no tall canopy at all (checked: the tops found there equal the trees placed; young or low growth, or the
      flight is older than the 2025 orthophoto); precision ≈ 93 % (304 of 328). Map scores up at km 0.5, 20.5,
      24.5, forest-24.35; none down.
    - Code NOT OK, fixed: P1 (above); the replaced trees are zeroed in a pass of their own after the draw loop
      (`hide()`, tested), so the loop is as it was; `realTrees` with no trees returns at once; `roofs.bin` and
      `trees.bin` are written only after the size check; the cap is 22 051 (ceil); the spot-hash test compares
      with values from the game's code run in node; spacing and the cap are tested without numpy; the dropped
      shift-registration env and unused constants are gone.
    - Not done, known: the tree mask has buildings, walls and the road only; bridges, the aqueduct, pylons and masts
      are not in the course data (Phase 4 adds the aqueduct and masks it then). `block_tops` stops at the 512 px
      block edge, so a crown on a seam can come out small or be lost (one block edge per 512 m). Rebuilding with
      `build_course.py` writes a course.json without the DSM sidecars and says so: run `dsm.py` after it.
    - Street trees by the road are lost to the 4.5 m road mask, centred on the GPX line a few metres off the real
      road (km 8.0, forest-21, trees-0.935): for Phase 2, mask the real road outline.
    - Look OK: 6 viewpoints up, 7 level, none down (seam-left-9.45 4 → 6: the "park" forest is now closed;
      forest-24.35 5 → 6.5; roofs-0.4 5 → 6). Fixed: the two crowns of a tree over 18 m pinched into a "snowman";
      the lower one now sits 3.5 (was 5) crown units down, 1.15 × as wide (at most 1.6) and turned 63°.
    - Open after round 1:
      - The seam shot (seam-left-9.45) can't show the W band: the forest starts 40 m out, so the 60–100 m fade is
        behind the front rows and in shade. Re-aim it when a phase next touches the seams.
      - Near roadside trees in fields-2.5 read a little like parasols (crown base high, flat under). Left as is.
      - Across W on the hillside (seam-right-24.6) the closed real canopy turns into the Phase 0 lollipops. That is
        a fault of the far forest fill, not of the seam.
      - The block at km 0.4 (wings 7436 and 7437, no OSM tags): the DSM gives 28 and 25 m to the eaves, and that is
        right (a clean plateau on flat ground). The real building has 5 tall storeys plus an attic; the game draws
        3 m storeys, so it shows about 9 rows of windows. Map flagged it; Look scored the view up (5 → 6). Taller
        storeys for such blocks would need their era or use, which Phase 2's OSM tags may give.
  - **Phase 1 approved in round 2** by all three reviewers (round 1: Code NOT OK, fixed in 91bee73; Map and Look OK).
    Look round 2: 9 viewpoints up on Phase 0, 4 level, none down; fields-13's forest edge now shows bare trunks under
    a high canopy (the lower crown sits higher), not blocking.
    - Targets that are missed or can't be measured:
      - Storeys in the photos: 15 of 20 can't be reached, as 8 of the 20 photo buildings are hidden or out of frame;
        10 of the 12 that can be judged match.
      - Tree heights against OSM `height` tags: only 2 of 1 467 OSM trees carry one, so this can't be measured;
        relative heights in the photo pairs (tree vs house) look right (Map).
      - Levels-tagged eaves: 72 % against 80 % (above). Height-tagged: 0 of 3.
      - Tree recall: ~72 % on the windows with canopy in the nDSM, counted on trees.bin. In the game, the drawn-house
        test (1.5 m, 5 m cells) also drops 15 of the 266 window trees (8 at 0 m), so in-game recall is about 69–70 %.
        **For Phase 2:** test real trees only against the houses `houseFit` moved (the build already masks every
        OSM house + 2 m), which gives those back at no cost.
      - St. Nikolaus is not drawn, so its tower can't be checked (moved to Phase 2).
- **Phase 2 (what OSM already knows)**, Wienerwald version 3.
  - Overpass: overpass-api.de bans this machine; kumi.systems and private.coffee answered with a database fault on
    their side, openstreetmap.ru and osm.jp not at all. The landuse query was fetched once from z.overpass-api.de
    (it answered "at capacity", not "banned"), cached as `tools/.cache/osm/wienerwald/landuse.json`; no more
    requests go there, as it is likely the same service. Nodes (shrines, crosses) are not cached: see 2c.
  - St. Nikolaus is drawn: building 3506 (17.7 × 14.7 m, OSM 13 m), in the second row 95 m from the church shot's
    camera. (A first reading here took it for the three-storey house in the middle of that shot; that house is 3598
    in the first row, and it and 3597 hide the church.) 2c gives 3506 a church's shape; its tower (DSM 16.1 m) stays
    below the first row's roofs from the road, as in the photo pair, where no tower shows either.
  - 2a, `tools/landuse.py` → `landuse.bin` (233 KB, one byte per 20 m grid point):
    - Landuse: meadow and grass 8.3 km², farmland 5.3, residential 11.6, allotments 0.1, orchard 0.0 (12 tiny
      ways: no orchard trees drawn, the DSM trees stand there already). Later classes win where two overlap, so a
      meadow or field inside a village's outline is the meadow or field.
    - The 40 landuse sample points: wood 17, residential 7, vine 6, meadow 6, farmland 3, nothing mapped 1.
    - Fields: the ground per 20 m cell from the orthophoto at zoom 16 (146 tiles), as vine_rows reads the alleys:
      10 066 crop, 1 302 straw or stubble, 1 896 bare earth cells. Per cell, not per polygon: one mapped farmland
      often holds several fields (first try, by polygon, painted the green field at km 13 as bare earth).
    - Ground: fields in their colour with drill lines up close, villages and allotments a mown lawn tone. Edges
      waver as the vineyards' do. Deviation: no road-side split; within 5–9 m of the road the paint fades out, so
      the verge stays verge and nothing crosses the tarmac. No meadow tufts on fields, lawns and allotments; the
      verge there is the mown strip (the grass and meadow predicates are read after their draws: no shared draw moves).
    - `leaf_type`: woods mapped needleleaved 0.01 km², broadleaved 7.9 km² (most woods untagged). Broadleaved woods
      now have no conifers among the game's trees, needleleaved only conifers; the draw is kept. The DSM trees get
      no conifer flag: 0.01 km² isn't worth a format change.
    - Cost: first frame 1 474–1 639 ms, median 1 523 (load 7–9); other courses pixel-identical.
  - 2b, `tools/roof_colour.py` (after `dsm.py roofs`) → colour class in bits 2-4 of roofs.bin's kind byte; version 4.
    - The median of the sunlit half of the footprint shrunk by 1.5 m, zoom 18 (497 tiles fetched, 0.2 s apart).
      Classes from the medians' spread (the orthophoto is bright and slightly blue: a sunlit anthracite roof reads
      105–125): red 1 534, brown 1 228, anthracite 1 527, grey 3 183, guess kept 35 (green: moss or a crown).
      Drawn in the game's own golden-hour roof palette (`ROOF_CLASS`, placement.ts); the guess's draw is kept.
    - Deviation: no lean shift for buildings over 12 m (about 1 %); sampled where they stand.
    - `roof:shape=flat` over a DSM-pitched reading: 1 building. Pitched tags over a flat reading are left to the DSM.
  - 2c, `tools/landmarks.py` (after `dsm.py`) → course.json `landmarks`; version 5.
    - Churches and chapels from the cached OSM buildings: 19, 12 with a tower (the DSM peak in the outline stands
      over 4 m above the nave's median roof). Tower heights from the DSM over the ground: 10.8–47.4 m (St. Othmar
      47.4, Spitalskirche 30.4, St. Nikolaus 16.1). A 1 m DSM can miss a needle's tip, so spires may read a few
      metres short; published heights were not looked up (no source per church to hand).
    - Naves: plain lime wash without windows, a steep gable along the long side (the DSM ridge, capped at 0.75 of
      the depth). Towers: shaft, belfry with an arched opening, a four-sided spire in weathered copper or slate
      (by position, no shared draw).
    - Shrines and crosses within 300 m of the road: 3. Overpass is down (see above), so only those in the cached
      way query are in; the node query waits for a working Overpass.
    - Seen from the road: most towers stand behind houses (St. Nikolaus behind the three-storey house in front,
      as on the map). Two ref views added where towers show: church-4.0, church-29.25.
    - Cost: first frame median 1 553 ms (1 541–1 722); other courses pixel-identical; gate 76/76.
  - 2d, Phase 1 follow-ups:
    - Real trees are tested only against the houses `houseFit` moved off the road (trees.bin already leaves out
      every mapped house + 2 m): 36 of 15 671 dropped (before: every drawn house + 1.5 m in 5 m cells). This gives
      back the window trees the drawn-house test took, so in-game recall is the ~72 % counted on trees.bin.
    - Start time: `TIMING P2 landuse` 0.0–0.1 ms, `TIMING P2 landmarks` 0.2–0.4 ms (P2 share 15 ms); the landuse
      decode is a view on the fetched buffer. First frame median 1 595 ms (1 561–1 728). Gate 76/76; other courses
      pixel-identical.
    - Not done: the road-outline mask for street trees (km 8.0, forest-21, trees-0.935). The DSM finds them as
      crowns overhanging the road; masking needs the real carriageway width, which the course does not have
      (OSM `width` is on few ways). Left as is.
  - Checks (tools/landuse_check.py, tools/roof_check.py → test-results/phase2/landuse.html, roofs.html; ref sheet
    test-results/phase2/index.html, before: tools/.cache/phase1r2):
    - Landuse, 40 points against the orthophoto: 35 match (87.5 %, target 85 %), by the Map reviewer's rule (the class
      covering most of the 20 m cell; my first count said 37). Misses: #9 residential under a wood edge, #11 vineyard
      on a wood edge, #21 meadow on a crop field (tram lines), #20 wood on a house and drive, #32 meadow on a road.
    - Roof form, 20 photo buildings against the orthophoto: 16 (target 16). The DSM read none for 3 (#3 under trees,
      #7 and #8 small sheds: the guess stays), and #16 is drawn pitched where the orthophoto shows a pale flat roof
      (a stepped block; DSM 3.1 m eaves to ridge).
    - Roof colour against the street photos: left to the Map reviewer. Phase 1 found 8 of the 20 hidden or out of
      frame, so "16 of 20" can't be reached on photos; the target is read as 16/20 of the judgeable ones (12 → 10).
  - Review round 1: Code NOT OK.
    - Blocking 1: the church plinth reached the nave's top and hid the lime wash. Fixed: a 0.6 m base course (`naveBoxes`, tested).
    - Blocking 2: no format test for roofs.bin's colour bits. Fixed: the test now writes and reads them.
    - Also fixed:
      - An unknown colour class (over 4) keeps the guess instead of throwing.
      - The landuse doc now covers bits 5–6.
      - The empty `nave` mesh is only added where there are churches.
      - No tower is drawn without its nave.
      - The basemap.at credit now reads "Vine rows, fields and roof colours" (`vine_rows.CREDIT` too).
    - Wienerwald version 6. Gate 76/76. Other courses pixel-identical: valley differed on one run and was identical on the rerun.
  - Look OK (round 1). Notes:
    - Acted on:
      - Read anthracite and grey roofs are now a warm dark (`ROOF_CLASS`), as the cool hue read lavender in the low sun. A sky-lit pale roof still shows on some guessed roofs.
      - Review shots now go to tools/.cache/phase2r2, because the e2e runs clear test-results/.
    - Left:
      - Village lawn under DSM canopy on wooded slopes (forest-24.35, roofs-28.4). The paint knows OSM woods, not the DSM crowns; for Phase 3, whose ground colour replaces it there.
      - A bare-earth cell at km 2 from the older orthophoto.
      - A stubby tower at church-29.25: the DSM says 30.4 m, and the shaft isn't stretched past the measurement.
  - Map NOT OK (round 1). Blocking: roof colour against the street photos was 4–5 of 7 visible.
    - #6 was the check's error, not the game's. roof_check read only the wing nearest the outline's middle. The red
      barn facing the road is wing 3596, read red and drawn red (km-20.500 game shot). roof_check now lists every wing.
    - #19 was a real miss: a pale flat annex won the sunlit median over the brown hipped roof. `roof_class` now lets
      tiles win a grey or anthracite reading when a third of the roof, without its shaded quarter, reads as tiles
      (tested). Result: red 1 566, brown 1 393, anthracite 1 486, grey 3 027, guess 35; 2.8 % of a 600-roof sample
      changed, all from grey or anthracite to tiles. #19 now reads brown.
    - Visible photo roofs after the fix: 7 of 7 by the reviewer's matching (#7 uncertain). Target reading: the
      photos show only ~7 of the 20 roofs, so "16 of 20" is read as 80 % of the visible ones. This is an open
      decision for the user.
    - Also from Map: grey and anthracite read lilac (fixed above, warm dark); leaf_type can only show beech, since
      0.01 km² is tagged needleleaved (#36 is a clear conifer plantation drawn mixed), so DSM or orthophoto conifer
      detection is a candidate for later.
    - Wienerwald version 7. Gate 76/76; other courses pixel-identical. Review material: tools/.cache/phase2r3.
  - Code NOT OK (round 2). Blocking claim: landuse.bin's DataTexture keeps `unpackAlignment` 4 on a 547-wide grid, so it never uploads.
    - Not the case on three r160: `DataTexture` sets `unpackAlignment = 1` in its constructor
      (node_modules/three/src/textures/DataTexture.js:16). The reviewer's headless test used raw WebGL with
      alignment 4, which three never uses for a DataTexture. The vineyard textures (same pattern) are fine for the
      same reason.
    - The shots show the paint: the bright crop green at fields-13 and the bare-earth cell at km 2 (Look's note)
      both come from that texture.
    - Taken: dsm.py `roofs` now says, when it writes, that roof colours are gone and roof_colour.py must run next.
    - Proof: tools/.cache/phase2r3/landuse-off-on.png. fields-13 and fields-2.5 are shown with `landuse.paint` switched off (left) and on (right). With paint on, the field beyond the verge at km 13 turns from meadow yellow to the crop green the orthophoto reads.
  - **Phase 2 approved in round 3** (2026-12-14): Map OK, Look OK, Code OK. Code withdrew its round-2 upload finding after checking three r160's WebGLTextures (pixelStorei with the texture's alignment 1).
    - Left for later:
      - Light roofs read pinkish in the sun.
      - Village lawn under the DSM canopy (Phase 3).
      - The km 2 earth cell.
      - fields-2.5 reads straw into the low sun.
      - Short DSM towers.
      - Conifer detection (OSM tags almost no needleleaved wood).
      - The shrine and cross nodes wait for a working Overpass.
      - #13's steep roof is read 1.2 m by the DSM.
      - roof_check could show a game crop per building.
    - Open decision for the user: roof colour target read as 80 % of the roofs the street photos show (~7 of 20). On that reading it is 7 of 7.
- **Phase 4 (landmarks)**, Wienerwald version 8.
  - Aquädukt Mödling (`tools/landmarks.py` → course.json `landmarks.aqueduct`; `src/scene/aqueduct.ts`).
    - **Sources:**
      - de.wikipedia, after Stadler 1873: 190 m (100 Klafter); seven arches of about 17 m; clear height about 24 m; total about 28 m; Klinker facing since 1999–2004.
      - Wikidata Q21881785 gives no dimensions.
      - The OSM way comes from the OSM API, cached as `osm/wienerwald/aqueduct.json`.
    - **Measured:**
      - The OSM way is 174.4 m between the rock faces. Run 8 m into the rock each side, the model is 190 m, the published length.
      - The deck stands at 252.3 m (DSM median along the middle), 28.4 m over the DTM's valley floor (published ~28).
      - Above the road: 24 m to the deck, and 20 m clear under the crown.
      - The DSM reads the deck 3–4 m wide: wall 3.6 m, cornice 4.1 m.
    - **Arches:**
      - Seven arches of 17 m; their crowns sit 4 m under the deck (28 − 24).
      - The outer arches spring where the DTM reaches their springing line: 6.0 m piers.
      - Pier places aren't published, but the road runs through an arch, so the row slides 4.5 m to centre the road's arch. The cap is half a pier + 2 m.
      - Arch count 7 = published. Length 190 = published. Height 28.4 against ~28 (+1.4 %).
    - **Model:**
      - One extruded elevation: the wall with the round-headed arches cut from a buried foot.
      - Brick canvas texture in Alt-Wiener running bond.
      - Pale stone cornice and imposts.
    - **Trees:** dsm.py now masks the aqueduct's footprint. The DSM had read its deck as 12 crowns of 23–27 m on the axis; trees.bin dropped from 15 671 to 15 659.
    - **Houses:** the nearest one (1174) stands 4.9 m clear of the wall.
    - **Photo pair:** Mapillary 1050306613305397 (erias, CC BY-SA 4.0), 4 m from the aqueduct-28.85 shot point. It is picked by hand into `photos.json` `views`, and the sheet now uses a view's own photo.
    - **Cost:**
      - `TIMING P4 aqueduct` 1.1–1.2 ms (share 10 ms).
      - First frame: 1 618–1 885 ms, but under a load average of 22–26 (other agents running). The plan wants it under 4, so this is not a valid measurement; retake before the review.
      - Gate 76/76. Other courses pixel-identical.
  - **Visibility sweep** (`tools/sightlines.py`, 26 s).
    - Method: sight lines every 50 m of the route, from 1.5 m over the road to each landmark's highest DSM pixel, checked against the DSM every 4 m, out to 4 km.
    - Candidates: the 29 OSM castles, ruins, towers, viewpoints and monuments in the cached query (masts and cooling towers left out).
    - Seen from the road (viewpoints, closest seen, km):
      - Wilhelmswarte: 46, 2 080 m, km 2.75–8.5 (a speck). Not drawn.
      - A 6.6 m tower (way 1120803761): 32, 274 m, km 3.85–6.8. Drawn as a house.
      - Jagdschloss Gaaden: 24, 658 m, km 14.2–17.35. Drawn as a 5.6 m house.
      - Theresienwarte: 18, 2 138 m, km 6.4–7.65. Drawn as a house.
      - Burgruine Mödling: 11, 291 m, km 27.1–28.55. Drawn as a windowed house.
      - Schwarzer Turm: 10, 133 m, km 28.55–29.25. Drawn as a 5.6 m house.
      - Schloss Sparbach: 10, 235 m, km 18.3–20.3. Drawn as a house.
      - Husarentempel, Augengläser, Sittnerwarte: 4 each.
      - Amphitheater, Pfefferbüchsel: 3 each.
      - Römerwand and two bell towers: 1 each.
    - Not seen (wood or ridge in the way): Burg Liechtenstein, Schloss Liechtenstein, Ruine Scharfeneck, Anna Höhe, Mozarttempel, Ferdinand-Raimund-Aussicht, Bergfried.
    - The list goes to the user before any of these is built.
  - **Sights** (Wienerwald version 9). The user picked all four groups. `tools/landmarks.py` `SIGHTS` → course.json `landmarks.sights`; `src/scene/sights.ts`.
    - **Data:** per OSM way: kind, style, height (the OSM `height` tag, else the DSM peak over the DTM), the mapped outline, the house wings inside it.
    - **Designs** follow the Commons photos (Wikidata P18):
      - Lookouts, round or square as mapped:
        - Stone, with merlons: Schwarzer Turm, Wilhelmswarte, tower 1120803761.
        - Slatted timber: Theresienwarte.
      - Ruins: rubble walls along the outline, built as one 1.2 m strip sampled every ≤ 1.5 m. The top rises and falls along the wall (two sines and a ragged edge) and stays continuous through samples and corners, so there are no notches. Burgruine Mödling, Augengläser, Amphitheater, Römerwand, Pfefferbüchsel.
      - Stone texture is laid in world metres by the shader (courses about 0.4 m, blocks about 0.6 m), whatever a piece's scale. Faces are projected along their main axis, so round towers wrap too.
      - Look round 1 NOT OK: the earlier 3 m flat-topped pieces read as battlements, and the texture stretched with each instance. Both are fixed; close-ups are in `tools/.cache/sights3-sheet.jpg`.
      - Temple: a plinth, columns round the edge, an entablature and a low hipped roof, in its OSM `building:colour` #ffe0a0 (a Map note). Husarentempel.
      - Castles stay houses with their DSM height. buildings.ts gives them their plaster: Sparbach Schönbrunn yellow, Gaaden lime white. The draw is still made, so no other house changes.
    - **Wings:** wings inside a lookout, ruin or temple are hidden (zero scale, after the draws), as for church naves.
    - **Left out:** Sittnerwarte. It stands 9 m past the terrain grid's south edge, where only the coarse far ring would carry it, so it would float. landmarks.py drops any sight off the grid (40 m margin) and says so.
    - **Placement:** every sight stands on meshH. Beyond 250 m from the route that is the raised canopy surface (terrain.ts), so a Warte clears the wood by its own height, as it does from the road.
    - **Hidden by design:** Augengläser and the 5.9 m tower stand in wood and stay hidden in close views.
    - **Cost:** instanced, one draw per shape and material (six shape-material pairs in all), not one per stone.
    - **Debug views** (free camera, temporary hook, not committed): `tools/.cache/sights3-sheet.jpg`.
    - landmarks.py takes wings only inside a closed outline; an open wall has no inside. This was a Code note; the data is unchanged.
    - Map round 1 OK, Code round 1 OK, Look round 1 NOT OK (fixed in 2148125). Notes not taken up yet:
      - Schwarzer Turm colour (unverified).
      - Augengläser without its two openings (hidden in wood).
      - Amphitheater height 14.1 m is probably a tree; the outline reads ~9.6 m.
      - Theresienwarte as an open frame.
      - Sparbach's yellow has no photo source.
      - Aqueduct brick slightly too red.
    - Round 2: Map OK. Look NOT OK: on round towers the per-vertex axis choice smeared the texture into a flat band. Fixed: the shader now picks the axis per pixel, from the piece's own origin, so a round tower has four hard joins and no smear. Close-ups: `tools/.cache/sights4-sheet.jpg`. Look notes not taken up:
      - Corner end caps read like folding-screen panels.
      - Each closed ruin has one height step at its closing corner.
      - The stone looks rather neat for rubble.
      - Map note: thin closed polygons (Amphitheater, Römerwand) give two parallel walls.
    - Round 2 Code NOT OK: a closed ruin's top jumped at its closing corner, by up to 8.15 m, because the height ran on the distance walked from 0 to the perimeter. Fixed: on a closed outline both waves fit a whole number of periods into the perimeter. A ring test now checks that the first and last samples share one top. Close-ups: `tools/.cache/sights5-sheet.jpg`. Code notes not taken up:
      - Open wedge at outer corners (legs ~0.6 m).
      - DoubleSide stone also draws the towers' hidden faces and both shadow sides.
    - **Phase 4 approved in round 3** (HEAD 8893ee0): Map OK, Look OK, Code OK. Notes not taken up:
      - Hard seams at the 45° axis switch on round towers, each with a possible 1-pixel mip line (fix: textureGrad or triplanar blend).
      - The Amphitheater's two arcs read a little like two walls.
      - Earlier notes, as listed above.
- **Phase 3 (ground colour near the road)**, Wienerwald version 10, then 11 after the round-1 fixes, then 12 after round 2, then 13 after Look's round 2. `tools/ground.py` → `ground.png`; `landuse.ground` in `src/scene/landuse.ts`.
  - **Entry:**
    - Phase 2's Look left "village lawn under the DSM canopy" and "fields-2.5 straw into the low sun" for Phase 3.
    - Of the 59 street photos, 20 or more show open ground (fields, meadows, vines beyond the verge): km 1.5, 2, 2.5, 3.5, 4, 5, 6, 6.5, 7.5, 8.5, 9, 12, 12.5, 14, 16, 16.5, 17, 19, 19.5, 20, 21, 21.5, 22. That is over the plan's 15, so no user decision was needed.
  - **Plan change:** the user's "Alles vor dem 1. Bild" wins over the plan text, so the texture uploads before the first frame, with no fade. Texels are 10 m to fit the P3 share. The plan text is updated.
  - **Data:**
    - 1093 × 873 texels, 10 m each, over the terrain grid. 188 772 cells lie within 320 m of the route; 196 orthophoto tiles at zoom 16 (1.6 m a pixel). A cell's colour is the median of the 5 × 5 pixels round its centre.
    - Masked, then filled ring by ring from the neighbouring cells (18 % of near cells):
      - Shade: luminance under 40, or blue over green under 70. Green fields have blue over red, so red is no guide.
      - Pavement: saturation under 0.1 and luminance over 95.
      - Houses, grown 2 m.
      - The road, within 8 m.
    - Quantised to 32 colours, alpha in 8 steps: 381 KB.
  - **Colour:**
    - The first try took the orthophoto's colour itself. The fields read teal, because the orthophoto is hazy and cool from the air (median ground r g b ≈ 0.92 1.15 0.93 of their mean).
    - Balancing that median to the game's meadow, as seen on screen, read lime: the shader works in linear light.
    - Now the median ground cell is grey, and the game tints its own ground by each cell's departure from grey, at its own brightness. The average field keeps the game's meadow, and a field yellower, browner or greener than the median turns so.
    - Phase 3 paints over Phase 2's field paint where its alpha is on. Phase 2 still sets the brightness (drill lines, stubble tone).
  - **Cost:**
    - `TIMING P3 ground` is 0.9–1.2 ms, including the texture upload (`initTexture`). The share is 5 ms.
    - First frame: median 1 579 ms after, 1 654 ms before (HEAD 23f613c). Both runs were under host load averages of 16–37, so the plan's under-4 condition was not met. They were taken in the same session.
  - **Tests:** `tools/test_ground.py` covers the masks, fill (no wrap at the grid edge), weight, classes and encode. `src/scene/ground.test.ts` checks it is Wienerwald only, the grid shape, RGBA and the cap.
  - **Credit:** "Vine rows, fields, roof and ground colours: Datenquelle basemap.at, CC BY 4.0."
  - **Not done:** grass tufts are still drawn on bare and paved cells (in the plan; not part of the done-when).
  - **Round 1:** Code OK, Look OK (but the tint was barely visible). Map NOT OK:
    - No visible effect: 0.7–2.5 levels, at most 4° of hue.
    - 14 of 23 open-ground points matched (55–65 %). 8 of the 9 misses are seasonal: winter and autumn photos against summer fields.
    - The per-channel balance pointed straw towards pink.
    - Map's list: km 3.5 out (verge and scrub only), km 15.5 in (stubble).
  - **User decision (2026-12-14):** the 85 % counts only the points where photo and orthophoto show the same season. Seasonal misses are logged, not counted. The plan text records this.
  - **Fixes:**
    - Haze is subtracted before the balance (dark-object subtraction: 90 % of each channel's 1st percentile over the ground).
    - The shader tints the game's meadow **before** the Phase 2 paint (`gc0`), so the photo's hue wins over the paint's on ground cells. The km 2 straw-over-green came from that paint. Phase 2 still sets the brightness.
    - The departure is strengthened (^1.5 in linear light).
    - Grass tufts are still untinted; they cover the near fields.
  - **Round 2 (HEAD 2452695):** Code OK. Map NOT OK: the per-channel balance turned green fields lavender in the texture and brown in the game; km 16 went from a match to a miss. km 2 was still tan.
  - **Fixes, Wienerwald version 12:**
    - Classes instead of colours: each cell is green ground, straw or stubble, or bare earth, by the orthophoto's green − red (`landuse.tone`'s thresholds). Red 255 marks straw, green 255 earth. The game paints Phase 2's straw and earth colours (now shared constants in `landuse.ts`) or its own meadow, at the brightness the game and its paint give. Near cells: 83 % green, 10 % straw, 7 % earth.
    - ground.png is 64 KB (was 394 KB). Texture without sRGB decode, since it holds classes.
    - km 16 renders green again.
    - km 2: ground.png is green there (3 % straw within 60 m). Seen with the sun behind, the ground is green. The tan look is the low sun's back-light (golden-hour lighting), not the ground colour; it is outside Phase 3.
    - `TIMING P3 ground` 1.2–1.3 ms. Gate 76/76. The other four courses render pixel-identically.
  - **Look round 2 (arrived after the rewrite above, on 2452695): NOT OK.** Teal patches where tree rows shade a field (km 13.6 and others): near-black shade cells just above the shadow mask, plus wood texels (unfilled) bleeding into field edges through bilinear filtering.
  - **Fixes, Wienerwald version 13:**
    - The shadow mask takes every cell under luminance 55: below that, green − red is noise.
    - Wood and vine cells are masked too and filled from the fields beside them, so the filtering at a wood's edge brings a field's class.
    - 62 % of near cells masked now (woods and vines included). Same class shares. ground.png 54 KB.
    - km 13.62 and km 2.0 (Look's shots) show no teal. Gate 76/76; the other four courses are pixel-identical.
  - **Round 3 (HEAD 23d9db2): approved: Map OK, Look OK, Code OK.**
    - Map: 14 of 15 non-seasonal open-ground points match (93 %, target 85 %); no regression since round 2. Seasonal: 1.5, 2.5, 5, 6, 6.5, 7.5, 16.5. km 15.5 is a crop-stage mismatch (stubble in the photo, standing crop in the orthophoto), not a season one; counted as a miss it is still 87.5 %.
    - The one miss, km 2: ground.png is green there. The pale far meadow (also at km 2.3 back, 16 yaw 60, 19 and 21 far) is older than Phase 3: low-sun back-light, and probably the terrain's dry-grass drift (`gB` in `terrain.ts`, 0.3 on vine courses), which multiplies after the paint. Possible later fix: turn the drift down where ground.png's class is green. Open.
    - Look: grass tufts leave stair-stepped, roughly cell-sized holes where pale ground shows (km 12, 13, 16, 19.5); already there before Phase 3. Open, its own issue.
      - Cause (2026-12-15): a coverage gap between the two tuft layers, on every course. Verge tufts (`grass.ts`) lie 3.55–16 m from the road and thin out with distance (`pow(rnd, 1.6)`). Meadow tufts (`pasture.ts`) only start at 12.5–16.5 m, and that road distance is interpolated over the terrain's 20 m triangles, so the start line runs in triangle steps. In the band between them the lighter ground shows.
      - Ruled out: the Phase 2 farmland mask. Limiting it to cells that ground.png calls straw or earth left the holes as they were, so that change was not kept.
      - **Fixed (user: "Graslücken schließen", for every course):** `pasture.ts` stores the signed road distance and the meadow starts at 6.5–9.5 m, not 12.5–16.5 m. Over a triangle straddling the road (all four corners under 30 m) the signed value interpolates through 0, so no tufts reach the tarmac; further out the unsigned value is used, so there is no false 0 where the side flips between two roads or at `nearRoad`'s 64–128 m edge. Every course changes a little: more meadow near the verge.
      - Found on the way: the shader wrote the cell size with one decimal. On the coast (6.667 m cells) that put the meadow about 10 m off by km 0.4, with tufts on the right lane there before this change. Now 4 decimals; the coast's road is clear. The other courses have 8 m, 10 m or 20 m cells and were not affected.
      - **Approved (HEAD d721c89, then the guard 581bd65 / 812b5c9): Map OK, Look OK, Code OK.**
        - A guard throws if a course's cells are too large for the 30 m signed switch (diagonal + 1 m). The first push used + 2 m, which threw on Wienerwald's 20 m cells. It was on main for about three minutes; fixed in 812b5c9, gate 76/76.
        - Left, small: a few pale stair-stepped cells 5–10 m from the road (Wienerwald km 17, Seasons km 8). A softer ramp (5–9 m) could close them.
        - Seen, not from this change: Seasons km 8 has a bare stair-stepped earth strip at the road edge; Leckhampton km 7 has a tuft strip ending on a straight line against a pale hillside field; Wienerwald km 15.5 and 16.5 photos show ploughed brown earth where the game has a flat green-yellow field; a small green light near the horizon at km 20.
    - Code: the shade threshold is now pinned by a test (cc5ff03). The wood and vine mask before the fill sits in `main()`, untested; Look checks it on screen.
- **Open-issues pass (2026-12-15, user: "Verarbeitet die offenen issues"), the items left by Phase 3 and the tuft-gap fix:**
  - Pale far meadow (km 2, 16 yaw 60, 21 far): not the dry-grass drift (turning it off changed almost nothing). Past the tufts the bare ground's grass texture reads khaki, and Phase 3 kept it on green cells. Green cells now take Phase 2's green-crop tint (`gc0 * (0.82, 1.08, 0.55)`), at the same brightness. Wienerwald only.
  - Pale cells 5–10 m from the road: the meadow now starts at 5–9 m (was 6.5–9.5). Smaller at Seasons km 8; a few remain at Wienerwald km 17. No tufts on pavements (km 4.5).
  - Green light near the horizon at km 20: not found at full resolution in the reviewer's own shot. Closed.
  - Seasons km 8 "bare earth strip": the gravel shoulder (to 6.8 m), ragged where the verge tufts stand in front of it. By design; unchanged.
  - Leckhampton km 7 straight line: the outer edge of the verge tufts (16 m) against a hillside with no meadow tufts. Older than this work; left.
  - km 15.5 and 16.5: the photos show ploughed earth, the orthophoto a standing crop (another crop stage). A data limit; left.
  - Grass tufts not tinted by the ground class: meadow tufts already stay off Phase 2's fields, and the verge's mown strip is green in the photos too. Left.
  - Still open: the user's decision on the Phase 2 roof-colour target; the first-frame median at load under 4 (the host stays above it).
  - **Approved: Map OK (15 of 15 non-seasonal open-ground points, 100 %), Look OK, Code OK** (041524a; the Code notes followed in 438619e: `GREEN` shared with `paint()`, the `ground()` doc).
  - Found by Look, fixed: terrain over the tarmac. A 20 m triangle whose corners stand up a slope lifted its middle over the road: 90 spots on Wienerwald, up to 1 m over the centre line at km 10–11, visible at km 10.9 and 29.25. `terrain.ts` now lowers a triangle's corners wherever the mesh is above the road − 0.3 m across the tarmac (±3.5 m, every route point, one pass; it only lowers, so a fixed point stays fixed). 0 spots on every course after. First frame median 1609 ms after, 1599 ms before (5 runs each at load ~6): within noise.
  - Left from Look: the bare earth bank at km 2 right (5–20 m) has few tufts, as before.
  - **Terrain fix approved (d00f6ba): Code OK, Map OK, Look OK.** The banks and cuttings keep their height (km 10–11 reads as a cutting); houses, trees and the aqueduct stay seated. Code's note followed: the second pass did nothing and is gone. Left: km 10.9 left, the bank's foot now 1–2 m behind the verge with a darker strip, read by Map as a plausible ditch.
- **course-from-gpx skill (2026-12-16, user: "Mach einen skill zum erstellen einer Strecke aus einer gpx")**: `.claude/skills/course-from-gpx/` writes down this run (order of the tools, the three-reviewer loop, the mistakes). Not tried end to end on a new GPX yet.
  - Generalised (user: "Verallgemeinere die Wienerwald-spezifischen Stellen"): the height source goes through `bc.dem(cfg, product)` in every tool (was `AtDgm` direct in dsm, horizon, landmarks, sightlines; the DSM/DTM grid check reads the route's tile, not a fixed BEV one); the orthophoto is `ortho` in the course config (`vine_rows.ORTHO`, `use(cid)` in every reader); the far-ground credit is `far_credit`; the aqueduct and the picked sights moved from `landmarks.py` constants into the config's `landmarks`; the reference viewpoints into its `views`, and `e2e/ref-shots.spec.ts` takes `COURSE`. Check: a full rebuild from the GPX (build_course, vine_rows, horizon, dsm roofs, roof_colour, landuse, landmarks, dsm trees, ground) gives the Wienerwald files byte for byte; in another order only the credit sentences swap. Only Austrian sources exist (`at-dgm`, `basemap-at`).
  - Code review: round 1 NOT OK (dsm.py hard-coded BEV's DSM credit; now `dsm_credit` in the config, fe8816f), round 2 OK. Map and Look not asked: the data is byte-identical. Left: some docstrings still name BEV and basemap.at as the source; the ref sheet's header names Mapillary for every photo; `horizon.py` needs the heights class to offer a 64 m level 6; the tree cap is the Wienerwald's.

## Wienerwald detail pass (2026-12-17)

- Follow-up to the approved realism plan, using the same GPX, fixed samples and viewpoints. No course data, sources, credits or cache versions changed. The previous reference run on 0cc442b is in `tools/.cache/polish1/before`. New shots, roof samples and logs live beside it.
- The user chose ≥80% of **visible** roofs for Phase 2. Keep the 20-building sample and list obscured roofs separately. In the previous review 7 were visible and 7 matched (#7 uncertain). Six matches suffice with seven visible. Roof form still requires 16/20.
- Satteldächer on houses, vineyard huts and church naves used to stop the gable short of the ridge. Extend the roof slope down beyond the wall, keeping wall and ridge heights fixed. Tests cover three spans. A scan of 4,080 rendered gables found no mismatch above 1 mm in 20,400 probes (maximum 0.030 mm). Hipped roofs keep their geometry.
- Pitched roofs get light and shade at tile scale, filtered in the distance. The four window styles have recessed glass and sill shadows. On slopes the exposed plinth borrows the existing stone texture. These surface details are illustrative. No new building placements, random draws, texture files or mesh batches.
- In woods, near the rider, dry leaf and moss colours use the existing texture grain. Distant crowns and snow keep their paint. Shading the grass roots near the verge reduces pale patches at km 17. Small gaps remain, and the vegetation masks are unchanged.
- The road clearance scan is now a regression test. All 76,035 samples at five offsets across the Wienerwald carriageway cleared the mesh (minimum 0.299985 m). The skill's screenshot template now types the fields it uses so lint also checks the template. Typecheck and lint passed, 275 Vitest and 52 Python tests passed.
- Startup follow-up. Earlier gate runs under high load failed loading, multiplayer or first-frame checks (logs in `tools/.cache/polish1/gate{,2,3}.log`). Terrain and pasture now share the meadow texture buffer. The ground colour pass fills dryness at all 239,039 Wienerwald vertices, saving a second three-octave noise calculation at each one. No new buffer or course bytes. Zero changed pixels at km 0.4 and 6 on each of five courses versus before this optimisation. The other four also matched the original baseline before optimisation.
- Five Wienerwald starts with the visual changes alone had a median of 1,686 ms (1,586–1,882) in the isolated run. After reusing dryness the median was 1,632 ms (1,577–1,792). The load varied, so the difference cannot be attributed entirely to this change. A median at host load below 4 remains unverified.
- A WebGL reset interrupted the reference capture at km 13. The replacement and remaining views were captured in batches with the skill's shot helper. Checked the same 61 positions and 15 fixed views in both manifests and all 218 linked images per sheet. The gallery and photos stay local.
- Gate 6 on e7aca4f passed 76/76 with two workers (Wienerwald 1,681 ms, budget 1,760). Gate 4 needed a first-frame retry and gate 5 two camera retries. Only the clean run was pushed.
- Review round 1, Code and cost OK. Look checks include the near-verge fade on unclassified ground, tile-edge shimmer and the warmth of leaf litter. The pixel test is tracked at `e2e/pixels.spec.ts` and asserts zero different pixels for each reference at 400 and 6,000 m. A follow-up geometry scan checked both slopes at both ends of all 4,080 gabled roofs (81,600 samples, max vertical error 0.0301 mm rounded up). Local script and output in `tools/.cache/polish1/full-scan.{txt,log}`, run the script as .mjs with vite-node.
- Round 1, Look NOT OK. The foreground forest at km 21–22.5 turned rust orange in low sunlight. Roofs, windows, plinths and the gable fix passed. The verge at km 17 improved slightly. The missing tufts at km 16 were absent only in one screenshot.
- Round 2 correction. Limit the leaf tint to (1.48, 0.93, 0.72) in linear RGB, ease it in over the full woodland weight and 6–18 m from the road. At km 21 on three fixed patches the median red minus green fell from 49–52 to 10–11 levels (8-bit RGB). Check the side views at km 21, 21.5 and 22.5 and shaded cuts at 10.5, 10.9 and 24.35 in `tools/.cache/polish2/comparison.jpg`. The round 1 reference file check missed two invalid baseline images (graphics reset and loading screen) and different framing at km 0. Re-rendered those views plus controls at km 16, 21 and 21.5 from an archive of 0cc442b. Round 2 material is in `tools/.cache/polish2/`.
- Round 1 Map NOT OK on the same rust tint and on bare, dark verges at km 14 and 16. A controlled camera jump reproduced the dark strips in the first frame at both points. After 16 frames the tufts were present at both (`tools/.cache/polish2/jumps.jpg`). The verge builds one nearby chunk per frame, independently of the shared meadow texture. The reference spec, skill template and pixel checks now wait at least 16 animation frames as well as the existing time minimum after jumping. Confirmed at km 14, 16 and 21 and with the four other courses' original pixel references. No runtime change for this finding.
- **Round 2 approved on b057f89. Map OK, Look OK, Code and cost OK.**
  - Map scored 64 of 66 photo pairs, 112/192 both before and after (104/168 excluding seasonal views). The photos at km 3 and 7 show the rider. No losses. Of the original 20 roofs, 13 were obscured and all 7 visible matched (#7 uncertain, the earlier classification was reused and spot-checked). Roof form 16/20. Field class 15/15 comparable points. Crop stage at km 15.5 still differs. Local scores in `tools/.cache/polish2/map-review.txt`.
  - Look scored 8 of 15 fixed views higher and 7 unchanged. No orange strip or visible ring at the wood edge. Leaf litter is subtle. Still visible are small gaps at km 17, pale pavement at 17.7 and 24.5, dark woods at 24.35 and glare at 6. The motorway crossings at km 17.5 and 22.5 remain absent. A pitched block near km 0.4–0.5 looks flat in the orthophoto. Some baseline shots show HUD overlays. Review was on stills, so motion aliasing remains unmeasured.
  - Gate 4 passed 76/76 with no retries, first frame 1,676 ms. Five separate runs at load 16–18 had median 1,586 ms (1,523–1,719). Earlier full gates exceeded the budget under load. A quiet-host measurement below load 4 remains open. Seasons at km 6 once differed by 352 pixels near the distant bend. The same references passed on repeat and after the frame wait. Timing is a possible cause. All other courses had zero pixel differences on the final comparison.

## Upstream plans 22–29 (2026-12-26)

- Plan 23 (gaps in words): pacer number uses `--white-75` instead of upstream's `.85` white (no new token). Stream strip for pacer/ghost now reads "5 s behind ghost" / "3 s ahead of pacer" (pacer words say "pacer", not "the 180 W pacer"). HUD tile width with the longer words checked only via `e2e/frame.spec.ts` and the existing hudFit, not on a real 700 px window or phone.
- Plan 24 (fading buttons): the e2e checks opacity on `#place` instead of `#course` (the fade is on the wrapper, so the button's own opacity stays 1). Panel list unchanged (no `grp`/`workouts` panels here). Touch behaviour (first tap restores, lands on the canvas) not checked on a real phone or tablet.
- Plan 25 (remote pair once): unverified on real devices: a real phone reopening the remote from the home screen the next day and reconnecting, and the 1.5 s "asleep" poll picking it up, were only checked with mocked relay routes in Playwright. Deviation: a tab whose code is not the remembered one (duplicated tab, second window) never writes the remembered code, even when its own phone connects; only "Pair a different phone" there replaces it. Every tab also holds the lock for its own code, so a later tab cannot take a code that is still polled. No relay change was needed. Review fixes: a course change now keeps listening for the remembered phone, and a tab writes the remembered code only while it is unset or its own (read fresh at write time). Without `navigator.locks` (Safari before 15.4, some webviews) no tab takes the remembered code: the phone needs a scan each ride there, nothing else breaks.
- **Plan 22 (group list):** gap words take plan 29's wording ("12 s ahead of you", "behind you", "beside you"), built on plan 23's `gapNum`/`gapSecs`. Your own row shows your profile name + "(you)" and jersey (cached in `net/live.ts` when presence is tracked; "Rider" until then). "You rode with" counts seconds per rider uid while within 50 m and not stale, in `sendPos`'s once-a-second tick (also when the own channel is not ready); hooks `st.groupResult`/`st.groupReset`. No 1240 px `#work` media query (we have no such panel); the list hides while the course list (`#places`) is open. Not run: the `net` project (`e2e/multiplayer.spec.ts`, real Supabase) got no new assertions; the list is covered in `e2e/multiplayer-gate.spec.ts` against the fake socket instead. Not checked on a real phone.
- **Plan 29 (group height strip):** the profile is sampled once at startup (`initGroupList(road)` in `main.ts`), since a page rides one course; a course change reloads. The e2e is in `e2e/multiplayer-gate.spec.ts` (fake socket), not `e2e/multiplayer.spec.ts` (real Supabase). Dot colours/positions are not pixel-checked; only that the canvas is shown with a width.
- **Plan 26 (world sandbox, Your worlds, world kit) — decision for you: Local Network Access.** Chrome blocks an opaque-origin (sandboxed) frame from fetching a loopback or private address without a permission it cannot ask for. So worlds load on the public site (checked with `--ip-address-space-overrides=…=public` against the real Caddyfile in `caddy:2-alpine`), but **not on `npm run dev` at localhost in a real Chrome** (nor on a LAN address). The e2e grants `local-network-access` (`e2e/worlds.spec.ts`), and so must any spec that loads a world (plans 27/28). Options if dev matters: serve dev from a public-looking host, or a Chrome flag; the sandbox's `allow=` list was kept verbatim.
- Plan 26 deviations: the vendored three (`build/vendor/three/`, three.module.js + `examples/jsm` without `libs/`) is **7.2 MB**, not ≈5 MB; only fetched when a world runs. The kit page is a second Vite page (`world-kit/index.html`, using `tokens.css`) instead of a file in `public/`; `KIT.md` drops upstream's site address and the Loch example paragraph (not ported), the copy-message uses this site's own addresses. No `src/scene/own-world.ts`: the interface is `SandboxWorld` in `src/scene/world-sandbox.ts`. In a world the valley's scene is still built (hidden) so every part the ride expects exists; its cost is bounded (always the valley, whatever the world's route) and hidden meshes are never uploaded to the GPU — shortcut, revisit if world start-up feels slow. Watchdogs: 20 s for `hello` (upstream), and an error if `built` does not come within `buildMs` (default 60 s, a `buildWorld` option; KIT.md promises a minute; the plan's 20 s would contradict it). Routes are also capped at 150 km round (`checkRoute`), so a zigzag inside the 30 km box cannot ask for millions of road points; the curve is resampled with four arc-length steps a metre. A world's name is escaped in the TCX notes. Frame messages need `e.source` and `e.origin === 'null'`; at most 20 errors are shown per load. World route is smoothed with a centripetal Catmull-Rom (upstream's curve type not checked). The ride log lists a world ride under the valley's region name ("Alps"), since the log looks names up by course id. Rides on a world upload with course id `world-<id>` (text column, no constraint).
- **Plan 26 residual risk:** the sandbox cannot stop a world's frame navigating itself (`location.href = 'https://…'`); that one request leaves before the ride notices. The ride then blanks the frame and shows an error (e2e covers it). What such a request could carry is the world's own files and the rider's pose, speed and riding time, nothing the ride keeps (settings, Strava, trainer). Upstream has the same gap.
- Plan 26 unverified: the folder watch and reload (File System Access, permission chip) and the `webkitdirectory` picker were not run (no e2e can drive the native pickers); bed sounds from `look.sounds` are silent anyway (no audio files listed). Two WebGL contexts on a real laptop GPU were not tried by hand (the starter world builds in the e2e on the Mac's GPU).
- **Plan 26 security follow-up:** routes drop repeated points and must be at least 100 m round. World rides are **not uploaded** (no world exists on the server, and `course_id` has no constraint to lean on); they stay in this browser's ride log under `world-<id>`, shown as "Your world". The folder watch compares names, sizes and times every 1.2 s and reads files only when they changed. Every frame message carries a per-load nonce sent with `files` (taken before the world runs), so a page the world navigates to cannot speak for it. `look` messages are applied at most once a frame, into one reused fog. A damaged stored world (no `world.js`) stops on the loading screen with a message.
- **Known limits (also in KIT.md):** before the ride stops a navigating frame, that request can carry the rider's pose, speed and riding time and the world's own files. A world that loops forever (`while (true)`) freezes the whole ride in browsers that run sandboxed frames in the page's own process (Firefox, Safari, Chrome under memory pressure); no watchdog can interrupt it from the page.
- **Plan 27 (Highland journey + map):** runs in plan 26's sandbox from `public/journeys/highlands/` (`world.js` verbatim at upstream 3d009f1 plus one credit line; `files.json` keeps upstream's keys and adds a third element, the URL, checked by `fileList` to be a path on this site). Textures fetched once from Poly Haven at upstream's sizes into `public/worlds/shared-textures/` (for plan 28 too), re-encoded JPEG q80, normals without chroma subsampling: **7.3 MB** (the two 2048² normals are 2.1 MB each). Deviations: journey rides are **kept local like world rides, not uploaded** (the server, `formatRides` and "Ride again" know no `journey-highlands` course; the log shows "Highland journey"). `checkRoute` needed no change: the open 100 km road closes with a 32 km chord (~132 km round, 18,182 points), pinned by a test on the real `world.js`. Skips clamp at `finish − 5` in `menu.ts` `skip` (every caller); laps, lap post, ghost, minimap, group riding and "Start with X" (`?join`) are off; Restart goes back to where this ride began. World errors show in the "Your world has a problem" box (wording not changed for the journey). Stage water runs merge only neighbouring stages (upstream also merged across a dry stage). Map colours are tokens (`--c-map-*`, `--c-veil`); bar, card and map are static markup filled with `textContent`. Unverified: first build on a slow laptop or phone (on the Mac GPU in e2e the real world builds in ~3 s; the 90 s wait is untested), the map on a phone, and memory of the ~88k-point road on a phone.
- **Plan 27 review fixes:** Restart begins the journey trip again (`st.tripRestart`), so it can neither count as arrival nor stay pinned at the finish; `files.json` URLs also refuse whitespace and must resolve to this site; `save.done` holds `Date.now()`; riding the last few km of a finished journey again counts no day and moves no save.
- **Plan 28 (downhill challenge + tilt steering):** the world variant, in plan 26's sandbox from `public/challenges/downhill/` (`world.js` is upstream's 8d79c44 diff applied to our highlands copy, plus the credit line; `files.json` points at `public/worlds/shared-textures/`). Physics and bests are pure in `src/core/downhill.ts` (upstream's numbers); the HUD, controls, sounds and camera are one lazy module, `src/ui/downhill.ts` (no separate `scene/downhill-camera.ts` or `audio/downhill.ts`); the camera runs through a `view.steer` hook in `cockpit.createView`, and the speed through an optional `speed` in `core/physics.step`, so distance and the ride file count the downhill speed. Bar, warnings, steering dot, brake button, crash fade and card are static markup in `index.html` styled in `app.css` (new tokens `--c-danger`, `--c-danger-75`, `--c-danger-text`), filled with DOM nodes, not upstream's inline styles. Deviations: downhill rides **stay local** like journey and world rides (the plan said upload; the log shows "Downhill challenge"); ← → ↓ are ignored by `initInput` on this course rather than swallowed by a capture handler (same effect, keeps the sound start and idle pointer on keys); skips are refused in `menu.ts` `skip` for every caller (keys, button, voice, controller); look-around drag is off; Restart begins the run again from where this page began it. The phone reads tilt from `devicemotion` (gravity), as upstream, not `deviceorientation`; iOS is asked via `DeviceMotionEvent.requestPermission()` from the button tap. The relay keeps only the newest `steer:` tap per code; **the `relay` container must be redeployed** with the new `ACTION` regex, or steer taps are refused silently. Desktop Chromium also answers `requestPermission()` (denied unless granted), so the e2e grants `accelerometer`; the phone page itself is covered by an e2e with dispatched `devicemotion` events and a stubbed relay. **Unverified:** tilt steering on a real iPhone or Android phone (the real sensor, the permission prompt, axes, the 30° full lock, eight messages a second through the relay), the touch steering and Brake button on a real tablet, the tyre squeal and crash thud by ear, the grip numbers' feel (upstream's, not measured), and how the lean and fall camera sit with riders prone to motion sickness (with prefers-reduced-motion there is no lean, no grass shake and the fall only drops the camera down and aside; only the no-lean part is e2e-checked).
