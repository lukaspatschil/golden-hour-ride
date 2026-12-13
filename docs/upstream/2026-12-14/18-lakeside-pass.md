# 18 · Lakeside Pass (new course)

## Goal

A sixth course: a 5.5 km loop round the east side of a mountain lake in autumn, ridden anticlockwise from a boathouse. North along the shore with the low sun over the water on your left; up a mountainside in two switchbacks at 8–9 %; a gravel lay-by with a bench at the top, where the view turns once to look out over the lake; south along the ridge, down through pines and golden aspens, through a short concrete tunnel lit by orange lamps; round the south end of the lake and back. Each lap the evening moves on: lap 1 sunset, lap 2 the last of the sun, lap 3 blue hour with stars, then night with a lamp on the bars and lit boathouse windows. Its own sky, lighting, water (three's `Water` with reflections), road shader (old tarmac with patches, cracks, double yellow line, leaves), guardrails, trees, verges and a film look (haze and sun rays, bloom, an anamorphic streak, lens grain and speed smear).

## Upstream

| Commit | What |
|---|---|
| `a035ab7` | `lakeside.html`: a look-test page (sun, pines, aspens, rock cutting, guardrail, film look). |
| `ee519a9` | Real trees and an old road (pines with drooping limbs, aspens with gold clumps; road camber, patches, cracks). |
| `5fe517c` | The speed smear and colour fringing made gentle (no doubled picture). |
| `8131554` | Grass only where grass would grow. |
| `2542585` | The full loop: shore, switchbacks, viewpoint, ridge, tunnel, descent; the evening moves each lap. |
| `7b6553c` | `lakeside-world.js` (688 lines) joins the game as `?theme=lakeside`: course menu, trainer, laps, HUD, world sounds, new-course card. |

`lakeside.html` is superseded by `lakeside-world.js`; port the world file only. The birds' roost (`asleep` once `et > 2.2`, the blue hour) comes with plan 17.

Interface of the world module (`build({ scene, camera, renderer })` returns):
`{ road, LEN, view, tun, step(dt, et, speed), render(), resize(), names, eve }` where `road` is a point every 4 m at the crown's height, `et` is laps ridden as a fraction (`st.dist / LEN + ?lap`), `view` is the viewpoint's distance along the loop.

## Decisions (recommended)

1. **Course id `lakeside`**, `/?course=lakeside` (our URL scheme; upstream's `?theme=lakeside` is not kept), name "Lakeside Pass", region "Lakeside Pass", `side: 'left'` (upstream `LANE = -1.75`), scenery `['lakeside']`. Place it in `COURSES` after the coast (menu: Alps, Atlantic Coast, Lakeside Pass, Leckhampton Hill, Wienerwald, The Four Seasons).
2. **Own render path.** The world brings its own composer (Render, its atmosphere/rays pass with a depth texture, Unreal bloom, lens pass, Output), sun, hemisphere light, sky dome and exposure. Do not fold it into `scene/lens.ts`: on this course `main.ts` calls `world.render()` instead of `post.composer.render()` and skips `post.aim`. Our sky meshes, fog, environment map, sun and hemi are switched off as upstream does (L2713 of upstream `index.html`).
3. **Camera.** Do not take the world's `camera.near = 0.3`: our cockpit bars are within 0.3 m of the camera (`scene/cockpit.ts`) and would be clipped. Keep `near = 0.05`; take `far = 14000`. The world's atmosphere pass already reads `camera.near/far`. Check the depth-based rays still look right with the smaller near (depth precision); if not, use a logarithmic depth buffer only on this course rather than clipping the bars.
4. **Pixel ratio.** The world caps it at 1.5 (heavy passes). Keep that on this course only.
5. **Road from one source.** The pure route lives in `src/course/lakeside.ts` (control points, anchors, height profile); `tools/export-legacy-courses.ts lakeside` writes `public/courses/lakeside/course.json` from it (like `coast`), and the scene reads the loop from `course.json` through `roads.line` like every other course. The world's own `R` is rebuilt from the course's points, not from a second curve, so the ride and the world can never disagree.
6. **Our builders on this course.** Upstream hides or skips its generic world; here (`main.ts` 96–135):
   | Builder | On Lakeside |
   |---|---|
   | `sky.build` | runs; its meshes hidden, `S.sun.intensity = 0`, hemi 0, no fog, no environment (the world's own light) |
   | `terrain.build` | runs, then `ground.mesh.visible = false` (as upstream; `weather.build` needs `ground.mat`, so building it is simpler than a stub). The lap post and the birds take heights from the world's `H`, not `ground.meshH`. If the first-frame budget fails, replace it by a stub `{ mat, meshH: H }` then. |
   | `roads.build` (tarmac) | `visible = false` (the world draws the road) |
   | `grass`, `pasture`, `pines`, `clouds`, `dust`, `horizon` | not built: `verge`, `meadow` and `trees` become `null` on this course (`trees` already is on the coast), and `frame()` guards `verge?.update(…)`; `U.meadow` may still be set (nothing reads it). |
   | `weather.build` | runs for `wx` and `setWeather`, which refuses every weather here; `#wx` is removed and the Weather row hidden, as on the coast. **`sky2.stepWeather(dt)` must not run on this course**: every frame it sets `S.sun.intensity`, `S.hemi.intensity`, fog and `renderer.toneMappingExposure` (`src/scene/weather.ts` L170–189), which would undo the world's light (upstream: `if (!PASS) stepWeather(dt)`). Also skip `post.aim`. |
   | `lens.build` | built (other code reads `post.read()`), never rendered here |
   | `cockpit`, riders, lap post, minimap, HUD | as on every course; the lap post's height from the world's `H` |
7. **The evening is pure.** `EVE`, `eve(t)` and `EV_NAMES` move to `src/core/evening.ts` (tested); the world imports them.
8. **The glance at the top.** Upstream turns the head once, 20–45 m before the viewpoint, to the **right**, out over the lake (heading south on the ridge, the lake lies west): `gaze.glance = -0.7; gaze.left = 4.5` (upstream L4895: `'right'` is `-1`). Ours has the same sign: `src/core/gaze.ts` `glanceGaze(g, 'right')` sets `glance = -1`. Add an optional strength to `glanceGaze` (or set `g.glance = -0.7; g.left = 4.5` directly) and call it from `main.ts`; never while the rider is dragging (`g.held`), while the phone holds a look (`g.far`), or in scenery mode. Fire once per pass (upstream's `looked` latch).
9. **Sounds.** Add `lakeside: { bed: ['pines', 0.35], flocks: false, at: [{ name: 'stream', f: 0.02, side: -1, off: 14, range: 120, gain: 0.45 }, { name: 'birds', f: 0.25, side: 1, off: 30, range: 220, gain: 0.4 }] }` to `SOUNDS` in `src/course/sounds.ts`. No recordings are committed (as for every course), so it stays silent until `src/audio/files.json` lists them.
10. **Assets.** Upstream loads six textures from `assets/`. We have five in `public/textures/` (`asphalt_02_diff_2k`, `asphalt_02_nor_gl_2k`, `leafy_grass_diff_2k`, `rock_face_03_diff_1k`, `gravel_ground_01_diff_1k`). Missing: `bark_brown_02_diff_1k.jpg` (Poly Haven, CC0: fetch from polyhaven.com yourself, do not copy upstream's file) and `waternormals.jpg`, which upstream fetches at run time from `cdn.jsdelivr.net/npm/three@0.160.0/examples/textures/waternormals.jpg`. Vendor that file into `public/textures/` from the three.js repository (MIT, same version 0.160) and load it locally: the ride must not depend on a CDN. Credit both in the README.
11. **Each rider their own evening** on a group ride (like the Four Seasons' year): `et` comes from your own distance. Accept, as for the seasons.
12. **No new-course card** (skipped in the 2026-12-05 report; the title screen lists courses).

## Target files

| File | New / change | What |
|---|---|---|
| `src/course/lakeside.ts` | new | Pure (in the 90 % gate: `src/course/**` is in `PURE` in `vitest.config.ts`): `CP`, `ANCHOR`, `TUN`, `VIEW`, `WATER`; `profile(S, idx, LEN)` heights; `marks(route)` giving `{ idx, tun: [s0, s1], view, shoreEnd, layby }` from the course's own points (`idx[k]` = the point nearest control point `k`; the shore polygon at L97 needs `idx[5]` and `idx[33]`). |
| `src/course/lakeside.test.ts` | new | Unit tests. |
| `src/core/evening.ts`, `.test.ts` | new | `EVE`, `eve(t)`, `EV_NAMES`, `lapEvening(dist, len, lap0)` (= `et`). |
| `src/scene/lakeside.ts` | new | The world, ported from `lakeside-world.js` to TypeScript: land, sky, textures, terrain sheet, road shader, tunnel, lake, guardrail, boathouse and viewpoint, trees, verges, film look, `step`, `render`, `resize`, plus `H(x, z)` for the lap post. Takes `{ renderer, scene, camera, road, pose }`. Uses `scene/util.ts` noise only if identical; otherwise keeps its own seeded `rnd` (seed 11) so the shared sequence is untouched. |
| `src/course/registry.ts`, `registry.test.ts` | change | The entry; the scenery doc comment gains `lakeside`. |
| `src/course/sounds.ts` | change | The `lakeside` entry. |
| `src/main.ts` | change | `LAKE = ENTRY.scenery.includes('lakeside')`; the builder gates of decision 6; build the world before `roads.build`; in `frame()` the glance, `world.step(dt, et, st.v)` and `world.render()` instead of `post.composer.render()`; resize listener. |
| `src/scene/weather.ts` | change | `setWeather` refuses every weather on this course (as it takes only `storm` on the coast). |
| `src/ui/menu.ts`, `src/devices/controller.ts`, `public/remote-laptop.js` | change | Same as the coast: no weather buttons; the phone and controller say "The course sets the weather". |
| `tools/export-legacy-courses.ts`, `.test.ts` | change | `lakesideControl()` lives here, beside `valleyControl` and `seasonsControl` (it needs three.js for the spline); `INVENTED.lakeside = lakesideControl`; the test checks length, start and anchor heights. |
| `public/courses/lakeside/course.json` | new (generated) | `npx vite-node tools/export-legacy-courses.ts lakeside`. |
| `public/textures/bark_brown_02_diff_1k.jpg`, `public/textures/waternormals.jpg` | new | Decision 10. |
| `e2e/lakeside.spec.ts` | new | See tests. |
| `e2e/coast.spec.ts` | change | The course menu list gains "Lakeside Pass". |
| `e2e/smoke.spec.ts`, `e2e/first-frame-baseline.json` | change | First-frame gate for `/?course=lakeside` (as M6d added Wienerwald). |
| `README.md` | change | Credits: "Lakeside Pass: ported from the same, MIT"; texture credits. |
| `docs/OPEN_ISSUES.md` | change | A "Lakeside Pass (upstream 18)" bullet with these decisions and anything not ported. |

## Steps

1. **Pure route.** Port `CP`, `ANCHOR`, `TUN`, `VIEW`, `WATER` and the height part of upstream `R` (anchors, linear between them in distance, the shore roll, the 4-pass smoothing) into `src/course/lakeside.ts`. The Catmull-Rom curve and spaced points need three.js, so they stay in the tool: put `lakesideControl()` in `tools/export-legacy-courses.ts`, returning the road every 4 m at crown height (`Y + 0.13`), exactly the `road` array the world returns, so the course matches upstream's ride point for point. Keep three.js out of `course/`.
2. **course.json.** Add `lakeside` to `INVENTED` in `tools/export-legacy-courses.ts`. The tool samples the closed centripetal curve through the control points it is given; check it uses the same curve type as upstream's game for the 4 m road (`CatmullRomCurve3(ctrl, true)`, default `'centripetal'`). Run it, commit the JSON. Expect about 5.5 km; `terrain: null`, `start: 0`.
3. **Evening.** `src/core/evening.ts` with the table and `eve` verbatim (typed), plus `lapEvening(dist, len, lap0 = 0) = dist / len + lap0`. Support `?lap=<n>` as upstream (start later in the evening), validated to 0–3.
4. **World.** Port `lakeside-world.js` section by section into `src/scene/lakeside.ts` (TypeScript, no behaviour change), with these edits:
   - The road and `R` come from the course (`road.P`, `road.at`, `road.len`) and `marks()`: `R.X/Y/Z/S/TX/TZ` filled from the course's points, `R.nearest` built on them, `idx`, `tun`, `view`, `shoreEnd` from `marks()`. The course's heights are the crown (`Y + 0.13`, see step 1), so `R.Y = point.y - 0.13`: the road mesh (L248–309), the land (`H`, L115) and the guardrail are built from `R.Y`. Our course points are about 1.5 m apart (upstream's `R` is 1 m); `R.nearest` and the grid work on any spacing.
   - Textures from `textures/…` (decision 10).
   - Renderer: tone mapping, exposure, shadow map type and pixel ratio as upstream, only while this course runs; camera far 14000, near unchanged (decision 3).
   - `step()` takes `pose` for the sun's shadow box instead of reading `camera.position` only if the head turn (look around) moves the shadow box visibly; otherwise keep upstream.
   - Return `H` for the lap post and the birds' height clamp (plan 17).
5. **main.ts wiring** per decision 6 (including `if (!LAKE) sky2.stepWeather(dt)` and `verge?.update`); set `st.built.lakeside = { trees, rails, lamps }` counts for e2e, and `st.evening = () => names[floor(et)]`.
6. **Weather off**, the phone and controller text as on the coast.
7. **Glance at the viewpoint** (decision 8).
8. **Sounds** (decision 9).
9. **Tests and docs** (below), README and OPEN_ISSUES.

## Upstream code (verbatim, `fdf2930`)

### Game hooks (`7b6553c`, `index.html`)

The `PASS` gates and calls; our wiring replaces these.

```diff
diff --git a/index.html b/index.html
index d1d1cc6..2c5743b 100644
--- a/index.html
+++ b/index.html
@@ -245,7 +245,7 @@
   <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
 </div>
 <div id="place"><button id="course" title="Choose where to ride. Changing place reloads the ride." aria-expanded="false">Course</button>
-  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
+  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
 </div>
 <div id="newcourse" hidden role="status"><small>New course</small><b id="nc-name"></b><span id="nc-text"></span><div><button id="nc-go">Ride it</button><button id="nc-later">Later</button></div></div>
 <div id="ctl">
@@ -499,9 +499,12 @@ function portAt(s, o = {}) {              // the port's road: a rounded rectangl
 portAt.LAP = 4 * (PORT_A - PORT_R) + 4 * (PORT_B - PORT_R) + 2 * Math.PI * PORT_R;
 // ?theme=coast: a clifftop road round a headland in the far south-west: the Atlantic a long way down on your left, coves, stacks and surf
 const COAST = new URLSearchParams(location.search).get('theme') === 'coast' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
+// ?theme=lakeside: Lakeside Pass, a loop round a mountain lake in autumn: the shore, a switchback climb to a viewpoint, a tunnel on the way
+// down. Each lap the evening goes on: sunset, the last of the sun, blue hour, night. Its world is built in lakeside-world.js.
+const PASS = new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
 const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
 const LIGHTS = [0.55, 3.6].map(a => ({ x: Math.cos(a) * (coastR(a) + 300), z: Math.sin(a) * (coastR(a) + 300) }));      // two lighthouses, each on its own rock off the headlands
-const SEASON = COTS ? 1.5001 : (v => v !== null && !XMAS && !ALPINE && !PORT && !COAST && new URLSearchParams(location.search).get('course') !== 'leckhampton'
+const SEASON = COTS ? 1.5001 : (v => v !== null && !XMAS && !ALPINE && !PORT && !COAST && !PASS && new URLSearchParams(location.search).get('course') !== 'leckhampton'
   ? ({ spring: 0.5, summer: 1.5, autumn: 2.55, winter: 3.6 }[v] ?? (parseFloat(v) || 0)) + 0.0001 : null)(new URLSearchParams(location.search).get('season'));
 const uYear = { value: SEASON || 0 }, uSeasTint = { value: new V3(1, 1, 1) }, uSeasDry = { value: 0 }, uFlowers = { value: 0 }, uLitter = { value: 0 }, uLeafFall = { value: 0 }, uGround = { value: 0 }, uPetal = { value: 0 }, uDapple = { value: 0 };
 const SUN_ELEV = XMAS ? 4.5 : ALPINE ? 17 : SEASON ? 14 : 11, SUN_AZ = -24;
@@ -553,9 +556,10 @@ scene.add(hemi);
 
 /* ---------- course: the invented valley, or a real road built from survey data ---------- */
 const COURSE = new URLSearchParams(location.search).get('course') === 'leckhampton' ? 'leckhampton' : 'valley';
-const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : COURSE;
+const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : PASS ? 'lakeside' : COURSE;
 if (COAST) $('loadmsg').textContent = 'Building the headland…';
 if (PORT) $('loadmsg').textContent = 'Opening the gate…';
+if (PASS) $('loadmsg').textContent = 'Finding the pass…';
 if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
 // Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
 // slowly changing, for leaving on in the background. ?scenery=nobars also hides the handlebars.
@@ -582,8 +586,8 @@ if (COURSE !== 'valley') {
 // Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
 // when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
 {
-  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
-  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
+  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
+  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
   const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
   if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
   for (const b of list.children) {
@@ -704,9 +708,14 @@ const alpV = a => { a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); const t
 const alpR = a => { const v = alpV(a); return (650 + 70 * Math.sin(a * 3 + 0.6) + 40 * Math.sin(a * 5 + 2.1)) * (1 - v) + (1010 + 70 * Math.sin(a * 2 + 1)) * v; };
 const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) * (1 - v) + (54 + 2.5 * Math.sin(a * 4)) * v; };
 
+/* ---------- Lakeside Pass: its own world, with its own sky, light and film look ---------- */
+const passW = PASS ? (await import('./lakeside-world.js?v=1')).build({ scene, camera, renderer }) : null;
+if (PASS) addEventListener('resize', () => passW.resize());
+
 /* ---------- the road line ---------- */
 const ctrl = [];
-if (real) for (const p of real.road) ctrl.push(new V3(p[0], p[1], p[2]));
+if (PASS) for (const [x, y, z] of passW.road) ctrl.push(new V3(x, y, z));
+else if (real) for (const p of real.road) ctrl.push(new V3(p[0], p[1], p[2]));
 else if (COAST) for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; ctrl.push(new V3(Math.cos(a) * coastR(a), coastY(a), Math.sin(a) * coastR(a))); }      // ridden with the sea on your left
 else if (PORT) for (let i = 0, n = Math.round(portAt.LAP / 3.5); i < n; i++) { const p = portAt(i / n * portAt.LAP); ctrl.push(new V3(p.x, 0, p.z)); }
 else if (ALPINE) for (let i = 0; i < 46; i++) {        // a balcony road cut into the flank of a mountain, high above the valley
@@ -791,7 +800,7 @@ const clearAt = (x, z) => { if (!SEASON) return false; if (lakeE(x, z) < 1.3) re
 
 /* ---------- terrain ---------- */
 function baseH(x, z) {
-  if (PORT) return 0;
+  if (PORT || PASS) return 0;
   if (COAST) {                                              // a headland: downland on top, the road along its rim, then the cliff and the sea
     const r = Math.hypot(x, z) || 1, a = Math.atan2(z, x), yr = coastY(a), dr = r - coastR(a), n1 = fbm(x / 420 + 40, z / 420, 4), rg = ridged(x / 90 + 7, z / 90 + 3, 3), fine = fbm(x / 24, z / 24, 3);
     const edge = 11 + 70 * Math.max(0, fbm(Math.cos(a) * 1.9 + 5, Math.sin(a) * 1.9 + 9, 3) - 0.38) / 0.35;                 // how much turf lies between the road and the drop: none in the coves, a broad nose on the headlands
@@ -836,7 +845,7 @@ function shapeOpen(x, z, h, rd) {                         // the lake's hollow a
   return h;
 }
 function terrainH(x, z) {
-  if (PORT) return 0;
+  if (PORT || PASS) return 0;
   const b = baseH(x, z), n = nearRoad(x, z);
   if (!n) return SEASON ? shapeOpen(x, z, b, 99) : b;
   const k = real ? smooth(6, 34, n.d) : ALPINE || COAST ? smooth(6.5, 30, n.d) : smooth(9, 62, n.d);     // a real hillside keeps its shape closer to the road
@@ -991,7 +1000,7 @@ if (SEASON) { const prev = terrainMat.onBeforeCompile;      // wheat: soil, gree
 seasTint(terrainMat); litterize(terrainMat, 'terrain'); snowify(terrainMat, 'ground');
 const terrain = new THREE.Mesh(tGeo, terrainMat);
 terrain.receiveShadow = true; terrain.castShadow = true;
-scene.add(terrain); if (PORT) terrain.visible = false;       // the port has its own ground
+scene.add(terrain); if (PORT || PASS) terrain.visible = false;       // the port has its own ground
 if (SEASON) {                                               // the lake beside the lane: still water that holds the sky, and ice in winter
   const lp = [], li = [], NA = 100, NB2 = 30, vid = (a, b) => a * (NB2 + 1) + b, ev = [];
   for (let a = 0; a <= NA; a++) for (let b = 0; b <= NB2; b++) {
@@ -1189,7 +1198,7 @@ const asphaltNormal = imgTex(imgAsphaltN); asphaltNormal.repeat.set(7 / 3, 4);
 const road = new THREE.Mesh(strip(-3.5, 0, 3.5, 0, 0, 1, TILES),
   new THREE.MeshStandardMaterial({ map: asphaltMap, roughnessMap: wetTex(), roughness: 1, metalness: 0, normalMap: asphaltNormal, normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: 1 }));
 road.receiveShadow = true;
-scene.add(road); if (PORT) road.visible = false;
+scene.add(road); if (PORT || PASS) road.visible = false;
 const roadGrey = { value: 0 };
 road.material.onBeforeCompile = s => {      // rain rings: each small cell of road gets a ripple that spreads and fades
   s.uniforms.uTime = uTime; s.uniforms.uRain = rainU.uRain; s.uniforms.uRoadGrey = roadGrey;
@@ -1270,7 +1279,7 @@ function shoulderTex() {
 litterize(road.material, 'road'); snowify(road.material, 'road');
 const shoulderMat = new THREE.MeshStandardMaterial({ map: shoulderTex(), roughness: 1 });
 litterize(shoulderMat, 'ground'); snowify(shoulderMat, 'ground');
-if (!PORT) for (const g of [strip(-6.8, -0.72, -3.5, 0.005, 1, 0, LEN / 5), strip(3.5, 0.005, 6.8, -0.72, 0, 1, LEN / 5)]) {
+if (!PORT && !PASS) for (const g of [strip(-6.8, -0.72, -3.5, 0.005, 1, 0, LEN / 5), strip(3.5, 0.005, 6.8, -0.72, 0, 1, LEN / 5)]) {
   const m = new THREE.Mesh(g, shoulderMat); m.receiveShadow = true; scene.add(m);
 }
 
@@ -1337,7 +1346,7 @@ const scats = SEASON ? [['flowers', uFlowers, 4500, 0, 1.0, [0.6, 1.0], 0.3], ['
   if (kind === 'leaves') snowify(mat, 'ground');
   return { kind, geo: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, n, road, pow, size, lift };
 }) : [];
-if (!PORT) {
+if (!PORT && !PASS) {
   const PER = 40, COUNT = 7000, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), ps = new V3(), col = new THREE.Color();
   const build = c0 => {
     const mesh = new THREE.InstancedMesh(tuftGeo, grassMat, COUNT);
@@ -1444,7 +1453,7 @@ if (real) {
 }
 
 /* ---------- meadow: a field of grass that travels with the rider and reads the terrain's height ---------- */
-if (!PORT) {
+if (!PORT && !PASS) {
   const data = new Float32Array(TW * TW * 4), mix = tGeo.attributes.aMix.array;
   for (let k = 0; k < TW * TW; k++) {             // per terrain vertex: height, distance to road, rock/snow, dryness
     const nr = nearRoad(tPos[k * 3], tPos[k * 3 + 2]);
@@ -1809,7 +1818,7 @@ if (COTS) {
 }
 
 /* ---------- pines: a trunk plus whorls of needle cards ---------- */
-if (!PORT && !COAST) {
+if (!PORT && !COAST && !PASS) {
   const [bc, bg] = canvas2d(256, 256);
   bg.lineCap = 'round';
   bg.strokeStyle = '#2a1d12'; bg.lineWidth = 5; bg.beginPath(); bg.moveTo(0, 128); bg.lineTo(240, 128); bg.stroke();
@@ -2432,7 +2441,7 @@ if (real && real.osm.buildings.length) {
 /* ---------- clouds and dust motes ---------- */
 const hazeLum = (hazeCol.r + hazeCol.g + hazeCol.b) / 3;
 const uLid = { value: 0 }, uCloudLit = { value: new V3() }, uCloudDark = { value: new V3() }, uCloudHaze = { value: new V3() };
-if (!PORT) {
+if (!PORT && !PASS) {
   const clouds = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
     transparent: true, depthWrite: false, side: THREE.DoubleSide,
     uniforms: { uTime, uCloud, uLid, uSun: { value: sunFlat }, uHaze: uCloudHaze, uLit: uCloudLit, uDark: uCloudDark },
@@ -2652,7 +2661,7 @@ for (const k in WEATHER) WEATHER[k].snow ??= 0;
 const wx = JSON.parse(JSON.stringify(WEATHER.golden));
 let wxTarget = WEATHER.golden;
 function setWeather(name, instant) {
-  if (!WEATHER[name] || !(SEASON || ALPINE || (PORT && name === 'port') || (COAST && name === 'storm') || document.querySelector(`#wx [data-w="${name}"]`))) return;   // only the weathers this season offers (the lane and the high pass bring their own)
+  if (PASS || !WEATHER[name] || !(SEASON || ALPINE || (PORT && name === 'port') || (COAST && name === 'storm') || document.querySelector(`#wx [data-w="${name}"]`))) return;   // only the weathers this season offers (the lane and the high pass bring their own)
   wxTarget = WEATHER[name];
   if (instant) { Object.assign(wx, JSON.parse(JSON.stringify(wxTarget))); uSettle.value = wxTarget.settle || 0; }
   // re-bake what the road and bike reflect, using the new sky
@@ -2701,6 +2710,8 @@ if (COAST) { document.querySelectorAll('#wx button').forEach(b => b.remove()); $
   dome.material.uniforms.uMoonD.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 15), THREE.MathUtils.degToRad(SUN_AZ + 128));      // where the sun went down
   setWeather('storm', true); }
 if (PORT) { document.querySelectorAll('#wx button').forEach(b => b.remove()); setWeather('port', true); scene.environment = null; sky.visible = false; dome.visible = false; sun.castShadow = false; }
+if (PASS) { document.querySelectorAll('#wx button').forEach(b => b.remove()); $('wx').hidden = true; scene.environment = null; scene.fog = null; sky.visible = false; dome.visible = false;   // its own sky, sun and haze
+  sun.castShadow = false; sun.intensity = 0; hemi.intensity = 0; }
 let stepSeason = null;
 if (SEASON) {
   WEATHER.spring = { ...WEATHER.golden, sun: 9, sunCol: [1, 0.86, 0.68], hemi: 3.3, fog: 0.001, dome: 0.3, domeZ: grey(0.3, 0.45, 0.8), mote: 1.3, rays: 1.7, expo: 0.41 };
@@ -3480,7 +3491,7 @@ ${body}
 st.rideFile = rideFile;                                    // for testing
 const rideFileName = () => { const d = new Date(st.track[0][0]), two = n => String(n).padStart(2, '0'); return `golden-hour-ride-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.tcx`; };
 st.rideFile = () => st.track.length < 2 ? null : { name: rideFileName(), text: rideFile() };   // for the phone remote, which can fetch the file
-st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
+st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
 $('tcx').addEventListener('click', () => {
   if (st.track.length < 2) return;
   const a = document.createElement('a');
@@ -4245,6 +4256,7 @@ try { const k = JSON.parse(localStorage.getItem(SND_KEY)); if (k) for (const f o
 const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.ac.decodeAudioData(b)).catch(() => null);
 // where each sound lives: [file, how far round the course (0 to 1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud]
 const WORLD = XMAS || SEASON || ALPINE || PORT ? { bed: null, at: [] }
+  : PASS ? { bed: ['pines', 0.35], at: [['stream', 0.02, -1, 14, 120, 0.45], ['birds', 0.25, 1, 30, 220, 0.4]] }      // wind in the pines; water by the boathouse; birds on the climb
   : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
   : real ? { bed: ['skylark', 0.15], at: [['church', 0.04, -1, 320, 620, 1]] }
   : { bed: ['birds', 0.5], at: [['stream', 0.18, 1, 12, 130, 0.5], ['cowbells', 0.45, -1, 70, 300, 0.75], ['pines', 0.62, 1, 14, 150, 0.35], ['church', 0.85, -1, 320, 620, 1]] };
@@ -4689,6 +4701,7 @@ const SCENE_PLAN = SEASON ? [['golden', 1e9]] : ALPINE ? [['alpine', 260], ['sno
   const KEY = 'golden-hour-ride-courses', now = new Date(QS.get('today') || Date.now()), yr = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
   const xmasOn = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
   const NEW = [
+    { id: 'lakeside', p: 'lakeside', name: 'Lakeside Pass', text: 'A lake road and a mountain pass in autumn. Each lap the evening goes on.', go: '?theme=lakeside', here: PASS },
     { id: 'coast', p: 'coast', name: 'Atlantic Coast', text: 'A clifftop road at dusk with a storm coming in off the sea.', go: '?theme=coast', here: COAST },
     { id: 'seasons', p: 'seasons', name: 'The Four Seasons', text: 'A country lane through the year. Each lap is one season.', go: '?season=autumn', here: YEARLANE },
     ...(xmasOn ? [{ id: 'christmas-' + yr, p: null, name: 'Alps at Christmas', text: 'The valley under snow at dusk, with lights in the trees and a star over the mountains.', go: '?theme=christmas', here: XMAS }] : [])
@@ -5008,7 +5021,7 @@ function tick() {
   stepGhost(dt);
   stepLap(dt);
   if (stepDay) stepDay(dt);
-  stepWeather(dt);
+  if (!PASS) stepWeather(dt);
   rainU.uVel.value.copy(pose.t).multiplyScalar(st.v);
 
   // sun shadow box travels with the rider, pushed forward into the view
@@ -5077,8 +5090,13 @@ function tick() {
 
   if (portStep) portStep(dt);
   if (coastStep) coastStep(dt);
+  if (PASS) {
+    const sv = (st.s - passW.view + LEN) % LEN;                                       // at the top, a look out over the lake
+    if (sv > LEN - 45 && sv < LEN - 20) { if (!passW.looked && !gaze.held && !gaze.far && !STILL) { passW.looked = true; gaze.glance = -0.7; gaze.left = 4.5; } } else passW.looked = false;
+    passW.step(dt, st.dist / LEN + (+QS.get('lap') || 0), STILL ? 0 : st.v);
+  }
   if (st0.seaN) st0.seaN.offset.set(uTime.value * 0.009, uTime.value * 0.016);      // the swell moves
-  composer.render();
+  if (PASS) passW.render(); else composer.render();
   if (first && !$('loading').classList.contains('hint')) { $('loading').classList.add('hint'); $('loadmsg').textContent = 'Ready · click to ride'; }   // the world is built: say so, and that a click skips the wait
   if (first && performance.now() >= (window.quoteUntil || 0)) { first = false; $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 900); }
   requestAnimationFrame(tick);
```

The frame-loop part at `fdf2930` (L5301–5307), after plan 17 added the birds:

```js
  if (PASS) {
    const sv = (st.s - passW.view + LEN) % LEN;                                       // at the top, a look out over the lake
    if (sv > LEN - 45 && sv < LEN - 20) { if (!passW.looked && !gaze.held && !gaze.far && !STILL) { passW.looked = true; gaze.glance = -0.7; gaze.left = 4.5; } } else passW.looked = false;
    passW.step(dt, st.dist / LEN + (+QS.get('lap') || 0), STILL ? 0 : st.v);
  }
  if (st0.seaN) st0.seaN.offset.set(uTime.value * 0.009, uTime.value * 0.016);      // the swell moves
  if (PASS) passW.render(); else composer.render();
```

### The world (`lakeside-world.js`, complete, by section)

#### L1–28: imports, helpers

```js
// Lakeside Pass: the world for the game's ?theme=lakeside ride. A loop round a mountain lake in autumn: along the shore with
// the low sun over the water, up a mountainside in switchbacks to a viewpoint, along the ridge and down through a tunnel.
// Each lap the evening goes on: sunset, the last of the sun, blue hour, then night. The game rides it; this builds and lights it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Water } from 'three/addons/objects/Water.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function build({ scene, camera, renderer }) {

// Lakeside Pass: a loop round a mountain lake in autumn. Along the shore with the low sun over the water, up a mountainside in
// switchbacks to a viewpoint at the top, along the ridge and down through a tunnel, and back round the lake to the boathouse.
// Each lap the evening goes on: sunset, the last of the sun, blue hour, then night with stars and a light on the bars.

const $ = id => document.getElementById(id), V3 = THREE.Vector3, QS = new URLSearchParams(location.search);
let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), ux), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy); }
const fbm = (x, y, o) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return s / n; };
const ridged = (x, y, o) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(vnoise(x * f, y * f) * 2 - 1)) ** 2; n += a; a *= 0.5; f *= 2.1; } return s / n; };
```

#### L29–80: the loop

```js
/* ---------- the loop ----------
   A loop round the east side of a mountain lake, ridden anticlockwise from the boathouse: north along the shore with the water on
   your left and the sun low over it; east at the head of the lake and up a mountainside in switchbacks, two hairpins, a steady 8 to
   9 per cent; a lay-by at the top with a bench and the whole lake below; south along the ridge and down through the pines, through a
   short tunnel in a spur of rock, round the south end of the lake and back to the boathouse. About five and a half kilometres. */
const WATER = -4;
const CP = [ // [x, z] of the road; the heights are laid on afterwards from the profile below
  [6, 230], [2, -150], [22, -550], [6, -950], [20, -1350], [45, -1700],                       // 0-5 the shore
  [180, -1860], [360, -1880], [430, -1760], [448, -1460],                                        // 6-9 up from the head of the lake
  [462, -1405], [486, -1384], [512, -1404], [524, -1460],                                        // 10-13 the first hairpin
  [542, -1700], [560, -1812], [588, -1858], [622, -1856], [642, -1810],                          // 14-18 the second hairpin
  [662, -1550], [672, -1330], [676, -1200], [672, -1080],                                        // 19-22 up to the top, the viewpoint
  [660, -880], [630, -740], [560, -680], [450, -640],                                            // 23-26 along the ridge, into the tunnel
  [340, -560], [250, -420], [190, -210], [165, 60], [130, 320], [60, 440], [14, 380]];           // 27-33 down and round the south of the lake
const ANCHOR = { 0: 2, 5: 3, 20: 162, 21: 164, 22: 163, 32: 3, 33: 2.2 };        // heights at some points; between them the road climbs or falls evenly
const TUN = [25, 26], VIEW = 21, START_I = 0;
const R = (() => {
  const curve = new THREE.CatmullRomCurve3(CP.map(([x, z]) => new V3(x, 0, z)), true, 'centripetal', 0.5), N = Math.round(curve.getLength());
  const pts = curve.getSpacedPoints(N); pts.pop();
  const n = pts.length, X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), TX = new Float32Array(n), TZ = new Float32Array(n);
  let s = 0; for (let i = 0; i < n; i++) { X[i] = pts[i].x; Z[i] = pts[i].z; if (i) s += Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); S[i] = s; }
  const LEN = s + Math.hypot(X[0] - X[n - 1], Z[0] - Z[n - 1]);
  const near = ([x, z]) => { let b = 0, bd = 1e18; for (let i = 0; i < n; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const idx = CP.map(near);                                                        // where each control point fell on the spaced road
  const keys = Object.keys(ANCHOR).map(Number).sort((a, b) => a - b);
  for (let i = 0; i < n; i++) {                                                     // heights: linear in distance between anchors
    let k = keys.findIndex((a, j) => j + 1 < keys.length && idx[a] <= i && i < idx[keys[j + 1]]);
    if (k < 0) { const a = keys[keys.length - 1], b = keys[0], sa = S[idx[a]], sb = LEN + S[idx[b]], si = i >= idx[a] ? S[i] : S[i] + LEN; Y[i] = mix(ANCHOR[a], ANCHOR[b], (si - sa) / (sb - sa)); }
    else { const a = keys[k], b = keys[k + 1]; Y[i] = mix(ANCHOR[a], ANCHOR[b], (S[i] - S[idx[a]]) / (S[idx[b]] - S[idx[a]])); }
  }
  for (let i = 0; i < n; i++) Y[i] += Math.sin(S[i] / 37) * 0.35 * (i < idx[5] ? 1 : 0.3);   // a little roll on the shore
  const Ys = Float32Array.from(Y); for (let p = 0; p < 4; p++) for (let i = 0; i < n; i++) Ys[i] = (Y[(i + n - 3) % n] + Y[(i + n - 1) % n] + Y[i] * 2 + Y[(i + 1) % n] + Y[(i + 3) % n]) / 6;   // ease the changes of slope
  Y.set(Ys);
  for (let i = 0; i < n; i++) { const a = (i + 1) % n, b = (i + n - 1) % n, dx = X[a] - X[b], dz = Z[a] - Z[b], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  // a grid of road points, for "how far is this spot from the road, and which part of it"
  const CELL = 16, grid = new Map(), key = (cx, cz) => cx * 100003 + cz;
  for (let i = 0; i < n; i++) { const k = key(Math.floor(X[i] / CELL), Math.floor(Z[i] / CELL)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  const nearest = (x, z, reach = 2) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let b = -1, bd = 1e18;
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) { const l = grid.get(key(cx + i, cz + j)); if (l) for (const q of l) { const d = (X[q] - x) ** 2 + (Z[q] - z) ** 2; if (d < bd) { bd = d; b = q; } } }
    if (b < 0) return null;
    const side = (x - X[b]) * -TZ[b] + (z - Z[b]) * TX[b];                            // plus to the right of the direction of travel
    return { i: b, d: Math.sqrt(bd), side };
  };
  const at = s => { s = ((s % LEN) + LEN) % LEN; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m] <= s) lo = m; else hi = m - 1; }
    const a = lo, b = (lo + 1) % n, span = b ? S[b] - S[a] : LEN - S[a], t = span ? (s - S[a]) / span : 0;
    return { x: mix(X[a], X[b], t), y: mix(Y[a], Y[b], t), z: mix(Z[a], Z[b], t), tx: mix(TX[a], TX[b], t), tz: mix(TZ[a], TZ[b], t), i: a }; };
  return { n, X, Y, Z, S, TX, TZ, LEN, idx, nearest, at, tun: [S[idx[TUN[0]]] + 4, S[idx[TUN[1]]] - 4], view: S[idx[VIEW]], shoreEnd: S[idx[5]] };
})();
const inTunnel = i => R.S[i] > R.tun[0] && R.S[i] < R.tun[1];
const TUN_MID = R.at((R.tun[0] + R.tun[1]) / 2), VIEW_P = R.at(R.view), LAYBY = R.view - 95;
```

#### L81–143: the land

```js
/* ---------- the land: the road's own heights spread across the hillside, the lake carved out, mountains beyond ---------- */
// The ground near the road is an average of the road's heights round about, so the switchbacks sit in a slope that fits them.
const AV = (() => {
  const x0 = -420, z0 = -2260, W = 1520, D = 3160, STEP = 20, nx = W / STEP + 1, nz = D / STEP + 1, A = new Float32Array(nx * nz), Dm = new Float32Array(nx * nz);
  const cs = []; for (let i = 0; i < R.n; i += 8) cs.push(i);
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
    const x = x0 + a * STEP, z = z0 + b * STEP; let sw = 0, sy = 0, dm = 1e9;
    for (const i of cs) { const d2 = (R.X[i] - x) ** 2 + (R.Z[i] - z) ** 2; dm = Math.min(dm, d2); if (d2 < 260 * 260) { const w = Math.exp(-d2 / (85 * 85)); sw += w; sy += w * R.Y[i]; } }
    A[a * nz + b] = sw > 1e-6 ? sy / sw : 0; Dm[a * nz + b] = Math.sqrt(dm);
  }
  const get = (arr, x, z) => { const fx = (x - x0) / STEP, fz = (z - z0) / STEP; if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return null;
    const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, i = a * nz + b;
    return mix(mix(arr[i], arr[i + nz], u), mix(arr[i + 1], arr[i + nz + 1], u), v); };
  return { avg: (x, z) => get(A, x, z), dist: (x, z) => { const d = get(Dm, x, z); return d === null ? 9999 : d; } };
})();
// The lake lies west of the shore road, from the head of the valley to past the boathouse
const SHORE = (() => { const pts = []; for (let i = R.idx[33]; i < R.n; i++) pts.push([R.Z[i], R.X[i]]); for (let i = 0; i <= R.idx[5]; i++) pts.push([R.Z[i], R.X[i]]);
  pts.sort((a, b) => a[0] - b[0]); return z => { if (z <= pts[0][0]) return pts[0][1]; if (z >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= z) lo = m; else hi = m; } const t = (z - pts[lo][0]) / (pts[hi][0] - pts[lo][0]); return mix(pts[lo][1], pts[hi][1], t); }; })();
const LAKE_N = -1930, LAKE_S = 330, LAKE_W = -1300;
function lakeDepth(x, z) {                                // how far inside the lake: minus is on land
  const sx = SHORE(Math.max(-1700, Math.min(380, z))) - 12;
  return Math.min(sx - x, x - LAKE_W, z - LAKE_N, LAKE_S - z);
}
function natural(x, z) {                                  // the land with no road: plains by the water, the mountainside, the ranges beyond
  const n2 = fbm(x / 380 + 7, z / 380 + 3, 5), rid = ridged(x / 760, z / 760, 5);
  let h = 5 + n2 * 26 + 170 * Math.pow(Math.max(0, x - 60) / 620, 1.7);                         // the mountainside rises east of the lake, steepening as it goes, so you can see down from the top
  h += sstep(600, 1700, x) * (260 + rid * 560);                                                  // the range to the east
  h += sstep(-1350, -2100, x) * (200 + ridged(x / 900, z / 900, 5) * 420);                        // and across the lake to the west
  h += sstep(500, 1300, z) * (60 + n2 * 160);                                                    // hills to the south
  const pk = Math.exp(-(((x - 200) / 1300) ** 2 + ((z + 4100) / 1000) ** 2));                    // the big peak at the head of the valley
  h += pk * 1700 * (0.7 + 0.3 * ridged(x / 520 + 3, z / 520, 5));
  return h;
}
function H(x, z, info) {
  const nr = R.nearest(x, z), n1 = fbm(x / 70, z / 70, 4);
  let h = natural(x, z);
  const av = AV.avg(x, z);
  if (av !== null) { const f = 1 - sstep(60, 220, AV.dist(x, z)); h = mix(h, av + (n1 - 0.5) * 10 * sstep(20, 120, AV.dist(x, z)), f); }
  // below the viewpoint the mountainside falls away steeply, so the lake is in view from the top
  h -= 50 * sstep(668, 600, x) * sstep(230, 110, Math.abs(z - VIEW_P.z)) * sstep(150, 400, x);
  // a spur of rock over the tunnel
  h += 46 * Math.exp(-(((x - TUN_MID.x) ** 2 + (z - TUN_MID.z) ** 2) / (70 * 70)));
  // the lake
  const ld = lakeDepth(x, z);
  if (ld > -30) { const deep = WATER - 1.2 - Math.min(10, Math.max(0, ld) * 0.25); h = mix(h, Math.min(h, deep), sstep(-30, 14, ld)); }
  if (nr) {
    const ry = R.Y[nr.i], d = nr.d, rock = (fbm(x / 5, z / 5, 3) - 0.5) * 3;
    if (inTunnel(nr.i) && d < 16) {                                                    // over the tunnel the hill stays; at the mouths, a face of rock just over the arch
      if (info) { info.d = d; info.i = nr.i; info.side = nr.side; info.hole = d < 7.5; }
      return d < 7.5 && Math.min(R.S[nr.i] - R.tun[0], R.tun[1] - R.S[nr.i]) < 4.5 ? ry + 9.9 : Math.max(h, ry + 10.5); }
    let flat = 5.4, bank = 14;
    if (nr.side > 0) { const dl = Math.abs(R.S[nr.i] - LAYBY), dv = Math.abs(R.S[nr.i] - R.view);
      flat += 7 * sstep(26, 12, dl);                                                     // a gravel lay-by with a bench, just before the top
      bank = mix(14, 2.2, sstep(70, 40, dv)); }                                          // and at the top, the drop starts at the edge of the road
    if (d < flat) h = ry - 0.3;
    else if (h > ry) { const t = sstep(flat + 1.2, flat + 5.5, d); h = mix(ry - 0.5 - 0.5 * Math.exp(-((d - flat - 0.8) ** 2)), h + rock * t, t); }   // cut into the hill: a ditch, then rock
    else { const t = sstep(flat + 0.5, flat + bank, d); h = mix(ry - 0.4, h, t); }                                            // built up on a bank
    if (info) { info.d = d; info.i = nr.i; info.side = nr.side; info.hole = inTunnel(nr.i) && d < 6.8; }
  } else if (info) { info.d = 999; info.i = -1; info.hole = false; }
  return h;
}
```

#### L144–154: renderer, camera, light

```js
/* ---------- renderer, camera, light ---------- */
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
camera.near = 0.3; camera.far = 14000; camera.updateProjectionMatrix();
const SUN_AZ = new V3(-0.5, 0, -0.86).normalize(), SUN = new V3(), sunCol = new THREE.Color(1.0, 0.62, 0.36);
const sun = new THREE.DirectionalLight(sunCol, 4.2); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 600 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.56, 0.78), new THREE.Color(0.32, 0.22, 0.14), 0.95); scene.add(hemi);
```

#### L155–165: the evening

```js
/* ---------- the evening: each lap the sun goes lower. Lap one sunset, lap two the last of it, lap three blue hour and stars ---------- */
const EVE = [  // at  sun height(deg)  sun colour       sun power  sky top             sky middle         horizon            haze               haze to sun      hemi sky            hemi ground        hemi power
  [0,   7,   [1.0, 0.62, 0.36], 4.2,  [0.16, 0.24, 0.5], [0.5, 0.42, 0.52], [1.05, 0.6, 0.36], [0.62, 0.46, 0.42], [1.9, 1.05, 0.48], [0.55, 0.56, 0.78], [0.32, 0.22, 0.14], 0.95],
  [1,   1.6, [1.0, 0.42, 0.24], 2.6,  [0.12, 0.18, 0.42], [0.46, 0.34, 0.48], [1.05, 0.45, 0.3], [0.55, 0.36, 0.36], [1.6, 0.62, 0.3],  [0.5, 0.48, 0.72],  [0.28, 0.18, 0.13], 0.72],
  [2,   -4.5, [0.8, 0.3, 0.25], 0,    [0.05, 0.08, 0.22], [0.16, 0.16, 0.3], [0.42, 0.3, 0.38], [0.2, 0.18, 0.26],  [0.42, 0.26, 0.28], [0.3, 0.36, 0.62],  [0.12, 0.1, 0.12], 0.42],
  [3,   -9,  [0.6, 0.3, 0.3], 0,      [0.015, 0.02, 0.07], [0.04, 0.05, 0.12], [0.1, 0.1, 0.17], [0.05, 0.06, 0.1],   [0.08, 0.08, 0.14], [0.2, 0.26, 0.5],   [0.05, 0.05, 0.07], 0.16]];
