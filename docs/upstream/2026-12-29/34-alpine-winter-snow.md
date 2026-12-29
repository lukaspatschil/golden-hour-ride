# 34 · Winter Alpine Pass: sparkle, ripples and spindrift; falling flakes no longer bunch up

**Effort: S on top of plan 20** · **Recommendation: maybe (with plan 20).** Plans 19 (Alpine Pass) and 20 (winter evening) are **not on main** (`origin/main` `77854ab`). This is an add-on to plan 20, not a separate feature: whoever builds plan 20 ports `alpine-world.js` and `alpine-village.js` **at `e318134`** instead of at `9bece6c`, and takes this file's changes with them.

## Goal

On the winter Alpine Pass (plan 20, `/?course=alpine-winter`):

1. The snow up close gets the same three layers as plan 33: wind-carved ripples (normal perturbation within 25–70 m), crystals that flash as you pass (within 45 m), and ribbons of blowing snow over the ground and the track (within 90 m). On the track, how much snow shows (`snK`) falls where it is pressed or gritted.
2. **Spindrift:** 9 000 instanced grains skipping downwind near the ground in a 30 m square ahead of the camera, bunched into the same ribbons, **lit by the village lamps** (the nearest lamps of the pool of 16 point lights, warm). The wind is sheltered in the village and the woods and blows hard over the top: `mix(0.16, 1, smoothstep(25, 215, camera height))`, in gusts.
3. **Falling flakes no longer bunch up:** the village's falling snow used to multiply its sideways sway by time (`… + sin(uT…) * .25) * uT`), so the drift grew without bound and the flakes gathered in bands; now the sway is added separately (`+ vec3(sin(…), 0., cos(…)) * .28`).
4. Snow and fire sounds: the `stepSnow` end state from `8184ab9` (plan 30), not the crunch numbers named in plan 20 decision 7.

## Upstream

| Commit | Files |
|---|---|
| `e318134` "Winter Alpine Pass: sparkling crystals, wind-carved ripples and blowing snow; falling flakes no longer bunch up" | `alpine-world.js` (+71/−12: `SNOW_GL`, `snowLit`, `snowU`, ground and track hooks, `drift`, `wind` in the return value), `alpine-village.js` (snow material uses `SNOW_GL`/`snowLit`, flake sway fix, returns `pool`), `alpine.html`/`index.html` (cache-busting `?v=6` only, not ported). |
| `8184ab9` | `stepSnow` for the winter pass: `snowBed`/`fireBed` (see plan 30). |
| `d47b636` | Intermediate `stepSnow` (superseded by `8184ab9`). |

### `alpine-world.js` (verbatim diff at `e318134`)

