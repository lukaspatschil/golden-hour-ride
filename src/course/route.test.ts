import { describe, it, expect } from 'vitest';
import { createRoute, bngToLatLon, latLonAt, latLonAlong, type Pose } from './route';

// a square loop of side 100 m, one point every 25 m
const square = () => {
  const P = [];
  for (const [x0, z0, dx, dz] of [[0, 0, 1, 0], [100, 0, 0, 1], [100, 100, -1, 0], [0, 100, 0, -1]] as const)
    for (let k = 0; k < 4; k++) P.push({ x: x0 + dx * 25 * k, y: k, z: z0 + dz * 25 * k });
  return createRoute(P, 400);
};
const pose = (): Pose => ({ p: { x: 0, y: 0, z: 0 }, t: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 } });

describe('bngToLatLon', () => {
  // the OS worked example 651409.903, 313177.270 is 52°39'27.25"N 1°43'4.52"E on OSGB36; WGS84 lies about 130 m west there
  it('converts the OS worked example, shifted to WGS84', () => {
    const [la, lo] = bngToLatLon(651409.903, 313177.270);
    expect(la).toBeCloseTo(52 + 39 / 60 + 27.25 / 3600, 3);
    expect(lo).toBeCloseTo(1 + 43 / 60 + 4.52 / 3600 - 0.0019, 3);
  });
  it('puts the Leckhampton start in Gloucestershire', () => {
    const [la, lo] = bngToLatLon(395640, 218870);
    expect(la).toBeCloseTo(51.87, 1); expect(lo).toBeCloseTo(-2.06, 1);
  });
  it('puts the grid origin of the true projection at 49°N 2°W', () => {
    const [la, lo] = bngToLatLon(400000, -100000);
    expect(la).toBeCloseTo(49, 2); expect(lo).toBeCloseTo(-2, 2);
  });
});

describe('route', () => {
  it('knows its length and points', () => { const r = square(); expect(r.len).toBe(400); expect(r.n).toBe(16); });
  it('starts at the first point and wraps at the end', () => {
    const r = square();
    expect(r.at(0, pose()).p).toEqual({ x: 0, y: 0, z: 0 });
    expect(r.at(400, pose()).p).toEqual(r.at(0, pose()).p);
    expect(r.at(-25, pose()).p).toEqual({ x: 0, y: 3, z: 25 });
    expect(r.at(412.5, pose()).p).toEqual({ x: 12.5, y: 0.5, z: 0 });
  });
  it('gives a unit direction and its right-hand side', () => {
    const p = square().at(37.5, pose());
    expect(p.t.x).toBeCloseTo(1, 2); expect(Math.hypot(p.t.x, p.t.y, p.t.z)).toBeCloseTo(1);
    expect(p.r.z).toBeCloseTo(1, 2); expect(p.r.y).toBe(0);
  });
  it('finds the nearest road point, or none far away', () => {
    const r = square(), n = r.nearRoad(50, 5)!;
    expect(n.i).toBe(2); expect(n.d).toBe(5); expect(n.side).toBeCloseTo(5, 1);
    expect(r.nearRoad(5000, 5000)).toBeNull();
  });
});

describe('latLonAt', () => {
  it('is the centre line s metres along, wrapping', () => {
    const r = createRoute([{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 100, y: 0, z: -100 }, { x: 0, y: 0, z: -100 }], 400);
    expect(latLonAt(r, [395640, 218870], 50)).toEqual(bngToLatLon(395690, 218870));
    expect(latLonAt(r, [395640, 218870], 450)).toEqual(latLonAt(r, [395640, 218870], 50));
  });
});

describe('latLonAlong', () => {
  const r = { s: [0, 10, 20], lat: [48, 48.1, 48.2], lon: [16, 16, 16.3] };
  it('reads between the points and across the loop\'s join', () => {
    expect(latLonAlong(r, 30, 5)[0]).toBeCloseTo(48.05);
    expect(latLonAlong(r, 30, 25)).toEqual([48.1, 16.15]);
    expect(latLonAlong(r, 30, 35)[0]).toBeCloseTo(48.05);
  });
});
