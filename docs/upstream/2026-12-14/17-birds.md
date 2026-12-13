# 17 · Birds

## Goal

Bring life to the sky, sparingly: most of the time it is empty. Now and then (first after 20–60 s, then every 3–6 min) a flock of eight wheels over the road 110 m ahead and 18 m up for 25–40 s, then climbs away. Every 5–9 min a V of nine geese crosses the sky 200 m off the road. Every 1.5–3 min, while you ride faster than 2 m/s, one or two small birds flush from the verge 9–14 m to the side and fly up and away. Wings beat and glide (a vertex shader bends them). On the Atlantic Coast the flock is pale gulls with dark wingtips that glide more and beat slower, and there are no geese.

## Upstream

- `3a64ad2` Birds: a small flock over the road ahead, geese crossing the sky, birds startled from the verge.
- `fdf2930` Gulls on the coast; slower wingbeats; the flock visits now and then, further off and calmer; geese and startled birds less often.

The final state (`fdf2930`) is what to port; `3a64ad2`'s always-present flock was replaced.

Upstream gating: none in Night Shift (`PORT`) or the Christmas game (`GAME`), gulls and no geese on the coast (`COAST`), asleep on Lakeside Pass after 2.2 laps, in the blue hour (`PASS`).

## Target files

| File | New / change | What |
|---|---|---|
| `src/core/birds.ts` | new | Pure: the timetable (when the flock arrives and leaves, when geese and startled birds come), per-look constants (`land` / `coast`), the flock's wander target, the V formation offsets, the startle launch. No three.js; vectors as `{x, y, z}`; randomness passed in as `rand: () => number`. |
| `src/core/birds.test.ts` | new | Unit tests (90 % gate). |
| `src/scene/birds.ts` | new | The bird geometry, the instanced mesh (30 instances), the wing shader patch, per-frame matrices, flap and colour attributes. Calls `core/birds.ts` for every decision. |
| `src/main.ts` | change | Build after the coast (`last of the scene`), step in `frame()` after the opponents, expose a test hook. |
| `src/course/registry.ts` | change (doc only) | Document that birds follow from the existing tags: `coast` → gulls; everything else → land birds. No new tag. |
| `e2e/birds.spec.ts` | new | See tests. |

## Decisions to take when implementing (recommended answers)

- **Where:** every course. Land birds on the valley, the Christmas valley, Leckhampton, Wienerwald and the Four Seasons; gulls on the coast. The Christmas game and Night Shift do not exist here.
- **Asleep:** `step(dt, asleep)` keeps upstream's flag. It is `false` everywhere until plan 18 (Lakeside) passes `et > 2.2`. In scenery mode birds run as normal.
- **Randomness:** use `Math.random` at run time (as upstream), never the shared seeded `rnd` from `scene/util.ts`, so building the birds does not shift any seeded scenery. The pure module takes `rand` as a parameter so tests can fix it.
- **Reduced motion:** no change needed (no flashes); birds are slow, small and far.
- **Position source:** upstream uses `camera.position` for the rider's height and `at(s, pose)` for the road. Use `road.at(s, pose)` and `camera.position` the same way; with the head turned (look around), birds stay in the world, as they should.

## Steps

