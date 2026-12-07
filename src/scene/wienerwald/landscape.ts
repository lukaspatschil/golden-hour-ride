import * as THREE from 'three';
import { fbm, smooth } from '../util';
import type { RealCourse } from '../real-course';
import type { Road } from '../road';
import type { Terrain } from '../terrain';
import type { SpatialIndex } from './spatial';
import { buildVineyards, type VineyardsResult } from './vineyards';

export interface LandscapeResult {
  /** Returns 0..1 meadow grass suppression for pasture.build(). */
  suppress(x: number, z: number): number;
  /** Whether (x, z) sits inside a Thermenlinie vineyard slope. */
  isVineyard(x: number, z: number): boolean;
  vineyards: VineyardsResult;
  horizonTris: number;
}

/** Paints woodland, village yards & vineyard slopes onto terrain vertex colors, builds 3D Thermenlinie vineyards,
 *  and stitches a seamless outer horizon skirt around the DEM boundary so the world never cuts off into sky void. */
export function buildLandscape(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, spatial: SpatialIndex): LandscapeResult {
  const { tPos, tCol, X0, Z0, TC, NX, NZ } = terrain;
  const NV = NX * NZ;

  // 1. Precompute raw & smoothed woodland mask so 20 m cells blend organically without jagged stair-steps
  const woodRaw = new Uint8Array(NV);
  for (let iz = 0; iz < NZ; iz++) {
    const z = Z0 + iz * TC;
    for (let ix = 0; ix < NX; ix++) {
      if (real.wood(X0 + ix * TC, z)) woodRaw[iz * NX + ix] = 1;
    }
  }
  const woodSmooth = new Float32Array(NV);
  for (let iz = 0; iz < NZ; iz++) {
    const zA = Math.max(0, iz - 1) * NX, zB = iz * NX, zC = Math.min(NZ - 1, iz + 1) * NX;
    for (let ix = 0; ix < NX; ix++) {
      const xA = Math.max(0, ix - 1), xC = Math.min(NX - 1, ix + 1);
      const sum =
        woodRaw[zA + xA]! + woodRaw[zA + ix]! * 2 + woodRaw[zA + xC]! +
        woodRaw[zB + xA]! * 2 + woodRaw[zB + ix]! * 4 + woodRaw[zB + xC]! * 2 +
        woodRaw[zC + xA]! + woodRaw[zC + ix]! * 2 + woodRaw[zC + xC]!;
      woodSmooth[zB + ix] = sum / 16;
    }
  }

  // 2. Detect Thermenlinie vineyard zones (open east/SE-facing moderate slopes along Mödling–Gumpoldskirchen–Pfaffstätten)
  const vineMask = new Uint8Array(NV);
  const nrm = terrain.mesh.geometry.attributes['normal']!.array;
  const col = new THREE.Color();
  const forestDeep = new THREE.Color(0.22, 0.31, 0.16);
  const forestBeech = new THREE.Color(0.34, 0.44, 0.21);
  const villageGround = new THREE.Color(0.68, 0.72, 0.56);
  const vineGround = new THREE.Color(0.56, 0.56, 0.34); // warm grassy-loess vineyard alley earth under lush green vine rows
  const vineDistant = new THREE.Color(0.36, 0.48, 0.24); // lush distant Thermenlinie vineyard-slope green beyond 275 m
  const meadowPatch = new THREE.Color(0.92, 0.98, 0.65);

  for (let k = 0; k < NV; k++) {
    const x = tPos[k * 3]!, y = tPos[k * 3 + 1]!, z = tPos[k * 3 + 2]!;
    const nx = nrm[k * 3]!, ny = nrm[k * 3 + 1]!, nz = nrm[k * 3 + 2]!;
    const w = woodSmooth[k]!;
    const built = spatial.isBuiltCell(k);

    col.setRGB(tCol[k * 3]!, tCol[k * 3 + 1]!, tCol[k * 3 + 2]!);

    if (w > 0.02) {
      // Deep shaded Wienerwald canopy floor with mossy leaf-litter warmth
      const mottle = smooth(0.28, 0.72, fbm(x / 95 + 11, z / 95 + 4, 3));
      const fCol = forestDeep.clone().lerp(forestBeech, mottle);
      col.lerp(fCol, Math.min(0.9, w * 0.94));
    } else if (built) {
      col.lerp(villageGround, 0.48);
    }

    // Open countryside: Thermenlinie vineyards along entire Mödling–Anninger–Gumpoldskirchen–Pfaffstätten corridor.
    // Test woodRaw (not woodSmooth > 0.02!) so vineyard rows reach right up to the forest edge instead of leaving a 20 m bald strip!
    if (!built && !woodRaw[k] && w <= 0.42) {
      const slope = Math.sqrt(Math.max(0, 1 - ny * ny));
      const eastSouth = nx * 0.78 + nz * 0.55;
      const inThermenlinie = x > 1100 && z > -2000 && z < 4150 && y < 375 && slope > 0.020 && slope < 0.36 && eastSouth > -0.22;
      if (inThermenlinie) {
        vineMask[k] = 1;
        // Beyond 275 m (where 3D/far strips stop), paint lush vineyard-slope olive-green instead of bare tan dirt!
        const rd = spatial.distToRoad(x, z);
        if (rd <= 275) col.lerp(vineGround, 0.44);
        else col.lerp(vineDistant, 0.65);
      } else if (w <= 0.02) {
        const field = smooth(0.42, 0.62, fbm(x / 180 + 23, z / 180 + 17, 2));
        col.lerp(meadowPatch, field * 0.22);
      }
    }

    tCol[k * 3] = col.r;
    tCol[k * 3 + 1] = col.g;
    tCol[k * 3 + 2] = col.b;
  }
  terrain.mesh.geometry.attributes['color']!.needsUpdate = true;

  // 3. Build Real 3D Thermenlinie Vineyards (Weinstöcke, grape bunches, trellis posts/wires, Hiatahütten & far rows)
  const vineyards = buildVineyards(scene, road, terrain, real, spatial, vineMask);

  // 4. Seamless Rectangular-Perimeter Outer Horizon Skirt (+3,600 m into FogExp2, zero world-edge cutoff)
  const horizonTris = buildHorizonSkirt(scene, terrain);

  const isVineyard = (x: number, z: number): boolean => {
    const ix = Math.min(NX - 1, Math.max(0, Math.round((x - X0) / TC)));
    const iz = Math.min(NZ - 1, Math.max(0, Math.round((z - Z0) / TC)));
    return vineMask[iz * NX + ix] === 1;
  };

  // 5. Meadow grass suppression callback for pasture.build()
  const suppress = (x: number, z: number): number => {
    const ix = Math.min(NX - 1, Math.max(0, Math.round((x - X0) / TC)));
    const iz = Math.min(NZ - 1, Math.max(0, Math.round((z - Z0) / TC)));
    const k = iz * NX + ix;
    let s = 0;
    if (spatial.isBuiltCell(k)) s = Math.max(s, 0.9);
    if (vineMask[k]) s = Math.max(s, 0.95);
    const w = woodSmooth[k]!;
    if (w > 0.35) s = Math.max(s, smooth(0.35, 0.72, w) * 0.72);
    return s;
  };

  return { suppress, isVineyard, vineyards, horizonTris };
}

