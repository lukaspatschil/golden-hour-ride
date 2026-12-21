# 20 · Alpine Pass, winter evening (new course)

**Effort: M** (on top of plan 19; most of it is porting `alpine-village.js`)

**Depends on plan 19.** Same loop, same world module, same heightmap and course.json.

## Goal

A second course on the Alpine Pass loop: under deep snow at blue hour. A lamplit village round the start (timber chalets close on both sides of the street, a stream in a stone channel under a red bridge, hanging signs, balconies, icicles, smoking chimneys, a church with lit windows behind), lanterns on posts up every bend and down the descent, lit farmhouses, the Pass Hütte at the top with blazing windows and a fire in an iron basket, the lights of hamlets far down the valley, snow ploughed to both edges of the track, snow on walls and fences, boot prints along the edges, falling snow. Sixteen nearest lamps are real lights, fading in so none pops. Its own lap times and ghost, its own sounds (packed snow under the tyres, the fire crackling as you pass, the stream, the bell).

## Upstream

| Commit | What |
|---|---|
| `9bece6c` | `alpine-village.js` (239 lines, new); `alpine-world.js` gains `build({ winter })` with winter branches (sky, light, snow ground, track with ruts and boot prints, snowy trees, no grass, lamps shader path, no rays/lit mist) and the contact-shadow pixel-centre fix (taken in plan 19); `index.html` `?theme=alpine-winter`; `deploy.sh`; `alpine.html ?winter`. |

`alpine.html` and `deploy.sh` are not ported. World return value gains `fire` (`[x, y, z]` of the hut's fire, for its sound).

## Decisions (recommended)

1. **Course id `alpine-winter`**, `/?course=alpine-winter`, name "Alpine Pass, winter evening", region "Alpine Pass", scenery `['alpine', 'winter']`, `lane: −0.85` as plan 19. Menu right after "Alpine Pass".
2. **Share the course data.** `parseCourse` checks format and version, not `id` (format.ts L51–60), and `near()` resolves sidecars next to `dataUrl` (L106). So the entry uses `dataUrl: 'courses/alpine-pass/course.json'` and gets `mountain.bin` with it; no copies. Both entries take their `version` from one constant in `src/course/alpine.ts` so they cannot drift.
3. **Own lap times and ghost for free:** `lapKey(course)` and `ghostKey(course)` in `src/storage/keys.ts` (L20–22) are keyed by course id. M8 rides and live riders carry the id too, so riders on the sunrise and the winter course do not see each other: correct, they are different worlds.
4. **World:** apply the `9bece6c` world diff to `src/scene/alpine.ts` as a `winter` option (no behaviour change for plan 19's course). `main.ts` passes `winter: scenery.includes('winter')`.
5. **Village:** `src/scene/alpine-village.ts`, a TypeScript port of `alpine-village.js`, imported dynamically only in winter (the sunrise course does not load it).
6. **Lamps:** the world's second global `lights_fragment_begin` patch (`LAMP_GLOSS`) and a pool of 16 `PointLight`s. Every lit material on the page then compiles with 16 point lights (our cockpit and riders too). Keep upstream's cheap path; apply the same replace-matched check as plan 19 decision 6. Extract the pool ranking (pick the 16 nearest/strongest ahead, fade by the 17th) into pure `src/core/lamp-pool.ts` so it is tested; the rest stays verbatim.
7. **Sounds.** `SOUNDS['alpine-winter'] = { bed: ['season-winter', 0.3], flocks: false, at: [stream 0.979 −1 9 110 0.5, stream 0.008 −1 4 70 0.45, church 0.9916 −1 44 560 0.75] }`. Snow crunch: the same numbers as our Christmas crunch (`audio/christmas.ts` L103–104), so use the shared `grain` from plan 19 (`audio/grain.ts`) and one `crunch(dt, v)` helper for both. The fire: in `audio/gravel.ts` (rename `audio/track.ts`), its gain with `falloff`-like `max(0, 1 − d/45)²` and pan with `panFor` from `course/sounds.ts`. Tyre hiss × 0.8 as at Christmas; camera rumble 0.004 instead of 0.008.
8. **Birds** (plan 17): roosting the whole ride (`birdStep(dt, true)`). If plan 17 is not in, nothing to do.
9. **Weather:** fixed, as plan 19 (`fixedWeather`); the falling snow is the village's own. No Christmas season button (the course has no `chalets` tag, `menu.ts` L29).
10. **Glance** after the hut as plan 19.
11. **Textures:** `rough_wood_diff_1k.jpg` and `rough_wood_nor_gl_1k.jpg`, Poly Haven (CC0), fetched ourselves into `public/textures/`; README credit.
12. **No new-course card** (plan 18 decision 12; the title screen and menu list courses). If one is wanted later: upstream's colours all map to existing tokens: background `rgba(20,16,12,.84)` → `--panel-bg-80`, border `rgba(255,255,255,.3)` → `--white-30`, heading and button `#ffcf8f` → `--c-accent`, button text `#1a1408` → `--c-on-accent`, other buttons `#fff` / `rgba(255,255,255,.35)` → `--c-white` / `--white-35`, `blur(6px)` → `--blur-6`. No new tokens, but a DESIGN.md component entry and a "seen courses" key in `storage/keys.ts`.
13. **Canvas colours:** the village paints windows and signs with hex/`rgb()` strings; they live in `src/scene/`, which `e2e/design.spec.ts` (L14) does not check, so no tokens.

## Target files

| File | New / change | What |
|---|---|---|
| `src/scene/alpine.ts` | change | `winter` option: the `9bece6c` diff. |
| `src/scene/alpine-village.ts` | new | The village, port of `alpine-village.js`. |
| `src/core/lamp-pool.ts`, `.test.ts` | new | Decision 6. |
| `src/course/registry.ts`, `.test.ts`; `src/course/alpine.ts` | change | Entry, shared version constant. |
| `src/course/sounds.ts`, `src/audio/gravel.ts`, `src/audio/christmas.ts` | change | Decision 7. |
| `src/main.ts` | change | `winter` flag to the world; birds; tyre/rumble. |
| `index.html` | change | `#places` button. |
| `public/textures/rough_wood_diff_1k.jpg`, `rough_wood_nor_gl_1k.jpg` | new | Decision 11. |
| `e2e/alpine-winter.spec.ts` | new | Below. |
| `e2e/coast.spec.ts`, `e2e/smoke.spec.ts`, `e2e/first-frame-baseline.json` | change | Below. |
| `README.md`, `docs/OPEN_ISSUES.md`, `docs/designs/group-riding.md` | change | Credit "Alpine Pass winter evening (village): ported from the same, MIT"; textures; issue bullet; the course id in Kursdaten. |

## Steps

1. Plan 19 merged.
2. Apply the world diff under `winter` (TypeScript, verbatim otherwise); replace-matched check for the `LAMP_GLOSS` patch.
3. Port the village section by section; its inputs come from the world as upstream passes them (`R`, `frameAt`, `H`, `VIL`, `LAMPS`, `T`, …, `WALLON`, `RAILS`, `STEADS`); textures from `textures/…`. Expose `st.built.village = { chalets, lamps }` for e2e.
4. Lamp pool extraction (decision 6).
5. Registry entry, menu button, sounds, birds, tyre/rumble.
6. Tests, docs, credits.

## Upstream code (verbatim)

### Game hooks (`9bece6c`, `index.html`, complete diff)

```diff
diff --git a/index.html b/index.html
index 5f9743f..b71e777 100644
--- a/index.html
+++ b/index.html
@@ -245,7 +245,7 @@
   <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
 </div>
 <div id="place"><button id="course" title="Choose where to ride. Changing place reloads the ride." aria-expanded="false">Course</button>
-  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
+  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
 </div>
 <div id="newcourse" hidden role="status"><small>New course</small><b id="nc-name"></b><span id="nc-text"></span><div><button id="nc-go">Ride it</button><button id="nc-later">Later</button></div></div>
 <div id="ctl">
@@ -365,7 +365,7 @@
 <div id="loading"><div><q id="quote"></q><cite id="quoteby"></cite><small id="loadmsg">Building the ride…</small><i id="loadbar"><b></b></i></div></div>
 <script>
 // Say what is being built from the first moment, before the ride's own code has loaded: each course has its own line.
-(function () { var q = new URLSearchParams(location.search), t = q.get('theme'), m = q.get('course') === 'leckhampton' ? 'Building Leckhampton Hill…' : t === 'coast' ? 'Building the headland…' : t === 'port' ? 'Opening the gate…' : t === 'christmas' ? 'Building the valley under snow…' : t === 'alpine-pass' ? 'Carving the mountain…' : t === 'lakeside' ? 'Finding the pass…' : t === 'alpine' ? 'Building the pass…' : t === 'cotswolds' ? 'Building the lane…' : q.get('season') !== null ? 'Building the lane…' : 'Building the valley…'; document.getElementById('loadmsg').textContent = m; })();
+(function () { var q = new URLSearchParams(location.search), t = q.get('theme'), m = q.get('course') === 'leckhampton' ? 'Building Leckhampton Hill…' : t === 'coast' ? 'Building the headland…' : t === 'port' ? 'Opening the gate…' : t === 'christmas' ? 'Building the valley under snow…' : t === 'alpine-pass' ? 'Carving the mountain…' : t === 'alpine-winter' ? 'Lighting the lanterns…' : t === 'lakeside' ? 'Finding the pass…' : t === 'alpine' ? 'Building the pass…' : t === 'cotswolds' ? 'Building the lane…' : q.get('season') !== null ? 'Building the lane…' : 'Building the valley…'; document.getElementById('loadmsg').textContent = m; })();
 </script>
 <script>
 // Something to read while the valley is built: one of ten lines about riding, a different one each visit. ?quote=3 shows a chosen one.
@@ -503,7 +503,9 @@ const COAST = new URLSearchParams(location.search).get('theme') === 'coast' && n
 // down. Each lap the evening goes on: sunset, the last of the sun, blue hour, night. Its world is built in lakeside-world.js.
 // ?theme=alpine-pass: the Alpine Pass, a gravel loop over a mountain at first light in October: eight hairpins, a summit with the first snow,
 // and down through golden larches. Its world is built in alpine-world.js. PASS is either of the two: a world with its own ground, sky and light.
-const GRAVEL = new URLSearchParams(location.search).get('theme') === 'alpine-pass' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
+// ?theme=alpine-winter: the same loop on a winter evening, under snow: a lamplit village by the start (alpine-village.js), lanterns up the bends, a fire at the hut.
+const GRAVEL = ['alpine-pass', 'alpine-winter'].includes(new URLSearchParams(location.search).get('theme')) && new URLSearchParams(location.search).get('course') !== 'leckhampton';
+const EVENING = GRAVEL && new URLSearchParams(location.search).get('theme') === 'alpine-winter';
 const PASS = GRAVEL || (new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton');
 const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
 const LIGHTS = [0.55, 3.6].map(a => ({ x: Math.cos(a) * (coastR(a) + 300), z: Math.sin(a) * (coastR(a) + 300) }));      // two lighthouses, each on its own rock off the headlands
@@ -559,10 +561,10 @@ scene.add(hemi);
 
 /* ---------- course: the invented valley, or a real road built from survey data ---------- */
 const COURSE = new URLSearchParams(location.search).get('course') === 'leckhampton' ? 'leckhampton' : 'valley';
-const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : COURSE;
+const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : COURSE;
 if (COAST) $('loadmsg').textContent = 'Building the headland…';
 if (PORT) $('loadmsg').textContent = 'Opening the gate…';
-if (PASS) $('loadmsg').textContent = GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
+if (PASS) $('loadmsg').textContent = EVENING ? 'Lighting the lanterns…' : GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
 if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
 // Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
 // slowly changing, for leaving on in the background. ?scenery=nobars also hides the handlebars.
@@ -589,8 +591,8 @@ if (COURSE !== 'valley') {
 // Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
 // when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
 {
-  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
-  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
+  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
+  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'alpine-winter' ? '?theme=alpine-winter' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
   const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
   if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
   for (const b of list.children) {
@@ -712,7 +714,7 @@ const alpR = a => { const v = alpV(a); return (650 + 70 * Math.sin(a * 3 + 0.6)
 const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) * (1 - v) + (54 + 2.5 * Math.sin(a * 4)) * v; };
 
 /* ---------- Lakeside Pass and the Alpine Pass: each its own world, with its own sky, light and film look ---------- */
-const passW = PASS ? await (await import(GRAVEL ? './alpine-world.js?v=2' : './lakeside-world.js?v=1')).build({ scene, camera, renderer }) : null;
+const passW = PASS ? await (await import(GRAVEL ? './alpine-world.js?v=4' : './lakeside-world.js?v=1')).build({ scene, camera, renderer, winter: EVENING }) : null;
 if (PASS) addEventListener('resize', () => passW.resize());
 
 /* ---------- the road line ---------- */
@@ -3494,7 +3496,7 @@ ${body}
 st.rideFile = rideFile;                                    // for testing
 const rideFileName = () => { const d = new Date(st.track[0][0]), two = n => String(n).padStart(2, '0'); return `golden-hour-ride-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.tcx`; };
 st.rideFile = () => st.track.length < 2 ? null : { name: rideFileName(), text: rideFile() };   // for the phone remote, which can fetch the file
-st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
+st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : EVENING ? 'Alpine Pass, winter evening' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
 $('tcx').addEventListener('click', () => {
   if (st.track.length < 2) return;
   const a = document.createElement('a');
@@ -4220,12 +4222,25 @@ const BOX_TINE = [[1, 1, 1.6], [3, 0.18, 0.4], [5.4, 0.06, 0.15]];
 // Gravel under the tyres, made the same way as the snow: many tiny clicks and crunches, more and sharper the faster you go
 let gravel = null;
 function stepGravel(dt) {
-  const ac = audio.ac, t = ac.currentTime;
+  const ac = audio.ac, t = ac.currentTime; if (EVENING) return stepSnow(dt, ac, t);
   if (!gravel) { gravel = { g: ac.createGain(), n: 0 }; gravel.g.gain.value = 0; gravel.g.connect(audio.amb); }
   gravel.n += Math.min(46, 6 + st.v * 4.2) * dt * (st.v > 0.6);
   for (; gravel.n >= 1; gravel.n--) { const big = Math.random() < 0.12; grain(t + Math.random() * 0.03, big ? 0.03 + Math.random() * 0.04 : 0.006 + Math.random() * 0.018, 'bandpass', big ? 320 + Math.random() * 500 : 1100 + Math.random() * 2600, big ? 0.9 : 1.4, (big ? 0.16 : 0.07) + Math.random() * 0.07, gravel.g); }
   gravel.g.gain.setTargetAtTime(Math.min(1, st.v / 8) * 0.75, t, 0.2);
 }
+// On the winter evening: packed snow creaking under the tyres, and the fire outside the hut as you pass
+let packed = null;
+function stepSnow(dt, ac, t) {
+  if (!packed) { packed = { g: ac.createGain(), n: 0, pop: 0, fire: ac.createGain(), pan: ac.createStereoPanner() }; packed.g.gain.value = packed.fire.gain.value = 0; packed.g.connect(audio.amb); packed.fire.connect(packed.pan).connect(audio.amb); }
+  packed.n += Math.min(32, st.v * 3.2) * dt * (st.v > 0.5);
+  for (; packed.n >= 1; packed.n--) grain(t + Math.random() * 0.03, 0.02 + Math.random() * 0.04, 'bandpass', 650 + Math.random() * 900, 1.2, 0.08 + Math.random() * 0.1, packed.g);
+  packed.g.gain.setTargetAtTime(Math.min(1, st.v / 9) * 1.1, t, 0.2);
+  const f = passW.fire, e = camera.matrixWorld.elements, dx = f[0] - camera.position.x, dz = f[2] - camera.position.z, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / 45) ** 2;
+  packed.fire.gain.setTargetAtTime(near * 1.1, t, 0.3); if (near <= 0) return;
+  packed.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, (e[0] * dx + e[2] * dz) / (d || 1))), t, 0.2);
+  packed.pop += (10 + Math.random() * 16) * dt;
+  for (; packed.pop >= 1; packed.pop--) grain(t + Math.random() * 0.05, 0.004 + Math.random() * 0.01, 'highpass', 1500 + Math.random() * 2500, 0.7, Math.random() < 0.1 ? 0.5 : 0.12, packed.fire);
+}
 function stepXmas(dt) {
   const ac = audio.ac, t = ac.currentTime, x = xmas;
   // snow under the tyres: many small soft crunches, more of them the faster you go
@@ -4268,6 +4283,7 @@ try { const k = JSON.parse(localStorage.getItem(SND_KEY)); if (k) for (const f o
 const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.ac.decodeAudioData(b)).catch(() => null);
 // where each sound lives: [file, how far round the course (0 to 1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud]
 const WORLD = XMAS || SEASON || ALPINE || PORT ? { bed: null, at: [] }
+  : EVENING ? { bed: ['season-winter', 0.3], at: [['stream', 0.979, -1, 9, 110, 0.5], ['stream', 0.008, -1, 4, 70, 0.45], ['church', 0.9916, -1, 44, 560, 0.75]] }      // a still, cold evening: the stream through the village and the bell above it
   : GRAVEL ? { bed: ['pines', 0.3], at: [['cowbells', 0.045, -1, 60, 330, 0.7], ['church', 0.993, -1, 34, 480, 0.6], ['birds', 0.13, 1, 30, 260, 0.4], ['cowbells', 0.4, -1, 80, 300, 0.45], ['birds', 0.78, 1, 30, 300, 0.35]] }      // cows in the valley and up on the high pasture, the chapel bell at the start, birds in the woods
   : PASS ? { bed: ['pines', 0.35], at: [['stream', 0.02, -1, 14, 120, 0.45], ['birds', 0.25, 1, 30, 220, 0.4]] }      // wind in the pines; water by the boathouse; birds on the climb
   : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
@@ -4921,7 +4937,8 @@ const SCENE_PLAN = SEASON ? [['golden', 1e9]] : ALPINE ? [['alpine', 260], ['sno
   const KEY = 'golden-hour-ride-courses', now = new Date(QS.get('today') || Date.now()), yr = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
   const xmasOn = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
   const NEW = [
-    { id: 'alpine-pass', p: 'alpine-pass', name: 'Alpine Pass', text: 'A gravel track over a mountain at sunrise. Eight hairpins, first snow at the top, golden larches on the way down.', go: '?theme=alpine-pass', here: GRAVEL },
+    { id: 'alpine-winter', p: 'alpine-winter', name: 'Alpine Pass, winter evening', text: 'The same climb under snow at dusk. A lamplit village, lanterns up every bend, and a fire burning at the top.', go: '?theme=alpine-winter', here: EVENING },
+    { id: 'alpine-pass', p: 'alpine-pass', name: 'Alpine Pass', text: 'A gravel track over a mountain at sunrise. Eight hairpins, first snow at the top, golden larches on the way down.', go: '?theme=alpine-pass', here: GRAVEL && !EVENING },
     { id: 'lakeside', p: 'lakeside', name: 'Lakeside Pass', text: 'A lake road and a mountain pass in autumn. Each lap the evening goes on.', go: '?theme=lakeside', here: PASS && !GRAVEL },
     { id: 'coast', p: 'coast', name: 'Atlantic Coast', text: 'A clifftop road at dusk with a storm coming in off the sea.', go: '?theme=coast', here: COAST },
     { id: 'seasons', p: 'seasons', name: 'The Four Seasons', text: 'A country lane through the year. Each lap is one season.', go: '?season=autumn', here: YEARLANE },
@@ -5223,7 +5240,7 @@ function tick() {
   phase += dt * Math.PI * 2 * (st.power > 5 ? 60 + Math.min(40, st.power / 8) : 0) / 60;
   const sway = Math.sin(phase);
   camera.position.copy(pose.p).addScaledVector(pose.r, LANE + sway * 0.004 * effort);
-  camera.position.y += PH.h + (st.game ? st.game.alt : 0) + (GRAVEL ? (Math.sin(st.s * 5.1) * 0.5 + Math.sin(st.s * 12.7 + 1) * 0.35 + Math.sin(st.s * 2.3) * 0.6) * 0.008 * Math.min(1, st.v / 4) : 0);      // gravel: a slight rumble
+  camera.position.y += PH.h + (st.game ? st.game.alt : 0) + (GRAVEL ? (Math.sin(st.s * 5.1) * 0.5 + Math.sin(st.s * 12.7 + 1) * 0.35 + Math.sin(st.s * 2.3) * 0.6) * (EVENING ? 0.004 : 0.008) * Math.min(1, st.v / 4) : 0);      // gravel: a slight rumble
   look.copy(ahead.p).addScaledVector(ahead.r, LANE); look.y += PH.look + (st.game ? st.game.alt - Math.min(st.game.alt * 0.2, 5) : 0);      // flying: up you go, looking a little down at the roofs
   if (st.game) st.game.fly(camera.position, look, pose, ahead, dt);                    // and, high enough, out over the mountains
   camera.lookAt(look);
@@ -5242,7 +5259,7 @@ function tick() {
   stepGhost(dt);
   stepLap(dt);
   if (stepDay) stepDay(dt);
-  if (birdStep) birdStep(dt, PASS && !GRAVEL && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
+  if (birdStep) birdStep(dt, EVENING || PASS && !GRAVEL && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
   if (!PASS) stepWeather(dt);
   rainU.uVel.value.copy(pose.t).multiplyScalar(st.v);
 
@@ -5266,7 +5283,7 @@ function tick() {
     audio.amb.gain.setTargetAtTime(snd.world ? Math.min(1.67, snd.wv / 0.6) : 0, t, 0.15);      // the slider's usual place (60) leaves these as they always were
     audio.wind.g.gain.setTargetAtTime(Math.min(0.5, st.v * st.v / 400 * 0.35 + (GRAVEL ? 0.07 * smooth(170, 280, pose.p.y) : 0)), t, 0.2);      // (and a wind that never drops on top of the Alpine Pass)
     audio.wind.f.frequency.setTargetAtTime(300 + st.v * 40, t, 0.2);
-    audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (XMAS ? 0.8 : COAST ? 0.4 : 1), t, 0.2);   // kept under the wind at every speed; on snow the hiss is mostly crunch, and stays as quiet as it was
+    audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (XMAS || EVENING ? 0.8 : COAST ? 0.4 : 1), t, 0.2);   // kept under the wind at every speed; on snow the hiss is mostly crunch, and stays as quiet as it was
     audio.rain.g.gain.setTargetAtTime(wx.rain * (COAST ? 0.012 : 0.1), t, 0.4);
     if (xmas) stepXmas(Math.min(dt, 0.1));
     if (GRAVEL) stepGravel(Math.min(dt, 0.1));
```

### The world's winter branches (`9bece6c`, `alpine-world.js`, complete diff)

Includes the contact-shadow fix already taken in plan 19.

```diff
diff --git a/alpine-world.js b/alpine-world.js
index 5acf550..6f0020f 100644
--- a/alpine-world.js
+++ b/alpine-world.js
@@ -9,7 +9,9 @@ import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
 import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
 import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
 
-export async function build({ scene, camera, renderer }) {
+// build({ winter: true }) is the same pass on a winter evening: deep snow, blue dusk, lamps, and a village by the start (alpine-village.js).
+export async function build({ scene, camera, renderer, winter = false }) {
+const WINTER = winter;
 let seed = 11;
 const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
 const V3 = THREE.Vector3;
@@ -96,6 +98,14 @@ const rough = (x, z) => (fbm(x / 7, z / 7, 4) - 0.5) * 2.6 + (fbm(x / 34 + 5, z
       h = mix(Math.min(h, ry - 0.1 + Math.max(0, d - 22) * 0.1), h, sstep(11, 30, onTop(x, z))); }                       // a terrace at the top, for the hut and the cross
     GH[k] = h; }
 }
+// The village: a street from 200 m before the start line to 165 m after it, level from front to back, with a stream in a stone channel on the
+// left of the street that comes down from the hill and passes under a bridge at CROSS.
+const VIL = { from: -200, to: 165, cross: 62, half: 3, inner: -6.2, outer: -12.2, deep: 2.1 };
+const roadSD = (x, z) => { let b = 0, bd = 1e18; for (let s = VIL.from - 60; s <= VIL.to + 60; s += 2) { const i = ((Math.round(s) % R.n) + R.n) % R.n, d = (R.X[i] - x) ** 2 + (R.Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } }
+  const at0 = b; for (let k = -2; k <= 2; k++) { const i = (at0 + k + R.n) % R.n, d = (R.X[i] - x) ** 2 + (R.Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } const s = R.S[b] > R.LEN / 2 ? R.S[b] - R.LEN : R.S[b]; return [s + (x - R.X[b]) * R.TX[b] + (z - R.Z[b]) * R.TZ[b], (x - R.X[b]) * -R.TZ[b] + (z - R.Z[b]) * R.TX[b], R.Y[b]]; };
+const inChannel = (s, d, m) => (s > VIL.from + 10 - m && s < VIL.cross + VIL.half + m && d > VIL.outer - m && d < VIL.inner + m) || (Math.abs(s - VIL.cross) < VIL.half + m && d > VIL.outer - m && d < 34 + m);
+if (WINTER) for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) { const x = FX[0] + i * STEP, z = FZ[0] + j * STEP; if (x < 250 || x > 880 || z < 140 || z > 345) continue; const [s, d, ry] = roadSD(x, z);
+    const w = sstep(VIL.from - 30, VIL.from - 5, s) * sstep(VIL.to + 32, VIL.to + 5, s) * sstep(34, 19, d) * sstep(-46, -32, d); if (w <= 0) continue; if (Math.abs(d) > FLAT) GH[k] = mix(GH[k], ry - 0.06, w); if (inChannel(s, d, 1.3)) GH[k] = Math.min(GH[k], ry - VIL.deep - 0.6); }
 const look2 = (A, x, z) => { const fx = (x - FX[0]) / STEP, fz = (z - FZ[0]) / STEP; if (fx < 0 || fz < 0 || fx >= GX - 1 || fz >= GZ - 1) return null; const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GX + i;
   return mix(mix(A[k], A[k + 1], u), mix(A[k + GX], A[k + GX + 1], u), v); };
 const H = (x, z) => { const h = look2(GH, x, z); return h === null ? natural(x, z) + rough(x, z) : h; };
@@ -106,15 +116,24 @@ const slopeAt = (x, z) => Math.hypot(H(x + 1.5, z) - H(x - 1.5, z), H(x, z + 1.5
 renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
 renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
 // The sun has not reached the valley yet: below a wavering line on the hillside everything is in the shadow of the mountains behind.
-const SHADE_Y = 62;
+const SHADE_Y = WINTER ? -900 : 62;
 THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
   { vec3 wq = -vViewPosition - viewMatrix[3].xyz; vec3 wp = vec3(dot(viewMatrix[0].xyz, wq), dot(viewMatrix[1].xyz, wq), dot(viewMatrix[2].xyz, wq));
     float ln = ${SHADE_Y.toFixed(1)} + 9. * sin(wp.x * .011 + 1.) + 5. * sin(wp.x * .031) + .05 * wp.z; directLight.color *= smoothstep(ln - 5., ln + 5., wp.y); }`);
-const SUN = new V3(0.84, 0.19, 0.5).normalize(), sunV = { value: new V3() }, sunAmt = { value: 1 };     // sunV: the sun's direction as the camera sees it, for light through leaves
-const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.63, 0.34), 6.2); sun.castShadow = true;
+const SUN = (WINTER ? new V3(0.5, 0.42, 0.75) : new V3(0.84, 0.19, 0.5)).normalize(), sunV = { value: new V3() }, sunAmt = { value: 1 };     // sunV: the sun's direction as the camera sees it, for light through leaves
+const sun = new THREE.DirectionalLight(WINTER ? new THREE.Color(0.42, 0.58, 1.0) : new THREE.Color(1.0, 0.63, 0.34), WINTER ? 0.5 : 6.2)      // (in the winter dusk, only the last cold light of the sky)
+; sun.castShadow = true;
 Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 900 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
 scene.add(sun, sun.target);
