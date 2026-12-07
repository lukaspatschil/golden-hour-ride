import * as THREE from 'three';

/** Seeded random numbers. Every scene module draws from this one sequence in a fixed order, so the world comes out
 *  the same on every load: build the modules in the order main.ts calls them. */
let seed = 7;
export const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, y: number, o = 5): number { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
export function ridged(x: number, y: number, o = 4): number {       // sharp crests and gullies, for mountains
  let s = 0, a = 0.5, f = 1, prev = 1;
  for (let i = 0; i < o; i++) { let n = 1 - Math.abs(2 * vnoise(x * f, y * f) - 1); n *= n; s += n * a * prev; prev = n; f *= 2.1; a *= 0.5; }
  return s;
}
export const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const canvas2d = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!];
};
/** Metres to pixels at 1 m, for points that keep their size in the world. */
export const pxPerMetre = (): number => innerHeight * Math.min(devicePixelRatio, 2) / (2 * Math.tan(0.6));

/** Uniforms several materials share, moved once per frame. */
export const U = {
  time: { value: 0 }, cloud: { value: 1 }, mote: { value: 1 }, meadow: { value: new THREE.Vector2() }, sunAmt: { value: 1 },
  lid: { value: 0 }, cloudLit: { value: new THREE.Vector3() }, cloudDark: { value: new THREE.Vector3() }, cloudHaze: { value: new THREE.Vector3() },
  rain: { value: 0 }, px: { value: pxPerMetre() },
};

/* ---------- photo-scanned surfaces (Poly Haven, CC0) ---------- */
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing texture')); i.src = src; });
const TEX = ['asphalt_02_diff_2k', 'asphalt_02_nor_gl_2k', 'leafy_grass_diff_2k', 'leafy_grass_nor_gl_1k', 'rock_face_03_diff_1k', 'gravel_ground_01_diff_1k'] as const;
export type Images = Record<'asphalt' | 'asphaltN' | 'grass' | 'grassN' | 'rock' | 'gravel', HTMLImageElement>;
export async function loadImages(): Promise<Images> {
  const [asphalt, asphaltN, grass, grassN, rock, gravel] = await Promise.all(TEX.map(n => loadImg(`textures/${n}.jpg`)));
  return { asphalt: asphalt!, asphaltN: asphaltN!, grass: grass!, grassN: grassN!, rock: rock!, gravel: gravel! };
}
/** The renderer's best anisotropy, set once it exists. */
export const GL = { maxAniso: 1 };
export const imgTex = (img: HTMLImageElement, srgb?: boolean): THREE.Texture => {
  const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = GL.maxAniso; t.needsUpdate = true; return t;
};

/** A shader hook added on top of a material's own, with its own program cache key. */
export function hook(mat: THREE.Material, key: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  const was = mat.onBeforeCompile.bind(mat), k0 = mat.customProgramCacheKey();      // the key of the material's own patch, taken before it is wrapped
  mat.onBeforeCompile = (s, r) => { was(s, r); f(s); };
  mat.customProgramCacheKey = () => k0 + key;
}
