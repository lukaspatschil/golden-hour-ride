import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas2d, GL } from '../util';
import { demH, type RealCourse } from '../real-course';
import type { Road } from '../road';
import type { Terrain } from '../terrain';
import type { SpatialIndex } from './spatial';
import { makeRng } from './rng';

const V3 = THREE.Vector3;

export interface RoadsideResult {
  leitpfloecke: number;
  chevrons: number;
  kmPosts: number;
  trafficSigns: number;
  heurigenSigns: number;
  shrines: number;
  busShelters: number;
  guardrailSegs: number;
  streetLamps: number;
  sidewalkSegs: number;
  fenceSegs: number;
  villageSigns: number;
}

/** Authentic Austrian country-road & village streetscape along the 30.4 km Wienerwald loop (all castShadow = false):
 *  - Granite curbs + paved sidewalks (Gehsteig) & Austrian wooden garden fences (Lattenzaun) in villages
 *  - Leitpflöcke (33 m straight / 18 m bends) on cleared gravel Bankett
 *  - Galvanized steel guardrails (Leitschienen) with deeply anchored posts on DEM downhill drop-offs
 *  - Slim village street lamps inside built-up clusters
 *  - Rustic wooden pasture fences along open meadow stretches
 *  - Crisp Austrian Ortstafeln & Ortsende signs at real village transitions */
