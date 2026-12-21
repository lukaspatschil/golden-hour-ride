# 19 · Alpine Pass (new course)

**Effort: L** (about the size of plan 18; smaller if plan 18 has landed and built the shared own-world path)

## Goal

A new course: an 8 km gravel loop over a generated mountain at first light in October, ridden anticlockwise from a few chalets. West along a valley still in the mountain's shadow; up eight numbered hairpins (signs count down from 8 and give the height above the sea, valley floor at 1860 m); out into the sun and a long drag to the top of the pass at about 291 m above the start, with a stone hut, a cross and the first snow; down through spruces and golden larches in four sweeps; back along the valley. The world has its own sky, sun line (the valley stays in shade below a wavering line), terrain sheet, six far mountain ranges cut from one river-carved heightmap, a gravel track shader (two ruts, grass strip), stone walls with parapets, wooden rails, grass blades and stones round the rider, and its own film look: contact shadows and sunlit mist worked out at half size from the depth and the sun's shadow map, haze, rays, bloom and a lens pass. Sounds: gravel under the tyres, cowbells, a chapel bell, birds, a wind that never drops at the top.

## Upstream

| Commit | What |
|---|---|
| `8c410bd` | `alpine-world.js` (585 lines), `alpine.html` (a stand-alone look page), `assets/alp.bin` (786 432 bytes), `tools/make-mountain.mjs`, `index.html` wiring as `?theme=alpine-pass`, `deploy.sh`. |
| `46d7477` | Mostly structured workouts (not this plan). Takes from it only the one `alpine-world.js` line: a lone over-bright glint no longer flares into a pale square. |
| `9bece6c` | Mostly the winter evening (plan 20). Takes from it only the contact-shadow fix: `at()` reads the middle of a depth pixel, so smooth ground shows no grid. |

`alpine.html` is a look-test page, as `lakeside.html` was for plan 18: not ported. `deploy.sh` is not ported (Vite copies `public/`).

Interface of the world module (`build({ scene, camera, renderer })`, async, returns):
`{ road, LEN, view, hair, air, R, ALT, BENDS, H, lens, step(dt, lap, speed, above), render(), resize() }` where `road` is a point every 4 m at the track's height (`R.Y + 0.06`), `view` the top of the pass along the loop, `hair` the eight bends, `H(x, z)` the ground's height, `air` the film pass's uniforms (`uAO`, `uAir` switch contact shadows and lit mist).

## Shared with plan 18 (Lakeside Pass)

Both are "own worlds": an ES module with its own sky, light, terrain and composer. Plan 18 (`docs/upstream/2026-12-14/18-lakeside-pass.md`) is written but not on main. These parts are the same infrastructure; whichever plan lands first builds them, the other only plugs in:

| Shared step | Plan 18 reference | Note for this plan |
|---|---|---|
| Own render path: `world.render()` instead of `post.composer.render()`, no `post.aim`, our sky/fog/env/sun/hemi off | decision 2 | Build it **generic**, not as `LAKE`: `src/scene/own-world.ts` with `interface OwnWorld { step, render, resize, H, view }` and `WORLDS: Record<string, () => Promise<…>>` keyed by scenery tag (`lakeside`, `alpine`), lazily `import()`ed so other courses do not load either world. `main.ts` reads `OWN = WORLDS[tag]` once. |
| Builder gates in `main.ts` (`ground` hidden, tarmac hidden, grass/pasture/pines/clouds/dust/horizon not built, `verge?.update`, `if (!OWN) sky2.stepWeather(dt)`) | decision 6 | Identical. |
| Camera near stays 0.05 (cockpit) | decision 3 | Far is **16000** here (sky radius 12000; upstream uses 16000). The world sets far itself. |
| Pixel-ratio cap only on this course | decision 4 | 1.25 here (1.5 on Lakeside). |
| Weather refused, `#wx` hidden, phone/controller text "The course sets the weather" | decision 6, step 6 | Generalise `menu.ts` L17 (`scenery.includes('coast')`) to one helper `fixedWeather(entry)` = coast or own world; `weather.ts` `setWeather` uses it too. |
| Head turn at a viewpoint | decision 8 | Same mechanism (`glanceGaze` with optional strength, once per pass, not while `g.held`/`g.far`/scenery). Different window, decision 7 below. |
| `bark_brown_02_diff_1k.jpg` from Poly Haven (CC0), fetched ourselves | decision 10 | Needed here too (sign posts, tree trunks). |
| Course from one source: pure route in `src/course/<id>.ts`, `tools/export-legacy-courses.ts <id>` writes course.json | decision 5, steps 1–2 | Same, but the world needs a 1 m `R` (decision 4 below). |
| No new-course card | decision 12 | Same. |
| e2e: menu list in `coast.spec.ts`, smoke URL + first-frame baseline | Tests | Same files. |

**If 19 lands before 18:** this plan builds every row above in its generic form (own-world.ts, the gates, `fixedWeather`, glance strength, bark texture). Plan 18 then shrinks to its own module, registry entry, `core/evening.ts`, water normals and its own tests; its `LAKE` constant becomes `OWN`. **If 18 lands first:** skip those rows here; if 18 built them as `LAKE`, rename to the generic form as the first step of this plan.

## Decisions (recommended)

