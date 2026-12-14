import { describe, expect, it } from 'vitest';
import { demH, NO_ROWS, NOT_VINE, realCourse } from './real-course';
import type { CourseFile } from '../course/format';

// A 3 × 2 grid (not square), its north-west corner at x 100, z -50 (not centred), 10 m apart; height = x + 1000·row.
const nx = 3, nz = 2, h = new Float32Array(nx * nz).map((_, i) => 100 + (i % nx) * 10 + 1000 * Math.floor(i / nx));
const woods = btoa(String.fromCharCode(0b100000));         // only the last point (column 2, row 1) is woodland
const file = { terrain: { cell: 10, nx, nz, x0: 100, z0: -50, min: 0, max: 1, heights: 'heights.bin' }, features: {}, credit: '',
  osm: { buildings: [], trees: [], lines: [], woods, credit: '' } } as unknown as CourseFile;

describe('realCourse on a grid that is neither square nor centred', () => {
  const real = realCourse({ file, heights: h })!;
  it('reads heights at the grid points and between them', () => {
    expect(demH(real, 100, -50)).toBeCloseTo(100);
    expect(demH(real, 120, -40)).toBeCloseTo(1120);
    expect(demH(real, 115, -45)).toBeCloseTo(615);
  });
  it('holds the edge value outside the grid', () => expect(demH(real, 500, 500)).toBeCloseTo(1120));
  it('gives the landuse byte at the nearest grid point, 0 off the grid or without landuse.bin', () => {
    const r = realCourse({ file, heights: h, landuse: Uint8Array.from([0, 5, 2 | 32, 8, 16, 1]) })!;
    expect([r.use(114, -50), r.use(121, -46), r.use(100, -40), r.use(300, 0), real.use(110, -50)]).toEqual([5, 34, 8, 0, 0]);
  });
  it('finds the woodland point and nothing outside', () => {
    expect(real.wood(120, -40)).toBe(true);
    expect(real.wood(100, -50)).toBe(false);
    expect(real.wood(0, 0)).toBe(false);
    expect(real.vine(120, -40)).toBe(false);          // no vineyards in this file
  });
  it('gives each vineyard point its row direction, in bit order', () => {
    const vines = btoa(String.fromCharCode(0b010010)), rows = btoa(String.fromCharCode(36 + 1, NO_ROWS));   // points 1 and 4: 36°, straw alleys
    const r = realCourse({ file: { ...file, osm: { ...file.osm!, vines, rows } }, heights: h })!;
    expect([...r.rows]).toEqual([NOT_VINE, 36, NOT_VINE, NOT_VINE, NO_ROWS, NOT_VINE]);
    expect([...r.alleys]).toEqual([0, 1, 0, 0, 0, 0]);
    expect([...real.rows].every(v => v === NOT_VINE)).toBe(true);
  });
});
