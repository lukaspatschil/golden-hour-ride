# 16 · A proper road bike and rider

## Goal

Replace the stick rider (tubes, a torus per wheel) with upstream's road bike and rider: a frame with fork rake, deep rims with 20 spokes and tyres that turn, drop bars with tape and hoods, a saddle, a bottle, cranks with chainring and pedals, a rear mech and chain; a rider lofted from rings (torso with dark side panels, shorts, round shoulders and hips, neck, head, vented helmet, glasses), arms reaching the hoods and legs whose ankles follow the pedals through a two-bone reach, the heel dropping on the way down. The pacer stays solid with an amber jersey, the ghost stays see-through blue, live riders keep their jersey colour and their fade.

## Upstream

- `6ecd1bc` Pacer and ghost: a proper road bike and rider (`index.html` `buildRider`, `stepPacer`, `stepGhost`; new `rider-test.html`).

Behaviour to keep:
- Wheels turn with the rider's speed: `rotation.x += v * dt / 0.335` (tyre radius 0.335 m).
- Cranks turn as one group at the crank angle; legs follow them every `pedal()`.
- Arms are solved once at build time (hands stay on the hoods).
- A ghost casts no shadow; everything else as before (`frustumCulled = false`, rig hidden until placed).

## Target files

| File | New / change | What |
|---|---|---|
| `src/core/rider-pose.ts` | new | Pure maths: `reach()` (two-bone IK, upstream `ik`), `pedalAt()` (pedal position from crank angle and side), `ankleAt()` (ankle from pedal with the heel drop), `wheelTurn()` (angle step from v and dt). Plain `{x, y, z}` tuples, no three.js. |
| `src/core/rider-pose.test.ts` | new | Unit tests (90 % gate, `core/` glob). |
| `src/scene/riders.ts` | change | `buildRider` rebuilt from upstream; `Rider` gains `roll(dt, v)` and `wheels`, `cranks`; jersey colour goes into the body's vertex colours; static bike parts merged per material. `fade()` and `liveRiderRigs()` keep working. |
| `src/ui/pacer.ts` | change | Line 43: after `rider.pedal()` call `rider.roll(dt, <pacer speed>)`. |
| `src/ui/ghost.ts` | change | Line 72: after `rider.pedal()` call `rider.roll(dt, now.v)`. |
| `src/main.ts` | change | The test hook `st.built.rider`, see e2e. `buildRider(scene, ghost, colour)` keeps its signature. |
| `src/core/opponents.ts`, `src/net/live.ts` (or wherever `LiveRider` is filled) | change | Pass the peer's `spd` through as `v` (step 4). |
| `e2e/riders.spec.ts` | new | See tests. |

No change to the minimap or name tags.

## Steps

1. **Pure pose maths.** Create `src/core/rider-pose.ts` with:
   - `type P3 = [number, number, number]`.
   - `reach(a: P3, b: P3, l1: number, l2: number, pole: P3): P3`: port of upstream `ik` (clamp length to `l1 + l2 - 1e-4`, project the pole off the a→b direction, return the middle joint).
   - `pedalAt(crank: number, side: 1 | -1): P3`: `[side * 0.105, BB_Y + CR * cos(a), BB_Z + CR * sin(a)]` with `a = crank + (side > 0 ? 0 : π)`, `BB = (0, 0.27, 0)`, `CR = 0.1725`.
   - `ankleAt(pedal: P3, a: number): { ankle: P3; toe: number }`: upstream's `toe = -0.12 + 0.22 * sin(a - 0.6)` and ankle offset.
   - `wheelTurn(v: number, dt: number): number` = `v * dt / 0.335`.
   - Export the constants the scene needs (`BB`, `CR`, `UA`, `FA2`, `TH`, `SH`, `TYRE_R = 0.335`).
