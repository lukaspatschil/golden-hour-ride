import type { RealCourse } from '../real-course';
import type { Road } from '../road';
import type { Terrain } from '../terrain';

export type BuildingKind = 'church' | 'chapel' | 'shed' | 'commercial' | 'barn' | 'hof' | 'house';

export interface BuildingRec {
  x: number;
  z: number;
  w: number;
  d: number;
  ang: number;
  h: number;
  roof: number;
  roadDist: number;
  near: boolean;
  kind: BuildingKind;
}

export interface HeroChurchSpec {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  name: string;
}

export const HERO_CHURCHES: HeroChurchSpec[] = [
  { x: -4623, z: -2425, yaw: 0.45, scale: 1.0, name: 'Sittendorf' },
  { x: 3740, z: 989, yaw: -0.30, scale: 1.15, name: 'Gumpoldskirchen' },
  { x: -1375, z: 1490, yaw: 0.70, scale: 0.92, name: 'Siegenfeld' },
  { x: -881, z: -3202, yaw: 0.65, scale: 1.08, name: 'Gaaden' },
  { x: 2217, z: -3769, yaw: -0.60, scale: 1.02, name: 'Hinterbrühl' },
];

export const AQUAEDUKT_S = 28741;
export const KLAUSE_S0 = 28020;
export const KLAUSE_S1 = 28960;

export const MONUMENT_CLEARANCES: [x: number, z: number, r: number][] = [
  [3268, -3270, 28],   // Ruine Burg Mödling
  [3885, -3410, 22],   // Schwarzer Turm
  [2814, -2458, 22],   // Husarentempel
  [1425, 601, 18],     // Anninger Wilhelmswarte
  [-4868, -3180, 28],  // Burg Wildegg
];

export interface SpatialIndex {
  buildings: BuildingRec[];
  /** Approximate distance to road (exact up to ~200 m, 999 beyond). */
  distToRoad(x: number, z: number): number;
  /** Exact OBB containment check against all placed buildings (with optional margin in metres). */
  blocked(x: number, z: number, pad?: number): boolean;
  /** Exact OBB containment check against commercial buildings (wider paved apron). */
  nearCommercial(x: number, z: number, pad?: number): boolean;
  /** Whether (x, z) falls inside a protected landmark/sightline clear zone (Aquädukt, Hero Churches, monuments). */
  inLandmarkZone(x: number, z: number, extraPad?: number): boolean;
  /** Whether route index i lies inside the rocky Mödlinger Klause gorge. */
  isKlause(i: number): boolean;
  /** Whether terrain vertex k is under/beside a building footprint (for meadow suppression and yard tint). */
  isBuiltCell(k: number): boolean;
  /** Count of buildings within ~85 m of route index i (0 inside Mödlinger Klause gorge). */
  villageAt(i: number): number;
  /** Resolved positions for the 5 Hero Baroque churches (nudged clear of road). */
  heroChurches: HeroChurchSpec[];
  /** Stats for diagnostics / window.ride.built. */
  droppedRoadOverlap: number;
  nudgedFromRoad: number;
}

const COARSE = 200;
const OBB_CELL = 24;
const V_STRIDE = 8;

const cellKey = (cx: number, cz: number) => cx * 65536 + cz;

