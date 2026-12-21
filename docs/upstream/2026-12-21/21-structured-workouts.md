# 21 Structured workouts (ERG mode, library, ZWO/ERG/MRC files, ramp test)

Recommendation: **adopt** (in slices). Effort: **L**.

## Goal

A rider presses **Workouts**, sets an FTP and picks one of 12 built-in sessions or opens their own `.zwo`, `.erg` or `.mrc` file. A smart trainer with FTMS control holds each interval's power (ERG mode, FTMS op `0x05` Set Target Power). The clock waits while the rider is not pedalling or the trainer has dropped. If the legs stall, the trainer eases off and brings the power back over six seconds. A ramp test works out FTP. During a workout the gear buttons (and the hills keys/voice "harder/easier") make the whole session 2 % harder or easier. A strip at the top shows the shape of the workout, the target, the power and the time left in the interval. The TCX file gets one lap per interval.

Without an ERG-capable trainer the rider "rides to the number" (slider/keys or a power-only trainer); the workout still runs and logs.

## Upstream commits

- `46d7477` Structured workouts: ERG mode, 12 workouts, your own ZWO, ERG and MRC files, heart rate and cadence. Files: `workouts.js` (new, 98 lines), `index.html` (+309), `tools/pretend-trainer.js` (new, `?trainer=pretend`), `remote/remote-laptop.js` (1 line: gear-shifter row goes above Voice).
- `c65d23a` (Ride together) touched only workout CSS: `#work` width `calc(100vw - 650px)` → `calc(100vw - 830px)` and the narrow breakpoint `1100px` → `1240px` (room for its group list). Intro text gained a line saying each rider in a group can still do their own workout. No logic change. `workouts.js` is unchanged up to `upstream/main`.
- Skipped: `video/` (promo film about workouts, Hyperframes build scripts); the Alpine glint fix in `alpine-world.js` (not our course).

What we already have and do **not** take from upstream: heart rate strap (M6a, `src/devices/heart-rate.ts`, `parse/heart-rate.ts`), cadence from FTMS and Cycling Power (`parse/ftms.ts`, `parse/cycling-power.ts`, `cadence()` in `trainer.ts`), HR/cadence in the track (`TrackPoint` fields `hr`, `cad`) and in TCX trackpoints (`src/export/tcx.ts`). Upstream's `crankCadence`, `bikeDataCadence`, `hrm`, `useStrap`, HR HUD tiles and done-panel HR figures are already covered.

## Upstream code (verbatim)

### `workouts.js` (whole file, upstream/main = 46d7477)

Data format: a workout is `{ id, name, about, steps, test? }`; a step is `{ s, a, b, n, free? }` (seconds, start and end power as a share of FTP, label). Library, parsers, `where()` timing, `tone()` colours, `results()` and `rampFTP()`.

