import { describe, it, expect } from 'vitest';
import { bounds, fit, waterRuns, labelSpot } from './journey-map-math';

describe('journey map maths', () => {
  it('boxes the road up to fi', () => {
    const P = [{ x: 0, y: 5, z: 0 }, { x: 10, y: 1, z: -4 }, { x: 3, y: 9, z: 8 }, { x: 999, y: 0, z: 0 }];
    expect(bounds(P, 2, 1)).toEqual({ x0: 0, x1: 10, z0: -4, z1: 8, y0: 1, y1: 9 });
  });
  it('fits with one scale both ways and centres', () => {
    const b = { x0: 0, x1: 200, z0: 0, z1: 100, y0: 0, y1: 0 };
    expect(fit(b, 420, 1000, 10)).toEqual({ k: 2, ox: 10, oz: 10, H: 220 });
    const tall = fit({ ...b, z1: 1000 }, 420, 300, 10);                     // capped height: narrower, centred across
    expect(tall.H).toBe(300); expect(tall.k).toBeCloseTo(0.28); expect(tall.ox).toBeCloseTo((420 - 200 * 0.28) / 2);
  });
  it('merges neighbouring stages with the same water, and not across a dry one', () => {
    const idx = (s: number) => s / 10;
    const st = [{ at: 0, water: 'left' }, { at: 100, water: 'left' }, { at: 200, water: '' }, { at: 300, water: 'left' }, { at: 400, water: 'river-right' }];
    expect(waterRuns(st, idx, 50)).toEqual([{ w: 'left', a: 0, b: 20, first: true }, { w: 'left', a: 30, b: 40, first: false }, { w: 'river-right', a: 40, b: 50, first: false }]);
  });
  it('puts a label where it covers nothing and stays inside', () => {
    expect(labelSpot(50, 50, 30, [], 300)).toEqual([6, -9]);
    expect(labelSpot(50, 50, 30, [[56, 35, 30, 12]], 300)).toEqual([6, 9]);
    expect(labelSpot(290, 50, 30, [], 300)).toEqual([-36, 9]);                 // no room to the right
    expect(labelSpot(50, 50, 30, [[0, 0, 300, 300]], 300)).toEqual([6, -9]);   // nowhere free: the first spot
  });
});