/** Stitches a 5-ring rolling wooded foothill skirt directly onto terrain.H's 4 perimeter edges. */
function buildHorizonSkirt(scene: THREE.Scene, terrain: Terrain): number {
  const { H, X0, Z0, X1, Z1, TC, NX, NZ } = terrain;
  const cx = (X0 + X1) * 0.5, cz = (Z0 + Z1) * 0.5;
  const STRIDE = 4;

  // Walk perimeter clockwise (north, east, south, west) sampling exact boundary vertex heights
  const edge: [number, number, number][] = [];
  for (let ix = 0; ix < NX - 1; ix += STRIDE) edge.push([X0 + ix * TC, H[ix]!, Z0]);
  for (let iz = 0; iz < NZ - 1; iz += STRIDE) edge.push([X1, H[iz * NX + (NX - 1)]!, Z0 + iz * TC]);
  for (let ix = NX - 1; ix > 0; ix -= STRIDE) edge.push([X0 + ix * TC, H[(NZ - 1) * NX + ix]!, Z1]);
  for (let iz = NZ - 1; iz > 0; iz -= STRIDE) edge.push([X0, H[iz * NX]!, Z0 + iz * TC]);

  const M = edge.length;
  const RINGS = [0, 220, 650, 1350, 2350, 3600];
  const R = RINGS.length;
  const pos = new Float32Array(M * R * 3);
  const col = new Float32Array(M * R * 3);

  for (let r = 0; r < R; r++) {
    const dist = RINGS[r]!;
    const t = dist / RINGS[R - 1]!;
    for (let i = 0; i < M; i++) {
      const [bx, by, bz] = edge[i]!;
      const dx = bx - cx, dz = bz - cz;
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len, uz = dz / len;
      const px = bx + ux * dist;
      const pz = bz + uz * dist;

      let py = by;
      if (r > 0) {
        // East opens into warm sunlit Vienna Basin fields & gently rising distant Leithagebirge hills;
        // west/north/south roll as wooded Wienerwald ridges
        const eastFactor = smooth(0.2, 0.85, ux);
        const ridge = (fbm(px / 1400 + 3.1, pz / 1400 + 7.4, 3) - 0.32) * 195 + (fbm(px / 480 + 13, pz / 480 + 5, 2) - 0.5) * 48;
        const basinRoll = 228 + (fbm(px / 950 + 5.7, pz / 950 + 1.3, 3) - 0.35) * 68 + smooth(0.45, 1.0, t) * 78;
        const targetH = eastFactor * basinRoll + (1 - eastFactor) * (Math.max(265, by) + ridge);
        const blend = smooth(0, 0.55, t);
        py = by * (1 - blend) + targetH * blend - t * t * 8;
      } else {
        py = by - 0.3; // tuck inner edge 30 cm under DEM seam so zero cracks show
      }

      const idx = (r * M + i) * 3;
      pos[idx] = px;
      pos[idx + 1] = py;
      pos[idx + 2] = pz;

      // Wooded foothill green to west/north/south, warm golden-olive agricultural patchwork toward the Vienna Basin
      const n = fbm(px / 650 + 2, pz / 650 + 9, 2);
      const east = smooth(0.25, 0.85, ux);
      const cr = 0.17 + n * 0.09 + east * 0.14;
      const cg = 0.23 + n * 0.08 + east * 0.10;
      const cb = 0.13 + n * 0.04 + east * 0.03;
      col[idx] = cr;
      col[idx + 1] = cg;
      col[idx + 2] = cb;
    }
  }

  const indices = new Uint32Array((R - 1) * M * 6);
  let q = 0;
  for (let r = 0; r < R - 1; r++) {
    for (let i = 0; i < M; i++) {
      const ni = (i + 1) % M;
      const a = r * M + i;
      const b = r * M + ni;
      const c = (r + 1) * M + i;
      const d = (r + 1) * M + ni;
      indices[q++] = a; indices[q++] = b; indices[q++] = c;
      indices[q++] = b; indices[q++] = d; indices[q++] = c;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
  return indices.length / 3;
}
