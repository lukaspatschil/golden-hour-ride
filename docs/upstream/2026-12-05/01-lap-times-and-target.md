# 01 Lap times and lap target
Recommendation: adopt. Effort: M (L if the e2e for a full lap is done by riding, which it should not be).

## Goal
- Every lap is timed. The lap runs from the ride's start point once round the loop. A lap with a skip in it does not count.
- The best lap per course is kept in this browser, with its time at every 25 m.
- Lap target in Settings: Off, Easy (130 W), Steady (170 W), Strong (240 W), My best. Each button shows its watts (or the best lap time). A note under the buttons says it in words.
- At each quarter of the lap one line of text says how you are doing ("12 s ahead of Steady", "8 s to find"), gold when ahead, plain when behind, never red. A thin lap progress bar runs along the top.
- With a target on, the gap shows all the time at the bottom right ("+12 s", label "Steady", "Lap 2 · 4:31"). Quiet ("—") for the first 20 s of a lap and past a minute behind.
- At the lap line: a marker on the verge and a worn line across the road. The marker carries one gold band per lap (up to 8); the newest glows as you cross. A soft bell sounds. The lap time shows for a few seconds, even with no target.
- Markers for our courses: valley = kilometre stone (white, yellow head); leckhampton = Cotswold stone milestone; valley with `?theme=christmas` = wooden lantern post with snow. Upstream also has a finger post (The Four Seasons lane) and a plain pale post (Atlantic Coast / Cotswolds). We do not have those routes. Do not port them.
- The ride summary gets a line: "Laps: 7:12 · 6:58. Your best here: 6:58".

## Upstream commits
- `ba28f2a` Lap times and a quiet lap target: Easy, Steady, Strong or your own best
- `798e378` The lap post: a pale post and a worn line where the lap begins, a gold band for each lap, and the lap time shown as you cross even with no target
- `0c31fc1` A lap marker for each course (kilometre stone, milestone, finger post, lantern post) and a soft bell as you cross the line
- `07ff924` With a lap target on, the gap to it shows all the time at the bottom right: gold when ahead, plain when behind, quiet when there is nothing useful to say
- `5700bd4` Lap target: each choice shows the watts its rider holds, and the line beneath says so in words
- `49ed71b` (halve the road sound) is NOT part of this. It changes road noise, not the bell. Skip it.

## Upstream code (verbatim, 4ca39d8)

### CSS
Upstream's menu is an accordion (`.row`, `.seg`, `.hint`, `#lapv`). Ours is flat (`.lab` heading + a span of chip buttons, like `#pwait`). Port the `.seg small` rule as `#laptarget small`, and `.hint` as a plain `#lapnote` rule (the ba28f2a version: `font-size: 11px; opacity: .75; margin-top: -4px; font-variant-numeric: tabular-nums;`).

```css
// upstream 4ca39d8:index.html L141–141
  #menu .seg small { display: block; margin-top: 1px; font-size: 10px; font-weight: 400; opacity: .75; font-variant-numeric: tabular-nums; }
```

```css
// upstream 4ca39d8:index.html L178–186
  #lapbar { position: fixed; left: 0; right: 0; top: 0; height: 3px; background: rgba(255,255,255,.2); pointer-events: none; }
  #lapbar i { position: absolute; inset: 0; background: rgba(255,255,255,.75); transform-origin: 0 50%; transform: scaleX(0); }
  #lapbar u { position: absolute; top: 0; width: 2px; height: 7px; background: #ffcf8f; }
  #lapsay { position: fixed; left: 0; right: 0; top: 17%; text-align: center; pointer-events: none; opacity: 0; transition: opacity 1.2s; text-shadow: 0 1px 12px rgba(0,0,0,.6); }
  #lapsay.on { opacity: 1; }
  #lapsay small { display: block; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; opacity: .8; margin-bottom: 6px; }
  #lapsay b { font-size: clamp(20px, 2.6vw, 30px); font-weight: 300; font-variant-numeric: tabular-nums; }
  #lapsay.gold b { color: #ffcf8f; }
  #done #d-laps { margin: -6px 0 18px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.18); font-size: 14px; font-variant-numeric: tabular-nums; }
```

```css
// upstream 4ca39d8:index.html L217–217
  body.clean #hud, body.clean #ctl, body.clean #place, body.clean #menu, body.clean #devices, body.clean #toast, body.clean #help, body.clean #log, body.clean #credit, body.clean #lapbar, body.clean #lapsay { display: none; }
```

```css
// upstream 4ca39d8:index.html L221–226
  #lapgap { position: fixed; right: 30px; bottom: 26px; text-align: right; text-shadow: 0 1px 12px rgba(0,0,0,.55); font-variant-numeric: tabular-nums; pointer-events: none; }
  #lapgap[hidden], body.clean #lapgap, body:has(#loading) #lapgap { display: none; }
  #lapgap b { display: block; font-size: 30px; font-weight: 300; letter-spacing: -.01em; } #lapgap.gold b { color: #ffcf8f; }
  #lapgap span { display: block; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; opacity: .75; }
  #lapgap small { display: block; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; opacity: .5; margin-top: 3px; }
  #lapgap.credit { bottom: 46px; } #lapgap.high { bottom: 132px; }
```

### HTML
Menu (upstream accordion form; map to our flat form, see Steps):

