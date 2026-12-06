import { describe, it, expect } from 'vitest';
import { newGovernor, govern, LEVELS, type Governor } from './mirrors';

const run = (g: Governor, dt: number | ((l: number) => number), secs: number) => {
  for (let t = 0; t < secs;) { const d = typeof dt === 'number' ? dt : dt(g.level); govern(g, d); t += d; }
  return g.level;
};

describe('mirror governor', () => {
  it('stays at full size at 60 fps', () => expect(run(newGovernor(), 1 / 60, 30)).toBe(0));
  it('steps down at 25 fps within a few seconds, down to the lowest at worst', () => {
    const g = newGovernor();
    expect(run(g, 0.04, 1)).toBe(0);
    expect(run(g, 0.04, 2)).toBe(1);
    expect(run(newGovernor(), 0.08, 9)).toBe(LEVELS.length - 1);
  });
  it('a steady 30 Hz screen ends at full size: its pace is learnt and the mirrors come back', () => expect(run(newGovernor(), 1 / 30, 120)).toBe(0));
  it('steps back up after good frames, but not again to a level that fell slow at once', () => {
    const g = newGovernor();
    run(g, 0.05, 3); expect(g.level).toBe(1);
    run(g, 1 / 60, 11); expect(g.level).toBe(0);
    const heavy = (l: number) => l === 0 ? 0.045 : 1 / 60;         // level 0 is too much for this GPU
    expect(run(g, heavy, 60)).toBe(1);
    expect(run(g, heavy, 60)).toBe(1);
  });
  it('ignores stalls and hidden tabs', () => { const g = newGovernor(); for (let i = 0; i < 100; i++) govern(g, 2); govern(g, 0); expect(g.level).toBe(0); expect(g.avg).toBeCloseTo(1 / 60); });
});
