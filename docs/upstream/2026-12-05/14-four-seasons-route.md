# 14 The Four Seasons (country lane, one season per lap)

Recommendation: **maybe**. Effort: **L** (closer to XL if winter snow on the ground is wanted, see Step 9).

## Goal

A new course, "The Four Seasons": a 5.2 km, nearly flat country lane. It runs through an avenue of broadleaf trees and past a lake, a wheat field, a flower meadow, a lone tree on a knoll and a rape field. Each lap moves the year on by one season. Trees blossom, come into leaf, turn, drop their leaves and stand bare. Fields grow, ripen and get cut. Flowers come and go. The weather follows the year: a spring shower, autumn mist, the first snow. A sound loop plays for each season and crossfades into the next. Picked from the course menu, the lane always starts in autumn. The season buttons in Settings choose the start season. The lane has its own ghost and its own ride-log name.

## Upstream commits

- `e4f9b3a` The Four Seasons: the country lane from the film as a new route, each lap one season (+1012 lines, 4 textures, 4 mp3s).
- `18fd2c9` The Four Seasons always begins in autumn when chosen from the course menu.
- Later commits that touch it, none needed for this plan:
  - `0c31fc1` lap marker per course (finger post on the lane). We have no lap markers, so it is out of scope.
  - `85e80a0` "new course" card. Out of scope.
  - `3be2c23` loading screen. Out of scope.
  - `490e865` loading line. Our loading text is already `Building ${ENTRY.name}…` (`src/main.ts` L58).

**Premise correction.** Upstream does not select the lane with `?theme=`. It uses `?season=spring|summer|autumn|winter|<number>`. Any `?season` value builds the lane, and an unknown word parses to 0, which is spring. Ours: `?course=seasons` selects the lane, and an optional `&season=` sets the start, defaulting to autumn.

**Id choice: `seasons`, not `lane`.** Upstream `RIDE_ID` is `'seasons'` (L556). Our `ghostKey(course)` (`src/storage/keys.ts`) and `initRideLog(COURSE)` use the course id. With `seasons`, a rider's upstream ghost key `golden-hour-ride-ghost-seasons` lines up with ours. The URL is `/?course=seasons`.

## Upstream code (verbatim, 4ca39d8)

Extract the rest with `git show 4ca39d8:index.html | sed -n 'a,bp'`. When porting, fold every `COTS`, `ALPINE`, `XMAS`, `PORT`, `COAST` and `real` branch to `false`, and `SEASON`/`YEARLANE` to `true`. The lane code is full of those ternaries.

### Selection, start season, uniforms

upstream 4ca39d8:index.html L479–480 — ?season parsing comment
```js
// ?season=spring|summer|autumn|winter (or a number, 0 to 4): a country lane through the year. Each lap is one season: the trees come into
// blossom and leaf, turn, drop their leaves and stand bare under snow. SEASON is the point in the year the ride starts at.
```

upstream 4ca39d8:index.html L504–507 — SEASON start value, season uniforms, sun height
```js
const SEASON = COTS ? 1.5001 : (v => v !== null && !XMAS && !ALPINE && !PORT && !COAST && new URLSearchParams(location.search).get('course') !== 'leckhampton'
  ? ({ spring: 0.5, summer: 1.5, autumn: 2.55, winter: 3.6 }[v] ?? (parseFloat(v) || 0)) + 0.0001 : null)(new URLSearchParams(location.search).get('season'));
const uYear = { value: SEASON || 0 }, uSeasTint = { value: new V3(1, 1, 1) }, uSeasDry = { value: 0 }, uFlowers = { value: 0 }, uLitter = { value: 0 }, uLeafFall = { value: 0 }, uGround = { value: 0 }, uPetal = { value: 0 }, uDapple = { value: 0 };
const SUN_ELEV = XMAS ? 4.5 : ALPINE ? 17 : SEASON ? 14 : 11, SUN_AZ = -24;
```

upstream 4ca39d8:index.html L556–559 — ride id
```js
const YEARLANE = !!SEASON && !COTS, RIDE_ID = YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : COURSE;
if (COAST) $('loadmsg').textContent = 'Building the headland…';
if (PORT) $('loadmsg').textContent = 'Opening the gate…';
if (YEARLANE) $('loadmsg').textContent = 'Building the lane…';      // The Four Seasons: built like the valley, but its own place for laps, ghost and log
```

### Road definition (procedural; becomes course.json)

upstream 4ca39d8:index.html L715–717 — the lane's control points (rest of curve sampling L720–724 is identical to the valley, which tools/export-legacy-courses.ts sampleRoad() already reproduces)
```js
} else if (SEASON) for (let i = 0; i < 30; i++) {       // a quiet lane wandering through parkland and woods, nearly flat
  const a = i / 30 * Math.PI * 2, r = 770 + 95 * Math.sin(a * 2 + 0.4) + 60 * Math.sin(a * 5 + 1.7) + 28 * Math.sin(a * 9 + 0.3);
  ctrl.push(new V3(Math.cos(a) * r, 40 + 6 * Math.sin(a * 2 + 1) + 3 * Math.sin(a * 5), Math.sin(a) * r));
```

### Open country: where lake, wheat, meadow, lone tree and rape lie

