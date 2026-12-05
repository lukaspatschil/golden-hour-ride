import { describe, it, expect } from 'vitest';
import { wrap, signedGap } from './loop';

describe('wrap', () => {
  it('keeps values on the loop', () => {
    expect(wrap(5, 10)).toBe(5);
    expect(wrap(12, 10)).toBe(2);
    expect(wrap(-3, 10)).toBe(7);
    expect(wrap(10, 10)).toBe(0);
  });
  it('works with a length that is not a whole number', () => expect(wrap(-0.5, 2.25)).toBeCloseTo(1.75));
});

describe('signedGap', () => {
  it('is positive ahead and negative behind', () => {
    expect(signedGap(10, 15, 100)).toBe(5);
    expect(signedGap(15, 10, 100)).toBe(-5);
  });
  it('goes the short way across the start line', () => {
    expect(signedGap(98, 2, 100)).toBe(4);
    expect(signedGap(2, 98, 100)).toBe(-4);
  });
  it('is +L/2 at exactly half a lap', () => expect(signedGap(0, 50, 100)).toBe(50));
  it('handles negative positions and fractional laps', () => {
    expect(signedGap(-1, 1, 100)).toBe(2);
    expect(signedGap(0.25, 3.5, 3.75)).toBeCloseTo(-0.5);
  });
});
