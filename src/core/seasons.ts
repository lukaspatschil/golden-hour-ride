/* The Four Seasons (upstream 4ca39d8, e4f9b3a and 18fd2c9, MIT): where in the year the lane is. y runs 0 to 4: spring from
   0, summer from 1, autumn from 2, winter from 3. Each lap ridden moves it on by one. Pure: the scene, sky and sound read it. */

import { wrap } from './loop';

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASON_KEYS: readonly SeasonKey[] = ['spring', 'summer', 'autumn', 'winter'];
const START: Record<SeasonKey, number> = { spring: 0.5, summer: 1.5, autumn: 2.55, winter: 3.6 };
type RGB = [number, number, number];

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const year = (y: number): number => ((y % 4) + 4) % 4;
const isKey = (v: string): v is SeasonKey => (SEASON_KEYS as readonly string[]).includes(v);

/** ?season=: a season's name or a number 0–4; none (the course menu) is autumn, as upstream's lane always begins. */
export const startYear = (v: string | null): number => year(v === null ? START.autumn : isKey(v) ? START[v] : parseFloat(v) || 0) + 0.0001;
/** The season a ride began in, for the buttons. */
export const startKey = (y0: number): SeasonKey => SEASON_KEYS[Math.floor(year(y0))]!;
/** The year on a ride: laps counted at the lap line (course start), as the lap timer does, and where in the lap you are. */
export interface YearRide { y0: number; laps: number; last: number | null; p0: number; moved: boolean }
export const newYear = (y0: number): YearRide => ({ y0, laps: 0, last: null, p0: 0, moved: false });
/** Restart and New ride: the year begins again from where you are on the next frame. */
export const resetYear = (r: YearRide): void => { r.last = null; };
/** A move that is not riding (the join correction): the year stays where it is, whichever way the jump went. */
export const movedYear = (r: YearRide): void => { r.moved = true; };
/** Each frame: s on a loop of len from start. Over the line forward a lap more, back over it a lap less; a skip moves the
 *  year as far as it moves you. */
export function stepYear(r: YearRide, s: number, start: number, len: number): number {
  const p = wrap(s - start, len);
  if (r.last === null) { r.laps = 0; r.p0 = p; }
  else if (r.moved) r.p0 += p - r.last;
  else if (p < r.last - len / 2) r.laps++;
  else if (p > r.last + len / 2) r.laps--;
  r.last = p; r.moved = false;
  return year(r.y0 + r.laps + (p - r.p0) / len);
}

/** The weather the year brings: a spring shower, autumn mist, the first snow (upstream L2726). */
export type SeasonWeather = 'shower' | 'automist' | 'spring' | 'summer' | 'autumn' | 'firstsnow' | 'winter';
export const weatherFor = (y: number): SeasonWeather =>
  y > 0.58 && y < 0.72 ? 'shower' : y > 2.04 && y < 2.22 ? 'automist' : y < 1 ? 'spring' : y < 2 ? 'summer' : y < 3.03 ? 'autumn' : y < 3.3 ? 'firstsnow' : y < 3.9 ? 'winter' : 'spring';

// grass and ground: fresh in spring, plain in summer, warm in autumn, dull in winter (upstream TINT)
const TINT: RGB[] = [[0.8, 1.12, 0.75], [0.92, 1.02, 0.85], [1.15, 0.95, 0.75], [1.1, 0.95, 0.8]];
// leaves through the year: blossom, fresh green, deep green, turning, rust (ours; upstream colours each leaf in its shader)
const LEAF: [number, RGB][] = [[0, [1, 0.86, 0.9]], [0.45, [1, 0.86, 0.9]], [0.9, [0.62, 0.95, 0.38]], [1.5, [0.42, 0.7, 0.28]], [2.1, [0.45, 0.68, 0.26]],
  [2.45, [1.1, 0.62, 0.18]], [2.85, [0.8, 0.36, 0.14]], [4, [0.8, 0.36, 0.14]]];
const mix = (a: RGB, b: RGB, w: number): RGB => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];

export interface Dials { tint: RGB; leaf: RGB; /** how much of each crown is in leaf or blossom, 0 bare */ cover: number; /** ice on the lake */ ice: number }
export function dials(y: number): Dials {
  const f = (y + 3.5) % 4, a = Math.floor(f), tint = mix(TINT[a % 4]!, TINT[(a + 1) % 4]!, smooth(0, 1, f - a));
  const i = LEAF.findIndex(([at]) => at > y), [y0, c0] = LEAF[Math.max(0, i - 1)]!, [y1, c1] = LEAF[Math.max(1, i)]!;
  return { tint, leaf: mix(c0, c1, smooth(y0, y1, y)), cover: y < 2 ? smooth(0.08, 0.8, y) : 1 - smooth(2.5, 2.99, y), ice: smooth(3.0, 3.2, y) * (1 - smooth(3.85, 3.98, y)) };
}

/** Each season's sound, full through its own lap and crossing into the next at the turn; rain drowns them a little (upstream L4281). */
const GAIN = [0.5, 0.45, 0.4, 0.22];
export const seasonGains = (y: number, rain: number): number[] =>
  GAIN.map((g, k) => g * Math.max(0, Math.min(1, 1.6 - Math.abs(((y - (k + 0.5)) % 4 + 6) % 4 - 2) * 1.6)) * (1 - 0.7 * rain));
