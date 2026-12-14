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
  /** sidecars from BEV's surface model (Wienerwald, tools/dsm.py), fetched with heights.bin: roofs per osm.buildings entry,
   *  real trees within w m of the road */
  dsm?: { roofs?: string; trees?: string; w?: number };
  /** sidecar (Wienerwald, tools/landuse.py): one byte per terrain grid point, the landuse class (LANDUSE) in bits 0-2,
   *  a wood mapped needleleaved in bit 3, broadleaved in bit 4, a field's tone (0 crop, 1 straw, 2 earth) in bits 5-6 */
  landuse?: string;
  /** sidecar (Wienerwald, tools/ground.py): a PNG, one texel per 10 m over the terrain grid: the orthophoto's ground colour
   *  near the road (rgb) and how much of it the ground takes (alpha) */
  ground?: string;
  /** Wienerwald (tools/landmarks.py): churches as [wing indices into osm.buildings, tower x, z, side, ang, body top, spire top]
   *  (heights over the ground, side 0: no tower), wayside shrines and crosses as [x, z, ang facing the road, 0 shrine | 1 cross] */
  landmarks?: { churches: [number[], number, number, number, number, number, number][]; shrines: [number, number, number, number][];
    /** the Aquädukt Mödling: [x0, z0, x1, z1 (its axis, end to end), deck, buried foot (absolute), pier width, arch centres (m along the axis)] */
    aqueduct?: [number, number, number, number, number, number, number, number[]];
    /** sights.ts: [kind (0 lookout, 1 ruin, 2 temple, 3 castle), style, height, outline [x, z, ...] as mapped, wing indices inside] */
    sights?: [number, number, number, number[], number[]][] };
}

/** landuse.bin's classes, bits 0-2 */
export const LANDUSE = { none: 0, meadow: 1, farmland: 2, orchard: 3, allotments: 4, residential: 5 } as const;
export const NEEDLE = 8, BROAD = 16;

/** Per osm.buildings entry, from the DSM: kind 0 none (keep the guess), 1 flat, 2 pitched; absolute eaves and ridge, m;
 *  colour from the orthophoto (tools/roof_colour.py), 0 unknown, else a ROOF_CLASS index. */
export interface Roofs { kind: Uint8Array; eaves: Float32Array; ridge: Float32Array; colour: Uint8Array }
/** Real trees from the DSM: x, z (m, course frame), height and crown radius (m), one per index. */
export interface DsmTrees { x: Float32Array; z: Float32Array; h: Float32Array; r: Float32Array; w: number }

/** A checked course: the file, plus the decoded ground heights in metres (nx · nz, row by row) when it has terrain. */
export interface Course { file: CourseFile; heights: Float32Array | null; roofs?: Roofs | null; trees?: DsmTrees | null; landuse?: Uint8Array<ArrayBuffer> | null; ground?: ImageBitmap | null }
export type Sidecars = { roofs?: ArrayBuffer | null; trees?: ArrayBuffer | null; landuse?: ArrayBuffer | null };

/** Check a course file against its registry entry and decode heights.bin. Throws an Error a person can read. */
export function parseCourse(entry: CourseEntry, json: unknown, bin: ArrayBuffer | null, side: Sidecars = {}): Course {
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
  return { file: f, heights: h, roofs: f.dsm?.roofs ? roofsOf(side.roofs, f.osm?.buildings.length ?? 0, bad) : null,
    trees: f.dsm?.trees ? treesOf(side.trees, t, f.dsm.w ?? 0, bad) : null,
    landuse: f.landuse ? landuseOf(side.landuse, t.nx * t.nz, bad) : null };
}

function landuseOf(b: ArrayBuffer | null | undefined, n: number, bad: (why: string) => never): Uint8Array<ArrayBuffer> {
  if (!b || b.byteLength !== n) bad(`landuse.bin should be ${n} bytes, one per grid point, not ${b?.byteLength ?? 0}`);
  return new Uint8Array(b!);
}

