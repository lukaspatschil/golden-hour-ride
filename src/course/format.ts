import type { CourseEntry } from './registry';

/** course.json, Format 2 (docs/designs/group-riding.md, "Kursdaten"). Local metres, x east, z south. */
export interface CourseFile {
  format: 2; id: string; version: number;
  /** loop length, m */ length: number;
  /** start position, m */ start: number;
  credit: string;
  /** equal-length arrays, one closed loop */
  route: { s: number[]; x: number[]; y: number[]; z: number[]; lat: number[] | null; lon: number[] | null };
  terrain: null | { cell: number; nx: number; nz: number; x0: number; z0: number; min: number; max: number; heights: string };
  features: { quarry?: [number, number] };
  osm: null | { buildings: [number, number, number, number, number, number, number][]; trees: [number, number][];
    lines: [number, number, number, number, 0 | 1][]; woods: string; /** vineyards, same grid as woods */ vines?: string; /** per vineyard cell in bit order: the rows' direction in degrees (0 = +x, 90 = +z), 255 none seen */ rows?: string; /** farm tracks through the vineyards: flat [x, z, x, z, ...] lines */ tracks?: number[][]; credit: string };
  /** the far country round the terrain grid: coarse heights (base64 uint16, min..max) and colours (base64 RGB) */
  far?: { cell: number; nx: number; nz: number; x0: number; z0: number; min: number; max: number; heights: string; colors: string };
  /** British National Grid easting/northing of x = z = 0, for the ride file's positions */ origin?: [number, number];
}

/** A checked course: the file, plus the decoded ground heights in metres (nx · nz, row by row) when it has terrain. */
export interface Course { file: CourseFile; heights: Float32Array | null }

/** Check a course file against its registry entry and decode heights.bin. Throws an Error a person can read. */
export function parseCourse(entry: CourseEntry, json: unknown, bin: ArrayBuffer | null): Course {
  const f = json as CourseFile, bad = (why: string): never => { throw new Error(`Course "${entry.id}" can't be loaded: ${why}.`); };
  if (!f || typeof f !== 'object' || f.format !== 2) bad('course.json is not in format 2');
  if (f.version !== entry.version) bad(`course.json is version ${f.version}, the app expects ${entry.version}`);
  const r = f.route, n = r?.s?.length ?? 0;
  if (n < 3) bad('the route has too few points');
  for (const k of ['x', 'y', 'z', 'lat', 'lon'] as const) if (r[k] !== null && r[k]?.length !== n) bad(`route.${k} has a different length from route.s`);
  for (let i = 1; i < n; i++) if (!(r.s[i]! > r.s[i - 1]!)) bad(`route.s does not rise at point ${i}`);
  for (const k of ['x', 'y', 'z'] as const) { const i = r[k].findIndex(v => !Number.isFinite(v)); if (i >= 0) bad(`route.${k} is not a number at point ${i}`); }
  if (!(f.length > r.s[n - 1]!)) bad('the loop length is shorter than the route');
  const t = f.terrain;
  if (!t) return { file: f, heights: null };
  for (const k of ['nx', 'nz'] as const) if (!Number.isInteger(t[k]) || t[k] <= 0) bad(`terrain.${k} must be a whole number above 0, not ${t[k]}`);
  if (!bin || bin.byteLength !== t.nx * t.nz * 2) bad(`heights.bin should be ${t.nx * t.nz * 2} bytes, not ${bin?.byteLength ?? 0}`);
  const q = new DataView(bin!), h = new Float32Array(t.nx * t.nz);
  for (let i = 0; i < h.length; i++) h[i] = t.min + q.getUint16(i * 2, true) / 65535 * (t.max - t.min);
  return { file: f, heights: h };
}

/** Fetch course.json (and heights.bin next to it) and check them. */
export async function loadCourse(entry: CourseEntry, get: typeof fetch = fetch): Promise<Course> {
  const ok = async (url: string) => { const res = await get(url); if (!res.ok) throw new Error(`Course "${entry.id}" can't be loaded: ${url} answered ${res.status}.`); return res; };
  const v = `?v=${entry.version}`;   // a new course version must not come from the browser's cache
  const json = await (await ok(entry.dataUrl + v)).json() as CourseFile;
  const bin = json?.terrain ? await (await ok(entry.dataUrl.replace(/[^/]*$/, json.terrain.heights) + v)).arrayBuffer() : null;
  return parseCourse(entry, json, bin);
}
