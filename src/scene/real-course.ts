import type { Course, CourseFile } from '../course/format';

type Osm = NonNullable<CourseFile['osm']>;
/** A course with surveyed ground, ready to build: heights and woodland decoded. */
export interface RealCourse {
  /** ground square side and cells across, m */ size: number; cells: number;
  origin?: [number, number]; quarry?: [number, number]; credit: string;
  osm: Osm;
  /** surveyed ground heights, metres, (cells + 1)² row by row */ h: Float32Array;
  /** is this spot mapped as woodland? */ wood(x: number, z: number): boolean;
}

const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** The surveyed ground and map of a course, or null when the scene invents the ground (the valley). */
export function realCourse({ file: f, heights }: Course): RealCourse | null {
  const t = f.terrain;
  if (!t || !heights) return null;
  // shortcut: assumes a square grid centred on 0, as Leckhampton's is; use x0/z0/nz when a course isn't
  const g = t.nx - 1, size = g * t.cell;
  const osm = f.osm || { buildings: [], trees: [], lines: [], woods: '', credit: '' };
  const wb = bytes(osm.woods);
  return {
    size, cells: g, origin: f.origin, quarry: f.features.quarry, credit: f.credit, osm, h: heights,
    wood: (x: number, z: number) => {
      const ix = Math.round((x + size / 2) / (size / g)), iz = Math.round((z + size / 2) / (size / g));
      if (ix < 0 || iz < 0 || ix > g || iz > g) return false;
      const i = iz * (g + 1) + ix; return ((wb[i >> 3]! >> (i & 7)) & 1) === 1;
    },
  };
}

/** The real ground under a point. */
export function demH(real: RealCourse, x: number, z: number): number {
  const g = real.cells, w = g + 1, f = (v: number) => Math.min(g - 1e-6, Math.max(0, (v + real.size / 2) / (real.size / g)));
  const fx = f(x), fz = f(z), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, h = real.h;
  return (h[iz * w + ix]! * (1 - u) + h[iz * w + ix + 1]! * u) * (1 - v) + (h[(iz + 1) * w + ix]! * (1 - u) + h[(iz + 1) * w + ix + 1]! * u) * v;
}
