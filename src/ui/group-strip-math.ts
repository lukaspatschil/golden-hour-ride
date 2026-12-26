// Pure maths for the height strip at the top of the group list (upstream plan 29): one lap's height profile, and where
// a point along the lap goes in a strip w × h px.

export interface Profile { y: number[]; lo: number; hi: number }

/** n + 1 heights evenly along one lap; hi is at least 12 m above lo so a flat road is not blown up into hills. */
export function profile(heightAt: (s: number) => number, len: number, n = 96): Profile {
  const y: number[] = [];
  for (let i = 0; i <= n; i++) y.push(heightAt(len * i / n));
  const lo = Math.min(...y);
  return { y, lo, hi: Math.max(lo + 12, ...y) };
}

/** A road position as a fraction of the lap, 0 ≤ f < 1. */
export const frac = (s: number, len: number): number => ((s % len) + len) % len / len;

export const xOf = (f: number, w: number): number => 4 + Math.max(0, Math.min(1, f)) * (w - 8);

/** Height at fraction f (linear between samples), mapped into the strip: 5 px from the bottom up to 7 px from the top. */
export function yOf(f: number, p: Profile, h: number): number {
  const n = p.y.length - 1, i = Math.max(0, Math.min(n, f * n)), a = Math.floor(i), b = Math.min(n, a + 1);
  const y = p.y[a]! + (p.y[b]! - p.y[a]!) * (i - a);
  return h - 5 - (y - p.lo) / (p.hi - p.lo) * (h - 12);
}