```js
// Structured workouts: the starter set, reading workout files (ZWO, ERG, MRC), and the clock that runs a session.
// Nothing here knows about the screen or the trainer, so it can be tested by itself.
//
// A workout is { id, name, about, steps }. A step is { s, a, b, n }: seconds, the power it begins and ends at as a share of
// the rider's FTP (the most they could hold for about an hour), and what to call it. A step marked free has no target.

const min = (m, a, b = a, n = '') => ({ s: Math.round(m * 60), a, b, n });
const sec = (s, a, b = a, n = '') => ({ s, a, b, n });
// so many efforts with a rest between each (and none after the last, where the cool-down or the next block takes over)
const reps = (count, on, off, name = 'Effort') => Array.from({ length: count }, (_, i) => [...(Array.isArray(on) ? on : [on]).map(x => ({ ...x, n: x.n || `${name} ${i + 1} of ${count}` })), ...(i < count - 1 ? [{ ...off, n: off.n || 'Easy' }] : [])]).flat();
const warm = (m = 10, to = 0.75) => min(m, 0.5, to, 'Warm-up'), cool = (m = 5) => min(m, 0.6, 0.45, 'Cool-down');

export const LIBRARY = [
  { id: 'spin-30', name: 'Easy spin', about: 'Half an hour of light pedalling, for the day after something hard.', steps: [min(5, 0.45, 0.55, 'Warm-up'), min(20, 0.55, 0.55, 'Easy'), min(5, 0.55, 0.45, 'Cool-down')] },
  { id: 'endurance-60', name: 'Endurance', about: 'An hour at a pace you could chat at. The bread and butter of getting fitter.', steps: [min(10, 0.5, 0.65, 'Warm-up'), min(15, 0.65, 0.65, 'Steady'), min(10, 0.7, 0.7, 'A little more'), min(10, 0.65, 0.65, 'Steady'), min(10, 0.7, 0.7, 'A little more'), min(5, 0.6, 0.45, 'Cool-down')] },
  { id: 'tempo-45', name: 'Tempo 3 × 8', about: 'Three brisk eight-minute blocks. You will feel it, but never be on the limit.', steps: [warm(8), ...reps(3, min(8, 0.8), min(3, 0.55), 'Tempo'), cool(7)] },
  { id: 'sweet-2x15', name: 'Sweet spot 2 × 15', about: 'Just under your limit, where most of the gain comes for least of the pain.', steps: [warm(), ...reps(2, min(15, 0.9), min(5, 0.55)), cool()] },
  { id: 'sweet-3x12', name: 'Sweet spot 3 × 12', about: 'A step up from 2 × 15: thirty-six minutes of work in an hour.', steps: [warm(), ...reps(3, min(12, 0.9), min(4, 0.55)), cool(6)] },
  { id: 'threshold-4x8', name: 'Threshold 4 × 8', about: 'Right at your limit, in bites small enough to finish.', steps: [warm(12), ...reps(4, min(8, 1), min(4, 0.5)), cool(6)] },
  { id: 'over-unders', name: 'Over-unders 3 × 9', about: 'Two minutes just under your limit, one just over, and round again. Teaches you to recover while still working.', steps: [warm(), ...reps(3, [min(2, 0.95, 0.95, 'Under'), min(1, 1.05, 1.05, 'Over'), min(2, 0.95, 0.95, 'Under'), min(1, 1.05, 1.05, 'Over'), min(2, 0.95, 0.95, 'Under'), min(1, 1.05, 1.05, 'Over')], min(5, 0.5)), cool()] },
  { id: 'vo2-5x3', name: 'Hard threes 5 × 3', about: 'Five three-minute efforts that leave you breathing hard.', steps: [warm(12), ...reps(5, min(3, 1.15), min(3, 0.5)), cool()] },
  { id: 'thirties', name: 'Thirty-thirties', about: 'Thirty seconds hard, thirty easy, ten times over. Then do it again.', steps: [warm(12), ...reps(10, sec(30, 1.2), sec(30, 0.5), 'Hard'), min(5, 0.5, 0.5, 'Easy'), ...reps(10, sec(30, 1.2), sec(30, 0.5), 'Hard'), cool(6)] },
  { id: 'hills-6x1', name: 'Short hills 6 × 1', about: 'Six one-minute climbs, with two minutes to get your breath back after each.', steps: [warm(12), ...reps(6, min(1, 1.3), min(2, 0.5), 'Hill'), cool()] },
  { id: 'openers', name: 'Day-before openers', about: 'A short ride with a few quick efforts, to wake the legs up for tomorrow.', steps: [warm(10, 0.65), ...reps(3, min(1, 1.05), min(3, 0.55)), min(5, 0.6, 0.6, 'Steady'), cool()] },
  { id: 'ramp-test', name: 'Ramp test', about: 'Finds your FTP. It gets harder every minute until you have to stop, which takes about 20 minutes; only the last few are hard.', test: 'ramp', steps: [min(5, 0.5, 0.5, 'Warm-up'), ...Array.from({ length: 30 }, (_, i) => ({ ...min(1, 0.5 + i * 0.06), n: `Step ${i + 1}` }))] }
];

export const length = w => w.steps.reduce((t, x) => t + x.s, 0);
export const peak = w => Math.max(0.5, ...w.steps.filter(x => !x.free).map(x => Math.max(x.a, x.b)));
// which step the clock is in, how far into it, and the target there as a share of FTP (null when riding freely)
export function where(w, t) {
  let from = 0;
  for (let i = 0; i < w.steps.length; i++) { const x = w.steps[i]; if (t < from + x.s) return { i, step: x, from, into: t - from, left: from + x.s - t, share: x.free ? null : x.a + (x.b - x.a) * (t - from) / x.s }; from += x.s; }
  return null;
}
// the colour of an effort, from easy to all out
export const tone = share => share == null ? '#9aa0a6' : share < 0.6 ? '#8fa3b5' : share < 0.76 ? '#6fb3c9' : share < 0.88 ? '#6fd6ae' : share < 0.97 ? '#ffcf8f' : share < 1.06 ? '#ffac5c' : share < 1.21 ? '#f57f57' : '#e2557a';

/* ---------- reading files ---------- */
const tidy = s => String(s || '').replace(/\s+/g, ' ').trim();
const sane = steps => steps.filter(x => x.s > 0 && (x.free || (isFinite(x.a) && isFinite(x.b) && x.a >= 0 && x.b >= 0 && x.a < 10 && x.b < 10)));
function finish(w, file) {
  w.steps = sane(w.steps); if (!w.steps.length) throw new Error('There are no intervals in that file');
  if (length(w) > 12 * 3600) throw new Error('That workout is longer than twelve hours');
  w.name = tidy(w.name).slice(0, 80) || tidy(file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')) || 'Workout'; w.about = tidy(w.about).slice(0, 400); return w;
}
// Zwift's own format: XML, with power already written as a share of FTP
export function readZWO(text, file = '') {
  const doc = new DOMParser().parseFromString(text.replace(/^﻿/, ''), 'text/xml'), root = doc.querySelector('workout');
  if (!root || doc.querySelector('parsererror')) throw new Error('That does not look like a ZWO workout');
  const get = n => { const e = doc.querySelector(n); return e ? e.textContent : ''; }, w = { name: get('name'), about: get('description'), steps: [], cues: [] }; let at = 0;
  const push = x => { w.steps.push(x); at += x.s; };
  for (const e of root.children) {
    const all = {}; for (const a of e.attributes) all[a.name.toLowerCase()] = a.value;
    const num = (...names) => { for (const n of names) if (all[n] !== undefined && isFinite(+all[n])) return +all[n]; return NaN; }, tag = e.tagName.toLowerCase(), s = Math.round(num('duration')) || 0, from = at;
    const one = num('power', 'powerlow', 'powerhigh'), lo = num('powerlow', 'power'), hi = num('powerhigh', 'power');
    if (tag === 'warmup') push({ s, a: lo, b: hi, n: 'Warm-up' });
    else if (tag === 'cooldown') push({ s, a: Math.max(lo, hi), b: Math.min(lo, hi), n: 'Cool-down' });      // some programs write these the wrong way round; a cool-down always goes down
    else if (tag === 'ramp') push({ s, a: lo, b: hi, n: 'Ramp' });
    else if (tag === 'steadystate') { const p = isFinite(num('power')) ? num('power') : (lo + hi) / 2 || one; push({ s, a: p, b: p, n: '' }); }
    else if (tag === 'intervalst') {
      const n = Math.min(200, Math.round(num('repeat')) || 1), mid = (p, l, h) => isFinite(num(p)) ? num(p) : (num(l) + num(h)) / 2, on = mid('onpower', 'poweronlow', 'poweronhigh'), off = mid('offpower', 'powerofflow', 'poweroffhigh');
      const rest = isFinite(off) ? off : num('poweroffhigh', 'powerofflow');
      for (let i = 0; i < n; i++) { push({ s: Math.round(num('onduration')) || 0, a: on, b: on, n: `Effort ${i + 1} of ${n}` }); push({ s: Math.round(num('offduration')) || 0, a: rest, b: rest, n: 'Easy' }); }
    } else if (tag === 'freeride' || tag === 'maxeffort') push({ s, free: true, n: tag === 'maxeffort' ? 'All out' : 'Free ride' });
    for (const c of e.children) if (/^textevent$/i.test(c.tagName)) { const m = c.getAttribute('message'); if (m) w.cues.push([from + (+c.getAttribute('timeoffset') || 0), tidy(m).slice(0, 140)]); }
  }
  return finish(w, file);
}
// ERG and MRC: a list of minutes and power. MRC is always per cent of FTP. ERG is watts, set against the FTP in the file if it gives one,
// and otherwise against yours, so the watts you ride are the watts in the file.
export function readERG(text, file = '', ftp = 200) {
  const head = /\[COURSE HEADER\]([\s\S]*?)\[END COURSE HEADER\]/i.exec(text), data = /\[COURSE DATA\]([\s\S]*?)\[END COURSE DATA\]/i.exec(text); if (!data) throw new Error('That does not look like an ERG or MRC workout');
  const h = head ? head[1] : '', field = k => { const m = new RegExp('^\\s*' + k + '\\s*=\\s*(.*)$', 'im').exec(h); return m ? tidy(m[1]) : ''; };
  const percent = /MINUTES\s+PERCENT/i.test(h) || (!/MINUTES\s+WATTS/i.test(h) && /\.mrc$/i.test(file)), unit = percent ? 100 : +field('FTP') || ftp, pts = [];
  for (const line of data[1].split(/\r?\n/)) { const m = /^\s*([\d.,]+)\s+([\d.,]+)/.exec(line); if (m) pts.push([parseFloat(m[1].replace(',', '.')) * 60, parseFloat(m[2].replace(',', '.')) / unit]); }
  const w = { name: field('DESCRIPTION') || field('FILE NAME').replace(/\.[^.]+$/, ''), about: '', steps: [], cues: [] };
  for (let i = 1; i < pts.length; i++) { const s = Math.round(pts[i][0]) - Math.round(pts[i - 1][0]); if (s <= 0) continue; const a = pts[i - 1][1], b = pts[i][1], last = w.steps.at(-1); if (last && last.a === last.b && a === b && last.a === a) last.s += s; else w.steps.push({ s, a, b, n: '' }); }
  const cues = /\[COURSE TEXT\]([\s\S]*?)\[END COURSE TEXT\]/i.exec(text); if (cues) for (const line of cues[1].split(/\r?\n/)) { const m = /^\s*(\d+)\s+(.+?)(?:\t+\s*\d+\s*)?$/.exec(line); if (m) w.cues.push([+m[1], tidy(m[2]).slice(0, 140)]); }
  return finish(w, file);
}
export function readWorkout(text, file, ftp) {
  if (text.length > 2e6) throw new Error('That file is too big to be a workout');
  if (/\.zwo$/i.test(file) || /<workout_file/i.test(text)) return readZWO(text, file);
  if (/\.(erg|mrc)$/i.test(file) || /\[COURSE DATA\]/i.test(text)) return readERG(text, file, ftp);
  throw new Error('Open a .zwo, .erg or .mrc file');
}
// a plain name for a step that came without one
export const stepName = x => x.n || (x.free ? 'Free ride' : Math.max(x.a, x.b) < 0.62 ? 'Easy' : Math.max(x.a, x.b) < 0.76 ? 'Steady' : 'Effort');

/* ---------- how it went ---------- */
// Each interval's average power and heart rate, from what was recorded each second: [step, watts, bpm or 0, target watts or null]
export function results(w, log) {
  const by = new Map(); for (const [i, p, hr, want] of log) { const r = by.get(i) || { i, s: 0, p: 0, hr: 0, hn: 0, top: 0, want: 0, wn: 0 }; r.s++; r.p += p; if (hr) { r.hr += hr; r.hn++; r.top = Math.max(r.top, hr); } if (want != null) { r.want += want; r.wn++; } by.set(i, r); }
  return [...by.values()].sort((a, b) => a.i - b.i).map(r => ({ i: r.i, name: stepName(w.steps[r.i]), hard: !w.steps[r.i].free && Math.max(w.steps[r.i].a, w.steps[r.i].b) >= 0.76 && !/^(Warm-up|Cool-down)$/.test(w.steps[r.i].n), secs: r.s, watts: Math.round(r.p / r.s), want: r.wn ? Math.round(r.want / r.wn) : null, hr: r.hn ? Math.round(r.hr / r.hn) : 0, top: r.top }));
}
// the ramp test: FTP is taken as three quarters of the best minute
export function rampFTP(log) { let best = 0, sum = 0; const p = log.map(x => x[1]); for (let i = 0; i < p.length; i++) { sum += p[i]; if (i >= 60) sum -= p[i - 60]; if (i >= 59) best = Math.max(best, sum / 60); } return best ? Math.round(best * 0.75) : 0; }
```