1. **Course id `alpine-pass`**, `/?course=alpine-pass` (upstream's `?theme=alpine-pass` not kept), name "Alpine Pass", region "Alpine Pass", scenery `['alpine']`, `terrain: null`. Menu after Atlantic Coast (as upstream): Alps, Atlantic Coast, Alpine Pass, [Lakeside Pass,] Leckhampton Hill, Wienerwald, The Four Seasons. `index.html` L27 hard-codes `#places`: add the button there.
2. **Lane −0.85** (upstream: "the left-hand rut"). `laneOf` only knows −1.75 / 0 / 1.75: add an optional `lane?: number` to `CourseEntry`, `laneOf` returns it first; keep `side: 'left'` (lap post side, mirroring). Pacer and ghost: our `laneAt(-0.85, 0.9)` = 0.05 and `laneAt(-0.85, 1.6)` = 0.75, both on the gravel, so upstream's own `+1.7 / +0.85` offsets are not ported. Peers: `JERSEY_LANE` reaches 4.4, i.e. 3.55 m right of centre, off the track (gravel to ~±2.6, verge to ±3.7). Close the lanes up on this course as `laneAt` already does on the crown (`lane * 0.7`, giving at most 2.2): add the case keyed on a narrow-track flag (`lane` set and |lane| < 1) and test it.
3. **Own render path** as in the shared table.
4. **Route from one source, and a 1 m R in the world.** The pure route goes to `src/course/alpine.ts` (control points from the hairpin generator, `KEY` heights, `profile`, `marks`). The tool samples upstream's curve (`CatmullRomCurve3(P, true, 'centripetal', 0.5)`, `getSpacedPoints(round(length))`, so 1 m), runs `profile` on those points, and returns upstream's `road` (every 4 m, `Y + 0.06`) as the control points for `exportCourse`. **Unlike plan 18, the world cannot take our ~1.5 m points as they are:** it treats the R index as metres everywhere (`roadSD` uses `Math.round(s) % R.n`, walls are built per metre `for (let i = 0; i < R.LEN - 1; i++)`, grass/stones are cut into 40-index chunks, `K` looks ±4 points, `frameAt(i + u)` mixes index and metres). So `src/scene/alpine.ts` resamples the course to `n = round(LEN)` points, `R.Y = y − 0.06`, and recomputes `TX`, `TZ`, `K` with upstream's formulas. `hair`, `view`, `up`, `home` come from `marks()` (nearest resampled point to the hairpin centres, the top `[490, -430]`, the last leg point, `[936, 268]`).
5. **`alp.bin`: regenerate, never copy.** Port `tools/make-mountain.mjs` to `tools/make-mountain.ts` (vite-node), pure core `makeMountain(seed = 12, plan = [[128, 260], [256, 90], [512, 45]])` returning the bytes, CLI writes them; the PNG preview is dropped. **Checked:** upstream's tool with seed 12 reproduced upstream's `assets/alp.bin` byte for byte (sha1 `0006cee8cb7e577bd33fde79d8d5c4f014c2fdfb`, Node on macOS, 4.4 s, run twice, same hash). Only `Math.sin` hashing and plain arithmetic, no `Math.random`. Because `Math.sin`/`exp`/`**` are not bit-exact across engines, **commit the output** (ours, from our tool) rather than generate at build time, and do not pin the hash in CI.
   **Where it goes:** `public/courses/alpine-pass/mountain.bin`. It fits neither `terrain` (`parseCourse` L64 demands `nx·nz·2` bytes and it is the course's own ground) nor `far` (base64 with colours). Add an optional sidecar field `mountain?: string` to `CourseFile`, fetched in `loadCourse` with `near()` alongside the others (format.ts L108), checked in `parseCourse` (exactly 512·512·3 bytes, else a readable error), and returned as `Course.mountain = { n: 512, h: Uint16Array, curve: Uint8Array } | null`. Document the field in `docs/designs/group-riding.md` "Kursdaten". Layout: 512² uint16 heights (0..65535 = 0..summit), then 512² bytes curvature (128 even, more a gully, less a ridge).
6. **The global shader patch.** The world rewrites `THREE.ShaderChunk.lights_fragment_begin` (the shade line, `SHADE_Y = 62`) for every material compiled after it, ours included (cockpit, riders, lap post: they should be in the same shade). three is `0.160.0` on both sides, so the string matches today; add a check that throws if a `.replace` changed nothing, so a three upgrade fails loudly instead of losing the shade.
7. **Glance after the hut:** `sv = (s − view + LEN) % LEN`, `14 < sv < 40` → `glance = −0.7, left = 4.5` (to the right, over the valley), once per pass.
8. **Sounds.** `SOUNDS['alpine-pass'] = { bed: ['pines', 0.3], flocks: false, at: [cowbells 0.045 −1 60 330 0.7, church 0.993 −1 34 480 0.6, birds 0.13 +1 30 260 0.4, cowbells 0.4 −1 80 300 0.45, birds 0.78 +1 30 300 0.35] }` (silent until the files are in `audio/files.json`). Gravel crunch: move `grain()` out of `src/audio/christmas.ts` (L53) into `src/audio/grain.ts`; new `src/audio/gravel.ts` with upstream's `stepGravel`. Wind at the top: `+ 0.07 · smooth(170, 280, y)` in the wind gain on this course. Camera rumble (`· 0.008 · min(1, v/4)`) in `main.ts` on this course.
9. **Lap and `above`:** `step(dt, 0, speed, false)`; upstream's lap argument is unused, `above` is a look-page view.
10. **No new-course card**, no own loading line (ours says "Building Alpine Pass…").
11. **Birds** (plan 17) fly as on other courses.

## Target files

| File | New / change | What |
|---|---|---|
| `src/course/alpine.ts`, `.test.ts` | new | Pure (in the 90 % gate): `BENDS`, `RAD`, `FLAT`, `ALT`, `controlPoints()`, `KEY_AT`, `profile(X, Z, S, LEN)`, `marks(route)`. |
| `src/scene/alpine.ts` | new | The world, `alpine-world.js` at `8c410bd` ported to TypeScript section by section, plus the two fixes; R resampled (decision 4); heightmap from `course.mountain`; textures from `textures/…`. |
| `src/scene/own-world.ts` | new (unless plan 18 made it) | `OwnWorld` type and `WORLDS`. |
| `src/course/registry.ts`, `.test.ts` | change | Entry; `lane?`; scenery doc comment gains `alpine`. |
| `src/core/opponents.ts`, `.test.ts` | change | Narrow-track lanes (decision 2). |
| `src/course/format.ts`, `.test.ts` | change | `mountain` sidecar. |
| `src/course/sounds.ts`, `src/audio/grain.ts`, `src/audio/gravel.ts`, `src/audio/christmas.ts`, `src/audio/wind.ts` | new / change | Decision 8. |
| `src/main.ts` | change | Gates, world build, glance, rumble, `world.step/render`, resize. |
| `src/ui/menu.ts`, `src/scene/weather.ts`, `src/devices/controller.ts`, `public/remote-laptop.js` | change | `fixedWeather` (shared). |
| `index.html` | change | `#places` button. |
| `tools/make-mountain.ts`, `.test.ts` | new | Decision 5. |
| `tools/export-legacy-courses.ts`, `.test.ts` | change | `alpineControl()`, `INVENTED['alpine-pass']`, writes `mountain` into course.json. |
| `public/courses/alpine-pass/course.json`, `mountain.bin` | new (generated) | `npx vite-node tools/make-mountain.ts` then `… export-legacy-courses.ts alpine-pass`. |
| `public/textures/bark_brown_02_diff_1k.jpg` | new (unless plan 18 added it) | Poly Haven, CC0. |
| `e2e/alpine-pass.spec.ts` | new | Below. |
| `e2e/coast.spec.ts`, `e2e/smoke.spec.ts`, `e2e/first-frame-baseline.json` | change | Below. |
| `docs/designs/group-riding.md` | change | Kursdaten: `mountain` field, ids. |
| `README.md`, `docs/OPEN_ISSUES.md` | change | Credit "Alpine Pass (world, carved mountain): ported from the same, MIT"; texture credit; an "Alpine Pass (upstream 19)" bullet. |

## Steps

1. Shared infrastructure (table above), unless plan 18 is in.
2. **Pure route.** Port L25–66 (the loop) into `src/course/alpine.ts`: `P`, `ends`, `skew`, the hairpin arcs, the `key` table and the height pass, as pure functions on arrays (no three). Keep the 12-pass smoothing index-based, so it must run on 1 m points.
3. **Tool and course.json.** `alpineControl()` in `export-legacy-courses.ts` (it already uses three for curves): curve as upstream, `profile`, return every 4th point with `Y + 0.06`. `INVENTED['alpine-pass']`; `mountain: 'mountain.bin'` in the JSON. Run, commit.
4. **Heightmap.** `tools/make-mountain.ts`, run once, commit `mountain.bin`. Format sidecar (decision 5).
5. **World.** Port section by section with no behaviour change, then: R from the course (decision 4); `fetch(alp.bin)` replaced by `course.mountain`; textures `textures/…` (the retry loader can stay); pixel ratio 1.25 and far 16000; the replace check (decision 6); add the two later fixes (below); expose `st.built.alpine = { trees, signs: 8, walls }` for e2e.
6. **Lane, glance, sounds, rumble** (decisions 2, 7, 8).
7. **Tests, docs, credits.**

## Upstream code (verbatim)

### `tools/make-mountain.mjs` (`8c410bd`, complete)

```js
// Carves a mountain the way rivers do, and saves it as assets/alp.bin for the alpine pass.
// The rock rises a little each step; rain runs downhill and the streams cut in, more where more water gathers; slopes that get
// too steep fall away. After a few hundred steps that leaves real ridges, gullies and faces. Run: node tools/make-mountain.mjs [seed]
// The file is 512 x 512 heights (16 bit, 0 to 65535 for 0 to the summit), then 512 x 512 bytes: 128 is an even slope, more is a gully, less a ridge.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
const SEED = +(process.argv[2] || 12), SIZE = 5600;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7 + SEED * 17.3) * 43758.5453; return n - Math.floor(n); };
const mix = (a, b, t) => a + (b - a) * t;
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, y, o) => { let s = 0, a = .5, n = 0; for (let k = 0; k < o; k++) { s += a * vn(x, y); n += a; a *= .5; x = x * 2.03 + 9.1; y = y * 2.03 + 3.7; } return s / n; };

const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
function carve(h, N, steps) {
  const dx = SIZE / N, n = N * N, U = new Float32Array(n), tal = new Float32Array(n), K = new Float32Array(n);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 2 - 1, v = y / N * 2 - 1, w = (fbm(u * 2.2 + 5, v * 2.2 + 8, 3) - .5) * .5, r = Math.hypot(u * 1.0 + w, v * 1.0 - w), i = y * N + x;
    const horn = Math.exp(-((u + .02) ** 2 + (v - .04) ** 2) / .022);
    U[i] = Math.max(.03, 1 - r * 1.02) * (.6 + .8 * fbm(u * 3 + 1, v * 3, 3)) + horn * 1.5;
    tal[i] = .5 + 1.5 * fbm(u * 11 + 20, v * 11, 5) ** 1.6 + horn * .5;                       // how steep the rock can stand: bands of hard and soft
    K[i] = .017 * (.6 + .8 * fbm(u * 9, v * 9 + 30, 3));
  }
  const rec = new Int32Array(n), order = new Int32Array(n), A = new Float32Array(n), done = new Uint8Array(n), hk = new Float64Array(n + 8), hv = new Int32Array(n + 8);
  for (let s = 0; s < steps; s++) {
    // flood inward from the edges, lowest first: every spot learns which way its water leaves, with no trapped lakes
    let hn = 0, on = 0; done.fill(0);
    const push = (k, v) => { let i = hn++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const r = hv[0], k = hk[--hn], v = hv[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; return r; };
    for (let i = 0; i < N; i++) for (const c of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!done[c]) { done[c] = 1; rec[c] = c; h[c] = 0; push(0, c); }
    while (hn) { const c = pop(); order[on++] = c; const x = c % N, y = (c / N) | 0;
      for (let k = 0; k < 8; k++) { const a = x + DX[k], b = y + DY[k]; if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = b * N + a; if (done[q]) continue; done[q] = 1; rec[q] = c; h[q] = Math.max(h[q], h[c] + 1e-3); push(h[q], q); } }
    for (let i = 0; i < n; i++) if (rec[i] !== i) { const x = i % N, y = (i / N) | 0; let b = rec[i], bs = 0;       // steepest way down
      for (let k = 0; k < 8; k++) { const q = (y + DY[k]) * N + x + DX[k], sl = (h[i] - h[q]) / (k & 1 ? 1.4142 : 1); if (sl > bs) { bs = sl; b = q; } } rec[i] = b; }
    A.fill(dx * dx); for (let k = n - 1; k >= 0; k--) { const i = order[k]; if (rec[i] !== i) A[rec[i]] += A[i]; }
    const lift = 16;
    for (let k = 0; k < n; k++) { const i = order[k], r = rec[i]; if (r === i) continue; const d = dx * (Math.abs(i - r) === 1 || Math.abs(i - r) === N ? 1 : 1.4142), f = K[i] * lift * A[i] ** .41 / d;
      h[i] = Math.min((h[i] + U[i] * lift + f * h[r]) / (1 + f), h[r] + tal[i] * d); }
  }
  return h;
}
const up = (h, N) => { const M = N * 2, o = new Float32Array(M * M); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const fx = Math.min(N - 1.001, x / 2), fy = Math.min(N - 1.001, y / 2), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j;
  o[y * M + x] = mix(mix(h[j * N + i], h[j * N + i + 1], u), mix(h[j * N + N + i], h[j * N + N + i + 1], u), v) + (hash(x, y) - .5) * 5; } return o; };
let N = 128, h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = hash(i % N, (i / N) | 0) * 20;
h = carve(h, N, 260); h = up(h, N); N *= 2; h = carve(h, N, 90); h = up(h, N); N *= 2; h = carve(h, N, 45);
// soften the one-cell stair steps, keep the ridges
const blur = (a, p) => { for (let k = 0; k < p; k++) { const o = Float32Array.from(a); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; o[i] = (a[i] * 4 + (a[i - 1] + a[i + 1] + a[i - N] + a[i + N]) * 2 + a[i - N - 1] + a[i - N + 1] + a[i + N - 1] + a[i + N + 1]) / 16; } a = o; } return a; };
h = blur(h, 2);
let top = 0, ti = 0; for (let i = 0; i < h.length; i++) if (h[i] > top) { top = h[i]; ti = i; }
const b1 = blur(h, 3), b2 = blur(h, 14), H = new Uint16Array(N * N), C = new Uint8Array(N * N), dx = SIZE / N;
for (let i = 0; i < h.length; i++) { H[i] = Math.round(h[i] / top * 65535); C[i] = Math.max(0, Math.min(255, 128 + (b1[i] - h[i]) * 5 + (b2[i] - b1[i]) * 2)); }
writeFileSync('assets/alp.bin', Buffer.concat([Buffer.from(H.buffer), Buffer.from(C.buffer)]));
console.log('summit', top.toFixed(0), 'at', ti % N, (ti / N) | 0, 'cell', dx.toFixed(1));
if (process.argv[3]) { // a shaded picture from above, to look at
  const row = Buffer.alloc(N * (N + 1)); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x, gx = (h[i + 1] - h[i - 1]) / 2 / dx, gy = (h[i + N] - h[i - N]) / 2 / dx; row[y * (N + 1) + x + 1] = Math.max(0, Math.min(255, 255 * (-gx * -.6 + -gy * -.6 + .55) / Math.hypot(gx, gy, 1))); }
  const crcT = [...Array(256)].map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); }, hd = Buffer.alloc(13); hd.writeUInt32BE(N, 0); hd.writeUInt32BE(N, 4); hd[8] = 8;
  writeFileSync(process.argv[3], Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(row)), ch('IEND', Buffer.alloc(0))]));
}
```

### Game hooks (`8c410bd`, `index.html`, complete diff)

Our wiring replaces these; kept for the numbers (lane, rumble, sounds, glance window, wind).

```diff
diff --git a/index.html b/index.html
index ceb5075..5f9743f 100644
--- a/index.html
+++ b/index.html
@@ -245,7 +245,7 @@
   <div id="h-ghost" hidden><b id="h-ggap">0 s</b><span>ghost</span></div>
 </div>
 <div id="place"><button id="course" title="Choose where to ride. Changing place reloads the ride." aria-expanded="false">Course</button>
-  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
+  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="alpine-pass">Alpine Pass</button><button data-p="lakeside">Lakeside Pass</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
 </div>
 <div id="newcourse" hidden role="status"><small>New course</small><b id="nc-name"></b><span id="nc-text"></span><div><button id="nc-go">Ride it</button><button id="nc-later">Later</button></div></div>
 <div id="ctl">
@@ -365,7 +365,7 @@
 <div id="loading"><div><q id="quote"></q><cite id="quoteby"></cite><small id="loadmsg">Building the ride…</small><i id="loadbar"><b></b></i></div></div>
 <script>
 // Say what is being built from the first moment, before the ride's own code has loaded: each course has its own line.
-(function () { var q = new URLSearchParams(location.search), t = q.get('theme'), m = q.get('course') === 'leckhampton' ? 'Building Leckhampton Hill…' : t === 'coast' ? 'Building the headland…' : t === 'port' ? 'Opening the gate…' : t === 'christmas' ? 'Building the valley under snow…' : t === 'alpine' ? 'Building the pass…' : t === 'cotswolds' ? 'Building the lane…' : q.get('season') !== null ? 'Building the lane…' : 'Building the valley…'; document.getElementById('loadmsg').textContent = m; })();
+(function () { var q = new URLSearchParams(location.search), t = q.get('theme'), m = q.get('course') === 'leckhampton' ? 'Building Leckhampton Hill…' : t === 'coast' ? 'Building the headland…' : t === 'port' ? 'Opening the gate…' : t === 'christmas' ? 'Building the valley under snow…' : t === 'alpine-pass' ? 'Carving the mountain…' : t === 'lakeside' ? 'Finding the pass…' : t === 'alpine' ? 'Building the pass…' : t === 'cotswolds' ? 'Building the lane…' : q.get('season') !== null ? 'Building the lane…' : 'Building the valley…'; document.getElementById('loadmsg').textContent = m; })();
 </script>
 <script>
 // Something to read while the valley is built: one of ten lines about riding, a different one each visit. ?quote=3 shows a chosen one.
@@ -501,7 +501,10 @@ portAt.LAP = 4 * (PORT_A - PORT_R) + 4 * (PORT_B - PORT_R) + 2 * Math.PI * PORT_
 const COAST = new URLSearchParams(location.search).get('theme') === 'coast' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
 // ?theme=lakeside: Lakeside Pass, a loop round a mountain lake in autumn: the shore, a switchback climb to a viewpoint, a tunnel on the way
 // down. Each lap the evening goes on: sunset, the last of the sun, blue hour, night. Its world is built in lakeside-world.js.
-const PASS = new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
+// ?theme=alpine-pass: the Alpine Pass, a gravel loop over a mountain at first light in October: eight hairpins, a summit with the first snow,
+// and down through golden larches. Its world is built in alpine-world.js. PASS is either of the two: a world with its own ground, sky and light.
+const GRAVEL = new URLSearchParams(location.search).get('theme') === 'alpine-pass' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
+const PASS = GRAVEL || (new URLSearchParams(location.search).get('theme') === 'lakeside' && new URLSearchParams(location.search).get('course') !== 'leckhampton');
 const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
 const LIGHTS = [0.55, 3.6].map(a => ({ x: Math.cos(a) * (coastR(a) + 300), z: Math.sin(a) * (coastR(a) + 300) }));      // two lighthouses, each on its own rock off the headlands
 const SEASON = COTS ? 1.5001 : (v => v !== null && !XMAS && !ALPINE && !PORT && !COAST && !PASS && new URLSearchParams(location.search).get('course') !== 'leckhampton'
@@ -556,10 +559,10 @@ scene.add(hemi);
 
 /* ---------- course: the invented valley, or a real road built from survey data ---------- */
 const COURSE = new URLSearchParams(location.search).get('course') === 'leckhampton' ? 'leckhampton' : 'valley';
-const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : PASS ? 'lakeside' : COURSE;
+const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : COURSE;
 if (COAST) $('loadmsg').textContent = 'Building the headland…';
 if (PORT) $('loadmsg').textContent = 'Opening the gate…';
-if (PASS) $('loadmsg').textContent = 'Finding the pass…';
+if (PASS) $('loadmsg').textContent = GRAVEL ? 'Carving the mountain…' : 'Finding the pass…';
 if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
 // Scenery mode (?scenery): the ride drifts along on its own at a gentle pace with nothing on screen and the weather
 // slowly changing, for leaving on in the background. ?scenery=nobars also hides the handlebars.
@@ -586,8 +589,8 @@ if (COURSE !== 'valley') {
 // Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
 // when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
 {
-  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
-  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
+  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : GRAVEL ? 'alpine-pass' : PASS ? 'lakeside' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
+  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'alpine-pass' ? '?theme=alpine-pass' : place === 'lakeside' ? '?theme=lakeside' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
   const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
   if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
   for (const b of list.children) {
@@ -708,8 +711,8 @@ const alpV = a => { a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); const t
 const alpR = a => { const v = alpV(a); return (650 + 70 * Math.sin(a * 3 + 0.6) + 40 * Math.sin(a * 5 + 2.1)) * (1 - v) + (1010 + 70 * Math.sin(a * 2 + 1)) * v; };
 const alpY = a => { const v = alpV(a); return (150 + 12 * Math.sin(a * 3 + 1)) * (1 - v) + (54 + 2.5 * Math.sin(a * 4)) * v; };
 
-/* ---------- Lakeside Pass: its own world, with its own sky, light and film look ---------- */
-const passW = PASS ? (await import('./lakeside-world.js?v=1')).build({ scene, camera, renderer }) : null;
+/* ---------- Lakeside Pass and the Alpine Pass: each its own world, with its own sky, light and film look ---------- */
+const passW = PASS ? await (await import(GRAVEL ? './alpine-world.js?v=2' : './lakeside-world.js?v=1')).build({ scene, camera, renderer }) : null;
 if (PASS) addEventListener('resize', () => passW.resize());
 
 /* ---------- the road line ---------- */
@@ -3491,7 +3494,7 @@ ${body}
 st.rideFile = rideFile;                                    // for testing
 const rideFileName = () => { const d = new Date(st.track[0][0]), two = n => String(n).padStart(2, '0'); return `golden-hour-ride-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.tcx`; };
 st.rideFile = () => st.track.length < 2 ? null : { name: rideFileName(), text: rideFile() };   // for the phone remote, which can fetch the file
-st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
+st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : GRAVEL ? 'Alpine Pass' : PASS ? 'Lakeside Pass' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
 $('tcx').addEventListener('click', () => {
   if (st.track.length < 2) return;
   const a = document.createElement('a');
@@ -4214,6 +4217,15 @@ const BOX = [[79,1.5],[81,.5],[79,1],[76,3],[79,1.5],[81,.5],[79,1],[76,3],[86,2
   [86,2],[86,1],[89,1.5],[86,.5],[83,1],[84,3],[88,3],[84,1.5],[79,.5],[76,1],[79,1.5],[77,.5],[74,1],[72,6]];
 const BOX_TINE = [[1, 1, 1.6], [3, 0.18, 0.4], [5.4, 0.06, 0.15]];
 
+// Gravel under the tyres, made the same way as the snow: many tiny clicks and crunches, more and sharper the faster you go
+let gravel = null;
+function stepGravel(dt) {
+  const ac = audio.ac, t = ac.currentTime;
+  if (!gravel) { gravel = { g: ac.createGain(), n: 0 }; gravel.g.gain.value = 0; gravel.g.connect(audio.amb); }
+  gravel.n += Math.min(46, 6 + st.v * 4.2) * dt * (st.v > 0.6);
+  for (; gravel.n >= 1; gravel.n--) { const big = Math.random() < 0.12; grain(t + Math.random() * 0.03, big ? 0.03 + Math.random() * 0.04 : 0.006 + Math.random() * 0.018, 'bandpass', big ? 320 + Math.random() * 500 : 1100 + Math.random() * 2600, big ? 0.9 : 1.4, (big ? 0.16 : 0.07) + Math.random() * 0.07, gravel.g); }
+  gravel.g.gain.setTargetAtTime(Math.min(1, st.v / 8) * 0.75, t, 0.2);
+}
 function stepXmas(dt) {
   const ac = audio.ac, t = ac.currentTime, x = xmas;
   // snow under the tyres: many small soft crunches, more of them the faster you go
@@ -4256,6 +4268,7 @@ try { const k = JSON.parse(localStorage.getItem(SND_KEY)); if (k) for (const f o
 const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.ac.decodeAudioData(b)).catch(() => null);
 // where each sound lives: [file, how far round the course (0 to 1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud]
 const WORLD = XMAS || SEASON || ALPINE || PORT ? { bed: null, at: [] }
+  : GRAVEL ? { bed: ['pines', 0.3], at: [['cowbells', 0.045, -1, 60, 330, 0.7], ['church', 0.993, -1, 34, 480, 0.6], ['birds', 0.13, 1, 30, 260, 0.4], ['cowbells', 0.4, -1, 80, 300, 0.45], ['birds', 0.78, 1, 30, 300, 0.35]] }      // cows in the valley and up on the high pasture, the chapel bell at the start, birds in the woods
   : PASS ? { bed: ['pines', 0.35], at: [['stream', 0.02, -1, 14, 120, 0.45], ['birds', 0.25, 1, 30, 220, 0.4]] }      // wind in the pines; water by the boathouse; birds on the climb
   : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
   : real ? { bed: ['skylark', 0.15], at: [['church', 0.04, -1, 320, 620, 1]] }
@@ -4332,7 +4345,7 @@ addEventListener('pointerdown', startAudio); addEventListener('keydown', startAu
 
 /* ---------- ride ---------- */
 const QS = new URLSearchParams(location.search), STILL = QS.has('still'), PH = { h: +QS.get('camh') || 1.52, look: QS.has('looky') ? +QS.get('looky') : 0.3, fov: +QS.get('fov') || 0 };      // photo mode: where the still camera stands and looks
-const MASS = 80, LANE = STILL || COAST ? 0 : -1.75, clock = new THREE.Clock();      // on the coast you have the road to yourself, so you ride the crown of it
+const MASS = 80, LANE = STILL || COAST ? 0 : GRAVEL ? -0.85 : -1.75, clock = new THREE.Clock();      // on the coast you have the road to yourself, so you ride the crown of it; on the gravel track you take the left-hand rut
 const pose = mkPose(), ahead = mkPose(), probe = mkPose(), look = new V3(), sunNdc = new V3(), fwd = new V3();
 
 /* ---------- pacer: a computer rider who holds a steady power on the same road ----------
@@ -4539,7 +4552,7 @@ function stepPacer(dt) {
     pacer.crank += dt * Math.PI * 2 * 85 / 60; pacer.pedal(); pacer.roll(dt, pacer.v);
   }
   at(st.s + pacer.gap, pp);
-  pacer.rig.position.copy(pp.p).addScaledVector(pp.r, LANE + 0.9);   // a little nearer the middle of the road than you, so you can ride past
+  pacer.rig.position.copy(pp.p).addScaledVector(pp.r, LANE + (GRAVEL ? 1.7 : 0.9));   // a little nearer the middle of the road than you, so you can ride past
   tagAt.copy(pacer.rig.position).add(pp.t); pacer.rig.lookAt(tagAt);
 }
 
@@ -4611,7 +4624,7 @@ function stepGhost(dt) {
   ghost.secs = ghost.gap > 0 ? ghost.gap / Math.max(st.v, 1.5) : ghost.gap / Math.max(gv, 1.5);
   if (!st.stopped && gv > 0.3) { ghost.crank += dt * Math.PI * 2 * 85 / 60; ghost.pedal(); ghost.roll(dt, gv); }
   const pp = at(st.s + ghost.gap, ghost.pose);
-  ghost.rig.position.copy(pp.p).addScaledVector(pp.r, LANE + (pacer.on ? 1.6 : 0.9));   // the pacer's line, or beside it when both ride
+  ghost.rig.position.copy(pp.p).addScaledVector(pp.r, LANE + (GRAVEL ? (pacer.on ? 0.85 : 1.7) : pacer.on ? 1.6 : 0.9));   // the pacer's line, or beside it when both ride
   tagAt.copy(ghost.rig.position).add(pp.t); ghost.rig.lookAt(tagAt);
 }
 /* ---------- birds: a small flock wheeling over the road ahead, now and then a skein of geese crossing the sky far off,
@@ -4908,7 +4921,8 @@ const SCENE_PLAN = SEASON ? [['golden', 1e9]] : ALPINE ? [['alpine', 260], ['sno
   const KEY = 'golden-hour-ride-courses', now = new Date(QS.get('today') || Date.now()), yr = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
   const xmasOn = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
   const NEW = [
-    { id: 'lakeside', p: 'lakeside', name: 'Lakeside Pass', text: 'A lake road and a mountain pass in autumn. Each lap the evening goes on.', go: '?theme=lakeside', here: PASS },
+    { id: 'alpine-pass', p: 'alpine-pass', name: 'Alpine Pass', text: 'A gravel track over a mountain at sunrise. Eight hairpins, first snow at the top, golden larches on the way down.', go: '?theme=alpine-pass', here: GRAVEL },
+    { id: 'lakeside', p: 'lakeside', name: 'Lakeside Pass', text: 'A lake road and a mountain pass in autumn. Each lap the evening goes on.', go: '?theme=lakeside', here: PASS && !GRAVEL },
     { id: 'coast', p: 'coast', name: 'Atlantic Coast', text: 'A clifftop road at dusk with a storm coming in off the sea.', go: '?theme=coast', here: COAST },
     { id: 'seasons', p: 'seasons', name: 'The Four Seasons', text: 'A country lane through the year. Each lap is one season.', go: '?season=autumn', here: YEARLANE },
     ...(xmasOn ? [{ id: 'christmas-' + yr, p: null, name: 'Alps at Christmas', text: 'The valley under snow at dusk, with lights in the trees and a star over the mountains.', go: '?theme=christmas', here: XMAS }] : [])
@@ -5209,7 +5223,7 @@ function tick() {
   phase += dt * Math.PI * 2 * (st.power > 5 ? 60 + Math.min(40, st.power / 8) : 0) / 60;
   const sway = Math.sin(phase);
   camera.position.copy(pose.p).addScaledVector(pose.r, LANE + sway * 0.004 * effort);
-  camera.position.y += PH.h + (st.game ? st.game.alt : 0);
+  camera.position.y += PH.h + (st.game ? st.game.alt : 0) + (GRAVEL ? (Math.sin(st.s * 5.1) * 0.5 + Math.sin(st.s * 12.7 + 1) * 0.35 + Math.sin(st.s * 2.3) * 0.6) * 0.008 * Math.min(1, st.v / 4) : 0);      // gravel: a slight rumble
   look.copy(ahead.p).addScaledVector(ahead.r, LANE); look.y += PH.look + (st.game ? st.game.alt - Math.min(st.game.alt * 0.2, 5) : 0);      // flying: up you go, looking a little down at the roofs
   if (st.game) st.game.fly(camera.position, look, pose, ahead, dt);                    // and, high enough, out over the mountains
   camera.lookAt(look);
@@ -5228,7 +5242,7 @@ function tick() {
   stepGhost(dt);
   stepLap(dt);
   if (stepDay) stepDay(dt);
-  if (birdStep) birdStep(dt, PASS && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
+  if (birdStep) birdStep(dt, PASS && !GRAVEL && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
   if (!PASS) stepWeather(dt);
   rainU.uVel.value.copy(pose.t).multiplyScalar(st.v);
 
@@ -5250,11 +5264,12 @@ function tick() {
   if (audio) {
     const t = audio.ac.currentTime;
     audio.amb.gain.setTargetAtTime(snd.world ? Math.min(1.67, snd.wv / 0.6) : 0, t, 0.15);      // the slider's usual place (60) leaves these as they always were
-    audio.wind.g.gain.setTargetAtTime(Math.min(0.5, st.v * st.v / 400 * 0.35), t, 0.2);
+    audio.wind.g.gain.setTargetAtTime(Math.min(0.5, st.v * st.v / 400 * 0.35 + (GRAVEL ? 0.07 * smooth(170, 280, pose.p.y) : 0)), t, 0.2);      // (and a wind that never drops on top of the Alpine Pass)
     audio.wind.f.frequency.setTargetAtTime(300 + st.v * 40, t, 0.2);
     audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (XMAS ? 0.8 : COAST ? 0.4 : 1), t, 0.2);   // kept under the wind at every speed; on snow the hiss is mostly crunch, and stays as quiet as it was
     audio.rain.g.gain.setTargetAtTime(wx.rain * (COAST ? 0.012 : 0.1), t, 0.4);
     if (xmas) stepXmas(Math.min(dt, 0.1));
+    if (GRAVEL) stepGravel(Math.min(dt, 0.1));
     stepSound();
   }
 
@@ -5300,7 +5315,7 @@ function tick() {
   if (coastStep) coastStep(dt);
   if (PASS) {
     const sv = (st.s - passW.view + LEN) % LEN;                                       // at the top, a look out over the lake
-    if (sv > LEN - 45 && sv < LEN - 20) { if (!passW.looked && !gaze.held && !gaze.far && !STILL) { passW.looked = true; gaze.glance = -0.7; gaze.left = 4.5; } } else passW.looked = false;
+    if (GRAVEL ? sv > 14 && sv < 40 : sv > LEN - 45 && sv < LEN - 20) { if (!passW.looked && !gaze.held && !gaze.far && !STILL) { passW.looked = true; gaze.glance = -0.7; gaze.left = 4.5; } } else passW.looked = false;      // (on the Alpine Pass, just after the hut, out over the valley)
     passW.step(dt, st.dist / LEN + (+QS.get('lap') || 0), STILL ? 0 : st.v);
   }
   if (st0.seaN) st0.seaN.offset.set(uTime.value * 0.009, uTime.value * 0.016);      // the swell moves
```

### The later fixes to the world

`46d7477` (in the atmosphere pass, first line of `main()`):

```diff
@@ -552,6 +552,7 @@ const atmos = new ShaderPass({
     uniform sampler2D tScene, tDepth; uniform mat4 uInvProj, uCamWorld; uniform vec3 uSun; uniform vec2 uSunUV; uniform float uSunOn, uNear, uFar, uRays; uniform vec3 uHaze, uHazeSun; uniform float uCamY, uMist, uAO, uAir; uniform sampler2D tAir; uniform vec2 uARes; varying vec2 vUv;
     void main(){
       vec4 c = texture2D(tScene, vUv); float dp = texture2D(tDepth, vUv).x;
+      if (!(dot(c.rgb, vec3(1.)) < 1e5)) c.rgb = vec3(0.); if (dp < 1.) c.rgb = min(c.rgb, vec3(14.));      // a lone glint off a wet stone can come out thousands of times too bright, and the glow would spread it into a square
       vec4 v = uInvProj * vec4(vUv * 2. - 1., 1., 1.); vec3 dv = v.xyz / v.w, dw = normalize(mat3(uCamWorld) * dv);
       float s = max(dot(dw, uSun), 0.);
       // the half-size pass, enlarged: an average of the sixteen around, counting only those at the same distance
```

`9bece6c` (in the contact-shadow/mist pass, `at()`):

```diff
-    vec3 at(vec2 uv){ float d = texture2D(tDepth, uv).x, z = -perspectiveDepthToViewZ(d, uNear, uFar); vec4 v = uInvProj * vec4(uv * 2. - 1., 1., 1.); vec3 q = v.xyz / v.w; return q * (z / -q.z); }
+    vec3 at(vec2 uv){ vec2 F = vec2(textureSize(tDepth, 0)); uv = (floor(uv * F + .25) + .5) / F;      // the middle of a pixel: on the line between two, rounding picks one or the other and smooth snow shows a grid
```

### The world (`alpine-world.js` at `8c410bd`, complete, by section)

#### L1–24: imports, helpers

```js
// The Alpine Pass: a gravel loop over a mountain in October, at first light. Along a valley still in shade, up eight numbered hairpins
// into the sun, over the top where the first snow lies, and down through golden larches to the chalets.
// alpine.html rides it by itself; the game can ride it too: both call build(), place the camera, then step() and render().
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export async function build({ scene, camera, renderer }) {
let seed = 11;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const V3 = THREE.Vector3;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), ux), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy); }
const fbm = (x, y, o) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); n += a; a *= 0.5; f *= 2.03; } return s / n; };
const ridged = (x, y, o) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(vnoise(x * f, y * f) * 2 - 1)) ** 2; n += a; a *= 0.5; f *= 2.1; } return s / n; };


```

#### L25–67: the loop (route, hairpins, heights)

```js
/* ---------- the loop ----------
   About eight kilometres, ridden anticlockwise from the chalets. West along the valley floor; up eight numbered hairpins; out onto
   the open mountainside and round into the sun; a long drag above the trees to the top of the pass, with a hut, a cross and the first
   snow; then down through the larches and the pines in four great sweeps, and back along the valley to the chalets. */
const BENDS = 8, RAD = 12.5, FLAT = 3.5, ALT = 1860;       // ALT: how high the valley floor is above the sea
const R = (() => {
  const P = [[560, 250], [470, 262], [380, 236], [290, 214], [200, 216], [120, 204], [40, 176]], hair = [];       // the way in, through the meadows
  const ends = [-78, 118, -96, 92, -70, 128, -88, 104], skew = [13, 10, 14, 9, 12, 11, 14, 10];                   // where each bend sits, and how far each leg drifts uphill
  let z = 150, x = 40;
  for (let b = 0; b < BENDS; b++) {
    const ex = ends[b], dir = Math.sign(ex - x), z2 = z - skew[b], L = ex - x;
    for (const t of b ? [0.22, 0.5, 0.78] : [0.3, 0.6]) P.push([x + L * t, mix(z, z2, t) + Math.sin(t * Math.PI) * (b % 2 ? 3 : -3)]);
    for (let a = 0; a <= 4; a++) { const th = a / 4 * Math.PI; P.push([ex + dir * Math.sin(th) * RAD, z2 - RAD + Math.cos(th) * RAD]); }
    hair.push([ex + dir * RAD, z2 - RAD]); x = ex; z = z2 - RAD * 2;
  }
  P.push([40, z - 12], [-30, z - 20], [-110, z - 24], [-190, z - 34]);
  const last = [-270, z - 40], top = [490, -430]; P.push(last,
    [-335, -203], [-382, -234], [-396, -274], [-366, -310], [-300, -326], [-200, -330], [-80, -346], [40, -352], [170, -378], [300, -392], [400, -416], top,          // round the shoulder and up the long drag
    [580, -424], [700, -398], [840, -392], [980, -366], [1100, -352], [1178, -330], [1214, -292], [1190, -254], [1120, -238], [1000, -238], [880, -216], [760, -212], [640, -186], [520, -180],
    [420, -164], [362, -132], [350, -92], [384, -60], [460, -52], [580, -56], [700, -34], [840, -32], [980, -6], [1100, -2], [1184, 22], [1220, 62], [1196, 102],
    [1120, 118], [1010, 112], [900, 136], [790, 138], [718, 158], [690, 190], [712, 222], [770, 232]);                                                               // down through the woods
  // the last bend swings out to the east and comes home along the valley
  P.push([850, 226], [920, 238], [936, 268], [900, 290], [820, 284], [730, 268], [640, 252]);
  const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new V3(x, 0, z)), true, 'centripetal', 0.5), N = Math.round(curve.getLength()), pts = curve.getSpacedPoints(N); pts.pop(); const n = pts.length;
  const X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), TX = new Float32Array(n), TZ = new Float32Array(n), K = new Float32Array(n);
  let s = 0; for (let i = 0; i < n; i++) { X[i] = pts[i].x; Z[i] = pts[i].z; if (i) s += Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); S[i] = s; }
  const LEN = s + Math.hypot(X[0] - X[n - 1], Z[0] - Z[n - 1]), near = ([x, z]) => { let b = 0, bd = 1e18; for (let i = 0; i < n; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const hi = hair.map(near), s0 = S[hi[0]] - 130, iLast = near(last), iTop = near(top);
  let y = 6; for (let i = 0; i <= iLast; i++) {                                              // 3 per cent in the valley, 8.5 on the legs, easing to 5 round each bend
    let g = mix(0.03, 0.085, sstep(s0 - 60, s0 + 40, S[i])); for (const h of hi) g = mix(g, 0.05, sstep(34, 18, Math.abs(S[i] - S[h])));
    if (i) y += g * (S[i] - S[i - 1]); Y[i] = y; }
  const key = [[iLast, y], [iTop, 291], [near([1214, -292]), 224], [near([350, -92]), 141], [near([1220, 62]), 74], [near([690, 190]), 33], [near([936, 268]), 13], [near([640, 252]), 6.5], [n, 6]];      // from there, even slopes between these heights
  for (let k = 0; k < key.length - 1; k++) { const [a, ya] = key[k], [b, yb] = key[k + 1], sb = b === n ? LEN : S[b]; for (let i = a; i < b; i++) Y[i] = mix(ya, yb, (S[i] - S[a]) / (sb - S[a])); }
  for (let p = 0; p < 12; p++) { const o = Float32Array.from(Y); for (let i = 0; i < n; i++) Y[i] = (o[(i + n - 8) % n] + o[(i + n - 4) % n] + o[i] + o[(i + 4) % n] + o[(i + 8) % n]) / 5; }          // and the changes of slope eased
  for (let i = 0; i < n; i++) { const a = (i + 1) % n, b = (i + n - 1) % n, dx = X[a] - X[b], dz = Z[a] - Z[b], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
  for (let i = 0; i < n; i++) { const a = (i + 4) % n, b = (i + n - 4) % n; K[i] = (TX[b] * TZ[a] - TZ[b] * TX[a]) / 8; }       // how sharply it turns: plus to the right
  const at = s => { s = ((s % LEN) + LEN) % LEN; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m] <= s) lo = m; else hi = m - 1; }
    const a = lo, b = (lo + 1) % n, t = (s - S[a]) / ((b ? S[b] : LEN) - S[a]);
    return { x: mix(X[a], X[b], t), y: mix(Y[a], Y[b], t), z: mix(Z[a], Z[b], t), tx: mix(TX[a], TX[b], t), tz: mix(TZ[a], TZ[b], t), k: mix(K[a], K[b], t), i: a }; };
  return { n, X, Y, Z, S, TX, TZ, K, LEN, at, hair: hi.map(i => S[i]), view: S[iTop], up: S[iLast], home: S[near([936, 268])] };
})();
const frameAt = s => { const p = R.at(s); return { p: new V3(p.x, p.y, p.z), r: new V3(-p.tz, 0, p.tx), t: new V3(p.tx, 0, p.tz), k: p.k }; };

```

#### L68–104: the land

```js
/* ---------- the land ----------
   On stacked bends "the nearest bit of road" changes suddenly from one leg to the next, and the ground would jump with it. So every
   stretch of road near a spot pulls the bare hill up or down to meet it, the closer the harder: right at a road the ground meets it, and between two legs
   it runs smoothly from one to the other. */
const BASE = [[-1400, 830], [-900, 560], [-560, 366], [-430, 291], [-330, 248], [-150, 170], [150, 34], [235, 4], [300, 1]];       // the bare hillside: height at each distance north or south
const PROF = z => { if (z <= BASE[0][0]) return BASE[0][1]; for (let i = 1; i < BASE.length; i++) if (z < BASE[i][0]) { const [a, ya] = BASE[i - 1], [b, yb] = BASE[i]; return mix(ya, yb, (z - a) / (b - a)); } return 1; };
function natural(x, z) {
  const n = fbm(x / 170 + 3, z / 170 + 8, 5), out = Math.max(sstep(-120, -700, x), sstep(1200, 1900, x));
  let h = (PROF(z - 14) + PROF(z) + PROF(z + 14)) / 3 + (n - 0.5) * mix(16, 60, out) * sstep(260, 40, z);
  h += out * (fbm(x / 260, 4, 2) - 0.5) * 60 * sstep(260, 100, z);
  h += sstep(-520, -1150, z) * (ridged(x / 420, z / 420, 5) - 0.35) * 260;
  return mix(h, 1 + (n - 0.5) * 5, sstep(240, 330, z));
}
// worked out once on a fine grid; everything planted on the hill reads its height from there
const FX = [-500, 1330], FZ = [-540, 400], STEP = 1.5, GX = Math.round((FX[1] - FX[0]) / STEP) + 1, GZ = Math.round((FZ[1] - FZ[0]) / STEP) + 1, GH = new Float32Array(GX * GZ), GD = new Float32Array(GX * GZ);
const rough = (x, z) => (fbm(x / 7, z / 7, 4) - 0.5) * 2.6 + (fbm(x / 34 + 5, z / 34, 4) - 0.5) * 7;
{
  const sw = new Float32Array(GX * GZ), sy = new Float32Array(GX * GZ), im = new Int32Array(GX * GZ).fill(-1), RR = 90, cr = Math.ceil(RR / STEP); GD.fill(1e18);
  for (let i = 0; i < R.n; i += 3) { const off = R.Y[i] - natural(R.X[i], R.Z[i]), ci = Math.round((R.X[i] - FX[0]) / STEP), cj = Math.round((R.Z[i] - FZ[0]) / STEP);      // how far the road sits above or below the bare hill
    for (let j = Math.max(0, cj - cr); j <= Math.min(GZ - 1, cj + cr); j++) for (let a = Math.max(0, ci - cr); a <= Math.min(GX - 1, ci + cr); a++) { const dx = R.X[i] - FX[0] - a * STEP, dz = R.Z[i] - FZ[0] - j * STEP, d2 = dx * dx + dz * dz; if (d2 > RR * RR) continue; const k = j * GX + a;
      if (d2 < GD[k]) { GD[k] = d2; im[k] = i; } const d = Math.max(0, Math.sqrt(d2) - FLAT) + 0.5, w = 1 / (d * d * d) * sstep(8100, 3600, d2); sw[k] += w; sy[k] += w * off; } }
  const tp = frameAt(R.view), hut = tp.p.clone().addScaledVector(tp.r, -12), onTop = (x, z) => { const a = (x - hut.x) * tp.t.x + (z - hut.z) * tp.t.z, b = (x - hut.x) * tp.r.x + (z - hut.z) * tp.r.z; return Math.hypot(Math.max(0, Math.abs(a + 12) - 34), b); };
  for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) { const x = FX[0] + i * STEP, z = FZ[0] + j * STEP, nat = natural(x, z); if (im[k] < 0) { GH[k] = nat + rough(x, z); GD[k] = 999; continue; }
    let q = im[k], dm = 1e18; for (let m = im[k] - 3; m <= im[k] + 3; m++) { const b = (m + R.n) % R.n, d2 = (R.X[b] - x) ** 2 + (R.Z[b] - z) ** 2; if (d2 < dm) { dm = d2; q = b; } }
    const d = Math.sqrt(dm), ry = R.Y[q]; let h = nat + sy[k] / (sw[k] + 1.5e-4); GD[k] = d;
    if (d < FLAT) h = ry - 0.3;
    else { const e = d - FLAT; h += rough(x, z) * sstep(0.5, 7, e) * sstep(0, 12, e); h = mix(ry - 0.02, h, sstep(0, 3, e));
      const fall = sstep(0.4, 2.5, ry - h) * sstep(0.2, 1.4, e); h -= 2.6 * fall * Math.exp(-e / 7);                 // below the road the ground drops away, so the stone wall holding it up shows
      h = mix(Math.min(h, ry - 0.1 + Math.max(0, d - 22) * 0.1), h, sstep(11, 30, onTop(x, z))); }                       // a terrace at the top, for the hut and the cross
    GH[k] = h; }
}
const look2 = (A, x, z) => { const fx = (x - FX[0]) / STEP, fz = (z - FZ[0]) / STEP; if (fx < 0 || fz < 0 || fx >= GX - 1 || fz >= GZ - 1) return null; const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * GX + i;
  return mix(mix(A[k], A[k + 1], u), mix(A[k + GX], A[k + GX + 1], u), v); };
const H = (x, z) => { const h = look2(GH, x, z); return h === null ? natural(x, z) + rough(x, z) : h; };
const roadD = (x, z) => { const d = look2(GD, x, z); return d === null ? 999 : d; };
const slopeAt = (x, z) => Math.hypot(H(x + 1.5, z) - H(x - 1.5, z), H(x, z + 1.5) - H(x, z - 1.5)) / 3;

```

#### L105–118: renderer, camera, light (the shade line patch)

```js
/* ---------- renderer, camera, light: first light in October, the sun just over the mountains to the east ---------- */
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// The sun has not reached the valley yet: below a wavering line on the hillside everything is in the shadow of the mountains behind.
const SHADE_Y = 62;
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
  { vec3 wq = -vViewPosition - viewMatrix[3].xyz; vec3 wp = vec3(dot(viewMatrix[0].xyz, wq), dot(viewMatrix[1].xyz, wq), dot(viewMatrix[2].xyz, wq));
    float ln = ${SHADE_Y.toFixed(1)} + 9. * sin(wp.x * .011 + 1.) + 5. * sin(wp.x * .031) + .05 * wp.z; directLight.color *= smoothstep(ln - 5., ln + 5., wp.y); }`);
const SUN = new V3(0.84, 0.19, 0.5).normalize(), sunV = { value: new V3() }, sunAmt = { value: 1 };     // sunV: the sun's direction as the camera sees it, for light through leaves
const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.63, 0.34), 6.2); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 900 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.52, 0.6, 0.92), new THREE.Color(0.36, 0.28, 0.22), 1.75); scene.add(hemi);