-const hemi = new THREE.HemisphereLight(new THREE.Color(0.52, 0.6, 0.92), new THREE.Color(0.36, 0.28, 0.22), 1.75); scene.add(hemi);
+const hemi = WINTER ? new THREE.HemisphereLight(new THREE.Color(0.24, 0.37, 0.72), new THREE.Color(0.15, 0.2, 0.36), 1.15) : new THREE.HemisphereLight(new THREE.Color(0.52, 0.6, 0.92), new THREE.Color(0.36, 0.28, 0.22), 1.75); scene.add(hemi);
+// On the winter evening there are dozens of lamps. The nearest sixteen are real lights, so each must be cheap: soft light on rough things
+// only, worked out in a line, and the full sum with highlights kept for the water and the glass (LAMP_GLOSS).
+if (WINTER) THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', `
+		#ifdef LAMP_GLOSS
+		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
+		#else
+		reflectedLight.directDiffuse += saturate( dot( geometryNormal, directLight.direction ) * .78 + .22 ) * directLight.color * RECIPROCAL_PI * material.diffuseColor;
+		#endif`);
 
 /* ---------- the sky: deep blue above, rose low down, gold towards the sun, with high thin clouds lit from below ---------- */
 // Cloudy noise in six layers colours almost everything here. It is worked out once, on a square that repeats without a seam, and looked up:
@@ -133,20 +152,21 @@ const NOISE_GL = `
 const GROUND_GL = `
   vec3 turfTint(vec2 w){ float k = fbm(w / 9.) * .55 + fbm(w / 60.) * .45; vec3 c = mix(mix(vec3(.085, .1, .03), vec3(.17, .145, .05), smoothstep(.3, .5, k)), vec3(.3, .2, .075), smoothstep(.48, .68, k));
     return mix(c, mix(vec3(.2, .045, .022), vec3(.34, .12, .035), fbm(w / 3.)), .8 * smoothstep(.605, .68, fbm(w / 24. + 50.) * .8 + fbm(w / 4. + 9.) * .2)); }                         // bilberry, gone red for the autumn, in drifts
-  float snowAt(vec2 w, float y){ return smoothstep(.535, .575, fbm(w / 26. + 9.) * .72 + fbm(w / 5.) * .28 + (y - 272.) * .0013); }
+  float snowAt(vec2 w, float y){ ${WINTER ? 'return 1.;' : ''} return smoothstep(.535, .575, fbm(w / 26. + 9.) * .72 + fbm(w / 5.) * .28 + (y - 272.) * .0013); }
   vec3 turf(vec2 w, sampler2D tx, float far){ float a = dot(texture2D(tx, w / 1.9).rgb, vec3(.3, .55, .15)), b = dot(texture2D(tx, w / 11.).rgb, vec3(.3, .55, .15)); return turfTint(w) * (.25 + 3.1 * mix(a, b, .35 + .4 * far)); }
-  vec3 skyCol(vec3 d, vec3 sn){ float y = max(d.y, 0.), s = max(dot(d, sn), 0.), w = pow(s, 2.5);
+  ${WINTER ? `vec3 skyCol(vec3 d, vec3 sn){ float y = max(d.y, 0.), w = pow(max(dot(normalize(vec3(d.x, 0., d.z)), vec3(-.94, 0., .34)), 0.), 3.);      // blue hour: the last pale light low in the west, over the big peak
+    vec3 c = mix(mix(vec3(.12, .2, .37), vec3(.26, .31, .45), w), vec3(.06, .12, .28), smoothstep(0., .3, y)); return mix(c, vec3(.022, .05, .16), smoothstep(.2, .95, y)); }` : `vec3 skyCol(vec3 d, vec3 sn){ float y = max(d.y, 0.), s = max(dot(d, sn), 0.), w = pow(s, 2.5);
     vec3 c = mix(mix(vec3(.78, .56, .6), vec3(1.45, .82, .42), w), mix(vec3(.4, .46, .7), vec3(1.0, .7, .5), w), smoothstep(0., .2, y)); c = mix(c, vec3(.1, .19, .46), smoothstep(.12, .75, y) * (1. - .3 * w));
-    return c + vec3(2., 1.05, .45) * (pow(s, 60.) * .7 + pow(s, 9.) * .13); }`;
+    return c + vec3(2., 1.05, .45) * (pow(s, 60.) * .7 + pow(s, 9.) * .13); }`}`;
 const skyU = { tN, uSun: { value: SUN }, uTime: { value: 0 } };
 const sky = new THREE.Mesh(new THREE.SphereGeometry(12000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
   vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
   fragmentShader: `uniform vec3 uSun; uniform float uTime; varying vec3 vD; ${NOISE_GL}${GROUND_GL}
     void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
-      vec3 c = skyCol(d, uSun) + vec3(70., 46., 26.) * smoothstep(.99955, .99975, s);
+      vec3 c = skyCol(d, uSun)${WINTER ? '' : ' + vec3(70., 46., 26.) * smoothstep(.99955, .99975, s)'};
       vec2 p = d.xz / (d.y + .12) * 1.1 + vec2(uTime * .002, 0.); vec2 q = p * vec2(.55, 1.5) + fbm(p * 1.3) * .9;       // wisps, drawn out by the wind
       float m = smoothstep(.52, .86, fbm(q)) * smoothstep(.04, .22, d.y) * .75;
-      c = mix(c, mix(vec3(1.0, .66, .62), vec3(2.6, 1.5, .75), pow(s, 2.)) * (.6 + .6 * fbm(q * 2.)), m * .85);
+${WINTER ? 'c = mix(c, vec3(.17, .25, .43) * (.5 + fbm(q * 2.)), m * .55);' : `c = mix(c, mix(vec3(1.0, .66, .62), vec3(2.6, 1.5, .75), pow(s, 2.)) * (.6 + .6 * fbm(q * 2.)), m * .85);`}
       gl_FragColor = vec4(c, 1.); }` })); sky.frustumCulled = false; scene.add(sky);
 
 /* ---------- textures ---------- */
@@ -175,7 +195,7 @@ groundMat.onBeforeCompile = s => {
     c = mix(c, woods, far * smoothstep(.4, .52, nM + .1) * (1. - smoothstep(170., 240., vW.y)) * smoothstep(8., 30., vW.y));
     c = mix(c, rock, smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04));
     c = mix(c, rock * vec3(1.05, 1.03, 1.), smoothstep(290., 460., vW.y + (nM - .5) * 200.) * .85);
-    float sn = snowAt(vW.xz, vW.y) * smoothstep(.42, .26, slope); c = mix(c, vec3(.8, .85, .95) * (.86 + .28 * nF), sn);
+    float sn = snowAt(vW.xz, vW.y) * ${WINTER ? 'smoothstep(.5, .33, slope + (nF - .5) * .12)' : 'smoothstep(.42, .26, slope)'}; c = mix(c, vec3(.8, .85, .95) * (.86 + .28 * nF), sn);
     float rk = smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04); rkM = rk * (1. - sn) * smoothstep(90., 12., dist); bW = bw;
     diffuseColor.rgb *= c;`).replace('#include <normal_fragment_maps>', `if (rkM > .01) { // cracks and ledges in the rock, drawn with light
       float e = .03, a0 = rl(vW.zy), b0 = rl(vW.xy); vec3 gr = bW.x * vec3(0., rl(vW.zy + vec2(0., e)) - a0, rl(vW.zy + vec2(e, 0.)) - a0) + bW.z * vec3(rl(vW.xy + vec2(e, 0.)) - b0, rl(vW.xy + vec2(0., e)) - b0, 0.);
@@ -211,7 +231,7 @@ const axis = (lo, hi, step, min, max) => { const a = []; for (let v = lo; v <= h
         c = mix(c, turf, smoothstep(820., 520., y) * smoothstep(.44, .24, sl));
         c = mix(c, woods, smoothstep(470., 320., y) * smoothstep(.52, .36, sl) * smoothstep(.3, .42, nM));
         // snow lies where it is high and not too steep, runs down in the gullies, and is blown off the ridges
-        float lie = smoothstep(700., 1200., y + vCv * 520.) * smoothstep(.7, .44, sl - vCv * .42 + (nS - .5) * .34 + (nM - .5) * .2);
+        float lie = smoothstep(${WINTER ? '-200., 420.' : '700., 1200.'}, y + vCv * 520.) * smoothstep(.7, .44, sl - vCv * .42 + (nS - .5) * .34 + (nM - .5) * .2);
         c = mix(c, vec3(.93, .95, 1.), clamp(lie, 0., 1.));
         diffuseColor.rgb *= c * (1. - .3 * clamp(vCv, 0., 1.) * (1. - lie));`); };
   const range = (cx, cz, size, high, turn, sx, stride, sink = 0) => {
@@ -244,12 +264,17 @@ const strip = i => sstep(0.36, 0.56, vnoise(R.S[i] * 0.06, 2.5) * 0.65 + vnoise(
       pos.push(x + rx * s, y - rut + hump + side + (vnoise(s * 1.4 + 3, dist * 0.45) - 0.5) * 0.07 + (vnoise(s * 3.1, dist * 1.4) - 0.5) * 0.025, z + rz * s); uv.push(s, dist); mid.push(g); }
     if (i) { const b = (i - 1) * n; for (let k = 0; k < n - 1; k++) idx.push(b + k, b + k + 1, b + k + n, b + k + 1, b + k + n + 1, b + k + n); } }
   const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 1)); g.setIndex(idx); g.computeVertexNormals();
+  if (WINTER) { const ax = []; for (let i = 0; i <= R.n; i++) { const w = i % R.n; for (let k = 0; k < n; k++) ax.push(-R.TZ[w], 0, R.TX[w]); } g.setAttribute('aAx', new THREE.Float32BufferAttribute(ax, 3)); }      // which way is right, for the boot prints
   { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.abs(uv[i * 2]) > 2.6) N.setXYZ(i, 0, 1, 0); }                  // the turf at the sides is lit like the hill it runs into
   const m = new THREE.MeshStandardMaterial({ roughness: 1 });
   m.onBeforeCompile = s => {
     Object.assign(s.uniforms, { tN, tG: { value: T.gravel }, tGrass: { value: T.grass }, uSunW: { value: SUN }, uAmt: sunAmt });
-    s.vertexShader = 'attribute float aMid; varying vec2 vR; varying float vMid; varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vR = uv; vMid = aMid; vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
-    s.fragmentShader = 'uniform sampler2D tG, tGrass; uniform vec3 uSunW; uniform float uAmt; varying vec2 vR; varying float vMid; varying vec3 vW; vec2 gN; float gWet, gPud;\n' + NOISE_GL + GROUND_GL + '\nfloat lum(vec3 c){ return dot(c, vec3(.35, .45, .2)); }\n' + s.fragmentShader.replace('#include <map_fragment>', `
+    s.vertexShader = (WINTER ? 'attribute vec3 aAx; varying vec3 vAx;\n' : '') + 'attribute float aMid; varying vec2 vR; varying float vMid; varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + (WINTER ? ' vAx = aAx;' : '') + ' vR = uv; vMid = aMid; vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
+    s.fragmentShader = 'uniform sampler2D tG, tGrass; uniform vec3 uSunW; uniform float uAmt; varying vec2 vR; varying float vMid; varying vec3 vW; vec2 gN; float gWet, gPud;\n' + NOISE_GL + GROUND_GL + '\nfloat lum(vec3 c){ return dot(c, vec3(.35, .45, .2)); }\n' + (WINTER ? `varying vec3 vAx; vec2 gBoot = vec2(0.);
+      float boots(vec2 p){ float sd0 = sign(p.x), ph = sd0 * 1.9, st = .68, id = floor((p.y + ph) / st), sd = mod(id, 2.) * 2. - 1., on = smoothstep(.47, .53, fbm(vec2(p.y * .045 + sd0 * 7., 3.)));
+        vec2 o = vec2(p.x - sd0 * 1.95 - .32 * sin(p.y * .09 + ph) - sd * .12 - (h21(vec2(id, 3. + sd0)) - .5) * .09, mod(p.y + ph, st) - st * .5 - (h21(vec2(id, 7. + sd0)) - .5) * .1); o.y *= sd0; o.x -= o.y * sd * .16;
+        float ball = smoothstep(1.12, .8, length((o - vec2(0., .05)) / vec2(.054 - .012 * smoothstep(.02, -.06, o.y), .108))), heel = smoothstep(1.15, .8, length((o + vec2(0., .108)) / vec2(.041, .058))); return max(ball, heel) * on * (.75 + .25 * h21(vec2(id, 5.))); }
+      ` : '') + s.fragmentShader.replace('#include <map_fragment>', `
       vec2 p = vR, q = vW.xz; float a = abs(p.x), n1 = fbm(p * vec2(1.6, .6)), n2 = fbm(p * vec2(6., 4.) + 7.), dist = length(vW - cameraPosition);
       // the gravel is a photograph, laid twice at different sizes and turns so the eye finds no pattern; its light and dark also give the bumps
       vec2 u1 = q / 1.5, u2 = mat2(.8, .6, -.6, .8) * q / 3.7; float sw = smoothstep(.35, .65, fbm(q * .35));
@@ -268,15 +293,22 @@ const strip = i => sstep(0.36, 0.56, vnoise(R.S[i] * 0.06, 2.5) * 0.65 + vnoise(
       c = mix(c, vec3(.085, .06, .038) * (.5 + 2. * l0), smoothstep(.18, .42, t) * .85);
       float gt = smoothstep(.42, .6, t); c = mix(c, turf(q, tGrass, 0.), gt); gN *= 1. - .6 * gt; gWet *= 1. - gt; gPud *= 1. - smoothstep(.2, .4, t);
       float sn = snowAt(q, vW.y) * smoothstep(.14, .36, t + (n1 - .5) * .3); c = mix(c, vec3(.8, .85, .95) * (.85 + .3 * n2), sn); gPud *= 1. - sn;
-      c = mix(c, vec3(.018, .016, .014), gPud * .85);
+      ${WINTER ? `{ // trodden and driven snow: two darker ruts pressed to ice, grit showing through, and a line of boot prints each side
+        float press = max(rut, .6 * smoothstep(2.1, 1.1, a)) * (.6 + .8 * n1), grit = smoothstep(.56, .74, n1 * .6 + l0 * .9) * press;
+        vec3 sw2 = vec3(.8, .85, .95) * (.8 + .3 * n2) * (1. - .3 * press); c = mix(sw2, c * .55, clamp(grit * .75, 0., .8));
+        // boot prints: a ball and a heel pressed into the snow, left and right, toes a little out; lines of them wander along the edges and peter out
+        float near = smoothstep(15., 7., dist), pr = 0.; if (near > 0. && a > .9) { float o = .012; pr = boots(p) * near; gBoot = vec2(boots(p + vec2(o, 0.)) * near - pr, boots(p + vec2(0., o)) * near - pr) / o; }
+        c *= 1. - .2 * pr; c = mix(c, c * vec3(.62, .6, .6), smoothstep(.5, .72, fbm(p * vec2(1.1, .55) + 60.)) * smoothstep(2.6, 1.2, a) * .7); gN *= .5; gWet = press * .55; gPud = 0.; }` : 'c = mix(c, vec3(.018, .016, .014), gPud * .85);'}
       diffuseColor.rgb *= c;`)
       .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.96, .55, gWet), .04, gPud);')
-      .replace('#include <normal_fragment_maps>', `vec3 wN = inverseTransformDirection(normal, viewMatrix); wN = normalize(mix(wN + vec3(gN.x, 0., gN.y), vec3(0., 1., 0.), gPud)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);`)
+      .replace('#include <normal_fragment_maps>', `vec3 wN = inverseTransformDirection(normal, viewMatrix); ${WINTER ? 'wN += (vAx * gBoot.x + vec3(vAx.z, 0., -vAx.x) * gBoot.y) * .035;' : ''} wN = normalize(mix(wN + vec3(gN.x, 0., gN.y), vec3(0., 1., 0.), gPud)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);`)
       .replace('#include <emissivemap_fragment>', `{ vec3 vd = normalize(vW - cameraPosition), rd = reflect(vd, vec3(0., 1., 0.)); float fr = .04 + .96 * pow(1. - max(-vd.y, 0.), 5.);
         totalEmissiveRadiance += gPud * fr * skyCol(rd, uSunW) * .85; }`); };
   const road = new THREE.Mesh(g, m); road.receiveShadow = true; scene.add(road);
 }
 