const eve = t => { t = Math.max(0, Math.min(3, t)); const a = Math.min(2, Math.floor(t)), b = a + 1, k = sstep(0, 1, t - a), A = EVE[a], B = EVE[b];
  const L = (p, q) => Array.isArray(p) ? p.map((v, j) => mix(v, q[j], k)) : mix(p, q, k);
  return { elev: L(A[1], B[1]), sun: L(A[2], B[2]), power: L(A[3], B[3]), top: L(A[4], B[4]), mid: L(A[5], B[5]), hor: L(A[6], B[6]), haze: L(A[7], B[7]), hazeSun: L(A[8], B[8]), hs: L(A[9], B[9]), hg: L(A[10], B[10]), hp: L(A[11], B[11]), night: sstep(1.7, 2.7, t) }; };
const EV_NAMES = ['Sunset', 'The last of the sun', 'Blue hour', 'Night'];
```

#### L166–197: the sky

```js
/* ---------- the sky: warm at the horizon, sun glow, clouds lit from below, and stars when it gets dark ---------- */
const NOISE_GL = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;
const skyU = { uSun: { value: SUN }, uTime: { value: 0 }, uTop: { value: new V3() }, uMid: { value: new V3() }, uHor: { value: new V3() }, uSunCol: { value: new V3() }, uSunUp: { value: 1 }, uNight: { value: 0 } };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
  fragmentShader: `uniform vec3 uSun, uTop, uMid, uHor, uSunCol; uniform float uTime, uSunUp, uNight; varying vec3 vD; ${NOISE_GL}
    void main(){
      vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
      vec3 c = mix(uHor, uMid, smoothstep(0., .16, y)); c = mix(c, uTop, smoothstep(.12, .6, y));
      vec3 glowC = uSunCol * vec3(2.2, 1.75, 1.25);
      c += (glowC * pow(s, 14.) * (.35 + .65 * uSunUp) + glowC * .4 * pow(s, 4.) * .45) * (1. - .75 * uNight);
      c += vec3(60., 42., 26.) * uSunCol * smoothstep(.99955, .99975, s) * uSunUp * step(0., d.y);
      if (d.y > 0.) {
        vec2 q = d.xz / (d.y + .35) * 260., cell = floor(q), fq = fract(q) - .5 - (vec2(h21(cell + 3.), h21(cell + 5.)) - .5) * .5; float st = h21(cell + 7.);
        c += vec3(.95, .95, 1.) * step(.993, st) * smoothstep(.22, .0, length(fq)) * (1.5 + 4. * h21(cell + 11.)) * uNight * smoothstep(.04, .25, d.y) * (.75 + .25 * sin(uTime * 3. + st * 90.));
        vec2 p = d.xz / (d.y + .08) * 1.6 + vec2(uTime * .004, 0.);
        float n = fbm(p * .6), m = smoothstep(.48, .78, n) * smoothstep(.0, .12, d.y) * (1. - smoothstep(.55, .95, d.y));
        vec3 lit = mix(uSunCol * vec3(1.25, 0.9, 1.4), uSunCol * vec3(1.6, 1.5, 1.35), pow(s, 2.)) * (0.75 + 0.5 * fbm(p * 2.3)) * (.25 + .75 * (1. - uNight));
        vec3 dark = mix(uMid * .7, uTop * 1.2, .5);
        c = mix(c, mix(dark, lit, smoothstep(.5, .85, n) * .55 + .45 * pow(s, 1.5) + .25), m * .92);
      }
      if (d.y < 0.) c = mix(uHor * .8, uHor * .25, smoothstep(0., -.2, d.y));
      gl_FragColor = vec4(c, 1.);
    }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), skyMat); sky.frustumCulled = false; scene.add(sky);
```

