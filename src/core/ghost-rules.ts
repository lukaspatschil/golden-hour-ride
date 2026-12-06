import { byText } from './gap-text';
import type { TrackPoint } from '../export/tcx';

/** A kept ghost: when the ride began (ISO time, its id) and the metres ridden at second 0, 1, 2, ... */
export interface GhostRide { t: string; d: number[] }

export const GHOST_MIN = 300, GHOST_MAX = 10800;   // five minutes at least, three hours at most

/** Average speed of a trace in km/h. */
export const ghostKmh = (d: readonly number[]): number => (d[d.length - 1]! - d[0]!) / (d.length - 1) * 3.6;

/** Whether a stored value is a usable ghost. */
export const isGhost = (g: unknown): g is GhostRide =>
  !!g && typeof g === 'object' && Array.isArray((g as GhostRide).d) && (g as GhostRide).d.length > GHOST_MIN;

/** Keep this ride's trace as the ghost? Long enough, and faster than the kept one, or a longer trace of the same ride. */
export function shouldKeep(trace: readonly number[], best: GhostRide | null, sameRide: boolean): boolean {
  if (trace.length - 1 < GHOST_MIN) return false;
  if (best && (sameRide ? trace.length <= best.d.length : ghostKmh(trace) <= ghostKmh(best.d))) return false;
  return true;
}

/** Where the ghost is n seconds into its ride: metres from its start and its speed, or null once its ride has run out. */
export function replay(d: readonly number[], n: number): { dist: number; v: number } | null {
  const i = Math.floor(n);
  if (i >= d.length - 1) return null;
  const a = d[i]!, b = d[i + 1]!;
  return { dist: a + (b - a) * (n - i) - d[0]!, v: b - a };
}

/** The ghost's line in the ride summary, or '' when there is nothing to say. elapsed: seconds since it set off. */
export function ghostResult(g: { on: boolean; done: boolean; secs: number }, elapsed: number): string {
  if (!g.on || elapsed < 30) return '';
  if (g.done) return 'You outlasted your ghost: its ride was shorter than yours';
  const t = Math.round(Math.abs(g.secs)), by = byText(t);
  return !t ? 'Level with your ghost' : g.secs > 0 ? `Your ghost is ${by} ahead of you` : `You are ${by} ahead of your ghost`;
}

/** The ride to race: between five minutes and three hours, the highest average speed; null when none qualifies. */
export function pickBest<T extends { duration_s: number; distance_m: number }>(rows: readonly T[]): T | null {
  let best: T | null = null;
  for (const r of rows)
    if (r.duration_s >= GHOST_MIN && r.duration_s <= GHOST_MAX && (!best || r.distance_m / r.duration_s > best.distance_m / best.duration_s)) best = r;
  return best;
}

/** A ghost from a ride file's rows ([t ms, x, y, z, metres, …], one a second), or null when it is too short to race. */
export function ghostFrom(track: { rows: readonly TrackPoint[] }): GhostRide | null {
  const rows = track.rows;
  if (!rows.length) return null;
  const g = { t: new Date(rows[0]![0]).toISOString(), d: rows.map(r => r[4]) };
  return isGhost(g) ? g : null;
}
