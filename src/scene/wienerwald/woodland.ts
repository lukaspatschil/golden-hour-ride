import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas2d, fbm, U } from '../util';
import type { RealCourse } from '../real-course';
import type { Road } from '../road';
import type { Terrain } from '../terrain';
import type { SpatialIndex } from './spatial';
import { hook, makeRng } from './rng';

const V3 = THREE.Vector3;

export interface WoodlandResult {
  beeches: number;
  blackPines: number;
  undergrowth: number;
}

/** Authentic mixed Wienerwald woodland:
 *  - Rotbuche (European Beech): pale silver-grey smooth bark + high-res 512x512 organic beech leaves (zero quad-edge clipping)
 *  - Schwarzföhre (Austrian Black Pine): lush flat-topped umbrella needle cloud (Schirmkrone), never spiky palm sticks
 *  - Mid/far ridge woodland pass populating distant wooded hills (220..1,400 m) with zero shadow cost
 *  - Village garden trees & bright sunlit shrubs + forest-edge undergrowth */
export function buildWoodland(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, spatial: SpatialIndex): WoodlandResult {
  const rng = makeRng(7310912);
  const { meshH, X0, Z0, X1, Z1 } = terrain;

  // ---------------------------------------------------------------- 1. Crisp 512x512 Foliage & Bark Textures
  // European Beech (Rotbuche): fine individual leaves strictly inside soft irregular circle (r <= 212/256 -> ZERO straight quad clipping!)
  const [bc, bg] = canvas2d(512, 512);
  bg.strokeStyle = 'rgba(72,68,60,0.45)';
  bg.lineCap = 'round';
  for (let b = 0; b < 5; b++) {
    const ang = -1.57 + (b - 2) * 0.4;
    bg.lineWidth = 4;
    bg.beginPath();
    bg.moveTo(256, 400);
    bg.lineTo(256 + Math.cos(ang) * 140, 400 + Math.sin(ang) * 150);
    bg.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    const a = rng() * 6.283;
    // Irregular organic lobe radius well inside 256 px half-size
    const lobe = 186 + Math.sin(a * 5 + 0.7) * 18 + Math.cos(a * 3 - 0.4) * 12;
    const r = Math.pow(rng(), 0.58) * lobe;
    const x = 256 + Math.cos(a) * r;
    const y = 256 + Math.sin(a) * r * 0.92;
    const rim = Math.min(1, r / 195);
    const l = (20 + rim * 28 + rng() * 34) | 0;
    bg.fillStyle = `rgb(${(l * 0.78) | 0},${l + 28},${(l * 0.36) | 0})`;
    bg.beginPath();
    bg.ellipse(x, y, 5 + rng() * 7.5, 3 + rng() * 4.5, rng() * 3.14, 0, 6.283);
    bg.fill();
  }
  const beechTex = new THREE.CanvasTexture(bc);
  beechTex.colorSpace = THREE.SRGBColorSpace;
  beechTex.anisotropy = 4;

  // Austrian Black Pine (Schwarzföhre): lush, dense, irregular cloud of dark pine-needle clusters (NO radiating palm-tree spokes!)
  const [pc, pg] = canvas2d(512, 512);
  // Subtle dark pine bough core
  for (let c = 0; c < 22; c++) {
    const ca = rng() * 6.283;
    const cr = Math.pow(rng(), 0.65) * 145;
    const cx = 256 + Math.cos(ca) * cr;
    const cy = 256 + Math.sin(ca) * cr * 0.85;
    const subR = 36 + rng() * 42;
    for (let k = 0; k < 110; k++) {
      const na = rng() * 6.283;
      const nr = Math.sqrt(rng()) * subR;
      const nx = cx + Math.cos(na) * nr;
      const ny = cy + Math.sin(na) * nr * 0.86;
      const distEdge = Math.hypot(nx - 256, ny - 256);
      if (distEdge > 218) continue;
      const v = 16 + (rng() * 28 | 0);
      pg.strokeStyle = `rgb(${(v * 0.62) | 0},${v + 24},${(v * 0.50) | 0})`;
      pg.lineWidth = 2.6 + rng() * 2.2;
      pg.beginPath();
      pg.moveTo(nx, ny);
      pg.lineTo(nx + Math.cos(na) * (7 + rng() * 9), ny + Math.sin(na) * (7 + rng() * 9));
      pg.stroke();
    }
  }
  const pineTex = new THREE.CanvasTexture(pc);
  pineTex.colorSpace = THREE.SRGBColorSpace;
  pineTex.anisotropy = 4;

  // Soft cool medium-grey European beech (Rotbuche) bark (smooth lichen-dappled grey, NOT stark birch stripes!)
  const makeBarkTex = (base: string, streak: string, pale: boolean) => {
    const [tc, tg] = canvas2d(128, 256);
    tg.fillStyle = base;
    tg.fillRect(0, 0, 128, 256);
    if (pale) {
      // Soft lichen & organic grey mottling typical of smooth Rotbuche trunks
      for (let i = 0; i < 220; i++) {
        const l = 90 + (rng() * 24 | 0);
        tg.fillStyle = `rgba(${l},${l - 1},${l - 4},0.22)`;
        tg.beginPath();
        tg.ellipse(rng() * 128, rng() * 256, 6 + rng() * 14, 10 + rng() * 22, 0, 0, 6.283);
        tg.fill();
      }
      // Very faint subtle vertical bark shading & thin lenticels
      for (let i = 0; i < 90; i++) {
        tg.fillStyle = streak;
        tg.fillRect(rng() * 128, rng() * 256, 6 + rng() * 12, 1.5);
      }
      const gr = tg.createLinearGradient(0, 200, 0, 256);
      gr.addColorStop(0, 'rgba(42,54,24,0)');
      gr.addColorStop(1, 'rgba(38,48,22,0.52)');
      tg.fillStyle = gr;
      tg.fillRect(0, 200, 128, 56);
    } else {
      for (let i = 0; i < 420; i++) {
        tg.fillStyle = streak;
        tg.fillRect(rng() * 128, rng() * 256, 2 + rng() * 5, 14 + rng() * 44);
      }
      for (let i = 0; i < 200; i++) {
        const l = 72 + (rng() * 34 | 0);
        tg.fillStyle = `rgba(${l},${l - 6},${l - 12},0.3)`;
        tg.fillRect(rng() * 128, rng() * 256, 3 + rng() * 8, 6 + rng() * 18);
      }
    }
    const tex = new THREE.CanvasTexture(tc);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const beechBarkTex = makeBarkTex('#64625c', 'rgba(46,44,40,0.22)', true);
  const pineBarkTex = makeBarkTex('#43352a', 'rgba(22,16,12,0.48)', false);

  // ---------------------------------------------------------------- 2. Tree & Shrub Geometries
  const makeFoliageCluster = (clusters: { cx: number; cy: number; cz: number; rx: number; ry: number }[]) => {
    const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
    const quad = (corners: [number, number, number][], center: THREE.Vector3) => {
      const base = pos.length / 3;
      corners.forEach(([x, y, z], k) => {
        pos.push(x, y, z);
        uv.push(k === 0 || k === 3 ? 0 : 1, k < 2 ? 0 : 1);
        const n = new V3(x, y + 1.5, z).sub(center).normalize();
        nrm.push(n.x, n.y, n.z);
      });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (const cl of clusters) {
      const C = new V3(cl.cx, cl.cy, cl.cz);
      for (const a of [0.15, 1.2, 2.25]) {
        const dx = Math.cos(a) * cl.rx, dz = Math.sin(a) * cl.rx;
        quad([
          [cl.cx - dx, cl.cy - cl.ry, cl.cz - dz],
          [cl.cx + dx, cl.cy - cl.ry, cl.cz + dz],
          [cl.cx + dx, cl.cy + cl.ry, cl.cz + dz],
          [cl.cx - dx, cl.cy + cl.ry, cl.cz - dz],
        ], C);
      }
      // Replace flat horizontal shelf quad with 2 gently tilted diagonal crown cards (eliminates straight horizontal cut-seam!)
      const r = cl.rx * 0.84, dy = cl.ry * 0.42;
      quad([
        [cl.cx - r, cl.cy - dy * 0.35, cl.cz - r * 0.72],
        [cl.cx + r, cl.cy + dy * 0.65, cl.cz - r * 0.72],
        [cl.cx + r, cl.cy + dy * 0.65, cl.cz + r * 0.72],
        [cl.cx - r, cl.cy - dy * 0.35, cl.cz + r * 0.72],
      ], C);
      quad([
        [cl.cx - r * 0.72, cl.cy + dy * 0.55, cl.cz - r],
        [cl.cx + r * 0.72, cl.cy + dy * 0.55, cl.cz - r],
        [cl.cx + r * 0.72, cl.cy - dy * 0.25, cl.cz + r],
        [cl.cx - r * 0.72, cl.cy - dy * 0.25, cl.cz + r],
      ], C);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setIndex(idx);
    return g;
  };

  // Multi-lobed asymmetric Rotbuche crown (12 quads = 24 tris)
  const beechFolGeo = makeFoliageCluster([
    { cx: 0.0, cy: 6.4, cz: 0.0, rx: 4.3, ry: 3.4 },
    { cx: 1.6, cy: 5.0, cz: 0.9, rx: 3.1, ry: 2.6 },
    { cx: -1.4, cy: 8.5, cz: -0.9, rx: 3.0, ry: 2.5 },
  ]);

  // Continuous tapered beech trunk reaching cleanly into the crown (y=0..6.4) + Y-branches anchored at exact trunk centerline
  const beechTrunkGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.08, 0.22, 6.4, 6).translate(0, 3.2, 0),
    new THREE.CylinderGeometry(0.05, 0.11, 2.4, 5).translate(0, 1.2, 0).rotateZ(-0.32).translate(0, 4.1, 0),
    new THREE.CylinderGeometry(0.05, 0.10, 2.2, 5).translate(0, 1.1, 0).rotateZ(0.30).rotateY(1.3).translate(0, 4.2, 0),
  ]);

  // Ultra-lean 4-quad distant ridge canopy clump (8 tris, no trunk, castShadow=false) so distant wooded hills read lush & dense
  const farCanopyGeo = makeFoliageCluster([{ cx: 0, cy: 5.5, cz: 0, rx: 5.6, ry: 4.4 }]);

  // Lush flat-topped Austrian Black Pine (Schwarzföhre Schirmkrone): overlapping wide cloud clusters (12 quads = 24 tris)
  // Full, organic evergreen silhouette — NEVER thin spikes or palm fronds!
  const pineFolGeo = makeFoliageCluster([
    { cx: 0.0, cy: 7.4, cz: 0.0, rx: 4.6, ry: 2.3 },
    { cx: 1.8, cy: 6.0, cz: -1.1, rx: 3.4, ry: 1.9 },
    { cx: -1.5, cy: 8.6, cz: 1.0, rx: 3.5, ry: 1.7 },
  ]);

  const pineTrunkGeo = new THREE.CylinderGeometry(0.11, 0.24, 6.8, 6).translate(0, 3.4, 0);

  // Low bush / shrub (4 crossed cards, 8 tris, non-shadow-casting)
  const bushGeo = makeFoliageCluster([{ cx: 0, cy: 1.0, cz: 0, rx: 1.65, ry: 1.05 }]);

  // ---------------------------------------------------------------- 3. Materials
  const makeFoliageMat = (map: THREE.Texture, key: string, sway: number) => {
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92 });
    hook(mat, key, s => {
      s.uniforms['uTime'] = U.time;
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 wp = instanceMatrix * vec4(0., 0., 0., 1.);
          transformed.x += sin(uTime * 1.1 + wp.x * 0.13 + wp.z * 0.09) * ${sway.toFixed(3)} * position.y;
          transformed.z += sin(uTime * 0.9 + wp.z * 0.11) * ${(sway * 0.72).toFixed(3)} * position.y;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0'));
    });
    return mat;
  };

  const beechFolMat = makeFoliageMat(beechTex, 'ww-beech-v2', 0.02);
  const pineFolMat = makeFoliageMat(pineTex, 'ww-pine-v2', 0.014);
  const bushMat = makeFoliageMat(beechTex, 'ww-bush-v2', 0.03);
  const beechTrunkMat = new THREE.MeshStandardMaterial({ map: beechBarkTex, roughness: 0.94 });
  const pineTrunkMat = new THREE.MeshStandardMaterial({ map: pineBarkTex, roughness: 0.98 });

  // ---------------------------------------------------------------- 4. Sampling: Near Corridor + Dedicated Mid/Far Forested Ridge Pass + Village Gardens
  type TreeSpot = [x: number, y: number, z: number, near: boolean, scale: number];
  const beechSpots: TreeSpot[] = [];
  const pineSpots: TreeSpot[] = [];
  const bushSpots: [number, number, number, number, boolean][] = []; // x, y, z, scale, isVillage

  // All 1,057 OSM mapped street, village & field trees (wider clearance >= 3.6 m & landmark-clear!)
  for (const [x, z] of real.osm.trees) {
    const nr = road.nearRoad(x, z);
    if (nr && nr.d < 6.0) continue;
    if (spatial.blocked(x, z, 3.6) || spatial.inLandmarkZone(x, z, 1.5)) continue;
    const rd = spatial.distToRoad(x, z);
    beechSpots.push([x, meshH(x, z), z, rd <= 185, 0.72 + rng() * 0.48]);
  }

  // Pass A: Near woodland corridor (within 250 m of the route — lush roadside forest enclosure)
  const NEAR_TARGET = 17000;
  for (let n = 0; n < 130000 && beechSpots.length + pineSpots.length < NEAR_TARGET; n++) {
    const by = road.P[(rng() * road.n) | 0]!;
    const rDist = 7.0 + Math.pow(rng(), 1.45) * 245;
    const a = rng() * 6.283;
    const x = by.x + Math.cos(a) * rDist;
    const z = by.z + Math.sin(a) * rDist;
    if (!real.wood(x, z)) continue;
    const nr = road.nearRoad(x, z);
    if (nr && nr.d < 6.8) continue;
    if (spatial.blocked(x, z, 3.8) || spatial.inLandmarkZone(x, z, 1.5)) continue;

    const y = meshH(x, z);
    const rd = nr ? nr.d : spatial.distToRoad(x, z);
    // Natural Schwarzföhre clustering along limestone slopes, Anninger & forest climbs
    const pinePatch = fbm(x / 220 + 4.2, z / 220 + 8.7, 3);
    const isPine = pinePatch + (x > 600 ? 0.12 : 0) + (y > 305 ? 0.11 : 0) > 0.60;
    const scale = isPine ? (0.88 + rng() * 0.68) : (0.82 + rng() * 0.78);
    if (isPine) pineSpots.push([x, y, z, rd <= 185, scale]);
    else beechSpots.push([x, y, z, rd <= 185, scale]);
  }

  // Iconic perched Schwarzföhren clinging to the upper dolomite cliff rims of Mödlinger Klause (clear of Aquädukt sightline!)
  const klausePose = { p: new V3(), t: new V3(), r: new V3() };
  for (let s = 28040; s <= 28940; s += 28) {
    if (Math.abs(s - 28741) < 42) continue;
    road.at(s, klausePose);
    for (const side of [-1, 1] as const) {
      const dist = 20 + rng() * 14;
      const x = klausePose.p.x + klausePose.r.x * side * dist + (rng() - 0.5) * 6;
      const z = klausePose.p.z + klausePose.r.z * side * dist + (rng() - 0.5) * 6;
      if (spatial.blocked(x, z, 3.5) || spatial.inLandmarkZone(x, z, 3.0)) continue;
      pineSpots.push([x, meshH(x, z) + 2.5, z, true, 0.75 + rng() * 0.45]);
    }
  }

  // Pass B: Dedicated Visible Mid/Far Ridge Canopy Pass (200..980 m from route, ultra-lean 8-tri clumps, NO trunks, NO shadows!)
  // Densely blankets the wooded hills behind Sittendorf, Siegenfeld, Hinterbrühl & Anninger!
  const farCanopySpots: [number, number, number, number, boolean][] = []; // x, y, z, scale, isPine
  const FAR_CANOPY_TARGET = 20000;
  for (let n = 0; n < 110000 && farCanopySpots.length < FAR_CANOPY_TARGET; n++) {
    const by = road.P[(rng() * road.n) | 0]!;
    const rDist = 200 + Math.pow(rng(), 0.9) * 780;
    const a = rng() * 6.283;
    const x = by.x + Math.cos(a) * rDist;
    const z = by.z + Math.sin(a) * rDist;
    if (x < X0 + 20 || x > X1 - 20 || z < Z0 + 20 || z > Z1 - 20) continue;
    if (!real.wood(x, z)) continue;
    if (spatial.distToRoad(x, z) < 190) continue;
    if (spatial.blocked(x, z, 4.0) || spatial.inLandmarkZone(x, z, 2.0)) continue;

    const y = meshH(x, z);
    const pinePatch = fbm(x / 260 + 4.2, z / 260 + 8.7, 2);
    const isPine = pinePatch + (y > 330 ? 0.12 : 0) > 0.60;
    farCanopySpots.push([x, y, z, 1.55 + rng() * 1.15, isPine]);
  }

  // Pass C: Village garden & orchard trees tucked cleanly in spacious yards (>= 3.8 m from house facades, neat garden scale!)
  let gardenTrees = 0;
  for (const b of spatial.buildings) {
    if (!b.near || b.roadDist > 140 || gardenTrees >= 2400) continue;
    if (rng() > 0.72) continue;
    const tries = rng() < 0.45 ? 2 : 1;
    for (let k = 0; k < tries && gardenTrees < 2400; k++) {
      const a = rng() * 6.283;
      const dist = Math.hypot(b.w, b.d) * 0.5 + 4.4 + rng() * 9.5;
      const gx = b.x + Math.cos(a) * dist;
      const gz = b.z + Math.sin(a) * dist;
      const nr = road.nearRoad(gx, gz);
      if (nr && nr.d < 6.8) continue;
      if (spatial.blocked(gx, gz, 3.8) || spatial.inLandmarkZone(gx, gz, 2.0)) continue;
      const gy = meshH(gx, gz);
      const gs = 0.48 + rng() * 0.34;
      if (rng() < 0.18) pineSpots.push([gx, gy, gz, true, gs]);
      else beechSpots.push([gx, gy, gz, true, gs]);
      gardenTrees++;
    }
  }

  // Pass D: Roadside woodland undergrowth + sunlit village front-yard shrubs (castShadow = false)
  const MAX_BUSHES = 6400;
  for (let n = 0; n < 38000 && bushSpots.length < 4400; n++) {
    const ri = (rng() * road.n) | 0;
    const by = road.P[ri]!;
    const r = road.R[ri]!;
    const side = rng() < 0.5 ? -1 : 1;
    const d = 6.2 + Math.pow(rng(), 1.35) * 32;
    const x = by.x + r.x * side * d + (rng() - 0.5) * 14;
    const z = by.z + r.z * side * d + (rng() - 0.5) * 14;
    if (!real.wood(x, z)) continue;
    const nr = road.nearRoad(x, z);
    if (nr && nr.d < 5.6) continue;
    if (spatial.blocked(x, z, 1.5) || spatial.inLandmarkZone(x, z, 2.0)) continue;
    bushSpots.push([x, meshH(x, z), z, 0.72 + rng() * 0.92, false]);
  }
  for (const b of spatial.buildings) {
    if (!b.near || b.roadDist > 75 || b.kind === 'commercial' || bushSpots.length >= MAX_BUSHES) continue;
    const count = 1 + (rng() < 0.55 ? 1 : 0);
    for (let k = 0; k < count && bushSpots.length < MAX_BUSHES; k++) {
      const a = rng() * 6.283;
      const dist = Math.hypot(b.w, b.d) * 0.5 + 1.5 + rng() * 5.0;
      const sx = b.x + Math.cos(a) * dist;
      const sz = b.z + Math.sin(a) * dist;
      const nr = road.nearRoad(sx, sz);
      if (nr && nr.d < 6.0) continue; // stay behind village sidewalk
      if (spatial.blocked(sx, sz, 0.9) || spatial.inLandmarkZone(sx, sz, 2.0)) continue;
      bushSpots.push([sx, meshH(sx, sz), sz, 0.52 + rng() * 0.52, true]);
    }
  }

  // ---------------------------------------------------------------- 5. Emit InstancedMeshes
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), ps = new V3(), sc = new V3(), col = new THREE.Color();

  const emitTrees = (
    spots: TreeSpot[],
    folGeo: THREE.BufferGeometry,
    folMat: THREE.Material,
    trunkGeo: THREE.BufferGeometry,
    trunkMat: THREE.Material,
    isPine: boolean,
  ) => {
    for (const isNear of [true, false]) {
      const grp = spots.filter(s => s[3] === isNear);
      if (!grp.length) continue;
      const fol = new THREE.InstancedMesh(folGeo, folMat, grp.length);
      const trk = new THREE.InstancedMesh(trunkGeo, trunkMat, grp.length);
      for (let i = 0; i < grp.length; i++) {
        const [x, y, z, , s] = grp[i]!;
        ps.set(x, y - 0.35, z);
        // Subtle organic trunk lean & yaw variation so roadside forest stems feel natural, never stiff vertical poles
        q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.10, rng() * 6.283, (rng() - 0.5) * 0.10, 'YXZ'));
        const wx = s * (0.86 + rng() * 0.32);
        const wz = s * (0.86 + rng() * 0.32);
        sc.set(wx, s * (0.9 + rng() * 0.24), wz);
        m4.compose(ps, q, sc);
        fol.setMatrixAt(i, m4);
        trk.setMatrixAt(i, m4);
        if (isPine) {
          fol.setColorAt(i, col.setRGB(0.58 + rng() * 0.20, 0.68 + rng() * 0.20, 0.56 + rng() * 0.16));
        } else {
          fol.setColorAt(i, col.setRGB(0.68 + rng() * 0.34, 0.74 + rng() * 0.26, 0.52 + rng() * 0.24));
        }
      }
      fol.castShadow = isNear;
      fol.receiveShadow = false; // spherical outward normals shade crowns smoothly without harsh crossed-card '+' shadow seams!
      fol.frustumCulled = false;
      trk.castShadow = isNear;
      trk.receiveShadow = true;
      trk.frustumCulled = false;
      scene.add(fol, trk);
    }
  };

  emitTrees(beechSpots, beechFolGeo, beechFolMat, beechTrunkGeo, beechTrunkMat, false);
  emitTrees(pineSpots, pineFolGeo, pineFolMat, pineTrunkGeo, pineTrunkMat, true);

  // Distant ridge canopy mesh (ultra-cheap 8-tri clumps blanketing 200..980 m wooded hills with zero shadow overhead)
  if (farCanopySpots.length > 0) {
    const farMesh = new THREE.InstancedMesh(farCanopyGeo, beechFolMat, farCanopySpots.length);
    for (let i = 0; i < farCanopySpots.length; i++) {
      const [x, y, z, s, isPine] = farCanopySpots[i]!;
      ps.set(x, y - 0.8, z);
      q.setFromAxisAngle(up, rng() * 6.283);
      sc.set(s * (0.9 + rng() * 0.35), s * (0.72 + rng() * 0.32), s * (0.9 + rng() * 0.35));
      farMesh.setMatrixAt(i, m4.compose(ps, q, sc));
      if (isPine) {
        farMesh.setColorAt(i, col.setRGB(0.46 + rng() * 0.18, 0.56 + rng() * 0.18, 0.44 + rng() * 0.14));
      } else {
        farMesh.setColorAt(i, col.setRGB(0.58 + rng() * 0.28, 0.66 + rng() * 0.24, 0.46 + rng() * 0.20));
      }
    }
    farMesh.castShadow = false;
    farMesh.receiveShadow = false;
    farMesh.frustumCulled = false;
    scene.add(farMesh);
  }

  if (bushSpots.length > 0) {
    const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushSpots.length);
    for (let i = 0; i < bushSpots.length; i++) {
      const [x, y, z, s, isVillage] = bushSpots[i]!;
      ps.set(x, y - 0.15, z);
      q.setFromAxisAngle(up, rng() * 6.283);
      sc.set(s * (0.9 + rng() * 0.42), s * (0.72 + rng() * 0.36), s * (0.9 + rng() * 0.42));
      bushes.setMatrixAt(i, m4.compose(ps, q, sc));
      if (isVillage) {
        // Warmer, brighter sunlit garden-shrub green (avoids dark unlit blobs in village yards)
        bushes.setColorAt(i, col.setRGB(0.74 + rng() * 0.24, 0.84 + rng() * 0.22, 0.56 + rng() * 0.20));
      } else {
        bushes.setColorAt(i, col.setRGB(0.58 + rng() * 0.26, 0.68 + rng() * 0.24, 0.44 + rng() * 0.18));
      }
    }
    bushes.castShadow = false;
    bushes.receiveShadow = true;
    bushes.frustumCulled = false;
    scene.add(bushes);
  }

  return {
    beeches: beechSpots.length + farCanopySpots.length,
    blackPines: pineSpots.length,
    undergrowth: bushSpots.length,
  };
}