+const LAMPS = [];                                         // every lamp on the winter evening: [x, y, z, strength]
+const WALLON = {}, RAILS = [];                            // (for the winter evening) which metres of each side have a wall, and every top rail of the fences
 const WALLED = [];                                        // spots with a wall on them, where no grass grows
 /* ---------- stone walls: wherever the ground falls away, a wall holds the road up, with a low parapet along the top ---------- */
 { // the stones are drawn: rough courses of blocks, each a little different, with dark gaps between
@@ -288,15 +320,15 @@ const WALLED = [];                                        // spots with a wall o
   for (let i = 0; i < 90; i++) { wg.fillStyle = `rgba(${90 + rnd() * 40},${100 + rnd() * 30},50,${rnd() * 0.22})`; wg.beginPath(); wg.ellipse(rnd() * 512, rnd() * 512, 5 + rnd() * 20, 4 + rnd() * 10, 0, 0, 6.3); wg.fill(); }
   const wt = ctex(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; const stone = new THREE.MeshStandardMaterial({ map: wt, bumpMap: wt, bumpScale: 4, color: 0xd8d0c4, roughness: 1, side: THREE.DoubleSide });
   const P = [], U = [], I = [], quad = (a, b, c, d, u0, u1, v0, v1) => { const k = P.length / 3; for (const p of [a, b, c, d]) P.push(p.x, p.y, p.z); U.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
-  const WALL_END = R.view + 260, IN = 3.05, OUT = 3.6;
+  const s0 = i => i > R.LEN / 2 ? i - R.LEN : i, WALL_END = R.view + 260, IN = 3.05, OUT = 3.6;
   for (const sd of [-1, 1]) { const need = []; for (let i = 0; i <= R.LEN; i++) { const f = frameAt(i), y = H(f.p.x + f.r.x * sd * 7.5, f.p.z + f.r.z * sd * 7.5); need.push(i < WALL_END && f.p.y - y > 1.5 ? 1 : 0); }
     const on = need.map((_, i) => { let c = 0; for (let k = -5; k <= 5; k++) c += need[i + k] || 0; return c >= 5; });
-    for (let i = 0; i < R.LEN - 1; i++) { if (!on[i]) continue; const a = frameAt(i), b = frameAt(i + 1); WALLED.push([a.p.x + a.r.x * sd * 3.35, a.p.z + a.r.z * sd * 3.35]); const pt = (f, d, y) => new V3(f.p.x + f.r.x * sd * d, f.p.y + y, f.p.z + f.r.z * sd * d);
-      const gap = (i % 7) === 0 && on[i - 1] && on[i + 1], top = gap ? 0.06 : 0.36 + 0.08 * hash(i, sd);                                   // a gap every few metres lets the rain and snow off the road
+    WALLON[sd] = on; for (let i = 0; i < R.LEN - 1; i++) { if (!on[i]) continue; const a = frameAt(i), b = frameAt(i + 1); WALLED.push([a.p.x + a.r.x * sd * 3.35, a.p.z + a.r.z * sd * 3.35]); if (WINTER && s0(i) > VIL.from - 20 && s0(i) < VIL.to + 10) continue; const pt = (f, d, y) => new V3(f.p.x + f.r.x * sd * d, f.p.y + y, f.p.z + f.r.z * sd * d);
+      const gap = !WINTER && (i % 7) === 0 && on[i - 1] && on[i + 1], top = gap ? 0.06 : 0.36 + 0.08 * hash(i, sd);                                   // a gap every few metres lets the rain and snow off the road
       quad(pt(a, IN, -0.5), pt(b, IN, -0.5), pt(b, IN, top), pt(a, IN, top), i / 3, (i + 1) / 3, 0, (top + 0.5) / 3);
       quad(pt(a, OUT + 0.5, -6), pt(b, OUT + 0.5, -6), pt(b, OUT, top), pt(a, OUT, top), i / 3, (i + 1) / 3, 0, (top + 6) / 3);
       quad(pt(a, IN, top), pt(b, IN, top), pt(b, OUT, top), pt(a, OUT, top), i / 3, (i + 1) / 3, 0.02, 0.18);
-      const prev = on[i - 1] ? ((i - 1) % 7 === 0 ? 0.06 : 0.36 + 0.08 * hash(i - 1, sd)) : -1; if (prev !== top) quad(pt(a, IN, -0.3), pt(a, OUT, -0.3), pt(a, OUT, Math.max(top, prev)), pt(a, IN, Math.max(top, prev)), 0, 0.2, 0, 0.3);
+      const prev = on[i - 1] ? (!WINTER && (i - 1) % 7 === 0 ? 0.06 : 0.36 + 0.08 * hash(i - 1, sd)) : -1; if (prev !== top) quad(pt(a, IN, -0.3), pt(a, OUT, -0.3), pt(a, OUT, Math.max(top, prev)), pt(a, IN, Math.max(top, prev)), 0, 0.2, 0, 0.3);
       if (!on[i + 1]) quad(pt(b, IN, -0.3), pt(b, OUT, -0.3), pt(b, OUT, top), pt(b, IN, top), 0, 0.2, 0, 0.3); } }
   const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
   const m = new THREE.Mesh(g, stone); m.castShadow = m.receiveShadow = true; scene.add(m);
@@ -313,7 +345,7 @@ const WALLED = [];                                        // spots with a wall o
   // chalets on the valley floor: white below, dark timber above, wide roofs
   const white = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.95 }), timber = new THREE.MeshStandardMaterial({ map: T.bark, color: 0x7a5236, roughness: 0.9 }), slate = new THREE.MeshStandardMaterial({ map: T.rock, color: 0x6d6a68, roughness: 0.9 }), pane = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.25 }), glow = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: new THREE.Color(1, 0.58, 0.24), emissiveIntensity: 1.5 });      // glow: somebody is up
   const box = (g, w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
-  for (const [cx, cz, a, k] of [[330, 268, 0.3, 1], [352, 300, 1.5, 0.8], [250, 250, -0.2, 1.1], [215, 290, 1.2, 0.9], [150, 262, 0.1, 1], [60, 250, 0.5, 0.9], [100, 310, 1.4, 1.1], [-40, 280, 0.2, 1], [-120, 330, 0.9, 0.8], [-210, 300, 0.4, 1], [440, 320, 0.2, 1], [20, 350, 1.2, 0.9], [516, 300, 1.3, 1], [668, 290, 0.2, 1], [716, 312, 1.4, 0.9], [640, 326, 0.8, 0.9], [500, 226, 0.1, 0.9]]) {
+  if (!WINTER) for (const [cx, cz, a, k] of [[330, 268, 0.3, 1], [352, 300, 1.5, 0.8], [250, 250, -0.2, 1.1], [215, 290, 1.2, 0.9], [150, 262, 0.1, 1], [60, 250, 0.5, 0.9], [100, 310, 1.4, 1.1], [-40, 280, 0.2, 1], [-120, 330, 0.9, 0.8], [-210, 300, 0.4, 1], [440, 320, 0.2, 1], [20, 350, 1.2, 0.9], [516, 300, 1.3, 1], [668, 290, 0.2, 1], [716, 312, 1.4, 0.9], [640, 326, 0.8, 0.9], [500, 226, 0.1, 0.9]]) {
     const g = new THREE.Group(); g.position.set(cx, Math.min(H(cx - 5, cz - 5), H(cx + 5, cz + 5), H(cx + 5, cz - 5), H(cx - 5, cz + 5)), cz); g.rotation.y = a; g.scale.setScalar(k); scene.add(g);
     box(g, 9, 4, 8, 0, 1.4, 0, white); box(g, 9.2, 2.6, 8.2, 0, 4.6, 0, timber); box(g, 9.8, 0.15, 1.2, 0, 3.5, 4.5, timber); box(g, 9.8, 0.8, 0.08, 0, 4.0, 5.05, timber);
     const gs = new THREE.Shape([new THREE.Vector2(-4.6, 5.9), new THREE.Vector2(4.6, 5.9), new THREE.Vector2(0, 8.3)]), gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 8.2, bevelEnabled: false }).translate(0, 0, -4.1), timber); gable.castShadow = true; g.add(gable);
@@ -325,19 +357,21 @@ const WALLED = [];                                        // spots with a wall o
   { const post = [], rail = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
     for (const sd of [-1, 1]) for (let i = WALL_END; i < R.home + 60; i += 2.6) { const f = frameAt(i), g = frameAt(i + 2.6), need = [f, g].every(f => f.p.y - H(f.p.x + f.r.x * sd * 8, f.p.z + f.r.z * sd * 8) > 1.3); if (!need) continue;
         const a = f.p.clone().addScaledVector(f.r, sd * 3.25), b = g.p.clone().addScaledVector(g.r, sd * 3.25), d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(new V3(0, 0, 1), d.clone().normalize());
-        post.push(new THREE.Matrix4().compose(a.clone().add(new V3(0, 0.42, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.1, rnd() * 3, (rnd() - 0.5) * 0.1)), new V3(0.13, 1.25, 0.13)));
+        RAILS.push([a.x, a.y, a.z, b.x, b.y, b.z]); post.push(new THREE.Matrix4().compose(a.clone().add(new V3(0, 0.42, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.1, rnd() * 3, (rnd() - 0.5) * 0.1)), new V3(0.13, 1.25, 0.13)));
         for (const h of [0.42, 0.82]) rail.push(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5).add(new V3(0, h + (rnd() - 0.5) * 0.06, 0)), q, new V3(0.05, 0.11, L + 0.25))); }
     const wm = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xe8dac4, roughness: 1 }); for (const [list, geo] of [[post, new THREE.CylinderGeometry(0.5, 0.55, 1, 7)], [rail, new THREE.BoxGeometry(1, 1, 1)]]) { const im = new THREE.InstancedMesh(geo, wm, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); } }
 
   // the top of the pass: a stone hut with a timber roof, a tall cross, a sign, a bench and a cairn
   { const f = frameAt(R.view), yaw = Math.atan2(f.r.x, f.r.z), g = new THREE.Group(), c = f.p.clone().addScaledVector(f.r, -15).addScaledVector(f.t, 8); g.position.set(c.x, H(c.x, c.z) - 0.1, c.z); g.rotation.y = yaw; scene.add(g);
     const st = new THREE.MeshStandardMaterial({ map: stone.map, bumpMap: stone.map, bumpScale: 3, color: 0xd2cabf, roughness: 1 }), lit = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: new THREE.Color(1, 0.6, 0.26), emissiveIntensity: 1.6 }), red = new THREE.MeshStandardMaterial({ color: 0x7a2a1e, roughness: 0.8 });
+    if (!WINTER) {                                           // (the winter evening has a bigger one, lit up, in alpine-village.js)
     box(g, 11, 3.2, 7, 0, 1.4, 0, st);
     const gs = new THREE.Shape([new THREE.Vector2(-3.5, 3), new THREE.Vector2(3.5, 3), new THREE.Vector2(0, 5.4)]), gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 11, bevelEnabled: false }).translate(0, 0, -5.5).rotateY(Math.PI / 2), timber); gable.castShadow = gable.receiveShadow = true; g.add(gable);
     for (const q of [-1, 1]) { const r = box(g, 12.4, 0.22, 5.1, 0, 4.3, q * 2.1, slate); r.rotation.x = q * 0.6; }
     box(g, 0.9, 2.2, 0.9, -3.2, 5.2, -1, st); box(g, 1.1, 2.1, 0.12, 0.6, 1.0, 3.52, timber);
     for (const x of [-3.4, 3.6]) { box(g, 1.0, 1.0, 0.1, x, 1.7, 3.5, lit); for (const q of [-1, 1]) box(g, 0.5, 1.1, 0.08, x + q * 0.78, 1.7, 3.56, red); }
     box(g, 2.4, 0.08, 0.45, -1.4, 0.5, 4.3, timber); for (const x of [-2.4, -0.4]) box(g, 0.08, 0.5, 0.4, x, 0.22, 4.3, timber);
+    }
     const put = (a, d, o, ry = yaw) => { const p = f.p.clone().addScaledVector(f.t, a).addScaledVector(f.r, d); o.position.set(p.x, H(p.x, p.z) - 0.05, p.z); o.rotation.y = ry; scene.add(o); return o; };
     const cross = new THREE.Group(); box(cross, 0.26, 6.4, 0.26, 0, 3, 0, timber); box(cross, 2.7, 0.24, 0.24, 0, 4.9, 0, timber); put(-13, -11, cross);
     const cairn = new THREE.Group(); for (let i = 0; i < 26; i++) { const t = i / 26, r = (1 - t) * 0.75, a = i * 2.4, b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.27 - t * 0.12, 0), slate); b.position.set(Math.cos(a) * r, t * 1.35, Math.sin(a) * r); b.rotation.set(i, i * 2, i); b.scale.y = 0.6; b.castShadow = b.receiveShadow = true; cairn.add(b); } put(-20, -8.5, cairn);
@@ -345,7 +379,7 @@ const WALLED = [];                                        // spots with a wall o
     const sign = new THREE.Group(), bd = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.12, 0.07), [timber, timber, timber, timber, new THREE.MeshStandardMaterial({ map: ctex(sc), roughness: 0.8 }), timber]); bd.position.y = 2.1; bd.castShadow = true; sign.add(bd); for (const q of [-1.15, 1.15]) box(sign, 0.13, 3, 0.13, q, 1.3, -0.1, timber); put(-6, -5.4, sign, Math.atan2(-f.t.x, -f.t.z) + 0.35); }
 
   // a white chapel among the chalets by the start
-  { const g = new THREE.Group(); g.position.set(596, H(596, 284) - 0.3, 284); g.rotation.y = 0.25; scene.add(g);
+  if (!WINTER) { const g = new THREE.Group(); g.position.set(596, H(596, 284) - 0.3, 284); g.rotation.y = 0.25; scene.add(g);
     box(g, 6, 5, 10, 0, 2.3, 0, white); const gs = new THREE.Shape([new THREE.Vector2(-3, 4.7), new THREE.Vector2(3, 4.7), new THREE.Vector2(0, 8)]), gb = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 10, bevelEnabled: false }).translate(0, 0, -5), white); gb.castShadow = true; g.add(gb);
     for (const q of [-1, 1]) { const r = box(g, 4.9, 0.2, 11, q * 1.75, 6.3, 0, slate); r.rotation.z = -q * 0.84; }
     box(g, 2.8, 10, 2.8, 0, 4.8, -5.6, white); const sp = new THREE.Mesh(new THREE.ConeGeometry(2.35, 6, 4).rotateY(Math.PI / 4), slate); sp.position.set(0, 12.8, -5.6); sp.castShadow = true; g.add(sp); box(g, 0.1, 1.4, 0.1, 0, 16.3, -5.6, timber); box(g, 0.7, 0.1, 0.1, 0, 16.5, -5.6, timber);