1. **`src/core/birds.ts`** (pure):
   - `export type Look = 'land' | 'coast'`, `lookFor(scenery: readonly string[]): Look` (`coast` tag → `'coast'`).
   - `export const N = 30, FLOCK = 12, FLOCK_SHOWN = 8, GEESE = 9, STARTLE = 9` (slices `0–11`, `12–20`, `21–29` as upstream).
   - `flockMember(look, i, rand)`: upstream's `rate`, `size`, `r`, `w` (sign by `i % 3`), `a`, `h`.
   - `interface Timetable { time; flock: { on; next; end }; geese: { t; next }; startleNext }`, `newTimetable(rand)` with upstream's first times (flock 20–60 s, geese 150–300 s, startle 30–70 s).
   - `tick(tt, dt, { asleep, speed, look }, rand): Events` returns `{ flockArrive?: true, flockLeave?: true, geese?: true, geeseDone?: true, startle?: { n, side } }` and advances the timetable exactly as upstream (flock stays `25–40 s`, leaves `14 s` after `end`, next in `180–360 s`; geese never on `coast`, last 50 s, next `300–540 s`; startle only when `!asleep && speed > 2`, next `90–180 s`, `n = 1–2`).
   - `flockTarget(time, look)`: `{ ahead: 110 + sin(time·0.05)·25, side: sin(time·0.09)·30, up: (coast ? 22 : 18) + sin(time·0.07)·4 }`.
   - `glide(look, time, h)`: upstream's beat-or-glide rule (`amp` 1 or 0.12; gulls glide most of the time).
   - `vee(i)`: `{ back: ceil(i/2)·3.2, across: s·k·2.6, up: k·0.3 }` for goose `i`.
2. **`src/scene/birds.ts`**: `build(scene, look)` returns `{ step(dt, ctx, asleep), visit(), state() }` where `ctx = { s, v, at: road.at, camY }`. Port the geometry, the `onBeforeCompile` wing bend, `InstancedMesh` (`frustumCulled = false`, `castShadow = false`), instance colours (DARK `0x24201d`, GULL `0xe8e8e4`), the per-bird state array and the drawing loop from upstream, replacing every decision with the `core/birds.ts` call. Keep scratch vectors preallocated (upstream allocates `new V3` per flock bird per frame and a `Quaternion` per flock bird for the bank: hoist both).
3. **`src/main.ts`**:
   - `import * as birds from './scene/birds'`.
   - After `const shore = …` (the last seeded build): `const flock = birds.build(scene, lookFor(ENTRY.scenery)); st.birds = flock;` (typed in `state.ts` as an optional test hook, like `st.flash`).
   - In `frame()` after `updateNameTags(…)`: `flock.step(dt, { s: st.s, v: st.v, camY: camera.position.y, at: road.at.bind(road) }, false)`.
4. **Test hook:** `flock.visit()` brings the flock now (sets `flock.next = time`), and `flock.state()` returns `{ on: number, kinds: Record<string, number> }` (counts of visible birds per kind), so e2e need not wait minutes.
5. **README credit:** "Birds (flock, geese, gulls, startled birds): ported from the same, MIT."
6. **OPEN_ISSUES:** a bullet "Birds (upstream 17)" with the decisions above.

## Upstream code (verbatim, `fdf2930` `index.html`)

The whole bird system, L4617–4700:

