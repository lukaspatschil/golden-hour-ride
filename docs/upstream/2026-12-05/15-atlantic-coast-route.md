# 15 Atlantic Coast route

Recommendation: **maybe**. Effort: **L** (about 600 lines of scene code across six new modules, plus a new course).

## Goal

A new course, "Atlantic Coast". It is a 4 km clifftop loop round a headland at dusk with a storm coming in. The sea is on your left, a long way down. The user gets:

- a wet road that mirrors the sky, the land and the lighthouses, with rain rings in the puddles (Night Shift's surface, upstream c586474);
- a mirror sea with swell, surf in sets, foam and spray on the rocks;
- a storm sky: three cloud decks, rain shafts at sea, a moon, stars and Orion in the gaps;
- lightning that drains the colour for an instant, then thunder;
- two lighthouses with turning beams, ships' lights far out;
- fine slanted rain, and drops that hit the lens and run down;
- a bike light on the handlebars, white posts along the drop;
- you ride the middle of the road;
- a recorded sea (`sea.mp3`), road noise at 40 %, rain nearly silent;
- its own name in the ride log, and a place in the course menu just under the Alps.

Upstream opens it with `?theme=coast`. Here it is a course: `?course=coast`.

## Upstream commits

- `1fccf1a` Atlantic Coast, a first rough pass (?theme=coast): a clifftop loop round a headland with the sea on the left, rock cliffs, turquoise shallows and surf. Unfinished
- `f5e808d` Atlantic Coast becomes a storm at dusk: dark torn cloud with one band of last light on the sea, rain on a wet road, heavier surf, two lighthouses turning offshore, ships' lights, lightning and thunder, the bike's own light and posts along the drop
- `c586474` Atlantic Coast: the road takes Night Shift's wet surface. Standing water that holds the sky and the land, soft rings where the rain lands, a mirror that tilts with the hill. The old bright rain rings are gone here; slimmer lighthouse beams
- `e25fe4e` Atlantic Coast: finer, fainter rain driven in at a slant, and drops that strike the lens, bead and run down the glass
- `9189d3f` Atlantic Coast: the sea softens with distance. Ripples, foam detail and shine melt away far out, so the water reads as a sheen and not a pattern
- `9f67ee5` Atlantic Coast: the rain knocked back again, half as visible and shorter
- `380d116` Atlantic Coast: long swells back on the far sea, catching the last light, with no blotchy white horses far out; the bike's light comes from the handlebars and falls in your own lane (Night Shift too)
- `1645c42` Atlantic Coast: you ride the middle of the road
- `0fcc3df` Atlantic Coast: a moon on the dark side of the sky, coming and going behind the cloud, and in the wet road
- `15b63a0` Atlantic Coast: the road holds up at speed. Puddles keep to the edges and the dips, leaving wet tarmac down the crown; no speckle from the bright sky on damp tarmac; lighter speed streaks
- `d29a9b9` Atlantic Coast: no more bands across the damp road. The reflection's blur takes each pixel's samples at slightly different heights, so it cannot step
- `c03d354` Atlantic Coast: the sea is a true mirror of the sky, moon, cliffs and lights, broken by the swell into a path of light; clouds lit from below by the last sun; rain curtains hanging out at sea
- `df9992a` Atlantic Coast: the rain out at sea falls in separate leaning shafts, combed into streaks, dark against the last light
- `8daeb85` Atlantic Coast: the rain shafts keep low to the horizon; no dark wedges high in the sky
- `0673f58` Atlantic Coast: swell in long lines from the sunset, bending to the shore; surf that comes in sets and surges up the coves; spray thrown up where it hits the cliffs
- `b36e57b` Atlantic Coast: road noise down to 40 per cent, so the rain and the sea come through
- `358c418` Atlantic Coast: the sound of the sea, low and on your left, rising and falling with the sets; the rain much quieter
- `f741e07` Atlantic Coast: rain sound nearly off; the sea kept deep and quieter, so its noise is not heard as rain
- `298160f` Atlantic Coast: a recorded sea (surf on rocks, heard from the clifftop) is the route's main sound; the made-up sea noise is gone, and the rain is nearly silent
- `bfef99c` Atlantic Coast: three decks of cloud, each on its own wind. The high sheet drifts, broken cloud crosses under it faster, and dark scud races beneath both
- `0708cbe` Atlantic Coast: lightning drains the colour for an instant, so the grass no longer flashes bright green
- `31984c6` Atlantic Coast sits just under the Alps in the course menu; it and Night Shift each get a new-course card and their own name in the ride log and streaming strip
- `a0a6e0d` Atlantic Coast: stars where the cloud is thin, and Orion climbing out of the east with his belt
- `549bd27` Atlantic Coast: the stars hold still (barely a twinkle, and cloud only dims them gently) and are a third fainter
- `5c03262` Atlantic Coast: cloud crossing the stars puts them out, and they come back when it has passed; a hook for checking where Orion is drawn
- `1efcd16` Atlantic Coast: no stars in the wet road or in the sea; they show in the sky only
- `844d6b8` Atlantic Coast: the far sea takes the colour of the sky above it, so the horizon is a soft line and no longer a dark band

Shared groundwork from Night Shift (we do **not** take Night Shift itself):

- `3394026` Night Shift, an experiment (`port.html`): the wet-ground mirror, lens water and lightning were first written there. The final coast versions in `index.html` supersede it. Nothing to take from `port.html`.
- `a8c6edd` Night Shift joins the ride as a route: added the `PORT` gates and `uStorm`/`uBleach`/`uWide` lens uniforms. Only `uStorm` and `uBleach` matter to the coast.

Commit `380d116` also moved Night Shift's bike light to the bars; we only take the coast's `head` spotlight (quoted below).

## Upstream code (verbatim, 4ca39d8)

Extract any range with `git show 4ca39d8:index.html | sed -n 'a,bp'`.

### Binary asset

- `4ca39d8:assets/sound/sea.mp3`, 264926 bytes. Fetch: `mkdir -p public/sound && git show 4ca39d8:assets/sound/sea.mp3 > public/sound/sea.mp3`.
  Plan 12 (world sounds) says not to copy it. If this plan is adopted, copy it here instead.

### The headland: road radius, height, lighthouse rocks

`upstream 4ca39d8:index.html L500–503`

```js
// ?theme=coast: a clifftop road round a headland in the far south-west: the Atlantic a long way down on your left, coves, stacks and surf
const COAST = new URLSearchParams(location.search).get('theme') === 'coast' && new URLSearchParams(location.search).get('course') !== 'leckhampton';
const coastR = a => 640 + 95 * Math.sin(3 * a + 0.6) + 70 * Math.sin(5 * a + 2.1) + 34 * Math.sin(9 * a + 1), coastY = a => 76 + 24 * Math.sin(2 * a + 1) + 5 * Math.sin(4 * a + 0.5) + 3 * Math.sin(7 * a);
const LIGHTS = [0.55, 3.6].map(a => ({ x: Math.cos(a) * (coastR(a) + 300), z: Math.sin(a) * (coastR(a) + 300) }));      // two lighthouses, each on its own rock off the headlands
```

Road control points (60 of them, then the usual closed centripetal Catmull-Rom, `arcLengthDivisions = max(4000, n*12)`):

`upstream 4ca39d8:index.html L710–710`

```js
else if (COAST) for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; ctrl.push(new V3(Math.cos(a) * coastR(a), coastY(a), Math.sin(a) * coastR(a))); }      // ridden with the sea on your left
```

`upstream 4ca39d8:index.html L723–725`

```js
const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
curve.arcLengthDivisions = Math.max(4000, ctrl.length * 12);
const LEN = curve.getLength();
```

Ground height. `fbm`, `ridged`, `smooth` are the same as ours in `src/scene/util.ts`.

`upstream 4ca39d8:index.html L795–808`

```js
  if (COAST) {                                              // a headland: downland on top, the road along its rim, then the cliff and the sea
    const r = Math.hypot(x, z) || 1, a = Math.atan2(z, x), yr = coastY(a), dr = r - coastR(a), n1 = fbm(x / 420 + 40, z / 420, 4), rg = ridged(x / 90 + 7, z / 90 + 3, 3), fine = fbm(x / 24, z / 24, 3);
    const edge = 11 + 70 * Math.max(0, fbm(Math.cos(a) * 1.9 + 5, Math.sin(a) * 1.9 + 9, 3) - 0.38) / 0.35;                 // how much turf lies between the road and the drop: none in the coves, a broad nose on the headlands
    const dc = dr - edge + (rg - 0.35) * 46 + (fine - 0.5) * 16;                                                             // metres past the cliff edge, made ragged
    const top = yr + (dr < 0 ? smooth(8, 340, -dr) * (22 + n1 * 120) : -smooth(5, 60, dr) * 0.32 * Math.min(dr, 110)) + (fbm(x / 70, z / 70, 3) - 0.5) * 9 * smooth(6, 40, Math.abs(dr));
    if (dc <= 0) return top;
    const fall = 18 + 26 * fine + Math.max(0, top) * 0.2, t = Math.min(1, dc / fall);
    const h = top - (top + 5) * (t * t * (3 - 2 * t)) + (rg - 0.4) * 11 * Math.sin(t * Math.PI) - Math.max(0, dc - fall) * 0.07;
    const stack = (ridged(x / 55 + 31, z / 55 + 17, 3) - 0.56) * 250 * smooth(40, 110, dc) * (1 - smooth(170, 330, dc));     // skerries and stacks standing off the headlands
    let rock = -99; for (const L of LIGHTS) { const d = Math.hypot(x - L.x, z - L.z); if (d < 110) rock = Math.max(rock, 15 * smooth(74, 10, d) - 4 + (rg - 0.4) * 9 * smooth(95, 30, d) + (fine - 0.5) * 5); }
    return Math.max(-40, h, rock);
  }
  if (real) return demH(x, z);
  const r = Math.hypot(x, z) || 1;
```

`upstream 4ca39d8:index.html L841–843` (blend into the road; coast uses 6.5–30 m)

```js
  if (!n) return SEASON ? shapeOpen(x, z, b, 99) : b;
  const k = real ? smooth(6, 34, n.d) : ALPINE || COAST ? smooth(6.5, 30, n.d) : smooth(9, 62, n.d);     // a real hillside keeps its shape closer to the road
  let h = (n.y - 0.6) * (1 - k) + b * k;
```

`upstream 4ca39d8:index.html L850–850` (coast grid 560 cells over 3200 m)

```js
const TS = real ? real.size : 3200, TG = real ? real.cells : ALPINE || COAST ? 560 : 400, TC = TS / TG, TW = TG + 1;
```

### Terrain colour and cliff rock

`upstream 4ca39d8:index.html L877–877`

```js
  const _gorse = new THREE.Color(1.5, 1.25, 0.3), _heath = new THREE.Color(1.0, 0.72, 0.9);
```

`upstream 4ca39d8:index.html L881–881`

```js
    let rk = smooth(0.86, 0.66, ny), sn = COAST ? 0 : XMAS ? smooth(0.42, 0.72, ny) * 1.25 : smooth(330, 430, h) * smooth(0.5, 0.75, ny);
```

`upstream 4ca39d8:index.html L887–889`

```js
    if (COAST) rk = Math.max(smooth(0.76, 0.58, ny), smooth(4.5, 2.5, h));                 // rock on the faces; nothing grows on the shore
    col.copy(gA).lerp(gB, smooth(0.3, 0.7, fbm(x / 45, z / 45, 3)));
    if (COAST) { col.lerp(_gorse, smooth(0.6, 0.72, fbm(x / 16 + 3, z / 16 + 8, 3)) * 0.75).lerp(_heath, smooth(0.58, 0.7, fbm(x / 38 + 21, z / 38 + 4, 3)) * 0.6); }   // gorse in yellow drifts, heather in dusty purple
```

`upstream 4ca39d8:index.html L904–904` (bake shadows away from the road; we have no baked-shadow branch for this, see Steps)

```js
    if (real || ALPINE || COAST) { const nr = nearRoad(x, z); far = smooth(120, 220, nr ? nr.d : 999); }       // on a real course the road goes everywhere: bake wherever the live shadows can't reach
```

The triplanar cliff shader. Our terrain shader lacks `vTP`/`vTN`; upstream adds them at L930–931:

`upstream 4ca39d8:index.html L930–931`

```js
  s.vertexShader = 'attribute vec2 aMix; attribute float aShade; varying vec2 vMix; varying float vShade; varying vec3 vTP, vTN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMix = aMix; vShade = aShade; vTP = position; vTN = normal;');
  s.fragmentShader = 'uniform sampler2D uRock; uniform float uSunAmt; varying vec2 vMix; varying float vShade; varying vec3 vTP, vTN;\n' + s.fragmentShader.replace('#include <map_fragment>', `
```

`upstream 4ca39d8:index.html L939–956`

```js
    ${ALPINE || COAST ? `{                                          // cliffs: sample the rock from three sides so it never stretches, with strata; snow decided per pixel, so its edge is crisp
      vec3 tn = normalize(vTN), bw = pow(abs(tn), vec3(5.)); bw /= bw.x + bw.y + bw.z;
      #define TRI(sc) (texture2D(uRock, vTP.zy * sc).rgb * bw.x + texture2D(uRock, vTP.xz * sc).rgb * bw.y + texture2D(uRock, vTP.xy * sc).rgb * bw.z)
      vec3 t1 = TRI(0.085), t2 = TRI(0.0125), t3 = TRI(0.0027);
      float m2 = dot(t2, vec3(0.333)), m3 = dot(t3, vec3(0.333));
      rc = mix(t1, t2, 0.4) * (0.4 + m2 * 1.1 + m3 * 1.5);
      rc *= 0.88 + 0.2 * smoothstep(-0.5, 0.5, sin(vTP.y * 0.11 + m3 * 7. + m2 * 3.));                  // beds of rock, tilted and broken
      rc *= mix(0.5, 1.08, smoothstep(0.16, 0.36, dot(t1, vec3(0.333)) * 0.5 + m2 * 0.5));                 // cracks and joints, dark
      rc = mix(rc, vec3(dot(rc, vec3(0.333))) * vec3(0.95, 0.95, 1.0), 0.65);
      float sh = smoothstep(205., 285., vTP.y + (m3 - 0.3) * 150. + (m2 - 0.3) * 40.);
      float ss = smoothstep(0.14, 0.4, tn.y + (m2 - 0.3) * 0.7 + (dot(t1, vec3(0.333)) - 0.3) * 0.3);
      snowAmt = max(sh * ss, snowAmt * step(tn.y, 2.));
      rockAmt = max(rockAmt, smoothstep(0.78, 0.6, tn.y + (m2 - 0.33) * 0.4));
      ${COAST ? `snowAmt = 0.; rockAmt = max(smoothstep(0.3, 0.7, vMix.x + (m2 - 0.3) * 0.9), smoothstep(0.7, 0.52, tn.y + (m2 - 0.33) * 0.4));
      rc = mix(rc * vec3(1.12, 1.0, 0.86), rc, 0.35) * 0.82;                                               // the warm grey-brown of slate and killas
      rc = mix(rc, rc * vec3(0.5, 0.52, 0.4), smoothstep(0.55, 0.75, m3 + m2 * 0.5) * smoothstep(9., 30., vTP.y));   // lichen and weather stains higher up
      rc *= mix(0.42, 1., smoothstep(0.5, 7., vTP.y + m2 * 4.));                                          // dark and wet where the sea reaches
      rc = mix(rc, vec3(0.78, 0.69, 0.5) * (0.85 + 0.3 * m2), smoothstep(5.2, 2.2, vTP.y) * smoothstep(0.55, 0.85, tn.y));   // pale sand in the coves` : ''}
```

Pines are switched off for the coast (grass and meadow stay; there are no rocks in our fork):

`upstream 4ca39d8:index.html L1812–1812`

```js
if (!PORT && !COAST) {
```

### The sea

`upstream 4ca39d8:index.html L1050–1113`

```js
/* ---------- the sea (coast): deep blue-green offshore, turquoise over the sand, and surf breaking white round every rock ---------- */
if (COAST) {
  const dep = new Uint8Array(TW * TW * 4); for (let k = 0; k < TW * TW; k++) { const v = Math.max(0, Math.min(255, Math.round((2 - H[k]) / 40 * 255))); dep.set([v, v, v, 255], k * 4); }      // how deep the water is at each point, for the colour and the surf
  const dt = new THREE.DataTexture(dep, TW, TW, THREE.RGBAFormat, THREE.UnsignedByteType); dt.magFilter = dt.minFilter = THREE.LinearFilter; dt.needsUpdate = true;
  const [wc, wg] = canvas2d(256, 256), im = wg.createImageData(256, 256), WH = (x, y) => { let s = 0; for (const [fx, fy, a] of [[2, 5, 1], [5, 9, 0.5], [11, 17, 0.25], [23, 31, 0.12]]) s += a * Math.sin((x * fx + y * fy * 0.4) / 256 * 6.2832 + fx) * Math.cos((y * fy - x * fx * 0.3) / 256 * 6.2832 + fy); return s; };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; im.data[i] = 128 + (WH(x + 1, y) - WH(x - 1, y)) * 150; im.data[i + 1] = 128 + (WH(x, y + 1) - WH(x, y - 1)) * 150; im.data[i + 2] = 235; im.data[i + 3] = 255; }
  wg.putImageData(im, 0, 0); const wn = new THREE.CanvasTexture(wc); wn.wrapS = wn.wrapT = THREE.RepeatWrapping; wn.repeat.set(230, 230); wn.anisotropy = MAX_ANISO;
  const seaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.27, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.3 });
  const seaWet = st0.seaWet = { rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), mat: { value: new THREE.Matrix4() }, cam: new THREE.PerspectiveCamera() };      // the sea is level, so one true mirror serves all of it
  seaMat.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.uniforms.uDepth = { value: dt }; sh.uniforms.uTS = { value: TS }; sh.uniforms.uSwD = { value: new THREE.Vector2(sunFlat.x, sunFlat.z) }; sh.uniforms.uSeaMat = seaWet.mat; sh.uniforms.uSeaRefl = { value: seaWet.rt.texture };
    sh.vertexShader = 'varying vec2 vSeaP; varying vec4 vSeaRc; uniform mat4 uSeaMat;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 swp = modelMatrix * vec4(position, 1.); vSeaP = swp.xz; vSeaRc = uSeaMat * swp;');
    sh.fragmentShader = `uniform float uTime, uTS; uniform sampler2D uDepth, uSeaRefl; uniform vec2 uSwD; varying vec2 vSeaP; varying vec4 vSeaRc;
      float sh1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float sn1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sh1(i), sh1(i + vec2(1, 0)), f.x), mix(sh1(i + vec2(0, 1)), sh1(i + vec2(1, 1)), f.x), f.y); }
      float foamAmt = 0., seaFar = 0., swPh = 0., swAmt = 0.;\n` + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 duv = vSeaP / uTS + 0.5; float inb = step(0., duv.x) * step(duv.x, 1.) * step(0., duv.y) * step(duv.y, 1.);
      float dep = mix(42., texture2D(uDepth, duv).r * 40. - 2., inb);                         // metres of water under this point
      vec3 wcol = mix(vec3(0.07, 0.36, 0.36), vec3(0.025, 0.17, 0.22), smoothstep(0.6, 8., dep));
      wcol = mix(wcol, vec3(0.012, 0.06, 0.1), smoothstep(6., 30., dep));
      wcol = mix(vec3(0.5, 0.47, 0.34), wcol, smoothstep(-0.3, 1.8, dep));                    // sand showing through the last of the water
      seaFar = smoothstep(80., 900., length(vViewPosition));          // how far off this water is. It is a long way down and a long way out, so its detail should melt with distance
      float n = sn1(vSeaP * 0.045 + uTime * 0.02), lace = mix(sn1(vSeaP * 0.9 + vec2(uTime * 0.25, 0.)) * 0.6 + sn1(vSeaP * 2.7 - uTime * 0.2) * 0.4, 0.46, smoothstep(0.04, 0.55, seaFar));
      { float slow = (38. - min(dep, 38.)) * 0.16;                                         // the swell: long lines coming in from where the sun went down, slowing and bending to the shore as the water shoals
        swPh = dot(vSeaP, uSwD) * 0.072 + uTime * 0.55 + n * 3.2 - slow;
        float ph2 = dot(vSeaP, vec2(uSwD.x * 0.94 - uSwD.y * 0.34, uSwD.y * 0.94 + uSwD.x * 0.34)) * 0.118 + uTime * 0.72 + n * 5. - slow * 1.4;
        float crest = pow(0.5 + 0.5 * sin(swPh), 3.) * 0.7 + pow(0.5 + 0.5 * sin(ph2), 2.) * 0.3;
        swAmt = 1. - smoothstep(1400., 4200., length(vViewPosition));
        wcol *= 1. + (crest - 0.3) * 0.75 * swAmt; }                                          // light on the faces, dark in the troughs
      float sets = 0.55 + 0.45 * sin(uTime * 0.13 + n * 5.);                              // the big ones come in sets
      float roll = sin(dep * 0.9 + uTime * 1.1 + n * 7.);                                   // sets coming in, breaking as the water shoals
      float surge = 3.4 + 3.2 * sets * (0.5 + 0.5 * sin(uTime * 0.6 + n * 9.));           // white water running up the coves and draining back
      foamAmt = smoothstep(0.2, 0.9, roll) * smoothstep(9. + 7. * sets, 0.6, dep) * smoothstep(0.2, 0.55, lace) * (0.6 + 0.4 * sets) + smoothstep(surge, 0.1, dep) * (0.55 + 0.45 * lace);
      foamAmt += smoothstep(0.6, 0.74, sn1(vSeaP * 0.02 + uTime * 0.03) * 0.6 + lace * 0.5) * 0.75 * smoothstep(3., 12., dep) * (1. - smoothstep(0.08, 0.4, seaFar));     // white horses, near enough to read as foam; far out they would only be blotches
      foamAmt = clamp(foamAmt, 0., 1.);
      foamAmt *= 1. - 0.6 * seaFar;
      diffuseColor.rgb *= mix(wcol, vec3(0.95), foamAmt);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + 0.08 * seaFar, 0.95, foamAmt);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 a = vec2(0.8, 0.6), b = vec2(-0.3, 0.95), c = vec2(0.95, -0.25);                // far water keeps its long swells and loses its small ripples: broad soft lights, never a fine pattern
          float wob = sn1(vSeaP * 0.012) * 9. + sn1(vSeaP * 0.031 + 4.) * 5.;                       // no two swells quite alike
          vec2 sw = a * cos(dot(vSeaP, a) * 0.085 + uTime * 0.5 + wob) * 0.5 + b * cos(dot(vSeaP, b) * 0.16 + uTime * 0.7 + 1.3 - wob * 0.7) * 0.32 + c * cos(dot(vSeaP, c) * 0.29 + uTime * 0.9 + 4. + wob * 1.3) * 0.2;
          normal = normalize(mix(normal, nonPerturbedNormal, 0.88 * smoothstep(0.02, 0.45, seaFar)) + (viewMatrix * vec4(sw.x, 0., sw.y, 0.)).xyz * 0.06 * (1. - smoothstep(900., 3200., length(vViewPosition))) + (viewMatrix * vec4(uSwD.x, 0., uSwD.y, 0.)).xyz * cos(swPh) * 0.07 * swAmt); }`)
      .replace('#include <opaque_fragment>', `
        { vec3 Nw = normalize((vec4(normal, 0.) * viewMatrix).xyz), Vw = normalize(cameraPosition - vec3(vSeaP.x, 0., vSeaP.y));      // the sky, the moon, the cliffs and the lights, taken from the mirror and broken up by the swell
          float fr = min(0.03 + 0.97 * pow(1. - max(dot(Nw, Vw), 0.), 5.), 0.7);                                                // a rough sea never becomes a perfect mirror, even at the horizon
          vec2 ruv = vSeaRc.xy / vSeaRc.w + Nw.xz * vec2(0.07, 0.3);
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), spr = mix(0.05, 0.14, seaFar);
          vec3 rc = vec3(0.); float tw = 0.;
          for (int i = 0; i < 10; i++) { float k = (float(i) + jit) / 10. - 0.5, w = 1. - abs(k) * 1.5; rc += texture2D(uSeaRefl, clamp(ruv + vec2(0., k * spr), 0.001, 0.999)).rgb * w; tw += w; }      // pulled out long, toward you: that is the path of light
          outgoingLight = outgoingLight * (1. - 0.55 * fr) + rc / tw * fr * (1. - foamAmt) * 0.8 * (0.72 + 0.56 * sn1(vSeaP * vec2(0.05, 0.3) + uTime * 0.25)); }      // and the swell breaks the light into moving patches
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `
        { // The horizon. Haze takes far water toward the sky that stands just above it in the same direction, not toward one flat colour:
          // bright where the last light is, dark where the storm is. So the far sea is nearly the sky's own colour and the line between them is soft.
          float dS = length(vViewPosition); vec2 huv = vSeaRc.xy / vSeaRc.w; vec3 hz = vec3(0.);
          for (int i = 0; i < 6; i++) hz += texture2D(uSeaRefl, clamp(huv + vec2((float(i) - 2.5) * 0.012, SEA_HZ_UP * (0.006 + float(i) * 0.004)), 0.001, 0.999)).rgb;
          hz *= 0.86 / 6.;                                                                  // a breath darker than the sky, so there is still a horizon to find
          float fogF = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, hz, smoothstep(400., 2400., dS)), fogF);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, 0.8 * smoothstep(2200., 9000., dS)); }`).replace(/SEA_HZ_UP/g, '1.'); };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000).rotateX(-Math.PI / 2), seaMat); sea.receiveShadow = true; scene.add(sea); st0.sea = sea;
  st0.seaN = wn;
}