upstream 4ca39d8:index.html L764–790 — OPEN table, POL, LAKE, LONE, featAt, openW, treeW, clearAt
```js
/* ---------- open country (four seasons) ---------- */
const OPEN = SEASON ? [[0.12, 0.21, 'lake'], [0.31, 0.42, 'wheat'], [0.51, 0.60, 'meadow'], [0.70, 0.81, 'tree'], [0.90, 1.0, 'rape']] : [];
const openAt = fr => OPEN.find(o => fr >= o[0] && fr < o[1]);
const featMid = k => { const o = OPEN.find(o => o[2] === k); return Math.floor((o[0] + o[1]) / 2 * N); };
const POL = SEASON ? (() => {                               // where a point is along the lane and how far outside it (the lane circles the origin)
  const B = 1440, ri = new Float32Array(B), ii = new Int32Array(B).fill(-1), bin = (x, z) => Math.floor(((Math.atan2(z, x) / 6.2831853 + 1) % 1) * B) % B;
  P.forEach((q, i) => { const b = bin(q.x, q.z); ri[b] = Math.hypot(q.x, q.z); ii[b] = i; });
  for (let k = 0; k < 2 * B; k++) { const b = k % B; if (ii[b] < 0) { ii[b] = ii[(b + B - 1) % B]; ri[b] = ri[(b + B - 1) % B]; } }
  return (x, z) => { const b = bin(x, z); return [ii[b], Math.hypot(x, z) - ri[b]]; };
})() : null;
const LAKE = SEASON ? (() => { const ic = featMid('lake'); let y = 1e9; for (let k = -110; k <= 110; k++) y = Math.min(y, P[(ic + k + N) % N].y); return { ic, y: y - 1.5, sd: 86, a: 150, b: 54 }; })() : null;
const lakeE = (x, z) => { const [i, sd] = POL(x, z), da = (((i - LAKE.ic) % N + N * 1.5) % N - N / 2) * 1.5; return Math.hypot(da / LAKE.a, (sd - LAKE.sd) / LAKE.b) + (fbm(x / 45 + 9, z / 45 + 2, 2) - 0.5) * 0.32; };
const LONE = SEASON ? (() => { const j = featMid('tree'), r = Math.hypot(P[j].x, P[j].z), sg = (P[j].x * sunFlat.x + P[j].z * sunFlat.z) > 0 ? 1 : -1, k = (r + sg * 78) / r; return { x: P[j].x * k, z: P[j].z * k }; })() : null;
const FZ = [0, 0, 0];
function featAt(x, z) {                                     // how much this spot is wheat field, flower meadow, rape field
  const [i, sd] = POL(x, z), fr = i / N, o = openAt(fr); if (!o) return FZ;
  const e = smooth(o[0], o[0] + 0.012, fr) * (1 - smooth(o[1] - 0.012, o[1], fr)), a = Math.abs(sd), k = o[2];
  const mead = e * smooth(7.5, 12, a) * (1 - smooth(130, 170, a));
  if (k === 'wheat') return [e * smooth(12, 20, a) * (1 - smooth(150, 185, a)), 0, 0];
  if (k === 'rape') return [0, sd < 0 ? mead : 0, sd > 0 ? e * smooth(12, 20, sd) * (1 - smooth(190, 235, sd)) : 0];
  if (k === 'meadow') return [0, mead, 0];
  return [0, mead * (k === 'lake' ? (sd < 0 ? 0.8 : 0) : 0.55), 0];
}
const openW = (x, z) => { if (!SEASON) return 0; const fr = POL(x, z)[0] / N, o = openAt(fr); return o ? smooth(o[0], o[0] + 0.012, fr) * (1 - smooth(o[1] - 0.012, o[1], fr)) : 0; };
const treeW = fr => { const o = OPEN.find(o => o[2] === 'tree'); return smooth(o[0] - 0.004, o[0] + 0.014, fr) * (1 - smooth(o[1] - 0.014, o[1] + 0.004, fr)); };
const uOpenT = { value: null };
const clearAt = (x, z) => { if (!SEASON) return false; if (lakeE(x, z) < 1.3) return true; if (Math.hypot(x - LONE.x, z - LONE.z) < 60) return true; const f = featAt(x, z); return f[0] > 0.15 || f[2] > 0.15; };
```

### Terrain for the lane

upstream 4ca39d8:index.html L809–810 — baseH branch: rolling fields
```js
  if (SEASON) return 40 + (fbm(x / 320 + 5, z / 320 + 9) - 0.5) * 28 + (fbm(x / 70, z / 70, 4) - 0.5) * 7     // rolling fields, soft wooded hills far off
    + smooth(1080, 1560, r) * (25 + fbm(x / 420 + 40, z / 420, 4) * 170);
```

upstream 4ca39d8:index.html L830–849 — shapeOpen, terrainH, open-mask texture
```js
function shapeOpen(x, z, h, rd) {                         // the lake's hollow and level banks, and the knoll the lone tree stands on
  const off = smooth(9, 22, rd), e = lakeE(x, z);
  if (e < 1.9) { h += (LAKE.y + 0.45 - h) * (1 - smooth(1.12, 1.9, e)) * 0.94 * off; h += (LAKE.y - 3.2 - h) * (1 - smooth(0.78, 1.06, e)) * off; }
  { const [pi, sd] = POL(x, z), wT = treeW(pi / N), a = Math.abs(sd);
    if (wT > 0) h += (P[pi].y - 0.6 + (fbm(x / 110 + 5, z / 110 + 9, 3) - 0.5) * 5 * smooth(10, 60, a) - h) * wT * (1 - smooth(90, 330, a)) * smooth(4, 12, a); }
  const dl = Math.hypot(x - LONE.x, z - LONE.z); if (dl < 140) h += 7.5 * Math.exp(-((dl / 44) ** 2)) * off;
  return h;
}
function terrainH(x, z) {
  if (PORT) return 0;
  const b = baseH(x, z), n = nearRoad(x, z);
  if (!n) return SEASON ? shapeOpen(x, z, b, 99) : b;
  const k = real ? smooth(6, 34, n.d) : ALPINE || COAST ? smooth(6.5, 30, n.d) : smooth(9, 62, n.d);     // a real hillside keeps its shape closer to the road
  let h = (n.y - 0.6) * (1 - k) + b * k;
  if (SEASON) h = shapeOpen(x, z, h, n.d);
  return h;
}
const TS0 = real ? real.size : 3200;
if (SEASON) { const W = 384, d = new Uint8Array(W * W * 4); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const v = Math.round(255 * openW((i + 0.5) / W * TS0 - TS0 / 2, (j + 0.5) / W * TS0 - TS0 / 2)); d.set([v, v, v, 255], (j * W + i) * 4); }
  const t = new THREE.DataTexture(d, W, W, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; uOpenT.value = t; }
```

