# 33 · Christmas valley: sparkling crystals, wind-carved ripples and blowing snow

**Effort: M** · **Recommendation: maybe** (seasonal: only `?theme=christmas`; worth doing before next December). One new scene module, three material hooks, one call per frame.

## Goal

On the Christmas valley (`/?theme=christmas`), the snow up close stops looking like white paint:

1. **Ripples:** long low ripples carved by the wind, as a normal perturbation within 25–70 m of the camera, on the ground (by its snow amount), the road shoulders, and the snowy parts of the road.
2. **Crystals:** single crystals that flash as you ride past and go dark again, within 45 m, lit by the light that falls there (direct ×14, sky ×8).
3. **Ribbons of blowing snow:** loose snow streaming over road and ground in ribbons that drift downwind, within 90 m, plus 6 000 instanced grains skipping over the surface in the same ribbons in a 30 m square ahead of the camera.
4. **Wind:** gusting (0.62–1.0 of its level), its level `0.35 + 0.6 × snow` so it blows hardest while snow falls. With `?still` the grains do not move with your speed.

Without the module (it fails to build) the snow is simply plainer: the ride goes on.

## Upstream

`41e806f` "Christmas valley: sparkling crystals, wind-carved ripples and loose snow blowing over the road": `valley-snow.js` (new, 62 lines), `index.html` (+4 lines), `deploy.sh` (not ported). The technique is shared with the winter Alpine Pass (`e318134`, plan 34); both credit `github.com/dxu/wobble-fx` (MIT) for the layered snow idea.

### `valley-snow.js` (verbatim, complete, at `41e806f`)