````diff
diff --git a/alpine-world.js b/alpine-world.js
index 916464f..a2ed1cd 100644
--- a/alpine-world.js
+++ b/alpine-world.js
@@ -158,6 +158,29 @@ const GROUND_GL = `
     vec3 c = mix(mix(vec3(.12, .2, .37), vec3(.26, .31, .45), w), vec3(.06, .12, .28), smoothstep(0., .3, y)); return mix(c, vec3(.022, .05, .16), smoothstep(.2, .95, y)); }` : `vec3 skyCol(vec3 d, vec3 sn){ float y = max(d.y, 0.), s = max(dot(d, sn), 0.), w = pow(s, 2.5);
     vec3 c = mix(mix(vec3(.78, .56, .6), vec3(1.45, .82, .42), w), mix(vec3(.4, .46, .7), vec3(1.0, .7, .5), w), smoothstep(0., .2, y)); c = mix(c, vec3(.1, .19, .46), smoothstep(.12, .75, y) * (1. - .3 * w));
     return c + vec3(2., 1.05, .45) * (pow(s, 60.) * .7 + pow(s, 9.) * .13); }`}`;
+// Snow up close, on the winter evening. Three things make it snow and not white paint: long low ripples the wind has carved, single crystals
+// that flash as you pass and go dark again, and loose snow streaming over the ground in ribbons. (The idea of building it up in layers, and
+// the crystals and ribbons in particular, come from the snow study in github.com/dxu/wobble-fx, MIT; these are far lighter versions of them.)
+const uWind = { value: 0 }, uBlow = { value: 0 };         // how hard it blows here, and how far the air has travelled
+const SNOW_GL = WINTER ? `
+  uniform float uWind, uBlow; const vec2 WAY = vec2(.916, .401);
+  vec2 downwind(vec2 w){ return vec2(dot(w, WAY), dot(w, vec2(-WAY.y, WAY.x))); }
+  float ribbon(vec2 w){ vec2 q = downwind(w); q.x -= uBlow; float bend = (fbm(vec2(q.x * .11, q.y * .16)) - .5) * 5.;
+    float l = fbm(vec2(q.x * .09, (q.y + bend) * .8)) * .65 + fbm(vec2(q.x * .24 + 9., (q.y + bend) * 2.3)) * .35; return smoothstep(.5, .66, l); }
+  float carved(vec2 w){ vec2 q = downwind(w); q.x += (fbm(w * .5) - .5) * 1.6; return fbm(vec2(q.x * 1.7, q.y * .42)) * .75 + fbm(vec2(q.x * 5., q.y * 1.3) + 5.) * .25; }
+  vec2 carve(vec2 w){ float e = .07, a = carved(w); return vec2(a - carved(w + vec2(e, 0.)), a - carved(w + vec2(0., e))) / e; }
+  vec3 dice(ivec3 p){ uvec3 v = uvec3(p) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v >> 8u) / 16777216.; }
+  // each crystal sits in a square of its own, and the squares double in size with distance, so the flashes are as far apart on the screen near and far
+  float crystals(vec2 w, vec3 vd, mat2 px, float s, float k){ vec2 q = w / s, id = floor(q); vec3 r = dice(ivec3(id, k));
+    vec2 o = px * ((fract(q) - .2 - .6 * r.xy) * s), t2 = fract(r.xy * 61.7); float turn = sin(dot(vd, vec3(t2, r.z) - .5) * 260. + r.z * 400.);
+    return exp(-dot(o, o) * 1.7) * smoothstep(.88, 1., turn) * (.1 + .5 * r.z + 5. * pow(fract(r.z * 37.3), 9.)); }
+  float glints(vec3 w, vec3 cam){ vec3 v = w - cam; float d = length(v); if (d > 45.) return 0.; mat2 J = mat2(dFdx(w.xz), dFdy(w.xz)); if (abs(determinant(J)) < 1e-9) return 0.; J = inverse(J);
+    float l = log2(max(d, 1.5) / 1.5), k = floor(l), f = l - k, s = .036 * exp2(k); v /= d; return (crystals(w.xz, v, J, s, k) * (1. - f) + crystals(w.xz, v, J, s * 2., k + 1.) * f) * smoothstep(45., 22., d); }` : '';
+// after the light has been added up: the crystals flash with whatever light falls on them, and the blowing snow catches it too
+const snowLit = (amt, blow = 1) => WINTER ? `{ float sn_ = ${amt}; vec3 li = reflectedLight.directDiffuse, sk = reflectedLight.indirectDiffuse; if (sn_ > .02) { outgoingLight += glints(vW, cameraPosition) * sn_ * (li * 11. + sk * 2.6);
+    ${blow ? 'float dd = length(vW - cameraPosition), rb = uWind > .02 && dd < 90. ? ribbon(vW.xz) * uWind * smoothstep(90., 40., dd) : 0.; outgoingLight += rb * (li * .5 + sk * .55 + vec3(.012, .018, .032));' : ''} } }
+  #include <opaque_fragment>` : '#include <opaque_fragment>';
+const snowU = { uWind, uBlow };
 const skyU = { tN, uSun: { value: SUN }, uTime: { value: 0 } };
 const sky = new THREE.Mesh(new THREE.SphereGeometry(12000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
   vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
@@ -181,9 +204,9 @@ const ctex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.S
 /* ---------- the hillside ---------- */
 const groundMat = new THREE.MeshStandardMaterial({ roughness: 1 });
 groundMat.onBeforeCompile = s => {
-  Object.assign(s.uniforms, { tN, tGrass: { value: T.grass }, tRock: { value: T.rock }, tGravel: { value: T.gravel } });
+  Object.assign(s.uniforms, { tN, tGrass: { value: T.grass }, tRock: { value: T.rock }, tGravel: { value: T.gravel } }, snowU);
   s.vertexShader = 'varying vec3 vW, vWN;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
-  s.fragmentShader = 'uniform sampler2D tGrass, tRock, tGravel; varying vec3 vW, vWN; float rkM; vec3 bW; float rl(vec2 u){ return dot(texture2D(tRock, u / 8.).rgb, vec3(.33)) + .6 * dot(texture2D(tRock, u / 31.).rgb, vec3(.33)); }\n' + NOISE_GL + GROUND_GL + '\n' + s.fragmentShader.replace('#include <map_fragment>', `
+  s.fragmentShader = 'uniform sampler2D tGrass, tRock, tGravel; varying vec3 vW, vWN; float rkM; vec3 bW; float snK; float rl(vec2 u){ return dot(texture2D(tRock, u / 8.).rgb, vec3(.33)) + .6 * dot(texture2D(tRock, u / 31.).rgb, vec3(.33)); }\n' + NOISE_GL + GROUND_GL + SNOW_GL + '\n' + s.fragmentShader.replace('#include <map_fragment>', `
     float slope = 1. - vWN.y, nM = fbm(vW.xz / 60.), nS = fbm(vW.xz / 9.), nF = fbm(vW.xz / 1.7), dist = length(vW - cameraPosition), far = smoothstep(150., 500., dist), up = smoothstep(170., 290., vW.y + (nM - .5) * 60.);
     vec3 grass = turf(vW.xz, tGrass, smoothstep(15., 60., dist)) * mix(.72, 1.15, smoothstep(10., 40., dist)); grass = mix(grass, turfTint(vW.xz) * (.75 + .6 * nS), far * .7);
     vec3 dirt = texture2D(tGravel, vW.xz / 3.).rgb * vec3(.62, .54, .44);
@@ -196,10 +219,11 @@ groundMat.onBeforeCompile = s => {
     c = mix(c, rock, smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04));
     c = mix(c, rock * vec3(1.05, 1.03, 1.), smoothstep(290., 460., vW.y + (nM - .5) * 200.) * .85);
     float sn = snowAt(vW.xz, vW.y) * ${WINTER ? 'smoothstep(.5, .33, slope + (nF - .5) * .12)' : 'smoothstep(.42, .26, slope)'}; c = mix(c, vec3(.8, .85, .95) * (.86 + .28 * nF), sn);
-    float rk = smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04); rkM = rk * (1. - sn) * smoothstep(90., 12., dist); bW = bw;
+    snK = sn; float rk = smoothstep(.17, .27, slope + (nS - .5) * .26 + (nF - .5) * .08 + up * .04); rkM = rk * (1. - sn) * smoothstep(90., 12., dist); bW = bw;
     diffuseColor.rgb *= c;`).replace('#include <normal_fragment_maps>', `if (rkM > .01) { // cracks and ledges in the rock, drawn with light
       float e = .03, a0 = rl(vW.zy), b0 = rl(vW.xy); vec3 gr = bW.x * vec3(0., rl(vW.zy + vec2(0., e)) - a0, rl(vW.zy + vec2(e, 0.)) - a0) + bW.z * vec3(rl(vW.xy + vec2(e, 0.)) - b0, rl(vW.xy + vec2(0., e)) - b0, 0.);
-      vec3 wn = inverseTransformDirection(normal, viewMatrix); normal = normalize((viewMatrix * vec4(normalize(wn - gr * 5. * rkM), 0.)).xyz); }`); };
+      vec3 wn = inverseTransformDirection(normal, viewMatrix); normal = normalize((viewMatrix * vec4(normalize(wn - gr * 5. * rkM), 0.)).xyz); }
+      ${WINTER ? `{ float dn = length(vW - cameraPosition), k = snK * smoothstep(70., 25., dn); if (k > .01) { vec2 g = carve(vW.xz) * k * .3; normal = normalize(normal + (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz); } }` : ''}`).replace('#include <opaque_fragment>', snowLit('snK')); };
 const axis = (lo, hi, step, min, max) => { const a = []; for (let v = lo; v <= hi + 1e-6; v += step) a.push(v); let st = step, v = lo; while (v > min) { st *= 1.045; v -= st; a.unshift(v); } st = step; v = a[a.length - 1]; while (v < max) { st *= 1.045; v += st; a.push(v); } return a; };
 { const xs = axis(FX[0], FX[1], STEP, -7500, 7500), zs = axis(FZ[0], FZ[1], STEP, -1900, 7500), NX = xs.length, NZ = zs.length, pos = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3); let k = 0;
   for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k += 3) { pos[k] = xs[i]; pos[k + 1] = H(xs[i], zs[j]); pos[k + 2] = zs[j]; }
@@ -268,9 +292,9 @@ const strip = i => sstep(0.36, 0.56, vnoise(R.S[i] * 0.06, 2.5) * 0.65 + vnoise(
   { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.abs(uv[i * 2]) > 2.6) N.setXYZ(i, 0, 1, 0); }                  // the turf at the sides is lit like the hill it runs into
   const m = new THREE.MeshStandardMaterial({ roughness: 1 });
   m.onBeforeCompile = s => {
-    Object.assign(s.uniforms, { tN, tG: { value: T.gravel }, tGrass: { value: T.grass }, uSunW: { value: SUN }, uAmt: sunAmt });
+    Object.assign(s.uniforms, { tN, tG: { value: T.gravel }, tGrass: { value: T.grass }, uSunW: { value: SUN }, uAmt: sunAmt }, snowU);
     s.vertexShader = (WINTER ? 'attribute vec3 aAx; varying vec3 vAx;\n' : '') + 'attribute float aMid; varying vec2 vR; varying float vMid; varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + (WINTER ? ' vAx = aAx;' : '') + ' vR = uv; vMid = aMid; vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
-    s.fragmentShader = 'uniform sampler2D tG, tGrass; uniform vec3 uSunW; uniform float uAmt; varying vec2 vR; varying float vMid; varying vec3 vW; vec2 gN; float gWet, gPud;\n' + NOISE_GL + GROUND_GL + '\nfloat lum(vec3 c){ return dot(c, vec3(.35, .45, .2)); }\n' + (WINTER ? `varying vec3 vAx; vec2 gBoot = vec2(0.);
+    s.fragmentShader = 'uniform sampler2D tG, tGrass; uniform vec3 uSunW; uniform float uAmt; varying vec2 vR; varying float vMid; varying vec3 vW; vec2 gN; float gWet, gPud, snK = 1.;\n' + NOISE_GL + GROUND_GL + SNOW_GL + '\nfloat lum(vec3 c){ return dot(c, vec3(.35, .45, .2)); }\n' + (WINTER ? `varying vec3 vAx; vec2 gBoot = vec2(0.);
       float boots(vec2 p){ float sd0 = sign(p.x), ph = sd0 * 1.9, st = .68, id = floor((p.y + ph) / st), sd = mod(id, 2.) * 2. - 1., on = smoothstep(.47, .53, fbm(vec2(p.y * .045 + sd0 * 7., 3.)));
         vec2 o = vec2(p.x - sd0 * 1.95 - .32 * sin(p.y * .09 + ph) - sd * .12 - (h21(vec2(id, 3. + sd0)) - .5) * .09, mod(p.y + ph, st) - st * .5 - (h21(vec2(id, 7. + sd0)) - .5) * .1); o.y *= sd0; o.x -= o.y * sd * .16;
         float ball = smoothstep(1.12, .8, length((o - vec2(0., .05)) / vec2(.054 - .012 * smoothstep(.02, -.06, o.y), .108))), heel = smoothstep(1.15, .8, length((o + vec2(0., .108)) / vec2(.041, .058))); return max(ball, heel) * on * (.75 + .25 * h21(vec2(id, 5.))); }
@@ -298,12 +322,12 @@ const strip = i => sstep(0.36, 0.56, vnoise(R.S[i] * 0.06, 2.5) * 0.65 + vnoise(
         vec3 sw2 = vec3(.8, .85, .95) * (.8 + .3 * n2) * (1. - .3 * press); c = mix(sw2, c * .55, clamp(grit * .75, 0., .8));
         // boot prints: a ball and a heel pressed into the snow, left and right, toes a little out; lines of them wander along the edges and peter out
         float near = smoothstep(15., 7., dist), pr = 0.; if (near > 0. && a > .9) { float o = .012; pr = boots(p) * near; gBoot = vec2(boots(p + vec2(o, 0.)) * near - pr, boots(p + vec2(0., o)) * near - pr) / o; }
-        c *= 1. - .2 * pr; c = mix(c, c * vec3(.62, .6, .6), smoothstep(.5, .72, fbm(p * vec2(1.1, .55) + 60.)) * smoothstep(2.6, 1.2, a) * .7); gN *= .5; gWet = press * .55; gPud = 0.; }` : 'c = mix(c, vec3(.018, .016, .014), gPud * .85);'}
+        c *= 1. - .2 * pr; c = mix(c, c * vec3(.62, .6, .6), smoothstep(.5, .72, fbm(p * vec2(1.1, .55) + 60.)) * smoothstep(2.6, 1.2, a) * .7); gN *= .5; gWet = press * .55; gPud = 0.; snK = clamp(1. - press * .75 - grit, .08, 1.); gN += carve(q) * .22 * snK * smoothstep(40., 12., dist); }` : 'c = mix(c, vec3(.018, .016, .014), gPud * .85);'}
       diffuseColor.rgb *= c;`)
       .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.96, .55, gWet), .04, gPud);')
       .replace('#include <normal_fragment_maps>', `vec3 wN = inverseTransformDirection(normal, viewMatrix); ${WINTER ? 'wN += (vAx * gBoot.x + vec3(vAx.z, 0., -vAx.x) * gBoot.y) * .035;' : ''} wN = normalize(mix(wN + vec3(gN.x, 0., gN.y), vec3(0., 1., 0.), gPud)); normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);`)
       .replace('#include <emissivemap_fragment>', `{ vec3 vd = normalize(vW - cameraPosition), rd = reflect(vd, vec3(0., 1., 0.)); float fr = .04 + .96 * pow(1. - max(-vd.y, 0.), 5.);
-        totalEmissiveRadiance += gPud * fr * skyCol(rd, uSunW) * .85; }`); };
+        totalEmissiveRadiance += gPud * fr * skyCol(rd, uSunW) * .85; }`).replace('#include <opaque_fragment>', snowLit('mix(.35, 1., snK)')); };
   const road = new THREE.Mesh(g, m); road.receiveShadow = true; scene.add(road);
 }
 
