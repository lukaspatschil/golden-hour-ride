import type { Course, CourseFile, DsmTrees, Roofs } from '../course/format';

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
  /** per grid cell: the vine rows' direction in degrees (0–179), NO_ROWS in a vineyard without visible rows, NOT_VINE elsewhere */ rows: Uint8Array;
  /** per grid cell: the ground between the rows in the photo, 0 grass, 1 straw, 2 earth */ alleys: Uint8Array;
  /** from BEV's surface model (Wienerwald): roofs per osm.buildings entry, real trees near the road */ roofs: Roofs | null; trees: DsmTrees | null;
  /** churches, shrines and crosses (Wienerwald), or null */ landmarks: NonNullable<CourseFile['landmarks']> | null;
  /** landuse.bin (Wienerwald), one byte per grid cell, or null */ landuse: Uint8Array<ArrayBuffer> | null;
  /** ground.png (Wienerwald), decoded, or null */ ground: ImageBitmap | null;
  /** the landuse byte at the nearest grid point (0 off the grid or without landuse.bin) */ use(x: number, z: number): number;
}

export const NO_ROWS = 255, NOT_VINE = 254;
const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** The surveyed ground and map of a course, or null when the scene invents the ground (the valley). */
export function realCourse({ file: f, heights, roofs = null, trees = null, landuse = null, ground = null }: Course): RealCourse | null {
  const t = f.terrain;
  if (!t || !heights) return null;
  const { x0, z0, cell, nx, nz } = t;
  const osm = f.osm || { buildings: [], trees: [], lines: [], woods: '', credit: '' };
  const bit = (b: Uint8Array) => (x: number, z: number) => {
    const ix = Math.round((x - x0) / cell), iz = Math.round((z - z0) / cell);
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return false;
    const i = iz * nx + ix; return ((b[i >> 3]! >> (i & 7)) & 1) === 1;
  };
  const vines = bytes(osm.vines ?? ''), dirs = bytes(osm.rows ?? ''), rows = new Uint8Array(nx * nz).fill(NOT_VINE);
  const alleys = new Uint8Array(nx * nz);
  for (let i = 0, k = 0; i < nx * nz; i++) if ((vines[i >> 3]! >> (i & 7)) & 1) {
    const d = dirs[k++] ?? NO_ROWS;          // degrees in steps of 4, the alleys' ground in the low two bits
    rows[i] = d < 180 ? d & 0xfc : d; alleys[i] = d < 180 ? d & 3 : 0;
  }
  return {
    x0, z0, cell, nx, nz, origin: f.origin, quarry: f.features.quarry, credit: f.credit, osm, h: heights,
    wood: bit(bytes(osm.woods)), vine: bit(vines), rows, alleys, roofs, trees, landuse, ground, landmarks: f.landmarks ?? null,
    use: (x, z) => {
      const ix = Math.round((x - x0) / cell), iz = Math.round((z - z0) / cell);
      return !landuse || ix < 0 || iz < 0 || ix >= nx || iz >= nz ? 0 : landuse[iz * nx + ix]!;
    },
  };
}

/** The real ground under a point (clamped to the grid's edge). */
export function demH(real: RealCourse, x: number, z: number): number {
  const { nx, nz, cell, h } = real, c = (v: number, n: number) => Math.min(n - 1 - 1e-6, Math.max(0, v));
  const fx = c((x - real.x0) / cell, nx), fz = c((z - real.z0) / cell, nz), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  return (h[iz * nx + ix]! * (1 - u) + h[iz * nx + ix + 1]! * u) * (1 - v) + (h[(iz + 1) * nx + ix]! * (1 - u) + h[(iz + 1) * nx + ix + 1]! * u) * v;
}