export function buildRoadside(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, spatial: SpatialIndex): RoadsideResult {
  const rng = makeRng(2340119);
  const { P, R, T, n: N, len } = road;
  const { meshH } = terrain;
  const q = new THREE.Quaternion(), up = new V3(0, 1, 0), ps = new V3(), sc = new V3();
  const stepM = len / N;

  // ---------------------------------------------------------------- 1. Village Granite Curbs & Paved Sidewalks (Gehsteig)
  // Cleanly separates asphalt from village houses & front yards, killing the "wild weeds touching houses" defect
  const swPos: number[] = [], swUv: number[] = [], swIdx: number[] = [];
  const curbPos: number[] = [], curbIdx: number[] = [];
  const gutterPos: number[] = [], gutterUv: number[] = [], gutterIdx: number[] = [];
  let sidewalkSegs = 0;

  const SW_STEPS = Math.ceil(N / 2);
  for (const side of [-1, 1] as const) {
    // First pass: mark valid sidewalk segments so we can emit clean end-caps/curb-drop ramps with ZERO floating prows!
    const swValid = new Uint8Array(SW_STEPS);
    for (let si = 0; si < SW_STEPS; si++) {
      const i = si * 2;
      const i2 = (i + 2) % N;
      if (!(spatial.villageAt(i) >= 3 && spatial.villageAt(i2) >= 3)) continue;
      const p1 = P[i]!, r1 = R[i]!, p2 = P[i2]!, r2 = R[i2]!;
      // Only interrupt sidewalk if the curb line itself (3.85 m) is blocked — flush village facades at 4.6..5.2 m sit right ON the sidewalk!
      const mx = (p1.x + p2.x) * 0.5 + (r1.x + r2.x) * 0.5 * side * 3.85;
      const mz = (p1.z + p2.z) * 0.5 + (r1.z + r2.z) * 0.5 * side * 3.85;
      if (spatial.blocked(mx, mz, 0.0)) continue;
      swValid[si] = 1;
    }

    for (let si = 0; si < SW_STEPS; si++) {
      if (!swValid[si]) continue;
      const i = si * 2;
      const i2 = (i + 2) % N;
      const isStart = !swValid[(si - 1 + SW_STEPS) % SW_STEPS];
      const isEnd = !swValid[(si + 1) % SW_STEPS];
      const p1 = P[i]!, r1 = R[i]!;
      const p2 = P[i2]!, r2 = R[i2]!;

      const cIn = 3.50 * side, cOut = 3.68 * side, swOut = 4.95 * side, gIn = 3.16 * side;
      const y1 = p1.y, y2 = p2.y;
      const u0 = (i * stepM) / 4, u1 = ((i + 2) * stepM) / 4;

      // Iconic Austrian granite cobblestone drainage gutter (Rigol) flush along village road edge!
      const gb = gutterPos.length / 3;
      const g1x = p1.x + r1.x * gIn, g1z = p1.z + r1.z * gIn;
      const g2x = p2.x + r2.x * gIn, g2z = p2.z + r2.z * gIn;
      const k1x = p1.x + r1.x * cIn, k1z = p1.z + r1.z * cIn;
      const k2x = p2.x + r2.x * cIn, k2z = p2.z + r2.z * cIn;
      gutterPos.push(
        g1x, y1 + 0.014, g1z,  g2x, y2 + 0.014, g2z,
        k2x, y2 + 0.014, k2z,  k1x, y1 + 0.014, k1z,
      );
      gutterUv.push(0, u0 * 2.5, 0, u1 * 2.5, 1, u1 * 2.5, 1, u0 * 2.5);
      if (side > 0) gutterIdx.push(gb, gb + 2, gb + 1, gb, gb + 3, gb + 2);
      else gutterIdx.push(gb, gb + 1, gb + 2, gb, gb + 2, gb + 3);

      // Curb face (ramps smoothly down to road flush at start/end; clears uphill 20 m terrain cut-banks cleanly!)
      const cb = curbPos.length / 3;
      const t1x = p1.x + r1.x * cOut, t1z = p1.z + r1.z * cOut;
      const t2x = p2.x + r2.x * cOut, t2z = p2.z + r2.z * cOut;
      const s1x = p1.x + r1.x * swOut, s1z = p1.z + r1.z * swOut;
      const s2x = p2.x + r2.x * swOut, s2z = p2.z + r2.z * swOut;
      const mhC1 = meshH(t1x, t1z), mhC2 = meshH(t2x, t2z);
      const mh1 = meshH(s1x, s1z), mh2 = meshH(s2x, s2z);
      const cy1 = isStart ? y1 + 0.01 : Math.min(y1 + 0.34, Math.max(y1 + 0.14, mhC1 + 0.04));
      const cy2 = isEnd ? y2 + 0.01 : Math.min(y2 + 0.34, Math.max(y2 + 0.14, mhC2 + 0.04));
      curbPos.push(
        k1x, y1 - 0.04, k1z,  k2x, y2 - 0.04, k2z,  k2x, cy2, k2z,  k1x, cy1, k1z,
        k1x, cy1, k1z,        k2x, cy2, k2z,        t2x, cy2, t2z,  t1x, cy1, t1z,
      );
      if (side > 0) {
        curbIdx.push(cb, cb + 2, cb + 1, cb, cb + 3, cb + 2, cb + 4, cb + 6, cb + 5, cb + 4, cb + 7, cb + 6);
      } else {
        curbIdx.push(cb, cb + 1, cb + 2, cb, cb + 2, cb + 3, cb + 4, cb + 5, cb + 6, cb + 4, cb + 6, cb + 7);
      }

      // Paved Gehsteig top slab: clears uphill terrain triangles cleanly + deep ground-anchored outer skirt (ZERO terrain slice or floating prow!)
      const sy1 = isStart ? Math.min(y1 + 0.01, mh1 - 0.04) : Math.min(y1 + 0.48, Math.max(cy1 + 0.01, mh1 + 0.06));
      const sy2 = isEnd ? Math.min(y2 + 0.01, mh2 - 0.04) : Math.min(y2 + 0.48, Math.max(cy2 + 0.01, mh2 + 0.06));
      const skBot1 = Math.min(sy1 - 1.8, mh1 - 0.9);
      const skBot2 = Math.min(sy2 - 1.8, mh2 - 0.9);
      const sb = swPos.length / 3;
      swPos.push(
        t1x, cy1, t1z,  t2x, cy2, t2z,  s2x, sy2, s2z,     s1x, sy1, s1z,
        s1x, sy1, s1z,  s2x, sy2, s2z,  s2x, skBot2, s2z,  s1x, skBot1, s1z,
      );
      swUv.push(0, u0, 0, u1, 1, u1, 1, u0,  0, u0, 0, u1, 0.3, u1, 0.3, u0);
      if (side > 0) {
        swIdx.push(sb, sb + 2, sb + 1, sb, sb + 3, sb + 2, sb + 4, sb + 6, sb + 5, sb + 4, sb + 7, sb + 6);
      } else {
        swIdx.push(sb, sb + 1, sb + 2, sb, sb + 2, sb + 3, sb + 4, sb + 5, sb + 6, sb + 4, sb + 6, sb + 7);
      }
      // Seal open end-cap faces at run starts/ends so no thin concrete edge ever shows sideways
      if (isStart) {
        const eb = swPos.length / 3;
        swPos.push(t1x, cy1, t1z, s1x, sy1, s1z, s1x, skBot1, s1z, t1x, y1 - 0.5, t1z);
        swUv.push(0, 0, 1, 0, 1, 0.4, 0, 0.4);
        swIdx.push(eb, eb + 1, eb + 2, eb, eb + 2, eb + 3);
      }
      if (isEnd) {
        const eb = swPos.length / 3;
        swPos.push(t2x, cy2, t2z, s2x, sy2, s2z, s2x, skBot2, s2z, t2x, y2 - 0.5, t2z);
        swUv.push(0, 0, 1, 0, 1, 0.4, 0, 0.4);
        swIdx.push(eb, eb + 2, eb + 1, eb, eb + 3, eb + 2);
      }
      sidewalkSegs++;
    }
  }

  if (swIdx.length) {
    const [pwc, pwg] = canvas2d(128, 128);
    pwg.fillStyle = '#9a978f';
    pwg.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const l = 128 + (rng() * 44 | 0);
      pwg.fillStyle = `rgba(${l},${l - 2},${l - 6},0.4)`;
      pwg.fillRect(rng() * 128, rng() * 128, 2 + rng() * 3, 2 + rng() * 3);
    }
    // Subtle paving-stone joint lines
    pwg.strokeStyle = 'rgba(55,52,46,0.22)';
    pwg.lineWidth = 1.5;
    for (let y = 0; y < 128; y += 32) { pwg.beginPath(); pwg.moveTo(0, y); pwg.lineTo(128, y); pwg.stroke(); }
    const swTex = new THREE.CanvasTexture(pwc);
    swTex.wrapS = swTex.wrapT = THREE.RepeatWrapping;
    swTex.colorSpace = THREE.SRGBColorSpace;
    swTex.anisotropy = GL.maxAniso;

    const swGeo = new THREE.BufferGeometry();
    swGeo.setAttribute('position', new THREE.Float32BufferAttribute(swPos, 3));
    swGeo.setAttribute('uv', new THREE.Float32BufferAttribute(swUv, 2));
    swGeo.setIndex(swIdx);
    swGeo.computeVertexNormals();
    const swMesh = new THREE.Mesh(swGeo, new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.94, side: THREE.DoubleSide }));
    swMesh.castShadow = false;
    swMesh.receiveShadow = true;
    scene.add(swMesh);

    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    cGeo.setIndex(curbIdx);
    cGeo.computeVertexNormals();
    const cMesh = new THREE.Mesh(cGeo, new THREE.MeshStandardMaterial({ color: 0xb6b2a8, roughness: 0.88, side: THREE.DoubleSide }));
    cMesh.castShadow = false;
    cMesh.receiveShadow = true;
    scene.add(cMesh);

    // Granite cobblestone Rigol gutter texture
    const [rgc, rgg] = canvas2d(64, 128);
    rgg.fillStyle = '#5e5b54';
    rgg.fillRect(0, 0, 64, 128);
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 64; x += 20) {
        const off = ((y / 16) % 2) * 10;
        const l = 104 + (rng() * 42 | 0);
        rgg.fillStyle = `rgb(${l},${l - 2},${l - 6})`;
        rgg.fillRect((x + off) % 64 + 1, y + 1, 17, 13);
      }
    }
    const gTex = new THREE.CanvasTexture(rgc);
    gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping;
    gTex.colorSpace = THREE.SRGBColorSpace;
    gTex.anisotropy = GL.maxAniso;
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gutterPos, 3));
    gGeo.setAttribute('uv', new THREE.Float32BufferAttribute(gutterUv, 2));
    gGeo.setIndex(gutterIdx);
    gGeo.computeVertexNormals();
    const gMesh = new THREE.Mesh(gGeo, new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    gMesh.castShadow = false;
    gMesh.receiveShadow = true;
    scene.add(gMesh);
  }

  // ---------------------------------------------------------------- 2. Austrian Leitpflöcke (Delineator Posts, 33 m straight / 18 m bends)
  const [lc, lg] = canvas2d(128, 256);
  lg.fillStyle = '#f0ede5';
  lg.fillRect(0, 0, 128, 256);
  lg.fillStyle = '#181a1d';
  lg.beginPath();
  lg.moveTo(0, 12); lg.lineTo(128, 38); lg.lineTo(128, 112); lg.lineTo(0, 86); lg.closePath();
  lg.fill();
  lg.fillStyle = '#e03928';
  lg.fillRect(40, 46, 48, 38);
  lg.fillStyle = '#ff9c7d';
  lg.fillRect(46, 52, 36, 12);
  const dirt = lg.createLinearGradient(0, 212, 0, 256);
  dirt.addColorStop(0, 'rgba(60,52,40,0)');
  dirt.addColorStop(1, 'rgba(60,52,40,0.42)');
  lg.fillStyle = dirt;
  lg.fillRect(0, 212, 128, 44);
  const lpTex = new THREE.CanvasTexture(lc);
  lpTex.colorSpace = THREE.SRGBColorSpace;
  lpTex.anisotropy = GL.maxAniso;

  const lpGeo = new THREE.BoxGeometry(0.13, 1.06, 0.085).translate(0, 0.49, 0);
  const lpMat = new THREE.MeshStandardMaterial({ map: lpTex, roughness: 0.65 });

  const lpMats: THREE.Matrix4[] = [];
  let accDist = 0;
  for (let i = 0; i < N; i++) {
    accDist += stepM;
    const tPrev = T[(i - 6 + N) % N]!, tNext = T[(i + 6) % N]!;
    const turn = Math.hypot(tNext.x - tPrev.x, tNext.z - tPrev.z);
    const spacing = turn > 0.14 ? 18 : 33;
    if (accDist < spacing) continue;
    accDist = 0;
    if (spatial.villageAt(i) >= 3) continue; // villages have curbs/sidewalks instead of rural Leitpflöcke

    const p = P[i]!, r = R[i]!, t = T[i]!;
    const yaw = Math.atan2(-t.x, -t.z);
    for (const side of [-1, 1] as const) {
      const x = p.x + r.x * side * 3.85;
      const z = p.z + r.z * side * 3.85;
      if (spatial.blocked(x, z, 1.4)) continue;
      const y = Math.max(p.y - 0.14, meshH(x, z));
      q.setFromAxisAngle(up, yaw + (side < 0 ? Math.PI : 0));
      lpMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.04, z), q, sc.set(1, 1, 1)));
    }
  }
  if (lpMats.length) {
    const lpMesh = new THREE.InstancedMesh(lpGeo, lpMat, lpMats.length);
    for (let i = 0; i < lpMats.length; i++) lpMesh.setMatrixAt(i, lpMats[i]!);
    lpMesh.castShadow = false;
    lpMesh.receiveShadow = true;
    lpMesh.frustumCulled = false;
    scene.add(lpMesh);
  }

  // ---------------------------------------------------------------- 3. Galvanized Steel Guardrails (Leitschienen) w/ deeply anchored posts
  const railPos: number[] = [], railIdx: number[] = [];
  const railPosts: THREE.Matrix4[] = [];
  let guardrailSegs = 0;
  const STRIDE = 2;
  // Post extends 0.65 m below road level so it never floats on steep downhill shoulders
  const postGeo = new THREE.BoxGeometry(0.08, 1.35, 0.08).translate(0, 0.06, 0);

  for (const side of [-1, 1] as const) {
    let runStart = -1;
    const emitRun = (a: number, b: number) => {
      if (b - a < 5) return;
      for (let i = a; i < b; i += STRIDE) {
        const i2 = Math.min(b, i + STRIDE);
        const p1 = P[i]!, r1 = R[i]!;
        const p2 = P[i2 % N]!, r2 = R[i2 % N]!;
        const off = 3.72 * side;
        const x1 = p1.x + r1.x * off, z1 = p1.z + r1.z * off, y1 = p1.y;
        const x2 = p2.x + r2.x * off, z2 = p2.z + r2.z * off, y2 = p2.y;
        const bx = r1.x * side * 0.05, bz = r1.z * side * 0.05;
        const base = railPos.length / 3;
        railPos.push(
          x1, y1 + 0.44, z1,  x2, y2 + 0.44, z2,  x2, y2 + 0.74, z2,  x1, y1 + 0.74, z1,
          x1, y1 + 0.74, z1,  x2, y2 + 0.74, z2,  x2 + bx, y2 + 0.74, z2 + bz,  x1 + bx, y1 + 0.74, z1 + bz,
          x2 + bx, y2 + 0.44, z2 + bz,  x1 + bx, y1 + 0.44, z1 + bz,  x1 + bx, y1 + 0.74, z1 + bz,  x2 + bx, y2 + 0.74, z2 + bz,
        );
        for (let f = 0; f < 3; f++) {
          const v = base + f * 4;
          railIdx.push(v, v + 1, v + 2, v, v + 2, v + 3);
        }
        guardrailSegs++;
        q.setFromAxisAngle(up, Math.atan2(-r1.z, r1.x));
        railPosts.push(new THREE.Matrix4().compose(ps.set(x1 + bx, y1, z1 + bz), q, sc.set(1, 1, 1)));
      }
    };

    for (let i = 0; i < N; i += STRIDE) {
      const p = P[i]!, r = R[i]!;
      const probeX = p.x + r.x * side * 15;
      const probeZ = p.z + r.z * side * 15;
      const drop = p.y - demH(real, probeX, probeZ);
      const nearWallOrHouse = spatial.villageAt(i) >= 3 || spatial.blocked(p.x + r.x * side * 4.5, p.z + r.z * side * 4.5, 2.2);
      const needRail = drop >= 2.8 && !nearWallOrHouse;
      if (needRail && runStart < 0) runStart = i;
      else if (!needRail && runStart >= 0) { emitRun(runStart, i); runStart = -1; }
    }
    if (runStart >= 0) emitRun(runStart, N - 1);
  }

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaeb3b8, roughness: 0.48, metalness: 0.55, side: THREE.DoubleSide });
  if (railIdx.length) {
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
    rg.setIndex(railIdx);
    rg.computeVertexNormals();
    const rm = new THREE.Mesh(rg, steelMat);
    rm.castShadow = false;
    rm.receiveShadow = true;
    scene.add(rm);
  }
  if (railPosts.length) {
    const pm = new THREE.InstancedMesh(postGeo, steelMat, railPosts.length);
    for (let i = 0; i < railPosts.length; i++) pm.setMatrixAt(i, railPosts[i]!);
    pm.castShadow = false;
    pm.receiveShadow = true;
    pm.frustumCulled = false;
    scene.add(pm);
  }

  // ---------------------------------------------------------------- 4. Slim Village Street Lamps (planted at back of sidewalk)
  const lampPoleGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.036, 0.058, 6.2, 6).translate(0, 3.1, 0),
    new THREE.CylinderGeometry(0.026, 0.034, 1.35, 5).rotateZ(-1.18).translate(0.58, 6.28, 0),
    new THREE.BoxGeometry(0.42, 0.12, 0.20).translate(1.20, 6.44, 0),
  ]);
  const lampBulbGeo = new THREE.BoxGeometry(0.32, 0.04, 0.15).translate(1.20, 6.37, 0);
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x676d73, roughness: 0.58, metalness: 0.45 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0d4, emissive: 0xffc980, emissiveIntensity: 0.12, roughness: 0.4 });

  const lampMats: THREE.Matrix4[] = [];
  let lampAcc = 0, lampFlip = 1;
  for (let i = 0; i < N; i++) {
    lampAcc += stepM;
    if (lampAcc < 58) continue;
    if (spatial.villageAt(i) < 4) continue;
    lampAcc = 0;
    const p = P[i]!, r = R[i]!;
    const side = lampFlip;
    lampFlip = -lampFlip;
    const x = p.x + r.x * side * 4.82;
    const z = p.z + r.z * side * 4.82;
    if (spatial.blocked(x, z, 0.8)) continue;
    const y = Math.max(p.y + 0.06, meshH(x, z));
    const inAng = Math.atan2(-(-r.z * side), -r.x * side);
    q.setFromAxisAngle(up, inAng);
    lampMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.05, z), q, sc.set(1, 1, 1)));
  }
  if (lampMats.length) {
    const poles = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampMats.length);
    const bulbs = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampMats.length);
    for (let i = 0; i < lampMats.length; i++) {
      poles.setMatrixAt(i, lampMats[i]!);
      bulbs.setMatrixAt(i, lampMats[i]!);
    }
    poles.castShadow = bulbs.castShadow = false;
    poles.receiveShadow = true;
    poles.frustumCulled = bulbs.frustumCulled = false;
    scene.add(poles, bulbs);
  }

  // ---------------------------------------------------------------- 5. Rural Pasture Fences + Village Lattenzaun (Austrian Wooden Garden Fences)
  const fenceGeo = mergeGeometries([
    new THREE.BoxGeometry(0.10, 1.18, 0.10).translate(-2.0, 0.48, 0),
    new THREE.BoxGeometry(4.04, 0.09, 0.045).translate(0, 0.88, 0),
    new THREE.BoxGeometry(4.04, 0.09, 0.045).translate(0, 0.48, 0),
  ]);
  const picketParts: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(4.02, 0.06, 0.04).translate(0, 0.78, 0),
    new THREE.BoxGeometry(4.02, 0.06, 0.04).translate(0, 0.34, 0),
  ];
  for (let px = -1.85; px <= 1.86; px += 0.37) {
    picketParts.push(new THREE.BoxGeometry(0.11, 0.96, 0.035).translate(px, 0.50, 0.025));
  }
  const picketGeo = mergeGeometries(picketParts);
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6b563f, roughness: 0.95 });
  const picketMat = new THREE.MeshStandardMaterial({ color: 0x5c442d, roughness: 0.93 });

  const fenceMats: THREE.Matrix4[] = [];
  const picketMats: THREE.Matrix4[] = [];

  for (const side of [-1, 1] as const) {
    for (let i = 0; i < N; i += 2) {
      const vd = spatial.villageAt(i);
      const p1 = P[i]!, r1 = R[i]!;
      const p2 = P[(i + 2) % N]!, r2 = R[(i + 2) % N]!;
      if (vd >= 3) {
        // Austrian Lattenzaun ONLY along genuine front gardens (>= 2.8 m house setback on all 3 points, never blocking flush doors or commercial lawns!)
        const sub = Math.floor(i / 6);
        if ((sub * 13 + (side > 0 ? 3 : 7)) % 4 === 0) continue; // driveway gap
        const x1 = p1.x + r1.x * side * 5.15, z1 = p1.z + r1.z * side * 5.15;
        const x2 = p2.x + r2.x * side * 5.15, z2 = p2.z + r2.z * side * 5.15;
        const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
        if (
          spatial.blocked(mx, mz, 2.8) ||
          spatial.blocked(x1, z1, 2.8) ||
          spatial.blocked(x2, z2, 2.8) ||
          spatial.nearCommercial(mx, mz, 14.0) ||
          spatial.inLandmarkZone(mx, mz, 2.0)
        ) continue;
        const y1 = Math.min(p1.y + 0.35, Math.max(p1.y + 0.06, meshH(x1, z1)));
        const y2 = Math.min(p2.y + 0.35, Math.max(p2.y + 0.06, meshH(x2, z2)));
        if (Math.abs(y1 - p1.y) > 1.8) continue;
        const dx = x2 - x1, dz = z2 - z1, segL = Math.hypot(dx, dz);
        if (segL < 1) continue;
        q.setFromAxisAngle(up, -Math.atan2(dz, dx));
        picketMats.push(new THREE.Matrix4().compose(ps.set(mx, (y1 + y2) * 0.5 - 0.04, mz), q, sc.set(segL / 4.0, 0.95 + rng() * 0.08, 1)));
      } else if (vd === 0) {
        const block = Math.floor(i / 45);
        if ((block * 17 + (side > 0 ? 5 : 11)) % 5 > 1) continue;
        const x1 = p1.x + r1.x * side * 5.8, z1 = p1.z + r1.z * side * 5.8;
        const x2 = p2.x + r2.x * side * 5.8, z2 = p2.z + r2.z * side * 5.8;
        const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
        if (real.wood(mx, mz) || spatial.blocked(mx, mz, 2.5) || spatial.isKlause(i) || spatial.inLandmarkZone(mx, mz, 2.0)) continue;
        const y1 = meshH(x1, z1), y2 = meshH(x2, z2);
        if (Math.abs(y1 - p1.y) > 2.2) continue;
        const dx = x2 - x1, dz = z2 - z1, segL = Math.hypot(dx, dz);
        if (segL < 1) continue;
        q.setFromAxisAngle(up, -Math.atan2(dz, dx));
        fenceMats.push(new THREE.Matrix4().compose(ps.set(mx, (y1 + y2) * 0.5 - 0.08, mz), q, sc.set(segL / 4.0, 0.95 + rng() * 0.1, 1)));
      }
    }
  }
  if (fenceMats.length) {
    const fm = new THREE.InstancedMesh(fenceGeo, fenceMat, fenceMats.length);
    for (let i = 0; i < fenceMats.length; i++) fm.setMatrixAt(i, fenceMats[i]!);
    fm.castShadow = false;
    fm.receiveShadow = true;
    fm.frustumCulled = false;
    scene.add(fm);
  }
  if (picketMats.length) {
    const pm = new THREE.InstancedMesh(picketGeo, picketMat, picketMats.length);
    for (let i = 0; i < picketMats.length; i++) pm.setMatrixAt(i, picketMats[i]!);
    pm.castShadow = false;
    pm.receiveShadow = true;
    pm.frustumCulled = false;
    scene.add(pm);
  }

  // ---------------------------------------------------------------- 6. Crisp Austrian Ortstafeln & Ortsende Signs
  // s=130 leaving Mödling -> authentic red-slashed Ortsende; s=28650 returning -> Mödling entrance Ortstafel
  const TOWNS: [s: number, name: string, exit: boolean][] = [
    [130, 'Mödling', true],
    [4195, 'Gumpoldskirchen', false],
    [7740, 'Pfaffstätten', false],
    [9220, 'Baden', false],
    [14250, 'Siegenfeld', false],
    [18020, 'Sittendorf', false],
    [22820, 'Gaaden', false],
    [25300, 'Hinterbrühl', false],
    [28650, 'Mödling', false],
  ];
  // 1024x512 atlas (3 cols x 3 rows of ~341x170 crisp enamel plates)
  const [sc2, sg2] = canvas2d(1024, 512);
  const CW = 1024 / 3, CH = 512 / 3;
  TOWNS.forEach(([, name, isExit], idx) => {
    const colIdx = idx % 3, rowIdx = Math.floor(idx / 3);
    const ox = colIdx * CW, oy = rowIdx * CH;
    sg2.fillStyle = '#f4f2ea';
    sg2.fillRect(ox + 3, oy + 3, CW - 6, CH - 6);
    // Thick authentic Austrian royal-blue double border & crisp dark text (resists sun glare!)
    sg2.strokeStyle = '#0f3c84';
    sg2.lineWidth = 13;
    sg2.strokeRect(ox + 14, oy + 14, CW - 28, CH - 28);
    sg2.fillStyle = '#0a0d12';
    const fontSize = name.length > 12 ? 33 : name.length > 9 ? 41 : 47;
    sg2.font = `bold ${fontSize}px -apple-system, Helvetica Neue, Arial, sans-serif`;
    sg2.textAlign = 'center';
    sg2.textBaseline = 'middle';
    sg2.fillText(name, ox + CW * 0.5, oy + CH * 0.52);
    if (isExit) {
      sg2.strokeStyle = '#c8261e';
      sg2.lineWidth = 14;
      sg2.beginPath();
      sg2.moveTo(ox + 26, oy + CH - 24);
      sg2.lineTo(ox + CW - 26, oy + 24);
      sg2.stroke();
    }
  });
  const signTex = new THREE.CanvasTexture(sc2);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = GL.maxAniso;
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78 });
  const signBackMat = new THREE.MeshStandardMaterial({ color: 0x8a8f95, roughness: 0.65, metalness: 0.35 });

  const signPos: number[] = [], signUv: number[] = [], signIdx: number[] = [];
  const signPosts: THREE.Matrix4[] = [];
  const signPostGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.036, 0.042, 2.5, 6).translate(-0.58, 1.2, -0.03),
    new THREE.CylinderGeometry(0.036, 0.042, 2.5, 6).translate(0.58, 1.2, -0.03),
    new THREE.BoxGeometry(1.64, 0.84, 0.035).translate(0, 2.12, -0.02),
  ]);

  const pose = { p: new V3(), t: new V3(), r: new V3() };
  TOWNS.forEach(([sPos], idx) => {
    road.at(sPos, pose);
    const x = pose.p.x + pose.r.x * 4.35;
    const z = pose.p.z + pose.r.z * 4.35;
    if (spatial.blocked(x, z, 0.7)) return;
    const y = Math.max(pose.p.y - 0.1, meshH(x, z));
    const yaw = Math.atan2(-pose.t.x * 0.95 - pose.r.x * 0.25, -pose.t.z * 0.95 - pose.r.z * 0.25);
    q.setFromAxisAngle(up, yaw);
    signPosts.push(new THREE.Matrix4().compose(ps.set(x, y - 0.05, z), q, sc.set(1, 1, 1)));

    const hw = 0.80, hh = 0.40, cy = y + 2.07;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const rx = c * hw, rz = -s * hw;
    const fnx = s * 0.01, fnz = c * 0.01;
    const colIdx = idx % 3, rowIdx = Math.floor(idx / 3);
    const u0 = colIdx / 3 + 0.004, u1 = (colIdx + 1) / 3 - 0.004;
    const v1 = 1 - rowIdx / 3 - 0.004, v0 = 1 - (rowIdx + 1) / 3 + 0.004;
    const b = signPos.length / 3;
    signPos.push(
      x - rx + fnx, cy - hh, z - rz + fnz,
      x + rx + fnx, cy - hh, z + rz + fnz,
      x + rx + fnx, cy + hh, z + rz + fnz,
      x - rx + fnx, cy + hh, z - rz + fnz,
    );
    signUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    signIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });

  if (signPosts.length) {
    const spm = new THREE.InstancedMesh(signPostGeo, signBackMat, signPosts.length);
    for (let i = 0; i < signPosts.length; i++) spm.setMatrixAt(i, signPosts[i]!);
    spm.castShadow = false;
    spm.receiveShadow = true;
    spm.frustumCulled = false;
    scene.add(spm);

    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(signPos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(signUv, 2));
    sg.setIndex(signIdx);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, signMat);
    sm.castShadow = false;
    sm.receiveShadow = true;
    scene.add(sm);
  }

  // ---------------------------------------------------------------- 7. Iconic Austrian Road Furniture & Signage
  // A. Red-and-White Chevron Curve Boards (Richtungstafeln / Kurvenpfeile) along the outside of sharp bends!
  // Separate left & right textures (never negative scale.x which inverts normals/winding!)
  const makeChevTex = (pointRight: boolean) => {
    const [chc, chg] = canvas2d(128, 128);
    chg.fillStyle = '#f2f0e8';
    chg.fillRect(0, 0, 128, 128);
    chg.save();
    if (pointRight) { chg.translate(128, 0); chg.scale(-1, 1); }
    chg.fillStyle = '#cf241c';
    chg.beginPath();
    chg.moveTo(88, 0); chg.lineTo(128, 0); chg.lineTo(68, 64); chg.lineTo(128, 128); chg.lineTo(88, 128); chg.lineTo(28, 64); chg.closePath();
    chg.fill();
    chg.beginPath();
    chg.moveTo(22, 0); chg.lineTo(62, 0); chg.lineTo(2, 64); chg.lineTo(62, 128); chg.lineTo(22, 128); chg.lineTo(-38, 64); chg.closePath();
    chg.fill();
    chg.restore();
    chg.strokeStyle = '#1d1f24'; chg.lineWidth = 4; chg.strokeRect(2, 2, 124, 124);
    const t = new THREE.CanvasTexture(chc);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = GL.maxAniso;
    return t;
  };
  const chevLeftMat = new THREE.MeshStandardMaterial({ map: makeChevTex(false), roughness: 0.65 });
  const chevRightMat = new THREE.MeshStandardMaterial({ map: makeChevTex(true), roughness: 0.65 });
  const chevBoardGeo = new THREE.BoxGeometry(0.68, 0.68, 0.04).translate(0, 1.38, 0);
  const chevPostGeo = new THREE.CylinderGeometry(0.032, 0.036, 1.75, 6).translate(0, 0.78, -0.03);
  const chevLeftMats: THREE.Matrix4[] = [];
  const chevRightMats: THREE.Matrix4[] = [];
  const chevPostMats: THREE.Matrix4[] = [];

  // Strictly rural/mountain genuinely sharp bends ONLY (NEVER inside villages or on mild 14° sweepers!)
  const bendCross = (idx: number): number => {
    const tP = T[(idx - 12 + N) % N]!, tN = T[(idx + 12) % N]!;
    return tP.x * tN.z - tP.z * tN.x;
  };
  for (let i = 0; i < N; i += 6) {
    if (spatial.villageAt(i) >= 3) continue; // never plant curve chevrons on village sidewalks or in front of houses!
    const crossY = bendCross(i);
    const turn = Math.abs(crossY);
    if (turn < 0.42) continue;
    // Require a consistent sustained bend (BOTH adjacent samples turn the same direction) so brief S-kinks never spawn lone foreground chevrons!
    const cPrev = bendCross((i - 6 + N) % N), cNext = bendCross((i + 6) % N);
    const samePrev = Math.sign(cPrev) === Math.sign(crossY) && Math.abs(cPrev) >= 0.34;
    const sameNext = Math.sign(cNext) === Math.sign(crossY) && Math.abs(cNext) >= 0.34;
    if (!samePrev || !sameNext) continue;

    const turnRight = crossY > 0;
    const outSide = turnRight ? -1 : 1; // outside of a right bend is left (-1); outside of a left bend is right (+1)
    const p = P[i]!, r = R[i]!, t = T[i]!;
    const x = p.x + r.x * outSide * 4.38;
    const z = p.z + r.z * outSide * 4.38;
    if (spatial.blocked(x, z, 1.0) || spatial.inLandmarkZone(x, z, 2.0)) continue;
    const y = Math.max(p.y - 0.14, meshH(x, z));
    const yaw = Math.atan2(-t.x * 0.88 - r.x * outSide * 0.35, -t.z * 0.88 - r.z * outSide * 0.35);
    q.setFromAxisAngle(up, yaw);
    const mat = new THREE.Matrix4().compose(ps.set(x, y - 0.08, z), q, sc.set(1, 1, 1));
    chevPostMats.push(mat);
    if (turnRight) chevRightMats.push(mat);
    else chevLeftMats.push(mat);
  }
  const emitChevs = (mats: THREE.Matrix4[], mat: THREE.Material) => {
    if (!mats.length) return;
    const m = new THREE.InstancedMesh(chevBoardGeo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) m.setMatrixAt(i, mats[i]!);
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false;
    scene.add(m);
  };
  emitChevs(chevLeftMats, chevLeftMat);
  emitChevs(chevRightMats, chevRightMat);
  if (chevPostMats.length) {
    const cpm = new THREE.InstancedMesh(chevPostGeo, signBackMat, chevPostMats.length);
    for (let i = 0; i < chevPostMats.length; i++) cpm.setMatrixAt(i, chevPostMats[i]!);
    cpm.castShadow = false; cpm.receiveShadow = true; cpm.frustumCulled = false;
    scene.add(cpm);
  }
  const chevCount = chevPostMats.length;

  // B. Blue-and-White Austrian Landesstraße Kilometer/Hectometer Posts (every 200 m on right shoulder)
  const [kmc, kmg] = canvas2d(64, 128);
  kmg.fillStyle = '#ece9df';
  kmg.fillRect(0, 0, 64, 128);
  kmg.fillStyle = '#154d96';
  kmg.fillRect(0, 0, 64, 48);
  kmg.fillStyle = '#f2f0e8';
  kmg.font = 'bold 20px -apple-system, Helvetica Neue, Arial, sans-serif';
  kmg.textAlign = 'center';
  kmg.textBaseline = 'middle';
  kmg.fillText('L151', 32, 24);
  kmg.fillStyle = '#1a1d22';
  kmg.font = 'bold 22px -apple-system, Helvetica Neue, Arial, sans-serif';
  kmg.fillText('km', 32, 78);
  const kmTex = new THREE.CanvasTexture(kmc);
  kmTex.colorSpace = THREE.SRGBColorSpace;
  const kmGeo = new THREE.BoxGeometry(0.16, 0.62, 0.08).translate(0, 0.28, 0);
  const kmMats: THREE.Matrix4[] = [];
  for (let s = 200; s < len - 100; s += 200) {
    road.at(s, pose);
    const x = pose.p.x + pose.r.x * 4.05, z = pose.p.z + pose.r.z * 4.05;
    if (spatial.blocked(x, z, 0.9)) continue;
    const y = Math.max(pose.p.y - 0.14, meshH(x, z));
    q.setFromAxisAngle(up, Math.atan2(-pose.t.x, -pose.t.z));
    kmMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.04, z), q, sc.set(1, 1, 1)));
  }
  if (kmMats.length) {
    const kmm = new THREE.InstancedMesh(kmGeo, new THREE.MeshStandardMaterial({ map: kmTex, roughness: 0.72 }), kmMats.length);
    for (let i = 0; i < kmMats.length; i++) kmm.setMatrixAt(i, kmMats[i]!);
    kmm.castShadow = false; kmm.receiveShadow = true; kmm.frustumCulled = false;
    scene.add(kmm);
  }

  // C. Real Austrian Road Signs (50 speed limit, Vorrangstraße diamond, 8% steep warning, Brown Weinstraße / Klause tourism signs)
  const [trc, trg] = canvas2d(512, 256);
  // 0 (0,0): Red-rimmed 50 speed limit
  trg.fillStyle = '#f2f0e8'; trg.beginPath(); trg.arc(64, 64, 56, 0, 6.283); trg.fill();
  trg.strokeStyle = '#cf241c'; trg.lineWidth = 14; trg.beginPath(); trg.arc(64, 64, 50, 0, 6.283); trg.stroke();
  trg.fillStyle = '#12151a'; trg.font = 'bold 48px -apple-system, Helvetica Neue, Arial, sans-serif';
  trg.textAlign = 'center'; trg.textBaseline = 'middle'; trg.fillText('50', 64, 66);
  // 1 (128,0): Yellow Austrian Vorrangstraße diamond
  trg.save(); trg.translate(192, 64); trg.rotate(Math.PI / 4);
  trg.fillStyle = '#f2f0e8'; trg.fillRect(-40, -40, 80, 80);
  trg.fillStyle = '#e5a916'; trg.fillRect(-30, -30, 60, 60);
  trg.strokeStyle = '#14171c'; trg.lineWidth = 3; trg.strokeRect(-40, -40, 80, 80);
  trg.restore();
  // 2 (256,0): Red-bordered Austrian 8% Steigung/Gefälle warning triangle
  trg.fillStyle = '#f2f0e8'; trg.beginPath(); trg.moveTo(320, 12); trg.lineTo(374, 114); trg.lineTo(266, 114); trg.closePath(); trg.fill();
  trg.strokeStyle = '#cf241c'; trg.lineWidth = 11; trg.stroke();
  trg.fillStyle = '#14171c'; trg.font = 'bold 28px -apple-system, Helvetica Neue, Arial, sans-serif';
  trg.fillText('8%', 320, 88);
  // 3 (384,0): Austrian green Radroute sign
  trg.fillStyle = '#1e6e36'; trg.fillRect(392, 24, 112, 80);
  trg.strokeStyle = '#f2f0e8'; trg.lineWidth = 5; trg.strokeRect(398, 30, 100, 68);
  trg.fillStyle = '#f2f0e8'; trg.font = 'bold 18px -apple-system, Helvetica Neue, Arial, sans-serif';
  trg.fillText('RADROUTE', 448, 56); trg.font = 'bold 15px -apple-system, sans-serif'; trg.fillText('WEINSTRASSE', 448, 78);
  // 4 (0,128..256): Brown-white Austrian heritage sign "Thermenlinie Weinstraße"
  trg.fillStyle = '#5c3c22'; trg.fillRect(8, 144, 240, 96);
  trg.strokeStyle = '#f2ede2'; trg.lineWidth = 5; trg.strokeRect(16, 152, 224, 80);
  trg.fillStyle = '#f2ede2'; trg.font = 'bold 22px -apple-system, Helvetica Neue, Arial, sans-serif';
  trg.fillText('THERMENLINIE', 128, 178); trg.fillText('WEINSTRASSE', 128, 208);
  // 5 (256,128..256): Brown-white heritage sign "Mödlinger Klause"
  trg.fillStyle = '#5c3c22'; trg.fillRect(264, 144, 240, 96);
  trg.strokeStyle = '#f2ede2'; trg.lineWidth = 5; trg.strokeRect(272, 152, 224, 80);
  trg.fillStyle = '#f2ede2'; trg.font = 'bold 22px -apple-system, Helvetica Neue, Arial, sans-serif';
  trg.fillText('MÖDLINGER', 384, 178); trg.fillText('KLAUSE', 384, 208);

  const trTex = new THREE.CanvasTexture(trc);
  trTex.colorSpace = THREE.SRGBColorSpace;
  trTex.anisotropy = GL.maxAniso;
  const trMat = new THREE.MeshStandardMaterial({ map: trTex, alphaTest: 0.35, roughness: 0.72, side: THREE.FrontSide });
  const trPostGeo = new THREE.CylinderGeometry(0.032, 0.036, 2.35, 6).translate(0, 1.12, -0.02);

  const TRAFFIC_PLACEMENTS: [s: number, kind: number, hw: number, hh: number][] = [
    [1020, 2, 0.38, 0.38],  // 8% steep climb out of Mödling onto Weinstraße
    [1520, 4, 0.72, 0.32],  // Thermenlinie Weinstraße heritage sign before hairpin
    [2280, 3, 0.42, 0.30],  // Radroute Weinstraße sign
    [3700, 2, 0.38, 0.38],  // 8% descent into Gumpoldskirchen
    [4180, 0, 0.34, 0.34],  // 50 speed limit entering Gumpoldskirchen
    [4260, 1, 0.34, 0.34],  // Vorrangstraße diamond
    [6580, 2, 0.38, 0.38],  // 8% vineyard climb near Pfaffstätten
    [7715, 0, 0.34, 0.34],  // 50 entering Pfaffstätten
    [9200, 1, 0.34, 0.34],  // Vorrangstraße Baden
    [12980, 2, 0.38, 0.38], // 8% descent after Siegenfeld
    [18000, 0, 0.34, 0.34], // 50 entering Sittendorf
    [22800, 0, 0.34, 0.34], // 50 entering Gaaden
    [25280, 0, 0.34, 0.34], // 50 entering Hinterbrühl
    [28000, 5, 0.72, 0.32], // Mödlinger Klause heritage sign entering the gorge!
    [28630, 1, 0.34, 0.34], // Vorrangstraße Mödling
  ];
  const trPos: number[] = [], trUv: number[] = [], trIdx: number[] = [];
  const trBackPos: number[] = [], trBackIdx: number[] = [];
  const trPosts: THREE.Matrix4[] = [];
  for (const [sPos, kind, hw, hh] of TRAFFIC_PLACEMENTS) {
    road.at(sPos, pose);
    const x = pose.p.x + pose.r.x * 4.25, z = pose.p.z + pose.r.z * 4.25;
    if (spatial.blocked(x, z, 0.7)) continue;
    const y = Math.max(pose.p.y - 0.1, meshH(x, z));
    const yaw = Math.atan2(-pose.t.x * 0.94 - pose.r.x * 0.25, -pose.t.z * 0.94 - pose.r.z * 0.25);
    q.setFromAxisAngle(up, yaw);
    trPosts.push(new THREE.Matrix4().compose(ps.set(x, y - 0.05, z), q, sc.set(1, 1, 1)));
    const cy = y + 2.15, c = Math.cos(yaw), s = Math.sin(yaw);
    const rx = c * hw, rz = -s * hw, fnx = s * 0.015, fnz = c * 0.015;
    let u0 = 0, u1 = 0.25, v0 = 0.5, v1 = 1;
    if (kind < 4) { u0 = kind * 0.25 + 0.005; u1 = (kind + 1) * 0.25 - 0.005; v0 = 0.505; v1 = 0.995; }
    else if (kind === 4) { u0 = 0.005; u1 = 0.495; v0 = 0.005; v1 = 0.495; }
    else { u0 = 0.505; u1 = 0.995; v0 = 0.005; v1 = 0.495; }
    const b = trPos.length / 3;
    trPos.push(x - rx + fnx, cy - hh, z - rz + fnz, x + rx + fnx, cy - hh, z + rz + fnz, x + rx + fnx, cy + hh, z + rz + fnz, x - rx + fnx, cy + hh, z - rz + fnz);
    trUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    trIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    // Solid metal backing plate facing rearward so traffic signs never show mirrored text from behind!
    const bx = -s * 0.008, bz = -c * 0.008;
    const bhw = hw * 0.88, bhh = hh * 0.88;
    const brx = c * bhw, brz = -s * bhw;
    const bb = trBackPos.length / 3;
    trBackPos.push(x + brx + bx, cy - bhh, z + brz + bz, x - brx + bx, cy - bhh, z - brz + bz, x - brx + bx, cy + bhh, z - brz + bz, x + brx + bx, cy + bhh, z + brz + bz);
    trBackIdx.push(bb, bb + 1, bb + 2, bb, bb + 2, bb + 3);
  }
  if (trPosts.length) {
    const tpm = new THREE.InstancedMesh(trPostGeo, signBackMat, trPosts.length);
    for (let i = 0; i < trPosts.length; i++) tpm.setMatrixAt(i, trPosts[i]!);
    tpm.castShadow = false; tpm.receiveShadow = true; tpm.frustumCulled = false;
    scene.add(tpm);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(trPos, 3));
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(trUv, 2));
    tg.setIndex(trIdx);
    tg.computeVertexNormals();
    const tm = new THREE.Mesh(tg, trMat);
    tm.castShadow = false; tm.receiveShadow = true;
    const tbg = new THREE.BufferGeometry();
    tbg.setAttribute('position', new THREE.Float32BufferAttribute(trBackPos, 3));
    tbg.setIndex(trBackIdx);
    tbg.computeVertexNormals();
    const tbm = new THREE.Mesh(tbg, signBackMat);
    tbm.castShadow = false; tbm.receiveShadow = true;
    scene.add(tm, tbm);
  }

  // D. Iconic Lower Austrian Heurigen / Buschenschank "Ausg'steckt" Pine-Bough Signs (painted plaque + multi-sprig Föhrenbuschen + red-white-red ribbons!)
  const [hc2, hg2] = canvas2d(256, 128);
  hg2.fillStyle = '#4e331e';
  hg2.fillRect(0, 0, 256, 128);
  hg2.strokeStyle = '#efe8d8'; hg2.lineWidth = 6; hg2.strokeRect(8, 8, 240, 112);
  // Austrian red-white-red corner ribbon accent
  hg2.fillStyle = '#c8241d'; hg2.fillRect(14, 14, 228, 12);
  hg2.fillStyle = '#f2f0e8'; hg2.fillRect(14, 26, 228, 10);
  hg2.fillStyle = '#c8241d'; hg2.fillRect(14, 36, 228, 12);
  hg2.fillStyle = '#f6f0e2';
  hg2.font = 'bold 28px Georgia, serif';
  hg2.textAlign = 'center'; hg2.textBaseline = 'middle';
  hg2.fillText('HEURIGER', 128, 72);
  hg2.font = 'italic bold 21px Georgia, serif';
  hg2.fillStyle = '#f0d49a';
  hg2.fillText("AUSG'STECKT", 128, 101);
  const heurigenSignTex = new THREE.CanvasTexture(hc2);
  heurigenSignTex.colorSpace = THREE.SRGBColorSpace;
  heurigenSignTex.anisotropy = GL.maxAniso;

  const heurigenWoodGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.055, 0.068, 2.75, 6).translate(0, 1.35, 0),
    new THREE.CylinderGeometry(0.036, 0.044, 1.35, 5).rotateZ(-0.92).translate(0.55, 2.65, 0),
    new THREE.BoxGeometry(0.95, 0.06, 0.06).translate(0.52, 2.28, 0),
  ]);
  const heurigenPlaqueGeo = new THREE.BoxGeometry(0.92, 0.46, 0.05).translate(0.54, 1.98, 0);
  // Multi-sprig evergreen Föhrenbuschen (5 radiating pine-needle sprig cones) + red-white ribbon
  const heurigenBushGeo = mergeGeometries([
    new THREE.ConeGeometry(0.22, 0.56, 6).rotateZ(-0.65).translate(1.06, 2.94, 0),
    new THREE.ConeGeometry(0.20, 0.52, 6).rotateZ(-1.20).translate(1.18, 2.76, 0.14),
    new THREE.ConeGeometry(0.20, 0.52, 6).rotateZ(-1.20).translate(1.18, 2.76, -0.14),
    new THREE.ConeGeometry(0.18, 0.48, 6).rotateZ(-0.20).translate(0.94, 3.04, 0.12),
    new THREE.ConeGeometry(0.18, 0.48, 6).rotateZ(-0.20).translate(0.94, 3.04, -0.12),
  ]);
  const heurigenRibbonGeo = mergeGeometries([
    new THREE.BoxGeometry(0.06, 0.42, 0.03).rotateZ(0.12).translate(0.96, 2.52, 0.06),
    new THREE.BoxGeometry(0.06, 0.36, 0.03).rotateZ(-0.14).translate(1.06, 2.54, -0.06),
  ]);
  const heurigenMats: THREE.Matrix4[] = [];
  for (const sPos of [4174, 4235, 4380, 4560, 4720, 7790, 7950, 8160, 29120]) {
    road.at(sPos, pose);
    const side = sPos % 2 === 0 ? 1 : -1;
    const x = pose.p.x + pose.r.x * side * 5.2, z = pose.p.z + pose.r.z * side * 5.2;
    if (spatial.blocked(x, z, 0.6)) continue;
    const y = Math.max(pose.p.y + 0.06, meshH(x, z));
    q.setFromAxisAngle(up, Math.atan2(-(-pose.r.z * side), -pose.r.x * side));
    heurigenMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.05, z), q, sc.set(1, 1, 1)));
  }
  if (heurigenMats.length) {
    const hwm = new THREE.InstancedMesh(heurigenWoodGeo, new THREE.MeshStandardMaterial({ color: 0x5c4128, roughness: 0.92 }), heurigenMats.length);
    const hpm = new THREE.InstancedMesh(heurigenPlaqueGeo, new THREE.MeshStandardMaterial({ map: heurigenSignTex, roughness: 0.72 }), heurigenMats.length);
    const hbm = new THREE.InstancedMesh(heurigenBushGeo, new THREE.MeshStandardMaterial({ color: 0x24461e, roughness: 0.94 }), heurigenMats.length);
    const hrm = new THREE.InstancedMesh(heurigenRibbonGeo, new THREE.MeshStandardMaterial({ color: 0xc8241d, roughness: 0.75 }), heurigenMats.length);
    for (let i = 0; i < heurigenMats.length; i++) {
      hwm.setMatrixAt(i, heurigenMats[i]!);
      hpm.setMatrixAt(i, heurigenMats[i]!);
      hbm.setMatrixAt(i, heurigenMats[i]!);
      hrm.setMatrixAt(i, heurigenMats[i]!);
    }
    for (const m of [hwm, hpm, hbm, hrm]) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  }

  // E. Pale Sandstone Baroque Wayside Shrines (Bildstöcke / Marterl) along vineyard climbs & country bends
  const shrineStoneGeo = mergeGeometries([
    new THREE.BoxGeometry(0.92, 0.28, 0.92).translate(0, 0.14, 0),
    new THREE.BoxGeometry(0.56, 0.68, 0.56).translate(0, 0.62, 0),
    new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8).translate(0, 1.65, 0),
    new THREE.BoxGeometry(0.64, 0.72, 0.64).translate(0, 2.68, 0),
    new THREE.ConeGeometry(0.54, 0.48, 4).rotateY(Math.PI / 4).translate(0, 3.26, 0),
  ]);
  const shrineCrossGeo = mergeGeometries([
    new THREE.BoxGeometry(0.05, 0.48, 0.05).translate(0, 3.68, 0),
    new THREE.BoxGeometry(0.28, 0.05, 0.05).translate(0, 3.78, 0),
  ]);
  const shrineMats: THREE.Matrix4[] = [];
  for (const sPos of [1690, 3120, 6280, 11400, 14680, 19800, 22450]) {
    road.at(sPos, pose);
    const side = sPos % 3 === 0 ? -1 : 1;
    const x = pose.p.x + pose.r.x * side * 6.2, z = pose.p.z + pose.r.z * side * 6.2;
    if (spatial.blocked(x, z, 1.2)) continue;
    const y = meshH(x, z);
    q.setFromAxisAngle(up, Math.atan2(-pose.t.x, -pose.t.z));
    shrineMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.12, z), q, sc.set(1, 1, 1)));
  }
  if (shrineMats.length) {
    const ssm = new THREE.InstancedMesh(shrineStoneGeo, new THREE.MeshStandardMaterial({ color: 0xc9c0ae, roughness: 0.94 }), shrineMats.length);
    const scm = new THREE.InstancedMesh(shrineCrossGeo, new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.6, metalness: 0.5 }), shrineMats.length);
    for (let i = 0; i < shrineMats.length; i++) { ssm.setMatrixAt(i, shrineMats[i]!); scm.setMatrixAt(i, shrineMats[i]!); }
    ssm.castShadow = scm.castShadow = false; ssm.receiveShadow = scm.receiveShadow = true;
    ssm.frustumCulled = scm.frustumCulled = false;
    scene.add(ssm, scm);
  }

  // F. Traditional Austrian Wooden Village Bus Shelters (Wartehäuschen) at key village stops
  const shelterWoodGeo = mergeGeometries([
    new THREE.BoxGeometry(3.4, 2.25, 0.12).translate(0, 1.12, -0.78),  // back timber wall
    new THREE.BoxGeometry(0.12, 2.25, 1.55).translate(-1.66, 1.12, 0), // left wall
    new THREE.BoxGeometry(0.12, 2.25, 1.55).translate(1.66, 1.12, 0),  // right wall
    new THREE.BoxGeometry(2.8, 0.08, 0.42).translate(0, 0.48, -0.45),  // bench
  ]);
  const shelterRoofGeo = new THREE.BoxGeometry(3.85, 0.16, 2.15).rotateX(0.18).translate(0, 2.38, 0.06);
  const shelterMats: THREE.Matrix4[] = [];
  for (const sPos of [4490, 18480, 23260, 26060]) {
    road.at(sPos, pose);
    const x = pose.p.x + pose.r.x * 5.85, z = pose.p.z + pose.r.z * 5.85;
    if (spatial.blocked(x, z, 2.0)) continue;
    const y = Math.max(pose.p.y + 0.06, meshH(x, z));
    q.setFromAxisAngle(up, Math.atan2(-pose.r.x, -pose.r.z));
    shelterMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.05, z), q, sc.set(1, 1, 1)));
  }
  if (shelterMats.length) {
    const swm = new THREE.InstancedMesh(shelterWoodGeo, new THREE.MeshStandardMaterial({ color: 0x624830, roughness: 0.93 }), shelterMats.length);
    const srm = new THREE.InstancedMesh(shelterRoofGeo, new THREE.MeshStandardMaterial({ color: 0x8e4730, roughness: 0.86 }), shelterMats.length);
    for (let i = 0; i < shelterMats.length; i++) { swm.setMatrixAt(i, shelterMats[i]!); srm.setMatrixAt(i, shelterMats[i]!); }
    swm.castShadow = srm.castShadow = false; swm.receiveShadow = srm.receiveShadow = true;
    swm.frustumCulled = srm.frustumCulled = false;
    scene.add(swm, srm);
  }

  return {
    leitpfloecke: lpMats.length,
    chevrons: chevCount,
    kmPosts: kmMats.length,
    trafficSigns: trPosts.length,
    heurigenSigns: heurigenMats.length,
    shrines: shrineMats.length,
    busShelters: shelterMats.length,
    guardrailSegs,
    streetLamps: lampMats.length,
    sidewalkSegs,
    fenceSegs: fenceMats.length + picketMats.length,
    villageSigns: signPosts.length,
  };
}