#### L198–206: textures

```js
/* ---------- textures ---------- */
const loader = new THREE.TextureLoader(), MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
const tex = (url, srgb = true, rep = 1) => { const t = loader.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); return t; };
const T = { asphalt: tex('assets/asphalt_02_diff_2k.jpg'), asphaltN: tex('assets/asphalt_02_nor_gl_2k.jpg', false), grass: tex('assets/leafy_grass_diff_2k.jpg'), rock: tex('assets/rock_face_03_diff_1k.jpg'),
  gravel: tex('assets/gravel_ground_01_diff_1k.jpg'), bark: tex('assets/bark_brown_02_diff_1k.jpg') };
const canvas2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ctex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; return t; };
```

#### L207–247: terrain

```js
/* ---------- terrain: one sheet, fine round the loop and coarse far away ---------- */
const axis = (lo, hi, step, min, max) => { const a = []; for (let v = lo; v <= hi + 1e-6; v += step) a.push(v);
  let st = step, v = lo; while (v > min) { st *= 1.07; v -= st; a.unshift(v); } st = step; v = a[a.length - 1]; while (v < max) { st *= 1.07; v += st; a.push(v); } return a; };
{
  const xs = axis(-90, 790, 3, -7000, 7000), zs = axis(-1990, 500, 3, -8500, 4000), NX = xs.length, NZ = zs.length;
  const pos = new Float32Array(NX * NZ * 3), hole = new Uint8Array(NX * NZ), low = new Uint8Array(NX * NZ), info = {}; let k = 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = xs[i], z = zs[j]; pos[k * 3] = x; pos[k * 3 + 1] = H(x, z, info); pos[k * 3 + 2] = z;
    hole[k] = info.hole ? 1 : 0; low[k] = !info.hole && info.i >= 0 && info.d < 7.5 && !inTunnel(info.i) ? 1 : 0;
  }
  const idx = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
    if ((hole[a] | low[a]) & (hole[b] | low[b]) & (hole[c] | low[c]) & (hole[d] | low[d]) && (hole[a] | hole[b] | hole[c] | hole[d]) && (low[a] | low[b] | low[c] | low[d])) continue;      // the mouth of the tunnel: an opening for the road
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 1, color: 0xffffff });
    m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tGrass: { value: T.grass }, tRock: { value: T.rock }, tGravel: { value: T.gravel } });
    s.vertexShader = 'varying vec3 vW, vWN;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = 'uniform sampler2D tGrass, tRock, tGravel; varying vec3 vW, vWN;\n' + NOISE_GL + '\n' + s.fragmentShader.replace('#include <map_fragment>', `
      float slope = 1. - vWN.y, nM = fbm(vW.xz / 60.), nS = fbm(vW.xz / 9.), far = smoothstep(120., 420., length(vW - cameraPosition));
      vec3 grass = texture2D(tGrass, vW.xz / 5.).rgb * mix(vec3(1.1, 0.86, 0.5), vec3(0.85, 0.75, 0.45), nM);           // late-autumn grass, dry and gold
      vec3 dirt = texture2D(tGravel, vW.xz / 3.5).rgb * vec3(0.85, 0.75, 0.62);
      vec3 bw = pow(abs(vWN), vec3(4.)); bw /= bw.x + bw.y + bw.z;
      vec3 rock = (texture2D(tRock, vW.zy / 9.).rgb * bw.x + texture2D(tRock, vW.xz / 9.).rgb * bw.y + texture2D(tRock, vW.xy / 9.).rgb * bw.z) * vec3(0.95, 0.86, 0.76);
      vec3 c = mix(grass, dirt, smoothstep(.55, .75, nS) * .7);
      // the far hillsides read as forest: dark pine with patches of golden aspen, as in the mountains in October
      vec3 woods = mix(vec3(0.07, 0.1, 0.06), vec3(0.62, 0.4, 0.07), smoothstep(.55, .7, fbm(vW.xz / 140. + 4.))) * (0.7 + 0.6 * nS);
      c = mix(c, woods, far * smoothstep(.55, .3, slope) * (1. - smoothstep(850., 1050., vW.y)));
      c = mix(c, rock, smoothstep(.36, .55, slope + (nS - .5) * .2));
      c = mix(c, dirt * .8, smoothstep(${(WATER + 2.2).toFixed(1)}, ${(WATER + .2).toFixed(1)}, vW.y));                  // the pebbly shore
      float snow = smoothstep(980., 1250., vW.y + (nM - .5) * 260.) * smoothstep(.62, .35, slope);
      c = mix(c, vec3(1.0, 0.98, 1.02), snow);
      diffuseColor.rgb *= c;`);
  };

  const land = new THREE.Mesh(g, m); land.receiveShadow = true; land.castShadow = true; scene.add(land);
}
```

