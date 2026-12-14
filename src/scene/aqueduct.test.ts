import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { innerHeight: 800, devicePixelRatio: 1, document: { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }), width: 0, height: 0 }) } }));
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { build, elevation, SPAN } from './aqueduct';

const AQ: [number, number, number, number, number, number, number, number[]] = [100, 200, 100, 390, 252, 220, 6, [21, 44, 67, 90, 113, 136, 159]];

describe('the Aquädukt Mödling', () => {
  it('cuts seven round-headed arches out of the wall, each SPAN wide, crowns 4 m under the deck', () => {
    const pts = elevation(AQ, 190).getPoints(10);
    const ys = pts.map(p => p.y);
    expect(Math.max(...ys)).toBe(252); expect(Math.min(...ys)).toBe(220);
    for (const c of AQ[7]) {
      const crown = pts.filter(p => Math.abs(p.x - c) < 0.01).map(p => p.y);
      expect(Math.min(...crown.filter(y => y > 220))).toBeCloseTo(248);                // the arch's crown
      expect(pts.some(p => Math.abs(p.x - (c - SPAN / 2)) < 0.01 && p.y === 220)).toBe(true);     // its foot, buried
    }
  });

  it('runs along its axis from end to end', () => {
    const scene = new THREE.Scene();
    expect(build(scene, AQ)).toEqual({ length: 190, arches: 7 });
    const g = scene.children[0]!; g.updateMatrixWorld();
    const end = new THREE.Vector3(190, 0, 0).applyMatrix4(g.matrixWorld);
    expect(end.x).toBeCloseTo(100); expect(end.z).toBeCloseTo(390);
  });

  it('stands in the Wienerwald only', () => {
    const has = readdirSync('public/courses').filter(c => (JSON.parse(readFileSync(`public/courses/${c}/course.json`, 'utf8')) as { landmarks?: { aqueduct?: unknown } }).landmarks?.aqueduct);
    expect(has).toEqual(['wienerwald']);
  });
});
