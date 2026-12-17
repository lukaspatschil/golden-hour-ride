import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { parseCourse, type CourseFile } from '../course/format';
import { courseById } from '../course/registry';
import { realCourse } from './real-course';
import { line } from './road';
import { build } from './terrain';
import type { Images } from './util';

vi.hoisted(() => Object.assign(globalThis, { innerHeight: 720, devicePixelRatio: 1 }));

describe('Wienerwald road cuttings', () => {
  it('keeps the terrain under both lanes including the bends at km 10.9 and 29.25', () => {
    const entry = courseById('wienerwald'), dir = 'public/courses/wienerwald/';
    const file = JSON.parse(readFileSync('public/' + entry.dataUrl, 'utf8')) as CourseFile;
    const bin = (name: string) => Uint8Array.from(readFileSync(dir + name)).buffer;
    const real = realCourse(parseCourse(entry, file, bin(file.terrain!.heights), {
      roofs: bin(file.dsm!.roofs!), trees: bin(file.dsm!.trees!), landuse: bin(file.landuse!),
    }));
    const road = line(file), sun = { sunDir: new THREE.Vector3(1, 0.2, 0).normalize(), sunFlat: new THREE.Vector3(1, 0, 0) };
    const { meshH } = build(new THREE.Scene(), road, real, sun, {} as Images, false, null, false, true);
    let minimum = Infinity;
    for (let i = 0; i < road.n; i++) {
      const p = road.P[i]!, right = road.R[i]!;
      for (let offset = -3.5; offset <= 3.5; offset += 1.75) {
        minimum = Math.min(minimum, p.y - meshH(p.x + offset * right.x, p.z + offset * right.z));
      }
    }
    expect(minimum).toBeGreaterThanOrEqual(0.3 - 0.001); // allow a millimetre for Float32 vertex heights
  });
});
