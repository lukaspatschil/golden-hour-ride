import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas2d, GL, type Images } from '../util';
import type { Road } from '../road';
import type { Terrain } from '../terrain';
import { AQUAEDUKT_S, KLAUSE_S0, KLAUSE_S1, type SpatialIndex } from './spatial';
import { makeRng } from './rng';

const V3 = THREE.Vector3;

export interface LandmarksResult {
  aquaedukt: number;
  klauseCliffs: number;
  heroChurches: number;
  monuments: number;
}

/** BoxGeometry whose UVs are scaled to true world metres so merged masonry never stretches. */
function stoneBox(w: number, h: number, d: number, tileM = 3.2): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes['uv']!;
  const nrm = g.attributes['normal']!;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    if (nx > 0.5) uv.setXY(i, (u * d) / tileM, (v * h) / tileM);
    else if (ny > 0.5) uv.setXY(i, (u * w) / tileM, (v * d) / tileM);
    else uv.setXY(i, (u * w) / tileM, (v * h) / tileM);
  }
  return g;
}

/** Real iconic Wienerwald landmarks placed at their true GPS locations along the 30.4 km loop:
 *  - Aquädukt Mödling (1. Wiener Hochquellenleitung, 1873) spanning directly over the Mödlinger Klause road (s = 28,741 m)
 *  - Mödlinger Klause pale chalky Hauptdolomit rock cliffs + perched Schwarzföhren on both gorge walls (s = 28,020..28,960 m)
 *  - Ruine Burg Mödling (s = 28,241 m) & Schwarzer Turm (s = 28,981 m) on the Klause crags
 *  - Husarentempel on Kleiner Anninger (s = 27,691 m), Burg Wildegg (Sittendorf), Anninger Wilhelmswarte
 *  - 5 Hero Baroque Parish Churches with clock towers & copper Zwiebelturm onion domes (Sittendorf, Gumpoldskirchen, Siegenfeld, Gaaden, Hinterbrühl) */
