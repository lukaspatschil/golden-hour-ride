import { describe, expect, it } from 'vitest';
import { frac, profile, xOf, yOf } from './group-strip-math';

describe('group height strip', () => {
  it('keeps a flat course 12 m tall, so it sits on the bottom', () => {
    const p = profile(() => 100, 1000);
    expect(p.y).toHaveLength(97);
    expect(p.hi - p.lo).toBe(12);
    expect(yOf(0.3, p, 34)).toBe(29);
  });
  it('maps a sample into the strip and interpolates between samples', () => {
    const p = profile(s => s / 10, 960, 4);          // 0, 24, 48, 72, 96 m
    expect(p).toMatchObject({ lo: 0, hi: 96 });
    expect(yOf(0.25, p, 34)).toBeCloseTo(34 - 5 - 0.25 * 22);
    expect(yOf(1, p, 34)).toBe(7);
    expect(yOf(0, p, 34)).toBe(29);
    expect(yOf(0.125, p, 34)).toBeCloseTo(34 - 5 - 0.125 * 22);
    expect(yOf(2, p, 34)).toBe(7);
    expect(yOf(-1, p, 34)).toBe(29);
  });
  it('wraps road positions into one lap', () => {
    expect(frac(-1, 100)).toBeCloseTo(0.99);
    expect(frac(250, 100)).toBeCloseTo(0.5);
  });
  it('clamps x to the strip with 4 px either side', () => {
    expect(xOf(-0.5, 200)).toBe(4);
    expect(xOf(1.5, 200)).toBe(196);
    expect(xOf(0.5, 200)).toBe(100);
  });
});
