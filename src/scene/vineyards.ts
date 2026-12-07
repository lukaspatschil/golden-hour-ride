import * as THREE from 'three';
import { canvas2d, GL, hook } from './util';
import { NOT_VINE, type RealCourse } from './real-course';
import { nearRoute, rowPieces, spotRandom } from '../course/placement';
import type { Road } from './road';
import type { Terrain } from './terrain';

/** Metres between vine rows (Thermenlinie: 2.5–3 m, wide enough for a tractor). */
export const ROW = 2.8;
const NEAR = 160, PIECE = 5, TOP = 1.95, THICK = 0.55, TILE = 200;

/** Is this a vineyard with rows (mowed short between them)? For the meadow and the verge. First carries the rows up to
 *  the road: the mapped vineyards stop short of it, and a 20 m cell whose middle is on the verge misses them. */
export const inRows = (real: RealCourse, road: Road) => {
  const { nx, nz, rows } = real, fill: [number, number][] = [];
  for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
    const i = iz * nx + ix;
    if (rows[i] !== NOT_VINE) continue;
    const nr = road.nearRoad(real.x0 + ix * real.cell, real.z0 + iz * real.cell);
    if (!nr || nr.d > 22) continue;
    const side = Math.sign(nr.side);               // nearRoad hands back one shared object: keep what we need
    for (const j of [i - 1, i + 1, i - nx, i + nx]) {
      if (rows[j]! >= 180) continue;
      const nj = road.nearRoad(real.x0 + (j % nx) * real.cell, real.z0 + Math.floor(j / nx) * real.cell);
      if (nj && Math.sign(nj.side) === side) { fill.push([i, rows[j]!]); break; }      // not from across the road
    }
  }
  for (const [i, v] of fill) rows[i] = v;
  return (x: number, z: number) => {
  const ix = Math.round((x - real.x0) / real.cell), iz = Math.round((z - real.z0) / real.cell);
  return ix >= 0 && iz >= 0 && ix < real.nx && iz < real.nz && real.rows[iz * real.nx + ix]! < 180;
  };
};

/** Vineyards: rows in the directions measured from the orthophoto. Near the road each row is a leaf wall on bare
 *  stems and posts; further out the ground carries the rows as stripes, which fade to their average where they get finer
 *  than a pixel. */
export function build(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, house: (x: number, z: number) => boolean) {
  const { x0, z0, cell, nx, nz, rows } = real, { meshH } = terrain;
  stripes(terrain, real);

  let seed = 91;      // the vines' own sequence, so nothing else in the world moves
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // a 5 m stretch of row, 2 m high: stems and a post below, a loose wall of leaves above, wires between
  const W = 512, H = 256, px = (m: number) => m * W / PIECE, py = (m: number) => H - m * H / 2;
  const [c, g] = canvas2d(W, H);
  g.lineCap = 'round';
  g.strokeStyle = '#4a3a2a'; g.lineWidth = 1;
  for (const m of [0.75, 1.15, 1.55]) { g.beginPath(); g.moveTo(0, py(m)); g.lineTo(W, py(m)); g.stroke(); }
  for (let i = 0; i < 5; i++) {                       // a stem every metre, crooked, and its arm along the lowest wire
    const x = px(i + 0.5 + (rand() - 0.5) * 0.3);
    g.strokeStyle = '#3b2c1e'; g.lineWidth = 5 + rand() * 3;
    g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + (rand() - 0.5) * 14, py(0.4), x + (rand() - 0.5) * 8, py(0.72)); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(x - px(0.45), py(0.74)); g.lineTo(x + px(0.45), py(0.76)); g.stroke();
  }
  g.fillStyle = '#6d6458'; g.fillRect(0, py(1.85), 7, py(0) - py(1.85));        // the post, once a stretch
  const leaf = (x: number, y: number, r: number, h: number, sat: number, l: number) => {
    g.fillStyle = `hsl(${h},${sat}%,${l}%)`; g.beginPath(); g.ellipse(x, y, r, r * 0.8, rand() * 3.14, 0, 6.283); g.fill();
  };
  for (let i = 0; i < 150; i++) {                     // leaves in clumps round each shoot, darker inside, lit at the edges; gaps between
    const sx = rand() * W, sy = 0.85 + Math.pow(rand(), 0.9) * 0.95, spread = 14 + rand() * 16, k = 14 + rand() * 14;
    for (let j = 0; j < k; j++) leaf(sx + (rand() - 0.5) * spread * 2, py(sy) + (rand() - 0.5) * spread * 1.6, 5 + rand() * 4, 82 + rand() * 18, 30 + rand() * 14, 12 + rand() * 10);
    for (let j = 0; j < k * 0.7; j++) leaf(sx + (rand() - 0.5) * spread * 1.8, py(sy) + (rand() - 0.6) * spread * 1.4, 4 + rand() * 4, 76 + rand() * 20, 34 + rand() * 16, 22 + rand() * 12);
    for (let j = 0; j < k * 0.25; j++) leaf(sx + (rand() - 0.5) * spread * 1.6, py(sy) - rand() * spread * 0.8, 3 + rand() * 3, 70 + rand() * 14, 42 + rand() * 14, 36 + rand() * 12);
    if (rand() < 0.25) { g.strokeStyle = '#4d6a22'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, py(sy)); g.quadraticCurveTo(sx + 10, py(sy + 0.3), sx + (rand() - 0.5) * 30, py(sy + 0.45)); g.stroke(); }
  }
  for (let i = 0; i < 26; i++) {                      // a few bunches hanging under the leaves
    const x = rand() * W, y = py(0.8 + rand() * 0.15);
    for (let k = 0; k < 9; k++) { g.fillStyle = `hsl(${68 + rand() * 12},45%,${38 + rand() * 12}%)`; g.beginPath(); g.arc(x + (rand() - 0.5) * 9, y + k * 2.2, 3, 0, 6.283); g.fill(); }
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = GL.maxAniso;

  // the wall: two leaf faces THICK apart and a leafy top, in a unit box (x along the row, y up, z across)
  const geo = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], UV: number[] = [];
  const quad = (a: number[], b: number[], cc: number[], d: number[], n: number[], uv: number[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...[a, b, cc, d][i]!); N.push(...n); UV.push(uv[i * 2]!, uv[i * 2 + 1]!); }
  };
  quad([-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5], [0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1]);
  quad([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5], [0, 0, -1], [1, 0, 0, 0, 0, 1, 1, 1]);
  quad([-.5, .93, .5], [.5, .93, .5], [.5, .93, -.5], [-.5, .93, -.5], [0, 1, 0], [0, .62, 1, .62, 1, .82, 0, .82]);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  mat.onBeforeCompile = s => {             // the texture's 5 m along whatever length the piece has, so leaves never stretch
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vMapUv.x *= length(instanceMatrix[0].xyz) / ${PIECE.toFixed(1)};
      #endif`);
  };

  const near = nearRoute(road.P, NEAR), tiles = new Map<number, THREE.Matrix4[]>(), col = new THREE.Color(), tints = new Map<number, THREE.Color[]>();
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(0, TOP, 0), az = new THREE.Vector3();
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const deg = rows[iz * nx + ix]!, cx = x0 + ix * cell, cz = z0 + iz * cell;
    if (deg >= 180 || !near(cx, cz)) continue;
    const a = deg * Math.PI / 180, vigour = spotRandom(cx, cz);
    az.set(-Math.sin(a) * THICK, 0, Math.cos(a) * THICK);
    const at = road.nearRoad(cx, cz), side = at && at.d < 30 ? Math.sign(at.side) : 0;
    for (const [x1, z1, x2, z2] of rowPieces(cx, cz, cell / 2, deg, ROW, PIECE)) {
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, nr = road.nearRoad(mx, mz);
      if ((nr && (nr.d < 7.5 || (side && Math.sign(nr.side) !== side))) || house(mx, mz)) continue;     // the verge, the far side of the road, a house
      const y1 = meshH(x1, z1), y2 = meshH(x2, z2);
      const m = new THREE.Matrix4().makeBasis(ax.set(x2 - x1, y2 - y1, z2 - z1), ay, az).setPosition(mx, (y1 + y2) / 2 - 0.06, mz);
      const k = Math.floor(mx / TILE) * 4096 + Math.floor(mz / TILE);
      if (!tiles.has(k)) { tiles.set(k, []); tints.set(k, []); }
      tiles.get(k)!.push(m);
      tints.get(k)!.push(col.setRGB(0.85 + vigour * 0.25, 0.85 + vigour * 0.15, 0.7 + vigour * 0.1).clone());
    }
  }
  let n = 0;
  for (const [k, ms] of tiles) {
    const vm = new THREE.InstancedMesh(geo, mat, ms.length), ts = tints.get(k)!;
    ms.forEach((m, i) => { vm.setMatrixAt(i, m); vm.setColorAt(i, ts[i]!); });
    vm.computeBoundingSphere(); vm.castShadow = true; vm.receiveShadow = true; scene.add(vm);
    n += ms.length;
  }
  return { pieces: n, tiles: tiles.size };
}

