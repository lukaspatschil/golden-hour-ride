import { describe, expect, it } from 'vitest';
import { houseFit, houseSpan, nearRoute, onRoad, pitched, roofHSL, rowPieces, storeysHeight, treesPer, wallHSL } from './placement';

describe('placement', () => {
  it('keeps OSM heights and gives untagged houses one or two storeys', () => {
    expect(storeysHeight(12, 0)).toBe(12);
    expect(storeysHeight(5.6, 0.1)).toBe(3.2);
    expect(storeysHeight(5.6, 0.9)).toBe(6);
  });
  it('spans the walls over a gentle slope and skips a house on a cliff', () => {
    expect(houseSpan(100, 102, 6)).toEqual({ base: 99.6, top: 108 });
    expect(houseSpan(100, 107, 6)).toEqual({ base: 99.6, top: 113 });      // on a basement
    expect(houseSpan(100, 110, 6)).toBeNull();
  });
  it('keeps houses off the road', () => {
    const roadX0 = (x: number) => Math.abs(x);              // a road along x = 0
    expect(onRoad(() => null, 50, 0, 10, 10, 0)).toBe(false);
    expect(onRoad(roadX0, 8, 0, 10, 10, 0)).toBe(true);        // its near wall 3 m from the road's middle
    expect(onRoad(roadX0, 30, 0, 10, 10, 0)).toBe(false);
    expect(onRoad(roadX0, 14, 0, 12, 80, 0)).toBe(false);      // a long block 8 m off the road: stays, though its circle reaches the road
    expect(onRoad(roadX0, 14, 0, 80, 12, 0)).toBe(true);       // the same block across the road

  });
  it('pitches houses, not sheds or halls', () => {
    expect(pitched(15, 11, 6)).toBe(true);
    expect(pitched(15, 11, 2.6)).toBe(false);
    expect(pitched(80, 30, 8)).toBe(false);
  });
  it('scales trees with the loop, never below Leckhampton', () => {
    expect(treesPer(11876)).toBe(1);
    expect(treesPer(30000)).toBe(2.5);
  });
  it('picks colours from the palettes', () => {
    expect(wallHSL(0)).toHaveLength(3);
    expect(roofHSL(0.999)).toHaveLength(3);
  });
});

describe('houseFit and nearRoute', () => {
  const flat = () => 100;
  it('fits a house on flat ground the same way every time, and skips one on the road or a cliff', () => {
    const b = [10, 20, 12, 9, 0.3, 5.6];
    const f = houseFit(b, () => null, flat)!;
    expect(f).toEqual(houseFit(b, () => null, flat));
    expect(f.base).toBeCloseTo(99.6);
    expect([3.2, 6]).toContain(f.h);
    expect(houseFit(b, () => 3, flat)).toBeNull();
    const near = houseFit([7, 0, 10, 8, Math.PI / 2, 5.6], (x: number) => Math.abs(x), flat);      // its wall 3 m from a road along x = 0
    expect(near).not.toBeNull(); expect(near!.x).toBeGreaterThanOrEqual(8.5); expect(near!.z).toBeCloseTo(0);
    expect(houseFit(b, () => null, (x) => x * 2)).toBeNull();
  });
  it('takes the walls from the surveyed eaves in whole storeys, but stands or skips the house on the guess', () => {
    const b = [10, 20, 12, 9, 0.3, 5.6], at = (eaves: number) => houseFit(b, () => null, flat, { kind: 2, eaves, ridge: eaves + 4 })!;
    expect(at(106.2).top).toBeCloseTo(106.4); expect(at(106.2).h).toBeCloseTo(6.4);     // two storeys
    expect(at(109.4).h).toBeCloseTo(9.4);                                                // three: 9 m over 3.3 m storeys
    expect(at(100.5).h).toBeCloseTo(3.4);                                                // never under one
    expect(at(106.2).roofH).toBeCloseTo(4);
    expect(houseFit(b, () => null, (x) => x * 2, { kind: 2, eaves: 200, ridge: 204 })).toBeNull();     // a cliff on the guess stays skipped
    expect(houseFit(b, () => null, flat, { kind: 0, eaves: 0, ridge: 0 })!.h).toBe(houseFit(b, () => null, flat)!.h);
  });
  it('knows a point 180 m from the route, not one 400 m away', () => {
    const P = Array.from({ length: 200 }, (_, k) => ({ x: k * 2, z: 0 }));
    const near = nearRoute(P, 200);
    expect(near(100, 180)).toBe(true);
    expect(near(100, 400)).toBe(false);
  });

  it('lays vine rows on one lattice that runs on unbroken from cell to cell', () => {
    for (const deg of [0, 37, 90, 145]) {
      const a = rowPieces(10, 10, 10, deg, 2.8, 5), b = rowPieces(30, 10, 10, deg, 2.8, 5);
      const nx = -Math.sin(deg * Math.PI / 180), nz = Math.cos(deg * Math.PI / 180);
      for (const [x1, z1, x2, z2] of [...a, ...b]) {
        expect(Math.hypot(x2 - x1, z2 - z1)).toBeLessThanOrEqual(5 + 1e-9);
        const k = (x1 * nx + z1 * nz) / 2.8;
        expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-6);              // on the lattice
        expect(Math.abs((x2 * nx + z2 * nz) / 2.8 - k)).toBeLessThan(1e-6);  // along the row
        for (const [x, z] of [[x1, z1], [x2, z2]] as const) expect(Math.min(x, z)).toBeGreaterThanOrEqual(-1e-6);
      }
      // the rows cover the cell: about (20 / 2.8) rows of 20 m
      const len = a.reduce((s, [x1, z1, x2, z2]) => s + Math.hypot(x2 - x1, z2 - z1), 0);
      expect(len).toBeGreaterThan(400 / 2.8 * 0.85); expect(len).toBeLessThan(400 / 2.8 * 1.15);
    }
    // at 0° a row leaving cell a at x = 20 goes on in cell b from x = 20
    const ends = new Set(rowPieces(10, 10, 10, 0, 2.8, 5).filter(p => Math.abs(p[2] - 20) < 1e-6).map(p => p[3].toFixed(6)));
    const starts = rowPieces(30, 10, 10, 0, 2.8, 5).filter(p => Math.abs(p[0] - 20) < 1e-6).map(p => p[1].toFixed(6));
    expect(starts.length).toBeGreaterThan(5); expect(starts.every(z => ends.has(z))).toBe(true);
  });
});
