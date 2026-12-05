import { describe, it, expect } from 'vitest';
import { shouldKeep, ghostKmh, isGhost, replay, ghostResult, GHOST_MIN, type GhostRide } from './ghost-rules';

const trace = (secs: number, mps: number) => Array.from({ length: secs + 1 }, (_, i) => i * mps);
const best: GhostRide = { t: 'a', d: trace(400, 8) };

describe('ghostKmh', () => {
  it('is the average speed', () => expect(ghostKmh(trace(400, 8))).toBeCloseTo(28.8));
});

describe('shouldKeep', () => {
  it('needs at least five minutes', () => {
    expect(shouldKeep(trace(GHOST_MIN - 1, 20), null, false)).toBe(false);
    expect(shouldKeep(trace(GHOST_MIN, 2), null, false)).toBe(true);
  });
  it('keeps a faster ride', () => expect(shouldKeep(trace(350, 9), best, false)).toBe(true));
  it('drops a ride that is not faster', () => expect(shouldKeep(trace(500, 8), best, false)).toBe(false));
  it('keeps a longer trace of the same ride, even if slower', () => expect(shouldKeep(trace(450, 1), best, true)).toBe(true));
  it('drops a shorter or equal trace of the same ride', () => expect(shouldKeep(trace(400, 20), best, true)).toBe(false));
});

describe('isGhost', () => {
  it('accepts a stored ghost and rejects anything else', () => {
    expect(isGhost(best)).toBe(true);
    expect(isGhost(null)).toBe(false);
    expect(isGhost({ t: 'a', d: 'x' })).toBe(false);
    expect(isGhost({ t: 'a', d: trace(GHOST_MIN - 1, 1) })).toBe(false);
  });
});

describe('replay', () => {
  it('interpolates between seconds from its start', () => {
    expect(replay([100, 108, 118], 1.5)).toEqual({ dist: 13, v: 10 });
  });
  it('runs out at the last second', () => expect(replay([0, 8, 16], 2)).toBeNull());
});

describe('ghostResult', () => {
  const g = (o: Partial<{ on: boolean; done: boolean; secs: number }>) => ({ on: true, done: false, secs: 0, ...o });
  it('says nothing when off or in the first 30 s', () => { expect(ghostResult(g({ on: false }), 100)).toBe(''); expect(ghostResult(g({}), 29)).toBe(''); });
  it('says when the ghost ran out', () => expect(ghostResult(g({ done: true }), 100)).toMatch(/outlasted/));
  it('names who is ahead', () => {
    expect(ghostResult(g({}), 100)).toBe('Level with your ghost');
    expect(ghostResult(g({ secs: 5 }), 100)).toBe('Your ghost is 5 s ahead of you');
    expect(ghostResult(g({ secs: -5 }), 100)).toBe('You are 5 s ahead of your ghost');
  });
});
