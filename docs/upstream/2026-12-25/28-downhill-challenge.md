# 28 Downhill challenge (steer and brake on a descent) and tilt steering from the phone

**Effort: L** · **Recommendation: maybe.** The only feature in this batch that adds a new *way* to ride: lateral position, grip-limited steering, braking, crashes, bend warnings, timed descent with best times. The physics is a clean pure module; the world is a kit world (needs plan 26). Slice 2 (tilt steering) needs our relay and the phone page.

## Goal

- Course → "Downhill challenge" opens `/?challenge=downhill` (`&from=top` starts at the summit). The road: a climb with hairpins to a pass, then ≈ 6.5 km down (open-mountain hairpins, fast bends through a pinewood, a glen to the line).
- On this road the ride tracks lateral offset `lat` and heading error `psi`. You steer with ← → / A D, the mouse (left–right), or a finger on either half of a touch screen; brake with ↓ / S / Space / mouse button / a Brake button on touch. Turning is limited by grip (μ = 0.85 g; braking uses grip: `aLat = √(μ² − aB²)`), gravity counts in full downhill (no feathered brakes), grass beyond 3 m slows you, beyond 5.6 m you crash (3.4 s: red flash, fall camera, "Back on the bike…", restart near the edge at 1.5 m/s).
- Bend warnings ahead (`↱ Hairpin right · 32 km/h`, red "Brake!" when you cannot make it), a steering indicator, tyre squeal near the grip limit, a crash thud.
- Top bar: climb time and distance to the summit (with "Skip to the top"), then the descent clock, km to go, crashes, best. Arrival card: descent time, best, crashes, top speed, climb, bottom-to-bottom, best clean descent; "Ride down again" / "From the bottom" / "Ride summary". Bests in localStorage.
- **Slice 2:** the phone remote shows "Steer by tilting the phone" on this course: hold it like handlebars, tilt ±30° = full lock, a thumb anywhere on the lower area brakes; `steer:<-100..100>:<0|1>` about eight times a second; the ride lets go of both after 1.5 s of silence.

## Upstream

| Commit | What |
|---|---|
| `8d79c44` | `challenges/downhill/world.js` (963 lines, "made from the Highland journey's world"), `files.json`, textures (same Poly Haven files), `index.html` `DH` (controls, physics, camera, HUD, card) |
| `5c49bcf` | tilt steering: `remote/remote.html` (drive view, devicemotion), `remote/remote-laptop.js` (`steer:` → `ride().downhill.phone(x, b)`), relay `ACTION` regex, `DH.phone` |

## Decisions (recommended)

1. **Physics pure:** `src/core/downhill.ts` exports constants (`MU = 0.85·9.81`, `TAR = 3`, `EDGE = 5.6`, `BRAKE = 7`, `KS = 2`), `curvatureTable(at, finish)` (κ every 2 m from tangent change over ±4 m, needs only an `at(s)` returning `t`/`r`), `speedOn(v, power, climb, brake, lat, dt)` (upstream `speed()` without the crash/done guard), `steerStep(S, v, dt, kapAt)` (the inner loop: `cmax`, `S.c`, `S.grip`, the sub-stepped `psi`/`lat` integration, self-centring, clamps, returns `'crash' | null`), `inputBlend(S, dt)` (keys ease, mouse/finger/phone direct, brake ramp, phone timeout), `bendWarning(v, s, kapAt)` (returns `{ dir, hairpin, safeKmh, brake } | null`), `fmt(t)`. All upstream numbers verbatim. ≥ 90 % coverage.
2. **DOM/camera** in `src/ui/downhill.ts` (bar, warning, steer dot, brake button, crash fade, card) and the camera part in `src/scene/downhill-camera.ts` (`camera(pose, dt)` verbatim logic: lean `atan(v²c/g)·0.8`, look 9 m ahead along `psi`, rough-ground shake, the fall).
3. **World:** in plan 26's sandbox, `public/challenges/downhill/world.js` + `files.json` (texture entries carry the shared-folder URL as third field, plan 27 decision 2). Quote below as a diff against the highlands world (plan 27 has the full highlands file).
   - **Without plan 26** (option B): run the challenge on one of our own courses, from the bottom of its longest climb to the end of the following descent (a pure `findChallenge(heights, s)`); our road width (7 m) fits `EDGE = 5.6`. No chevron boards or banners then. Decide when taking the plan.
4. **Ride integration** (`src/main.ts`): `if (DH) st.v = DH.speed(...)` replaces `speedFor` on this course; `DH.step(dt)` after `st.s` advances; `DH.camera(pose, dt)` after the cockpit pose (cockpit body hidden during a fall). Laps off, ghost off, skip refused ("No skipping on the challenge"), M8 off (`INWORLD`), look-around pointerdown ignored on this course (upstream: `if (e.button || CHALLENGE) return;` in the gaze handler: ours is `src/ui/look.ts`).
5. **Keys:** ours uses ↑/↓ for power and ←/→ for skip (`src/ui/menu.ts` L69–72). On this course the downhill key handler runs first and swallows ← → ↓ (and A, D, S, Space); ↑ keeps raising power. Same as upstream.
6. **Sounds** use our audio graph (`src/audio/*`): squeal = looped noise buffer through a band-pass (2300 Hz, Q 9) into the ambience bus, gain from grip; thud = low-passed burst. Silent when audio is off.
7. **Bests:** `localStorage['golden-hour-ride-downhill'] = { down, climb, total, clean, rides }`, add to `KEYS`. Rides themselves are logged/uploaded as usual (place "Downhill challenge").
8. **Tilt slice:** relay `ACTION` in `remote/server/index.ts` gains `|steer:-?\d{1,3}:[01]`; `public/remote-laptop.js` parses it before `look` (ours returns `null` for "not a look message", upstream `undefined`: keep ours, test for `null`); state gains `downhill: !!ride().downhill`; `window.ride.downhill.phone(x, brake)` returns `true` the first time (toast "Steering from your phone"). `public/remote.html` gets the drive view (upstream CSS/markup/JS verbatim, colours as upstream: `e2e/design.spec.ts` L12 checks `index.html` and `public/remote-laptop.js` only, not `remote.html`).

## Target files

| File | New / change | What |
|---|---|---|
| `src/core/downhill.ts`, `.test.ts` | new | Decision 1. |
| `src/ui/downhill.ts` | new | HUD, controls wiring, card. |
| `src/scene/downhill-camera.ts` | new | Decision 2. |
| `src/main.ts`, `src/ui/menu.ts`, `src/ui/look.ts` | change | Decision 4–5; Places button "Downhill challenge" (upstream title). |
| `src/audio/downhill.ts` | new | Decision 6. |
| `src/storage/keys.ts` | change | Bests key. |
| `public/challenges/downhill/world.js`, `files.json` | new | Decision 3. |
| `index.html` | change | Places button, Help paragraph (upstream text). |
| `src/styles/app.css`, `tokens.css`, `DESIGN.md` | change | `#dhbar`, `#dhwarn`, `#dhsteer`, `#dhbtn`, `#dhfx`, `#dhdone`; `body.clean` hides them. |
| `remote/server/index.ts`, `index.test.ts` | change | `steer:` action. |
| `public/remote-laptop.js`, `public/remote.html`, `remote/README.md` | change | Slice 2. |
| `e2e/downhill.spec.ts`, `e2e/remote-hooks.spec.ts` | new / change | Below. |

## Steps

1. Slice 1a: `core/downhill.ts` + tests (no DOM).
2. Slice 1b: world in the sandbox (or option B), `ui/downhill.ts`, camera, main wiring, sounds, Places/Help.
3. Slice 2: relay regex + test, laptop parser, phone drive view.
4. Docs, credits, `npm run verify`.

## Tests

- **Vitest** `downhill.test.ts`: straight road (κ = 0), no input → `lat`, `psi` stay 0; constant κ with matching steer `c = κ` → `lat` stays put; at `v` where `κ·v² > μ` full lock cannot hold the line → `lat` grows and `steerStep` returns `'crash'` past 5.6 m when `v > 2.5`, clamps instead when slower; braking reduces `cmax` (compare `S.c` with and without brake at the same `v`); `speedOn` on −10 % with no brake accelerates more than `speedFor` would (no half-gravity), grass (`|lat| > 3`) slows; `bendWarning` returns `hairpin` for r < 30, `brake: true` when stopping distance > distance − 30; `inputBlend`: keys override mouse, phone overrides mouse, phone ignored after 1.5 s; `fmt(83.25)` → `'1:23.3'`; `curvatureTable` of a circle of radius 50 gives ≈ 1/50.
- `remote/server/index.test.ts`: `steer:-35:1` accepted, `steer:500:1` and `steer:1:2` refused.
- **e2e** `downhill.spec.ts` (world stubbed by a fixture route if SwiftShader is too slow): open `?challenge=downhill&from=top`; `#dhbar` says "Roll over the top"; hold `ArrowLeft` → `window.ride.downhill.S.u < 0`; set `ride.v = 20` before a hairpin (from `kapAt`) without braking → `S.crashes === 1` and the fade text appears; `ArrowRight` does not skip (`st.s` continuous). `remote-hooks.spec.ts`: queue `steer:-50:1` taps → `ride.downhill.S.phone === -0.5`, `S.brakePhone === 1`, toast "Steering from your phone"; after 1.6 s without taps both are 0.

## DESIGN.md

New tokens: `--c-danger` `#b02020` (crash flash, brake button `rgba(160,30,30,.75)` → `--c-danger-75`), `--c-danger-text` `#ff8a7a` ("BRAKING", "Brake!"). The steering dot uses `--c-accent`. The card uses the panel recipe (`--panel-bg-90`, `--blur-8`).

## Risks

- Motion sickness: the lean and the fall camera are strong; keep upstream's damping, and skip the fall roll in `?scenery`/stream mode.
- Mouse steering on a page where look-around also uses the mouse: disabled on this course (decision 4).
- Grip numbers are upstream's feel, not measured; fine for a game, note it in OPEN_ISSUES.
- iOS needs `DeviceMotionEvent.requestPermission()` from a tap (upstream does it on the button press); Android sends `devicemotion` without asking.
- **Relay overflow:** our relay keeps at most `MAX_TAPS = 100` taps per code for a minute (`remote/server/index.ts` L10, OPEN_ISSUES "Relay in memory"); 8 steer messages a second fill that in ~12 s and push out gear taps. In `handle()` for `/api/remote/tap`: when the new action starts with `steer:`, remove earlier `steer:` taps of that code before pushing (only the newest counts). Test it in `index.test.ts`.

## Acceptance

`npm run verify` green.

## Upstream code (verbatim)

### `index.html`, the challenge (`git show 8d79c44 -- index.html`, complete)