@@ -507,7 +531,32 @@ const grass = WINTER ? { step() {} } : (() => {
   return { step(cam, ahead, above) { U.uC.value.copy(cam).addScaledVector(ahead, 0); for (const m of meshes) m.visible = !above; for (const p of parts) p.visible = !above && p.userData.c.distanceToSquared(cam) < 3600; } };
 })();
 
-const village = WINTER ? (await import('./alpine-village.js?v=2')).buildVillage({ THREE, scene, camera, renderer, R, frameAt, H, VIL, LAMPS, T, loader, canvas2d, ctex, vnoise, fbm, sstep, mix, hash, tN, NOISE_GL, GROUND_GL, time: skyU.uTime, WALLON, RAILS, STEADS }) : null;
+const village = WINTER ? (await import('./alpine-village.js?v=3')).buildVillage({ THREE, scene, camera, renderer, R, frameAt, H, VIL, LAMPS, T, loader, canvas2d, ctex, vnoise, fbm, sstep, mix, hash, tN, NOISE_GL, GROUND_GL, time: skyU.uTime, WALLON, RAILS, STEADS, SNOW_GL, snowU, snowLit }) : null;
+
+/* ---------- spindrift: loose grains skipping downwind, close to the ground, bunched into the same ribbons the ground shows ---------- */
+const drift = WINTER ? (() => {
+  const n = 9000, W = 30, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(n * 4), home = new Float32Array(n * 3), wx = 0.916, wz = 0.401;
+  for (let i = 0; i < n; i++) { home[i * 3] = Math.random() * W; home[i * 3 + 1] = Math.random() * W; home[i * 3 + 2] = 0.9 + Math.random() * 0.5; a[i * 4 + 3] = Math.random(); }
+  const at = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', at); g.instanceCount = n;
+  const lp = village.pool.map(() => new THREE.Vector4()), U = { tN, ...snowU, uT: skyU.uTime, uV: { value: new V3() }, uMid: { value: new THREE.Vector2() }, uL: { value: lp } };
+  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
+    vertexShader: `attribute vec4 aP; uniform float uT; uniform vec3 uV; uniform vec2 uMid; uniform vec4 uL[${lp.length}]; varying vec2 vQ; varying vec3 vC; varying float vA; ${NOISE_GL}${SNOW_GL.split('  // each crystal')[0]}
+      void main(){ vQ = position.xy * 2.; float r = aP.w, r2 = fract(r * 91.7), low = -log(1. - .95 * r2), thick = ribbon(aP.xz);
+        vec3 w = aP.xyz; w.y += .015 + low * .085 * (.35 + abs(sin(uT * (4. + 5. * r) + r * 60.))) * (.5 + .7 * uWind);
+        float d = distance(w, cameraPosition); vec2 e = abs(aP.xz - uMid) / ${(W / 2).toFixed(1)}; vA = step(fract(r * 13.3), thick * uWind * 1.3) * smoothstep(1., .75, max(e.x, e.y)) * smoothstep(.7, 1.8, d) * (.5 + .5 * fract(r * 37.));
+        if (vA <= .001) { gl_Position = vec4(2., 2., 2., 1.); return; }
+        vC = vec3(.46, .56, .82); for (int i = 0; i < ${lp.length}; i++) { vec3 l = uL[i].xyz - w; float q = dot(l, l); vC += vec3(1., .53, .2) * uL[i].w * .3 / (q + 1.5) * smoothstep(576., 0., q); }
+        vec4 A = viewMatrix * vec4(w, 1.); vec3 vel = (viewMatrix * vec4(vec3(WAY.x, 0., WAY.y) * (3. + 5. * uWind) - uV, 0.)).xyz * .024; float sz = max(.0022 + .003 * r2, -A.z * .0007), len = length(vel.xy); vec2 dir = len > 1e-4 ? vel.xy / len : vec2(1., 0.);
+        vA *= mix(1., .5, smoothstep(sz, sz * 20., len)); A.xy += dir * position.x * (len + sz * 2.) + vec2(-dir.y, dir.x) * position.y * sz * 2.2; gl_Position = projectionMatrix * A; }`,
+    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC, smoothstep(1., .15, dot(vQ, vQ)) * vA); }` }));
+  m.frustumCulled = false; m.renderOrder = 4; scene.add(m); const fwd = new V3();
+  return { step(dt, cam, speed) {
+    // sheltered down in the village and the woods, blowing hard over the top, and always in gusts
+    const t = skyU.uTime.value, gust = 0.62 + 0.38 * Math.sin(t * 0.43 + 1.3 * Math.sin(t * 0.17)), k = mix(0.16, 1, sstep(25, 215, cam.position.y)) * gust; uWind.value += (k - uWind.value) * Math.min(1, dt * 1.2); const v = 3 + 5 * uWind.value; uBlow.value += v * dt;
+    cam.getWorldDirection(fwd); U.uV.value.copy(fwd).multiplyScalar(speed); const l = Math.hypot(fwd.x, fwd.z) || 1, mx = cam.position.x + fwd.x / l * 11, mz = cam.position.z + fwd.z / l * 11, x0 = mx - W / 2, z0 = mz - W / 2; U.uMid.value.set(mx, mz);
+    for (let i = 0, j = 0, h = 0; i < n; i++, j += 4, h += 3) { const go = uBlow.value * home[h + 2]; let x = (home[h] + go * wx - x0) % W, z = (home[h + 1] + go * wz - z0) % W; if (x < 0) x += W; if (z < 0) z += W; x += x0; z += z0; a[j] = x; a[j + 2] = z; a[j + 1] = H(x, z) + 0.3 * sstep(4.4, 3.2, roadD(x, z)); }
+    at.needsUpdate = true; village.pool.forEach((p, i) => lp[i].set(p.position.x, p.position.y, p.position.z, p.intensity)); } };
+})() : null;
 
 /* ---------- the film look: haze and rays, glow, and the lens ---------- */
 const composer = new EffectComposer(renderer);
@@ -607,7 +656,7 @@ composer.addPass(new OutputPass());
 const look = new V3(), sunScr = new V3(), SL = new THREE.Matrix4().lookAt(SUN, new V3(), new V3(0, 1, 0)), SLi = SL.clone().invert(), tgt = new V3(); let expo = null;
 function step(dt, lap = 0, speed = 0, above = false) {
   skyU.uTime.value += dt; camera.updateMatrixWorld(); camera.getWorldDirection(look); const y = camera.position.y - 1.5, lit = above ? 1 : sstep(SHADE_Y - 14, SHADE_Y + 16, y);
-  if (village) village.step(dt, camera, speed); const want = WINTER ? 1.25 : above ? 1.5 : mix(1.4, 0.9, lit); expo = expo === null ? want : expo + (want - expo) * Math.min(1, dt * 1.5); renderer.toneMappingExposure = expo;               // the eye opens up in the shade of the valley
+  if (village) { village.step(dt, camera, speed); drift.step(dt, camera, speed); } const want = WINTER ? 1.25 : above ? 1.5 : mix(1.4, 0.9, lit); expo = expo === null ? want : expo + (want - expo) * Math.min(1, dt * 1.5); renderer.toneMappingExposure = expo;               // the eye opens up in the shade of the valley
   // the shadow map follows along, moved in whole texels so the shadows don't shimmer
   tgt.copy(camera.position).addScaledVector(look, above ? 700 : 45).applyMatrix4(SLi); const tx = 180 / 2048; tgt.x = Math.round(tgt.x / tx) * tx; tgt.y = Math.round(tgt.y / tx) * tx; tgt.applyMatrix4(SL);
   sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(SUN, 350); sun.target.updateMatrixWorld();
@@ -624,5 +673,5 @@ const render = () => { renderer.setRenderTarget(film); renderer.render(scene, ca
 const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); renderer.getDrawingBufferSize(size2); film.setSize(size2.x, size2.y); half.setSize(size2.x >> 1, size2.y >> 1); lens.uniforms.uRes.value.set(innerWidth, innerHeight); };
 // the track for the game to ride: a point every 4 m
 const road = []; for (let i = 0; i < R.n; i += 4) road.push([R.X[i], R.Y[i] + 0.06, R.Z[i]]);
-return { road, fire: village && village.fire, LEN: R.LEN, view: R.view, hair: R.hair, air: atmos.uniforms, R, ALT, BENDS, H, lens, step, render, resize };
+return { road, wind: uWind, fire: village && village.fire, LEN: R.LEN, view: R.view, hair: R.hair, air: atmos.uniforms, R, ALT, BENDS, H, lens, step, render, resize };
 }
````

### `alpine-village.js` (verbatim diff at `e318134`)

````diff
diff --git a/alpine-village.js b/alpine-village.js
index 419eca2..4f62a16 100644
--- a/alpine-village.js
+++ b/alpine-village.js
@@ -1,7 +1,7 @@
 // The village on the winter evening of the Alpine Pass: timber chalets close on both sides of a snowy street, a stream in a stone channel with a
 // red bridge over it, hanging signs, balconies, icicles, smoking chimneys, and lamps. Everything is built here from boards, beams and
 // lumps of snow; the only pictures used are a photograph of old timber and one of rock. alpine-world.js calls buildVillage() once.
-export function buildVillage({ THREE, scene, camera, renderer, R, frameAt, H, VIL, LAMPS, T, loader, canvas2d, ctex, vnoise, fbm, sstep, mix, hash, tN, NOISE_GL, GROUND_GL, time, WALLON, RAILS, STEADS }) {
+export function buildVillage({ THREE, scene, camera, renderer, R, frameAt, H, VIL, LAMPS, T, loader, canvas2d, ctex, vnoise, fbm, sstep, mix, hash, tN, NOISE_GL, GROUND_GL, time, WALLON, RAILS, STEADS, SNOW_GL, snowU, snowLit }) {
 const V3 = THREE.Vector3, M4 = THREE.Matrix4;
 let seed = 4021; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, pick = a => a[rnd() * a.length | 0], rr = (a, b) => a + rnd() * (b - a);
 
@@ -39,9 +39,9 @@ const MAT = {
   snow: new THREE.MeshStandardMaterial({ color: 0xdfe6f4, roughness: 0.92 })
 };
 MAT.stone.color.setRGB(1.15, 1.1, 1.03);
-MAT.snow.onBeforeCompile = s => { s.uniforms.tN = tN; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
-  s.fragmentShader = 'varying vec3 vW;\n' + NOISE_GL + '\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', `{ vec2 q = vW.xz * 2.2 + vW.y * 1.3; float e = .09, a = fbm(q), k = smoothstep(30., 6., length(vW - cameraPosition)); vec3 wn = inverseTransformDirection(normal, viewMatrix); wn = normalize(wn + vec3(a - fbm(q + vec2(e, 0.)), 0., a - fbm(q + vec2(0., e))) * 2.6 * k); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`)
-    .replace('#include <emissivemap_fragment>', `{ vec2 g = mod(floor(vW.xz * 130. + vW.y * 70.), 911.), g3 = fract(g * vec2(.1031, .1030)); float g4 = dot(g3.xyx, g3.yxy + 33.33); float h = fract((g3.x + g4 + g3.y + g4) * (g3.x + g4) * 7.13); vec3 vd = normalize(vW - cameraPosition); totalEmissiveRadiance += vec3(.5, .65, 1.) * step(.9965, h) * step(.55, fract(h * 911. + dot(vd, vec3(31., 17., 23.)))) * .35 * smoothstep(14., 3., length(vW - cameraPosition)); }`); };
+MAT.snow.onBeforeCompile = s => { s.uniforms.tN = tN; Object.assign(s.uniforms, snowU); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
+  s.fragmentShader = 'varying vec3 vW;\n' + NOISE_GL + SNOW_GL + '\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', `{ vec2 q = vW.xz * 2.2 + vW.y * 1.3; float e = .09, a = fbm(q), k = smoothstep(30., 6., length(vW - cameraPosition)); vec3 wn = inverseTransformDirection(normal, viewMatrix); wn = normalize(wn + vec3(a - fbm(q + vec2(e, 0.)), 0., a - fbm(q + vec2(0., e))) * 2.6 * k); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`)
+    .replace('#include <opaque_fragment>', snowLit('1.', 0)); };
 
 /* ---------- the builder: pushes boxes, lumps of snow and the like into one mesh for each material ---------- */
 const parts = {}, part = m => parts[m] ||= { P: [], N: [], U: [], I: [] };
@@ -227,13 +227,13 @@ const BB = `vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])
   const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: time, tN }, vertexShader: `attribute vec4 aP; uniform float uT; varying vec2 vQ; varying float vT, vS; void main(){ ${BB} float k = step(.8, fract(aP.w * 7.3)), t = fract(aP.w * 3.7 + uT * mix(1.1 + fract(aP.w * 13.) * .5, .55, k)); vT = t; vS = k; vQ = position.xy * 2.; float w = mix(.3 * (1. - t * .75), .022, k), h = mix(.5 * (1. - t * .5), .03, k); vec3 p = aP.xyz + vec3(sin(uT * 5. + aP.w * 40.) * .07 * t, t * mix(.75, 2.4, k), cos(uT * 4. + aP.w * 60.) * .07 * t) + k * vec3(sin(aP.w * 90.), 0., cos(aP.w * 70.)) * t * .6; p += rt * position.x * w + vec3(0., 1., 0.) * position.y * h; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
     fragmentShader: `varying vec2 vQ; varying float vT, vS; uniform float uT; uniform sampler2D tN; void main(){ float n = texture2D(tN, vec2(vQ.x * .02, vQ.y * .03 - uT * .05)).r, r = length(vQ * vec2(1. + .5 * max(vQ.y, 0.), 1.)) + (n - .5) * .9 * (1. - vS), a = smoothstep(1., .1, r) * (1. - vT) * smoothstep(0., .1, vT); gl_FragColor = vec4(mix(vec3(2.6, 1.15, .28), vec3(1.7, .34, .05), vT) * a * mix(.75, 3., vS), 1.); }` }), me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); }
 const flakes = (() => { const n = 20000, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const U = { uT: time, uC: { value: new V3() }, uV: { value: new V3() } };
-  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `attribute vec4 aR; uniform float uT; uniform vec3 uC, uV; varying vec2 vQ; varying float vA; void main(){ ${BB} vec3 B = vec3(40., 18., 40.); float near = aR.w; vec3 o = aR.xyz * B; o += vec3(.8 + sin(uT * .9 + aR.x * 40.) * .25, -(1.1 + aR.w * .9), .35 + cos(uT * .8 + aR.z * 40.) * .25) * uT; vec3 w = uC + mod(o - uC, B) - B * .5 + vec3(0., 4., 0.); float d = distance(w, cameraPosition), sz = (.022 + .05 * aR.w * aR.w * aR.w); vA = smoothstep(22., 12., d) * smoothstep(.5, 1.6, d); vQ = position.xy * 2.;
+  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `attribute vec4 aR; uniform float uT; uniform vec3 uC, uV; varying vec2 vQ; varying float vA; void main(){ ${BB} vec3 B = vec3(40., 18., 40.); float near = aR.w; vec3 o = aR.xyz * B; o += vec3(.8, -(1.1 + aR.w * .9), .35) * uT + vec3(sin(uT * .9 + aR.x * 40.), 0., cos(uT * .8 + aR.z * 40.)) * .28; vec3 w = uC + mod(o - uC, B) - B * .5 + vec3(0., 4., 0.); float d = distance(w, cameraPosition), sz = (.022 + .05 * aR.w * aR.w * aR.w); vA = smoothstep(22., 12., d) * smoothstep(.5, 1.6, d); vQ = position.xy * 2.;
       vec3 vel = vec3(.8, -1.5, .35) - uV; vec3 st = vel * .012; w += (rt * position.x + up * position.y) * sz + st * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float a = smoothstep(1., .2, length(vQ)) * vA; gl_FragColor = vec4(vec3(.62, .72, .95), a); }` }); const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; scene.add(me); return U; })();
 
 /* ---------- the lamps: the sixteen that matter most from here are real lights ----------
    Each fades in from nothing as it becomes one of the nearest, so none ever pops on. */
 const POOL = 16, pool = [...Array(POOL)].map(() => { const l = new THREE.PointLight(new THREE.Color(1, 0.53, 0.2), 0, 24, 2); scene.add(l); return l; }), dir = new V3(), last = new V3(1e9, 0, 0);
