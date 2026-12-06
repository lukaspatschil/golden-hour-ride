/* The Four Seasons lane (upstream 4ca39d8, MIT): rolling fields, a lake beside the lane that freezes in winter, broadleaf
   trees that blossom, leaf, turn and go bare, and grass that follows the year. Folded from upstream's lane code; the wheat,
   rape and flower fields, the lone tree, fence, bales, scattered and falling leaves and lying snow are not ported. */
import * as THREE from 'three';
import { fbm, smooth } from './util';
import type { Dials } from '../core/seasons';
import type { Road } from './road';

/** The lane's ground and the lake: built from the road before the terrain (upstream L764–790, L809–810, L830–838). */
export function openCountry(road: Road) {
  const { P, n: N } = road;
  // where a point is along the lane and how far outside it: the lane circles the origin
  const B = 1440, ri = new Float32Array(B), ii = new Int32Array(B).fill(-1), bin = (x: number, z: number) => Math.floor(((Math.atan2(z, x) / 6.2831853 + 1) % 1) * B) % B;
  P.forEach((q, i) => { const b = bin(q.x, q.z); ri[b] = Math.hypot(q.x, q.z); ii[b] = i; });
  for (let k = 0; k < 2 * B; k++) { const b = k % B; if (ii[b]! < 0) { ii[b] = ii[(b + B - 1) % B]!; ri[b] = ri[(b + B - 1) % B]!; } }
  const pol = (x: number, z: number): [number, number] => { const b = bin(x, z); return [ii[b]!, Math.hypot(x, z) - ri[b]!]; };
  const ic = Math.floor((0.12 + 0.21) / 2 * N);
  let y = 1e9; for (let k = -110; k <= 110; k++) y = Math.min(y, P[(ic + k + N) % N]!.y);
  const LAKE = { ic, y: y - 1.5, sd: 86, a: 150, b: 54 };
  const lakeE = (x: number, z: number) => {
    const [i, sd] = pol(x, z), da = (((i - ic) % N + N * 1.5) % N - N / 2) * 1.5;
    return Math.hypot(da / LAKE.a, (sd - LAKE.sd) / LAKE.b) + (fbm(x / 45 + 9, z / 45 + 2, 2) - 0.5) * 0.32;
  };
  return {
    LAKE, lakeE,
    /** rolling fields, soft wooded hills far off */
    base: (x: number, z: number) => 40 + (fbm(x / 320 + 5, z / 320 + 9) - 0.5) * 28 + (fbm(x / 70, z / 70, 4) - 0.5) * 7
      + smooth(1080, 1560, Math.hypot(x, z)) * (25 + fbm(x / 420 + 40, z / 420, 4) * 170),
    /** the lake's hollow and level banks; rd is how far from the road */
    shape(x: number, z: number, h: number, rd: number) {
      const off = smooth(9, 22, rd), e = lakeE(x, z);
      if (e < 1.9) { h += (LAKE.y + 0.45 - h) * (1 - smooth(1.12, 1.9, e)) * 0.94 * off; h += (LAKE.y - 3.2 - h) * (1 - smooth(0.78, 1.06, e)) * off; }
      return h;
    },
    /** no trees in the lake or on its banks */
    clear: (x: number, z: number) => lakeE(x, z) < 1.3,
  };
}
export type OpenCountry = ReturnType<typeof openCountry>;

const uTint = { value: new THREE.Vector3(1, 1, 1) }, uLeaf = { value: new THREE.Vector3(1, 1, 1) }, uCover = { value: 1 };

/** A shader hook added on top of a material's own, with its own program cache key. */
function hook(mat: THREE.Material, key: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  const was = mat.onBeforeCompile.bind(mat), wasKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (s, r) => { was(s, r); f(s); };
  mat.customProgramCacheKey = () => wasKey() + key;
}