```diff
diff --git a/index.html b/index.html
index 69c9cf8..3e2caf2 100644
--- a/index.html
+++ b/index.html
@@ -221,7 +221,7 @@
   #log .muted { opacity: .65; }
   #log button { margin-top: 12px; font: inherit; font-size: 11px; color: #fff; background: none; border: 1px solid rgba(255,255,255,.35); border-radius: 999px; padding: 4px 10px; cursor: pointer; }
   #jmap[hidden] { display: none !important; }
-  body.clean #hud, body.clean #ctl, body.clean #place, body.clean #menu, body.clean #devices, body.clean #toast, body.clean #help, body.clean #log, body.clean #credit, body.clean #lapbar, body.clean #lapsay, body.clean #jbar { display: none; }
+  body.clean #hud, body.clean #ctl, body.clean #place, body.clean #menu, body.clean #devices, body.clean #toast, body.clean #help, body.clean #log, body.clean #credit, body.clean #lapbar, body.clean #lapsay, body.clean #jbar, body.clean #dhbar, body.clean #dhsteer, body.clean #dhbtn { display: none; }
   body.clean { cursor: none; }
   body.nocursor, body.nocursor * { cursor: none !important; }      /* riding, and the mouse left alone for a few seconds */
   /* how the lap is going against the target, all the time: bottom right, mirroring the ride-so-far numbers on the left */
@@ -284,7 +284,7 @@
   <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
 </div>
 <div id="place"><button id="course" title="Choose where to ride. Changing place reloads the ride." aria-expanded="false">Course</button>
-  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button><button data-p="journey" title="One long road from a sea loch to a harbour, about 100 km, ridden over several days. Each ride picks up where the last one stopped.">Highland journey</button><button data-p="worlds" title="Worlds you or your AI made with the world kit. They stay on this computer.">Your worlds…</button></div>
+  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button><button data-p="journey" title="One long road from a sea loch to a harbour, about 100 km, ridden over several days. Each ride picks up where the last one stopped.">Highland journey</button><button data-p="downhill" title="Climb to a high pass, then race 6.5 km down: hairpins, fast bends through a pinewood, and you steer. Too fast into a bend and you come off.">Downhill challenge</button><button data-p="worlds" title="Worlds you or your AI made with the world kit. They stay on this computer.">Your worlds…</button></div>
 </div>
 <div id="newcourse" hidden role="status"><small>New course</small><b id="nc-name"></b><span id="nc-text"></span><div><button id="nc-go">Ride it</button><button id="nc-later">Later</button></div></div>
 <div id="ctl">
@@ -373,6 +373,8 @@
   <p>Press <b>Workouts</b>, set your FTP and choose one, or open your own .zwo, .erg or .mrc file. A smart trainer holds each target for you, so you only keep the pedals turning. If your legs stall it eases off until you spin up again. The gear keys make the whole workout 2 % easier or harder.</p>
   <h3>Highland journey</h3>
   <p>One long road, about 100 km, from a sea loch over a pass, through a pinewood and down a glen to a harbour village. Choose it from <b>Course</b>. Ride as far as you like: next time you open it, it picks up where you stopped. The top of the screen says which day it is, how far you have come and which stage you are on: tap it, or press <b>J</b>, for the map of the whole road, where each day ended and the climbs ahead.</p>
+  <h3>Downhill challenge</h3>
+  <p>A climb with hairpins to a high pass, then about 6.5 km down: more hairpins on the open mountainside, fast bends through a pinewood, and a run along a glen to the line. Here you steer: <b>← →</b> (or <b>A D</b>), or move the mouse left and right; on a phone or tablet, hold either side of the screen. Brake with <b>↓</b>, <b>Space</b>, the mouse button or the Brake button. The tyres only grip so much, and braking uses some of it, so slow down before the bend, not in it. Too fast and you run wide, and off the road you come off. A warning shows each sharp bend and how fast you can take it. Your best times are kept on this computer. <b>Skip to the top</b> starts you at the summit.</p>
   <h3>Your worlds</h3>
   <p>Make your own place to ride with your own AI and the <a href="world-kit/" target="_blank" rel="noopener" style="color:#ffcf8f">world kit</a>, then open its folder from <b>Course → Your worlds…</b>. It stays on this computer, walled off from everything else. In Chrome and Edge it reloads by itself when you change it.</p>
   <h3>Ride together</h3>
@@ -577,7 +579,7 @@ const EVENING = GRAVEL && new URLSearchParams(location.search).get('theme') ===
 // ?world=<id>: one of your own worlds (world-sandbox.js, my-worlds.js), made with the world kit and kept in this browser. Like the two
 // Passes it brings its own ground, sky and light, but it is drawn in a walled-off frame underneath the ride, which draws the handlebars on top.
 const USERW = /^[a-z0-9]{4,12}$/.test(new URLSearchParams(location.search).get('world') || '') ? new URLSearchParams(location.search).get('world') : null;
-const JOURNEY = !USERW && new URLSearchParams(location.search).get('journey') === 'highlands' ? 'highlands' : null, INWORLD = USERW || JOURNEY;      // a journey: one long road, ridden over several days, built like a world and run in the same sandbox
+const JOURNEY = !USERW && new URLSearchParams(location.search).get('journey') === 'highlands' ? 'highlands' : null, CHALLENGE = !USERW && !JOURNEY && new URLSearchParams(location.search).get('challenge') === 'downhill' ? 'downhill' : null, INWORLD = USERW || JOURNEY || CHALLENGE;      // a journey: one long road, ridden over several days, built like a world and run in the same sandbox
 const LAKESIDE = !INWORLD && new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
 const PASS = GRAVEL || LAKESIDE || !!INWORLD;
 const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
@@ -634,11 +636,12 @@ scene.add(hemi);
 
 /* ---------- course: the invented valley, or a real road built from survey data ---------- */
 const COURSE = new URLSearchParams(location.search).get('course') === 'leckhampton' ? 'leckhampton' : 'valley';
-const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'world-' + USERW : JOURNEY ? 'journey-' + JOURNEY : PASS ? 'lakeside' : COURSE;
+const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'world-' + USERW : JOURNEY ? 'journey-' + JOURNEY : CHALLENGE ? 'challenge-' + CHALLENGE : PASS ? 'lakeside' : COURSE;
 if (COAST) $('loadmsg').textContent = 'Building the headland…';
 if (PORT) $('loadmsg').textContent = 'Opening the gate…';
 if (USERW) $('loadmsg').textContent = 'Opening your world…';
 else if (JOURNEY) $('loadmsg').textContent = 'Packing the panniers…';
+else if (CHALLENGE) $('loadmsg').textContent = 'Pumping up the tyres…';
 else if (PASS) $('loadmsg').textContent = EVENING ? 'Lighting the lanterns…' : GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
 if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
 // Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
@@ -666,8 +669,8 @@ if (COURSE !== 'valley') {
 // Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
 // when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
 {
-  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'worlds' : JOURNEY ? 'journey' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
-  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'alpine-winter' ? '?theme=alpine-winter' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'journey' ? '?journey=highlands' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
+  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'worlds' : JOURNEY ? 'journey' : CHALLENGE ? 'downhill' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
+  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'alpine-winter' ? '?theme=alpine-winter' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'journey' ? '?journey=highlands' : place === 'downhill' ? '?challenge=downhill' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
   const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
   if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
   for (const b of list.children) {
@@ -792,7 +795,7 @@ const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) *
 // your own world: its files come from this browser's store, and it runs in the sandbox. If it has gone, back to the Alps.
 const myWorlds = USERW ? await import('./my-worlds.js?v=1') : null, myWorld = USERW ? await myWorlds.get(USERW).catch(() => null) : null;
 if (USERW && !myWorld) { location.replace(location.pathname); await new Promise(() => {}); }
-const journeyFiles = JOURNEY ? await (async () => { const base = './journeys/' + JOURNEY + '/', list = await (await fetch(base + 'files.json')).json(), files = {};
+const journeyFiles = JOURNEY || CHALLENGE ? await (async () => { const base = JOURNEY ? './journeys/' + JOURNEY + '/' : './challenges/' + CHALLENGE + '/', list = await (await fetch(base + 'files.json')).json(), files = {};
   await Promise.all(list.map(async ([name, type]) => { files[name] = { type, buf: await (await fetch(base + name)).arrayBuffer() }; })); return files; })() : null;
 const worldErr = [], worldErrSay = t => { worldErr.push(t); if (window.worldErr) window.worldErr(t); };
 const passW = INWORLD ? await (await import('./world-sandbox.js?v=3')).build({ THREE, scene, camera, renderer, files: USERW ? myWorld.files : journeyFiles, onError: worldErrSay, onLook: l => { if (window.worldLook) window.worldLook(l); } })
@@ -2899,7 +2902,7 @@ const body = new THREE.Group(); scene.add(body); body.add(rig);
 const gaze = { yaw: 0, pitch: 0, held: false, x: 0, y: 0, id: -1, moved: 0, glance: 0, left: 0, far: null };   // far: where the phone's look pad is asking you to look, and when it last said so   // glance: a look to one side asked for by the phone, and how long is left of it
 {
   const cv = $('c'), YAW = 2.1, UP = 0.75, DOWN = 0.55;
-  cv.addEventListener('pointerdown', e => { if (e.button) return; gaze.glance = 0; gaze.far = null; gaze.held = true; gaze.id = e.pointerId; gaze.x = e.clientX; gaze.y = e.clientY; gaze.moved = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('looking'); });
+  cv.addEventListener('pointerdown', e => { if (e.button || CHALLENGE) return; gaze.glance = 0; gaze.far = null; gaze.held = true; gaze.id = e.pointerId; gaze.x = e.clientX; gaze.y = e.clientY; gaze.moved = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('looking'); });
   cv.addEventListener('pointermove', e => {
     if (!gaze.held || e.pointerId !== gaze.id) return;
     const k = 2.4 / innerWidth, dx = e.clientX - gaze.x, dy = e.clientY - gaze.y; gaze.x = e.clientX; gaze.y = e.clientY; gaze.moved += Math.abs(dx) + Math.abs(dy);
@@ -3502,10 +3505,11 @@ const st = { s: START, v: 6, power: 220, target: 220, dist: 0, trainer: false, s
 window.ride = st; st.haze = hazeCol; st.built = st0;
 st.goNear = (x, z) => { let b = 0, bd = 1e12; for (let i = 0; i < N; i++) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } st.s = Math.max(0, b * LEN / N - 60); return Math.round(Math.sqrt(bd)); };   // for checking: ride to the road nearest a point
 st.weather = (n, i) => setWeather(n, i); st.dbg = { featAt, P, N, OPEN }; st.st0 = st0; st.settle = uSettle; st.len = LEN;
-const skip = m => { if (st.group && st.group.held) { toast('Skipping is off while the group is kept together'); return; } st.s = JM ? Math.max(0, Math.min(JM.finish - 5, st.s + m)) : (((st.s + m) % LEN) + LEN) % LEN; if (st.lapVoid) st.lapVoid(); };   // a lap with a skip in it does not count
+const skip = m => { if (DH) { toast('No skipping on the challenge'); return; } if (st.group && st.group.held) { toast('Skipping is off while the group is kept together'); return; } st.s = JM ? Math.max(0, Math.min(JM.finish - 5, st.s + m)) : (((st.s + m) % LEN) + LEN) % LEN; if (st.lapVoid) st.lapVoid(); };   // a lap with a skip in it does not count
 const TOUCH = matchMedia('(pointer: coarse)').matches;      // a phone or tablet: no arrow keys for the power
 const setTarget = w => { st.target = Math.min(900, Math.max(0, w)); $('pwr').value = st.target; $('pwrval').textContent = $('pwrval2').textContent = Math.round(st.target) + ' W'; };
 addEventListener('keydown', e => {
+  if (DH && DH.key(e, true)) return;      // the downhill: the arrows steer and brake
   if (e.key === 'ArrowUp') setTarget(st.target + 10);
   if (e.key === 'ArrowDown') setTarget(st.target - 10);
   if (e.key === 'ArrowRight') skip(250);
@@ -3592,7 +3596,7 @@ ${laps}
 st.rideFile = rideFile;                                    // for testing
 const rideFileName = () => { const d = new Date(st.track[0][0]), two = n => String(n).padStart(2, '0'); return `golden-hour-ride-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.tcx`; };
 st.rideFile = () => st.track.length < 2 ? null : { name: rideFileName(), text: rideFile() };   // for the phone remote, which can fetch the file
-st.place = USERW ? passW.name || myWorld.name || 'Your world' : JOURNEY ? (passW.journey && passW.journey.name) || passW.name || 'Highland journey' : real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : EVENING ? 'Alpine Pass, winter evening' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
+st.place = USERW ? passW.name || myWorld.name || 'Your world' : CHALLENGE ? 'Downhill challenge' : JOURNEY ? (passW.journey && passW.journey.name) || passW.name || 'Highland journey' : real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : EVENING ? 'Alpine Pass, winter evening' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
 $('tcx').addEventListener('click', () => {
   if (st.track.length < 2) return;
   const a = document.createElement('a');
@@ -3802,6 +3806,146 @@ const JMAP = JM ? (() => {
   addEventListener('keydown', e => { if ((e.key === 'j' || e.key === 'J') && !e.metaKey && !e.ctrlKey && !e.altKey) open(box.hidden); if (e.key === 'Escape') open(false); });
   return { open, draw };
 })() : null;
+// The downhill challenge: climb to the pass, then race down. The steering is yours: ← → (or A D), the mouse, or a finger on either
+// side of the screen; brake with ↓, S, Space or the mouse button. Bends are taken on the tyres' grip, and braking uses some of it:
+// too fast into a bend and you run wide, and off the edge of the road you come off.
+const DH = CHALLENGE && passW.route ? (() => {
+  const KEY = 'golden-hour-ride-downhill', end = passW.route[passW.route.length - 1], stages = (passW.journey && passW.journey.stages) || [];
+  let bi = 0, bd = 1e18; for (let i = N - 1; i > 0; i--) { const d = (P[i].x - end[0]) ** 2 + (P[i].z - end[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
+  const finish = bi * LEN / N - 40, summit = stages[2] ? stages[2].at : finish * 0.45, MU = 0.85 * 9.81, TAR = 3, EDGE = 5.6, BRAKE = 7;
+  const fromTop = new URLSearchParams(location.search).get('from') === 'top';
+  let best = {}; try { best = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
+  const S = { lat: 0, psi: 0, u: 0, ku: 0, keyL: 0, keyR: 0, brakeKey: 0, brakeMouse: 0, brakeTouch: 0, mouse: null, touchL: 0, touchR: 0, brake: 0, c: 0,
+    crash: 0, crashes: 0, why: '', phase: 'climb', clock: 0, tTop: null, tDown: null, vmax: 0, grip: 0, roll: 0, done: false, hint: 9 };
+  // how sharply the road bends, every 2 m, and the fastest you could take it (for the warnings)
+  const KS = 2, KN = Math.ceil(finish / KS) + 80, kap = new Float32Array(KN);
+  { const A = mkPose(), B = mkPose(); for (let i = 0; i < KN; i++) { const s = i * KS; at(Math.max(0, s - 4), A); at(s + 4, B); kap[i] = (A.r.x * (B.t.x - A.t.x) + A.r.z * (B.t.z - A.t.z)) / 8; } }
+  const kapAt = s => kap[Math.max(0, Math.min(KN - 1, Math.round(s / KS)))];
+  const fmt = t => t == null ? '–' : Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
+  st.s = st.s0 = fromTop ? summit - 45 : 0;
+  // what is on screen: the bar at the top, the steering, the warnings, the brake button for touch, and the flash and the fade of a crash
+  const el = (id, css, html = '') => { const d = document.createElement('div'); d.id = id; d.style.cssText = css; d.innerHTML = html; document.body.appendChild(d); return d; };
+  const bar = el('dhbar', 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:3;font:13px/1.3 -apple-system,Segoe UI,sans-serif;letter-spacing:.04em;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.6);white-space:nowrap;text-align:center');
+  const warn = el('dhwarn', 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:3;font:600 22px/1.2 -apple-system,Segoe UI,sans-serif;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.7);text-align:center;pointer-events:none;opacity:0;transition:opacity .25s');
+  const steer = el('dhsteer', 'position:fixed;left:50%;bottom:172px;transform:translateX(-50%);z-index:3;width:180px;height:16px;pointer-events:none;opacity:.85',
+    '<div style="position:absolute;left:0;right:0;top:7px;height:2px;border-radius:1px;background:rgba(255,255,255,.35)"></div><div style="position:absolute;left:50%;top:2px;width:2px;height:12px;margin-left:-1px;background:rgba(255,255,255,.5)"></div><div id="dhdot" style="position:absolute;left:50%;top:3px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:#ffcf8f;box-shadow:0 0 8px rgba(255,190,110,.8)"></div><div id="dhbrk" style="position:absolute;left:50%;top:20px;transform:translateX(-50%);font:600 11px -apple-system,sans-serif;letter-spacing:.1em;color:#ff8a7a;opacity:0">BRAKING</div>');
+  const fx = el('dhfx', 'position:fixed;inset:0;z-index:7;pointer-events:none;background:#000;opacity:0;display:flex;align-items:center;justify-content:center;font:600 24px -apple-system,Segoe UI,sans-serif;color:#fff');
+  const brakeBtn = TOUCH ? el('dhbtn', 'position:fixed;right:18px;bottom:130px;z-index:4;width:84px;height:84px;border-radius:50%;background:rgba(160,30,30,.75);border:2px solid rgba(255,255,255,.5);color:#fff;font:600 14px -apple-system,sans-serif;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none', 'Brake') : null;
+  if (brakeBtn) { const on = v => e => { e.preventDefault(); e.stopPropagation(); S.brakeTouch = v; }; brakeBtn.addEventListener('pointerdown', on(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) brakeBtn.addEventListener(t, on(0)); }
+  // the controls
+  const keyOf = e => e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' ? 'L' : e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' ? 'R' : e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === ' ' ? 'B' : null;
+  const key = (e, down) => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return false; const k = keyOf(e); if (!k) return false;
+    if (k === 'L') S.keyL = down ? 1 : 0; else if (k === 'R') S.keyR = down ? 1 : 0; else S.brakeKey = down ? 1 : 0; if (k !== 'B') S.mouse = null; if (e.key === ' ') e.preventDefault(); return true; };
+  addEventListener('keyup', e => key(e, false)); addEventListener('blur', () => { S.keyL = S.keyR = S.brakeKey = S.brakeMouse = S.touchL = S.touchR = 0; });
+  const cv = $('c'); let mx0 = null;
+  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; if (mx0 === null) mx0 = e.clientX; if (S.mouse === null && Math.abs(e.clientX - mx0) < 30) return; mx0 = e.clientX;
+    const x = (e.clientX - innerWidth / 2) / (innerWidth * 0.3); S.mouse = Math.max(-1, Math.min(1, Math.abs(x) < 0.03 ? 0 : x)); });
+  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { S.mouse = null; mx0 = null; } });
+  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (!e.button) S.brakeMouse = 1; return; } const left = e.clientX < innerWidth / 2; if (left) S.touchL = 1; else S.touchR = 1; e.target.dataset.side = left ? 'L' : 'R'; });
+  const lift = e => { if (e.pointerType === 'mouse') { S.brakeMouse = 0; return; } S.touchL = S.touchR = 0; };
+  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
+  // sounds: tyres squealing at the edge of their grip, and the crash
+  let squeal = null;
+  const sound = () => { if (!audio) return null; if (!squeal) { const s = audio.ac.createBufferSource(); s.buffer = audio.buf; s.loop = true; const f = audio.ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 9;
+      const g = audio.ac.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(audio.amb); s.start(); squeal = { f, g }; } return squeal; };
+  const thud = () => { if (!audio) return; const ac = audio.ac, t = ac.currentTime, s = ac.createBufferSource(); s.buffer = audio.buf; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.6);
+    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); s.connect(f).connect(g).connect(audio.amb); s.start(t, Math.random()); s.stop(t + 1); };
+  const crash = why => { if (S.crash > 0 || S.done) return; S.crash = 3.4; S.crashes++; S.why = why; S.v0 = st.v; S.psi0 = S.psi; S.lat0 = S.lat; S.roll0 = S.roll; st.v = 0; thud();
+    fx.style.background = '#b02020'; fx.style.opacity = 0.55; fx.textContent = ''; lapSay(S.crashes === 1 ? 'You came off' : 'Crash ' + S.crashes, why, false, 3); };
+  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) {} };
+  const arrive = () => {
+    S.done = true; S.tDown = S.clock - S.tTop; const total = S.tTop != null && !fromTop ? S.clock : null;
+    const newBest = !(best.down <= S.tDown); if (newBest) best.down = S.tDown; if (S.tClimb != null && !(best.climb <= S.tClimb)) best.climb = S.tClimb; if (total != null && !(best.total <= total)) best.total = total;
+    if (!S.crashes && !(best.clean <= S.tDown)) best.clean = S.tDown; best.rides = (best.rides || 0) + 1; save();
+    lapSay(S.crashes ? S.crashes + ' crash' + (S.crashes === 1 ? '' : 'es') : 'No crashes', 'Down in ' + fmt(S.tDown), true, 8);
+    setTimeout(() => { if (!st.stopped) stopRide(); card(newBest, total); }, 4500); };
+  const card = (newBest, total) => {
+    const c = el('dhdone', 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:12;width:min(380px,calc(100vw - 36px));box-sizing:border-box;padding:22px;border-radius:18px;background:rgba(20,16,12,.93);border:1px solid rgba(255,255,255,.3);color:#fff;text-align:center;font:14px/1.45 -apple-system,Segoe UI,sans-serif;backdrop-filter:blur(8px)');
+    const row = (a, b) => `<div style="display:flex;justify-content:space-between;padding:5px 0;border-top:1px solid rgba(255,255,255,.12)"><span style="opacity:.7">${a}</span><b style="font-weight:600">${b}</b></div>`;
+    c.innerHTML = `<div style="font-size:13px;opacity:.7;letter-spacing:.08em;text-transform:uppercase">Downhill challenge</div><div style="font-size:34px;font-weight:700;margin:4px 0 2px">${fmt(S.tDown)}</div><div style="opacity:.8;margin-bottom:12px">${newBest ? (best.rides > 1 ? 'Your fastest descent yet' : 'Your first time down') : 'Your best: ' + fmt(best.down)}</div>`
+      + row('Crashes', S.crashes) + row('Top speed', Math.round(S.vmax * 3.6) + ' km/h') + (S.tClimb != null ? row('The climb', fmt(S.tClimb) + (best.climb === S.tClimb && best.rides > 1 ? ' · best' : '')) : '') + (total != null ? row('Bottom to bottom', fmt(total)) : '') + (best.clean != null ? row('Best with no crashes', fmt(best.clean)) : '')
+      + `<div style="margin-top:16px"><button id="dh-again" style="font:inherit;border:0;border-radius:999px;padding:10px 18px;background:#ffcf8f;color:#2a1b0a;font-weight:600;cursor:pointer;margin:0 4px 8px">Ride down again</button><button id="dh-bottom" style="font:inherit;border:1px solid rgba(255,255,255,.4);border-radius:999px;padding:9px 16px;background:none;color:#fff;cursor:pointer;margin:0 4px 8px">From the bottom</button></div><button id="dh-close" style="font:inherit;font-size:12px;border:0;background:none;color:#fff;opacity:.6;cursor:pointer;text-decoration:underline">Ride summary</button>`;
+    c.querySelector('#dh-again').onclick = () => { location.search = '?challenge=downhill&from=top'; };
+    c.querySelector('#dh-bottom').onclick = () => { location.search = '?challenge=downhill'; };
+    c.querySelector('#dh-close').onclick = () => c.remove(); };
+  const A = mkPose(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
+  return { finish, summit, S, best, key, kapAt,
+    // speed on this road: all of the hill both ways (no feathered brakes on the descents), the rider's own brakes, and grass if you are on it
+    speed(v, climb, dt) {
+      if (S.crash > 0 || S.done) return S.done ? Math.max(0, v - 4 * dt) : 0;
+      const off = Math.abs(S.lat) > TAR ? 0.5 + 0.05 * v : 0, slow = v > 0.05 ? MASS * (BRAKE * S.brake + off) : 0;
+      const force = st.power / Math.max(v, 2) - MASS * 9.81 * (climb + 0.004) - 0.5 * 1.2 * 0.3 * v * v - slow;
+      return Math.max(0, Math.min(27, v + force / MASS * dt)); },
+    step(dt) {
+      if (st.stopped && !S.done) return;
+      if (!$('loading') && !S.done) S.clock += dt;
+      // where we are: the summit, then the line
+      if (S.phase === 'climb' && st.s >= summit) { S.phase = 'descent'; S.tTop = S.clock; if (!fromTop) S.tClimb = S.clock;
+        lapSay(fromTop ? 'The clock is running' : 'Climb ' + fmt(S.tClimb) + (best.climb != null ? ' · best ' + fmt(best.climb) : ''), fromTop ? 'Go!' : stages[2] ? stages[2].name + ': now down' : 'The summit: now down', true, 5); }
+      if (!S.done && st.s >= finish) arrive();
+      if (S.done) { st.s = Math.min(st.s, finish + 30); }
+      // the controls: keys ease in and out, the mouse and a finger are direct; the brake comes on quickly
+      const keys = S.keyR - S.keyL || S.touchR - S.touchL;
+      S.ku += ((keys) - S.ku) * Math.min(1, dt * (keys ? 3.2 : 6));
+      const want = S.mouse !== null && !keys ? S.mouse : S.ku;
+      S.u += (want - S.u) * Math.min(1, dt * 14);
+      const bw = Math.max(S.brakeKey, S.brakeMouse, S.brakeTouch); S.brake += (bw - S.brake) * Math.min(1, dt * (bw ? 8 : 10));
+      if (S.crash > 0) { S.crash -= dt; const f = 1 - S.crash / 3.4;
+        fx.style.background = f < 0.12 ? '#b02020' : '#000'; fx.style.opacity = f < 0.12 ? 0.55 * (1 - f / 0.12) : f > 0.68 ? Math.min(1, (f - 0.68) / 0.12) * (f > 0.92 ? (1 - f) / 0.08 : 1) : 0;
+        fx.textContent = f > 0.74 && f < 0.95 ? 'Back on the bike…' : '';
+        if (S.crash <= 0) { S.lat = Math.sign(S.lat0) * Math.min(1.2, Math.abs(S.lat0)); S.psi = 0; S.u = S.ku = 0; S.roll = 0; st.v = 1.5; fx.style.opacity = 0; } }
+      else if (!S.done) {
+        // steering: you can only turn as tightly as the tyres grip, and braking takes some of the grip
+        const v = st.v, aB = BRAKE * S.brake * (v > 0.5 ? 1 : 0), aLat = Math.sqrt(Math.max(0.5, MU * MU - aB * aB)), cmax = Math.min(0.11, aLat / Math.max(v * v, 1));
+        S.c = S.u * cmax; S.grip = Math.abs(S.c) * v * v / MU;
+        let ds = v * dt; const n = Math.max(1, Math.ceil(ds / 0.25)); ds /= n;
+        for (let i = 0; i < n; i++) { const k = kapAt(st.s - v * dt + (i + 0.5) * ds); S.psi += (S.c - k) * ds; S.lat += Math.sin(S.psi) * ds; }
+        if (Math.abs(S.u) < 0.05) S.psi -= S.psi * Math.min(1, dt * 0.4);              // hands quiet: the bike runs straight on its own, more or less
+        S.psi = Math.max(-1.2, Math.min(1.2, S.psi));
+        if (Math.abs(S.lat) > EDGE && v > 2.5) crash(v > 12 ? 'Too fast into the bend' : 'Off the road');
+        else if (Math.abs(S.lat) > EDGE) { S.lat = Math.sign(S.lat) * EDGE; S.psi *= 0.5; }
+        S.vmax = Math.max(S.vmax, v);
+        const sq = sound(); if (sq) { const g = Math.max(0, (S.grip - 0.8) / 0.2) * Math.min(1, v / 8) * 0.12 + (aB > 4 && v > 6 ? 0.03 : 0); sq.g.gain.setTargetAtTime(g, audio.ac.currentTime, 0.05); sq.f.frequency.setTargetAtTime(1900 + 900 * S.grip, audio.ac.currentTime, 0.1); }
+      }
+      if (S.crash > 0 && squeal) squeal.g.gain.setTargetAtTime(0, audio.ac.currentTime, 0.03);
+      // a warning for the sharp bends ahead, and how fast you can take them
+      let msg = '';
+      if (!S.done && S.crash <= 0) { const v = st.v, look = Math.max(60, v * v / 8 + 50); let kmax = 0, at0 = 0;
+        for (let d = 15; d < look; d += 4) { const k = kapAt(st.s + d); if (Math.abs(k) > Math.abs(kmax)) { kmax = k; at0 = d; } }
+        const r = 1 / Math.max(1e-4, Math.abs(kmax)), safe = Math.sqrt(MU * 0.8 * r);
+        if ((r < 32 && v > safe * 0.7) || (r < 70 && v > safe * 0.97)) { const hard = v > safe * 1.1 && (v * v - safe * safe) / (2 * BRAKE * 0.8) > at0 - 30;
+          msg = `<div style="font-size:30px">${kmax > 0 ? '↱' : '↰'}</div>${r < 30 ? 'Hairpin' : 'Sharp bend'} ${kmax > 0 ? 'right' : 'left'} · ${Math.round(safe * 3.6)} km/h${hard ? '<div style="color:#ff8a7a;font-size:18px;margin-top:4px">Brake!</div>' : ''}`; } }
+      if (warn.dataset.m !== msg) { warn.dataset.m = msg; if (msg) warn.innerHTML = msg; warn.style.opacity = msg ? 1 : 0; }
+      // the bar at the top
+      S.hint -= dt;
+      const t = S.phase === 'climb' && fromTop ? '<b style="font-weight:600">Roll over the top to start the clock</b>' : S.phase === 'climb' ? `<b style="font-weight:600">The climb</b> · ${((summit - st.s) / 1000).toFixed(1)} km to the summit · ${fmt(S.clock)} <span id="dh-skip" style="margin-left:8px;padding:2px 9px;border:1px solid rgba(255,255,255,.5);border-radius:999px;font-size:11px;cursor:pointer;pointer-events:auto">Skip to the top</span>`
+        : `<span style="font-size:28px;font-weight:700;font-variant-numeric:tabular-nums">${fmt(S.done ? S.tDown : S.clock - S.tTop)}</span><br><span style="opacity:.85">${((finish - Math.min(st.s, finish)) / 1000).toFixed(1)} km to go · ${S.crashes} crash${S.crashes === 1 ? '' : 'es'}${best.down != null ? ' · best ' + fmt(best.down) : ''}</span>`;
+      const h = t + (S.hint > 0 ? `<div style="opacity:.75;font-size:12px;margin-top:4px">${TOUCH ? 'Hold either side of the screen to steer · Brake button' : 'Steer with ← → or the mouse · brake with ↓, Space or the mouse button'}</div>` : '');
+      if (bar.dataset.h !== h) { bar.dataset.h = h; bar.innerHTML = h; const sk = bar.querySelector('#dh-skip'); if (sk) sk.onclick = e => { e.stopPropagation(); location.search = '?challenge=downhill&from=top'; }; }
+      if (S.phase === 'descent' && S.hint < -100) S.hint = 0;
+      $('dhdot').style.left = (50 + S.u * 46) + '%'; $('dhbrk').style.opacity = S.brake > 0.2 ? 1 : 0;
+    },
+    // the view: where you are across the road, which way you are pointing, leaning into your own line; or the fall
+    camera(pose, dt) {
+      const v = st.v, f = S.crash > 0 ? 1 - S.crash / 3.4 : -1;
+      body.visible = f < 0.04;                            // the bike goes from under you
+      const roll = f >= 0 ? 0 : Math.atan(v * v * S.c / 9.81) * 0.8; S.roll += (roll - S.roll) * Math.min(1, dt * 6);
+      const psi = f >= 0 ? S.psi0 : S.psi, ca = Math.cos(psi), sa = Math.sin(psi);
+      dir.set(pose.t.x * ca + pose.r.x * sa, 0, pose.t.z * ca + pose.r.z * sa).normalize();
+      camera.position.copy(pose.p).addScaledVector(pose.r, f >= 0 ? S.lat0 : S.lat); camera.position.y += PH.h;
+      at(st.s + 9 * ca, A); const ly = A.p.y + PH.look;
+      if (f >= 0) {                                       // thrown forward and down, rolling over, then lying in the grass looking at the sky
+        const k = Math.min(1, f / 0.22), e = 1 - (1 - k) ** 3, slide = Math.min(1, (S.v0 || 0) / 12);
+        camera.position.addScaledVector(dir, (2 + 4 * slide) * e); camera.position.y -= (PH.h - 0.3) * e;
+        const fwd = camera.position.clone().addScaledVector(dir, 6); fwd.y = ly; const back = pose.p.clone().addScaledVector(pose.t, -3); back.y += 0.4; const tgt = fwd.lerp(back, e);      // ending up looking back at the road you came off
+        camera.lookAt(tgt); camera.rotateZ((S.lat0 > 0 ? -1 : 1) * 1.15 * e + Math.sin(f * 40) * 0.15 * (1 - k)); return; }
+      const rough = Math.abs(S.lat) > TAR ? Math.min(1, v / 6) : 0;
+      if (rough) { camera.position.y += (Math.random() - 0.5) * 0.05 * rough; camera.position.addScaledVector(pose.r, (Math.random() - 0.5) * 0.04 * rough); }
+      const look = camera.position.clone().addScaledVector(dir, 9); look.y = ly;
+      camera.lookAt(look); camera.rotateZ(-S.roll); }
+  };
+})() : null;
+st.downhill = DH;                                           // for testing
 // the menu: one button, the M key, and a click on the scenery closes it. The ride log shares its corner, so only one is open.
 let toastT = 0;
 const toast = t => { $('toast').textContent = t; $('toast').style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').style.opacity = 0; }, 1600); };
@@ -5184,7 +5328,7 @@ const finishLap = () => {
 };
 function stepLap(dt) {
   lapPost.step(dt);
-  if (SCENERY !== null || JOURNEY) { if (JOURNEY && lap.sayT > 0 && (lap.sayT -= dt) <= 0) $('lapsay').classList.remove('on'); return; }
+  if (SCENERY !== null || JOURNEY || CHALLENGE) { if ((JOURNEY || CHALLENGE) && lap.sayT > 0 && (lap.sayT -= dt) <= 0) $('lapsay').classList.remove('on'); return; }
   const p = (((st.s - START) % LEN) + LEN) % LEN;
   if (lap.sayT > 0 && (lap.sayT -= dt) <= 0) $('lapsay').classList.remove('on');
   if (lap.p === null) lap.p = p;                           // just skipped: pick the road up from here, no lap running
@@ -5600,7 +5744,7 @@ const physics = (v, climb, dt) => {
 
 /* ---------- ride together: friends on the same road, by a private link (together.js) ---------- */
 // your own world: the road goes to it once it is made; problems with it are shown, ready to hand to whoever made it; and its folder is watched
-if (JOURNEY) { passW.setRoad(P, LEN, LANE, st.s); st.world = passW; }      // a journey: the road goes to its world, starting where the last ride stopped
+if (JOURNEY || CHALLENGE) { passW.setRoad(P, LEN, LANE, st.s); st.world = passW; }      // a journey: the road goes to its world, starting where the last ride stopped
 if (USERW) {
   passW.setRoad(P, LEN, LANE, st.s); st.world = passW;                      // (for testing)
   const ui = myWorlds.panel({ toast, current: USERW, closeAll: () => { setMenu(false); setDevices(false); setWorkouts(false); $('help').hidden = true; $('places').hidden = true; } });
@@ -5625,6 +5769,7 @@ function tick() {
   at(st.s, pose);
   const v = st.v;
   st.v = physics(v, pose.t.y, dt);
+  if (DH) st.v = DH.speed(v, pose.t.y, dt);
   if (st.game) st.v = st.game.speed(v, dt);               // Present Run: speed follows how hard you pedal against your own usual effort, not your weight or the hill
   if (SCENERY !== null) {
     st.v = v + (5 - v) * Math.min(1, dt);                 // a steady 18 km/h, whatever the gradient
@@ -5645,6 +5790,7 @@ function tick() {
   }
   st.s = (st.s + st.v * dt) % LEN;
   if (JM) JM.step(dt);
+  if (DH) DH.step(dt);
   if (stepSeason) stepSeason();
   grade += (pose.t.y * 100 - grade) * Math.min(1, dt * 2);
 
@@ -5662,6 +5808,7 @@ function tick() {
   if (st.game) st.game.fly(camera.position, look, pose, ahead, dt);                    // and, high enough, out over the mountains
   camera.lookAt(look);
   camera.rotateZ(-lean + (st.game ? st.game.roll : 0));
+  if (DH) DH.camera(pose, dt);
   body.position.copy(camera.position); body.quaternion.copy(camera.quaternion);          // the bike stays facing the road
   if (st.game) st.game.step(dt);
   if (gaze.far && performance.now() - gaze.far.at > 2500) gaze.far = null;          // the phone went quiet without saying it had let go: come back to the road
@@ -5759,7 +5906,7 @@ function tick() {
   if (st0.seaN) st0.seaN.offset.set(uTime.value * 0.009, uTime.value * 0.016);      // the swell moves
   if (PASS) passW.render(); else composer.render();
   if (first && !$('loading').classList.contains('hint')) { $('loading').classList.add('hint'); $('loadmsg').textContent = 'Ready · click to ride'; }   // the world is built: say so, and that a click skips the wait
-  if (first && performance.now() >= (window.quoteUntil || 0) && !(INWORLD && passW.busy && performance.now() < (JOURNEY ? 90000 : 60000))) { first = false; $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 900); }
+  if (first && performance.now() >= (window.quoteUntil || 0) && !(INWORLD && passW.busy && performance.now() < (JOURNEY || CHALLENGE ? 90000 : 60000))) { first = false; $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 900); }
   requestAnimationFrame(tick);
 }
 tick();
```