```html
// upstream 4ca39d8:index.html L279–282
      <button class="row" aria-expanded="false"><span class="k">Lap target</span><span class="right"><span class="v" id="lapv">Off</span><span class="chev"></span></span></button>
      <div class="inner">
        <div class="stack" style="padding-bottom:4px" title="A lap time to ride against. Four times a lap, a line of text says how you are doing, then goes. Your best lap on each course is kept in this browser."><div class="seg" id="laptarget"><button data-l="off" class="on">Off</button><button data-l="easy">Easy</button><button data-l="steady">Steady</button><button data-l="strong">Strong</button><button data-l="best" hidden>My best</button></div></div>
        <div class="hint" id="lapnote"></div>
```

Overlays and help and summary:

```html
// upstream 4ca39d8:index.html L311–314
<div id="lapbar" hidden><i id="lapfill"></i><u style="left:25%"></u><u style="left:50%"></u><u style="left:75%"></u></div>
<div id="lapgap" hidden><b id="lg-n">—</b><span id="lg-l"></span><small id="lg-t"></small></div>
<div id="streambar" hidden><b id="sb-a"></b><span id="sb-b"></span></div>
<div id="lapsay" aria-live="polite"><small id="lapsay-a"></small><b id="lapsay-b"></b></div>
```

```html
// upstream 4ca39d8:index.html L343–344
  <h3>Lap target</h3>
  <p>Choose <b>Easy</b>, <b>Steady</b> or <b>Strong</b> under Lap target in Settings, or <b>My best</b> once you have finished a lap. At each quarter of the lap a line of text says how you are doing against that lap time, then fades. A lap you skip part of does not count.</p>
```

```html
// upstream 4ca39d8:index.html L359–359
  <div id="d-laps" hidden></div>
```

### JS: callers in the page

```js
// upstream 4ca39d8:index.html L3401–3401
const skip = m => { st.s = (((st.s + m) % LEN) + LEN) % LEN; if (st.lapVoid) st.lapVoid(); };   // a lap with a skip in it does not count
```

```js
// upstream 4ca39d8:index.html L3434–3434
  const ltext = st.lapResult ? st.lapResult() : ''; $('d-laps').hidden = !ltext; $('d-laps').textContent = ltext;
```

```js
// upstream 4ca39d8:index.html L3569–3569
$('again').addEventListener('click', () => { if (st.newRide) st.newRide(); st.dist = st.time = st.work = st.climb = 0; st.track = []; st.sampled = -1; if (st.pacerReset) st.pacerReset(); if (st.ghostReset) st.ghostReset(); if (st.lapReset) st.lapReset(); resumeRide(); });
```

```js
// upstream 4ca39d8:index.html L5009–5009
  stepLap(dt);
```

### JS: the bell
`strike` is the same as ours in `src/audio/christmas.ts` L43–50 (ours takes `ac` as first argument).

```js
// upstream 4ca39d8:index.html L4181–4189
function lapBell() {
  if (!audio || !snd.world) return null;
  const ac = audio.ac, t = ac.currentTime + 0.03, g = ac.createGain(); g.gain.value = 0.9 * snd.wv; g.connect(ac.destination);
  strike(t, 659.3, [[1, 1, 3.2], [2.01, 0.3, 1.8], [3.02, 0.1, 1.1], [4.2, 0.04, 0.6]], 0.085, g);
  strike(t + 0.012, 987.8, [[1, 1, 2.4], [2.01, 0.2, 1.2]], 0.026, g);
  setTimeout(() => g.disconnect(), 4500);
  return g;
}
st.lapBell = () => lapBell();
```

### JS: laps and the lap target

