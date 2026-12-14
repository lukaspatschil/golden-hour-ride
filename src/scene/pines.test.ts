import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { innerHeight: 800, devicePixelRatio: 1 }));      // util reads them on load
import * as THREE from 'three';
import { hide, realTrees } from './pines';
import { rnd } from './util';

const next = (v: number) => ((v * 4294967296 * 1664525 + 1013904223) >>> 0) / 4294967296;      // the shared sequence's next value

describe('the real trees (Wienerwald, from the surface model)', () => {
  // two real crowns by a road along z = 0; W = 80. Spots 0-1 mapped trees, 2-3 gardens, 4-5 scatter; spotD is each one's road distance
  const T = { x: new Float32Array([10, 200]), z: new Float32Array([30, 30]), h: new Float32Array([15, 22]), r: new Float32Array([5, 4]), w: 80 };
  const spots: [number, number, number][] = [[1, 0, 1], [12, 0, 32], [100, 0, 20], [100, 0, 300], [202, 0, 31], [150, 0, 40]];
  const spotD = [0, 0, 20, 300, 30, 40];
  const place = (t = T) => realTrees(new THREE.Scene(), t, spots, spotD, 2, 4, () => 0, new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), () => false);
  it('replaces what stands in a real crown and the gardens inside W - 20', () => {
    expect([...place()]).toEqual([0, 1, 1, 0, 1, 0]);       // in a crown (also by the box's edge); a garden 20 m from the road; far gardens and other scatter stay
  });
  it('puts the crown top at the real height, a second crown under a tall tree, and never draws from the shared sequence', () => {
    const before = rnd(), scene = new THREE.Scene();
    realTrees(scene, T, spots, spotD, 2, 4, () => 0, new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), () => false);
    expect(rnd()).toBe(next(before));
    const crowns = scene.children.find(m => (m as THREE.InstancedMesh).count === 3) as THREE.InstancedMesh;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    crowns.getMatrixAt(0, m); m.decompose(p, q, s);
    expect(p.y + 10.8 * s.y).toBeCloseTo(15);
    expect(Math.max(s.x, s.y, s.z)).toBeLessThanOrEqual(1.6);
  });
  it('places nothing and hides nothing without trees', () => {
    const none = { x: new Float32Array(0), z: new Float32Array(0), h: new Float32Array(0), r: new Float32Array(0), w: 80 };
    expect([...place(none)]).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it('hides after the draw loop: the replaced instances go to zero scale in place, nothing else moves, no draw', () => {
    const set = () => ({ fol: new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2), trunk: new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2) });
    const sets = [set(), set()], kind = [0, 1, 0, 1], slot = Int32Array.from([0, 0, 1, 1]);
    const m = new THREE.Matrix4();
    kind.forEach((k, i) => { m.makeTranslation(i, 0, 0).scale(new THREE.Vector3(2, 2, 2)); sets[k]!.fol.setMatrixAt(slot[i]!, m); sets[k]!.trunk.setMatrixAt(slot[i]!, m); });
    const before = rnd();
    hide(sets, kind, slot, Uint8Array.from([0, 1, 0, 0]));
    expect(rnd()).toBe(next(before));
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const mesh of [sets[1]!.fol, sets[1]!.trunk]) { mesh.getMatrixAt(0, m); m.decompose(p, q, s); expect([p.x, s.x, s.y]).toEqual([1, 0, 0]); }
    for (const [k, j, x] of [[0, 0, 0], [0, 1, 2], [1, 1, 3]] as const) { sets[k]!.fol.getMatrixAt(j, m); m.decompose(p, q, s); expect([p.x, s.x]).toEqual([x, 2]); }
    expect(sets.map(t => t.fol.count)).toEqual([2, 2]);
  });
});
