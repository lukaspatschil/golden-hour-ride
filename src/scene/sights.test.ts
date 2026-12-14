import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { innerHeight: 800, devicePixelRatio: 1, document: { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }), width: 0, height: 0 }) } }));
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { build, rect, ruinWall, LOOKOUT, RUIN, TEMPLE, CASTLE, STONE, TIMBER, ROOFED, WHITE } from './sights';

describe('the Wienerwald sights', () => {
  it('boxes an outline along its longest edge', () => {
    const r = rect([0, 0, 10, 10, 8, 12, -2, 2]);       // a 14.1 x 2.8 rectangle at 45°
    expect(r.ang).toBeCloseTo(Math.PI / 4); expect(r.w).toBeCloseTo(Math.hypot(10, 10)); expect(r.d).toBeCloseTo(Math.hypot(2, 2));
    expect(r.x).toBeCloseTo(4); expect(r.z).toBeCloseTo(6);
  });

  it('runs a ruin wall as one strip whose top rises and falls without a step', () => {
    const pos: number[] = [];
    ruinWall([0, 0, 10, 0], 8, () => 0, pos);
    expect(pos.length).toBe((7 * 3 + 2) * 6 * 3);      // 7 steps of 1.43 m, front, back and top each; two end faces
    const tops = new Map<number, Set<number>>();
    for (let i = 0; i < pos.length; i += 3) if (pos[i + 1]! > 0) tops.set(Math.round(pos[i]! * 100), (tops.get(Math.round(pos[i]! * 100)) ?? new Set()).add(pos[i + 1]!));
    expect([...tops.values()].every(t => t.size === 1)).toBe(true);      // one top height at each sample: no notch
    const ys = [...tops.entries()].sort((a, b) => a[0] - b[0]).map(e => [...e[1]][0]!);
    expect(Math.max(...ys)).toBeLessThanOrEqual(8.25); expect(Math.min(...pos.filter((_, i) => i % 3 === 1))).toBe(-1.5);
    expect(ys.slice(1).every((y, i) => Math.abs(y - ys[i]!) < 0.3 * 8)).toBe(true);
  });

  it('closes a ruin ring at the height it started', () => {
    const pos: number[] = [];
    ruinWall([0, 0, 13, 0, 13, 9, 0, 9, 0, 0], 14, () => 0, pos);
    const at = (x: number, z: number) => new Set(Array.from({ length: pos.length / 3 }, (_, i) => i * 3).filter(i => pos[i + 1]! > 0 && Math.hypot(pos[i]! - x, pos[i + 2]! - z) < 0.7).map(i => pos[i + 1]!.toFixed(4)));
    expect(at(0, 0).size).toBe(1);      // the first and last samples share one top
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
