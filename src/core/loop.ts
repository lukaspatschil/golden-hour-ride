/** Position on a loop of length L, in [0, L). */
export const wrap = (s: number, L: number): number => ((s % L) + L) % L;

/** How far b is ahead of a on a loop of length L, the short way round: between -L/2 and +L/2. */
export function signedGap(a: number, b: number, L: number): number {
  const d = wrap(b - a, L);
  return d > L / 2 ? d - L : d;
}