#### L248–309: the road

```js
/* ---------- the road: an old two-lane mountain road all the way round ---------- */
{
  const SX = [-5.4, -4.6, -4.05, -3.6, -2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7, 3.6, 4.05, 4.6, 5.4], pos = [], uv = [], idx = [], n = SX.length;
  for (let i = 0; i <= R.n; i++) {
    const q = i % R.n, x = R.X[q], z = R.Z[q], y = R.Y[q] + 0.05, rx = -R.TZ[q], rz = R.TX[q], dist = i === R.n ? R.LEN : R.S[q];
    for (const s of SX) {
      const a = Math.abs(s), camber = a <= 4.05 ? 0.08 * (1 - (a / 4.05) ** 2) : -0.05 - 0.06 * (a - 4.05), bump = (vnoise(s * 0.8 + 3, dist * 0.32) - 0.5) * 0.035 + (vnoise(s * 2.1, dist * 1.3) - 0.5) * 0.012;
      pos.push(x + rx * s, y + camber + bump, z + rz * s); uv.push(s, dist);
    }
    if (i) { const b = (i - 1) * n; for (let k = 0; k < n - 1; k++) idx.push(b + k, b + k + 1, b + k + n, b + k + 1, b + k + n + 1, b + k + n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0, normalMap: T.asphaltN, normalScale: new THREE.Vector2(0.9, 0.9) });
    m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tA: { value: T.asphalt }, tG: { value: T.gravel } });
    s.vertexShader = 'varying vec2 vR;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vR = uv;');
    s.fragmentShader = 'uniform sampler2D tA, tG; varying vec2 vR; float gRough;\n' + NOISE_GL + '\n' + s.fragmentShader
      .replace('#include <normal_fragment_maps>', `vec3 mapN = texture2D(normalMap, vR.yx / 3.5).xyz * 2. - 1.; mapN.xy *= normalScale; normal = normalize(tbn * mapN);`)
      .replace('#include <map_fragment>', `
      vec2 p = vR; float a = abs(p.x);
      float big = fbm(p * vec2(.09, .015)), wear = fbm(p * vec2(1.3, .35));
      vec3 asph = texture2D(tA, p.yx / 3.5).rgb * vec3(0.42, 0.41, 0.42) * (0.72 + 0.5 * big) * (0.88 + 0.24 * wear);
      gRough = .9;
      // square repair patches of newer, darker tarmac
      float seg = floor(p.y / 17.), hs = h21(vec2(seg, 3.1));
      if (hs > .5) { float x0 = mix(-3.7, .8, h21(vec2(seg, 7.))), w = 1.1 + 2.4 * h21(vec2(seg, 9.)), y0 = seg * 17. + 1. + 8. * h21(vec2(seg, 5.)), L = 1.5 + 6. * h21(vec2(seg, 11.));
        float inP = step(x0, p.x) * step(p.x, x0 + w) * step(y0, p.y) * step(p.y, y0 + L);
        asph = mix(asph, texture2D(tA, p.yx / 2.2 + 4.).rgb * vec3(.27, .27, .28), inP); gRough = mix(gRough, .78, inP); }
      // the wheel tracks in each lane, polished and darker
      float trk = smoothstep(.45, .1, abs(a - 1.0)) + smoothstep(.45, .1, abs(a - 2.8));
      asph *= 1. - .14 * trk; gRough -= .12 * trk;
      // cracks: thin dark wandering lines, crazed patches, and black sealed seams that shine a little
      float cr = (1. - smoothstep(.0, .02, abs(fbm(p * vec2(.8, .22) + 3.) - .5))) * smoothstep(.45, .6, fbm(p * .05 + 8.));
      float craze = (1. - smoothstep(.0, .025, abs(fbm(p * 2.4 + 9.) - .5))) * smoothstep(.62, .75, fbm(p * vec2(.18, .06) + 2.));
      float seam = (1. - smoothstep(.0, .045, abs(fbm(p * vec2(.3, .1) + 21.) - .5))) * smoothstep(.4, .55, fbm(p * .04 + 30.));
      asph *= 1. - .6 * max(cr, craze);
      asph = mix(asph, vec3(.025), seam * .9); gRough = mix(gRough, .42, seam);
      vec3 c = asph;
      // the paint: two yellow lines and white edges, a little wavy, worn thin in the wheel tracks and chipped
      float wob = (fbm(vec2(p.y * .04, 4.)) - .5) * .08, ay = abs(p.x + wob);
      float chip = step(.22, h21(floor(p * vec2(30., 14.)))) * smoothstep(.25, .55, fbm(p * vec2(4., .7) + 7.));
      float yel = smoothstep(.068, .048, abs(ay - .17)) * (.45 + .55 * chip);
      c = mix(c, vec3(0.86, 0.56, 0.07) * (0.75 + .3 * wear), yel);
      float ew = (fbm(vec2(p.y * .06, 9.)) - .5) * .12, wht = smoothstep(.08, .055, abs(a - 3.55 + ew)) * (.3 + .7 * chip) * smoothstep(.15, .45, fbm(p * vec2(.6, .08) + 12.));
      c = mix(c, vec3(0.86, 0.85, 0.8), wht);
      gRough = mix(gRough, .72, max(yel, wht));
      // the edge crumbles into dirt and gravel
      float edge = 3.92 + (fbm(vec2(p.y * .7, 1.)) - .5) * .5 + (h21(floor(p * 5.)) - .5) * .12;
      vec3 shoulder = mix(texture2D(tG, p / 2.).rgb * vec3(.78, .7, .6), vec3(.32, .24, .16), smoothstep(.4, .7, fbm(p * .7 + 5.)) * .6);
      c = mix(c, shoulder, smoothstep(edge - .04, edge + .06, a)); gRough = mix(gRough, .95, smoothstep(edge - .04, edge + .06, a));
      // leaves and needles blown across, thicker at the sides
      vec2 lp = p * vec2(3.2, 3.2), lc = floor(lp), lf = fract(lp) - .5 - (vec2(h21(lc + 1.), h21(lc + 2.)) - .5) * .5;
      float lr = length(lf * vec2(1., 1.6 + h21(lc + 4.))), dens = mix(.035, .35, smoothstep(2.4, 4.6, a)) * smoothstep(.3, .65, fbm(p * .3 + 40.));
      if (h21(lc) < dens && lr < .14) { float k = h21(lc + 9.); c = mix(c, k < .55 ? vec3(.62, .4, .08) : k < .8 ? vec3(.52, .22, .06) : vec3(.3, .22, .12), .9); gRough = .8; }
      diffuseColor.rgb *= c;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(gRough, .3, 1.);');
  };

  m.normalMap.wrapS = m.normalMap.wrapT = THREE.RepeatWrapping;
  const road = new THREE.Mesh(g, m); road.receiveShadow = true; scene.add(road);
}
const frameAt = s => { const p = R.at(s); return { p: new V3(p.x, p.y, p.z), r: new V3(-p.tz, 0, p.tx), t: new V3(p.tx, 0, p.tz) }; };
```

#### L310–339: the tunnel

```js
/* ---------- the tunnel: a concrete arch through a spur of rock, lit by orange lamps ---------- */
const TW = 5.2, TH = 3.8, lampSpots = [];
{
  const prof = [[-TW, -0.3]]; for (let a = 0; a <= 18; a++) { const t = Math.PI - a / 18 * Math.PI; prof.push([Math.cos(t) * TW, TH + Math.sin(t) * TW]); } prof.push([TW, -0.3]);
  const pos = [], uv = [], idx = [], np = prof.length; let ring = 0;
  for (let s = R.tun[0] - 1.2; s <= R.tun[1] + 1.2; s += 1, ring++) {
    const { p, r } = frameAt(s); let u = 0;
    prof.forEach(([px, py], k) => { if (k) u += Math.hypot(px - prof[k - 1][0], py - prof[k - 1][1]); pos.push(p.x + r.x * px, p.y + py, p.z + r.z * px); uv.push(u / 4, s / 4); });
    if (ring) { const b = (ring - 1) * np; for (let k = 0; k < np - 1; k++) idx.push(b + k, b + k + 1, b + k + np, b + k + 1, b + k + np + 1, b + k + np); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const conc = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xd8d0c2, roughness: 0.95, side: THREE.DoubleSide });
  const tube = new THREE.Mesh(g, conc); tube.castShadow = true; tube.receiveShadow = true; scene.add(tube);
  // the portals: a slab of concrete with the arch cut out, set into the rock at each end
  const sh = new THREE.Shape([new THREE.Vector2(-12, -0.3), new THREE.Vector2(12, -0.3), new THREE.Vector2(12, 12.5), new THREE.Vector2(-12, 12.5)]);
  const hp = new THREE.Path(); hp.moveTo(-TW, -0.2); hp.lineTo(-TW, TH); hp.absarc(0, TH, TW, Math.PI, 0, true); hp.lineTo(TW, -0.2); hp.lineTo(-TW, -0.2); sh.holes.push(hp);
  const pg = new THREE.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -1.1), pu = pg.attributes.uv;
  for (let i = 0; i < pu.count; i++) pu.setXY(i, pu.getX(i) / 7, pu.getY(i) / 7);
  const portalMat = new THREE.MeshStandardMaterial({ map: T.rock, color: 0x9a948a, roughness: 0.95 });
  for (const s of [R.tun[0], R.tun[1]]) { const { p, r, t } = frameAt(s), mesh = new THREE.Mesh(pg, portalMat);
    mesh.matrixAutoUpdate = false; mesh.matrix.makeBasis(r, new V3(0, 1, 0), t).setPosition(p.x, p.y, p.z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); }
  // the lamps along the crown of the arch
  const lamps = [];
  for (let s = R.tun[0] + 6; s < R.tun[1] - 3; s += 13) { const { p } = frameAt(s); lamps.push(new V3(p.x, p.y + TH + TW - 0.2, p.z)); lampSpots.push([s, new V3(p.x, p.y + TH + TW - 0.6, p.z)]); }
  const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, 0.8) }), lamps.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  lamps.forEach((l, i) => { const { t } = frameAt(lampSpots[i][0]); lm.setMatrixAt(i, m4.compose(l, q.setFromAxisAngle(new V3(0, 1, 0), Math.atan2(t.x, t.z)), new V3(1, 1, 1))); });
  scene.add(lm);
}
const tunLights = [0, 1].map(() => { const l = new THREE.PointLight(0xff9a4a, 0, 26, 2); scene.add(l); return l; });
```

#### L340–344: the lake

```js
/* ---------- the lake ---------- */
const waterN = loader.load('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/textures/waternormals.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
const water = new Water(new THREE.PlaneGeometry(14000, 14000), { textureWidth: 768, textureHeight: 768, waterNormals: waterN, sunDirection: new V3(0, 1, 0), sunColor: 0xffc890, waterColor: 0x14202a, distortionScale: 1.6, fog: false });
water.rotation.x = -Math.PI / 2; water.position.set(-1500, WATER, -1500); water.material.uniforms.size.value = 3.2; scene.add(water);
```

#### L345–369: a steel guardrail wherever the ground falls away, and all along the lake

```js
/* ---------- a steel guardrail wherever the ground falls away, and all along the lake ---------- */
{
  const steel = new THREE.MeshStandardMaterial({ color: 0xa8aaa9, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide });
  const rail = [], ridx = [], posts = [];
  for (const sd of [-1, 1]) {
    let run = [];
    const flush = () => { if (run.length > 6) { const b0 = rail.length / 3;
        run.forEach(([x, y, z], j) => { for (const hh of [0.55, 0.85]) rail.push(x, y + hh, z); if (j) { const b = b0 + (j - 1) * 2; ridx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }); }
      run = []; };
    for (let s = 0; s < R.LEN; s += 2) {
      const { p, r } = frameAt(s), inT = s > R.tun[0] - 8 && s < R.tun[1] + 8, lay = sd > 0 && (Math.abs(s - R.view) < 70 || Math.abs(s - LAYBY) < 28), jetty = sd < 0 && Math.abs(s - 60) < 14;
      const drop = p.y - H(p.x + r.x * sd * 9, p.z + r.z * sd * 9), shore = sd < 0 && s < R.shoreEnd;
      if (!inT && !lay && !jetty && (drop > 1.8 || shore)) { const x = p.x + r.x * sd * 5, z = p.z + r.z * sd * 5; run.push([x, p.y, z]); if ((s / 2) % 2 === 0) posts.push([x, p.y, z, Math.atan2(r.x, r.z)]); }
      else flush();
    }
    flush();
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rail, 3)); rg.setIndex(ridx); rg.computeVertexNormals();
  const rm = new THREE.Mesh(rg, steel); rm.castShadow = true; rm.receiveShadow = true; scene.add(rm);
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.95, 0.12).translate(0, 0.47, 0), new THREE.MeshStandardMaterial({ color: 0x7d7a74, metalness: 0.5, roughness: 0.6 }), posts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  posts.forEach(([x, y, z, a], i) => pm.setMatrixAt(i, m4.compose(new V3(x, y - 0.1, z), q.setFromAxisAngle(new V3(0, 1, 0), a), new V3(1, 1, 1))));
  pm.castShadow = true; scene.add(pm);
}
```

#### L370–406: the boathouse by the start, and the viewpoint at the top

```js
/* ---------- the boathouse by the start, and the viewpoint at the top ---------- */
const windowMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, emissive: new THREE.Color(1.0, 0.62, 0.3), emissiveIntensity: 0 });
{
  const wood = (c) => new THREE.MeshStandardMaterial({ map: T.bark, color: c, roughness: 0.9 });
  const box = (grp, w, h, d, x, y, z, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; grp.add(b); return b; };
  // a red-brown wooden boathouse on stilts over the water, a pitched roof, a lit window, and a jetty to the bank
  const { p, r, t } = frameAt(60), bh = new THREE.Group(), red = wood(0x8a3a26), dark = wood(0x3a2a20), plank = wood(0x9a8068);
  const c = p.clone().addScaledVector(r, -21); bh.position.set(c.x, WATER, c.z); bh.rotation.y = Math.atan2(r.x, r.z); scene.add(bh);
  box(bh, 7.5, 0.3, 11, 0, 1.0, 0, plank);
  for (const sx of [-3.4, 3.4]) for (const sz of [-5, 0, 5]) box(bh, 0.3, 3, 0.3, sx, -0.4, sz, dark);
  box(bh, 7, 3.4, 10, 0, 2.85, 0, red);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 10.8, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 0.55, 1), dark); roof.position.set(0, 5.6, 0); roof.castShadow = true; bh.add(roof);
  for (const sz of [-2.5, 2.5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0), windowMat); w.position.set(3.52, 3.1, sz); w.rotation.y = Math.PI / 2; bh.add(w); }
  const w2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0), windowMat); w2.position.set(-3.52, 3.1, 0); w2.rotation.y = -Math.PI / 2; bh.add(w2);
  box(bh, 1.6, 0.2, 10, 0, 1.0, 10, plank);                                                        // the jetty back to the bank
  for (const sz of [7, 11, 14.5]) for (const sx of [-0.7, 0.7]) box(bh, 0.2, 3, 0.2, sx, -0.4, sz, dark);
  // the viewpoint: a gravel lay-by, a low stone wall, a bench looking out over the lake, and a sign
  const gravel = new THREE.MeshStandardMaterial({ map: T.gravel, color: 0xb8a890, roughness: 1 });
  const gp = [], gu = [], gi = []; let j = 0;
  for (let s = LAYBY - 30; s <= LAYBY + 30; s += 2, j++) { const f = frameAt(s), w = 7 * sstep(26, 12, Math.abs(s - LAYBY)) + 0.4;
    for (const d of [5.2, 5.4 + w]) { gp.push(f.p.x + f.r.x * d, f.p.y + 0.04, f.p.z + f.r.z * d); gu.push(d / 3, s / 3); }
    if (j) { const b = (j - 1) * 2; gi.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gg.setIndex(gi); gg.computeVertexNormals();
  const lay = new THREE.Mesh(gg, gravel); lay.material.side = THREE.DoubleSide; lay.receiveShadow = true; scene.add(lay);
  const stone = new THREE.MeshStandardMaterial({ map: T.rock, color: 0xa09484, roughness: 1 });
  for (let s = LAYBY - 11; s <= LAYBY + 11; s += 1.6) { const f = frameAt(s); const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6 + rnd() * 0.15, 0.6), stone);
    b.position.copy(f.p).addScaledVector(f.r, 12.8).add(new V3(0, 0.25, 0)); b.rotation.y = Math.atan2(f.t.x, f.t.z) + Math.PI / 2 + (rnd() - 0.5) * 0.06; b.castShadow = b.receiveShadow = true; scene.add(b); }
  const f = frameAt(LAYBY), bench = new THREE.Group(); bench.position.copy(f.p).addScaledVector(f.r, 11.2); bench.rotation.y = Math.atan2(f.r.x, f.r.z); scene.add(bench);
  box(bench, 1.9, 0.07, 0.45, 0, 0.46, 0, plank); box(bench, 1.9, 0.4, 0.06, 0, 0.78, -0.24, plank);
  for (const sx of [-0.8, 0.8]) box(bench, 0.08, 0.46, 0.4, sx, 0.23, 0, dark);
  const [sc, sg] = canvas2d(512, 160); sg.fillStyle = '#4a3220'; sg.fillRect(0, 0, 512, 160); sg.strokeStyle = '#d9c9a8'; sg.lineWidth = 6; sg.strokeRect(10, 10, 492, 140);
  sg.fillStyle = '#efe2c4'; sg.font = '600 58px Georgia, serif'; sg.textAlign = 'center'; sg.fillText('LAKESIDE PASS', 256, 96); sg.font = '500 26px Georgia, serif'; sg.fillText('summit', 256, 134);
  const sign = new THREE.Group(); const fs = frameAt(R.view - 10); sign.position.copy(fs.p).addScaledVector(fs.r, -7.4); sign.rotation.y = Math.atan2(-fs.t.x, -fs.t.z) + 0.5; scene.add(sign);
  for (const sx of [-0.85, 0.85]) box(sign, 0.12, 2.6, 0.12, sx, 1.3, 0, dark);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.66), new THREE.MeshStandardMaterial({ map: ctex(sc), roughness: 0.8 })); board.position.set(0, 2.15, 0.07); sign.add(board);
}
```

#### L407–544: trees

```js
/* ---------- trees: tall pines with bare lower trunks, and golden aspens ---------- */
const sunV = { value: new V3() }, sunAmt = { value: 1 };                       // the sun's direction as the camera sees it, for light through leaves
const leafy = (map, glow) => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.uSunV = sunV; s.uniforms.uSunAmt = sunAmt; s.uniforms.uGlow = { value: glow };
    s.fragmentShader = 'uniform vec3 uSunV; uniform float uGlow, uSunAmt;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 fw = fwidth(vMapUv) * 512.; diffuseColor.a = clamp(diffuseColor.a * (1. + .6 * max(0., log2(max(fw.x, fw.y)))), 0., 1.); }      // far off, fine needles and leaves stay solid instead of fading away`).replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.6, 1.0, 0.55) * uGlow * uSunAmt * pow(max(dot(normalize(-vViewPosition), uSunV), 0.), 5.);`); };
  return m; };
