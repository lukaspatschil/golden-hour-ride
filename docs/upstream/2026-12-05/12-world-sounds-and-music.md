# 12 World sounds and music

Recommendation: **maybe** (licence must be cleared first). Effort: **M**.

## Goal

The rider hears recorded world sounds placed on the road: birdsong under everything, a stream at one bend, cowbells in one meadow, pines, a far church bell; on Leckhampton a skylark, the church and sheep at the three biggest flocks. Each loop gets louder as you ride up to it and sits on its side of the road. An optional slow music piece loops without a jump (golden or Christmas). Settings get a **Sound** section with a World slider and a Music slider; sliding to 0 turns that layer off. Voice: "music on", "music off". The World slider also scales wind, tyres and rain, and World off silences them. The road (tyre) sound is halved.

## Upstream commits

- `722d006` World sounds and looping music, made in ElevenLabs, with switches, volumes and voice
- `ff80d91` Balance the world sounds against the wind and the music
- `49ed71b` Halve the road sound, so it sits under the wind at every speed (the Christmas ride stays as it was)
- `5ccb162` The World slider now turns every world sound: wind, tyres, rain and thunder as well as the recordings
- `3432f80` World sounds off now silences wind, tyres, rain and thunder too

Out of scope:
- `c34c131` phone Sound sheet: needs the phone relay, which is unhosted (OPEN_ISSUES "Phone shifter relay unhosted").
- `assets/sound/season-*.mp3` (4 × 360848 B) and `assets/sound/sea.mp3` (264926 B): they belong to upstream routes we do not have (the seasons lane `YEARLANE`, the coast `COAST`). Do not copy them. Drop the `sea` line from `tools/make-sounds.mjs` and `tools/finish-sounds.sh` when copying.
- Other `snd.world` gates upstream (`lapBell` L4181, `ding`/`sparkle`/`thud`/`whoops` L4753–4828) belong to features we do not have. If those are adopted later, gate them on `soundState().world` too.

## Upstream code (verbatim, 4ca39d8)

### Binary assets

All under `assets/sound/` upstream, target `public/sound/` here (Vite serves `public/` at the root, so the URL is `sound/<name>.mp3`).

| upstream (pin) | bytes | target |
|---|---|---|
| `4ca39d8:assets/sound/birds.mp3` | 264926 | `public/sound/birds.mp3` |
| `4ca39d8:assets/sound/stream.mp3` | 180916 | `public/sound/stream.mp3` |
| `4ca39d8:assets/sound/cowbells.mp3` | 240789 | `public/sound/cowbells.mp3` |
| `4ca39d8:assets/sound/pines.mp3` | 180916 | `public/sound/pines.mp3` |
| `4ca39d8:assets/sound/church.mp3` | 168691 | `public/sound/church.mp3` |
| `4ca39d8:assets/sound/sheep.mp3` | 216965 | `public/sound/sheep.mp3` |
| `4ca39d8:assets/sound/skylark.mp3` | 264926 | `public/sound/skylark.mp3` |
| `4ca39d8:assets/sound/music-golden.mp3` | 2311358 | `public/sound/music-golden.mp3` |
| `4ca39d8:assets/sound/music-christmas.mp3` | 2361095 | `public/sound/music-christmas.mp3` |

Total about 6.2 MB. Fetch:

```sh
mkdir -p public/sound
for n in birds stream cowbells pines church sheep skylark music-golden music-christmas; do
  git show 4ca39d8:assets/sound/$n.mp3 > public/sound/$n.mp3
done
git show 4ca39d8:tools/make-sounds.mjs > tools/make-sounds.mjs
git show 4ca39d8:tools/finish-sounds.sh > tools/finish-sounds.sh && chmod +x tools/finish-sounds.sh
```

Then in both tools: remove the `sea` entry, and change `assets/sound` to `public/sound`. Add `tools/sound-raw/` to `.gitignore` (upstream did, in 722d006).

### Tools

`upstream 4ca39d8:tools/make-sounds.mjs` and `tools/finish-sounds.sh`: copied as files (see above), not pasted. `make-sounds.mjs` needs `ELEVENLABS_API_KEY` and spends credits; it is only for remaking takes. Both are dev-only; do not ship them in the build.

### Settings HTML (upstream's newer fold layout; adapt to our `.lab`/`.step` menu)

`upstream 4ca39d8:index.html L286–291`

