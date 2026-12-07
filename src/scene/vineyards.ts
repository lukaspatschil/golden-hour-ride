import * as THREE from 'three';
import { canvas2d, GL, hook } from './util';
import { NOT_VINE, type RealCourse } from './real-course';
import { nearRoute, rowPieces, spotRandom } from '../course/placement';
import type { Road } from './road';
import type { Terrain } from './terrain';

/** Metres between vine rows (Thermenlinie: 2.5–3 m, wide enough for a tractor). */
export const ROW = 2.8;
const NEAR = 160, SHOW = 350, PIECE = 5, HIGH = 1.95, HEADLAND = 7, TILE = 200;

/** Is this a vineyard with rows (mowed short between them)? For the meadow and the verge. First carries the rows up to
 *  the road: the mapped vineyards stop short of it, and a 20 m cell whose middle is on the verge misses them.
 *  `sd` is the terrain's signed distance to the road at each cell's middle (the terrain grid is the cell grid). */
export const inRows = (real: RealCourse, road: Road, sd: Float32Array) => {
  const { nx, nz, rows, alleys } = real, fill: [number, number, number][] = [];
  const same = (i: number, j: number) => Math.sign(sd[i]!) === Math.sign(sd[j]!), d = (i: number) => Math.abs(sd[i]!);
  const wood = (i: number) => real.wood(real.x0 + (i % nx) * real.cell, real.z0 + Math.floor(i / nx) * real.cell);
  const around = (i: number) => [i - 1, i + 1, i - nx, i + nx];
  // the farm tracks, by the cells they pass: a vineyard stops at a track, so a cell never takes its rows from across one
  const { x0, z0, cell } = real, segs = new Map<number, number[][]>();
  for (const l of real.osm.tracks ?? []) for (let k = 0; k + 3 < l.length; k += 2) {
    const s = [l[k]!, l[k + 1]!, l[k + 2]!, l[k + 3]!];
    for (let cz = Math.round((Math.min(s[1]!, s[3]!) - z0) / cell); cz <= Math.round((Math.max(s[1]!, s[3]!) - z0) / cell); cz++)
      for (let cx = Math.round((Math.min(s[0]!, s[2]!) - x0) / cell); cx <= Math.round((Math.max(s[0]!, s[2]!) - x0) / cell); cx++) {
        const c = cz * nx + cx; if (!segs.has(c)) segs.set(c, []); segs.get(c)!.push(s);
      }
  }
  const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const apart = (i: number, j: number) => {      // does a track run between the middles of cells i and j?
    const px = x0 + (i % nx) * cell, pz = z0 + Math.floor(i / nx) * cell, qx = x0 + (j % nx) * cell, qz = z0 + Math.floor(j / nx) * cell;
    const t = ([ax, az, bx, bz]: number[]) =>       // <= 0: a track vertex exactly on the line between the middles still parts them
      cross(px, pz, qx, qz, ax!, az!) * cross(px, pz, qx, qz, bx!, bz!) <= 0 && cross(ax!, az!, bx!, bz!, px, pz) * cross(ax!, az!, bx!, bz!, qx, qz) < 0;
    return !!(segs.get(i)?.some(t) || segs.get(j)?.some(t));
  };
  for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
    const i = iz * nx + ix;
    if (rows[i] !== NOT_VINE || d(i) > 22 || wood(i)) continue;
    // the map's vineyards stop short of the road, the rows in the photos don't: a cell on the road takes a neighbour's rows,
    // one on the verge only its inland neighbour's (a meadow's head by the road stays meadow)
    const from = d(i) <= 10 ? around(i).find(j => rows[j]! < 180 && same(i, j) && !apart(i, j)) : around(i).filter(j => same(i, j) && !apart(i, j)).reduce((a, j) => d(j) > d(a) ? j : a, i);
    if (from !== undefined && rows[from]! < 180) fill.push([i, rows[from]!, alleys[from]!]);
  }
  for (const [i, v, a] of fill) { rows[i] = v; alleys[i] = a; }
  // a cell by the road reaches across it: which side its middle is on (255 one, 128 the other, 0 away from the road), and
  // what lies on the far side: whatever its nearest neighbour across the road holds (rows and alley ground packed as in
  // course.json, 255 meadow). A meadow cell on the road gets it too, for the vines across.
  const side = new Uint8Array(nx * nz), other = new Uint8Array(nx * nz).fill(255);
  for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
    const i = iz * nx + ix;
    if (d(i) >= 30 || (rows[i]! >= 180 && (d(i) >= 19 || wood(i)))) continue;      // 19: a square's half-diagonal and the paint's wobble
    side[i] = sd[i]! < 0 ? 128 : 255;
    const across = around(i).filter(j => !same(i, j));
    if (!across.length) continue;
    const j = across.reduce((a, j) => d(j) < d(a) ? j : a);
    if (rows[j]! < 180) other[i] = rows[j]! + alleys[j]!;
  }
  const at = (x: number, z: number) => {
    // the cell the painted ground shows here: its lookup wavers as in the shader (stripes), so the mown edge follows the paint
    const wx = x + Math.sin(z * 0.13 + Math.sin(x * 0.05) * 2) * 3, wz = z + Math.sin(x * 0.13 + Math.sin(z * 0.05) * 2) * 3;
    const ix = Math.round((wx - real.x0) / real.cell), iz = Math.round((wz - real.z0) / real.cell), i = iz * nx + ix;
    if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return false;
    const own = rows[i]! < 180, oth = other[i]! < 180;
    if (!side[i] || own === oth) return own;
    const nr = road.nearRoad(x, z);
    return nr && (nr.side < 0 ? 128 : 255) !== side[i] ? oth : own;
  };
  return { at, side, other };
};
export type Rows = ReturnType<typeof inRows>;

