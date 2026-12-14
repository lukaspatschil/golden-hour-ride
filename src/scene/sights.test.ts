import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { innerHeight: 800, devicePixelRatio: 1, document: { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }), width: 0, height: 0 }) } }));
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { build, rect, ruinPieces, LOOKOUT, RUIN, TEMPLE, CASTLE, STONE, TIMBER, ROOFED, WHITE } from './sights';

describe('the Wienerwald sights', () => {
  it('boxes an outline along its longest edge', () => {
    const r = rect([0, 0, 10, 10, 8, 12, -2, 2]);       // a 14.1 x 2.8 rectangle at 45°
    expect(r.ang).toBeCloseTo(Math.PI / 4); expect(r.w).toBeCloseTo(Math.hypot(10, 10)); expect(r.d).toBeCloseTo(Math.hypot(2, 2));
    expect(r.x).toBeCloseTo(4); expect(r.z).toBeCloseTo(6);
  });

  it('breaks a ruin into wall pieces of up to 3 m, none higher than the sight', () => {
    const p = ruinPieces([0, 0, 10, 0, 10, 3], 8);
    expect(p).toHaveLength(4 + 1);
    expect(p.every(q => q.h > 0 && q.h <= 8 && q.l <= 3.3)).toBe(true);
  });

  it('builds every kind but the castle, which stays a house', () => {
    const scene = new THREE.Scene(), sq = [0, 0, 6, 0, 6, 6, 0, 6, 0, 0];
    const out = build(scene, [[LOOKOUT, STONE, 15, sq, []], [LOOKOUT, TIMBER, 18, sq, []], [LOOKOUT, ROOFED, 8, sq, []], [RUIN, STONE, 9, sq, []], [TEMPLE, WHITE, 11, sq, []], [CASTLE, WHITE, 15, sq, [1]]], () => 100);
    expect(out.sights).toBe(5); expect(out.draws).toBeLessThan(10);      // instanced: a draw per shape and material, not per stone
    const box = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4();
    scene.traverse(o => { if (o instanceof THREE.InstancedMesh) { o.geometry.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); box.union(b.copy(o.geometry.boundingBox!).applyMatrix4(m)); } } });
    expect(box.max.y).toBeLessThan(100 + 19); expect(box.min.y).toBeGreaterThanOrEqual(100 - 1.5);
    expect(box.min.x).toBeGreaterThan(-1); expect(box.max.x).toBeLessThan(7);      // the roofs' eaves stay within half a metre of the outline
  });

  it('stand in the Wienerwald only', () => {
    const has = readdirSync('public/courses').filter(c => (JSON.parse(readFileSync(`public/courses/${c}/course.json`, 'utf8')) as { landmarks?: { sights?: unknown } }).landmarks?.sights);
    expect(has).toEqual(['wienerwald']);
  });
});
