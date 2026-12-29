# 30 · Soft snow and fire sounds, and a noise buffer that no longer loops every 2 s

**Effort: S** · **Recommendation: adopt.** Audio only. No new tokens, no new files.

## Goal

1. **Snow under the tyres** on the Christmas valley (`?theme=christmas`) is one unbroken, soft noise whose loudness follows speed. Today it is 3–32 short noise bursts a second, each starting at full loudness, so the faster you ride the more it sounds like spokes ticking.
2. **The chalet fire** you pass is one soft, low noise bed (with the music box as today), not treble clicks with snaps 12× louder than everything else.
3. **The shared noise buffer** is 17 s, not 2 s, and every looping layer (wind, tyres, rain, snow, fire) starts at a random point in it. A 2 s loop is heard as a pattern going round.
4. **Sleigh bells** trot at a fixed pace (0.2 s), no longer quickening with your speed. Bells that quicken with the wheels sound like part of the bike.

## Upstream

| Commit | What |
|---|---|
| `603b18c` | First try: a `crackle()` with a 4 ms swell for the fire. Superseded. |
| `d47b636` | Second try: `puff()`/`SWELL`, swelled bursts for both crunch and fire. Superseded. |
| `8184ab9` | **The end state, port this:** `softBed()` (looping filtered noise, one per sound), 17 s buffer with random start, fixed sleigh trot, `grain`/`pop` counters gone. Also `stepSnow` for the winter Alpine Pass (plan 20, not on main). |

Only the end state at `8184ab9` is ported. `crackle`, `puff` and `SWELL` no longer exist upstream; do not port them.

### Upstream code (verbatim, `git show 8184ab9 -- index.html`)