### ERG control, stall and ramp-back, gear ±2 % (`46d7477:index.html`)

```js
const OP_POWER = 0x05, OP_START = 0x07, FTMS_FEATURE = 0x2ACC;      // hold this many watts (ERG mode); begin; and what the trainer says it can do
const wo = { on: false, w: null, t: 0, bias: 1, give: 1, log: [] };      // the workout being ridden, see 'workouts' further down
const bike = { dev: null, known: null, point: null, erg: false, mode: 'sim', watts: -1, refused: 0, crank: null, busy: false, sent: 0, at: 0, fails: 0, timer: 0, tries: 0 };
```

In `setGear`:

```js
  if (wo.on) { if (n !== GEAR) nudge(n > GEAR ? 1 : -1); return wo.w.name + ' at ' + Math.round(wo.bias * 100) + ' %'; }      // in a workout the gear buttons turn the whole session up or down
```

FTMS Set Target Power and the send loop (replaces the old `sendGrade` body):

```js
const powerParams = w => { const d = new DataView(new ArrayBuffer(3)); d.setUint8(0, OP_POWER); d.setInt16(1, Math.max(0, Math.min(2000, w)), true); return d; };
// About once a second, or sooner when the gradient has moved by more than 0.5 %. In a workout the trainer is told a number of watts
// instead, whenever that number changes (and every ten seconds in any case, in case one went astray).
  const now = performance.now(), wait = now - bike.at, hold = ergWatts(); if (!bike.point || bike.busy || wait < 250) return;
  const g = Math.max(-20, Math.min(20, hill + (GEAR - GEAR_MID) * GEAR_STEP));
  if (hold !== null ? bike.mode === 'erg' && hold === bike.watts && wait < 10000 : bike.mode === 'sim' && wait < 1000 && Math.abs(g - bike.sent) <= 0.5) return;
  try {
    if (hold !== null) { if (bike.mode !== 'erg') await ftmsAsk(point, [OP_START]).catch(() => {}); await point.writeValueWithResponse(powerParams(hold)); bike.watts = hold; bike.mode = 'erg'; }      // (some trainers want to be told to start before they will hold a power; the rest say no and carry on)
    else { await point.writeValueWithResponse(simParams(g)); bike.sent = g; bike.mode = 'sim'; }
    bike.fails = 0;
  } catch (err) {
    // three misses in a row: give up on control and carry on with power only
```