/* ---------- road ---------- */
```

The swell normal map scrolls each frame:

`upstream 4ca39d8:index.html L5080–5080`

```js
  if (st0.seaN) st0.seaN.offset.set(uTime.value * 0.009, uTime.value * 0.016);      // the swell moves
```

### The wet road (from Night Shift)

`upstream 4ca39d8:index.html L1214–1254`

```js
// The coast road is Night Shift's road: damp tarmac with standing water in it, soft rings where the rain lands, and the sky and
// the land held in the wet. The port's ground is flat, so one mirror serves all of it; here the mirror is laid along the piece of
// road you are on, and tilts with the hill.
const coastWet = COAST ? { rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), mat: { value: new THREE.Matrix4() }, cam: new THREE.PerspectiveCamera() } : null;
if (COAST) road.material.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uTime, uTexMat: coastWet.mat, uRefl: { value: coastWet.rt.texture } });
  s.vertexShader = 'varying vec3 vWp; varying vec4 vRc; uniform mat4 uTexMat;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp4 = modelMatrix * vec4(transformed, 1.); vWp = wp4.xyz; vRc = uTexMat * wp4;');
  s.fragmentShader = `varying vec3 vWp; varying vec4 vRc; uniform float uTime; uniform sampler2D uRefl;
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    vec2 ripples(vec2 p, float t){          // rings where the rain lands in standing water
      vec2 acc = vec2(0.);
      for (int L = 0; L < 3; L++) { vec2 g = p * (1.5 + float(L) * 0.9) + float(L) * 7.3, i = floor(g), f = fract(g);
        float h1 = h21(i + float(L)), h2 = h21(i + 19.7), ph = fract(t * (1.1 + 0.6 * h2) + h1), rad = ph * 0.46;
        vec2 d = f - (0.3 + 0.4 * vec2(h1, h2)); float r = length(d);
        acc += d / max(r, 1e-3) * sin((r - rad) * 46.) * smoothstep(0.08, 0., abs(r - rad)) * (1. - ph) * (1. - ph); }
      return acc; }
  ` + s.fragmentShader.replace('#include <map_fragment>', `
      float wn = vn(vWp.xz * 0.075) * 0.55 + vn(vWp.xz * 0.21 + 3.1) * 0.3 + vn(vWp.xz * 0.8) * 0.15;
      wn += (abs(vMapUv.x - 0.5) - 0.27) * 0.3;                     // a road sheds water off its crown: the puddles lie along the edges and in the dips, and the middle is left as wet tarmac
      float wet = smoothstep(0.5, 0.6, wn);                         // standing water
      float damp = 0.55 + 0.45 * vn(vWp.xz * 0.9 + 11.);
      #include <map_fragment>
      diffuseColor.rgb *= mix(0.95, 0.45, wet) * (0.8 + 0.4 * vn(vWp.xz * 0.04 + 7.));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.34 * damp + 0.08, 0.03, wet);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, wet * 0.94));
      vec2 rp = ripples(vWp.xz, uTime) * wet * 0.3 * smoothstep(70., 12., length(vWp - cameraPosition));
      normal = normalize(normal + (viewMatrix * vec4(rp.x, 0., rp.y, 0.)).xyz);`)
    .replace('#include <opaque_fragment>', `
      vec3 Nw = normalize((vec4(normal, 0.) * viewMatrix).xyz), Vw = normalize(cameraPosition - vWp);
      float fr = 0.03 + 0.97 * pow(1. - max(dot(Nw, Vw), 0.), 5.);
      vec2 ruv = vRc.xy / vRc.w + Nw.xz * vec2(0.05, 0.11) * mix(0.22, 1., wet);        // on damp tarmac the grain of the surface must not scatter a whole bright sky into speckle
      float spread = mix(0.11, 0.006, wet);                         // damp tarmac smears the light into a long streak; a puddle holds it sharp
      vec3 rc = vec3(0.); float tw = 0.;
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));      // each pixel takes its samples at slightly different heights, so the blur is smooth and never steps
      for (int i = 0; i < 14; i++) { float k = (float(i) + jit) / 14. - 0.5, w = 1. - abs(k) * 1.6; rc += texture2D(uRefl, clamp(ruv + vec2(0., k * spread), 0.001, 0.999)).rgb * w; tw += w; }
      outgoingLight = outgoingLight * mix(1., 0.7, wet) + rc / tw * fr * mix(0.6, 1.7, wet);
      #include <opaque_fragment>`);
};
if (COAST) { road.material.roughnessMap = null; road.material.envMapIntensity = 0.25; }
```

### Storm sky: three cloud decks, rain shafts, moon, stars, Orion, lightning glow

Dome uniforms (ours has only `uH, uZ, uA, uPaint, uGain, uTime`):

`upstream 4ca39d8:index.html L2511–2511`

```js
  uniforms: { uH: { value: new V3() }, uZ: { value: new V3() }, uSunD: { value: new V3(0, 1, 0) }, uG: { value: new V3() }, uStorm: { value: 0 }, uFlash: { value: 0 }, uMoonD: { value: new V3(0, 1, 0) }, uOri: { value: new V3(0, 1, 0) }, uStars: { value: 1 }, uA: { value: 0 }, uPaint: { value: 0 }, uGain: { value: hazeLum * 1.5 }, uTime },