### Season state machine and weather by season

upstream 4ca39d8:index.html L2704–2735 — season weathers, TINT, stepSeason
```js
let stepSeason = null;
if (SEASON) {
  WEATHER.spring = { ...WEATHER.golden, sun: 9, sunCol: [1, 0.86, 0.68], hemi: 3.3, fog: 0.001, dome: 0.3, domeZ: grey(0.3, 0.45, 0.8), mote: 1.3, rays: 1.7, expo: 0.41 };
  WEATHER.summer = { ...WEATHER.golden, sun: 11, sunCol: [1, 0.82, 0.56], hemi: 3.4, fog: 0.001, dome: 0.5, domeZ: grey(0.16, 0.36, 0.9), cLit: grey(2.4, 2.2, 2.0), mote: 1.6, rays: 2.0, expo: 0.42 };
  WEATHER.autumn = { ...WEATHER.golden, sunCol: [1, 0.8, 0.58], hemi: 3.3, fog: 0.0008, fogCol: [hz[0] * 1.02, hz[1] * 0.95, hz[2] * 0.85], dome: 0.9, domeH: grey(0.42, 0.66, 1.05), domeZ: grey(0.08, 0.27, 0.9), cloud: 0.35, rays: 1.1, mote: 1.6, expo: 0.44 };
  WEATHER.shower = { ...WEATHER.rain, sun: 1.2, sunCol: [1, 0.9, 0.78], hemi: 5.6, fog: 0.0013, fogCol: grey(0.6, 0.64, 0.68), domeH: grey(0.62, 0.66, 0.7), domeZ: grey(0.42, 0.46, 0.52), cLit: grey(0.7, 0.73, 0.78), rough: 0.36, tint: 0.72, ground: 0.8, expo: 0.47 };   // a soft spring shower: grey but bright, the lane shining
  WEATHER.automist = { ...WEATHER.mist, sun: 6, sunCol: [1, 0.78, 0.55], fog: 0.0062, mote: 1.6, rays: 2.0, expo: 0.36 };                 // an autumn morning: low sun through mist
  WEATHER.firstsnow = { ...WEATHER.alpsnow };
  WEATHER.winter = { ...WEATHER.golden, sun: 8, sunCol: [1, 0.78, 0.6], hemi: 3.0, fog: 0.0009, mote: 0.5, settle: 1 };
  const TINT = [[0.8, 1.12, 0.75], [0.92, 1.02, 0.85], [1.15, 0.95, 0.75], [1.1, 0.95, 0.8]];
  let cur = null, d0 = null;
  stepSeason = () => {
    if (d0 === null) d0 = st.dist;
    const y = COTS ? SEASON : (SEASON + (st.dist - d0) / LEN) % 4; uYear.value = y;
    const f = (y + 3.5) % 4, a = Math.floor(f), w = smooth(0, 1, f - a), A = TINT[a % 4], B = TINT[(a + 1) % 4];
    uSeasTint.value.set(A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w, A[2] + (B[2] - A[2]) * w);
    uSeasDry.value = (0.2 + 0.25 * smooth(2.75, 3.0, y)) * smooth(1.9, 2.5, y) + (y < 0.5 ? 0.45 * (1 - smooth(0, 0.45, y)) : 0);
    uFlowers.value = smooth(0.1, 0.6, y) * (1 - smooth(1.7, 2.25, y));
    uLitter.value = y < 1 ? 0 : smooth(2.1, 2.7, y) * (1 - smooth(3.08, 3.3, y));
    const petal = smooth(0.28, 0.5, y) * (1 - smooth(0.8, 1.05, y));                  // blossom coming down in spring
    uPetal.value = y < 1.5 ? 1 : 0; uGround.value = Math.max(uLitter.value, petal * 0.32);
    uLeafFall.value = (smooth(2.15, 2.5, y) * (1 - smooth(2.95, 3.15, y)) + petal * 0.5) * (1 - 0.93 * openW(camera.position.x, camera.position.z));
    uCover.value = y < 2 ? smooth(0.08, 0.8, y) : 1 - smooth(2.5, 2.99, y);
    uDapple.value = uCover.value * (y < 2 ? 0.9 : 1.3) * (1 - smooth(2.9, 3.05, y));
    uSunV.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    if (st0.bales) st0.bales.visible = y > 2.1 && y < 2.86;
    st0.leafLum.value = hazeLum * (0.22 + 0.55 * uSunAmt.value);
    const name = y > 0.58 && y < 0.72 ? 'shower' : y > 2.04 && y < 2.22 ? 'automist' : y < 1 ? 'spring' : y < 2 ? 'summer' : y < 3.03 ? 'autumn' : y < 3.3 ? 'firstsnow' : y < 3.9 ? 'winter' : 'spring';
    if (!COTS && name !== cur) { setWeather(name, cur === null); cur = name; }
  };
}
// The Cotswold day: the sun comes up on one side of the sky and goes down on the other, and the light follows it. ?day=0..1 picks the hour;
```

