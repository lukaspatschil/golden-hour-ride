import { describe, it, expect } from 'vitest';
import { stepPacer, pacerResult, pacerWatts, type Pacer } from './pacer';

const pacer = (o: Partial<Pacer> = {}): Pacer => ({ on: true, watts: 200, pw: 200, v: 8, gap: 0, wait: true, secs: 0, ...o });

describe('pacerWatts', () => {
  it('rounds to 10 and keeps 50 to 500', () => { expect(pacerWatts(184)).toBe(180); expect(pacerWatts(10)).toBe(50); expect(pacerWatts(900)).toBe(500); });
});

describe('stepPacer', () => {
  it('pulls away from a slower rider', () => {
    const p = pacer();
    for (let i = 0; i < 100; i++) stepPacer(p, 0, 5, 0.05);
    expect(p.gap).toBeGreaterThan(0);
    expect(p.secs).toBeCloseTo(p.gap / 5);
  });
  it('eases off while you are more than 20 s behind, if it waits', () => {
    const p = pacer({ secs: 25 }); stepPacer(p, 0, 8, 1);
    expect(p.pw).toBeCloseTo(110);
    const strict = pacer({ secs: 25, wait: false }); stepPacer(strict, 0, 8, 1);
    expect(strict.pw).toBe(200);
  });
});

describe('pacerResult', () => {
  it('says nothing when off or under 100 m', () => { expect(pacerResult(pacer({ on: false }), 500)).toBe(''); expect(pacerResult(pacer(), 99)).toBe(''); });
  it('names who is ahead', () => {
    expect(pacerResult(pacer({ secs: 0.2 }), 500)).toBe('Level with the 200 W pacer');
    expect(pacerResult(pacer({ secs: 12 }), 500)).toBe('The 200 W pacer is 12 s ahead of you');
    expect(pacerResult(pacer({ secs: -125 }), 500)).toBe('You are 2 min 5 s ahead of the 200 W pacer');
  });
});
