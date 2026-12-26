/** The downhill challenge (upstream plan 28, 8d79c44 and 5c49bcf): steering on the tyres' grip, braking, crashes, bend warnings
 *  and best times. Pure: ui/downhill.ts feeds it the controls and the road's curvature and draws what it says. Upstream's numbers. */
import { MASS } from './physics';

export const G = 9.81, MU = 0.85 * G, TAR = 3, EDGE = 5.6, BRAKE = 7, KS = 2, CRASH_S = 3.4, PHONE_MS = 1500;

/** The rider across the road, the controls as they come in, and the run so far. lat: metres right of the middle; psi: radians off the road's heading. */
export interface Rider {
  lat: number; psi: number; u: number; ku: number; c: number; grip: number; brake: number;
  keyL: number; keyR: number; brakeKey: number; brakeMouse: number; brakeTouch: number; mouse: number | null; touchL: number; touchR: number;
  phone: number; brakePhone: number; phoneAt: number;
  crash: number; crashes: number; lat0: number; psi0: number; v0: number;
}
export const newRider = (): Rider => ({ lat: 0, psi: 0, u: 0, ku: 0, c: 0, grip: 0, brake: 0, keyL: 0, keyR: 0, brakeKey: 0, brakeMouse: 0, brakeTouch: 0, mouse: null,
  touchL: 0, touchR: 0, phone: 0, brakePhone: 0, phoneAt: -1e9, crash: 0, crashes: 0, lat0: 0, psi0: 0, v0: 0 });

/** How sharply the road bends (1/m, plus to the right), every KS metres up to the finish, from the change of heading over ±4 m.
 *  dir(s): the road's heading and its right-hand side at s, as [tx, tz, rx, rz]. */
export function curvatureTable(dir: (s: number) => readonly number[], finish: number): Float32Array {
  const n = Math.ceil(finish / KS) + 80, kap = new Float32Array(n);
  for (let i = 0; i < n; i++) { const s = i * KS, a = dir(Math.max(0, s - 4)), b = dir(s + 4); kap[i] = (a[2]! * (b[0]! - a[0]!) + a[3]! * (b[1]! - a[1]!)) / 8; }
  return kap;
}
export const kapAt = (kap: Float32Array, s: number): number => kap[Math.max(0, Math.min(kap.length - 1, Math.round(s / KS)))]!;

/** Speed on this road: all of the hill both ways (no feathered brakes on the descents), the rider's own brakes, and grass if off the tarmac. */
export function speedOn(v: number, power: number, climb: number, brake: number, lat: number, dt: number): number {
  const off = Math.abs(lat) > TAR ? 0.5 + 0.05 * v : 0, slow = v > 0.05 ? MASS * (BRAKE * brake + off) : 0;
  const force = power / Math.max(v, 2) - MASS * G * (climb + 0.004) - 0.5 * 1.2 * 0.3 * v * v - slow;
  return Math.max(0, Math.min(27, v + force / MASS * dt));
}

export const phoneOn = (r: Rider, now: number): boolean => now - r.phoneAt < PHONE_MS;

/** The controls: keys and a finger ease in and out, the phone and the mouse are direct (keys first, then the phone, then the mouse);
 *  the brake comes on quickly. A phone silent for PHONE_MS lets go of both. */
export function inputBlend(r: Rider, dt: number, now: number): void {
  const keys = r.keyR - r.keyL || r.touchR - r.touchL, ph = phoneOn(r, now);
  if (!ph) r.phone = r.brakePhone = 0;
  r.ku += (keys - r.ku) * Math.min(1, dt * (keys ? 3.2 : 6));
  const want = keys ? r.ku : ph ? r.phone : r.mouse !== null ? r.mouse : r.ku;
  r.u += (want - r.u) * Math.min(1, dt * 14);
  const bw = Math.max(r.brakeKey, r.brakeMouse, r.brakeTouch, r.brakePhone);
  r.brake += (bw - r.brake) * Math.min(1, dt * (bw ? 8 : 10));
}

/** One frame of steering at speed v, having moved from s - v·dt to s: you only turn as tightly as the tyres grip, and braking takes some
 *  of the grip. 'crash' when you leave the road too fast; slower, you stop at its edge. */
