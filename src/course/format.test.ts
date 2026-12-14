import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { loadCourse, parseCourse, type CourseFile } from './format';
import { courseById } from './registry';

const valley = courseById('valley'), leck = courseById('leckhampton');
const file = (): CourseFile => ({ format: 2, id: 'valley', version: 1, length: 6, start: 0, credit: '',
  route: { s: [0, 2, 4], x: [0, 1, 2], y: [0, 0, 0], z: [0, 1, 0], lat: null, lon: null }, terrain: null, features: {}, osm: null });
const fromDisk = (path: string) => { const b = readFileSync(path); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
// a fetch that serves public/
const fetched: string[] = [];
const serve = (async (url: string) => {
  fetched.push(url);
  try { const b = fromDisk('public/' + url.replace(/\?.*/, '')); return { ok: true, status: 200, json: async () => JSON.parse(new TextDecoder().decode(b)), arrayBuffer: async () => b }; }
  catch { return { ok: false, status: 404 }; }
}) as unknown as typeof fetch;

describe('parseCourse', () => {
  it('accepts a good file', () => expect(parseCourse(valley, file(), null).heights).toBeNull());
  it.each([
    ['not format 2', (f: CourseFile) => { (f as { format: number }).format = 1; }, /format 2/],
    ['another version', (f: CourseFile) => { f.version = 2; }, /version 2, the app expects 1/],
    ['too few points', (f: CourseFile) => { f.route.s = [0]; }, /too few/],
    ['uneven arrays', (f: CourseFile) => { f.route.z = [0]; }, /route.z/],
    ['s not rising', (f: CourseFile) => { f.route.s = [0, 2, 2]; }, /does not rise at point 2/],
    ['a bad position', (f: CourseFile) => { f.route.y[1] = NaN; }, /route.y is not a number at point 1/],
    ['a bad grid', (f: CourseFile) => { f.terrain = { cell: 10, nx: 2.5, nz: 2, x0: 0, z0: 0, min: 0, max: 1, heights: 'heights.bin' }; }, /terrain.nx must be a whole number above 0, not 2.5/],
    ['an empty grid', (f: CourseFile) => { f.terrain = { cell: 10, nx: 2, nz: 0, x0: 0, z0: 0, min: 0, max: 1, heights: 'heights.bin' }; }, /terrain.nz must be/],
    ['short loop', (f: CourseFile) => { f.length = 4; }, /shorter/],
    ['wrong heights size', (f: CourseFile) => { f.terrain = { cell: 10, nx: 2, nz: 2, x0: 0, z0: 0, min: 0, max: 1, heights: 'heights.bin' }; }, /8 bytes, not 0/],
  ])('rejects %s', (_, change, msg) => {
    const f = file(); change(f);
    expect(() => parseCourse(valley, f, null)).toThrow(msg);
  });
  it('rejects something that is not a course', () => expect(() => parseCourse(valley, null, null)).toThrow(/Course "valley" can't be loaded/));
  it('decodes the surface-model sidecars, and refuses ones of the wrong size', () => {
    const f = file(); f.terrain = { cell: 10, nx: 2, nz: 2, x0: -50, z0: -40, min: 100, max: 200, heights: 'heights.bin' };
    f.osm = { buildings: [[0, 0, 10, 8, 0, 5.6, 1], [5, 5, 10, 8, 0, 5.6, 1]], trees: [], lines: [], woods: '', credit: '' };
    f.dsm = { roofs: 'roofs.bin', trees: 'trees.bin', w: 80 };
    const roofs = new DataView(new ArrayBuffer(12 + 10));
    roofs.setFloat32(0, 100, true); roofs.setFloat32(4, 300, true); roofs.setUint32(8, 2, true);
    roofs.setUint16(12, 65535, true); roofs.setUint16(14, 0, true); roofs.setUint8(16, 2 | 3 << 2); roofs.setUint8(21, 1 | 7 << 2);
    const trees = new DataView(new ArrayBuffer(4 + 6));
    trees.setUint32(0, 1, true); trees.setUint16(4, 250, true); trees.setUint16(6, 100, true); trees.setUint8(8, 75); trees.setUint8(9, 22);
    const c = parseCourse(valley, f, new ArrayBuffer(8), { roofs: roofs.buffer, trees: trees.buffer });
    expect([c.roofs!.kind[0], c.roofs!.eaves[0], c.roofs!.ridge[0], c.roofs!.kind[1]]).toEqual([2, 300, 100, 1]);
    expect([c.roofs!.colour[0], c.roofs!.colour[1]]).toEqual([3, 0]);      // colour in bits 2-4; an unknown class keeps the guess
    expect([c.trees!.x[0], c.trees!.z[0], c.trees!.h[0], c.trees!.r[0], c.trees!.w]).toEqual([0, -20, 15, expect.closeTo(4.4, 5), 80]);
    expect(() => parseCourse(valley, f, new ArrayBuffer(8), { roofs: roofs.buffer.slice(0, 17), trees: trees.buffer })).toThrow(/roofs.bin should hold 2 buildings/);
    expect(() => parseCourse(valley, f, new ArrayBuffer(8), { roofs: roofs.buffer, trees: null })).toThrow(/trees.bin is missing/);
    expect(() => parseCourse(valley, f, new ArrayBuffer(8), { roofs: roofs.buffer, trees: trees.buffer.slice(0, 9) })).toThrow(/trees.bin should be 10 bytes for 1 trees/);
    const one = new DataView(roofs.buffer.slice(0)); one.setUint32(8, 1, true);           // the right size, the wrong count
    expect(() => parseCourse(valley, f, new ArrayBuffer(8), { roofs: one.buffer, trees: trees.buffer })).toThrow(/roofs.bin should hold 2 buildings/);
    expect(parseCourse(valley, { ...f, dsm: undefined }, new ArrayBuffer(8)).roofs).toBeNull();      // a course without them is as before
    const g = { ...f, landuse: 'landuse.bin' };
    expect([...parseCourse(valley, g, new ArrayBuffer(8), { roofs: roofs.buffer, trees: trees.buffer, landuse: Uint8Array.from([5, 2 | 64, 8, 0]).buffer }).landuse!]).toEqual([5, 66, 8, 0]);
    expect(() => parseCourse(valley, g, new ArrayBuffer(8), { roofs: roofs.buffer, trees: trees.buffer, landuse: new ArrayBuffer(3) })).toThrow(/landuse.bin should be 4 bytes/);
  });
});

describe('loadCourse', () => {
  it('loads the valley without ground heights', async () => {
    const c = await loadCourse(valley, serve);
    expect(c.heights).toBeNull();
    expect(c.file.start).toBe(0);
  });
  it('loads Leckhampton with its heights', async () => {
    const c = await loadCourse(leck, serve), t = c.file.terrain!;
    expect(c.heights!.length).toBe(t.nx * t.nz);
    expect(c.heights!.every(h => h >= t.min - 1e-3 && h <= t.max + 1e-3)).toBe(true);
    expect(c.file.start).toBe(850);
    expect(fetched.slice(-2)).toEqual(['courses/leckhampton/course.json?v=1', 'courses/leckhampton/heights.bin?v=1']);
  });
  it('says which file is missing', async () => {
    await expect(loadCourse({ ...valley, dataUrl: 'courses/none/course.json' }, serve)).rejects.toThrow(/courses\/none\/course.json\?v=1 answered 404/);
  });
});
