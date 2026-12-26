import * as THREE from 'three';
import { createRoute, type Route, type Vec3 } from '../course/route';
import { rnd, canvas2d, imgTex, GL, U, type Images } from './util';
import type { CourseFile } from '../course/format';

const V3 = THREE.Vector3;
export type Road = Route<THREE.Vector3>;

/** The road line from course.json: points every ~1.5 m round the loop. */
export function line(f: CourseFile): Road {
  const r = f.route;
  return createRoute(r.x.map((x, i) => new V3(x, r.y[i]!, r.z[i]!)), f.length);
}

/** A road through a world's own route points (a closed loop): a smooth curve through them, a point every 1.5 m as the courses have. */
export function fromPoints(pts: readonly (readonly [number, number, number])[]): Road {
  const v = pts.map(([x, y, z]) => new V3(x, y, z)), curve = new THREE.CatmullRomCurve3(v, true, 'centripetal');
  curve.arcLengthDivisions = Math.ceil(v.reduce((d, p, i) => d + p.distanceTo(v[(i + 1) % v.length]!), 0) * 4);      // four steps a metre, so the length and the spacing are true on a long route
  const len = curve.getLength();
  return createRoute(curve.getSpacedPoints(Math.max(8, Math.round(len / 1.5))).slice(0, -1), len);
}

