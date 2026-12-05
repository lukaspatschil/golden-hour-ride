import { report } from '../diag/ring';

type Building = [x: number, z: number, w: number, d: number, ang: number, h: number, roof: number];
type Line = [x1: number, z1: number, x2: number, z2: number, kind: 0 | 1];
interface Osm { buildings: Building[]; trees: [number, number][]; lines: Line[]; woods: string; credit: string }
/** A real course as public/courses/legacy/<id>.js hands it over (window.RIDE_COURSES), until M5 brings course.json. */
interface RawCourse {
  name: string; size: number; cells: number; origin?: [number, number]; quarry?: [number, number];
  demMin: number; demMax: number; dem: string; credit: string; road: [number, number, number][]; osm?: Osm;
}
/** A real course, ready to build: survey heights and woodland decoded. */
export interface RealCourse extends RawCourse {
  osm: Osm;
  /** surveyed ground heights, metres, (cells + 1)² row by row */ h: Float32Array;
  /** is this spot mapped as woodland? */ wood(x: number, z: number): boolean;
}

declare global { interface Window { RIDE_COURSES?: Record<string, RawCourse> } }

const addScript = (src: string) => new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('missing ' + src)); document.head.append(s);
});
const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** Load a real course's survey data and map. */
export async function loadLegacyCourse(id: string): Promise<RealCourse> {
  const DATA = 3;          // bump when the course files change, so browsers don't reuse an old copy
  await addScript(`courses/legacy/${id}.js?v=${DATA}`);
  await addScript(`courses/legacy/${id}_osm.js?v=${DATA}`).catch(err => report('course', err));   // buildings, woods and hedges are optional
  const raw = window.RIDE_COURSES![id]!;
  const osm = raw.osm || { buildings: [], trees: [], lines: [], woods: '', credit: '' };
  const wb = bytes(osm.woods), g = raw.cells;
  const q = new Uint16Array(bytes(raw.dem).buffer);
  const real: RealCourse = Object.assign(raw, {
    osm,
    h: Float32Array.from(q, v => raw.demMin + v / 65535 * (raw.demMax - raw.demMin)),
    wood: (x: number, z: number) => {
      const ix = Math.round((x + raw.size / 2) / (raw.size / g)), iz = Math.round((z + raw.size / 2) / (raw.size / g));
      if (ix < 0 || iz < 0 || ix > g || iz > g) return false;
      const i = iz * (g + 1) + ix; return ((wb[i >> 3]! >> (i & 7)) & 1) === 1;
    },
  });
  return real;
}

/** The real ground under a point. */
export function demH(real: RealCourse, x: number, z: number): number {
  const g = real.cells, w = g + 1, f = (v: number) => Math.min(g - 1e-6, Math.max(0, (v + real.size / 2) / (real.size / g)));
  const fx = f(x), fz = f(z), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, h = real.h;
  return (h[iz * w + ix]! * (1 - u) + h[iz * w + ix + 1]! * u) * (1 - v) + (h[(iz + 1) * w + ix]! * (1 - u) + h[(iz + 1) * w + ix + 1]! * u) * v;
}
