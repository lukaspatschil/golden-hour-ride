import type { Course, CourseFile } from '../course/format';

type Osm = NonNullable<CourseFile['osm']>;
/** A course with surveyed ground, ready to build: heights and woodland decoded. */
export interface RealCourse {
  /** the height grid: north-west corner (m), spacing (m) and points across (x) and down (z); need not be square or centred */
  x0: number; z0: number; cell: number; nx: number; nz: number;
  origin?: [number, number]; quarry?: [number, number]; credit: string;
  osm: Osm;
  /** surveyed ground heights, metres, nx · nz row by row */ h: Float32Array;
  /** is this spot mapped as woodland? */ wood(x: number, z: number): boolean;
  /** is this spot mapped as vineyard? */ vine(x: number, z: number): boolean;
}

const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** The surveyed ground and map of a course, or null when the scene invents the ground (the valley). */
export function realCourse({ file: f, heights }: Course): RealCourse | null {
  const t = f.terrain;
  if (!t || !heights) return null;
  const { x0, z0, cell, nx, nz } = t;
  const osm = f.osm || { buildings: [], trees: [], lines: [], woods: '', credit: '' };
  const bit = (b: Uint8Array) => (x: number, z: number) => {
    const ix = Math.round((x - x0) / cell), iz = Math.round((z - z0) / cell);
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return false;
    const i = iz * nx + ix; return ((b[i >> 3]! >> (i & 7)) & 1) === 1;
  };
  return {
    x0, z0, cell, nx, nz, origin: f.origin, quarry: f.features.quarry, credit: f.credit, osm, h: heights,
    wood: bit(bytes(osm.woods)), vine: bit(bytes(osm.vines ?? '')),
  };
}

/** The real ground under a point (clamped to the grid's edge). */
export function demH(real: RealCourse, x: number, z: number): number {
  const { nx, nz, cell, h } = real, c = (v: number, n: number) => Math.min(n - 1 - 1e-6, Math.max(0, v));
  const fx = c((x - real.x0) / cell, nx), fz = c((z - real.z0) / cell, nz), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  return (h[iz * nx + ix]! * (1 - u) + h[iz * nx + ix + 1]! * u) * (1 - v) + (h[(iz + 1) * nx + ix]! * (1 - u) + h[(iz + 1) * nx + ix + 1]! * u) * v;
}
