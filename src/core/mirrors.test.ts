import { describe, it, expect } from 'vitest';
import { newGovernor, govern, LEVELS } from './mirrors';

const run = (g: ReturnType<typeof newGovernor>, dt: number, secs: number) => { for (let t = 0; t < secs; t += dt) govern(g, dt); return g.level; };

describe('mirror governor', () => {
  it('stays at full size at 60 fps', () => expect(run(newGovernor(), 1 / 60, 30)).toBe(0));
  it('steps down at 25 fps, one level after a few seconds, to the lowest and no further', () => {
    const g = newGovernor();
    expect(run(g, 0.04, 1)).toBe(0);
    expect(run(g, 0.04, 2)).toBe(1);
    expect(run(g, 0.04, 60)).toBe(LEVELS.length - 1);
  });
  it('never steps back up', () => { const g = newGovernor(); run(g, 0.05, 10); const l = g.level; expect(run(g, 1 / 60, 60)).toBe(l); });
  it('ignores stalls and hidden tabs', () => { const g = newGovernor(); for (let i = 0; i < 100; i++) govern(g, 2); govern(g, 0); expect(g.level).toBe(0); expect(g.avg).toBeCloseTo(1 / 60); });
});
