// The downhill challenge on screen (upstream plan 28): climb to the pass, then race down. The steering is yours: ← → (or A D), the
// mouse, a finger on either side of the screen, or the phone tilted like handlebars; brake with ↓, S, Space, the mouse button, the
// Brake button or a thumb on the phone. Loaded only for ?challenge=downhill. The rules are in core/downhill.ts; this wires the controls,
// draws the bar, the warnings and the card, makes the sounds, and moves the camera across the road and, in a crash, onto the grass.
import * as THREE from 'three';
import { $ } from './dom';
import { st } from '../state';
import { stopRide } from './done';
import { typing, TOUCH } from './menu';
import { read, write } from '../storage/local';
import { KEYS } from '../storage/keys';
import { audioNow } from '../audio/wind';
import { finishOf, type JourneyStage } from '../core/journey';
import { newRider, curvatureTable, speedOn, inputBlend, steerStep, crash, crashStep, bendWarning, phoneOn, fmt, readBests, recordRun, TAR, CRASH_S, G } from '../core/downhill';
import type { Route } from '../course/route';

type P3 = { p: THREE.Vector3; t: THREE.Vector3; r: THREE.Vector3 };
const el = (tag: string, cls: string, text: string) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const EYE = 1.52, LOOK = 0.3;          // the cockpit view's eye height and how far above the road ahead it looks

/** Sets st.s to the start (the bottom, or 45 m below the summit with fromTop) and puts up the bar. end: the route's last point; ride:
 *  the ride's road. Call before anything reads st.s as the start. Gives back the speed model, the step to call each frame after st.s
 *  has moved, and the view to lay over the cockpit's. */