/** Vineyards: rows in the directions measured from the orthophoto. Near the road each row is a leaf wall on bare
 *  stems and posts; further out the ground carries the rows as stripes, which fade to their average where they get finer
 *  than a pixel. */
export function build(scene: THREE.Scene, road: Road, terrain: Terrain, real: RealCourse, cells: Rows, house: (x: number, z: number) => boolean, track: (x: number, z: number) => boolean = () => false) {
  const { x0, z0, cell, nx, nz, rows } = real, { meshH } = terrain;
  stripes(terrain, real, cells);

  let seed = 91;      // the vines' own sequence, so nothing else in the world moves
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // a 5 m stretch of row as two bands of one texture: above, the leaf wall for the row's two faces; below, the stems,
  // the post and the wires, drawn once down the row's middle
  const W = 512, H = 512, px = (m: number) => m * W / PIECE, py = (m: number, band: number) => band * 256 + 256 - m * 256 / HIGH;
  const [c, g] = canvas2d(W, H);
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {                       // a stem every metre, crooked, and its arms along the lowest wire
    const x = px(i + 0.5 + (rand() - 0.5) * 0.3);
    g.strokeStyle = '#4a3b2c'; g.lineWidth = 3 + rand() * 1.5;
    g.beginPath(); g.moveTo(x, py(0, 1)); g.quadraticCurveTo(x + (rand() - 0.5) * 12, py(0.35, 1), x + (rand() - 0.5) * 6, py(0.66, 1)); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - px(0.48), py(0.67, 1)); g.quadraticCurveTo(x, py(0.62, 1), x + px(0.48), py(0.68, 1)); g.stroke();
  }
  g.strokeStyle = '#888c8e'; g.lineWidth = 1.2;
  for (const m of [0.68, 1.05, 1.4]) { g.beginPath(); g.moveTo(0, py(m, 1)); g.lineTo(W, py(m, 1)); g.stroke(); }
  g.fillStyle = '#7c8286'; g.fillRect(W / 2, py(1.65, 1), 5, py(0, 1) - py(1.65, 1));      // the galvanised post, once a stretch, mid-piece so a cut row end has none
  g.fillStyle = '#585e62'; g.fillRect(W / 2 + 4, py(1.65, 1), 1, py(0, 1) - py(1.65, 1));
  const leaf = (x: number, y: number, r: number, h: number, sat: number, l: number) => {
    g.fillStyle = `hsl(${h},${sat}%,${l}%)`; const t = rand() * 3.14;
    for (const o of [-W, 0, W]) if (x + o > -2 * r && x + o < W + 2 * r) {      // across the texture's seam too, so it tiles along the row
      g.beginPath(); g.ellipse(x + o, y, r, r * 0.8, t, 0, 6.283); g.fill();
      g.beginPath(); g.ellipse(x + o + r * 0.5, y - r * 0.4, r * 0.6, r * 0.5, 0, 0, 6.283); g.fill();     // a lobe, so the edge is ragged
    }
  };
  for (let i = 0; i < 170; i++) {                     // leaves in clumps round each shoot, deep inside, lit at the edges; gaps between
    const sx = rand() * W, sy = 0.72 + Math.pow(rand(), 0.85) * 0.98, spread = 12 + rand() * 14, k = 14 + rand() * 12;
    for (let j = 0; j < k; j++) leaf(sx + (rand() - 0.5) * spread * 2, py(sy, 0) + (rand() - 0.5) * spread * 1.6, 4 + rand() * 4, 84 + rand() * 20, 32 + rand() * 12, 19 + rand() * 9);      // lit through by the evening sun, a warm mid green as in the photos
    for (let j = 0; j < k * 0.7; j++) leaf(sx + (rand() - 0.5) * spread * 1.8, py(sy, 0) + (rand() - 0.6) * spread * 1.4, 3.5 + rand() * 3.5, 82 + rand() * 20, 34 + rand() * 10, 28 + rand() * 9);
    for (let j = 0; j < k * 0.2; j++) leaf(sx + (rand() - 0.5) * spread * 1.6, py(sy, 0) - rand() * spread * 0.8, 3 + rand() * 2.5, 82 + rand() * 14, 40 + rand() * 10, 30 + rand() * 10);
    if (rand() < 0.3) { g.strokeStyle = '#46602a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(sx, py(sy, 0)); g.quadraticCurveTo(sx + 8, py(sy + 0.25, 0), sx + (rand() - 0.5) * 26, py(Math.min(HIGH - 0.02, sy + 0.4), 0)); g.stroke(); }
  }
  for (let i = 0; i < 150; i++) {                     // the canopy's middle, so a row seen end-on is full, not two thin walls
    const sx = rand() * W, sy = 0.8 + rand() * 0.85;
    if (Math.abs(sx - W / 2 - 2) < 14 && rand() < 0.7) continue;      // keep mostly clear of the post, so it shows
    for (let j = 0; j < 14; j++) leaf(sx + (rand() - 0.5) * 36, py(sy, 1) + (rand() - 0.5) * 28, 4 + rand() * 3, 86 + rand() * 16, 34 + rand() * 10, 20 + rand() * 9);
  }
  for (let i = 0; i < 70; i++) {                      // shoots poking above the top wire, so the canopy's top is ragged, not ruled
    const sx = rand() * W, sy = 1.62 + rand() * 0.28;
    for (let j = 0; j < 5; j++) leaf(sx + (rand() - 0.5) * 14, py(sy, 0) + (rand() - 0.3) * 18, 3 + rand() * 3, 86 + rand() * 18, 36 + rand() * 10, 16 + rand() * 12);
  }
  for (let i = 0; i < 22; i++) {                      // a few bunches hanging under the leaves
    const x = rand() * W, y = py(0.74 + rand() * 0.12, 0);
    for (let k = 0; k < 8; k++) { g.fillStyle = `hsl(${70 + rand() * 12},42%,${30 + rand() * 12}%)`; g.beginPath(); g.arc(x + (rand() - 0.5) * 8, y + k * 2, 2.6, 0, 6.283); g.fill(); }
  }
  g.clearRect(0, py(HIGH, 0) - 1, W, 2); g.clearRect(0, py(0, 0) - 1, W, 2);     // nothing bleeds across the bands' edge
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = GL.maxAniso;

  // x along the row (a unit, stretched to the piece), y up (HIGH, scaled per parcel) and z across in metres: two leaf faces
  // leaning in a little, 0.54 m apart at the foot and 0.4 m at the top, and the stems' and canopy core's plane between.
  // Normals lean up: a row shades like a rounded hedge.
  const geo = new THREE.BufferGeometry(), P: number[] = [], N: number[] = [], UV: number[] = [];
  const quad = (a: number[], b: number[], cc: number[], d: number[], n: number[], uv: number[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...[a, b, cc, d][i]!); N.push(...n); UV.push(uv[i * 2]!, uv[i * 2 + 1]!); }
  };
  const lo = 0.27, hi = 0.2, ly = 0.7, lz = 0.71;
  quad([-.5, 0, lo], [.5, 0, lo], [.5, HIGH, hi], [-.5, HIGH, hi], [0, ly, lz], [0, .5, 1, .5, 1, 1, 0, 1]);
  quad([.5, 0, -lo], [-.5, 0, -lo], [-.5, HIGH, -hi], [.5, HIGH, -hi], [0, ly, -lz], [1.37, .5, .37, .5, .37, 1, 1.37, 1]);
  quad([-.5, 0, 0], [.5, 0, 0], [.5, HIGH, 0], [-.5, HIGH, 0], [0, ly, lz], [0, 0, 1, 0, 1, .5, 0, .5]);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const m of [mat, depth]) m.onBeforeCompile = s => {     // the texture's 5 m along whatever length the piece has, so leaves never stretch, nor their shadows
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        vMapUv.x *= length(instanceMatrix[0].xyz) / ${PIECE.toFixed(1)};
      #endif`);
    if (m !== mat) return;
    // a back face turns its normal round across the row but keeps it leaning up (view space, near enough world up for a
    // rider): leaves seen from behind still catch the sky, never black
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', 'normal *= faceDirection; normal.y = abs(normal.y);'))
      // against the low sun thin vine leaves glow warm yellow-green, as in the photos, not a dark hedge
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float back = max(0., dot(-normalize(vViewPosition), directionalLights[0].direction));
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.05, 0.45) * directionalLights[0].color * back * back * 0.35;
        #endif`);
  };

  // trees in the vineyards (walnuts, cherries) keep a little room
  const treeAt = new Set<number>(), tk = (x: number, z: number) => Math.floor(x / 4) * 65536 + Math.floor(z / 4);
  for (const [x, z] of real.osm.trees) for (const dx of [-4, 0, 4]) for (const dz of [-4, 0, 4]) treeAt.add(tk(x + dx, z + dz));
  const roadD = (x: number, z: number) => road.nearRoad(x, z)?.d ?? 99;
  const near = nearRoute(road.P, NEAR), tiles = new Map<number, THREE.Matrix4[]>(), col = new THREE.Color(), tints = new Map<number, THREE.Color[]>();
  const ax = new THREE.Vector3(), ay = new THREE.Vector3(0, 1, 0), az = new THREE.Vector3();
  let flip = 0;
  const ends: THREE.Matrix4[] = [], UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const ci = iz * nx + ix, cx = x0 + ix * cell, cz = z0 + iz * cell, own = rows[ci]!;
    const close = cells.side[ci]! > 0, across = close && cells.other[ci]! < 180, side = cells.side[ci] === 128 ? -1 : 1;
    if ((own >= 180 && !across) || !near(cx, cz)) continue;
    const vigour = spotRandom(cx, cz);
    ay.set(0, 0.82 + vigour * 0.1, 0);      // canopy tops 1.6–1.8 m: from the saddle you look over the near rows
    // a cell by the road reaches across it: its own rows on its own side, the far side's neighbour's rows over there
    for (const far of [false, true]) {
      if (far ? !across : own >= 180) continue;
      const deg = far ? cells.other[ci]! & 0xfc : own, a = deg * Math.PI / 180;
      az.set(-Math.sin(a), 0, Math.cos(a));
      for (let [x1, z1, x2, z2] of rowPieces(cx, cz, cell / 2, deg, ROW, PIECE)) {
        const mx0 = (x1 + x2) / 2, mz0 = (z1 + z2) / 2;
        if (house(mx0, mz0) || treeAt.has(tk(mx0, mz0)) || track(mx0, mz0) || track(x1, z1) || track(x2, z2)) continue;     // a house, a tree, a track
        // a piece is within 14.1 m of its cell's centre: from a cell 30 m off the road it never reaches the headland
        if (close) {
          const nr = road.nearRoad(mx0, mz0);
          if (nr && (Math.sign(nr.side) === side) === far) continue;      // the other pass's side of the road
          // a piece's ends are at most PIECE / 2 from its middle: a middle that far past the headland keeps both clear
          const d1 = nr && nr.d < HEADLAND + PIECE / 2 ? roadD(x1, z1) : 99, d2 = d1 < 99 ? roadD(x2, z2) : 99;
          if (d1 < HEADLAND && d2 < HEADLAND) continue;
          if (d1 < HEADLAND || d2 < HEADLAND) {         // the row ends at the headland along the road, not wherever its piece began
            let lo = 0, hi = 1;
            for (let it = 0; it < 8; it++) { const t = (lo + hi) / 2; if ((roadD(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t) < HEADLAND) === d1 < HEADLAND) lo = t; else hi = t; }
            const t = (lo + hi) / 2, cx2 = x1 + (x2 - x1) * t, cz2 = z1 + (z2 - z1) * t;
            if (d1 < HEADLAND) { x1 = cx2; z1 = cz2; } else { x2 = cx2; z2 = cz2; }
            const stub = Math.hypot(x2 - x1, z2 - z1) < 1.8;      // no stubs standing alone at the headland: the row ends, with its post, where the stub began
            // the end post (Endsteher), leaning out toward the headland against the wires' pull
            const [hx, hz, ux, uz] = d1 < HEADLAND ? [x1, z1, x2, z2] : [x2, z2, x1, z1];       // the headland end, the inland end
            const ex = stub ? ux : hx, ez = stub ? uz : hz, fx = hx - ux, fz = hz - uz, fl = Math.hypot(fx, fz) || 1, px = ex + fx / fl * 0.15, pz = ez + fz / fl * 0.15;
            ends.push(new THREE.Matrix4().compose(new THREE.Vector3(px, meshH(px, pz) - 0.1, pz),
              new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(fx / fl * 0.2, 0.98, fz / fl * 0.2).normalize()), ONE));
            if (stub) continue;
          }
        }
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
        const y1 = meshH(x1, z1), y2 = meshH(x2, z2), o = (flip ^= 1) ? 0.01 : -0.01;      // neighbours overlap: a centimetre apart, no flicker
        const m = new THREE.Matrix4().makeBasis(ax.set(x2 - x1, y2 - y1, z2 - z1).multiplyScalar(1.08), ay, az).setPosition(mx + az.x * o, (y1 + y2) / 2 - 0.06, mz + az.z * o);
        const k = Math.floor(mx / TILE) * 4096 + Math.floor(mz / TILE);
        if (!tiles.has(k)) { tiles.set(k, []); tints.set(k, []); }
        tiles.get(k)!.push(m);
        tints.get(k)!.push(col.setRGB(0.88 + vigour * 0.2, 0.9 + vigour * 0.12, 0.85 + vigour * 0.1).clone());
      }
    }
  }
  let n = 0;
  const meshes: THREE.InstancedMesh[] = [];
  for (const [k, ms] of tiles) {
    const vm = new THREE.InstancedMesh(geo, mat, ms.length), ts = tints.get(k)!;
    ms.forEach((m, i) => { vm.setMatrixAt(i, m); vm.setColorAt(i, ts[i]!); });
    vm.computeBoundingSphere(); vm.castShadow = true; vm.receiveShadow = true; vm.customDepthMaterial = depth; scene.add(vm);
    meshes.push(vm); n += ms.length;
  }
  /** Draw only the tiles that reach within SHOW m of the camera: further out a row is under a pixel and the ground's stripes stand in. */
  const update = (at: THREE.Vector3) => {
    for (const m of meshes) m.visible = m.boundingSphere!.center.distanceTo(at) < SHOW + m.boundingSphere!.radius;
  };
  const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 1.65, 0.045).translate(0, 0.825, 0), new THREE.MeshStandardMaterial({ color: 0x5c6266, roughness: 0.88, metalness: 0.08 }), ends.length);
  ends.forEach((m, i) => post.setMatrixAt(i, m)); post.castShadow = true; post.receiveShadow = true; post.computeBoundingSphere(); scene.add(post);
  return { built: { pieces: n, tiles: tiles.size, ends: ends.length }, update };
}

