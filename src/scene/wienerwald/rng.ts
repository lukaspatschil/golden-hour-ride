import type * as THREE from 'three';

/** Local deterministic PRNG so Wienerwald never shifts global rnd() used by other courses. */
export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Pure coordinate hash in [0, 1). */
export function hash2(x: number, z: number): number {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return v - Math.floor(v);
}

/** Chain an onBeforeCompile hook with an explicit program cache key (prevents Three.js r160 shader collisions). */
export function hook(mat: THREE.Material, key: string, fn: (shader: THREE.WebGLProgramParametersWithUniforms) => void) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    fn(s);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey.call(mat) : '') + '|' + key;
}
