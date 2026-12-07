import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas2d, GL } from '../util';
import type { RealCourse } from '../real-course';
import type { Road } from '../road';
import type { Terrain } from '../terrain';
import type { SpatialIndex } from './spatial';
import { hook, makeRng } from './rng';

const V3 = THREE.Vector3;

export interface BuildingsResult {
  houses: number;
  churches: number;
  barns: number;
  commercial: number;
  balconies: number;
  dormers: number;
  walls: number;
  hedges: number;
}

/** Lower Austrian / Wienerwald buildings (6,400+ OSM footprints) + slope-conforming stone walls & hedges. */
export function buildBuildings(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, spatial: SpatialIndex): BuildingsResult {
  const rng = makeRng(19031903);
  const { meshH } = terrain;
  const B = spatial.buildings;

  // ---------------------------------------------------------------- 1. Procedural Textures
  const speck = (g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, base: number, spread: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const l = (base + (rng() - 0.5) * spread) | 0;
      g.fillStyle = `rgba(${l},${l - 3},${l - 9},0.34)`;
      g.fillRect(x0 + rng() * w, y0 + rng() * h, 2 + rng() * 5, 1 + rng() * 2);
    }
  };

  // 4x2 Facade Atlas (1024x512, each cell 256x256):
  // Top row (y=0..256, WebGL v=0.5..1.0): Upper/standard window bays for Styles 0..3
  // Bottom row (y=256..512, WebGL v=0.0..0.5): Ground-floor doors / Heurigen gates / barn doors / shopfronts for Styles 0..3
  const [ac, ag] = canvas2d(1024, 512);
  const drawBayBase = (ox: number, oy: number, warm: string) => {
    ag.fillStyle = warm;
    ag.fillRect(ox, oy, 256, 256);
    speck(ag, ox, oy, 256, 256, 206, 32, 550);
    // Subtle shadow band under eaves / floor stringcourse
    const gr = ag.createLinearGradient(0, oy, 0, oy + 28);
    gr.addColorStop(0, 'rgba(32,26,20,0.24)');
    gr.addColorStop(1, 'rgba(32,26,20,0)');
    ag.fillStyle = gr;
    ag.fillRect(ox, oy, 256, 28);
    // Crisp plaster stringcourse trim at bottom of story
    ag.fillStyle = 'rgba(255,250,240,0.22)';
    ag.fillRect(ox, oy + 247, 256, 9);
  };

  const drawWindow = (cx: number, cy: number, ww: number, wh: number, frame: string, shutter: string | null, flower: boolean) => {
    const x = cx - ww / 2, y = cy - wh / 2;
    ag.fillStyle = frame;
    ag.fillRect(x - 10, y - 10, ww + 20, wh + 20);
    const gl = ag.createLinearGradient(0, y, 0, y + wh);
    gl.addColorStop(0, '#24313f');
    gl.addColorStop(0.55, '#334454');
    gl.addColorStop(1, '#1f2933');
    ag.fillStyle = gl;
    ag.fillRect(x, y, ww, wh);
    ag.fillStyle = frame;
    ag.fillRect(cx - 2, y, 4, wh);
    ag.fillRect(x, cy - 2, ww, 4);
    if (shutter) {
      const sw = Math.round(ww * 0.42);
      for (const sx of [x - sw - 6, x + ww + 6]) {
        ag.fillStyle = 'rgba(0,0,0,0.22)';
        ag.fillRect(sx + 3, y + 3, sw, wh);
        ag.fillStyle = shutter;
        ag.fillRect(sx, y - 2, sw, wh + 4);
        ag.fillStyle = 'rgba(0,0,0,0.22)';
        for (let sy = y + 6; sy < y + wh - 4; sy += 8) ag.fillRect(sx + 4, sy, sw - 8, 2);
      }
    }
    ag.fillStyle = 'rgba(0,0,0,0.22)';
    ag.fillRect(x - 12, y + wh + 10, ww + 24, 6);
    ag.fillStyle = '#ddd7ca';
    ag.fillRect(x - 14, y + wh + 4, ww + 28, 7);
    if (flower) {
      ag.fillStyle = '#8b4a33';
      ag.fillRect(x + 6, y + wh - 6, ww - 12, 12);
      ag.fillStyle = '#3c5e27';
      ag.fillRect(x + 4, y + wh - 13, ww - 8, 9);
      ag.fillStyle = '#c43e38';
      for (let fx = x + 10; fx < x + ww - 12; fx += 14) {
        ag.beginPath();
        ag.arc(fx, y + wh - 11, 3.5, 0, 6.283);
        ag.fill();
      }
    }
  };

  // --- Row 0 (y = 0): Upper & standard windows ---
  // Col 0: Classic Lower Austrian village house w/ dark-green shutters & geraniums
  drawBayBase(0, 0, '#e2ddd1');
  drawWindow(128, 126, 70, 100, '#f3efe5', '#2a4a32', true);

  // Col 1: Austrian Bürgerhaus / villa w/ warm walnut shutters
  drawBayBase(256, 0, '#e5dfd1');
  drawWindow(256 + 128, 124, 76, 112, '#f5f1e7', '#5a3d2b', false);

  // Col 2: Rural Hof / Barn with weathered timber accent & cozy wood-framed window
  drawBayBase(512, 0, '#ded6c5');
  ag.fillStyle = 'rgba(84,58,38,0.68)';
  ag.fillRect(512, 0, 256, 12);
  ag.fillRect(512, 238, 256, 10);
  drawWindow(512 + 128, 126, 60, 82, '#ede6d8', '#4f3a27', false);

  // Col 3: Contemporary Austrian civic/commercial divided architectural windows (NOT solid black strips)
  drawBayBase(768, 0, '#ddd9d0');
  for (const wx of [768 + 66, 768 + 190]) {
    ag.fillStyle = '#ebe6dc';
    ag.fillRect(wx - 48, 66, 96, 112);
    const gl = ag.createLinearGradient(0, 72, 0, 172);
    gl.addColorStop(0, '#364758');
    gl.addColorStop(0.5, '#4c6072');
    gl.addColorStop(1, '#2b3947');
    ag.fillStyle = gl;
    ag.fillRect(wx - 42, 72, 84, 100);
    ag.fillStyle = '#e2ddd2';
    ag.fillRect(wx - 2, 72, 4, 100);
    ag.fillRect(wx - 42, 118, 84, 3);
    ag.fillStyle = '#c8c2b6';
    ag.fillRect(wx - 50, 176, 100, 6);
  }

  // --- Row 1 (y = 256): Ground-floor doors, Heurigen arched gates, barn doors, shopfronts ---
  // Col 0: Classic Austrian paneled wooden front door w/ stone surround & fanlight
  drawBayBase(0, 256, '#e2ddd1');
  ag.fillStyle = '#d4cec2';
  ag.fillRect(70, 256 + 64, 116, 192);
  ag.fillStyle = '#533722';
  ag.fillRect(82, 256 + 76, 92, 176);
  // Paneled relief & glass transom fanlight
  ag.fillStyle = '#334454';
  ag.fillRect(90, 256 + 84, 76, 30);
  ag.fillStyle = '#f0ece2';
  ag.fillRect(126, 256 + 84, 4, 30);
  ag.fillStyle = '#68462c';
  ag.fillRect(92, 256 + 126, 32, 46);
  ag.fillRect(132, 256 + 126, 32, 46);
  ag.fillRect(92, 256 + 184, 32, 54);
  ag.fillRect(132, 256 + 184, 32, 54);
  ag.fillStyle = '#d0b068';
  ag.fillRect(122, 256 + 178, 8, 5);
  ag.fillStyle = '#9e978b';
  ag.fillRect(64, 256 + 246, 128, 10);

  // Col 1: Lower Austrian arched Heurigen / Bürgerhaus courtyard gate (Torbogen)
  drawBayBase(256, 256, '#e5dfd1');
  ag.fillStyle = '#f2ede2';
  ag.beginPath();
  ag.arc(256 + 128, 256 + 128, 76, Math.PI, 0);
  ag.lineTo(256 + 204, 512);
  ag.lineTo(256 + 52, 512);
  ag.closePath();
  ag.fill();
  ag.fillStyle = '#3f5a3c'; // classic dark-green painted Heurigen wooden double gate
  ag.beginPath();
  ag.arc(256 + 128, 256 + 128, 64, Math.PI, 0);
  ag.lineTo(256 + 192, 512);
  ag.lineTo(256 + 64, 512);
  ag.closePath();
  ag.fill();
  ag.strokeStyle = 'rgba(20,28,18,0.45)';
  ag.lineWidth = 4;
  ag.beginPath();
  ag.moveTo(256 + 128, 256 + 64); ag.lineTo(256 + 128, 512);
  ag.stroke();
  for (let gx = 256 + 76; gx < 256 + 184; gx += 16) {
    ag.fillStyle = 'rgba(0,0,0,0.16)';
    ag.fillRect(gx, 256 + 115, 2, 140);
  }

  // Col 2: Rural Hof / Barn wide weathered timber double-door
  drawBayBase(512, 256, '#ded6c5');
  ag.fillStyle = '#5c432c';
  ag.fillRect(512 + 44, 256 + 68, 168, 188);
  ag.fillStyle = '#47321f';
  ag.fillRect(512 + 126, 256 + 68, 4, 188);
  for (let bx = 512 + 54; bx < 512 + 206; bx += 14) {
    ag.fillStyle = 'rgba(20,12,6,0.28)';
    ag.fillRect(bx, 256 + 68, 2, 188);
  }
  ag.strokeStyle = '#3c2a19';
  ag.lineWidth = 6;
  ag.strokeRect(512 + 47, 256 + 71, 162, 182);

  // Col 3: Contemporary civic/commercial glazed storefront entrance
  drawBayBase(768, 256, '#ddd9d0');
  ag.fillStyle = '#b9b4aa';
  ag.fillRect(768 + 34, 256 + 64, 188, 192);
  const sgl = ag.createLinearGradient(0, 256 + 72, 0, 512);
  sgl.addColorStop(0, '#3a4b5c');
  sgl.addColorStop(1, '#263442');
  ag.fillStyle = sgl;
  ag.fillRect(768 + 44, 256 + 74, 168, 178);
  ag.fillStyle = '#d8d4cc';
  ag.fillRect(768 + 126, 256 + 74, 4, 178);
  ag.fillRect(768 + 44, 256 + 112, 168, 4);

  const wallAtlas = new THREE.CanvasTexture(ac);
  wallAtlas.colorSpace = THREE.SRGBColorSpace;
  wallAtlas.anisotropy = GL.maxAniso;
  wallAtlas.wrapS = wallAtlas.wrapT = THREE.ClampToEdgeWrapping;

  // Plain plaster texture for church towers & shed trim (matched base albedo to wallAtlas)
  const [pc, pg] = canvas2d(128, 128);
  pg.fillStyle = '#e2ddd1';
  pg.fillRect(0, 0, 128, 128);
  speck(pg, 0, 0, 128, 128, 206, 32, 480);
  const plasterTex = new THREE.CanvasTexture(pc);
  plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping;
  plasterTex.colorSpace = THREE.SRGBColorSpace;

  // Gable triangle plaster texture (exact wall base tone + soft eave shadow + small centered attic window)
  const [gc, gg] = canvas2d(256, 256);
  gg.fillStyle = '#e2ddd1';
  gg.fillRect(0, 0, 256, 256);
  speck(gg, 0, 0, 256, 256, 206, 32, 550);
  gg.strokeStyle = 'rgba(32,24,18,0.28)';
  gg.lineWidth = 16;
  gg.beginPath();
  gg.moveTo(0, 256); gg.lineTo(128, 4); gg.lineTo(256, 256);
  gg.stroke();
  // Small centered attic window
  gg.fillStyle = '#f2eee4';
  gg.fillRect(104, 132, 48, 56);
  gg.fillStyle = '#25323f';
  gg.fillRect(110, 138, 36, 44);
  gg.fillStyle = '#f2eee4';
  gg.fillRect(126, 138, 4, 44);
  gg.fillRect(110, 158, 36, 4);
  const gablePlasterTex = new THREE.CanvasTexture(gc);
  gablePlasterTex.colorSpace = THREE.SRGBColorSpace;
  gablePlasterTex.anisotropy = GL.maxAniso;

  // Warm weathered stone/render basement plinth (Sockel)
  const [plc, sg] = canvas2d(128, 128);
  sg.fillStyle = '#8b857a';
  sg.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    sg.fillStyle = 'rgba(40,36,30,0.34)';
    sg.fillRect(0, y, 128, 2);
    const off = (y / 16) % 2 ? 16 : 0;
    for (let x = off; x < 128; x += 32) {
      const v = 120 + (rng() * 32 | 0);
      sg.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      sg.fillRect(x + 2, y + 2, 28, 12);
    }
  }
  const plinthTex = new THREE.CanvasTexture(plc);
  plinthTex.wrapS = plinthTex.wrapT = THREE.RepeatWrapping;
  plinthTex.colorSpace = THREE.SRGBColorSpace;

  // Bright overlapping clay roof tile texture (neutral bright ~225 so terracotta tints glow warm sunlit clay!)
  const [rc, rg] = canvas2d(256, 256);
  rg.fillStyle = '#ddd6ce';
  rg.fillRect(0, 0, 256, 256);
  const rows = 16, cols = 12, rh = 256 / rows, cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const tx = c * cw + off, ty = r * rh;
      const v = 212 + ((rng() - 0.5) * 34 | 0);
      rg.fillStyle = `rgb(${v},${v - 3},${v - 7})`;
      rg.fillRect(tx + 1, ty + 1, cw - 2, rh - 2);
      rg.fillStyle = 'rgba(42,28,22,0.42)';
      rg.fillRect(tx, ty + rh - 2.5, cw, 2.5);
      rg.fillStyle = 'rgba(50,35,28,0.22)';
      rg.fillRect(tx, ty, 1.5, rh);
    }
  }
  const roofTex = new THREE.CanvasTexture(rc);
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
  roofTex.colorSpace = THREE.SRGBColorSpace;
  roofTex.anisotropy = GL.maxAniso;

  // ---------------------------------------------------------------- 2. Materials
  const wallMat = new THREE.MeshStandardMaterial({ map: wallAtlas, roughness: 0.94 });
  hook(wallMat, 'ww-wall-atlas-v2', s => {
    s.vertexShader = 'attribute float aStyle;\nvarying float vStyle;\nvarying vec2 vTileUv;\nvarying float vBaysX;\nvarying float vAspect;\n' +
      s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vStyle = aStyle;
        #ifdef USE_INSTANCING
          float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), sz = length(instanceMatrix[2].xyz);
          float span = abs(normal.x) > 0.5 ? sz : sx;
          float bx = max(1., floor(span / 3.1 + 0.5));
          float by = max(1., floor(sy / 2.85 + 0.5));
          vBaysX = bx;
          vAspect = (span / bx) / 3.1;
          vTileUv = uv * vec2(bx, by);
        #else
          vBaysX = 1.0;
          vAspect = 1.0;
          vTileUv = uv;
        #endif`);
    s.fragmentShader = 'varying float vStyle;\nvarying vec2 vTileUv;\nvarying float vBaysX;\nvarying float vAspect;\n' +
      s.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
        float colIdx = floor(vStyle + 0.5);
        // Ground-floor center bay gets an authentic door / Heurigen gate / barn door / shopfront (row 0 = bottom of atlas)
        float isDoor = (vTileUv.y < 1.0 && abs(floor(vTileUv.x) - floor(vBaysX * 0.5)) < 0.5) ? 1.0 : 0.0;
        float rowIdx = 1.0 - isDoor;
        vec2 localUv = fract(vTileUv);
        // Prevent horizontal window stretching on odd-width end walls by keeping bay window centered with extra plaster margin
        float adjX = clamp((localUv.x - 0.5) * max(1.0, vAspect) + 0.5, 0.02, 0.98);
        vec2 cellUv = vec2(0.014 + adjX * 0.972, 0.014 + localUv.y * 0.972);
        vec2 atlasUv = vec2((colIdx + cellUv.x) * 0.25, (rowIdx + cellUv.y) * 0.5);
        vec4 sampledDiffuseColor = textureGrad(map, atlasUv, dFdx(vTileUv) * vec2(0.243, 0.486), dFdy(vTileUv) * vec2(0.243, 0.486));
        diffuseColor *= sampledDiffuseColor;
      #endif`);
  });

  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.84, side: THREE.DoubleSide });
  hook(roofMat, 'ww-roof-tile-v2', s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float sx = length(instanceMatrix[0].xyz), sz = length(instanceMatrix[2].xyz);
        vMapUv = uv * vec2(max(1., sx / 3.6), max(1., sz / 3.0));
      #endif`);
  });

  const plasterMat = new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.94, side: THREE.DoubleSide });
  const gablePlasterMat = new THREE.MeshStandardMaterial({ map: gablePlasterTex, roughness: 0.94, side: THREE.DoubleSide });
  const plinthMat = new THREE.MeshStandardMaterial({ map: plinthTex, roughness: 0.96 });
  hook(plinthMat, 'ww-plinth-stone-v1', s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), sz = length(instanceMatrix[2].xyz);
        float span = abs(normal.x) > 0.5 ? sz : sx;
        vMapUv = uv * vec2(max(1., span / 2.4), max(1., sy / 1.4));
      #endif`);
  });
  const flatRoofMat = new THREE.MeshStandardMaterial({ color: 0x52514e, roughness: 0.94 });
  const copingMat = new THREE.MeshStandardMaterial({ color: 0x46484b, roughness: 0.72, metalness: 0.2 });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x806556, roughness: 0.94 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x4e7c66, roughness: 0.62, metalness: 0.25 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x363b42, roughness: 0.78 });

  // ---------------------------------------------------------------- 3. Airtight Architectural Geometries
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  // Open 4-sided wall shell (NO top or bottom faces: eliminates roof window bleed and saves 33% wall triangles)
  const wallShellGeo = (() => {
    const pos = new Float32Array([
      // +z front
      -0.5, 0,  0.5,   0.5, 0,  0.5,   0.5, 1,  0.5,  -0.5, 1,  0.5,
      // -z back
       0.5, 0, -0.5,  -0.5, 0, -0.5,  -0.5, 1, -0.5,   0.5, 1, -0.5,
      // +x right
       0.5, 0,  0.5,   0.5, 0, -0.5,   0.5, 1, -0.5,   0.5, 1,  0.5,
      // -x left
      -0.5, 0, -0.5,  -0.5, 0,  0.5,  -0.5, 1,  0.5,  -0.5, 1, -0.5,
    ]);
    const nrm = new Float32Array([
      0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1,
      0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
      1, 0, 0,  1, 0, 0,  1, 0, 0,  1, 0, 0,
      -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
    ]);
    const uv = new Float32Array([
      0, 0, 1, 0, 1, 1, 0, 1,
      0, 0, 1, 0, 1, 1, 0, 1,
      0, 0, 1, 0, 1, 1, 0, 1,
      0, 0, 1, 0, 1, 1, 0, 1,
    ]);
    const idx = [
      0, 1, 2, 0, 2, 3,
      4, 5, 6, 4, 6, 7,
      8, 9, 10, 8, 10, 11,
      12, 13, 14, 12, 14, 15,
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();

  // Constant world-space overhang roofs: base geometry runs [-0.5..0.5], scaled by (w + 0.9, rh, d + 0.9)
  // so every cottage AND every 40 m Hof gets a crisp 45 cm Austrian eave overhang (never 2.5 m giant wings!).
  // Slope passes through wall edge; eave sits at y = -0.10 so roof seals 100% airtight onto wall top!
  const gableRoofGeo = (() => {
    const EY = -0.10;
    const pos = new Float32Array([
      // -z slope
      -0.5, EY, -0.5,   0.5, EY, -0.5,   0.5, 1, 0,
      -0.5, EY, -0.5,   0.5, 1, 0,      -0.5, 1, 0,
      // +z slope
      -0.5, EY,  0.5,   0.5, 1, 0,       0.5, EY,  0.5,
      -0.5, EY,  0.5,  -0.5, 1, 0,       0.5, 1, 0,
    ]);
    const uv = new Float32Array([
      0, 0, 1, 0, 1, 1,  0, 0, 1, 1, 0, 1,
      0, 0, 1, 1, 1, 0,  0, 0, 0, 1, 1, 1,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  })();

  // Solid plaster gable end triangles sealing tightly up to ridge apex y = 1.0
  const gableEndGeo = (() => {
    const pos = new Float32Array([
      -0.5, 0, -0.5,  -0.5, 0,  0.5,  -0.5, 1.0, 0,
       0.5, 0,  0.5,   0.5, 0, -0.5,   0.5, 1.0, 0,
    ]);
    const uv = new Float32Array([0, 0, 1, 0, 0.5, 1,  0, 0, 1, 0, 0.5, 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  })();

  // Constant world-space overhang Walmdach (hipped roof), scaled by (w + 0.9, rh, d + 0.9)
  const hipRoofGeo = (() => {
    const R = 0.26, EY = -0.10;
    const pos = new Float32Array([
      // -z slope
      -0.5, EY, -0.5,   0.5, EY, -0.5,   R, 1, 0,
      -0.5, EY, -0.5,   R, 1, 0,        -R, 1, 0,
      // +z slope
      -0.5, EY,  0.5,   R, 1, 0,         0.5, EY,  0.5,
      -0.5, EY,  0.5,  -R, 1, 0,         R, 1, 0,
      // -x hip
      -0.5, EY, -0.5,  -R, 1, 0,        -0.5, EY,  0.5,
      // +x hip
       0.5, EY,  0.5,   R, 1, 0,         0.5, EY, -0.5,
    ]);
    const uv = new Float32Array([
      0, 0, 1, 0, 0.75, 1,   0, 0, 0.75, 1, 0.25, 1,
      0, 0, 0.75, 1, 1, 0,   0, 0, 0.25, 1, 0.75, 1,
      0, 0, 0.5, 1, 1, 0,
      0, 0, 0.5, 1, 1, 0,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  })();

  // Baroque Austrian Zwiebelturm (onion dome) + slender spire pinnacle for Wienerwald churches
  const onionDomeGeo = (() => {
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.54, 0.05),
      new THREE.Vector2(0.62, 0.28),
      new THREE.Vector2(0.42, 0.55),
      new THREE.Vector2(0.16, 0.76),
      new THREE.Vector2(0.24, 0.88),
      new THREE.Vector2(0.08, 1.08),
      new THREE.Vector2(0.015, 1.48),
      new THREE.Vector2(0.0, 1.52),
    ];
    return new THREE.LatheGeometry(pts, 10);
  })();

  const spireGeo = new THREE.ConeGeometry(0.62, 1.65, 4).rotateY(Math.PI / 4).translate(0, 0.825, 0);

  // Real 3D Architectural Relief Geometries for Close Roadside Houses (< 65 m from road):
  // A. Austrian Wooden Balcony (Holzbalkon) w/ timber brackets, balustrade & red geranium flower boxes
  const balconyWoodGeo = mergeGeometries([
    new THREE.BoxGeometry(3.1, 0.14, 1.05).translate(0, 0, 0.52),           // floor deck
    new THREE.BoxGeometry(3.1, 0.08, 0.08).translate(0, 0.94, 1.00),        // top handrail
    new THREE.BoxGeometry(3.1, 0.42, 0.06).translate(0, 0.48, 0.98),        // front timber rail board
    new THREE.BoxGeometry(0.06, 0.48, 1.02).translate(-1.52, 0.48, 0.50),   // left rail
    new THREE.BoxGeometry(0.06, 0.48, 1.02).translate(1.52, 0.48, 0.50),    // right rail
    new THREE.BoxGeometry(0.10, 0.96, 0.10).translate(-1.50, 0.46, 0.98),   // corner post L
    new THREE.BoxGeometry(0.10, 0.96, 0.10).translate(1.50, 0.46, 0.98),    // corner post R
    new THREE.BoxGeometry(0.12, 0.36, 0.72).translate(-1.25, -0.18, 0.36),  // support bracket L
    new THREE.BoxGeometry(0.12, 0.36, 0.72).translate(1.25, -0.18, 0.36),   // support bracket R
  ]);
  const balconyLeavesGeo = mergeGeometries([
    new THREE.BoxGeometry(2.72, 0.16, 0.24).translate(0, 0.96, 1.08),
    new THREE.SphereGeometry(0.14, 5, 4).scale(1.4, 0.85, 0.9).translate(-0.98, 1.04, 1.10),
    new THREE.SphereGeometry(0.15, 5, 4).scale(1.3, 0.90, 0.9).translate(-0.34, 1.06, 1.11),
    new THREE.SphereGeometry(0.15, 5, 4).scale(1.4, 0.88, 0.9).translate(0.36, 1.05, 1.10),
    new THREE.SphereGeometry(0.14, 5, 4).scale(1.3, 0.85, 0.9).translate(1.00, 1.04, 1.10),
  ]);
  const balconyFlowersGeo = mergeGeometries([
    new THREE.SphereGeometry(0.11, 5, 4).translate(-1.05, 1.13, 1.13),
    new THREE.SphereGeometry(0.10, 5, 4).translate(-0.62, 1.11, 1.15),
    new THREE.SphereGeometry(0.12, 5, 4).translate(-0.22, 1.14, 1.14),
    new THREE.SphereGeometry(0.10, 5, 4).translate(0.18, 1.12, 1.16),
    new THREE.SphereGeometry(0.12, 5, 4).translate(0.56, 1.14, 1.13),
    new THREE.SphereGeometry(0.11, 5, 4).translate(0.98, 1.12, 1.14),
    new THREE.SphereGeometry(0.09, 5, 4).translate(0.0, 1.06, 1.20),
  ]);
  const balconyWoodMat = new THREE.MeshStandardMaterial({ color: 0x563d28, roughness: 0.92 });
  const balconyLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d5426, roughness: 0.92 });
  const balconyFlowerMat = new THREE.MeshStandardMaterial({ color: 0xc63230, roughness: 0.86 });

  // B. 3D Pitched Roof Dormer (Dachgaube): plaster cheeks + dark recessed window + mini terracotta gable cap
  const dormerWallGeo = new THREE.BoxGeometry(1.65, 1.25, 1.65).translate(0, 0.62, 0);
  const dormerWinGeo = new THREE.BoxGeometry(1.05, 0.82, 0.08).translate(0, 0.64, 0.83);
  const dormerRoofGeo = (() => {
    const p = new Float32Array([
      -1.0, 1.18, -0.95,  -1.0, 1.18, 0.95,  0, 1.78, 0.95,
      -1.0, 1.18, -0.95,   0, 1.78, 0.95,    0, 1.78, -0.95,
       1.0, 1.18,  0.95,   1.0, 1.18, -0.95, 0, 1.78, -0.95,
       1.0, 1.18,  0.95,   0, 1.78, -0.95,   0, 1.78, 0.95,
    ]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  })();
  const dormerWinMat = new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.45 });
  const ridgeTileMat = new THREE.MeshStandardMaterial({ color: 0x7c3b28, roughness: 0.88 });

  // ---------------------------------------------------------------- 4. Authentic Lower Austrian Color Calibration
  // Calibrated for golden-hour sun (intensity=10, hemi=2.2, expo=0.33) so walls hold warm plaster chroma without clipping white!
  const HOUSE_PALETTE: [number, number, number][] = [
    [0.112, 0.56, 0.56], // Schönbrunner Gelb (classic imperial Austrian ochre)
    [0.052, 0.48, 0.55], // warm apricot / muted terracotta plaster
    [0.105, 0.24, 0.64], // warm Austrian cream
    [0.012, 0.36, 0.56], // muted Weinviertel dusty rose
    [0.270, 0.26, 0.52], // pale Wienerwald sage green
    [0.092, 0.28, 0.53], // warm buff / sandstone
    [0.100, 0.10, 0.67], // warm off-white Verputz (never glaring pure white)
    [0.575, 0.24, 0.56], // Biedermeier slate-blue plaster
    [0.084, 0.44, 0.58], // warm golden honey plaster
  ];
  const BARN_PALETTE: [number, number, number][] = [
    [0.095, 0.26, 0.50], // warm ochre-buff farm plaster
    [0.080, 0.24, 0.44], // weathered timber-tan
    [0.105, 0.18, 0.58], // warm off-white farmhouse lime
  ];
  const COMMERCIAL_PALETTE: [number, number, number][] = [
    [0.10, 0.12, 0.56],
    [0.58, 0.08, 0.53],
    [0.09, 0.14, 0.60],
    [0.11, 0.10, 0.49],
  ];

  interface WallInst { m: THREE.Matrix4; c: THREE.Color; style: number; near: boolean }
  interface SimpleInst { m: THREE.Matrix4; c: THREE.Color; near: boolean }

  const wallInsts: WallInst[] = [];
  const gableRoofs: SimpleInst[] = [];
  const gableEnds: SimpleInst[] = [];
  const hipRoofs: SimpleInst[] = [];
  const flatDecks: SimpleInst[] = [];
  const copings: SimpleInst[] = [];
  const plinths: SimpleInst[] = [];
  const chimneys: SimpleInst[] = [];
  const churchTowers: SimpleInst[] = [];
  const churchOnions: SimpleInst[] = [];
  const churchSpires: SimpleInst[] = [];
  const balconyMats: THREE.Matrix4[] = [];
  const dormerWallInsts: SimpleInst[] = [];
  const dormerRoofInsts: SimpleInst[] = [];
  const ridgeInsts: SimpleInst[] = [];

  const q = new THREE.Quaternion(), up = new V3(0, 1, 0), ps = new V3(), sc = new V3();
  const makeM = (x: number, y: number, z: number, ang: number, sx: number, sy: number, sz: number) =>
    new THREE.Matrix4().compose(ps.set(x, y, z), q.setFromAxisAngle(up, -ang), sc.set(sx, sy, sz));

  let houses = 0, churches = 0, barns = 0, commercial = 0;

  for (const b of B) {
    const { x, z, w, d, ang, h, near, kind } = b;
    const c = Math.cos(ang), sn = Math.sin(ang);
    let lo = 1e9, hi = -1e9;
    for (const [u, v] of [[0, 0], [w * 0.5, d * 0.5], [w * 0.5, -d * 0.5], [-w * 0.5, d * 0.5], [-w * 0.5, -d * 0.5]] as const) {
      const y = meshH(x + u * c - v * sn, z + u * sn + v * c);
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    const drop = Math.min(10, hi - lo);
    let yBase = Math.max(lo, hi - Math.min(1.2, drop * 0.5));
    // Lift close downhill roadside buildings so ground-floor doors & windows sit cleanly AT sidewalk level, never half-buried!
    const nrB = b.roadDist < 22 ? road.nearRoad(x, z) : null;
    if (nrB) {
      const roadY = road.P[nrB.i]!.y;
      if (yBase < roadY + 0.22) yBase = Math.min(hi + 2.8, roadY + 0.22);
    }
    const plinthBottom = lo - 1.6;
    const plinthH = Math.max(0.5, yBase + 0.16 - plinthBottom);

    let style = 0;
    const wallCol = new THREE.Color();
    if (kind === 'church' || kind === 'chapel') {
      churches++;
      style = 1;
      wallCol.setHSL(0.11, 0.22, 0.68 + rng() * 0.05);
    } else if (kind === 'commercial') {
      commercial++;
      style = 3;
      const p = COMMERCIAL_PALETTE[Math.floor(rng() * COMMERCIAL_PALETTE.length)]!;
      wallCol.setHSL(p[0], p[1], p[2] + (rng() - 0.5) * 0.05);
    } else if (kind === 'barn') {
      barns++;
      style = 2;
      const p = BARN_PALETTE[Math.floor(rng() * BARN_PALETTE.length)]!;
      wallCol.setHSL(p[0], p[1], p[2] + (rng() - 0.5) * 0.05);
    } else if (kind === 'shed') {
      style = 2;
      wallCol.setHSL(0.09, 0.18, 0.44 + rng() * 0.12);
    } else if (kind === 'hof') {
      houses++;
      style = rng() < 0.5 ? 1 : (rng() < 0.5 ? 0 : 2);
      const p = HOUSE_PALETTE[Math.floor(rng() * HOUSE_PALETTE.length)]!;
      wallCol.setHSL(p[0], p[1] * 0.9, p[2] + (rng() - 0.5) * 0.05);
    } else {
      houses++;
      style = rng() < 0.58 ? 0 : 1;
      const p = HOUSE_PALETTE[Math.floor(rng() * HOUSE_PALETTE.length)]!;
      wallCol.setHSL(p[0], p[1], p[2] + (rng() - 0.5) * 0.05);
    }

    const effH = kind === 'church' ? 9.5 : kind === 'chapel' ? 4.8 : h;
    wallInsts.push({ m: makeM(x, yBase, z, ang, w, effH, d), c: wallCol, style, near });

    // Solid warm limestone rubble basement plinth (Sockel, world-scale UV tiled!)
    const pCol = new THREE.Color().setHSL(0.095, 0.14, 0.48 + rng() * 0.10);
    plinths.push({ m: makeM(x, plinthBottom, z, ang, w + 0.16, plinthH, d + 0.16), c: pCol, near: false });

    const roofTopY = yBase + effH;

    // Warm sunlit Lower Austrian burnt-terracotta clay roofs (80%) + charcoal-slate (20%)
    const roofCol = new THREE.Color();
    if (kind === 'church' || kind === 'chapel' || kind === 'barn' || rng() < 0.80) {
      roofCol.setHSL(0.028 + rng() * 0.022, 0.56 + rng() * 0.16, 0.42 + rng() * 0.11);
    } else {
      roofCol.setHSL(0.60, 0.08, 0.24 + rng() * 0.06);
    }

    const EAVE = 0.9; // crisp constant 45 cm world-space overhang per side (never proportional wings on 40 m buildings)
    if (kind === 'church' || kind === 'chapel') {
      const rh = Math.min(5.2, Math.max(2.2, d * 0.42));
      gableRoofs.push({ m: makeM(x, roofTopY, z, ang, w + EAVE, rh, d + EAVE), c: roofCol, near });
      gableEnds.push({ m: makeM(x, roofTopY, z, ang, w, rh, d), c: wallCol, near });

      if (kind === 'church') {
        const tw = Math.min(5.2, Math.max(3.4, d * 0.36));
        const th = effH + rh + 7.5;
        const tx = x + c * (w * 0.5 - tw * 0.35);
        const tz = z + sn * (w * 0.5 - tw * 0.35);
        churchTowers.push({ m: makeM(tx, yBase, tz, ang, tw, th, tw), c: wallCol, near });
        const capH = 7.5 + rng() * 2.5;
        if (rng() < 0.65) {
          churchOnions.push({ m: makeM(tx, yBase + th - 0.2, tz, ang, tw * 1.15, capH, tw * 1.15), c: new THREE.Color(0xffffff), near });
        } else {
          churchSpires.push({ m: makeM(tx, yBase + th - 0.1, tz, ang, tw * 1.1, capH * 1.15, tw * 1.1), c: new THREE.Color(0xffffff), near });
        }
      } else {
        const tw = 1.15, th = 2.6;
        churchTowers.push({ m: makeM(x, roofTopY + rh * 0.65, z, ang, tw, th, tw), c: wallCol, near });
        churchOnions.push({ m: makeM(x, roofTopY + rh * 0.65 + th - 0.1, z, ang, tw * 1.25, 2.2, tw * 1.25), c: new THREE.Color(0xffffff), near });
      }
    } else if (kind === 'commercial') {
      // Flush gravel roof deck + slim constant-overhang metal coping trim (zero cantilevered mushroom slab!)
      flatDecks.push({ m: makeM(x, roofTopY, z, ang, w - 0.04, 0.20, d - 0.04), c: new THREE.Color(0x555450), near: false });
      copings.push({ m: makeM(x, roofTopY + 0.16, z, ang, w + 0.16, 0.16, d + 0.16), c: new THREE.Color(0x585c60), near: false });
    } else if (kind === 'shed') {
      if (b.roof === 1) {
        const rh = Math.min(1.6, d * 0.28);
        gableRoofs.push({ m: makeM(x, roofTopY, z, ang, w + 0.5, rh, d + 0.5), c: roofCol.clone().multiplyScalar(0.88), near });
        gableEnds.push({ m: makeM(x, roofTopY, z, ang, w, rh, d), c: wallCol, near });
      } else {
        flatDecks.push({ m: makeM(x, roofTopY, z, ang, w + 0.12, 0.18, d + 0.12), c: new THREE.Color(0x4b4a48), near: false });
      }
    } else if (kind === 'barn') {
      // Rural Austrian Stadl / estate: pitched hipped roof for wide footprints, gable for medium
      const rh = Math.min(4.6, Math.max(2.4, Math.min(d, 15) * 0.30));
      if (d <= 16.5) {
        gableRoofs.push({ m: makeM(x, roofTopY, z, ang, w + EAVE, rh, d + EAVE), c: roofCol, near });
        gableEnds.push({ m: makeM(x, roofTopY, z, ang, w, rh, d), c: wallCol, near });
      } else {
        hipRoofs.push({ m: makeM(x, roofTopY, z, ang, w + EAVE, rh, d + EAVE), c: roofCol, near });
      }
    } else {
      // Austrian village house or terraced Hof: wide L-shaped footprints (d > 14.5) get hipped Walmdach
      const isGable = kind === 'hof' || (d <= 14.5 && rng() < 0.64);
      const rh = Math.min(4.3, Math.max(1.9, Math.min(d, 14) * (0.34 + rng() * 0.08)));
      if (isGable) {
        gableRoofs.push({ m: makeM(x, roofTopY, z, ang, w + EAVE, rh, d + EAVE), c: roofCol, near });
        gableEnds.push({ m: makeM(x, roofTopY, z, ang, w, rh, d), c: wallCol, near });
      } else {
        hipRoofs.push({ m: makeM(x, roofTopY, z, ang, w + EAVE, rh, d + EAVE), c: roofCol, near });
      }
      if (near && b.roadDist < 155 && rng() < 0.68) {
        const offU = (rng() - 0.5) * w * 0.5;
        const offV = (rng() < 0.5 ? -1 : 1) * d * 0.16;
        const cx = x + offU * c - offV * sn;
        const cz = z + offU * sn + offV * c;
        chimneys.push({ m: makeM(cx, roofTopY + rh * 0.42, cz, ang, 0.58, rh * 0.68 + 0.55, 0.58), c: new THREE.Color(0xffffff), near: false });
      }
      // 3D Architectural Relief on close roadside houses (< 65 m): balconies, roof dormers & ridge cap tiles!
      if (near && b.roadDist < 65) {
        // 3D Ridge cap beam running cleanly along the roof peak
        const rLen = isGable ? w + EAVE : (w + EAVE) * 0.52;
        ridgeInsts.push({ m: makeM(x, roofTopY + rh - 0.08, z, ang, rLen, 0.24, 0.28), c: roofCol.clone().multiplyScalar(0.86), near: false });

        // 3D Wooden Balcony w/ lush geranium flower boxes — ALWAYS placed on the facade facing the road!
        if (effH >= 5.0 && w >= 7.5 && rng() < 0.62) {
          let bSide = rng() < 0.5 ? 1 : -1;
          const nrRoad = road.nearRoad(x, z);
          if (nrRoad) {
            const rp = road.P[nrRoad.i]!;
            // Local +z wall normal in world XZ is (-sn, c)
            const dot = (rp.x - x) * (-sn) + (rp.z - z) * c;
            bSide = dot >= 0 ? 1 : -1;
          }
          const offU = (rng() - 0.5) * Math.max(0, w - 5.2);
          const offV = bSide * (d * 0.5);
          const bx = x + offU * c - offV * sn;
          const bz = z + offU * sn + offV * c;
          const tipX = bx + (-sn) * bSide * 1.15;
          const tipZ = bz + c * bSide * 1.15;
          const nrTip = road.nearRoad(tipX, tipZ);
          if (!nrTip || nrTip.d >= 4.25) {
            const bAng = ang + (bSide < 0 ? Math.PI : 0);
            balconyMats.push(makeM(bx, yBase + effH * 0.48, bz, bAng, 1, 1, 1));
          }
        }

        // 3D Pitched Roof Dormers (Dachgauben) on larger pitched roofs
        if (isGable && rh >= 2.2 && w >= 9.0 && rng() < 0.55) {
          const dCount = w >= 16 ? 2 : 1;
          for (const dSide of [-1, 1] as const) {
            for (let di = 0; di < dCount; di++) {
              const frac = dCount === 1 ? 0 : (di === 0 ? -0.24 : 0.24);
              const offU = frac * w;
              const offV = dSide * (d * 0.26);
              const dx = x + offU * c - offV * sn;
              const dz = z + offU * sn + offV * c;
              const dAng = ang + (dSide < 0 ? Math.PI : 0);
              const dm = makeM(dx, roofTopY + rh * 0.24, dz, dAng, 1, 1, 1);
              dormerWallInsts.push({ m: dm, c: wallCol, near: false });
              dormerRoofInsts.push({ m: dm, c: roofCol, near: false });
            }
          }
        }
      }
    }
  }

  const addInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, items: SimpleInst[], splitShadow: boolean) => {
    if (!items.length) return;
    const groups = splitShadow
      ? [items.filter(i => i.near), items.filter(i => !i.near)]
      : [items];
    groups.forEach((grp, gi) => {
      if (!grp.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, grp.length);
      for (let i = 0; i < grp.length; i++) {
        mesh.setMatrixAt(i, grp[i]!.m);
        mesh.setColorAt(i, grp[i]!.c);
      }
      mesh.castShadow = splitShadow && gi === 0;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
    });
  };

  for (const isNear of [true, false]) {
    const grp = wallInsts.filter(i => i.near === isNear);
    if (!grp.length) continue;
    const g = wallShellGeo.clone();
    const styles = new Float32Array(grp.length);
    for (let i = 0; i < grp.length; i++) styles[i] = grp[i]!.style;
    g.setAttribute('aStyle', new THREE.InstancedBufferAttribute(styles, 1));
    const mesh = new THREE.InstancedMesh(g, wallMat, grp.length);
    for (let i = 0; i < grp.length; i++) {
      mesh.setMatrixAt(i, grp[i]!.m);
      mesh.setColorAt(i, grp[i]!.c);
    }
    mesh.castShadow = isNear;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  addInstanced(gableRoofGeo, roofMat, gableRoofs, true);
  addInstanced(gableEndGeo, gablePlasterMat, gableEnds, false);
  addInstanced(hipRoofGeo, roofMat, hipRoofs, true);
  addInstanced(boxGeo, flatRoofMat, flatDecks, false);
  addInstanced(boxGeo, copingMat, copings, false);
  addInstanced(boxGeo, plinthMat, plinths, false);
  addInstanced(boxGeo, chimneyMat, chimneys, false);
  addInstanced(boxGeo, plasterMat, churchTowers, true);
  addInstanced(onionDomeGeo, copperMat, churchOnions, true);
  addInstanced(spireGeo, darkSlateMat, churchSpires, true);
  addInstanced(boxGeo, ridgeTileMat, ridgeInsts, false);
  addInstanced(dormerWallGeo, plasterMat, dormerWallInsts, false);
  addInstanced(dormerRoofGeo, roofMat, dormerRoofInsts, false);

  if (dormerWallInsts.length) {
    const dw = new THREE.InstancedMesh(dormerWinGeo, dormerWinMat, dormerWallInsts.length);
    for (let i = 0; i < dormerWallInsts.length; i++) dw.setMatrixAt(i, dormerWallInsts[i]!.m);
    dw.castShadow = false; dw.receiveShadow = true; dw.frustumCulled = false;
    scene.add(dw);
  }
  if (balconyMats.length) {
    const bw = new THREE.InstancedMesh(balconyWoodGeo, balconyWoodMat, balconyMats.length);
    const bl = new THREE.InstancedMesh(balconyLeavesGeo, balconyLeafMat, balconyMats.length);
    const bf = new THREE.InstancedMesh(balconyFlowersGeo, balconyFlowerMat, balconyMats.length);
    for (let i = 0; i < balconyMats.length; i++) {
      bw.setMatrixAt(i, balconyMats[i]!);
      bl.setMatrixAt(i, balconyMats[i]!);
      bf.setMatrixAt(i, balconyMats[i]!);
    }
    bw.castShadow = bl.castShadow = bf.castShadow = false;
    bw.receiveShadow = bl.receiveShadow = bf.receiveShadow = true;
    bw.frustumCulled = bl.frustumCulled = bf.frustumCulled = false;
    scene.add(bw, bl, bf);
  }

  const { walls, hedges } = buildSlopedLines(scene, road, real, terrain, spatial, rng);

  return { houses, churches, barns, commercial, balconies: balconyMats.length, dormers: dormerWallInsts.length, walls, hedges };
}

function buildSlopedLines(scene: THREE.Scene, road: Road, real: RealCourse, terrain: Terrain, spatial: SpatialIndex, rng: () => number) {
  const { meshH } = terrain;
  const wallPos: number[] = [], wallUv: number[] = [], wallIdx: number[] = [];
  const hedgePos: number[] = [], hedgeUv: number[] = [], hedgeIdx: number[] = [];
  let walls = 0, hedges = 0;

  const pushSegment = (
    pos: number[], uv: number[], idx: number[],
    x1: number, z1: number, y1: number,
    x2: number, z2: number, y2: number,
    height: number, halfW: number,
  ) => {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) return;
    const nx = (-dz / len) * halfW, nz = (dx / len) * halfW;
    const bot1 = y1 - 1.2, bot2 = y2 - 1.2;
    const top1 = y1 + height, top2 = y2 + height;
    const uLen = len / 2.5;

    const addQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dxp: number, dyp: number, dzp: number,
      u1: number, v1: number,
    ) => {
      const b = pos.length / 3;
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dxp, dyp, dzp);
      uv.push(0, 0, u1, 0, u1, v1, 0, v1);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };

    addQuad(x1 + nx, bot1, z1 + nz, x2 + nx, bot2, z2 + nz, x2 + nx, top2, z2 + nz, x1 + nx, top1, z1 + nz, uLen, 1);
    addQuad(x2 - nx, bot2, z2 - nz, x1 - nx, bot1, z1 - nz, x1 - nx, top1, z1 - nz, x2 - nx, top2, z2 - nz, uLen, 1);
    addQuad(x1 + nx, top1, z1 + nz, x2 + nx, top2, z2 + nz, x2 - nx, top2, z2 - nz, x1 - nx, top1, z1 - nz, uLen, 0.35);
    addQuad(x1 - nx, bot1, z1 - nz, x1 + nx, bot1, z1 + nz, x1 + nx, top1, z1 + nz, x1 - nx, top1, z1 - nz, 0.35, 1);
    addQuad(x2 + nx, bot2, z2 + nz, x2 - nx, bot2, z2 - nz, x2 - nx, top2, z2 - nz, x2 + nx, top2, z2 + nz, 0.35, 1);
  };

  for (const [x1, z1, x2, z2, kind] of real.osm.lines) {
    const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
    if (spatial.distToRoad(mx, mz) > 155) continue;
    if (spatial.inLandmarkZone(mx, mz, 2.0)) continue;
    // Ensure no wall or hedge segment ever clips into the tarmac or curb
    const nrM = road.nearRoad(mx, mz);
    if (nrM && nrM.d < 4.35) continue;
    const nr1 = road.nearRoad(x1, z1);
    if (nr1 && nr1.d < 4.25) continue;
    const nr2 = road.nearRoad(x2, z2);
    if (nr2 && nr2.d < 4.25) continue;

    const y1 = meshH(x1, z1), y2 = meshH(x2, z2);
    if (kind === 0) {
      hedges++;
      pushSegment(hedgePos, hedgeUv, hedgeIdx, x1, z1, y1, x2, z2, y2, 1.65 + rng() * 0.3, 0.55);
    } else {
      walls++;
      pushSegment(wallPos, wallUv, wallIdx, x1, z1, y1, x2, z2, y2, 1.2, 0.24);
    }
  }

  const [wc, wg] = canvas2d(128, 128);
  wg.fillStyle = '#736d62';
  wg.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    wg.fillStyle = 'rgba(32,28,22,0.45)';
    wg.fillRect(0, y, 128, 2);
    const off = ((y / 16) % 2) * 14;
    for (let x = off; x < 128; x += 28) {
      const l = 96 + (rng() * 38 | 0);
      wg.fillStyle = `rgb(${l},${l - 4},${l - 12})`;
      wg.fillRect(x + 2, y + 2, 24, 12);
    }
  }
  const wallTex = new THREE.CanvasTexture(wc);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.colorSpace = THREE.SRGBColorSpace;

  const [hc, hg] = canvas2d(128, 128);
  hg.fillStyle = '#253b18';
  hg.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const l = 32 + (rng() * 52 | 0);
    hg.fillStyle = `rgb(${(l * 0.68) | 0},${l + 24},${(l * 0.35) | 0})`;
    hg.beginPath();
    hg.ellipse(rng() * 128, rng() * 128, 2 + rng() * 4, 2 + rng() * 3, rng() * 3.14, 0, 6.283);
    hg.fill();
  }
  const hedgeTex = new THREE.CanvasTexture(hc);
  hedgeTex.wrapS = hedgeTex.wrapT = THREE.RepeatWrapping;
  hedgeTex.colorSpace = THREE.SRGBColorSpace;

  const emitMerged = (pos: number[], uv: number[], idx: number[], tex: THREE.Texture) => {
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96 }));
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  };

  emitMerged(wallPos, wallUv, wallIdx, wallTex);
  emitMerged(hedgePos, hedgeUv, hedgeIdx, hedgeTex);
  return { walls, hedges };
}