```

#### L119–151: the sky

```js
/* ---------- the sky: deep blue above, rose low down, gold towards the sun, with high thin clouds lit from below ---------- */
// Cloudy noise in six layers colours almost everything here. It is worked out once, on a square that repeats without a seam, and looked up:
// working it out afresh for every pixel took half the time of each frame.
const tN = (() => { const N = 1024, P = 32, A = new Float32Array(N * N); let amp = 0.5;
  for (let o = 0, per = P; o < 6; o++, per *= 2, amp *= 0.5) { const L = new Float32Array(per * per); for (let i = 0; i < L.length; i++) L[i] = rnd(); const st = per / N;
    for (let y = 0, k = 0; y < N; y++) { const fy = y * st, j = Math.floor(fy), g = fy - j, v = g * g * (3 - 2 * g), j0 = (j % per) * per, j1 = ((j + 1) % per) * per; for (let x = 0; x < N; x++, k++) { const fx = x * st, i = Math.floor(fx), f = fx - i, u = f * f * (3 - 2 * f), i0 = i % per, i1 = (i + 1) % per; A[k] += amp * mix(mix(L[j0 + i0], L[j0 + i1], u), mix(L[j1 + i0], L[j1 + i1], u), v); } } }
  const H = new Uint16Array(N * N); for (let i = 0; i < H.length; i++) H[i] = THREE.DataUtils.toHalfFloat(A[i]);
  const t = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return { value: t }; })();
