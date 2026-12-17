import * as THREE from 'three';
import { rnd, canvas2d, GL } from './util';
import type { RealCourse } from './real-course';
import { houseFit, pitched, ROOF_CLASS, roofHSL, spotRandom, wallHSL } from '../course/placement';
import { PAVE, type Road } from './road';
import { CASTLE, PLASTER } from './sights';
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
  const R = real.roofs;
  return real.osm.buildings.flatMap((b, i) => {
    const fit = houseFit(b, roadAt, ground, R ? { kind: R.kind[i]!, eaves: R.eaves[i]!, ridge: R.ridge[i]! } : undefined);
    return fit ? [{ b, fit: { ...fit, colour: R?.colour[i] ?? 0 }, i }] : [];
  });
}
/** A church's grey base course (0.6 m, as a house's plinth shows) and its lime-washed nave above, as [bottom, height]. */
export const naveBoxes = (base: number, top: number) => [[base, 0.6], [base + 0.3, top - base - 0.3]] as const;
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

/** Extend each slope past the wall without raising the ridge or leaving daylight above the gable. */
export function gableSlope(depth: number, rise: number, overhang: number) {
  const drop = rise * (2 * overhang / depth);
  return { drop, height: rise + drop, width: depth + 2 * overhang };
}

/** Tiles in metres along the eaves and up each slope. The hips' end faces run a quarter of the long axis.
 *  Filter both axes before the repeats become subpixel. Flat roofs share this material but keep their colour. */
