/** The road as a closed loop of evenly spaced points, and the sums on it. No three.js here: the points are
 *  sampled from the curve elsewhere and come in as anything with x, y and z. */
export interface Vec3 { x: number; y: number; z: number }
/** Where on the road: point, direction of travel, and the direction to the right. */
export interface Pose { p: Vec3; t: Vec3; r: Vec3 }

const lerp = (o: Vec3, a: Vec3, b: Vec3, k: number) => { o.x = a.x + (b.x - a.x) * k; o.y = a.y + (b.y - a.y) * k; o.z = a.z + (b.z - a.z) * k; };
const normalize = <V extends Vec3>(o: V): V => { const inv = 1 / (Math.sqrt(o.x * o.x + o.y * o.y + o.z * o.z) || 1); o.x *= inv; o.y *= inv; o.z *= inv; return o; };

export interface Route<V extends Vec3> {
  /** loop length in metres */ len: number;
  /** number of points */ n: number;
  P: readonly V[]; T: readonly Vec3[]; R: readonly Vec3[];
  /** the pose s metres along the loop (any s; it wraps), written into out */
  at<O extends Pose>(s: number, out: O): O;
  /** the road point nearest (x, z) within about 64 m: distance, road height there, index and side; null when far */
  nearRoad(x: number, z: number): { d: number; y: number; i: number; side: number } | null;
}

/** A route from N points spaced evenly along a loop of length len. */
export function createRoute<V extends Vec3>(P: readonly V[], len: number): Route<V> {
  const N = P.length, pt = (i: number) => P[i]!;
  const T = P.map((_, i) => normalize({ x: pt((i + 1) % N).x - pt((i - 1 + N) % N).x, y: pt((i + 1) % N).y - pt((i - 1 + N) % N).y, z: pt((i + 1) % N).z - pt((i - 1 + N) % N).z }));
  const R = T.map(t => normalize({ x: -t.z, y: 0, z: t.x }));

  // Spatial hash so "how far is this point from the road" is cheap.
  const CELL = 64, grid = new Map<number, number[]>(), gkey = (cx: number, cz: number) => cx * 4096 + cz;
  P.forEach((p, i) => {
    const k = gkey(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    let arr = grid.get(k); if (!arr) grid.set(k, arr = []);
    arr.push(i);
  });
  const near = { d: 0, y: 0, i: 0, side: 0 };

  return {
    len, n: N, P, T, R,
    at(s, out) {
      const f = (((s % len) + len) % len) / len * N;
      const i = Math.floor(f) % N, j = (i + 1) % N, k = f - Math.floor(f);
      lerp(out.p, pt(i), pt(j), k);
      lerp(out.t, T[i]!, T[j]!, k); normalize(out.t);
      out.r.x = -out.t.z; out.r.y = 0; out.r.z = out.t.x; normalize(out.r);
      return out;
    },
    nearRoad(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      let best = 1e12, bi = -1;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const arr = grid.get(gkey(cx + dx, cz + dz));
        if (!arr) continue;
        for (const i of arr) { const ex = x - pt(i).x, ez = z - pt(i).z, d2 = ex * ex + ez * ez; if (d2 < best) { best = d2; bi = i; } }
      }
      if (bi < 0) return null;
      const p = pt(bi), t = T[bi]!, r = R[bi]!, ex = x - p.x, ez = z - p.z;
      near.d = Math.sqrt(best); near.i = bi;
      near.y = p.y + t.y * (ex * t.x + ez * t.z);
      near.side = ex * r.x + ez * r.z;
      return near;
    },
  };
}

/** British National Grid easting/northing -> WGS84 latitude/longitude (Ordnance Survey's formulas; good to a few metres). */
/** Latitude and longitude s metres along the loop, on the road's centre line, for a course whose origin (x = z = 0) is
 *  at British National Grid easting/northing origin. */