```js
// upstream 4ca39d8:index.html L4484–4598
/* ---------- laps and the lap target ----------
   The lap runs from where the ride begins, once round the course. Every lap is timed, and the best on each course is
   kept in this browser with its time at every 25 m. A lap target is a lap time to ride against: Easy, Steady and Strong
   are riders at a fixed power, whose lap the game works out by riding the course itself with the same sums it uses for
   you; My best is your own best lap. It is deliberately quiet: one line of text at each quarter, gold when you are ahead,
   plain when you are behind, never red, and past a minute behind it stops counting. A lap with a skip in it does not count. */
const LAP_KEY = 'golden-hour-ride-lap-' + RIDE_ID, LAP_SET = 'golden-hour-ride-laptarget', LSTEP = 25, LN = Math.ceil(LEN / LSTEP);
const LEVELS = { easy: ['Easy', 130], steady: ['Steady', 170], strong: ['Strong', 240] };   // on the Alps lap: about 11:00, 8:40 and 7:00
const lap = { live: true, n: 1, t: 0, p: 0, splits: [0], done: [], target: 'off', said: 0, sayT: 0, tables: {} }, lpose = mkPose();
let bestLap = (() => { try { const b = JSON.parse(localStorage.getItem(LAP_KEY)); return b && Array.isArray(b.s) && b.s.length === LN + 1 ? b : null; } catch { return null; } })();
let slopes = null;
// the time at every 25 m of a lap ridden at steady watts: two laps, keeping the second, so it starts at speed
const levelTable = watts => {
  if (!slopes) { slopes = new Float32Array(LN + 1); for (let i = 0; i <= LN; i++) slopes[i] = at((START + i * LSTEP) % LEN, lpose).t.y; }
  const T = new Array(LN + 1); let v = 6;
  for (let pass = 0; pass < 2; pass++) {
    let p = 0, t = 0, next = 0;
    while (p < LEN) {
      while (next < LN && p >= next * LSTEP) T[next++] = t;
      const y = slopes[Math.min(LN, Math.round(p / LSTEP))], slope = y > 0 ? y : y * 0.5, brake = v > 15 ? MASS * 0.5 * (v - 15) : 0;
      v = Math.max(0.5, v + (watts / Math.max(v, 2) - MASS * 9.81 * (slope + 0.004) - 0.5 * 1.2 * 0.32 * v * v - brake) / MASS * 0.1);
      p += v * 0.1; t += 0.1;
    }
    T[LN] = t;
  }
  return T;
};
const targetTable = () => lap.target === 'best' ? (bestLap && bestLap.s) : LEVELS[lap.target] ? (lap.tables[lap.target] ||= levelTable(LEVELS[lap.target][1])) : null;
const targetName = () => lap.target === 'best' ? 'your best' : LEVELS[lap.target][0];
const timeAt = (T, p) => { const i = Math.min(LN - 1, Math.floor(p / LSTEP)), len = i === LN - 1 ? LEN - i * LSTEP : LSTEP; return T[i] + (T[i + 1] - T[i]) * Math.min(1, (p - i * LSTEP) / len); };
const secs = x => Math.max(1, Math.round(x)) + ' s';
const lapSay = (a, b, gold, hold = 6) => { $('lapsay-a').textContent = a; $('lapsay-b').textContent = b; $('lapsay').className = 'on' + (gold ? ' gold' : ''); lap.sayT = hold; };
const lapNote = () => {
  const T = LEVELS[lap.target] && targetTable();
  $('lapnote').textContent = [T ? `${LEVELS[lap.target][0]} is a rider holding ${LEVELS[lap.target][1]} watts all the way round, who laps here in ${clockTime(T[LN])}.` : lap.target === 'off' ? 'A rider at a steady power to race round the lap. Four times a lap you are told how you are doing.' : '', bestLap ? `Your best lap here is ${clockTime(bestLap.t)}.` : ''].filter(Boolean).join(' ');
  for (const b of $('laptarget').children) {                // each choice says what it is: the watts that rider holds, or the time of your best lap
    const l = b.dataset.l, sub = LEVELS[l] ? LEVELS[l][1] + ' W' : l === 'best' && bestLap ? clockTime(bestLap.t) : '';
    if (sub && (b.lastElementChild || b.appendChild(document.createElement('small'))).textContent !== sub) b.lastElementChild.textContent = sub;
    b.classList.toggle('on', l === lap.target); if (l === 'best') b.hidden = !bestLap; }
  $('lapv').textContent = lap.target === 'off' ? 'Off' : lap.target === 'best' ? 'My best' : LEVELS[lap.target] ? LEVELS[lap.target][0] : 'Off';
};
const setLapTarget = k => {
  if (k !== 'off' && k !== 'best' && !LEVELS[k]) return;
  if (k === 'best' && !bestLap) return;
  lap.target = k; try { localStorage.setItem(LAP_SET, k); } catch {}
  lapNote(); return k === 'off' ? 'Lap target off' : 'Lap target: ' + (k === 'best' ? 'my best' : LEVELS[k][0]);
};
for (const b of $('laptarget').children) b.addEventListener('click', () => setLapTarget(b.dataset.l));
try { const k = localStorage.getItem(LAP_SET); if (k && (k !== 'best' || bestLap)) lap.target = LEVELS[k] || k === 'best' ? k : 'off'; } catch {}
lapNote();
const startLap = () => { lap.live = true; lap.t = 0; lap.splits = [0]; lap.said = 0; };
const finishLap = () => {
  const t = lap.t, T = targetTable(), prev = bestLap;
  while (lap.splits.length < LN) lap.splits.push(t);
  lap.splits[LN] = t; lap.done.push(t);
  // the end of a lap is good news or no news
  const good = !prev ? 'Your first lap here' : t < prev.t ? `Your best here, by ${secs(prev.t - t)}` : T && lap.target !== 'best' && t < T[LN] ? `${secs(T[LN] - t)} inside ${targetName()}` : '';
  if (!prev || t < prev.t) { bestLap = { t: +t.toFixed(1), s: lap.splits.map(x => +x.toFixed(1)) }; try { localStorage.setItem(LAP_KEY, JSON.stringify(bestLap)); } catch {} lapNote(); }
  if (lap.target !== 'off') good ? lapSay(`Lap ${lap.n} · ${clockTime(t)}`, good, true, 8) : lapSay(`Lap ${lap.n}`, clockTime(t), false, 8);
  else lapSay(`Lap ${lap.n}`, clockTime(t), false, 6);          // with no target: just the lap and its time, plain, then gone
  lapPost.cross();
  lap.n++; startLap();
};
function stepLap(dt) {
  lapPost.step(dt);
  if (SCENERY !== null) return;
  const p = (((st.s - START) % LEN) + LEN) % LEN;
  if (lap.sayT > 0 && (lap.sayT -= dt) <= 0) $('lapsay').classList.remove('on');
  if (lap.p === null) lap.p = p;                           // just skipped: pick the road up from here, no lap running
  else if (!st.stopped) {
    const crossed = p < lap.p - LEN / 2;                   // round past the line
    if (lap.live) {
      lap.t += dt;
      if (crossed) finishLap();
      else {
        const i = Math.floor(p / LSTEP); while (lap.splits.length <= i && lap.splits.length < LN) lap.splits.push(lap.t);
        const q = Math.floor(p / LEN * 4), T = q > lap.said && q < 4 && targetTable();
        if (q > lap.said) lap.said = q;
        if (T) {
          const gap = timeAt(T, p) - lap.t, where = ['', 'A quarter round', 'Halfway', 'Three quarters'][q];
          if (gap >= 1.5) lapSay(where, `${secs(gap)} ahead of ${targetName()}`, true);
          else if (gap > -1.5) lapSay(where, `Level with ${targetName()}`, true);
          else if (gap > -60) lapSay(where, `${secs(-gap)} to find`, false);
          else lapSay(where, `${clockTime(lap.t)} so far`, false);     // too far back to be worth counting
        }
      }
    } else if (crossed) startLap();
    lap.p = p;
  }
  const show = lap.target !== 'off' && lap.live;
  if ($('lapbar').hidden === show) $('lapbar').hidden = !show;
  if (show) $('lapfill').style.transform = `scaleX(${(p / LEN).toFixed(4)})`;
  // the gap to the target, once a second, in whole seconds. It keeps quiet when there is nothing kind or useful to say:
  // for the first 20 seconds of a lap, while the gap is still jumping about, and past a minute behind.
  const lg = $('lapgap');
  if (lg.hidden === show) lg.hidden = !show;
  if (show && (lap.gapT = (lap.gapT || 0) - dt) <= 0) {
    lap.gapT = 1;
    const T = targetTable(), gap = T ? timeAt(T, p) - lap.t : null, quiet = gap === null || lap.t < 20 || gap < -60, n = quiet ? 0 : Math.round(gap);
    $('lg-n').textContent = quiet ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' s';
    lg.classList.toggle('gold', !quiet && n >= 0);
    const name = targetName(); $('lg-l').textContent = name[0].toUpperCase() + name.slice(1);
    $('lg-t').textContent = `Lap ${lap.n} · ${clockTime(lap.t)}`;
    if (!gaze.yaw && !gaze.pitch) { hudEdge.set(0.24, 0.03, -0.11); rig.localToWorld(hudEdge).project(camera);            // never over the right-hand hood: in a narrow window it moves up above the bars
    lg.classList.toggle('high', innerWidth - 30 - (hudEdge.x * 0.5 + 0.5) * innerWidth < 150); }
    lg.classList.toggle('credit', !!real);
  }
}
st.lapVoid = () => { lap.live = false; lap.p = null; };
st.lapStart = () => { lap.p = null; startLap(); };           // Restart: a fresh lap from wherever the start is
st.lapReset = () => { lap.done = []; lap.n = 1; };          // New ride: the count starts again; the lap in progress carries on
st.lapResult = () => lap.done.length ? `Lap${lap.done.length > 1 ? 's' : ''}: ${lap.done.slice(-8).map(clockTime).join(' · ')}${bestLap ? `. Your best here: ${clockTime(bestLap.t)}` : ''}` : '';
st.laps = () => ({ done: lap.done.slice(-8).map(t => Math.round(t)), best: bestLap ? Math.round(bestLap.t) : 0 });   // for the phone's summary
st.lap = lap; st.setLapTarget = setLapTarget; st.levelTable = levelTable;                // for testing

```