### Tilt steering (`git show 5c49bcf -- index.html remote/`, complete)

```diff
diff --git a/index.html b/index.html
index 3e2caf2..b6d7b72 100644
--- a/index.html
+++ b/index.html
@@ -3815,7 +3815,7 @@ const DH = CHALLENGE && passW.route ? (() => {
   const finish = bi * LEN / N - 40, summit = stages[2] ? stages[2].at : finish * 0.45, MU = 0.85 * 9.81, TAR = 3, EDGE = 5.6, BRAKE = 7;
   const fromTop = new URLSearchParams(location.search).get('from') === 'top';
   let best = {}; try { best = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
-  const S = { lat: 0, psi: 0, u: 0, ku: 0, keyL: 0, keyR: 0, brakeKey: 0, brakeMouse: 0, brakeTouch: 0, mouse: null, touchL: 0, touchR: 0, brake: 0, c: 0,
+  const S = { lat: 0, psi: 0, u: 0, ku: 0, keyL: 0, keyR: 0, brakeKey: 0, brakeMouse: 0, brakeTouch: 0, mouse: null, touchL: 0, touchR: 0, brake: 0, c: 0, phone: 0, brakePhone: 0, phoneAt: -1e9,
     crash: 0, crashes: 0, why: '', phase: 'climb', clock: 0, tTop: null, tDown: null, vmax: 0, grip: 0, roll: 0, done: false, hint: 9 };
   // how sharply the road bends, every 2 m, and the fastest you could take it (for the warnings)
   const KS = 2, KN = Math.ceil(finish / KS) + 80, kap = new Float32Array(KN);
@@ -3837,6 +3837,7 @@ const DH = CHALLENGE && passW.route ? (() => {
   const key = (e, down) => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return false; const k = keyOf(e); if (!k) return false;
     if (k === 'L') S.keyL = down ? 1 : 0; else if (k === 'R') S.keyR = down ? 1 : 0; else S.brakeKey = down ? 1 : 0; if (k !== 'B') S.mouse = null; if (e.key === ' ') e.preventDefault(); return true; };
   addEventListener('keyup', e => key(e, false)); addEventListener('blur', () => { S.keyL = S.keyR = S.brakeKey = S.brakeMouse = S.touchL = S.touchR = 0; });
+  const phoneOn = () => performance.now() - S.phoneAt < 1500;      // the phone remote: steering by tilt, a thumb on its screen to brake
   const cv = $('c'); let mx0 = null;
   cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; if (mx0 === null) mx0 = e.clientX; if (S.mouse === null && Math.abs(e.clientX - mx0) < 30) return; mx0 = e.clientX;
     const x = (e.clientX - innerWidth / 2) / (innerWidth * 0.3); S.mouse = Math.max(-1, Math.min(1, Math.abs(x) < 0.03 ? 0 : x)); });
@@ -3870,6 +3871,8 @@ const DH = CHALLENGE && passW.route ? (() => {
     c.querySelector('#dh-close').onclick = () => c.remove(); };
   const A = mkPose(), dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
   return { finish, summit, S, best, key, kapAt,
+    // from the phone: how far it is tilted (-1 left to 1 right) and whether a thumb is on it. Silence for a second and a half lets go of both.
+    phone(x, b) { const first = !phoneOn(); S.phone = Math.max(-1, Math.min(1, x)); S.brakePhone = b ? 1 : 0; S.phoneAt = performance.now(); if (first) S.hint = 6; return first; },
     // speed on this road: all of the hill both ways (no feathered brakes on the descents), the rider's own brakes, and grass if you are on it
     speed(v, climb, dt) {
       if (S.crash > 0 || S.done) return S.done ? Math.max(0, v - 4 * dt) : 0;
@@ -3885,11 +3888,12 @@ const DH = CHALLENGE && passW.route ? (() => {
       if (!S.done && st.s >= finish) arrive();
       if (S.done) { st.s = Math.min(st.s, finish + 30); }
       // the controls: keys ease in and out, the mouse and a finger are direct; the brake comes on quickly
-      const keys = S.keyR - S.keyL || S.touchR - S.touchL;
+      const keys = S.keyR - S.keyL || S.touchR - S.touchL, ph = phoneOn();
+      if (!ph) S.phone = S.brakePhone = 0;
       S.ku += ((keys) - S.ku) * Math.min(1, dt * (keys ? 3.2 : 6));
-      const want = S.mouse !== null && !keys ? S.mouse : S.ku;
+      const want = keys ? S.ku : ph ? S.phone : S.mouse !== null ? S.mouse : S.ku;
       S.u += (want - S.u) * Math.min(1, dt * 14);
-      const bw = Math.max(S.brakeKey, S.brakeMouse, S.brakeTouch); S.brake += (bw - S.brake) * Math.min(1, dt * (bw ? 8 : 10));
+      const bw = Math.max(S.brakeKey, S.brakeMouse, S.brakeTouch, S.brakePhone); S.brake += (bw - S.brake) * Math.min(1, dt * (bw ? 8 : 10));
       if (S.crash > 0) { S.crash -= dt; const f = 1 - S.crash / 3.4;
         fx.style.background = f < 0.12 ? '#b02020' : '#000'; fx.style.opacity = f < 0.12 ? 0.55 * (1 - f / 0.12) : f > 0.68 ? Math.min(1, (f - 0.68) / 0.12) * (f > 0.92 ? (1 - f) / 0.08 : 1) : 0;
         fx.textContent = f > 0.74 && f < 0.95 ? 'Back on the bike…' : '';
@@ -3920,7 +3924,7 @@ const DH = CHALLENGE && passW.route ? (() => {
       S.hint -= dt;
       const t = S.phase === 'climb' && fromTop ? '<b style="font-weight:600">Roll over the top to start the clock</b>' : S.phase === 'climb' ? `<b style="font-weight:600">The climb</b> · ${((summit - st.s) / 1000).toFixed(1)} km to the summit · ${fmt(S.clock)} <span id="dh-skip" style="margin-left:8px;padding:2px 9px;border:1px solid rgba(255,255,255,.5);border-radius:999px;font-size:11px;cursor:pointer;pointer-events:auto">Skip to the top</span>`
         : `<span style="font-size:28px;font-weight:700;font-variant-numeric:tabular-nums">${fmt(S.done ? S.tDown : S.clock - S.tTop)}</span><br><span style="opacity:.85">${((finish - Math.min(st.s, finish)) / 1000).toFixed(1)} km to go · ${S.crashes} crash${S.crashes === 1 ? '' : 'es'}${best.down != null ? ' · best ' + fmt(best.down) : ''}</span>`;
-      const h = t + (S.hint > 0 ? `<div style="opacity:.75;font-size:12px;margin-top:4px">${TOUCH ? 'Hold either side of the screen to steer · Brake button' : 'Steer with ← → or the mouse · brake with ↓, Space or the mouse button'}</div>` : '');
+      const h = t + (S.hint > 0 ? `<div style="opacity:.75;font-size:12px;margin-top:4px">${phoneOn() ? 'Steering from your phone · tilt it like handlebars, a thumb on the screen brakes' : TOUCH ? 'Hold either side of the screen to steer · Brake button' : 'Steer with ← → or the mouse · brake with ↓, Space or the mouse button · or tilt your phone (Devices → Gear shifter)'}</div>` : '');
       if (bar.dataset.h !== h) { bar.dataset.h = h; bar.innerHTML = h; const sk = bar.querySelector('#dh-skip'); if (sk) sk.onclick = e => { e.stopPropagation(); location.search = '?challenge=downhill&from=top'; }; }
       if (S.phase === 'descent' && S.hint < -100) S.hint = 0;
       $('dhdot').style.left = (50 + S.u * 46) + '%'; $('dhbrk').style.opacity = S.brake > 0.2 ? 1 : 0;
diff --git a/remote/README.md b/remote/README.md
index 952d988..1a6a933 100644
--- a/remote/README.md
+++ b/remote/README.md
@@ -3,6 +3,7 @@
 Lets a rider use their phone as a gear shifter while the ride runs on a laptop.
 
 - `remote.html` is the phone page, opened from the QR code. Both sides remember the pairing code (the laptop and the phone each keep it in local storage), so a phone paired once connects again on the next ride without scanning; the laptop listens for it slowly until it hears from it. "Pair a different phone" makes a new code.
+- On the downhill challenge the phone shows **Steer by tilting the phone**: hold it like handlebars and tilt it, a thumb on the screen brakes. It sends `steer:<-100..100>:<0|1>` about eight times a second; the ride lets go of the steering and the brake if it hears nothing for a second and a half.
 - `remote-laptop.js` is added to the ride when it is published. It shows the pairing code and acts on taps.
 - `server/index.ts` is a small relay on Spacefast's Zero runtime. The phone posts taps under a one-off pairing code; the laptop asks for new ones. Taps are kept for a minute. It also carries what the ride is doing back to the phone (gear, weather, pacer, sound, and the ride's totals and lap times once stopped), and, when the phone asks after a stop, the ride file: gzipped, in parts, and cleared from the relay as soon as the phone has it.
 
diff --git a/remote/remote-laptop.js b/remote/remote-laptop.js
index 000e120..02ae825 100644
--- a/remote/remote-laptop.js
+++ b/remote/remote-laptop.js
@@ -45,7 +45,7 @@
   if ($('c')) $('c').addEventListener('click', closeCode);
   const show = t => { if (ride().toast) ride().toast(t); };   // each tap is confirmed with the ride's own toast
   const state = () => ({ gear: +(($('gval') || {}).textContent || '').replace(/\D/g, '') || null, trainer: !!(ride().bike && ride().bike.point),
-    weather: (document.querySelector('#wx .on') || {}).textContent || '', weathers: [...document.querySelectorAll('#wx button')].map(b => [b.dataset.w, b.textContent]),
+    downhill: !!ride().downhill, weather: (document.querySelector('#wx .on') || {}).textContent || '', weathers: [...document.querySelectorAll('#wx button')].map(b => [b.dataset.w, b.textContent]),
     pacer: ride().pacer.on ? ride().pacer.watts : 0, watts: ride().pacer.watts, wait: !!ride().pacer.wait, stopped: !!ride().stopped,
     snd: ride().snd ? { world: ride().snd.world, music: ride().snd.music, wv: Math.round(ride().snd.wv * 100), mv: Math.round(ride().snd.mv * 100) } : null,
     // once stopped, what the ride came to, for the phone's summary
@@ -95,6 +95,9 @@
   const look = a => { const m = /^look:(off|(-?\d+):(-?\d+))$/.exec(a); if (!m || !ride().lookTo) return undefined;
     if (m[1] === 'off') { ride().lookTo(null); looking = false; return ''; }
     ride().lookTo(+m[2], +m[3]); const first = !looking; looking = true; return first ? 'Looking around · from your phone' : ''; };
+  // steer:-35:1 from the phone's steering view (tilt, as a percentage, and whether a thumb is braking). Only the first is announced.
+  const steer = a => { const m = /^steer:(-?\d+):([01])$/.exec(a); if (!m) return undefined; const d = ride().downhill; if (!d) return '';
+    return d.phone(+m[1] / 100, m[2] === '1') ? 'Steering from your phone' : ''; };
   const poll = async () => {
     inflight++;
     try {
@@ -103,7 +106,7 @@
       for (const t of j.taps) {
         if (t.at <= after) continue;                        // already acted on by the overlapping ask
         after = t.at;
-        const lk = look(t.action);
+        const sr = steer(t.action), lk = sr !== undefined ? sr : look(t.action);
         const named = /^weather:/.test(t.action) && document.querySelector('#wx [data-w="' + t.action.slice(8) + '"]');   // a weather picked by name
         const did = named ? (named.click(), 'Weather: ' + named.textContent) : act[t.action] ? act[t.action]() : lk !== undefined ? lk : sound(t.action), took = Math.max(0, Date.now() + skew - t.at);
         if (t.action !== 'hello' && lk === undefined) { taps++; sum += took; }
diff --git a/remote/remote.html b/remote/remote.html
index d02f32a..b100525 100644
--- a/remote/remote.html
+++ b/remote/remote.html
@@ -50,6 +50,16 @@
   button:active, button.hit { background: #ffcf8f; color: #2a1b0a; border-color: #ffcf8f; }
   .gears button { font-size: 64px; font-weight: 300; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
   .gears small { font-size: 13px; letter-spacing: .14em; text-transform: uppercase; opacity: .7; }
+  #b-steer { background: #b02020; border-color: #ff8a7a; font-size: 18px; font-weight: 600; padding: 18px 8px; } #b-steer[hidden] { display: none; }
+  /* the steering view: the phone held like handlebars. Tilt to steer; a thumb anywhere below the top row brakes */
+  #drive { position: fixed; inset: 0; background: #14110d; display: flex; flex-direction: column; touch-action: none;
+    padding: max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); box-sizing: border-box; }
+  #drive[hidden] { display: none; }
+  #drive .top { display: flex; gap: 8px; } #drive .top button { flex: 1; padding: 12px 6px; font-size: 14px; border-radius: 14px; }
+  #zone { flex: 1; margin-top: 10px; border-radius: 22px; border: 1px dashed rgba(255,255,255,.25); position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; }
+  #zone.on { background: #6e1616; border-color: #ff8a7a; border-style: solid; }
+  #bars { width: 72%; height: 10px; border-radius: 5px; background: #ffcf8f; box-shadow: 0 0 0 6px rgba(255,207,143,.15); transition: transform .06s linear; }
+  #zone b { font-size: 30px; font-weight: 600; letter-spacing: .02em; } #zone span { font-size: 14px; opacity: .7; text-align: center; padding: 0 18px; line-height: 1.4; }
   #stop { background: #ffcf8f; color: #2a1b0a; border-color: #ffcf8f; font-weight: 600; }
 </style>
 </head>
@@ -61,6 +71,7 @@
     <button data-a="gear-" aria-label="Gear down">−<small>easier</small></button>
     <button data-a="gear+" aria-label="Gear up">+<small>harder</small></button>
   </div>
+  <button id="b-steer" hidden>Steer by tilting the phone</button>
   <div class="look">
     <button data-a="glance:left" aria-label="Look left for a moment">◀ Look left</button>
     <button data-a="look" id="b-look" aria-label="Open the look pad">Look</button>
@@ -89,6 +100,10 @@
   <button class="line" id="su-new">New ride from here</button>
   <button class="line" id="su-restart">Restart from the start</button>
 </div>
+<div id="drive" hidden>
+  <div class="top"><button id="dr-straight">Set straight</button><button id="dr-done">Done</button></div>
+  <div id="zone"><div id="bars"></div><b id="dr-word">Brake</b><span id="dr-tip">Hold the phone like handlebars and tilt it to steer. Press anywhere here with a thumb to brake.</span></div>
+</div>
 <div id="sheet" hidden><div class="in"><h2 id="sh-title"></h2><div id="sh-body"></div><button class="done" id="sh-done">Done</button></div></div>
 <script>
   // The phone side of the remote. The pairing code comes from the QR code, after the # in the address.
@@ -164,6 +179,39 @@
     // a thumb held still sends nothing new, so repeat its position now and then: the ride takes silence to mean the phone has gone
     clearInterval(lookPad.keep); lookPad.keep = setInterval(() => { if (id !== null && pad.isConnected && performance.now() - lastAt > 900) { lastAt = performance.now(); lookSend(pad.dataset.want); } }, 300);
   };
+  // Steering by tilt, for the downhill challenge. The phone's own sense of which way is down gives the angle it is turned,
+  // in whatever way it is held; the angle when steering starts (or after Set straight) is straight ahead, and 30 degrees either
+  // way is full lock. About eight times a second the ride hears the newest angle and whether a thumb is on the brake;
+  // like the look pad, nothing queues: what goes next is always the latest. Silence lets go of the steering and the brake.
+  let tiltA = null, tiltZero = null, tiltOn = false, brakeOn = 0, steerAt = 0, steerMsg = '', steerKeep = null, steerWeak = false;
+  const onMotion = e => { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
+    const flat = Math.hypot(g.x, g.y) < 3; steerWeak = flat; if (flat) return;
+    const a = Math.atan2(g.x, g.y) * 180 / Math.PI; tiltA = tiltA == null ? a : tiltA + (((a - tiltA + 540) % 360) - 180) * 0.45;      // smoothed, the short way round
+    if (tiltZero == null) tiltZero = tiltA;
+    if (tiltOn) steerTick(); };
+  const steerVal = () => tiltA == null || tiltZero == null ? 0 : Math.max(-100, Math.min(100, Math.round(-(((tiltA - tiltZero + 540) % 360) - 180) / 30 * 100)));
+  const steerTick = (force) => {
+    const v = steerVal(), msg = 'steer:' + v + ':' + brakeOn;
+    $('bars').style.transform = 'rotate(' + (v / 100 * 30) + 'deg)';
+    $('dr-tip').textContent = steerWeak ? 'Hold the phone up, facing you, not flat.' : 'Hold the phone like handlebars and tilt it to steer. Press anywhere here with a thumb to brake.';
+    const now = performance.now();
+    if (force || (msg !== steerMsg && now - steerAt > 120) || now - steerAt > 400) { steerMsg = msg; steerAt = now; lookSend(msg); }
+  };
+  const startSteer = async () => {
+    try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission && (await DeviceMotionEvent.requestPermission()) !== 'granted') { say('The phone said no to tilt. Allow Motion & Orientation for this site.'); return; } }
+    catch (err) { say('Could not ask the phone for its tilt.'); return; }
+    if (!window.DeviceMotionEvent) { say('This phone does not tell the page how it is tilted.'); return; }
+    if (!startSteer.on) { startSteer.on = true; addEventListener('devicemotion', onMotion); }
+    tiltZero = tiltA; tiltOn = true; brakeOn = 0; $('drive').hidden = false; if (navigator.vibrate) navigator.vibrate(20);
+    clearInterval(steerKeep); steerKeep = setInterval(() => { if (tiltOn) steerTick(); }, 150);
+  };
+  const stopSteer = () => { if (!tiltOn) return; tiltOn = false; brakeOn = 0; clearInterval(steerKeep); $('drive').hidden = true; lookSend('steer:0:0'); };
+  $('b-steer').addEventListener('click', startSteer);
+  $('dr-done').addEventListener('pointerdown', e => { e.preventDefault(); stopSteer(); });
+  $('dr-straight').addEventListener('pointerdown', e => { e.preventDefault(); tiltZero = tiltA; if (navigator.vibrate) navigator.vibrate(10); steerTick(true); });
+  { const z = $('zone'), held = new Set(), set = () => { const b = held.size ? 1 : 0; if (b !== brakeOn) { brakeOn = b; z.classList.toggle('on', !!b); $('dr-word').textContent = b ? 'Braking' : 'Brake'; if (b && navigator.vibrate) navigator.vibrate(12); steerTick(true); } };
+    z.addEventListener('pointerdown', e => { e.preventDefault(); held.add(e.pointerId); set(); });
+    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) z.addEventListener(t, e => { held.delete(e.pointerId); set(); }); }
   const closeSheet = () => { if (sheetFor === 'look') { clearInterval(lookPad.keep); lookSend('look:off'); } $('sheet').hidden = true; sheetFor = ''; };
   // Done answers a fresh touch, not a click: the sheet opens under the finger, and lifting it must not close the sheet
   $('sh-done').addEventListener('pointerdown', e => { e.preventDefault(); closeSheet(); });
@@ -176,6 +224,7 @@
       $('s-pacer').textContent = s.pacer ? s.pacer + ' W' : 'off'; $('b-pacer').classList.toggle('live', !!s.pacer);
       $('s-stop').textContent = s.stopped ? 'Resume' : 'Stop';
       $('s-sound').textContent = s.snd ? [s.snd.world ? 'world' : '', s.snd.music ? 'music' : ''].filter(Boolean).join(' + ') || 'ride only' : ''; $('b-sound').classList.toggle('live', !!(s.snd && s.snd.music));
+      $('b-steer').hidden = !s.downhill || s.stopped; if (tiltOn && (!s.downhill || s.stopped)) stopSteer();
       summary(s);
     } catch (err) {}
   };
@@ -226,7 +275,7 @@
     send('hello'); document.addEventListener('visibilitychange', () => { if (!document.hidden) send('hello'); });      // back to the remote: tell the laptop we are here
     const fire = b => { if (navigator.vibrate) navigator.vibrate(15); if (b.dataset.a === 'gear+' || b.dataset.a === 'gear-') shiftNow(b.dataset.a === 'gear+'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 140); send(b.dataset.a); soon(); };
     // gears and Stop act the instant you touch them; a tap on Weather, Pacer or Sound opens its choices
-    for (const b of document.querySelectorAll('main button')) b.addEventListener('pointerdown', e => {
+    for (const b of document.querySelectorAll('main button[data-a]')) b.addEventListener('pointerdown', e => {
       e.preventDefault();
       if (b.dataset.a === 'weather' || b.dataset.a === 'pacer' || b.dataset.a === 'sound' || b.dataset.a === 'look') { if (navigator.vibrate) navigator.vibrate(10); sheet(b.dataset.a); }
       else fire(b);
diff --git a/remote/server/index.ts b/remote/server/index.ts
index 9ea77ae..9e32b3f 100644
--- a/remote/server/index.ts
+++ b/remote/server/index.ts
@@ -3,7 +3,7 @@ import { capsule, endpoint, json, redirect, string, table } from "@spacefast/zer
 // The phone remote's relay. A phone posts a tap under the pairing code shown on the laptop;
 // the laptop asks for taps newer than the last one it saw. Taps are deleted once they are a minute old.
 // It also carries what the ride is doing back to the phone, and, when asked, the ride file.
-const CODE = /^[a-z0-9]{6,12}$/, ACTION = /^(gear[+-]|weather(:[a-z]{3,12})?|pacer([+-]|:(on|off|wait|strict))?|sound:(world|music):(on|off)|vol:(world|music)[+-]|glance:(left|right)|look:(off|-?[0-9]{1,3}:-?[0-9]{1,2})|stop|resume|newride|restart|file|hello)$/;
+const CODE = /^[a-z0-9]{6,12}$/, ACTION = /^(gear[+-]|weather(:[a-z]{3,12})?|pacer([+-]|:(on|off|wait|strict))?|sound:(world|music):(on|off)|vol:(world|music)[+-]|glance:(left|right)|look:(off|-?[0-9]{1,3}:-?[0-9]{1,2})|steer:-?[0-9]{1,3}:[01]|stop|resume|newride|restart|file|hello)$/;
 
 // where Strava sends the rider back to: the sign-in page at the address the ride was opened at, which the ride tells us.
 // (Strava itself only ever sends people to the one domain the app is registered with, so a made-up address gets nowhere.)
```

