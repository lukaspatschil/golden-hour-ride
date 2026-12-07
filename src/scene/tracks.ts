import * as THREE from 'three';
import { GL, canvas2d, type Images } from './util';
import type { RealCourse } from './real-course';
import type { Terrain } from './terrain';

const HALF = 1.4;      // Weingartenwege: about 2.8 m, a tractor's width

/** The farm tracks through the vineyards, from the map: pale gravel laid on the ground, every 3 m along them.
 *  Returns whether a spot is on (or within a metre of) a track, so the vine rows keep off. */
export function build(scene: THREE.Scene, real: RealCourse, terrain: Terrain, img: Images) {
  const lines = real.osm.tracks ?? [];
  const cells = new Set<number>(), key = (x: number, z: number) => Math.floor(x / 2) * 65536 + Math.floor(z / 2);
  const P: number[] = [], UV: number[] = [], I: number[] = [];
  for (const l of lines) {
    const pts: [number, number][] = [];
    for (let k = 0; k + 3 < l.length; k += 2) {
      const ax = l[k]!, az = l[k + 1]!, bx = l[k + 2]!, bz = l[k + 3]!, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
      for (let j = 0; j < n; j++) pts.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]);
    }
    pts.push([l[l.length - 2]!, l[l.length - 1]!]);
    let v = 0;
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)]!, [qx, qz] = pts[Math.min(pts.length - 1, i + 1)]!, len = Math.hypot(qx - px, qz - pz) || 1;
      const ux = -(qz - pz) / len, uz = (qx - px) / len;      // across the track
      if (i > 0) v += Math.hypot(x - pts[i - 1]![0], z - pts[i - 1]![1]);
      const base = P.length / 3;
      for (const s of [-1, 1]) { const X = x + ux * HALF * s, Z = z + uz * HALF * s; P.push(X, terrain.meshH(X, Z) + 0.08, Z); UV.push((s + 1) / 2, v / 4); }
      if (i > 0) I.push(base - 2, base, base - 1, base - 1, base, base + 1);
      for (let a = -3; a <= 3; a += 2) for (let b = -3; b <= 3; b += 2) cells.add(key(x + a, z + b));
    });
  }
  if (P.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.setIndex(I); geo.computeVertexNormals();
    const [gc, gg] = canvas2d(512, 512);      // the road's dark grit, lifted to the photos' pale limestone (half size: a quicker start)
    gg.drawImage(img.gravel, 0, 0, 512, 512); gg.globalCompositeOperation = 'screen'; gg.fillStyle = 'rgba(200, 190, 168, 0.55)'; gg.fillRect(0, 0, gc.width, gc.height);
    const map = new THREE.Texture(gc); map.needsUpdate = true; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = GL.maxAniso;
    const mat = new THREE.MeshStandardMaterial({ map, color: 0xf0e8d8, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; scene.add(mesh);
  }
  return (x: number, z: number) => cells.has(key(x, z));
}