// Pine sprays: a twig with tufts of needles along it, ragged at the tips, on a transparent card twice as wide as it is tall
const [pc, pg] = canvas2d(512, 256);
{ // one full spray: a twig along the middle, side shoots, and dense bunches of long needles, thinning to ragged tips
  const shoot = (x, y, a, L, w) => { const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L;
    pg.strokeStyle = 'rgb(54,40,28)'; pg.lineWidth = w; pg.beginPath(); pg.moveTo(x, y); pg.lineTo(x2, y2); pg.stroke();
    for (let t = 0.05; t < 1; t += 0.03) { const cx = x + (x2 - x) * t, cy = y + (y2 - y) * t, n = 14 + rnd() * 10 | 0;
      for (let i = 0; i < n; i++) { const b = a + (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 1.1), Ln = (16 + rnd() * 26) * (1 - 0.35 * t), g = 40 + rnd() * 52 | 0;
        pg.strokeStyle = `rgb(${g * 0.4 | 0},${g},${g * 0.52 | 0})`; pg.lineWidth = 1.1 + rnd() * 0.8; pg.beginPath(); pg.moveTo(cx, cy); pg.lineTo(cx + Math.cos(b) * Ln, cy + Math.sin(b) * Ln); pg.stroke(); } } };
  shoot(16, 128, 0, 470, 4);
  for (let k = 0; k < 9; k++) { const x = 70 + k * 45 + rnd() * 20, side = k % 2 ? -1 : 1; shoot(x, 128, side * (0.5 + rnd() * 0.35), 70 + rnd() * 50 * (1 - k / 12), 2); }
}
// Aspen sprays: thin grey twigs with clusters of small round leaves, gold, amber and a few still green, with gaps between
const [ac, ag] = canvas2d(256, 256);
const twig = (x, y, a, len, w, d) => { if (len < 12 || d > 5) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
  ag.strokeStyle = 'rgb(120,112,100)'; ag.lineWidth = w; ag.beginPath(); ag.moveTo(x, y); ag.lineTo(x2, y2); ag.stroke();
  for (let i = 0; i < 4; i++) { const t = 0.4 + rnd() * 0.6, lx = x + (x2 - x) * t, ly = y + (y2 - y) * t;
    for (let k = 0; k < 3; k++) { const r = 4 + rnd() * 3.5, ox = (rnd() - 0.5) * 16, oy = (rnd() - 0.5) * 16, pick = rnd();
      ag.fillStyle = pick < 0.1 ? `hsl(${70 + rnd() * 25},55%,${38 + rnd() * 12}%)` : pick < 0.3 ? `hsl(${28 + rnd() * 8},85%,${44 + rnd() * 10}%)` : `hsl(${44 + rnd() * 9},${85 + rnd() * 10}%,${46 + rnd() * 16}%)`;
      ag.beginPath(); ag.ellipse(lx + ox, ly + oy, r, r * 0.9, rnd() * 3, 0, 6.29); ag.fill();
      ag.strokeStyle = 'rgba(80,60,20,.35)'; ag.lineWidth = 0.6; ag.stroke(); } }
  twig(x2, y2, a - 0.35 - rnd() * 0.4, len * (0.6 + rnd() * 0.25), w * 0.7, d + 1); twig(x2, y2, a + 0.35 + rnd() * 0.4, len * (0.6 + rnd() * 0.25), w * 0.7, d + 1); };
