# 26 World sandbox and "Your worlds" (with the world kit)

**Effort: L** · **Recommendation: maybe.** It is the enabler for plans 27 (Highland journey) and 28 (Downhill challenge, world part): upstream runs both as kit worlds in this sandbox. On its own, "ride a world your AI made" is a different direction from our real GPX courses, and it runs untrusted code, so it needs a careful port. Take it only if 27 or 28 is wanted, or as a deliberate product decision.

## Goal

1. **Sandbox** (`world-sandbox.js`): a world (a folder with `world.js` and its files) runs in an `<iframe sandbox="allow-scripts" srcdoc=…>` with its own CSP, drawn *under* the ride's transparent canvas. The ride sends it the road once (`init`) and the camera pose, `s`, lap, speed, time, gradient every frame; the world answers with `hello` (name, optional route, optional `journey` stages, `look`), `look` (light), `built`, `error`. The ride keeps trainer, physics, laps, HUD, cockpit and riders and lights its own objects from the world's `look`.
2. **Your worlds** (`my-worlds.js`): Course → "Your worlds…" opens a panel: open a folder (File System Access in Chrome/Edge, `webkitdirectory` input elsewhere), keep it in IndexedDB (`golden-hour-ride-worlds`), list, ride, delete; in Chrome/Edge the folder is watched and the world reloads in place while riding (a route change restarts the ride). Errors from the world show in a panel, ready to copy to the AI that made it.
3. **World kit** (`world-kit/`): `KIT.md` (instructions for an AI), `starter/world.js`, the page `world-kit/index.html`. The Loch example world, its zip and the media are **not** ported (binaries; standing decision).

## Upstream

