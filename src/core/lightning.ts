/* Lightning on the Atlantic Coast, kept safe to watch: a strike at most every MIN_GAP seconds, each one a single pulse
   with no flicker (upstream 4ca39d8 has three peaks inside half a second), never above PEAK, and with reduced motion no
   flash at all; the thunder still rolls. Pure: the scene (scene/coast.ts) draws it. */

export const MIN_GAP = 16, PEAK = 0.7;
/** When the next strike is due, and when the last one was (s of ride time). */
export interface Storm { at: number; t0: number }

/** The first strike comes 14–28 s after the ride begins; r is a random number 0–1. */
export const newStorm = (now: number, r: number): Storm => ({ at: now + 14 + r * 14, t0: -1e9 });

/** Strike now if one is due or asked for (calm: only when asked), but never within MIN_GAP of the last. True if it struck. */
export function strike(s: Storm, now: number, r: number, asked: boolean, calm: boolean): boolean {
  if (now - s.t0 < MIN_GAP || (!asked && (calm || now < s.at))) return false;
  s.t0 = now; s.at = now + MIN_GAP + r * 30;
  return true;
}

/** How bright the flash is ft seconds after a strike, 0–PEAK: up in 30 ms, then gone in about half a second. */
export const flash = (ft: number, reduced: boolean): number => reduced || ft < 0 ? 0 : PEAK * Math.min(1, ft / 0.03) * Math.exp(-ft * 6);