ERG capability check and refusal handling (in `ftmsStart`):

```js
    // can it hold a power? It says so in its list of features; if it keeps no list, try it and see
    let erg = true; try { const f = await (await (await server.getPrimaryService(FTMS)).getCharacteristic(FTMS_FEATURE)).readValue(); if (f.byteLength >= 8) erg = !!(f.getUint32(4, true) & 0x08); } catch {}
    point.addEventListener('characteristicvaluechanged', e => { const d = e.target.value; if (d.byteLength < 3 || d.getUint8(0) !== OP_REPLY || d.getUint8(1) !== OP_POWER) return;
      if (d.getUint8(2) === OP_OK) bike.refused = 0; else if (++bike.refused >= 3 && bike.erg) { bike.erg = false; toast('This trainer will not hold a power. Ride to the target instead'); } });
    Object.assign(bike, { erg, mode: 'sim', watts: -1, refused: 0 });
```

Workout state, FTP, clock, stall/ease-off/ramp-back:

```js
const FTP_KEY = 'golden-hour-ride-ftp', MINE_KEY = 'golden-hour-ride-workouts', BEEP_KEY = 'golden-hour-ride-beeps';
let FTP = 200, ftpKnown = false; try { const n = +localStorage.getItem(FTP_KEY); if (n >= 60 && n <= 600) { FTP = n; ftpKnown = true; } } catch {}
const setFTP = n => { n = Math.round(n); if (!isFinite(n)) n = FTP; FTP = Math.max(60, Math.min(600, n)); ftpKnown = true; try { localStorage.setItem(FTP_KEY, FTP); } catch {} $('ftp').value = FTP; wkTip(); };
const readMine = () => { try { const a = JSON.parse(localStorage.getItem(MINE_KEY)); return Array.isArray(a) ? a.filter(w => w && w.id && Array.isArray(w.steps)) : []; } catch { return []; } };
const trainerLost = () => wo.had && !bike.dev;      // it was there when the workout began
const pedalling = () => !trainerLost() && (!bike.dev || st.target > 15 || (cadNow() || 0) > 20);
const workWant = () => { const p = wo.on && WK.where(wo.w, wo.t); return p && p.share !== null ? p.share * FTP * wo.bias : null; };       // what the workout asks for now, in watts; null when it asks for nothing
const ergWatts = () => { if (!wo.on || !bike.erg || !bike.point) return null; const w = workWant(); if (w === null) return null; const soft = Math.min(w, FTP * 0.4); return Math.round(soft + (w - soft) * (st.stopped ? 0 : wo.give)); };
const nudge = d => { wo.bias = Math.max(0.5, Math.min(1.3, Math.round((wo.bias + d * 0.02) * 100) / 100)); bike.at = Math.min(bike.at, performance.now() - 1000); drawWork(); };

function workStart(w) {
  if (st.stopped) resumeRide();
  if (st.time < 300) { if (st.newRide) st.newRide(); st.dist = st.time = st.work = st.climb = 0; st.track = []; st.sampled = -1; stravaReset(); }      // hardly begun: the workout is the ride. Further in, it joins the ride you are on
  else for (const p of st.track) p[9] = -1;
  Object.assign(wo, { w, had: !!bike.dev, t: 0, on: true, bias: 1, give: bike.dev && !pedalling() ? 0 : 1, hold: false, eased: false, paused: false, i: -1, log: [], lastLog: -1, stall: 0, idle: 0, ready: 0, beeped: 0, cue: 0, ftp: 0, at: performance.now(), say: '', sayTo: 0, trace: [] });
  ...
  if (!bike.dev) workSay('No trainer connected: use ↑ and ↓ to ride to the target', 8); else if (!bike.point || !bike.erg) workSay('Your trainer cannot hold a power here. Ride to the target yourself', 8);
  drawWork();
}
function workFinish(why) {
  wo.on = false; wo.ended = why; wo.hold = wo.eased = false; bike.at = 0;
  if (wo.w.test === 'ramp' && why !== 'ended') { const f = WK.rampFTP(wo.log); if (f >= 60) { wo.ftp = f; $('wo-use').textContent = `Use ${f} W`; $('wo-use').hidden = false; } }
  ...
}
const workSkip = () => { const p = wo.on && WK.where(wo.w, wo.t); if (p) { wo.t = p.from + p.step.s; wo.beeped = 0; bike.at = Math.min(bike.at, performance.now() - 1000); } };

function stepWorkout() {
  if (!wo.on) return;
  const now = performance.now(), dt = Math.min(1, (now - wo.at) / 1000); wo.at = now;      // the real clock, so a slow computer does not make the intervals longer
  const going = pedalling(), can = ergWatts() !== null, cad = cadNow();
  // stopped pedalling: the clock waits, and the trainer goes light so that starting again is easy
  wo.idle = going ? 0 : wo.idle + dt; if (wo.idle > 2.5 || (!wo.t && !going)) wo.hold = true; else if (going && wo.hold) { wo.hold = false; wo.give = 0; wo.stall = 0; }
  // legs stalling under a held power: let go, and wait for them to come back up
  if (can && going && !wo.hold && !wo.paused && !st.stopped) {
    const slow = wo.w.test ? (cad !== null && cad < 60) || st.target < ergWatts() * 0.85 : cad !== null ? cad < 52 : st.target < ergWatts() * 0.55;
    if (!wo.eased && wo.give >= 1) { wo.stall = slow ? wo.stall + dt : 0; if (wo.stall > (wo.w.test ? 5 : 2.5)) { wo.stall = 0; if (wo.w.test) { workFinish('test'); return; } wo.eased = true; wo.ready = 0; } }
    else if (wo.eased) { wo.ready = (cad !== null ? cad > 68 : st.target > FTP * 0.3) ? wo.ready + dt : 0; if (wo.ready > 1.5) wo.eased = false; }
  } else if (!can) wo.eased = false;
  const light = wo.hold || wo.paused || wo.eased; wo.give = light ? Math.max(0, wo.give - dt * 2) : Math.min(1, wo.give + dt / 6);
  if (wo.hold || wo.paused || st.stopped) return;
  const was = wo.t ? WK.where(wo.w, wo.t) : null; wo.t += dt; const p = WK.where(wo.w, wo.t);
  if (!p) { workFinish('done'); return; }
  if (p.i !== wo.i) { wo.i = p.i; wo.beeped = 0; if (was) beep(990, 0.42); if (p.i || now > wo.sayTo) workSay(`${WK.stepName(p.step)}: ${wkWatts(p.step)} for ${spell(p.step.s)}`, 4); }
  const n = Math.ceil(p.left); if (n <= 3 && n !== wo.beeped && p.step.s >= 10) { wo.beeped = n; beep(660, 0.12); }
  while (wo.w.cues && wo.cue < wo.w.cues.length && wo.w.cues[wo.cue][0] <= wo.t) { if (wo.w.cues[wo.cue][0] > wo.t - 5) workSay(wo.w.cues[wo.cue][1], 8); wo.cue++; }
  const sec = Math.floor(wo.t); if (sec !== wo.lastLog) { wo.lastLog = sec; const want = workWant(); wo.log.push([p.i, st.power, hrNow(), want]); wo.trace.push([wo.t, st.power]); }
}
```