| Commit | What |
|---|---|
| `9b0d800` | `world-sandbox.js`, `my-worlds.js`, `world-kit/*`, `index.html` hooks (`USERW`) |
| `d1dbf6a` | sandbox: `journey` in `hello`, start `s` in `init` (used by plan 27) |
| `3d009f1` | sandbox: stage `water` field (plan 27's map) |
| `a0e4e67`, `2a4e0c7` | Loch example grass blades and kit media only: skip |

`world-sandbox.js` is quoted **at `5c49bcf`** (= after all three changes).

## Decisions (recommended)

1. **No CDN.** Upstream's frame imports three r160 from `cdn.jsdelivr.net`. Our e2e `gate` blocks foreign hosts (`e2e/fixtures/test.ts` L29–31) and design doc Alternative B rejected any runtime CDN. Our npm `three` is also `0.160.0`, so self-host the same files:
   - At build, copy `node_modules/three/build/three.module.js` and `node_modules/three/examples/jsm/**` **except `libs/`** (≈ 5 MB instead of 22 MB) to `build/vendor/three/` (a small `closeBundle` hook in `vite.config.ts` using `fs.cpSync`, no new dependency). In dev, the same hook's `configureServer` serves `/vendor/three/` from `node_modules`.
   - In the frame: `THREE_URL = location.origin + '/vendor/three/'` computed by the parent and written into `FRAME` (the srcdoc frame has origin `null`, so the URL must be absolute).
   - **CORS:** module scripts from an opaque-origin frame are fetched in CORS mode. Serve `/vendor/three/*` with `Access-Control-Allow-Origin: *`: Caddy (`deploy/Caddyfile`: `header /vendor/* Access-Control-Allow-Origin "*"`), and the Vite dev/preview middleware sets the same header.
   - Import map in the frame: `{"imports":{"three":"<origin>/vendor/three/three.module.js","three/addons/":"<origin>/vendor/three/jsm/"}}`; CSP `script-src 'unsafe-inline' blob: <origin>/vendor/three/`.
2. **Keep the sandbox rules verbatim:** `sandbox="allow-scripts"` only, `referrerpolicy="no-referrer"`, the `allow=` deny list, the CSP (`default-src 'none'`, `connect-src blob: data:` etc.), `e.source` checks on both sides, the validation of `route` (8–20000 points, within 30 km, height < 9000), `look` (hex colours, clamps), `journey` (≤ 40 stages, clipped strings).
3. **Our structure:** `src/scene/world-sandbox.ts` (the ride side + `FRAME` string) implements the `OwnWorld` interface of plans 18/19 (`step`, `render`, `resize`) — reuse `src/scene/own-world.ts` if 18/19 landed, otherwise create it as described in plan 19 "Shared with plan 18". `src/storage/my-worlds.ts` (IndexedDB, folder reading, watch) and `src/ui/my-worlds.ts` (panel). Pure helpers go to `src/course/world-check.ts`: `checkRoute`, `checkLook`, `checkJourney`, `nameIn(text)` (the regex that reads the world's name without running it), `rewriteImports(text, files)` (the `./x.js` → blob rewrite, as a pure string function taking a `urlOf` callback).
4. **URL:** `/?world=<id>` (upstream's `?world=`, id `/^[a-z0-9]{4,12}$/`). Not in `COURSES` (not a server course); `RIDE_ID = 'world-' + id`. Rides on a user world are logged and uploaded like any ride (place = world name) — M7 keeps rides on the server; the world itself never leaves the browser.
5. **Off on a world:** group riding (M8 `startLive`), weather buttons, birds (plan 17), new-course card, our sky/fog/env (the world brings its own), as upstream (`INWORLD` gates). Ghost, pacer, laps stay (they use `RIDE_ID`).
6. **Road:** a world with a `route` gets it as our control points (open or closed, see plan 27 for open routes); without one, it gets the valley road. `setRoad(P, LEN, lane, start)` sends our resampled points.
7. **Errors:** `onError` texts are shown in `#world-err` (panel recipe, `--panel-bg-80`), copyable. A world that fails before drawing shows the "calm" gradient — **rewrite with tokens:** add `--c-calm-sky`, `--c-calm-dusk`, `--c-calm-ground`, `--c-calm-deep` (values from upstream's `linear-gradient(#3a4a63, #8a6a5a 55%, #2a2622 56%, #121110)`), set via a class on `<html>` instead of `style.background`.
8. **World kit:** copy `world-kit/KIT.md` and `world-kit/starter/world.js` verbatim to `public/world-kit/`; rewrite `world-kit/index.html` (197 lines, quoted in full at the end) as `public/world-kit/index.html` from scratch with tokens and without the Loch film/pictures: keep its text, link to KIT.md and the starter. Credit upstream (MIT) in README.
9. **Textures for kit worlds** are the world's own files; nothing is added to `public/textures/` by this plan.

## Target files

| File | New / change | What |
|---|---|---|
| `src/scene/world-sandbox.ts` | new | Port of `world-sandbox.js` (below); `FRAME` built by a function `frameHtml(origin)`; types for messages. |
| `src/course/world-check.ts`, `.test.ts` | new | Pure validation helpers (decision 3), ≥ 90 % coverage. |
| `src/storage/my-worlds.ts` | new | IndexedDB store and folder reading: `open`, `tx`, `list`, `get`, `put`, `drop`, `fromHandle`, `fromList`, `nameIn` (→ `world-check.ts`), `save`, `canWatch` (`my-worlds.js` L1–46), plus `watch()` (L108–127, the 1.2 s folder poll and the permission chip `#world-watch`). |
| `src/ui/my-worlds.ts` | new | `panel()` (`my-worlds.js` L48–106): dialog `#worlds` (`#wd-x`, `#wd-list`, `#wd-none`, `#wd-open`, `#wd-kit`, `#wd-bad`, `#wd-files`), error box `#world-err` (`#we-text`, `#we-copy`, `#we-x`), chip `#world-watch`. Upstream injects a `<style>` block with raw colours: move it to `src/styles/app.css` with tokens; replace `confirm()` on Remove with a two-step button (as our Restart button does), since e2e must not trigger dialogs. |
| `src/scene/own-world.ts` | new unless 18/19 landed | `OwnWorld` interface. |
| `src/main.ts` | change | `?world=` → load from store (missing → `location.replace('/')`), build sandbox, `INWORLD` gates, `alpha: true` renderer when a world runs, transparent clear in `render()`, `lookOf` (apply `look` to our sun/hemi/fog), loading screen waits up to 60 s for `built`. |
| `src/ui/menu.ts` | change | `#places` gets "Your worlds…" (opens the panel instead of navigating). |
| `src/audio/world.ts` | change | Bed sound from `look.sounds` (`birds`, `pines`, `sea`, `winter`, `none`), silent if the file is missing (OPEN_ISSUES rule). |
| `index.html` | change | Places button, Help paragraph "Your worlds" (upstream text, link to `world-kit/`). |
| `vite.config.ts` | change | Vendor copy + dev middleware + CORS header (decision 1). |
| `deploy/Caddyfile` | change | `header /vendor/* Access-Control-Allow-Origin "*"`. |
| `public/world-kit/KIT.md`, `starter/world.js`, `index.html` | new | Decision 8 (KIT.md: change the one CDN sentence if any; it says "three.js r160 is the only library", still true). |
| `src/styles/tokens.css`, `DESIGN.md` | change | Calm tokens (decision 7), any panel colours. |
| `e2e/worlds.spec.ts`, `e2e/fixtures/worlds/tiny/world.js` | new | Below. |
| `README.md`, `docs/OPEN_ISSUES.md` | change | Credit, "Your worlds (upstream 26)" decisions. |

## Steps

1. Vendor three (decision 1); verify `fetch(origin + '/vendor/three/three.module.js')` works from an opaque-origin iframe in dev and in `vite preview`.
2. Pure `world-check.ts` with tests.
3. `world-sandbox.ts`: port verbatim, replacing `THREE_URL`; keep message names (`files`, `init`, `frame`, `hello`, `look`, `built`, `error`). Use `structuredClone`-safe payloads (upstream copies `ArrayBuffer`s with `slice(0)`).
4. `main.ts` integration behind `INWORLD` (decision 5), `OwnWorld` render path (plan 19 table).
5. Store and panel; Places entry; Help text.
6. World kit files.
7. Tests, docs, credits, `npm run verify`.

## Tests

- **Vitest** `world-check.test.ts`: route accepted/rejected (7 points, 20001 points, a point 31 km out, NaN); look clamps (`sunStrength: 9` → 3, bad colour → default, `sounds: 'x'` → null); journey (41 stages → 40, negative `at` dropped, long names clipped, water only from the allowed set); `nameIn` reads `export const name = 'Loch'` and ignores a name in a comment-free other form; `rewriteImports` rewrites `import x from './a.js'`, `import('./b/c.js')`, leaves `'three'` alone, detects a loop.
- **e2e** `worlds.spec.ts` (gate project, no network beyond own host): seed IndexedDB with the tiny fixture world (a `world.js` that adds one coloured plane and `export const name = 'Tiny'`), open `/?world=tiny1`: loading ends, `#course` reads `Tiny ▾`, `window.ride.world.built === true`, no console errors; a fixture world that throws → `#world-err` shows the message with `(line N)`; a fixture world that calls `fetch('https://example.com')` → `#world-err` shows the frame's rejection ("Failed to fetch", no CSP wording to match on) and the gate sees no request to `example.com`.
- e2e `smoke.spec.ts` unchanged (no world loaded by default; the sandbox module is lazily imported).

## DESIGN.md

New tokens: `--c-calm-sky` `#3a4a63`, `--c-calm-dusk` `#8a6a5a`, `--c-calm-ground` `#2a2622`, `--c-calm-deep` `#121110` (fallback sky when a world fails). Panel for "Your worlds" follows the panel recipe.

## Risks

- **Untrusted code.** The frame is opaque-origin with no network; the remaining surface is CPU/GPU (a world can hang its own frame, not ours: the ride keeps running, but the picture freezes). Add a watchdog: no `built` in 20 s → error (upstream has it for `hello`).
- Two WebGL contexts (ours + the frame's) double GPU memory; SwiftShader in e2e is slow — keep the fixture world tiny.
- Parent CSP: srcdoc frames inherit the parent's policy container; ours only sets `frame-ancestors 'none'`, which does not affect srcdoc. If a CSP is added to the app later it must allow the frame's needs.
- Vendored jsm (≈ 5 MB) adds to `build/`; it is only fetched when a world runs.
- IndexedDB quota (80 MB per world limit from upstream kept).

## Acceptance

`npm run verify` green.

## Upstream code (verbatim)

### `world-sandbox.js` at `5c49bcf` (complete)

```js
// Your own worlds: a world someone made (usually with their own AI, from the world kit) runs here, walled off from the ride.
//
// The world is drawn in a sandboxed frame underneath the ride's own picture. The frame has no address of its own, so it cannot
// read anything the ride keeps in the browser (settings, the Strava key, the trainer), cannot open windows or move the page,
// and its own rules let it fetch nothing from the internet but the 3D library. The ride tells it, each frame, only where the
// rider is on the road, which way they are looking and how fast they are going. The ride keeps everything else: the trainer,
// the riding, workouts, laps and numbers, and it draws the handlebars and any other riders over the top.
//
// A world is a folder: world.js (the code) and whatever pictures, models and other files it uses. It never leaves the
// rider's computer: the ride keeps a copy in the browser (my-worlds.js) and hands the files to the frame.

export const KIT_VERSION = 1;
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
const MAX_ROUTE = 20000;

// The frame's own page: its rules, the 3D library, and the small piece of code that loads the world and gives it the kit.
// (Kept as text and handed over as srcdoc, so it has no address of its own: the browser treats it as a stranger to the ride.)
const FRAME = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob: ${THREE_URL}; style-src 'unsafe-inline'; img-src blob: data:; media-src blob: data:; connect-src blob: data:; font-src blob: data:; worker-src blob:">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block;width:100vw;height:100vh}</style>
<script type="importmap">{"imports":{"three":"${THREE_URL}build/three.module.js","three/addons/":"${THREE_URL}examples/jsm/"}}<\/script>
</head><body><script type="module">
const say = m => parent.postMessage(m, '*');
const where = s => { const m = /blob:[^\\s)]+?:(\\d+):(\\d+)/.exec(String(s || '')); return m ? ' (line ' + m[1] + ')' : ''; };
addEventListener('error', e => say({ t: 'error', message: String(e.message || e.error || 'Something went wrong') + (e.lineno ? ' (line ' + e.lineno + ')' : '') }));
addEventListener('unhandledrejection', e => { const r = e.reason; say({ t: 'error', message: String(r && r.message || r) + where(r && r.stack) }); });
const three = import('three');                     // started now, waited for when needed: the files may arrive first
let THREE = null, files = {}, urls = {}, world = null, frame = null, renderFn = null, built = false;
const each = [];
const blob = (name, text) => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
// world.js may import its own other files with ./name.js: each is given its own blob address, written in before it loads
const js = (name, seen = []) => {
  if (urls[name]) return urls[name];
  if (seen.includes(name)) throw new Error(name + ' imports itself in a loop');
  const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '';
  const text = new TextDecoder().decode(files[name].buf).replace(/(from\\s*|import\\s*\\(\\s*|import\\s+)(['"])\\.\\/([\\w\\-./]+\\.js)\\2/g, (all, a, q, p) => {
    const f = (dir + p).replace(/(^|\\/)\\.\\//g, '$1'); return files[f] ? a + q + js(f, [...seen, name]) + q : all; });
  return urls[name] = blob(name, text);
};
const fileUrl = name => { name = String(name).replace(/^\\.?\\//, ''); const f = files[name]; if (!f) return null; return urls[name] || (urls[name] = URL.createObjectURL(new Blob([f.buf], { type: f.type }))); };
addEventListener('message', async e => {
  if (e.source !== parent) return;
  const m = e.data;
  THREE = THREE || await three;
  if (m.t === 'files') {
    files = m.files; urls = {};
    if (!files['world.js']) { say({ t: 'error', message: 'There is no world.js in this folder.' }); return; }
    world = await import(js('world.js'));
    const route = Array.isArray(world.route) ? world.route.map(p => Array.isArray(p) ? p.map(Number) : [Number(p.x), Number(p.y), Number(p.z)]) : null;
    let journey = null; try { journey = world.journey ? JSON.parse(JSON.stringify(world.journey)) : null; } catch (e) {}
    say({ t: 'hello', name: String(world.name || ''), route, look: world.look || null, journey });
  }
  if (m.t === 'init') build(m);
  if (m.t === 'frame') frame = m;
});
const pose = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() });
async function build(m) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(m.fov, innerWidth / innerHeight, 0.1, 20000);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  const P = m.road, N = P.length / 3, LEN = m.length, pt = i => { i = ((i % N) + N) % N; return new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); };
  const points = Array.from({ length: N }, (_, i) => pt(i)), tang = points.map((_, i) => pt(i + 1).sub(pt(i - 1)).normalize());
  const at = (s, out = pose()) => { const f = (((s % LEN) + LEN) % LEN) / LEN * N, i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
    out.p.lerpVectors(points[i], points[j], k); out.t.lerpVectors(tang[i], tang[j], k).normalize(); out.r.set(-out.t.z, 0, out.t.x).normalize(); return out; };
  const CELL = 64, grid = new Map(), key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  points.forEach((p, i) => { const k = key(p.x, p.z); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const near = (x, z) => { let best = 1e18, bi = 0; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const i of grid.get(key(x + dx * CELL, z + dz * CELL)) || []) { const d = (points[i].x - x) ** 2 + (points[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    if (best === 1e18) for (let i = 0; i < N; i += 4) { const d = (points[i].x - x) ** 2 + (points[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    const p = points[bi], t = tang[bi], side = Math.sign((x - p.x) * -t.z + (z - p.z) * t.x) || 1; return { d: Math.sqrt(best), s: bi / N * LEN, y: p.y, side }; };
  const state = { s: +m.s || 0, lap: 0, speed: 0, time: 0, dt: 0, gradient: 0 };      // s: where the rider begins (a journey picks up where the last ride stopped)
  const kit = { THREE, scene, camera, renderer, state, version: ${KIT_VERSION},
    road: { points, length: LEN, at, near, lane: m.lane, width: 7 },
    file: fileUrl,
    texture: (name, o = {}) => { const u = fileUrl(name); if (!u) throw new Error('No file called ' + name + ' in the world folder'); const t = new THREE.TextureLoader().load(u);
      if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.repeat) t.repeat.set(...[].concat(o.repeat, o.repeat).slice(0, 2)); t.anisotropy = 8; return t; },
    onFrame: fn => each.push(fn), setRender: fn => { renderFn = fn; },
    random: seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    light: look => say({ t: 'look', look }) };
  if (typeof world.default !== 'function') throw new Error('world.js needs an "export default function" that builds the world');
  await world.default(kit);
  built = true; say({ t: 'built' });
  let last = performance.now(), fv = 0;
  const tick = now => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (frame) { camera.position.fromArray(frame.p); camera.quaternion.fromArray(frame.q); if (frame.fov !== fv) { fv = camera.fov = frame.fov; camera.updateProjectionMatrix(); }
      Object.assign(state, { s: frame.s, lap: frame.lap, speed: frame.v, time: frame.time, gradient: frame.grade }); }
    state.dt = dt;
    for (const fn of each.slice()) { try { fn(state, dt); } catch (e) { each.splice(each.indexOf(fn), 1); say({ t: 'error', message: 'In onFrame: ' + String(e && e.message || e) + where(e && e.stack) }); } }
    try { renderFn ? renderFn(dt) : renderer.render(scene, camera); } catch (e) { if (renderFn) { renderFn = null; say({ t: 'error', message: 'In setRender: ' + String(e && e.message || e) + where(e && e.stack) }); } }
  };
  requestAnimationFrame(tick);
}
<\/script></body></html>`;

const num = v => typeof v === 'number' && Number.isFinite(v);
const colour = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);

// build: the ride's side of it. files: { 'world.js': { type, buf }, ... }. Gives back what the ride asks of any world of its own:
// road (a route, or null for the ride's own), then setRoad once the road is made, step and render each frame, and resize.
export async function build({ THREE, scene, camera, renderer, files, onError, onLook }) {
  const box = document.createElement('iframe');
  box.setAttribute('sandbox', 'allow-scripts');          // and nothing else: no same origin, no forms, no pop-ups, no moving the page
  box.setAttribute('referrerpolicy', 'no-referrer'); box.setAttribute('aria-hidden', 'true'); box.tabIndex = -1;
  box.allow = "camera 'none'; microphone 'none'; geolocation 'none'; bluetooth 'none'; usb 'none'; serial 'none'; hid 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'";
  box.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;pointer-events:none;z-index:-1';      // under everything, the ride's see-through picture and its buttons on top
  document.body.prepend(box);
  document.body.style.background = 'transparent';      // (the page's own dark background stays behind it, on the html)
  const me = { road: null, route: null, journey: null, name: '', look: null, busy: true, view: NaN, looked: false, box, error: null, built: false };
  let hello = null, ready = () => {}, helloed = null, init = null;
  addEventListener('message', e => {
    if (e.source !== box.contentWindow) return;
    const m = e.data; if (!m || typeof m !== 'object') return;
    if (m.t === 'hello' && !hello) {
      hello = m; me.name = clip(m.name, 40) || me.name;
      const r = Array.isArray(m.route) && m.route.length >= 8 && m.route.length <= MAX_ROUTE && m.route.every(p => Array.isArray(p) && p.length === 3 && p.every(num) && Math.abs(p[0]) < 3e4 && Math.abs(p[2]) < 3e4 && Math.abs(p[1]) < 9000) ? m.route : null;
      if (m.route && !r) onError('The route in world.js was not used: it needs 8 or more points, each [x, height, z] in metres, within 30 km of the middle. The ride uses its own road instead.');
      me.route = r; setLook(m.look);
      const j = m.journey; me.journey = r && j && typeof j === 'object' && Array.isArray(j.stages) ? { name: clip(j.name, 60), stages: j.stages.slice(0, 40).filter(x => x && num(x.at) && x.at >= 0).map(x => ({ at: +x.at, name: clip(x.name, 50), note: clip(x.note, 120), water: ['left', 'right', 'river-left', 'river-right'].includes(x.water) ? x.water : '' })) } : null;      // a journey: a long road ridden over several days
      ready();
    }
    if (m.t === 'look') setLook(m.look);
    if (m.t === 'built') { me.busy = false; me.built = true; calm(false); }
    if (m.t === 'error') { me.error = clip(m.message, 1500); me.busy = false; onError(me.error); if (!me.built) calm(true); if (!hello) ready(); }
  });
  // how the world is lit, so the handlebars and other riders look as if they belong in it
  const setLook = look => { if (!look || typeof look !== 'object') return; me.look = {
    sun: Array.isArray(look.sun) && look.sun.length === 3 && look.sun.every(num) ? look.sun : null, sunColour: colour(look.sunColour, '#ffffff'), sunStrength: num(look.sunStrength) ? Math.max(0, Math.min(3, look.sunStrength)) : 1,
    sky: colour(look.sky, '#a9b8ee'), ground: colour(look.ground, '#6b563a'), fog: colour(look.fog, null), fogDensity: num(look.fogDensity) ? Math.max(0, Math.min(0.05, look.fogDensity)) : 0,
    sounds: ['birds', 'pines', 'sea', 'winter', 'none'].includes(look.sounds) ? look.sounds : null };
    if (onLook) onLook(me.look); };
  // a world that failed before it drew anything: a quiet evening sky instead of a black screen, while the ride carries on
  const calm = on => { box.style.visibility = on ? 'hidden' : ''; document.documentElement.style.background = on ? 'linear-gradient(#3a4a63, #8a6a5a 55%, #2a2622 56%, #121110)' : ''; };
  const send = (m, move) => box.contentWindow.postMessage(m, '*', move);
  // load the frame afresh and hand it the world's files; it answers with the world's name, its route if it has one, and its light
  const start = async files => {
    hello = null; me.error = null; me.busy = true; me.built = false; helloed = new Promise(r => { ready = r; });
    const loaded = new Promise(r => box.addEventListener('load', r, { once: true })); box.srcdoc = FRAME; await loaded;
    const copy = {}; for (const [k, f] of Object.entries(files)) copy[k] = { type: f.type, buf: f.buf.slice(0) };
    send({ t: 'files', files: copy });
    await Promise.race([helloed, new Promise(r => setTimeout(r, 20000))]);
    if (!hello && !me.error) { me.error = 'world.js did not load within 20 seconds.'; me.busy = false; onError(me.error); }
  };
  await start(files);
  me.road = me.route;
  // a changed world, while riding: load it again in place. If its route has changed the ride has to start again, and says so.
  me.reload = async files => {
    const was = JSON.stringify(me.road); await start(files);
    if (hello && JSON.stringify(me.route) !== was) return 'route';
    if (init && hello && !me.error) send({ ...init, road: init.road.slice(0) });
    return me.error ? 'error' : 'ok';
  };

  const q = new THREE.Quaternion(), p = new THREE.Vector3();
  me.setRoad = (P, LEN, lane, start = 0) => { const a = new Float32Array(P.length * 3); P.forEach((v, i) => { a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; });
    init = { t: 'init', road: a, length: LEN, lane, fov: camera.fov, s: +start || 0 }; if (hello && !me.error) send({ ...init, road: a.slice(0) }); else me.busy = false; };
  me.step = (dt, lap, v, s, time, grade) => { camera.updateMatrixWorld(); camera.getWorldPosition(p); camera.getWorldQuaternion(q);
    send({ t: 'frame', p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], fov: camera.fov, s, lap, v, time, grade }); };
  me.render = () => { renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); };
  me.resize = () => {};
  me.remove = () => box.remove();
  return me;
}
```

### `my-worlds.js` at `5c49bcf` (complete)

```js
// Your worlds: the worlds a rider has opened from their own computer. They are kept in this browser (IndexedDB) and nowhere else.
// Each is a folder with world.js and its files (see the world kit). In Chrome and Edge the ride can also watch the folder while you
// ride, and load the world again whenever a file in it changes, so a world can be tried and changed in turn without stopping.

const DB = 'golden-hour-ride-worlds', SKIP = /(^|\/)(\.|node_modules\/|__MACOSX\/)/, KEEP = /\.(js|mjs|json|png|jpe?g|webp|avif|gif|svg|glb|gltf|bin|ktx2|hdr|exr|txt|csv|wav|mp3|ogg)$/i;
const MAX_FILES = 300, MAX_BYTES = 80 * 1024 * 1024;
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', svg: 'image/svg+xml',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', ktx2: 'image/ktx2', hdr: 'application/octet-stream', exr: 'application/octet-stream', txt: 'text/plain', csv: 'text/csv', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' };
const typeOf = n => TYPES[n.split('.').pop().toLowerCase()] || 'application/octet-stream';

const open = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('worlds', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('worlds', mode), s = t.objectStore('worlds'), out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
export const list = () => tx('readonly', s => s.getAll());
export const get = id => tx('readonly', s => s.get(id));
const put = w => tx('readwrite', s => s.put(w));
const drop = id => tx('readwrite', s => s.delete(id));

// read a folder: by its handle (Chrome, Edge), or from the files a folder picker gave (the rest). Paths are kept from inside the folder.
async function fromHandle(dir) {
  const files = {}, stamp = []; let bytes = 0;
  const walk = async (h, path) => { for await (const [name, e] of h.entries()) { const p = path + name;
    if (SKIP.test(p + (e.kind === 'directory' ? '/' : ''))) continue;
    if (e.kind === 'directory') { await walk(e, p + '/'); continue; }
    if (!KEEP.test(name)) continue;
    const f = await e.getFile(); bytes += f.size; if (Object.keys(files).length >= MAX_FILES || bytes > MAX_BYTES) throw new Error('This folder is too big for a world: keep it under 300 files and 80 MB.');
    files[p] = { type: typeOf(name), buf: await f.arrayBuffer() }; stamp.push(p + ':' + f.lastModified + ':' + f.size); } };
  await walk(dir, '');
  return { files, stamp: stamp.sort().join('|') };
}
async function fromList(list) {
  const files = {}; let bytes = 0;
  for (const f of list) { const p = (f.webkitRelativePath || f.name).split('/').slice(f.webkitRelativePath ? 1 : 0).join('/');
    if (SKIP.test(p) || !KEEP.test(p)) continue; bytes += f.size;
    if (Object.keys(files).length >= MAX_FILES || bytes > MAX_BYTES) throw new Error('This folder is too big for a world: keep it under 300 files and 80 MB.');
    files[p] = { type: typeOf(p), buf: await f.arrayBuffer() }; }
  return { files, stamp: '' };
}
// the name a world gives itself, read from world.js without running it (it only ever runs in the sandbox)
const nameIn = files => { const t = new TextDecoder().decode(files['world.js'].buf), m = /export\s+const\s+name\s*=\s*(['"`])([^'"`\n]{1,40})\1/.exec(t); return m ? m[2] : ''; };
const save = async (folder, read, dir) => {
  if (!read.files['world.js']) throw new Error(`There is no world.js in “${folder}”. Choose the folder that has world.js in it.`);
  const all = await list(), had = all.find(w => w.folder === folder), id = had ? had.id : Math.random().toString(36).slice(2, 10);
  await put({ id, folder, name: nameIn(read.files) || folder, files: read.files, stamp: read.stamp, dir: dir || (had && had.dir) || null, added: had ? had.added : Date.now(), changed: Date.now() });
  return id;
};
export const canWatch = () => typeof showDirectoryPicker === 'function';

// the panel, under Course: the worlds you have, open another, and the kit for making one
export function panel({ toast, closeAll, current }) {
  const $ = id => document.getElementById(id), css = document.createElement('style');
  css.textContent = `
  #worlds { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 6; width: min(460px, calc(100vw - 36px)); max-height: calc(100vh - 40px); overflow: auto; box-sizing: border-box; padding: 20px 22px 18px; border-radius: 18px;
    background: rgba(20,16,12,.92); border: 1px solid rgba(255,255,255,.3); backdrop-filter: blur(10px); color: #fff; font-size: 14px; line-height: 1.45; }
  #worlds[hidden], body:has(#loading) #worlds { display: none; } #worlds h3 { margin: 0 36px 6px 0; font-size: 20px; font-weight: 300; } #worlds > p { margin: 0 0 14px; opacity: .8; }
  #worlds button, #worlds a { font: inherit; color: inherit; } #worlds .x { position: absolute; top: 14px; right: 14px; width: 28px; height: 28px; border-radius: 50%; border: 1px solid rgba(255,255,255,.3); background: none; cursor: pointer; padding: 0; }
  #worlds ul { list-style: none; margin: 0 0 14px; padding: 0; } #worlds li { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid rgba(255,255,255,.12); }
  #worlds li div { flex: 1; min-width: 0; } #worlds li b { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #worlds li small { font-size: 12px; opacity: .65; }
  #worlds .pill { border: 1px solid rgba(255,255,255,.35); border-radius: 999px; background: none; padding: 8px 15px; cursor: pointer; white-space: nowrap; text-decoration: none; display: inline-block; } #worlds .pill:hover { background: rgba(255,255,255,.14); }
  #worlds .gold { background: #ffcf8f; border-color: #ffcf8f; color: #2a1b0a; font-weight: 600; } #worlds .gold:hover { background: #ffdcae; } #worlds .quiet { border-color: transparent; opacity: .7; padding: 8px 8px; } #worlds .quiet:hover { opacity: 1; }
  #worlds .acts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid rgba(255,255,255,.12); }
  #worlds .empty { padding: 12px 0 14px; border-top: 1px solid rgba(255,255,255,.12); opacity: .7; margin: 0; } #worlds .bad { color: #ffb38f; margin: 10px 0 0; } #worlds .on b::after { content: ' · riding now'; font-weight: 400; opacity: .7; }
  #worlds button:focus-visible, #worlds a:focus-visible { outline: 2px solid #ffcf8f; outline-offset: 2px; }
  #world-err { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); z-index: 6; width: min(560px, calc(100vw - 36px)); box-sizing: border-box; padding: 14px 16px; border-radius: 14px; background: rgba(40,18,12,.92); border: 1px solid #ffb38f; color: #fff; font-size: 13px; line-height: 1.45; }
  #world-err[hidden] { display: none; } #world-err b { display: block; margin-bottom: 4px; } #world-err pre { margin: 6px 0 10px; white-space: pre-wrap; font: 12px/1.4 ui-monospace, Menlo, monospace; max-height: 120px; overflow: auto; opacity: .9; }
  #world-err button { font: inherit; color: #fff; background: none; border: 1px solid rgba(255,255,255,.4); border-radius: 999px; padding: 6px 13px; margin-right: 6px; cursor: pointer; }
  #world-watch { position: fixed; top: 52px; left: 18px; font-size: 11px; letter-spacing: .06em; opacity: .75; text-shadow: 0 1px 6px rgba(0,0,0,.6); pointer-events: none; transition: opacity .6s; } #world-watch[hidden] { display: none; }
  body.nocursor #world-watch, body.clean #world-watch, body:has(#loading) #world-watch { opacity: 0; }`;
  document.head.append(css);
  const el = document.createElement('div');
  el.innerHTML = `<div id="worlds" hidden role="dialog" aria-label="Your worlds"><h3>Your worlds</h3><button class="x" id="wd-x" aria-label="Close">✕</button>
    <p>Worlds made with the world kit, by you or your AI. They stay on this computer: nobody else can see them, and they cannot reach your trainer, your settings or anything else of yours.</p>
    <ul id="wd-list"></ul><p class="empty" id="wd-none">No worlds yet. Make one with the world kit, then open its folder here.</p>
    <div class="acts"><button class="pill gold" id="wd-open">Open a world folder</button><a class="pill quiet" id="wd-kit" href="world-kit/" target="_blank" rel="noopener">Get the world kit ↗</a></div>
    <p class="bad" id="wd-bad" role="alert" hidden></p><input type="file" id="wd-files" webkitdirectory multiple hidden></div>
    <div id="world-err" hidden role="alert"><b>Your world has a problem</b><span>The ride carries on without it. Ask your AI to fix this, then open the folder again.</span><pre id="we-text"></pre><button id="we-copy">Copy for your AI</button><button id="we-x">Close</button></div>
    <div id="world-watch" hidden></div>`;
  while (el.firstChild) document.body.append(el.firstChild);
  const bad = t => { $('wd-bad').hidden = !t; $('wd-bad').textContent = t || ''; };
  const draw = async () => {
    const all = (await list().catch(() => [])).sort((a, b) => b.changed - a.changed);
    $('wd-none').hidden = all.length > 0;
    $('wd-list').replaceChildren(...all.map(w => { const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
      b.textContent = w.name; const nf = Object.keys(w.files).length; s.textContent = `${nf} ${nf === 1 ? 'file' : 'files'} · from the folder “${w.folder}” · ${new Date(w.changed).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`; d.append(b, s);
      const ride = document.createElement('button'); ride.className = 'pill'; ride.textContent = w.id === current ? 'Riding' : 'Ride'; ride.disabled = w.id === current; ride.onclick = () => go(w.id);
      const rm = document.createElement('button'); rm.className = 'pill quiet'; rm.textContent = 'Remove'; rm.setAttribute('aria-label', 'Remove ' + w.name);
      rm.onclick = async () => { if (!confirm(`Remove “${w.name}” from this browser? The folder on your computer stays as it is.`)) return; await drop(w.id); if (w.id === current) location.search = ''; else draw(); };
      if (w.id === current) li.className = 'on'; li.append(d, ride, rm); return li; }));
  };
  const show = on => { if (on) { closeAll(); draw(); bad(); } $('worlds').hidden = !on; };
  const go = id => { location.search = '?world=' + id; };
  $('wd-x').onclick = () => show(false); $('c').addEventListener('click', () => show(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
  $('wd-open').onclick = async () => {
    bad();
    try {
      if (canWatch()) { const dir = await showDirectoryPicker({ id: 'ghr-world', mode: 'read' }); go(await save(dir.name, await fromHandle(dir), dir)); }
      else $('wd-files').click();
    } catch (e) { if (e && e.name !== 'AbortError') bad(e.message || String(e)); }
  };
  $('wd-files').onchange = async () => { const fs = [...$('wd-files').files]; if (!fs.length) return; try { go(await save((fs[0].webkitRelativePath || 'world').split('/')[0], await fromList(fs))); } catch (e) { bad(e.message || String(e)); } };
  // a problem in the world: shown with its words, ready to hand to whoever made it
  const err = msg => { $('we-text').textContent = msg; $('world-err').hidden = false; };
  $('we-x').onclick = () => { $('world-err').hidden = true; };
  $('we-copy').onclick = async () => { const t = `My Golden Hour Ride world (made with the world kit) stopped with this error:\n\n${$('we-text').textContent}\n\nPlease fix world.js.`; try { await navigator.clipboard.writeText(t); $('we-copy').textContent = 'Copied'; } catch { $('we-copy').textContent = 'Select the text and copy it'; } setTimeout(() => { $('we-copy').textContent = 'Copy for your AI'; }, 2500); };
  return { show, err };
}

// while riding one of your worlds: watch its folder, if the browser lets us, and hand back new files whenever something in it changes
export function watch(w, { changed, say }) {
  if (!w.dir || typeof w.dir.queryPermission !== 'function') return;
  const chip = document.getElementById('world-watch');
  let stamp = w.stamp, busy = false;
  const look = async () => {
    if (busy || document.hidden) return; busy = true;
    try { const read = await fromHandle(w.dir); if (read.stamp !== stamp) { stamp = read.stamp; await put({ ...w, files: read.files, stamp, name: nameIn(read.files) || w.name, changed: Date.now() }); changed(read.files); } }
    catch (e) { if (e.message && /too big|world\.js/.test(e.message)) say(e.message); }
    busy = false;
  };
  const begin = () => { chip.textContent = 'Watching “' + w.folder + '” for changes'; chip.hidden = false; setInterval(look, 1200); };
  w.dir.queryPermission({ mode: 'read' }).then(p => {
    if (p === 'granted') return begin();
    // after a reload the browser asks again: one click on the page is enough to say yes
    chip.textContent = 'Click anywhere to watch “' + w.folder + '” for changes'; chip.hidden = false;
    const ask = async () => { removeEventListener('pointerdown', ask); try { if (await w.dir.requestPermission({ mode: 'read' }) === 'granted') begin(); else chip.hidden = true; } catch { chip.hidden = true; } };
    addEventListener('pointerdown', ask);
  }).catch(() => {});
}
```

### `index.html` hooks (`git show 9b0d800 -- index.html`, complete; the world parts are the hunks mentioning `USERW`, `myWorlds`, `passW`, `worldErr`, `openWorlds`; the gap hunks belong to plan 23, the fading buttons to plan 24)

```diff
diff --git a/index.html b/index.html
index 044332a..31f945b 100644
--- a/index.html
+++ b/index.html
@@ -51,6 +51,12 @@
     border-radius: 999px; padding: 7px 13px; cursor: pointer; backdrop-filter: blur(6px); white-space: nowrap; }
   #place button:hover, #ctl button:hover { background: rgba(20,16,12,.7); }
   #place button.on, #ctl button.on { background: rgba(255,255,255,.3); border-color: #fff; }
+  /* While you ride and leave the mouse alone, the buttons fade away. The settings cog stays, faintly, so you know where they went:
+     move the mouse or tap the screen and they all come back. */
+  #place, #ctl > * { transition: opacity .35s, background-color .35s, border-color .35s; }
+  body.nocursor #place, body.nocursor #ctl > :not(#menubtn) { opacity: 0; pointer-events: none; transition-duration: 1.2s; }
+  body.nocursor #menubtn { opacity: .45; background: transparent; border-color: transparent; transition-duration: 1.2s; }
+  body.nocursor:has(#place :focus-visible, #ctl :focus-visible) #place, body.nocursor:has(#place :focus-visible, #ctl :focus-visible) #ctl > * { opacity: 1; pointer-events: auto; }
   /* Devices: how you are connected. One chip with a dot per device, opening a panel with a line and a button for each. */
   .dd { display: inline-block; box-sizing: border-box; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; border: 1px solid rgba(255,255,255,.6); vertical-align: 1px; }
   .dd.ok { background: #6fd6ae; border-color: #6fd6ae; } .dd.warn { background: #ffb347; border-color: #ffb347; }
@@ -173,7 +179,7 @@
   #help dt { opacity: .7; white-space: nowrap; } #help dd { margin: 0; }
   #help kbd { font: inherit; padding: 0 5px; border: 1px solid rgba(255,255,255,.35); border-radius: 5px; }
   #help button { margin-top: 14px; font: inherit; font-size: 11px; color: #fff; background: none; border: 1px solid rgba(255,255,255,.35); border-radius: 999px; padding: 5px 12px; cursor: pointer; }
-  #h-pacer b { color: #ffcf8f; }
+  #h-pacer b { color: rgba(255,255,255,.85); } #h-pacer.lead b { color: #ffcf8f; }
   #h-ghost b { color: #cfe4ff; }
   #lapbar { position: fixed; left: 0; right: 0; top: 0; height: 3px; background: rgba(255,255,255,.2); pointer-events: none; }
   #lapbar i { position: absolute; inset: 0; background: rgba(255,255,255,.75); transform-origin: 0 50%; transform: scaleX(0); }
@@ -277,7 +283,7 @@
   <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
 </div>
 <div id="place"><button id="course" title="Choose where to ride. Changing place reloads the ride." aria-expanded="false">Course</button>
-  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
+  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="alpine-winter">Alpine Pass, winter evening</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button><button data-p="worlds" title="Worlds you or your AI made with the world kit. They stay on this computer.">Your worlds…</button></div>
 </div>
 <div id="newcourse" hidden role="status"><small>New course</small><b id="nc-name"></b><span id="nc-text"></span><div><button id="nc-go">Ride it</button><button id="nc-later">Later</button></div></div>
 <div id="ctl">
@@ -299,7 +305,7 @@
     <div class="fold">
       <button class="row" aria-expanded="false"><span class="k" id="pacerk">Pacer</span><span class="right"><span class="v" id="pacerv">Off</span><span class="chev"></span></span></button>
       <div class="inner">
-        <div class="row" title="A computer rider who holds a set power on your road, obeying the same hills you do. The number at the bottom is the gap: minus when they are ahead of you, plus when you are ahead."><span class="k">Ride with a pacer</span><button class="switch" id="pacer" role="switch" aria-checked="false" aria-label="Pacer"></button></div>
+        <div class="row" title="A computer rider who holds a set power on your road, obeying the same hills you do. The gap shows at the bottom left: how many seconds apart you are, and whether you are ahead or behind."><span class="k">Ride with a pacer</span><button class="switch" id="pacer" role="switch" aria-checked="false" aria-label="Pacer"></button></div>
         <div id="pacermore" hidden>
           <div class="row"><span class="k">Their power</span><span class="stepper"><button id="pless" aria-label="Pacer easier">−</button><output id="pwatts">180 W</output><button id="pmore" aria-label="Pacer harder">+</button></span></div>
           <div class="stack" title="They wait: the pacer eases off when you fall more than 20 seconds behind. They ride on: they leave you."><span class="k">If you drop behind</span><div class="seg" id="pwait"><button data-wait="1" class="on">They wait</button><button data-wait="0">They ride on</button></div></div>
@@ -364,6 +370,8 @@
   <p>Click <b>Connect bike</b> at the top right, connect your trainer and pedal. It needs Chrome or Edge. With no trainer, set your power with the slider in the menu.</p>
   <h3>Workouts</h3>
   <p>Press <b>Workouts</b>, set your FTP and choose one, or open your own .zwo, .erg or .mrc file. A smart trainer holds each target for you, so you only keep the pedals turning. If your legs stall it eases off until you spin up again. The gear keys make the whole workout 2 % easier or harder.</p>
+  <h3>Your worlds</h3>
+  <p>Make your own place to ride with your own AI and the <a href="world-kit/" target="_blank" rel="noopener" style="color:#ffcf8f">world kit</a>, then open its folder from <b>Course → Your worlds…</b>. It stays on this computer, walled off from everything else. In Chrome and Edge it reloads by itself when you change it.</p>
   <h3>Ride together</h3>
   <p>Press <b>Ride together</b>, start a group ride and send your friends the link: up to eight can ride the same road. <b>Keep us together</b> moves the group at its average speed, so nobody is left behind, and each of you can still do your own workout.</p>
   <h3>Say it</h3>
@@ -389,6 +397,8 @@
   </dl>
   <h3>Gears and hills</h3>
   <p>Both need a smart trainer. A gear changes how hard the pedals feel. Hills sets how much of each slope you feel: 50 % makes a 10 % climb pedal like 5 %.</p>
+  <h3>Gaps</h3>
+  <p>The pacer, the ghost and the lap target each show a number and the words under it: the number is how many seconds apart you are, and the words say whether you are ahead or behind. Gold means you are ahead.</p>
   <h3>Ghost</h3>
   <p>Ride a course for five minutes or more and stop, and your fastest ride there is kept. Turn on <b>Ghost</b> in Settings to race it: a see-through rider sets off beside you and rides it again.</p>
   <h3>Lap target</h3>
@@ -459,7 +469,7 @@ import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
 import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
 import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
 import * as WK from './workouts.js?v=1';
-import { createTogether } from './together.js?v=2';
+import { createTogether } from './together.js?v=3';
 
 const V3 = THREE.Vector3;
 const $ = id => document.getElementById(id);
@@ -504,7 +514,7 @@ const imgTex = (img, srgb) => {
 };
 
 /* ---------- renderer ---------- */
-const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
+const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', alpha: !!new URLSearchParams(location.search).get('world') });
 renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
 renderer.setSize(innerWidth, innerHeight);
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
@@ -561,7 +571,11 @@ const COAST = new URLSearchParams(location.search).get('theme') === 'coast' && n
 // ?theme=alpine-winter: the same loop on a winter evening, under snow: a lamplit village by the start (alpine-village.js), lanterns up the bends, a fire at the hut.
 const GRAVEL = ['alpine-pass', 'alpine-winter'].includes(new URLSearchParams(location.search).get('theme')) && new URLSearchParams(location.search).get('course') !== 'leckhampton';
 const EVENING = GRAVEL && new URLSearchParams(location.search).get('theme') === 'alpine-winter';
-const PASS = GRAVEL || (new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton');
+// ?world=<id>: one of your own worlds (world-sandbox.js, my-worlds.js), made with the world kit and kept in this browser. Like the two
+// Passes it brings its own ground, sky and light, but it is drawn in a walled-off frame underneath the ride, which draws the handlebars on top.
+const USERW = /^[a-z0-9]{4,12}$/.test(new URLSearchParams(location.search).get('world') || '') ? new URLSearchParams(location.search).get('world') : null;
+const LAKESIDE = !USERW && new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
+const PASS = GRAVEL || LAKESIDE || !!USERW;
 const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
 const LIGHTS = [0.55, 3.6].map(a => ({ x: Math.cos(a) * (coastR(a) + 300), z: Math.sin(a) * (coastR(a) + 300) }));      // two lighthouses, each on its own rock off the headlands
 const SEASON = COTS ? 1.5001 : (v => v !== null && !XMAS && !ALPINE && !PORT && !COAST && !PASS && new URLSearchParams(location.search).get('course') !== 'leckhampton'
@@ -616,10 +630,11 @@ scene.add(hemi);
 
 /* ---------- course: the invented valley, or a real road built from survey data ---------- */
 const COURSE = new URLSearchParams(location.search).get('course') === 'leckhampton' ? 'leckhampton' : 'valley';
-const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : COURSE;
+const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'world-' + USERW : PASS ? 'lakeside' : COURSE;
 if (COAST) $('loadmsg').textContent = 'Building the headland…';
 if (PORT) $('loadmsg').textContent = 'Opening the gate…';
-if (PASS) $('loadmsg').textContent = EVENING ? 'Lighting the lanterns…' : GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
+if (USERW) $('loadmsg').textContent = 'Opening your world…';
+else if (PASS) $('loadmsg').textContent = EVENING ? 'Lighting the lanterns…' : GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
 if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
 // Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
 // slowly changing, for leaving on in the background. ?scenery=nobars also hides the handlebars.
@@ -646,13 +661,13 @@ if (COURSE !== 'valley') {
 // Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
 // when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
 {
-  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
+  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : EVENING ? 'alpine-winter' : GRAVEL ? 'alpine-pass' : USERW ? 'worlds' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
   const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'alpine-winter' ? '?theme=alpine-winter' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
   const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
   if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
   for (const b of list.children) {
     if (b.dataset.p === PLACE) { b.classList.add('on'); $('course').textContent = b.textContent + ' ▾'; }
-    b.addEventListener('click', () => { if (b.dataset.p === PLACE) list.hidden = true; else go(b.dataset.p, 'autumn'); });   // the lane always begins in autumn, like the film
+    b.addEventListener('click', () => { if (b.dataset.p === 'worlds') { list.hidden = true; if (window.openWorlds) window.openWorlds(); } else if (b.dataset.p === PLACE) list.hidden = true; else go(b.dataset.p, 'autumn'); });   // the lane always begins in autumn, like the film
   }
   $('course').addEventListener('click', () => { list.hidden = !list.hidden; $('course').setAttribute('aria-expanded', !list.hidden); });
   if (PLACE === 'port') $('wx').hidden = true;            // the port has one weather: a wet night
@@ -769,13 +784,18 @@ const alpR = a => { const v = alpV(a); return (650 + 70 * Math.sin(a * 3 + 0.6)
 const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) * (1 - v) + (54 + 2.5 * Math.sin(a * 4)) * v; };
 
 /* ---------- Lakeside Pass and the Alpine Pass: each its own world, with its own sky, light and film look ---------- */
-const passW = PASS ? await (await import(GRAVEL ? './alpine-world.js?v=5' : './lakeside-world.js?v=1')).build({ scene, camera, renderer, winter: EVENING }) : null;
+// your own world: its files come from this browser's store, and it runs in the sandbox. If it has gone, back to the Alps.
+const myWorlds = USERW ? await import('./my-worlds.js?v=1') : null, myWorld = USERW ? await myWorlds.get(USERW).catch(() => null) : null;
+if (USERW && !myWorld) { location.replace(location.pathname); await new Promise(() => {}); }
+const worldErr = [], worldErrSay = t => { worldErr.push(t); if (window.worldErr) window.worldErr(t); };
+const passW = USERW ? await (await import('./world-sandbox.js?v=1')).build({ THREE, scene, camera, renderer, files: myWorld.files, onError: worldErrSay, onLook: l => { if (window.worldLook) window.worldLook(l); } })
+  : PASS ? await (await import(GRAVEL ? './alpine-world.js?v=5' : './lakeside-world.js?v=1')).build({ scene, camera, renderer, winter: EVENING }) : null;
 if (PASS) addEventListener('resize', () => passW.resize());
 
 /* ---------- the road line ---------- */
 const ctrl = [];
-if (PASS) for (const [x, y, z] of passW.road) ctrl.push(new V3(x, y, z));
-else if (real) for (const p of real.road) ctrl.push(new V3(p[0], p[1], p[2]));
+if (PASS && passW.road) for (const [x, y, z] of passW.road) ctrl.push(new V3(x, y, z));
+else if (real && !USERW) for (const p of real.road) ctrl.push(new V3(p[0], p[1], p[2]));
 else if (COAST) for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; ctrl.push(new V3(Math.cos(a) * coastR(a), coastY(a), Math.sin(a) * coastR(a))); }      // ridden with the sea on your left
 else if (PORT) for (let i = 0, n = Math.round(portAt.LAP / 3.5); i < n; i++) { const p = portAt(i / n * portAt.LAP); ctrl.push(new V3(p.x, 0, p.z)); }
 else if (ALPINE) for (let i = 0; i < 46; i++) {        // a balcony road cut into the flank of a mountain, high above the valley
@@ -2772,6 +2792,11 @@ if (COAST) { document.querySelectorAll('#wx button').forEach(b => b.remove()); $
 if (PORT) { document.querySelectorAll('#wx button').forEach(b => b.remove()); setWeather('port', true); scene.environment = null; sky.visible = false; dome.visible = false; sun.castShadow = false; }
 if (PASS) { document.querySelectorAll('#wx button').forEach(b => b.remove()); $('wx').hidden = true; scene.environment = null; scene.fog = null; sky.visible = false; dome.visible = false;   // its own sky, sun and haze
   sun.castShadow = false; sun.intensity = 0; hemi.intensity = 0; }
+if (USERW) {
+  const lookOf = l => { l = l || {}; if (l.sun) sunDir.set(...l.sun).normalize(); sun.color.set(l.sunColour || '#ffffff'); sun.intensity = 9 * (l.sunStrength ?? 1); hemi.color.set(l.sky || '#a9b8ee'); hemi.groundColor.set(l.ground || '#6b563a'); hemi.intensity = 2 * Math.max(0.25, l.sunStrength ?? 1);
+    scene.fog = l.fog && l.fogDensity ? new THREE.FogExp2(l.fog, l.fogDensity) : null; };
+  lookOf(passW.look); window.worldLook = lookOf;
+}
 let stepSeason = null;
 if (SEASON) {
   WEATHER.spring = { ...WEATHER.golden, sun: 9, sunCol: [1, 0.86, 0.68], hemi: 3.3, fog: 0.001, dome: 0.3, domeZ: grey(0.3, 0.45, 0.8), mote: 1.3, rays: 1.7, expo: 0.41 };
@@ -2845,11 +2870,12 @@ if (COTS) {
 }
 addEventListener('keydown', e => { const b = document.querySelectorAll('#wx button')[+e.key - 1]; if (b) setWeather(b.dataset.w); });   // number keys follow the buttons, left to right
 
-// The pointer gets out of the way: once you are riding and the mouse has been still for three seconds it hides, and any movement brings it back.
+// The pointer and the buttons get out of the way: once you are riding and the mouse has been still for three seconds they hide
+// (all but a faint settings cog), and any movement, a tap or a key brings them back.
 { let still = null;
-  const idle = () => { if (st.v > 1 && !st.stopped && !document.querySelector('#menu:not([hidden]), #devices:not([hidden]), #help:not([hidden]), #places:not([hidden]), #log:not([hidden]), #grp:not([hidden])')) document.body.classList.add('nocursor'); else still = setTimeout(idle, 3000); };
+  const idle = () => { if (st.v > 1 && !st.stopped && !document.querySelector('#menu:not([hidden]), #devices:not([hidden]), #help:not([hidden]), #places:not([hidden]), #log:not([hidden]), #grp:not([hidden]), #workouts:not([hidden]), #done:not([hidden])')) document.body.classList.add('nocursor'); else still = setTimeout(idle, 3000); };
   const moved = e => { if (e.type === 'mousemove' && !e.movementX && !e.movementY) return; document.body.classList.remove('nocursor'); clearTimeout(still); still = setTimeout(idle, 3000); };
-  addEventListener('mousemove', moved); addEventListener('mousedown', moved); still = setTimeout(idle, 3000);
+  addEventListener('mousemove', moved); addEventListener('pointerdown', moved); addEventListener('keydown', moved); still = setTimeout(idle, 3000);
 }
 
 /* ---------- cockpit ---------- */
@@ -3559,7 +3585,7 @@ ${laps}
 st.rideFile = rideFile;                                    // for testing
 const rideFileName = () => { const d = new Date(st.track[0][0]), two = n => String(n).padStart(2, '0'); return `golden-hour-ride-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.tcx`; };
 st.rideFile = () => st.track.length < 2 ? null : { name: rideFileName(), text: rideFile() };   // for the phone remote, which can fetch the file
-st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : EVENING ? 'Alpine Pass, winter evening' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
+st.place = USERW ? passW.name || myWorld.name || 'Your world' : real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : EVENING ? 'Alpine Pass, winter evening' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
 $('tcx').addEventListener('click', () => {
   if (st.track.length < 2) return;
   const a = document.createElement('a');
@@ -4537,6 +4563,7 @@ const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then
 const WORLD = XMAS || SEASON || ALPINE || PORT ? { bed: null, at: [] }
   : EVENING ? { bed: ['season-winter', 0.3], at: [['stream', 0.979, -1, 9, 110, 0.5], ['stream', 0.008, -1, 4, 70, 0.45], ['church', 0.9916, -1, 44, 560, 0.75]] }      // a still, cold evening: the stream through the village and the bell above it
   : GRAVEL ? { bed: ['pines', 0.3], at: [['cowbells', 0.045, -1, 60, 330, 0.7], ['church', 0.993, -1, 34, 480, 0.6], ['birds', 0.13, 1, 30, 260, 0.4], ['cowbells', 0.4, -1, 80, 300, 0.45], ['birds', 0.78, 1, 30, 300, 0.35]] }      // cows in the valley and up on the high pasture, the chapel bell at the start, birds in the woods
+  : USERW ? ({ birds: { bed: ['birds', 0.5], at: [] }, pines: { bed: ['pines', 0.35], at: [] }, sea: { bed: ['sea', 1], at: [] }, winter: { bed: ['season-winter', 0.3], at: [] }, none: { bed: null, at: [] } })[(passW.look && passW.look.sounds) || 'birds']
   : PASS ? { bed: ['pines', 0.35], at: [['stream', 0.02, -1, 14, 120, 0.45], ['birds', 0.25, 1, 30, 220, 0.4]] }      // wind in the pines; water by the boathouse; birds on the climb
   : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
   : real ? { bed: ['skylark', 0.15], at: [['church', 0.04, -1, 320, 620, 1]] }
@@ -4777,10 +4804,11 @@ function buildRider(who, ghost) {
   who.pedal();
 }
 buildRider(pacer, false);
-const gapText = () => {                                    // seconds between you: minus when they are ahead, plus when you are
-  const t = Math.round(Math.abs(pacer.secs)); if (!t) return '0 s';
-  return (pacer.secs > 0 ? '−' : '+') + (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
-};
+// The gap to the pacer or the ghost: the number is how far apart you are, and the words under it say which side of them you are.
+// (It was once a plus or minus, which nobody could read the right way round.)
+const gapNum = secs => { const t = Math.round(Math.abs(secs)); return !t ? '—' : t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
+const gapSide = (secs, who) => !Math.round(secs) ? 'level with ' + who : secs > 0 ? 'behind ' + who : 'ahead of ' + who;
+const gapText = () => gapNum(pacer.secs);
 const foldLabel = () => { $('pacerv').textContent = [pacer.on ? pacer.watts + ' W' : '', st.ghostOn && st.ghostOn() ? 'Ghost' : ''].filter(Boolean).join(' · ') || 'Off'; };
 const pacerLabel = () => { $('h-pw2').textContent = 'pacer · ' + pacer.watts + ' W'; $('pacer').setAttribute('aria-checked', pacer.on); $('pacermore').hidden = !pacer.on; $('pwatts').textContent = pacer.watts + ' W'; foldLabel(); };
 const setPacer = on => {
@@ -4871,11 +4899,7 @@ $('ghost').addEventListener('click', () => setGhost(!ghost.on));
 ghostLabel();
 st.ghost = ghost; st.setGhost = setGhost; st.keepGhost = keepGhost; st.trace = trace;   // for testing
 st.ghostReset = () => { trace.length = 0; traceId = new Date().toISOString(); if (ghost.on) setGhost(true); };
-const ghostGapText = () => {                               // as the pacer's gap: minus when the ghost is ahead
-  if (ghost.done) return 'done';
-  const t = Math.round(Math.abs(ghost.secs)); if (!t) return '0 s';
-  return (ghost.secs > 0 ? '−' : '+') + (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
-};
+const ghostGapText = () => ghost.done ? '—' : gapNum(ghost.secs);
 st.ghostResult = () => {
   if (!ghost.on || st.time - ghost.t0 < 30) return '';
   if (ghost.done) return 'You outlasted your ghost: its ride was shorter than yours';
@@ -4898,7 +4922,7 @@ function stepGhost(dt) {
 /* ---------- birds: a small flock wheeling over the road ahead, now and then a skein of geese crossing the sky far off,
    and a few small birds startled up from the verge as you come past. Dark shapes with wings that beat and glide. They go to
    roost after dark on Lakeside Pass, and stay away from Night Shift and the Christmas game. ---------- */
-const birdStep = PORT || GAME ? null : (() => {
+const birdStep = PORT || GAME || USERW ? null : (() => {
   const N = 30, wingU = { value: 0 };
   // one bird, facing +z: a slim body, a tail, and two long wings swept back, each made of an inner and an outer part
   const P = [], W = [], I = [], v = (x, y, z, w = 0) => { P.push(x, y, z); W.push(w); return P.length / 3 - 1; };
@@ -5080,9 +5104,11 @@ function stepLap(dt) {
   if (show && (lap.gapT = (lap.gapT || 0) - dt) <= 0) {
     lap.gapT = 1;
     const T = targetTable(), gap = T ? timeAt(T, p) - lap.t : null, quiet = gap === null || lap.t < 20 || gap < -60, n = quiet ? 0 : Math.round(gap);
-    $('lg-n').textContent = quiet ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' s';
+    // the number is only the gap; the words under it say which side of it you are, as the pacer's and the ghost's do
+    const name = targetName(); lap.word = quiet ? '' : n > 0 ? 'ahead of ' + name : n < 0 ? 'behind ' + name : 'level with ' + name;
+    $('lg-n').textContent = quiet || !n ? '—' : Math.abs(n) + ' s';
     lg.classList.toggle('gold', !quiet && n >= 0);
-    const name = targetName(); $('lg-l').textContent = name[0].toUpperCase() + name.slice(1);
+    $('lg-l').textContent = lap.word || name[0].toUpperCase() + name.slice(1);
     $('lg-t').textContent = `Lap ${lap.n} · ${clockTime(lap.t)}`;
     if (!gaze.yaw && !gaze.pitch) { hudEdge.set(0.24, 0.03, -0.11); rig.localToWorld(hudEdge).project(camera);            // never over the right-hand hood: in a narrow window it moves up above the bars
     lg.classList.toggle('high', innerWidth - 30 - (hudEdge.x * 0.5 + 0.5) * innerWidth < 150); }
@@ -5191,7 +5217,7 @@ const SCENE_PLAN = SEASON ? [['golden', 1e9]] : ALPINE ? [['alpine', 260], ['sno
   const NEW = [
     { id: 'alpine-winter', p: 'alpine-winter', name: 'Alpine Pass, winter evening', text: 'The same climb under snow at dusk. A lamplit village, lanterns up every bend, and a fire burning at the top.', go: '?theme=alpine-winter', here: EVENING },
     { id: 'alpine-pass', p: 'alpine-pass', name: 'Alpine Pass', text: 'A gravel track over a mountain at sunrise. Eight hairpins, first snow at the top, golden larches on the way down.', go: '?theme=alpine-pass', here: GRAVEL && !EVENING },
-    { id: 'lakeside', p: 'lakeside', name: 'Lakeside Pass', text: 'A lake road and a mountain pass in autumn. Each lap the evening goes on.', go: '?theme=lakeside', here: PASS && !GRAVEL },
+    { id: 'lakeside', p: 'lakeside', name: 'Lakeside Pass', text: 'A lake road and a mountain pass in autumn. Each lap the evening goes on.', go: '?theme=lakeside', here: LAKESIDE },
     { id: 'coast', p: 'coast', name: 'Atlantic Coast', text: 'A clifftop road at dusk with a storm coming in off the sea.', go: '?theme=coast', here: COAST },
     { id: 'seasons', p: 'seasons', name: 'The Four Seasons', text: 'A country lane through the year. Each lap is one season.', go: '?season=autumn', here: YEARLANE },
     ...(xmasOn ? [{ id: 'christmas-' + yr, p: null, name: 'Alps at Christmas', text: 'The valley under snow at dusk, with lights in the trees and a star over the mountains.', go: '?theme=christmas', here: XMAS }] : [])
@@ -5204,7 +5230,7 @@ const SCENE_PLAN = SEASON ? [['golden', 1e9]] : ALPINE ? [['alpine', 260], ['sno
   const dots = () => { const left = NEW.filter(c => c.p && seen[c.id] !== 'done'); $('course').classList.toggle('new', left.length > 0); for (const b of $('places').children) b.classList.toggle('new', left.some(c => c.p === b.dataset.p)); };
   dots();
   const c = NEW.find(c => !seen[c.id] || seen[c.id] === 'shown'), card = $('newcourse');
-  if (c && SCENERY === null) {
+  if (c && SCENERY === null && !USERW) {
     let fade = null;
     const close = how => { clearTimeout(fade); seen[c.id] = how; save(); dots(); card.classList.remove('on'); setTimeout(() => { card.hidden = true; }, 900); };
     setTimeout(() => {
@@ -5459,8 +5485,20 @@ const physics = (v, climb, dt) => {
 };
 
 /* ---------- ride together: friends on the same road, by a private link (together.js) ---------- */
-if (!GAME && !PORT && SCENERY === null && !STILL) st.group = createTogether({ st, at, mkPose, LEN, LANE, THREE, scene, camera, buildRider, toast, physics, merge: mergeGeometries, touch: TOUCH,
-  lanes: GRAVEL ? [1.7, 0.85] : [0.9, 1.7], cad: cadNow, pacerGap: () => pacer.on ? pacer.gap : null, bike: () => bike.dev, devices: setDevices,
+// your own world: the road goes to it once it is made; problems with it are shown, ready to hand to whoever made it; and its folder is watched
+if (USERW) {
+  passW.setRoad(P, LEN, LANE); st.world = passW;                      // (for testing)
+  const ui = myWorlds.panel({ toast, current: USERW, closeAll: () => { setMenu(false); setDevices(false); setWorkouts(false); $('help').hidden = true; $('places').hidden = true; } });
+  window.worldErr = ui.err; window.worldsUi = ui; for (const t of worldErr) ui.err(t);
+  $('course').textContent = st.place + ' ▾';
+  myWorlds.watch(myWorld, { say: ui.err, changed: async files => {
+    $('world-err').hidden = true; const how = await passW.reload(files);
+    if (how === 'route') { toast('The route changed: starting the ride again'); setTimeout(() => location.reload(), 1200); }
+    else if (how === 'ok') toast('World reloaded'); } });
+}
+if (!window.openWorlds) window.openWorlds = async () => { const m = await import('./my-worlds.js?v=1'); if (!window.worldsUi) window.worldsUi = m.panel({ toast, current: USERW, closeAll: () => { setMenu(false); setDevices(false); setWorkouts(false); $('help').hidden = true; $('places').hidden = true; } }); window.worldsUi.show(true); };
+if (!GAME && !PORT && !USERW && SCENERY === null && !STILL) st.group = createTogether({ st, at, mkPose, LEN, LANE, THREE, scene, camera, buildRider, toast, physics, merge: mergeGeometries, touch: TOUCH,
+  lanes: GRAVEL ? [1.7, 0.85] : [0.9, 1.7], roadW: GRAVEL ? 3.4 : 7, roadMid: GRAVEL ? 0 : 0, cad: cadNow, pacerGap: () => pacer.on ? pacer.gap : null, bike: () => bike.dev, devices: setDevices,
   closeAll: () => { setMenu(false); setDevices(false); setWorkouts(false); $('help').hidden = true; $('places').hidden = true; } });
 
 function tick() {
@@ -5524,7 +5562,7 @@ function tick() {
   if (st.group) st.group.step(dt);
   stepLap(dt);
   if (stepDay) stepDay(dt);
-  if (birdStep) birdStep(dt, EVENING || PASS && !GRAVEL && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
+  if (birdStep) birdStep(dt, EVENING || LAKESIDE && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
   if (!PASS) stepWeather(dt);
   rainU.uVel.value.copy(pose.t).multiplyScalar(st.v);
 
@@ -5566,14 +5604,14 @@ function tick() {
     $('h-di').textContent = (st.dist / 1000).toFixed(2);
     if (st.stream && st.stream.on) {                         // the strip for viewers: who and where, then how it is going
       $('sb-a').textContent = [st.stream.name, st.place, 'Lap ' + lap.n].filter(Boolean).join(' · ');
-      const g = $('lg-n').textContent, tg = !$('lapgap').hidden && g !== '—' ? (g[0] === '+' ? g.slice(1) + ' ahead of ' : g[0] === '−' ? g.slice(1) + ' behind ' : 'level with ') + $('lg-l').textContent : '';
+      const g = $('lg-n').textContent, tg = !$('lapgap').hidden && lap.word ? (g === '—' ? '' : g + ' ') + lap.word : '';
       $('sb-b').textContent = [st.power.toFixed(0) + ' W', (st.v * 3.6).toFixed(0) + ' km/h', (grade >= 0 ? '+' : '') + grade.toFixed(1) + ' %', tg].filter(Boolean).join(' · ');
     }
     drawWork();
     { const b = hrNow(), c = cadNow(); $('h-hr').hidden = !hrm.dev; if (hrm.dev) $('h-bpm').textContent = b || '–'; $('h-cad').hidden = c === null; if (c !== null) $('h-rpm').textContent = Math.round(c); }
     $('h-gear').hidden = $('gearrow').hidden = $('hills').hidden = !bike.point || wo.on; // gears and hills only mean something while a trainer is taking the gradient
-    $('h-pacer').hidden = !pacer.on; if (pacer.on) $('h-gap').textContent = gapText();
-    $('h-ghost').hidden = !ghost.on; if (ghost.on) $('h-ggap').textContent = ghostGapText();
+    $('h-pacer').hidden = !pacer.on; if (pacer.on) { $('h-gap').textContent = gapText(); $('h-pw2').textContent = gapSide(pacer.secs, 'the ' + pacer.watts + ' W pacer'); $('h-pacer').classList.toggle('lead', Math.round(pacer.secs) < 0); }
+    $('h-ghost').hidden = !ghost.on; if (ghost.on) { $('h-ggap').textContent = ghostGapText(); $('h-ghost').querySelector('span').textContent = ghost.done ? 'ghost has finished' : gapSide(ghost.secs, 'ghost'); }
     $('pwrrow').hidden = !!bike.dev || !TOUCH;              // the power slider only with no trainer to read and no keys to press;
     $('pwrkeys').hidden = !!bike.dev || TOUCH;              // with a mouse and keys, plus and minus buttons instead;
     $('connrow').hidden = !!bike.dev;                       // and until a bike is connected, the way to connect one
@@ -5600,12 +5638,12 @@ function tick() {
   if (PASS) {
     const sv = (st.s - passW.view + LEN) % LEN;                                       // at the top, a look out over the lake
     if (GRAVEL ? sv > 14 && sv < 40 : sv > LEN - 45 && sv < LEN - 20) { if (!passW.looked && !gaze.held && !gaze.far && !STILL) { passW.looked = true; gaze.glance = -0.7; gaze.left = 4.5; } } else passW.looked = false;      // (on the Alpine Pass, just after the hut, out over the valley)
-    passW.step(dt, st.dist / LEN + (+QS.get('lap') || 0), STILL ? 0 : st.v);
+    passW.step(dt, st.dist / LEN + (+QS.get('lap') || 0), STILL ? 0 : st.v, st.s, st.time, grade);
   }
   if (st0.seaN) st0.seaN.offset.set(uTime.value * 0.009, uTime.value * 0.016);      // the swell moves
   if (PASS) passW.render(); else composer.render();
   if (first && !$('loading').classList.contains('hint')) { $('loading').classList.add('hint'); $('loadmsg').textContent = 'Ready · click to ride'; }   // the world is built: say so, and that a click skips the wait
-  if (first && performance.now() >= (window.quoteUntil || 0)) { first = false; $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 900); }
+  if (first && performance.now() >= (window.quoteUntil || 0) && !(USERW && passW.busy && performance.now() < 60000)) { first = false; $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 900); }
   requestAnimationFrame(tick);
 }
 tick();
```

### `world-kit/starter/world.js` (complete)

```js
// The starter world for Golden Hour Ride (world kit version 1).
// Rolling green hills under a late-afternoon sky, a grey road with a dashed centre line, and trees, all made in code.
// Copy this folder and change it. Everything it uses is described in KIT.md.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const name = 'Starter hills';

const SUN = new THREE.Vector3(0.55, 0.32, -0.77).normalize();      // where the light comes from: low, for long shadows
export const look = { sun: SUN.toArray(), sunColour: '#ffe0b8', sunStrength: 1, sky: '#b4c8ee', ground: '#5b6a3c', fog: '#c8d3dc', fogDensity: 0.00085, sounds: 'birds' };

export default async function build(kit) {
  const { scene, camera, renderer, road } = kit, rand = kit.random(7);
  renderer.toneMappingExposure = 0.8;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  camera.far = 12000; camera.updateProjectionMatrix();

  /* ---------- light and sky ---------- */
  const sun = new THREE.DirectionalLight(look.sunColour, 3.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 600 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(look.sky, look.ground, 1.5));
  const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
  sky.material.uniforms.turbidity.value = 4; sky.material.uniforms.rayleigh.value = 1.4;
  sky.material.uniforms.mieCoefficient.value = 0.006; sky.material.uniforms.mieDirectionalG.value = 0.8; sky.material.uniforms.sunPosition.value.copy(SUN);
  scene.fog = new THREE.FogExp2(look.fog, look.fogDensity);

  /* ---------- the ground: hills, which flatten to meet the road ---------- */
  // a smooth noise, so the hills have no seams
  const perm = Array.from({ length: 512 }, () => 0), base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [base[i], base[j]] = [base[j], base[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x, y) => { const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y); const u = fade(x), v = fade(y), a = perm[X] + Y, b = perm[X + 1] + Y;
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(grad(perm[a], x, y), grad(perm[b], x - 1, y), u), THREE.MathUtils.lerp(grad(perm[a + 1], x, y - 1), grad(perm[b + 1], x - 1, y - 1), u), v); };
  const hills = (x, z) => 38 + 55 * noise(x / 900, z / 900) + 18 * noise(x / 260 + 7, z / 260) + 4 * noise(x / 60, z / 60 + 3);
  // near the road the ground is the road's height, a little lower; further off it rises or falls to the hills
  // (flat for 12 m each side, and a little below the road, so the ground never pokes through it on a bend)
  const ground = (x, z) => { const n = road.near(x, z), k = THREE.MathUtils.smoothstep(n.d, 12, 90); return THREE.MathUtils.lerp(n.y - 0.35, hills(x, z), k); };

  // one big sheet, fine near the middle where the road is, reaching 5 km out to the horizon
  const box = new THREE.Box3().setFromPoints(road.points), mid = box.getCenter(new THREE.Vector3()), reach = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 + 5000;
  const n = 512, geo = new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Math.PI / 2), pos = geo.attributes.position, col = [];
  const warp = u => Math.sign(u) * Math.pow(Math.abs(u), 2.2);             // more rows near the road, fewer far off
  const grass = new THREE.Color('#6f9440'), dry = new THREE.Color('#b0a860'), deep = new THREE.Color('#4c6a30'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = mid.x + warp(pos.getX(i) * 2) * reach, z = mid.z + warp(pos.getZ(i) * 2) * reach, y = ground(x, z);
    pos.setXYZ(i, x, y, z);
    c.copy(grass).lerp(dry, THREE.MathUtils.clamp(noise(x / 300 + 11, z / 300) * 1.4 + 0.3, 0, 1) * 0.6).lerp(deep, THREE.MathUtils.clamp(noise(x / 120, z / 120 + 5), 0, 1) * 0.5);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); land.receiveShadow = true; scene.add(land);

  /* ---------- the road: a ribbon straight from the road's own points ---------- */
  const W = road.width, rp = [], ruv = [], ri = [], pose = { p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }, steps = Math.ceil(road.length / 2);
  for (let i = 0; i <= steps; i++) {
    const s = i / steps * road.length; road.at(s, pose);
    for (const side of [-1, 1]) { const q = pose.p.clone().addScaledVector(pose.r, side * W / 2); rp.push(q.x, pose.p.y + 0.02, q.z); ruv.push(side < 0 ? 0 : 1, s / W); }
    if (i < steps) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }      // wound so the surface faces up
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2)); rg.setIndex(ri); rg.computeVertexNormals();
  // the surface: grey with grain, white edges and a dashed centre line, drawn on a small canvas
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#55575a'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 2500; i++) { const v = 70 + rand() * 40; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(rand() * 128, rand() * 256, 1.5, 1.5); }
  g.fillStyle = '#e8e6df'; g.fillRect(4, 0, 3, 256); g.fillRect(121, 0, 3, 256); g.fillRect(62.5, 0, 3, 128);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1 / 2); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const tarmac = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })); tarmac.receiveShadow = true; scene.add(tarmac);

  /* ---------- trees: two shapes, many copies, kept off the road ---------- */
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 3, 6).translate(0, 1.5, 0), crown = new THREE.ConeGeometry(2.2, 7, 8).translate(0, 6, 0), round = new THREE.IcosahedronGeometry(2.8, 1).translate(0, 5, 0);
  const wood = new THREE.MeshStandardMaterial({ color: '#4a3826', roughness: 1 }), pine = new THREE.MeshStandardMaterial({ color: '#2f4a25', roughness: 0.9, flatShading: true }), leaf = new THREE.MeshStandardMaterial({ color: '#4d6a2a', roughness: 0.9, flatShading: true });
  const COUNT = 2600, spots = [];
  for (let tries = 0; spots.length < COUNT && tries < COUNT * 20; tries++) {
    const s = rand() * road.length, side = rand() < 0.5 ? -1 : 1, off = 10 + Math.pow(rand(), 1.6) * 900; road.at(s, pose);
    const x = pose.p.x + pose.r.x * side * off + (rand() - 0.5) * 40, z = pose.p.z + pose.r.z * side * off + (rand() - 0.5) * 40;
    if (road.near(x, z).d < 9 || noise(x / 220, z / 220 + 9) < -0.05) continue;           // never on the road, and in clumps and woods, not everywhere
    spots.push([x, ground(x, z), z, 0.7 + rand() * 0.7, rand() * Math.PI * 2, rand() < 0.65]);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), at = new THREE.Vector3();
  const pines = spots.filter(s => s[5]), others = spots.filter(s => !s[5]);
  for (const [list, top, mat] of [[pines, crown, pine], [others, round, leaf]]) {
    const t1 = new THREE.InstancedMesh(trunk, wood, list.length), t2 = new THREE.InstancedMesh(top, mat, list.length);
    list.forEach(([x, y, z, k, a], i) => { m.compose(at.set(x, y - 0.2, z), q.setFromAxisAngle(up, a), sc.set(k, k * (0.85 + (i % 7) * 0.05), k)); t1.setMatrixAt(i, m); t2.setMatrixAt(i, m); });
    for (const t of [t1, t2]) { t.castShadow = true; t.receiveShadow = true; scene.add(t); }
  }

  /* ---------- each frame: the sun's shadows follow the rider ---------- */
  kit.onFrame(() => {
    sun.target.position.copy(camera.position); sun.position.copy(camera.position).addScaledVector(SUN, 300);
  });
}
```

### `world-kit/KIT.md` (complete)

~~~~markdown
# Golden Hour Ride world kit (version 1)

This file is for an AI assistant (or a person) making a world for **Golden Hour Ride**, an indoor cycling game that runs in a web browser at https://golden-hour-ride.space.fast/. Read all of it before you start.

A world is the place someone rides through: the ground, the road surface, the sky, the light, trees, buildings, water, whatever you like. The game does everything else: it reads the rider's smart trainer, works out their speed from their power and the hills, runs workouts, counts laps, and draws the handlebars, the numbers and any other riders on top of your world.

## What you are making

A **folder** containing:

- `world.js` (required): a JavaScript module, described below.
- Any other files it uses: other `.js` modules, pictures (`.png`, `.jpg`, `.webp`), 3D models (`.glb` only), `.json` data. Up to 300 files and 80 MB in all.

The rider opens the folder in the game: **Course → Your worlds… → Open a world folder**. The world is copied into their browser and nowhere else. Nobody else can see it.

In Chrome and Edge the game keeps watching the folder while they ride: every time a file in it is saved, the world loads again in place, in a second or so. So the way to work is: change a file, save, look at the ride, repeat.

For what a finished world can look like, see `example/world.js` (Loch at dusk, https://golden-hour-ride.space.fast/world-kit/example/loch-at-dusk.zip: evening haze, a calm loch, dense swaying grass (real branched blades built from geometry along the verges where the rider looks, tufts on crossed cards further off), Scots pines, dry-stone dykes, a country road with ragged edges, sunbeams through the trees and a film-like finish. On a long ride the evening passes (it uses `state.time` and tells the game with `kit.light()`), and now and then something happens that the rider may only see once: deer crossing, a heron, a ferry, a rainbow, geese. It uses photo textures from its `textures` folder where they help most, and falls back to patterns drawn in code when world.js is used on its own). Start from `starter/world.js` in this kit (https://golden-hour-ride.space.fast/world-kit/starter/world.js). It is a complete, working world (grassy hills, a road, trees, a sky) written only with what this file describes. Copy it into a new folder and change it.

## Where your world runs, and what it cannot do

Your world runs in a sandboxed frame underneath the game, with no access to anything else. In practice:

- **three.js r160 is the only library.** Import it as `three`, and its add-ons as `three/addons/...` (for example `import { Sky } from 'three/addons/objects/Sky.js'`). Nothing else can be imported from the internet.
- **No network.** `fetch`, `XMLHttpRequest`, WebSockets and images from web addresses are all blocked. Everything your world uses must be a file in its folder, or made in code.
- **No storage.** `localStorage`, `sessionStorage`, cookies and IndexedDB are not available (they throw). Your world starts the same way every time.
- **No sound.** The game plays the wind, tyres and background sounds; you can choose which background in `look` (below).
- **No input.** The rider never clicks or types in your world. You find out what is happening from `kit.state`.
- **No compressed-asset decoders.** Draco, Meshopt and Basis/KTX2 decoders need files from the internet, so they will not load. Use plain `.glb` models and ordinary pictures.
- **Do not draw the rider, a bicycle, handlebars, numbers or any text on screen.** The game draws those.

## world.js

```js
import * as THREE from 'three';

export const name = 'Highland Glen';            // shown in the course menu. Up to 40 characters.

export const look = {                            // optional: how your world is lit, so the game can light the handlebars and other riders to match
  sun: [0.4, 0.5, -0.7],                         // the direction the sunlight comes from, [x, y, z]. It does not need to be normalised.
  sunColour: '#ffd6a0',                          // colours are '#rrggbb'
  sunStrength: 1,                                // 0 (night) to 3. 1 is a clear afternoon.
  sky: '#a9c4ee', ground: '#5a6b3a',             // the fill light from above and from below
  fog: '#c9d6e0', fogDensity: 0.0012,            // optional: the same fog colour and density you use, for riders far away
  sounds: 'birds',                               // the background the game plays: 'birds', 'pines', 'sea', 'winter' or 'none'
};

export const route = null;                       // optional: your own road (see "The road"). Leave it out to use the game's.

export default async function build(kit) {       // called once, after the road is known. May be async: the ride waits for it.
  const { scene, camera, renderer, road } = kit;
  // ... add your world to kit.scene ...
  kit.onFrame((state, dt) => { /* move water, clouds, flags... */ });
}
```

`build` may take a few seconds. The game shows its loading screen until it returns (up to a minute).

## The kit

`build(kit)` is given:

| | |
|---|---|
| `kit.THREE` | three.js, the same as `import * as THREE from 'three'` |
| `kit.scene` | a `THREE.Scene`. Add everything to it. It starts empty: no lights, no sky, no fog. |
| `kit.camera` | the rider's eyes. The game moves it every frame. Do not move it yourself; you may change `camera.far` (it starts at 20000 m). |
| `kit.renderer` | a `THREE.WebGLRenderer`, already full screen, with ACES filmic tone mapping and sRGB output. Change `toneMappingExposure`, shadows and so on as you like. |
| `kit.road` | the road (below) |
| `kit.state` | what is happening now: `s` (metres along the road, 0 to `road.length`), `lap` (laps ridden, with the fraction: 2.5 is halfway round the third lap), `speed` (metres a second), `time` (seconds of riding), `gradient` (percent, uphill positive), `dt` (seconds since the last frame) |
| `kit.onFrame(fn)` | `fn(state, dt)` is called every frame before drawing |
| `kit.setRender(fn)` | to draw the picture yourself, for example with an `EffectComposer`: `fn(dt)` is then called every frame instead of `renderer.render(scene, camera)`. The kit resizes the renderer and camera when the window changes size; resize your composer yourself with `addEventListener('resize', ...)`. The example world does this. |
| `kit.file(name)` | an address for a file in the world's folder (for loaders): `new GLTFLoader().load(kit.file('models/barn.glb'), ...)`. `null` if there is no such file. |
| `kit.texture(name, options)` | a `THREE.Texture` from a picture in the folder, ready to repeat. `options.repeat` is a number or `[x, y]`; `options.srgb` is `true` (colour pictures, the default) or `false` (normal, roughness and other data maps). |
| `kit.random(seed)` | a function giving repeatable random numbers from 0 to 1, so the world is the same every time |
| `kit.light(look)` | tells the game a new `look`, if your light changes as the rider goes round (sunset, a storm) |
| `kit.version` | `1` |

## Making a world worth riding

People ride the same world for hours, so give it life that rewards being there, not points or prizes:

- **Let time pass.** `state.time` is the seconds ridden so far. Change the light slowly over a long ride (a sunset, dusk, the stars coming out, morning mist lifting) and call `kit.light(look)` every few seconds so the game lights the handlebars and other riders the same. Stop changing before it gets too dark to ride.
- **Rare moments.** Every few minutes, something small and real that the rider may only see once: animals crossing ahead, a bird lifting off, a boat or a train going by, a passing shower. Put them ahead of the rider (`road.at(state.s + 60)`), never block the road, and don't repeat one until the others have happened.

## The road

Units are metres. `y` is up. The road is a closed loop.

`kit.road` has:

- `road.length`: the length of one lap, in metres.
- `road.at(s)`: where the road is at `s` metres along it (any number; it wraps round). Gives `{ p, t, r }`: `p` the centre line (a `Vector3`), `t` the direction of travel (unit, may tilt up or down), `r` the direction to the rider's right (unit, level). Pass a second argument to reuse an object: `road.at(s, pose)`.
- `road.near(x, z)`: the nearest point of the road to a place on the map: `{ d, s, y, side }`, where `d` is the distance across the ground in metres, `s` where along the road it is, `y` the road's height there, and `side` `1` on the right of the road, `-1` on the left. Fast enough to call hundreds of thousands of times while building.
- `road.points`: the centre line, a point every 1.5 m (an array of `Vector3`).
- `road.lane`: where the rider rides, across the road from the centre line, in metres (negative is left of centre). The camera is at `road.at(s).p + r * lane`, about 1.5 m above the road.
- `road.width`: 7. A road this wide fits the game. Make yours 5 to 9 m; a track can be narrower, down to about 4 m.

**Your road surface must follow `road.at(s).p` closely**: its centre on the centre line and its height within a few centimetres of `p.y`, or the rider will seem to float or sink. The surest way is a ribbon mesh built straight from `road.points`, as the starter does. Make the ground meet the road's edges and fall below it under the road, so the ground never pokes through.

**Without a route**, `kit.road` is the game's own valley loop: about 3.3 km round, heights between about 22 and 60 m, slopes up to about 10%, all within 600 m of the middle (0, 0). It winds around the middle with the middle of the loop on the rider's right, so the land inside the loop is always to their right and the open country outside it to their left.

**Find out the shape from `road.points`, not from these numbers.** For example: the lowest and highest points, the box around it, which side of the road is open, or the furthest the road reaches in some direction (to put a lake, the sea or a town beyond it). `road.near(x, z)` tells you which side of the road a place is on. The rider looks straight down the road, with a field of view of about 62° (up to about 77° at speed), and can drag the picture to turn their head up to 120° either way, so the view to the side matters too, but less. Remember the rider sits low on the road: hills next to the road hide anything behind them, so if something should be seen from the saddle (water, a view), keep the ground between it and the road low.

**With a route**, export `route` as an array of points, each `[x, height, z]` in metres, going round the loop once in the direction it is ridden:

- At least 8 points, at most 20000, all within 30 km of (0, 0) and with heights within 9 km.
- Do not repeat the first point at the end: the game joins the last point back to the first.
- The game draws a smooth curve through the points. Sharp corners become tight bends; keep corners gentle and points no closer than about 10 m.
- Keep slopes realistic: under 10% mostly, 15% at most. The rider feels them through their trainer.
- `kit.road` is then made from your route, so build everything from `kit.road`, not from your own copy of the points.
- If the route changes while the rider is riding it, the ride starts again from the beginning.

To make a route from a real ride (GPX, TCX or FIT file): take each point's latitude, longitude and elevation, choose a point near the middle (lat0, lon0), and use `x = (lon - lon0) * 111320 * cos(lat0 in radians)`, `z = -(lat - lat0) * 110574`, height = elevation. Drop points closer than 10 m to the last kept one, and smooth the heights over about 50 m. A route that does not end where it began is joined straight back to the start, so prefer loops, or ride out and back.

## Colours, fog and time

- Colours in `look`, and anything else you write as `'#rrggbb'`, are the colours as they look on screen.
- In three.js r160 fog is added after tone mapping. A sky drawn with tone mapping will not quite meet fog of the same colour at the horizon. Either draw the sky with `toneMapped: false` and match its horizon colour to the fog by eye, or use `three/addons/objects/Sky.js` and choose a fog colour that matches what you see.
- Your own `ShaderMaterial` needs `fog: true` and the `fog_pars` and `fog_fragment` chunks to be fogged. If you change a built-in material with `onBeforeCompile`, also give it `customProgramCacheKey` (returning a fixed string), or three.js may share the wrong program between materials.
- `state.time` is riding time: it stops when the rider stops. `dt` is real time between frames (at most 0.1 s) and never stops, so add up `dt` for things that move on their own, like water and clouds.
- `camera.far` starts at 20000 m. A sky dome or sphere should follow the camera and fit inside `far`.
- Canvas drawing (`document.createElement('canvas')`, `CanvasTexture`) and Web Workers made from your own code work as usual. `console.log` shows in the browser's developer tools.

## Making it look good and run smoothly

The rider is pedalling, often for an hour, and the game must stay smooth on an ordinary laptop. Aim for 60 frames a second.

- Keep to roughly 2 million triangles in view and a few hundred draw calls. Use `InstancedMesh` for anything repeated (trees, rocks, fence posts, grass clumps).
- Textures up to 2048 × 2048. Photo-scanned textures make stone, bark, tarmac and ground look real close up: free ones under CC0 (public domain) come from Poly Haven (https://polyhaven.com) and ambientCG (https://ambientcg.com). Save the colour and normal maps (1k or 2k JPEG) in the world's folder, load them with `kit.texture()`, and use them for what the rider sees up close. Everything else, and anything that covers large areas, is better drawn in code (vertex colours, canvas textures, shaders), so the world stays small and does not look tiled.
- Use fog, or haze in your sky, to hide the far edge of the world. The rider sees a few kilometres at most.
- Keep the road clear: nothing taller than a kerb within 4.5 m of the centre line (walls, posts, trees), because the game draws other riders and a pacer across the road.
- Of everything you build, usually a third to a half is in view at once; aim for under 2 million triangles in view. To check what you draw, `renderer.info.render.triangles` and `renderer.info.render.calls` count the last frame.
- Put detail near the road, where the rider looks. Far away, simple hills and colour are enough.
- The ground needs to stretch beyond the horizon in every direction the rider can look (about 3 to 5 km past the road), or they will see its edge.
- Shadows look good but cost a lot: one `DirectionalLight` with a 2048 shadow map that follows the camera is plenty.
- The light: a sun (`DirectionalLight`), a sky fill (`HemisphereLight`), and a sky (`three/addons/objects/Sky.js`, or a big sphere with a gradient). With tone mapping, a sun intensity of about 2 to 4 and a hemisphere of about 0.5 to 1.5 is a good start.
- Make everything with `kit.random(seed)`, never `Math.random()`, so the world looks the same each time.
- Things that move bring a world to life: water, clouds, grass in the wind, a flag. Use `kit.onFrame`.

## When something goes wrong

If `world.js` fails to load or throws an error, the game carries on riding without it and shows the error message (with a line number when there is one) and a **Copy for your AI** button. The rider pastes it back to you. Errors inside `kit.onFrame` are reported in the same way.

If `world.js` takes longer than 20 seconds to load, or `build` more than a minute, the ride starts anyway.

## Before you hand it over, check

1. The folder has `world.js` with `export default` (a function taking `kit`), and `export const name`.
2. Nothing is fetched from the internet, and nothing is imported except `three` and `three/addons/...` and the world's own files (as `./other.js`).
3. The road surface follows `kit.road` and the ground never covers it.
4. There is ground, sky and light in every direction, and fog or haze hides the edge.
5. Repeated things use `InstancedMesh`.
6. Every file it uses is in the folder, and every name in `kit.file()` and `kit.texture()` matches a file exactly (names are case-sensitive, paths use `/`).
7. If there is a `route`: it is a loop, its points are `[x, height, z]` in metres, and its slopes are rideable.

Then tell the person: open Golden Hour Ride in Chrome or Edge, choose **Course → Your worlds… → Open a world folder**, and pick the folder.
~~~~

### `world-kit/index.html` at `5c49bcf` (complete; rewritten, not copied, see decision 8)

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>World kit · Golden Hour Ride</title>
<meta name="description" content="Describe a place to your AI, and ride it on your own bike. Make your own world for Golden Hour Ride. It stays on your computer.">
<meta property="og:title" content="Ride the world you imagine">
<meta property="og:description" content="Describe a place to your AI, and ride it on your own bike in Golden Hour Ride.">
<meta property="og:image" content="media/loch-poster.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<style>
  :root { --bg: #120e0b; --bg2: #1a1410; --ink: #f6efe7; --soft: rgba(246,239,231,.68); --faint: rgba(246,239,231,.42); --line: rgba(246,239,231,.13); --gold: #ffcf8f; --rose: #f0b2a8; --serif: "Instrument Serif", "Iowan Old Style", Georgia, serif; --sans: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; }
  * { box-sizing: border-box; }
  html { background: var(--bg); color: var(--ink); -webkit-font-smoothing: antialiased; }
  body { margin: 0; font: 17px/1.6 var(--sans); }
  a { color: var(--gold); text-underline-offset: 3px; }
  img, video { display: block; max-width: 100%; }
  .wrap { max-width: 1120px; margin: 0 auto; padding: 0 28px; }
  .kicker { font-size: 12px; letter-spacing: .22em; text-transform: uppercase; color: var(--gold); margin: 0 0 18px; font-weight: 600; }
  h1, h2 { font-family: var(--serif); font-weight: 400; letter-spacing: -.01em; margin: 0; }
  h2 { font-size: clamp(34px, 5vw, 54px); line-height: 1.05; }
  h2 em, h1 em { font-style: italic; color: var(--rose); }
  p { margin: 0 0 16px; color: var(--soft); }
  .btn { font: 600 15px/1 var(--sans); display: inline-flex; align-items: center; gap: 10px; border-radius: 999px; padding: 15px 24px; border: 1px solid rgba(246,239,231,.38); background: rgba(18,14,11,.35); color: var(--ink); text-decoration: none; cursor: pointer; backdrop-filter: blur(8px); transition: background .2s, transform .2s; }
  .btn:hover { background: rgba(246,239,231,.12); } .btn.gold { background: var(--gold); border-color: var(--gold); color: #2a1b0a; } .btn.gold:hover { background: #ffdcae; transform: translateY(-1px); }
  .btn:focus-visible, a:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }

  /* the opening: the world itself, riding */
  .hero { position: relative; min-height: min(100vh, 980px); display: flex; align-items: flex-end; overflow: hidden; isolation: isolate; }
  .hero video, .hero .poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; }
  .hero::after { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(18,14,11,.55) 0%, rgba(18,14,11,0) 28%, rgba(18,14,11,0) 48%, rgba(18,14,11,.78) 82%, var(--bg) 100%); }
  .hero .top { position: absolute; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: center; padding: 22px 28px; font-size: 14px; }
  .hero .top b { font-weight: 600; letter-spacing: .02em; } .hero .top a { color: var(--ink); text-decoration: none; opacity: .85; } .hero .top a:hover { opacity: 1; }
  .hero .inner { padding-bottom: clamp(48px, 9vh, 96px); width: 100%; }
  .hero h1 { font-size: clamp(52px, 9vw, 118px); line-height: .95; max-width: 11ch; text-shadow: 0 2px 40px rgba(0,0,0,.35); }
  .hero .lead { font-size: clamp(18px, 2vw, 22px); color: var(--ink); max-width: 34em; margin: 22px 0 30px; text-shadow: 0 1px 20px rgba(0,0,0,.5); }
  .hero .acts { display: flex; flex-wrap: wrap; gap: 12px; }
  .hero .credit { position: absolute; right: 28px; bottom: 22px; font-size: 12px; color: var(--faint); }

  section.wrap { padding-top: clamp(80px, 11vw, 136px); }
  .intro { display: grid; grid-template-columns: 1.05fr 1fr; gap: 56px; align-items: end; }
  .intro p { font-size: 19px; }

  /* the steps */
  .steps { list-style: none; margin: 56px 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; border-top: 1px solid var(--line); }
  .steps li { padding: 28px 26px 8px 0; border-right: 1px solid var(--line); } .steps li:last-child { border-right: 0; } .steps li + li { padding-left: 26px; }
  .steps .n { font-family: var(--serif); font-size: 64px; line-height: 1; color: var(--gold); display: block; margin-bottom: 18px; }
  .steps b { display: block; font-size: 18px; color: var(--ink); margin-bottom: 8px; font-weight: 600; } .steps span { color: var(--soft); font-size: 15.5px; }

  /* the message for your AI */
  .ask { display: grid; grid-template-columns: 0.9fr 1.1fr; gap: 56px; align-items: start; }
  .card { position: relative; border-radius: 22px; padding: 30px 30px 26px; background: linear-gradient(160deg, rgba(255,207,143,.14), rgba(240,178,168,.06) 60%, rgba(246,239,231,.03)); border: 1px solid rgba(255,207,143,.28); box-shadow: 0 30px 80px rgba(0,0,0,.35); }
  .card .who { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--faint); margin-bottom: 16px; } .card .who i { width: 8px; height: 8px; border-radius: 50%; background: var(--gold); }
  .card .msg { font-size: 17px; line-height: 1.65; color: var(--ink); white-space: pre-wrap; }
  .card .msg .fill { color: var(--gold); font-style: italic; }
  .card .msg .url { color: var(--soft); word-break: break-all; font-size: 15px; }
  .card .row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; padding-top: 22px; border-top: 1px solid var(--line); }
  .card .row a.btn { padding: 12px 18px; font-size: 14px; font-weight: 500; }
  .ideas { margin: 26px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 8px; } .ideas li { font-size: 14px; padding: 7px 13px; border-radius: 999px; border: 1px solid var(--line); color: var(--soft); }

  /* the views */
  .views { display: grid; grid-template-columns: 1.6fr 1fr; grid-template-rows: auto auto; gap: 16px; margin-top: 44px; }
  .views figure { margin: 0; position: relative; overflow: hidden; border-radius: 18px; background: var(--bg2); }
  .views figure:first-child { grid-row: span 2; } .views img { width: 100%; height: 100%; object-fit: cover; aspect-ratio: 16 / 9; transition: transform 1.2s cubic-bezier(.2,.7,.2,1); }
  .views figure:hover img { transform: scale(1.03); }
  .views figcaption { position: absolute; left: 18px; bottom: 14px; font-size: 13px; color: var(--ink); text-shadow: 0 1px 12px rgba(0,0,0,.7); }

  /* walled off */
  .walls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 44px; }
  .wall { padding: 28px 26px; border-radius: 18px; background: var(--bg2); border: 1px solid var(--line); }
  .wall svg { width: 28px; height: 28px; color: var(--gold); margin-bottom: 18px; } .wall b { display: block; font-size: 18px; margin-bottom: 8px; font-weight: 600; } .wall p { font-size: 15.5px; margin: 0; }

  .facts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 28px 56px; margin-top: 44px; }
  .facts b { display: block; color: var(--ink); font-weight: 600; margin-bottom: 4px; } .facts p { font-size: 15.5px; margin: 0; }

  .end { margin: clamp(80px, 12vw, 140px) 0 0; padding: 72px 0 0; border-top: 1px solid var(--line); text-align: center; }
  .end h2 { margin-bottom: 26px; } .end .acts { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  footer { padding: 72px 0 48px; font-size: 14px; color: var(--faint); text-align: center; } footer a { color: var(--soft); }

  @media (max-width: 900px) {
    .intro, .ask { grid-template-columns: 1fr; gap: 28px; }
    .steps { grid-template-columns: 1fr 1fr; } .steps li { border-right: 0; padding: 26px 0 10px !important; border-bottom: 1px solid var(--line); } .steps li:nth-child(odd) { padding-right: 18px !important; }
    .views { grid-template-columns: 1fr; } .views figure:first-child { grid-row: auto; }
    .walls { grid-template-columns: 1fr; } .facts { grid-template-columns: 1fr; gap: 22px; }
  }
  @media (max-width: 560px) { body { font-size: 16px; } .wrap { padding: 0 20px; } .hero .top { padding: 18px 20px; } .hero .credit { display: none; } .steps { grid-template-columns: 1fr; } .card { padding: 24px 20px 20px; } }
  @media (prefers-reduced-motion: reduce) { .hero video { display: none; } .views img, .btn { transition: none; } }
</style>
</head>
<body>

<header class="hero">
  <img class="poster" src="media/loch-poster.jpg" alt="">
  <video id="film" src="media/loch.mp4" poster="media/loch-poster.jpg" autoplay muted loop playsinline preload="metadata" aria-label="Riding along a Highland sea loch at sunset, in a world made with the kit"></video>
  <div class="top"><b>Golden Hour Ride</b><a href="../">Ride now →</a></div>
  <div class="wrap inner">
    <p class="kicker">The world kit</p>
    <h1>Ride the world you <em>imagine</em></h1>
    <p class="lead">Describe a place to your AI, and ride it on your own bike. A Highland loch at dusk, a desert canyon, the lanes where you grew up: your AI builds the world, and Golden Hour Ride does the riding.</p>
    <div class="acts"><a class="btn gold" href="#message">Get the message for your AI</a><a class="btn" href="#how">How it works</a></div>
  </div>
  <span class="credit">Loch at dusk, made with the kit</span>
</header>

<main>
  <section class="wrap" id="how">
    <div class="intro">
      <h2>Four steps from an idea to <em>the open road</em></h2>
      <p>Your AI writes the world: the land, the light, the trees, the water. The game does everything else: your trainer, the climbs you feel through the pedals, workouts, laps and ride files. Making a world takes a few minutes; making it beautiful takes as long as you like.</p>
    </div>
    <ol class="steps">
      <li><span class="n">1</span><b>Give your AI the kit</b><span>Copy the message below into Claude, ChatGPT or any AI that writes code, and describe your place.</span></li>
      <li><span class="n">2</span><b>Save it in a folder</b><span>A world is a folder with a file called world.js, and any pictures it uses.</span></li>
      <li><span class="n">3</span><b>Open it in the game</b><span>In Chrome or Edge: Course → Your worlds… → Open a world folder. You're riding it.</span></li>
      <li><span class="n">4</span><b>Change it as you ride</b><span>Ask for a change and save. The world reloads in place, mid-ride. Problems come with a button to copy them back to your AI.</span></li>
    </ol>
  </section>

  <section class="wrap" id="message">
    <div class="ask">
      <div>
        <p class="kicker">The message for your AI</p>
        <h2>Paste this, then <em>dream a little</em></h2>
        <p style="margin-top:22px">The message points your AI at the kit: the rules a world follows, and a starter world to build from. If your AI can't open web addresses, download the two files and attach them instead.</p>
        <ul class="ideas" aria-label="Ideas"><li>A Highland loch at dusk</li><li>Desert canyon under stars</li><li>Cherry blossom lanes</li><li>A Dutch polder in spring</li><li>Snowy pine forest</li><li>The road home</li></ul>
      </div>
      <div class="card">
        <div class="who"><i></i>Your message</div>
        <div class="msg" id="msg">Please make me a world for Golden Hour Ride, an indoor cycling game.

Read the world kit first:
<span class="url">https://golden-hour-ride.space.fast/world-kit/KIT.md</span>
Start from the starter world:
<span class="url">https://golden-hour-ride.space.fast/world-kit/starter/world.js</span>

The world I'd like: <span class="fill">[the place, the time of day, the weather, what's along the road]</span>

Give me the finished files to save in one folder.</div>
        <div class="row"><button class="btn gold" id="copy">Copy the message</button><a class="btn" href="KIT.md" download>KIT.md</a><a class="btn" href="starter/world.js" download="world.js">Starter world.js</a></div>
      </div>
    </div>
  </section>

  <section class="wrap">
    <p class="kicker">Made with the kit</p>
    <h2>Loch at <em>dusk</em></h2>
    <p style="margin-top:22px;max-width:40em">A single-track road above a Highland sea loch as the sun goes down, in late autumn: moor grass, heather and bracken, Scots pines and birches turning gold, dry-stone dykes, telegraph poles and passing places, the lamps lit in the crofts. Ride for long enough and the sun goes down, the lights come on across the loch and the first stars come out; now and then you might see red deer cross the road, a heron lift off, the ferry go by, or a rainbow over the mountains. It uses only what the kit gives any AI, plus a handful of free photo textures of stone, bark, tarmac and grass. <a href="example/loch-at-dusk.zip" download>Download it</a> (5 MB), unzip it, and open the folder in Your worlds.</p>
    <div class="views">
      <figure><img src="media/loch-1.jpg" alt="The low sun behind Scots pines above the loch, a dry-stone dyke beside a bending road" loading="lazy"><figcaption>The sun going down over the loch</figcaption></figure>
      <figure><img src="media/loch-2.jpg" alt="A narrow road through Scots pines, snowy mountains beyond" loading="lazy"><figcaption>Through the pines</figcaption></figure>
      <figure><img src="media/loch-3.jpg" alt="Long tree shadows across cracked tarmac, the sun glowing over a hillside of moor grass" loading="lazy"><figcaption>Long shadows at sunset</figcaption></figure>
    </div>
  </section>

  <section class="wrap">
    <p class="kicker">Walled off</p>
    <h2>Your world is <em>yours alone</em></h2>
    <div class="walls">
      <div class="wall"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><b>It stays on your computer</b><p>Your world is kept in your browser and nowhere else. Nobody else can see it, and nothing is uploaded.</p></div>
      <div class="wall"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><b>It can't reach anything else</b><p>A world runs walled off from the game. It can't touch your trainer, your settings, your Strava or the internet.</p></div>
      <div class="wall"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.6 5.6L20 9.5l-4 4 1 5.5-5-2.8-5 2.8 1-5.5-4-4 5.4-.9z"/></svg><b>Your AI, your way</b><p>Use whichever AI you like. Any cost of making a world is between you and your AI; the game and the kit are free.</p></div>
    </div>
  </section>

  <section class="wrap">
    <p class="kicker">Good to know</p>
    <div class="facts">
      <div><b>Your own road, or ours</b><p>A world can use the game's own valley loop, or bring its own route, even one made from a ride you've done: your AI can turn a GPX file into a route.</p></div>
      <div><b>Everything else still works</b><p>Your trainer, workouts, the pacer, your ghost, laps and ride files all work in your own worlds.</p></div>
      <div><b>Private, for now</b><p>Worlds can't be shared yet, and group rides stay on the game's own courses. Sharing is next.</p></div>
      <div><b>Best in Chrome or Edge</b><p>Other browsers can open a world, but can't watch the folder and reload it as you change it.</p></div>
    </div>
  </section>

  <div class="wrap end">
    <h2>Where will you <em>ride tonight?</em></h2>
    <div class="acts"><a class="btn gold" href="#message">Get the message for your AI</a><a class="btn" href="../">Open Golden Hour Ride</a></div>
  </div>
</main>
<footer>Golden Hour Ride · World kit version 1 · <a href="KIT.md">KIT.md</a></footer>

<script>
  // the film plays only while it is on screen, and not at all for those who prefer less motion
  const film = document.getElementById('film');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) film.removeAttribute('autoplay'), film.pause();
  else new IntersectionObserver(([e]) => { e.isIntersecting ? film.play().catch(() => {}) : film.pause(); }).observe(film);
  document.getElementById('copy').addEventListener('click', async e => {
    const b = e.currentTarget, t = document.getElementById('msg').innerText;
    try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; }
    catch { const r = document.createRange(); r.selectNodeContents(document.getElementById('msg')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Press ⌘C or Ctrl+C'; }
    setTimeout(() => { b.textContent = 'Copy the message'; }, 2500);
  });
</script>
</body>
</html>
```