### `challenges/downhill/files.json` (at `8d79c44`)

```json
[
[
"world.js",
"text/javascript"
],
[
"textures/CREDITS.txt",
"text/plain"
],
[
"textures/bark-normal.jpg",
"image/jpeg"
],
[
"textures/bark.jpg",
"image/jpeg"
],
[
"textures/ground.jpg",
"image/jpeg"
],
[
"textures/road-normal.jpg",
"image/jpeg"
],
[
"textures/road.jpg",
"image/jpeg"
],
[
"textures/rock-normal.jpg",
"image/jpeg"
],
[
"textures/rock.jpg",
"image/jpeg"
],
[
"textures/wall-normal.jpg",
"image/jpeg"
],
[
"textures/wall.jpg",
"image/jpeg"
]
]
```

### `challenges/downhill/world.js` as a diff against `journeys/highlands/world.js` (both at `8d79c44`; the full highlands file is in plan 27)

```diff
--- journeys/highlands/world.js
+++ challenges/downhill/world.js
@@ -1,8 +1,6 @@
-// The Highland journey: a world for Golden Hour Ride, made with the world kit (version 1), ridden over several days.
-// About 100 km of single-track road, made up but true to the Highlands: along a sea loch, up to a high pass, over the moor,
-// down through a great pinewood, along a dark glen with its river, round the coast road and down to a harbour village.
-// The game picks up each ride where the last one stopped. The road is far too long to build at once, so the land, the plants,
-// the walls and the houses are built in pieces just ahead of the rider and cleared away behind.
+// The downhill challenge: a world for Golden Hour Ride, made with the world kit (version 1).
+// A start by a loch, a climb with hairpins to a high pass, then about 6.5 km down: hairpins on the open mountainside, fast bends
+// through a dark pinewood, and a run along a glen to the line. Built from the Highland journey's world, on a road of its own.
 // Photo-scanned textures of stone, bark, tarmac and grass are in the textures folder (CC0, Poly Haven).
 import * as THREE from 'three';
 import { Sky } from 'three/addons/objects/Sky.js';
@@ -14,7 +12,7 @@
 import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
 import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
 
-export const name = 'Highland journey';
+export const name = 'Downhill challenge';
 
 const SUN = new THREE.Vector3(-0.78, 0.085, 0.62).normalize();          // low in the west-south-west: over the sea at the end of the road
 export const look = { sun: SUN.toArray(), sunColour: '#ffb27a', sunStrength: 0.85, sky: '#b9b4cc', ground: '#5a4838', fog: '#b8a2a8', fogDensity: 0.0003, sounds: 'pines' };
@@ -52,43 +50,42 @@
   }
 `;
 