const NOISE_GL = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
  uniform sampler2D tN; float fbm(vec2 p){ return texture2D(tN, p / 32.).r; }`;
// colours shared by several materials: the turf, so the ground and the blades standing on it agree, and the sky, so the puddles reflect it
const GROUND_GL = `
  vec3 turfTint(vec2 w){ float k = fbm(w / 9.) * .55 + fbm(w / 60.) * .45; vec3 c = mix(mix(vec3(.085, .1, .03), vec3(.17, .145, .05), smoothstep(.3, .5, k)), vec3(.3, .2, .075), smoothstep(.48, .68, k));
    return mix(c, mix(vec3(.2, .045, .022), vec3(.34, .12, .035), fbm(w / 3.)), .8 * smoothstep(.605, .68, fbm(w / 24. + 50.) * .8 + fbm(w / 4. + 9.) * .2)); }                         // bilberry, gone red for the autumn, in drifts
  float snowAt(vec2 w, float y){ return smoothstep(.535, .575, fbm(w / 26. + 9.) * .72 + fbm(w / 5.) * .28 + (y - 272.) * .0013); }
  vec3 turf(vec2 w, sampler2D tx, float far){ float a = dot(texture2D(tx, w / 1.9).rgb, vec3(.3, .55, .15)), b = dot(texture2D(tx, w / 11.).rgb, vec3(.3, .55, .15)); return turfTint(w) * (.25 + 3.1 * mix(a, b, .35 + .4 * far)); }
  vec3 skyCol(vec3 d, vec3 sn){ float y = max(d.y, 0.), s = max(dot(d, sn), 0.), w = pow(s, 2.5);
    vec3 c = mix(mix(vec3(.78, .56, .6), vec3(1.45, .82, .42), w), mix(vec3(.4, .46, .7), vec3(1.0, .7, .5), w), smoothstep(0., .2, y)); c = mix(c, vec3(.1, .19, .46), smoothstep(.12, .75, y) * (1. - .3 * w));
    return c + vec3(2., 1.05, .45) * (pow(s, 60.) * .7 + pow(s, 9.) * .13); }`;
const skyU = { tN, uSun: { value: SUN }, uTime: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(12000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
  fragmentShader: `uniform vec3 uSun; uniform float uTime; varying vec3 vD; ${NOISE_GL}${GROUND_GL}
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
      vec3 c = skyCol(d, uSun) + vec3(70., 46., 26.) * smoothstep(.99955, .99975, s);
      vec2 p = d.xz / (d.y + .12) * 1.1 + vec2(uTime * .002, 0.); vec2 q = p * vec2(.55, 1.5) + fbm(p * 1.3) * .9;       // wisps, drawn out by the wind
      float m = smoothstep(.52, .86, fbm(q)) * smoothstep(.04, .22, d.y) * .75;
      c = mix(c, mix(vec3(1.0, .66, .62), vec3(2.6, 1.5, .75), pow(s, 2.)) * (.6 + .6 * fbm(q * 2.)), m * .85);
      gl_FragColor = vec4(c, 1.); }` })); sky.frustumCulled = false; scene.add(sky);

```

#### L152–160: textures

```js
/* ---------- textures ---------- */
const loader = new THREE.TextureLoader(), MAX_ANISO = renderer.capabilities.getMaxAnisotropy();
const tex = (url, srgb = true, rep = 1) => { let tries = 0; const t = loader.load(url, undefined, undefined, function again() { if (tries++ < 4) setTimeout(() => loader.load(url, n => { t.image = n.image; t.needsUpdate = true; }, undefined, again), 300 * tries); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); return t; };
const T = { grass: tex('assets/leafy_grass_diff_2k.jpg'), rock: tex('assets/rock_face_03_diff_1k.jpg'),
  gravel: tex('assets/gravel_ground_01_diff_1k.jpg'), bark: tex('assets/bark_brown_02_diff_1k.jpg') };
const canvas2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ctex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; return t; };


```

#### L161–194: the hillside

```js
/* ---------- the hillside ---------- */
const groundMat = new THREE.MeshStandardMaterial({ roughness: 1 });
groundMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, { tN, tGrass: { value: T.grass }, tRock: { value: T.rock }, tGravel: { value: T.gravel } });
  s.vertexShader = 'varying vec3 vW, vWN;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
  s.fragmentShader = 'uniform sampler2D tGrass, tRock, tGravel; varying vec3 vW, vWN; float rkM; vec3 bW; float rl(vec2 u){ return dot(texture2D(tRock, u / 8.).rgb, vec3(.33)) + .6 * dot(texture2D(tRock, u / 31.).rgb, vec3(.33)); }\n' + NOISE_GL + GROUND_GL + '\n' + s.fragmentShader.replace('#include <map_fragment>', `
    float slope = 1. - vWN.y, nM = fbm(vW.xz / 60.), nS = fbm(vW.xz / 9.), nF = fbm(vW.xz / 1.7), dist = length(vW - cameraPosition), far = smoothstep(150., 500., dist), up = smoothstep(170., 290., vW.y + (nM - .5) * 60.);
    vec3 grass = turf(vW.xz, tGrass, smoothstep(15., 60., dist)) * mix(.72, 1.15, smoothstep(10., 40., dist)); grass = mix(grass, turfTint(vW.xz) * (.75 + .6 * nS), far * .7);
    vec3 dirt = texture2D(tGravel, vW.xz / 3.).rgb * vec3(.62, .54, .44);
    vec3 bw = pow(abs(vWN), vec3(4.)); bw /= bw.x + bw.y + bw.z;
    vec3 rock = (texture2D(tRock, vW.zy / 8.).rgb * bw.x + texture2D(tRock, vW.xz / 8.).rgb * bw.y + texture2D(tRock, vW.xy / 8.).rgb * bw.z);
    rock = mix(rock, (texture2D(tRock, vW.zy / 31.).rgb * bw.x + texture2D(tRock, vW.xz / 31.).rgb * bw.y + texture2D(tRock, vW.xy / 31.).rgb * bw.z), .45); rock = pow(mix(vec3(dot(rock, vec3(.4, .4, .2))), rock, .24) * 1.5, vec3(1.45)) * vec3(.95, .95, .98) * (.7 + .6 * fbm(vec2(vW.y * .9 + nS * 3., nM * 8.)));
    vec3 c = mix(grass, dirt, smoothstep(.6, .72, nS + up * .05) * .6);
    vec3 woods = mix(vec3(.03, .045, .025), vec3(.3, .17, .035), smoothstep(.56, .64, fbm(vW.xz / 70. + 4.))) * (.6 + .9 * nS);
    c = mix(c, woods, far * smoothstep(.4, .52, nM + .1) * (1. - smoothstep(170., 240., vW.y)) * smoothstep(8., 30., vW.y));
    c = mix(c, rock, smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04));
    c = mix(c, rock * vec3(1.05, 1.03, 1.), smoothstep(290., 460., vW.y + (nM - .5) * 200.) * .85);
    float sn = snowAt(vW.xz, vW.y) * smoothstep(.42, .26, slope); c = mix(c, vec3(.8, .85, .95) * (.86 + .28 * nF), sn);
    float rk = smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04); rkM = rk * (1. - sn) * smoothstep(90., 12., dist); bW = bw;
    diffuseColor.rgb *= c;`).replace('#include <normal_fragment_maps>', `if (rkM > .01) { // cracks and ledges in the rock, drawn with light
      float e = .03, a0 = rl(vW.zy), b0 = rl(vW.xy); vec3 gr = bW.x * vec3(0., rl(vW.zy + vec2(0., e)) - a0, rl(vW.zy + vec2(e, 0.)) - a0) + bW.z * vec3(rl(vW.xy + vec2(e, 0.)) - b0, rl(vW.xy + vec2(0., e)) - b0, 0.);
      vec3 wn = inverseTransformDirection(normal, viewMatrix); normal = normalize((viewMatrix * vec4(normalize(wn - gr * 5. * rkM), 0.)).xyz); }`); };
const axis = (lo, hi, step, min, max) => { const a = []; for (let v = lo; v <= hi + 1e-6; v += step) a.push(v); let st = step, v = lo; while (v > min) { st *= 1.045; v -= st; a.unshift(v); } st = step; v = a[a.length - 1]; while (v < max) { st *= 1.045; v += st; a.push(v); } return a; };
{ const xs = axis(FX[0], FX[1], STEP, -7500, 7500), zs = axis(FZ[0], FZ[1], STEP, -1900, 7500), NX = xs.length, NZ = zs.length, pos = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3); let k = 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k += 3) { pos[k] = xs[i]; pos[k + 1] = H(xs[i], zs[j]); pos[k + 2] = zs[j]; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * NX + i, l = i ? a - 1 : a, rr = i < NX - 1 ? a + 1 : a, u = j ? a - NX : a, d = j < NZ - 1 ? a + NX : a; let gx = (pos[rr * 3 + 1] - pos[l * 3 + 1]) / (pos[rr * 3] - pos[l * 3]), gz = (pos[d * 3 + 1] - pos[u * 3 + 1]) / (pos[d * 3 + 2] - pos[u * 3 + 2]);
    const rd = roadD(pos[a * 3], pos[a * 3 + 2]), f = rd < 5.6 ? 1 - sstep(5.6, 3.7, rd) : 1; gx *= f; gz *= f; const m = Math.hypot(gx, 1, gz); nor[a * 3] = -gx / m; nor[a * 3 + 1] = 1 / m; nor[a * 3 + 2] = -gz / m; }                  // eased to flat beside the track, so the two meet without a line
  const pA = new THREE.BufferAttribute(pos, 3), nA = new THREE.BufferAttribute(nor, 3), TL = 120;
  for (let tj = 0; tj < NZ - 1; tj += TL) for (let ti = 0; ti < NX - 1; ti += TL) { const ie = Math.min(NX - 1, ti + TL), je = Math.min(NZ - 1, tj + TL), idx = new Uint32Array((ie - ti) * (je - tj) * 6), bx = new THREE.Box3(), v = new V3(); let k = 0;
    for (let j = tj; j < je; j++) for (let i = ti; i < ie; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1, ya = pos[a * 3 + 1], yb = pos[b * 3 + 1], yc = pos[c * 3 + 1], yd = pos[d * 3 + 1]; bx.expandByPoint(v.set(pos[a * 3], ya, pos[a * 3 + 2])); bx.expandByPoint(v.set(pos[d * 3], yd, pos[d * 3 + 2]));
      if (Math.abs(yb - yc) <= Math.abs(ya - yd)) { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } else { idx[k++] = a; idx[k++] = c; idx[k++] = d; idx[k++] = a; idx[k++] = d; idx[k++] = b; } }                // each square is split along its more level diagonal, so cuttings run clean
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pA); g.setAttribute('normal', nA); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); g.boundingBox = bx;
    const land = new THREE.Mesh(g, groundMat); land.receiveShadow = land.castShadow = true; scene.add(land); } }

```

#### L195–237: the big mountains (reads alp.bin)