```

The storm branch of the dome fragment shader. The `else` line after it is our current sun glow:

`upstream 4ca39d8:index.html L2539–2574`

```js
      vec3 dn = normalize(vDir); vec3 col = mix(uH, uZ, smoothstep(0.2, 0.9, vDir.y));
      float sg = max(dot(dn, uSunD), 0.);
      if (uStorm > 0.5) {                                   // a storm at dusk: heavy cloud, torn in places, and one hot band of last light where the sun went into the sea
        float up = max(dn.y, 0.); vec2 q0 = dn.xz / (up + 0.2) * 1.5, q = q0 + uTime * vec2(0.009, 0.005), q2 = q0 * 2.3 + 9. + uTime * vec2(0.05, -0.014);      // three decks of cloud, each on its own wind: the high sheet drifts, the broken cloud under it moves faster and across it, and low scud races beneath both
        float cl = fbm(q), tear = smoothstep(0.52, 0.8, fbm(q2));
        col = mix(uH, uZ, smoothstep(0.0, 0.42, up)) * (0.5 + 1.0 * cl) + uH * tear * 0.5 * smoothstep(0.05, 0.5, up);
        float scud = smoothstep(0.52, 0.74, fbm(q0 * 1.25 + 31. + uTime * vec2(-0.085, 0.05))) * smoothstep(0.02, 0.2, up);
        {      // the low scud: dark rags going over fast
          col *= 1. - 0.4 * scud; }
        col += uG * exp(-up * 15.) * (0.07 + 1.5 * pow(sg, 7.)) * (0.55 + 0.8 * cl) + uG * 0.12 * pow(sg, 3.) * tear * exp(-up * 3.5);
        { vec2 ts = normalize(uSunD.xz); float under = clamp((cl - fbm(q + ts * 0.22)) * 4.2, 0., 1.), under2 = clamp((fbm(q2) - fbm(q2 + ts * 0.3)) * 3., 0., 1.);      // the last light comes in under the cloud: every belly and edge that faces it burns, the tops stay dark
          col += uG * (under * 0.3 + under2 * 0.13) * exp(-up * 3.4) * (0.05 + 1.2 * pow(sg, 4.)) * smoothstep(0.0, 0.07, up); }
        { vec2 cz = normalize(dn.xz), lean = cz + vec2(-cz.y, cz.x) * (up * 1.1 + (n(cz * 9. + up * 14.) - 0.5) * 0.035);                 // rain a few miles out: separate shafts falling from the cloud base to the sea, leaning hard with the wind
          float cells = n(lean * 4.3 + 3.7), shaft = smoothstep(0.56, 0.74, cells) + 0.7 * smoothstep(0.6, 0.76, n(lean * 9.5 + 11.));      // a few broad ones and some narrow ones between
          float strands = 0.3 + 0.7 * smoothstep(0.25, 0.75, fbm(lean * 34. + uTime * 0.005));                                                   // each one combed into streaks
          float body = smoothstep(0.2, 0.05, up + (cl - 0.5) * 0.08) * smoothstep(-0.012, 0.012, dn.y);      // they hang low, near the horizon, and their tops are lost in the cloud at a ragged height
          float veil = clamp(shaft, 0., 1.) * body;
          vec3 rainCol = uZ * 1.9 + uH * 0.25 + uG * 0.05 * pow(sg, 3.) * strands;                                                             // slate, with a little of the sunset caught in the streaks
          col = mix(col, rainCol, veil * (0.38 + 0.42 * strands)); }
        { float md = distance(dn, uMoonD), veil = smoothstep(0.3, 0.72, cl + tear * -0.25);                       // the moon, up on the dark side of the sky, coming and going behind the cloud
          vec2 mq = (dn.xz - uMoonD.xz) * 46.; float face = 0.78 + 0.3 * fbm(mq * 1.3 + 2.) - 0.22 * smoothstep(0.55, 0.75, fbm(mq * 0.7 + 7.));
          col += vec3(0.96, 0.94, 0.86) * uGain * 7.5 * face * smoothstep(0.0215, 0.0195, md) * (1. - 0.82 * veil);
          col += vec3(0.55, 0.62, 0.8) * uGain * (exp(-md * 26.) * 0.9 * (1. - 0.5 * veil) + exp(-md * 6.) * 0.2 * (0.4 + 0.9 * cl)); }                     // and the light it puts into the cloud round it
        { float cover = max(max(smoothstep(0.6, 0.76, cl), smoothstep(0.45, 1., tear)), smoothstep(0.25, 1., scud));      // the high sheet is thin veil for the most part; it is the broken cloud and the scud crossing under it that put the stars out                                       // how much cloud is in front of this bit of sky, counting all three decks
          float clear = (1. - cover) * smoothstep(0.03, 0.14, up) * (1. - uFlash) * uStars;                                  // stars show only in the gaps: a cloud passing in front puts them out
          vec3 sg3 = floor(dn * 230.), sf = fract(dn * 230.) - 0.5; float sh = h(sg3.xy + sg3.z * 17.3);
          col += vec3(0.85, 0.9, 1.) * uGain * step(0.9935, sh) * smoothstep(0.3, 0., length(sf)) * (0.35 + 1.6 * h(sg3.xy * 1.7 + sg3.z)) * (0.95 + 0.05 * sin(uTime * (0.6 + sh * 1.2) + sh * 90.)) * clear;
          vec3 orr = normalize(cross(uOri, vec3(0., 1., 0.))), oru = cross(orr, uOri);                             // Orion, climbing out of the east as he does on a winter evening, leaning on his side
          const vec4 OR[9] = vec4[9](vec4(-4.7, 8.6, 1.5, 1.), vec4(2.8, 7.5, 0.8, 0.), vec4(-1.15, -0.74, 0.85, 0.), vec4(0., 0., 0.9, 0.), vec4(1.05, 0.9, 0.75, 0.), vec4(-2.9, -8.5, 0.7, 0.), vec4(5.4, -7.0, 1.7, 2.), vec4(0.2, -4.2, 0.4, 0.), vec4(0.2, 11.1, 0.35, 0.));
          float thin = clear;                                                                                       // Orion too: hidden when cloud crosses him, back when it has gone by                            // he shows faintly even through thin cloud
          for (int i = 0; i < 9; i++) { vec2 o = OR[i].xy * 0.0135; o = vec2(o.x * 0.74 + o.y * 0.67, o.y * 0.74 - o.x * 0.67);
            float d = distance(dn, normalize(uOri + orr * o.x + oru * o.y));
            vec3 tint = OR[i].w > 1.5 ? vec3(0.8, 0.88, 1.) : OR[i].w > 0.5 ? vec3(1., 0.72, 0.5) : vec3(0.92, 0.95, 1.);
            col += tint * uGain * OR[i].z * (smoothstep(0.0024, 0.0006, d) * 4.6 + exp(-d * 420.) * 0.3) * thin * (0.97 + 0.03 * sin(uTime * 0.9 + float(i) * 2.3)); } }
        col += vec3(0.6, 0.66, 0.95) * uGain * uFlash * (0.15 + 1.6 * cl * cl) * smoothstep(-0.05, 0.3, dn.y);
      } else col += uG * (pow(sg, 5.) * 0.7 + pow(sg, 40.) * 1.3 + 0.22 * (1. - smoothstep(0., 0.3, dn.y)));   // the sky burning round a low sun, and a warm band along the whole horizon