-/* ---------- the road: seven stages, about 100 km, from a sea loch to a harbour ---------- */
-// heading in radians on the map (0 east, π/2 south); water on the left (-1) or right (1); zone picks the look of the land
+/* ---------- the road: a loch, the climb, the pass, and the long way down ---------- */
+// heading in radians on the map (0 east, π/2 south); water on the left (-1) or right (1); zone picks the look of the land.
+// pins: [from, length] of switchbacks within the stage; twist: how bendy the road is; ease: how the height changes along the stage
 const STAGES = [
-  { name: 'Loch Ruadh', note: 'Along the sea loch', len: 16000, zone: 0, y: [8, 18], h: [0.05, -0.15], wet: -1 },
-  { name: 'Bealach na Gaoithe', note: 'The climb to the pass of the wind', len: 14000, zone: 1, y: [18, 455], h: [-0.55, -0.75], pins: 3600 },
-  { name: 'An Monadh', note: 'Over the high moor', len: 10000, zone: 2, y: [455, 410], h: [0.05, 0.15] },
-  { name: 'Coille Mhòr', note: 'Down through the great pinewood', len: 15000, zone: 3, y: [410, 110], h: [0.55, 0.85] },
-  { name: 'Gleann Dubh', note: 'Along the dark glen and its river', len: 20000, zone: 4, y: [110, 30], h: [1.45, 1.75], river: 1 },
-  { name: 'Rubha nan Ròn', note: 'The coast road', len: 20000, zone: 5, y: [30, 24], h: [2.95, 3.1], wet: -1 },
-  { name: 'Port Ròn', note: 'Down to the harbour', len: 5000, zone: 6, y: [24, 2.6], h: [3.1, 3.15], wet: -1 }];
+  { name: 'Loch na Creige', note: 'The start, by the loch', len: 1600, zone: 0, y: [14, 26], h: [0.0, -0.25], wet: -1 },
+  { name: 'The climb', note: 'Up to Bealach an Fhuarain', len: 5400, zone: 1, y: [26, 430], h: [-0.45, -0.75], pins: [3000, 2200], ease: 'pow' },
+  { name: 'Bealach an Fhuarain', note: 'The summit. Now down', len: 350, zone: 2, y: [430, 426], h: [-0.55, -0.15] },
+  { name: 'The descent', note: 'Steering is everything', len: 3400, zone: 1, y: [426, 190], h: [0.0, 0.35], pins: [450, 1500], twist: 1 },
+  { name: 'Coille Dhubh', note: 'Fast through the pinewood', len: 3200, zone: 3, y: [190, 58], h: [0.45, 0.85], twist: 0.85, ease: 'cos' },
+  { name: 'Gleann na Crìche', note: 'The run to the line', len: 1400, zone: 4, y: [58, 46], h: [0.95, 1.1], river: 1, twist: 0.35 }];
 const STEP = 5.5, TOTAL = STAGES.reduce((a, s) => a + s.len, 0), STARTS = STAGES.reduce((a, s, i) => (a.push(i ? a[i - 1] + STAGES[i - 1].len : 0), a), []);
 const stageOf = s => { let i = 0; while (i < STAGES.length - 1 && s >= STARTS[i + 1]) i++; return i; };
 const ROUTE = (() => {
-  const rnd = (() => { let a = 20261224; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
-  const wav = Array.from({ length: 6 }, () => [800 + rnd() * 2600, rnd() * 6.28]);
+  const rnd = (() => { let a = 20261225; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
+  const wav = Array.from({ length: 6 }, () => [800 + rnd() * 2600, rnd() * 6.28]), tw = Array.from({ length: 3 }, (_, i) => [[300, 190, 130][i] * (0.85 + rnd() * 0.3), rnd() * 6.28]);
   const meander = s => wav.reduce((a, [l, p], i) => a + Math.sin(s / l * 6.283 + p) / (i + 1.5), 0);
+  const twisty = s => tw.reduce((a, [l, p], i) => a + Math.sin(s / l * 6.283 + p) * [0.6, 0.42, 0.25][i], 0);       // bends close together, for the descent
   const pts = []; let x = -21000, z = 3000, th = STAGES[0].h[0], legSign = 1, legLeft = 0, turning = 0;
   const hy = s => { const i = stageOf(s), st = STAGES[i], t = (s - STARTS[i]) / st.len;
-    const e = st.zone === 1 ? Math.pow(t, 2.1) : st.zone === 3 ? 0.5 - 0.5 * Math.cos(t * Math.PI) : st.zone === 6 ? Math.min(1, t / 0.9) ** 1.4 : t;
-    let y = st.y[0] + (st.y[1] - st.y[0]) * e;
-    const roll = st.zone === 2 ? 14 : st.zone === 5 ? 12 : st.zone === 1 ? 4 : st.zone === 6 ? 2 : 6;
-    return y + roll * (Math.sin(s / 1900 + 1.3) * 0.6 + Math.sin(s / 730 + 0.4) * 0.4) * Math.min(1, (s - STARTS[i]) / 1500, (STARTS[i] + st.len - s) / 1500, st.zone === 6 ? (TOTAL - 700 - s) / 600 : 1); };
+    const e = st.ease === 'pow' ? Math.pow(t, 1.25) : st.ease === 'cos' ? 0.5 - 0.5 * Math.cos(t * Math.PI) : t;
+    const y = st.y[0] + (st.y[1] - st.y[0]) * e, roll = st.zone === 2 ? 5 : st.zone === 1 ? 3 : 4;
+    return y + roll * (Math.sin(s / 1900 + 1.3) * 0.6 + Math.sin(s / 730 + 0.4) * 0.4) * Math.min(1, (s - STARTS[i]) / 600, (STARTS[i] + st.len - s) / 600); };
   for (let s = 0; s <= TOTAL; s += STEP) {
-    const i = stageOf(s), st = STAGES[i], t = (s - STARTS[i]) / st.len, nx = STAGES[i + 1], blend = nx ? THREE.MathUtils.smoothstep(s, STARTS[i] + st.len - 1500, STARTS[i] + st.len + 1500) : 0;
+    const i = stageOf(s), st = STAGES[i], t = (s - STARTS[i]) / st.len, nx = STAGES[i + 1], blend = nx ? THREE.MathUtils.smoothstep(s, STARTS[i] + st.len - 500, STARTS[i] + st.len + 500) : 0;
     let base = st.h[0] + (st.h[1] - st.h[0]) * t; if (nx) base += (nx.h[0] - base) * blend;
-    const inPins = st.pins && s > STARTS[i] + st.len - st.pins - 200 && s < STARTS[i] + st.len - 150;
-    let want = base + meander(s) * (st.zone === 0 || st.zone === 5 ? 0.42 : st.zone === 4 ? 0.3 : 0.24);
-    if (inPins) {                                     // switchbacks near the top of the pass: legs across the slope, joined by tight bends
-      if (turning > 0) { th += legSign * -2.5 * STEP / 46; turning -= STEP; if (turning <= 0) { legSign = -legSign; legLeft = 200 + rnd() * 60; } }
-      else { want = base + legSign * 1.25; th += Math.max(-0.02, Math.min(0.02, want - th)); legLeft -= STEP; if (legLeft <= 0) turning = 46; }
-    } else { legLeft = legLeft || 120; th += Math.max(-0.006, Math.min(0.006, (want - th) * 0.08)); }
-    if (Math.abs(x) > 26500) th += Math.sign(x) * (Math.cos(th) > 0 ? 0.004 : -0.004);         // stay on the map
+    const inPins = st.pins && s > STARTS[i] + st.pins[0] && s < STARTS[i] + st.pins[0] + st.pins[1], tws = st.twist || 0;
+    let want = base + meander(s) * 0.24 + twisty(s) * tws * Math.min(1, (s - STARTS[i]) / 300);
+    if (inPins) {                                     // switchbacks: legs across the slope, joined by tight bends
+      if (turning > 0) { th += legSign * -2.5 * STEP / 46; turning -= STEP; if (turning <= 0) { legSign = -legSign; legLeft = 150 + rnd() * 80; } }
+      else { want = base + legSign * 1.25; th += Math.max(-0.03, Math.min(0.03, want - th)); legLeft -= STEP; if (legLeft <= 0) turning = 46; }
+    } else { legLeft = legLeft || 120; const r = tws ? 0.1 : 0.006; th += Math.max(-r, Math.min(r, (want - th) * (tws ? 0.3 : 0.08))); }
     pts.push([x, hy(s), z]); x += Math.cos(th) * STEP; z += Math.sin(th) * STEP; }
   for (let k = 0; k < 3; k++) for (let i = 1; i < pts.length - 1; i++) pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4;      // no kinks in the climbs
   return pts; })();
 export const route = ROUTE;
-export const journey = { name: 'Highland journey', stages: STAGES.map((s, i) => ({ at: Math.round(STARTS[i] * (ROUTE.length - 1) * STEP / TOTAL), name: s.name, note: s.note, water: s.wet ? (s.wet < 0 ? 'left' : 'right') : s.river ? (s.river > 0 ? 'river-right' : 'river-left') : '' })) };   // water: for the map
+export const journey = { name: 'Downhill challenge', stages: STAGES.map((s, i) => ({ at: Math.round(STARTS[i] * (ROUTE.length - 1) * STEP / TOTAL), name: s.name, note: s.note, water: s.wet ? (s.wet < 0 ? 'left' : 'right') : s.river ? (s.river > 0 ? 'river-right' : 'river-left') : '' })) };   // water: for the map
 
 export default async function build(kit) {
   const { scene, camera, renderer, road } = kit, rand = kit.random(1979);
@@ -538,6 +535,7 @@
 
   /* ---------- along the road, built in pieces of 200 m just ahead of the rider and cleared behind ---------- */
   [rock, house, lamp, poleGeo, signFace, signPost, copeGeo, ...bladeKinds, ...Object.values(kinds).map(k => k[0]), ...pines.flat(), ...birches.flat()].forEach(g => { g.userData.shared = true; });
+  const HARB = STAGES[STAGES.length - 1].zone === 6;
   const SEGL = 200, segs = new Map(), plantsAt = new Map(), treeTiles = new Map();
   const H32 = (a, b = 0) => h2(Math.floor(a), b * 7919 + 13);                       // a fixed random number for a place along the road
   const zoneS = s => STAGES[zoneAt(Math.max(0, s) * K)].zone;
@@ -564,6 +562,22 @@
     const [c, g] = canvas(512, 160); g.fillStyle = '#1f3d2c'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#e9e4d6'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 144);
     g.fillStyle = '#f1ece0'; g.textAlign = 'center'; g.font = '600 50px sans-serif'; g.fillText(STAGES[i].name, 256, 78, 470); g.font = '26px sans-serif'; g.globalAlpha = 0.8; g.fillText(STAGES[i].note, 256, 122, 470);
     const t = texture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); made.set(i, m); return m; }; })();
