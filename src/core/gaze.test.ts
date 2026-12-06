import { describe, it, expect } from 'vitest';
import { createGaze, holdGaze, dragGaze, glanceGaze, lookGaze, stepGaze, YAW, UP, DOWN } from './gaze';

const run = (g: ReturnType<typeof createGaze>, s: number, t0 = 0) => { for (let i = 0; i < s * 60; i++) stepGaze(g, 1 / 60, t0 + i * 1000 / 60); };

describe('gaze', () => {
  it('drags: half the width is 1.2 rad, and stops at the limits', () => {
    const g = createGaze();
    dragGaze(g, 500, 0, 1000); expect(g.yaw).toBeCloseTo(1.2);
    dragGaze(g, 1e5, 1e5, 1000); expect([g.yaw, g.pitch]).toEqual([YAW, UP]);
    dragGaze(g, -1e6, -1e6, 1000); expect([g.yaw, g.pitch]).toEqual([-YAW, -DOWN]);
  });
  it('stays while held, eases back to exactly 0 once let go', () => {
    const g = createGaze(); holdGaze(g); dragGaze(g, 300, 100, 1000);
    run(g, 1); expect(g.yaw).toBeCloseTo(0.72);
    g.held = false; run(g, 3); expect([g.yaw, g.pitch]).toEqual([0, 0]);
    dragGaze(g, 300, 0, 1000); stepGaze(g, 10, 0); expect(g.yaw).toBe(0);   // a long frame: back in one step
  });
  it('glances to one side, then comes back', () => {
    const g = createGaze(); glanceGaze(g, 'right');
    run(g, 1.5); expect(g.yaw).toBeCloseTo(-1.05, 2);
    run(g, 4); expect(g.yaw).toBe(0); expect(g.glance).toBe(0);
    glanceGaze(g, 'left'); run(g, 1); expect(g.yaw).toBeGreaterThan(0.9);
  });
  it('follows the phone pad, clamped, and lets go on silence, on off, or when a hand takes over', () => {
    const g = createGaze();
    lookGaze(g, 90, -999, 0); run(g, 1);
    expect(g.yaw).toBeCloseTo(Math.PI / 2, 1); expect(g.pitch).toBeCloseTo(-DOWN, 2);
    lookGaze(g, 999, 0, 0); expect(g.far!.yaw).toBe(YAW);
    run(g, 6, 0); expect(g.far).toBeNull(); expect(g.yaw).toBe(0);              // quiet for 2.5 s
    lookGaze(g, 30, 10, 0); lookGaze(g, null, 0, 0); expect(g.far).toBeNull();
    lookGaze(g, NaN, 0, 0); expect(g.far).toBeNull();
    lookGaze(g, 30, 10, 0); glanceGaze(g, 'left'); expect(g.far).toBeNull();
    lookGaze(g, 30, 10, 0); expect(g.glance).toBe(0);
    holdGaze(g); expect([g.far, g.glance, g.held]).toEqual([null, 0, true]);
  });
});
