import * as THREE from 'three';
import { rnd, canvas2d, GL } from './util';
import type { RealCourse } from './real-course';
import { houseFit, pitched, roofHSL, spotRandom, wallHSL } from '../course/placement';
import { PAVE, type Road } from './road';
import type { Terrain } from './terrain';

const V3 = THREE.Vector3;

/** Buildings, hedges and dry-stone walls from the map (real courses); returns whether a spot has a drawn house. Leckhampton leaves its modern town out;
 *  a course with the 'town' scenery (Wienerwald) draws every mapped house, in plaster under red-brown tiles. */
/** The houses a 'town' course draws (on the road or on a cliff they are left out), with their fitted walls. */
export function drawn(real: RealCourse, road: Road, meshH: (x: number, z: number) => number) {
  const roadAt = (x: number, z: number) => road.nearRoad(x, z)?.d ?? null;
  // by the road the ground a house stands on is the pavement, level with the road (road.ts pave), not the verge below it
  const ground = (x: number, z: number) => {
    const nr = road.nearRoad(x, z);
    return !nr || nr.d >= 6.8 ? meshH(x, z) : Math.max(meshH(x, z), nr.y + 0.08 - (nr.d < PAVE ? 0 : 0.8 * (nr.d - PAVE) / (6.8 - PAVE)));
  };
  return real.osm.buildings.flatMap(b => { const fit = houseFit(b, roadAt, ground); return fit ? [{ b, fit }] : []; });
}
/** Within m metres of a drawn house: gardens and yards, mown short. */
export function nearHouse(houses: readonly { b: readonly number[]; fit: { x: number; z: number } }[], m: number) {
  const cells = new Set<number>(), key = (x: number, z: number) => Math.floor(x / 5) * 65536 + Math.floor(z / 5);
  for (const { b: [, , w, d, ang], fit: { x, z } } of houses) {      // the house's own turned rectangle, m wider all round, in 5 m cells
    const c = Math.cos(ang!), sn = Math.sin(ang!), hu = w! / 2 + m + 3.6, hv = d! / 2 + m + 3.6, r = Math.hypot(hu, hv);     // 3.6: half a cell's diagonal
    for (let i = Math.floor((x - r) / 5); i <= Math.floor((x + r) / 5); i++) for (let j = Math.floor((z - r) / 5); j <= Math.floor((z + r) / 5); j++) {
      const dx = i * 5 + 2.5 - x, dz = j * 5 + 2.5 - z;
      if (Math.abs(dx * c + dz * sn) <= hu && Math.abs(-dx * sn + dz * c) <= hv) cells.add(i * 65536 + j);
    }
  }
  return (x: number, z: number) => cells.has(key(x, z));
}

