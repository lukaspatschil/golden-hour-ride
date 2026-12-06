import { describe, it, expect } from 'vitest';
import { QUOTES, pickQuote, holdMs } from './quotes';

describe('quotes', () => {
  it('takes a chosen quote', () => expect(pickQuote('3', 5)).toBe(3));
  it('draws at random for a missing or bad choice', () => {
    for (const p of [null, '11', 'x', '0', '2.5']) {
      const n = pickQuote(p, 0);
      expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(10);
    }
  });
  it('never repeats last visit', () => {
    const r = [0.2, 0.2, 0.75];               // 0.2 → 3 (last), again 3, then 8
    expect(pickQuote(null, 3, () => r.shift()!)).toBe(8);
  });
  it('holds long enough to read', () => {
    expect(holdMs('one two three four five')).toBe(3550);
    for (const [t, by] of QUOTES) { expect(t && by).toBeTruthy(); expect(holdMs(t)).toBeLessThanOrEqual(9000); }
    expect(QUOTES).toHaveLength(10);
  });
});