/** The rows drawn into the ground: the canopy as a band every ROW m, the mown grass between in its shade. */
function stripes(terrain: Terrain, real: RealCourse, cells: Rows) {
  const { x0, z0, cell, nx, nz, rows, alleys } = real;
  // a cell's square reaches across the road: its rows are painted only on its own side, the far side takes its neighbour's there
  const sideTex = new THREE.DataTexture(cells.side, nx, nz, THREE.RedFormat, THREE.UnsignedByteType); sideTex.needsUpdate = true;
  const otherTex = new THREE.DataTexture(cells.other, nx, nz, THREE.RedFormat, THREE.UnsignedByteType); otherTex.needsUpdate = true;
  // packed again as in course.json (degrees + alley ground in the low bits): the shader splits it
  const tex = new THREE.DataTexture(rows.map((r, i) => r < 180 ? r + alleys[i]! : r), nx, nz, THREE.RedFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  hook(terrain.mat, '|vineRows', s => {
    s.uniforms['uRows'] = { value: tex }; s.uniforms['uSide'] = { value: sideTex }; s.uniforms['uOther'] = { value: otherTex };
    s.fragmentShader = 'uniform sampler2D uRows, uSide, uOther;\n' + s.fragmentShader.replace('vec3 r1 = texture2D(uRock', `
    {
      vec2 wp = vMapUv * 4., dw = fwidth(wp);          // derivatives outside the branch, which differs pixel to pixel at a vineyard's edge
      vec2 wj = wp + vec2(sin(wp.y * 0.13 + sin(wp.x * 0.05) * 2.), sin(wp.x * 0.13 + sin(wp.y * 0.05) * 2.)) * 3.;     // a parcel's edge wavers a few metres, not on the 20 m grid
      ivec2 ci = clamp(ivec2(floor((wj - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / ${cell.toFixed(1)} + 0.5)), ivec2(0), ivec2(${nx - 1}, ${nz - 1}));
      float code = floor(texelFetch(uRows, ci, 0).r * 255. + 0.5), sd = texelFetch(uSide, ci, 0).r;
      if (sd > 0.01 && (sd > 0.75) != (vRoad >= 0.)) code = floor(texelFetch(uOther, ci, 0).r * 255. + 0.5);
      float tone = mod(code, 4.);
      if (code < 180.) {
        code -= tone;
        float a = radians(code), f = dot(wp, vec2(-sin(a), cos(a))) / ${ROW.toFixed(2)};
        float w = (abs(sin(a)) * dw.x + abs(cos(a)) * dw.y) / ${ROW.toFixed(2)}, r = min(fract(f), 1. - fract(f));
        // parcels: about 9 rows by 110 m, laid on the angle to the nearest 45°, so cells a few degrees apart (kilometres from the
        // origin, where a 4° turn shifts the row count by dozens) still share one parcel
        float ap = radians(mod(floor(code / 45. + 0.5), 4.) * 45.);      // 180° is 0°
        vec2 pc = mod(floor(vec2(dot(wp, vec2(-sin(ap), cos(ap))) / ${(ROW * 9).toFixed(2)}, dot(wp, vec2(cos(ap), sin(ap))) / 110.)), 289.);
        float h = fract(sin(dot(pc, vec2(12.9898, 78.233))) * 43758.5453);    // each parcel its own ground and vigour
        float l = dot(gc, vec3(0.333));
        // between the rows: tilled earth, dry straw or mown grass, from the orthophoto; bare earth under each row
        vec3 alley = tone > 1.5 ? vec3(l) * vec3(1.4, 0.98, 0.62) : tone > 0.5 ? vec3(l) * vec3(1.38, 1.1, 0.58) : gc * vec3(0.9, 1.0, 0.8);     // as the photo shows the cell
        alley = mix(gc * vec3(0.9, 1.0, 0.8), alley, smoothstep(${HEADLAND + 0.5}, ${HEADLAND + 3.5}, abs(vRoad)));     // the headland is a grass turning strip, whatever the rows' alleys hold
        vec3 under = vec3(l) * vec3(0.95, 0.78, 0.58) * 0.75;
        vec3 leaf = vec3(l) * mix(vec3(0.55, 0.85, 0.5), vec3(0.62, 0.84, 0.44), h) * (0.78 + h * 0.4);      // the orthophoto's vineyards: a muted, cool green
        float band = 1. - smoothstep(0.17 - w, 0.21 + w, r), strip = (1. - smoothstep(0.08 - w, 0.13 + w, r)) * smoothstep(${HEADLAND - 1}., ${HEADLAND + 2}., abs(vRoad));     // no bare earth on the headland, where no row stands
        float far = smoothstep(${(NEAR * 0.7).toFixed(1)}, ${NEAR.toFixed(1)}, length(vViewPosition));
        vec3 vine = mix(mix(alley, under, strip * far), mix(alley * 0.8, leaf, band), far);      // near, the 3D rows stand on their own earth: none painted where a row was left out
        // from a rider's eye the walls hide the alleys within a few tens of metres: further out a vineyard is canopy, lit and shaded in bands
        float cover = smoothstep(50., 200., length(vViewPosition));
        vine = mix(vine, mix(leaf * 0.6, leaf * 1.1, band) * mix(1., 0.86, far), cover * far);
        // under a pixel the rows average out, but not to one flat green: looking down a row's alleys shows them, looking across shows only canopy,
        // and each parcel has its own vigour
        vec2 vd = normalize(wp - cameraPosition.xz);
        float open = pow(abs(dot(vd, vec2(cos(a), sin(a)))), 6.) * (1. - cover * 0.85);      // from afar the walls hide the alleys
        vec3 avg = mix(leaf * 0.86, mix(alley, leaf, 0.45), open) * (0.82 + h * 0.36);
        vine = mix(vine, avg, smoothstep(0.4, 0.95, w));
        gc = vine;
      }
    }
    vec3 r1 = texture2D(uRock`);
  });
}
