// One-off: turn the legacy course scripts (public/courses/legacy/*.js) into Format 2 (course.json + heights.bin).
// Run with: npx vite-node tools/export-legacy-courses.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { bngToLatLon } from '../src/course/route';
import type { CourseFile } from '../src/course/format';
import { coastControl } from '../src/course/coast';

type Osm = NonNullable<CourseFile['osm']>;
/** A course as public/courses/legacy/<id>.js handed it over (window.RIDE_COURSES). */
export interface LegacyCourse {
  name: string; size: number; cells: number; origin?: [number, number]; quarry?: [number, number];
  demMin: number; demMax: number; dem: string; credit: string; road: [number, number, number][]; osm?: Osm;
}

/** The invented valley's control points, as the browser made them up to M4. */
export function valleyControl(): [number, number, number][] {
  const ctrl: [number, number, number][] = [];
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2;
    const r = 430 + 110 * Math.sin(a * 3 + 0.6) + 60 * Math.sin(a * 5 + 2.1);
    ctrl.push([Math.cos(a) * r, 40 + 16 * Math.sin(a * 2 + 1) + 4 * Math.sin(a * 5), Math.sin(a) * r]);
  }
  return ctrl;
}

/** The Four Seasons lane (upstream 4ca39d8 index.html L715–717, MIT): a quiet lane wandering round parkland, nearly flat. */
export function seasonsControl(): [number, number, number][] {
  const ctrl: [number, number, number][] = [];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2, r = 770 + 95 * Math.sin(a * 2 + 0.4) + 60 * Math.sin(a * 5 + 1.7) + 28 * Math.sin(a * 9 + 0.3);
    ctrl.push([Math.cos(a) * r, 40 + 6 * Math.sin(a * 2 + 1) + 3 * Math.sin(a * 5), Math.sin(a) * r]);
  }
  return ctrl;
}

/** The road exactly as the browser sampled it up to M4: a closed centripetal Catmull-Rom curve, N points every ~1.5 m. */
export function sampleRoad(ctrl: [number, number, number][]): { len: number; points: THREE.Vector3[] } {
  const curve = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(...p)), true, 'centripetal');
  curve.arcLengthDivisions = Math.max(4000, ctrl.length * 12);
  const len = curve.getLength(), N = Math.floor(len / 1.5);
  return { len, points: curve.getSpacedPoints(N).slice(0, N) };
}

const r = (v: number, d: number) => Math.round(v * d) / d;

/** Format 2 for one course; heights is the heights.bin content, or null for a course without surveyed ground. */
export function exportCourse(id: string, start: number, legacy: LegacyCourse | null, ctrl = valleyControl()): { json: CourseFile; heights: Uint8Array | null } {
  const { len, points } = sampleRoad(legacy ? legacy.road : ctrl);
  const origin = legacy?.origin;
  const ll = origin ? points.map(p => bngToLatLon(origin[0] + p.x, origin[1] - p.z)) : null;
  const json: CourseFile = {
    format: 2, id, version: 1, length: len, start, credit: legacy?.credit ?? '',
    route: {
      s: points.map((_, i) => r(i * len / points.length, 1e3)),
      x: points.map(p => r(p.x, 1e4)), y: points.map(p => r(p.y, 1e4)), z: points.map(p => r(p.z, 1e4)),
      lat: ll && ll.map(v => r(v[0], 1e7)), lon: ll && ll.map(v => r(v[1], 1e7)),
    },
    terrain: legacy ? { cell: legacy.size / legacy.cells, nx: legacy.cells + 1, nz: legacy.cells + 1, x0: -legacy.size / 2, z0: -legacy.size / 2,
      min: legacy.demMin, max: legacy.demMax, heights: 'heights.bin' } : null,
    features: legacy?.quarry ? { quarry: legacy.quarry } : {},
    osm: legacy?.osm ?? null,
    ...(origin ? { origin } : {}),
  };
  return { json, heights: legacy ? Buffer.from(legacy.dem, 'base64') : null };
}

/** Run the legacy scripts against a stand-in window and return what they set. */
export function readLegacy(...files: string[]): Record<string, LegacyCourse> {
  const win: { RIDE_COURSES?: Record<string, LegacyCourse> } = {};
  for (const f of files) new Function('window', readFileSync(f, 'utf8'))(win);
  return win.RIDE_COURSES!;
}

// npx vite-node tools/export-legacy-courses.ts seasons|coast: only that invented course, which needs no legacy file
const INVENTED: Record<string, () => [number, number, number][]> = { seasons: seasonsControl, coast: coastControl };
const only = process.argv[2];
if (process.argv[1]?.endsWith('vite-node') && only && INVENTED[only]) {
  mkdirSync(`public/courses/${only}`, { recursive: true });
  writeFileSync(`public/courses/${only}/course.json`, JSON.stringify(exportCourse(only, 0, null, INVENTED[only]()).json));
} else if (process.argv[1]?.endsWith('vite-node')) {          // run directly, not imported by the test
  const legacy = readLegacy('public/courses/legacy/leckhampton.js', 'public/courses/legacy/leckhampton_osm.js');
  for (const [id, start, raw] of [['valley', 0, null], ['leckhampton', 850, legacy['leckhampton']!]] as const) {
    const { json, heights } = exportCourse(id, start, raw);
    mkdirSync(`public/courses/${id}`, { recursive: true });
    writeFileSync(`public/courses/${id}/course.json`, JSON.stringify(json));
    if (heights) writeFileSync(`public/courses/${id}/heights.bin`, heights);
  }
}