/** Ground and grass take the season's tint. */
function tint(mat: THREE.Material) {
  hook(mat, '|seasTint', s => {
    s.uniforms['uSeasTint'] = uTint;
    s.fragmentShader = 'uniform vec3 uSeasTint;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= uSeasTint;');
  });
}

/** Leaves in the season's colour, thinning to bare twigs; the twigs (redder than green) stay all year. The shadow takes
 *  the same leaves, so bare trees cast bare shadows. */
const BARE = `#include <map_fragment>
      float twig = step(diffuseColor.g, diffuseColor.r);
      float hs = fract(sin(dot(floor(vMapUv * 48.), vec2(12.9898, 78.233))) * 43758.5453);
      if (twig < 0.5 && hs > uCover) discard;`;
function leaves(tree: THREE.Mesh) {
  const mat = tree.material as THREE.MeshStandardMaterial;
  hook(mat, '|seasLeaf', s => {
    Object.assign(s.uniforms, { uLeaf, uCover });
    s.fragmentShader = 'uniform vec3 uLeaf; uniform float uCover;\n' + s.fragmentShader.replace('#include <map_fragment>', `${BARE}
      diffuseColor.rgb = mix(uLeaf * (0.12 + 0.9 * diffuseColor.g) * (0.8 + 0.4 * fract(hs * 7.31)), diffuseColor.rgb, twig);`);
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: mat.alphaTest });
  hook(depth, '|seasLeaf', s => {
    s.uniforms['uCover'] = uCover;
    s.fragmentShader = 'uniform float uCover;\n' + s.fragmentShader.replace('#include <map_fragment>', BARE);
  });
  tree.customDepthMaterial = depth;
}

/** The lake (upstream L995–1017, plain water instead of its reflection shader), and the season's hooks on the ground, grass and trees. */
export function build(scene: THREE.Scene, road: Road, open: OpenCountry, ground: THREE.Material[], trees: THREE.Mesh) {
  const { P, n: N } = road, { LAKE, lakeE } = open;
  const lp: number[] = [], li: number[] = [], ev: number[] = [], NA = 100, NB = 30, vid = (a: number, b: number) => a * (NB + 1) + b;
  for (let a = 0; a <= NA; a++) for (let b = 0; b <= NB; b++) {
    const p = P[((LAKE.ic + Math.round((a / NA - 0.5) * 2 * (LAKE.a * 1.45) / 1.5)) % N + N) % N]!, r = Math.hypot(p.x, p.z), k = (r + LAKE.sd + (b / NB - 0.5) * 2 * LAKE.b * 1.45) / r;
    lp.push(p.x * k, LAKE.y, p.z * k); ev.push(lakeE(p.x * k, p.z * k));
  }
  for (let a = 0; a < NA; a++) for (let b = 0; b < NB; b++) {
    const q = [vid(a, b), vid(a + 1, b), vid(a + 1, b + 1), vid(a, b + 1)] as const;
    if (q.every(v => ev[v]! < 1.34)) li.push(q[0], q[2], q[1], q[0], q[3], q[2]);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setIndex(li); lg.computeVertexNormals();
  if (lg.attributes['normal']!.getY(li[0]!) < 0) { (lg.index!.array as Uint16Array | Uint32Array).reverse(); lg.computeVertexNormals(); }
  const water = new THREE.Color(0.03, 0.09, 0.12), ice = new THREE.Color(0.62, 0.68, 0.74);
  const lakeMat = new THREE.MeshStandardMaterial({ color: water, roughness: 0.08, envMapIntensity: 0.85 });
  const lake = new THREE.Mesh(lg, lakeMat); lake.receiveShadow = true; scene.add(lake);
  ground.forEach(tint); leaves(trees);
  return {
    update(d: Dials) {
      uTint.value.fromArray(d.tint); uLeaf.value.fromArray(d.leaf); uCover.value = d.cover;
      lakeMat.color.lerpColors(water, ice, d.ice); lakeMat.roughness = 0.08 + 0.5 * d.ice;
    },
  };
}