2. **Scene rider.** In `src/scene/riders.ts` replace the body of `buildRider(scene, ghost, colour = 0xffb347)` with the upstream builder below, adapted to TypeScript and to our module:
   - `who.rig` becomes the local `rig`; `scene.add(rig)` at the end as now.
   - `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js` (already in the `three` package).
   - **Jersey colour:** upstream's `C.jersey = [1.0, 0.62, 0.18]` is a linear vertex colour. Keep exactly that for the default (pacer, `colour` omitted); for a live rider use `new THREE.Color(colour).toArray()` (three 0.160 converts the sRGB hex to linear, which is what vertex colours expect). Change the default parameter to `colour?: number` so "omitted" is detectable. The helmet stays white; shoulders take the jersey colour.
   - **Fewer draw calls:** upstream makes about 63 meshes per rider (about 40 for the bike, 23 for the rider). Merge, with `mergeGeometries`, one mesh per material:
     - every bike part that never moves relative to the rig (frame tubes, fork, BB shell, saddle, seat post, stem, bar tape, hoods, levers, bottle, cassette, rear mech, chain);
     - every rider part that never moves after build: the torso, shoulders, hips, neck, and the arms and elbows (arms are solved once at build time), all on the vertex-coloured body material; the head sphere, helmet and glasses per material (the head group is fixed).
     Each wheel merges its rim, tyre, spokes and hub per material (about 3 meshes per wheel); the crank group its chainring and arms/pedals (2). Only the legs stay as separate meshes: 4 segments, 2 knees, 2 shoes. That is about 25 meshes per rider. Bake each part's matrix into its geometry before merging (`applyMatrix4(mesh.matrix)` after `updateMatrix()`, or the matrix set by upstream's `place` for the arms). Merging needs matching attributes: give the plain-material parts no `color` attribute and keep the vertex-coloured body parts in their own merge.
   - `pedal()` uses `pedalAt`, `ankleAt` and `reach` from step 1; `place()` (upstream's matrix basis helper) stays in the scene module. Rename upstream's inner `place` to `aim` to avoid clashing with our exported `place(who, side)`.
   - Add `roll(dt, v)`: `for (const w of wheels) w.rotation.x += wheelTurn(v, dt)`.
   - Extend `export interface Rider` with `roll(dt: number, v: number): void`.
3. **`fade()`.** It walks every mesh and sets opacity on its material. The new rider shares one body material across many meshes within a rig; the `m.opacity === opacity` early-out already makes repeated hits harmless. Check that a faded live rider is uniformly see-through (vertex-coloured body and plain materials alike) and that `castShadow` goes off. Materials are never shared between rigs (each `buildRider` call makes its own), so fading one rider never fades another; keep it that way.
4. **Callers.**
   - `src/ui/pacer.ts:43`: `rider.crank += …; rider.pedal(); rider.roll(dt, pacer.v)` (use the pacer's own speed field in `core/pacer.ts`).
   - `src/ui/ghost.ts:72`: `rider.roll(dt, now.v)` inside the same `if`.
   - `src/scene/riders.ts` `liveRiderRigs`: positions already carry the rider's speed (`spd` in `src/net/peers.ts` `Pos`, clamped 0–30 m/s), but `LiveRider` and `Opponent` drop it. Add an optional `v` to both (set for peers only, from the newest `spd`), cover it in `core/opponents.test.ts`, and roll by `o.v ?? 0`; skip when the rider is stale (`opacity < 1`), as the pedalling does.
5. **No viewer.** Upstream's `rider-test.html` fetches `index.html` and evals the builder out of it. Do not port it: the e2e below checks the rider, and the ride itself shows it (turn the pacer on).
6. **README credit:** add "The road bike and rider (pacer, ghost, live riders): ported from the same, MIT." under Credits.
7. **OPEN_ISSUES:** one bullet "Road bike rider (upstream 16)" with the decisions taken (merged static parts, jersey colour handling, peer wheel speed from `s`).

## Upstream code (verbatim, `fdf2930` `index.html`)

The builder, L4338–4498 (the pacer state line and `buildRider(pacer, false)` are context):

```js
/* ---------- pacer: a computer rider who holds a steady power on the same road ----------
   The pacer is kept as a gap in metres from you (plus = up the road), so skipping along the course carries them with you.
   Their speed comes from the same sum as yours: power against gravity, rolling resistance and air drag for the same weight. */
const pacer = { on: false, watts: 180, pw: 180, v: 6, gap: 0, wait: true, secs: 0, crank: 0, pose: mkPose(), rig: new THREE.Group(), legs: [] };
// A rider on a road bike, built from code: smooth lofted limbs and body, a proper frame, spoked wheels, drop bars, a saddle.
// The legs follow the pedals (two-bone reach from hip to ankle, knees forward), the arms reach the hoods, the wheels turn.
// The pacer is solid with an amber jersey; the ghost is the same rider, see-through.
function buildRider(who, ghost) {
  const V = (x, y, z) => new V3(x, y, z);
  const ghostMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, emissive: 0x3f7fd0, emissiveIntensity: 0.9, roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false });
  const mat = (c, r = 0.7, m = 0) => ghost ? ghostMat : new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const body = ghost ? ghostMat : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const frameM = mat(0x23303d, 0.35, 0.55), blackM = mat(0x121315, 0.55), alloyM = mat(0x9a9ea3, 0.35, 0.8), tyreM = mat(0x1b1b1c, 0.9), tapeM = mat(0x16171a, 0.8), shoeM = mat(0xf0efea, 0.45);
  const C = { jersey: [1.0, 0.62, 0.18], panel: [0.12, 0.13, 0.15], shorts: [0.07, 0.07, 0.08], skin: [0.75, 0.52, 0.4], sock: [0.94, 0.94, 0.92], glove: [0.1, 0.1, 0.11] };
  const add = (m, parent = who.rig) => { parent.add(m); return m; };
  const mesh = (g, m, parent) => add(new THREE.Mesh(g, m), parent);

  // a body part from rings: each ring a centre, half-width (across) and half-depth (front to back), and a colour
  function loft(rings, seg = 16) {
    const P = [], Cc = [], I = [];
    for (const r of rings) for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, c = r.c;
      P.push(c.x + r.x.x * Math.cos(a) * r.w + r.z.x * Math.sin(a) * r.d, c.y + r.x.y * Math.cos(a) * r.w + r.z.y * Math.sin(a) * r.d, c.z + r.x.z * Math.cos(a) * r.w + r.z.z * Math.sin(a) * r.d);
      Cc.push(...(typeof r.col === 'function' ? r.col(a) : r.col));
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    for (const [ri, flip] of [[0, true], [rings.length - 1, false]]) {        // close each end with a gentle dome
      const r = rings[ri], nb = rings[ri === 0 ? 1 : ri - 1], out = r.c.clone().sub(nb.c).normalize().multiplyScalar(Math.min(r.w, r.d) * 0.6), ci = P.length / 3;
      P.push(r.c.x + out.x, r.c.y + out.y, r.c.z + out.z); Cc.push(...(typeof r.col === 'function' ? r.col(0) : r.col));
      for (let k = 0; k < seg; k++) { const a = ri * (seg + 1) + k; flip ? I.push(ci, a + 1, a) : I.push(ci, a, a + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // a limb built hanging down its own -y axis, from 0 to -L; prof is [t, half-width, half-depth, colour, forward offset]
  // (the profile is smoothed through many rings, so muscles swell and taper instead of meeting in hard cones; colours change at clean hems)
  const limb = (L, prof) => { const rs = [], n = 18, sm = x => x * x * (3 - 2 * x);
    for (let k = 0; k <= n; k++) { const t = k / n; let j = 0; while (j < prof.length - 2 && prof[j + 1][0] <= t) j++;
      const A = prof[j], B = prof[j + 1], f = sm(Math.min(1, Math.max(0, (t - A[0]) / (B[0] - A[0])))), col = t >= B[0] - 1e-6 ? B[3] : A[3];
      rs.push({ c: V(0, -t * L, (A[4] || 0) + ((B[4] || 0) - (A[4] || 0)) * f), x: V(1, 0, 0), z: V(0, 0, 1), w: A[1] + (B[1] - A[1]) * f, d: A[2] + (B[2] - A[2]) * f, col }); }
    return loft(rs, 18); };
  const ball = (r, col) => { const g = new THREE.SphereGeometry(r, 18, 12); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(col).flat(), 3)); return g; };
  const lerpC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  /* ---------- the bike (rig space: +z forward, y up, wheels on the ground at y = 0) ---------- */
  const BB = V(0, 0.27, 0), RA = V(0, 0.335, -0.405), FA = V(0, 0.335, 0.585), ST = V(0, 0.79, -0.165), HT = V(0, 0.835, 0.435), HB = V(0, 0.69, 0.475);
  const tube = (a, b, r0, r1, m, seg = 10) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1).translate(0, d.length() / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate(a.x, a.y, a.z); return mesh(g, m); };
  tube(BB, HB, 0.024, 0.021, frameM); tube(ST, HT, 0.017, 0.018, frameM); tube(BB, ST.clone().add(V(0, 0.04, -0.012)), 0.018, 0.016, frameM);   // down tube, top tube, seat tube
  tube(HB.clone().add(V(0, -0.02, 0.006)), HT.clone().add(V(0, 0.03, -0.009)), 0.023, 0.021, frameM);                                              // head tube
  for (const x of [-0.055, 0.055]) { tube(BB.clone().add(V(x * 0.4, 0, -0.02)), RA.clone().add(V(x, 0, 0)), 0.012, 0.009, frameM); tube(ST.clone().add(V(x * 0.3, -0.02, 0)), RA.clone().add(V(x, 0, 0.01)), 0.009, 0.007, frameM); }
  for (const x of [-0.05, 0.05]) { const c = new THREE.CatmullRomCurve3([HB.clone().add(V(x * 0.6, 0, 0)), HB.clone().lerp(FA, 0.5).add(V(x * 0.95, 0, 0.012)), FA.clone().add(V(x, 0, 0.01))]);
    mesh(new THREE.TubeGeometry(c, 12, 0.011, 8), frameM); }                                                                                       // a fork with a little rake
  tube(BB.clone().add(V(-0.045, 0, 0)), BB.clone().add(V(0.045, 0, 0)), 0.024, 0.024, blackM, 14);                                            // bottom bracket shell
  // seat post and saddle
  const SAD = V(0, 0.975, -0.2);
  tube(ST, SAD.clone().add(V(0, -0.03, 0.012)), 0.0135, 0.0135, blackM);
  { const s = new THREE.Shape(); s.moveTo(0, 0.145); s.bezierCurveTo(0.02, 0.14, 0.022, 0.05, 0.03, -0.02); s.bezierCurveTo(0.07, -0.06, 0.075, -0.12, 0.06, -0.13); s.lineTo(-0.06, -0.13);
    s.bezierCurveTo(-0.075, -0.12, -0.07, -0.06, -0.03, -0.02); s.bezierCurveTo(-0.022, 0.05, -0.02, 0.14, 0, 0.145);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 3, curveSegments: 10 }).rotateX(-Math.PI / 2);
    const m = mesh(g, blackM); m.position.copy(SAD).add(V(0, -0.012, -0.005)); }
  // stem, drop bars with tape, hoods
  const BAR = V(0, 0.87, 0.535);
  tube(HT.clone().add(V(0, 0.02, -0.005)), BAR, 0.016, 0.015, blackM);
  for (const sx of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([V(0, 0.87, 0.535), V(sx * 0.1, 0.87, 0.535), V(sx * 0.19, 0.87, 0.55), V(sx * 0.205, 0.865, 0.6), V(sx * 0.205, 0.835, 0.64), V(sx * 0.205, 0.775, 0.625), V(sx * 0.205, 0.755, 0.565), V(sx * 0.205, 0.76, 0.52)]);
    mesh(new THREE.TubeGeometry(c, 40, 0.0125, 8), tapeM);
    const hood = mesh(new THREE.CapsuleGeometry(0.016, 0.05, 4, 8), blackM); hood.position.set(sx * 0.205, 0.885, 0.62); hood.rotation.x = 1.15;
    const lever = mesh(new THREE.BoxGeometry(0.012, 0.09, 0.02), blackM); lever.position.set(sx * 0.205, 0.83, 0.655); lever.rotation.x = 0.2;
  }
  // a bottle on the down tube
  { const d = HB.clone().sub(BB).normalize(), n = V(0, d.z, -d.y), c = BB.clone().lerp(HB, 0.45).addScaledVector(n, 0.045);
    const b = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), mat(0xe8e4da, 0.5)); b.position.copy(c); b.quaternion.setFromUnitVectors(V(0, 1, 0), d); }
  // wheels: deep rims, tyres, 20 spokes, hubs. Each turns on its own.
  const wheel = at => {
    const g = new THREE.Group(); g.position.copy(at); who.rig.add(g);
    const rim = new THREE.LatheGeometry([new THREE.Vector2(0.272, -0.009), new THREE.Vector2(0.31, -0.012), new THREE.Vector2(0.31, 0.012), new THREE.Vector2(0.272, 0.009), new THREE.Vector2(0.272, -0.009)], 48).rotateZ(Math.PI / 2);
    mesh(rim, blackM, g); mesh(new THREE.TorusGeometry(0.3225, 0.0125, 8, 64).rotateY(Math.PI / 2), tyreM, g);
    const sp = []; for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, side = k % 2 ? 0.022 : -0.022, A = V(side, Math.cos(a) * 0.022, Math.sin(a) * 0.022), B = V(0, Math.cos(a + 0.12) * 0.272, Math.sin(a + 0.12) * 0.272), d = B.clone().sub(A);
      sp.push(new THREE.CylinderGeometry(0.0013, 0.0013, d.length(), 4, 1).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(A.x, A.y, A.z)); }
    mesh(mergeGeometries(sp), alloyM, g); mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 12).rotateZ(Math.PI / 2), alloyM, g);
    return g;
  };
  who.wheels = [wheel(RA), wheel(FA)];
  { const cs = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 18).rotateZ(Math.PI / 2), alloyM); cs.position.copy(RA).add(V(0.045, 0, 0)); }               // the cassette
  { const dr = mesh(new THREE.BoxGeometry(0.02, 0.07, 0.04), blackM); dr.position.copy(RA).add(V(0.055, -0.07, 0.01)); }                                   // rear mech
  for (const [a, b] of [[V(0.05, 0.37, 0), V(0.05, 0.385, -0.405)], [V(0.05, 0.17, 0), V(0.05, 0.27, -0.42)]]) tube(a, b, 0.004, 0.004, blackM, 5);    // the chain
  // the cranks turn as one: chainring, two arms, two pedals
  who.cranks = new THREE.Group(); who.cranks.position.copy(BB); who.rig.add(who.cranks);
  mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.006, 40).rotateZ(Math.PI / 2), alloyM, who.cranks).position.x = 0.058;
  const CR = 0.1725;
  for (const [sx, dir] of [[1, 1], [-1, -1]]) {
    const arm = mesh(new THREE.BoxGeometry(0.014, CR, 0.03), blackM, who.cranks); arm.position.set(sx * 0.07, dir * CR / 2, 0);
    const ped = mesh(new THREE.BoxGeometry(0.075, 0.014, 0.07), blackM, who.cranks); ped.position.set(sx * 0.105, dir * CR, 0);
  }

  /* ---------- the rider ---------- */
  // the body: pelvis on the saddle, back bent towards the bars, shoulders wide, jersey with dark side panels
  const spine = new THREE.CatmullRomCurve3([V(0, 0.99, -0.215), V(0, 1.12, -0.11), V(0, 1.235, 0.03), V(0, 1.3, 0.165), V(0, 1.325, 0.23)]);
  const torsoProf = [[0, 0.15, 0.1], [0.12, 0.152, 0.104], [0.3, 0.138, 0.1], [0.5, 0.152, 0.11], [0.68, 0.172, 0.112], [0.8, 0.168, 0.1], [0.9, 0.12, 0.08], [0.97, 0.07, 0.06], [1, 0.055, 0.055]];
  const panel = a => Math.abs(Math.cos(a)) > 0.82 ? C.panel : C.jersey;                  // dark panels down each side
  const rings = [];
  for (let k = 0; k <= 30; k++) { const u = k / 30, c = spine.getPointAt(u), t = spine.getTangentAt(u), x = V(1, 0, 0), z = x.clone().cross(t).normalize();
    let j = 0; while (j < torsoProf.length - 2 && torsoProf[j + 1][0] < u) j++; const [u0, w0, d0] = torsoProf[j], [u1, w1, d1] = torsoProf[j + 1], f = (u - u0) / (u1 - u0);
    const sf = f * f * (3 - 2 * f); rings.push({ c, x, z, w: w0 + (w1 - w0) * sf, d: d0 + (d1 - d0) * sf, col: u < 0.16 ? C.shorts : u > 0.95 ? C.skin : panel }); }
  mesh(loft(rings, 24), body);
  for (const sx of [-1, 1]) mesh(ball(0.054, C.jersey), body).position.set(sx * 0.16, 1.28, 0.16);       // round shoulders
  for (const sx of [-1, 1]) mesh(ball(0.078, C.shorts), body).position.set(sx * 0.072, 0.98, -0.19);       // hips
  // head: neck, face, a helmet with vents, dark glasses
  const NECK0 = V(0, 1.33, 0.235), HEAD = V(0, 1.425, 0.335);
  mesh(loft([{ c: NECK0, x: V(1, 0, 0), z: V(0, -0.6, 0.8), w: 0.05, d: 0.05, col: C.skin }, { c: NECK0.clone().lerp(HEAD, 0.7), x: V(1, 0, 0), z: V(0, -0.6, 0.8), w: 0.047, d: 0.05, col: C.skin }], 12), body);
  const head = new THREE.Group(); head.position.copy(HEAD); head.rotation.x = -0.35; who.rig.add(head);
  mesh(new THREE.SphereGeometry(1, 20, 14).scale(0.082, 0.1, 0.098), mat(0xc08a68, 0.6), head);
  { const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.112, 0.1, 0.15).translate(0, 0.03, -0.012), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), vent = y > 0.06 && Math.abs(Math.sin(x * 70)) > 0.75; col.push(...(vent ? [0.05, 0.05, 0.06] : ghost ? [1, 1, 1] : [0.95, 0.94, 0.9])); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mesh(g, ghost ? ghostMat : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), head); }
  { const gl = mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.035, 20, 1, true, -1.1, 2.2), mat(0x0a0b0c, 0.15, 0.6), head); gl.position.set(0, 0.0, 0.012); }
  // arms reach from the shoulders to the hoods; legs from the hips to the pedals
  const segs = (prof1, prof2, L1, L2) => [mesh(limb(L1, prof1), body), mesh(limb(L2, prof2), body)].map(m => { m.matrixAutoUpdate = false; return m; });
  const joint = (r, col) => mesh(ball(r, col), body);
  const UA = 0.29, FA2 = 0.27, TH = 0.43, SH = 0.42;
  who.arms = [-1, 1].map(sx => ({ sx, sh: V(sx * 0.175, 1.295, 0.17), wr: V(sx * 0.2, 0.905, 0.6),
    m: segs([[0, 0.052, 0.05, C.jersey], [0.45, 0.046, 0.044, C.jersey], [0.55, 0.04, 0.04, C.skin], [1, 0.036, 0.034, C.skin]],
            [[0, 0.037, 0.035, C.skin], [0.3, 0.04, 0.036, C.skin], [0.8, 0.028, 0.024, C.skin], [0.86, 0.03, 0.026, C.glove], [1, 0.036, 0.022, C.glove]], UA, FA2), el: joint(0.031, C.skin) }));
  who.legs = [-1, 1].map(sx => ({ sx, hip: V(sx * 0.085, 0.975, -0.19),
    m: segs([[0, 0.085, 0.09, C.shorts], [0.35, 0.08, 0.085, C.shorts], [0.7, 0.064, 0.066, C.shorts], [0.76, 0.06, 0.06, C.skin], [1, 0.05, 0.05, C.skin]],
            [[0, 0.048, 0.048, C.skin], [0.22, 0.053, 0.06, C.skin, -0.012], [0.5, 0.042, 0.045, C.skin, -0.006], [0.76, 0.032, 0.032, C.skin], [0.8, 0.034, 0.034, C.sock], [1, 0.032, 0.034, C.sock]], TH, SH),
    kn: joint(0.043, C.skin), shoe: (() => { const g = new THREE.CapsuleGeometry(0.038, 0.17, 4, 10).rotateX(Math.PI / 2).scale(0.9, 0.62, 1).translate(0, -0.02, 0.055); return mesh(g, shoeM); })() }));
  who.legs.forEach(l => l.shoe.matrixAutoUpdate = false);

  // two-bone reach: where the middle joint sits so both parts are their own length, bending towards the pole
  const ik = (A, B, l1, l2, pole, out) => {
    const d = B.clone().sub(A), len = Math.min(d.length(), l1 + l2 - 1e-4); d.normalize();
    const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return out.copy(A).addScaledVector(d, a).addScaledVector(p, h);
  };
  const mx = new THREE.Matrix4(), xa = V(0, 0, 0), ya = V(0, 0, 0), za = V(0, 0, 0);
  const place = (m, a, b, side) => {                         // the part hangs from a, pointing at b, its across-axis kept near side
    ya.copy(a).sub(b).normalize(); xa.copy(side).addScaledVector(ya, -side.dot(ya)).normalize(); za.crossVectors(xa, ya);
    m.matrix.makeBasis(xa, ya, za).setPosition(a); m.matrixWorldNeedsUpdate = true;
  };
  const knee = V(0, 0, 0), elbow = V(0, 0, 0), ped = V(0, 0, 0), ank = V(0, 0, 0), X = V(1, 0, 0);
  for (const a of who.arms) { ik(a.sh, a.wr, UA, FA2, V(a.sx * 0.8, -0.7, -0.3), elbow); place(a.m[0], a.sh, elbow, X); place(a.m[1], elbow, a.wr, X); a.el.position.copy(elbow); }
  who.crank = who.crank || 0;
  who.pedal = () => {                                        // each foot goes round with its pedal; the knee sits where thigh and shin both reach
    who.cranks.rotation.x = who.crank;
    who.legs.forEach((l, i) => {
      const a = who.crank + (l.sx > 0 ? 0 : Math.PI);
      ped.set(l.sx * 0.105, BB.y + CR * Math.cos(a), BB.z + CR * Math.sin(a));
      const toe = -0.12 + 0.22 * Math.sin(a - 0.6);                                      // the heel drops on the way down and lifts at the bottom
      ank.copy(ped).add(V(0, 0.06 * Math.cos(toe) + 0.012, -0.06 * Math.cos(toe) - 0.018 + 0.03 * Math.sin(toe)));
      ik(l.hip, ank, TH, SH, V(l.sx * 0.12, 0.1, 1), knee);
      place(l.m[0], l.hip, knee, X); place(l.m[1], knee, ank, X); l.kn.position.copy(knee);
      l.shoe.matrix.makeRotationX(-toe).setPosition(ank.x, ank.y - 0.03, ank.z); l.shoe.matrixWorldNeedsUpdate = true;
    });
  };
  who.roll = (dt, v) => { for (const w of who.wheels) w.rotation.x += v * dt / 0.335; };
  who.rig.traverse(o => { if (o.isMesh) { o.castShadow = !ghost; o.frustumCulled = false; } });   // a ghost casts no shadow
  who.rig.visible = false; scene.add(who.rig);
  who.pedal();
}
buildRider(pacer, false);
```

The two callers (L4539 in `stepPacer`, L4612 in `stepGhost`):

```js
    pacer.crank += dt * Math.PI * 2 * 85 / 60; pacer.pedal(); pacer.roll(dt, pacer.v);
// …
  if (!st.stopped && gv > 0.3) { ghost.crank += dt * Math.PI * 2 * 85 / 60; ghost.pedal(); ghost.roll(dt, gv); }
```

## Tests

Unit (`src/core/rider-pose.test.ts`, Vitest, ≥ 90 % lines/branches of `rider-pose.ts`):
- `reach`: for a reachable target, |a→joint| = l1 and |joint→b| = l2 (to 1e-6); the joint lies on the pole's side of the a→b line (dot product with the pole's perpendicular > 0); an out-of-reach target is clamped (joint on the straight line, no NaN); a target equal to `a` does not throw or return NaN (guard the zero-length case, upstream divides by `len`).
- `pedalAt`: left and right pedals are opposite (sum of their y about `BB_Y` is 0); radius from the bottom bracket is `CR` for several angles; x sign follows the side.
- `ankleAt`: at the bottom of the stroke the toe term matches the formula; ankle stays within 0.1 m of the pedal.
- `wheelTurn`: 0 at v = 0, `2π` after `2π · 0.335 m` of travel.

e2e (`e2e/riders.spec.ts`, Playwright, `gate` project):
- `/?course=valley`, wait for first frame, turn the pacer on through Settings (as `settings.spec.ts` does), let it ride 1 s with `ride.power` set; read a new hook `ride.built.rider` (set in `main.ts`: `{ meshes, wheels: () => pacerRider.wheels[0].rotation.x }` or a plain number for the mesh count) and check the wheel angle grew and the mesh count of one rig is ≤ 30 (about 25 expected after the merge in step 2; unmerged it is about 63).
- `pageErrors` stays empty.
- Existing gates that must still pass: `e2e/multiplayer-gate.spec.ts` (frame time with 5 riders), `e2e/smoke.spec.ts` first-frame budget, `e2e/multiplayer.spec.ts` (live rider fade).

## DESIGN.md

No impact. Rider colours are 3D scene colours, which DESIGN.md does not cover; live jerseys still come from `--jersey-<n>` as now.

## Risks

- **Cost per rider.** Upstream's rig is ~45 meshes and a few thousand triangles; with the pacer, the ghost and up to 12 pooled live rigs, an unmerged port could add hundreds of draw calls. Step 2's merge is required, and `multiplayer-gate.spec.ts` is the check. If it still fails, share the static bike geometry between rigs (build once per material set, clone the mesh) before cutting detail.
- **Shadow pass.** Each solid rider casts a shadow; more triangles there too. Spokes (0.0013 m radius) add little to the shadow map; consider `castShadow = false` on the spoke mesh if the shadow pass shows up in frame time.
- **Colour space.** Wrong handling makes live jerseys look washed out. Compare a jersey with its HUD tag colour by eye at 1280 × 720.
- **IK at extremes.** `reach` divides by the target distance; the guard in the tests covers the degenerate case.
- **Lane offsets.** The new rig's wheelbase is 0.99 m (was 1.0) and it is a little wider at the bars (±0.205 m); live riders' lines (`JERSEY_LANE`) are ≥ 0.7 m apart, so no overlap.

## Acceptance

`npm run verify` passes (typecheck, lint, unit tests with coverage, tool tests, build, e2e including the new spec and the frame-time gates).