````js
// The snow in the Christmas valley, up close: long low ripples carved by the wind, single crystals that flash as you ride past, and loose snow
// streaming over the road in ribbons. The same treatment as the Alpine Pass on a winter evening (SNOW_GL in alpine-world.js), fitted to
// this valley's own ground, road and low sun. Building snow up in layers like this comes from github.com/dxu/wobble-fx (MIT).
export function valleySnow({ THREE, scene, uTime, meshH, nearRoad, col }) {
  const V3 = THREE.Vector3, uWind = { value: 0 }, uBlow = { value: 0 }, W = 30, WX = 0.916, WZ = 0.401;
  // cloudy noise in six layers, worked out once on a square that repeats without a seam
  const tN = (() => { const N = 512, A = new Float32Array(N * N); let amp = 0.5;
    for (let o = 0, per = 32; o < 5; o++, per *= 2, amp *= 0.5) { const L = Float32Array.from({ length: per * per }, Math.random), st = per / N;
      for (let y = 0, k = 0; y < N; y++) { const fy = y * st, j = Math.floor(fy), g = fy - j, v = g * g * (3 - 2 * g), a = (j % per) * per, b = ((j + 1) % per) * per;
        for (let x = 0; x < N; x++, k++) { const fx = x * st, i = Math.floor(fx), f = fx - i, u = f * f * (3 - 2 * f), i1 = (i + 1) % per, p = L[a + i % per], q = L[b + i % per]; A[k] += amp * ((p + (L[a + i1] - p) * u) * (1 - v) + (q + (L[b + i1] - q) * u) * v); } } }
    const t = new THREE.DataTexture(Uint16Array.from(A, THREE.DataUtils.toHalfFloat), N, N, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return { value: t }; })();
  const U = { tSnN: tN, uWind, uBlow };
  const RIBBON = `uniform sampler2D tSnN; uniform float uWind, uBlow; const vec2 WAY = vec2(.916, .401); float sfbm(vec2 p){ return texture2D(tSnN, p / 32.).r; }
    vec2 downwind(vec2 w){ return vec2(dot(w, WAY), dot(w, vec2(-WAY.y, WAY.x))); }
    float ribbon(vec2 w){ vec2 q = downwind(w); q.x -= uBlow; float bend = (sfbm(vec2(q.x * .11, q.y * .16)) - .5) * 5.;
      return smoothstep(.5, .66, sfbm(vec2(q.x * .09, (q.y + bend) * .8)) * .65 + sfbm(vec2(q.x * .24 + 9., (q.y + bend) * 2.3)) * .35); }`;
  const SURFACE = RIBBON + `
    float carved(vec2 w){ vec2 q = downwind(w); q.x += (sfbm(w * .5) - .5) * 1.6; return sfbm(vec2(q.x * 1.7, q.y * .42)) * .75 + sfbm(vec2(q.x * 5., q.y * 1.3) + 5.) * .25; }
    vec2 carve(vec2 w){ float e = .07, a = carved(w); return vec2(a - carved(w + vec2(e, 0.)), a - carved(w + vec2(0., e))) / e; }
    vec3 dice(ivec3 p){ uvec3 v = uvec3(p) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v >> 8u) / 16777216.; }
    float crystals(vec2 w, vec3 vd, mat2 px, float s, float k){ vec2 q = w / s, id = floor(q); vec3 r = dice(ivec3(id, k)); vec2 o = px * ((fract(q) - .2 - .6 * r.xy) * s), t2 = fract(r.xy * 61.7);
      return exp(-dot(o, o) * 1.7) * smoothstep(.88, 1., sin(dot(vd, vec3(t2, r.z) - .5) * 260. + r.z * 400.)) * (.1 + .5 * r.z + 5. * pow(fract(r.z * 37.3), 9.)); }
    float glints(vec3 w, vec3 cam){ vec3 v = w - cam; float d = length(v); if (d > 45.) return 0.; mat2 J = mat2(dFdx(w.xz), dFdy(w.xz)); if (abs(determinant(J)) < 1e-9) return 0.; J = inverse(J);
      float l = log2(max(d, 1.5) / 1.5), k = floor(l), f = l - k, s = .036 * exp2(k); v /= d; return (crystals(w.xz, v, J, s, k) * (1. - f) + crystals(w.xz, v, J, s * 2., k + 1.) * f) * smoothstep(45., 22., d); }`;
  let id = 0;
  // amt: how much snow lies at this spot, in GLSL; ripple: how deep the wind has carved it
  function cover(mat, amt, ripple) {
    const prev = mat.onBeforeCompile, key = 'valley-snow-' + id++; mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (s, r) => { if (prev) prev(s, r); Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 vSf;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vSf = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = 'varying vec3 vSf;\n' + SURFACE + '\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float sfD = length(vSf - cameraPosition), sfA = ${amt};
        { float k = sfA * smoothstep(70., 25., sfD); if (k > .01) { vec2 g = carve(vSf.xz) * k * ${ripple.toFixed(2)}; normal = normalize(normal + (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz); } }`)
        .replace('#include <opaque_fragment>', `{ vec3 li = reflectedLight.directDiffuse, sk = reflectedLight.indirectDiffuse; if (sfA > .02) outgoingLight += glints(vSf, cameraPosition) * sfA * (li * 14. + sk * 8.);
          if (sfD < 90.) { float rb = ribbon(vSf.xz) * uWind * smoothstep(90., 40., sfD); vec3 inc = (li + sk) / max(diffuseColor.rgb, vec3(.03)); outgoingLight = mix(outgoingLight, inc * vec3(.74, .78, .86), rb * .62); } }      // blown snow lies over tarmac and snow alike, lit by the light that falls there
        #include <opaque_fragment>`); };
    mat.needsUpdate = true;
  }
  // loose grains skipping downwind, bunched into the same ribbons
  const n = 6000, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(n * 4), home = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { home[i * 3] = Math.random() * W; home[i * 3 + 1] = Math.random() * W; home[i * 3 + 2] = 0.9 + Math.random() * 0.5; a[i * 4 + 3] = Math.random(); }
  const at = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', at); g.instanceCount = n;
  const G = { ...U, uTime, uV: { value: new V3() }, uMid: { value: new THREE.Vector2() }, uCol: { value: col } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G,
    vertexShader: `attribute vec4 aP; uniform float uTime; uniform vec3 uV; uniform vec2 uMid; varying vec2 vQ; varying float vA; ${RIBBON}
      void main(){ vQ = position.xy * 2.; float r = aP.w, r2 = fract(r * 91.7), low = -log(1. - .95 * r2);
        vec3 w = aP.xyz; w.y += .015 + low * .085 * (.35 + abs(sin(uTime * (4. + 5. * r) + r * 60.))) * (.5 + .7 * uWind);
        float d = distance(w, cameraPosition); vec2 e = abs(aP.xz - uMid) / ${(W / 2).toFixed(1)}; vA = step(fract(r * 13.3), ribbon(aP.xz) * uWind * 1.3) * smoothstep(1., .75, max(e.x, e.y)) * smoothstep(.7, 1.8, d) * (.5 + .5 * fract(r * 37.));
        if (vA <= .001) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec4 A = viewMatrix * vec4(w, 1.); vec3 vel = (viewMatrix * vec4(vec3(WAY.x, 0., WAY.y) * (3. + 5. * uWind) - uV, 0.)).xyz * .024; float sz = max(.0022 + .003 * r2, -A.z * .0007), len = length(vel.xy); vec2 dir = len > 1e-4 ? vel.xy / len : vec2(1., 0.);
        vA *= mix(1., .5, smoothstep(sz, sz * 20., len)); A.xy += dir * position.x * (len + sz * 2.) + vec2(-dir.y, dir.x) * position.y * sz * 2.2; gl_Position = projectionMatrix * A; }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vQ; varying float vA; void main(){ gl_FragColor = vec4(uCol, smoothstep(1., .15, dot(vQ, vQ)) * vA); }` }));
  m.frustumCulled = false; m.renderOrder = 3; scene.add(m); const fwd = new V3();
  // the road, its sloping shoulders, and the ground beyond
  const top = (x, z) => { const h = meshH(x, z), q = nearRoad(x, z); return q && q.d < 6.8 ? Math.max(h, q.y - 0.72 * Math.max(0, q.d - 3.5) / 3.3) : h; };
  return { cover, wind: uWind, step(dt, cam, speed, much) {
    const t = uTime.value, want = much * (0.62 + 0.38 * Math.sin(t * 0.43 + 1.3 * Math.sin(t * 0.17))); uWind.value += (want - uWind.value) * Math.min(1, dt * 1.2); uBlow.value += (3 + 5 * uWind.value) * dt;
    cam.getWorldDirection(fwd); G.uV.value.copy(fwd).multiplyScalar(speed); const l = Math.hypot(fwd.x, fwd.z) || 1, x0 = cam.position.x + fwd.x / l * 11 - W / 2, z0 = cam.position.z + fwd.z / l * 11 - W / 2; G.uMid.value.set(x0 + W / 2, z0 + W / 2);
    for (let i = 0, j = 0, h = 0; i < n; i++, j += 4, h += 3) { if (a[j + 3] * 13.3 % 1 > uWind.value * 1.3 + 0.02) continue;      // (these are not showing: the wind is too light)
      const go = uBlow.value * home[h + 2]; let x = (home[h] + go * WX - x0) % W, z = (home[h + 1] + go * WZ - z0) % W; if (x < 0) x += W; if (z < 0) z += W; x += x0; z += z0; a[j] = x; a[j + 2] = z; a[j + 1] = top(x, z); }
    at.needsUpdate = true; } };
}
````

### `index.html` (verbatim diff)

````diff
diff --git a/index.html b/index.html
index d701938..d435197 100644
--- a/index.html
+++ b/index.html
@@ -2795,6 +2795,9 @@ if (!LAB) document.querySelector('#wx [data-w="starry"]')?.remove();
 // each season has its own weathers: snow only falls at Christmas and in the high Alps, and rain on deep snow looks wrong, so Christmas has none
 if (XMAS) document.querySelector('#wx [data-w="rain"]')?.remove(); else if (!ALPINE) document.querySelector('#wx [data-w="snow"]')?.remove();
 if (XMAS) setWeather('snow', true);
+// the Christmas snow up close: sparkle, ripples, and loose snow blowing over the road (without the file, the snow is simply plainer)
+const valley = XMAS ? await import('./valley-snow.js?v=1').then(m => m.valleySnow({ THREE, scene, uTime, meshH, nearRoad, col: new V3(1, 1.02, 1.08).multiplyScalar(hazeLum * 1.9) })).catch(err => (console.warn('valley snow', err), null)) : null;
+if (valley) { valley.cover(terrainMat, 'clamp(snowAmt, 0., 1.)', 0.75); valley.cover(shoulderMat, '1.', 0.6); valley.cover(road.material, 'smoothstep(.16, .5, dot(diffuseColor.rgb, vec3(.333)))', 0.2); }
 if (ALPINE) { WEATHER.snow = WEATHER.alpsnow; }
 if (ALPINE) setWeather('alpine', true);
 if (COAST) { document.querySelectorAll('#wx button').forEach(b => b.remove()); $('wx').hidden = true; sun.castShadow = false;
@@ -5904,6 +5907,7 @@ function tick() {
   }
 
   if (portStep) portStep(dt);
+  if (valley) valley.step(dt, camera, STILL ? 0 : st.v, 0.35 + 0.6 * Math.min(1, wx.snow));      // it blows hardest while snow is falling
   if (coastStep) coastStep(dt);
   if (PASS) {
     const sv = (st.s - passW.view + LEN) % LEN;                                       // at the top, a look out over the lake
````

## Our code today (origin/main `77854ab`)

- `src/main.ts:91` `XMAS`; `:127` `ground = terrain.build(…)` (returns `meshH`, `mat`, `terrain.ts:183`); `:133` `tarmac = roads.build(scene, road, img, XMAS)` (returns `{ mesh, mat, pave }`, `road.ts:174`; **`shoulderMat` is not returned**, `road.ts:141`); `:166–167` `weather.build(…)` → `{ wx, setWeather }`, `wx.snow` is the falling-snow amount (`weather.ts:12`); `:98` `STILL`; `:279` `wdt = STILL ? 0 : dt`; `S.hazeLum` from `sky.build` (`main.ts:164`).
- `src/scene/util.ts:28` `U.time` (shared time uniform, the equivalent of upstream `uTime`); `util.ts:51` `hook(mat, key, f)`: adds a shader patch on top of a material's own and keeps its program cache key. Upstream's `cover` writes `mat.onBeforeCompile` and `customProgramCacheKey` itself; ours must go through `hook` so the terrain's, road's and shoulder's own patches (and weather's) stay.
- Terrain fragment: `snowAmt` is declared at `terrain.ts:156` inside the `map_fragment` replacement (main body scope), so a later chunk (`normal_fragment_maps`, `opaque_fragment`) can read it, as upstream's `clamp(snowAmt, 0., 1.)` does.
- Shader chunks `cover` replaces (`project_vertex`, `normal_fragment_maps`, `opaque_fragment`), checked: `terrain.ts` replaces none of them; `road.ts:120` (the road's rain ripples) replaces `normal_fragment_maps` but writes `#include <normal_fragment_maps>` back first, so the chunk is still there; `weather.ts` has no shader patch. All three targets therefore exist in all three materials. This matters because `cover`'s `opaque_fragment` code reads `sfA` and `sfD`, declared in its `normal_fragment_maps` code: a missing target would be a compile error, not a no-op.
- Shoulder: `road.ts:165` adds its own `onBeforeCompile` (the pavement), only on some courses; `hook` composes with it.
- `road.nearRoad(x, z)` (`course/route.ts:17`) returns `{ d, y, i, side }` like upstream's `nearRoad`.
- Reduced motion: our convention (`ui/downhill.ts:113`) reads `matchMedia('(prefers-reduced-motion: reduce)')` and drops motion that is not the ride itself.

## Target files

| File | New / change | What |
|---|---|---|
| `src/scene/valley-snow.ts` | new | Port of `valley-snow.js`, typed; `cover()` via `hook`; own seeded LCG for the noise texture and grain homes (not `Math.random`, not the shared `rnd`). |
| `src/scene/road.ts` | change | Return `shoulderMat` from `build` (`{ mesh, mat, pave, shoulderMat }`). |
| `src/main.ts` | change | Build it when `XMAS`, cover three materials, step it each frame. |
| `README.md` | change | Credit line: upstream `41e806f` (MIT) and wobble-fx (MIT). |

## Steps

1. **Port** `valley-snow.js` to `src/scene/valley-snow.ts` unchanged in maths and GLSL, with `import * as THREE from 'three'` instead of the `THREE` argument. Signature: `valleySnow({ scene, meshH, road, col }: { scene: THREE.Scene; meshH: (x: number, z: number) => number; road: Road; col: THREE.Vector3 })` returning `{ cover(mat, amt, ripple), wind, step(dt, cam, speed, much) }`. Use `U.time` for `uTime`.
2. **Randomness:** replace the two `Math.random` uses (the noise lattice `L`, the grains' `home`/`aP.w`) with a local `let seed = 1979; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);`. This keeps pixel tests stable and leaves the shared `rnd` sequence (which Santa draws from last, `main.ts:172`) untouched.
3. **`cover` through `hook`:** `cover(mat, amt, ripple) { hook(mat, 'valley-snow-' + id++, s => { Object.assign(s.uniforms, U); s.vertexShader = …; s.fragmentShader = …; }); mat.needsUpdate = true; }` with exactly upstream's string replacements. If a `replace` target is missing in a material's shader, skip the whole cover for that material (both replacements, since the second reads variables the first declares) and report it once to the diag ring (`report('valley-snow', …)`), as the plan 19 "replace-matched check" recommends.
4. **`road.ts`:** add `shoulderMat` to the return object (`road.ts:174`).
5. **`main.ts`**, after weather is built (`:167`):
   ```ts
   // the Christmas snow up close: sparkle, ripples, and loose snow blowing over the road (without it, the snow is simply plainer)
   const valley = XMAS ? await import('./scene/valley-snow').then(m => m.valleySnow({ scene, meshH: ground.meshH, road, col: new THREE.Vector3(1, 1.02, 1.08).multiplyScalar(S.hazeLum * 1.9) })).catch(err => (report('valley-snow', err), null)) : null;
   if (valley) { valley.cover(ground.mat, 'clamp(snowAmt, 0., 1.)', 0.75); valley.cover(tarmac.shoulderMat, '1.', 0.6); valley.cover(tarmac.mat, 'smoothstep(.16, .5, dot(diffuseColor.rgb, vec3(.333)))', 0.2); }
   ```
   In `frame`, next to the other per-frame scene steps: `valley?.step(dt, camera, STILL ? 0 : st.v, calm ? 0 : 0.35 + 0.6 * Math.min(1, wx.snow));` where `calm` is `prefers-reduced-motion`: under reduced motion the wind stays at 0 (no ribbons, no grains; ripples and crystals stay, as they move only with the camera). With `?still`, pass `dt = 0` as well (`wdt`) so the ribbons do not drift between shots.
6. **Grains' height** uses upstream's `top(x, z)` (road, sloping shoulders, ground); our `road.nearRoad` has the same `{ d, y }`.

## Tests

- **Unit:** none required (`src/scene/` is not in the pure glob). If the LCG and the `top()` height rule are pulled into a tiny pure helper, test them.
- **E2E (`e2e/christmas.spec.ts`, extend):** on `/?theme=christmas`, after the first frame, no console errors or page errors (the shaders compile: a failed compile logs a `THREE.WebGLProgram` error); `ride.frameMs` stays under the existing budget pattern in `multiplayer-gate.spec.ts` if one applies.
- **First-frame gate:** `e2e/smoke.spec.ts` (`URLS` includes `/?theme=christmas`) must stay within its baseline + 500 ms. Measure before and after on SwiftShader; the 512² × 5-octave noise is built on the CPU (~1.3 M samples, tens of ms). If it costs too much, build the texture after the first frame (it is only seen close up) and cover the materials then.
- **Pixels:** `e2e/pixels.spec.ts` covers `valley` but not the Christmas theme, so its baselines do not change.

## DESIGN.md

No impact (3D scene colours are not UI).

## Risks

- **Shader cost:** three more material variants with `dFdx`/`inverse(mat2)`, a 3-tap carve and two crystal layers per fragment within 45–90 m. Upstream ships it on the same scene; check `frameMs` on a laptop GPU.
- **WebGL2 only:** the GLSL uses `uvec3`, bit shifts and `inverse()` (GLSL ES 3.0). three r160 compiles materials as GLSL 3 on WebGL2, which we require; nothing to do, but note it.
- **Hook composition:** `weather.ts` changes only uniforms and colours of `ground.mat`/`tarmac.mat` (no shader patch), but terrain and road carry their own `onBeforeCompile`; `hook` keeps them. Check each `replace` target exists after the material's own patch (step 3).
- **Seasonal value:** visible only on `?theme=christmas`.

## Acceptance

`npm run verify` passes, including the first-frame gate on `/?theme=christmas`.