```js
/* ---------- the big mountains: one carved by running water (tools/make-mountain.mjs), turned and stretched to make the ranges ---------- */
{ const buf = await (await fetch(new URL('assets/alp.bin?v=1', import.meta.url))).arrayBuffer(), N = 512, hs = new Uint16Array(buf, 0, N * N), cv = new Uint8Array(buf, N * N * 2);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.uniforms.tN = tN; s.uniforms.tRock = { value: T.rock };
    s.vertexShader = 'attribute float aSun, aCurve; varying float vSunl, vCv; varying vec3 vW, vWN;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vSunl = aSun; vCv = aCurve; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = objectNormal;');
    s.fragmentShader = 'uniform sampler2D tRock; varying float vSunl, vCv; varying vec3 vW, vWN;\n' + NOISE_GL + '\n' + s.fragmentShader
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('directLight.color *= smoothstep(ln - 5., ln + 5., wp.y);', 'directLight.color *= vSunl;'))
      .replace('#include <normal_fragment_maps>', `{ // small ribs and cracks the mesh is too coarse to carry
        vec2 q = vW.xz / 46. + vW.y / 90.; float e = .12, n0 = fbm(q), nx = fbm(q + vec2(e, 0.)), nz = fbm(q + vec2(0., e));
        vec3 wn = normalize(vWN + vec3(n0 - nx, 0., n0 - nz) / e * .34); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`)
      .replace('#include <map_fragment>', `
        vec3 wN = normalize(vWN); float sl = 1. - wN.y, nB = fbm(vW.xz / 420.), nM = fbm(vW.xz / 90.), nS = fbm(vW.xz / 24. + vW.y / 30.), y = vW.y + (nB - .5) * 420. + (nM - .5) * 120.;
        float strat = fbm(vec2(vW.y / 26. + nB * 6., nB * 3.));
        vec3 rock = mix(vec3(.13, .125, .13), vec3(.25, .22, .195), strat) * (.62 + .75 * nS) * (.9 + .25 * texture2D(tRock, vW.xy / 60. + vW.z / 80.).r);
        vec3 scree = vec3(.27, .255, .24) * (.8 + .4 * nS), turf = mix(vec3(.13, .135, .045), vec3(.3, .2, .08), nM) * (.7 + .6 * nS), woods = mix(vec3(.028, .042, .025), vec3(.26, .15, .035), smoothstep(.56, .66, nM)) * (.55 + 1. * nS);
        vec3 c = mix(rock, scree, smoothstep(.3, .16, sl) * .8);
        c = mix(c, turf, smoothstep(820., 520., y) * smoothstep(.44, .24, sl));
        c = mix(c, woods, smoothstep(470., 320., y) * smoothstep(.52, .36, sl) * smoothstep(.3, .42, nM));
        // snow lies where it is high and not too steep, runs down in the gullies, and is blown off the ridges
        float lie = smoothstep(700., 1200., y + vCv * 520.) * smoothstep(.7, .44, sl - vCv * .42 + (nS - .5) * .34 + (nM - .5) * .2);
        c = mix(c, vec3(.93, .95, 1.), clamp(lie, 0., 1.));
        diffuseColor.rgb *= c * (1. - .3 * clamp(vCv, 0., 1.) * (1. - lie));`); };
  const range = (cx, cz, size, high, turn, sx, stride, sink = 0) => {
    const M = Math.floor((N - 1) / stride) + 1, pos = new Float32Array(M * M * 3), hh = new Float32Array(M * M), cur = new Float32Array(M * M), sunl = new Float32Array(M * M), c = Math.cos(turn), sn = Math.sin(turn), cell = size / (M - 1);
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const q = j * stride * N + i * stride, u = (i / (M - 1) - 0.5) * size * sx, v = (j / (M - 1) - 0.5) * size; hh[k] = hs[q] / 65535 * high - sink; cur[k] = (cv[q] - 128) / 60;
      pos[k * 3] = cx + u * c - v * sn; pos[k * 3 + 1] = hh[k]; pos[k * 3 + 2] = cz + u * sn + v * c; }
    // the mountain's own shadow: from each spot, walk towards the sun and see whether a ridge is in the way
    const lx = SUN.x * c + SUN.z * sn, lz = -SUN.x * sn + SUN.z * c, l = Math.hypot(lx, lz), rise = SUN.y / Math.hypot(SUN.x, SUN.z), ux = lx / l / sx, uz = lz / l;
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { let worst = 9; for (let t = 3; t < 150 / stride; t *= 1.09) { const a = i + ux * t, b = j + uz * t; if (a < 0 || b < 0 || a >= M - 1 || b >= M - 1) break; const p = a | 0, q = b | 0, f = a - p, g = b - q, o = q * M + p;
        const hq = (hh[o] * (1 - f) + hh[o + 1] * f) * (1 - g) + (hh[o + M] * (1 - f) + hh[o + M + 1] * f) * g; worst = Math.min(worst, (hh[k] + t * cell * rise - hq) / (t * cell) * 8 + 0.7); if (worst < 0) break; }
      sunl[k] = Math.max(0, Math.min(1, worst)); }
    const idx = new Uint32Array((M - 1) * (M - 1) * 6); let k = 0; for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i, b = a + 1, d = a + M, e = d + 1; idx[k++] = a; idx[k++] = d; idx[k++] = b; idx[k++] = b; idx[k++] = d; idx[k++] = e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSun', new THREE.BufferAttribute(sunl, 1)); g.setAttribute('aCurve', new THREE.BufferAttribute(cur, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, mat)); };
  //      where          size  height turn  stretch detail
  range(-3650, 330,      5200, 1950, 0.5,  1,    1, 12);          // the big one, straight ahead on every westward leg
  range(-2300, 5000,     6200, 1750, 2.4,  1.2,  2, 14);          // the south side of the valley
  range(2500, 5600,      6400, 1500, 4.1,  1.3,  2, 14);
  range(5600, 1500,      6000, 1500, 1.2,  1,    3, 14);          // the way out, to the east
  range(700, -5000,      5600, 2100, 5.3,  1.2,  2, 60);          // behind the hairpins
  range(-7600, -2600,    6500, 2100, 3.3,  1,    3, 14);
}

```

#### L238–280: the track

```js
/* ---------- the track: gravel, two ruts worn by tractors, a strip of grass down the middle ---------- */
const strip = i => sstep(0.36, 0.56, vnoise(R.S[i] * 0.06, 2.5) * 0.65 + vnoise(R.S[i] * 0.31, 8.5) * 0.35) * (1 - 0.6 * sstep(0.03, 0.07, Math.abs(R.K[i])));      // how much grass has survived between the wheels
{
  const SX = [-3.7, -3.2, -2.7, -2.2, -1.8, -1.5, -1.25, -1.05, -0.85, -0.65, -0.45, -0.22, 0, 0.22, 0.45, 0.65, 0.85, 1.05, 1.25, 1.5, 1.8, 2.2, 2.7, 3.2, 3.7], pos = [], uv = [], mid = [], idx = [], n = SX.length;
  for (let i = 0; i <= R.n; i++) { const w = i % R.n, x = R.X[w], z = R.Z[w], y = R.Y[w] + 0.03, rx = -R.TZ[w], rz = R.TX[w], dist = i === R.n ? R.LEN : R.S[w], g = strip(w);
    for (const s of SX) { const a = Math.abs(s), rut = Math.exp(-(((a - 0.85) / 0.26) ** 2)) * (0.05 + 0.07 * vnoise(dist * 0.11, s > 0 ? 3 : 9)), hump = 0.05 * Math.exp(-((s / 0.3) ** 2)), side = a > 2 ? (a > 3.5 ? -0.36 : 0.07 * Math.sin((a - 2) * 2.1)) : 0;
      pos.push(x + rx * s, y - rut + hump + side + (vnoise(s * 1.4 + 3, dist * 0.45) - 0.5) * 0.07 + (vnoise(s * 3.1, dist * 1.4) - 0.5) * 0.025, z + rz * s); uv.push(s, dist); mid.push(g); }
    if (i) { const b = (i - 1) * n; for (let k = 0; k < n - 1; k++) idx.push(b + k, b + k + 1, b + k + n, b + k + 1, b + k + n + 1, b + k + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 1)); g.setIndex(idx); g.computeVertexNormals();
  { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.abs(uv[i * 2]) > 2.6) N.setXYZ(i, 0, 1, 0); }                  // the turf at the sides is lit like the hill it runs into
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tN, tG: { value: T.gravel }, tGrass: { value: T.grass }, uSunW: { value: SUN }, uAmt: sunAmt });
    s.vertexShader = 'attribute float aMid; varying vec2 vR; varying float vMid; varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vR = uv; vMid = aMid; vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D tG, tGrass; uniform vec3 uSunW; uniform float uAmt; varying vec2 vR; varying float vMid; varying vec3 vW; vec2 gN; float gWet, gPud;\n' + NOISE_GL + GROUND_GL + '\nfloat lum(vec3 c){ return dot(c, vec3(.35, .45, .2)); }\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 p = vR, q = vW.xz; float a = abs(p.x), n1 = fbm(p * vec2(1.6, .6)), n2 = fbm(p * vec2(6., 4.) + 7.), dist = length(vW - cameraPosition);
      // the gravel is a photograph, laid twice at different sizes and turns so the eye finds no pattern; its light and dark also give the bumps
      vec2 u1 = q / 1.5, u2 = mat2(.8, .6, -.6, .8) * q / 3.7; float sw = smoothstep(.35, .65, fbm(q * .35));
      vec3 g1 = texture2D(tG, u1).rgb, g2 = texture2D(tG, u2).rgb, gv = mix(g1, g2, sw); float l0 = lum(gv);
      vec2 e = vec2(1. / 700., 0.); float lx = mix(lum(texture2D(tG, u1 + e.xy).rgb), lum(texture2D(tG, u2 + e.xy).rgb), sw), lz = mix(lum(texture2D(tG, u1 + e.yx).rgb), lum(texture2D(tG, u2 + e.yx).rgb), sw);
      gN = vec2(l0 - lx, l0 - lz) * 4.5 * smoothstep(45., 5., dist);
      vec3 c = mix(vec3(l0), gv, .55); c = pow(c * 1.55, vec3(1.35)) * vec3(.9, .86, .8);
      float rut = exp(-pow((a - .85 + (n2 - .5) * .12) / .27, 2.));
      c *= mix(vec3(1.), vec3(.74, .68, .6), smoothstep(.42, .66, fbm(p * vec2(.9, .16) + 3.)));                              // browner where the earth comes through
      c *= 1. + .16 * rut;                                                                                                  // packed and pale where the wheels run
      // the hollows in the ruts hold the night's rain
      float low = fbm(vec2(p.y * .16, sign(p.x) * 5. + 2.)) + (n1 - .5) * .22; gWet = smoothstep(.54, .66, low) * smoothstep(.15, .75, rut); gPud = smoothstep(.665, .69, low - (l0 - .3) * .12) * smoothstep(.5, .72, rut);
      c *= 1. - .48 * gWet;
      // turf: bare earth first, then grass, with a ragged edge that follows the stones
      float mid = vMid * smoothstep(.5, .16, a + (n2 - .5) * .45), edge = smoothstep(1.2, 2., a + (n1 - .5) * 1.1 + (n2 - .5) * .5), t = max(mid, edge) + (l0 - .32) * -.5;
      c = mix(c, vec3(.085, .06, .038) * (.5 + 2. * l0), smoothstep(.18, .42, t) * .85);
      float gt = smoothstep(.42, .6, t); c = mix(c, turf(q, tGrass, 0.), gt); gN *= 1. - .6 * gt; gWet *= 1. - gt; gPud *= 1. - smoothstep(.2, .4, t);
      float sn = snowAt(q, vW.y) * smoothstep(.14, .36, t + (n1 - .5) * .3); c = mix(c, vec3(.8, .85, .95) * (.85 + .3 * n2), sn); gPud *= 1. - sn;
      c = mix(c, vec3(.018, .016, .014), gPud * .85);
      diffuseColor.rgb *= c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.96, .55, gWet), .04, gPud);')
      .replace('#include <normal_fragment_maps>', `vec3 wN = inverseTransformDirection(normal, viewMatrix); wN = normalize(mix(wN + vec3(gN.x, 0., gN.y), vec3(0., 1., 0.), gPud)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `{ vec3 vd = normalize(vW - cameraPosition), rd = reflect(vd, vec3(0., 1., 0.)); float fr = .04 + .96 * pow(1. - max(-vd.y, 0.), 5.);
        totalEmissiveRadiance += gPud * fr * skyCol(rd, uSunW) * .85; }`); };
  const road = new THREE.Mesh(g, m); road.receiveShadow = true; scene.add(road);
}