Keys and voice during a workout:

```js
  const shift = d => { if (bike.point || wo.on) setGear(GEAR + d); else setTarget(st.target + d * 20); };
  const shifted = () => wo.on ? efforted() : bike.point ? 'Gear ' + GEAR : 'Power ' + Math.round(st.target) + ' W';
  const effort = d => { if (wo.on) nudge(d); else if (bike.point) setHills(HILLS * 100 + d * 20); else setTarget(st.target + d * 20); };
  const efforted = () => wo.on ? 'Workout at ' + Math.round(wo.bias * 100) + ' %' : bike.point ? hillsSay() : 'Power ' + Math.round(st.target) + ' W';
    [/\b(skip|forward|ahead)\b/, () => wo.on ? 'Next interval' : 'Skip ahead', () => wo.on ? workSkip() : skip(250)],
    $('h-gear').hidden = $('gearrow').hidden = $('hills').hidden = !bike.point || wo.on; // gears and hills only mean something while a trainer is taking the gradient
```

"Off target" highlight on the HUD strip:

```js
  $('wo-now').classList.toggle('off', want !== null && wo.t > 8 && p.into > 6 && !wo.hold && Math.abs(st.power - want) > Math.max(12, want * 0.08));
```

### TCX laps per interval (`46d7477:index.html`, track point index 9 = step index or -1)

```js
  const body = list => list.map(([t, x, y, z, d, v, w, hr, rpm]) => {
      + (hr ? `<HeartRateBpm><Value>${hr}</Value></HeartRateBpm>` : '') + (rpm != null ? `<Cadence>${Math.min(254, Math.round(rpm))}</Cadence>` : '')
  // one lap for the whole ride, or, after a workout, a lap for each interval
  const parts = []; for (const p of pts) { const last = parts.at(-1); if (last && last.k === p[9]) last.list.push(p); else parts.push({ k: p[9], list: [p] }); }
  const laps = parts.map((q, i) => { const from = i ? parts[i - 1].list.at(-1)[4] : 0, hrs = q.list.map(p => p[7]).filter(Boolean), step = wo.w && q.k >= 0 ? wo.w.steps[q.k] : null, one = parts.length === 1;
    return `<Lap StartTime="${iso(q.list[0][0])}"><TotalTimeSeconds>${one ? Math.round(st.time) : q.list.length}</TotalTimeSeconds><DistanceMeters>${(one ? st.dist : q.list.at(-1)[4] - from).toFixed(1)}</DistanceMeters><Calories>${Math.round(q.list.reduce((a, p) => a + p[6], 0) / 1000)}</Calories>`
      + (hrs.length ? `<AverageHeartRateBpm><Value>${Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length)}</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>${Math.max(...hrs)}</Value></MaximumHeartRateBpm>` : '')
      + `<Intensity>${step && !step.free && Math.max(step.a, step.b) < 0.62 ? 'Resting' : 'Active'}</Intensity><TriggerMethod>Manual</TriggerMethod>\n<Track>\n${body(q.list)}\n</Track></Lap>`; }).join('\n');
  const plain = s => s.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]);
<Notes>Golden Hour Ride, ${plain((wo.w && wo.log.length ? wo.w.name + ', ' : '') + st.place)}</Notes></Activity></Activities>
```

### Pretend trainer and strap (`46d7477:tools/pretend-trainer.js`, whole file)