twig(128, 250, -Math.PI / 2 + (rnd() - 0.5) * 0.3, 70, 3, 0);
// Aspen bark: pale, with dark eyes where branches fell, and darker towards the ground
const [bc, bg] = canvas2d(128, 512); const grd = bg.createLinearGradient(0, 0, 0, 512); grd.addColorStop(0, '#ddd8cb'); grd.addColorStop(0.8, '#cfc8b6'); grd.addColorStop(1, '#6d665c'); bg.fillStyle = grd; bg.fillRect(0, 0, 128, 512);
for (let i = 0; i < 70; i++) { bg.fillStyle = `rgba(36,30,26,${0.45 + rnd() * 0.5})`; const x = rnd() * 128, y = rnd() * 480, w = 4 + rnd() * 12; bg.beginPath(); bg.moveTo(x - w, y); bg.quadraticCurveTo(x, y - w * 0.5, x + w, y); bg.quadraticCurveTo(x, y + w * 0.6, x - w, y); bg.fill(); }
for (let i = 0; i < 400; i++) { bg.fillStyle = `rgba(110,100,88,${rnd() * 0.25})`; bg.fillRect(rnd() * 128, rnd() * 512, 2 + rnd() * 26, 1 + rnd() * 1.5); }
const needleMat = leafy(ctex(pc), 0.7), aspenMat = leafy(ctex(ac), 1.05);
const pineBark = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xc2805a, roughness: 1, vertexColors: true }), aspenBark = new THREE.MeshStandardMaterial({ map: ctex(bc), roughness: 0.9, vertexColors: true });
T.bark.repeat.set(1, 4);