+  // red boards with white chevrons on the outside of the tight bends, and banners over the road at the summit and the finish
+  const chevron = dir => { const [c, g] = canvas(256, 160); g.fillStyle = '#b81d1d'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#f4f1ea';
+    for (const x0 of [40, 110, 180]) { g.beginPath(); const a = dir > 0 ? [x0 - 22, x0 + 22] : [x0 + 22, x0 - 22]; g.moveTo(a[0], 22); g.lineTo(a[1], 80); g.lineTo(a[0], 138); g.lineTo(a[0] + (dir > 0 ? 22 : -22), 138); g.lineTo(a[1] + (dir > 0 ? 22 : -22), 80); g.lineTo(a[0] + (dir > 0 ? 22 : -22), 22); g.closePath(); g.fill(); }
+    const t = texture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); };
+  const chevMat = { 1: chevron(1), [-1]: chevron(-1) }, chevGeo = new THREE.PlaneGeometry(0.95, 0.6).translate(0, 1.15, 0.03), chevPost = new THREE.BoxGeometry(0.06, 1.2, 0.06).translate(0, 0.6, 0);
+  chevGeo.userData.shared = chevPost.userData.shared = true;
+  const bends = (() => { const out = [], A = { p: V(0, 0, 0), t: V(0, 0, 0), r: V(0, 0, 0) }, B = { p: V(0, 0, 0), t: V(0, 0, 0), r: V(0, 0, 0) };    // where the road bends tighter than 45 m, and which way
+    for (let s = 8; s < FIN - 8; s += 4) { road.at(s - 7, A); road.at(s + 7, B); const turn = A.r.x * (B.t.x - A.t.x) + A.r.z * (B.t.z - A.t.z), ang = Math.acos(clamp(A.t.x * B.t.x + A.t.z * B.t.z, -1, 1));
+      if (ang / 14 > 1 / 45) out.push([s, turn > 0 ? 1 : -1]); } return out; })();
+  const banner = (text, sub, col) => { const [c, g] = canvas(1024, 160); g.fillStyle = col; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#fff'; g.textAlign = 'center';
+    g.font = '700 74px sans-serif'; g.fillText(text, 512, sub ? 82 : 104, 980); if (sub) { g.font = '34px sans-serif'; g.globalAlpha = 0.85; g.fillText(sub, 512, 132, 980); }
+    const t = texture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }), W = 2 * TAR + 2.4;
+    const grp = new THREE.Group(), cloth = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 160 / 1024), m); cloth.position.y = 4.1; grp.add(cloth);
+    for (const x of [-W / 2, W / 2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 4.9, 8).translate(0, 2.45, 0), postMat); p.position.x = x; grp.add(p); }
+    grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.layers.set(NEAR); } }); return grp; };
+  const SUMMIT = STARTS[2] / K, BANNERS = [[SUMMIT, () => banner(STAGES[2].name, Math.round(STAGES[2].y[0]) + ' m', '#1f3d2c')], [FIN - 40, () => banner('FINISH', '', '#9a1c1c')]];
   const pastel = [[0.88, 0.86, 0.8], [0.9, 0.84, 0.66], [0.72, 0.8, 0.86], [0.88, 0.72, 0.72], [0.86, 0.86, 0.62], [0.78, 0.84, 0.74], [0.92, 0.9, 0.86]];
   const P2 = { p: V(0, 0, 0), t: V(0, 0, 0), r: V(0, 0, 0) };
   const place = (s, off, out = V(0, 0, 0)) => { road.at(s, P2); return out.set(P2.p.x + P2.r.x * off, 0, P2.p.z + P2.r.z * off); };