```js
// A pretend smart trainer and heart rate strap, for testing without a bike: open the ride with ?trainer=pretend.
// They speak the same Bluetooth messages real ones do, so the ride cannot tell the difference. Never published.
// window.pretend.legs (0 to 1) is how strong the rider feels: turn it down to see the trainer ease off. .stop = true stops pedalling.
const u16 = n => [n & 255, (n >> 8) & 255];
class Ch extends EventTarget { constructor(write, read) { super(); this.w = write; this.r = read; } async startNotifications() { return this; } async readValue() { return new DataView(Uint8Array.from(this.r()).buffer); }
  async writeValueWithResponse(v) { const b = v instanceof DataView ? new Uint8Array(v.buffer) : new Uint8Array(v); this.w && this.w(b); }
say(bytes) { this.value = new DataView(Uint8Array.from(bytes).buffer); this.dispatchEvent(new Event('characteristicvaluechanged')); } }
const device = (id, name, services) => { const d = new EventTarget(); Object.assign(d, { id, name }); const server = { connected: false, getPrimaryService: async s => { const c = services[s]; if (!c) throw new Error('no service ' + s); return { getCharacteristic: async k => { if (!c[k]) throw new Error('no characteristic ' + k); return c[k]; } }; }, disconnect() { if (!server.connected) return; server.connected = false; d.dispatchEvent(new Event('gattserverdisconnected')); } };
  d.gatt = Object.assign(server, { connect: async () => { server.connected = true; return server; } }); return d; };
export function pretend(opts = {}) {
  const me = { legs: 1, stop: false, natural: 190, watts: 0, cad: 0, bpm: 92, mode: 'sim', target: 0, grade: 0, log: [], erg: opts.erg !== false };
  const point = new Ch(b => { me.log.push([...b]); const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let ok = 1; if (b[0] === 0x11) { me.mode = 'sim'; me.grade = dv.getInt16(3, true) / 100; } else if (b[0] === 0x05) { if (me.erg) { me.mode = 'erg'; me.target = dv.getInt16(1, true); } else ok = 2; } setTimeout(() => point.say([0x80, b[0], ok]), 20); });
  const power = new Ch(), bikeData = new Ch(), feature = new Ch(null, () => [0, 0, 0, 0, ...(me.erg ? [0x08, 0x20] : [0x00, 0x20]), 0, 0]), heart = new Ch();
  let revs = 0, when = 0, part = 0, last = performance.now();
  setInterval(() => { const now = performance.now(), dt = Math.min(2, (now - last) / 1000); last = now;
    const free = me.natural + me.grade * 9, want = me.stop ? 0 : me.mode === 'erg' ? me.target : free, can = me.stop ? 0 : me.legs < 1 ? Math.min(want, 330 * me.legs) : want, short = want > 0 ? can / want : 1;
    me.watts += (can - me.watts) * Math.min(1, dt * 1.3); const cad = me.stop ? 0 : 89 * (short < 0.97 ? Math.max(0.25, short * 0.62) : 1) + Math.sin(now / 2300) * 2; me.cad += (cad - me.cad) * Math.min(1, dt * 0.9);
    const steady = 78 + Math.min(1.5, me.watts / 250) * 82; me.bpm += (steady - me.bpm) * Math.min(1, dt / 38);
    part += me.cad / 60 * dt; while (part >= 1) { part--; revs++; when = now / 1000 * 1024 - part / Math.max(0.2, me.cad / 60) * 1024; }
    const w = Math.max(0, Math.round(me.watts + (me.stop ? 0 : (Math.random() - 0.5) * 9))); power.say([...u16(0x20), ...u16(w), ...u16(revs & 65535), ...u16(Math.round(when) & 65535)]); bikeData.say([...u16(0x44), ...u16(0), ...u16(Math.round(me.cad * 2)), ...u16(w)]); }, 500);
  setInterval(() => heart.say([0x00, Math.round(me.bpm + (Math.random() - 0.5) * 2)]), 1000);
  me.trainer = device('pretend-trainer', 'Pretend trainer', { ...(opts.ftmsOnly ? {} : { cycling_power: { cycling_power_measurement: power } }), 0x1826: { 0x2AD9: point, 0x2AD2: bikeData, 0x2ACC: feature } });
  me.strap = device('pretend-strap', 'Pretend strap', { heart_rate: { heart_rate_measurement: heart } });
  return me;
}
```

Upstream wiring: `?trainer=pretend` (optional `&noerg`, `&ftmsonly`) dynamically imports this file and calls `useTrainer(window.pretend.trainer)` and `useStrap(window.pretend.strap)`.

### Upstream colours (CSS in `46d7477:index.html` and `tone()`)

Strip: `#work` background `linear-gradient(rgba(20,16,12,.58), rgba(20,16,12,.34))`, canvas `rgba(20,16,12,.34)`, off-target number `#ffc46b`, said line and gold button `#ffcf8f` with text `#2a1b0a`, buttons `rgba(20,16,12,.5)` with border `rgba(255,255,255,.35)`. Zone colours in `tone()`: `#9aa0a6` (free), `#8fa3b5`, `#6fb3c9`, `#6fd6ae`, `#ffcf8f`, `#ffac5c`, `#f57f57`, `#e2557a`.

## Target files in our code

New (pure, count for 90 % coverage):

- `src/core/workouts.ts`: `LIBRARY`, `length`, `peak`, `where`, `stepName`, `results`, `rampFTP`, and `zone(share)` returning a zone index 0–7 (not a hex colour; the UI maps the index to a CSS variable). Typed `Workout`, `Step`.
- `src/core/workout-files.ts`: `readZWO`, `readERG`, `readWorkout`. `readZWO` takes the parsed XML through a tiny interface (`DOMParser` is in jsdom/happy-dom for Vitest; if the test env is `node`, pass the parser in) so the module stays DOM-free.
- `src/core/workout-clock.ts`: the pure part of `stepWorkout` and `ergWatts`: `stepClock(state, input, dt) → { state, events }` where input is `{ pedalling, cad, power, target, ergCapable, stopped, paused, ftp }` and events are `interval`, `countdown`, `cue`, `finish('done'|'test')`, `log`. Also `ergWatts(state, want, ftp, stopped)` and `nudge(bias, d)`. No `performance.now()` inside; `dt` is given.
- `src/devices/parse/ftms.ts` (changed, pure): add `powerTarget(w): DataView` (op `0x05`, sint16 W, clamped 0–2000) and `ergSupported(feature: DataView): boolean` (Target Setting Features bit 3).

Changed:

- `src/devices/trainer.ts`: `OP_POWER = 0x05`, `OP_START = 0x07`, `FTMS_FEATURE = 0x2ACC`; `bike.erg`, `bike.mode`, `bike.watts`, `bike.refused`; `sendGrade()` becomes `sendControl()` choosing ERG or SIM (verbatim logic above); in `ftmsStart` read the feature characteristic and listen for refusals of `0x05`; `setGear()` calls a hook while a workout runs. Keep the 3-fails fallback.
- `src/export/tcx.ts`: `rideToTcx(ride, course, laps?)` where `laps` is a list of `{ from: number /* ms */, step: Step | null }`. Split track points by time, one `<Lap>` each, with time, distance, calories, avg/max HR and `Resting`/`Active`. No `laps` → today's single lap, byte for byte (the two fixtures must not change). Escape the workout name in `<Notes>`.
- `src/storage/keys.ts` + `src/storage/prefs.ts`: `KEYS.ftp = 'golden-hour-ride-ftp'`, `KEYS.workouts = 'golden-hour-ride-workouts'`, `KEYS.beeps = 'golden-hour-ride-beeps'` (upstream's names), `loadFtp/saveFtp` (60–600, default 200), `loadMyWorkouts/saveMyWorkouts` (max 60, validated on read), `loadBeeps/saveBeeps`.
- `src/state.ts`: `wo` (or `st.workout`) so `main.ts`, HUD and TCX can read it; `window.ride` gains `workStart`, `wo`, `setFtp` for tests.
- `src/ui/workouts.ts` (new, DOM): the picker (`#workouts`: FTP stepper, list of cards with an SVG shape, file input/drop, beep switch, Start) and the strip (`#work`: canvas, target/power/left, line, keys −/+/Pause/Skip/End, `Use N W` after a ramp test). Also the beeps via the existing audio context in `src/ui/sound.ts`.
- `src/ui/menu.ts`: a **Workouts** entry; keys/voice `shift`/`effort` route to `nudge` while a workout runs; "skip" means next interval.
- `src/ui/hud.ts`: hide gear and hills rows while a workout runs (`!bike.point || wo.on`).
- `src/ui/done.ts`: per-interval table from `results()` (watts vs target, HR) and the ramp-test result.
- `src/main.ts`: call `stepWorkout` each frame; record the interval start times for TCX laps; hide `#lapbar`, `#lapgap`, `#lapsay` while `body.work`.
- `src/styles/tokens.css`, `src/styles/app.css`, `DESIGN.md`: tokens below.
- `e2e/fixtures/bluetooth.ts`: answer `0x05` (record targets in `__bt.targets`), `0x07`, expose a feature characteristic `0x2ACC` with ERG on/off, an option to refuse `0x05`, and a `setCadence()` so stall can be tested. We do **not** copy `tools/pretend-trainer.js` into the app: the fixture is our pretend trainer. (Optional later: a `?trainer=pretend` dev-only import behind `import.meta.env.DEV`, so it never ships in `build/`.)
- `public/remote-laptop.js`: no change needed unless our Devices panel order differs; check that the phone row still lands above Voice.

## Steps

1. **Pure library.** Port `workouts.js` to `src/core/workouts.ts` and `src/core/workout-files.ts` with types; `tone()` becomes `zone()`. Tests first (see below).
2. **FTMS bytes.** `powerTarget()` and `ergSupported()` in `parse/ftms.ts`, with tests.
3. **Clock.** Extract `stepWorkout`/`ergWatts`/`pedalling`/`nudge` into `src/core/workout-clock.ts` as pure functions with `dt` and inputs passed in. Keep upstream's numbers: idle 2.5 s → hold; stall 2.5 s (test: 5 s) under cad < 52 (test: < 60) or power < 55 % (test: < 85 %) of the held power; ease-back `give` falls at 2/s, rises at 1/6 per s (six seconds); ready after 1.5 s above 68 rpm or 30 % FTP; floor `min(want, 0.4·FTP)`; bias 0.5–1.3 in 0.02 steps.
4. **Trainer.** `sendControl()` in `trainer.ts`: ERG when the clock asks for watts, SIM otherwise; `OP_START` before the first `0x05`; resend on change or every 10 s; three refusals → `bike.erg = false` and a toast. Read `0x2ACC` once at connect. `btLabel()` text "Power, gradient and ERG" only if we want it; otherwise leave labels as they are.
5. **Prefs.** FTP, my workouts, beeps in `prefs.ts`/`keys.ts`.
6. **UI.** `src/ui/workouts.ts` picker and strip, menu entry, HUD hiding, keys/voice routing, done-panel table, ramp-test "Use N W".
7. **TCX laps.** `rideToTcx(…, laps)`; `main.ts` passes the interval start times. Strava upload (M9) uses the same `rideFile`, so it gets laps for free.
8. **E2E.** Extend the Bluetooth fake, add `e2e/workouts.spec.ts`.
9. **Docs.** `DESIGN.md` section "Workouts", tokens; `docs/OPEN_ISSUES.md` decisions (no `?trainer=pretend` in the build, `zone()` index, laps by time not by track field).

Ship in slices that each pass `npm run verify`: (1)+(2)+(3) pure; (4)+(5); (6); (7); (8)+(9).

## How ERG fits our modes

- **SIM, hills, gears.** ERG and SIM share the one control point, so `sendControl()` sends one or the other, never both. While a workout runs and ERG is on, the road gradient is not sent; speed in the game still comes from `core/physics.ts` using the power read back, so climbs are slower but not harder. Gears and hills sliders are hidden; the gear buttons, the phone shifter (it calls `ride.setGear`) and the hills keys all call `nudge(±1)`. When the workout ends, `bike.at = 0` forces a SIM write straight away so the gradient comes back. A free-ride step (`free`) or a power-only trainer goes back to SIM/plain power.
- **No trainer / power only.** No ERG; the strip shows the target and the slider/keys set `st.target` as today. `pedalling()` is true without a trainer, so the clock runs.
- **Group riding (M8, live riders, "Bei X starten").** A workout is personal: nothing about it is sent on the live channel (peers still see position and power only). "Bei X starten" moves `st.s`; the workout clock is time-based, so it carries on. Upstream's "Keep us together" is our non-goal ("Gruppe zusammenhalten"), so we do not add any group-pace link to workouts. A rider in ERG will drift from the group; that is expected.
- **Ghost and pacer.** Unchanged: they run on distance/time as today. The lap bar (`#lapbar`, `#lapgap`, `#lapsay`) is hidden during a workout, like upstream, because the top strip takes its place; the ghost and minimap stay.
- **Ride start.** Upstream resets the ride if it is under 5 minutes old, else joins the running ride. Keep that rule; with M7 the reset must go through the same "new ride" path as Restart so the pending buffer stays right.

## Tests

Unit (Vitest, pure modules ≥ 90 %):

- `src/core/workouts.test.ts`: all 12 library workouts have positive steps and sane lengths (ramp test 35 min of steps; `test: 'ramp'`); `where()` at 0, mid-ramp interpolation, step boundary, past the end → null, free step → `share: null`; `peak`, `stepName`; `results()` averages, HR max, `hard` flag; `rampFTP()` on a synthetic log (60 s at 300 W → 225; under 60 s → 0; best minute picked from a rising ramp).
- `src/core/workout-files.test.ts`: ZWO with Warmup, Cooldown written upside down, SteadyState, Ramp, IntervalsT (on/off, ranged powers), FreeRide, MaxEffort, textevent cues, BOM; bad XML and no `<workout>` throw; ERG in watts with and without `FTP=` header; MRC percent; comma decimals; merging equal flat steps; COURSE TEXT cues; >12 h and >2 MB rejected; name falls back to the file name. Fixtures in `src/core/fixtures/*.zwo|erg|mrc`.
- `src/core/workout-clock.test.ts`: clock waits when not pedalling (and at t=0); hold → resume sets give 0 and climbs to 1 in 6 s; stall for 2.5 s eases off, recovery after 1.5 s at 68+ rpm; ramp test ends with `finish('test')` after 5 s stall; floor 40 % FTP; `nudge` clamps 0.5–1.3; pause stops the clock; one log row per second; cues fire once.
- `src/devices/parse/parse.test.ts`: `powerTarget(250)` → `[0x05, 0xFA, 0x00]`, clamps; `ergSupported` true/false/short buffer.
- `src/export/tcx.test.ts`: no laps → both fixtures unchanged; three intervals → three `<Lap>` with right times, distances, avg/max HR, `Resting` for < 62 %; `&` in workout name escaped.
- `src/storage/storage.test.ts`: FTP bounds, my-workouts validation drops broken entries.

E2E (Playwright, `e2e/workouts.spec.ts`, fake from `e2e/fixtures/bluetooth.ts`):

- FTMS with ERG: open Workouts, set FTP 250, start "Easy spin"; `__bt.targets` gets `0x05` near 0.45·250 (after the six-second ramp); `0x07` was sent first; `ride.setGear(7)` raises the target 2 %; end workout → next write is `0x11` again.
- Stall: `__bt.setCadence(30)` for 3 s → targets drop toward the 40 % floor; back to 90 rpm → targets climb back.
- Clock waits: power 0 and cadence 0 → strip time does not move.
- ERG refused three times → toast "will not hold a power", writes go back to `0x11`.
- Power-only trainer: no `0x05` writes, strip shows target.
- Own file: set a small `.zwo` via `setInputFiles`, it appears as "yours" and survives a reload.
- Ramp test: speed up with a short test-only workout or `ride.wo.t` jumps; "Use N W" sets FTP.
- TCX: `ride.rideFile()` after a short workout has more than one `<Lap>`.
- `e2e/design.spec.ts` keeps passing (no raw colours).

## DESIGN.md and tokens

All upstream colours go through `src/styles/tokens.css`; reuse what exists (`--c-accent` for `#ffcf8f`, `--c-on-accent` for `#2a1b0a`, `--panel-bg-*`, `--white-*`, `--shadow-*`). New tokens: `--c-off-target` (`#ffc46b`), and eight zone colours `--zone-free`, `--zone-1` … `--zone-7` (`#9aa0a6`, `#8fa3b5`, `#6fb3c9`, `#6fd6ae`, `#ffcf8f`, `#ffac5c`, `#f57f57`, `#e2557a`; zone 4 may simply be `var(--c-accent)`). The canvas strip reads them once with `getComputedStyle` (canvas is UI here, not 3D scene). Add a "Workouts" section to `DESIGN.md`: the picker is a centred dialog like the title/summary (radius 18px, width up to 780px); the strip is top centre, width `min(560px, calc(100vw - 650px))`, under 1100px it moves to `top: 60px` (take upstream's later widths only if our group list needs the room).

## Privacy and storage

FTP, own workouts (max 60, each step list validated on read) and the beep switch stay in this browser's localStorage, like hills and the trainer. Nothing goes to Supabase or to live peers. A workout name goes into the TCX `<Notes>` and so to Strava when the rider uploads (that is the rider's choice). Opened files are read with `File.text()` only; nothing is uploaded. `DOMParser` on `text/xml` runs no scripts; keep the 2 MB and 12 h caps.

## Risks

- **Trainers without FTMS control** (Cycling Power only, or FTMS with no control point): no ERG; the workout falls back to "ride to the number". Make this visible at start (upstream's message) and in Devices.
- **FTMS without a feature characteristic** or one that lies: upstream assumes ERG and turns it off after three refusals. Our `ftmsAsk` already times out after 3 s; a trainer that never answers `0x05` must not block `bike.busy`.
- **Some trainers need `OP_CONTROL` (0x00) again after a mode switch.** We already request control in `ftmsStart`; if a trainer refuses `0x05` after SIM, try `0x00` once before counting a refusal.
- **ERG power spiral** at low cadence: covered by the stall ease-off; tune with the fake, then check on a real trainer before calling it done (no hardware in CI).
- **TCX lap shape** must stay valid for Strava (M9): run the existing fixture tests and one manual upload.
- **Our TrackPoint is shared with the server (M7 `tracks`).** Do not add upstream's index 9 "step" field to it (our index 9 is `cad`); keep interval boundaries beside the track and pass them to `rideToTcx`. Saved rides on the server therefore have no laps; only the file made at ride end does. Fine for now.
- **Size.** About 600–800 lines of ours plus tests; the UI is the biggest part.

## Roadmap fit

No clash with M1–M9 or the non-goals. "Gruppe zusammenhalten" stays a non-goal (we do not take that part of `c65d23a`); "FIT-Export" stays out (laps go into TCX). HR and cadence (M6a) are already in, which makes this smaller than upstream's commit.

## Acceptance

`npm run verify` passes (typecheck, lint, Vitest with coverage ≥ 90 % on the new pure modules, build, e2e gate), the TCX fixtures are unchanged, and one ride on a real FTMS trainer holds the target and eases off on a stall.