```html
      <button class="row" aria-expanded="false"><span class="k">Sound</span><span class="right"><span class="v" id="sndv"></span><span class="chev"></span></span></button>
      <div class="inner">
        <div class="row" title="Birds, a stream, cowbells and a far church bell, each in its own place on the road. Slide to nothing to turn them off."><span class="k">World</span><span class="slide"><input id="wv" type="range" min="0" max="100" step="5" value="60" aria-label="World sounds volume"><output id="wvo">60</output></span></div>
        <div class="row" title="A slow piece that plays on a loop. Slide to nothing to turn it off. Also by voice: “music on”, “music off”."><span class="k">Music</span><span class="slide"><input id="mv" type="range" min="0" max="100" step="5" value="0" aria-label="Music volume"><output id="mvo">Off</output></span></div>
      </div>
    </div>
```

`upstream 4ca39d8:index.html L326–326`

```html
    <dt>Music</dt><dd>“music on”, “music off”</dd>
```

`upstream 4ca39d8:index.html L345–346`

```html
  <h3>Sound</h3>
  <p>Under Sound in Settings, <b>World</b> adds birds, a stream, cowbells and a far church bell, each in its own place on the road. <b>Music</b> plays a slow piece on a loop. Each has its own volume.</p>
```

`upstream 4ca39d8:index.html L4101–4115`

```js
function startAudio() {
  if (audio) return;
  const ac = new AudioContext(), buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const amb = ac.createGain(); amb.connect(ac.destination);      // wind, tyres, rain and thunder all pass through here, so the World slider can turn them with everything else
  const mk = (type, freq, q) => {
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(amb); src.start();
    return { f, g };
  };
  audio = { ac, buf, amb, wind: mk('bandpass', 500, 0.5), tyre: mk('lowpass', 240, 0.8), rain: mk('highpass', 2600, 0.5) };
  if (XMAS) startXmas(audio);
}
```

`upstream 4ca39d8:index.html L4210–4218`

```js
  for (; x.grain >= 1; x.grain--) grain(t + Math.random() * 0.03, 0.02 + Math.random() * 0.04, 'bandpass', 650 + Math.random() * 900, 1.2, 0.08 + Math.random() * 0.1, x.crunch.g);
  x.crunch.g.gain.setTargetAtTime(Math.min(1, st.v / 9) * 1.1, t, 0.2);
  if (t > x.nextSleigh) { if (snd.world) sleighBy(); x.nextSleigh = t + 60 + Math.random() * 70; }
  if (t > x.nextChurch) { if (snd.world) churchBells(); x.nextChurch = t + 200 + Math.random() * 150; }
  // the nearest chalet: how near, and which side
  let best = 1e9, cx = 0, cz = 0;
  for (const c of chalets) { const d = (c[0] - camera.position.x) ** 2 + (c[1] - camera.position.z) ** 2; if (d < best) { best = d; cx = c[0]; cz = c[1]; } }
  const dist = Math.sqrt(best), near = Math.max(0, 1 - dist / 110) ** 2;
  x.house.g.gain.setTargetAtTime(snd.world ? near * 0.9 * Math.min(1.5, snd.wv / 0.6) : 0, t, 0.3);
```

`upstream 4ca39d8:index.html L4234–4313`