````diff
@@ -4668,21 +4668,21 @@ if (new URLSearchParams(location.search).get('trainer') === 'pretend') import('.
 let audio = null;
 function startAudio() {
   if (audio) return;
-  const ac = new AudioContext(), buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
+  const ac = new AudioContext(), buf = ac.createBuffer(1, ac.sampleRate * 17, ac.sampleRate), d = buf.getChannelData(0);
   for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
   const amb = ac.createGain(); amb.connect(ac.destination);      // wind, tyres, rain and thunder all pass through here, so the World slider can turn them with everything else
-  const mk = (type, freq, q) => {
+  const mk = (type, freq, q) => {                         // (17 seconds of noise, each layer starting somewhere else in it: a short loop is heard as a pattern going round)
     const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
     const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
     const g = ac.createGain(); g.gain.value = 0;
-    src.connect(f).connect(g).connect(amb); src.start();
+    src.connect(f).connect(g).connect(amb); src.start(0, Math.random() * 16);
     return { f, g };
   };
   audio = { ac, buf, amb, wind: mk('bandpass', 500, 0.5), tyre: mk('lowpass', 240, 0.8), rain: mk('highpass', 2600, 0.5) };
   if (XMAS) startXmas(audio);
 }
 
-/* ---------- Christmas sounds, all made here rather than loaded: snow crunching under the tyres, a sleigh going by
+/* ---------- Christmas sounds, all made here rather than loaded: snow hissing softly under the tyres, a sleigh going by
    now and then, a church far down the valley ringing rounds, and a fire and a music box from each chalet as you pass ---------- */
 let xmas = null;
 function startXmas(a) {
@@ -4699,7 +4699,7 @@ function startXmas(a) {
   xmas = {
     crunch: bus(0.05), sleigh: bus(0.35), santa: bus(1.0, 0.3), church: bus(0.9, 0.25), house: bus(0.12),
     nextSleigh: ac.currentTime + 25 + Math.random() * 20, nextChurch: ac.currentTime + 45 + Math.random() * 30,
-    grain: 0, pop: 0, box: { i: 0, t: 0, on: false },
+    box: { i: 0, t: 0, on: false },
   };
   const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;   // the church is far away: no sparkle left
   xmas.church.p.disconnect(); xmas.church.p.connect(lp);
@@ -4728,7 +4728,7 @@ function grain(t, dur, type, freq, q, gain, out) {
 const SLEIGH = [[1, 1, 0.22], [1.52, 0.7, 0.16], [2.32, 0.5, 0.11], [3.1, 0.3, 0.08]];
 function sleighBy() {                                       // a sleigh passes, left to right or right to left, about four seconds
   const ac = audio.ac, t0 = ac.currentTime + 0.05, len = 4.2, from = Math.random() < 0.5 ? -0.8 : 0.8;
-  const { g, p } = xmas.sleigh, shake = Math.max(0.11, 0.24 - st.v * 0.01);   // ride faster, and the bells shake faster
+  const { g, p } = xmas.sleigh, shake = 0.2;   // the horse's trot, not your speed: bells that quicken with the wheels sound like part of the bike
   g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.25, t0 + len * 0.45); g.gain.linearRampToValueAtTime(0, t0 + len);
   p.pan.cancelScheduledValues(t0); p.pan.setValueAtTime(from, t0); p.pan.linearRampToValueAtTime(-from, t0 + len);
   for (let t = t0; t < t0 + len; t += shake * (0.9 + Math.random() * 0.2))
@@ -4783,34 +4783,24 @@ function stepGravel(dt) {
 // On the winter evening: packed snow creaking under the tyres, and the fire outside the hut as you pass
 let packed = null;
 function stepSnow(dt, ac, t) {
-  if (!packed) { packed = { g: ac.createGain(), n: 0, pop: 0, fire: ac.createGain(), pan: ac.createStereoPanner() }; packed.g.gain.value = packed.fire.gain.value = 0; packed.g.connect(audio.amb); packed.fire.connect(packed.pan).connect(audio.amb); }
-  packed.n += Math.min(32, st.v * 3.2) * dt * (st.v > 0.5);
-  for (; packed.n >= 1; packed.n--) crunch(t, packed.g);
-  packed.g.gain.setTargetAtTime(Math.min(1, st.v / 9) * 1.1, t, 0.2);
+  if (!packed) { packed = { g: ac.createGain(), fire: ac.createGain(), pan: ac.createStereoPanner() }; packed.g.gain.value = packed.fire.gain.value = 0; packed.g.connect(audio.amb); packed.fire.connect(packed.pan).connect(audio.amb); }
+  packed.snow ||= snowBed(packed.g); packed.g.gain.setTargetAtTime(Math.min(1, st.v / 9), t, 0.3);
   const f = passW.fire, e = camera.matrixWorld.elements, dx = f[0] - camera.position.x, dz = f[2] - camera.position.z, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / 45) ** 2;
   packed.fire.gain.setTargetAtTime(near * 1.1, t, 0.3); if (near <= 0) return;
   packed.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, (e[0] * dx + e[2] * dz) / (d || 1))), t, 0.2);
-  packed.pop += (10 + Math.random() * 16) * dt;
-  for (; packed.pop >= 1; packed.pop--) crackle(t, packed.fire);
+  packed.glow ||= fireBed(packed.fire);
 }
-// a soft burst of the noise: it swells and dies away instead of starting at full loudness, because a sudden start is heard as a click
-// however low its pitch. It is always set a little ahead of now, so a late frame can't cut its swell off.
-function puff(t, rise, fall, freq, q, gain, out) {
-  const ac = audio.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), top = ac.createBiquadFilter(), g = ac.createGain();
-  s.buffer = audio.buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; top.type = 'lowpass'; top.frequency.value = freq * 2;
-  g.gain.setValueCurveAtTime(SWELL.map(v => v * gain), t, rise); g.gain.setTargetAtTime(0, t + rise, fall / 5);
-  s.connect(f).connect(top).connect(g).connect(out); s.start(t, Math.random() * 1.7, rise + fall + 0.02);
+// Snow under the tyres, and a wood fire: each one unbroken soft sound. They used to be many small bursts a second, and however soft each was,
+// bursts that come faster as you ride faster sound like spokes ticking round. Nothing here starts, stops or repeats in time with the wheels.
+function softBed(freq, gain, out) {
+  const ac = audio.ac, s = ac.createBufferSource(), low = ac.createBiquadFilter(), top = ac.createBiquadFilter(), g = ac.createGain();
+  s.buffer = audio.buf; s.loop = true; low.type = 'highpass'; low.frequency.value = freq * 0.45; low.Q.value = 0.5; top.type = 'lowpass'; top.frequency.value = freq; top.Q.value = 0.5; g.gain.value = gain;
+  s.connect(low).connect(top).connect(g).connect(out); s.start(0, Math.random() * 16); return g;
 }
-const SWELL = Array.from({ length: 17 }, (_, i) => (1 - Math.cos(i / 16 * Math.PI)) / 2);
-// one crunch of packed snow under the tyres, and one crackle of a wood fire
-const crunch = (t, out) => puff(t + 0.03 + Math.random() * 0.06, 0.025 + Math.random() * 0.025, 0.12 + Math.random() * 0.1, 380 + Math.random() * 520, 0.9, 0.03 + Math.random() * 0.045, out);
-const crackle = (t, out) => puff(t + 0.03 + Math.random() * 0.2, 0.012 + Math.random() * 0.01, 0.05 + Math.random() * 0.06, 380 + Math.random() * 420, 0.9, 0.03 + Math.random() * 0.04, out);
+const snowBed = out => softBed(720, 0.03, out), fireBed = out => softBed(420, 0.02, out);
 function stepXmas(dt) {
   const ac = audio.ac, t = ac.currentTime, x = xmas;
-  // snow under the tyres: many small soft crunches, more of them the faster you go
-  x.grain += Math.min(32, st.v * 3.2) * dt * (st.v > 0.5);
-  for (; x.grain >= 1; x.grain--) crunch(t, x.crunch.g);
-  x.crunch.g.gain.setTargetAtTime(Math.min(1, st.v / 9) * 1.1, t, 0.2);
+  x.snow ||= snowBed(x.crunch.g); x.crunch.g.gain.setTargetAtTime(Math.min(1, st.v / 9), t, 0.3);
   if (t > x.nextSleigh) { if (snd.world) sleighBy(); x.nextSleigh = t + 60 + Math.random() * 70; }
   if (t > x.nextChurch) { if (snd.world) churchBells(); x.nextChurch = t + 200 + Math.random() * 150; }
   // the nearest chalet: how near, and which side
@@ -4821,8 +4811,7 @@ function stepXmas(dt) {
   if (near > 0) {
     const e = camera.matrixWorld.elements, dx = cx - camera.position.x, dz = cz - camera.position.z;
     x.house.p.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, (e[0] * dx + e[2] * dz) / (dist || 1))), t, 0.2);
-    x.pop += (8 + Math.random() * 14) * dt;                // the fire: small crackles, and now and then a bigger snap
-    for (; x.pop >= 1; x.pop--) crackle(t, x.house.g);
+    x.glow ||= fireBed(x.house.g);
     const b = x.box;
     if (!b.on) { b.on = true; b.i = 0; b.t = t + 0.3; }
     while (b.t < t + 0.25) {
````

## Our code today (origin/main `77854ab`)

- `src/audio/wind.ts:12`: `buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)`; `wind.ts:19`: `src.start()` (all three layers start at 0 in the same 2 s).
- `src/audio/christmas.ts:10` and `:34`: `grain: number; pop: number` in `interface Christmas` and its initial value.
- `christmas.ts:53–58`: `grain()` (a burst through a filter, used only for crunch and fire).
- `christmas.ts:64`: `shake = Math.max(0.11, 0.24 - st.v * 0.01)` in `sleighBy`.
- `christmas.ts:103–105`: the crunch loop in `stepChristmas`; `:116–117`: the fire crackle loop.
- Other users of `Audio.buf` (checked): `wind.ts:54` (`thunder`, starts at `Math.random()`, stops at `t + 8.5`); `src/ui/downhill.ts:74–76` (tyre squeal: a looping source started at 0, fine with 17 s; optionally `s.start(0, Math.random() * 16)` like the others); `downhill.ts:85` (crash thud: `s.start(t, Math.random()); s.stop(t + 1)`, fine). None assumes 2 s.
- `st.audio()` (`wind.ts:34`) exposes `{ audio, xmas }` for e2e; `grain`/`pop` disappear from `xmas`. `git grep -n "grain\|\.pop" e2e` finds no test that reads them.

## Target files

| File | New / change | What |
|---|---|---|
| `src/audio/wind.ts` | change | 17 s buffer, `src.start(0, Math.random() * 16)` in `mk`. |
| `src/audio/christmas.ts` | change | `softBed`, `snowBed`, `fireBed`; `Christmas` gains `snow?: GainNode; glow?: GainNode`, loses `grain`, `pop`; `grain()` deleted if nothing else uses it; fixed sleigh trot. |
| `src/audio/sound-beds.test.ts` | new (optional) | See tests. |

## Steps

1. `wind.ts:12`: `ac.sampleRate * 17`. Add the upstream comment "(17 seconds of noise, each layer starting somewhere else in it: a short loop is heard as a pattern going round)". `wind.ts:19`: `src.start(0, Math.random() * 16)`.
2. `christmas.ts`: add, typed:
   ```ts
   // Snow under the tyres, and a wood fire: each one unbroken soft sound. Bursts that come faster as you ride faster sound like spokes
   // ticking round, however soft each is. Nothing here starts, stops or repeats in time with the wheels. (upstream 8184ab9, MIT)
   function softBed(a: Audio, freq: number, gain: number, out: AudioNode): GainNode {
     const ac = a.ac, s = ac.createBufferSource(), low = ac.createBiquadFilter(), top = ac.createBiquadFilter(), g = ac.createGain();
     s.buffer = a.buf; s.loop = true; low.type = 'highpass'; low.frequency.value = freq * 0.45; low.Q.value = 0.5;
     top.type = 'lowpass'; top.frequency.value = freq; top.Q.value = 0.5; g.gain.value = gain;
     s.connect(low).connect(top).connect(g).connect(out); s.start(0, Math.random() * 16); return g;
   }
   const snowBed = (a: Audio, out: AudioNode) => softBed(a, 720, 0.03, out), fireBed = (a: Audio, out: AudioNode) => softBed(a, 420, 0.02, out);
   ```
3. `interface Christmas`: drop `grain`, `pop`; add `snow?: GainNode; glow?: GainNode`. Initial value (`:34`): `box: { i: 0, t: 0, on: false }` only.
4. `stepChristmas` (`:103–105`): replace the crunch loop and its gain line with
   `x.snow ||= snowBed(a, x.crunch.g); x.crunch.g.gain.setTargetAtTime(Math.min(1, st.v / 9), t, 0.3);`
   (note: upstream also drops the old `* 1.1` and moves the time constant from 0.2 to 0.3).
5. Fire (`:116–117`): replace both lines with `x.glow ||= fireBed(a, x.house.g);`. The fire bed then runs for good on the `house` bus, whose gain (`near * 0.9`, `:112`) already fades it in and out by distance; out of earshot it is silent.
6. `sleighBy` (`:64`): `shake = 0.2` with upstream's comment ("the horse's trot, not your speed: bells that quicken with the wheels sound like part of the bike"). `st` may then be unused in that function only; leave the import if other code uses it.
7. Delete `grain()` (`:52–58`) if `git grep -n "grain(" src` finds no other caller. Keep `strike` (bells, music box). Note: plan 19 (Alpine Pass, not on main) plans a shared `audio/grain.ts` for its gravel sound, which upstream still makes from bursts; if 19 lands first, keep `grain()` there for the gravel.
8. Update the header comment of `christmas.ts` ("snow crunching" → "snow hissing softly").
9. If plan 20 is built later: its decision 7 ("reuse the Christmas crunch numbers via a shared `grain`") is superseded. Its `stepSnow` uses `snowBed`/`fireBed` exactly as in the `8184ab9` diff above, so export `snowBed` and `fireBed` from `christmas.ts` (or move the three functions to `audio/beds.ts`) when that happens.

## Tests

- **Unit:** nothing here is pure (Web Audio). `src/audio/` is not in the 90 % gate. Optional: a tiny test with a fake `AudioContext` object asserting `softBed` wires highpass at `0.45·f` and lowpass at `f`, `loop = true`, and a start offset in `[0, 16)`.
- **E2E (`e2e/christmas.spec.ts`, extend):** after a click starts the sound on `/?theme=christmas`:
  - `ride.audio().audio.buf.duration` is `17` (± 0.01).
  - `ride.audio().xmas` has no `grain` or `pop`, and after one frame it has a `snow` node (the bed is created on the first `stepChristmas` call at any speed; at standstill its gain is 0), and a `glow` node once a chalet is within 110 m (or after `ride.s` is set near one).
  - No console errors (existing pattern in `e2e/sound.spec.ts`).
- **Manual:** listen on speakers at 10, 25 and 40 km/h on the valley: no ticking; pass a chalet: a soft bed, no clicks.

## DESIGN.md

No impact (no UI).

## Risks

- **Loudness:** the bed replaces 3–32 bursts/s at gain 0.08–0.18 with one bed at gain 0.03 through the same bus; upstream tuned these numbers by ear. Keep them.
- **Memory:** 17 s mono float at 48 kHz is 3.3 MB (was 0.4 MB). Acceptable.
- **CPU:** goes down (no new nodes per frame).
- `||=` needs ES2021; `tsconfig.json` targets ES2022, so it is fine.

## Acceptance

`npm run verify` passes (lint, types, unit tests with coverage, e2e including the extended `christmas.spec.ts`).