export function build(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, town = false, houseList?: ReturnType<typeof drawn>): (x: number, z: number) => boolean {
  if (!real.osm.buildings.length) return () => false;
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
  const gable = new THREE.BufferGeometry();        // a gabled roof (Satteldach): two slopes up to a ridge along the width
  gable.setAttribute('position', new THREE.Float32BufferAttribute([
    -.5, 0, -.5, -.5, 1, 0, .5, 1, 0,   -.5, 0, -.5, .5, 1, 0, .5, 0, -.5,
    .5, 0, .5, .5, 1, 0, -.5, 1, 0,     .5, 0, .5, -.5, 1, 0, -.5, 0, .5], 3));
  gable.computeVertexNormals();
  const ends = new THREE.BufferGeometry();         // its gable ends: plaster triangles under the roof's ends
  ends.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, .5, -.5, 1, 0, -.5, 0, -.5,   .5, 0, -.5, .5, 1, 0, .5, 0, .5], 3));
  ends.computeVertexNormals();
  const B = real.osm.buildings, box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const walls = new THREE.InstancedMesh(box, wallMat, B.length), plinth = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 1 }), B.length), pitched_ = new THREE.InstancedMesh(hip, roofMat, B.length), flat = new THREE.InstancedMesh(box, roofMat, B.length);
  const gabled = new THREE.InstancedMesh(gable, roofMat, B.length), gableEnds = new THREE.InstancedMesh(ends, new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.95, side: THREE.DoubleSide }), B.length);     // the walls' plaster tone
  // Weingartenhütten: a small building out in the vines is a timber or rough-stone hut under a low gable, no plastered windows
  const shed = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 1 }), B.length);      // as the gable ends' tint
  let ng = 0, ns = 0;
  let np = 0, nf = 0, nw = 0;
  const houses = new Set<number>(), cellKey = (x: number, z: number) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  if (town) (houseList ?? drawn(real, road, meshH)).forEach(({ b, fit }) => {        // 19th-century Leckhampton leaves its modern town out
    const [, , w, d, ang, , roof] = b, { x, z } = fit;
    const span = fit, h = fit.h, r = Math.max(w, d) / 2;
    for (let dx = -r; dx <= r; dx += 5) for (let dz = -r; dz <= r; dz += 5) houses.add(cellKey(x + dx, z + dz));
    q.setFromAxisAngle(up, -ang);
    const wall = wallHSL(rnd()), roofC = roofHSL(rnd());
    if (Math.max(w, d) <= 8 && (real.vine(x, z) || (b[5]! < 3 && [-20, 0, 20].some(dx => [-20, 0, 20].some(dz => real.vine(x + dx, z + dz)))))) {      // in the vines, or a mapped hut or shed (2.6 m) beside them
      const top = span.top - h + Math.min(h, 2.8), wood = spotRandom(z, x) < 0.6, rh = Math.min(1.8, Math.min(w, d) * 0.4), long = w >= d;
      shed.setMatrixAt(ns, m4.compose(ps.set(x, span.base, z), q, sc.set(w, top - span.base, d)));      // one storey, whatever the map's default height
      shed.setColorAt(ns++, wood ? col.setHSL(0.07, 0.3, 0.22 + spotRandom(x, z) * 0.08) : col.setHSL(0.1, 0.12, 0.5 + spotRandom(x, z) * 0.1));      // weathered boards or rough stone
      const endC = col.clone();
      q.setFromAxisAngle(up, -ang + (long ? 0 : Math.PI / 2));
      const [rw, rd] = long ? [w, d] : [d, w];
      gabled.setMatrixAt(ng, m4.compose(ps.set(x, top, z), q, sc.set(rw + 0.5, rh, rd + 0.6))); gabled.setColorAt(ng, col.setHSL(...roofC));
      gableEnds.setMatrixAt(ng, m4.compose(ps.set(x, top - 0.01, z), q, sc.set(rw, rh * rd / (rd + 0.6), rd))); gableEnds.setColorAt(ng++, endC);
      return;
    }
    const i = nw++;
    // the storeys stand on the highest ground under the house; below them, down the slope, a plain plinth (Sockel)
    walls.setMatrixAt(i, m4.compose(ps.set(x, span.top - h, z), q, sc.set(w, h, d)));
    plinth.setMatrixAt(i, m4.compose(ps.set(x, span.base, z), q, sc.set(w + 0.08, span.top - h - span.base + 0.3, d + 0.08)));
    walls.setColorAt(i, col.setHSL(...wall));
    const plaster = col.clone(), tile = col.setHSL(...roofC);
    if (pitched(w, d, h, roof) && w >= d && spotRandom(z, x) < 0.6) {       // most village houses: a gable, ridge along the long side
      const rh = Math.min(4.5, d * 0.5);
      gabled.setMatrixAt(ng, m4.compose(ps.set(x, span.top, z), q, sc.set(w + 0.6, rh, d + 0.8))); gabled.setColorAt(ng, tile);
      gableEnds.setMatrixAt(ng, m4.compose(ps.set(x, span.top - 0.01, z), q, sc.set(w, rh * d / (d + 0.8), d))); gableEnds.setColorAt(ng++, plaster);
    } else if (pitched(w, d, h, roof)) { pitched_.setMatrixAt(np, m4.compose(ps.set(x, span.top, z), q, sc.set(w + 0.8, Math.min(4, d * 0.4), d + 0.8))); pitched_.setColorAt(np++, tile); }
    else { flat.setMatrixAt(nf, m4.compose(ps.set(x, span.top, z), q, sc.set(w + 0.3, 0.3, d + 0.3))); flat.setColorAt(nf++, tile.setHSL(0.1, 0.04, 0.24 + spotRandom(x, z) * 0.14)); }      // gravel and bitumen
  });
  walls.count = plinth.count = nw; pitched_.count = np; flat.count = nf; gabled.count = gableEnds.count = ng; shed.count = ns;
  for (const m of [walls, plinth, pitched_, flat, gabled, gableEnds, shed]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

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

  return (x: number, z: number) => houses.has(cellKey(x, z));
}