```

### Storm weather and the switches

`upstream 4ca39d8:index.html L2648–2649`

```js
// The coast at dusk with a storm coming in: no sun, a lid of dark cloud, and one band of last light burning along the sea's edge.
WEATHER.storm = { ...WEATHER.rain, sun: 0, hemi: 0.62, fog: 0.00075, fogCol: grey(0.1, 0.115, 0.17), dome: 1, domeH: grey(0.15, 0.155, 0.21), domeZ: grey(0.035, 0.04, 0.065), cloud: 1, cLit: grey(0.5, 0.36, 0.34), cDark: grey(0.07, 0.08, 0.12), mote: 0, rays: 0, rain: 1, rough: 0.16, tint: 0.5, ground: 0.6, paint: 0, expo: 0.56 };
```

`upstream 4ca39d8:index.html L2655–2655`

```js
  if (!WEATHER[name] || !(SEASON || ALPINE || (PORT && name === 'port') || (COAST && name === 'storm') || document.querySelector(`#wx [data-w="${name}"]`))) return;   // only the weathers this season offers (the lane and the high pass bring their own)
```

`upstream 4ca39d8:index.html L2698–2702`

```js
if (COAST) { document.querySelectorAll('#wx button').forEach(b => b.remove()); $('wx').hidden = true; sun.castShadow = false;
  dome.material.uniforms.uSunD.value.set(sunFlat.x, 0.015, sunFlat.z).normalize(); dome.material.uniforms.uG.value.fromArray(grey(4.2, 1.5, 0.45)); dome.material.uniforms.uStorm.value = 1;
  dome.material.uniforms.uOri.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 11.5), THREE.MathUtils.degToRad(SUN_AZ + 172));
  dome.material.uniforms.uMoonD.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 15), THREE.MathUtils.degToRad(SUN_AZ + 128));      // where the sun went down
  setWeather('storm', true); }