```js
/* ---------- world sounds and music ----------
   Made in ElevenLabs (tools/make-sounds.mjs), kept in assets/sound/, and loaded only once their layer is turned on.
   World sounds belong to places, not to a clock: a stream by one bend, cowbells in one meadow, a church far down the
   valley, sheep where the flocks are. Each is a short loop that gets louder as you ride up to it and sits on the side
   it is on, so the same sounds come round each lap in the same places, however fast you ride. Birdsong lies under it all
   and thins out in the rain. The Christmas ride keeps its own sounds, made in the browser; the switch covers those too.
   Music is one slow piece per season. It never restarts with a jump: each time round, the last six seconds fade out
   while the first six fade in over them, and the next time round is always queued before the present one ends. */
const SND_KEY = 'golden-hour-ride-sound', MUSIC_X = 6;
const snd = { world: true, music: false, wv: 0.6, mv: 0.5, bufs: {}, emit: null, mus: { next: 0, last: -1, live: [] }, spose: mkPose() };
try { const k = JSON.parse(localStorage.getItem(SND_KEY)); if (k) for (const f of ['world', 'music', 'wv', 'mv']) if (typeof k[f] === typeof snd[f]) snd[f] = k[f]; } catch {}
const sndBuf = name => snd.bufs[name] ||= fetch(`assets/sound/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.ac.decodeAudioData(b)).catch(() => null);
// where each sound lives: [file, how far round the course (0 to 1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud]
const WORLD = XMAS || SEASON || ALPINE || PORT ? { bed: null, at: [] }
  : COAST ? { bed: ['sea', 1], at: [] }      // a recording of surf on rocks, heard from the clifftop
  : real ? { bed: ['skylark', 0.15], at: [['church', 0.04, -1, 320, 620, 1]] }
  : { bed: ['birds', 0.5], at: [['stream', 0.18, 1, 12, 130, 0.5], ['cowbells', 0.45, -1, 70, 300, 0.75], ['pines', 0.62, 1, 14, 150, 0.35], ['church', 0.85, -1, 320, 620, 1]] };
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
}
function startMusic() {
  const ac = audio.ac, m = snd.mus; m.bus = ac.createGain(); m.bus.gain.value = 0;
  m.lp = ac.createBiquadFilter(); m.lp.type = 'lowpass'; m.lp.frequency.value = 18000; m.bus.connect(m.lp).connect(ac.destination);
  m.fadeIn = Float32Array.from({ length: 64 }, (_, i) => Math.sin(i / 63 * Math.PI / 2)); m.fadeOut = Float32Array.from(m.fadeIn).reverse();
  sndBuf(XMAS ? 'music-christmas' : 'music-golden').then(b => { m.buf = b; });
}
function stepSound() {
  const ac = audio.ac, t = ac.currentTime;
  if (snd.world && !snd.emit) startWorld();
  if (snd.emit) {
    const e = snd.emit, m = camera.matrixWorld.elements, cx = camera.position.x, cz = camera.position.z;
    e.bus.gain.setTargetAtTime(snd.world ? snd.wv : 0, t, 0.4);
    for (const s of e.list) {
      const dx = s.x - cx, dz = s.z - cz, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / s.range);
      s.g.gain.setTargetAtTime(near * near * s.gain, t, 0.3);
      if (near > 0) s.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, (m[0] * dx + m[2] * dz) / (d || 1))), t, 0.3);
    }
    if (e.bed) e.bed.g.gain.setTargetAtTime(e.bed.gain * (COAST ? 1 : 1 - 0.85 * wx.rain), t, 0.8);      // the birds go quiet in the rain
    if (e.year) e.year.forEach((b, k) => { const d = Math.abs(((uYear.value - (k + 0.5)) % 4 + 6) % 4 - 2); b.g.gain.setTargetAtTime(b.gain * Math.max(0, Math.min(1, 1.6 - d * 1.6 + 0)) * (1 - 0.7 * wx.rain), t, 1.5); });   // each season's sound is full through its own lap and crosses into the next over the turn of the season
  }
  const mu = snd.mus;
  if (snd.music && !mu.bus) startMusic();
  if (mu.bus) {
    mu.bus.gain.setTargetAtTime(snd.music ? snd.mv * 0.8 : 0, t, 0.5);
    mu.lp.frequency.setTargetAtTime(18000 - 14500 * wx.rain, t, 1);                           // softer and duller in the rain
    if (snd.music && mu.buf && t >= mu.last) {              // the present time round has begun: queue the one after it
      const first = !mu.next || mu.next < t, when = first ? t + 0.1 : mu.next, dur = mu.buf.duration;
      const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = mu.buf; src.connect(g).connect(mu.bus);
      g.gain.setValueAtTime(0, when); g.gain.setValueCurveAtTime(mu.fadeIn, when, first ? 3 : MUSIC_X);
      g.gain.setValueCurveAtTime(mu.fadeOut, when + dur - MUSIC_X, MUSIC_X);
      src.start(when); src.stop(when + dur + 0.1); mu.live.push(src); if (mu.live.length > 3) mu.live.shift();
      mu.last = when; mu.next = when + dur - MUSIC_X;
    }
    if (!snd.music && mu.next && t > mu.off) { for (const s of mu.live) try { s.stop(); } catch {} mu.live = []; mu.next = 0; mu.last = -1; }   // faded out: start afresh next time
  }
}
const sndLabel = () => {
  const w = snd.world ? Math.round(snd.wv * 100) : 0, m = snd.music ? Math.round(snd.mv * 100) : 0;
  $('wv').value = w; $('mv').value = m; $('wvo').textContent = w || 'Off'; $('mvo').textContent = m || 'Off';
  $('sndv').textContent = 'World ' + (w ? 'on' : 'off') + ' · Music ' + (m ? 'on' : 'off');
  try { localStorage.setItem(SND_KEY, JSON.stringify({ world: snd.world, music: snd.music, wv: snd.wv, mv: snd.mv })); } catch {}
};
const setSound = (k, on) => { const lv = k === 'music' ? 'mv' : 'wv'; if (on && !snd[lv]) snd[lv] = 0.5; snd[k] = on; if (k === 'music' && !on && audio) snd.mus.off = audio.ac.currentTime + 2.5; sndLabel(); return (k === 'music' ? 'Music ' : 'World sounds ') + (on ? 'on' : 'off'); };
const setVol = (k, v) => {                                  // sliding to nothing turns it off, and keeps the old level for next time
  v = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
  if (!v) { if (snd[k]) setSound(k, false); else sndLabel(); return; }
  snd[k === 'music' ? 'mv' : 'wv'] = v; if (!snd[k]) setSound(k, true); else sndLabel();
};
$('wv').addEventListener('input', e => setVol('world', e.target.value / 100)); $('mv').addEventListener('input', e => setVol('music', e.target.value / 100));
sndLabel();
st.snd = snd; st.setSound = setSound; st.setVol = setVol;   // for the phone remote, and for testing
```

`upstream 4ca39d8:index.html L5029–5037`

```js
  if (audio) {
    const t = audio.ac.currentTime;
    audio.amb.gain.setTargetAtTime(snd.world ? Math.min(1.67, snd.wv / 0.6) : 0, t, 0.15);      // the slider's usual place (60) leaves these as they always were
    audio.wind.g.gain.setTargetAtTime(Math.min(0.5, st.v * st.v / 400 * 0.35), t, 0.2);
    audio.wind.f.frequency.setTargetAtTime(300 + st.v * 40, t, 0.2);
    audio.tyre.g.gain.setTargetAtTime(Math.min(0.175, st.v / 15 * 0.125) * (XMAS ? 0.8 : COAST ? 0.4 : 1), t, 0.2);   // kept under the wind at every speed; on snow the hiss is mostly crunch, and stays as quiet as it was
    audio.rain.g.gain.setTargetAtTime(wx.rain * (COAST ? 0.012 : 0.1), t, 0.4);
    if (xmas) stepXmas(Math.min(dt, 0.1));
    stepSound();
```

`upstream 4ca39d8:index.html L4060–4061`

```js
    [/\bmusic off\b/, () => setSound('music', false), () => {}],
    [/\bmusic\b/, () => setSound('music', true), () => {}],
```

How the upstream names map: `XMAS` → our `XMAS` in `src/main.ts:52` (passed to `initAudio`); `real` → `realCourse(course)` in `main.ts:62`, which here means `ENTRY.id === 'leckhampton'`; `at(f * LEN, snd.spose)` → `road.at(s, pose)` (`src/course/route.ts:37`, returns `{p, t, r}`); `st.built.spots` / `st.built.fields` → the same fields, filled by `sheep.build` (`src/scene/sheep.ts:81`) into `built` (`main.ts:72`); `wx.rain` → `wx.rain` from `weather.build` (`main.ts:86`); `camera` → `camera` from `renderer.build` (`main.ts:60`); `$` → `src/ui/dom.ts`. Upstream's `SEASON`, `ALPINE`, `PORT`, `COAST`, `YEARLANE`, `LAB` are routes we do not have: drop those branches. We have no thunder (`thunder()` L3289/L3359 belong to the lightning feature we lack), so `amb` carries wind, tyres and rain only.

## Target files

| path | new/changed | what |
|---|---|---|
| `public/sound/*.mp3` | new | the nine files above |
| `tools/make-sounds.mjs`, `tools/finish-sounds.sh` | new | copied, `sea` removed, output dir `public/sound` |
| `.gitignore` | changed | `tools/sound-raw/` |
| `src/course/sounds.ts` | new, pure | per-course table and `placeSounds()`; covered by the `src/course/**` PURE glob |
| `src/course/sounds.test.ts` | new | unit tests |
| `src/storage/keys.ts` | changed | `sound: 'golden-hour-ride-sound'` (upstream's key, unchanged) |
| `src/storage/prefs.ts` | changed | `loadSound()`, `saveSound()` |
| `src/storage/storage.test.ts` | changed | keys list and sound prefs cases |
| `src/audio/world.ts` | new | `snd` state, `startWorld`, `startMusic`, `stepSound`, `setSound`, `setVol` (upstream L4234–4313 minus DOM) |
| `src/audio/wind.ts` | changed | `amb` gain in `startAudio` (L9–22), tyre halved, `amb` follows World in `update` (L33–41), call `stepSound` |
| `src/audio/christmas.ts` | changed | sleigh, church and house gated by World (`stepChristmas`, L95–101) |
| `src/ui/sound.ts` | new | the two sliders and their outputs (upstream `sndLabel`, slider listeners) |
| `index.html` | changed | Sound section in `#menu` before `.acts` (L40); `Music` line in the help `dl` (after L66); `<h3>Sound</h3>` paragraph in help before "Finishing" (L81) |
| `src/voice/voice.ts` | changed | "music off" / "music" words before the ghost words (L50) |
| `src/main.ts` | changed | `placeWorldSound(...)` after `placeChristmasSound` (L115), `initSound()` after `initMenu()` |
| `src/state.ts` | changed | `snd`, `setSound`, `setVol` in `RideState` and the doc comment |

### Where the sounds live: a per-course table, not `course.json`

Upstream places each sound by a fraction of the loop (0–1), a side, and metres off the road, then turns that into x/z with `at()`. Sheep follow the three biggest flocks. Keep that in a table keyed by course id in `src/course/sounds.ts`:

```ts
export interface SoundSpot { name: string; f: number; side: 1 | -1; off: number; range: number; gain: number }
export interface CourseSounds { bed: [string, number] | null; at: SoundSpot[]; flocks: boolean }
export const SOUNDS: Record<string, CourseSounds> = {
  valley: { bed: ['birds', 0.5], flocks: false, at: [/* stream 0.18 +1 12 130 0.5, cowbells 0.45 -1 70 300 0.75, pines 0.62 +1 14 150 0.35, church 0.85 -1 320 620 1 */] },
  leckhampton: { bed: ['skylark', 0.15], flocks: true, at: [/* church 0.04 -1 320 620 1 */] },
};
/** x/z of each spot; `at(s)` is road.at. Christmas has no recordings. */
export function placeSounds(c: CourseSounds | undefined, len: number, at: (s: number) => { p: { x: number; z: number }; r: { x: number; z: number } }): { name: string; x: number; z: number; range: number; gain: number }[];
/** The three biggest flocks: spots after the first `fields` entries, biggest amt first, as [x, z]. */
export function biggestFlocks(spots: [number, number, number][], fields: number, n = 3): [number, number][];
```

Why not `course.json`: it is versioned data checked by `parseCourse` (`src/course/format.ts`); a `sounds` field would need a format change, a version bump and the M6a track format work at the same time. The fractions are tied to the loop length, which only changes with a new course version anyway. If M6d Wienerwald wants sounds, it adds one table entry. Move to `course.json` `features.sounds` later only if courses come from the server (M7).

## Steps

1. Copy the binaries and tools (commands above). Edit the tools (`sea` out, `public/sound`). `.gitignore` gets `tools/sound-raw/`.
2. `src/storage/keys.ts`: add `sound: 'golden-hour-ride-sound'`. `src/storage/prefs.ts`: `loadSound(): { world: boolean; music: boolean; wv: number; mv: number }` with defaults `{ world: true, music: false, wv: 0.6, mv: 0.5 }`, taking each field only if `typeof` matches (upstream L4244); `saveSound(v)`.
3. `src/course/sounds.ts` as above, values from upstream L4247–4250 (final, after ff80d91). Sheep: `range 190, gain 0.5` (L4258).
4. `src/audio/wind.ts`:
   - `Audio` gets `amb: GainNode`. In `startAudio` create `amb` → `ac.destination`, and connect each `mk` voice to `amb` instead of `ac.destination` (L4105–4113).
   - In `update`: `audio.amb.gain.setTargetAtTime(snd.world ? Math.min(1.67, snd.wv / 0.6) : 0, t, 0.15)` (L5031). Tyre line becomes `Math.min(0.175, st.v / 15 * 0.125) * (xmas ? 0.8 : 1)` (L5034, without `COAST`). At the end call `stepSound(rain)`.
   - `initAudio` keeps its signature; `startChristmas` stays as is.
5. `src/audio/world.ts`: port L4242–4297 and `setSound`/`setVol` (L4305–4310). Changes:
   - `snd` initialised from `loadSound()`; `saveSound()` where upstream writes localStorage (in `sndLabel`, L4303). Keep the DOM part of `sndLabel` in `ui/sound.ts`, called through an `onChange` callback.
   - `sndBuf` fetches `sound/${name}.mp3` (relative, like `textures/` in `src/scene/util.ts:39`).
   - `startWorld` uses `placeSounds(SOUNDS[courseId], len, s => road.at(s, pose))` and, when `flocks`, `biggestFlocks(built.spots, built.fields)`. With `xmas`, no recordings (upstream `XMAS ? { bed: null, at: [] }`).
   - Music file: `xmas ? 'music-christmas' : 'music-golden'`.
   - `stepSound(rain)` takes `wx.rain` as an argument instead of reading a global.
   - Export `soundState()` (for christmas.ts), `setSound`, `setVol`, and `placeWorldSound(cam, road, len, courseId, xmas, built)`.
6. `src/audio/christmas.ts` `stepChristmas`: `if (snd.world) sleighBy()` and `if (snd.world) churchBells()` (L4212–4213), house gain `snd.world ? near * 0.9 * Math.min(1.5, snd.wv / 0.6) : 0` (L4218). Import `soundState` from `./world`. Upstream does not gate the snow crunch; keep it that way (parity).
7. `index.html`: in `#menu`, after the ghost row (L39), add our-style rows (no new classes, no new colours):
   ```html
   <div class="lab">Sound</div>
   <div class="step" title="Birds, a stream, cowbells and a far church bell, each in its own place on the road. Wind, tyres and rain too. Slide to nothing to turn them off."><span>World</span><input id="wv" type="range" min="0" max="100" step="5" value="60" aria-label="World sounds volume"><output id="wvo">60</output></div>
   <div class="step" title="A slow piece that plays on a loop. Slide to nothing to turn it off. Also by voice: “music on”, “music off”."><span>Music</span><input id="mv" type="range" min="0" max="100" step="5" value="0" aria-label="Music volume"><output id="mvo">Off</output></div>
   ```
   This follows upstream's final behaviour (slide to 0 = off, L286–291, `setVol` L4306–4310), not the first version's two buttons. No `#sndv` summary (our menu has no folds). Help: `<dt>Music</dt><dd>“music on”, “music off”</dd>` and the Sound paragraph from L345–346 with "World" also naming wind, tyres and rain.
