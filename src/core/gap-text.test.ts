import { describe, it, expect } from 'vitest';
import { gapNum, gapSide, byText, gapSecs, clockTime } from './gap-text';

describe('gapNum', () => {
  it('is a dash when level', () => { expect(gapNum(0)).toBe('—'); expect(gapNum(0.4)).toBe('—'); });
  it('is only the size of the gap', () => { expect(gapNum(12.4)).toBe('12 s'); expect(gapNum(-7)).toBe('7 s'); });
  it('switches to minutes at 100 s', () => { expect(gapNum(99)).toBe('99 s'); expect(gapNum(-100)).toBe('1:40'); expect(gapNum(605)).toBe('10:05'); });
});

describe('gapSide', () => {
  it('says which side you are', () => {
    expect(gapSide(5, 'ghost')).toBe('behind ghost');
    expect(gapSide(-5, 'ghost')).toBe('ahead of ghost');
    expect(gapSide(0.3, 'ghost')).toBe('level with ghost');
  });
});

describe('byText', () => {
  it('uses seconds under 100 and minutes above', () => { expect(byText(42)).toBe('42 s'); expect(byText(125)).toBe('2 min 5 s'); });
});

describe('gapSecs', () => {
  it('divides by your speed when they are ahead, theirs when behind', () => {
    expect(gapSecs(20, 10, 5)).toBe(2);
    expect(gapSecs(-20, 10, 5)).toBe(-4);
  });
  it('never divides by less than 1.5 m/s', () => { expect(gapSecs(3, 0, 0)).toBe(2); expect(gapSecs(-3, 0, 0)).toBe(-2); });
});

describe('clockTime', () => {
  it('is m:ss under an hour and h:mm:ss above', () => { expect(clockTime(0)).toBe('0:00'); expect(clockTime(59.6)).toBe('1:00'); expect(clockTime(3725)).toBe('1:02:05'); });
});