### JS: the lap post (scene)

```js
// upstream 4ca39d8:index.html L4599–4656
/* ---------- the lap post ----------
   Where the lap begins, a pale post stands on the verge and a worn line crosses the road: something in the world to ride
   toward, not a banner. The post carries one gold band for each lap of this ride (up to eight), and the newest band
   glows for a few seconds as you come over the line. */
const lapPost = (() => {
  const q = at(START, mkPose()), G = new THREE.Group(), OFF = 4.0, gx = q.p.x + q.r.x * OFF, gz = q.p.z + q.r.z * OFF;
  G.position.set(gx, Math.max(q.p.y - 0.12, meshH(gx, gz)), gz);     // on the verge, or on the ground where that stands higher
  G.rotation.y = Math.atan2(-q.t.x * 0.9 - q.r.x * 0.45, -q.t.z * 0.9 - q.r.z * 0.45);    // its face turned to the rider coming up the road, and a little toward the road
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; G.add(m); return m; };
  const gold = () => M(0xd8a445, { emissive: 0xffb04a, emissiveIntensity: 0.35, roughness: 0.6 });
  const rings = (r, top, gap) => Array.from({ length: 8 }, (_, k) => add(new THREE.CylinderGeometry(r, r, 0.034, 16, 1, true), gold(), 0, top - k * gap, 0));
  const bars = (w, top, gap, z) => Array.from({ length: 8 }, (_, k) => add(new THREE.BoxGeometry(w, 0.02, 0.012), gold(), 0, top - k * gap, z));
  // a stone with a rounded head: the body, and a drum laid across its top
  const stone = (w, h, d, body, head) => { add(new THREE.BoxGeometry(w, h + 0.3, d), body, 0, h / 2 - 0.15, 0); add(new THREE.CylinderGeometry(w / 2, w / 2, d, 20).rotateX(Math.PI / 2), head, 0, h, 0); };
  let bands, lamp = null, lampMat = null;
  if (XMAS) {                                              // a wooden post with a lantern, and snow lying on it
    const wood = M(0x4a3426);
    add(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 10), wood, 0, 0.9, 0); add(new THREE.BoxGeometry(0.5, 0.06, 0.06), wood, -0.2, 2.02, 0);
    add(new THREE.BoxGeometry(0.56, 0.05, 0.1), M(0xeef2fa), -0.2, 2.075, 0); add(new THREE.SphereGeometry(0.075, 12, 8), M(0xeef2fa), 0, 2.12, 0);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), wood, -0.4, 1.93, 0);
    lampMat = M(0xc98a3a, { emissive: 0xff9a3c, emissiveIntensity: 0.14 });      // kept low: anything brighter is smeared across the picture by the sun-ray effect
    add(new THREE.BoxGeometry(0.13, 0.2, 0.13), lampMat, -0.4, 1.76, 0).castShadow = false;
    add(new THREE.ConeGeometry(0.11, 0.07, 4).rotateY(Math.PI / 4), wood, -0.4, 1.895, 0); add(new THREE.BoxGeometry(0.15, 0.025, 0.15), wood, -0.4, 1.65, 0);
    lamp = new THREE.PointLight(0xffb060, 9, 11, 2); lamp.position.set(-0.4, 1.76, 0.12); G.add(lamp);
    bands = rings(0.058, 1.3, 0.075);
  } else if (real) {                                       // Leckhampton: a weathered Cotswold stone milestone
    const st1 = M(0xb9ae93, { roughness: 1 }); stone(0.46, 0.86, 0.2, st1, st1);
    bands = bars(0.27, 0.84, 0.058, 0.102);
  } else if (YEARLANE) {                                   // the lane: a wooden finger post, its board pointing on down the road
    const wood = M(0x7d5f3c), board = M(0xa8855a);
    add(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 10), wood, 0, 0.9, 0); add(new THREE.ConeGeometry(0.06, 0.1, 10), wood, 0, 2.15, 0);
    const sh = new THREE.Shape([[0, -0.085], [-0.62, -0.085], [-0.74, 0], [-0.62, 0.085], [0, 0.085]].map(v => new THREE.Vector2(...v)));
    add(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), board, -0.04, 1.86, 0.03);     // the board faces you and points in toward the road
    bands = rings(0.058, 1.3, 0.075);
  } else if (ALPINE || COTS) {                             // the plain pale post
    const pale = M(0xe6dfcf); add(new THREE.CylinderGeometry(0.075, 0.088, 1.42, 16), pale, 0, 0.41, 0); add(new THREE.SphereGeometry(0.075, 16, 8), pale, 0, 1.12, 0);
    bands = rings(0.083, 1.0, 0.072);
  } else {                                                 // the Alps: a kilometre stone, white with a yellow head
    stone(0.42, 0.78, 0.24, M(0xf0ece1), M(0xe2b030, { roughness: 0.8 }));
    bands = bars(0.25, 0.74, 0.056, 0.122);
  }
  bands.forEach(m => { m.castShadow = false; m.visible = false; });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.13).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2ecdd, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  line.position.set(q.p.x, q.p.y + 0.012, q.p.z); line.rotation.y = Math.atan2(-q.r.z, q.r.x); line.renderOrder = 1;
  scene.add(G, line);
  let glow = 0, shown = -1;
  const step = dt => {
    const n = Math.min(8, lap.n);
    if (n !== shown) { shown = n; bands.forEach((m, k) => { m.visible = k < n; }); }
    if (glow > 0) glow = Math.max(0, glow - dt);
    const g = Math.min(1, glow / 2);
    bands.forEach((m, k) => { m.material.emissiveIntensity = 0.35 + (k === n - 1 ? 7 * g : 0); });
    if (lamp) { const fl = 0.9 + 0.07 * Math.sin(uTime.value * 9.1) + 0.04 * Math.sin(uTime.value * 23.7); lamp.intensity = (9 + 22 * g) * fl; lampMat.emissiveIntensity = (0.14 + 0.16 * g) * fl; }   // the lantern flickers, and brightens as you pass
  };
  step(0);
  return { step, cross: () => { glow = 5; lapBell(); } };
})();
```