@@ -575,7 +589,7 @@
   const wallOn = (s, side) => { const z = zoneS(s), p = [0.5, 0.86, 0.9, 1.1, 0.55, 0.47, 0.6][z]; return fbm(s / 260, side > 0 ? 9.1 : 3.3) > p; };
   const buildSeg = k => {
     const s0 = k * SEGL, s1 = Math.min(FIN, s0 + SEGL), out = []; if (s0 >= FIN || s1 <= 0) return out;
-    const z = zoneS(s0 + 100), q = zpS(s0 + 100), quay = s1 > FIN - 520;
+    const z = zoneS(s0 + 100), q = zpS(s0 + 100), quay = HARB && s1 > FIN - 520;
     // the tarmac and the verges
     const tm = new THREE.Mesh(ribbon(s0, s1, 1.5, [-TAR, 0, TAR].map(o => [o, p => p.y + 0.04]), (off, s) => [(off + TAR) / (2 * TAR), s / 12]), tarmacMat); tm.receiveShadow = true; tm.layers.set(NEAR); scene.add(tm); out.push(tm);
     const vergeAcross = [TAR - 0.25, TAR, 3.5, 4.1, 4.8, 5.4, 6.1, 6.9, 7.7, BANK, BANK + 1.2];
@@ -604,7 +618,7 @@
     if (wallParts.length) { const w = new THREE.Mesh(mergeGeometries(wallParts), stoneMat); w.castShadow = w.receiveShadow = true; w.layers.set(NEAR); scene.add(w); out.push(w); }
     out.push(inst(copeGeo, copeMat, copes, { near: true }));
     // telegraph poles on the land side; each piece wires its own poles to the next one along
-    if (z === 0 || z === 4 || z === 5 || (z === 6 && s0 < FIN - 1500) || (z === 1 && s0 < STARTS[1] / K + 6000)) {
+    if (z === 0 || z === 4 || z === 5 || (z === 6 && s0 < FIN - 1500) || (z === 1 && s0 < (STARTS[1] + 2500) / K)) {
       const ps = []; for (let j = Math.ceil(s0 / 55); j * 55 < s1 + 55; j++) { const s = j * 55 + (H32(j, 8) - 0.5) * 10, side = landSide(s), o = side * (VERGE + 2.6), p = place(s, o), y = groundY(p.x, p.z);
         if (y < 1) { ps.push(null); continue; } ps.push({ s, m: M4(p.x, y - 0.8, p.z, yaw() + Math.PI / 2, 1, 1, 1, (H32(j, 9) - 0.5) * 0.06) }); }
       out.push(inst(poleGeo, poleMat, ps.filter(p => p && p.s >= s0 && p.s < s1)));
@@ -613,7 +627,7 @@
           for (let k2 = 0; k2 < 12; k2++) for (const t of [k2 / 12, (k2 + 1) / 12]) { const p = p0.clone().lerp(p1, t); p.y -= sag * 4 * t * (1 - t); wire.push(p.x, p.y, p.z); } } }
       if (wire.length) { const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const l = new THREE.LineSegments(wg, wireMat); scene.add(l); out.push(l); } }
     // snow poles over the pass and the moor