const WALLED = [];                                        // spots with a wall on them, where no grass grows
```

#### L281–355: stone walls, hairpin signs, chalets, rails, the hut, the chapel

```js
/* ---------- stone walls: wherever the ground falls away, a wall holds the road up, with a low parapet along the top ---------- */
{ // the stones are drawn: rough courses of blocks, each a little different, with dark gaps between
  const [wc, wg] = canvas2d(512, 512), [, hb] = canvas2d(4, 4); void hb; wg.fillStyle = '#4b4740'; wg.fillRect(0, 0, 512, 512);
  for (let y = 0, row = 0; y < 512; row++) { const rh = row === 11 ? 512 - y : 34 + rnd() * 16; let x = -rnd() * 60; const x0 = x; while (x < 512 + x0) { const w = Math.min(34 + rnd() * 70, 512 + x0 - x + 4), l = 84 + rnd() * 58, warm = rnd() * 16;
      for (const o of [0, 512]) { wg.fillStyle = `rgb(${l + warm | 0},${l + warm * 0.5 | 0},${l - 6 | 0})`; wg.beginPath(); wg.roundRect(x + o + 1.5, y + 1.5, w - 3, rh - 3, 9); wg.fill(); wg.fillStyle = 'rgba(255,255,255,.06)'; wg.fillRect(x + o + 5, y + 3, w - 10, 3); wg.fillStyle = 'rgba(0,0,0,.2)'; wg.fillRect(x + o + 4, y + rh - 8, w - 8, 5); }
      x += w; } y += rh; if (row === 11) break; }
  for (let i = 0; i < 9000; i++) { wg.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * 0.2})` : `rgba(255,250,235,${rnd() * 0.16})`; wg.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 4, 1 + rnd() * 3); }
  for (let i = 0; i < 90; i++) { wg.fillStyle = `rgba(${90 + rnd() * 40},${100 + rnd() * 30},50,${rnd() * 0.22})`; wg.beginPath(); wg.ellipse(rnd() * 512, rnd() * 512, 5 + rnd() * 20, 4 + rnd() * 10, 0, 0, 6.3); wg.fill(); }
  const wt = ctex(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; const stone = new THREE.MeshStandardMaterial({ map: wt, bumpMap: wt, bumpScale: 4, color: 0xd8d0c4, roughness: 1, side: THREE.DoubleSide });
  const P = [], U = [], I = [], quad = (a, b, c, d, u0, u1, v0, v1) => { const k = P.length / 3; for (const p of [a, b, c, d]) P.push(p.x, p.y, p.z); U.push(u0, v0, u1, v0, u1, v1, u0, v1); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const WALL_END = R.view + 260, IN = 3.05, OUT = 3.6;
  for (const sd of [-1, 1]) { const need = []; for (let i = 0; i <= R.LEN; i++) { const f = frameAt(i), y = H(f.p.x + f.r.x * sd * 7.5, f.p.z + f.r.z * sd * 7.5); need.push(i < WALL_END && f.p.y - y > 1.5 ? 1 : 0); }
    const on = need.map((_, i) => { let c = 0; for (let k = -5; k <= 5; k++) c += need[i + k] || 0; return c >= 5; });
    for (let i = 0; i < R.LEN - 1; i++) { if (!on[i]) continue; const a = frameAt(i), b = frameAt(i + 1); WALLED.push([a.p.x + a.r.x * sd * 3.35, a.p.z + a.r.z * sd * 3.35]); const pt = (f, d, y) => new V3(f.p.x + f.r.x * sd * d, f.p.y + y, f.p.z + f.r.z * sd * d);
      const gap = (i % 7) === 0 && on[i - 1] && on[i + 1], top = gap ? 0.06 : 0.36 + 0.08 * hash(i, sd);                                   // a gap every few metres lets the rain and snow off the road
      quad(pt(a, IN, -0.5), pt(b, IN, -0.5), pt(b, IN, top), pt(a, IN, top), i / 3, (i + 1) / 3, 0, (top + 0.5) / 3);
      quad(pt(a, OUT + 0.5, -6), pt(b, OUT + 0.5, -6), pt(b, OUT, top), pt(a, OUT, top), i / 3, (i + 1) / 3, 0, (top + 6) / 3);
      quad(pt(a, IN, top), pt(b, IN, top), pt(b, OUT, top), pt(a, OUT, top), i / 3, (i + 1) / 3, 0.02, 0.18);
      const prev = on[i - 1] ? ((i - 1) % 7 === 0 ? 0.06 : 0.36 + 0.08 * hash(i - 1, sd)) : -1; if (prev !== top) quad(pt(a, IN, -0.3), pt(a, OUT, -0.3), pt(a, OUT, Math.max(top, prev)), pt(a, IN, Math.max(top, prev)), 0, 0.2, 0, 0.3);
      if (!on[i + 1]) quad(pt(b, IN, -0.3), pt(b, OUT, -0.3), pt(b, OUT, top), pt(b, IN, top), 0, 0.2, 0, 0.3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, stone); m.castShadow = m.receiveShadow = true; scene.add(m);

  // a numbered sign on the outside of each bend, counting down to the top, with the height above the sea
  const wood = new THREE.MeshStandardMaterial({ map: T.bark, color: 0x8a6a4c, roughness: 0.9 });
  R.hair.forEach((hs, b) => { const f = frameAt(hs), out = f.k > 0 ? -1 : 1, g = new THREE.Group(), [c, x] = canvas2d(512, 320);
    x.fillStyle = '#7a1f1a'; x.fillRect(0, 0, 512, 320); x.strokeStyle = '#f3ead6'; x.lineWidth = 9; x.strokeRect(16, 16, 480, 288); x.fillStyle = '#f6eedd'; x.textAlign = 'center';
    x.font = '700 170px Helvetica, Arial, sans-serif'; x.fillText(String(BENDS - b), 256, 190); x.font = '600 50px Helvetica, Arial, sans-serif'; x.fillText(`${Math.round(ALT + f.p.y)} m`, 256, 270);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.94, 0.05), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: ctex(c), roughness: 0.6 }), wood]); board.position.y = 1.75; g.add(board);
    for (const sx of [-0.55, 0.55]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), wood); p.position.set(sx, 0.9, -0.08); g.add(p); }
    const e = frameAt(hs - 24); g.position.copy(f.p).addScaledVector(f.r, out * 4.6); g.rotation.y = Math.atan2(e.p.x - g.position.x, e.p.z - g.position.z); g.traverse(o => { o.castShadow = o.receiveShadow = true; }); scene.add(g); });

  // chalets on the valley floor: white below, dark timber above, wide roofs
  const white = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.95 }), timber = new THREE.MeshStandardMaterial({ map: T.bark, color: 0x7a5236, roughness: 0.9 }), slate = new THREE.MeshStandardMaterial({ map: T.rock, color: 0x6d6a68, roughness: 0.9 }), pane = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.25 }), glow = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: new THREE.Color(1, 0.58, 0.24), emissiveIntensity: 1.5 });      // glow: somebody is up
  const box = (g, w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  for (const [cx, cz, a, k] of [[330, 268, 0.3, 1], [352, 300, 1.5, 0.8], [250, 250, -0.2, 1.1], [215, 290, 1.2, 0.9], [150, 262, 0.1, 1], [60, 250, 0.5, 0.9], [100, 310, 1.4, 1.1], [-40, 280, 0.2, 1], [-120, 330, 0.9, 0.8], [-210, 300, 0.4, 1], [440, 320, 0.2, 1], [20, 350, 1.2, 0.9], [516, 300, 1.3, 1], [668, 290, 0.2, 1], [716, 312, 1.4, 0.9], [640, 326, 0.8, 0.9], [500, 226, 0.1, 0.9]]) {
    const g = new THREE.Group(); g.position.set(cx, Math.min(H(cx - 5, cz - 5), H(cx + 5, cz + 5), H(cx + 5, cz - 5), H(cx - 5, cz + 5)), cz); g.rotation.y = a; g.scale.setScalar(k); scene.add(g);
    box(g, 9, 4, 8, 0, 1.4, 0, white); box(g, 9.2, 2.6, 8.2, 0, 4.6, 0, timber); box(g, 9.8, 0.15, 1.2, 0, 3.5, 4.5, timber); box(g, 9.8, 0.8, 0.08, 0, 4.0, 5.05, timber);
    const gs = new THREE.Shape([new THREE.Vector2(-4.6, 5.9), new THREE.Vector2(4.6, 5.9), new THREE.Vector2(0, 8.3)]), gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 8.2, bevelEnabled: false }).translate(0, 0, -4.1), timber); gable.castShadow = true; g.add(gable);
    for (const q of [-1, 1]) { const r = box(g, 6.5, 0.28, 11, q * 2.75, 7.15, 0.5, slate); r.rotation.z = -q * 0.48; }
    box(g, 0.9, 2, 0.9, 2, 8.3, -2, white);
    for (const z of [4.02, 4.14]) for (const x of [-2.8, 0, 2.8]) box(g, 1.1, 1.2, 0.06, x, z < 4.1 ? 1.9 : 4.7, z, hash(cx + x, z * 9) > 0.62 ? glow : pane); }

  // wooden rails on the way down, where the ground falls away
  { const post = [], rail = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const sd of [-1, 1]) for (let i = WALL_END; i < R.home + 60; i += 2.6) { const f = frameAt(i), g = frameAt(i + 2.6), need = [f, g].every(f => f.p.y - H(f.p.x + f.r.x * sd * 8, f.p.z + f.r.z * sd * 8) > 1.3); if (!need) continue;
        const a = f.p.clone().addScaledVector(f.r, sd * 3.25), b = g.p.clone().addScaledVector(g.r, sd * 3.25), d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(new V3(0, 0, 1), d.clone().normalize());
        post.push(new THREE.Matrix4().compose(a.clone().add(new V3(0, 0.42, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.1, rnd() * 3, (rnd() - 0.5) * 0.1)), new V3(0.13, 1.25, 0.13)));
        for (const h of [0.42, 0.82]) rail.push(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5).add(new V3(0, h + (rnd() - 0.5) * 0.06, 0)), q, new V3(0.05, 0.11, L + 0.25))); }
    const wm = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xe8dac4, roughness: 1 }); for (const [list, geo] of [[post, new THREE.CylinderGeometry(0.5, 0.55, 1, 7)], [rail, new THREE.BoxGeometry(1, 1, 1)]]) { const im = new THREE.InstancedMesh(geo, wm, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); } }

  // the top of the pass: a stone hut with a timber roof, a tall cross, a sign, a bench and a cairn
  { const f = frameAt(R.view), yaw = Math.atan2(f.r.x, f.r.z), g = new THREE.Group(), c = f.p.clone().addScaledVector(f.r, -15).addScaledVector(f.t, 8); g.position.set(c.x, H(c.x, c.z) - 0.1, c.z); g.rotation.y = yaw; scene.add(g);
    const st = new THREE.MeshStandardMaterial({ map: stone.map, bumpMap: stone.map, bumpScale: 3, color: 0xd2cabf, roughness: 1 }), lit = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: new THREE.Color(1, 0.6, 0.26), emissiveIntensity: 1.6 }), red = new THREE.MeshStandardMaterial({ color: 0x7a2a1e, roughness: 0.8 });
    box(g, 11, 3.2, 7, 0, 1.4, 0, st);
    const gs = new THREE.Shape([new THREE.Vector2(-3.5, 3), new THREE.Vector2(3.5, 3), new THREE.Vector2(0, 5.4)]), gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 11, bevelEnabled: false }).translate(0, 0, -5.5).rotateY(Math.PI / 2), timber); gable.castShadow = gable.receiveShadow = true; g.add(gable);
    for (const q of [-1, 1]) { const r = box(g, 12.4, 0.22, 5.1, 0, 4.3, q * 2.1, slate); r.rotation.x = q * 0.6; }
    box(g, 0.9, 2.2, 0.9, -3.2, 5.2, -1, st); box(g, 1.1, 2.1, 0.12, 0.6, 1.0, 3.52, timber);
    for (const x of [-3.4, 3.6]) { box(g, 1.0, 1.0, 0.1, x, 1.7, 3.5, lit); for (const q of [-1, 1]) box(g, 0.5, 1.1, 0.08, x + q * 0.78, 1.7, 3.56, red); }
    box(g, 2.4, 0.08, 0.45, -1.4, 0.5, 4.3, timber); for (const x of [-2.4, -0.4]) box(g, 0.08, 0.5, 0.4, x, 0.22, 4.3, timber);
    const put = (a, d, o, ry = yaw) => { const p = f.p.clone().addScaledVector(f.t, a).addScaledVector(f.r, d); o.position.set(p.x, H(p.x, p.z) - 0.05, p.z); o.rotation.y = ry; scene.add(o); return o; };
    const cross = new THREE.Group(); box(cross, 0.26, 6.4, 0.26, 0, 3, 0, timber); box(cross, 2.7, 0.24, 0.24, 0, 4.9, 0, timber); put(-13, -11, cross);
    const cairn = new THREE.Group(); for (let i = 0; i < 26; i++) { const t = i / 26, r = (1 - t) * 0.75, a = i * 2.4, b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.27 - t * 0.12, 0), slate); b.position.set(Math.cos(a) * r, t * 1.35, Math.sin(a) * r); b.rotation.set(i, i * 2, i); b.scale.y = 0.6; b.castShadow = b.receiveShadow = true; cairn.add(b); } put(-20, -8.5, cairn);
    const [sc, x] = canvas2d(768, 320); x.fillStyle = '#4b3220'; x.fillRect(0, 0, 768, 320); x.strokeStyle = '#d9c9a8'; x.lineWidth = 8; x.strokeRect(16, 16, 736, 288); x.fillStyle = '#f2e6c8'; x.textAlign = 'center'; x.font = '700 96px Georgia, serif'; x.fillText('ALPINE PASS', 384, 150); x.font = '500 64px Georgia, serif'; x.fillText(`${Math.round(ALT + f.p.y)} m`, 384, 248);
    const sign = new THREE.Group(), bd = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.12, 0.07), [timber, timber, timber, timber, new THREE.MeshStandardMaterial({ map: ctex(sc), roughness: 0.8 }), timber]); bd.position.y = 2.1; bd.castShadow = true; sign.add(bd); for (const q of [-1.15, 1.15]) box(sign, 0.13, 3, 0.13, q, 1.3, -0.1, timber); put(-6, -5.4, sign, Math.atan2(-f.t.x, -f.t.z) + 0.35); }

  // a white chapel among the chalets by the start
  { const g = new THREE.Group(); g.position.set(596, H(596, 284) - 0.3, 284); g.rotation.y = 0.25; scene.add(g);
    box(g, 6, 5, 10, 0, 2.3, 0, white); const gs = new THREE.Shape([new THREE.Vector2(-3, 4.7), new THREE.Vector2(3, 4.7), new THREE.Vector2(0, 8)]), gb = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 10, bevelEnabled: false }).translate(0, 0, -5), white); gb.castShadow = true; g.add(gb);
    for (const q of [-1, 1]) { const r = box(g, 4.9, 0.2, 11, q * 1.75, 6.3, 0, slate); r.rotation.z = -q * 0.84; }
    box(g, 2.8, 10, 2.8, 0, 4.8, -5.6, white); const sp = new THREE.Mesh(new THREE.ConeGeometry(2.35, 6, 4).rotateY(Math.PI / 4), slate); sp.position.set(0, 12.8, -5.6); sp.castShadow = true; g.add(sp); box(g, 0.1, 1.4, 0.1, 0, 16.3, -5.6, timber); box(g, 0.7, 0.1, 0.1, 0, 16.5, -5.6, timber);
    for (const z of [-2.5, 0.5, 3.4]) for (const q of [-1, 1]) box(g, 0.06, 1.9, 0.8, q * 3.01, 2.7, z, glow); for (const q of [-1, 1]) box(g, 0.06, 1.3, 0.8, q * 1.42, 7.9, -5.6, pane); }
}


```

#### L356–428: trees: spruces and golden larches

```js
/* ---------- trees: spruces and golden larches ----------
   Each bough is a drooping frond, folded along its middle like a roof, and its picture is drawn twig by twig and needle by needle.
   Close to, a tree has some hundred and seventy boughs; further off, sixty; and far away it is a picture of itself that turns to face you. */
// (leaves and grass take one shadow sample instead of a soft-edged many: among needles and blades nobody can tell, and it is far quicker)
const leafFix = (m, glow, extra) => { m.onBeforeCompile = s => { s.uniforms.uSunV = sunV; s.uniforms.uSunAmt = sunAmt; s.uniforms.uGlow = { value: glow };
    s.fragmentShader = '#undef SHADOWMAP_TYPE_PCF_SOFT\nuniform vec3 uSunV; uniform float uGlow, uSunAmt;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .2; material.specularF90 = .15;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a * (1. + .3 * max(0., log2(max(fwidth(vMapUv).x * 1024., 1.)))) - .42) / max(fwidth(diffuseColor.a), .02) + .5, 0., 1.); if (diffuseColor.a < .06) discard;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float bk = max(dot(normalize(-vViewPosition), uSunV), 0.); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.9, 1.2, .55) * uGlow * uSunAmt * (pow(bk, 6.) + .25 * pow(bk, 2.)); }`); if (extra) extra(s); }; return m; };