export function startDownhill(o: { ride: Route<THREE.Vector3>; end: readonly number[]; stages: readonly JourneyStage[]; camera: THREE.Camera; body: THREE.Object3D; fromTop: boolean }) {
  const { ride, camera, body, fromTop } = o, mk = (): P3 => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3() }), A = mk();
  const finish = finishOf(o.end, ride.P, ride.len), summit = o.stages[2]?.at ?? finish * 0.45;
  const kap = curvatureTable(s => (ride.at(s, A), [A.t.x, A.t.z, A.r.x, A.r.z]), finish);
  const best = readBests(read(KEYS.downhill)), S = newRider(), s0 = fromTop ? summit - 45 : 0;
  const run = { phase: 'climb' as 'climb' | 'descent', clock: 0, tTop: null as number | null, tClimb: null as number | null, tDown: null as number | null, vmax: 0, done: false, hint: 9, roll: 0 };
  st.s = s0;
  const text = (id: string, t: string) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };      // only on change: the bar is redrawn every frame
  const skipBtn = $('dh-skip'); skipBtn.onclick = e => { e.stopPropagation(); location.search = '?challenge=downhill&from=top'; };
  const bar = $('dhbar'), warn = $('dhwarn'), fx = $('dhfx'), dot = $('dhdot'), brk = $('dhbrk');
  bar.hidden = false; $('dhsteer').hidden = false;
  let sayT = 0;
  const say = (a: string, b: string, hold: number) => { $('lapsay-a').textContent = a; $('lapsay-b').textContent = b; $('lapsay').className = 'on gold'; sayT = hold; };

  // the controls
  const keyOf = (k: string) => k === 'ArrowLeft' || k === 'a' || k === 'A' ? 'L' : k === 'ArrowRight' || k === 'd' || k === 'D' ? 'R' : k === 'ArrowDown' || k === 's' || k === 'S' || k === ' ' ? 'B' : null;
  const key = (down: boolean) => (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
    const k = keyOf(e.key); if (!k) return;
    if (k === 'L') S.keyL = +down; else if (k === 'R') S.keyR = +down; else S.brakeKey = +down;
    if (k !== 'B') S.mouse = null;
    if (e.key === ' ') e.preventDefault();                    // not a click on the last button pressed
  };
  addEventListener('keydown', key(true)); addEventListener('keyup', key(false));
  addEventListener('blur', () => { fingers.clear(); S.keyL = S.keyR = S.brakeKey = S.brakeMouse = S.touchL = S.touchR = 0; });
  const cv = $('c'); let mx0: number | null = null;
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (mx0 === null) mx0 = e.clientX;
    if (S.mouse === null && Math.abs(e.clientX - mx0) < 30) return;      // a nudge of the mouse does not take the steering from the keys
    mx0 = e.clientX;
    const x = (e.clientX - innerWidth / 2) / (innerWidth * 0.3); S.mouse = Math.max(-1, Math.min(1, Math.abs(x) < 0.03 ? 0 : x));
  });
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { S.mouse = null; mx0 = null; } });
  const fingers = new Map<number, 'L' | 'R'>();          // each finger keeps its side, so lifting one leaves the other steering
  const sides = () => { const v = [...fingers.values()]; S.touchL = +v.includes('L'); S.touchR = +v.includes('R'); };
  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (!e.button) S.brakeMouse = 1; return; } fingers.set(e.pointerId, e.clientX < innerWidth / 2 ? 'L' : 'R'); sides(); });
  const lift = (e: PointerEvent) => { if (e.pointerType === 'mouse') S.brakeMouse = 0; else { fingers.delete(e.pointerId); sides(); } };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  if (TOUCH) {
    const b = $('dhbtn'); b.hidden = false;
    const on = (v: number) => (e: Event) => { e.preventDefault(); e.stopPropagation(); S.brakeTouch = v; };
    b.addEventListener('pointerdown', on(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, on(0));
  }

  // sounds: tyres squealing at the edge of their grip, and the crash; silent until a key or click has started the sound
  let squeal: { f: BiquadFilterNode; g: GainNode } | null = null;
  const tyres = () => {
    const a = audioNow(); if (!a) return null;
    if (!squeal) {
      const s = a.ac.createBufferSource(); s.buffer = a.buf; s.loop = true;
      const f = a.ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 9;
      const g = a.ac.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(a.amb); s.start(); squeal = { f, g };
    }
    return squeal;
  };
  const thud = () => {
    const a = audioNow(); if (!a) return;
    const ac = a.ac, t = ac.currentTime, s = ac.createBufferSource(); s.buffer = a.buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.6);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    s.connect(f).connect(g).connect(a.amb); s.start(t, Math.random()); s.stop(t + 1);
  };

  const comeOff = (why: string) => {
    crash(S, st.v); st.v = 0; thud();
    fx.classList.add('red'); fx.style.opacity = '0.55'; fx.textContent = '';
    say(S.crashes === 1 ? 'You came off' : 'Crash ' + S.crashes, why, 3);
  };
  const arrive = () => {
    run.done = true; run.tDown = run.clock - (run.tTop ?? 0);
    const total = run.tTop != null && !fromTop ? run.clock : null;
    const newBest = recordRun(best, { down: run.tDown, climb: run.tClimb, total, crashes: S.crashes }); write(KEYS.downhill, JSON.stringify(best));
    say(S.crashes ? S.crashes + ' crash' + (S.crashes === 1 ? '' : 'es') : 'No crashes', 'Down in ' + fmt(run.tDown), 8);
    setTimeout(() => { if (!run.done) return; if (!st.stopped) stopRide(); card(newBest, total); }, 4500);      // (unless Restart came first)
  };
  const card = (newBest: boolean, total: number | null) => {
    const row = (a: string, b: string | number) => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = String(b); d.append(x, y); return d; };
    $('dd-time').textContent = fmt(run.tDown);
    $('dd-sub').textContent = newBest ? ((best.rides ?? 0) > 1 ? 'Your fastest descent yet' : 'Your first time down') : 'Your best: ' + fmt(best.down);
    $('dd-rows').replaceChildren(row('Crashes', S.crashes), row('Top speed', Math.round(run.vmax * 3.6) + ' km/h'),
      ...(run.tClimb != null ? [row('The climb', fmt(run.tClimb) + (best.climb === run.tClimb && (best.rides ?? 0) > 1 ? ' · best' : ''))] : []),
      ...(total != null ? [row('Bottom to bottom', fmt(total))] : []), ...(best.clean != null ? [row('Best with no crashes', fmt(best.clean))] : []));
    $('dhdone').hidden = false;
  };
  $('dh-again').onclick = () => { location.search = '?challenge=downhill&from=top'; };
  $('dh-bottom').onclick = () => { location.search = '?challenge=downhill'; };
  $('dh-close').onclick = () => { $('dhdone').hidden = true; };

  const dir = new THREE.Vector3(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;      // reduced motion: no lean, shake or tumbling fall
  const api = {
    finish, summit, S, run, best,
    /** from the phone: how far it is tilted (-1 left to 1 right) and whether a thumb is on it; true the first time */
    phone(x: number, b: boolean) { const first = !phoneOn(S, performance.now()); S.phone = Math.max(-1, Math.min(1, x)); S.brakePhone = b ? 1 : 0; S.phoneAt = performance.now(); if (first) run.hint = 6; return first; },
    /** speed on this road (physics.step's speed): standing still while down, rolling to a stop past the line */
    speed: (v: number, slope: number, dt: number) => S.crash > 0 || run.done ? (run.done ? Math.max(0, v - 4 * dt) : 0) : speedOn(v, st.power, slope, S.brake, S.lat, dt),
    step(dt: number) {
      if (sayT > 0 && (sayT -= dt) <= 0) $('lapsay').classList.remove('on');
      if (st.stopped && !run.done) return;
      if (!document.getElementById('loading') && !run.done) run.clock += dt;
      // where we are: the summit, then the line
      if (run.phase === 'climb' && st.s >= summit) {
        run.phase = 'descent'; run.tTop = run.clock; if (!fromTop) run.tClimb = run.clock;
        say(fromTop ? 'The clock is running' : 'Climb ' + fmt(run.tClimb) + (best.climb != null ? ' · best ' + fmt(best.climb) : ''), fromTop ? 'Go!' : o.stages[2] ? o.stages[2].name + ': now down' : 'The summit: now down', 5);
      }
      if (!run.done && st.s >= finish) arrive();
      if (run.done) st.s = Math.min(st.s, finish + 30);
      inputBlend(S, dt, performance.now());
      if (S.crash > 0) {
        const up = crashStep(S, dt), f = 1 - S.crash / CRASH_S;
        fx.classList.toggle('red', f < 0.12);
        fx.style.opacity = String(f < 0.12 ? 0.55 * (1 - f / 0.12) : f > 0.68 ? Math.min(1, (f - 0.68) / 0.12) * (f > 0.92 ? (1 - f) / 0.08 : 1) : 0);
        fx.textContent = f > 0.74 && f < 0.95 ? 'Back on the bike…' : '';
        if (up) { run.roll = 0; st.v = 1.5; fx.style.opacity = '0'; fx.textContent = ''; }
        if (squeal) squeal.g.gain.setTargetAtTime(0, audioNow()!.ac.currentTime, 0.03);
      } else if (!run.done) {
        const v = st.v;
        if (steerStep(S, v, dt, st.s, kap) === 'crash') comeOff(v > 12 ? 'Too fast into the bend' : 'Off the road');
        run.vmax = Math.max(run.vmax, v);
        const sq = tyres();
        if (sq) { const t = audioNow()!.ac.currentTime, g = Math.max(0, (S.grip - 0.8) / 0.2) * Math.min(1, v / 8) * 0.12 + (S.brake > 0.57 && v > 6 ? 0.03 : 0); sq.g.gain.setTargetAtTime(g, t, 0.05); sq.f.frequency.setTargetAtTime(1900 + 900 * S.grip, t, 0.1); }
      }
      // a warning for the sharp bends ahead, and how fast you can take them
      const w = !run.done && S.crash <= 0 ? bendWarning(st.v, st.s, kap) : null;
      const msg = w ? `${w.right ? '↱' : '↰'}|${w.hairpin ? 'Hairpin' : 'Sharp bend'} ${w.right ? 'right' : 'left'} · ${w.safeKmh} km/h|${w.brake ? 'Brake!' : ''}` : '';
      if (warn.dataset['m'] !== msg) {
        warn.dataset['m'] = msg; warn.classList.toggle('on', !!msg);
        if (w) { const [a, b, c] = msg.split('|'); warn.replaceChildren(el('span', 'arrow', a!), b!, ...(c ? [el('span', 'brake', c)] : [])); }
      }
      // the bar at the top
      run.hint -= dt;
      const climb = run.phase === 'climb', top = climb && fromTop;
      const a = top ? 'Roll over the top to start the clock' : climb ? 'The climb' : fmt(run.done ? run.tDown : run.clock - run.tTop!);
      const b = top ? '' : climb ? ` · ${((summit - st.s) / 1000).toFixed(1)} km to the summit · ${fmt(run.clock)} `
        : `${((finish - Math.min(st.s, finish)) / 1000).toFixed(1)} km to go · ${S.crashes} crash${S.crashes === 1 ? '' : 'es'}${best.down != null ? ' · best ' + fmt(best.down) : ''}`;
      const hint = run.hint > 0 ? phoneOn(S, performance.now()) ? 'Steering from your phone · tilt it like handlebars, a thumb on the screen brakes' : TOUCH ? 'Hold either side of the screen to steer · Brake button' : 'Steer with ← → or the mouse · brake with ↓, Space or the mouse button · or tilt your phone (Devices → Gear shifter)' : '';
      bar.classList.toggle('down', !climb); text('dh-a', a); text('dh-b', b); text('dh-hint', hint); skipBtn.hidden = !climb || top;
      dot.style.left = (50 + S.u * 46) + '%'; brk.style.opacity = S.brake > 0.2 ? '1' : '0';
    },
    /** the view: where you are across the road, which way you are pointing, leaning into your own line; or the fall */
    view(pose: P3, dt: number) {
      const v = st.v, f = S.crash > 0 ? 1 - S.crash / CRASH_S : -1;
      body.visible = f < 0.04;                                            // the bike goes from under you
      const roll = f >= 0 || calm ? 0 : Math.atan(v * v * S.c / G) * 0.8; run.roll += (roll - run.roll) * Math.min(1, dt * 6);
      const psi = f >= 0 ? S.psi0 : S.psi, ca = Math.cos(psi), sa = Math.sin(psi);
      dir.set(pose.t.x * ca + pose.r.x * sa, 0, pose.t.z * ca + pose.r.z * sa).normalize();
      camera.position.copy(pose.p).addScaledVector(pose.r, f >= 0 ? S.lat0 : S.lat); camera.position.y += EYE;
      ride.at(st.s + 9 * ca, A); const ly = A.p.y + LOOK;
      if (f >= 0) {                                       // thrown forward and down, rolling over, then lying in the grass looking back at the road
        const k = Math.min(1, f / 0.22), e = 1 - (1 - k) ** 3, slide = Math.min(1, S.v0 / 12);
        if (calm) { camera.position.addScaledVector(pose.r, (S.lat0 > 0 ? 1 : -1) * 1.5 * e); camera.position.y -= (EYE - 0.3) * e; const ahead = camera.position.clone().addScaledVector(dir, 9); ahead.y = ly; camera.lookAt(ahead); return; }
        camera.position.addScaledVector(dir, (2 + 4 * slide) * e); camera.position.y -= (EYE - 0.3) * e;
        const fwd = camera.position.clone().addScaledVector(dir, 6); fwd.y = ly;
        const back = pose.p.clone().addScaledVector(pose.t, -3); back.y += 0.4;
        camera.lookAt(fwd.lerp(back, e)); camera.rotateZ((S.lat0 > 0 ? -1 : 1) * 1.15 * e + Math.sin(f * 40) * 0.15 * (1 - k)); return;
      }
      const rough = !calm && Math.abs(S.lat) > TAR ? Math.min(1, v / 6) : 0;
      if (rough) { camera.position.y += (Math.random() - 0.5) * 0.05 * rough; camera.position.addScaledVector(pose.r, (Math.random() - 0.5) * 0.04 * rough); }
      const look = camera.position.clone().addScaledVector(dir, 9); look.y = ly;
      camera.lookAt(look); camera.rotateZ(-run.roll);
    },
  };
  st.downhill = api;                                                      // for the phone remote and the tests
  // Restart: the run begins again from where this page began it
  st.tripRestart = () => { Object.assign(S, newRider()); Object.assign(run, { phase: 'climb', clock: 0, tTop: null, tClimb: null, tDown: null, vmax: 0, done: false, hint: 9, roll: 0 }); st.s = s0; body.visible = true;
    fx.classList.remove('red'); fx.style.opacity = '0'; fx.textContent = ''; $('dhdone').hidden = true; };
  return api;
}