No binary assets. The bell is synthesised.

## Target files

| Path | New/changed | What |
|---|---|---|
| `src/core/laps.ts` | new (pure) | `LSTEP`, `LEVELS`, `lapCount(len)`, `levelTable`, `timeAt`, `lapPos`, `crossedLine`, `quarterLine`, `gapLine`, `finishLine`, `lapResult`, `isBestLap`, `lapNote`, `levelSub` |
| `src/core/laps.test.ts` | new | unit tests, 90 % (already covered by the `src/core/**` glob in `PURE`) |
| `src/core/gap-text.ts` | changed | add `clockTime` (moved from `src/ui/done.ts` L6, now exported). Plan 08 also needs it; whichever lands first does the move |
| `src/core/gap-text.test.ts` | changed | `clockTime` cases (0 → `0:00`, 59.6 → `1:00`, 3725 → `1:02:05`) |
| `src/storage/keys.ts` | changed | `KEYS.lapTarget: 'golden-hour-ride-laptarget'`, `lapKey(course) = 'golden-hour-ride-lap-' + course` |
| `src/storage/laps.ts` | new | `loadBestLap(course, ln)`, `saveBestLap(course, b)`, `loadLapTarget()`, `saveLapTarget(k)` via `storage/local.ts` |
| `src/storage/storage.test.ts` | changed | round trip of best lap and target, bad JSON → null, wrong length → null |
| `src/ui/laps.ts` | new | the lap state machine (`stepLap`), menu buttons, `#lapnote`, `#lapbar`, `#lapsay`, `#lapgap`, `st.lap*` hooks |
| `src/scene/lap-post.ts` | new | marker + worn line, `build(scene, road, ground, kind)` → `{ step(dt, n, time), cross() }` |
| `src/audio/christmas.ts` | changed | `export` `strike` (and its `Partial3` type) |
| `src/audio/wind.ts` | changed | `export function lapBell(): void` (uses the private `audio`) |
| `src/scene/cockpit.ts` | changed | return a `hoodX(side, camera)` helper that gives the hood's screen x in CSS px (used by `#lapgap.high`; plan 08 can reuse it) |
| `src/ui/menu.ts` | changed | `skip` (L39) calls `st.lapVoid?.()` |
| `src/ui/done.ts` | changed | import `clockTime`; `stopRide` fills `#d-laps`; New ride calls `st.lapReset?.()` |
| `src/main.ts` | changed | build the post, `initLaps(...)`, call `updateLaps(dt)` in `frame` after `updateGhost` |
| `src/state.ts` | changed | add `lapVoid`, `lapReset`, `lapResult`, `lap`, `setLapTarget`, `levelTable` to `RideState` |
| `index.html` | changed | menu block, overlays, help text, `#d-laps` |
| `src/styles/app.css` | changed | the lap CSS, with tokens |
| `src/styles/tokens.css`, `DESIGN.md` | changed | `--white-20`, `--white-75`, new type roles |
| `e2e/laps.spec.ts` | new | see Tests |

