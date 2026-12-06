import { describe, it, expect } from 'vitest';
import { hudFit } from './hud-fit';

const five = [70, 70, 70, 70, 70];       // a row of 5 × 70 + 4 × 22 = 438 px
describe('hudFit', () => {
  it('keeps one full-size row with room to spare', () => expect(hudFit(800, 438, five)).toEqual({ cols: 5, scale: 1 }));
  it('draws the row smaller when tight', () => { const f = hudFit(438 * 0.8, 438, five); expect(f.cols).toBe(5); expect(f.scale).toBeCloseTo(0.8); });
  it('splits into even rows at six tenths below that: 5 → 3 + 2, never 4 + 1', () => expect(hudFit(160, 438, five)).toEqual({ cols: 3, scale: 0.6 }));
  it('one column when even one tile barely fits', () => expect(hudFit(40, 438, five)).toEqual({ cols: 1, scale: 0.6 }));
  it('counts a narrow tile as 58 px', () => expect(hudFit(50, 400, [10, 10, 10, 10])).toEqual({ cols: 1, scale: 0.6 }));
  it('on a phone (least 1) wraps at full size instead of shrinking', () => expect(hudFit(360, 438, five, 22, 58, 1)).toEqual({ cols: 3, scale: 1 }));
});
