import * as THREE from 'three';
import { rnd, canvas2d, GL } from './util';
import type { RealCourse } from './real-course';
import { houseFit, nearRoute, pitched, roofHSL, wallHSL } from '../course/placement';
import type { Road } from './road';
import type { Terrain } from './terrain';

const V3 = THREE.Vector3;

/** Buildings, hedges and dry-stone walls from the map (real courses). Leckhampton leaves its modern town out;
 *  a course with the 'town' scenery (Wienerwald) draws every mapped house, in plaster under red-brown tiles. */
export function build(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, town = false, vines = false) {
  if (!real.osm.buildings.length) return;
  const { meshH } = terrain;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), sc = new V3(), ps = new V3(), col = new THREE.Color();
  const speck = (g: CanvasRenderingContext2D, w: number, h: number, base: number, spread: number, n: number) => {
    for (let i = 0; i < n; i++) { const l = base + (rnd() - 0.5) * spread | 0; g.fillStyle = `rgba(${l},${l - 4},${l - 14},0.5)`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 1 + rnd() * 2); }
  };
  // one bay of wall with one window; repeated across each wall so windows are never cut in half
  const [wc, wg] = canvas2d(128, 128);
  wg.fillStyle = '#d9d2c2'; wg.fillRect(0, 0, 128, 128); speck(wg, 128, 128, 205, 50, 900);
  wg.fillStyle = '#efebe0'; wg.fillRect(40, 30, 48, 64);
  wg.fillStyle = '#27303a'; wg.fillRect(44, 34, 40, 56);
  wg.fillStyle = '#efebe0'; wg.fillRect(63, 34, 2, 56); wg.fillRect(44, 61, 40, 2); wg.fillRect(36, 94, 56, 5);
  const wallMap = new THREE.CanvasTexture(wc); wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping; wallMap.colorSpace = THREE.SRGBColorSpace; wallMap.anisotropy = GL.maxAniso;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.95 });
  wallMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), sz = length(instanceMatrix[2].xyz);
        vMapUv = uv * vec2(max(1., floor((abs(normal.x) > 0.5 ? sz : sx) / 4.8 + 0.5)), max(1., floor(sy / 3.0 + 0.5)));
      #endif`);
  };
  const hip = new THREE.BufferGeometry();          // a hipped roof: four slopes up to a short ridge
  hip.setAttribute('position', new THREE.Float32BufferAttribute([
    -.5, 0, -.5, -.25, 1, 0, .25, 1, 0,   -.5, 0, -.5, .25, 1, 0, .5, 0, -.5,
    -.5, 0, .5, .5, 0, .5, .25, 1, 0,     -.5, 0, .5, .25, 1, 0, -.25, 1, 0,
    -.5, 0, -.5, -.5, 0, .5, -.25, 1, 0,   .5, 0, .5, .5, 0, -.5, .25, 1, 0], 3));
  hip.computeVertexNormals();
  const B = real.osm.buildings, box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const walls = new THREE.InstancedMesh(box, wallMat, B.length), pitched_ = new THREE.InstancedMesh(hip, roofMat, B.length), flat = new THREE.InstancedMesh(box, roofMat, B.length);
  let np = 0, nf = 0, nw = 0;
  const houses = new Set<number>(), cellKey = (x: number, z: number) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  if (town) B.forEach(b => {        // 19th-century Leckhampton leaves its modern town out
    const [x, z, w, d, ang] = b, fit = houseFit(b, road.nearRoad(x, z)?.d ?? null, meshH);
    if (!fit) return;
    const span = fit, h = fit.h, r = Math.max(w, d) / 2;
    for (let dx = -r; dx <= r; dx += 5) for (let dz = -r; dz <= r; dz += 5) houses.add(cellKey(x + dx, z + dz));
    const i = nw++;
    q.setFromAxisAngle(up, -ang);
    walls.setMatrixAt(i, m4.compose(ps.set(x, span.base, z), q, sc.set(w, span.top - span.base, d)));
    walls.setColorAt(i, col.setHSL(...wallHSL(rnd())));
    const tile = col.setHSL(...roofHSL(rnd()));
    if (pitched(w, d, h)) { pitched_.setMatrixAt(np, m4.compose(ps.set(x, span.top, z), q, sc.set(w + 0.8, Math.min(4, d * 0.4), d + 0.8))); pitched_.setColorAt(np++, tile); }
    else { flat.setMatrixAt(nf, m4.compose(ps.set(x, span.top, z), q, sc.set(w + 0.3, 0.3, d + 0.3))); flat.setColorAt(nf++, tile); }
  });
  walls.count = nw; pitched_.count = np; flat.count = nf;
  for (const m of [walls, pitched_, flat]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  // hedges and dry-stone walls, laid in short pieces that follow the ground
  const [hc, hg] = canvas2d(64, 64); hg.fillStyle = '#263a17'; hg.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 500; i++) { const l = 30 + rnd() * 50 | 0; hg.fillStyle = `rgb(${l * 0.7 | 0},${l + 20},${l * 0.4 | 0})`; hg.fillRect(rnd() * 64, rnd() * 64, 2 + rnd() * 3, 2 + rnd() * 3); }
  const [sc2, sg] = canvas2d(64, 64); sg.fillStyle = '#9c927c'; sg.fillRect(0, 0, 64, 64); speck(sg, 64, 64, 150, 90, 500);
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const L = real.osm.lines, kinds = [
    new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: tex(hc), roughness: 1 }), L.length),
    new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: tex(sc2), roughness: 1 }), L.length)] as const, n = [0, 0];
  for (const [x1, z1, x2, z2, kind] of L) {
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1);
    q.setFromAxisAngle(up, -Math.atan2(z2 - z1, x2 - x1));
    const j = n[kind]!; n[kind] = j + 1;
    kinds[kind].setMatrixAt(j, m4.compose(ps.set(mx, meshH(mx, mz) - 0.5, mz), q, kind ? sc.set(len + 0.3, 1.6, 0.55) : sc.set(len + 0.5, 2.1 + rnd() * 0.3, 1.3 + rnd() * 0.3)));
  }
  kinds.forEach((m, k) => { m.count = n[k]!; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });

  if (vines) {      // vineyard rows 3 m apart down the slope, in 5 m pieces with gaps, within 150 m of the road, in 500 m tiles that can be culled
    const { x0, z0, cell, nx, nz } = real, near = nearRoute(road.P, 150), tiles = new Map<number, THREE.Matrix4[]>();
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const cx = x0 + ix * cell, cz = z0 + iz * cell;
      if (!real.vine(cx, cz) || !near(cx, cz)) continue;
      const a = Math.atan2(meshH(cx, cz + 5) - meshH(cx, cz - 5), meshH(cx + 5, cz) - meshH(cx - 5, cz)), ca = Math.cos(a), sa = Math.sin(a);
      q.setFromAxisAngle(up, -a);
      for (let r = -cell / 2 + 1.5; r < cell / 2; r += 3) for (let t = -7.5; t < 10; t += 5) {
        const x = cx + t * ca - r * sa, z = cz + t * sa + r * ca, nr = road.nearRoad(x, z);
        if ((nr && nr.d < 9) || houses.has(cellKey(x, z))) continue;
        const k = Math.floor(x / 500) * 4096 + Math.floor(z / 500);
        if (!tiles.has(k)) tiles.set(k, []);
        tiles.get(k)!.push(new THREE.Matrix4().compose(new V3(x, meshH(x, z) - 0.1, z), q, new V3(4.2, 1.2, 0.35)));
      }
    }
    const vmat = new THREE.MeshStandardMaterial({ map: tex(hc), color: 0xe6f0b0, roughness: 1 });
    for (const rows of tiles.values()) {
      const vm = new THREE.InstancedMesh(box, vmat, rows.length);
      rows.forEach((m, i) => vm.setMatrixAt(i, m));
      vm.computeBoundingSphere(); vm.receiveShadow = true; scene.add(vm);
    }
  }
}