## Steps
1. **Move `clockTime`.** Cut it from `src/ui/done.ts` L6 into `src/core/gap-text.ts` as `export const clockTime`. Import it in `done.ts`. Upstream `clockTime` → ours `clockTime`.
2. **Keys.** In `src/storage/keys.ts` add `lapTarget: 'golden-hour-ride-laptarget'` to `KEYS` and `export const lapKey = (course: string): string => 'golden-hour-ride-lap-' + course;`. Same strings as upstream. Upstream's `RIDE_ID` equals `COURSE` for valley and leckhampton, so Christmas shares the valley's best lap. That is correct: same road.
3. **`src/core/laps.ts` (pure).** Port, with these signatures:
   - `LSTEP = 25`; `LEVELS = { easy: ['Easy', 130], steady: ['Steady', 170], strong: ['Strong', 240] } as const`; `type LapTarget = 'off' | 'easy' | 'steady' | 'strong' | 'best'`.
   - `lapCount(len) = Math.ceil(len / LSTEP)` (upstream `LN`).
   - `levelTable(slopes: ArrayLike<number>, len: number, watts: number): number[]`. Same two-pass loop. Replace the inline speed line with `v = speedFor(watts, y, v, 0.1)` from `src/core/physics.ts`. It is the same formula (descents half, brake above 15 m/s, `MASS` 80, drag 0.32). `slopes[i]` is passed in: the caller samples `road.at((start + i * LSTEP) % len, pose).t.y` for `i = 0..LN` (upstream `at(..., lpose).t.y`).
   - `timeAt(T, p, len)` as upstream.
   - `lapPos(s, start, len) = (((s - start) % len) + len) % len`.
   - `crossedLine(p, prevP, len) = p < prevP - len / 2`.
   - `quarterLine(gap, name, lapT): { a: string; b: string; gold: boolean }`, the four branches of the quarter message (`where` is chosen by the caller from `q`). Keep `secs(x) = Math.max(1, Math.round(x)) + ' s'`.
   - `gapLine(gap: number | null, lapT: number): { text: string; gold: boolean }`. Quiet when `gap === null || lapT < 20 || gap < -60` → `'—'`. Else `+n s` / `−n s` (U+2212) / `0 s`; gold when `n >= 0`.
   - `finishLine(t, prevBest: number | null, targetT: number | null, target: LapTarget, n: number): { a; b; gold; hold }`. Encodes the `good` text and the three `lapSay` cases at the end of `finishLap`, including the no-target case from 798e378.
   - `isBestLap(b, ln)`: `b && Array.isArray(b.s) && b.s.length === ln + 1` and `typeof b.t === 'number'` (add the number check; upstream lacks it).
   - `lapResult(done: number[], best: number | null)`: the summary string.
   - `lapNote(target, levelLapT: number | null, bestT: number | null)` and `levelSub(key, bestT)`: the 5700bd4 texts.
4. **`src/storage/laps.ts`.** `loadBestLap(course, ln)` uses `readJson(lapKey(course))` and `isBestLap`. `saveBestLap` uses `write`. `loadLapTarget()` returns a valid `LapTarget` or `'off'`. The `'best'` fallback to `'off'` when no best lap exists happens in `ui/laps.ts`.
5. **`src/ui/laps.ts`.** Port upstream `lap` object, `startLap`, `finishLap`, `stepLap`, `setLapTarget`, `lapSay`, and the `st.*` hooks, calling the pure helpers. Mapping:
   - `st.s`, `st.stopped` → same fields in `src/state.ts`. `START` → `course.file.start` (`st.s` at `createState`). `LEN` → `road.len`.
   - `SCENERY !== null` → the `scenery` flag from `main.ts` (pass in `initLaps`).
   - `lapPost.step/cross` → the object from `scene/lap-post.ts`, passed in.
   - `lapBell()` → `lapBell` from `audio/wind.ts`.
   - `$('lapv')` → drop (no accordion here). The menu chip row itself shows the choice with `.on`.
   - `hudEdge ... rig.localToWorld ... project(camera)` → `bars.hoodX(1, camera)` from `scene/cockpit.ts`. Use our right hood position `(0.207, 0.022, -0.115)` (L22), or the new one from plan 05 if that lands first. No `gaze` here, so drop that guard.
   - `real` (for `#lapgap.credit`) → `!!real` from `main.ts`, or better: whether `#credit` has text.
   - `st.laps` (phone summary), `st.lapStart` (upstream Restart, plan 02) and `st.lapBell` (Present Run game) are out of scope. If plan 02 lands, add `st.lapStart = () => { lap.p = null; startLap(); }` there.
   - `lapSay` sets `#lapsay` `className`; `#lapfill` gets `style.transform = scaleX(...)` (no colour, passes `design.spec.ts`).
