import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas2d, GL } from '../util';
import type { RealCourse } from '../real-course';
import type { Road } from '../road';
import type { Terrain } from '../terrain';
import type { SpatialIndex } from './spatial';
import { hook, makeRng } from './rng';

const V3 = THREE.Vector3;

export interface VineyardsResult {
  nearVinePlants: number;
  grapeClusters: number;
  trellisPosts: number;
  farRows: number;
  huts: number;
}

/** Authentic Thermenlinie Lenz-Moser Hochkultur Vineyards (Mödling – Richardhof – Anninger – Gumpoldskirchen – Pfaffstätten):
 *  - Near (<= 64 m from road): Continuous 3D grapevine trellis walls (Laubwände) made of interlocking individual Weinstöcke
 *    with gnarled woody trunks & horizontal fruiting cordons, 5-lobed palmate grape-leaf foliage, hanging 3D Zweigelt (purple)
 *    & Rotgipfler (golden-green) grape clusters, tall gleaming galvanized steel line posts (Metallsteher), timber Endsteher
 *    end-posts with diagonal braces, real 3D metallic tension wires, and traditional Weingartenhütten / Hiatahütten.
 *  - Mid/Far (> 64 m + any near overflow promoted directly to farCells): Seamless slope-conforming trellis rows with ZERO bald gap! */
