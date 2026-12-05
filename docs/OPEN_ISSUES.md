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

## Problems

- **Credit over the HUD:** at about 720 × 520 the wrapped map credit (bottom right, 46vw) runs into the KM tile. Needs a layout decision (move or shorten the credit), not a one-line fix.

- **Phone shifter relay unhosted:** `remote/server/index.ts` is written for Spacefast's Zero runtime and runs nowhere now. The shifter shows but does nothing.