function frond(dark, mid, light, loose, nt = 40, reach = 1) {                 // one bough seen from above, pointing right
  const W = 1024, Hh = 512, [c, x] = canvas2d(W, Hh), tw = [];
  const twig = (x0, y0, a, L, w, lev, sh) => { const bend = (rnd() - 0.5) * 0.25, n = Math.max(3, L / 14 | 0); let px = x0, py = y0; const pts = [[px, py, a]];
    for (let i = 1; i <= n; i++) { const aa = a + bend * i / n; px += Math.cos(aa) * L / n; py += Math.sin(aa) * L / n; pts.push([px, py, aa]); }
    tw.push([pts, w, lev, sh]); return pts; };
  const main = twig(6, 256, 0, 985, 5, 0, 0.3);
  for (let k = 0; k < nt; k++) { if (rnd() < 0.08) continue; const t = 0.02 + (k + rnd() * 0.6) / nt * 0.95, sd = k % 2 ? 1 : -1, p = main[Math.min(main.length - 1, t * (main.length - 1) | 0)], env = Math.pow(1 - t, 0.72) * Math.min(1, 0.35 + t * 4.5), L = Math.min(250, (250 * env + 12) * reach * (0.45 + rnd() * 0.65)), a = p[2] + sd * (0.98 - 0.4 * t + (rnd() - 0.5) * 0.22), sh = 0.35 + rnd() * 0.65, pts = twig(p[0], p[1], a, L, 2.2, 1, sh);
    if (L > 44) for (let j = 1; j < pts.length - 1; j++) for (const s2 of [1, -1]) { if (rnd() < 0.3) continue; const q = pts[j], u = j / pts.length; twig(q[0], q[1], q[2] + s2 * (0.75 + rnd() * 0.3), (L * 0.24 * (1 - u) + 10) * (0.5 + rnd() * 0.7), 1.2, 2, sh * (0.8 + rnd() * 0.3)); } }
  x.lineCap = 'round';
  const needles = (pts, sh, pass) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay, a] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay);
      for (let d = 0; d < L; d += pass ? 2.6 : 2.2) for (const sd of [1, -1]) { if (rnd() < loose) continue; const u = d / L, cx = mix(ax, bx, u), cy = mix(ay, by, u), an = a + sd * (0.55 + rnd() * 0.5), nl = (pass ? 6 : 8) + rnd() * 5, tip = (i + u) / pts.length, k = pass ? Math.min(1, sh * 0.55 + tip * 0.5 + rnd() * 0.25) : rnd() * 0.35 * sh, A = k < 0.5 ? dark : mid, B = k < 0.5 ? mid : light, f = k < 0.5 ? k * 2 : k * 2 - 1;
        x.strokeStyle = `rgb(${mix(A[0], B[0], f) | 0},${mix(A[1], B[1], f) | 0},${mix(A[2], B[2], f) | 0})`; x.lineWidth = pass ? 1.5 : 2.2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * nl, cy + Math.sin(an) * nl); x.stroke(); } } };
  for (const lev of [2, 1, 0]) for (const [pts, , l, sh] of tw) if (l === lev) needles(pts, sh, 0);
  for (const [pts, w] of tw) { x.strokeStyle = 'rgb(52,38,26)'; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); }
  for (const lev of [2, 1]) for (const [pts, , l, sh] of tw) if (l === lev) needles(pts, sh, 1);
  const im = x.getImageData(0, 0, W, Hh), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = mix(dark[0], mid[0], 0.5); d[i + 1] = mix(dark[1], mid[1], 0.5); d[i + 2] = mix(dark[2], mid[2], 0.5); }        // no black fringes
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), W, Hh, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const shadeAll = (g, v) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
function conifer(h, seedN, nb, segs, larch) {
  seed = seedN; const P = [], U = [], N = [], C = [], I = [], lop = [...Array(7)].map(() => 0.82 + rnd() * 0.36), wide = larch ? 0.19 : 0.17, from = larch ? 0.14 : 0.035;
  for (let k = 0; k < nb; k++) { const t = Math.pow((k + rnd() * 0.9) / nb, 0.92), y = h * mix(from, 0.985, t), az = k * 2.39996 + (rnd() - 0.5) * 0.9, sec = ((az % 6.283) / 6.283 * 7) | 0;
    const L = h * (wide * Math.pow(1 - t, larch ? 0.7 : 0.82) * (t < 0.08 ? 0.75 : 1) + 0.012) * lop[sec] * (0.5 + rnd() * 0.62) * (nb < 150 ? 1.12 : 1), ca = Math.cos(az), sa = Math.sin(az);
    const p = mix(larch ? 0.1 : -0.12, 0.75, Math.pow(t, 1.6)) + (rnd() - 0.5) * 0.42, dr = mix(larch ? 0.42 : 0.78, 0.2, t), fold = mix(larch ? 0.35 : 0.75, 0.3, t) + rnd() * 0.15, wd = (L * (larch ? 0.62 : 0.7) + h * 0.012) * (nb < 150 ? 1.45 : 1), roll = (rnd() - 0.5) * 0.9, b0 = P.length / 3, tone = 0.72 + rnd() * 0.5;
    for (let i = 0; i <= segs; i++) { const u = i / segs, r = L * u, yy = y + L * (p * u - dr * u * u + (larch ? 0.16 : 0.3) * u * u * u); 
      for (const s of [-1, 0, 1]) { const o = s * wd * 0.5, dn = -Math.abs(o) * fold + o * roll; P.push(ca * r - sa * o * 1, yy + dn, sa * r + ca * o); U.push(u, 0.5 + s * 0.5);
        const nx = ca * (0.35 + 0.6 * u) - sa * s * 0.45, nz = sa * (0.35 + 0.6 * u) + ca * s * 0.45, ny = 0.75, nl = Math.hypot(nx, ny, nz); N.push(nx / nl, ny / nl, nz / nl);
        const v = mix(larch ? 0.5 : 0.28, 1, Math.pow(u, 0.8)) * mix(0.72, 1, t) * (s ? 0.92 : 1) * tone; C.push(v, v, v); } }
    for (let i = 0; i < segs; i++) for (const j of [0, 1]) { const a = b0 + i * 3 + j; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
  const g = new THREE.BufferGeometry(); for (const [n, a, z] of [['position', P, 3], ['uv', U, 2], ['normal', N, 3], ['color', C, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, z)); g.setIndex(I);
  return [g, shadeAll(new THREE.CylinderGeometry(h * 0.002, h * 0.0145, h, segs > 1 ? 9 : 5, 1).translate(0, h / 2, 0), larch ? 0.75 : 0.6)];
}
const trees = (() => {
  const fm = (map, glow) => leafFix(new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true }), glow);
  const sprM = fm(frond([17, 27, 20], [44, 62, 38], [112, 122, 66], 0.1, 44), 0.8), larM = fm(frond([92, 62, 20], [182, 130, 40], [236, 196, 96], 0.35, 34, 0.9), 0.8);
  sprM.color.setRGB(1.6, 1.6, 1.45); T.bark.repeat.set(1, 4); const bark = new THREE.MeshStandardMaterial({ map: T.bark, color: 0xd8c2b2, roughness: 1, vertexColors: true });
  const kinds = [[22, 101, 0], [24, 202, 0], [20, 303, 0], [21, 404, 1], [18, 505, 1]].map(([h, sd, larch]) => ({ h, larch, hi: conifer(h, sd, larch ? 210 : 270, 3, larch), lo: conifer(h, sd + 7, larch ? 80 : 100, 1, larch), mat: larch ? larM : sprM, set: [] }));
  // a portrait of each tree, taken once from the side, for when it is far away
  const portrait = k => { const h = k.h, s2 = new THREE.Scene(), cam = new THREE.OrthographicCamera(-h * 0.25, h * 0.25, h * 1.02, -h * 0.02, -50, 50); s2.add(new THREE.AmbientLight(0xffffff, Math.PI));
    const fl = new THREE.MeshLambertMaterial({ map: k.mat.map, color: k.mat.color, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true }); s2.add(new THREE.Mesh(k.hi[0], fl), new THREE.Mesh(k.hi[1], new THREE.MeshLambertMaterial({ color: 0x2e2218 })));
    const rt = new THREE.WebGLRenderTarget(512, 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), bg = k.larch ? 0x6b4414 : 0x141d12;
    renderer.setClearColor(bg, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s2, cam); renderer.setRenderTarget(null); renderer.setClearColor(0, 1);
    const g = new THREE.PlaneGeometry(h * 0.5, h * 1.04).translate(0, h * 0.5, 0);
    return [g, leafFix(new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 }), k.larch ? 0.7 : 0.45, s => {
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec3 ip = instanceMatrix[3].xyz, fw = cameraPosition - ip; fw.y = 0.; fw = normalize(fw); vec3 rt = vec3(fw.z, 0., -fw.x);
        vec3 wq = ip + rt * position.x * length(instanceMatrix[0].xyz) + vec3(0., position.y * length(instanceMatrix[1].xyz), 0.); vec4 mvPosition = viewMatrix * vec4(wq, 1.); gl_Position = projectionMatrix * mvPosition;
        vNormal = normalize((viewMatrix * vec4(normalize(rt * (uv.x - .5) * 3.2 + vec3(0., .55, 0.) + fw * .55), 0.)).xyz);`); })]; };
  for (const k of kinds) k.far = portrait(k);
  // where they grow: woods on the lower slopes, thinning with height, larches more towards the top, and open ground between the bends
  seed = 77; const all = [], add = (x, y, z, s, lar) => { const ks = kinds.filter(k => !!k.larch === lar), k = ks[rnd() * ks.length | 0], m = new THREE.Matrix4().compose(new V3(x, y - 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.05, rnd() * 6.283, (rnd() - 0.5) * 0.05)), new V3(s, s * (0.9 + rnd() * 0.25), s)), v = 0.78 + rnd() * 0.4;
    k.set.push({ x, y, z, m: m.elements, c: lar ? [v * (0.95 + rnd() * 0.1), v * (0.9 + rnd() * 0.16), v * 0.9] : [v * (0.95 + rnd() * 0.15), v, v * 0.95] }); all.push(1); };
  for (let n = 0, c = 0; n < 300000 && c < 9000; n++) { const x = FX[0] + 5 + rnd() * (FX[1] - FX[0] - 10), z = FZ[0] + 5 + rnd() * (FZ[1] - FZ[0] - 10), d = roadD(x, z); if (d < 5.5 || d > 130 || [[596, 284]].some(([a, b]) => Math.hypot(x - a, z - b) < 14)) continue; const y = H(x, z), inside = Math.abs(x - 10) < 128 && z < 160;
    const grove = fbm(x / 38 + 9, z / 38 + 2, 3), low = 1 - sstep(105, 225, y), p = (inside ? 0.05 + 0.3 * sstep(0.5, 0.62, grove) : 0.15 + 0.85 * sstep(0.4, 0.56, grove)) * low * (z > 225 ? 0.35 : 1) * (d < 9 ? 0.35 : 1); if (rnd() > p || slopeAt(x, z) > 1.0) continue;
    c++; add(x, y, z, (0.5 + rnd() * 0.62) * mix(1, 0.62, sstep(100, 215, y)), fbm(x / 55 + 30, z / 55, 3) + sstep(20, 150, y) * 0.16 > 0.57); }
  for (let n = 0, c = 0; n < 160000 && c < 17000; n++) { const x = -1900 + rnd() * 4700, z = -560 + rnd() * 1960, d = roadD(x, z); if (d < 130) continue; const y = H(x, z); if (y > 235) continue;
    const grove = fbm(x / 110 + 9, z / 110 + 2, 4), p = (z > 240 ? sstep(0.5, 0.58, grove) * 0.9 + sstep(800, 1000, z) : sstep(0.34, 0.48, grove)) * (1 - sstep(120, 230, y)); if (rnd() > p) continue; c++; add(x, y, z, 0.6 + rnd() * 0.55, fbm(x / 70 + 30, z / 70, 3) + sstep(20, 200, y) * 0.14 > 0.58); }
  const mk = (geo, mat, n, cast) => { const im = new THREE.InstancedMesh(geo, mat, n); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = cast; im.receiveShadow = cast; im.frustumCulled = false; scene.add(im); return im; };
  for (const k of kinds) { const n = k.set.length, a = Math.min(n, 260), b = Math.min(n, 1300); k.im = [[mk(k.hi[0], k.mat, a, true), mk(k.hi[1], bark, a, true)], [mk(k.lo[0], k.mat, b, true), mk(k.lo[1], bark, b, true)], [mk(k.far[0], k.far[1], n, false)]]; }
  const was = new V3(1e9, 0, 0);
  return { sort(cam) { if (was.distanceToSquared(cam) < 9) return; was.copy(cam);                       // every few metres, sort them by how far away they are
    for (const k of kinds) { const n = [0, 0, 0]; for (const t of k.set) { const d = (t.x - cam.x) ** 2 + (t.y - cam.y) ** 2 + (t.z - cam.z) ** 2; let l = d < 3600 ? 0 : d < 17000 ? 1 : 2; while (l < 2 && n[l] >= k.im[l][0].count0) l++; for (const im of k.im[l]) { im.instanceMatrix.array.set(t.m, n[l] * 16); im.instanceColor.array.set(t.c, n[l] * 3); } n[l]++; }
      k.im.forEach((ims, l) => ims.forEach(im => { im.count = n[l]; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; })); } }, init() { for (const k of kinds) for (const ims of k.im) for (const im of ims) im.count0 = im.count; return this; } }.init();
})();

```

#### L429–471: close to the track: grass, stones, boulders

```js
/* ---------- close to the track: every blade of grass, rusty shrubs, stones and boulders ----------
   The grass is two square patches that move along with you. Each clump keeps its place on the ground as the patch slides over it, and
   the graphics card plants it: it looks up the height of the hill, stays off the gravel and the rock, and bends it in the wind. */
const grass = (() => {
  const dat = new Float32Array(GX * GZ * 2); for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) { dat[k * 2] = GH[k] + (GD[k] < FLAT ? 0.33 : 0); dat[k * 2 + 1] = GD[k]; }
  for (const [x, z] of WALLED) { const i0 = Math.round((x - FX[0]) / STEP), j0 = Math.round((z - FZ[0]) / STEP); for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) if (i >= 0 && j >= 0 && i < GX && j < GZ && Math.hypot(FX[0] + i * STEP - x, FZ[0] + j * STEP - z) < 0.95) dat[(j * GX + i) * 2 + 1] = 1.62; }
  renderer.extensions.get('OES_texture_float_linear'); const tH = new THREE.DataTexture(dat, GX, GZ, THREE.RGFormat, THREE.FloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
  const clump = (n, spread) => { const P = [], B = [], I = []; for (let b = 0; b < n; b++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * spread, cx = Math.cos(a) * r, cz = Math.sin(a) * r, h = 0.5 + rnd() * 0.6, f = rnd() * 6.283, ln = 0.12 + rnd() * 0.5, w = 0.0085 + rnd() * 0.006, k = P.length / 3, dx = Math.cos(f), dz = Math.sin(f), tone = rnd();
      for (const [t, s] of [[0, -1], [0, 1], [0.5, -0.8], [0.5, 0.8], [1, 0]]) { const l = ln * t * t * h; P.push(cx + dx * l - dz * s * w, h * t * (1 - 0.25 * ln * t), cz + dz * l + dx * s * w); B.push(t, tone); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length / 3).fill([0, 1, 0]).flat(), 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 2)); g.setIndex(I); return g; };
  const U = { uT: skyU.uTime, tH: { value: tH }, uC: { value: new V3() } };
  const mat = (tile, inner, size, fixed) => { const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { tN, uSunV: sunV, uSunAmt: sunAmt, tGrass: { value: T.grass } });
      s.vertexShader = `attribute vec2 aB; attribute vec4 aI; uniform float uT; uniform sampler2D tH; uniform vec3 uC; varying vec3 vG; varying float vTip;\n${NOISE_GL}${GROUND_GL}\n` + s.vertexShader.replace('#include <begin_vertex>', `
        vec2 w; float g, y; ${fixed ? `w = aI.xz; y = aI.y; g = smoothstep(42., 30., distance(w, uC.xz)) * (.45 + .5 * aI.w);` : `
        w = uC.xz + mod(aI.xy - uC.xz, ${tile.toFixed(1)}) - ${(tile / 2).toFixed(1)}; vec2 uv2 = (w - vec2(${FX[0].toFixed(1)}, ${FZ[0].toFixed(1)})) / ${STEP} + .5, tx = 1. / vec2(${GX.toFixed(1)}, ${GZ.toFixed(1)}); vec2 hd = texture2D(tH, uv2 * tx).xy; y = hd.x;
        float hx = texture2D(tH, (uv2 + vec2(1., 0.)) * tx).x - y, hz = texture2D(tH, (uv2 + vec2(0., 1.)) * tx).x - y, sl = length(vec2(hx, hz)) / ${STEP}, r = distance(w, uC.xz), nn = vn(w * 1.3) * .6 + vn(w * 4.1) * .4, lush = fbm(w / 7.);
        float off = hd.y + (nn - .5) * 1.5; g = smoothstep(1.3, 2., off) * (.5 + .5 * smoothstep(2., 4.2, off)) * smoothstep(.95, .62, sl) * smoothstep(${(tile / 2).toFixed(1)}, ${(tile / 2 * 0.72).toFixed(1)}, r) * smoothstep(${(inner - 3).toFixed(1)}, ${inner.toFixed(1)}, r) * (.35 + 1.1 * smoothstep(.25, .7, lush)) * step(.12, lush + aI.w * .5) * mix(1., .25 + .5 * smoothstep(.42, .6, lush), smoothstep(170., 260., y)) * (1. - smoothstep(.2, .6, snowAt(w, y)));`}
        float sc = ${size.toFixed(2)} * g * (.6 + .8 * ${fixed ? 'fract(aI.w * 13.)' : 'aI.z'}), an = aI.w * 6.283, t = aB.x; vec2 p2 = mat2(cos(an), -sin(an), sin(an), cos(an)) * position.xz; float wb = (sin(uT * 2.1 + w.x * .5 + w.y * .31) * .5 + sin(uT * 3.7 + w.x * 1.7) * .25) * .1 * t * t;
        vec3 transformed = vec3(w.x + p2.x * mix(1., sc, .6) * step(.02, g) * 1.3 + wb * sc, y - .03 + position.y * sc, w.y + p2.y * mix(1., sc, .6) * step(.02, g) * 1.3);
        vec3 gc = turfTint(w); float dry = smoothstep(.35, .8, aB.y * .7 + fract(aI.w * 7.) * .5); vG = mix(gc * 1.5, vec3(.44, .31, .12), dry * .75) * (.75 + .5 * aB.y) * mix(.22, 1.25, t); vTip = t;`);
      s.fragmentShader = '#undef SHADOWMAP_TYPE_PCF_SOFT\nuniform vec3 uSunV; uniform float uSunAmt; varying vec3 vG; varying float vTip;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = vG;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .3; material.specularF90 = .2;')
        .replace('#include <emissivemap_fragment>', `{ float bk = max(dot(normalize(-vViewPosition), uSunV), 0.); totalEmissiveRadiance += vG * vTip * vec3(2.6, 1.6, .7) * uSunAmt * (pow(bk, 5.) * 1.1 + .2 * bk); }`); }; m.customProgramCacheKey = () => `grass${tile}${fixed}`; return m; };
  seed = 5; const patch = (tile, count, inner, size, blades, spread) => { const g = clump(blades, spread), a = new Float32Array(count * 4); for (let i = 0; i < count; i++) { a[i * 4] = rnd() * tile; a[i * 4 + 1] = rnd() * tile; a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); } g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count; const m = new THREE.Mesh(g, mat(tile, inner, size, false)); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; };
  const meshes = [patch(22, 42000, -3, 0.34, 13, 0.11), patch(70, 50000, 7, 0.46, 7, 0.22)];
  // the strip between the wheels, and the loose stones, in forty-metre lengths that are only drawn when you are near
  const sm = mat(1, 0, 0.3, true), pb = new THREE.IcosahedronGeometry(1, 1), pp = pb.attributes.position, parts = []; for (let i = 0; i < pp.count; i++) { const v = new V3().fromBufferAttribute(pp, i), k = 0.7 + 0.5 * vnoise(v.x * 2 + 4, v.z * 2 + v.y * 2 + 8); pp.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k); } pb.computeVertexNormals();
  const pm = new THREE.MeshStandardMaterial({ roughness: 0.95 }), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let a = 0; a < R.n; a += 40) { const L = [], f = frameAt(a + 20); for (let k = 0; k < 2600; k++) { const i = (a + rnd() * 40 | 0) % R.n, v = strip(i); if (rnd() > v) continue; const u = rnd(), fr = frameAt(i + u), d = (rnd() + rnd() - 1) * 0.36; L.push(fr.p.x + fr.r.x * d, fr.p.y + 0.05, fr.p.z + fr.r.z * d, rnd()); }
    const group = new THREE.Group(); if (L.length) { const g = clump(6, 0.06); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(L), 4)); g.instanceCount = L.length / 4; const m = new THREE.Mesh(g, sm); m.frustumCulled = false; m.receiveShadow = true; group.add(m); }
    const im = new THREE.InstancedMesh(pb, pm, 900); for (let k = 0; k < 900; k++) { const fr = frameAt(a + rnd() * 40), r = rnd(), sd = rnd() < 0.5 ? -1 : 1, d = sd * (r < 0.3 ? rnd() * 0.5 : r < 0.85 ? 1.15 + rnd() * rnd() * 1.6 : rnd() * 1.4), s = 0.008 + rnd() ** 6 * 0.04, l = 0.07 + rnd() * 0.14;
      im.setMatrixAt(k, m4.compose(new V3(fr.p.x + fr.r.x * d, fr.p.y + 0.02 + s * 0.2 - (Math.abs(Math.abs(d) - 0.85) < 0.3 ? 0.05 : 0), fr.p.z + fr.r.z * d), q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new V3(s * (0.8 + rnd() * 0.6), s, s))); im.setColorAt(k, col.setRGB(l * 1.06, l, l * 0.9)); }
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im); group.userData.c = f.p; parts.push(group); scene.add(group); }
  let n = 0; const up = new V3(0, 1, 0);
  const spot = (a, b) => { const s = rnd() * R.LEN, f = frameAt(s), d = (rnd() < 0.5 ? -1 : 1) * (a + rnd() * (b - a)); return [f.p.x + f.r.x * d, f.p.z + f.r.z * d]; };
  // boulders that have come down the hill
  const rg = new THREE.IcosahedronGeometry(1, 4), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const v = new V3().fromBufferAttribute(rp, i), k = 0.62 + 0.55 * vnoise(v.x * 1.7 + 5, v.z * 1.7 + v.y * 2.3 + 9) + 0.2 * Math.abs(vnoise(v.x * 4 + 5, v.z * 4 + v.y * 5 + 9) - 0.5); rp.setXYZ(i, v.x * k, v.y * k * 0.75, v.z * k); } rg.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({ map: T.rock, roughness: 0.95 }); rockMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.4, .4, .2))), diffuseColor.rgb, .4) * 1.1;'); };
  const rocks = new THREE.InstancedMesh(rg, rockMat, 2200); n = 0; for (let k = 0; k < 24000 && n < 2200; k++) { const [x, z] = spot(4.5, 45), s = 0.18 + rnd() ** 4 * 2.4; if (roadD(x, z) < 3.8 + s || z > 190 || H(x, z) < 40 + rnd() * 160) continue; rocks.setMatrixAt(n++, m4.compose(new V3(x, H(x, z) - s * 0.25, z), q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new V3(s, s, s))); }
  rocks.count = n; rocks.castShadow = rocks.receiveShadow = true; rocks.frustumCulled = false; scene.add(rocks);
  return { step(cam, ahead, above) { U.uC.value.copy(cam).addScaledVector(ahead, 0); for (const m of meshes) m.visible = !above; for (const p of parts) p.visible = !above && p.userData.c.distanceToSquared(cam) < 3600; } };
})();

```

#### L472–562: the film look: contact shadows, lit mist, haze, rays, bloom, lens

```js
/* ---------- the film look: haze and rays, glow, and the lens ---------- */
const composer = new EffectComposer(renderer);
const size2 = renderer.getDrawingBufferSize(new THREE.Vector2()), film = new THREE.WebGLRenderTarget(size2.x, size2.y, { type: THREE.HalfFloatType, samples: 4 });
film.depthTexture = new THREE.DepthTexture(size2.x, size2.y, THREE.UnsignedIntType);
// Contact shadows and lit mist, worked out together at half size from the finished picture's depth and the sun's shadow map.
// Red: how open each spot is to the sky, so the foot of a wall, the inside of a tree and the roots of the grass go dark.
// Green: how much sunlit mist lies between here and there. It walks out along the line of sight and asks at each step whether the sun gets
// there or a tree is in the way, which is what makes shafts. Blue: the distance, so it can be enlarged without smudging over edges.
const half = new THREE.WebGLRenderTarget(size2.x >> 1, size2.y >> 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const airMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
  uniforms: { tDepth: { value: film.depthTexture }, tSun: { value: null }, uSunM: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uSun: { value: SUN }, uNear: { value: 0.3 }, uFar: { value: 16000 }, uRes: { value: new THREE.Vector2() }, uAO: { value: 1 }, uAir: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
  fragmentShader: `#include <packing>
    uniform sampler2D tDepth, tSun; uniform mat4 uSunM, uInvProj, uProj, uCamWorld; uniform vec3 uSun; uniform float uNear, uFar, uAO, uAir; uniform vec2 uRes; varying vec2 vUv;
    vec3 at(vec2 uv){ float d = texture2D(tDepth, uv).x, z = -perspectiveDepthToViewZ(d, uNear, uFar); vec4 v = uInvProj * vec4(uv * 2. - 1., 1., 1.); vec3 q = v.xyz / v.w; return q * (z / -q.z); }
    void main(){
      vec3 P = at(vUv); float z = -P.z, n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), open = 1., lit = 0.;
      if (uAO > 0. && z < 160. && z > .9) {
        vec2 e = 1. / uRes; vec3 l = P - at(vUv - vec2(e.x, 0.)), rr = at(vUv + vec2(e.x, 0.)) - P, b = P - at(vUv - vec2(0., e.y)), u = at(vUv + vec2(0., e.y)) - P;
        vec3 N = normalize(cross(abs(l.z) < abs(rr.z) ? l : rr, abs(b.z) < abs(u.z) ? b : u)); if (dot(N, P) > 0.) N = -N;
        float R = 1.1 + z * .03, px = R * uProj[1][1] * .5 / z, sum = 0.; px = min(px, .16);
        for (int i = 0; i < 12; i++) { float f = (float(i) + n) / 12., an = (float(i) * 2.39996 + n * 6.2832); vec2 o = vec2(cos(an) * uRes.y / uRes.x, sin(an)) * px * f * f + e * 1.5 * vec2(cos(an), sin(an));
          vec3 v = at(vUv + o) - P; float vv = dot(v, v), vn = dot(v, N) - .012 * z * .25 - .015; sum += max(vn, 0.) / (vv + .03 * R) * max(0., 1. - vv / (R * R)); }
        open = clamp(1.22 - sum / 12. * 2.1 * R, 0., 1.); open = mix(open, 1., smoothstep(90., 160., z));
      }
      if (uAir > 0.) {
        vec3 d = mat3(uCamWorld) * P, c0 = uCamWorld[3].xyz; float L = length(d), far = min(L, 85.); d /= L; float st = far / 22.;
        for (int i = 0; i < 22; i++) { float tt = (float(i) + n) * st; vec3 w = c0 + d * tt; vec4 sc = uSunM * vec4(w, 1.); float ln = ${SHADE_Y.toFixed(1)} + 9. * sin(w.x * .011 + 1.) + 5. * sin(w.x * .031) + .05 * w.z, v = smoothstep(ln - 5., ln + 5., w.y);
          if (v > 0. && sc.x > 0. && sc.x < 1. && sc.y > 0. && sc.y < 1.) v *= step(sc.z - .0012, unpackRGBAToDepth(texture2D(tSun, sc.xy)));
          lit += v * st; }
        lit = pow(lit / far, 2.) * (1. - exp(-far / 22.));
      }
      gl_FragColor = vec4(open, lit, min(z, 60000.), 1.);
    }` });
const airQuad = new FullScreenQuad(airMat);
const atmos = new ShaderPass({
  uniforms: { tScene: { value: film.texture }, tDepth: { value: film.depthTexture }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uSun: { value: SUN }, uSunUV: { value: new THREE.Vector2() }, uSunOn: { value: 1 }, uNear: { value: camera.near }, uFar: { value: camera.far }, uRays: { value: 1 }, uCamY: { value: 0 }, uMist: { value: 1 }, tAir: { value: null }, uARes: { value: new THREE.Vector2() }, uAO: { value: 1 }, uAir: { value: 1 }, uHaze: { value: new V3(0.46, 0.46, 0.62) }, uHazeSun: { value: new V3(1.15, 0.68, 0.36) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `#include <packing>
    uniform sampler2D tScene, tDepth; uniform mat4 uInvProj, uCamWorld; uniform vec3 uSun; uniform vec2 uSunUV; uniform float uSunOn, uNear, uFar, uRays; uniform vec3 uHaze, uHazeSun; uniform float uCamY, uMist, uAO, uAir; uniform sampler2D tAir; uniform vec2 uARes; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tScene, vUv); float dp = texture2D(tDepth, vUv).x;
      vec4 v = uInvProj * vec4(vUv * 2. - 1., 1., 1.); vec3 dv = v.xyz / v.w, dw = normalize(mat3(uCamWorld) * dv);
      float s = max(dot(dw, uSun), 0.);
      // the half-size pass, enlarged: an average of the sixteen around, counting only those at the same distance
      float zz = -perspectiveDepthToViewZ(dp, uNear, uFar); vec2 ar = vec2(0.); float aw = 0.; vec2 b0 = (floor(vUv * uARes - .5) + .5) / uARes;
      for (int i = -1; i < 3; i++) for (int j = -1; j < 3; j++) { vec3 a = texture2D(tAir, b0 + vec2(i, j) / uARes).rgb; float w = exp(-abs(a.b - zz) / (.04 * zz + .05)) + 1e-4; ar += a.rg * w; aw += w; } ar /= aw;
      { float sunny = smoothstep(.5, 2.2, dot(c.rgb, vec3(.3, .55, .15))); c.rgb *= mix(vec3(1.), mix(vec3(.16, .13, .15), vec3(1.), ar.r), uAO * (1. - .45 * sunny)); }        // in full sun the dark corners matter less
      if (dp < 1.) {                                                    // clear mountain air, blue with distance, that thickens with distance and glows towards the sun
        float z = -perspectiveDepthToViewZ(dp, uNear, uFar), dist = z * length(dv) / max(-dv.z, 1e-4);
        float amt = (1. - exp(-dist * 0.00014 * (.4 + .6 * uMist))) * (0.55 + 0.45 * exp(-max(dw.y, 0.) * 6.));
        // and mist lying on the valley floor: added up along the line of sight
        float y0 = uCamY, y1 = uCamY + dw.y * dist, k = 34., dy = y1 - y0, air = abs(dy) > .5 ? k * (exp(-max(y0, 0.) / k) - exp(-max(y1, 0.) / k)) / dy : exp(-max(y0, 0.) / k);
        float mist = 1. - exp(-max(dist - 60., 0.) * .0012 * uMist * max(air, 0.)); c.rgb = mix(c.rgb, mix(vec3(.56, .54, .66), uHazeSun, pow(s, 4.) * .85), mist * .9);
        vec3 hz = mix(uHaze, uHazeSun, pow(s, 8.));
        c.rgb = mix(c.rgb, hz, clamp(amt, 0., .92));
        c.rgb += vec3(1.2, 0.66, 0.28) * pow(s, 14.) * min(dist / 250., 1.) * .16 * mix(1., .25 + .9 * ar.g, uAir);     // the air between you and the sun is lit
      }
      { float g = .55, ph = (1. - g * g) / pow(1. + g * g - 2. * g * s, 1.5) * .085, th = (.4 + .75 * exp(-max(uCamY - 60., 0.) / 90.)) * (dp < 1. ? 1. : .1) * smoothstep(-.2, .75, s), b = ar.g / (1. + 2.6 * ar.g); c.rgb *= 1. - .22 * uAir * b * th; c.rgb += uAir * b * ph * th * vec3(2.35, 1.3, .6); }          // the sunlit mist itself, brightest looking towards the sun
      // rays: walk towards the sun on screen, counting the open sky along the way, so light falls between the trunks
      vec2 dlt = (vUv - uSunUV) / 32. * .85; vec2 p = vUv; float acc = 0., wt = 1.;
      for (int i = 0; i < 32; i++) { p -= dlt; float sk = step(.99999, texture2D(tDepth, p).x); vec3 sc = texture2D(tScene, p).rgb; acc += sk * wt * smoothstep(1.2, 4., dot(sc, vec3(.3, .55, .15))); wt *= .94; }
      c.rgb += vec3(1.0, 0.6, 0.3) * acc / 32. * .6 * uSunOn * uRays * smoothstep(0., .25, s + .1);
      gl_FragColor = c;
    }`
});
atmos.uniforms.tScene.value = film.texture; atmos.uniforms.tDepth.value = film.depthTexture; atmos.uniforms.tAir.value = half.texture; composer.addPass(atmos);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.6, 2.4); composer.addPass(bloom);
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
        // a few soft ghosts of the sun, mirrored through the middle
        vec2 g = 1. - uSunUV; for (int i = 1; i <= 3; i++) { vec2 gp = mix(uSunUV, g, float(i) * .33); float r = length((uv - gp) * vec2(uRes.x / uRes.y, 1.)); c += vec3(0.5, 0.65, 1.) * .02 * smoothstep(.06 + .02 * float(i), .0, r) * uSunOn; }
        c *= 1. - .4 * smoothstep(.5, 1.1, length(cc * vec2(1.25, 1.)));                         // vignette
        c += (h(uv * uRes + uTime * 61.) - .5) * .016;                                               // grain
      }
      gl_FragColor = vec4(c, 1.);
    }`
});
composer.addPass(lens);
composer.addPass(new OutputPass());