```js
/* ---------- birds: a small flock wheeling over the road ahead, now and then a skein of geese crossing the sky far off,
   and a few small birds startled up from the verge as you come past. Dark shapes with wings that beat and glide. They go to
   roost after dark on Lakeside Pass, and stay away from Night Shift and the Christmas game. ---------- */
const birdStep = PORT || GAME ? null : (() => {
  const N = 30, wingU = { value: 0 };
  // one bird, facing +z: a slim body, a tail, and two long wings swept back, each made of an inner and an outer part
  const P = [], W = [], I = [], v = (x, y, z, w = 0) => { P.push(x, y, z); W.push(w); return P.length / 3 - 1; };
  { const n = v(0, 0, 0.19), t = v(0, 0, -0.17), l = v(-0.035, 0, 0.02), r = v(0.035, 0, 0.02), u = v(0, 0.03, 0.03), d = v(0, -0.028, 0.02);
    I.push(n, l, u, n, u, r, n, d, l, n, r, d, t, u, l, t, r, u, t, l, d, t, d, r);
    const a = v(-0.07, 0, -0.14), b = v(0.07, 0, -0.27), c = v(-0.07, 0, -0.27); I.push(t, a, c, t, c, b, t, b, v(0.07, 0, -0.14));
    for (const s of [-1, 1]) { const r0 = v(s * 0.02, 0.005, 0.08), r1 = v(s * 0.02, 0.005, -0.05), m0 = v(s * 0.2, 0, 0.06, 0.5), m1 = v(s * 0.2, 0, -0.07, 0.5), tip = v(s * 0.42, 0, -0.1, 1), tb = v(s * 0.34, 0, -0.13, 0.85);
      I.push(r0, m0, r1, r1, m0, m1, m0, tip, m1, m1, tip, tb); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('wing', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(W.flatMap(w => w > 0.8 ? [0.12, 0.12, 0.13] : [1, 1, 1]), 3));          // dark wingtips, which only show on the pale gulls
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('aFlap', flap);      // per bird: wing angle (sin of the beat), how hard it beats
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.vertexShader = 'attribute float wing; attribute vec2 aFlap;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float lift = pow(wing, 1.25) * aFlap.y * aFlap.x; transformed.y += lift * 0.36; transformed.x *= 1. - abs(lift) * 0.18; transformed.z -= wing * aFlap.y * (0.5 + 0.5 * aFlap.x) * 0.04;`);
  };
  const im = new THREE.InstancedMesh(g, mat, N); im.frustumCulled = false; im.castShadow = false; scene.add(im);
  const DARK = new THREE.Color(0x24201d), GULL = new THREE.Color(0xe8e8e4); for (let i = 0; i < N; i++) im.setColorAt(i, DARK);
  const B = Array.from({ length: N }, () => ({ on: false, p: new V3(), v: new V3(), ph: Math.random() * 6.28, rate: 7, amp: 1, size: 1, kind: '' }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), fwdV = new V3(), sc = new V3(), road = mkPose(), hid = new THREE.Matrix4().makeScale(0, 0, 0);
  // the flock: 12 birds that circle a centre which wanders over the country ahead of you
  const flock = B.slice(0, 12), FL = { c: new V3(), dir: Math.random() * 6.28, t: 0, set: false, on: false, next: 20 + Math.random() * 40, end: 0 };   // the flock only visits now and then
  flock.forEach((b, i) => { if (COAST) im.setColorAt(i, GULL); });
  flock.forEach((b, i) => Object.assign(b, { on: false, kind: 'flock', rate: COAST ? 2.3 + Math.random() * 0.5 : 3.6 + Math.random() * 1.2, size: COAST ? 1.7 + Math.random() * 0.3 : 1.3 + Math.random() * 0.3, r: 6 + Math.random() * 11, w: (COAST ? 0.1 + Math.random() * 0.08 : 0.15 + Math.random() * 0.12) * (i % 3 ? 1 : -1), a: Math.random() * 6.28, h: Math.random() * 6.28 }));
  const geese = B.slice(12, 21), GS = { next: 150 + Math.random() * 150, t: -1, dir: new V3() };
  const startle = B.slice(21, 30); let nextStartle = 30 + Math.random() * 40, time = 0;
  const rider = () => camera.position;
  const placeFlock = () => { at(st.s + 140 + Math.random() * 40, road); FL.c.copy(road.p).addScaledVector(road.r, (Math.random() - 0.5) * 60); FL.c.y = rider().y + 18 + Math.random() * 6; FL.dir = Math.atan2(road.t.x, road.t.z) + (Math.random() - 0.5) * 2; FL.set = true; };
  st.birds = { B, FL, im, cam: camera };                     // for testing
  return (dt, asleep) => {
    time += dt;
    // now and then the flock turns up ahead, keeps you company for a while, then climbs away; most of the time the sky is empty
    if (!FL.on && time > FL.next && !asleep) { placeFlock(); FL.on = true; FL.end = time + 25 + Math.random() * 15; flock.forEach((b, i) => { b.on = i < 8; b.p.copy(FL.c); }); }
    if (FL.on && time > FL.end + 14) { FL.on = false; FL.next = time + 180 + Math.random() * 180; flock.forEach(b => b.on = false); }
    if (FL.on) {
    // the flock keeps loosely over the road ahead, wandering from side to side and lagging behind and catching up, so it is in view
    at(st.s + 110 + Math.sin(time * 0.05) * 25, road); const tx = road.p.x + road.r.x * Math.sin(time * 0.09) * 30, tz = road.p.z + road.r.z * Math.sin(time * 0.09) * 30, ty = rider().y + (COAST ? 22 : 18) + Math.sin(time * 0.07) * 4;
    const k = Math.min(1, dt * 0.35); FL.c.x += (tx - FL.c.x) * k; FL.c.z += (tz - FL.c.z) * k; FL.c.y += (ty - FL.c.y) * k;
    if (time > FL.end) { const up = time - FL.end; FL.c.y += (6 + up) * dt; FL.c.addScaledVector(road.t, 10 * dt); FL.c.addScaledVector(road.r, Math.sin(FL.dir) * 8 * dt); }   // and off they go, up and away
    else if (FL.c.distanceTo(rider()) > 260) placeFlock();
    for (const b of flock) {
      b.a += b.w * dt; const x = Math.cos(b.a) * b.r, z = Math.sin(b.a) * b.r, y = Math.sin(time * 0.35 + b.h) * 3;
      const np = new V3(FL.c.x + x, FL.c.y + y, FL.c.z + z); b.v.subVectors(np, b.p).divideScalar(Math.max(dt, 1e-3)); if (b.v.length() > 40) b.v.setLength(12); b.p.copy(np);
      b.amp = Math.sin(time * (COAST ? 0.22 : 0.35) + b.h * 3) > (COAST ? 0.45 : -0.2) ? 1 : 0.12;      // a run of beats, then a glide (gulls glide most of the time)
      if (time > FL.end) b.amp = 1;
    }
    }
    // geese: a V of nine crossing the sky well off the road, every couple of minutes
    if (GS.t < 0 && time > GS.next && !COAST) {                // (no geese on the coast: the gulls have the sky)
      at(st.s + 170, road); const side = Math.random() < 0.5 ? -1 : 1, start = road.p.clone().addScaledVector(road.r, side * 200); start.y = rider().y + 30 + Math.random() * 10;
      GS.dir.copy(road.r).multiplyScalar(-side).addScaledVector(road.t, (Math.random() - 0.5) * 0.8).setY(0).normalize(); GS.t = 0;
      const sideV = new V3(GS.dir.z, 0, -GS.dir.x);
      geese.forEach((b, i) => { const k = Math.ceil(i / 2), s = i ? (i % 2 ? 1 : -1) : 0; b.on = true; b.kind = 'goose'; b.size = 2.4; b.rate = 2.4 + Math.random() * 0.3; b.amp = 1;
        b.p.copy(start).addScaledVector(GS.dir, -k * 3.2).addScaledVector(sideV, s * k * 2.6); b.p.y += k * 0.3; b.v.copy(GS.dir).multiplyScalar(14); });
    }
    if (GS.t >= 0) { GS.t += dt; for (const b of geese) { b.p.addScaledVector(b.v, dt); b.p.y += Math.sin(time * 0.5 + b.ph) * 0.05 * dt; }
      if (GS.t > 50) { GS.t = -1; GS.next = time + 300 + Math.random() * 240; geese.forEach(b => b.on = false); } }
    // a few small birds flush from the verge just ahead and fly up and away from the road
    if (time > nextStartle && !asleep && st.v > 2) {
      nextStartle = time + 90 + Math.random() * 90; at(st.s + 30 + Math.random() * 15, road); const side = Math.random() < 0.5 ? -1 : 1, n = 1 + Math.floor(Math.random() * 2);
      startle.forEach((b, i) => { if (i >= n) { b.on = false; return; } b.on = true; b.kind = 'startle'; b.size = 0.55; b.rate = 7.5 + Math.random() * 1.5; b.amp = 1; b.age = 0;
        b.p.copy(road.p).addScaledVector(road.r, side * (9 + Math.random() * 5)).addScaledVector(road.t, (Math.random() - 0.5) * 4); b.p.y += 0.4 + Math.random() * 0.4;
        b.v.copy(road.r).multiplyScalar(side * (3 + Math.random() * 2)).addScaledVector(road.t, 2 + Math.random() * 3); b.v.y = 2 + Math.random() * 1.5; });
    }
    for (const b of startle) if (b.on) { b.age += dt; b.v.y += 1.2 * dt; b.p.addScaledVector(b.v, dt); if (b.age > 7) b.on = false; }
    // draw them all: each faces where it is going, banks into its turn, and beats its wings
    const arr = flap.array;
    B.forEach((b, i) => {
      if (!b.on || asleep) { im.setMatrixAt(i, hid); return; }
      b.ph += dt * b.rate * Math.PI * 2 * (b.amp > 0.5 ? 1 : 0.15);
      arr[i * 2] = Math.sin(b.ph); arr[i * 2 + 1] = b.amp > 0.5 ? 1 : 0.15;
      fwdV.copy(b.v).normalize(); if (!isFinite(fwdV.x) || fwdV.lengthSq() < 0.5) fwdV.set(0, 0, 1);
      m4.lookAt(new V3(), fwdV.clone().negate(), up); q.setFromRotationMatrix(m4);
      if (b.kind === 'flock') q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), -Math.sign(b.w) * 0.45));
      im.setMatrixAt(i, m4.compose(b.p, q, sc.setScalar(b.size)));
    });
    im.instanceMatrix.needsUpdate = true; flap.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  };
})();
if (birdStep) st.birds.step = birdStep;
```

The call in `tick()` (L5231):

```js
  if (birdStep) birdStep(dt, PASS && st.dist / LEN + (+QS.get('lap') || 0) > 2.2);      // on Lakeside Pass the birds go to roost in the blue hour
