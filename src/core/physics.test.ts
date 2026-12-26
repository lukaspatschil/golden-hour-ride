import { describe, it, expect } from 'vitest';
import { speedFor, step, type Motion } from './physics';

const settle = (w: number, slope: number) => { let v = 5; for (let i = 0; i < 20000; i++) v = speedFor(w, slope, v, 0.05); return v; };
const motion = (o: Partial<Motion> = {}): Motion => ({ power: 200, target: 200, v: 8, dist: 0, time: 0, work: 0, climb: 0, stopped: false, ...o });

describe('speedFor', () => {
  it('holds about 34.6 km/h on the flat at 200 W', () => expect(settle(200, 0) * 3.6).toBeCloseTo(34.6, 0));
  it('is slower up a climb', () => expect(settle(200, 0.08)).toBeLessThan(settle(200, 0) / 2));
  it('counts a descent half', () => {
    const drag = 0.5 * 1.2 * 0.32 * 100, gravity = 80 * 9.81 * (-0.02 + 0.004);
    expect(speedFor(0, -0.04, 10, 0.1)).toBeCloseTo(10 + (-gravity - drag) / 80 * 0.1, 10);
  });
  it('brakes above 54 km/h', () => expect(settle(0, -0.3) * 3.6).toBeLessThan(70));
  it('never goes below 0.5 m/s at 0 W', () => expect(settle(0, 0.1)).toBe(0.5));
  it('stays finite for a very large dt', () => {
    const v = speedFor(300, 0, 8, 1e6);
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(0.5);
  });
});

describe('step', () => {
  it('eases power toward the target and counts the totals', () => {
    const st = motion({ power: 100, target: 300 });
    step(st, 0.1, { slope: 0.05, scenery: false });
    expect(st.power).toBeCloseTo(160);
    expect(st.time).toBeCloseTo(0.1);
    expect(st.dist).toBeCloseTo(st.v * 0.1);
    expect(st.work).toBeCloseTo(16);
    expect(st.climb).toBeCloseTo(0.05 * st.v * 0.1);
  });
  it('does not count climbing downhill', () => {
    const st = motion(); step(st, 0.1, { slope: -0.05, scenery: false });
    expect(st.climb).toBe(0);
  });
  it('rolls to a halt and counts nothing while stopped', () => {
    const st = motion({ stopped: true, v: 1 });
    step(st, 0.1, { slope: 0, scenery: false });
    expect(st.v).toBeCloseTo(0.5);
    step(st, 1, { slope: 0, scenery: false });
    expect(st.v).toBe(0);
    expect(st.dist + st.time + st.work).toBe(0);
  });
  it('drifts toward 5 m/s in scenery mode', () => {
    const st = motion({ v: 10 }); step(st, 0.5, { slope: 0.1, scenery: true });
    expect(st.v).toBeCloseTo(7.5);
  });
  it('takes a course\'s own speed, and counts the distance at it', () => {
    const st = motion({ v: 4 }); step(st, 0.5, { slope: 0.1, scenery: false, speed: v => v * 2 });
    expect(st.v).toBe(8); expect(st.dist).toBe(4);
  });
});