8. `src/ui/sound.ts`: `initSound()` wires `input` on `#wv`/`#mv` to `setVol('world'|'music', value / 100)` and renders values/`Off` (L4300–4302 minus `sndv`).
9. `src/voice/voice.ts`: add `[/\bmusic off\b/, () => setSound('music', false), () => {}]` and `[/\bmusic\b/, () => setSound('music', true), () => {}]` before the ghost words. Order matters: "music off" first.
10. `src/main.ts`: after `placeChristmasSound(chalets, camera)` call `placeWorldSound(camera, road, LEN, COURSE, XMAS, built)`; after `initMenu()` call `initSound()`. `st.snd`, `st.setSound`, `st.setVol` are set in `world.ts` (as upstream L4313).
11. `src/state.ts`: add `snd?: unknown; setSound?: (k: 'world' | 'music', on: boolean) => string; setVol?: (k: 'world' | 'music', v: number) => void;` and name them in the "for the tests" list of the doc comment.
12. Update `README.md` (feature list, credit "sounds and music made with ElevenLabs") and `docs/designs/group-riding.md` "Modulstruktur" (`audio/ wind.ts, christmas.ts, world.ts`; `course/ sounds.ts`; `ui/ sound.ts`).

## Tests

- `src/course/sounds.test.ts` (new; PURE via `src/course/**`, 90 %):
  - `placeSounds` with a straight fake road (`at(s) = { p: { x: s, z: 0 }, r: { x: 0, z: 1 } }`): a spot at f 0.5, side -1, off 70 lands at `x = len / 2, z = -70`.
  - `placeSounds(undefined, ...)` returns `[]`.
  - every name in `SOUNDS` has a file in `public/sound/` (`existsSync`), so a typo fails the test.
  - `biggestFlocks` skips the first `fields` entries, sorts by amt, takes three.
