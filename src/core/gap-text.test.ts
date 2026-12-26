import { describe, it, expect } from 'vitest';
import { gapNum, gapSide, byText, gapSecs, clockTime, gapWords, names } from './gap-text';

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

describe('gapWords', () => {
  it('times a rider ahead at my speed and one behind at theirs', () => {
    expect(gapWords(60, 5, 10)).toBe('12 s ahead of you');
    expect(gapWords(-60, 5, 10)).toBe('6 s behind you');
  });
  it('floors speed at 1.5 m/s', () => { expect(gapWords(15, 0, 0)).toBe('10 s ahead of you'); });
  it('is beside you under half a second', () => { expect(gapWords(2, 5, 5)).toBe('beside you'); expect(gapWords(-2, 5, 5)).toBe('beside you'); });
  it('switches to minutes at 100 s', () => { expect(gapWords(99, 1, 1)).toBe('66 s ahead of you'); expect(gapWords(-150, 1, 1)).toBe('1:40 behind you'); });
});

describe('names', () => {
  it('joins with commas and "and"', () => {
    expect(names([])).toBe('');
    expect(names(['A'])).toBe('A');
    expect(names(['A', 'B'])).toBe('A and B');
    expect(names(['A', 'B', 'C'])).toBe('A, B and C');
  });
});