/** Single-pass spatial preprocessing of OSM buildings & road topology for Wienerwald. */
export function buildSpatial(road: Road, terrain: Terrain, real: RealCourse): SpatialIndex {
  const { P, R, n: N, len } = road;
  const { X0, Z0, TC, NX, NZ } = terrain;
  const stepM = len / N;
  const klauseI0 = Math.floor(KLAUSE_S0 / stepM);
  const klauseI1 = Math.ceil(KLAUSE_S1 / stepM);
  const isKlause = (i: number): boolean => i >= klauseI0 && i <= klauseI1;

  // Resolve exact Aquädukt center & Hero Church footprints FIRST so all buildings/trees/fences respect them!
  const aqIdx = Math.min(N - 1, Math.max(0, Math.round(AQUAEDUKT_S / stepM)));
  const aqP = P[aqIdx]!;
  const aqApproachIdx = Math.min(N - 1, Math.max(0, Math.round((AQUAEDUKT_S - 55) / stepM)));
  const aqAppP = P[aqApproachIdx]!;

  const heroChurches: HeroChurchSpec[] = HERO_CHURCHES.map(ch => {
    let x = ch.x, z = ch.z;
    const nr = road.nearRoad(x, z);
    if (nr && nr.d < 12.0) {
      const r = R[nr.i]!;
      const dir = nr.side >= 0 ? 1 : -1;
      const push = 12.5 - nr.d;
      x += r.x * dir * push;
      z += r.z * dir * push;
    }
    return { ...ch, x, z };
  });

  // Protected circular exclusion zones: [x, z, buildingClearRadius, treeClearRadius]
  const landmarkZones: [number, number, number, number][] = [
    [aqP.x, aqP.z, 68, 44],        // Aquädukt Mödling full 7-arch span + cliff abutments
    [aqAppP.x, aqAppP.z, 46, 28],  // Unobstructed Klause approach view toward Aquädukt
    ...heroChurches.map(ch => [ch.x, ch.z, 25 * ch.scale, 19 * ch.scale] as [number, number, number, number]),
    ...MONUMENT_CLEARANCES.map(([mx, mz, mr]) => [mx, mz, mr, mr * 0.85] as [number, number, number, number]),
  ];

  const inLandmarkBuildingZone = (x: number, z: number, extraPad = 0): boolean => {
    for (let k = 0; k < landmarkZones.length; k++) {
      const [lx, lz, br] = landmarkZones[k]!;
      const rr = br + extraPad;
      const dx = x - lx, dz = z - lz;
      if (dx * dx + dz * dz <= rr * rr) return true;
    }
    return false;
  };

  const inLandmarkZone = (x: number, z: number, extraPad = 0): boolean => {
    for (let k = 0; k < landmarkZones.length; k++) {
      const [lx, lz, , tr] = landmarkZones[k]!;
      const rr = tr + extraPad;
      const dx = x - lx, dz = z - lz;
      if (dx * dx + dz * dz <= rr * rr) return true;
    }
    return false;
  };

  // Coarse road hash (200 m cells, stride 4) for fast O(1) distance up to ~200 m
  const roadGrid = new Map<number, number[]>();
  for (let i = 0; i < N; i += 4) {
    const p = P[i]!;
    const key = cellKey(Math.floor(p.x / COARSE), Math.floor(p.z / COARSE));
    let bucket = roadGrid.get(key);
    if (!bucket) { bucket = []; roadGrid.set(key, bucket); }
    bucket.push(i);
  }

  const distToRoad = (x: number, z: number): number => {
    const nr = road.nearRoad(x, z);
    if (nr) return nr.d;
    const cx = Math.floor(x / COARSE), cz = Math.floor(z / COARSE);
    let best = 1e9;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = roadGrid.get(cellKey(cx + dx, cz + dz));
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const p = P[bucket[b]!]!;
          const d2 = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
          if (d2 < best) best = d2;
        }
      }
    }
    return best < 1e9 ? Math.sqrt(best) : 999;
  };

  // Sample 9 points on a rotated building footprint against road.nearRoad (reading .d immediately!)
  const minClearance = (x: number, z: number, w: number, d: number, cosA: number, sinA: number) => {
    const hw = w * 0.5, hd = d * 0.5;
    let minD = 999, bestI = -1, bestSide = 1;
    for (let iu = -1; iu <= 1; iu++) {
      for (let iv = -1; iv <= 1; iv++) {
        const u = iu * hw, v = iv * hd;
        const px = x + u * cosA - v * sinA;
        const pz = z + u * sinA + v * cosA;
        const nr = road.nearRoad(px, pz);
        if (nr && nr.d < minD) {
          minD = nr.d;
          bestI = nr.i;
          bestSide = nr.side;
        }
      }
    }
    return { minD, bestI, bestSide };
  };

  const classify = (x: number, z: number, w: number, d: number, h: number, roof: number): BuildingKind => {
    if (h === 13) return Math.max(w, d) >= 10 ? 'church' : 'chapel';
    if (h < 3.5 || w * d < 32) return 'shed';
    // Urban town centers (Mödling NE & Baden S) have genuine commercial/civic blocks; rural villages have pitched barns/Höfe
    const urban = (x > 2200 && z < -1800) || z > 2400;
    // Narrow elongated buildings (terraced row houses / Streckhöfe) always get pitched roofs
    if (w > 20 && d <= 16 && h < 10) return 'hof';
    // Large rural low-rise buildings (Sittendorf/Siegenfeld/Gaaden barns, stables, estates) -> pitched Austrian barn/Hof
    if (!urban && h < 10 && (w > 24 || d > 16 || w * d > 520)) return 'barn';
    // Genuine flat-roofed modern/commercial buildings: only tall (>=12 m) or truly massive urban industrial/commercial blocks
    if (h >= 12 || (urban && roof === 0 && (w > 36 || d > 24 || w * d > 850)) || (w > 46 && d > 24)) return 'commercial';
    return 'house';
  };

  const buildings: BuildingRec[] = [];
  const obbGrid = new Map<number, number[]>();
  const builtCells = new Uint8Array(NX * NZ);
  let droppedRoadOverlap = 0;
  let nudgedFromRoad = 0;

  const overlapsExistingBuilding = (x: number, z: number, w: number, d: number, cosA: number, sinA: number): boolean => {
    const hw = w * 0.42, hd = d * 0.42;
    const pts: [number, number][] = [
      [x, z],
      [x + hw * cosA - hd * sinA, z + hw * sinA + hd * cosA],
      [x - hw * cosA - hd * sinA, z - hw * sinA + hd * cosA],
      [x + hw * cosA + hd * sinA, z + hw * sinA - hd * cosA],
      [x - hw * cosA + hd * sinA, z - hw * sinA - hd * cosA],
    ];
    for (const [px, pz] of pts) {
      const list = obbGrid.get(cellKey(Math.floor(px / OBB_CELL), Math.floor(pz / OBB_CELL)));
      if (!list) continue;
      for (let k = 0; k < list.length; k++) {
        const b = buildings[list[k]!]!;
        const dx = px - b.x, dz = pz - b.z;
        const c = Math.cos(b.ang), s = Math.sin(b.ang);
        const lu = dx * c + dz * s;
        const lv = -dx * s + dz * c;
        // Require real interior penetration (shrunk by 0.6 m so edge-touching Austrian row houses stay intact!)
        if (Math.abs(lu) < Math.max(0.5, b.w * 0.5 - 0.6) && Math.abs(lv) < Math.max(0.5, b.d * 0.5 - 0.6)) return true;
      }
    }
    return false;
  };

  for (const [bx, bz, w, d, ang, h, roof] of real.osm.buildings) {
    let x = bx, z = bz;
    let rd = distToRoad(x, z);
    const cosA = Math.cos(ang), sinA = Math.sin(ang);
    const halfDiag = Math.hypot(w, d) * 0.5;

    // 1. Suppress OSM buildings inside protected Hero Landmark zones (Aquädukt Mödling, 5 Hero Churches, monuments)
    if (inLandmarkBuildingZone(x, z, Math.min(8, halfDiag * 0.4))) {
      droppedRoadOverlap++;
      continue;
    }

    // 2. Keep the narrow rocky Mödlinger Klause gorge clear of suburban houses along both cliff walls!
    if (rd < 52) {
      const nrCenter = road.nearRoad(x, z);
      if (nrCenter && isKlause(nrCenter.i) && nrCenter.d < 46) {
        droppedRoadOverlap++;
        continue;
      }
    }

    // 3. Corner-level road clearance check for all buildings that could reach the road/shoulder
    let wasNudged = false;
    if (rd < halfDiag + 9) {
      const c1 = minClearance(x, z, w, d, cosA, sinA);
      if (c1.minD < 4.6 && c1.bestI >= 0) {
        const push = Math.min(3.2, 4.9 - c1.minD);
        const r = R[c1.bestI]!;
        const dir = c1.bestSide >= 0 ? 1 : -1;
        const nx = x + r.x * dir * push;
        const nz = z + r.z * dir * push;
        const c2 = minClearance(nx, nz, w, d, cosA, sinA);
        if (c2.minD < 4.35 || overlapsExistingBuilding(nx, nz, w, d, cosA, sinA)) {
          droppedRoadOverlap++;
          continue;
        }
        x = nx;
        z = nz;
        rd = distToRoad(x, z);
        nudgedFromRoad++;
        wasNudged = true;
      }
    }

    // 4. Prevent close roadside house-into-house clipping (e.g. overlapping OSM footprints in Hinterbrühl / Sittendorf)
    if (!wasNudged && rd < 55 && overlapsExistingBuilding(x, z, w, d, cosA, sinA)) {
      droppedRoadOverlap++;
      continue;
    }

    const idx = buildings.length;
    const kind = classify(x, z, w, d, h, roof);
    buildings.push({ x, z, w, d, ang, h, roof, roadDist: rd, near: rd <= 185, kind });

    // Register into 24 m OBB spatial hash (for O(1) grass/tree/prop blocking)
    const pad = halfDiag + 3;
    const gx0 = Math.floor((x - pad) / OBB_CELL), gx1 = Math.floor((x + pad) / OBB_CELL);
    const gz0 = Math.floor((z - pad) / OBB_CELL), gz1 = Math.floor((z + pad) / OBB_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = cellKey(gx, gz);
        let list = obbGrid.get(key);
        if (!list) { list = []; obbGrid.set(key, list); }
        list.push(idx);
      }
    }

    // Stamp touched 20 m terrain grid vertices so pasture meadow grass stays out of houses
    const mPad = halfDiag + TC * 0.55;
    const ix0 = Math.max(0, Math.floor((x - mPad - X0) / TC));
    const ix1 = Math.min(NX - 1, Math.ceil((x + mPad - X0) / TC));
    const iz0 = Math.max(0, Math.floor((z - mPad - Z0) / TC));
    const iz1 = Math.min(NZ - 1, Math.ceil((z + mPad - Z0) / TC));
    for (let iz = iz0; iz <= iz1; iz++) {
      const vz = Z0 + iz * TC;
      for (let ix = ix0; ix <= ix1; ix++) {
        const vx = X0 + ix * TC;
        const dx = vx - x, dz = vz - z;
        const lu = dx * cosA + dz * sinA;
        const lv = -dx * sinA + dz * cosA;
        if (Math.abs(lu) <= w * 0.5 + TC * 0.55 && Math.abs(lv) <= d * 0.5 + TC * 0.55) {
          builtCells[iz * NX + ix] = 1;
        }
      }
    }
  }

  const blocked = (x: number, z: number, pad = 1.2): boolean => {
    const list = obbGrid.get(cellKey(Math.floor(x / OBB_CELL), Math.floor(z / OBB_CELL)));
    if (!list) return false;
    for (let k = 0; k < list.length; k++) {
      const b = buildings[list[k]!]!;
      const dx = x - b.x, dz = z - b.z;
      const c = Math.cos(b.ang), s = Math.sin(b.ang);
      const lu = dx * c + dz * s;
      const lv = -dx * s + dz * c;
      if (Math.abs(lu) <= b.w * 0.5 + pad && Math.abs(lv) <= b.d * 0.5 + pad) return true;
    }
    return false;
  };

  const nearCommercial = (x: number, z: number, pad = 5.0): boolean => {
    const list = obbGrid.get(cellKey(Math.floor(x / OBB_CELL), Math.floor(z / OBB_CELL)));
    if (!list) return false;
    for (let k = 0; k < list.length; k++) {
      const b = buildings[list[k]!]!;
      if (b.kind !== 'commercial') continue;
      const dx = x - b.x, dz = z - b.z;
      const c = Math.cos(b.ang), s = Math.sin(b.ang);
      const lu = dx * c + dz * s;
      const lv = -dx * s + dz * c;
      if (Math.abs(lu) <= b.w * 0.5 + pad && Math.abs(lv) <= b.d * 0.5 + pad) return true;
    }
    return false;
  };

  // Village density along route (buildings within 85 m of route point)
  const vn = Math.ceil(N / V_STRIDE);
  const villageDensity = new Uint8Array(vn);
  const seen = new Set<number>();
  for (let vi = 0; vi < vn; vi++) {
    const p = P[Math.min(N - 1, vi * V_STRIDE)]!;
    const cx = Math.floor(p.x / OBB_CELL), cz = Math.floor(p.z / OBB_CELL);
    seen.clear();
    let cnt = 0;
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        const list = obbGrid.get(cellKey(cx + dx, cz + dz));
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const bi = list[k]!;
          if (seen.has(bi)) continue;
          seen.add(bi);
          const b = buildings[bi]!;
          const ex = b.x - p.x, ez = b.z - p.z;
          if (ex * ex + ez * ez <= 85 * 85) cnt++;
        }
      }
    }
    villageDensity[vi] = Math.min(255, cnt);
  }

  const villageAt = (i: number): number => {
    if (isKlause(i)) return 0; // Mödlinger Klause is a wild rocky dolomite gorge, never a suburban sidewalk street!
    const vi = Math.min(vn - 1, Math.max(0, Math.floor(i / V_STRIDE)));
    return villageDensity[vi]!;
  };

  return {
    buildings,
    distToRoad,
    blocked,
    nearCommercial,
    inLandmarkZone,
    isKlause,
    isBuiltCell: (k: number) => builtCells[k] === 1,
    villageAt,
    heroChurches,
    droppedRoadOverlap,
    nudgedFromRoad,
  };
}
