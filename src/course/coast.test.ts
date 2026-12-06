import { describe, it, expect } from 'vitest';
import { coastR, coastY, coastControl, LIGHTS } from './coast';

describe('the Atlantic Coast', () => {
  it('has 60 control points on the headland rim, closing the loop', () => {
    const c = coastControl();
    expect(c).toHaveLength(60);
    c.forEach(([x, y, z], i) => { const a = i / 60 * Math.PI * 2; expect(Math.hypot(x, z)).toBeCloseTo(coastR(a), 6); expect(y).toBeCloseTo(coastY(a), 6); });
    const [f, l] = [c[0]!, c[59]!];
    expect(Math.atan2(f[2], f[0]) - Math.atan2(l[2], l[0])).toBeCloseTo(Math.PI / 30, 6);   // 6° apart across the join
  });
  it('keeps the road between 44 and 108 m up', () => {
    for (let a = 0; a < 6.3; a += 0.01) { expect(coastY(a)).toBeGreaterThan(44); expect(coastY(a)).toBeLessThan(108); }
  });
  it('puts the lighthouses 300 m outside the road', () => {
    expect(LIGHTS).toHaveLength(2);
    LIGHTS.forEach((L, i) => { const a = [0.55, 3.6][i]!; expect(Math.hypot(L.x, L.z)).toBeCloseTo(coastR(a) + 300, 6); expect(Math.atan2(L.z, L.x)).toBeCloseTo(a > Math.PI ? a - 2 * Math.PI : a, 6); });
  });
});