export function buildLandmarks(scene: THREE.Scene, road: Road, terrain: Terrain, spatial: SpatialIndex, img: Images): LandmarksResult {
  const rng = makeRng(18732026);
  const { meshH } = terrain;
  const pose = { p: new V3(), t: new V3(), r: new V3() };

  // ---------------------------------------------------------------- 1. Shared Crisp Masonry, Hauptdolomit & Clock Textures
  // Warm Viennese sandstone/limestone ashlar for Aquädukt piers, spandrels & conduit gallery (world-scale UV tiled)
  const [sc, sg] = canvas2d(256, 256);
  sg.fillStyle = '#c8bfac';
  sg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    sg.fillStyle = 'rgba(62,54,42,0.38)';
    sg.fillRect(0, y, 256, 2.5);
    const off = ((y / 32) % 2) * 32;
    for (let x = off - 32; x < 256; x += 64) {
      const l = 186 + ((rng() - 0.5) * 30 | 0);
      sg.fillStyle = `rgb(${l},${l - 7},${l - 19})`;
      sg.fillRect(x + 2.5, y + 2.5, 59, 27);
      sg.fillStyle = 'rgba(62,54,42,0.26)';
      sg.fillRect(x, y, 2.5, 32);
    }
  }
  const ashlarTex = new THREE.CanvasTexture(sc);
  ashlarTex.wrapS = ashlarTex.wrapT = THREE.RepeatWrapping;
  ashlarTex.colorSpace = THREE.SRGBColorSpace;
  ashlarTex.anisotropy = GL.maxAniso;
  const ashlarMat = new THREE.MeshStandardMaterial({ map: ashlarTex, roughness: 0.92 });

  // Contrasting warm terracotta-brick masonry for authentic 1873 Hochquellenleitung Ziegelbögen arch rings
  const [bc, bg] = canvas2d(256, 256);
  bg.fillStyle = '#8b4a34';
  bg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    bg.fillStyle = 'rgba(42,26,20,0.42)';
    bg.fillRect(0, y, 256, 2);
    const off = ((y / 16) % 2) * 18;
    for (let x = off - 18; x < 256; x += 36) {
      const v = 132 + ((rng() - 0.5) * 36 | 0);
      bg.fillStyle = `rgb(${v + 24},${(v * 0.58) | 0},${(v * 0.42) | 0})`;
      bg.fillRect(x + 2, y + 2, 32, 12);
    }
  }
  const brickArchTex = new THREE.CanvasTexture(bc);
  brickArchTex.wrapS = brickArchTex.wrapT = THREE.RepeatWrapping;
  brickArchTex.colorSpace = THREE.SRGBColorSpace;
  brickArchTex.anisotropy = GL.maxAniso;
  const brickArchMat = new THREE.MeshStandardMaterial({ map: brickArchTex, roughness: 0.90 });

  // Pale chalky Hauptdolomit limestone texture: real Poly Haven CC0 rock micro-detail desaturated & lifted to crisp pale grey-cream
  const [dc, dg] = canvas2d(512, 512);
  dg.drawImage(img.rock, 0, 0, 512, 512);
  const dImg = dg.getImageData(0, 0, 512, 512);
  const dd = dImg.data;
  for (let i = 0; i < dd.length; i += 4) {
    const lum = dd[i]! * 0.299 + dd[i + 1]! * 0.587 + dd[i + 2]! * 0.114;
    // Lift dark rock into authentic pale chalky Wienerwald Dolomite (#c6c2b8 .. #e6e3da) while keeping sharp fracture contrast
    const v = Math.max(75, Math.min(238, (lum - 115) * 1.15 + 194));
    dd[i] = v;
    dd[i + 1] = Math.max(70, v - 3);
    dd[i + 2] = Math.max(64, v - 10);
  }
  dg.putImageData(dImg, 0, 0);
  // Subtle organic dolomite crevice cracks (short fractured segments — never full-width horizontal stripes!)
  dg.strokeStyle = 'rgba(54,52,48,0.14)';
  for (let k = 0; k < 28; k++) {
    dg.lineWidth = 1.0 + rng() * 1.8;
    const x0 = rng() * 440, y0 = rng() * 512, segW = 45 + rng() * 120;
    dg.beginPath();
    dg.moveTo(x0, y0);
    dg.quadraticCurveTo(x0 + segW * 0.5, y0 + (rng() - 0.5) * 32, x0 + segW, y0 + (rng() - 0.5) * 24);
    dg.stroke();
  }
  const dolomiteTex = new THREE.CanvasTexture(dc);
  dolomiteTex.wrapS = dolomiteTex.wrapT = THREE.RepeatWrapping;
  dolomiteTex.repeat.set(2, 2);
  dolomiteTex.colorSpace = THREE.SRGBColorSpace;
  dolomiteTex.anisotropy = GL.maxAniso;
  const dolomiteMat = new THREE.MeshStandardMaterial({ map: dolomiteTex, roughness: 0.96, flatShading: true });

  // Baroque Church Clock Dial Texture (dark navy/black face with gold Roman-style ticks & hands)
  const [cc, cg] = canvas2d(128, 128);
  cg.fillStyle = '#1b2330';
  cg.beginPath(); cg.arc(64, 64, 58, 0, 6.283); cg.fill();
  cg.strokeStyle = '#dfb555'; cg.lineWidth = 5;
  cg.beginPath(); cg.arc(64, 64, 54, 0, 6.283); cg.stroke();
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * 6.283;
    cg.beginPath();
    cg.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
    cg.lineTo(64 + Math.cos(a) * 49, 64 + Math.sin(a) * 49);
    cg.lineWidth = h % 3 === 0 ? 4 : 2;
    cg.stroke();
  }
  cg.strokeStyle = '#f2cc6b'; cg.lineWidth = 4;
  cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64 + 24, 64 + 18); cg.stroke();
  cg.lineWidth = 2.8;
  cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64 + 38, 64); cg.stroke();
  const clockTex = new THREE.CanvasTexture(cc);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  const clockMat = new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.55 });

  const creamPlasterMat = new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.92 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xada493, roughness: 0.94 });
  const ruinStoneMat = new THREE.MeshStandardMaterial({ map: ashlarTex, color: 0xb2aa9a, roughness: 0.96 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x4b7e68, roughness: 0.58, metalness: 0.30 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdca842, roughness: 0.35, metalness: 0.65 });
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x383a40, roughness: 0.82 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xa64e32, roughness: 0.84, side: THREE.DoubleSide });
  // Arched Baroque Church Nave Window Texture (warm carved limestone surround + dark leaded glass panes)
  const [nwc, nwg] = canvas2d(64, 128);
  nwg.fillStyle = '#e6decb';
  nwg.fillRect(0, 0, 64, 128);
  // Outer carved stone arch surround
  nwg.fillStyle = '#c5bca9';
  nwg.beginPath();
  nwg.arc(32, 34, 27, Math.PI, 0);
  nwg.lineTo(59, 122); nwg.lineTo(5, 122); nwg.closePath();
  nwg.fill();
  // Recessed dark leaded window glass
  nwg.fillStyle = '#293440';
  nwg.beginPath();
  nwg.arc(32, 35, 20, Math.PI, 0);
  nwg.lineTo(52, 116); nwg.lineTo(12, 116); nwg.closePath();
  nwg.fill();
  // Fine leaded-glass mullions & warm highlight glint
  nwg.strokeStyle = '#7c7870'; nwg.lineWidth = 2;
  nwg.beginPath();
  nwg.moveTo(32, 15); nwg.lineTo(32, 116);
  for (const wy of [44, 68, 92]) { nwg.moveTo(12, wy); nwg.lineTo(52, wy); }
  nwg.stroke();
  nwg.fillStyle = 'rgba(218,196,154,0.22)';
  nwg.fillRect(15, 48, 14, 16);
  const naveWinTex = new THREE.CanvasTexture(nwc);
  naveWinTex.colorSpace = THREE.SRGBColorSpace;
  const naveWinMat = new THREE.MeshStandardMaterial({ map: naveWinTex, roughness: 0.55 });

  // ---------------------------------------------------------------- 2. Aquädukt Mödling (1. Wiener Hochquellenleitung, s = 28,741 m)
  // 7 monumental Roman limestone & brick-ring arches spanning directly across the Mödlinger Klause gorge!
  let aqPoseP = new V3(), aqPoseR = new V3();
  {
    road.at(AQUAEDUKT_S, pose);
    aqPoseP = pose.p.clone();
    aqPoseR = pose.r.clone();
    const G = new THREE.Group();
    G.position.set(pose.p.x, pose.p.y, pose.p.z);
    // Align aqueduct span perpendicular to the road (local X runs across road, local Z along road)
    G.rotation.y = Math.atan2(-pose.r.z, pose.r.x);

    const stoneParts: THREE.BufferGeometry[] = [];
    const brickParts: THREE.BufferGeometry[] = [];
    const SPAN = 15.0; // 15 m bay -> central arch gives 11.8 m clear roadway width
    const PIER_W = 3.2;
    const DEPTH = 5.4;
    const SPRING_Y = 7.2; // arch springs at 7.2 m -> crown clearance ~12.4 m over the asphalt
    const ARCH_R = (SPAN - PIER_W) * 0.5; // 5.9 m radius
    const TOP_Y = SPRING_Y + ARCH_R + 3.8; // ~16.9 m tall grand viaduct

    // 7 arches (-3..+3) = 8 massive tapering limestone piers reaching deep into the valley slopes
    for (let p = -4; p <= 3; p++) {
      const px = (p + 0.5) * SPAN;
      stoneParts.push(stoneBox(PIER_W + 0.85, 11, DEPTH + 0.85, 3.0).translate(px, -4.0, 0));
      stoneParts.push(stoneBox(PIER_W, SPRING_Y + 4.2, DEPTH, 3.0).translate(px, SPRING_Y * 0.5 - 1.4, 0));
      // Projecting carved sandstone impost capital & pilaster buttress strip
      stoneParts.push(stoneBox(PIER_W + 0.65, 0.58, DEPTH + 0.65, 2.4).translate(px, SPRING_Y, 0));
      stoneParts.push(stoneBox(0.95, TOP_Y - 1.5, DEPTH + 0.36, 3.0).translate(px, (TOP_Y - 1.5) * 0.5, 0));
    }

    // Semicircular vaulted terracotta-brick arch rings (Ziegelbögen) & airtight limestone spandrel walls
    const SEGS = 14;
    for (let a = -3; a <= 3; a++) {
      const cx = a * SPAN;
      // Solid pier-haunch spandrel cheeks sealing arch springings tightly to adjacent piers (zero sky slits!)
      const cheekH = TOP_Y - 1.5 - SPRING_Y;
      stoneParts.push(stoneBox(1.85, cheekH, DEPTH - 0.16, 3.2).translate(cx - ARCH_R - 0.35, SPRING_Y + cheekH * 0.5, 0));
      stoneParts.push(stoneBox(1.85, cheekH, DEPTH - 0.16, 3.2).translate(cx + ARCH_R + 0.35, SPRING_Y + cheekH * 0.5, 0));
      for (let s = 0; s < SEGS; s++) {
        const a0 = (s / SEGS) * Math.PI;
        const a1 = ((s + 1) / SEGS) * Math.PI;
        const am = (a0 + a1) * 0.5;
        const x0 = cx - Math.cos(a0) * ARCH_R, x1 = cx - Math.cos(a1) * ARCH_R;
        const y0 = SPRING_Y + Math.sin(a0) * ARCH_R, y1 = SPRING_Y + Math.sin(a1) * ARCH_R;
        const xm = (x0 + x1) * 0.5, ym = (y0 + y1) * 0.5;
        const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.16;
        // Contrasting red-brick arch ring voussoir block (recessed slightly from pilaster, proud of spandrel)
        brickParts.push(stoneBox(segLen, 0.96, DEPTH + 0.20, 2.2).rotateZ(Math.PI * 0.5 - am).translate(xm, ym + 0.38, 0));
        // Airtight limestone spandrel wall filling cleanly from arch extrados up to deck cornice
        const spH = Math.max(0.55, TOP_Y - 1.45 - (ym + 0.36));
        stoneParts.push(stoneBox(Math.abs(x1 - x0) + 0.65, spH, DEPTH - 0.18, 3.2).translate(xm, ym + 0.36 + spH * 0.5, 0));
      }
    }

    // World-scale UV tiled top water-conduit gallery, protruding cornice molding, and parapet walls (ZERO stretching!)
    const totalLen = 7 * SPAN + PIER_W + 2;
    stoneParts.push(stoneBox(totalLen, 0.65, DEPTH + 0.95, 3.2).translate(0, TOP_Y - 1.38, 0));
    stoneParts.push(stoneBox(totalLen, 1.55, DEPTH + 0.22, 3.2).translate(0, TOP_Y - 0.30, 0));
    stoneParts.push(stoneBox(totalLen, 0.38, DEPTH + 0.62, 3.2).translate(0, TOP_Y + 0.60, 0));
    // Decorative corbel dentil blocks along the main cornice frieze
    for (let cx = -totalLen * 0.48; cx <= totalLen * 0.48; cx += 2.2) {
      brickParts.push(stoneBox(0.42, 0.36, DEPTH + 0.72, 1.8).translate(cx, TOP_Y - 1.82, 0));
    }

    const aqStone = new THREE.Mesh(mergeGeometries(stoneParts), ashlarMat);
    const aqBrick = new THREE.Mesh(mergeGeometries(brickParts), brickArchMat);
    aqStone.castShadow = aqBrick.castShadow = true;
    aqStone.receiveShadow = aqBrick.receiveShadow = true;
    G.add(aqStone, aqBrick);
    scene.add(G);
  }

  // ---------------------------------------------------------------- 3. Mödlinger Klause Pale Chalky Hauptdolomit Cliffs
  // Craggy, angular, sharp-faceted pale limestone crags flanking BOTH sides of the narrow Klause gorge + Aquädukt abutments!
  let klauseCliffs = 0;
  {
    const rawRock = new THREE.IcosahedronGeometry(1, 1);
    const rockBase = rawRock.toNonIndexed(); // crisp flat-shaded faceted dolomite faces (NOT smooth round blobs!)
    const rp = rockBase.attributes['position']!;
    for (let i = 0; i < rp.count; i++) {
      const vx = rp.getX(i), vy = rp.getY(i), vz = rp.getZ(i);
      // Angular stepped dolomite ledges + craggy fractured silhouette
      const strata = 0.86 + 0.26 * Math.sin(vy * 6.2 + vx * 3.8);
      const jag = 0.84 + 0.34 * Math.abs(Math.sin(vx * 4.7 + vz * 5.1));
      const topFlatten = vy > 0.55 ? 0.55 + (vy - 0.55) * 0.55 : vy;
      rp.setXYZ(i, vx * strata * jag, topFlatten * 1.15, vz * strata * (0.9 + 0.22 * Math.cos(vy * 4.3)));
    }
    rockBase.computeVertexNormals();

    const cliffMats: THREE.Matrix4[] = [];
    const cliffCols: THREE.Color[] = [];
    const q = new THREE.Quaternion(), ps = new V3(), sc = new V3(), col = new THREE.Color();

    // Gorge walls along BOTH sides of Mödlinger Klause (s = 28,020..28,960 m)
    for (let s = KLAUSE_S0; s <= KLAUSE_S1; s += 20) {
      const distToAq = Math.abs(s - AQUAEDUKT_S);
      if (distToAq < 24) continue; // Keep central Aquädukt roadway arches 100% open!
      road.at(s, pose);
      for (const side of [-1, 1] as const) {
        for (const tier of [0, 1]) {
          // Near Aquädukt approach (24..55 m away), pull lower tier slightly wider so the viaduct stands out grandly
          const extraW = distToAq < 58 && tier === 0 ? 5.5 : 0;
          const dist = (tier === 0 ? 13.5 : 27.5) + extraW + rng() * 7.5;
          const x = pose.p.x + pose.r.x * side * dist + (rng() - 0.5) * 5.5;
          const z = pose.p.z + pose.r.z * side * dist + (rng() - 0.5) * 5.5;
          const nr = road.nearRoad(x, z);
          if (nr && nr.d < 10.5) continue;
          if (spatial.blocked(x, z, 3.0)) continue;
          const y = meshH(x, z);
          const sx = 5.8 + rng() * 6.8;
          const sy = (tier === 0 ? 9.5 : 17.5) + rng() * 8.5;
          const sz = 5.2 + rng() * 6.2;
          q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.18, rng() * 6.283, (rng() - 0.5) * 0.18));
          cliffMats.push(new THREE.Matrix4().compose(ps.set(x, y + sy * 0.24 - 1.8, z), q, sc.set(sx, sy, sz)));
          // Crisp pale chalky dolomite limestone tints (cool pale grey to warm cream limestone)
          cliffCols.push(col.setHSL(0.10 + rng() * 0.03, 0.03 + rng() * 0.04, 0.80 + rng() * 0.14).clone());
          klauseCliffs++;
        }
      }
    }

    // Cliff abutments gripping the outer Aquädukt piers on BOTH sides of the valley (|offset| = 26..50 m)
    for (const side of [-1, 1] as const) {
      for (const dist of [28, 40, 52]) {
        const x = aqPoseP.x + aqPoseR.x * side * dist + (rng() - 0.5) * 4;
        const z = aqPoseP.z + aqPoseR.z * side * dist + (rng() - 0.5) * 4;
        const y = meshH(x, z);
        const sx = 8.5 + rng() * 5.0;
        const sy = 12.5 + rng() * 7.5;
        const sz = 7.5 + rng() * 4.5;
        q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.15, rng() * 6.283, (rng() - 0.5) * 0.15));
        cliffMats.push(new THREE.Matrix4().compose(ps.set(x, y + sy * 0.22 - 2.0, z), q, sc.set(sx, sy, sz)));
        cliffCols.push(col.setHSL(0.10 + rng() * 0.02, 0.04, 0.82 + rng() * 0.12).clone());
        klauseCliffs++;
      }
    }

    if (cliffMats.length) {
      const cm = new THREE.InstancedMesh(rockBase, dolomiteMat, cliffMats.length);
      for (let i = 0; i < cliffMats.length; i++) {
        cm.setMatrixAt(i, cliffMats[i]!);
        cm.setColorAt(i, cliffCols[i]!);
      }
      cm.castShadow = false;
      cm.receiveShadow = true;
      cm.frustumCulled = false;
      scene.add(cm);
    }
  }

  // ---------------------------------------------------------------- 4. Monumental Historic Landmarks
  let monuments = 0;

  // A. Ruine Burg Mödling — perched high on the limestone cliff overlooking the Mödlinger Klause (s = 28,241 m)
  {
    const bx = 3268, bz = -3270;
    const by = meshH(bx, bz);
    const G = new THREE.Group();
    G.position.set(bx, by - 1.5, bz);
    G.rotation.y = 0.4;
    const ruinParts = [
      stoneBox(24, 9.5, 1.8, 3.2).translate(0, 4.75, 7),
      stoneBox(22, 8.2, 1.8, 3.2).translate(0, 4.1, -7),
      stoneBox(1.8, 7.5, 14, 3.2).translate(-11, 3.75, 0),
      stoneBox(1.8, 10.5, 14, 3.2).translate(11, 5.25, 0),
      stoneBox(7.2, 19.5, 7.2, 3.0).translate(-4.5, 9.75, -1),
      stoneBox(10, 12.5, 6, 3.2).translate(5.5, 6.25, 1),
    ];
    for (let m = -10; m <= 10; m += 3.2) {
      ruinParts.push(stoneBox(1.4, 1.4, 1.9, 2.0).translate(m, 10.1, 7));
    }
    const rMesh = new THREE.Mesh(mergeGeometries(ruinParts), ruinStoneMat);
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    G.add(rMesh);
    scene.add(G);
    monuments++;
  }

  // B. Schwarzer Turm Mödling — iconic medieval square watchtower with steep dark pyramidal roof (s = 28,981 m)
  {
    const tx = 3885, tz = -3410;
    const ty = meshH(tx, tz);
    const G = new THREE.Group();
    G.position.set(tx, ty - 1.2, tz);
    G.rotation.y = 0.25;
    const body = new THREE.Mesh(mergeGeometries([
      stoneBox(6.8, 17.5, 6.8, 2.8).translate(0, 8.75, 0),
      stoneBox(7.6, 2.5, 7.6, 2.8).translate(0, 1.25, 0),
      stoneBox(7.3, 0.7, 7.3, 2.8).translate(0, 17.5, 0),
    ]), ruinStoneMat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 7.8, 4).rotateY(Math.PI / 4).translate(0, 21.7, 0), darkRoofMat);
    body.castShadow = roof.castShadow = true;
    body.receiveShadow = roof.receiveShadow = true;
    G.add(body, roof);
    scene.add(G);
    monuments++;
  }

  // C. Husarentempel — white neoclassical temple crowning the Kleiner Anninger summit
  {
    const hx = 2814, hz = -2458;
    const hy = meshH(hx, hz);
    const G = new THREE.Group();
    G.position.set(hx, hy - 0.8, hz);
    G.rotation.y = -0.35;
    const parts: THREE.BufferGeometry[] = [
      new THREE.BoxGeometry(15.5, 2.8, 10.5).translate(0, 1.4, 0),
      new THREE.BoxGeometry(12.2, 7.5, 7.2).translate(0, 6.5, 0),
      new THREE.BoxGeometry(15.0, 1.4, 9.8).translate(0, 10.8, 0),
      new THREE.ConeGeometry(8.5, 3.4, 4).rotateY(Math.PI / 4).scale(1.1, 1, 0.75).translate(0, 13.1, 0),
    ];
    for (const cz of [-4.4, 4.4]) {
      for (let cx = -6.0; cx <= 6.1; cx += 2.4) {
        parts.push(new THREE.CylinderGeometry(0.42, 0.50, 7.8, 8).translate(cx, 6.6, cz));
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(parts), creamPlasterMat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    G.add(mesh);
    scene.add(G);
    monuments++;
  }

  // D. Anninger Wilhelmswarte & Burg Wildegg
  {
    const wx = 1425, wz = 601, wy = meshH(wx, wz);
    const warte = new THREE.Mesh(mergeGeometries([
      new THREE.CylinderGeometry(3.2, 4.0, 22, 10).translate(0, 11, 0),
      new THREE.CylinderGeometry(4.1, 3.6, 2.6, 10).translate(0, 22.8, 0),
    ]), warmStoneMat);
    warte.position.set(wx, wy - 1, wz);
    scene.add(warte);
    monuments++;

    const gx = -4868, gz = -3180, gy = meshH(gx, gz);
    const wildegg = new THREE.Group();
    wildegg.position.set(gx, gy - 1.5, gz);
    wildegg.add(
      new THREE.Mesh(mergeGeometries([
        new THREE.BoxGeometry(28, 12, 18).translate(0, 6, 0),
        new THREE.BoxGeometry(7.5, 22, 7.5).translate(-10, 11, -5),
      ]), creamPlasterMat),
      new THREE.Mesh(new THREE.ConeGeometry(6.2, 8, 4).rotateY(Math.PI / 4).translate(-10, 26, -5), terracottaMat),
    );
    scene.add(wildegg);
    monuments++;
  }

  // ---------------------------------------------------------------- 5. Hero Baroque Wienerwald Parish Churches
  // All geometries & materials shared cleanly outside the loop (zero per-church allocations!)
  const onionGeo = (() => {
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(2.6, 0.2),
      new THREE.Vector2(3.1, 1.5),
      new THREE.Vector2(2.1, 3.1),
      new THREE.Vector2(0.85, 4.4),
      new THREE.Vector2(1.25, 5.2),
      new THREE.Vector2(0.45, 6.4),
      new THREE.Vector2(0.10, 8.6),
      new THREE.Vector2(0.0, 8.9),
    ];
    return new THREE.LatheGeometry(pts, 12);
  })();

  const louverMat = new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.95 });
  const churchGableGeo = (() => {
    const p = new Float32Array([
      -9.0, 9.3, -5.25,  -9.0, 9.3,  5.25,  -9.0, 13.7, 0,
       9.0, 9.3,  5.25,   9.0, 9.3, -5.25,   9.0, 13.7, 0,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  })();
  const churchBodyGeo = mergeGeometries([
    new THREE.BoxGeometry(18, 9.4, 10.5).translate(0, 4.7, 0),
    new THREE.BoxGeometry(5.2, 22.6, 5.2).translate(-8.2, 11.3, 0),
    new THREE.BoxGeometry(5.8, 0.65, 5.8).translate(-8.2, 22.5, 0),
    new THREE.BoxGeometry(5.6, 0.5, 5.6).translate(-8.2, 14.9, 0),
  ]);
  const churchPlinthGeo = stoneBox(22.5, 4.8, 11.5, 2.8).translate(-1.2, -2.2, 0);
  const naveRoofGeo = (() => {
    const p = new Float32Array([
      -9.3, 9.1, -5.8,  9.3, 9.1, -5.8,  9.3, 13.8, 0,
      -9.3, 9.1, -5.8,  9.3, 13.8, 0,   -9.3, 13.8, 0,
      -9.3, 9.1,  5.8,  9.3, 13.8, 0,    9.3, 9.1,  5.8,
      -9.3, 9.1,  5.8, -9.3, 13.8, 0,    9.3, 13.8, 0,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  })();
  const crossGeo = mergeGeometries([
    new THREE.SphereGeometry(0.32, 8, 6).translate(0, 0.2, 0),
    new THREE.BoxGeometry(0.14, 1.9, 0.14).translate(0, 1.15, 0),
    new THREE.BoxGeometry(0.95, 0.14, 0.14).translate(0, 1.55, 0),
  ]);
  const clockGeo = new THREE.CircleGeometry(1.05, 16);
  const louverGeo = new THREE.BoxGeometry(1.3, 2.6, 0.12);
  const naveWinGeo = new THREE.BoxGeometry(1.15, 2.7, 0.12);
  const clockDirs: [number, number, number][] = [
    [0, 2.66, 0],
    [0, -2.66, Math.PI],
    [2.66, 0, Math.PI / 2],
    [-2.66, 0, -Math.PI / 2],
  ];

  let heroChurches = 0;
  for (const ch of spatial.heroChurches) {
    const y = meshH(ch.x, ch.z);
    const G = new THREE.Group();
    G.position.set(ch.x, y - 0.3, ch.z);
    G.rotation.y = ch.yaw;
    G.scale.setScalar(ch.scale);

    const body = new THREE.Mesh(churchBodyGeo, creamPlasterMat);
    const gable = new THREE.Mesh(churchGableGeo, creamPlasterMat);
    const plinth = new THREE.Mesh(churchPlinthGeo, ashlarMat);
    const naveRoof = new THREE.Mesh(naveRoofGeo, terracottaMat);
    const dome = new THREE.Mesh(onionGeo, copperMat);
    const cross = new THREE.Mesh(crossGeo, goldMat);

    body.castShadow = gable.castShadow = naveRoof.castShadow = dome.castShadow = true;
    body.receiveShadow = gable.receiveShadow = plinth.receiveShadow = naveRoof.receiveShadow = true;
    dome.position.set(-8.2, 22.5, 0);
    cross.position.set(-8.2, 31.2, 0);

    for (const [ox, oz, ry] of clockDirs) {
      const clk = new THREE.Mesh(clockGeo, clockMat);
      clk.position.set(-8.2 + ox, 19.7, oz);
      clk.rotation.y = ry;
      const lv = new THREE.Mesh(louverGeo, louverMat);
      lv.position.set(-8.2 + ox * 0.99, 16.9, oz * 0.99);
      lv.rotation.y = ry;
      G.add(clk, lv);
    }
    // Tall arched Baroque nave windows along both flanks + front/rear choir walls
    for (const zSide of [-5.28, 5.28]) {
      for (const wx of [-4.2, 0.0, 4.2]) {
        const w = new THREE.Mesh(naveWinGeo, naveWinMat);
        w.position.set(wx, 5.0, zSide);
        G.add(w);
      }
    }

    G.add(body, gable, plinth, naveRoof, dome, cross);
    scene.add(G);
    heroChurches++;
  }

  return { aquaedukt: 1, klauseCliffs, heroChurches, monuments };
}
