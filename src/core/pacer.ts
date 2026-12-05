import { speedFor } from './physics';
import { gapSecs, byText } from './gap-text';

/** A computer rider who holds a steady power on the same road, kept as a gap in metres from you (plus = up the road). */
export interface Pacer { on: boolean; watts: number; pw: number; v: number; gap: number; wait: boolean; secs: number }

/** Pacer watts are 50 to 500, in steps of 10. */
export const pacerWatts = (w: number): number => Math.max(50, Math.min(500, Math.round(w / 10) * 10));

/** One step of the pacer against a rider going at riderV. A friendly pacer eases to just over half power while you
 *  are more than 20 seconds behind. */
export function stepPacer(p: Pacer, slope: number, riderV: number, dt: number): void {
  const want = p.wait && p.secs > 20 ? p.watts * 0.55 : p.watts;
  p.pw += (want - p.pw) * Math.min(1, dt * 1.5);
  p.v = speedFor(p.pw, slope, p.v, dt);
  p.gap += (p.v - riderV) * dt;
  p.secs = gapSecs(p.gap, riderV, p.v);
}

/** The pacer's line in the ride summary, or '' when there is nothing to say. */
export function pacerResult(p: Pacer, dist: number): string {
  if (!p.on || dist < 100) return '';
  const t = Math.round(Math.abs(p.secs)), by = byText(t);
  return !t ? `Level with the ${p.watts} W pacer` : p.secs > 0 ? `The ${p.watts} W pacer is ${by} ahead of you` : `You are ${by} ahead of the ${p.watts} W pacer`;
}
