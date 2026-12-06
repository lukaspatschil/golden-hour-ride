import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { exportCourse, sampleRoad, valleyControl, seasonsControl, type LegacyCourse } from './export-legacy-courses';
import { parseCourse, type CourseFile } from '../src/course/format';
import { courseById } from '../src/course/registry';
import { coastControl } from '../src/course/coast';

const committed = (id: string) => JSON.parse(readFileSync(`public/courses/${id}/course.json`, 'utf8')) as CourseFile;
// the legacy Leckhampton road's control points, kept from public/courses/legacy/leckhampton.js before it was deleted
const leckRoad = JSON.parse(readFileSync('tools/fixtures/leckhampton-road.json', 'utf8')) as [number, number, number][];

describe.each([['valley', valleyControl()], ['leckhampton', leckRoad], ['seasons', seasonsControl()], ['coast', coastControl()]] as const)('the committed %s course', (id, ctrl) => {
  const { len, points } = sampleRoad([...ctrl]), f = committed(id);
  it('has the M4 curve length to 0.1 m', () => expect(Math.abs(f.length - len)).toBeLessThan(0.1));
  it('has the M4 road points', () => {
    expect(f.route.x.length).toBe(points.length);
    points.forEach((p, i) => {
      expect(Math.abs(f.route.x[i]! - p.x) + Math.abs(f.route.y[i]! - p.y) + Math.abs(f.route.z[i]! - p.z)).toBeLessThan(2e-4);
    });
  });
});

it('the Four Seasons lane is a 5.2 km loop, nearly flat, that the app can load', () => {
  const f = committed('seasons');
  expect(() => parseCourse(courseById('seasons'), f, null)).not.toThrow();
  expect(f.length).toBeGreaterThan(5000); expect(f.length).toBeLessThan(5400);
  expect(Math.min(...f.route.y)).toBeGreaterThan(30); expect(Math.max(...f.route.y)).toBeLessThan(50);
});

it('the Atlantic Coast is a 4–5 km loop round the headland that the app can load, as a fresh export writes it', () => {
  const f = committed('coast');
  expect(parseCourse(courseById('coast'), f, null).heights).toBeNull();
  expect(f.length).toBeGreaterThan(3500); expect(f.length).toBeLessThan(4800);
  expect(exportCourse('coast', 0, null, coastControl()).json).toEqual(f);
});

describe('exportCourse', () => {
  const dem = new Uint16Array([0, 65535, 32768, 1000]);
  const raw: LegacyCourse = { name: 'test', size: 20, cells: 1, origin: [395640, 218870], quarry: [1, 2], demMin: 40, demMax: 60,
    dem: Buffer.from(dem.buffer).toString('base64'), credit: 'c', road: leckRoad.slice(0, 40) };
  const { json, heights } = exportCourse('leckhampton', 850, raw);

  it('keeps the heights exactly as the legacy dem decoded them', () => {
    const c = parseCourse(courseById('leckhampton'), json, heights!.buffer.slice(heights!.byteOffset, heights!.byteOffset + heights!.byteLength) as ArrayBuffer);
    expect(c.heights).toEqual(Float32Array.from(dem, v => 40 + v / 65535 * 20));
    expect(json.terrain).toEqual({ cell: 20, nx: 2, nz: 2, x0: -10, z0: -10, min: 40, max: 60, heights: 'heights.bin' });
  });
  it('gives positions and features on a real course, none in the valley', () => {
    expect(json.route.lat!.length).toBe(json.route.s.length);
    expect(json.features.quarry).toEqual([1, 2]);
    const v = exportCourse('valley', 0, null);
    expect(v.heights).toBeNull();
    expect(v.json.route.lat).toBeNull();
    expect(v.json.terrain).toBeNull();
  });
});
