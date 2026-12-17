import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { innerHeight: 800, devicePixelRatio: 1, document: { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }), width: 0, height: 0 }) } }));
import * as THREE from 'three';
import { build } from './churches';
import { gableSlope, naveBoxes } from './buildings';
import type { RealCourse } from './real-course';

describe('church towers, shrines and crosses', () => {
  it('stands a tower on the ground at its place: shaft, belfry and spire up to the measured top', () => {
    const scene = new THREE.Scene();
    const real = { landmarks: { churches: [[[3], 10, 20, 5, 0.3, 12, 18], [[4], 0, 0, 0, 0, 0, 0]], shrines: [[1, 2, 0, 0], [3, 4, 1, 1]] } } as unknown as RealCourse;
    expect(build(scene, real, () => 100, new Set([3, 4]))).toEqual({ towers: 1, shrines: 2 });
    expect(build(new THREE.Scene(), real, () => 100, new Set([4]))).toEqual({ towers: 0, shrines: 2 });      // its nave isn't drawn: no tower
    const [shaft, belfry, spire] = scene.children as THREE.InstancedMesh[];
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    shaft!.getMatrixAt(0, m); m.decompose(p, q, s); expect([p.x, p.y, p.z]).toEqual([10, 99.5, 20]); expect(s.x).toBeCloseTo(5);
    belfry!.getMatrixAt(0, m); m.decompose(p, q, s); expect(p.y + s.y).toBeCloseTo(112);
    spire!.getMatrixAt(0, m); m.decompose(p, q, s); expect(p.y + s.y).toBeCloseTo(118);
  });
  it('keeps the grey base course below the lime-washed nave', () => {
    const [[pb, ph], [nb, nh]] = naveBoxes(100, 112);
    expect(pb + ph).toBeLessThan(nb + nh); expect(pb + ph).toBeGreaterThan(nb); expect(nb + nh).toBe(112);
  });
});

describe('gable roofs', () => {
  it.each([[10, 4, 0.4], [4, 1.6, 0.3], [12, 9, 0.4]])('meets the wall and keeps the ridge on a %i m span', (depth, rise, overhang) => {
    const { width, height, drop } = gableSlope(depth, rise, overhang);
    expect(width / 2 - depth / 2).toBeCloseTo(overhang);
    expect(height - drop).toBeCloseTo(rise);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const alongSlope = (overhang + t * depth / 2) / (width / 2);
      expect(height * alongSlope - drop).toBeCloseTo(t * rise);
    }
  });
});