function cards(list) {                                  // a list of [centre, across, up, w, h, normal, shade, v0, v1] quads into one geometry
  const P = [], U = [], N = [], C = [], I = [];
  for (const [c, a, b, w, h, n, sh = 1, v0 = 0, v1 = 1] of list) { const k = P.length / 3;
    for (const [s, t] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { P.push(c.x + a.x * s * w + b.x * t * h, c.y + a.y * s * w + b.y * t * h, c.z + a.z * s * w + b.z * t * h); U.push(s + 0.5, v0 + (v1 - v0) * t); N.push(n.x, n.y, n.z); C.push(sh, sh, sh); }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const shadeAll = (g, v) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
// a woody limb from a to b as a thin tapered tube
const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, 5, 1, true).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return shadeAll(g, 0.8); };
function pine(h) {                                      // a tall pine: a bare trunk with a slight kink, and a ragged crown of drooping limbs in its top part
  const list = [], woods = [], base = h * (0.42 + rnd() * 0.14), lean = new V3((rnd() - 0.5) * 0.04, 1, (rnd() - 0.5) * 0.04).normalize();
  const trunkAt = y => new V3(lean.x * y + Math.sin(y * 0.35) * 0.08, y, lean.z * y);
  const tg = new THREE.CylinderGeometry(h * 0.005, h * 0.018, h, 8, 6).translate(0, h / 2, 0), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), o = trunkAt(y); tp.setXYZ(i, tp.getX(i) + o.x, y, tp.getZ(i) + o.z); }
  woods.push(shadeAll(tg, 1));
  const nb = 26 + (rnd() * 10 | 0);
  for (let k = 0; k < nb; k++) {
    const t = Math.pow(rnd(), 0.8), y = mix(base, h * 0.97, t), L = (h * 0.2 * Math.pow(1 - t, 0.75) + 0.6) * (0.55 + rnd() * 0.75);
    if (rnd() < 0.12 && t < 0.4) continue;                               // gaps where lower limbs have died back
    const az = rnd() * 6.283, pitch = mix(-0.35, 0.45, t) + (rnd() - 0.5) * 0.3, dir = new V3(Math.cos(az) * Math.cos(pitch), Math.sin(pitch), Math.sin(az) * Math.cos(pitch));
    const a = trunkAt(y), b = a.clone().addScaledVector(dir, L); b.y -= L * 0.12;          // a limb, sagging a little at the end
    woods.push(limb(a, b, h * 0.0035 * (1 - t * 0.6) + 0.02, 0.012));
    const side = new V3(-dir.z, 0, dir.x).normalize(), out = new V3(dir.x, 0, dir.z).normalize(), sh = 0.55 + 0.45 * t;
    for (let f = 0; f < 4; f++) {                                       // sprays along the outer part of the limb: one lying flat, one turned up on its side
      const u = 0.25 + f * 0.2 + rnd() * 0.08, c = a.clone().lerp(b, u), w = L * (0.5 + rnd() * 0.25), hh = w * 0.55;
      const flat = side.clone().lerp(new V3(0, -0.3, 0), 0.25).normalize(), tilt = new V3(0, 1, 0).lerp(side, 0.35).normalize();
      list.push([c.clone().addScaledVector(flat, -hh / 2), out, flat, w, hh, new V3(out.x * 0.5, 1, out.z * 0.5).normalize(), sh]);
      list.push([c.clone().addScaledVector(tilt, -hh / 2), out, tilt, w * 0.9, hh * 0.9, new V3(out.x, 0.6, out.z).normalize(), sh * 0.9]);
    }
  }
  const top = trunkAt(h);                                                // a spiky leader at the very top
  for (const r of [0, 1.57]) list.push([top.clone().add(new V3(0, -1.8, 0)), new V3(0, 1, 0), new V3(Math.cos(r), 0, Math.sin(r)), 2.2, 1.0, new V3(0, 1, 0), 1]);
  return [cards(list), mergeGeometries(woods)];
}
function aspen(h) {                                     // an aspen: a slim pale trunk, a few upswept limbs, and loose clumps of gold at their ends
  const list = [], woods = [], lean = (rnd() - 0.5) * 0.06;
  const tg = new THREE.CylinderGeometry(h * 0.006, h * 0.013, h * 0.92, 7, 4).translate(0, h * 0.46, 0), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + lean * tp.getY(i));
  woods.push(shadeAll(tg, 1));
  const clumps = [], nl = 6 + (rnd() * 4 | 0);
  for (let k = 0; k < nl; k++) {
    const t = k / nl, y = h * mix(0.45, 0.82, t) + (rnd() - 0.5) * h * 0.05, az = rnd() * 6.283, up = 0.75 + rnd() * 0.5, L = h * (0.16 + rnd() * 0.12) * (1 - t * 0.45);
    const a = new V3(lean * y, y, 0), dir = new V3(Math.cos(az) * Math.cos(up), Math.sin(up), Math.sin(az) * Math.cos(up)), b = a.clone().addScaledVector(dir, L);
    woods.push(limb(a, b, h * 0.004, h * 0.0015)); clumps.push([b, h * (0.07 + rnd() * 0.05)]);
  }
  clumps.push([new V3(lean * h * 0.95, h * 0.95, 0), h * 0.08]);
  const cx = lean * h * 0.7, cy = h * 0.7;
  for (const [c, r] of clumps) {
    const n = 20 + (rnd() * 10 | 0);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), rr = Math.cbrt(rnd());
      const p = c.clone().add(new V3(Math.cos(a) * s * r * rr, u * r * 0.8 * rr, Math.sin(a) * s * r * rr));
      const n2 = new V3(p.x - cx, (p.y - cy) * 0.6 + h * 0.05, p.z).normalize(), ax = new V3(rnd() - 0.5, (rnd() - 0.5) * 0.4, rnd() - 0.5).normalize();
      const upv = new V3(0, 1, 0).cross(ax).normalize().lerp(new V3(0, 1, 0), 0.6).normalize(), w = r * (0.75 + rnd() * 0.5);
      const shade = 0.5 + 0.5 * Math.min(1, new V3(p.x - cx, 0, p.z).length() / (h * 0.22)) * (0.6 + 0.4 * Math.min(1, (p.y - h * 0.4) / (h * 0.5)));
      list.push([p.clone().addScaledVector(upv, -w / 2), ax, upv, w, w, n2, shade]);
    }
  }
  return [cards(list), mergeGeometries(woods)];
}

const plant = (kind, spots, mats, variants) => {
  const geos = []; for (let v = 0; v < variants; v++) geos.push(kind(kind === pine ? 24 : 14));
  geos.forEach(([fg, tg], v) => {
    const set = spots.filter((_, i) => i % variants === v), f = new THREE.InstancedMesh(fg, mats[0], set.length), t = new THREE.InstancedMesh(tg, mats[1], set.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    set.forEach(([x, y, z, s], i) => { m4.compose(new V3(x, y - 0.3, z), q.setFromAxisAngle(new V3(0, 1, 0), rnd() * 6.283), new V3(s, s * (0.9 + rnd() * 0.25), s));
      f.setMatrixAt(i, m4); t.setMatrixAt(i, m4); const v2 = 0.8 + rnd() * 0.35; f.setColorAt(i, col.setRGB(v2, v2 * (0.92 + rnd() * 0.12), v2 * 0.95)); });
    for (const mm of [f, t]) { mm.castShadow = true; mm.receiveShadow = true; mm.frustumCulled = false; scene.add(mm); }
  });
};

{
  const pines = [], aspens = [], info = {};
  const vf = frameAt(R.view), VP = vf.p.clone().addScaledVector(vf.r, 16);
  const blocksView = (x, z) => { const dx = x - VP.x, dz = z - VP.z; return dx < -6 && dx > -520 && Math.abs(dz) < 0.5 * -dx + 30; };
  for (let s = 0; s < R.shoreEnd && pines.length + aspens.length < 420; s += 1) {     // the lake bank: a few tall trees between the rail and the water, the sun behind them
    if (rnd() > 0.2 || Math.abs(s - 60) < 18) continue;
    const { p, r } = frameAt(s), d = -(6.4 + rnd() * 9), x = p.x + r.x * d, z = p.z + r.z * d, y = H(x, z);
    if (y > WATER + 0.6) (rnd() < 0.65 ? pines : aspens).push([x, y, z, 0.75 + rnd() * 0.5]);
  }
  for (let n = 0; n < 400000 && pines.length + aspens.length < 9500; n++) {      // the hillsides round the loop: woods along the road; further off the hillsides are painted as woods
    const x = -60 + rnd() * 1250, z = -2150 + rnd() * 2750; if (AV.dist(x, z) > 190) continue; const y = H(x, z, info);
    if (y < WATER + 0.8 || info.d < 8.5 || (info.i >= 0 && inTunnel(info.i) && info.d < 16) || blocksView(x, z)) continue;
    if (info.i >= 0 && Math.abs(R.S[info.i] - LAYBY) < 30 && info.side > 0 && info.d < 18) continue;          // keep the lay-by open
    const dens = 0.2 + 0.7 * sstep(14, 70, info.d), grove = fbm(x / 60 + 9, z / 60 + 2, 3);
    if (rnd() > dens || y > 700) continue;
    const s2 = (0.65 + rnd() * 0.6) * (info.d < 40 ? 1.1 : 1);
    if (grove > 0.56) aspens.push([x, y, z, s2]); else pines.push([x, y, z, s2]);
  }
  for (let n = 0; n < 30000; n++) {                    // the far shore
    const z = 600 - rnd() * 3400, x = -1300 - rnd() * 700, y = H(x, z);
    if (y < WATER + 2 || y > 600 || rnd() > 0.35) continue;
    (fbm(x / 90, z / 90, 3) > 0.58 ? aspens : pines).push([x, y, z, 0.8 + rnd() * 0.5]);
  }
  plant(pine, pines, [needleMat, pineBark], 3); plant(aspen, aspens, [aspenMat, aspenBark], 3);
}
```

#### L545–590: the verges

```js
/* ---------- the verges: dry gold grass, red and orange bushes, and rocks ---------- */
{
  const [gc, gg] = canvas2d(128, 128);
  // a clump of grass: thin tapered blades fanning out from a narrow base, the tallest ones bending over, darker low down
  for (let i = 0; i < 46; i++) {
    const bx = 64 + (rnd() - 0.5) * 18, a = (rnd() - 0.5) * 1.25, L = 40 + rnd() * 80, tx = bx + Math.sin(a) * L, ty = 128 - Math.cos(a) * L * (0.8 + rnd() * 0.2), bend = (rnd() - 0.5) * 30 + Math.sign(a) * L * 0.18, w = 1.3 + rnd() * 1.6;
    const pick = rnd(), b = 0.75 + rnd() * 0.4, col = pick < 0.2 ? [118, 112, 62] : pick < 0.45 ? [196, 150, 78] : [214, 172, 96];
    const gr = gg.createLinearGradient(0, 128, 0, ty); gr.addColorStop(0, `rgb(${col[0] * b * 0.45 | 0},${col[1] * b * 0.45 | 0},${col[2] * b * 0.4 | 0})`); gr.addColorStop(0.5, `rgb(${col[0] * b | 0},${col[1] * b | 0},${col[2] * b | 0})`); gr.addColorStop(1, `rgb(${Math.min(255, col[0] * b * 1.1) | 0},${Math.min(255, col[1] * b * 1.1) | 0},${col[2] * b | 0})`);
    gg.fillStyle = gr; gg.beginPath(); gg.moveTo(bx - w, 128); gg.quadraticCurveTo((bx + tx) / 2 + bend - w * 0.5, (128 + ty) / 2, tx, ty); gg.quadraticCurveTo((bx + tx) / 2 + bend + w * 0.5, (128 + ty) / 2, bx + w, 128); gg.fill();
  }
  const [rc, rg] = canvas2d(128, 128);
  for (let i = 0; i < 380; i++) { const x = 64 + (rnd() - 0.5) * 120 * Math.sqrt(rnd()), y = 70 + (rnd() - 0.5) * 100 * Math.sqrt(rnd()); if ((x - 64) ** 2 / 3600 + (y - 72) ** 2 / 2600 > 1) continue;
    rg.fillStyle = `hsl(${4 + rnd() * 26},${70 + rnd() * 20}%,${28 + rnd() * 22}%)`; rg.beginPath(); rg.ellipse(x, y, 3 + rnd() * 3, 2 + rnd() * 2, rnd() * 3, 0, 6.29); rg.fill(); }

  const spot = (near, far) => { for (let k = 0; k < 20; k++) { const s = rnd() * R.LEN; if (s > R.tun[0] - 3 && s < R.tun[1] + 3) continue;
      const { p, r } = frameAt(s), d = (rnd() < 0.5 ? -1 : 1) * (near + rnd() * (far - near)), x = p.x + r.x * d, z = p.z + r.z * d;
      if (d > 0 && Math.abs(s - LAYBY) < 26 && d < 13.5) continue;
      return [x, z]; } return null; };
  const tuft = (map, glow, count, near, far, size) => {
    const g = cards([0, 1.05, 2.1].map(r => [new V3(0, -0.06, 0), new V3(Math.cos(r), 0, Math.sin(r)), new V3(0, 1, 0), 1, 1, new V3(0, 1, 0)]));
    const im = new THREE.InstancedMesh(g, leafy(ctex(map), glow), count), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
    for (let k = 0; k < count * 3 && n < count; k++) { const sp = spot(near, far); if (!sp) continue; const [x, z] = sp, y = H(x, z);
      if (y < WATER + 0.4) continue;
      if (Math.hypot(H(x + 0.8, z) - H(x - 0.8, z), H(x, z + 0.8) - H(x, z - 0.8)) / 1.6 > 0.55) continue;     // nothing grows on bare rock
      const s = size * (0.6 + rnd() * 0.8);
      im.setMatrixAt(n++, m4.compose(new V3(x, y - 0.05, z), q.setFromAxisAngle(new V3(0, 1, 0), rnd() * 6.28), new V3(s, s * (0.7 + rnd() * 0.5), s))); }
    im.count = n; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  };
  tuft(gc, 1.4, 34000, 5.4, 22, 0.75);                 // gold grass both sides
  tuft(gc, 1.4, 24000, 4.6, 7.8, 0.95);               // a strip of long grass along the edges
  tuft(rc, 1.6, 2600, 5.8, 8.5, 1.0);                 // a few red bushes in the ditches
  tuft(rc, 1.6, 7000, 8, 60, 1.3);                     // red and orange shrubs on the hillsides
  const rockG = new THREE.IcosahedronGeometry(1, 2), rp = rockG.attributes.position;
  for (let i = 0; i < rp.count; i++) { const v = new V3().fromBufferAttribute(rp, i), k = 0.75 + 0.5 * vnoise(v.x * 2 + 5, v.z * 2 + v.y * 3); rp.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k); }
  rockG.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(rockG, new THREE.MeshStandardMaterial({ map: T.rock, color: 0xb59c88, roughness: 0.95 }), 600), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
  for (let k = 0; k < 4000 && n < 600; k++) { const sp = spot(7, 36); if (!sp) continue; const [x, z] = sp, y = H(x, z), s = 0.4 + Math.pow(rnd(), 2) * 2.6;
    if (y < WATER) continue;
    rocks.setMatrixAt(n++, m4.compose(new V3(x, y - s * 0.25, z), q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new V3(s, s, s))); }
  rocks.count = n; rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
}

