import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import type { CourseFile } from '../course/format';

describe('ground.png (Phase 3)', () => {
  it('is the Wienerwald\'s only, one texel per 10 m over its terrain grid, under 400 KB', () => {
    const has = readdirSync('public/courses').filter(c => (JSON.parse(readFileSync(`public/courses/${c}/course.json`, 'utf8')) as CourseFile).ground);
    expect(has).toEqual(['wienerwald']);
    const f = JSON.parse(readFileSync('public/courses/wienerwald/course.json', 'utf8')) as CourseFile, png = readFileSync(`public/courses/wienerwald/${f.ground}`);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20), t = f.terrain!;      // the IHDR chunk
    expect([w, h]).toEqual([(t.nx - 1) * t.cell / 10 + 1, (t.nz - 1) * t.cell / 10 + 1]);
    expect(png[25]).toBe(6);      // colour type RGBA: the alpha is the weight
    expect(png.length).toBeLessThan(400 * 1024);
  });
});
