/* The Atlantic Coast's two mirrors (the wet road and the sea) are each a second render of the scene. This decides how
   big they are and whether both are drawn every frame. It only steps down: when frames have run slower than 40 a second
   for two seconds, the mirrors get smaller, then take turns. Pure: scene/coast.ts follows it. */

/** Mirror size as a fraction of the screen, and whether the two mirrors are drawn on alternate frames. */
export const LEVELS: readonly { scale: number; alternate: boolean }[] = [
  { scale: 0.5, alternate: false }, { scale: 0.35, alternate: false }, { scale: 0.35, alternate: true }, { scale: 0.25, alternate: true }];
export interface Governor { level: number; avg: number; slow: number }
export const newGovernor = (): Governor => ({ level: 0, avg: 1 / 60, slow: 0 });

/** Take one frame's interval (s, not clamped) and return the level to draw at. Gaps over 250 ms (a stall, a hidden tab) do not count. */
export function govern(g: Governor, dt: number): number {
  if (!(dt > 0 && dt <= 0.25)) return g.level;
  g.avg += (dt - g.avg) * 0.05;
  g.slow = g.avg > 1 / 40 ? g.slow + dt : 0;
  if (g.slow > 2 && g.level < LEVELS.length - 1) { g.level++; g.slow = 0; g.avg = 1 / 60; }
  return g.level;
}