@@ -362,7 +396,7 @@ const leafFix = (m, glow, extra) => { m.onBeforeCompile = s => { s.uniforms.uSun
       .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .2; material.specularF90 = .15;')
       .replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a * (1. + .3 * max(0., log2(max(fwidth(vMapUv).x * 1024., 1.)))) - .42) / max(fwidth(diffuseColor.a), .02) + .5, 0., 1.); if (diffuseColor.a < .06) discard;')
       .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float bk = max(dot(normalize(-vViewPosition), uSunV), 0.); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.9, 1.2, .55) * uGlow * uSunAmt * (pow(bk, 6.) + .25 * pow(bk, 2.)); }`); if (extra) extra(s); }; return m; };
-function frond(dark, mid, light, loose, nt = 40, reach = 1) {                 // one bough seen from above, pointing right
+function frond(dark, mid, light, loose, nt = 40, reach = 1) {                 // (in winter, with snow lying along the twigs)                 // one bough seen from above, pointing right
   const W = 1024, Hh = 512, [c, x] = canvas2d(W, Hh), tw = [];
   const twig = (x0, y0, a, L, w, lev, sh) => { const bend = (rnd() - 0.5) * 0.25, n = Math.max(3, L / 14 | 0); let px = x0, py = y0; const pts = [[px, py, a]];
     for (let i = 1; i <= n; i++) { const aa = a + bend * i / n; px += Math.cos(aa) * L / n; py += Math.sin(aa) * L / n; pts.push([px, py, aa]); }
@@ -377,6 +411,7 @@ function frond(dark, mid, light, loose, nt = 40, reach = 1) {                 //
   for (const lev of [2, 1, 0]) for (const [pts, , l, sh] of tw) if (l === lev) needles(pts, sh, 0);
   for (const [pts, w] of tw) { x.strokeStyle = 'rgb(52,38,26)'; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
   for (const lev of [2, 1]) for (const [pts, , l, sh] of tw) if (l === lev) needles(pts, sh, 1);
+  if (WINTER) for (const [pts, , l, sh] of tw) for (let i = 1; i < pts.length; i++) { const u = i / pts.length; if (rnd() < (l === 0 ? 0.1 : 0.22)) continue; const r = (l === 0 ? 13 : l === 1 ? 15 : 8) * (0.55 + rnd() * 0.7) * (1 - 0.35 * u), b = 196 + rnd() * 48; x.fillStyle = `rgb(${b * 0.94 | 0},${b * 0.97 | 0},${Math.min(255, b * 1.04) | 0})`; x.beginPath(); x.ellipse(pts[i][0], pts[i][1], r * 1.5, r * 0.75, pts[i][2], 0, 6.3); x.fill(); }
   const im = x.getImageData(0, 0, W, Hh), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = mix(dark[0], mid[0], 0.5); d[i + 1] = mix(dark[1], mid[1], 0.5); d[i + 2] = mix(dark[2], mid[2], 0.5); }        // no black fringes
   const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, Hh, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
 }
@@ -394,10 +429,13 @@ function conifer(h, seedN, nb, segs, larch) {
   const g = new THREE.BufferGeometry(); for (const [n, a, z] of [['position', P, 3], ['uv', U, 2], ['normal', N, 3], ['color', C, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, z)); g.setIndex(I);
   return [g, shadeAll(new THREE.CylinderGeometry(h * 0.002, h * 0.0145, h, segs > 1 ? 9 : 5, 1).translate(0, h / 2, 0), larch ? 0.75 : 0.6)];
 }
+// lone farmhouses on the winter evening: [how far round, metres to the right of the track]. No trees grow on them or in front of them.
+const STEADS = [[512, 13], [1782, -12], [2251, -14], [2820, 14], [4527, 14], [4607, 17], [5500, -15], [6404, 17], [6966, -15], [7008, -15], [7301, -16]], CLEAR = WINTER ? STEADS.flatMap(([s, d]) => { const f = frameAt(s); return [d * 0.6, d + Math.sign(d) * 5].map(q => [f.p.x + f.r.x * q, f.p.z + f.r.z * q]); }) : [];
+const inVillage = (x, z) => { if (x < 250 || x > 880 || z < 150 || z > 340) return false; const [s, d] = roadSD(x, z); return s > VIL.from - 14 && s < VIL.to + 12 && d > -54 && d < 48; };
 const trees = (() => {
   const fm = (map, glow) => leafFix(new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true }), glow);
   const sprM = fm(frond([17, 27, 20], [44, 62, 38], [112, 122, 66], 0.1, 44), 0.8), larM = fm(frond([92, 62, 20], [182, 130, 40], [236, 196, 96], 0.35, 34, 0.9), 0.8);
-  sprM.color.setRGB(1.6, 1.6, 1.45); T.bark.repeat.set(1, 4); const bark = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xd8c2b2, roughness: 1, vertexColors: true });
+  WINTER ? sprM.color.setRGB(1, 1, 1) : sprM.color.setRGB(1.6, 1.6, 1.45); T.bark.repeat.set(1, 4); const bark = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xd8c2b2, roughness: 1, vertexColors: true });
   const kinds = [[22, 101, 0], [24, 202, 0], [20, 303, 0], [21, 404, 1], [18, 505, 1]].map(([h, sd, larch]) => ({ h, larch, hi: conifer(h, sd, larch ? 210 : 270, 3, larch), lo: conifer(h, sd + 7, larch ? 80 : 100, 1, larch), mat: larch ? larM : sprM, set: [] }));
   // a portrait of each tree, taken once from the side, for when it is far away
   const portrait = k => { const h = k.h, s2 = new THREE.Scene(), cam = new THREE.OrthographicCamera(-h * 0.25, h * 0.25, h * 1.02, -h * 0.02, -50, 50); s2.add(new THREE.AmbientLight(0xffffff, Math.PI));
@@ -411,7 +449,7 @@ const trees = (() => {
         vNormal = normalize((viewMatrix * vec4(normalize(rt * (uv.x - .5) * 3.2 + vec3(0., .55, 0.) + fw * .55), 0.)).xyz);`); })]; };
   for (const k of kinds) k.far = portrait(k);
   // where they grow: woods on the lower slopes, thinning with height, larches more towards the top, and open ground between the bends