```

Fine, slanted rain (ours has no `uFine`):

`upstream 4ca39d8:index.html L2582–2582`

```js
const rainU = { uTime, uRain: { value: 0 }, uFine: { value: 0 }, uVel: { value: new V3() }, uCol: { value: new V3(0.9, 0.95, 1).multiplyScalar(hazeLum) } };
```

`upstream 4ca39d8:index.html L2590–2596`

```js
    vertexShader: `uniform float uTime, uFine; uniform vec3 uVel; attribute float aEnd; varying float vA;
      void main(){
        vec3 fall = mix(vec3(1.5, -13., 0.8), vec3(4.5, -15., 2.2), uFine);            // a storm drives it in at a slant
        vec3 p = mod(position + fall * uTime - cameraPosition, 30.) - 15. + cameraPosition;
        p += (fall - uVel) * mix(0.03, 0.013, uFine) * aEnd;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        vA = smoothstep(15., 9., -mv.z) * (1. - aEnd * 0.6) * mix(1., 0.19 * smoothstep(3., 9., -mv.z), uFine);      // fine rain: short faint streaks, and none of the fat ones right in front of the lens
```

### Lens: drops striking the glass, and lightning bleach

`upstream 4ca39d8:index.html L2870–2870`

```js
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uSpeed: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uPaint: { value: 0 }, uWide: { value: 0 }, uStorm: { value: 0 }, uBleach: { value: 0 }, uAspect: { value: innerWidth / innerHeight } },
```

`upstream 4ca39d8:index.html L2875–2892`

```js
    vec3 hits(vec2 uv, float t){             // rain striking the lens: a drop lands with a small burst, beads, hangs a moment, then runs down the glass leaving a wet track
      vec2 off = vec2(0.); float m = 0.;
      for (int L = 0; L < 2; L++) {
        vec2 g = vec2(5. * uAspect, 3.) * (1. + float(L) * 0.7), sq = vec2(1., g.x / (g.y * uAspect));
        vec2 p = uv * g + float(L) * 11.7, i = floor(p), f = fract(p) - 0.5;
        float h1 = h(i + 5.1), h2 = h(i + 71.3), on = step(0.38, h1);
        float life = fract(t * (0.1 + h2 * 0.12) + h1 * 13.), run = smoothstep(0.3, 1., life); run = run * run * 0.8;
        vec2 c = vec2((h2 - 0.5) * 0.6 + sin(life * 16. + h2 * 6.) * 0.035 * run, 0.38 - run), d = (f - c) * sq;
        float R = 0.04 + h2 * 0.05, r = length(d * vec2(1., 0.82));
        float bead = smoothstep(R, R * 0.35, r);
        float tail = smoothstep(R * 0.5, 0., abs(d.x)) * step(0., d.y) * smoothstep(run * sq.y + 0.02, 0., d.y) * 0.45;
        float ring = smoothstep(0.07, 0., life) * smoothstep(0.012, 0., abs(r - R * (1. + life * 26.)));
        float fade = smoothstep(0., 0.012, life) * (1. - smoothstep(0.86, 1., life)) * on;
        off -= d / sq * bead * fade * 1.5 / g; off.y -= tail * fade * 0.003;
        m += (bead * (0.5 + 0.9 * smoothstep(R * 0.2, R * 0.9, r)) + tail * 0.5 + ring * 1.5) * fade;
      }
      return vec3(off, m);
    }
```

`upstream 4ca39d8:index.html L2955–2955`

```js
      if (uStorm > 0.5) dr += hits(vUv, uTime) * vec3(1., 1., 1.6);
```

`upstream 4ca39d8:index.html L2964–2964`

```js
      if (uBleach > 0.001) col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(0.9, 0.95, 1.1), min(0.85, uBleach));      // lightning takes the colour out of everything: for an instant the world is blue-white and black
```

### Lighthouses, ships, spray, posts, bike light, lightning, thunder, the two mirrors

`upstream 4ca39d8:index.html L3328–3393`