export function buildVineyards(
  scene: THREE.Scene,
  road: Road,
  terrain: Terrain,
  real: RealCourse,
  spatial: SpatialIndex,
  vineMask: Uint8Array,
): VineyardsResult {
  const rng = makeRng(2401887);
  const { H, X0, Z0, TC, NX, NZ, meshH } = terrain;

  // ---------------------------------------------------------------- 1. Collect & Partition Vineyard Cells by Distance to Road
  const nearCells: { ix: number; iz: number; rd: number }[] = [];
  const farCells: { ix: number; iz: number; rd: number }[] = [];

  for (let iz = 1; iz < NZ - 1; iz++) {
    const vz = Z0 + iz * TC;
    for (let ix = 1; ix < NX - 1; ix++) {
      if (!vineMask[iz * NX + ix]) continue;
      const vx = X0 + ix * TC;
      const rd = spatial.distToRoad(vx, vz);
      if (rd < 7 || rd > 280) continue;
      if (rd <= 64) nearCells.push({ ix, iz, rd });
      else farCells.push({ ix, iz, rd });
    }
  }
  nearCells.sort((a, b) => a.rd - b.rd);
  farCells.sort((a, b) => a.rd - b.rd);

  // Smooth 3x3 parcel row angle so neighboring cells sweep cleanly down/across hillside parcels
  const parcelAngle = (ix: number, iz: number): number => {
    let sumDhx = 0, sumDhz = 0;
    for (let dz = -1; dz <= 1; dz++) {
      const rzi = Math.min(NZ - 2, Math.max(1, iz + dz));
      for (let dx = -1; dx <= 1; dx++) {
        const rxi = Math.min(NX - 2, Math.max(1, ix + dx));
        const rk = rzi * NX + rxi;
        sumDhx += H[rk + 1]! - H[rk - 1]!;
        sumDhz += H[rk + NX]! - H[rk - NX]!;
      }
    }
    const raw = Math.hypot(sumDhx, sumDhz) > 0.4 ? Math.atan2(sumDhz, sumDhx) : 0.25;
    return Math.round(raw / 0.35) * 0.35;
  };

  // ---------------------------------------------------------------- 2. Real 3D Austrian Hochkultur Grapevine Geometry
  // A. Sculpted gnarled woody trunk + horizontal fruiting cordon arms trained along the wire
  const vineWoodGeo = mergeGeometries([
    // Lower gnarled woody rootstock trunk (y = 0..0.44)
    new THREE.CylinderGeometry(0.038, 0.060, 0.46, 5).rotateZ(0.12).translate(-0.02, 0.22, 0),
    // Upper trunk rising to fruiting wire (y = 0.40..0.80)
    new THREE.CylinderGeometry(0.030, 0.040, 0.44, 5).rotateZ(-0.10).translate(0.01, 0.60, 0.01),
    // Left horizontal fruiting cordon arm along wire (x = -0.60..0, y = 0.78)
    new THREE.CylinderGeometry(0.020, 0.030, 0.64, 5).rotateZ(Math.PI / 2 - 0.06).translate(-0.31, 0.78, 0.01),
    // Right horizontal fruiting cordon arm along wire (x = 0..+0.60, y = 0.78)
    new THREE.CylinderGeometry(0.030, 0.020, 0.64, 5).rotateZ(Math.PI / 2 + 0.06).translate(0.31, 0.78, -0.01),
    // Ascending vertical cane shoots trained up through catch wires
    new THREE.CylinderGeometry(0.011, 0.016, 0.85, 4).rotateZ(0.08).translate(-0.38, 1.20, 0.02),
    new THREE.CylinderGeometry(0.011, 0.016, 0.88, 4).rotateZ(-0.07).translate(0.36, 1.22, -0.02),
    new THREE.CylinderGeometry(0.011, 0.015, 0.90, 4).rotateZ(0.04).translate(0.02, 1.24, 0.01),
  ]);
  const vineWoodMat = new THREE.MeshStandardMaterial({ color: 0x523c28, roughness: 0.96 });

  // B. Crisp 512x512 Continuous 5-Lobed Palmate Grape Leaf Trellis Curtain Texture (NO tapered lollipop edges!)
  const [lc, lg] = canvas2d(512, 512);
  const drawGrapeLeaf = (cx: number, cy: number, size: number, ang: number, r: number, g: number, b: number) => {
    lg.save();
    lg.translate(cx, cy);
    lg.rotate(ang);
    lg.fillStyle = `rgb(${r},${g},${b})`;
    lg.beginPath();
    lg.moveTo(0, size * 0.28);
    lg.lineTo(-size * 0.58, size * 0.34);
    lg.lineTo(-size * 0.84, size * 0.02);
    lg.lineTo(-size * 0.50, -size * 0.12);
    lg.lineTo(-size * 0.76, -size * 0.56);
    lg.lineTo(-size * 0.32, -size * 0.50);
    lg.lineTo(0, -size * 0.98);
    lg.lineTo(size * 0.32, -size * 0.50);
    lg.lineTo(size * 0.76, -size * 0.56);
    lg.lineTo(size * 0.50, -size * 0.12);
    lg.lineTo(size * 0.84, size * 0.02);
    lg.lineTo(size * 0.58, size * 0.34);
    lg.closePath();
    lg.fill();
    // Crisp sunlit palmate veins
    lg.strokeStyle = `rgba(${Math.min(255, r + 36)},${Math.min(255, g + 40)},${Math.min(255, b + 16)},0.48)`;
    lg.lineWidth = Math.max(1.2, size * 0.055);
    lg.beginPath();
    lg.moveTo(0, size * 0.24); lg.lineTo(0, -size * 0.78);
    lg.moveTo(0, size * 0.12); lg.lineTo(-size * 0.56, -size * 0.42);
    lg.moveTo(0, size * 0.12); lg.lineTo(size * 0.56, -size * 0.42);
    lg.moveTo(0, size * 0.20); lg.lineTo(-size * 0.62, size * 0.06);
    lg.moveTo(0, size * 0.20); lg.lineTo(size * 0.62, size * 0.06);
    lg.stroke();
    lg.restore();
  };

  // Vertical training shoots behind leaves across full horizontal span
  lg.strokeStyle = '#4f4024';
  lg.lineWidth = 4;
  for (let s = 0; s < 6; s++) {
    const sx = 36 + s * 88;
    lg.beginPath();
    lg.moveTo(sx, 480);
    lg.quadraticCurveTo(sx + (rng() - 0.5) * 32, 260, sx + (rng() - 0.5) * 44, 48);
    lg.stroke();
  }
  // Full-width continuous Laubwand grape leaves (dense in middle, organic ragged shoot tops, airy fruiting bottom!)
  for (let i = 0; i < 235; i++) {
    const u = rng();
    const x = 10 + u * 492;
    const topWave = 36 + Math.sin(u * Math.PI * 6 + 0.5) * 20;
    const botWave = 428 + Math.sin(u * Math.PI * 5) * 26;
    const y = topWave + rng() * (botWave - topWave);
    const sz = 24 + rng() * 24;
    const sunTip = y < 145 ? 24 : 0;
    const baseG = 58 + (rng() * 52 | 0) + sunTip;
    const r = ((baseG * 0.66 + (rng() < 0.12 ? 22 : 0)) | 0);
    const g = Math.min(205, baseG + 26);
    const b = ((baseG * 0.24) | 0);
    drawGrapeLeaf(x, y, sz, (rng() - 0.5) * 1.4, r, g, b);
  }
  const grapeLeafTex = new THREE.CanvasTexture(lc);
  grapeLeafTex.colorSpace = THREE.SRGBColorSpace;
  grapeLeafTex.anisotropy = GL.maxAniso;

  // Narrow, Continuous Austrian Laubwand Trellis Canopy per Weinstock (spans x = -0.68..+0.68 so adjacent plants interlock!)
  const vineLeafGeo = (() => {
    const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
    const C = new V3(0, 1.18, 0);
    const quad = (pts: [number, number, number][]) => {
      const b = pos.length / 3;
      pts.forEach(([x, y, z], k) => {
        pos.push(x, y, z);
        uv.push(k === 0 || k === 3 ? 0 : 1, k < 2 ? 0 : 1);
        const n = new V3(x * 0.35, y + 0.85, z * 1.8).sub(C).normalize();
        nrm.push(n.x, n.y, n.z);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    // 2 slim outer trellis canopy faces along row x (-0.68..+0.68, y = 0.68..1.72, slim 42 cm base -> 26 cm top)
    quad([[-0.68, 0.68, 0.21], [0.68, 0.68, 0.21], [0.68, 1.72, 0.12], [-0.68, 1.72, 0.12]]);
    quad([[0.68, 0.68, -0.21], [-0.68, 0.68, -0.21], [-0.68, 1.72, -0.12], [0.68, 1.72, -0.12]]);
    // 2 slight diagonal interior leaf cards for lush 3D volume down the tractor alleys
    quad([[-0.66, 0.72, -0.18], [0.66, 0.72, 0.18], [0.66, 1.70, 0.15], [-0.66, 1.70, -0.15]]);
    quad([[-0.66, 0.72, 0.18], [0.66, 0.72, -0.18], [0.66, 1.70, -0.15], [-0.66, 1.70, 0.15]]);
    // 1 top shoot crown strip
    quad([[-0.68, 1.62, -0.17], [0.68, 1.62, -0.17], [0.68, 1.66, 0.17], [-0.68, 1.66, 0.17]]);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setIndex(idx);
    return g;
  })();

  const vineLeafMat = new THREE.MeshStandardMaterial({
    map: grapeLeafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });
  // Keep consistent sunlit outward normal on both faces (matches woodland.ts fix!)
  hook(vineLeafMat, 'ww-vine-leaf-v2', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0'));
  });

  // C. Clearly Legible 3D Hanging Grape Bunches (Weintrauben) tucked cleanly beneath the fruiting cordon
  const grapeClusterGeo = mergeGeometries([
    new THREE.SphereGeometry(0.056, 5, 4).translate(0, 0, 0),
    new THREE.SphereGeometry(0.052, 5, 4).translate(-0.048, -0.025, 0.03),
    new THREE.SphereGeometry(0.052, 5, 4).translate(0.048, -0.025, -0.03),
    new THREE.SphereGeometry(0.048, 5, 4).translate(0.024, -0.075, 0.036),
    new THREE.SphereGeometry(0.048, 5, 4).translate(-0.036, -0.082, -0.024),
    new THREE.SphereGeometry(0.042, 5, 4).translate(0.0, -0.132, 0.012),
    new THREE.SphereGeometry(0.032, 5, 4).translate(0.0, -0.178, 0.0),
  ]);
  const grapeMat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.06 });

  // D. Prominent Galvanized Steel Line Posts (Metallsteher, rising cleanly to y = 2.04 m above leaves!)
  //    & Heavier Timber End-Posts (Endsteher) with angled brace strut at row starts/ends!
  const steelPostGeo = mergeGeometries([
    new THREE.BoxGeometry(0.052, 2.16, 0.052).translate(0, 0.98, 0),
    // Subtle wire hook notches on the side of the galvanized profile
    new THREE.BoxGeometry(0.08, 0.03, 0.03).translate(0, 1.72, 0),
    new THREE.BoxGeometry(0.08, 0.03, 0.03).translate(0, 1.24, 0),
  ]);
  const steelPostMat = new THREE.MeshStandardMaterial({ color: 0xb8bec4, roughness: 0.44, metalness: 0.58 });

  const endPostGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.055, 0.068, 2.18, 6).translate(0, 0.99, 0),
    new THREE.CylinderGeometry(0.038, 0.044, 1.65, 5).rotateZ(0.62).translate(0.45, 0.66, 0),
  ]);
  const endPostMat = new THREE.MeshStandardMaterial({ color: 0x624d36, roughness: 0.92 });

  // ---------------------------------------------------------------- 3. Place Near 3D Hochkultur Rows, Posts, Wires & Grapes
  const plantMats: THREE.Matrix4[] = [];
  const plantCols: THREE.Color[] = [];
  const grapeMats: THREE.Matrix4[] = [];
  const grapeCols: THREE.Color[] = [];
  const steelPostMats: THREE.Matrix4[] = [];
  const endPostMats: THREE.Matrix4[] = [];
  // Real visible 3D metallic tension wire ribbon geometry (2.4 cm tall quads so wires glint crisply in sunlight!)
  const wirePos: number[] = [], wireIdx: number[] = [];

  const pushWireSeg = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    const b = wirePos.length / 3;
    const hw = 0.013;
    wirePos.push(
      x1, y1 - hw, z1,  x2, y2 - hw, z2,
      x2, y2 + hw, z2,  x1, y1 + hw, z1,
    );
    wireIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };

  const q = new THREE.Quaternion(), up = new V3(0, 1, 0), ps = new V3(), sc = new V3();
  const MAX_PLANTS = 15500;
  const MAX_GRAPES = 5400;

  let nearIdx = 0;
  for (; nearIdx < nearCells.length && plantMats.length < MAX_PLANTS; nearIdx++) {
    const { ix, iz, rd } = nearCells[nearIdx]!;
    const vx = X0 + ix * TC, vz = Z0 + iz * TC;
    const rowAng = parcelAngle(ix, iz);
    const ca = Math.cos(rowAng), sa = Math.sin(rowAng);
    const pxN = -sa, pzN = ca;
    // Authentic Thermenlinie varieties: Zweigelt / St. Laurent (red) & Rotgipfler / Zierfandler (white)
    const isRedParcel = ((ix * 7 + iz * 13) & 3) < 2;

    // 6 parallel vineyard rows per 20 m cell (3.1 m authentic Thermenlinie tractor alley spacing)
    for (let r = -2.5; r <= 2.5 && plantMats.length < MAX_PLANTS; r += 1) {
      const ox = pxN * r * 3.1;
      const oz = pzN * r * 3.1;

      let prevX = 0, prevY = 0, prevZ = 0, hasPrev = false;
      let plantIdxInRow = 0;

      for (let along = -8.85; along <= 8.86 && plantMats.length < MAX_PLANTS; along += 1.18) {
        const x = vx + ox + ca * along;
        const z = vz + oz + sa * along;
        const nr = road.nearRoad(x, z);
        if (nr && nr.d < 6.4) {
          if (hasPrev) {
            q.setFromAxisAngle(up, -rowAng + Math.PI);
            endPostMats.push(new THREE.Matrix4().compose(ps.set(prevX + ca * 0.52, prevY - 0.06, prevZ + sa * 0.52), q, sc.set(1, 1, 1)));
          }
          hasPrev = false;
          continue;
        }
        if (spatial.blocked(x, z, 3.6) || spatial.inLandmarkZone(x, z, 2) || real.wood(x, z)) {
          if (hasPrev) {
            q.setFromAxisAngle(up, -rowAng + Math.PI);
            endPostMats.push(new THREE.Matrix4().compose(ps.set(prevX + ca * 0.52, prevY - 0.06, prevZ + sa * 0.52), q, sc.set(1, 1, 1)));
          }
          hasPrev = false;
          continue;
        }

        const y = meshH(x, z);
        const yAhead = meshH(x + ca * 0.7, z + sa * 0.7);
        const yBack = meshH(x - ca * 0.7, z - sa * 0.7);
        const pitch = Math.atan2(yAhead - yBack, 1.4);

        const eul = new THREE.Euler(0, -rowAng, pitch, 'YXZ');
        q.setFromEuler(eul);
        const sy = 0.92 + rng() * 0.18;
        plantMats.push(new THREE.Matrix4().compose(ps.set(x, y - 0.04, z), q, sc.set(0.98 + rng() * 0.08, sy, 0.94 + rng() * 0.16)));
        // Rich, sunlit Lower Austrian vineyard leaf green (calibrated for golden-hour lighting — NEVER washed-out pale mint!)
        plantCols.push(new THREE.Color().setHSL(0.24 + (rng() - 0.5) * 0.05, 0.42 + rng() * 0.16, 0.48 + rng() * 0.16));

        // Prominent timber Endsteher at the start of every continuous row run
        if (!hasPrev) {
          q.setFromAxisAngle(up, -rowAng);
          endPostMats.push(new THREE.Matrix4().compose(ps.set(x - ca * 0.58, y - 0.06, z - sa * 0.58), q, sc.set(1, 1, 1)));
        } else if (plantIdxInRow % 4 === 0) {
          // Galvanized steel Metallsteher placed cleanly BETWEEN two vine trunks (+0.59 m along row) so it's crisply visible!
          const sxp = x + ca * 0.59, szp = z + sa * 0.59;
          const syp = meshH(sxp, szp);
          q.setFromAxisAngle(up, -rowAng);
          steelPostMats.push(new THREE.Matrix4().compose(ps.set(sxp, syp - 0.06, szp), q, sc.set(1, 0.98 + rng() * 0.06, 1)));
        }

        // Visible 3D metallic tension wires along fruiting zone & upper catch levels
        if (hasPrev && rd < 54) {
          for (const wh of [0.78, 1.26, 1.74]) {
            pushWireSeg(prevX, prevY + wh, prevZ, x, y + wh, z);
          }
        }

        // Hanging 3D grape clusters tucked cleanly beneath the fruiting cordon on close roadside vines (< 46 m)
        if (rd < 46 && grapeMats.length < MAX_GRAPES && rng() < 0.78) {
          for (const sideSgn of [-1, 1]) {
            if (grapeMats.length >= MAX_GRAPES || rng() > 0.70) continue;
            const gx = x + ca * (rng() - 0.5) * 0.88 + pxN * sideSgn * 0.24;
            const gz = z + sa * (rng() - 0.5) * 0.88 + pzN * sideSgn * 0.24;
            const gy = y + (0.62 + rng() * 0.14) * sy;
            q.setFromAxisAngle(up, rng() * 6.283);
            const gs = 1.05 + rng() * 0.42;
            grapeMats.push(new THREE.Matrix4().compose(ps.set(gx, gy, gz), q, sc.set(gs, gs, gs)));
            if (isRedParcel) {
              grapeCols.push(new THREE.Color().setHSL(0.75 + (rng() - 0.5) * 0.04, 0.58, 0.16 + rng() * 0.08));
            } else {
              grapeCols.push(new THREE.Color().setHSL(0.18 + (rng() - 0.5) * 0.03, 0.68, 0.46 + rng() * 0.12));
            }
          }
        }

        prevX = x; prevY = y; prevZ = z; hasPrev = true;
        plantIdxInRow++;
      }

      // Timber Endsteher at the end of the row run
      if (hasPrev) {
        q.setFromAxisAngle(up, -rowAng + Math.PI);
        endPostMats.push(new THREE.Matrix4().compose(ps.set(prevX + ca * 0.56, prevY - 0.06, prevZ + sa * 0.56), q, sc.set(1, 1, 1)));
      }
    }
  }

  // CRITICAL FIX: Promote ANY unbuilt overflow nearCells directly to the front of farCells so ZERO bald hillside band ever occurs!
  if (nearIdx < nearCells.length) {
    farCells.unshift(...nearCells.slice(nearIdx));
  }

  if (plantMats.length) {
    const woodMesh = new THREE.InstancedMesh(vineWoodGeo, vineWoodMat, plantMats.length);
    const leafMesh = new THREE.InstancedMesh(vineLeafGeo, vineLeafMat, plantMats.length);
    for (let i = 0; i < plantMats.length; i++) {
      woodMesh.setMatrixAt(i, plantMats[i]!);
      leafMesh.setMatrixAt(i, plantMats[i]!);
      leafMesh.setColorAt(i, plantCols[i]!);
    }
    woodMesh.castShadow = leafMesh.castShadow = false;
    woodMesh.receiveShadow = true;
    leafMesh.receiveShadow = false;
    woodMesh.frustumCulled = leafMesh.frustumCulled = false;
    scene.add(woodMesh, leafMesh);
  }
  if (grapeMats.length) {
    const gm = new THREE.InstancedMesh(grapeClusterGeo, grapeMat, grapeMats.length);
    for (let i = 0; i < grapeMats.length; i++) {
      gm.setMatrixAt(i, grapeMats[i]!);
      gm.setColorAt(i, grapeCols[i]!);
    }
    gm.castShadow = false;
    gm.receiveShadow = true;
    gm.frustumCulled = false;
    scene.add(gm);
  }
  if (steelPostMats.length) {
    const sm = new THREE.InstancedMesh(steelPostGeo, steelPostMat, steelPostMats.length);
    for (let i = 0; i < steelPostMats.length; i++) sm.setMatrixAt(i, steelPostMats[i]!);
    sm.castShadow = false;
    sm.receiveShadow = true;
    sm.frustumCulled = false;
    scene.add(sm);
  }
  if (endPostMats.length) {
    const em = new THREE.InstancedMesh(endPostGeo, endPostMat, endPostMats.length);
    for (let i = 0; i < endPostMats.length; i++) em.setMatrixAt(i, endPostMats[i]!);
    em.castShadow = false;
    em.receiveShadow = true;
    em.frustumCulled = false;
    scene.add(em);
  }
  if (wireIdx.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
    wg.setIndex(wireIdx);
    wg.computeVertexNormals();
    const wm = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.38, metalness: 0.65, side: THREE.DoubleSide }));
    wm.castShadow = false;
    wm.receiveShadow = false;
    scene.add(wm);
  }

  // ---------------------------------------------------------------- 4. Seamless Mid/Far Vineyard Slope Strips (100% of overflow + 64..280 m!)
  // Distance-tiered geometry efficiency so ALL ~7,200 hillside vineyard cells up to 280 m render in 1 draw call with ZERO bald dirt slopes!
  const vPos: number[] = [], vUv: number[] = [], vNrm: number[] = [], vIdx: number[] = [];
  let farRows = 0;
  const MAX_FAR = 38000;

  for (let ci = 0; ci < farCells.length && farRows < MAX_FAR; ci++) {
    const { ix, iz, rd } = farCells[ci]!;
    const vx = X0 + ix * TC, vz = Z0 + iz * TC;
    const rowAng = parcelAngle(ix, iz);
    const ca = Math.cos(rowAng), sa = Math.sin(rowAng);
    const pxN = -sa, pzN = ca;

    if (rd <= 78) {
      // Close mid-band (14..78 m): 5 parallel rows x 2 segments (9.8 m each, 2 crossed quads) matching near 3D Hochkultur rows seamlessly!
      for (let r = -2; r <= 2 && farRows < MAX_FAR; r += 1) {
        const ox = pxN * r * 3.7, oz = pzN * r * 3.7;
        for (const along of [-4.9, 4.9]) {
          const cx = vx + ox + ca * along, cz = vz + oz + sa * along;
          const x1 = cx - ca * 4.95, z1 = cz - sa * 4.95;
          const x2 = cx + ca * 4.95, z2 = cz + sa * 4.95;
          const nr = road.nearRoad(cx, cz);
          if (nr && nr.d < 6.5) continue;
          if (spatial.blocked(cx, cz, 3.8) || spatial.inLandmarkZone(cx, cz, 2) || real.wood(cx, cz)) continue;
          const y1 = meshH(x1, z1) - 0.06, y2 = meshH(x2, z2) - 0.06;
          const h = 1.75 + rng() * 0.2;
          const tilt = 0.16;
          for (const sgn of [-1, 1]) {
            const b = vPos.length / 3;
            const bx = pxN * tilt * sgn, bz = pzN * tilt * sgn;
            vPos.push(x1 - bx, y1, z1 - bz, x2 - bx, y2, z2 - bz, x2 + bx, y2 + h, z2 + bz, x1 + bx, y1 + h, z1 + bz);
            vUv.push(0, 0, 1.5, 0, 1.5, 1, 0, 1);
            const nyv = 0.94, nxv = pxN * 0.34 * sgn, nzv = pzN * 0.34 * sgn;
            vNrm.push(nxv, nyv, nzv, nxv, nyv, nzv, nxv, nyv, nzv, nxv, nyv, nzv);
            vIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
          }
          farRows++;
        }
      }
    } else {
      // Mid/Far sweeping hillsides (78..280 m): 4 rows x 1 continuous 19.6 m single-quad strip (just 4 quads = 8 tris per 20 m cell!)
      for (let r = -1.5; r <= 1.5 && farRows < MAX_FAR; r += 1) {
        const ox = pxN * r * 4.75, oz = pzN * r * 4.75;
        const cx = vx + ox, cz = vz + oz;
        if (spatial.blocked(cx, cz, 3.8) || spatial.inLandmarkZone(cx, cz, 2) || real.wood(cx, cz)) continue;
        const x1 = cx - ca * 9.8, z1 = cz - sa * 9.8;
        const x2 = cx + ca * 9.8, z2 = cz + sa * 9.8;
        const y1 = meshH(x1, z1) - 0.08, y2 = meshH(x2, z2) - 0.08;
        const h = 1.80 + rng() * 0.22;
        const b = vPos.length / 3;
        vPos.push(x1, y1, z1, x2, y2, z2, x2, y2 + h, z2, x1, y1 + h, z1);
        vUv.push(0, 0, 3.0, 0, 3.0, 1, 0, 1);
        vNrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        vIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        farRows++;
      }
    }
  }

  if (farRows > 0) {
    const [fc, fg] = canvas2d(512, 256);
    // Gleaming galvanized Metallsteher posts rising slightly above the green Laubwand canopy
    fg.fillStyle = '#aeb4ba';
    for (const px of [18, 256, 494]) fg.fillRect(px - 3.5, 4, 7, 250);
    // Woody rootstock stems along base
    fg.fillStyle = '#4e3b27';
    for (let px = 64; px < 480; px += 82) fg.fillRect(px - 3, 180, 6, 76);
    // Rich sunlit Laubwand grape foliage matching near 3D rows seamlessly
    for (let i = 0; i < 1650; i++) {
      const u = rng(), lx = 4 + u * 504;
      const topY = 34 + Math.sin(u * Math.PI * 10) * 14;
      const botY = 208 + Math.sin(u * Math.PI * 11) * 10;
      const ly = topY + rng() * (botY - topY), g = 34 + (rng() * 48 | 0);
      fg.fillStyle = `rgb(${(g * 0.64) | 0},${g + 26},${(g * 0.24) | 0})`;
      fg.beginPath(); fg.ellipse(lx, ly, 5 + rng() * 7, 3.5 + rng() * 6, rng() * 3.14, 0, 6.283); fg.fill();
    }
    const farTex = new THREE.CanvasTexture(fc);
    farTex.wrapS = THREE.RepeatWrapping;
    farTex.colorSpace = THREE.SRGBColorSpace;
    farTex.anisotropy = 4;
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
    fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vUv, 2));
    fGeo.setAttribute('normal', new THREE.Float32BufferAttribute(vNrm, 3));
    fGeo.setIndex(vIdx);
    const farMat = new THREE.MeshStandardMaterial({ map: farTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92 });
    hook(farMat, 'ww-far-vine-v2', s => {
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0'));
    });
    const fMesh = new THREE.Mesh(fGeo, farMat);
    fMesh.castShadow = false;
    fMesh.receiveShadow = true;
    scene.add(fMesh);
  }

  // ---------------------------------------------------------------- 5. Traditional Thermenlinie Weingartenhütten / Hiatahütten
  const hutWallGeo = new THREE.BoxGeometry(2.8, 2.3, 2.3).translate(0, 1.15, 0);
  const hutRoofGeo = (() => {
    const p = new Float32Array([
      -1.65, 2.18, -1.45,  1.65, 2.18, -1.45,  1.65, 3.55, 0,
      -1.65, 2.18, -1.45,  1.65, 3.55, 0,     -1.65, 3.55, 0,
      -1.65, 2.18,  1.45,  1.65, 3.55, 0,      1.65, 2.18,  1.45,
      -1.65, 2.18,  1.45, -1.65, 3.55, 0,      1.65, 3.55, 0,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  })();
  const hutDoorGeo = new THREE.BoxGeometry(0.85, 1.75, 0.08).translate(0, 0.88, 1.16);
  const hutPlinthGeo = new THREE.BoxGeometry(2.92, 1.4, 2.42).translate(0, -0.68, 0);

  const hutMats: THREE.Matrix4[] = [];
  const usedHutSpots: [number, number][] = [];
  for (let ci = 0; ci < nearCells.length && hutMats.length < 18; ci += 5) {
    const { ix, iz, rd } = nearCells[ci]!;
    if (rd < 20 || rd > 62) continue;
    const hx = X0 + ix * TC + (rng() - 0.5) * 10;
    const hz = Z0 + iz * TC + (rng() - 0.5) * 10;
    if (spatial.blocked(hx, hz, 8) || spatial.inLandmarkZone(hx, hz, 5) || real.wood(hx, hz)) continue;
    if (usedHutSpots.some(([ux, uz]) => (ux - hx) ** 2 + (uz - hz) ** 2 < 140 * 140)) continue;
    usedHutSpots.push([hx, hz]);
    const hy = meshH(hx, hz);
    q.setFromAxisAngle(up, -parcelAngle(ix, iz) + (rng() < 0.5 ? 0 : Math.PI));
    hutMats.push(new THREE.Matrix4().compose(ps.set(hx, hy, hz), q, sc.set(1, 1, 1)));
  }

  if (hutMats.length) {
    const hw = new THREE.InstancedMesh(hutWallGeo, new THREE.MeshStandardMaterial({ color: 0xddd4c2, roughness: 0.94 }), hutMats.length);
    const hr = new THREE.InstancedMesh(hutRoofGeo, new THREE.MeshStandardMaterial({ color: 0x9b4e34, roughness: 0.86, side: THREE.DoubleSide }), hutMats.length);
    const hd = new THREE.InstancedMesh(hutDoorGeo, new THREE.MeshStandardMaterial({ color: 0x4b3421, roughness: 0.92 }), hutMats.length);
    const hp = new THREE.InstancedMesh(hutPlinthGeo, new THREE.MeshStandardMaterial({ color: 0x7b7468, roughness: 0.96 }), hutMats.length);
    for (let i = 0; i < hutMats.length; i++) {
      hw.setMatrixAt(i, hutMats[i]!);
      hr.setMatrixAt(i, hutMats[i]!);
      hd.setMatrixAt(i, hutMats[i]!);
      hp.setMatrixAt(i, hutMats[i]!);
    }
    for (const m of [hw, hr, hd, hp]) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  }

  return {
    nearVinePlants: plantMats.length,
    grapeClusters: grapeMats.length,
    trellisPosts: steelPostMats.length + endPostMats.length,
    farRows,
    huts: hutMats.length,
  };
}