-    if (z === 1 || z === 2) { const sp = []; for (let j = Math.ceil(s0 / 36); j * 36 < s1; j++) { if (z === 1 && j * 36 < (STARTS[1] + 5000) / K) continue;
+    if (z === 1 || z === 2) { const sp = []; for (let j = Math.ceil(s0 / 36); j * 36 < s1; j++) { if (z === 1 && j * 36 < (STARTS[1] + 3500) / K) continue;
         for (const side of [-1, 1]) { const p = place(j * 36, side * 4.7); sp.push({ m: M4(p.x, groundY(p.x, p.z) - 0.25, p.z, 0, 1, 1, 1, (H32(j, side + 20) - 0.5) * 0.08) }); } }
       out.push(inst(snowPole, snowPoleMat, sp, { near: true })); }
     // passing places, and a sign at the start of each stage
@@ -622,6 +636,10 @@
     STAGES.forEach((st, i) => { const s = STARTS[i] / K + 40; if (i === 0 || s < s0 || s >= s1) return; const side = landSide(s), p = place(s, side * (TAR + 2.4)), y = groundY(p.x, p.z), a = Math.atan2(-P2.t.x, -P2.t.z);
       const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75).translate(0, 2.0, 0.06), stageSign(i)), posts = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(-0.9, 1.2, 0), new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(0.9, 1.2, 0)]), postMat);
       for (const m of [board, posts]) { m.position.set(p.x, y - 0.1, p.z); m.rotation.y = a; m.castShadow = true; m.layers.set(NEAR); scene.add(m); out.push(m); } });
+    const cv = []; let lastC = -99; for (const [s, dir] of bends) { if (s < s0 || s >= s1 || s - lastC < 9) continue; lastC = s; const p = place(s, -dir * (TAR + 1.7)), y = groundY(p.x, p.z);
+      cv.push({ m: M4(p.x, y - 0.05, p.z, Math.atan2(-P2.t.x, -P2.t.z)), dir }); }
+    for (const d of [1, -1]) { const l = cv.filter(c => c.dir === d); out.push(inst(chevGeo, chevMat[d], l, { near: true })); out.push(inst(chevPost, postMat, l, { near: true })); }
+    for (const [s, make] of BANNERS) if (s >= s0 && s < s1) { const b = make(); road.at(s, P2); b.position.set(P2.p.x, P2.p.y, P2.p.z); b.rotation.y = Math.atan2(-P2.t.x, -P2.t.z); /* facing the riders coming up to it */ scene.add(b); out.push(b); }
     // boulders by the road
     const rk = []; const nR = [16, 34, 40, 10, 18, 22, 4][z]; for (let j = 0; j < nR; j++) { const s = s0 + H32(k * 97 + j, 30) * SEGL, side = H32(k * 97 + j, 31) < 0.5 ? -1 : 1, o = side * (10 + Math.pow(H32(k * 97 + j, 32), 1.5) * 60), p = place(s, o), y = groundY(p.x, p.z), sz = 0.25 + Math.pow(H32(k * 97 + j, 33), 2.5) * 1.6;
       if (y < -0.5) continue; const v = 0.6 + H32(k * 97 + j, 34) * 0.35; rk.push({ m: M4(p.x, y - sz * 0.15, p.z, H32(k * 97 + j, 35) * 6, sz), c: tint.setRGB(v, v * 0.98, v * 0.94).clone() }); }
@@ -637,7 +655,7 @@
     // the river in the glen, on the right below the road
     if (STAGES[zoneAt((s0 + 100) * K)].river) { const rv = new THREE.Mesh(ribbon(s0, s1, 3, [21, 25, 31, 37, 41].map(o => [o, p => p.y - 3.2]), (off, s) => [off, s]), riverMat); rv.receiveShadow = true; scene.add(rv); out.push(rv); }
     // the harbour's end: lamps along the quay, boats at their moorings, and the end of the road
-    if (s1 > FIN - 520) { const lamps = [], glows = [], boats = [];
+    if (HARB && s1 > FIN - 520) { const lamps = [], glows = [], boats = [];
       for (let s = Math.max(s0, FIN - 500); s < s1 && s < FIN; s += 26) { const p = place(s, -6.8); lamps.push({ m: M4(p.x, P2.p.y - 0.05, p.z, 0) }); glows.push({ m: M4(p.x, P2.p.y + 4.25, p.z, 0, 0.55) }); }
       out.push(inst(lampPost, postMat, lamps, { near: true })); out.push(inst(glowBall, glowMat, glows, { cast: false }));
       for (let i = 0; i < 6; i++) { const s = FIN - 480 + i * 75 + H32(i, 50) * 30; if (s < s0 || s >= s1) continue; const p = place(s, -(15 + H32(i, 51) * 22));
```
