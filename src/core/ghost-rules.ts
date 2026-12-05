import { byText } from './gap-text';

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