/** roofs.bin: float32 lo, hi, uint32 count, then per building uint16 eaves, uint16 ridge (lo..hi), uint8 kind (bits 0-1) and colour (bits 2-4). */
function roofsOf(b: ArrayBuffer | null | undefined, n: number, bad: (why: string) => never): Roofs {
  if (!b || b.byteLength < 12) bad('roofs.bin is missing');
  const q = new DataView(b!), lo = q.getFloat32(0, true), hi = q.getFloat32(4, true), count = q.getUint32(8, true);
  if (count !== n || b!.byteLength !== 12 + 5 * n) bad(`roofs.bin should hold ${n} buildings in ${12 + 5 * n} bytes, not ${count} in ${b!.byteLength}`);
  const r: Roofs = { kind: new Uint8Array(n), eaves: new Float32Array(n), ridge: new Float32Array(n), colour: new Uint8Array(n) };
  for (let i = 0, o = 12; i < n; i++, o += 5) {
    r.eaves[i] = lo + q.getUint16(o, true) / 65535 * (hi - lo); r.ridge[i] = lo + q.getUint16(o + 2, true) / 65535 * (hi - lo); r.kind[i] = q.getUint8(o + 4) & 3; const c = q.getUint8(o + 4) >> 2; r.colour[i] = c <= 4 ? c : 0;      // an unknown class keeps the guess
  }
  return r;
}

/** trees.bin: uint32 count, then per tree uint16 x, z (0.2 m from the terrain's x0, z0), uint8 height, radius (0.2 m). */
function treesOf(b: ArrayBuffer | null | undefined, t: { x0: number; z0: number }, w: number, bad: (why: string) => never): DsmTrees {
  if (!b || b.byteLength < 4) bad('trees.bin is missing');
  const q = new DataView(b!), n = q.getUint32(0, true);
  if (b!.byteLength !== 4 + 6 * n) bad(`trees.bin should be ${4 + 6 * n} bytes for ${n} trees, not ${b!.byteLength}`);
  const r: DsmTrees = { x: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n), r: new Float32Array(n), w };
  for (let i = 0, o = 4; i < n; i++, o += 6) {
    r.x[i] = t.x0 + q.getUint16(o, true) * 0.2; r.z[i] = t.z0 + q.getUint16(o + 2, true) * 0.2; r.h[i] = q.getUint8(o + 4) * 0.2; r.r[i] = q.getUint8(o + 5) * 0.2;
  }
  return r;
}

/** Fetch course.json (and heights.bin next to it) and check them. */
export async function loadCourse(entry: CourseEntry, get: typeof fetch = fetch): Promise<Course> {
  const ok = async (url: string) => { const res = await get(url); if (!res.ok) throw new Error(`Course "${entry.id}" can't be loaded: ${url} answered ${res.status}.`); return res; };
  const v = `?v=${entry.version}`;   // a new course version must not come from the browser's cache
  const json = await (await ok(entry.dataUrl + v)).json() as CourseFile;
  const near = (name: string | undefined) => name ? ok(entry.dataUrl.replace(/[^/]*$/, name) + v).then(r => r.arrayBuffer()) : Promise.resolve(null);
  const png = (name: string | undefined) => near(name).then(b => b && createImageBitmap(new Blob([b]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));      // decoded off the main thread, before the first frame
  const [bin, roofs, trees, landuse, ground] = await Promise.all([json?.terrain ? near(json.terrain.heights) : null, near(json?.dsm?.roofs), near(json?.dsm?.trees), near(json?.landuse), png(json?.ground)]);   // the sidecars come alongside heights.bin
  const t0 = performance.now(), course = { ...parseCourse(entry, json, bin, { roofs, trees, landuse }), ground };
  if (json?.dsm) console.log(`TIMING P1 decode ${Math.round(performance.now() - t0)} ms: roofs ${roofs?.byteLength ?? 0} B, trees ${trees?.byteLength ?? 0} B`);
  return course;
}