```js
/* ---------- the coast at dusk: lighthouses, lightning, the bike's own light, and white posts along the drop ---------- */
let coastStep = null;
if (COAST) {
  const glow = (() => { const [c, g] = canvas2d(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.08, 'rgba(255,255,255,.5)'); r.addColorStop(0.3, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const K = hazeLum * 14, houses = LIGHTS.map((L, i) => { const y0 = meshH(L.x, L.z) - 1, G = new THREE.Group();
    const [c, g] = canvas2d(64, 256); g.fillStyle = '#e4e1d8'; g.fillRect(0, 0, 64, 256); if (i) { g.fillStyle = '#8a1d16'; g.fillRect(0, 60, 64, 50); g.fillRect(0, 160, 64, 50); } g.fillStyle = '#12161c'; for (const y of [36, 128, 226]) g.fillRect(28, y, 7, 13);
    const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace;
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; G.add(m); return m; }, dark = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.5 });
    add(new THREE.CylinderGeometry(2.3, 3.6, 28, 24), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6 }), 14); add(new THREE.CylinderGeometry(3.3, 3.3, 0.4, 24), dark, 28.2);
    add(new THREE.CylinderGeometry(1.7, 1.7, 2.8, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(K * 1.0, K * 0.92, K * 0.7), fog: false }), 29.8); add(new THREE.ConeGeometry(2.1, 1.9, 16), dark, 32.2);
    const beam = new THREE.Group(), cg = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2);
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uK: { value: hazeLum } },
      vertexShader: 'varying vec3 vN, vV; varying float vT; void main(){ vT = position.x; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uK; varying vec3 vN, vV; varying float vT; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 2.5) * exp(-vT * 4.) * smoothstep(0., 0.02, vT) * smoothstep(40., 260., length(vV)); gl_FragColor = vec4(vec3(1., 0.94, 0.8) * a * uK * 1.1, 1.); }' });
    for (const dir of [1, -1]) { const m = new THREE.Mesh(cg, bm); m.scale.set(dir * 800, 13, 13); m.frustumCulled = false; beam.add(m); }
    beam.position.y = 29.8; beam.rotation.z = -0.008; G.add(beam);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(K, K * 0.92, K * 0.72), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); sp.position.y = 29.8; G.add(sp);
    G.position.set(L.x, y0, L.z); scene.add(G); return { G, beam, sp, p: new V3(L.x, y0 + 29.8, L.z), w: i ? 0.42 : -0.55 }; });
  // a few ships a long way out, riding the weather
  const ships = [...Array(7)].map((_, i) => { const a = i * 0.9 + 0.3, r = 2300 + 700 * hash(i, 3), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(K * 0.5, K * 0.42, K * 0.3), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); sp.position.set(Math.cos(a) * r, 9, Math.sin(a) * r); sp.scale.setScalar(26); scene.add(sp); return sp; });
  // spray: where the swell meets a cliff it goes up white, hangs, and falls back
  const sprayTex = (() => { const [c, g] = canvas2d(128, 128); for (let i = 0; i < 46; i++) { const x = 64 + (rnd() - 0.5) * 70, y = 70 + (rnd() - 0.5) * 80, r = 10 + rnd() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.1 + rnd() * 0.16})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
  const sprays = []; for (let k = 0; k < 150; k++) { const a = k / 150 * Math.PI * 2 + rnd() * 0.03; let r0 = 0; for (let r = coastR(a); r < coastR(a) + 260; r += 3) if (meshH(Math.cos(a) * r, Math.sin(a) * r) < 0.4) { r0 = r; break; }
    if (!r0 || meshH(Math.cos(a) * (r0 - 14), Math.sin(a) * (r0 - 14)) < 9) continue;                    // only where rock stands up out of the water
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, color: new THREE.Color(hazeLum * 0.62, hazeLum * 0.6, hazeLum * 0.66), transparent: true, depthWrite: false, opacity: 0 })); sp.center.set(0.5, 0.12); scene.add(sp);
    sprays.push({ sp, x: Math.cos(a) * (r0 + 1), z: Math.sin(a) * (r0 + 1), ph: rnd() * 40, per: 6.5 + rnd() * 5, big: 0.6 + rnd() * 0.8 }); }
  // white posts with a black band along the seaward edge: they pick up the bike's light and count off the drop
  { const idx = []; for (let i = 0; i < N; i += 7) idx.push(i); const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.6 }), idx.length), b = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), new THREE.MeshStandardMaterial({ color: 0x111111 }), idx.length), M = new THREE.Matrix4();
    idx.forEach((i, k) => { const x = P[i].x - R[i].x * 4.6, z = P[i].z - R[i].z * 4.6, y = meshH(x, z); m.setMatrixAt(k, M.makeTranslation(x, y + 0.36, z)); b.setMatrixAt(k, M.makeTranslation(x, y + 0.6, z)); }); scene.add(m, b); }
  const head = new THREE.SpotLight(0xe6ecff, 330, 55, 0.4, 0.9, 1.5); scene.add(head, head.target);
  function thunder(delay, loud) { if (!audio || audio.ac.state !== 'running') return; const ac = audio.ac, t = ac.currentTime + delay, s = ac.createBufferSource(); s.buffer = audio.buf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(50, t + 6);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.1); g.gain.exponentialRampToValueAtTime(loud * 0.35, t + 1.5); g.gain.exponentialRampToValueAtTime(0.001, t + 8); s.connect(f).connect(g).connect(audio.amb); s.start(t, Math.random()); s.stop(t + 8.5); }
  const CALM = new URLSearchParams(location.search).has('calm'), fx = { at: 14 + Math.random() * 14, t0: -99 }, tv = new V3(), fogC = new THREE.Color();
  // what the wet road can hold: the sky, the land, the sea and the lighthouses (not the rain, the grass or the bike)
  for (const o of [dome, terrain, st0.sea, ...houses.map(h => h.G), ...ships]) o.traverse(c => c.layers.enable(2));
  coastWet.cam.layers.set(2); lens.uniforms.uStorm.value = 1; rainU.uFine.value = 1;
  st0.seaWet.cam.layers.set(2);
  const sizeWet = () => { const pr = renderer.getPixelRatio(); st0.seaWet.rt.setSize(Math.round(innerWidth * pr * 0.5), Math.round(innerHeight * pr * 0.5)); coastWet.rt.setSize(Math.round(innerWidth * pr * 0.5), Math.round(innerHeight * pr * 0.5)); }; addEventListener('resize', sizeWet); sizeWet();
  const mn = new V3(), mp = new V3(), mt = new V3(), mu = new V3(), fw = new V3(), refl = (v, pt) => { const d = (pt ? v.clone().sub(pose.p) : v).dot(mn); return v.addScaledVector(mn, -2 * d); };
  window.orionAt = () => { const v = dome.material.uniforms.uOri.value.clone().multiplyScalar(1000).add(camera.position).project(camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight, v.z < 1]; };      // where the middle star of the belt should be on screen, for checking
  coastStep = () => { const now = uTime.value; lens.uniforms.uSpeed.value *= 0.3;      // go easy on the speed streaks here: they drag the road's reflections into lines
    head.position.copy(body.position).addScaledVector(pose.t, 1.0); head.position.y -= 0.45; head.target.position.copy(body.position).addScaledVector(pose.t, 12); head.target.position.y -= 1.6; head.target.updateMatrixWorld();      // the lamp is on the bars, so its light falls in the lane you are riding, not in the middle of the road
    for (const h of houses) { h.beam.rotation.y = now * h.w; tv.copy(camera.position).sub(h.p); const d = tv.length(); tv.normalize(); const a = h.beam.rotation.y, hit = Math.pow(Math.abs(tv.x * Math.cos(a) - tv.z * Math.sin(a)), 400);
      h.sp.scale.setScalar(10 + d * 0.035 + hit * (40 + d * 0.16)); h.sp.material.opacity = 0.5 + 0.5 * hit; }       // the lamp flares as the beam comes round to you
    for (const q of sprays) { const u = ((now + q.ph) / q.per) % 1, up = Math.min(1, u * 3.2), h = (9 + 15 * q.big) * (1 - (1 - up) * (1 - up)) * (1 - 0.45 * Math.max(0, u - 0.4));
      q.sp.position.set(q.x, 0.5, q.z); q.sp.scale.set((7 + 9 * q.big) * (0.5 + u * 1.3), Math.max(0.5, h * 1.25), 1); q.sp.material.opacity = Math.sin(Math.PI * Math.min(1, u * 1.6)) * (u < 0.62 ? 0.85 : 0); }
    for (let i = 0; i < ships.length; i++) ships[i].material.opacity = 0.55 + 0.35 * Math.sin(now * 0.7 + i * 2.1);
    if (st.portFlash || (now > fx.at && !CALM)) { st.portFlash = false; fx.t0 = now; fx.at = now + 16 + Math.random() * 30; thunder(1 + Math.random() * 4, 0.3 + Math.random() * 0.3); }
    const ft = now - fx.t0, fl = ft < 0 ? 0 : Math.max(Math.exp(-ft * 11), ft > 0.16 ? 0.75 * Math.exp(-(ft - 0.16) * 8) : 0, ft > 0.42 ? 0.4 * Math.exp(-(ft - 0.42) * 5) : 0);
    dome.material.uniforms.uFlash.value = fl; lens.uniforms.uBleach.value = fl * 1.3;
    // the mirror: the view from the far side of the road's own surface, drawn small. No stars in it, nor in the sea's: points that faint would never survive a wet road or rough water
    { const mc = coastWet.cam; camera.updateMatrixWorld(); camera.getWorldDirection(fw); mn.crossVectors(pose.r, pose.t).normalize(); if (mn.y < 0) mn.negate();
      mc.fov = camera.fov; mc.aspect = camera.aspect; mc.near = 0.3; mc.far = 9000; mc.updateProjectionMatrix();
      refl(mp.copy(camera.position), true); refl(mt.copy(camera.position).add(fw), true); refl(mu.set(0, 1, 0).applyQuaternion(camera.quaternion), false);
      mc.position.copy(mp); mc.up.copy(mu); mc.lookAt(mt); mc.updateMatrixWorld();
      coastWet.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
      const dp = dome.position.clone(); dome.position.copy(mp); dome.updateMatrixWorld(); dome.material.uniforms.uStars.value = 0; renderer.setRenderTarget(coastWet.rt); renderer.render(scene, mc); renderer.setRenderTarget(null); dome.material.uniforms.uStars.value = 1; dome.position.copy(dp); dome.updateMatrixWorld(); }
    { const mc = st0.seaWet.cam, cp = camera.position;                // and the sea's mirror: the same view from as far below the water as you are above it
      mc.fov = camera.fov; mc.aspect = camera.aspect; mc.near = 1; mc.far = 9000; mc.updateProjectionMatrix();
      mc.position.set(cp.x, -cp.y, cp.z); mu.set(0, 1, 0).applyQuaternion(camera.quaternion); mc.up.set(mu.x, -mu.y, mu.z); mc.lookAt(mt.set(cp.x + fw.x, -(cp.y + fw.y), cp.z + fw.z)); mc.updateMatrixWorld();
      st0.seaWet.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
      const dp = dome.position.clone(); dome.position.copy(mc.position); dome.updateMatrixWorld(); st0.sea.visible = false; dome.material.uniforms.uStars.value = 0; renderer.setRenderTarget(st0.seaWet.rt); renderer.render(scene, mc); renderer.setRenderTarget(null); dome.material.uniforms.uStars.value = 1; st0.sea.visible = true; dome.position.copy(dp); dome.updateMatrixWorld(); }
    if (fl > 0.002) { hemi.intensity += fl * 3.5; const k = fl * hazeLum; scene.fog.color.setRGB(scene.fog.color.r + k * 0.5, scene.fog.color.g + k * 0.55, scene.fog.color.b + k * 0.75); }
  };
}
```

### Lane, sound, menu, name

`upstream 4ca39d8:index.html L4323–4323`

```js
const MASS = 80, LANE = STILL || COAST ? 0 : -1.75, clock = new THREE.Clock();      // on the coast you have the road to yourself, so you ride the crown of it
```

`upstream 4ca39d8:index.html L4248–4248`

```js
  : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
```

`upstream 4ca39d8:index.html L4280–4280`

```js
    if (e.bed) e.bed.g.gain.setTargetAtTime(e.bed.gain * (COAST ? 1 : 1 - 0.85 * wx.rain), t, 0.8);      // the birds go quiet in the rain
```

`upstream 4ca39d8:index.html L5034–5035`

```js
    audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (XMAS ? 0.8 : COAST ? 0.4 : 1), t, 0.2);   // kept under the wind at every speed; on snow the hiss is mostly crunch, and stays as quiet as it was
    audio.rain.g.gain.setTargetAtTime(wx.rain * (COAST ? 0.012 : 0.1), t, 0.4);
```

`upstream 4ca39d8:index.html L248–248`

```js
  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
```

`upstream 4ca39d8:index.html L4692–4692`

```js
    { id: 'coast', p: 'coast', name: 'Atlantic Coast', text: 'A clifftop road at dusk with a storm coming in off the sea.', go: '?theme=coast', here: COAST },
```

`upstream 4ca39d8:index.html L3483–3483`

```js
st.place = real ? 'Leckhampton Hill' : YEARLANE ? 'The Four Seasons' : COAST ? 'Atlantic Coast' : PORT ? 'Night Shift' : XMAS ? 'Alps at Christmas' : 'Alps';
```

`upstream 4ca39d8:index.html L5079–5079`

```js
  if (coastStep) coastStep(dt);
```

## Target files

