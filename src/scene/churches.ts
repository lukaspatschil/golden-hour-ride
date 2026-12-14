import * as THREE from 'three';
import { canvas2d } from './util';
import { spotRandom } from '../course/placement';
import type { RealCourse } from './real-course';

const V3 = THREE.Vector3;

/** Church towers and wayside shrines and crosses (Wienerwald, course.json landmarks; docs/designs/wienerwald-realism.md
 *  Phase 2). A tower stands where the surface model peaks in the church's outline: a plain shaft, a belfry with its
 *  openings, a spire. Naves are buildings.ts'. Draws nothing from the shared sequence. */
export function build(scene: THREE.Scene, real: RealCourse, meshH: (x: number, z: number) => number, drawn: ReadonlySet<number>) {
  const L = real.landmarks;
  if (!L) return { towers: 0, shrines: 0 };
  const T = L.churches.filter(c => c[3] > 0 && c[0].some(i => drawn.has(i)));      // no tower without its nave
  // the belfry: lime wash with a round-headed opening and a cornice, one face per box side
  const [bc, bg] = canvas2d(64, 64);
  bg.fillStyle = '#e9e1cd'; bg.fillRect(0, 0, 64, 64);
  bg.fillStyle = '#1d1a17'; bg.fillRect(22, 18, 20, 30); bg.beginPath(); bg.arc(32, 18, 10, Math.PI, 0); bg.fill();
  bg.fillStyle = '#cfc5ae'; bg.fillRect(0, 0, 64, 5); bg.fillRect(0, 56, 64, 3);
  const belfryMap = new THREE.CanvasTexture(bc); belfryMap.colorSpace = THREE.SRGBColorSpace;
  const plaster = new THREE.MeshStandardMaterial({ color: 0xe9e1cd, roughness: 0.95 });
  const belfryMat = new THREE.MeshStandardMaterial({ map: belfryMap, roughness: 0.95 });
  const spireMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 });
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const spireGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const shaft = new THREE.InstancedMesh(box, plaster, T.length), belfry = new THREE.InstancedMesh(box, belfryMat, T.length), spire = new THREE.InstancedMesh(spireGeo, spireMat, T.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), ps = new V3(), sc = new V3(), col = new THREE.Color();
  T.forEach(([, x, z, side, ang, body, top], i) => {
    const y = meshH(x, z), bel = Math.min(side, body * 0.3);
    q.setFromAxisAngle(up, -ang);
    shaft.setMatrixAt(i, m4.compose(ps.set(x, y - 0.5, z), q, sc.set(side, body - bel + 0.5, side)));
    belfry.setMatrixAt(i, m4.compose(ps.set(x, y + body - bel, z), q, sc.set(side, bel, side)));
    spire.setMatrixAt(i, m4.compose(ps.set(x, y + body, z), q, sc.set(side * 1.05, top - body, side * 1.05)));
    spire.setColorAt(i, spotRandom(x, z) < 0.5 ? col.setHSL(0.45, 0.25, 0.42) : col.setHSL(0.6, 0.05, 0.22));      // weathered copper or slate
  });
  // shrines (a lime-washed pillar under a little roof) and crosses (a timber cross), one shared model each
  const S = L.shrines, pillar = S.filter(s => !s[3]), cross = S.filter(s => s[3]);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 }), cap = new THREE.MeshStandardMaterial({ color: 0x5a3a2a, roughness: 0.8 });
  const pil = new THREE.InstancedMesh(box, plaster, pillar.length), roof = new THREE.InstancedMesh(spireGeo, cap, pillar.length);
  const post = new THREE.InstancedMesh(box, wood, cross.length), bar = new THREE.InstancedMesh(box, wood, cross.length);
  pillar.forEach(([x, z, ang], i) => {
    const y = meshH(x, z); q.setFromAxisAngle(up, -ang);
    pil.setMatrixAt(i, m4.compose(ps.set(x, y - 0.3, z), q, sc.set(0.7, 2.6, 0.7)));
    roof.setMatrixAt(i, m4.compose(ps.set(x, y + 2.3, z), q, sc.set(1.1, 0.7, 1.1)));
  });
  cross.forEach(([x, z, ang], i) => {
    const y = meshH(x, z); q.setFromAxisAngle(up, -ang + Math.PI / 2);
    post.setMatrixAt(i, m4.compose(ps.set(x, y - 0.3, z), q, sc.set(0.16, 3.2, 0.16)));
    bar.setMatrixAt(i, m4.compose(ps.set(x, y + 1.9, z), q, sc.set(1.3, 0.14, 0.14)));
  });
  for (const m of [shaft, belfry, spire, pil, roof, post, bar]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  return { towers: T.length, shrines: S.length };
}
