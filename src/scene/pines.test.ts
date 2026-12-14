import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { innerHeight: 800, devicePixelRatio: 1 }));      // util reads them on load
import * as THREE from 'three';
import { realTrees } from './pines';
import { rnd } from './util';
import type { Road } from './road';

describe('the real trees (Wienerwald, from the surface model)', () => {
  // two real crowns by a road along z = 0; W = 80
  const T = { x: new Float32Array([10, 200]), z: new Float32Array([30, 30]), h: new Float32Array([15, 22]), r: new Float32Array([5, 4]), w: 80 };
  const road = { nearRoad: (_x: number, z: number) => Math.abs(z) < 64 ? { d: Math.abs(z), y: 0, i: 0, side: z } : null } as unknown as Road;
  const spots: [number, number, number][] = [[1, 0, 1], [12, 0, 32], [100, 0, 20], [100, 0, 300], [202, 0, 31], [150, 0, 40]];
  // spots 0-1 mapped trees, 2-3 gardens, 4-5 scatter
  const spotD = [0, 0, 0, 0, 30, 40];
  it('replaces what stands in a real crown and the gardens inside W - 20, and leaves the shared sequence alone', () => {
    const before = rnd(), scene = new THREE.Scene();
    const hidden = realTrees(scene, T, spots, spotD, 2, 4, road, () => 0, new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    expect([...hidden]).toEqual([0, 1, 1, 0, 1, 0]);       // in a crown; a garden 20 m from the road; far gardens and other scatter stay
    expect(hidden.length).toBe(spots.length);              // nothing removed: the game draws every spot, the replaced ones at zero scale
    expect(rnd()).toBe(((before * 4294967296 * 1664525 + 1013904223) >>> 0) / 4294967296);
    const crowns = scene.children.find(m => (m as THREE.InstancedMesh).count === 3) as THREE.InstancedMesh;     // the 22 m tree gets a second crown
    expect(crowns).toBeDefined();
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    crowns.getMatrixAt(0, m); m.decompose(p, q, s);
    expect(p.y + 10.8 * s.y).toBeCloseTo(15);              // the crown's top at the real height
    expect(Math.max(s.x, s.y, s.z)).toBeLessThanOrEqual(1.6);
  });
});