```

#### L563–585: each frame

```js
/* ---------- each frame, called after the camera has been placed ---------- */
const look = new V3(), sunScr = new V3(), SL = new THREE.Matrix4().lookAt(SUN, new V3(), new V3(0, 1, 0)), SLi = SL.clone().invert(), tgt = new V3(); let expo = null;
function step(dt, lap = 0, speed = 0, above = false) {
  skyU.uTime.value += dt; camera.updateMatrixWorld(); camera.getWorldDirection(look); const y = camera.position.y - 1.5, lit = above ? 1 : sstep(SHADE_Y - 14, SHADE_Y + 16, y);
  const want = above ? 1.5 : mix(1.4, 0.9, lit); expo = expo === null ? want : expo + (want - expo) * Math.min(1, dt * 1.5); renderer.toneMappingExposure = expo;               // the eye opens up in the shade of the valley
  // the shadow map follows along, moved in whole texels so the shadows don't shimmer
  tgt.copy(camera.position).addScaledVector(look, above ? 700 : 45).applyMatrix4(SLi); const tx = 180 / 2048; tgt.x = Math.round(tgt.x / tx) * tx; tgt.y = Math.round(tgt.y / tx) * tx; tgt.applyMatrix4(SL);
  sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(SUN, 350); sun.target.updateMatrixWorld();
  sunV.value.copy(SUN).transformDirection(camera.matrixWorldInverse); sunAmt.value = lit;
  sunScr.copy(camera.position).addScaledVector(SUN, 5000).project(camera); const on = sunScr.z < 1 ? sstep(1.4, 0.9, Math.max(Math.abs(sunScr.x), Math.abs(sunScr.y))) : 0, A = atmos.uniforms, E = lens.uniforms;
  A.uSunUV.value.set(sunScr.x * 0.5 + 0.5, sunScr.y * 0.5 + 0.5); E.uSunUV.value.copy(A.uSunUV.value); A.uSunOn.value = E.uSunOn.value = on;
  A.uInvProj.value.copy(camera.projectionMatrixInverse); A.uCamWorld.value.copy(camera.matrixWorld); A.uCamY.value = camera.position.y; A.uMist.value = above ? 0.12 : 1; A.uNear.value = camera.near; A.uFar.value = camera.far;
  E.uTime.value = performance.now() / 1000; E.uSpeed.value = above ? 0 : speed;
  sky.position.copy(camera.position); trees.sort(camera.position); grass.step(camera.position, look, above);
}
const render = () => { renderer.setRenderTarget(film); renderer.render(scene, camera);
  const U = airMat.uniforms, A = atmos.uniforms; U.tSun.value = sun.shadow.map && sun.shadow.map.texture; U.uSunM.value.copy(sun.shadow.matrix); U.uInvProj.value.copy(camera.projectionMatrixInverse); U.uProj.value.copy(camera.projectionMatrix); U.uCamWorld.value.copy(camera.matrixWorld); U.uNear.value = camera.near; U.uFar.value = camera.far;
  U.uRes.value.set(half.width, half.height); A.uARes.value.set(half.width, half.height); U.uAO.value = A.uAO.value; U.uAir.value = A.uAir.value; renderer.setRenderTarget(half); airQuad.render(renderer); renderer.setRenderTarget(null); composer.render(); };
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); renderer.getDrawingBufferSize(size2); film.setSize(size2.x, size2.y); half.setSize(size2.x >> 1, size2.y >> 1); lens.uniforms.uRes.value.set(innerWidth, innerHeight); };
// the track for the game to ride: a point every 4 m
const road = []; for (let i = 0; i < R.n; i += 4) road.push([R.X[i], R.Y[i] + 0.06, R.Z[i]]);
return { road, LEN: R.LEN, view: R.view, hair: R.hair, air: atmos.uniforms, R, ALT, BENDS, H, lens, step, render, resize };
}
```

## Tests

Unit (Vitest):
- `src/course/alpine.test.ts` (≥ 90 %): `controlPoints()` starts at `[560, 250]` and has 8 hairpin centres; `profile` on a synthetic 1 m line gives 3 % in the valley, ≤ 9 % on the legs, ~5 % round a bend, the `KEY` heights within 3 m after smoothing (top 291), and the loop closes (first and last within 0.5 m); `marks` returns 8 rising `hair`, and `up < view < home`.
- `src/course/format.test.ts`: `mountain` of the right size decodes (`h[0]`, `curve[0]` as written); a wrong size and a named-but-missing file throw a readable error; no field gives `null`.
- `src/course/registry.test.ts`: version equals course.json's; `laneOf` returns `lane` when set.
- `src/core/opponents.test.ts`: on lane −0.85 every peer lane stays within ±2.6.
- `src/course/sounds.test.ts`: the entry places five spots.
- `tools/make-mountain.test.ts`: a tiny plan (`[[16, 4], [32, 2]]`) gives the same bytes twice, `N²·3` long, a 65535 height, curve bytes in 0..255; the committed `mountain.bin` is 786 432 bytes. (No hash pin: see decision 5.)
- `tools/export-legacy-courses.test.ts`: `alpine-pass` length about 8 km (7.5–8.5), start 0, heights 0–300 m.

e2e (Playwright, `e2e/alpine-pass.spec.ts`):
- Course menu from `/?course=valley` lists "Alpine Pass" and goes to `/?course=alpine-pass`.
- First frame; `ride.lane` is −0.85; `#wx` hidden with no buttons; `ride.weather('golden')` leaves `weatherNow()` unchanged; `ride.built.alpine.trees > 0`, `signs === 8`.
- Skip to `view + 5`, ride 2 s: the head turns right (yaw negative) and comes back within 6 s.
- `pageErrors` empty; no request leaves the origin.

Existing specs that pin the course list or the URLs:
- `e2e/coast.spec.ts` L9: `['Alps', 'Atlantic Coast', 'Alpine Pass', 'Leckhampton Hill', 'Wienerwald', 'The Four Seasons']`; with plan 18 in: `['Alps', 'Atlantic Coast', 'Alpine Pass', 'Lakeside Pass', 'Leckhampton Hill', 'Wienerwald', 'The Four Seasons']`.
- `e2e/smoke.spec.ts` `URLS` (L7) gains `/?course=alpine-pass`; `e2e/first-frame-baseline.json` gains its entry.

## DESIGN.md

No new UI, no new tokens. The hairpin signs are canvas textures in `src/scene/` (not UI; `e2e/design.spec.ts` L14 skips `src/scene/`).

## Risks

- **First frame and frame time.** A 1.5 m height grid over 1830 × 940 m (~765 000 cells, each summing road influence), a terrain sheet out to ±7.5 km, six mountain meshes up to 512², 26 000 trees with side-view impostors rendered at load, ~92 000 grass instances, a 2048 shadow map, a half-size pass with 12 AO taps and 22 mist steps reading the shadow map, rays with 32 taps, bloom. Upstream caps the pixel ratio at 1.25. Measure on the SwiftShader gate (baseline + 500 ms) and a laptop GPU; if over, cut grass counts, then tree counts, then grid step, and log it in OPEN_ISSUES.
- **WebGL features:** half-float render targets with MSAA (`samples: 4`), `FloatType` + `LinearFilter` for the grass height texture (`OES_texture_float_linear`, missing on some phones), `textureSize` (WebGL2). Check on SwiftShader; without float-linear the grass must fall back to `NearestFilter`.
- **Global shader patch** (decision 6), and its interaction with our own materials.
- **Camera near 0.05** vs upstream 0.3: the AO and mist rebuild view z from depth with `uNear`; precision at 100+ m is worse. Look at the contact shadows at distance; if banded, a logarithmic depth buffer on this course only (as plan 18 decision 3).
- **Index = metre** (decision 4): any place left on our 1.5 m points misplaces walls and grass by up to 50 %.
- **Scope:** 585 dense lines. Port verbatim first, then make the course-data change.
- **M8:** riders on this course see each other as on any; the peer-lane change (decision 2) touches shared code.
- **Licence:** the heightmap is our tool's output; bark from Poly Haven ourselves. No upstream binary copied.

## Acceptance

`npm run verify` passes, including the new unit and tool tests, `e2e/alpine-pass.spec.ts`, the updated `coast.spec.ts` and the first-frame budget for `/?course=alpine-pass`.
