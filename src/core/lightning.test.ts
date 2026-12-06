import { describe, it, expect } from 'vitest';
import { newStorm, strike, flash, MIN_GAP, PEAK } from './lightning';

describe('lightning', () => {
  it('first strikes 14–28 s in, then no sooner than MIN_GAP apart, even when asked', () => {
    const s = newStorm(0, 0.5);
    expect(strike(s, 20, 0, false, false)).toBe(false);
    expect(strike(s, 21, 0, false, false)).toBe(true);
    expect(strike(s, 21 + MIN_GAP - 1, 0, true, false)).toBe(false);
    expect(strike(s, 21 + MIN_GAP, 0, true, false)).toBe(true);
  });
  it('a calm sky strikes only when asked', () => {
    const s = newStorm(0, 0);
    expect(strike(s, 100, 0, false, true)).toBe(false);
    expect(strike(s, 100, 0, true, true)).toBe(true);
  });
  it('is one pulse: rises once, falls once, never above PEAK, gone in a second', () => {
    let peaks = 0, prev = 0, rising = true, max = 0;
    for (let t = 0; t < 2; t += 0.005) {
      const f = flash(t, false); max = Math.max(max, f);
      if (rising && f < prev) { peaks++; rising = false; } else if (f > prev) rising = true;
      prev = f;
    }
    expect(peaks).toBe(1);
    expect(max).toBeLessThanOrEqual(PEAK);
    expect(flash(1, false)).toBeLessThan(0.01);
    expect(flash(-1, false)).toBe(0);
  });
  it('shows nothing with reduced motion', () => expect(flash(0.03, true)).toBe(0));
});