| Path | New/changed | What |
|---|---|---|
| `src/course/coast.ts` | new | Pure: `coastR(a)`, `coastY(a)`, `coastControl()` (60 points, L710), `LIGHTS` (L503). No three.js. Used by the export tool and the scene. |
| `src/course/coast.test.ts` | new | Tests for the above. |
| `tools/export-legacy-courses.ts` | changed | `exportCourse(id, start, legacy, ctrl = valleyControl())`; a `coast` argument writes only `public/courses/coast/course.json`. |
| `tools/export-legacy-courses.test.ts` | changed | Committed coast route equals a fresh export. |
| `public/courses/coast/course.json` | new | Format 2, `version: 1`, `terrain: null`, `osm: null`, `features: {}`, `start: 0`, `credit: ''`. |
| `src/course/registry.ts` | changed | Coast entry; `side` gains `'middle'`; `laneOf` returns 0 for it. |
| `src/course/registry.test.ts` | changed | Lane and lookup cases. |
| `src/scene/coast/headland.ts` | new | `headlandH(x, z)` (L795–808), `LIGHTS` rocks included. Imports `fbm, ridged, smooth` from `../util` and `coastR/coastY/LIGHTS` from `../../course/coast`. |
| `src/scene/terrain.ts` | changed | `coast` flag: ground from `headlandH`, road blend `smooth(6.5, 30)`, `TG = 560`, gorse/heath/rock colours (L877–889), `vTP/vTN` varyings and the cliff shader (L930–956, coast part only). Return `mesh` too (needed for mirror layers). |
| `src/scene/coast/sea.ts` | new | The sea (L1050–1113). `build(scene, ground, sunFlat)` → `{ sea, normals, wet }`. |
| `src/scene/coast/wet-road.ts` | new | `wetRoad(mat)` (L1214–1254): replaces our rain-ring `onBeforeCompile` in `road.ts` L98 for the coast. Returns `{ rt, mat, cam }`. |
| `src/scene/coast/storm-sky.ts` | new | The GLSL storm branch (L2541–2573) as an exported string, plus `stormUniforms()` (L2511 extras) and `aimStorm(u, sunFlat)` (L2699–2701). |
| `src/scene/weather.ts` | changed | `storm` weather (L2649); dome gets the storm uniforms and the `#STORM` branch; rain gets `uFine` (L2590–2596); `setWeather` refuses other weathers on the coast (L2655); return `dome` and `rainU`. |
| `src/scene/lens.ts` | changed | `uStorm`, `uBleach` uniforms, `hits()` (L2875–2892), L2955, L2964. Expose `lensU` in the return (coast step sets `uSpeed *= 0.3`, `uBleach`). |
| `src/scene/coast/coast.ts` | new | L3328–3393: lighthouses, ships, spray, posts, headlamp, lightning timing, both mirror renders. `build(parts)` → `{ step(dt), flash() }`. |
| `src/scene/road.ts` | changed | `build(..., coast)`: no roughness map, `envMapIntensity = 0.25` (L1254), and call `wetRoad` instead of the rain rings. |
| `src/audio/coast.ts` | new | Sea bed loop (`sound/sea.mp3`) and `thunder(delay, loud)` (L3358–3360). |
| `src/audio/wind.ts` | changed | `initAudio(christmas, coast)`; tyre gain × 0.4, rain gain × 0.12 on the coast (L5034–5035); start the coast audio. |
| `public/sound/sea.mp3` | new | Binary, see above. |
| `src/main.ts` | changed | `COAST = ENTRY.scenery.includes('coast')`; wire the modules; skip `pines.build` and `buildLights`; call the coast step in `frame()`. |
| `index.html` | changed | `<button data-p="coast">Atlantic Coast</button>` between Alps and Leckhampton in `#places` (L22). |
| `src/state.ts` | changed | Optional `flash?: () => void` hook. |
| `e2e/smoke.spec.ts` | changed | Add `'/?course=coast'` to `URLS`. |
| `e2e/coast.spec.ts` | new | Coast-specific checks (see Tests). |
| `docs/OPEN_ISSUES.md` | changed | Decisions (see Steps, last item). |

## Steps

Four phases. Each one ends with `npm run verify` green and its own commit.

### Phase 1: the course (road, ground, menu, lane, name)

1. Create `src/course/coast.ts`. Copy `coastR`, `coastY` from L502 and `LIGHTS` from L503 as typed functions. Add `coastControl(): [number, number, number][]` from L710 (`i < 60`, `[cos(a)*coastR(a), coastY(a), sin(a)*coastR(a)]`). This is the road ridden anticlockwise, sea on the left, as upstream.
2. In `tools/export-legacy-courses.ts` give `exportCourse` a fourth parameter `ctrl = valleyControl()` and pass it to `sampleRoad(legacy ? legacy.road : ctrl)`. In the `vite-node` block: if `process.argv.includes('coast')`, write only `exportCourse('coast', 0, null, coastControl())` to `public/courses/coast/course.json` and stop. Reason: the legacy `.js` files were deleted in f39c293, so the old path can no longer run. Run `npx vite-node tools/export-legacy-courses.ts coast` and commit the JSON. Keep `N = floor(len / 1.5)` as M5 decided.
3. `src/course/registry.ts`: widen `side` to `'left' | 'right' | 'middle'`, and `laneOf = c => c.side === 'middle' ? 0 : c.side === 'left' ? -1.75 : 1.75`. Upstream: `LANE = STILL || COAST ? 0 : -1.75` (L4323). Insert the entry second in `COURSES`, so the order matches the menu:
   `{ id: 'coast', name: 'the Atlantic Coast', version: 1, dataUrl: 'courses/coast/course.json', side: 'middle', scenery: ['coast'], region: 'Atlantic Coast' }`.
   `region` is the ride log's name (upstream `st.place`, L3483). The loading text becomes "Building the Atlantic Coast…" through `main.ts` L57; upstream says "Building the headland…" (L557). Keep ours.
4. `index.html` L22: add `<button data-p="coast">Atlantic Coast</button>` after the Alps button. `initPlaces` in `src/ui/menu.ts` L13 already sends any non-valley place to `?course=<id>`. The Christmas season button already disappears (no `chalets` tag).
5. `src/scene/coast/headland.ts`: `export function headlandH(x, z)` = the `if (COAST) { ... }` body of L795–808. Upstream `LIGHTS` comes from `course/coast.ts`.
6. `src/scene/terrain.ts`: add a `coast: boolean` parameter to `build` (L7). In `baseH` (L9) return `headlandH(x, z)` first when `coast`. In `terrainH` (L20) use `smooth(6.5, 30, n.d)` for the coast. `TG = coast ? 560 : 400` (L25). Colour loop (L56–59): `sn = 0`, `rk` per L887, gorse/heath lerp per L889 before `lerp(white, rk)` (ours does both in one line at L57; split it). Leave the triplanar shader for phase 2. Return `mesh` as well.
7. `src/main.ts`: `const COAST = ENTRY.scenery.includes('coast');` after L52. Pass it to `terrain.build`. Skip `pines.build` when `COAST` (upstream L1812). `buildLights` gets nothing then (no Christmas). Keep grass, pasture, clouds, dust: upstream keeps them for the coast.
8. `e2e/smoke.spec.ts`: add `'/?course=coast'` to `URLS` and update the comment.
9. `npm run verify`. The coast now loads as a headland under the golden sky. That is fine as an in-between state.

### Phase 2: storm sky, rain, lens, cliffs

10. `src/scene/coast/storm-sky.ts`: export `STORM_GLSL` (L2541–2573, the body inside `if (uStorm > 0.5) { ... }`), and `stormUniforms()` returning `uSunD, uG, uStorm, uFlash, uMoonD, uOri, uStars` (L2511). Export `aimStorm(u, sunFlat, sunAz)` doing L2699–2701 (`uG = grey(4.2, 1.5, 0.45)`, Orion at elevation 11.5° and azimuth `SUN_AZ + 172`, the moon at 15° and `SUN_AZ + 128`). `SUN_AZ` is `-24` in our `sky.ts` L8; return it from `sky.build` so it is not repeated.
11. `src/scene/weather.ts`: merge `stormUniforms()` into `domeU` (L25). In the dome fragment shader declare the new uniforms and wrap our sun-glow line in `if (uStorm > 0.5) { STORM } else <glow>` (upstream L2541 and L2574). Add `storm` to `WeatherName` and to `WEATHER` from L2649 (its `cloud`, `cLit`, `cDark`, `mote`, `rays`, `ground` fields: map only those our `Weather` type has; drop the rest). Add `uFine` to `rainU` (L64) and the three changed lines of the rain vertex shader (L2592, L2594, L2596). `setWeather` takes a `coast` flag: on the coast only `storm` is accepted (L2655). Return `dome` and `rainU`.
12. `src/ui/menu.ts` `initWeather`: on the coast remove all `#wx` buttons, hide `#wx`, and call `setWeather('storm', true)` (L2698, L2702). Also `S.sun.castShadow = false`, `rainU.uFine.value = 1`, and `aimStorm(...)`. Do this from `main.ts`.
13. `src/scene/lens.ts`: add `uStorm`, `uBleach` to `lensInit` (L39) and the shader declarations (L44). Paste `hits()` (L2875–2892) next to `drops()`. Add L2955 after our `dr` line (L79) and L2964 before the vignette. Return `lensU`.
14. `src/scene/terrain.ts`: add `vTP`, `vTN` varyings (L930–931) and the coast part of the cliff block (L939–956). We have no `ALPINE`, so the block is `${coast ? ... : ''}` with the alpine snow lines removed and the coast override (L952–956) applied directly.
15. `npm run verify`.

### Phase 3: sea, wet road, lighthouses, lightning