### setWeather gate (seasonal names have no #wx button)

upstream 4ca39d8:index.html L2654–2656 — setWeather
```js
function setWeather(name, instant) {
  if (!WEATHER[name] || !(SEASON || ALPINE || (PORT && name === 'port') || (COAST && name === 'storm') || document.querySelector(`#wx [data-w="${name}"]`))) return;   // only the weathers this season offers (the lane and the high pass bring their own)
  wxTarget = WEATHER[name];
```

### Menu wiring (place list, season buttons, autumn default from 18fd2c9)

upstream 4ca39d8:index.html L582–600 — places and season
```js
// Place is where you ride, season is what the land looks like, weather is the sky on top. Place and season are built
// when the page loads, so choosing either reloads; weather changes at once. Christmas is a course of its own: the Alps at Christmas.
{
  const PLACE = real ? 'leckhampton' : YEARLANE ? 'seasons' : PORT ? 'port' : COAST ? 'coast' : GAME ? 'presents' : XMAS ? 'xmas' : 'alps', list = $('places');
  const go = (place, look) => { location.search = place === 'port' ? '?theme=port' : place === 'coast' ? '?theme=coast' : place === 'leckhampton' ? '?course=leckhampton' : place === 'seasons' ? '?season=' + (look in YEAR ? look : 'autumn') : place === 'xmas' ? '?theme=christmas' : place === 'presents' ? '?theme=christmas&game=presents' : ''; };
  const YEAR = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
  if (!PORT) list.querySelector('[data-p="port"]').remove();      // Night Shift is put away for now: not offered, though ?theme=port still opens it
  for (const b of list.children) {
    if (b.dataset.p === PLACE) { b.classList.add('on'); $('course').textContent = b.textContent + ' ▾'; }
    b.addEventListener('click', () => { if (b.dataset.p === PLACE) list.hidden = true; else go(b.dataset.p, 'autumn'); });   // the lane always begins in autumn, like the film
  }
  $('course').addEventListener('click', () => { list.hidden = !list.hidden; $('course').setAttribute('aria-expanded', !list.hidden); });
  if (PLACE === 'port') $('wx').hidden = true;            // the port has one weather: a wet night
  else if (PLACE === 'seasons') {                             // on the lane you choose where in the year the ride begins; each lap moves on one season
    const began = Object.keys(YEAR)[Math.floor(SEASON) % 4];
    $('season').hidden = false;
    $('season').replaceChildren(...Object.entries(YEAR).map(([k, name]) => { const b = document.createElement('button'); b.dataset.s = k; b.textContent = name; b.classList.toggle('on', k === began); b.addEventListener('click', () => { if (k !== began) go('seasons', k); }); return b; }));
    $('wx').hidden = true;                               // the weather follows the year here: a spring shower, autumn mist, the first snow
  }
```

### Per-season sound

upstream 4ca39d8:index.html L4243–4246 — sound buffer loader
```js
const snd = { world: true, music: false, wv: 0.6, mv: 0.5, bufs: {}, emit: null, mus: { next: 0, last: -1, live: [] }, spose: mkPose() };
try { const k = JSON.parse(localStorage.getItem(SND_KEY)); if (k) for (const f of ['world', 'music', 'wv', 'mv']) if (typeof k[f] === typeof snd[f]) snd[f] = k[f]; } catch {}
const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.ac.decodeAudioData(b)).catch(() => null);
// where each sound lives: [file, how far round the course (0 to 1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud]
```

upstream 4ca39d8:index.html L4247–4250 — WORLD (the lane has no positional sounds)
```js
const WORLD = XMAS || SEASON || ALPINE || PORT ? { bed: null, at: [] }
  : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
  : real ? { bed: ['skylark', 0.15], at: [['church', 0.04, -1, 320, 620, 1]] }
  : { bed: ['birds', 0.5], at: [['stream', 0.18, 1, 12, 130, 0.5], ['cowbells', 0.45, -1, 70, 300, 0.75], ['pines', 0.62, 1, 14, 150, 0.35], ['church', 0.85, -1, 320, 620, 1]] };
