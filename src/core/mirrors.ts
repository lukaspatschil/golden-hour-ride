/* The Atlantic Coast's two mirrors (the wet road and the sea) are each a second render of the scene. This decides how
   big they are and whether both are drawn every frame. Slow means slower than 40 fps and than 1.5× the display's own pace,
   learnt slowly from the fastest frames, so a 30 Hz screen or battery saver is not counted as slow once learnt. After two
   seconds slow the mirrors step down; after ten seconds of good frames they step back up, but not again to a level that
   fell slow right after recovering. Pure: scene/coast.ts follows it. */

/** Mirror size as a fraction of the screen, and whether the two mirrors are drawn on alternate frames. */
export const LEVELS: readonly { scale: number; alternate: boolean }[] = [
  { scale: 0.5, alternate: false }, { scale: 0.35, alternate: false }, { scale: 0.35, alternate: true }, { scale: 0.25, alternate: true }];
/** avg: smoothed frame time; floor: the display's pace; up: the level last recovered to; cap: the best level allowed. */
export interface Governor { level: number; avg: number; floor: number; slow: number; good: number; up: number; cap: number }
export const newGovernor = (): Governor => ({ level: 0, avg: 1 / 60, floor: 1 / 60, slow: 0, good: 0, up: -1, cap: 0 });

/** Take one frame's interval (s, not clamped) and return the level to draw at. Gaps over 250 ms (a stall, a hidden tab) do not count. */
export function govern(g: Governor, dt: number): number {
  if (!(dt > 0 && dt <= 0.25)) return g.level;
  g.avg += (dt - g.avg) * 0.05;
  g.floor = Math.min(g.avg, g.floor + (g.avg - g.floor) * 0.002);
  const limit = Math.max(1 / 40, g.floor * 1.5);
  if (g.avg > limit) { g.slow += dt; g.good = 0; } else { g.slow = 0; g.good += dt; }
  if (g.slow > 2 && g.level < LEVELS.length - 1) {
    if (g.level === g.up) g.cap = g.level + 1;          // it recovered to here and could not hold it
    g.level++; g.slow = 0; g.avg = g.floor;
  } else if (g.good > 10 && g.level > g.cap) { g.level--; g.up = g.level; g.good = 0; }
  return g.level;
}