-return { lamps: LAMPS, fire: fires[0], step(dt, cam, speed) { flakes.uC.value.copy(cam.position); cam.getWorldDirection(dir); flakes.uV.value.copy(dir).multiplyScalar(speed);
+return { pool, lamps: LAMPS, fire: fires[0], step(dt, cam, speed) { flakes.uC.value.copy(cam.position); cam.getWorldDirection(dir); flakes.uV.value.copy(dir).multiplyScalar(speed);
   const L = []; for (const l of LAMPS) { const dx = l[0] - cam.position.x, dy = l[1] - cam.position.y, dz = l[2] - cam.position.z, ahead = dx * dir.x + dz * dir.z, d = Math.hypot(dx, dy, dz); if (d > 120 || ahead < -14) continue; L.push([l[3] / (d * d + 60) * (ahead < 0 ? 1 + ahead / 14 : 1), l]); } L.sort((a, b) => b[0] - a[0]); const edge = L[POOL] ? L[POOL][0] : 0;
   for (let i = 0; i < POOL; i++) { const p = pool[i], q = L[i]; if (!q) { p.intensity = 0; continue; } p.position.set(q[1][0], q[1][1], q[1][2]); p.intensity = q[1][3] * 0.56 * Math.min(1, (q[0] - edge) / (q[0] * 0.35 + 1e-6)) * (0.97 + 0.03 * Math.sin(time.value * 9 + q[1][0])); } } };
 }
````

### `stepSnow` end state (verbatim, from `git show 8184ab9 -- index.html`)

````js
// On the winter evening: packed snow creaking under the tyres, and the fire outside the hut as you pass
let packed = null;
function stepSnow(dt, ac, t) {
  if (!packed) { packed = { g: ac.createGain(), fire: ac.createGain(), pan: ac.createStereoPanner() }; packed.g.gain.value = packed.fire.gain.value = 0; packed.g.connect(audio.amb); packed.fire.connect(packed.pan).connect(audio.amb); }
  packed.snow ||= snowBed(packed.g); packed.g.gain.setTargetAtTime(Math.min(1, st.v / 9), t, 0.3);
  const f = passW.fire, e = camera.matrixWorld.elements, dx = f[0] - camera.position.x, dz = f[2] - camera.position.z, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / 45) ** 2;
  packed.fire.gain.setTargetAtTime(near * 1.1, t, 0.3); if (near <= 0) return;
  packed.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, (e[0] * dx + e[2] * dz) / (d || 1))), t, 0.2);
  packed.glow ||= fireBed(packed.fire);
}
// Snow under the tyres, and a wood fire: each one unbroken soft sound. They used to be many small bursts a second, and however soft each was,
// bursts that come faster as you ride faster sound like spokes ticking round. Nothing here starts, stops or repeats in time with the wheels.
function softBed(freq, gain, out) {
  const ac = audio.ac, s = ac.createBufferSource(), low = ac.createBiquadFilter(), top = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = audio.buf; s.loop = true; low.type = 'highpass'; low.frequency.value = freq * 0.45; low.Q.value = 0.5; top.type = 'lowpass'; top.frequency.value = freq; top.Q.value = 0.5; g.gain.value = gain;
  s.connect(low).connect(top).connect(g).connect(out); s.start(0, Math.random() * 16); return g;
}
const snowBed = out => softBed(720, 0.03, out), fireBed = out => softBed(420, 0.02, out);
````

