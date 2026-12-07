import * as THREE from 'three';
import type { CourseFile } from '../course/format';
import type { Terrain } from './terrain';

const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** The far country: the real hills out to the skyline, coloured from the orthophoto, under the detailed ground and
 *  round it, so the sky no longer shows past the grid's edge. */
export function build(scene: THREE.Scene, far: NonNullable<CourseFile['far']>, terrain: Terrain) {
  const { cell, nx, nz, x0, z0, min, max } = far, hb = bytes(far.heights), cb = bytes(far.colors);
  const q = new DataView(hb.buffer), N = nx * nz, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
  // under the detailed grid the ring sinks out of sight; its quads there are skipped, but the seam's slope from under the edge to the true height stays
  const under = (x: number, z: number) => x >= terrain.X0 && x <= terrain.X1 && z >= terrain.Z0 && z <= terrain.Z1;
  const inside = (x: number, z: number) => x > terrain.X0 + cell && x < terrain.X1 - cell && z > terrain.Z0 + cell && z < terrain.Z1 - cell;
  for (let i = 0; i < N; i++) {
    const x = x0 + (i % nx) * cell, z = z0 + Math.floor(i / nx) * cell, h = min + q.getUint16(i * 2, true) / 65535 * (max - min);
    pos.set([x, under(x, z) ? Math.min(h, terrain.meshH(x, z)) - 8 : h, z], i * 3);
    c.setRGB(cb[i * 3]! / 255, cb[i * 3 + 1]! / 255, cb[i * 3 + 2]! / 255, THREE.SRGBColorSpace);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const idx: number[] = [];
  for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
    const a = iz * nx + ix, b = a + nx, x = x0 + ix * cell, z = z0 + iz * cell;
    if (inside(x, z) && inside(x + cell, z + cell)) continue;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = false; scene.add(mesh);
  return mesh;
}