export function latLonAt(route: Route<Vec3>, origin: readonly [number, number], s: number): [number, number] {
  const { p } = route.at(s, { p: { x: 0, y: 0, z: 0 }, t: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 } });
  return bngToLatLon(origin[0] + p.x, origin[1] - p.z);
}
/** Latitude and longitude s metres along the loop from the course file's own lat/lon arrays (any s; it wraps), for a
 *  course that isn't on the British grid. */
export function latLonAlong(r: { s: readonly number[]; lat: readonly number[]; lon: readonly number[] }, len: number, s: number): [number, number] {
  const n = r.s.length, d = ((s % len) + len) % len;
  let lo = 0, hi = n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (r.s[m]! <= d) lo = m; else hi = m - 1; }
  const j = (lo + 1) % n, k = (d - r.s[lo]!) / ((j ? r.s[j]! : len) - r.s[lo]!);
  return [r.lat[lo]! + (r.lat[j]! - r.lat[lo]!) * k, r.lon[lo]! + (r.lon[j]! - r.lon[lo]!) * k];
}
export function bngToLatLon(E: number, N: number): [number, number] {
  let a = 6377563.396, b = 6356256.909, e2 = 1 - b * b / (a * a);
  const F0 = 0.9996012717, p0 = 49 * Math.PI / 180, l0 = -2 * Math.PI / 180, N0 = -100000, E0 = 400000, n = (a - b) / (a + b);
  let p = p0, M = 0;
  do {
    p += (N - N0 - M) / (a * F0);
    M = b * F0 * ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * (p - p0) - (3 * n + 3 * n * n + 2.625 * n ** 3) * Math.sin(p - p0) * Math.cos(p + p0)
      + (1.875 * n * n + 1.875 * n ** 3) * Math.sin(2 * (p - p0)) * Math.cos(2 * (p + p0)) - 35 / 24 * n ** 3 * Math.sin(3 * (p - p0)) * Math.cos(3 * (p + p0)));
  } while (Math.abs(N - N0 - M) >= 1e-5);
  const sp = Math.sin(p), nu = a * F0 / Math.sqrt(1 - e2 * sp * sp), rho = a * F0 * (1 - e2) / (1 - e2 * sp * sp) ** 1.5, eta2 = nu / rho - 1;
  const t = Math.tan(p), t2 = t * t, sec = 1 / Math.cos(p), dE = E - E0;
  const lat = p - t / (2 * rho * nu) * dE ** 2 + t / (24 * rho * nu ** 3) * (5 + 3 * t2 + eta2 - 9 * t2 * eta2) * dE ** 4 - t / (720 * rho * nu ** 5) * (61 + 90 * t2 + 45 * t2 * t2) * dE ** 6;
  const lon = l0 + sec / nu * dE - sec / (6 * nu ** 3) * (nu / rho + 2 * t2) * dE ** 3 + sec / (120 * nu ** 5) * (5 + 28 * t2 + 24 * t2 * t2) * dE ** 5 - sec / (5040 * nu ** 7) * (61 + 662 * t2 + 1320 * t2 * t2 + 720 * t2 ** 3) * dE ** 7;
  // to x, y, z on the Airy ellipsoid, shift and turn to WGS84 (Helmert), and back to latitude and longitude
  const v = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2), x = v * Math.cos(lat) * Math.cos(lon), y = v * Math.cos(lat) * Math.sin(lon), z = (1 - e2) * v * Math.sin(lat);
  const s = -20.4894e-6, as = Math.PI / 648000, rx = 0.1502 * as, ry = 0.247 * as, rz = 0.8421 * as;
  const x2 = 446.448 + (1 + s) * x - rz * y + ry * z, y2 = -125.157 + rz * x + (1 + s) * y - rx * z, z2 = 542.06 - ry * x + rx * y + (1 + s) * z;
  a = 6378137; b = 6356752.3142; e2 = 1 - b * b / (a * a);
  const pr = Math.hypot(x2, y2); let phi = Math.atan2(z2, pr * (1 - e2));
  for (let i = 0; i < 10; i++) { const w = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2); phi = Math.atan2(z2 + e2 * w * Math.sin(phi), pr); }
  return [phi * 180 / Math.PI, Math.atan2(y2, x2) * 180 / Math.PI];
}