```

## Tests

Unit (`src/core/birds.test.ts`, ≥ 90 % of `core/birds.ts`), with a fixed `rand` (e.g. a counter-based LCG or `() => 0.5`):
- A new timetable has no flock and the first visit comes between 20 and 60 s; ticking to that time yields `flockArrive` once; ticking past `end + 14` yields `flockLeave`, and the next visit is 180–360 s later.
- `asleep` blocks a flock arrival and a startle, but a flock already up still leaves on time.
- On `coast` no `geese` event ever comes (tick 1 h in 1 s steps); on `land` the first geese come in 150–300 s and stay 50 s.
- No startle below 2 m/s; at 5 m/s the first comes in 30–70 s with `n` 1 or 2 and `side` ±1.
- `glide` gives gulls mostly glides (share of `amp = 1` over a minute below a half) and land birds mostly beats.
- `vee(0)` is the lead at the origin; pairs `(1, 2)` are mirrored across.
- `lookFor(['coast'])` is `'coast'`, `lookFor(['sheep'])` is `'land'`.

e2e (`e2e/birds.spec.ts`):
- `/?course=valley`: after first frame `ride.birds.state().on` is 0; `ride.birds.visit()`, then poll until 8 flock birds are on; `pageErrors` empty.
- `/?course=coast&calm`: `visit()`, the flock's instance colour is the gull colour (expose `kinds` as `{ gull: 8 }` vs `{ flock: 8 }`, or check the colour through the hook).

## DESIGN.md

No impact (3D scene colours only).

## Risks

- **Frame time:** one instanced mesh of 30 with a small vertex patch; negligible. Matrices update every frame even when hidden (upstream writes a zero-scale matrix); fine for 30.
- **The flock spawning out of view or inside terrain** on hilly courses (Wienerwald climbs steeply): the flock flies at camera height + 18 m, which can be inside a hillside beside the road. Accept, or clamp `y` to `ground.meshH(x, z) + 8` when implementing.
- **Seeded scenery:** using the shared `rnd` would move every later seeded build; the plan forbids it.
- **Tests that wait long:** no current e2e runs long enough to meet a bird (first flock ≥ 20 s); nothing compares pixels (`smoke.spec.ts` only checks luma spread).

## Acceptance

`npm run verify` passes.