6. **Marker choice.** Do not copy upstream's `real ? milestone : ...` test. It would put a Cotswold milestone on any future real course (M6d Wienerwald). Pick by id in `main.ts`: `const marker = XMAS ? 'lantern' : COURSE === 'leckhampton' ? 'milestone' : 'kmstone';`. A future course falls back to `kmstone` until someone picks one. Optional later: a `marker` field in `CourseEntry` (`src/course/registry.ts`).
7. **`src/scene/lap-post.ts`.** Port the `lapPost` IIFE as `build(scene, road, ground, kind)`. Keep only the `XMAS`, `real`, and final `else` branches, renamed `lantern`, `milestone`, `kmstone`. `at(START, mkPose())` → `road.at(start, pose)`. `meshH(gx, gz)` → `ground.meshH(gx, gz)` (`src/scene/terrain.ts` L100). `uTime.value` → `U.time.value` (`src/scene/util.ts`). `lap.n` → pass `n` to `step(dt, n)`. `scene.add(G, line)`. Scene colours (`0xd8a445` etc.) stay inline: the 3D scene is exempt.
8. **Bell.** `export` `strike` from `src/audio/christmas.ts`. In `wind.ts` add `export function lapBell(): void { if (!audio) return; ... }` with the upstream body. Upstream gain is `0.9 * snd.wv` and default `wv` is 0.6. We have no world-sound volume, so use `0.54`. If plan 12 lands, gate on `soundState().world` and use its volume.
9. **Skip.** In `src/ui/menu.ts` L39 `skip` add `st.lapVoid?.()`. Note: `st.goNear` and tests that write `ride.s` directly do NOT void the lap. That is fine for tests, but say so in the comment.
10. **Summary and New ride.** In `src/ui/done.ts` `stopRide` add the `#d-laps` line after the ghost line (upstream L3434). In the `again` handler add `st.lapReset?.()` after `ghostReset`.
11. **`main.ts`.** After `initGhost`: build the post, sample slopes lazily (inside `ui/laps.ts` on the first `levelTable` call, like upstream), `initLaps({ course: COURSE, road, start: course.file.start, scenery, post, hoodX })`. In `frame` after `updateGhost(road, dt)` call `updateLaps(dt)`.
12. **HTML.** Under `<div class="lab">Pacer and ghost</div>` block (index.html L36–39) add:
    `<div class="lab">Lap target</div>`, `<span id="laptarget" title="...">` with five `<button data-l=...>` (My best `hidden`), then `<div id="lapnote"></div>`. Add `#lapbar`, `#lapgap`, `#lapsay` after `#toast`. Replace the inline `style="left:25%"` on the `<u>` ticks with classes or `:nth-child` rules in CSS (no colour, but keep HTML clean). Add the help section and `#d-laps` after `#d-ghost` (index.html L92).
13. **CSS.** Port the rules with tokens (see DESIGN.md impact). Extend the `body.clean` list (app.css L90) with `#lapbar, #lapsay, #lapgap`. Hide `#lapgap` while `#loading` exists if our loading screen keeps the HUD hidden too.

## Tests
- `src/core/laps.test.ts`:
  - `levelTable` on a flat slopes array: monotonic, `T[0] === 0`, last entry ≈ `len / steady speed`; higher watts → shorter lap; uphill slopes → longer lap than flat.
  - `levelTable` second pass starts at speed (first split interval shorter than with a standing start).
  - `timeAt`: at 0, at an exact split, between splits, and in the short last segment when `len % 25 !== 0`.
  - `lapPos` wraps negatives; `crossedLine` true on wrap, false on small backward moves.
  - `quarterLine`: gap 5 → gold "5 s ahead of Steady"; 0.5 → "Level with"; −10 → "10 s to find", not gold; −90 → "m:ss so far".
  - `gapLine`: null → "—"; lapT 10 → "—"; −61 → "—"; 4.4 → "+4 s" gold; −3 → "−3 s" not gold; 0 → "0 s" gold.
  - `finishLine`: first lap; new best by n s; inside target; plain; no-target hold 6.
  - `isBestLap`, `lapResult` (one lap, many laps capped to 8), `lapNote`, `levelSub`.
- `src/core/gap-text.test.ts`: `clockTime`.
- `src/storage/storage.test.ts`: best lap round trip, wrong length → null; target round trip, junk → `'off'`.
- `e2e/laps.spec.ts` (fixture `test` from `e2e/fixtures/test.ts`):
  - Lap target buttons show "130 W", "170 W", "240 W"; clicking Steady sets `.on`, `#lapnote` mentions "170 watts", and `localStorage['golden-hour-ride-laptarget'] === 'steady'`. Reload keeps it.
  - Crossing: put `start` and `len` on the `lap` object in `ui/laps.ts` (`lap.start`, `lap.len`) so tests can read them. Call `ride.setLapTarget('steady')`, set `ride.lap.t = 400`, then `ride.s = (ride.lap.start - 5 + ride.lap.len) % ride.lap.len` and wait. Expect `#lapsay` to get class `on` with "Lap 1", `localStorage['golden-hour-ride-lap-valley']` to parse with `s.length === lapCount + 1`, and the My best button visible. (Setting `ride.s` directly does not void the lap; only `skip` does.)
  - Skip voids: press ArrowRight; `ride.lap.live === false`.
  - Stop: `#d-laps` shows "Lap: …" after one crossing.
  - Gap: with Steady on and `ride.lap.t > 20`, `#lapgap` is visible and `#lg-n` matches `/^[+−]?\d+ s$|^—$/`.
  - `?theme=christmas` and `?course=leckhampton` load with no page errors (marker branches run).