- `src/storage/storage.test.ts`: `KEYS.sound` equals `'golden-hour-ride-sound'`; `loadSound` returns defaults on empty, keeps valid fields, ignores fields of the wrong type; round trip.
- `e2e/sound.spec.ts` (new, fixtures from `e2e/fixtures/test.ts`):
  - `/`: set `#mv` to 40 by `input` event (as `smoke.spec.ts` does for `#pwr`); `#mvo` shows `40`; `ride.snd.music` is true; reload, the value is kept.
  - `ride.say('music off')` returns `'Music off'`; `#mvo` shows `Off`.
  - `#wv` to 0: `ride.snd.world` false; after a click (starts audio) `ride.audio().audio.amb.gain.value` heads to 0 (poll).
  - Network: after a click with World on, `/sound/birds.mp3` is requested on `/`, `/sound/skylark.mp3` and `/sound/sheep.mp3` on `/?course=leckhampton`; none on `/?theme=christmas` except `music-christmas.mp3` once music is on. Use `page.waitForRequest`.
- `e2e/smoke.spec.ts` keeps passing on all URLs (no page errors when a sound file 404s: `sndBuf` catches).

## DESIGN.md impact

None if the rows reuse `.lab` and `#menu .step` (`src/styles/app.css:43–45`, range already `accent-color: var(--c-accent)`). Upstream's new inline CSS in 722d006 is only `#snd` added to the flex rule; the final slider layout uses no buttons, so no `#snd`. If `output` needs a fixed width so the row does not jump, use an existing spacing token from DESIGN.md "Spacing and radii"; no new colours or type sizes.