// a front light on the bars, for when it gets dark
const lamp = new THREE.SpotLight(0xfff1dc, 0, 90, 0.42, 0.55, 1.6); lamp.position.set(0, -0.5, -0.4); camera.add(lamp);
const lampAim = new THREE.Object3D(); lampAim.position.set(0, -2.2, -14); camera.add(lampAim); lamp.target = lampAim;
```

#### L591–648: the film look

```js
/* ---------- the film look: haze and rays, glow, the anamorphic streak, and the lens ---------- */
const composer = new EffectComposer(renderer);
for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight); rt.depthTexture.type = THREE.UnsignedIntType; }
composer.addPass(new RenderPass(scene, camera));
const atmos = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uSun: { value: SUN }, uSunUV: { value: new THREE.Vector2() }, uSunOn: { value: 1 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uRays: { value: 1 }, uHaze: { value: new V3(0.62, 0.46, 0.42) }, uHazeSun: { value: new V3(1.9, 1.05, 0.48) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `#include <packing>
    uniform sampler2D tDiffuse, tDepth; uniform mat4 uInvProj, uCamWorld; uniform vec3 uSun; uniform vec2 uSunUV; uniform float uSunOn, uNear, uFar, uRays; uniform vec3 uHaze, uHazeSun; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); float dp = texture2D(tDepth, vUv).x;
      vec4 v = uInvProj * vec4(vUv * 2. - 1., 1., 1.); vec3 dv = v.xyz / v.w, dw = normalize(mat3(uCamWorld) * dv);
      float s = max(dot(dw, uSun), 0.);
      if (dp < 1.) {                                                    // warm haze that thickens with distance and glows towards the sun
        float z = -perspectiveDepthToViewZ(dp, uNear, uFar), dist = z * length(dv) / max(-dv.z, 1e-4);
        float amt = (1. - exp(-dist * 0.00032)) * (0.5 + 0.5 * exp(-max(dw.y, 0.) * 6.));
        vec3 hz = mix(uHaze, uHazeSun, pow(s, 8.));
        c.rgb = mix(c.rgb, hz, clamp(amt, 0., .92));
        c.rgb += vec3(1.2, 0.62, 0.25) * pow(s, 20.) * min(dist / 120., 1.) * .3;     // the air between you and the sun is lit
      }
      // rays: walk towards the sun on screen, counting the open sky along the way, so light falls between the trunks
      vec2 dlt = (vUv - uSunUV) / 56. * .85; vec2 p = vUv; float acc = 0., wt = 1.;
      for (int i = 0; i < 56; i++) { p -= dlt; float sk = step(.99999, texture2D(tDepth, p).x); vec3 sc = texture2D(tDiffuse, p).rgb; acc += sk * wt * smoothstep(1.2, 4., dot(sc, vec3(.3, .55, .15))); wt *= .965; }
      c.rgb += vec3(1.0, 0.6, 0.3) * acc / 56. * 1.1 * uSunOn * uRays * smoothstep(0., .25, s + .1);
      gl_FragColor = c;
    }`
});
composer.addPass(atmos);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.65, 2.2); composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) }, uOn: { value: 1 }, uTime: { value: 0 }, uSpeed: { value: 0 }, uSunUV: { value: new THREE.Vector2() }, uSunOn: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes, uSunUV; uniform float uOn, uTime, uSpeed, uSunOn; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv, cc = uv - .5;
      // speed: the edges of the picture smear outwards a little, as the eye does on a fast descent
      // (a very slight smear at the very edges, and a hint of colour fringing in the corners, both taken from the same samples so they agree)
      vec3 c = vec3(0.); float k = uSpeed * .00035 * smoothstep(.3, .8, length(cc * vec2(1.6, 1.))), ab = uOn > .5 ? dot(cc, cc) * .0025 : 0.;
      for (int i = 0; i < 6; i++) { vec2 q = uv - cc * k * float(i); c += vec3(texture2D(tDiffuse, q - cc * ab).r, texture2D(tDiffuse, q).g, texture2D(tDiffuse, q + cc * ab).b); } c /= 6.;
      if (uOn > .5) {
        // the anamorphic streak: everything very bright is smeared flat across the frame, in blue
        vec3 st = vec3(0.); float jt = h(uv * uRes + fract(uTime)); for (int i = -48; i <= 48; i++) { float o = (float(i) + jt - .5) / 48.; vec3 sm = texture2D(tDiffuse, vec2(uv.x + o * .62, uv.y)).rgb + texture2D(tDiffuse, vec2(uv.x + o * .62, uv.y + 1.5 / uRes.y)).rgb; st += max(sm * .5 - 3.2, 0.) * exp(-abs(o) * 3.2); }
        c += st / 48. * vec3(0.35, 0.55, 1.25) * .55 * uSunOn * smoothstep(.07, .0, abs(uv.y - uSunUV.y));
        // a few soft ghosts of the sun, mirrored through the middle
        vec2 g = 1. - uSunUV; for (int i = 1; i <= 3; i++) { vec2 gp = mix(uSunUV, g, float(i) * .33); float r = length((uv - gp) * vec2(uRes.x / uRes.y, 1.)); c += vec3(0.5, 0.65, 1.) * .04 * smoothstep(.06 + .02 * float(i), .0, r) * uSunOn; }
        c *= 1. - .55 * smoothstep(.45, 1.05, length(cc * vec2(1.25, 1.)));                         // vignette
        c += (h(uv * uRes + uTime * 61.) - .5) * .025;                                               // grain
      }
      gl_FragColor = vec4(c, 1.);
    }`
});
composer.addPass(lens);
composer.addPass(new OutputPass());
```

#### L649–688: each frame, called by the game after it has placed the camera

```js
/* ---------- each frame, called by the game after it has placed the camera ---------- */
const sunScr = new V3();
const tunS = (R.tun[0] + R.tun[1]) / 2;
function step(dt, et, speed) {
  water.material.uniforms.time.value += dt * 0.35; skyU.uTime.value += dt;
  const ev = eve(et), e = ev.elev * Math.PI / 180, sunUp = sstep(-1.5, 1.5, ev.elev);
  SUN.set(SUN_AZ.x * Math.cos(e), Math.sin(e), SUN_AZ.z * Math.cos(e));
  sun.color.setRGB(...ev.sun); sun.intensity = ev.power; sun.castShadow = ev.power > 0.05;
  hemi.color.setRGB(...ev.hs); hemi.groundColor.setRGB(...ev.hg); hemi.intensity = ev.hp;
  skyU.uTop.value.set(...ev.top); skyU.uMid.value.set(...ev.mid); skyU.uHor.value.set(...ev.hor); skyU.uSunCol.value.set(...ev.sun); skyU.uSunUp.value = sunUp; skyU.uNight.value = ev.night;
  atmos.uniforms.uHaze.value.set(...ev.haze); atmos.uniforms.uHazeSun.value.set(...ev.hazeSun);
  water.material.uniforms.sunDirection.value.copy(SUN); water.material.uniforms.sunColor.value.setRGB(...ev.sun).multiplyScalar(0.2 + 0.8 * sunUp);
  renderer.toneMappingExposure = mix(0.82, 1.15, ev.night);
  lamp.intensity = 190 * sstep(1.3, 2.3, et); windowMat.emissiveIntensity = 3 * sstep(1.0, 2.0, et);
  camera.updateMatrixWorld();
  sun.position.copy(camera.position).addScaledVector(SUN, 300); sun.target.position.copy(camera.position).add(new V3(0, 0, -30)); sun.target.updateMatrixWorld();
  sunV.value.copy(SUN).transformDirection(camera.matrixWorldInverse); sunAmt.value = sunUp * Math.min(1, ev.power / 3);
  // the tunnel lamps light the road as you pass under them
  const nr = Math.abs(camera.position.x - TUN_MID.x) + Math.abs(camera.position.z - TUN_MID.z) < 160 ? R.nearest(camera.position.x, camera.position.z) : null, s = nr ? R.S[nr.i] : -1e9;
  if (s > R.tun[0] - 25 && s < R.tun[1] + 25) { let k = lampSpots.findIndex(([ls]) => ls > s); if (k < 0) k = lampSpots.length; let li = 0;
    for (const j of [k - 1, k]) { const l = tunLights[li++]; if (lampSpots[j]) { l.position.copy(lampSpots[j][1]); l.intensity = 140; } else l.intensity = 0; } }
  else for (const l of tunLights) l.intensity = 0;
  sunScr.copy(camera.position).addScaledVector(SUN, 5000).project(camera);
  const onScr = (sunScr.z < 1 ? sstep(1.4, 0.9, Math.max(Math.abs(sunScr.x), Math.abs(sunScr.y))) : 0) * sunUp;
  atmos.uniforms.uSunUV.value.set(sunScr.x * 0.5 + 0.5, sunScr.y * 0.5 + 0.5); lens.uniforms.uSunUV.value.copy(atmos.uniforms.uSunUV.value);
  atmos.uniforms.uSunOn.value = lens.uniforms.uSunOn.value = onScr;
  atmos.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse); atmos.uniforms.uCamWorld.value.copy(camera.matrixWorld);
  atmos.uniforms.uNear.value = camera.near; atmos.uniforms.uFar.value = camera.far;
  atmos.uniforms.tDepth.value = composer.readBuffer.depthTexture;
  lens.uniforms.uTime.value = performance.now() / 1000; lens.uniforms.uSpeed.value = speed;
  sky.position.copy(camera.position);
  return ev;
}
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); lens.uniforms.uRes.value.set(innerWidth, innerHeight);
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.depthTexture) { rt.depthTexture.image.width = innerWidth; rt.depthTexture.image.height = innerHeight; } };
// the road for the game to ride: a point every 4 m, at the height of the crown of the road
const road = []; for (let i = 0; i < R.n; i += 4) road.push([R.X[i], R.Y[i] + 0.13, R.Z[i]]);
return { road, LEN: R.LEN, view: R.view, tun: R.tun, step, render: () => composer.render(), resize, names: EV_NAMES, eve };

}
```

## Tests

Unit:
- `src/course/lakeside.test.ts` (≥ 90 %): heights at the anchor control points equal `ANCHOR` before smoothing and are within 1 m after; the steepest stretch of the climb is 8–9.5 %; the loop closes (first and last height within 0.5 m); `marks()` on a synthetic loop returns increasing `tun[0] < tun[1]` and a `view` inside the loop; the tunnel lies on the descent (between `view` and the loop's end).
- `src/core/evening.test.ts` (≥ 90 %): `eve(0)` is the sunset row, `eve(3)` and `eve(9)` the night row (clamped), `eve(-1)` the sunset row; `eve(1.5)` lies between rows 1 and 2 for every number; `night` is 0 before 1.7 and 1 after 2.7; `lapEvening` adds `?lap`.
- `tools/export-legacy-courses.test.ts`: `lakeside` course.json length 5.3–5.8 km, start 0, heights 0–170 m.
- `src/course/registry.test.ts`: the new entry's `version` equals course.json's.

e2e (`e2e/lakeside.spec.ts`):
- Course menu from `/?course=valley` lists "Lakeside Pass" and goes to `/?course=lakeside`.
- `/?course=lakeside`: first frame, `ride.lane` is −1.75, `#wx` hidden with no buttons, `ride.weather('golden')` leaves `weatherNow()` unchanged, `ride.built.lakeside.trees > 0`, `ride.evening()` is "Sunset"; with `?lap=2.5` it is "Blue hour".
- Skip to the viewpoint (`ride.s = view - 40`), ride 1 s: the head turns right, out over the lake (yaw goes negative, as `glanceGaze(g, 'right')` does; expose the yaw through a hook if `window.ride` has none), and comes back within 6 s.
- `pageErrors` empty; no request leaves the origin (watch `page.on('request')` for hosts other than the test server, which catches the CDN water normals).
- Update `e2e/coast.spec.ts`'s menu list; add `/?course=lakeside` to the first-frame budget in `e2e/smoke.spec.ts` and its baseline.

## DESIGN.md

No new UI and no new tokens. The phone and controller text reuse existing strings. If a loading line "Finding the pass…" is wanted, it uses the existing loading styles (our loading line says "Building Lakeside Pass…" by default, so leave it).

## Risks

- **Frame time and first frame.** Two extra full-screen passes with a depth texture (rays with 56 taps per pixel), bloom, a reflecting `Water` (renders the scene twice), a 2048 shadow map, and a fine terrain sheet. Upstream caps the pixel ratio at 1.5 for this. Measure on the e2e SwiftShader gate (budget: baseline + 500 ms) and on a laptop GPU. If over: lower the water's texture size, the rays' taps, or the terrain resolution, in that order, and note it in OPEN_ISSUES.
- **Two render paths.** Anything that hooks `post` (lens drops, `post.read()` in tests, the coast's lens code) does nothing here. Check `ride.lens()` callers do not assume a value on this course.
- **Camera near** (decision 3) and the depth-based rays.
- **Shared renderer state.** The world changes tone mapping exposure, pixel ratio and shadow type on the shared renderer. Courses reload the page, so nothing leaks into another course, but the title screen must not build the world (it shows the default course).
- **Textures and licence.** Bark from Poly Haven (CC0) and water normals from three.js (MIT) are new binaries in the repo; keep their credits. No upstream binary is copied.
- **Scope.** 688 lines of dense world code. Port it as close to verbatim as TypeScript allows first, then make the course-data change (step 4); do not restyle while porting.
- **M8.** Each rider sees their own evening; live riders' tags and the minimap work as on every course.

## Acceptance

`npm run verify` passes, including the new unit tests, the tool test, `e2e/lakeside.spec.ts` and the first-frame budget for `/?course=lakeside`.
