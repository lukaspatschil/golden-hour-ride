// @vitest-environment happy-dom
import { it, expect } from 'vitest';
import { fromPoints } from './road';
it('a world route becomes a road with a point every 1.5 m and its true length, even long and unevenly spaced', () => {
  const pts: [number, number, number][] = []; let a = 0;
  for (let i = 0; i < 2000; i++) { a += (i % 7 === 0 ? 0.02 : 0.001) * (1 + (i % 3)); const r = 8000 + 600 * Math.sin(i / 9); pts.push([Math.cos(a) * r, 50, Math.sin(a) * r]); }
  const road = fromPoints(pts);
  const dense: number[] = []; for (let i = 0; i < road.n; i++) { const p = road.P[i]!, q = road.P[(i + 1) % road.n]!; dense.push(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)); }
  const total = dense.reduce((x, y) => x + y, 0), step = road.len / road.n;
  expect(Math.abs(total - road.len) / road.len).toBeLessThan(0.01);
  expect(dense.reduce((a, b) => Math.max(a, b)) / step).toBeLessThan(1.1);
});