/** The rows drawn into the ground: the canopy as a band every ROW m, the mown grass between in its shade. */
function stripes(terrain: Terrain, real: RealCourse) {
  const { x0, z0, cell, nx, nz, rows } = real;
  const tex = new THREE.DataTexture(rows as Uint8Array<ArrayBuffer>, nx, nz, THREE.RedFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  hook(terrain.mat, '|vineRows', s => {
    s.uniforms['uRows'] = { value: tex };
    s.fragmentShader = 'uniform sampler2D uRows;\n' + s.fragmentShader.replace('vec3 r1 = texture2D(uRock', `
    {
      vec2 wp = vMapUv * 4.;
      ivec2 ci = clamp(ivec2(floor((wp - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / ${cell.toFixed(1)} + 0.5)), ivec2(0), ivec2(${nx - 1}, ${nz - 1}));
      float code = floor(texelFetch(uRows, ci, 0).r * 255. + 0.5);
      if (code < 180.) {
        float a = radians(code), f = dot(wp, vec2(-sin(a), cos(a))) / ${ROW.toFixed(2)};
        float w = fwidth(f), r = min(fract(f), 1. - fract(f));
        float h = fract(sin(dot(vec2(ci), vec2(12.9898, 78.233))) * 43758.5453);       // each parcel a little different
        float l = dot(gc, vec3(0.333));
        // near, where the rows stand drawn: mown grass, bare and shaded under each row; further: the rows' canopy itself
        vec3 leaf = vec3(0.30 + h * 0.07, 0.38 + h * 0.05, 0.13) * (0.8 + l * 0.5);
        vec3 grass = gc * vec3(0.9, 0.95, 0.8), under = gc * vec3(0.55, 0.5, 0.42);
        float band = 1. - smoothstep(0.17 - w, 0.21 + w, r), strip = 1. - smoothstep(0.08 - w, 0.13 + w, r);
        float far = smoothstep(${(NEAR * 0.7).toFixed(1)}, ${NEAR.toFixed(1)}, length(vViewPosition));
        vec3 vine = mix(mix(grass, under, strip), mix(grass * 0.85, leaf, band), far);
        vine = mix(vine, mix(grass * 0.85, leaf, 0.45), smoothstep(0.25, 0.6, w));
        gc = vine;
      }
    }
    vec3 r1 = texture2D(uRock`);
  });
}