## How this changes plan 20 (`docs/upstream/2026-12-21/20-alpine-winter.md`)

- **Upstream reference:** read `alpine-world.js` and `alpine-village.js` at `e318134` (the newest), not `9bece6c`. The diffs above are exactly what changed between them for this feature (`git diff 9bece6c e318134 -- alpine-world.js alpine-village.js` also contains any other world fixes made in between; take all of them).
- **`src/scene/alpine.ts`** (plan 19/20 target): add `SNOW_GL` (winter only), `snowLit(amt, blow)`, `snowU = { uWind, uBlow }`; merge `snowU` into the ground and track uniforms; append `SNOW_GL` to their fragment headers; ground: `snK = sn` and the carve normal in `normal_fragment_maps`, `snowLit('snK')` at `opaque_fragment`; track: `snK = clamp(1. - press * .75 - grit, .08, 1.)`, `gN += carve(q) * .22 * snK * …`, `snowLit('mix(.35, 1., snK)')`. Return `wind: uWind`.
- **`src/scene/alpine-village.ts`** (plan 20 target): `buildVillage` takes `SNOW_GL, snowU, snowLit`; the snow material uses them and drops its old emissive sparkle; the flake sway fix; return `pool` (the 16 `PointLight`s) so `drift` can light the grains.
- **`drift`:** in `alpine.ts`, winter only, after the village; stepped from the world's `step` next to `village.step`. Uses `H(x, z)` and `roadD(x, z)` from the world.
- **Randomness:** upstream uses `Math.random` for the grains' homes; use a seeded random (a local LCG as in plan 33), so `?still` shots and pixel checks stay stable.
- **Reduced motion:** as plan 33, hold `uWind` at 0 under `prefers-reduced-motion` (no ribbons, no spindrift).
- **Plan 20 decision 7 (sounds) is superseded** by plan 30: winter snow and the hut fire use `snowBed`/`fireBed` (one soft noise each, no per-frame bursts), the fire's gain `near * 1.1` with `near = max(0, 1 - d / 45)²`, the snow's gain `min(1, v / 9)` with time constant 0.3.

## Target files

Only plan 20's targets (`src/scene/alpine.ts`, `src/scene/alpine-village.ts`, `src/audio/…` for `stepSnow`). Nothing on main changes until plan 20 is built.

## Tests

Plan 20's tests, plus:
- E2E on `/?course=alpine-winter`: no shader compile errors (console), first frame within plan 19/20's budget on the SwiftShader gate (the spindrift adds 9 000 instances updated on the CPU each frame: measure `frameMs`).
- Unit: if plan 20 pulls the lamp-pool ranking into `src/core/` (its decision 6), nothing new here; the drift has no pure logic worth extracting.

## DESIGN.md

No impact (3D scene).

## Risks

- **CPU per frame:** 9 000 grains repositioned in JS every frame (upstream does the same). If `frameMs` grows too much, skip hidden grains first (plan 33's `valley-snow.js` already skips grains the wind is too light to show; port that skip here too).
- **Point-light cost:** the spindrift loops over all 16 lamps per grain in the vertex shader.
- **Depends on 19 and 20**, both L/M and not scheduled.

## Acceptance

With plan 20: `npm run verify` passes.