-  seed = 77; const all = [], add = (x, y, z, s, lar) => { const ks = kinds.filter(k => !!k.larch === lar), k = ks[rnd() * ks.length | 0], m = new THREE.Matrix4().compose(new V3(x, y - 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.05, rnd() * 6.283, (rnd() - 0.5) * 0.05)), new V3(s, s * (0.9 + rnd() * 0.25), s)), v = 0.78 + rnd() * 0.4;
+  seed = 77; const all = [], add = (x, y, z, s, lar) => { const ks = kinds.filter(k => !!k.larch === (lar && !WINTER)), k = ks[rnd() * ks.length | 0]; if (WINTER && (inVillage(x, z) || CLEAR.some(([a, b]) => Math.hypot(x - a, z - b) < 10.5))) return; const m = new THREE.Matrix4().compose(new V3(x, y - 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.05, rnd() * 6.283, (rnd() - 0.5) * 0.05)), new V3(s, s * (0.9 + rnd() * 0.25), s)), v = 0.78 + rnd() * 0.4;
     k.set.push({ x, y, z, m: m.elements, c: lar ? [v * (0.95 + rnd() * 0.1), v * (0.9 + rnd() * 0.16), v * 0.9] : [v * (0.95 + rnd() * 0.15), v, v * 0.95] }); all.push(1); };
   for (let n = 0, c = 0; n < 300000 && c < 9000; n++) { const x = FX[0] + 5 + rnd() * (FX[1] - FX[0] - 10), z = FZ[0] + 5 + rnd() * (FZ[1] - FZ[0] - 10), d = roadD(x, z); if (d < 5.5 || d > 130 || [[596, 284]].some(([a, b]) => Math.hypot(x - a, z - b) < 14)) continue; const y = H(x, z), inside = Math.abs(x - 10) < 128 && z < 160;
     const grove = fbm(x / 38 + 9, z / 38 + 2, 3), low = 1 - sstep(105, 225, y), p = (inside ? 0.05 + 0.3 * sstep(0.5, 0.62, grove) : 0.15 + 0.85 * sstep(0.4, 0.56, grove)) * low * (z > 225 ? 0.35 : 1) * (d < 9 ? 0.35 : 1); if (rnd() > p || slopeAt(x, z) > 1.0) continue;
@@ -429,7 +467,7 @@ const trees = (() => {
 /* ---------- close to the track: every blade of grass, rusty shrubs, stones and boulders ----------
    The grass is two square patches that move along with you. Each clump keeps its place on the ground as the patch slides over it, and
    the graphics card plants it: it looks up the height of the hill, stays off the gravel and the rock, and bends it in the wind. */
-const grass = (() => {
+const grass = WINTER ? { step() {} } : (() => {
   const dat = new Float32Array(GX * GZ * 2); for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) { dat[k * 2] = GH[k] + (GD[k] < FLAT ? 0.33 : 0); dat[k * 2 + 1] = GD[k]; }
   for (const [x, z] of WALLED) { const i0 = Math.round((x - FX[0]) / STEP), j0 = Math.round((z - FZ[0]) / STEP); for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) if (i >= 0 && j >= 0 && i < GX && j < GZ && Math.hypot(FX[0] + i * STEP - x, FZ[0] + j * STEP - z) < 0.95) dat[(j * GX + i) * 2 + 1] = 1.62; }
   renderer.extensions.get('OES_texture_float_linear'); const tH = new THREE.DataTexture(dat, GX, GZ, THREE.RGFormat, THREE.FloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
@@ -469,6 +507,8 @@ const grass = (() => {
   return { step(cam, ahead, above) { U.uC.value.copy(cam).addScaledVector(ahead, 0); for (const m of meshes) m.visible = !above; for (const p of parts) p.visible = !above && p.userData.c.distanceToSquared(cam) < 3600; } };
 })();
 
+const village = WINTER ? (await import('./alpine-village.js?v=2')).buildVillage({ THREE, scene, camera, renderer, R, frameAt, H, VIL, LAMPS, T, loader, canvas2d, ctex, vnoise, fbm, sstep, mix, hash, tN, NOISE_GL, GROUND_GL, time: skyU.uTime, WALLON, RAILS, STEADS }) : null;
+
 /* ---------- the film look: haze and rays, glow, and the lens ---------- */
 const composer = new EffectComposer(renderer);
 const size2 = renderer.getDrawingBufferSize(new THREE.Vector2()), film = new THREE.WebGLRenderTarget(size2.x, size2.y, { type: THREE.HalfFloatType, samples: 4 });
@@ -483,7 +523,8 @@ const airMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
   vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
   fragmentShader: `#include <packing>
     uniform sampler2D tDepth, tSun; uniform mat4 uSunM, uInvProj, uProj, uCamWorld; uniform vec3 uSun; uniform float uNear, uFar, uAO, uAir; uniform vec2 uRes; varying vec2 vUv;
-    vec3 at(vec2 uv){ float d = texture2D(tDepth, uv).x, z = -perspectiveDepthToViewZ(d, uNear, uFar); vec4 v = uInvProj * vec4(uv * 2. - 1., 1., 1.); vec3 q = v.xyz / v.w; return q * (z / -q.z); }
+    vec3 at(vec2 uv){ vec2 F = vec2(textureSize(tDepth, 0)); uv = (floor(uv * F + .25) + .5) / F;      // the middle of a pixel: on the line between two, rounding picks one or the other and smooth snow shows a grid
+      float d = texture2D(tDepth, uv).x, z = -perspectiveDepthToViewZ(d, uNear, uFar); vec4 v = uInvProj * vec4(uv * 2. - 1., 1., 1.); vec3 q = v.xyz / v.w; return q * (z / -q.z); }
     void main(){
       vec3 P = at(vUv); float z = -P.z, n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), open = 1., lit = 0.;
       if (uAO > 0. && z < 160. && z > .9) {
@@ -505,7 +546,7 @@ const airMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
     }` });
 const airQuad = new FullScreenQuad(airMat);
 const atmos = new ShaderPass({
-  uniforms: { tScene: { value: film.texture }, tDepth: { value: film.depthTexture }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uSun: { value: SUN }, uSunUV: { value: new THREE.Vector2() }, uSunOn: { value: 1 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uRays: { value: 1 }, uCamY: { value: 0 }, uMist: { value: 1 }, tAir: { value: null }, uARes: { value: new THREE.Vector2() }, uAO: { value: 1 }, uAir: { value: 1 }, uHaze: { value: new V3(0.46, 0.46, 0.62) }, uHazeSun: { value: new V3(1.15, 0.68, 0.36) } },
+  uniforms: { tScene: { value: film.texture }, tDepth: { value: film.depthTexture }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uSun: { value: SUN }, uSunUV: { value: new THREE.Vector2() }, uSunOn: { value: 1 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uRays: { value: 1 }, uCamY: { value: 0 }, uMist: { value: 1 }, tAir: { value: null }, uARes: { value: new THREE.Vector2() }, uAO: { value: 1 }, uAir: { value: 1 }, uHaze: { value: WINTER ? new V3(0.12, 0.19, 0.35) : new V3(0.46, 0.46, 0.62) }, uHazeSun: { value: WINTER ? new V3(0.15, 0.22, 0.38) : new V3(1.15, 0.68, 0.36) } },
   vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
   fragmentShader: `#include <packing>
     uniform sampler2D tScene, tDepth; uniform mat4 uInvProj, uCamWorld; uniform vec3 uSun; uniform vec2 uSunUV; uniform float uSunOn, uNear, uFar, uRays; uniform vec3 uHaze, uHazeSun; uniform float uCamY, uMist, uAO, uAir; uniform sampler2D tAir; uniform vec2 uARes; varying vec2 vUv;
@@ -519,13 +560,13 @@ const atmos = new ShaderPass({
       { float sunny = smoothstep(.5, 2.2, dot(c.rgb, vec3(.3, .55, .15))); c.rgb *= mix(vec3(1.), mix(vec3(.16, .13, .15), vec3(1.), ar.r), uAO * (1. - .45 * sunny)); }        // in full sun the dark corners matter less
       if (dp < 1.) {                                                    // clear mountain air, blue with distance, that thickens with distance and glows towards the sun
         float z = -perspectiveDepthToViewZ(dp, uNear, uFar), dist = z * length(dv) / max(-dv.z, 1e-4);
-        float amt = (1. - exp(-dist * 0.00014 * (.4 + .6 * uMist))) * (0.55 + 0.45 * exp(-max(dw.y, 0.) * 6.));
+        float amt = (1. - exp(-dist * ${WINTER ? '0.0011' : '0.00014'} * (.4 + .6 * uMist))) * ${WINTER ? '(0.3 + 0.7 * exp(-max(dw.y, 0.) * 5.))' : '(0.55 + 0.45 * exp(-max(dw.y, 0.) * 6.))'};
         // and mist lying on the valley floor: added up along the line of sight
         float y0 = uCamY, y1 = uCamY + dw.y * dist, k = 34., dy = y1 - y0, air = abs(dy) > .5 ? k * (exp(-max(y0, 0.) / k) - exp(-max(y1, 0.) / k)) / dy : exp(-max(y0, 0.) / k);
-        float mist = 1. - exp(-max(dist - 60., 0.) * .0012 * uMist * max(air, 0.)); c.rgb = mix(c.rgb, mix(vec3(.56, .54, .66), uHazeSun, pow(s, 4.) * .85), mist * .9);
+        float mist = 1. - exp(-max(dist - 60., 0.) * .0012 * uMist * max(air, 0.)); c.rgb = mix(c.rgb, mix(${WINTER ? 'uHaze' : 'vec3(.56, .54, .66)'}, uHazeSun, pow(s, 4.) * .85), mist * ${WINTER ? '.35' : '.9'});
         vec3 hz = mix(uHaze, uHazeSun, pow(s, 8.));
         c.rgb = mix(c.rgb, hz, clamp(amt, 0., .92));
-        c.rgb += vec3(1.2, 0.66, 0.28) * pow(s, 14.) * min(dist / 250., 1.) * .16 * mix(1., .25 + .9 * ar.g, uAir);     // the air between you and the sun is lit
+        ${WINTER ? '//' : ''} c.rgb += vec3(1.2, 0.66, 0.28) * pow(s, 14.) * min(dist / 250., 1.) * .16 * mix(1., .25 + .9 * ar.g, uAir);     // the air between you and the sun is lit
       }
       { float g = .55, ph = (1. - g * g) / pow(1. + g * g - 2. * g * s, 1.5) * .085, th = (.4 + .75 * exp(-max(uCamY - 60., 0.) / 90.)) * (dp < 1. ? 1. : .1) * smoothstep(-.2, .75, s), b = ar.g / (1. + 2.6 * ar.g); c.rgb *= 1. - .22 * uAir * b * th; c.rgb += uAir * b * ph * th * vec3(2.35, 1.3, .6); }          // the sunlit mist itself, brightest looking towards the sun
       // rays: walk towards the sun on screen, counting the open sky along the way, so light falls between the trunks
@@ -536,7 +577,8 @@ const atmos = new ShaderPass({
     }`
 });
 atmos.uniforms.tScene.value = film.texture; atmos.uniforms.tDepth.value = film.depthTexture; atmos.uniforms.tAir.value = half.texture; composer.addPass(atmos);
-const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 2.4); composer.addPass(bloom);
+if (WINTER) { atmos.uniforms.uAir.value = 0; atmos.uniforms.uRays.value = 0; }
+const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), WINTER ? 0.42 : 0.35, WINTER ? 0.75 : 0.6, WINTER ? 1.0 : 2.4); composer.addPass(bloom);
 const lens = new ShaderPass({
   uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uOn: { value: 1 }, uTime: { value: 0 }, uSpeed: { value: 0 }, uSunUV: { value: new THREE.Vector2() }, uSunOn: { value: 1 } },
   vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
@@ -564,13 +606,13 @@ composer.addPass(new OutputPass());
 const look = new V3(), sunScr = new V3(), SL = new THREE.Matrix4().lookAt(SUN, new V3(), new V3(0, 1, 0)), SLi = SL.clone().invert(), tgt = new V3(); let expo = null;
 function step(dt, lap = 0, speed = 0, above = false) {
   skyU.uTime.value += dt; camera.updateMatrixWorld(); camera.getWorldDirection(look); const y = camera.position.y - 1.5, lit = above ? 1 : sstep(SHADE_Y - 14, SHADE_Y + 16, y);
-  const want = above ? 1.5 : mix(1.4, 0.9, lit); expo = expo === null ? want : expo + (want - expo) * Math.min(1, dt * 1.5); renderer.toneMappingExposure = expo;               // the eye opens up in the shade of the valley
+  if (village) village.step(dt, camera, speed); const want = WINTER ? 1.25 : above ? 1.5 : mix(1.4, 0.9, lit); expo = expo === null ? want : expo + (want - expo) * Math.min(1, dt * 1.5); renderer.toneMappingExposure = expo;               // the eye opens up in the shade of the valley
   // the shadow map follows along, moved in whole texels so the shadows don't shimmer
   tgt.copy(camera.position).addScaledVector(look, above ? 700 : 45).applyMatrix4(SLi); const tx = 180 / 2048; tgt.x = Math.round(tgt.x / tx) * tx; tgt.y = Math.round(tgt.y / tx) * tx; tgt.applyMatrix4(SL);
   sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(SUN, 350); sun.target.updateMatrixWorld();
-  sunV.value.copy(SUN).transformDirection(camera.matrixWorldInverse); sunAmt.value = lit;
+  sunV.value.copy(SUN).transformDirection(camera.matrixWorldInverse); sunAmt.value = WINTER ? 0 : lit;
   sunScr.copy(camera.position).addScaledVector(SUN, 5000).project(camera); const on = sunScr.z < 1 ? sstep(1.4, 0.9, Math.max(Math.abs(sunScr.x), Math.abs(sunScr.y))) : 0, A = atmos.uniforms, E = lens.uniforms;
-  A.uSunUV.value.set(sunScr.x * 0.5 + 0.5, sunScr.y * 0.5 + 0.5); E.uSunUV.value.copy(A.uSunUV.value); A.uSunOn.value = E.uSunOn.value = on;
+  A.uSunUV.value.set(sunScr.x * 0.5 + 0.5, sunScr.y * 0.5 + 0.5); E.uSunUV.value.copy(A.uSunUV.value); A.uSunOn.value = E.uSunOn.value = WINTER ? 0 : on;
   A.uInvProj.value.copy(camera.projectionMatrixInverse); A.uCamWorld.value.copy(camera.matrixWorld); A.uCamY.value = camera.position.y; A.uMist.value = above ? 0.12 : 1; A.uNear.value = camera.near; A.uFar.value = camera.far;
   E.uTime.value = performance.now() / 1000; E.uSpeed.value = above ? 0 : speed;
   sky.position.copy(camera.position); trees.sort(camera.position); grass.step(camera.position, look, above);
@@ -581,5 +623,5 @@ const render = () => { renderer.setRenderTarget(film); renderer.render(scene, ca
 const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); renderer.getDrawingBufferSize(size2); film.setSize(size2.x, size2.y); half.setSize(size2.x >> 1, size2.y >> 1); lens.uniforms.uRes.value.set(innerWidth, innerHeight); };
 // the track for the game to ride: a point every 4 m
 const road = []; for (let i = 0; i < R.n; i += 4) road.push([R.X[i], R.Y[i] + 0.06, R.Z[i]]);
-return { road, LEN: R.LEN, view: R.view, hair: R.hair, air: atmos.uniforms, R, ALT, BENDS, H, lens, step, render, resize };
+return { road, fire: village && village.fire, LEN: R.LEN, view: R.view, hair: R.hair, air: atmos.uniforms, R, ALT, BENDS, H, lens, step, render, resize };
 }
```

### The village (`alpine-village.js` at `9bece6c`, complete, by section)

#### L1–7: header, inputs, seeded random

```js
// The village on the winter evening of the Alpine Pass: timber chalets close on both sides of a snowy street, a stream in a stone channel with a
// red bridge over it, hanging signs, balconies, icicles, smoking chimneys, and lamps. Everything is built here from boards, beams and
// lumps of snow; the only pictures used are a photograph of old timber and one of rock. alpine-world.js calls buildVillage() once.
export function buildVillage({ THREE, scene, camera, renderer, R, frameAt, H, VIL, LAMPS, T, loader, canvas2d, ctex, vnoise, fbm, sstep, mix, hash, tN, NOISE_GL, GROUND_GL, time, WALLON, RAILS, STEADS }) {
const V3 = THREE.Vector3, M4 = THREE.Matrix4;
let seed = 4021; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, pick = a => a[rnd() * a.length | 0], rr = (a, b) => a + rnd() * (b - a);

```

#### L8–45: materials, snow crust, painted windows

```js
/* ---------- materials ---------- */
const photo = (url, srgb) => { const t = loader.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const woodD = photo('assets/rough_wood_diff_1k.jpg', true), woodN = photo('assets/rough_wood_nor_gl_1k.jpg', false);
// snow settles on whatever faces up: a thin crust on beams, sills and stones, thicker where the noise says so
const crust = (m, amt = 1) => { m.onBeforeCompile = s => { s.uniforms.tN = tN;
    s.vertexShader = 'varying vec3 vW, vWN;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vec4 wq = vec4(transformed, 1.); vec3 nq = objectNormal;\n#ifdef USE_INSTANCING\n wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;\n#endif\n vW = (modelMatrix * wq).xyz; vWN = normalize(mat3(modelMatrix) * nq);');
    s.fragmentShader = 'varying vec3 vW, vWN;\n' + NOISE_GL + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float n = fbm(vW.xz * 1.7 + vW.y) * .6 + fbm(vW.xz * 7. + vW.y * 3.) * .4, up = vWN.y; float sn = smoothstep(.45, .7, up + (n - .5) * .7) * ${amt.toFixed(2)}; sn = max(sn, smoothstep(.62, .74, n) * .35 * smoothstep(-.2, .3, up) * ${amt.toFixed(2)});
        diffuseColor.rgb *= .8 + .4 * fbm(vec2(vW.x + vW.z, vW.y * 2.) * .9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .93), sn); }`); }; m.customProgramCacheKey = () => 'crust' + amt; return m; };
const wood = (c, n = 1) => crust(new THREE.MeshStandardMaterial({ map: woodD, normalMap: woodN, normalScale: new THREE.Vector2(n, n), color: c, roughness: 0.9 }));
const plasterTex = (() => { const [c, x] = canvas2d(512, 512); x.fillStyle = '#cfc6b4'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const l = rnd(); x.fillStyle = l < 0.5 ? `rgba(70,58,44,${rnd() * 0.07})` : `rgba(255,250,238,${rnd() * 0.1})`; x.beginPath(); x.ellipse(rnd() * 512, rnd() * 512, 2 + rnd() * 16, 1 + rnd() * 7, rnd() * 3, 0, 6.3); x.fill(); } for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(60,48,36,${0.1 + rnd() * 0.16})`; x.lineWidth = 0.7 + rnd(); x.beginPath(); let a = rnd() * 512, b = rnd() * 512; x.moveTo(a, b); for (let k = 0; k < 9; k++) { a += (rnd() - 0.5) * 34; b += rnd() * 24; x.lineTo(a, b); } x.stroke(); } const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const stoneTex = (() => { // rubble: rounded stones of every size, packed, with deep joints
  const [c, x] = canvas2d(1024, 1024); x.fillStyle = '#5d574e'; x.fillRect(0, 0, 1024, 1024); const pts = []; for (let k = 0; k < 9000 && pts.length < 620; k++) { const r = 18 + rnd() ** 2 * 40, p = [rnd() * 1024, rnd() * 1024, r]; if (pts.every(q => { const dx = Math.min(Math.abs(q[0] - p[0]), 1024 - Math.abs(q[0] - p[0])), dy = Math.min(Math.abs(q[1] - p[1]), 1024 - Math.abs(q[1] - p[1])); return Math.hypot(dx / 1.25, dy) > (q[2] + r) * 0.74; })) pts.push(p); }
  for (const [px, py, r] of pts) { const g = 74 + rnd() * 66, w = rnd() * 14, sides = 8, a0 = rnd() * 6, rad = [...Array(sides)].map(() => r * (0.86 + rnd() * 0.3)); for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) { const X = px + ox, Y = py + oy; if (X < -90 || Y < -90 || X > 1114 || Y > 1114) continue; const gr = x.createRadialGradient(X - r * 0.3, Y - r * 0.4, r * 0.1, X, Y, r * 1.3); gr.addColorStop(0, `rgb(${g * 1.25 + w | 0},${g * 1.22 + w * 0.6 | 0},${g * 1.18 | 0})`); gr.addColorStop(0.75, `rgb(${g * 0.85 + w | 0},${g * 0.83 | 0},${g * 0.8 | 0})`); gr.addColorStop(1, `rgb(${g * 0.55 | 0},${g * 0.53 | 0},${g * 0.5 | 0})`); x.fillStyle = gr; x.beginPath(); for (let i = 0; i <= sides; i++) { const a = a0 + i / sides * 6.283, q = rad[i % sides], a2 = a0 + (i - 0.5) / sides * 6.283, q2 = rad[(i + sides - 1) % sides] * 0.5 + q * 0.5; const ex = X + Math.cos(a) * q * 1.25, ey = Y + Math.sin(a) * q; if (!i) x.moveTo(ex, ey); else x.quadraticCurveTo(X + Math.cos(a2) * q2 * 1.42, Y + Math.sin(a2) * q2 * 1.14, ex, ey); } x.fill(); } }
  for (let i = 0; i < 16000; i++) { x.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * 0.22})` : `rgba(235,230,220,${rnd() * 0.13})`; x.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 4, 1 + rnd() * 3); } const t = ctex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
// windows: sixteen of them, painted: lamplight through curtains, a plant on the sill, a candle, shelves; the last four are dark
const winTex = (() => { const [c, x] = canvas2d(2048, 1024); for (let i = 0; i < 16; i++) { const X = (i % 8) * 256, Y = (i / 8 | 0) * 512, W = 256, Hh = 512, dark = i >= 12; x.save(); x.beginPath(); x.rect(X, Y, W, Hh); x.clip();
    if (dark) { const g = x.createLinearGradient(X, Y, X, Y + Hh); g.addColorStop(0, '#1b2740'); g.addColorStop(1, '#05070c'); x.fillStyle = g; x.fillRect(X, Y, W, Hh); x.fillStyle = 'rgba(120,130,150,.12)'; x.fillRect(X, Y, 46, Hh); x.fillRect(X + W - 46, Y, 46, Hh); x.restore(); continue; }
    const cx = X + W * rr(0.3, 0.7), cy = Y + Hh * rr(0.22, 0.42), g = x.createRadialGradient(cx, cy, 8, cx, cy, 400), hot = rnd(); g.addColorStop(0, '#fff0c4'); g.addColorStop(0.18, hot < 0.5 ? '#ffd083' : '#ffc46e'); g.addColorStop(0.55, '#d98a3a'); g.addColorStop(1, '#6a3512'); x.fillStyle = g; x.fillRect(X, Y, W, Hh);
    x.fillStyle = 'rgba(70,34,12,.5)'; if (i % 4 === 1) { for (let s = 0; s < 3; s++) { x.fillRect(X + 60, Y + 170 + s * 100, 136, 6); for (let b = 0; b < 7; b++) { x.fillStyle = pick(['rgba(90,30,18,.7)', 'rgba(40,50,36,.7)', 'rgba(60,40,24,.8)', 'rgba(150,110,60,.6)']); const h = rr(34, 62); x.fillRect(X + 66 + b * 18, Y + 170 + s * 100 - h, 13, h); } } }
    if (i % 4 === 2) { x.fillStyle = 'rgba(46,22,8,.85)'; x.fillRect(X + 108, Y + 420, 44, 60); for (let l = 0; l < 22; l++) { x.beginPath(); x.ellipse(X + 130 + rr(-46, 46), Y + 380 + rr(-70, 40), 20, 8, rr(-1.4, 1.4), 0, 6.3); x.fillStyle = `rgba(${rr(30, 60) | 0},${rr(40, 64) | 0},18,.85)`; x.fill(); } }
    if (i % 4 === 3) { x.fillStyle = 'rgba(60,28,10,.8)'; x.beginPath(); x.moveTo(cx - 34, Y + 150); x.lineTo(cx + 34, Y + 150); x.lineTo(cx + 18, Y + 104); x.lineTo(cx - 18, Y + 104); x.fill(); x.fillRect(cx - 1, Y, 3, 104); const q = x.createRadialGradient(cx, Y + 168, 3, cx, Y + 168, 70); q.addColorStop(0, 'rgba(255,250,225,1)'); q.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = q; x.fillRect(cx - 70, Y + 150, 140, 90); }
    const cw = rr(38, 86), cc = pick([[236, 196, 140], [214, 150, 92], [246, 220, 178], [180, 80, 48]]); for (const sd of [0, 1]) for (let f = 0; f < cw; f += 3) { const k = 0.55 + 0.4 * Math.sin(f * 0.42 + i), a = 0.82; x.fillStyle = `rgba(${cc[0] * k | 0},${cc[1] * k | 0},${cc[2] * k | 0},${a})`; const px = sd ? X + W - f - 3 : X + f; x.fillRect(px, Y, 3.4, Hh * (i % 3 ? 1 : 0.8)); }
    if (i % 2) { for (let f = 0; f < W; f += 3) { const k = 0.6 + 0.35 * Math.sin(f * 0.3); x.fillStyle = `rgba(${cc[0] * k | 0},${cc[1] * k | 0},${cc[2] * k | 0},.8)`; x.fillRect(X + f, Y, 3.4, 62 + 10 * Math.sin(f * 0.12)); } }
    const v = x.createLinearGradient(X, Y + Hh * 0.6, X, Y + Hh); v.addColorStop(0, 'rgba(30,12,4,0)'); v.addColorStop(1, 'rgba(30,12,4,.6)'); x.fillStyle = v; x.fillRect(X, Y, W, Hh); x.restore(); } const t = ctex(c); return t; })();
const MAT = {
  dark: wood(0xc49a7a), mid: wood(0xf2c49a), pale: wood(0xffe2bc), red: wood(0xff5238, 0.6), green: wood(0x6f9c78, 0.6), blue: wood(0x6d94bd, 0.6),
  plaster: crust(new THREE.MeshStandardMaterial({ map: plasterTex, bumpMap: plasterTex, bumpScale: 1.5, color: 0xd8d0c2, roughness: 1 }), 0.5), ochre: crust(new THREE.MeshStandardMaterial({ map: plasterTex, bumpMap: plasterTex, bumpScale: 1.5, color: 0xc99a5c, roughness: 1 }), 0.5), rose: crust(new THREE.MeshStandardMaterial({ map: plasterTex, bumpMap: plasterTex, bumpScale: 1.5, color: 0xb8806a, roughness: 1 }), 0.5),
  stone: crust(new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneTex, bumpScale: 6, color: 0xb9b4ac, roughness: 0.95 }), 0.9), iron: crust(new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.5, metalness: 0.3 }), 0.6),
  glass: new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.12, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 1.25, defines: { LAMP_GLOSS: 1, STANDARD: '' } }), lampglass: new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 2.9, 1.0) }),
  ice: new THREE.MeshStandardMaterial({ color: 0xa8c4e4, roughness: 0.12, transparent: true, opacity: 0.72, defines: { LAMP_GLOSS: 1, STANDARD: '' } }),
  snow: new THREE.MeshStandardMaterial({ color: 0xdfe6f4, roughness: 0.92 })
};
MAT.stone.color.setRGB(1.15, 1.1, 1.03);
MAT.snow.onBeforeCompile = s => { s.uniforms.tN = tN; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
  s.fragmentShader = 'varying vec3 vW;\n' + NOISE_GL + '\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', `{ vec2 q = vW.xz * 2.2 + vW.y * 1.3; float e = .09, a = fbm(q), k = smoothstep(30., 6., length(vW - cameraPosition)); vec3 wn = inverseTransformDirection(normal, viewMatrix); wn = normalize(wn + vec3(a - fbm(q + vec2(e, 0.)), 0., a - fbm(q + vec2(0., e))) * 2.6 * k); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`)
    .replace('#include <emissivemap_fragment>', `{ vec2 g = mod(floor(vW.xz * 130. + vW.y * 70.), 911.), g3 = fract(g * vec2(.1031, .1030)); float g4 = dot(g3.xyx, g3.yxy + 33.33); float h = fract((g3.x + g4 + g3.y + g4) * (g3.x + g4) * 7.13); vec3 vd = normalize(vW - cameraPosition); totalEmissiveRadiance += vec3(.5, .65, 1.) * step(.9965, h) * step(.55, fract(h * 911. + dot(vd, vec3(31., 17., 23.)))) * .35 * smoothstep(14., 3., length(vW - cameraPosition)); }`); };

```

#### L46–63: the builder: boxes, sheets, snow ridges, icicles, lamps

```js
/* ---------- the builder: pushes boxes, lumps of snow and the like into one mesh for each material ---------- */
const parts = {}, part = m => parts[m] ||= { P: [], N: [], U: [], I: [] };
let X = new M4(); const v = new V3(), n3 = new THREE.Matrix3(), tm = new M4(), tq = new THREE.Quaternion(), te = new THREE.Euler(0, 0, 0, 'YXZ'), one = new V3(1, 1, 1);
const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
const box = (m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, uv = null) => { const p = part(m), W = tm.copy(X).multiply(new M4().compose(v.set(x, y, z), tq.setFromEuler(te.set(rx, ry, rz)), one)), S = [w, h, d], long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, ou = rnd() * 7, ov = rnd() * 7, sc = m === 'stone' ? 0.42 : m === 'plaster' || m === 'ochre' || m === 'rose' ? 0.4 : 0.7; n3.getNormalMatrix(W);
  for (const [n, a, b] of FACES) { const k = p.P.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 1, 2].map(i => (n[i] + a[i] * s + b[i] * t) * S[i] / 2); v.set(...c).applyMatrix4(W); p.P.push(v.x, v.y, v.z); v.set(...n).applyMatrix3(n3).normalize(); p.N.push(v.x, v.y, v.z);
      if (uv) p.U.push(uv[0] + (s + 1) / 2 * uv[2], uv[1] + (t + 1) / 2 * uv[3]); else { const al = a.findIndex(q => q), bl = b.findIndex(q => q), ca = c[al], cb = c[bl]; if (al === long) p.U.push(ou + cb * sc, ov + ca * sc); else p.U.push(ou + ca * sc, ov + cb * sc); } } p.I.push(k, k + 1, k + 2, k, k + 2, k + 3); } };
// a smooth sheet from a function of (u, v), with its own normals: roofs of snow, drifts, banks
const sheet = (m, nu, nv, f, local = true, ext = false) => { const p = part(m), k0 = p.P.length / 3, G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); v.set(q[0], q[1], q[2]); if (local) v.applyMatrix4(X); G.push(v.x, v.y, v.z); p.P.push(v.x, v.y, v.z); p.U.push(i / nu, j / nv); }
  const E = ext && [-1, nu + 1].map(i => [...Array(nv + 1)].map((_, j) => f(i / nu, j / nv)));      // (ext: look past the ends, so one length runs into the next without a seam)
  const g = (i, j, c) => E && (i < 0 || i > nu) ? E[i < 0 ? 0 : 1][Math.max(0, Math.min(nv, j))][c] : G[(Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))) * 3 + c]; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const ax = g(i + 1, j, 0) - g(i - 1, j, 0), ay = g(i + 1, j, 1) - g(i - 1, j, 1), az = g(i + 1, j, 2) - g(i - 1, j, 2), bx = g(i, j + 1, 0) - g(i, j - 1, 0), by = g(i, j + 1, 1) - g(i, j - 1, 1), bz = g(i, j + 1, 2) - g(i, j - 1, 2); let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1, s = ny < 0 ? -1 : 1; p.N.push(nx / l * s, ny / l * s, nz / l * s); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; p.I.push(a, b, d, a, d, c); } };
// a ridge of snow lying along a line: rounded on top, uneven, petering out at its ends
const cap = (x0, y0, z0, x1, y1, z1, w, h, seg = 0.3) => { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, hz = Math.hypot(dx, dz) || 1, sx = -dz / hz, sz = dx / hz, o = rnd() * 90, nu = Math.max(3, Math.min(60, L / seg | 0));
  sheet('snow', nu, 6, (u, q) => { const e = Math.min(1, Math.min(u, 1 - u) * L / (h * 1.3 + 0.04)), r = Math.sqrt(1 - (1 - e) ** 2), a = q * Math.PI, hh = h * r * (0.72 + 0.6 * vnoise(u * L * 1.4 + o, 3)), ww = w / 2 * (0.6 + 0.4 * r) * (1 + 0.16 * (vnoise(u * L * 2.3 + o, 9) - 0.5)); return [x0 + (x1 - x0) * u + sx * Math.cos(a) * ww, y0 + (y1 - y0) * u + Math.sin(a) * hh - 0.015, z0 + (z1 - z0) * u + sz * Math.cos(a) * ww]; }); };
const icic = []; const icicles = (x0, y0, z0, x1, y1, z1, dens = 5, len = 0.4) => { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), o = rnd() * 50; for (let i = 0; i < L * dens; i++) { const u = rnd(), c = vnoise(u * L * 0.8 + o, 5); if (c < 0.4) continue; v.set(mix(x0, x1, u), mix(y0, y1, u), mix(z0, z1, u)).applyMatrix4(X); icic.push([v.x, v.y, v.z, (0.25 + rnd() * rnd() * 1.1) * len * (c + 0.35), 0.4 + rnd() * 0.7]); } };
const lamp = (x, y, z, I, glow = 1) => { v.set(x, y, z).applyMatrix4(X); LAMPS.push([v.x, v.y, v.z, I, glow]); };

```

#### L64–92: windows, doors, balconies, signs

```js
/* ---------- windows, doors, balconies, signs ---------- */
function windowAt(x, y, z, w, h, o = {}) { // a framed window standing a little proud of the wall, with bars, a sill of snow, and shutters
  const lit = o.lit ?? rnd() < 0.72, i = lit ? rnd() * 12 | 0 : 12 + (rnd() * 4 | 0), fr = o.frame || 'pale', f = 0.085, bars = o.bars || (w > 1.3 ? 3 : 2);
  box('glass', w, h, 0.03, x, y + h / 2, z + 0.03, 0, 0, 0, [(i % 8) / 8 + 0.002, i < 8 ? 0.502 : 0.002, 0.121, 0.496]);
  for (const s of [-1, 1]) { box(fr, f, h + f * 2, 0.14, x + s * (w + f) / 2, y + h / 2, z + 0.07); box(fr, w + f * 2 + 0.06, f, 0.15, x, y + h / 2 + s * (h + f) / 2, z + 0.075); }
  for (let b = 1; b < bars; b++) box(fr, 0.045, h, 0.07, x - w / 2 + w * b / bars, y + h / 2, z + 0.06); box(fr, w, 0.045, 0.07, x, y + h * 0.62, z + 0.06); if (h > 1.5) box(fr, w, 0.045, 0.07, x, y + h * 0.3, z + 0.06);
  box(fr, w + 0.34, 0.07, 0.26, x, y - f - 0.03, z + 0.12); cap(x - w / 2 - 0.16, y - f, z + 0.14, x + w / 2 + 0.16, y - f, z + 0.14, 0.26, rr(0.07, 0.15), 0.12); box(fr, w + 0.4, 0.06, 0.24, x, y + h + f + 0.05, z + 0.11); cap(x - w / 2 - 0.2, y + h + f + 0.07, z + 0.11, x + w / 2 + 0.2, y + h + f + 0.07, z + 0.11, 0.22, rr(0.05, 0.1), 0.12);
  if (o.shut) for (const s of [-1, 1]) { const sw = w * 0.5, sx = x + s * (w / 2 + f + sw / 2 + 0.02); for (let b = 0; b < 3; b++) box(o.shut, sw / 3 - 0.012, h + 0.1, 0.045, sx + (b - 1) * sw / 3, y + h / 2, z + 0.045); for (const q of [0.18, 0.82]) box(o.shut, sw, 0.09, 0.035, sx, y + h * q, z + 0.085); }
  if (o.boxf) { box('dark', w + 0.1, 0.2, 0.24, x, y - 0.26, z + 0.26); for (let b = 0; b < 9; b++) box('green', 0.03, rr(0.12, 0.26), 0.03, x + rr(-w / 2, w / 2), y - 0.12, z + 0.26, rr(-0.5, 0.5), 0, rr(-0.5, 0.5)); cap(x - w / 2, y - 0.17, z + 0.26, x + w / 2, y - 0.17, z + 0.26, 0.26, 0.13, 0.12); }
  return lit; }
function doorAt(x, y, z, roof = true, w = 1.15, h = 2.15) { // a heavy boarded door under a little roof, a lantern beside it, steps and a mat of trodden snow
  for (let b = 0; b < 6; b++) box('mid', w / 6 - 0.01, h, 0.06, x - w / 2 + (b + 0.5) * w / 6, y + h / 2, z + 0.04); for (const q of [0.2, 0.78]) box('dark', w, 0.13, 0.04, x, y + h * q, z + 0.085); box('glass', w * 0.45, 0.4, 0.03, x, y + h * 0.62 - 0.1, z + 0.085, 0, 0, 0, [0.002, 0.502, 0.121, 0.3]);
  for (const s of [-1, 1]) box('dark', 0.16, h + 0.1, 0.24, x + s * (w / 2 + 0.08), y + h / 2, z + 0.1); box('dark', w + 0.6, 0.2, 0.28, x, y + h + 0.1, z + 0.12); box('stone', w + 0.9, 0.16, 0.9, x, y - 0.06, z + 0.45); box('stone', w + 1.3, 0.14, 0.6, x, y - 0.2, z + 1.05);
  if (roof) { for (const s of [-1, 1]) box('dark', 0.09, 0.09, 1.0, x + s * (w / 2 + 0.2), y + h + 0.42, z + 0.42, 0.75); box('dark', w + 0.9, 0.06, 1.15, x, y + h + 0.72, z + 0.52, 0.32); roofSnow([x - w / 2 - 0.45, y + h + 0.58, z + 1.08], [1, 0, 0], w + 0.9, [0, 0.32, -0.95], 1.12, 0.2); icicles(x - w / 2 - 0.4, y + h + 0.54, z + 1.09, x + w / 2 + 0.4, y + h + 0.54, z + 1.09, 9, 0.22); }
  lantern(x + w / 2 + 0.5, y + h - 0.12, z + 0.3, 7); }
function lantern(x, y, z, I = 8) { box('iron', 0.04, 0.04, 0.34, x, y + 0.26, z - 0.14); box('iron', 0.2, 0.03, 0.2, x, y + 0.2, z); box('iron', 0.12, 0.07, 0.12, x, y + 0.25, z); box('lampglass', 0.11, 0.2, 0.11, x, y + 0.07, z); for (const a of [-1, 1]) for (const b of [-1, 1]) box('iron', 0.018, 0.26, 0.018, x + a * 0.08, y + 0.07, z + b * 0.08); box('iron', 0.17, 0.03, 0.17, x, y - 0.06, z); cap(x - 0.1, y + 0.27, z, x + 0.1, y + 0.27, z, 0.22, 0.09, 0.05); lamp(x, y + 0.07, z + 0.12, I, 0.55); }
function balcony(x0, x1, y, z, dep = 1.15) { const L = x1 - x0, c = (x0 + x1) / 2; box('dark', L, 0.09, dep, c, y, z + dep / 2); for (let x = x0 + 0.2; x < x1; x += 0.95) { box('dark', 0.14, 0.18, dep + 0.25, x, y - 0.13, z + dep / 2); box('dark', 0.12, 0.12, dep * 0.95, x, y - 0.5, z + dep * 0.36, -0.72); } box('mid', L, 0.12, 0.05, c, y - 0.02, z + dep + 0.02);
  const rail = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = l / 0.155 | 0, ry = -Math.atan2(bz - az, bx - ax); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, px = mix(ax, bx, u), pz = mix(az, bz, u); box('mid', 0.1, 0.3, 0.032, px, y + 0.24, pz, 0, ry); box('mid', 0.055, 0.2, 0.032, px, y + 0.47, pz, 0, ry); box('mid', 0.1, 0.28, 0.032, px, y + 0.69, pz, 0, ry); } box('dark', l + 0.1, 0.09, 0.13, (ax + bx) / 2, y + 0.9, (az + bz) / 2, 0, ry); box('dark', l, 0.07, 0.08, (ax + bx) / 2, y + 0.1, (az + bz) / 2, 0, ry); cap(ax, y + 0.94, az, bx, y + 0.94, bz, 0.2, rr(0.12, 0.19), 0.16); };
  rail(x0, z + dep, x1, z + dep); rail(x0, z, x0, z + dep); rail(x1, z + dep, x1, z); for (const x of [x0, x1]) box('dark', 0.13, 1.0, 0.13, x, y + 0.5, z + dep); cap(x0 + 0.1, y + 0.04, z + dep - 0.22, x1 - 0.1, y + 0.04, z + dep - 0.22, 0.4, 0.16); icicles(x0, y - 0.07, z + dep + 0.03, x1, y - 0.07, z + dep + 0.03, 5, 0.34); }
const NAMES = [['GASTHOF', 'ADLER'], ['BÄCKEREI', 'HUBER'], ['ZUM', 'HIRSCHEN'], ['CAFÉ', 'EDELWEISS'], ['SKI &', 'RODEL'], ['WEIN', 'STUBE'], ['HOTEL', 'POST'], ['KÄSE', 'LADEN'], ['ZUM', 'STEINBOCK'], ['TEE', 'HAUS'], ['ALPEN', 'ROSE'], ['BUCH', 'BINDER']]; let nameI = 0; const signMats = [];
function sign(x, y, z, name) { // hung from an iron arm, lit from inside, so it glows like a lantern
  const [a, b] = name || NAMES[nameI++ % NAMES.length], [c, q] = canvas2d(256, 384), cream = rnd() < 0.7; q.fillStyle = cream ? '#f2d9a4' : '#7c2418'; q.fillRect(0, 0, 256, 384); const g = q.createRadialGradient(128, 190, 20, 128, 190, 260); g.addColorStop(0, 'rgba(255,240,200,.55)'); g.addColorStop(1, 'rgba(60,24,6,.55)'); q.fillStyle = g; q.fillRect(0, 0, 256, 384); q.strokeStyle = q.fillStyle = cream ? '#2c1608' : '#f6dfae'; q.lineWidth = 7; q.strokeRect(14, 14, 228, 356); q.textAlign = 'center';
  const fit = (s, y, m) => { let f = m; do { q.font = `700 ${f}px Georgia, serif`; f -= 2; } while (q.measureText(s).width > 198); q.fillText(s, 128, y); }; fit(a, 112, 54); fit(b, 322, 54); q.save(); q.translate(128, 200); const k = nameI % 4; q.lineWidth = 6; q.beginPath(); if (k === 0) { for (let i = 0; i < 6; i++) { const t = i * 1.047; q.moveTo(0, 0); q.lineTo(Math.cos(t) * 50, Math.sin(t) * 50); for (const s of [-0.5, 0.5]) { q.moveTo(Math.cos(t) * 30, Math.sin(t) * 30); q.lineTo(Math.cos(t + s) * 46, Math.sin(t + s) * 46); } } } else if (k === 1) { q.moveTo(-60, 42); q.lineTo(-14, -44); q.lineTo(8, -4); q.lineTo(24, -28); q.lineTo(62, 42); q.closePath(); } else if (k === 2) { q.arc(0, 0, 42, 0.5, 5.8); q.arc(16, 0, 34, 5.5, 0.8, true); } else { q.moveTo(0, 52); q.lineTo(0, -10); for (const s of [-1, 1]) { q.moveTo(0, -4); q.quadraticCurveTo(s * 44, -8, s * 42, -52); q.moveTo(s * 24, -14); q.lineTo(s * 20, -46); } } q.stroke(); q.restore();
  const t = ctex(c), m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.8 }), gm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.35, 0.9), [m, m, signMats[0] ||= new THREE.MeshStandardMaterial({ color: 0x2a1a10 }), signMats[0], signMats[0], signMats[0]]); gm.applyMatrix4(new M4().copy(X).multiply(new M4().makeTranslation(x, y, z + 0.85))); scene.add(gm);
  box('iron', 0.05, 0.05, 1.45, x, y + 0.86, z + 0.7); box('iron', 0.035, 0.035, 0.9, x, y + 1.12, z + 0.38, 0.62); for (const q of [0.5, 1.2]) box('iron', 0.02, 0.2, 0.02, x, y + 0.76, z + q); box('dark', 0.16, 0.07, 1.04, x, y + 0.7, z + 0.85); cap(x, y + 0.73, z + 0.34, x, y + 0.73, z + 1.36, 0.22, 0.13, 0.1); icicles(x, y - 0.67, z + 0.42, x, y - 0.67, z + 1.28, 9, 0.16); lamp(x + 0.35, y, z + 0.9, 3.5, 0); lamp(x - 0.35, y, z + 0.9, 3.5, 0); }
function roofSnow(o, a, La, bdir, Lb, T) { // a slab of snow on a slope: thick, rounded at every edge, sagging over the eave
  const bl = Math.hypot(...bdir), b = bdir.map(q => q / bl), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; if (n[1] < 0) n.forEach((_, i) => n[i] *= -1); const oo = rnd() * 60, ease = u => u < 0.16 ? 0.5 * (u / 0.16) ** 2 * 0.1 : u > 0.84 ? 1 - 0.05 * ((1 - u) / 0.16) ** 2 : mix(0.05, 0.95, (u - 0.16) / 0.68);
  const nu = Math.max(10, Math.min(48, La / 0.28 | 0)), nv = Math.max(8, Math.min(26, Lb / 0.32 | 0)); sheet('snow', nu, nv, (uu, vv) => { const u = ease(uu), w = ease(vv), pa = u * La, pb = w * Lb, e = Math.min(pa, La - pa, pb * 1.2) / (T * 0.95), t = Math.min(1, e), th = T * Math.sqrt(1 - (1 - t) ** 2) * (0.8 + 0.5 * vnoise(pa * 0.55 + oo, pb * 0.5)), over = Math.max(0, 1 - pb / (T * 1.6)), wav = (vnoise(pa * 0.9 + oo, 4) - 0.35) * 0.22 * over, dn = over * T * 0.34; return [0, 1, 2].map(i => o[i] + a[i] * pa + b[i] * (pb - over * T * 0.5 - wav) + n[i] * (th + 0.01) - (i === 1 ? dn : 0)); }); }

```

#### L93–122: a chalet

```js
/* ---------- a chalet ----------
   Its own frame: x along the street, y up, z out towards the street, with the front wall at z = 0. */
const smokes = [], fires = [];
function chalet(W, D, floors, o = {}) {
  const base = 0.45, G = 2.85, F = 2.5, top = base + G + F * floors, body = o.body || pick(['dark', 'mid', 'mid', 'dark']), low = o.low || pick(['plaster', 'plaster', 'stone', 'ochre', 'rose']), shut = pick(['red', 'green', 'blue', 'green', 'red']), hw = W / 2, pitch = rr(0.4, 0.5), ox = 1.05, oz = 1.75;
  box('stone', W + 0.3, base + (o.deep || 1.2), D + 0.3, 0, base / 2 - (o.deep || 1.2) / 2, -D / 2); box(low, W, G, D, 0, base + G / 2, -D / 2); box('dark', W + 0.2, 0.24, D + 0.2, 0, base + G + 0.02, -D / 2);
  // the timber floors: planks laid one on another, log ends crossing at the corners
  for (let f = 0; f < floors; f++) { const y0 = base + G + F * f, n = 11, ph = F / n; box(body, W - 0.1, F, D - 0.1, 0, y0 + F / 2, -D / 2); for (let i = 0; i < n; i++) { const j = rr(0.02, 0.05); box(body, W, ph - 0.014, 0.1, 0, y0 + (i + 0.5) * ph, -0.04 + j); for (const s of [-1, 1]) box(body, 0.1, ph - 0.014, D, s * (hw - 0.04 + j), y0 + (i + 0.5) * ph, -D / 2); if (i % 2) for (const s of [-1, 1]) box(body, 0.2, ph, 0.34, s * (hw - 0.22), y0 + (i + 0.5) * ph, 0.1); } for (const s of [-1, 1]) box('dark', 0.2, F, 0.14, s * hw * 0.96, y0 + F / 2, 0.05); }
  // the gable: upright boards cut to the slope of the roof
  const rise = Math.tan(pitch), peak = top + hw * rise; for (let x = -hw + 0.1; x < hw; x += 0.21) { const h = (hw - Math.abs(x)) * rise; if (h > 0.1) box(body, 0.195, h, 0.08, x, top + h / 2, -0.02 + rr(0, 0.03)); } box('dark', W + 0.1, 0.22, 0.2, 0, top + 0.05, 0.06);
  // the roof: rafters and purlins poking out under wide eaves, carved bargeboards, and half a metre of snow
  const Ls = (hw + ox) / Math.cos(pitch), Lr = D + oz + 0.6, zc = -D / 2 + (oz - 0.6) / 2; for (const s of [-1, 1]) { const cx = s * (hw + ox) / 2, cy = peak + 0.12 - (hw + ox) / 2 * rise; box('dark', Ls, 0.09, Lr, cx, cy, zc, 0, 0, -s * pitch); box('mid', Ls + 0.06, 0.3, 0.07, cx, cy - 0.05, oz + 0.02, 0, 0, -s * pitch); box('pale', Ls + 0.04, 0.1, 0.05, cx, cy + 0.07, oz + 0.07, 0, 0, -s * pitch);
    for (let z = oz - 0.5; z > -D; z -= 0.85) box('mid', Ls * 0.98, 0.15, 0.1, cx, cy - 0.12, z, 0, 0, -s * pitch); for (const q of [0.32, 0.74, 0.98]) box('dark', 0.22, 0.26, oz + 0.5, s * hw * q, peak - hw * q * rise - 0.22, oz / 2 - 0.35);
    const ex = s * (hw + ox), ey = peak + 0.17 - (hw + ox) * rise, T = o.T || rr(0.42, 0.62); roofSnow([ex, ey, zc - Lr / 2], [0, 0, 1], Lr, [-s * Math.cos(pitch), Math.sin(pitch), 0], Ls + 0.12, T); icicles(ex, ey - 0.12, zc - Lr / 2, ex, ey - 0.12, zc + Lr / 2, 6, 0.6); }
  box('dark', 0.26, 0.3, oz + 0.5, 0, peak - 0.16, oz / 2 - 0.3);
  const chx = rr(-0.3, 0.3) * W, chy = peak - Math.abs(chx) * rise; box('stone', 0.85, 2.3, 0.85, chx, chy + 0.5, -D * 0.5); box('stone', 1.02, 0.14, 1.02, chx, chy + 1.62, -D * 0.5); cap(chx - 0.45, chy + 1.68, -D * 0.5, chx + 0.45, chy + 1.68, -D * 0.5, 0.95, 0.3, 0.12); v.set(chx, chy + 2, -D * 0.5).applyMatrix4(X); smokes.push([v.x, v.y, v.z]);
  // the ground floor: a door, broad windows, a bench or a woodpile
  const dx = o.door ?? pick([-1, 1]) * hw * rr(0.42, 0.6); doorAt(dx, base, 0.0, !!o.noBalcony); const free = dx > 0 ? [-hw + 0.5, dx - 1.35] : [dx + 1.35, hw - 0.5], span = free[1] - free[0], nw = Math.max(1, span / 2.5 | 0); let any = false; for (let i = 0; i < nw; i++) { const x = free[0] + span * (i + 0.5) / nw; any = windowAt(x, base + 0.75, 0, Math.min(1.75, span / nw - 0.6), 1.5, { lit: rnd() < 0.88, bars: 3, shut: rnd() < 0.35 && span / nw > 2.9 ? shut : null }) || any; } if (any) lamp((free[0] + free[1]) / 2, 1.5, 1.7, 9, 0);
  if (rnd() < 0.55) { const x0 = free[0] + 0.2, l = Math.min(2, span * 0.5); box('mid', l, 0.07, 0.42, x0 + l / 2, 0.47, 0.5); for (const q of [0.12, 0.88]) box('mid', 0.1, 0.45, 0.36, x0 + l * q, 0.22, 0.5); cap(x0, 0.5, 0.5, x0 + l, 0.5, 0.5, 0.42, 0.17); } else if (span > 2) { const x0 = free[0] - 0.2, l = Math.min(2.4, span * 0.6); for (let j = 0; j < 6; j++) for (let i = 0; i < l / 0.17; i++) if (rnd() < 0.94) box(pick(['pale', 'mid', 'pale']), 0.15, 0.13, 0.42 + rr(0, 0.1), x0 + (i + 0.5) * 0.17 + (j % 2) * 0.08, 0.1 + j * 0.14, 0.28, 0, 0, rr(-0.6, 0.6)); cap(x0, 0.93, 0.28, x0 + l, 0.93, 0.28, 0.6, 0.26); }
  // upstairs: windows with shutters, and a balcony across the front
  for (let f = 0; f < floors; f++) { const y = base + G + F * f, n = Math.max(2, Math.round(W / (f ? 3.2 : 2.9))), bal = o.noBalcony ? false : f === 0 || (f === 1 && rnd() < 0.4), bw = f === 0 ? hw - 0.35 : hw * 0.55; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * W - hw; windowAt(x, y + (bal ? 0.5 : 0.75), 0.06, 0.92, bal ? 1.55 : 1.2, { shut, lit: rnd() < 0.62, boxf: !bal && rnd() < 0.5 }); } if (bal) { balcony(-bw, bw, y + 0.02, 0.06); if (f === 0 && rnd() < 0.8) lantern(rr(-0.3, 0.3) * W, y + 1.95, 0.35, 6); } }
  if (hw * rise > 1.5) windowAt(0, top + 0.28, 0.05, 0.75, 0.8, { lit: rnd() < 0.6 });
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) if (rnd() < 0.85) { const keep = X.clone(); X = X.clone().multiply(new M4().makeRotationY(s * Math.PI / 2).setPosition(s * hw, 0, 0)); windowAt(s * D * (0.24 + (k % 2) * 0.42), base + (k < 2 ? 0.8 : G + 0.7), 0.06, 0.95, 1.25, { shut, lit: rnd() < 0.7 }); X = keep; }
  // squared stones up the corners of the ground floor, and a timber band round it
  for (const s of [-1, 1]) for (let y = base, k = 0; y < base + G - 0.2; y += 0.36, k++) box('stone', k % 2 ? 0.62 : 0.4, 0.33, k % 2 ? 0.4 : 0.62, s * (hw - (k % 2 ? 0.27 : 0.16)), y + 0.17, k % 2 ? -0.16 : -0.27);
  if (o.sign) sign(dx > 0 ? -hw + 0.25 : hw - 0.25, base + G - 0.55, 0.06, Array.isArray(o.sign) && o.sign);
  // snow drifted against the foot of the walls
  const drift = (x0, x1) => { const o2 = rnd() * 40, l = x1 - x0; if (l > 0.5) sheet('snow', Math.max(4, l / 0.25 | 0), 6, (u, q) => { const e = Math.min(1, Math.min(u, 1 - u) * l / 0.5), h = (0.3 + 0.5 * vnoise(u * l * 0.7 + o2, 2)) * Math.sqrt(1 - (1 - e) ** 2), w = 0.55 + 0.6 * vnoise(u * l * 0.5 + o2, 7); return [x0 + l * u, h * (1 - q) ** 1.9 - 0.04 * q, 0.16 + w * q]; }); }; drift(-hw - 0.2, dx - 1.25); drift(dx + 1.25, hw + 0.2);
}

```

#### L123–132: laying the village out

```js
/* ---------- laying the village out along the street ---------- */
const place = (s, d, toStreet, dy = 0) => { const f = frameAt(s), p = f.p.clone().addScaledVector(f.r, d), out = f.r.clone().multiplyScalar(toStreet); X = new M4().makeBasis(new V3().crossVectors(new V3(0, 1, 0), out), new V3(0, 1, 0), out).setPosition(p.x, f.p.y - 0.06 + dy, p.z); };
const C = VIL.cross, Cw = VIL.half;
const row = (s0, s1, d, toward, gap, signs, opts = {}) => { let s = s0; while (s < s1 - 6) { const W = Math.min(rr(8.6, 12.4), s1 - s); if (W < 7) break; place(s + W / 2, d + (toward < 0 ? 1 : -1) * rr(0, 0.9), toward); chalet(W, rr(8.5, 10.5), opts.floors || pick([1, 1, 2, 2]), { sign: signs && rnd() < 0.72, ...opts }); s += W + rr(gap, gap + 1.4); } };
row(VIL.from + 4, C - Cw - 1.2, 6.2, -1, 2.3, true); row(C + Cw + 1.4, VIL.to - 2, 6.2, -1, 2.4, true);
row(VIL.from + 8, C - Cw - 2, VIL.outer - 2.9, 1, 2.6, false); row(C + Cw + 1.6, VIL.to - 6, -6.2, 1, 2.6, true);
// a second row up the hill behind, seen over the roofs
for (let s = VIL.from + 10; s < VIL.to - 10; s += rr(15, 21)) { const f = frameAt(s), d = rr(27, 34), p = f.p.clone().addScaledVector(f.r, d); if (Math.abs(s - C) < 12) continue; { let near = 1e9; for (let i = 0; i < R.n; i += 4) near = Math.min(near, Math.hypot(R.X[i] - p.x - f.r.x * 4.5, R.Z[i] - p.z - f.r.z * 4.5)); if (near < 17) continue; }      // (the way down comes round behind the village: keep clear of it)
  place(s, d, -1, H(p.x, p.z) - f.p.y + 0.05); chalet(rr(8, 11), 8.5, pick([1, 2]), { noBalcony: rnd() < 0.5 }); }

```

#### L133–151: the stream, its channel, the quays, the water

```js
/* ---------- the stream, its stone channel, and the quay ---------- */
const at2 = (s, d, y) => { const f = frameAt(s); return [f.p.x + f.r.x * d, f.p.y + y, f.p.z + f.r.z * d]; }, WY = frameAt(C).p.y - 1.35, wall = (path, inward) => { // a wall of rubble following a line, from the water up to a coping, with snow along the top
  let u = 0; const p = part('stone'); for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = (b[2] - a[2]) / l * inward, nz = -(b[0] - a[0]) / l * inward, k = p.P.length / 3; for (const [q, y, uu] of [[a, WY - 1, u], [b, WY - 1, u + l], [b, b[1] + 0.02, u + l], [a, a[1] + 0.02, u]]) { p.P.push(q[0], y, q[2]); p.N.push(nx, 0, nz); p.U.push(uu * 0.42, y * 0.42); } p.I.push(...(inward > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); u += l; } X = new M4();
  for (let i = 0; i < path.length - 1; i += 4) { const a = path[i], b = path[Math.min(path.length - 1, i + 4)]; cap(a[0], a[1] + 0.03, a[2], b[0], b[1] + 0.03, b[2], 0.62, rr(0.2, 0.34)); } };
const line = (s0, s1, d0, d1, n) => [...Array(n + 1)].map((_, i) => at2(mix(s0, s1, i / n), mix(d0, d1, i / n), 0));
wall(line(VIL.from + 10, C - Cw, VIL.inner, VIL.inner, 190), -1); wall(line(VIL.from + 10, C + Cw, VIL.outer, VIL.outer, 190), 1);
wall(line(C - Cw, C - Cw, VIL.inner, -4.9, 4), 1); wall(line(C - Cw, C - Cw, 4.9, 34, 24), 1); wall(line(C + Cw, C + Cw, VIL.outer, -4.9, 8), -1); wall(line(C + Cw, C + Cw, 4.9, 34, 24), -1); wall(line(VIL.from + 10, VIL.from + 10, VIL.inner, VIL.outer, 4), -1);
MAT.stone.side = THREE.DoubleSide;
// the quays: the ground right up to the channel's edge, where the hillside's own grid is too coarse to follow it
const strip2 = (s0, s1, d0, d1, n) => sheet('snow', n, 8, (u, q) => { const s = mix(s0, s1, u), d = mix(d0, d1, q), p = at2(s, d, 0); p[1] += -0.02 + 0.16 * vnoise(p[0] * 0.5, p[2] * 0.5) * Math.min(1, Math.abs(Math.abs(d) - 3.2)); return p; }, false);
strip2(VIL.from - 6, C - Cw, -3.3, VIL.inner, 180); strip2(VIL.from - 6, C + Cw, VIL.outer, VIL.outer - 3.4, 180); strip2(C - Cw - 7, C - Cw, 3.3, 34, 8); strip2(C + Cw, C + Cw + 7, 3.3, 34, 8); strip2(C + Cw, C + Cw + 7, -3.3, VIL.outer - 2, 8); strip2(VIL.from - 6, VIL.from + 10, VIL.inner, VIL.outer, 8);
// the water: black, quick, with the lamps breaking up in it
{ const G = { P: [], N: [], I: [] }, quadS = (s0, s1, d0, d1, n, m) => { const k0 = G.P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const p = at2(mix(s0, s1, i / n), mix(d0, d1, j / m), 0); G.P.push(p[0], WY, p[2]); G.N.push(0, 1, 0); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = k0 + j * (n + 1) + i; G.I.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1, a, a + n + 2, a + 1, a, a + n + 1, a + n + 2); } };
  quadS(VIL.from + 10, C + Cw, VIL.outer, VIL.inner, 90, 1); quadS(C - Cw, C + Cw, VIL.inner, 34, 2, 20); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.N, 3)); g.setIndex(G.I);
  const m = new THREE.MeshStandardMaterial({ color: 0x05080c, roughness: 0.16, defines: { LAMP_GLOSS: 1, STANDARD: '' } }); m.onBeforeCompile = s => { s.uniforms.tN = tN; s.uniforms.uT = time; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW; uniform float uT;\n' + NOISE_GL + GROUND_GL + `\nfloat wv(vec2 p){ return fbm(p * vec2(1.1, 1.6) + vec2(-uT * .9, uT * .12)) + .55 * fbm(p * vec2(3.4, 4.6) + vec2(-uT * 1.7, -uT * .3)); }\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `float w0 = wv(vW.xz); vec3 wn = normalize(vec3(w0 - wv(vW.xz + vec2(.05, 0.)), .055, w0 - wv(vW.xz + vec2(0., .05)))); wn = normalize(mix(vec3(0., 1., 0.), wn, .8)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `{ vec3 vd = normalize(vW - cameraPosition), rd = reflect(vd, wn); rd.y = abs(rd.y); float fr = .03 + .97 * pow(1. - max(dot(-vd, wn), 0.), 5.); totalEmissiveRadiance += fr * skyCol(rd, vec3(0., 1., 0.)) * .9 + vec3(.3, .4, .55) * smoothstep(.98, 1.16, w0) * .22; }`); };
  const w = new THREE.Mesh(g, m); w.receiveShadow = false; scene.add(w); }

```

#### L152–158: the red bridge

```js
/* ---------- the red bridge ---------- */
{ const f = frameAt(C), Lb = Cw + 1.5; for (const s of [-1, 1]) { const N = 14, d = s * 3.95, arch = u => 0.42 * (1 - (2 * u - 1) ** 2), pos = u => { const g = frameAt(C - Lb + 2 * Lb * u); return new V3(g.p.x + g.r.x * d, g.p.y + arch(u), g.p.z + g.r.z * d); }; X = new M4();
    const beam = (m, a, b, w, h) => { const c = a.clone().add(b).multiplyScalar(0.5), e = b.clone().sub(a), l = e.length(); box(m, w, h, l + 0.02, c.x, c.y, c.z, -Math.asin(e.y / l), Math.atan2(e.x, e.z)); };
    for (let i = 0; i < N; i++) { const a = pos(i / N), b = pos((i + 1) / N), U = y => [a.clone().add(new V3(0, y, 0)), b.clone().add(new V3(0, y, 0))]; beam('red', ...U(1.0), 0.14, 0.12); beam('red', ...U(0.62), 0.08, 0.09); beam('red', ...U(0.3), 0.08, 0.09); beam('dark', ...U(-0.12), 0.34, 0.36); beam('red', ...U(-0.38), 0.2, 0.16); if (i % 2 === 0) { const [p, q] = [a.clone().add(new V3(0, 1.06, 0)), pos(Math.min(1, (i + 2) / N)).add(new V3(0, 1.06, 0))]; cap(p.x, p.y, p.z, q.x, q.y, q.z, 0.24, rr(0.14, 0.2), 0.12); } }
    for (let i = 0; i <= N; i += 2) { const p = pos(i / N), big = i === 0 || i === N; box('red', big ? 0.24 : 0.13, big ? 1.55 : 1.15, big ? 0.24 : 0.13, p.x, p.y + (big ? 0.6 : 0.45), p.z); if (big) { box('iron', 0.28, 0.1, 0.28, p.x, p.y + 1.4, p.z); cap(p.x - 0.17, p.y + 1.45, p.z, p.x + 0.17, p.y + 1.45, p.z, 0.36, 0.24, 0.06); } } const p = pos(0), q = pos(1); icicles(p.x, p.y - 0.45, p.z, q.x, q.y - 0.45, q.z, 7, 0.4); }
  X = new M4(); sheet('dark', 8, 4, (u, q) => { const g = frameAt(C - Cw - 1 + (2 * Cw + 2) * u), d = mix(-4.1, 4.1, q); return [g.p.x + g.r.x * d, g.p.y - 0.4, g.p.z + g.r.z * d]; }, false); for (const s of [-1, 1]) strip2(C - Cw - 1.6, C + Cw + 1.6, s * 3.2, s * 4.1, 14); }

```

#### L159–169: street lamps, bollards, cleared snow, the church

```js
/* ---------- street lamps, bollards and chains, banks of cleared snow ---------- */
const post = (s, d, I = 30) => { place(s, d, 1); box('iron', 0.34, 0.22, 0.34, 0, 0.1, 0); box('iron', 0.2, 0.5, 0.2, 0, 0.4, 0); box('iron', 0.1, 2.6, 0.1, 0, 1.9, 0); box('iron', 0.15, 0.06, 0.15, 0, 2.2, 0); for (const q of [-1, 1]) { box('iron', 0.46, 0.045, 0.045, q * 0.23, 3.12, 0); box('iron', 0.3, 0.035, 0.035, q * 0.17, 2.98, 0, 0, 0, q * 0.8); head(q * 0.46, 3.2, 0); } head(0, 3.55, 0); box('iron', 0.07, 0.5, 0.07, 0, 3.3, 0); cap(-0.16, 0.2, 0, 0.16, 0.2, 0, 0.5, 0.16, 0.08); lamp(0, 3.3, 0, I, 1.5); };
const head = (x, y, z) => { box('iron', 0.13, 0.04, 0.13, x, y - 0.02, z); box('lampglass', 0.15, 0.25, 0.15, x, y + 0.13, z); for (const a of [-1, 1]) for (const b of [-1, 1]) box('iron', 0.02, 0.28, 0.02, x + a * 0.09, y + 0.13, z + b * 0.09); box('iron', 0.25, 0.04, 0.25, x, y + 0.28, z); box('iron', 0.14, 0.08, 0.14, x, y + 0.33, z); cap(x - 0.13, y + 0.31, z, x + 0.13, y + 0.31, z, 0.28, 0.13, 0.05); };
for (let s = VIL.from + 14, i = 0; s < C - 8; s += 21, i++) post(s, VIL.inner + 1.15); for (const s of [C - Cw - 2.6, C + Cw + 2.6]) for (const d of [-4.9, 4.9]) post(s, d, 24); for (let s = C + 26, i = 0; s < VIL.to + 4; s += 23, i++) post(s, i % 2 ? 4.6 : -4.6, 28); for (let s = VIL.from + 20; s < C - 8; s += 34) post(s, VIL.outer - 1.2, 22);
{ let prev = null; for (let s = VIL.from + 11; s < C - Cw - 0.5; s += 2.9) { place(s, VIL.inner + 0.42, 1); box('dark', 0.22, 0.95, 0.22, 0, 0.42, 0); box('iron', 0.25, 0.06, 0.25, 0, 0.72, 0); cap(-0.15, 0.88, 0, 0.15, 0.88, 0, 0.34, rr(0.16, 0.28), 0.05); const a = new V3(0, 0.72, 0).applyMatrix4(X); X = new M4(); if (prev) for (let i = 0; i < 10; i++) { const p = u => prev.clone().lerp(a, u).add(new V3(0, -0.34 * (1 - (2 * u - 1) ** 2), 0)), b = p(i / 10), c = p((i + 1) / 10), e = c.clone().sub(b), l = e.length(); box('iron', 0.035, 0.05, l, (b.x + c.x) / 2, (b.y + c.y) / 2, (b.z + c.z) / 2, -Math.asin(e.y / l), Math.atan2(e.x, e.z), i % 2 ? 0.8 : 0); } prev = a; } }
const bank = (s0, s1, d, w, h) => sheet('snow', (s1 - s0) / 0.45 | 0, 8, (u, q) => { const s = mix(s0, s1, u), e = Math.min(1, Math.min(s - s0, s1 - s) / 1.2), n = vnoise(s * 0.55, d * 3), n2 = vnoise(s * 1.9, d), hh = h * (0.35 + 0.9 * n + 0.25 * n2) * Math.sqrt(1 - (1 - e) ** 2), ww = w * (0.75 + 0.5 * n2), a = q * Math.PI, p = at2(s, d - Math.cos(a) * ww / 2, 0); p[1] += Math.sin(a) ** 0.8 * hh - 0.05; return p; }, false);
for (let s = VIL.from - 4; s < VIL.to + 12;) { const l = rr(7, 17); for (const sd of [-1, 1]) if (!(s + l > C - Cw - 2.5 && s < C + Cw + 2.5)) bank(s, s + l, sd * rr(2.75, 3.1), rr(1.2, 1.9), rr(0.3, 0.55)); s += l + rr(0.8, 2.2); }
// (the church, up behind the second row, its windows lit)
{ const f = frameAt(-64), p = f.p.clone().addScaledVector(f.r, -44); place(-64, -44, 1, H(p.x, p.z) - f.p.y); box('plaster', 9, 8, 17, 0, 3.6, 0); const rise = 1.15, L = 5.4 * Math.hypot(1, rise); for (const s of [-1, 1]) { box('dark', L, 0.2, 18, s * 2.6, 10.6, 0, 0, 0, -s * Math.atan(rise)); roofSnow([s * 5.3, 7.75, -9], [0, 0, 1], 18, [-s, rise, 0], L, 0.4); for (let k = 0; k < 4; k++) { const keep = X.clone(); X = X.clone().multiply(new M4().makeRotationY(s * Math.PI / 2).setPosition(s * 4.5, 0, 0)); windowAt(-5.6 + k * 3.7, 2.4, 0, 0.95, 3, { lit: true, frame: 'dark' }); X = keep; } } for (let x = -4.4; x < 4.5; x += 0.3) { const h = (4.5 - Math.abs(x)) * rise; box('plaster', 0.31, h, 0.3, x, 7.6 + h / 2, 8.4); }
  box('plaster', 4.6, 19, 4.6, 0, 9.2, 10); for (const [x, z, ry] of [[0, 12.32, 0], [2.32, 10, 1.57], [-2.32, 10, -1.57]]) { const keep = X.clone(); X = X.clone().multiply(new M4().makeRotationY(ry).setPosition(x, 0, z)); windowAt(0, 14.2, 0, 1.2, 2.2, { lit: true, frame: 'dark' }); X = keep; } const pp = part('dark'); const sp = new THREE.ConeGeometry(3.5, 13, 8, 1).rotateY(Math.PI / 8); sp.translate(0, 25.2, 10); sp.applyMatrix4(X); const k0 = pp.P.length / 3; pp.P.push(...sp.attributes.position.array); pp.N.push(...sp.attributes.normal.array); pp.U.push(...[...sp.attributes.uv.array].map(q => q * 5)); pp.I.push(...[...sp.index.array].map(i => i + k0)); box('iron', 0.14, 2.4, 0.14, 0, 32.6, 10); box('iron', 1.1, 0.12, 0.12, 0, 33, 10); lamp(0, 3.5, 14.5, 45, 0.6); lamp(7, 3, 4, 30, 0); }

```

#### L170–186: the rest of the loop: plough banks, wall and fence snow, lanterns, signs, farmhouses

```js
/* ---------- the rest of the loop ---------- */
X = new M4(); const HOME = R.LEN + VIL.from - 24, wrapS = s => ((s % R.LEN) + R.LEN) % R.LEN, hasWall = (s, sd) => WALLON[sd][Math.floor(wrapS(s))], HUTS = R.view + 8;
const nearHair = s => R.hair.some(h => Math.abs(s - h) < 46), open = s => { let k = sstep(6, 13, Math.abs(s - HUTS)); for (const [q] of STEADS) k = Math.min(k, sstep(2.5, 6, Math.abs(s - q))); return k; };      // where a path leads off to a door
// snow pushed aside by the plough, all along both edges of the track: it closes the line between the track and the hill
for (const sd of [-1, 1]) for (let s = VIL.to + 6; s < HOME + 20; s += 36) { const L = Math.min(36, HOME + 20 - s), nu = Math.round(L / 0.75); sheet('snow', nu, 8, (u, q) => { const a = s + u * L, f = frameAt(a), w = hasWall(a, sd), n = vnoise(a * 0.35, sd * 7), n2 = vnoise(a * 1.3, sd * 3 + 9), d0 = 2.62 + 0.3 * n, d1 = w ? 3.16 : 4.9, d = mix(d0, d1, q), x = f.p.x + f.r.x * sd * d, z = f.p.z + f.r.z * sd * d;
    const out = w ? 0.16 : Math.max(-0.8, H(f.p.x + f.r.x * sd * d1, f.p.z + f.r.z * sd * d1) - f.p.y - 0.06), h = (w ? 0.1 : (0.16 + 0.34 * n + 0.2 * n2 * n)) * (w ? 1 : mix(0.15, 1, open(a))); return [x, f.p.y - 0.05 + out * sstep(0.15, 1, q) + h * Math.sin(Math.PI * Math.min(1, q * 1.12)) ** 1.3, z]; }, false, true); }
// snow lying along the tops of the walls, in one long uneven pillow
for (const sd of [-1, 1]) { const on = WALLON[sd]; for (let i = 0; i < on.length;) { if (!on[i] || i < VIL.to + 10 || i > HOME) { i++; continue; } let e = i; while (on[e] && e < HOME) e++; for (let s = i; s < e; s += 30) { const L = Math.min(30, e - s), a0 = i, a1 = e; sheet('snow', Math.max(4, Math.round(L / 0.5)), 8, (u, q) => { const a = s + u * L, f = frameAt(a), k = Math.max(0, Math.min(1, Math.min(a - a0, a1 - a) / 0.5)), r = Math.sqrt(1 - (1 - k) ** 2), t = q * Math.PI, w = 0.36 * (0.75 + 0.25 * r) * (1 + 0.14 * (vnoise(a * 1.1, sd) - 0.5)), h = (0.2 + 0.2 * vnoise(a * 0.23, sd * 5) + 0.07 * vnoise(a * 1.4, 2)) * r, d = 3.325 - Math.cos(t) * w; return [f.p.x + f.r.x * sd * d, f.p.y + 0.34 + Math.sin(t) ** 0.75 * h, f.p.z + f.r.z * sd * d]; }, false, true); } i = e; } }
// and along the fences on the way down
for (const [x0, y0, z0, x1, y1, z1] of RAILS) { cap(x0, y0 + 0.86, z0, x1, y1 + 0.86, z1, 0.13, rr(0.07, 0.12), 0.35); cap(x0 - 0.09, y0 + 1.03, z0, x0 + 0.09, y0 + 1.03, z0, 0.22, rr(0.1, 0.17), 0.06); }
// lanterns on posts: close together round the bends, so the climb is drawn in lights above you, and further apart on the straights and the descent
for (let s = VIL.to + 26; s < HOME - 10;) { const up = s < R.view, step = nearHair(s) ? 13 : up ? 36 : 44; if (Math.abs(s - HUTS) > 16 && !STEADS.some(([q]) => Math.abs(s - q) < 9)) { const f = frameAt(s), lo = H(f.p.x + f.r.x * 8, f.p.z + f.r.z * 8) < H(f.p.x - f.r.x * 8, f.p.z - f.r.z * 8) ? 1 : -1; place(s, lo * 2.85, -lo); box('dark', 0.13, 2.4, 0.13, 0, 1.1, 0); box('dark', 0.09, 0.09, 0.6, 0, 2.2, 0.2); head(0, 1.72, 0.42); cap(-0.09, 2.29, 0, 0.09, 2.29, 0, 0.24, 0.15, 0.05); lamp(0, 1.85, 0.42, 18, 1); } s += step; }
// a lamp and a lid of snow on each numbered sign
R.hair.forEach(hs => { const f = frameAt(hs), out = f.k > 0 ? -1 : 1, p = f.p.clone().addScaledVector(f.r, out * 4.6), e = frameAt(hs - 24); X = new M4().makeRotationY(Math.atan2(e.p.x - p.x, e.p.z - p.z)).setPosition(p); cap(-0.8, 2.2, 0, 0.8, 2.2, 0, 0.24, 0.2, 0.12); box('iron', 0.035, 0.035, 0.6, 0, 2.62, 0.2, -0.1); box('iron', 0.035, 0.5, 0.035, 0, 2.4, -0.08); lantern(0, 2.34, 0.5, 7); });
// the farmhouses: each stands on a deep stone footing, with a path to its door
for (const [s, d] of STEADS) { const sg = Math.sign(d), W = rr(8.6, 10.6), D = rr(8, 9.2), f = frameAt(s); let top = -1e9; for (const a of [-W / 2, 0, W / 2]) top = Math.max(top, H(f.p.x + f.r.x * d + f.t.x * a, f.p.z + f.r.z * d + f.t.z * a)); place(s, d, -sg, top - f.p.y + 0.1); chalet(W, D, pick([1, 1, 2]), { deep: 6, noBalcony: false }); lamp(0, 2.6, 2.4, 14, 0); }

```

#### L187–205: the top of the pass: hut, fire, skis; far valley lights

```js
/* ---------- the top of the pass: the hut, its windows blazing, a fire in an iron basket, skis in the snow ---------- */
{ place(HUTS, -9.2, 1); chalet(11.4, 8.6, 1, { low: 'stone', body: 'mid', sign: ['PASS', 'HÜTTE'], deep: 3, T: 0.7, door: 2.6 }); lamp(-2.5, 2.4, 2.6, 16, 0);
  // the fire
  const fx = -4.6, fz = 3.4; for (let i = 0; i < 10; i++) { const a = i * 0.628; box('iron', 0.03, 0.62, 0.03, fx + Math.cos(a) * 0.33, 0.62, fz + Math.sin(a) * 0.33, Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16); } for (const [y, r] of [[0.4, 0.28], [0.9, 0.39]]) for (let i = 0; i < 12; i++) { const a = i * 0.5236; box('iron', r * 0.54, 0.035, 0.035, fx + Math.cos(a) * r, y, fz + Math.sin(a) * r, 0, -a + Math.PI / 2); } for (const a of [0, 2.1, 4.2]) box('iron', 0.04, 0.5, 0.04, fx + Math.cos(a) * 0.26, 0.2, fz + Math.sin(a) * 0.26); for (let i = 0; i < 7; i++) box('dark', 0.1, 0.55, 0.1, fx + rr(-0.14, 0.14), 0.66, fz + rr(-0.14, 0.14), rr(-0.6, 0.6), rr(0, 3), rr(-0.6, 0.6));
  v.set(fx, 0.85, fz).applyMatrix4(X); fires.push([v.x, v.y, v.z]); lamp(fx, 1.35, fz, 34, 1.5);
  for (const [x, z, ry] of [[fx - 1.5, fz + 0.1, 1.3], [fx + 0.2, fz - 1.5, 0.1]]) { const c = Math.cos(ry), q = Math.sin(ry); box('mid', 1.5, 0.09, 0.4, x, 0.47, z, 0, ry); for (const e of [-0.55, 0.55]) box('dark', 0.12, 0.45, 0.34, x + c * e, 0.22, z - q * e, 0, ry); cap(x - c * 0.7, 0.5, z + q * 0.7, x + c * 0.7, 0.5, z - q * 0.7, 0.36, 0.1, 0.12); }
  // skis and poles stood in a drift by the door, and a sledge leaning on the wall
  for (let i = 0; i < 7; i++) { const x = 4.2 + i * 0.17 + (i > 3 ? 0.25 : 0), c = pick(['red', 'blue', 'green', 'pale']); box(c, 0.075, 1.75, 0.022, x, 0.85, 0.75 + rr(-0.05, 0.05), rr(-0.16, -0.06), 0, rr(-0.05, 0.05)); } box('dark', 2, 0.08, 0.1, 4.85, 1.15, 0.62); cap(3.9, 0, 0.78, 5.8, 0, 0.78, 0.9, 0.3, 0.2);
  for (const q of [-0.2, 0.2]) box('mid', 0.05, 1.25, 0.07, -5.0 + q, 0.62, 0.3, -0.22); for (let i = 0; i < 5; i++) box('pale', 0.5, 0.09, 0.03, -5.0, 0.3 + i * 0.2, 0.39 - i * 0.045, -0.22);
  // lanterns set down in the snow on both sides of the way in
  for (const x of [1.5, 3.8]) for (const z of [2.2, 4.1]) { cap(x - 0.2, 0, z, x + 0.2, 0, z, 0.5, 0.16, 0.08); lantern(x, 0.2, z, 2.6); }
  // snow on the cross, the sign and the cairn
  const f = frameAt(R.view), yaw = Math.atan2(f.r.x, f.r.z), at = (a, d, ry) => { const p = f.p.clone().addScaledVector(f.t, a).addScaledVector(f.r, d); X = new M4().makeRotationY(ry).setPosition(p.x, H(p.x, p.z) - 0.05, p.z); };
  at(-13, -11, yaw); cap(-1.36, 5.0, 0, 1.36, 5.0, 0, 0.3, 0.24, 0.14); cap(-0.14, 6.18, 0, 0.14, 6.18, 0, 0.34, 0.24, 0.05); cap(-0.7, 0, 0, 0.7, 0, 0, 1.2, 0.4, 0.15); box('iron', 0.04, 0.04, 0.5, 0, 2.5, 0.2); lantern(0, 2.2, 0.48, 8);
  at(-20, -8.5, yaw); cap(-0.28, 1.25, 0, 0.28, 1.25, 0, 0.55, 0.26, 0.07); cap(-0.8, 0.28, 0.1, 0.8, 0.28, 0.1, 1.5, 0.3, 0.14); at(-6, -5.4, Math.atan2(-f.t.x, -f.t.z) + 0.35); cap(-1.4, 2.65, 0, 1.4, 2.65, 0, 0.3, 0.26, 0.14); box('iron', 0.035, 0.035, 0.6, 0, 3.15, 0.2); box('iron', 0.035, 0.6, 0.035, 0, 2.9, -0.06); lantern(0, 2.84, 0.5, 9); }
// hamlets and a road far down on the valley floor: only their lights, seen from the pass
const faraway = []; for (let n = 0; n < 26; n++) { const cx = rr(-1300, 2300), cz = rr(430, 1500), k = rr(5, 26) | 0, sp = rr(16, 62); for (let i = 0; i < k; i++) { const x = cx + (rnd() + rnd() - 1) * sp * 1.6, z = cz + (rnd() + rnd() - 1) * sp; faraway.push([x, H(x, z) + rr(2, 6), z, rr(0.5, 1.3)]); } }
for (let x = -1300; x < 2300; x += rr(34, 60)) { const z = 620 + 90 * Math.sin(x / 260) + 40 * Math.sin(x / 97); faraway.push([x, H(x, z) + 5, z, 0.55]); }

```

#### L206–213: into meshes

```js
/* ---------- into meshes ---------- */
for (const [k, p] of Object.entries(parts)) { // cut into lengths along the street, so only what is in view is drawn
  const CELL = 40, cells = new Map(); for (let i = 0; i < p.I.length; i += 3) { const a = p.I[i] * 3, key = Math.floor(p.P[a] / CELL) + ',' + Math.floor(p.P[a + 2] / CELL); (cells.get(key) || cells.set(key, []).get(key)).push(p.I[i], p.I[i + 1], p.I[i + 2]); }
  for (const I of cells.values()) { const map = new Map(), P = [], N = [], U = [], J = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { let j = map.get(I[i]); if (j === undefined) { j = map.size; map.set(I[i], j); const q = I[i]; P.push(p.P[q * 3], p.P[q * 3 + 1], p.P[q * 3 + 2]); N.push(p.N[q * 3], p.N[q * 3 + 1], p.N[q * 3 + 2]); U.push(p.U[q * 2], p.U[q * 2 + 1]); } J[i] = j; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(J, 1)); const m = new THREE.Mesh(g, MAT[k]); m.castShadow = m.receiveShadow = k !== 'glass' && k !== 'lampglass'; scene.add(m); } p.P = p.N = p.U = p.I = null; }
MAT.snow.side = THREE.DoubleSide;
{ const g = new THREE.ConeGeometry(0.028, 1, 5, 2).rotateX(Math.PI).translate(0, -0.5, 0), im = new THREE.InstancedMesh(g, MAT.ice, icic.length), m = new M4(), q = new THREE.Quaternion(); icic.forEach(([x, y, z, l, w], i) => im.setMatrixAt(i, m.compose(new V3(x, y, z), q, new V3(w, l, w)))); im.frustumCulled = false; scene.add(im); }

```

#### L214–232: glows, steam, smoke, falling snow

```js
/* ---------- glows, steam and smoke, and the falling snow ---------- */
const BB = `vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);`;
{ const gl = LAMPS.filter(l => l[4] > 0), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(gl.flatMap(l => [l[0], l[1], l[2], l[4]])), 4)); g.instanceCount = gl.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aP; varying vec2 vQ; varying float vF; void main(){ ${BB} vQ = position.xy * 2.; vec3 toC = normalize(cameraPosition - aP.xyz); float d = distance(cameraPosition, aP.xyz); vF = exp(-d * .003); vec3 w = aP.xyz + toC * .35 + (rt * position.x + up * position.y) * (2.1 + d * .02) * aP.w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vF; void main(){ float r = length(vQ), a = pow(max(0., 1. - r), 2.6); gl_FragColor = vec4(vec3(1., .56, .22) * a * .24 * vF, 1.); }` }), me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); }
{ const A = []; for (const [x, y, z] of smokes) for (let i = 0; i < 9; i++) A.push(x, y, z, i / 9, 0); for (let i = 0; i < 130; i++) { const s = i < 100 ? rr(VIL.from + 12, C + 2) : rr(C - 2.5, C + 2.5), d = i < 100 ? rr(VIL.outer + 0.6, VIL.inner - 0.6) : rr(-13, 24), p = at2(s, d, 0); A.push(p[0], WY + 0.1, p[2], rnd(), 1); }
  const n = A.length / 5, a1 = new Float32Array(n * 4), a2 = new Float32Array(n); for (let i = 0; i < n; i++) { a1.set(A.slice(i * 5, i * 5 + 4), i * 4); a2[i] = A[i * 5 + 4]; } const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a1, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(a2, 1)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, tN }, vertexShader: `attribute vec4 aP; attribute float aK; uniform float uT; varying vec2 vQ; varying float vA, vS; void main(){ ${BB} float t = fract(aP.w + uT * mix(.055, .07, aK)), sd = aP.w * 57.; vQ = position.xy * 2.; vS = sd; float size = mix(mix(.7, 4.6, t), mix(.8, 2.6, t), aK); vec3 w = aP.xyz + vec3(t * mix(5., .8, aK) + sin(sd + t * 4.) * .4 * t, t * mix(7., 2.4, aK), t * mix(2.2, .4, aK)); vA = smoothstep(0., .12, t) * (1. - t) * mix(.34, .16, aK); float c = cos(sd + t), s = sin(sd + t); vec2 q = mat2(c, -s, s, c) * position.xy; w += (rt * q.x + up * q.y) * size; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vS; uniform sampler2D tN; void main(){ float r = length(vQ), n = texture2D(tN, vQ * .05 + vS * .13).r; float a = smoothstep(1., .1, r + (n - .5) * 1.3) * vA; gl_FragColor = vec4(vec3(.3, .36, .5), a); }` }), me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); }
{ const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(faraway.flat()), 4)); g.instanceCount = faraway.length;      // the far lights: never smaller than a pixel or two, and they twinkle
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: time }, vertexShader: `attribute vec4 aP; uniform float uT; varying vec2 vQ; varying float vF; void main(){ ${BB} vQ = position.xy * 2.; float d = distance(cameraPosition, aP.xyz), id = aP.x * .37 + aP.z; vF = aP.w * smoothstep(180., 420., d) * (.8 + .2 * sin(uT * (2. + fract(id) * 3.) + id)) * exp(d * .0005); vec3 w = aP.xyz + (rt * position.x + up * position.y) * (1.5 + d * .0075); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vF; void main(){ float r = length(vQ); gl_FragColor = vec4(vec3(1., .6, .26) * (pow(max(0., 1. - r), 5.) * 5. + pow(max(0., 1. - r), 2.) * .22) * vF, 1.); }` }), me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); }
{ const A = []; for (const [x, y, z] of fires) for (let i = 0; i < 26; i++) A.push(x + rr(-0.14, 0.14), y, z + rr(-0.14, 0.14), i / 26); const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.instanceCount = A.length / 4;      // the fire: tongues of flame that rise, narrow and go out, and a few sparks
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: time, tN }, vertexShader: `attribute vec4 aP; uniform float uT; varying vec2 vQ; varying float vT, vS; void main(){ ${BB} float k = step(.8, fract(aP.w * 7.3)), t = fract(aP.w * 3.7 + uT * mix(1.1 + fract(aP.w * 13.) * .5, .55, k)); vT = t; vS = k; vQ = position.xy * 2.; float w = mix(.3 * (1. - t * .75), .022, k), h = mix(.5 * (1. - t * .5), .03, k); vec3 p = aP.xyz + vec3(sin(uT * 5. + aP.w * 40.) * .07 * t, t * mix(.75, 2.4, k), cos(uT * 4. + aP.w * 60.) * .07 * t) + k * vec3(sin(aP.w * 90.), 0., cos(aP.w * 70.)) * t * .6; p += rt * position.x * w + vec3(0., 1., 0.) * position.y * h; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vT, vS; uniform float uT; uniform sampler2D tN; void main(){ float n = texture2D(tN, vec2(vQ.x * .02, vQ.y * .03 - uT * .05)).r, r = length(vQ * vec2(1. + .5 * max(vQ.y, 0.), 1.)) + (n - .5) * .9 * (1. - vS), a = smoothstep(1., .1, r) * (1. - vT) * smoothstep(0., .1, vT); gl_FragColor = vec4(mix(vec3(2.6, 1.15, .28), vec3(1.7, .34, .05), vT) * a * mix(.75, 3., vS), 1.); }` }), me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); }
const flakes = (() => { const n = 20000, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const U = { uT: time, uC: { value: new V3() }, uV: { value: new V3() } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `attribute vec4 aR; uniform float uT; uniform vec3 uC, uV; varying vec2 vQ; varying float vA; void main(){ ${BB} vec3 B = vec3(40., 18., 40.); float near = aR.w; vec3 o = aR.xyz * B; o += vec3(.8 + sin(uT * .9 + aR.x * 40.) * .25, -(1.1 + aR.w * .9), .35 + cos(uT * .8 + aR.z * 40.) * .25) * uT; vec3 w = uC + mod(o - uC, B) - B * .5 + vec3(0., 4., 0.); float d = distance(w, cameraPosition), sz = (.022 + .05 * aR.w * aR.w * aR.w); vA = smoothstep(22., 12., d) * smoothstep(.5, 1.6, d); vQ = position.xy * 2.;
      vec3 vel = vec3(.8, -1.5, .35) - uV; vec3 st = vel * .012; w += (rt * position.x + up * position.y) * sz + st * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float a = smoothstep(1., .2, length(vQ)) * vA; gl_FragColor = vec4(vec3(.62, .72, .95), a); }` }); const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; scene.add(me); return U; })();