16. `src/scene/coast/sea.ts`: L1050–1113. Inputs: `scene`, the terrain's `H`, `TW`, `TS`, `sunFlat`, and our `U.time` for `uTime`. Upstream `canvas2d` and `MAX_ANISO`: use ours from `scene/util.ts` and `renderer.capabilities.getMaxAnisotropy()`. Return `{ sea, normals: wn, wet: seaWet }`. Upstream `st0.sea`/`st0.seaN`/`st0.seaWet` become these return values, not globals.
17. `src/scene/coast/wet-road.ts`: L1214–1254 as `wetRoad(mat)`. In `road.ts` `build` (L33), when `coast`, call `wetRoad(mat)` instead of our rain-ring `onBeforeCompile` (L98), set `mat.roughnessMap = null; mat.envMapIntensity = 0.25` (L1254), and return the `{ rt, mat, cam }` it makes. Our `vMapUv.x` across the road must run 0..1 edge to edge, as upstream (`wn += (abs(vMapUv.x - 0.5) - 0.27) * 0.3`). Check it in `road.ts` before pasting.
18. `src/scene/coast/coast.ts`: L3328–3393 as `build({ renderer, scene, camera, pose, road, ground, sea, roadWet, dome, lensU, hemi, hazeLum, rnd })`. Map: upstream `P[i]`, `R[i]`, `N` → our `road.P`, `road.R`, `road.n`; `meshH` → `ground.meshH`; `hash`, `canvas2d`, `rnd` → `scene/util.ts`; `uTime` → `U.time`; `body.position` (the bike) → the camera's world position (our `bars.rig` sits on the camera); `terrain` → `ground.mesh`; `audio`/`thunder` → `audio/coast.ts` (phase 4; until then a no-op); `st.portFlash` → the returned `flash()`. Keep `?calm` (L3361): no random lightning, for tests. Drop `window.orionAt`. Return `{ step, flash }`.
19. Layers: mirrors render layer 2 only. Enable layer 2 on the dome, terrain mesh, sea, lighthouses and ships (L3363). Grass, rain, riders and handlebars stay off it.
20. `main.ts` `frame()`: call `coast.step(dt)` after `post.aim` (it scales `uSpeed` down and sets `uBleach`), then `seaNormals.offset.set(t * 0.009, t * 0.016)` (L5080), then `post.composer.render()`. Set `st.flash = coast.flash`.
21. Save `built.coast = { lighthouses: 2, ships: 7, sprays }` for checking.
22. `npm run verify`. Expect the frame cost to rise: two extra half-resolution renders a frame.

### Phase 4: sound

23. Copy `public/sound/sea.mp3` (see Binary asset).
24. `src/audio/coast.ts`: `startCoast(audio)` fetches `sound/sea.mp3`, decodes, loops it at gain 1 through a gain node to `ac.destination`. On fetch or decode failure, log via `report` and stay silent. `thunder(delay, loud)` is L3358–3360 with `audio.amb` → `ac.destination` (we have no `amb` bus until plan 12).
25. `src/audio/wind.ts`: `initAudio(christmas, coast)`. In `startAudio` call `startCoast` when `coast`. In `update`: tyre gain × 0.4 and rain gain × 0.12 on the coast (upstream 0.175/0.125 × 0.4 and 0.012 instead of 0.1). Hand `thunder` to `coast.ts` (phase 3's no-op becomes real).
26. If plan 12 (world sounds) is in by then: drop `startCoast`, and add the coast bed `['sea', 1]` to its world table instead (L4248), with the bed not ducked by rain (L4280).
27. `docs/OPEN_ISSUES.md`: add decisions: coast is a course (`?course=coast`), not a theme; scenery tag `coast` gates the headland ground, the storm, the sea, the wet road and turns pines off; `side: 'middle'`; coast `course.json` has no terrain because the ground is generated, like the valley's.
28. `npm run verify`.

## Tests

Vitest:

- `src/course/coast.test.ts` (pure, covered by `src/course/**` in `PURE`, 90 %): `coastControl()` has 60 points and closes (first and last point about 6° apart); every point lies on `coastR` at its angle; `coastY` stays between 44 and 108 m; the two `LIGHTS` lie 300 m outside the road radius at angles 0.55 and 3.6.
- `src/course/registry.test.ts`: `courseById('coast').side === 'middle'`, `laneOf(courseById('coast')) === 0`, `scenery` contains `'coast'`; `COURSES[1].id === 'coast'` (menu order).
- `src/course/format.test.ts`: parse the committed `public/courses/coast/course.json` with `parseCourse(courseById('coast'), json, null)`; `heights` is null; `length` between 3500 and 4800 m.
- `tools/export-legacy-courses.test.ts`: `exportCourse('coast', 0, null, coastControl()).json` deep-equals the committed file.

Playwright:

- `e2e/smoke.spec.ts`: `'/?course=coast'` loads, draws (luma std dev > 8), and rides.
- `e2e/coast.spec.ts` (new), on `/?course=coast&calm`:
  - `ride.lane === 0`;
  - `ride.built.coast.lighthouses === 2` and `ride.built.coast.sprays > 0`;
  - `#wx` is hidden and has no buttons; `ride.weather('golden')` changes nothing (no error);
  - `ride.flash()` runs without page errors; the next frames still draw;
  - the course menu lists Alps, Atlantic Coast, Leckhampton Hill in that order and marks Atlantic Coast `on`.
- `e2e/first-frame-baseline.json`: unchanged. The first-frame test measures `/` only, and phases 1–4 do not touch the valley's path. If the valley's number moves anyway, re-run with `UPDATE_BASELINE=1` and say why in the commit.

## DESIGN.md impact

None for the UI. The only DOM change is one more `#places` button, which uses the existing button styles.
All upstream colours here are scene or canvas colours (lighthouse texture `#e4e1d8`, `#8a1d16`, `#12161c`; posts `0xe8e6de`, `0x111111`; glow gradients `rgba(255,255,255,…)`; headlamp `0xe6ecff`). They are exempt.

## window.ride / DOM IDs

- New: `ride.flash()` (optional, coast only): a lightning strike now. Upstream used `st.portFlash = true`. Add `flash?: () => void` to `src/state.ts`.
- New: `ride.built.coast` (counts).
- New DOM: `#places [data-p="coast"]`. No IDs change.
- `e2e/remote-hooks.spec.ts`: not affected. On the coast the phone remote's weather tap will be refused by `setWeather` (only `storm`), which is the wanted behaviour.
- Not taken: `window.orionAt`.

## Roadmap conflicts

- **M6a (new track format, HR/cadence)**: `course.json` gets new fields there. Re-export the coast with the same tool when the format changes. Coast has no `lat/lon` and no `origin`, so the ride file has no positions, like the valley.
- **M6b minimap**: the coast road is a closed loop and works. Nothing to do.
- **M6d Wienerwald**: will add a `URLS` entry and a menu button next to this one. No clash.
- **M7 title screen**: the course list there must include the coast, from `COURSES`.
- **M8 live riders**: the lane is 0 for everyone on the coast, so riders overlap more. Opponents in `core/opponents.ts` may need a small side offset there.
- **Plan 12 (world sounds)**: overlaps on the audio. See step 26. Plan 12 says not to copy `sea.mp3`; this plan overrides that only if adopted.
- **Plan 07 (loading screen)**: upstream shows "Building the headland…" for the coast (L368, L557). If plan 07 brings per-course messages, add the coast there.

## Risks

- **Size and cost.** Two extra scene renders per frame (road mirror and sea mirror at half resolution) plus the sea shader. Expect a clear frame-time drop on weak laptops and iPads. No quality switch exists upstream.
- **Smoke test luma.** The storm is dark. `lumaStdDev > 8` should hold (lit sea band, road light), but check it early in phase 2. If it fails, use `?calm` and a later frame, not a lower bar.
- **Lightning in tests.** Random flashes can change screenshots. Use `?calm` in every coast e2e test.
- **Shader paste against a different base.** Our `terrain.ts`, `road.ts`, `weather.ts`, `lens.ts` are trimmed copies of upstream from the fork point. The `.replace('#include <…>')` hooks assume three.js chunk names; we use the same three.js version, but check each replace hits (a silent miss gives a plain material). A quick guard: `if (!s.fragmentShader.includes(...)) report('coast', ...)`.
- **Road UVs.** The puddle placement uses `vMapUv.x` across the road. If our road strip UVs differ, puddles end up in the middle.
- **Weather type.** Upstream `WEATHER.storm` has fields our `Weather` type lacks (`cloud`, `cLit`, `cDark`, `mote`, `ground`, `expo`). Only port what our `stepWeather` reads, or the storm looks wrong (for example exposure 0.56 vs ours).
- **No rocks.** Upstream places 500 small boulders on the coast (L1036–1043). Our fork never had the alpine rocks, so they are left out.
- **Recommendation is "maybe"** because the course is a big visual extra with a real performance cost, and the roadmap (M6–M9) is about riding together, not new scenery.

## Acceptance

- `npm run verify` passes after each phase.
- `/?course=coast` opens on the headland with the sea on the left, at dusk, in a storm. No weather buttons.
- You ride the crown of the road (lane 0). The bike light falls ahead of you.
- The road shows the sky and the lighthouse lights in the puddles, with rain rings. The sea mirrors the sky and the moon, with surf and spray at the cliffs.
- Within half a minute (without `?calm`), lightning drains the colour, then thunder rolls 1–5 s later.
- Orion and stars show only in cloud gaps, never in the road or the sea.
- The sea recording plays after the first click or key. Road noise is clearly quieter than on the valley. Rain is nearly silent.
- The ride log shows "Atlantic Coast". The course menu lists it just under Alps.