## window.ride / DOM IDs

- New hooks: `ride.snd` (state object), `ride.setSound(k, on)`, `ride.setVol(k, v)`. Upstream uses them for the phone remote and tests. Add to `RideState` and its doc comment. `remote-hooks.spec.ts` needs no change (the phone Sound sheet is out of scope), but may assert `typeof setSound === 'function'`.
- `ride.audio()` result gains `audio.amb`.
- New IDs: `wv`, `wvo`, `mv`, `mvo`. None removed.

## Roadmap conflicts

- Plan `10-settings-panel.md` (upstream's fold layout): if it lands first, put the two sliders in a `Sound` fold exactly as upstream L286–291, including the `#sndv` summary. If this lands first, plan 10 moves these rows.
- M6a, M6b (minimap), M6d: none. M6d Wienerwald gets no sounds until it adds a `SOUNDS` entry (missing entry = silence, no error).
- M7 title screen: audio still starts on the first click; music should not start under the title screen unless wanted. Check when M7 lands.
- M7 prefs on the server: `KEYS.sound` joins the list of local prefs to sync, if any are synced.
- M8 live riders: none.
- Phone Sound sheet (`c34c131`): needs the relay on Hetzner; later plan.

## Risks

- **Licence (main risk):** upstream README only says the sounds and music were "made in ElevenLabs". The files carry no licence, and upstream's repo licence may not cover generated media. ElevenLabs terms give commercial rights only to paid plans, and the rights sit with the account holder (upstream's author), not with us. Before copying, get written permission from upstream, or remake the takes with our own ElevenLabs account using `tools/make-sounds.mjs` (same prompts; costs credits). Until cleared, do not commit the mp3s.
- Size: about 6.2 MB more in `dist/`. Files load only when their layer is on, and music only when Music is above 0, so first load is unchanged. Check any size budget in the build or `served-here.spec.ts`.
- Behaviour change for existing users: World defaults to on at 60, so recordings are heard by default; tyres are half as loud. That matches upstream.
- `decodeAudioData` before the first gesture: `sndBuf` is only called from `stepSound`, which runs only once `audio` exists. Keep it so.
- Headless Playwright has no audio output; tests check state and requests, not sound.

## Acceptance

- `npm run verify` passes (typecheck, lint, vitest with coverage incl. `src/course/sounds.ts` ≥ 90 %, build, Playwright gate).
- Manual on `/`: ride past 18 % of the loop and hear the stream on the right; cowbells left near 45 %; church far left near 85 %; birds thin out in rain.
- Manual on `/?course=leckhampton`: skylark under everything, sheep near the big flocks.
- Manual on `/?theme=christmas`: World at 0 silences wind, tyres, sleigh, church and the chalets; Music plays the Christmas piece and loops with no audible jump at ~2:20.
- "music on" / "music off" by voice work and the slider follows.
- Licence cleared and recorded in `docs/OPEN_ISSUES.md` (Decisions).