- `e2e/legacy-data.spec.ts`: no change needed; the new keys are additive. Confirm it still passes.
- `e2e/frame.spec.ts` / first-frame baseline: the baseline file only stores a load time (`ms`), not pixels, so the post at the start does not break it.

## DESIGN.md impact
| Upstream | Use | Ours |
|---|---|---|
| `#ffcf8f` | lap ticks, gold text | `--c-accent` |
| `rgba(255,255,255,.2)` | lap bar track | new `--white-20` (lap progress track) |
| `rgba(255,255,255,.75)` | lap bar fill | new `--white-75` (lap progress fill) |
| `rgba(0,0,0,.6)` | `#lapsay` shadow | `--shadow-60` |
| `rgba(0,0,0,.55)` | `#lapgap` shadow | `--shadow-55` |
| `rgba(255,255,255,.18)` | `#d-laps` border | `--white-18` |

Add `--white-20` and `--white-75` to `src/styles/tokens.css` and to the white-steps line in DESIGN.md.

Type: add rows "Lap line (`#lapsay b`) | `clamp(20px, 2.6vw, 30px)` | 300" and "Lap line heading | 11px | 500 | `.16em` | uppercase, opacity `.8`". `#lapgap b` reuses "HUD number". `#lapgap small` is a new "Lap time under the gap | 10px | `.12em` | uppercase, opacity `.5`". `#d-laps` uses "Summary line". Chip sub-label `#laptarget small`: 10px, 400 (new weight, add 400 to "Weights in use").

Spacing: bottom-right inset `right: 30px; bottom: 26px` mirrors the HUD; `.credit` lifts it to 46px, `.high` to 132px. Add to "Spacing and radii". Lap bar: 3px high at `top: 0`.

## window.ride / DOM IDs
- New hooks: `lapVoid`, `lapReset`, `lapResult`, `lap`, `setLapTarget`, `levelTable` (tests). Add to `RideState` in `src/state.ts` and to its doc comment. None is used by `remote-laptop.js`, so `remote-hooks.spec.ts` needs no change.
- New IDs: `laptarget`, `lapnote`, `lapbar`, `lapfill`, `lapgap`, `lg-n`, `lg-l`, `lg-t`, `lapsay`, `lapsay-a`, `lapsay-b`, `d-laps`. No existing ID changes.
- Upstream's `st.laps` (phone summary, `remote/remote-laptop.js` L49 and `remote.html` L188) is out of scope while the relay is unhosted.

## Roadmap conflicts
- **core/pacer, planned core/opponents.ts (M6b/M8):** the lap target is a time table, not a rider on the road. Keep it out of the opponents list. It can be shown on the minimap later as a dot via `timeAt` inverted, but that is not planned.
- **M6b minimap (140×140 bottom-left):** no conflict. `#lapgap` is bottom right.
- **M6a (HR/cadence, new track format):** none. Laps do not touch the track.
- **M7 (rides and ghosts on the server):** best laps are local, like ghosts today. The design says ghosts move to the server in M7. Decide whether best laps follow (they can be derived from a ride's 1 Hz track if splits are kept), or stay local. Add an entry to `docs/OPEN_ISSUES.md`. Title screen overlay: hide `#lapgap`/`#lapbar` while it shows.
- **M8 live riders:** a lap number is per rider; the shared start point is the same, so lap counts are comparable. Nothing to do now.
- **Plan 02 (Restart):** add `st.lapStart`. **Plan 05 (hoods):** changes the hood position used for `#lapgap.high`. **Plan 08:** shares `clockTime` and the hood-projection helper. **Plan 12 (world sounds):** gate the bell on its switch.
- **`#credit`:** on Leckhampton the credit line sits bottom right; `#lapgap.credit` lifts above it.

## Risks
- `levelTable` cost: about `2 × len / (v × 0.1)` steps, roughly 20k for a 10 km lap. Fine, computed once per level on demand.
- Lap timing uses frame `dt`; a backgrounded tab (dt clamped to 0.05) under-counts. Same as ride time today.
- Upstream detects crossing by a wrap of more than half a lap. A skip of ±250 m near the line voids the lap anyway, so no false laps.
- The lantern post's `PointLight` is one more dynamic light on the Christmas scene. Check frame time on a slow machine.
- The post sits at `course.file.start`, which may be on a building or sheep stamp on Leckhampton. Check by eye; adjust `OFF` per side (`st.lane` sign tells which verge).

## Acceptance
- `npm run verify` passes (typecheck, lint, vitest with coverage ≥ 90 % for `src/core/laps.ts` and `src/storage/keys.ts`, build, Playwright `gate` including `design.spec.ts` and the new `laps.spec.ts`).
- Manual: on the valley, Leckhampton and `?theme=christmas`, ride across the start: the right marker stands on the verge, a band appears and glows, a bell sounds (after a click has started audio), "Lap 1 · m:ss" shows.
- With Steady on: quarter lines appear at 25/50/75 %, the gap at the bottom right updates once a second and never overlaps the right hood in a narrow window or the credit on Leckhampton.
- Skip mid-lap: no lap time at the next crossing; the following lap counts.