function tileRoof(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vTile;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      bool endFace = abs(normal.x) > 0.5;
      float along = endFace ? position.z * size.z : position.x * size.x;
      float run = endFace ? size.x * 0.25 : size.z * 0.5;
      vTile = vec3(along / 0.24, position.y * length(vec2(run, size.y)) / 0.32, normal.y > 0. && normal.y < 0.99 ? 1. : 0.);`);
    s.fragmentShader = 'varying vec3 vTile;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 show = 1. - smoothstep(vec2(0.18), vec2(0.55), fwidth(vTile.xy));
      vec2 tile = fract(vTile.xy);
      float lip = smoothstep(0., 0.15, tile.y) - 0.925;
      float roll = sin(6.283185 * tile.x);
      diffuseColor.rgb *= 1. + vTile.z * (0.32 * lip * show.y + 0.09 * roll * show.x);`);
  };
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
  // a town (Wienerwald) gets four kinds of bay, one per house: the plain one above, a tall casement with shutters, a wide
  // modern window (blocks of three storeys and more), a small window in plain plaster; their own random numbers, so the
  // shared sequence, and every other course, stay as they were
  const atlas = town ? canvas2d(256, 256) : null;
  if (atlas) {
    const [, ag] = atlas; let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    ag.drawImage(wc, 0, 0);
    ag.fillStyle = '#d9d2c2'; ag.fillRect(128, 0, 128, 128);
    for (let i = 0; i < 900; i++) { const l = 205 + (r() - 0.5) * 50 | 0; ag.fillStyle = `rgba(${l},${l - 4},${l - 14},0.5)`; ag.fillRect(128 + r() * 128, r() * 128, 2 + r() * 5, 1 + r() * 2); }
    ag.drawImage(atlas[0], 128, 0, 128, 128, 0, 128, 128, 128); ag.drawImage(atlas[0], 128, 0, 128, 128, 128, 128, 128, 128);      // one plaster for the three new bays
    const box = (x: number, y: number, w: number, h: number, c: string) => { ag.fillStyle = c; ag.fillRect(x, y, w, h); };
    // Recessed frames and muted sky reflected in the glass. Keep the four existing bay shapes.
    const glass = (x: number, y: number, w: number, h: number) => {
      const pane = ag.createLinearGradient(x, y, x + w * 0.12, y + h);
      pane.addColorStop(0, '#20262a'); pane.addColorStop(0.18, '#586777'); pane.addColorStop(0.64, '#34404a'); pane.addColorStop(1, '#222a2e');
      ag.fillStyle = pane; ag.fillRect(x, y, w, h);
      box(x, y, 2, h, '#252b32');
    };
    glass(44, 34, 40, 56);
    box(63, 34, 2, 56, '#efebe0'); box(44, 61, 40, 2, '#efebe0');
    // tall double casement, green shutters
    box(128 + 30, 26, 14, 72, '#5f6b4a'); box(128 + 84, 26, 14, 72, '#5f6b4a');
    for (let y = 30; y < 96; y += 6) { box(128 + 30, y, 14, 1, '#4c573a'); box(128 + 84, y, 14, 1, '#4c573a'); }
    box(128 + 44, 26, 40, 72, '#efebe0'); glass(128 + 47, 29, 34, 66); box(128 + 63, 29, 2, 66, '#efebe0'); box(128 + 47, 49, 34, 2, '#efebe0'); box(128 + 40, 98, 48, 5, '#efebe0');
    // wide modern window
    box(14, 128 + 40, 100, 48, '#e6e3dc'); glass(17, 128 + 43, 94, 42); box(47, 128 + 43, 3, 42, '#e6e3dc'); box(79, 128 + 43, 3, 42, '#e6e3dc'); box(12, 128 + 88, 104, 4, '#cfcac0');
    // small window in plain plaster
    box(128 + 50, 128 + 38, 30, 34, '#efebe0'); glass(128 + 53, 128 + 41, 24, 28); box(128 + 64, 128 + 41, 2, 28, '#efebe0'); box(128 + 47, 128 + 72, 36, 4, '#efebe0');
    for (const [x, y, w] of [[36, 99, 56], [168, 103, 48], [12, 220, 104], [175, 204, 36]] as const) {
      box(x + 1, y, w, 2, 'rgba(63,48,35,0.38)'); box(x + 2, y + 2, w, 2, 'rgba(63,48,35,0.16)');
    }
  }
  const wallMap = new THREE.CanvasTexture(atlas ? atlas[0] : wc); wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping; wallMap.colorSpace = THREE.SRGBColorSpace; wallMap.anisotropy = GL.maxAniso;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.95 });
  wallMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), sz = length(instanceMatrix[2].xyz);
        vMapUv = uv * vec2(max(1., floor((abs(normal.x) > 0.5 ? sz : sx) / 4.8 + 0.5)), max(1., floor(sy / 3.0 + 0.5)));${atlas ? `
        float hs = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        vOff = sy >= 8.5 ? vec2(0., 0.) : hs < 0.4 ? vec2(0., 0.5) : hs < 0.75 ? vec2(0.5, 0.5) : vec2(0.5, 0.);      // canvas rows run down, uv up` : ''}
      #endif`);
    if (!atlas) return;
    s.vertexShader = 'varying vec2 vOff;\n' + s.vertexShader;
    s.fragmentShader = 'varying vec2 vOff;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec4 sampledDiffuseColor = textureGrad(map, vOff + (0.01 + fract(vMapUv) * 0.98) * 0.5, dFdx(vMapUv) * 0.49, dFdy(vMapUv) * 0.49);
      diffuseColor *= sampledDiffuseColor;`);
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
  if (town) tileRoof(roofMat);
  const walls = new THREE.InstancedMesh(box, wallMat, B.length), plinth = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 1 }), B.length), pitched_ = new THREE.InstancedMesh(hip, roofMat, B.length), flat = new THREE.InstancedMesh(box, roofMat, B.length);
  const gabled = new THREE.InstancedMesh(gable, roofMat, B.length), gableEnds = new THREE.InstancedMesh(ends, new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.95, side: THREE.DoubleSide }), B.length);     // the walls' plaster tone
  // Weingartenhütten: a small building out in the vines is a timber or rough-stone hut under a low gable, no plastered windows
  const shed = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 1 }), B.length);      // as the gable ends' tint
  let ng = 0, ns = 0;
  // The gable closes at the wall line. Only the eaves project beyond it.
  const addGable = (x: number, top: number, z: number, w: number, d: number, rise: number, overhang: number, tile: THREE.Color, plaster: THREE.Color) => {
    const slope = gableSlope(d, rise, overhang);
    gabled.setMatrixAt(ng, m4.compose(ps.set(x, top - slope.drop, z), q, sc.set(w + overhang + 0.2, slope.height, slope.width)));
    gabled.setColorAt(ng, tile);
    gableEnds.setMatrixAt(ng, m4.compose(ps.set(x, top, z), q, sc.set(w, rise, d)));
    gableEnds.setColorAt(ng++, plaster);
  };
  let np = 0, nf = 0, nw = 0;
  const houses = new Set<number>(), cellKey = (x: number, z: number) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  const church = new Set(real.landmarks?.churches.flatMap(c => c[0]) ?? []);
  const sightOf = new Map((real.landmarks?.sights ?? []).flatMap(([kind, style, , , wings]) => wings.map(w => [w, [kind, style]] as const)));      // sights.ts builds towers, ruins and the temple; a castle stays a house in its plaster
  const nave = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0xe9e1cd, roughness: 0.95 }), church.size);      // a church's plain lime-washed walls, no house windows
  const plasterNave = new THREE.Color(0xe9e1cd);
  let nn = 0;
  if (town) (houseList ?? drawn(real, road, meshH)).forEach(({ b, fit, i: bi }) => {        // 19th-century Leckhampton leaves its modern town out
    const [, , w, d, ang, , roof] = b, { x, z } = fit;
    const span = fit, h = w * d <= 20 && !fit.kind ? Math.min(fit.h, 3.2) : fit.h, r = Math.max(w, d) / 2, top = span.top - fit.h + h;      // a wayside chapel or kiosk is one storey, whatever its mapped levels (unless the surface model measured it)
    for (let dx = -r; dx <= r; dx += 5) for (let dz = -r; dz <= r; dz += 5) houses.add(cellKey(x + dx, z + dz));
    q.setFromAxisAngle(up, -ang);
    const sight = sightOf.get(bi), drawnWall = wallHSL(rnd()), wall = sight?.[0] === CASTLE ? PLASTER[sight[1]]! : drawnWall, guess = roofHSL(rnd()), seen = fit.colour ? ROOF_CLASS[fit.colour]! : null, roofC = seen ?? guess;      // the photo's colour where it was read; the draw is made either way
    if (sight && sight[0] !== CASTLE) { const i = nw++; walls.setMatrixAt(i, m4.makeScale(0, 0, 0)); plinth.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }      // after the draws, so no other house changes
    if (church.has(bi)) {      // a church's nave (after the draws, so no other house changes): plain walls under a steep gable along its length; the tower is churches.ts'
      const i = nw++, long = w >= d, [rw, rd] = long ? [w, d] : [d, w], rh = fit.kind === 2 && fit.roofH >= 1 ? Math.min(fit.roofH, rd * 0.75) : rd * 0.6;
      walls.setMatrixAt(i, m4.makeScale(0, 0, 0));
      const [pl, nv] = naveBoxes(span.base, span.top);
      plinth.setMatrixAt(i, m4.compose(ps.set(x, pl[0], z), q, sc.set(w + 0.08, pl[1], d + 0.08)));
      nave.setMatrixAt(nn++, m4.compose(ps.set(x, nv[0], z), q, sc.set(w, nv[1], d)));
      q.setFromAxisAngle(up, -ang + (long ? 0 : Math.PI / 2));
      addGable(x, span.top, z, rw, rd, rh, 0.4, col.setHSL(...roofC), plasterNave);
      return;
    }
    if (Math.max(w, d) <= 8 && (real.vine(x, z) || (b[5]! <= 3 && [-20, 0, 20].some(dx => [-20, 0, 20].some(dz => real.vine(x + dx, z + dz)))))) {      // in the vines, or a mapped hut, shed or one-storey cabin (up to 3 m) beside them
      const hutTop = span.top - fit.h + (fit.kind ? fit.h : Math.min(fit.h, 2.8)), wood = spotRandom(z, x) < 0.6, rh = Math.min(1.8, Math.min(w, d) * 0.4), long = w >= d;
      shed.setMatrixAt(ns, m4.compose(ps.set(x, span.base, z), q, sc.set(w, hutTop - span.base, d)));      // one storey, whatever the map's default height
      shed.setColorAt(ns++, wood ? col.setHSL(0.07, 0.3, 0.22 + spotRandom(x, z) * 0.08) : col.setHSL(0.1, 0.12, 0.5 + spotRandom(x, z) * 0.1));      // weathered boards or rough stone
      const endC = col.clone();
      q.setFromAxisAngle(up, -ang + (long ? 0 : Math.PI / 2));
      const [rw, rd] = long ? [w, d] : [d, w];
      addGable(x, hutTop, z, rw, rd, rh, 0.3, col.setHSL(...roofC), endC);
      return;
    }
    const i = nw++;
    // the storeys stand on the highest ground under the house; below them, down the slope, a plain plinth (Sockel)
    walls.setMatrixAt(i, m4.compose(ps.set(x, top - h, z), q, sc.set(w, h, d)));
    plinth.setMatrixAt(i, m4.compose(ps.set(x, span.base, z), q, sc.set(w + 0.08, top - h - span.base + 0.3, d + 0.08)));
    walls.setColorAt(i, col.setHSL(...wall));
    const plaster = col.clone(), tile = col.setHSL(...roofC);
    // a measured roof: its real height (no steeper than 55°); under a metre reads as flat
    const rr = fit.kind === 2 && fit.roofH >= 1 ? Math.min(fit.roofH, d * Math.tan(55 * Math.PI / 180) / 2) : 0;
    const peaked = fit.kind ? rr > 0 : pitched(w, d, h, roof);
    if (peaked && w >= d && spotRandom(z, x) < 0.6) {       // most village houses: a gable, ridge along the long side
      const rh = fit.kind ? rr : Math.min(4.5, d * 0.5);
      addGable(x, top, z, w, d, rh, 0.4, tile, plaster);
    } else if (peaked) { pitched_.setMatrixAt(np, m4.compose(ps.set(x, top, z), q, sc.set(w + 0.8, fit.kind ? rr : Math.min(4, d * 0.4), d + 0.8))); pitched_.setColorAt(np++, tile); }
    else { flat.setMatrixAt(nf, m4.compose(ps.set(x, top, z), q, sc.set(w + 0.3, 0.3, d + 0.3))); flat.setColorAt(nf++, seen ? tile.setHSL(...seen) : tile.setHSL(0.1, 0.04, 0.24 + spotRandom(x, z) * 0.14)); }      // gravel and bitumen, unless the photo shows otherwise
  });
  if (church.size) { nave.count = nn; nave.castShadow = nave.receiveShadow = true; nave.frustumCulled = false; scene.add(nave); }
  walls.count = plinth.count = nw; pitched_.count = np; flat.count = nf; gabled.count = gableEnds.count = ng; shed.count = ns;
  for (const m of [walls, plinth, pitched_, flat, gabled, gableEnds, shed]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

  // hedges and dry-stone walls, laid in short pieces that follow the ground
  const [hc, hg] = canvas2d(64, 64); hg.fillStyle = '#263a17'; hg.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 500; i++) { const l = 30 + rnd() * 50 | 0; hg.fillStyle = `rgb(${l * 0.7 | 0},${l + 20},${l * 0.4 | 0})`; hg.fillRect(rnd() * 64, rnd() * 64, 2 + rnd() * 3, 2 + rnd() * 3); }
  const [sc2, sg] = canvas2d(64, 64); sg.fillStyle = '#9c927c'; sg.fillRect(0, 0, 64, 64); speck(sg, 64, 64, 150, 90, 500);
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const stone = tex(sc2);
  if (town) {
    // Use the dry-stone wall's grain on the exposed base, at a constant scale even on a steep hillside.
    plinth.material.map = stone;
    plinth.material.color.setRGB(0.86, 0.88, 0.96);
    plinth.material.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        float width = abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz);
        vMapUv = uv * vec2(width, length(instanceMatrix[1].xyz)) / 1.6;`);
    };
  }
  const L = real.osm.lines, kinds = [
    new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: tex(hc), roughness: 1 }), L.length),
    new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ map: stone, roughness: 1 }), L.length)] as const, n = [0, 0];
  for (const [x1, z1, x2, z2, kind] of L) {
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1);
    q.setFromAxisAngle(up, -Math.atan2(z2 - z1, x2 - x1));
    const j = n[kind]!; n[kind] = j + 1;
    kinds[kind].setMatrixAt(j, m4.compose(ps.set(mx, meshH(mx, mz) - 0.5, mz), q, kind ? sc.set(len + 0.3, 1.6, 0.55) : sc.set(len + 0.5, 2.1 + rnd() * 0.3, 1.3 + rnd() * 0.3)));
  }
  kinds.forEach((m, k) => { m.count = n[k]!; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });

  return (x: number, z: number) => houses.has(cellKey(x, z));
}