/** A strip of triangles along the road between two offsets to the side. */
function strip(road: Road, offA: number, dyA: number, offB: number, dyB: number, uA: number, uB: number, vTiles: number) {
  const N = road.n, pos = new Float32Array((N + 1) * 6), uv = new Float32Array((N + 1) * 4), idx = new Uint32Array(N * 6);
  for (let i = 0; i <= N; i++) {
    const j = i % N, p = road.P[j]!, r: Vec3 = road.R[j]!;
    pos.set([p.x + r.x * offA, p.y + dyA, p.z + r.z * offA, p.x + r.x * offB, p.y + dyB, p.z + r.z * offB], i * 6);
    uv.set([uA, i / N * vTiles, uB, i / N * vTiles], i * 4);
    if (i < N) idx.set([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

/** How far from the road's middle a town pavement reaches (the shoulder's inner strip). */
export const PAVE = 5.3;

/** The tarmac, wet in the rain, and the gravel shoulders. */
export function build(scene: THREE.Scene, road: Road, img: Images, xmas: boolean) {
  const LEN = road.len, TILES = Math.round(LEN / 12);
  function asphaltTex() {
    const W = 1024, Hh = 2048, [c, g] = canvas2d(W * 2, Hh * 2);
    g.scale(2, 2);
    for (let x = 0; x < W; x += 439) for (let y = 0; y < Hh; y += 512) g.drawImage(img.asphalt, x, y, 439, 512);   // 3 m scan tiles
    g.fillStyle = 'rgba(8,8,12,0.22)'; g.fillRect(0, 0, W, Hh);                                                     // damp
    for (const x of [0.2, 0.36, 0.64, 0.8]) {            // darker wheel tracks
      const gr = g.createLinearGradient((x - 0.06) * W, 0, (x + 0.06) * W, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.17)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect((x - 0.06) * W, 0, 0.12 * W, Hh);
    }
    for (let i = 0; i < 3; i++) {                        // repair patches
      const w = 120 + rnd() * 200, h = 200 + rnd() * 400;
      g.fillStyle = 'rgba(18,18,20,0.13)'; g.fillRect(rnd() * (W - w), rnd() * (Hh - h), w, h);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {                       // cracks
      let x = rnd() * W, y = rnd() * Hh, a = rnd() * 6.28;
      g.strokeStyle = 'rgba(10,10,12,0.75)'; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, y);
      for (let k = 0, n = 20 + rnd() * 50; k < n; k++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(224,220,206,0.92)';              // paint
    g.fillRect(36, 0, 16, Hh); g.fillRect(972, 0, 16, Hh); g.fillRect(505, 0, 14, Hh / 3);
    for (let i = 0; i < 6000; i++) {                     // worn paint
      const s = 1 + rnd() * 3;
      g.fillStyle = 'rgba(72,72,76,0.7)'; g.fillRect([36, 972, 505][i % 3]! + rnd() * 16, rnd() * Hh, s, s * (1 + rnd() * 3));
    }
    if (xmas) {                                          // snow ploughed to the edges, slush between the wheel tracks
      for (const [x0, x1] of [[0, 150], [W, W - 150]] as const) {
        const gr = g.createLinearGradient(x0, 0, x1, 0);
        gr.addColorStop(0, 'rgba(226,232,242,1)'); gr.addColorStop(0.45, 'rgba(214,222,234,0.85)'); gr.addColorStop(1, 'rgba(214,222,234,0)');
        g.fillStyle = gr; g.fillRect(Math.min(x0, x1), 0, 150, Hh);
      }
      for (let i = 0; i < 2600; i++) {
        const edge = rnd() < 0.7, x = edge ? (rnd() < 0.5 ? rnd() * 190 : W - rnd() * 190) : 440 + rnd() * 150, r = 3 + rnd() * (edge ? 16 : 9);
        g.fillStyle = `rgba(222,229,240,${edge ? 0.5 : 0.22})`; g.beginPath(); g.ellipse(x, rnd() * Hh, r, r * (1.5 + rnd() * 2.5), 0, 0, 6.283); g.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = GL.maxAniso;
    return t;
  }
  function wetTex() {   // roughness: mostly damp, with glassy standing water in the ruts and at the edges
    const S = 512, [c, g] = canvas2d(S, S);
    g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) {
      const edge = rnd() < 0.7, x = (edge ? (rnd() < 0.5 ? 0.04 + rnd() * 0.2 : 0.76 + rnd() * 0.2) : rnd()) * S;
      const y = 70 + rnd() * (S - 140), r = 8 + rnd() * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(70,70,70,0.9)'); gr.addColorStop(0.4, 'rgba(70,70,70,0.6)'); gr.addColorStop(1, 'rgba(70,70,70,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapT = THREE.RepeatWrapping; t.anisotropy = GL.maxAniso;
    t.repeat.set(1, Math.round(TILES / 3) / TILES);
    return t;
  }
  const asphaltMap = asphaltTex();
  const asphaltNormal = imgTex(img.asphaltN); asphaltNormal.repeat.set(7 / 3, 4);
  const mat = new THREE.MeshStandardMaterial({ map: asphaltMap, roughnessMap: wetTex(), roughness: 1, metalness: 0, normalMap: asphaltNormal, normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: 1 });
  const mesh = new THREE.Mesh(strip(road, -3.5, 0, 3.5, 0, 0, 1, TILES), mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  mat.onBeforeCompile = s => {      // rain rings: each small cell of road gets a ripple that spreads and fades
    s.uniforms['uTime'] = U.time; s.uniforms['uRain'] = U.rain;
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `uniform float uTime, uRain; varying vec3 vWp;
    vec2 rip(vec2 p, float t){
      vec2 i = floor(p), f = fract(p) - 0.5;
      float h1 = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), h2 = fract(h1 * 57.31 + 0.37);
      float life = fract(t * (0.7 + h2 * 0.6) + h1 * 7.);
      vec2 d = f - (vec2(h1, h2) - 0.5) * 0.24; float r = length(d) + 1e-4, R = life * 0.36;
      return d / r * sin((r - R) * 60.) * exp(-pow((r - R) * 14., 2.)) * (1. - life);
    }
  ` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    if (uRain > 0.01) {
      vec2 rp = rip(vWp.xz * 3.2, uTime) + rip(vWp.xz * 2.1 + 13.7, uTime * 0.9 + 3.);
      normal = normalize(normal + (viewMatrix * vec4(rp.x, 0., rp.y, 0.)).xyz * 0.5 * uRain * smoothstep(40., 8., length(vViewPosition)));
    }`);
  };

  function shoulderTex() {
    const [c, g] = canvas2d(512, 512);
    g.drawImage(img.gravel, 0, 0, 512, 512);
    const gr = g.createLinearGradient(0, 0, 512, 0);       // gravel at the road edge, overgrown further out
    gr.addColorStop(0, 'rgba(40,38,28,0.35)'); gr.addColorStop(0.3, 'rgba(46,58,24,0.8)'); gr.addColorStop(1, 'rgba(44,62,22,1)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    if (xmas) {                                          // a snowbank
      g.fillStyle = '#b4bccb'; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1500; i++) { const l = 168 + rnd() * 40 | 0; g.fillStyle = `rgba(${l},${l + 5},${l + 16},0.5)`; g.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 10, 2 + rnd() * 6); }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = GL.maxAniso;
    return t;
  }
  const shoulderMat = new THREE.MeshStandardMaterial({ map: shoulderTex(), roughness: 1 });
  // each shoulder in two strips, the gravel by the tarmac and the overgrown edge beyond, on one slope (as one strip before)
  const P = PAVE, dyP = 0.005 - 0.725 * (P - 3.5) / 3.3, uP = (P - 3.5) / 3.3;
  const inner = [strip(road, -P, dyP, -3.5, 0.005, uP, 0, LEN / 5), strip(road, 3.5, 0.005, P, dyP, 0, uP, LEN / 5)];
  const outer = [strip(road, -6.8, -0.72, -P, dyP, 1, uP, LEN / 5), strip(road, P, dyP, 6.8, -0.72, uP, 1, LEN / 5)];
  for (const g of [...inner, ...outer]) { const m = new THREE.Mesh(g, shoulderMat); m.receiveShadow = true; scene.add(m); }
  /** In towns (at(x, z)) the inner strip is a 1.8 m pavement, level with the road, pale, with a kerb; the edge beyond slopes down to the yard. */
  const pave = (at: (x: number, z: number) => boolean, ground: (x: number, z: number) => number) => {
    const sides: boolean[][] = [];      // what got paved, by side and road point, for the verge grass
    for (const g of [...inner, ...outer]) {
      const pos = g.attributes['position']!, a = new Float32Array(pos.count), isInner = inner.includes(g);
      const kOf = (i: number) => { const lo = pos.getY(i) < pos.getY(i + 1) ? i : i + 1; return isInner ? lo : (lo === i ? i + 1 : i); };      // the vertex at 5.3 m
      const on = Array.from({ length: pos.count / 2 }, (_, j) => at(pos.getX(kOf(2 * j)), pos.getZ(kOf(2 * j))));
      // a street's pavement runs on past a park or a lot with no house mapped by it: gaps of up to 40 m between paved stretches are paved too
      for (let j = 0, last = -1; j < on.length; j++) if (on[j]) { if (last >= 0 && (j - last) * LEN / road.n <= 40.5) on.fill(true, last + 1, j); last = j; }
      if (isInner) sides.push(on);
      for (let i = 0; i < pos.count; i += 2) {        // vertex pairs across the strip
        const k = kOf(i);
        if (!on[i / 2]) continue;
        if (isInner) a[i] = a[i + 1] = 1;
        pos.setY(k, Math.min(pos.getY(k) - dyP + 0.08, ground(pos.getX(k), pos.getZ(k)) + 0.75));      // level with the road (the verge's ground is 0.6 m under it, so the cap only bites where the ground falls further)
      }
      pos.needsUpdate = true; g.setAttribute('aPave', new THREE.BufferAttribute(a, 1)); g.computeVertexNormals();
    }
    shoulderMat.onBeforeCompile = s => {
      s.vertexShader = 'attribute float aPave; varying float vPave;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPave = aPave;');
      s.fragmentShader = 'varying float vPave;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 pv = vec3(0.43, 0.405, 0.36) + (dot(diffuseColor.rgb, vec3(0.333)) - 0.12) * 0.5;      // pale concrete, the gravel's grain kept
        pv = mix(pv, vec3(0.55, 0.54, 0.52), step(vMapUv.x, 0.07));                              // a granite kerb along the road
        diffuseColor.rgb = mix(diffuseColor.rgb, pv, smoothstep(0.3, 0.7, vPave));`);
    };
    return (x: number, z: number) => { const nr = road.nearRoad(x, z); return !!nr && nr.d < 6.8 && !!sides[nr.side < 0 ? 0 : 1]![nr.i]; };
  };
  return { mesh, mat, pave };
}
