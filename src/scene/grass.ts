import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, canvas2d, U } from './util';
import type { Road } from './road';
import type { Terrain } from './terrain';

const V3 = THREE.Vector3;

/** Grass along the verge, in chunks; only the near ones are built, one per frame at most. */
/** mown(x, z): mown short there (between vine rows); yard(x, z): a garden or yard, with no verge grass at all */
export function build(scene: THREE.Scene, road: Road, terrain: Terrain, xmas: boolean, mown?: (x: number, z: number) => boolean, yard?: (x: number, z: number) => boolean) {
  function grassTex() {
    const [c, g] = canvas2d(256, 256);
    for (let i = 0; i < 36; i++) {
      const x = 20 + rnd() * 216, h = 110 + rnd() * 140, lean = (rnd() - 0.5) * 90, w = 5 + rnd() * 5;
      const gr = g.createLinearGradient(0, 256, 0, 256 - h);
      gr.addColorStop(0, '#23360f'); gr.addColorStop(0.6, '#5b7824'); gr.addColorStop(1, rnd() < 0.45 ? '#cdb968' : '#90a43c');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, 256);
      g.quadraticCurveTo(x + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h);
      g.quadraticCurveTo(x + lean * 0.3 + w * 0.4, 256 - h * 0.6, x + w / 2, 256); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const tuftGeo = (() => {
    const parts = [0, 1, 2, 3].map(k => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(k * Math.PI / 2));
    const g = mergeGeometries(parts), n = g.attributes['normal']!;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);    // light it like the ground it grows from
    return g;
  })();
  const mat = new THREE.MeshStandardMaterial({ map: grassTex(), alphaTest: 0.45, roughness: 1 });
  mat.onBeforeCompile = s => {
    s.uniforms['uTime'] = U.time;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec4 wp = instanceMatrix * vec4(0., 0., 0., 1.);
      float w = sin(uTime * 1.7 + wp.x * 0.35 + wp.z * 0.27) * 0.16 + sin(uTime * 3.3 + wp.x * 1.3) * 0.05;
      transformed.x += w * uv.y; transformed.z += w * 0.6 * uv.y;
    #endif`);
  };
  const { P, R, T, n: N } = road;
  const chunks: { c: THREE.Vector3; mesh: THREE.InstancedMesh | null; build: () => THREE.InstancedMesh }[] = [];
  const PER = 40, COUNT = 7000, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), ps = new V3(), col = new THREE.Color();
  const make = (c0: number) => {
    const mesh = new THREE.InstancedMesh(tuftGeo, mat, COUNT);
    for (let k = 0; k < COUNT; k++) {
      const i = c0 + Math.floor(rnd() * PER), side = rnd() < 0.5 ? -1 : 1, d = 3.55 + Math.pow(rnd(), 1.6) * 12.5, j = (rnd() - 0.5) * 1.5;
      const p = P[i]!, r = R[i]!, t = T[i]!;
      const x = p.x + r.x * side * d + t.x * j, z = p.z + r.z * side * d + t.z * j;
      let y = terrain.meshH(x, z);
      if (d < 6.8) y = Math.max(y, p.y + t.y * j - 0.72 * (d - 3.5) / 3.3);
      const tall = (0.28 + rnd() * 0.5 + (d > 5 ? rnd() * 0.25 : 0)) * (mown && (mown(x, z) || mown(x + Math.sin(x * 0.7 + z * 1.3) * 4, z + Math.sin(z * 0.9 - x * 1.1) * 4)) ? (yard?.(x, z) || d > 4.8 ? 0 : 0.25) : 1);      // mown ground: a tidy strip by the tarmac, no tufts out in the alleys; its edge into a meadow ragged, not the 20 m grid
      ps.set(x, tall ? y - 0.03 : y - 9, z); q.setFromAxisAngle(up, rnd() * 6.283); sc.set(0.5 + rnd() * 0.5, tall, 0.5 + rnd() * 0.5);
      mesh.setMatrixAt(k, m4.compose(ps, q, sc));
      mesh.setColorAt(k, col.setHSL(0.19 + rnd() * 0.07, 0.25 + rnd() * 0.25, 0.5 + rnd() * 0.25));
    }
    mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  };
  if (!xmas) for (let c0 = 0; c0 + PER <= N; c0 += PER) chunks.push({ c: P[c0 + PER / 2]!, mesh: null, build: () => make(c0) });

  /** Build the nearest missing chunk, drop the far ones. */
  const update = (at: THREE.Vector3) => {
    let built = false;
    for (const c of chunks) {
      const d2 = c.c.distanceToSquared(at);
      if (d2 < 230 * 230) { if (!c.mesh && !built) { c.mesh = c.build(); built = true; } }
      else if (c.mesh && d2 > 330 * 330) { scene.remove(c.mesh); c.mesh.dispose(); c.mesh = null; }
    }
  };
  return { tuftGeo, map: mat.map, update, mat };
}