```

#### L233–239: the lamp pool and step()

```js
/* ---------- the lamps: the sixteen that matter most from here are real lights ----------
   Each fades in from nothing as it becomes one of the nearest, so none ever pops on. */
const POOL = 16, pool = [...Array(POOL)].map(() => { const l = new THREE.PointLight(new THREE.Color(1, 0.53, 0.2), 0, 24, 2); scene.add(l); return l; }), dir = new V3(), last = new V3(1e9, 0, 0);
return { lamps: LAMPS, fire: fires[0], step(dt, cam, speed) { flakes.uC.value.copy(cam.position); cam.getWorldDirection(dir); flakes.uV.value.copy(dir).multiplyScalar(speed);
  const L = []; for (const l of LAMPS) { const dx = l[0] - cam.position.x, dy = l[1] - cam.position.y, dz = l[2] - cam.position.z, ahead = dx * dir.x + dz * dir.z, d = Math.hypot(dx, dy, dz); if (d > 120 || ahead < -14) continue; L.push([l[3] / (d * d + 60) * (ahead < 0 ? 1 + ahead / 14 : 1), l]); } L.sort((a, b) => b[0] - a[0]); const edge = L[POOL] ? L[POOL][0] : 0;
  for (let i = 0; i < POOL; i++) { const p = pool[i], q = L[i]; if (!q) { p.intensity = 0; continue; } p.position.set(q[1][0], q[1][1], q[1][2]); p.intensity = q[1][3] * 0.56 * Math.min(1, (q[0] - edge) / (q[0] * 0.35 + 1e-6)) * (0.97 + 0.03 * Math.sin(time.value * 9 + q[1][0])); } } };
}
```

## Tests

Unit (Vitest):
- `src/core/lamp-pool.test.ts` (≥ 90 %): with 20 lamps the 16 strongest are chosen; lamps beyond 120 m or more than 14 m behind are skipped; a lamp just behind is weakened (`1 + ahead/14`); the 16th fades towards 0 as it nears the 17th; fewer than 16 lamps leaves the rest at 0.
- `src/course/registry.test.ts`: `alpine-winter` shares `dataUrl` and `version` with `alpine-pass`; `laneOf` −0.85.
- `src/course/sounds.test.ts`: three spots.
- `src/audio` helpers stay outside the gate (DOM/WebAudio), as today.

e2e (`e2e/alpine-winter.spec.ts`):
- Course menu lists "Alpine Pass, winter evening" and goes to `/?course=alpine-winter`.
- First frame; `ride.built.village.chalets > 10`, `lamps > 50`; `#wx` hidden; `pageErrors` empty; no off-origin request.
- Own laps: with a best lap stored under `lapKey('alpine-pass')`, `/?course=alpine-winter` shows no best lap (and the reverse).

Existing specs:
- `e2e/coast.spec.ts` L9 gains "Alpine Pass, winter evening" after "Alpine Pass" (with or without "Lakeside Pass", see plan 19).
- `e2e/smoke.spec.ts` `URLS` and `e2e/first-frame-baseline.json` gain `/?course=alpine-winter`.

## DESIGN.md

No new UI and no new tokens (decision 12 if a card is ever built).

## Risks

- **16 point lights** in every lit shader, plus the village's geometry (thousands of boxes merged per material) and the lamp glows: frame time and first frame on SwiftShader. Measure; if over, lower `POOL` (upstream comment: "each must be cheap") and log it.
- **Two global shader patches** now; both must match three 0.160.0.
- **Shared data:** a plan-19 route change bumps both entries at once (wanted), and invalidates both courses' ghosts.
- **Plan 19 risks** all apply (render path, near plane, index = metre).
- **M8:** none beyond plan 19; separate ids keep the two groups apart.

## Acceptance

`npm run verify` passes, including `lamp-pool.test.ts`, `e2e/alpine-winter.spec.ts`, the updated `coast.spec.ts` and the first-frame budget for `/?course=alpine-winter`.