export function steerStep(r: Rider, v: number, dt: number, s: number, kap: Float32Array): 'crash' | null {
  const aB = BRAKE * r.brake * (v > 0.5 ? 1 : 0), aLat = Math.sqrt(Math.max(0.5, MU * MU - aB * aB)), cmax = Math.min(0.11, aLat / Math.max(v * v, 1));
  r.c = r.u * cmax; r.grip = Math.abs(r.c) * v * v / MU;
  let ds = v * dt; const n = Math.max(1, Math.ceil(ds / 0.25)); ds /= n;
  for (let i = 0; i < n; i++) { const k = kapAt(kap, s - v * dt + (i + 0.5) * ds); r.psi += (r.c - k) * ds; r.lat += Math.sin(r.psi) * ds; }
  if (Math.abs(r.u) < 0.05) r.psi -= r.psi * Math.min(1, dt * 0.4);            // hands quiet: the bike runs straight on its own, more or less
  r.psi = Math.max(-1.2, Math.min(1.2, r.psi));
  if (Math.abs(r.lat) > EDGE && v > 2.5) return 'crash';
  if (Math.abs(r.lat) > EDGE) { r.lat = Math.sign(r.lat) * EDGE; r.psi *= 0.5; }
  return null;
}

/** Off the bike: CRASH_S seconds down, keeping where it happened for the fall. */
export function crash(r: Rider, v: number): void { r.crash = CRASH_S; r.crashes++; r.v0 = v; r.psi0 = r.psi; r.lat0 = r.lat; }
/** Time passes on the ground; true the moment you are back on the bike, near the edge you came off. */
export function crashStep(r: Rider, dt: number): boolean {
  if (r.crash <= 0) return false;
  r.crash -= dt; if (r.crash > 0) return false;
  r.lat = Math.sign(r.lat0) * Math.min(1.2, Math.abs(r.lat0)); r.psi = 0; r.u = r.ku = 0; r.crash = 0;
  return true;
}

export interface Bend { right: boolean; hairpin: boolean; safeKmh: number; brake: boolean }
/** The sharpest bend in the next stretch, if it is one to warn of at speed v, and whether you must brake now to make it. */
export function bendWarning(v: number, s: number, kap: Float32Array): Bend | null {
  const look = Math.max(60, v * v / 8 + 50); let kmax = 0, at0 = 0;
  for (let d = 15; d < look; d += 4) { const k = kapAt(kap, s + d); if (Math.abs(k) > Math.abs(kmax)) { kmax = k; at0 = d; } }
  const r = 1 / Math.max(1e-4, Math.abs(kmax)), safe = Math.sqrt(MU * 0.8 * r);
  if (!((r < 32 && v > safe * 0.7) || (r < 70 && v > safe * 0.97))) return null;
  return { right: kmax > 0, hairpin: r < 30, safeKmh: Math.round(safe * 3.6), brake: v > safe * 1.1 && (v * v - safe * safe) / (2 * BRAKE * 0.8) > at0 - 30 };
}

/** 83.25 → '1:23.3'; none → '–'. */
export const fmt = (t: number | null | undefined): string => t == null ? '–' : Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');

/** Best times kept in this browser: descent, climb, bottom to bottom, descent without a crash, and how many runs. */
export interface Bests { down?: number; climb?: number; total?: number; clean?: number; rides?: number }
export function readBests(raw: string | null): Bests {
  let o: unknown; try { o = JSON.parse(raw ?? 'null'); } catch { return {}; }
  const b: Bests = {};
  if (o && typeof o === 'object') for (const k of ['down', 'climb', 'total', 'clean', 'rides'] as const) { const v = (o as Record<string, unknown>)[k]; if (typeof v === 'number' && Number.isFinite(v) && v > 0) b[k] = v; }
  return b;
}
/** A run at the line: updates the bests and says whether the descent was the fastest yet. */
export function recordRun(b: Bests, run: { down: number; climb: number | null; total: number | null; crashes: number }): boolean {
  const newBest = !(b.down! <= run.down); if (newBest) b.down = run.down;
  if (run.climb != null && !(b.climb! <= run.climb)) b.climb = run.climb;
  if (run.total != null && !(b.total! <= run.total)) b.total = run.total;
  if (!run.crashes && !(b.clean! <= run.down)) b.clean = run.down;
  b.rides = (b.rides ?? 0) + 1;
  return newBest;
}