```

upstream 4ca39d8:index.html L4251–4261 — startWorld incl. the four season loops
```js
function startWorld() {
  const ac = audio.ac, bus = ac.createGain(); bus.gain.value = 0; bus.connect(ac.destination);
  const mk = (name, x, z, range, gain) => {
    const g = ac.createGain(), pan = ac.createStereoPanner(); g.gain.value = 0; g.connect(pan).connect(bus);
    sndBuf(name).then(buf => { if (!buf) return; const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(g); src.start(); });
    return { name, x, z, range, gain, g, pan };
  };
  const list = WORLD.at.map(([name, f, side, off, range, gain]) => { const q = at(f * LEN, snd.spose); return mk(name, q.p.x + q.r.x * side * off, q.p.z + q.r.z * side * off, range, gain); });
  if (real) for (const [x, z] of (st.built.spots || []).slice(st.built.fields || 0).sort((a, b) => b[2] - a[2]).slice(0, 3)) list.push(mk('sheep', x, z, 190, 0.5));   // the three biggest flocks
  snd.emit = { bus, list, bed: WORLD.bed && mk(WORLD.bed[0], 0, 0, 0, WORLD.bed[1]) };
  if (YEARLANE) snd.emit.year = [['spring', 0.5], ['summer', 0.45], ['autumn', 0.4], ['winter', 0.22]].map(([n, g]) => mk('season-' + n, 0, 0, 0, g));   // the lane: a sound for each season
```

upstream 4ca39d8:index.html L4281–4281 — season crossfade gain
```js
    if (e.year) e.year.forEach((b, k) => { const d = Math.abs(((uYear.value - (k + 0.5)) % 4 + 6) % 4 - 2); b.g.gain.setTargetAtTime(b.gain * Math.max(0, Math.min(1, 1.6 - d * 1.6 + 0)) * (1 - 0.7 * wx.rain), t, 1.5); });   // each season's sound is full through its own lap and crosses into the next over the turn of the season
```

### Scenery mode plan

upstream 4ca39d8:index.html L4658–4658 — SCENE_PLAN: the lane keeps golden; the season drives weather
```js
const SCENE_PLAN = SEASON ? [['golden', 1e9]] : ALPINE ? [['alpine', 260], ['snow', 200], ['alpine', 180], ['mist', 70], ['golden', 110]] : XMAS ? [['snow', 280], ['mist', 100], ['snow', 180], ['golden', 95]] : [['golden', 200], ['mist', 110], ['rain', 130], ['overcast', 70], ['golden', 90]];
```

### Upstream HTML

upstream 4ca39d8:index.html L248, L262
```html
  <div id="places" hidden><button data-p="alps">Alps</button><button data-p="xmas">Alps at Christmas</button><button data-p="presents">Present Run 🎁</button><button data-p="coast">Atlantic Coast</button><button data-p="leckhampton">Leckhampton Hill</button><button data-p="seasons">The Four Seasons</button><button data-p="port">Night Shift</button></div>
    <div class="stack"><span class="k">Begin in</span><div class="seg" id="season" hidden title="Where in the year the ride begins. Each lap moves on one season. Changing it reloads the ride."></div></div>
```

### Line ranges for the rest (extract, do not retype)

| Lines (4ca39d8:index.html) | What | Goes to |
|---|---|---|
| 443–444 | load `rough_wood_*` (fence) and `bark_brown_02_*` (trunks), with a fallback to null | `scene/util.ts` `loadImages` (optional images) |
| 610–664 | `seasTint(mat, verge)` (grass and ground colour, dryness) and `litterize(mat, mode)` (leaves and petals lying on road, verge and ground, sun dapple) | `scene/seasons.ts` |
| 873 | per-vertex `aFeat` (wheat, meadow, rape) on the terrain geometry | `scene/terrain.ts` (lane only) |
| 960–990 | terrain shader: wheat soil to green to gold to stubble to plough, rape yellow, meadow flowers | `scene/seasons.ts` (hook on `ground.mat`) |
| 991, 1270, 1272, 1308 | where `seasTint`/`litterize` are applied: terrain, road, shoulder, verge grass | the same calls in `main.ts` after the builders, lane only |
| 995–1017 | the lake: water mesh, still reflective water, ice in winter | `scene/seasons.ts` |
| 1310–1339, 1355–1377 | `scats`: flower and fallen-leaf scatter cards along the lane | `scene/seasons.ts` |
| 1461, 1478, 1490–1500, 1521 | meadow grass (our `scene/pasture.ts`) reads `uFeat` and `uYear` to colour wheat and rape stalks | `scene/pasture.ts` (lane branch) |
| 1909 | pines: none within 110 m of the lane or in clearings, forest threshold 0.63 | `scene/pines.ts` L106–109 |
| 1939–2261 | broadleaf trees (leaf texture, per-leaf turn and fall timing, instanced crowns, bark), placement in avenues, open views and woods (2121–2200), post-and-rail fence (2202–2235), falling leaves and petals (2236–2260), bales `st0.bales` | `scene/seasons.ts` |
| 2717–2727 | the dial formulas (already quoted above) | `core/seasons.ts` |
| 3483 | `st.place = 'The Four Seasons'` | registry `name` |
| 4693 | course card text: "A country lane through the year. Each lap is one season." | not needed (we have no card) |

Our fork has none of these upstream helpers: `uSettle`/`snowify` (14 sites), `alpsnow`, `roadGrey`, `uLeafLum`, `st0.bales`, `sndBuf`/`startWorld`. We do have `canvas2d`, `smooth`, `fbm`, `rnd` and `imgTex` in `src/scene/util.ts`, `meshH` on `Terrain` in `src/scene/terrain.ts`, and `uSunAmt` in `scene/terrain.ts`.

### Binary assets (pin to 4ca39d8)

Each of the four mp3s is a different blob, even though they are all the same size.

| Upstream path | Bytes | Our path |
|---|---|---|
| `4ca39d8:assets/bark_brown_02_diff_1k.jpg` | 659592 | `public/textures/bark_brown_02_diff_1k.jpg` |
| `4ca39d8:assets/bark_brown_02_nor_gl_1k.jpg` | 1015623 | `public/textures/bark_brown_02_nor_gl_1k.jpg` |
| `4ca39d8:assets/rough_wood_diff_1k.jpg` | 567074 | `public/textures/rough_wood_diff_1k.jpg` |
| `4ca39d8:assets/rough_wood_nor_gl_1k.jpg` | 790334 | `public/textures/rough_wood_nor_gl_1k.jpg` |
| `4ca39d8:assets/sound/season-spring.mp3` | 360848 | `public/sound/season-spring.mp3` |
| `4ca39d8:assets/sound/season-summer.mp3` | 360848 | `public/sound/season-summer.mp3` |
| `4ca39d8:assets/sound/season-autumn.mp3` | 360848 | `public/sound/season-autumn.mp3` |
| `4ca39d8:assets/sound/season-winter.mp3` | 360848 | `public/sound/season-winter.mp3` |

```sh
mkdir -p public/sound
for n in bark_brown_02_diff_1k bark_brown_02_nor_gl_1k rough_wood_diff_1k rough_wood_nor_gl_1k; do git show 4ca39d8:assets/$n.jpg > public/textures/$n.jpg; done
for s in spring summer autumn winter; do git show 4ca39d8:assets/sound/season-$s.mp3 > public/sound/season-$s.mp3; done
```

The textures are Poly Haven (CC0), like our other `textures/`. The README diff gives no credit for the mp3s. Ask the upstream author where they come from before shipping.

## Target files

| Path | New/changed | What |
|---|---|---|
| `tools/export-seasons-course.ts` (+ `.test.ts`) | new | Writes `public/courses/seasons/course.json` from upstream L715–717, using `sampleRoad` from `tools/export-legacy-courses.ts`. |
| `public/courses/seasons/course.json` | new | Format 2, `terrain: null`, `osm: null`, `features: {}`, `start: 0`, `credit: ''`. |
| `src/course/registry.ts` | changed | Add the `seasons` entry. |
| `src/core/seasons.ts` (+ `.test.ts`) | new, pure | Start season, year from distance, dials, weather name, season gains. Already covered by the `src/core/**` glob in PURE. |
| `src/scene/seasons.ts` | new | Lake, broadleaf trees, fence, scatter, falling leaves, field shader, `seasTint`/`litterize`. `update(dials, camera)` sets uniforms. |
| `src/scene/terrain.ts` | changed | Lane `baseH` (L809–810), `shapeOpen` in `terrainH`, `aFeat` attribute. Needs the open-country geometry. |
| `src/scene/open-country.ts` | new | `OPEN`, `POL`, `LAKE`, `LONE`, `featAt`, `openW`, `treeW`, `clearAt` (L764–790), built from `road`. Uses `fbm`, so it is not pure. |
| `src/scene/pines.ts` | changed | Lane rule from L1909. |
| `src/scene/pasture.ts` | changed | Wheat and rape stalk colours (L1490–1500, 1521). |
| `src/scene/weather.ts` | changed | Seven season weathers. Seasonal names skip the `#wx` button check. |
| `src/scene/util.ts` | changed | Optional bark and wood images. |
| `src/audio/seasons.ts` | new | Fetch and loop the four mp3s, gains from `core/seasons.ts`. |
| `src/audio/wind.ts` | changed | Start the season loops in `startAudio` when on the lane, and step them in `update`. |
| `src/ui/menu.ts` | changed | `initPlaces`: lane URL, autumn default, four season buttons. Hide `#wx` on the lane. |
| `index.html` | changed | `<button data-p="seasons">The Four Seasons</button>` in `#places`. |
| `src/main.ts` | changed | Wire it all behind `ENTRY.scenery.includes('seasons')`. |
| `e2e/smoke.spec.ts`, `docs/designs/group-riding.md` (Z1 and L617) | changed | Add `/?course=seasons`. |
| `docs/OPEN_ISSUES.md` | changed | Record the decisions (id, winter without lying snow). |

## Steps

1. **Assets.** Run the fetch commands above.
2. **Export tool.** The run block in `tools/export-legacy-courses.ts` still reads the deleted `public/courses/legacy/*.js`, so do not rerun it. Write `tools/export-seasons-course.ts`:
   - `seasonsControl()` holds the 30 control points from L715–717, as a `[number, number, number][]` like `valleyControl()`.
   - Call `exportCourse('seasons', 0, null)`, but generalise its first line to `sampleRoad(legacy ? legacy.road : ctrl)`. The smallest change is an optional `ctrl` parameter defaulting to `valleyControl()`.
   - Write `public/courses/seasons/course.json`. Run it with `npx vite-node tools/export-seasons-course.ts`.
   - The length should be about 5.2 km. The test asserts 5000–5400 m.
3. **Registry.** Add `{ id: 'seasons', name: 'The Four Seasons', version: 1, dataUrl: 'courses/seasons/course.json', side: 'left', scenery: ['seasons'], region: 'The Four Seasons' }`. Upstream `LANE = -1.75` applies, so `side: 'left'`. Extend the `scenery` doc comment.
4. **Pure season module `src/core/seasons.ts`.** It is a port of L504–505, L596, L2717–2727 and L4281. It holds no three.js and no DOM.
   - `startYear(param: string | null): number`. `null` gives autumn, so `2.5501`. A known word maps through `{spring:0.5, summer:1.5, autumn:2.55, winter:3.6}`. Anything else is `parseFloat(v) || 0`. Always add `+ 0.0001`. Upstream turns a missing value into "not the lane". For us, the course id decides that, and a missing value means autumn, as in 18fd2c9.
   - `startKey(y0) = ['spring','summer','autumn','winter'][Math.floor(y0) % 4]`, which is upstream `began`.
   - `yearAt(y0, dist, d0, len) = (y0 + (dist - d0) / len) % 4`.
   - `dials(y)` returns `{ tint: [r,g,b], dry, flowers, litter, petal, petalOn, ground, leafFall, cover, dapple, bales }`, using exactly the L2719–2727 formulas. `leafFall` comes back before the camera factor `(1 - 0.93 * openW(camera))`, which `scene/seasons.ts` applies. Copy `smooth` from `scene/util.ts` L20 into the module, or move it to `core/`. A pure module must not import `scene/`.
   - `weatherFor(y)` is the L2726 chain, giving `'shower'|'automist'|'spring'|'summer'|'autumn'|'firstsnow'|'winter'`.
   - `seasonGains(y, rain)` returns four numbers: the L4281 envelope × base gains `[0.5, 0.45, 0.4, 0.22]` × `(1 - 0.7 * rain)`.
   - Upstream `uYear` maps to a uniform held by `scene/seasons.ts`. Upstream `st.dist` is our `st.dist` (`src/state.ts`), and `LEN` is our `road.len`. Take `d0` on the first frame, as upstream does.
5. **Open-country geometry `src/scene/open-country.ts`.** Port L764–790 as `openCountry(road, sunFlat)`. Upstream `P`, `N` map to our `road.P`, `road.n`, and `smooth`/`fbm` come from `scene/util.ts`. Build it once in `main.ts` and pass it to terrain, pines, pasture and seasons.
6. **Terrain.** In `scene/terrain.ts` `build`, add an optional `open` parameter. When it is set:
   - `baseH` returns the L809–810 formula.
   - `terrainH` applies `shapeOpen` (L830–838) both with and without `n`, as at L841 and L844.
   - Build the open-mask `DataTexture` (L848–849) and the `aFeat` attribute (L873).

   Our grid is the same: `TS = 3200`, `TG = 400`.
7. **Scene `src/scene/seasons.ts`.** Port L610–664, 960–990, 995–1017, 1310–1377 and 1939–2261, with `if (SEASON)` removed and the other themes folded away.
   - Export `build(scene, road, ground, verge, tarmac, open, img)` returning `{ update(d: Dials, y: number, camera, sun) }`.
   - `update` sets the uniforms upstream `stepSeason` sets: `uYear`, `uSeasTint`, `uSeasDry`, `uFlowers`, `uLitter`, `uPetal`, `uGround`, `uLeafFall`, `uCover`, `uDapple`, `uSunV`, bales visibility and leaf lum.
   - Call it from the frame loop after `sky2.stepWeather`.
   - Keep the builder order so the seeded `rnd()` stays stable. The lane builders only run on the lane, so the valley and Leckhampton draws do not shift. Run them after `pines.build`, where upstream runs L1939.
8. **Pines and pasture.**
   - Pines: in `scene/pines.ts` L106–109, add the lane rule: skip when `d < 110 || open.clearAt(x, z)`, else require `forest > 0.63`, with no near-road random pines.
   - Pasture: in `scene/pasture.ts`, add the `uFeat` and `uFdYear` branch from L1478 and L1490–1500, and the `vFdC` hook from L1521. In that hook, `uSettle` folds to `0.`.
9. **Weather.** In `scene/weather.ts`:
   - Add the seven season weathers from L2706–2712 to `WEATHER` and widen `WeatherName`.
   - `firstsnow` maps to our existing `snow`, not `alpsnow`, which we lack.
   - Drop `settle` from `winter`. **Decision:** winter ships without lying snow. Porting `uSettle`/`snowify` means 14 sites plus `alpsnow`, which is a separate job. Winter still gets bare trees, ice on the lake (the L995–1017 shader keys off `uYear`), falling snow during the first-snow stretch and the winter tint.
   - Change the `setWeather` gate (L70) so a season name is allowed without a `#wx` button, as upstream L2655 does. A small set `SEASONAL` is enough.
   - The frame loop calls `setWeather(weatherFor(y), first)` only when the name changes.
10. **Sound.** Add `src/audio/seasons.ts`:
    - `startSeasons(a: Audio)` fetches `sound/season-<n>.mp3`, decodes it, and loops each through its own gain node. This is the core of upstream `sndBuf` + `mk` (L4245, L4252–4256). A failed fetch is silent, as upstream.
    - `stepSeasons(y, rain)` sets gains from `seasonGains` with `setTargetAtTime(..., 1.5)`.
    - In `audio/wind.ts`, add a `seasons` flag to `initAudio`. `startAudio` calls `startSeasons`, and `update` takes `y`.
    - Upstream's sound switch and volume prefs (`golden-hour-ride-sound`) are not ported. We have no sound settings, which is a separate feature.
11. **Menu.** In `ui/menu.ts` `initPlaces`:
    - When `courseId === 'seasons'`, `go` builds `?course=seasons`. A course-list click always lands in autumn (18fd2c9), because no `season` parameter means autumn.
    - Replace the children of `#season` with four buttons (`data-s` spring|summer|autumn|winter), as at L598. Mark the start key as on. A click on another goes to `?course=seasons&season=<k>`.
    - Hide `#wx` on the lane.
    - Christmas is already removed for courses without `chalets`.
    - Add the `#places` button in `index.html`.
12. **main.ts.**
    - `const SEASONS = ENTRY.scenery.includes('seasons')`, and `const y0 = SEASONS ? startYear(params.get('season')) : null`.
    - Build `open` before `terrain.build`.
    - Upstream uses sun elevation 14 instead of 11 (L507). That needs a `sky.build` parameter. Optional, low priority.
    - Scenery mode on the lane does not use `SCENE_PLAN`, because the season drives the weather (L4658).
13. **Docs.**
    - In group-riding.md, add `?course=seasons` to the Z1 list (L58) and the M1 test URL list (L617).
    - Add `'/?course=seasons'` to `URLS` in `e2e/smoke.spec.ts` L7.
    - In OPEN_ISSUES.md, note the id, the URL scheme and that winter has no lying snow.

## Tests

- `src/core/seasons.test.ts`. It is under `src/core/**`, so the 90 % gate applies automatically.
  - `startYear`: null gives 2.5501, `'winter'` gives 3.6001, `'2'` gives 2.0001, `'junk'` gives 0.0001.
  - `startKey` gives 'autumn' for 2.5501, and wraps for 4.2.
  - `yearAt`: exactly one lap adds 1, and 1.6 laps from 3.6 wrap to 1.2.
  - `weatherFor` at each edge: 0.58/0.72 shower, 2.04/2.22 automist, 3.03 autumn→firstsnow, 3.3 firstsnow→winter, 3.9 winter→spring, and 0.99/1.0 spring→summer.
  - `dials`: `flowers` is 0 at y = 0 and about 1 at y = 1; `litter` is 0 below 1; `bales` is true only in 2.1–2.86; `cover` is 1 at 2.0.
  - `seasonGains`: at y = 2.5 autumn is full and the others are 0. At a season turn two are non-zero. Rain = 1 scales by 0.3.
- `tools/export-seasons-course.test.ts`:
  - `parseCourse(courseById('seasons'), json, null)` passes.
  - `length` is in 5000–5400.
  - Points are about 1.5 m apart.
  - `y` lies within 40 ± 10.
- `src/course/registry.test.ts`: `courseById('seasons').scenery` contains `'seasons'`.
- e2e:
  - `e2e/smoke.spec.ts` gains `/?course=seasons`, so it loads, distance rises at 200 W, Stop shows the summary, and the TCX parses. The TCX `<Notes>` reads "Golden Hour Ride, The Four Seasons".
  - New `e2e/seasons.spec.ts` (gate project):
    - `/?course=seasons` shows `#season .on` = "Autumn" and `#wx` hidden.
    - Clicking "Spring" navigates to `?course=seasons&season=spring`.
    - Choosing The Four Seasons from `#places` on `/` lands on `?course=seasons` with Autumn on.
    - Use the existing load helpers in `e2e/fixtures/`.

## DESIGN.md impact

None. The UI reuses the existing `#places` buttons and the existing `#season` segmented control in `#menu`, so no new CSS. Upstream's `.seg`/`.stack` wrappers are not adopted. All new colours (leaves, wheat, rape, lake, bark, fence) are scene and shader colours, which are exempt.

## window.ride / DOM IDs

- No new `window.ride` hooks are needed. Optionally add `st.year` (current `y`) so e2e and diag can read the season. If added, list it in `src/state.ts` and `e2e/remote-hooks.spec.ts`.
- `#season` children change on the lane: four buttons instead of summer/christmas.
- `#places` gains `[data-p="seasons"]`.
- `#wx` is hidden on the lane, so `remote-laptop.js` weather commands do nothing there. Upstream behaves the same way.

## Roadmap conflicts

- **M6a (new track format):** the lane gets `lat`/`lon: null` and no `origin`, like the valley, so it is unaffected.
- **M6b minimap:** the lane is a near-circle of about 770 m radius, so it fits the generic road outline. Lake and fields could be drawn later.
- **M7 title screen:** the course list must include `seasons`. Season start is a URL parameter, so the title screen needs only the course.
- **M8 live riders:** the season follows each rider's own `st.dist`, so two riders on the lane see different seasons. **Accepted:** the season is local scenery, and positions stay correct. If shared seasons are wanted later, derive `y` from wall-clock time or the leader's distance.
- **Weather voice and remote:** `initVoice(setWeather, …)` and `initController(setWeather)` may set a weather by name. On the lane the season overrides it at the next season change. That matches upstream, where `#wx` is hidden.

## Risks

- **Size.** About 600 lines of dense shader and three.js code to port by hand-folding ternaries. Performance on weaker GPUs is unknown: 14000 leaf cards, 4500 flowers, 2600 falling leaves and instanced broadleaf crowns. Check FPS in `?diag`.
- **Seeded order.** If a lane-only builder is placed before an existing one, nothing changes for the valley. But if a shared builder gets a new `rnd()` call outside a lane branch, valley and Leckhampton scenery shifts. Guard every new `rnd()` with the lane flag.
- **Winter without lying snow** looks weaker than upstream. Lying snow needs a later `uSettle` port.
- **Licence:** the mp3s' source is unknown (see Assets).
- **Bundle:** about 4.5 MB of new static assets, all in `public/` and not bundled. They load only on the lane: the images optional in `loadImages`, the sounds after the first gesture.

## Acceptance

- `npm run verify` passes. That covers typecheck, lint, vitest with the core coverage gate (`core/seasons.ts` ≥ 90 %), build, and Playwright `gate`, including the new smoke URL and `e2e/seasons.spec.ts`.
- Manual check on `/?course=seasons`:
  - The lane starts in autumn with turning leaves and leaves falling.
  - Use `skip` or `st.goNear` to ride one lap (5.2 km). It turns to the first snow, then winter: bare trees and an iced lake.
  - Another lap brings blossom and a spring shower, then summer with flowers, a green and then gold wheat field, and the rape in bloom in spring.
  - The season sound crossfades at each season turn.
  - The season buttons restart in the chosen season.
  - The valley and Leckhampton look unchanged in screenshots before and after.
