/** Your worlds (upstream plan 26): everything a world says about itself is untrusted. These checks run on the ride's side of
 *  the sandbox, on what the world's frame posts back and on the files of a world folder, before any of it is used. */

export type Point3 = [number, number, number];
export interface Look {
  sun: Point3 | null; sunColour: string; sunStrength: number; sky: string; ground: string;
  fog: string | null; fogDensity: number; sounds: WorldSound | null;
}
export type WorldSound = 'birds' | 'pines' | 'sea' | 'winter' | 'none';
export interface Stage { at: number; name: string; note: string; water: '' | 'left' | 'right' | 'river-left' | 'river-right' }
export interface Journey { name: string; stages: Stage[] }

export const MAX_ROUTE = 20000, MAX_LENGTH = 150_000, MIN_LENGTH = 100;      // points, and metres round the loop (a 100 km journey fits)
export const MAX_FILES = 300, MAX_BYTES = 80 * 1024 * 1024;
const SOUNDS: readonly WorldSound[] = ['birds', 'pines', 'sea', 'winter', 'none'];
const WATER = ['left', 'right', 'river-left', 'river-right'] as const;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const triple = (p: unknown): p is Point3 => Array.isArray(p) && p.length === 3 && p.every(num);
const colour = <D extends string | null>(v: unknown, d: D): string | D => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const clamp = (v: unknown, lo: number, hi: number, d: number) => num(v) ? Math.max(lo, Math.min(hi, v)) : d;
/** Text from a world: control characters become spaces, and it is cut to n characters. */
export const clip = (v: unknown, n: number): string => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n);

/** Metres round a closed loop of points. */
export const loopLength = (r: readonly Point3[]): number => r.reduce((d, p, i) => { const q = r[(i + 1) % r.length]!; return d + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); }, 0);
/** A route the ride can use: 8 to 20000 points, each [x, height, z] in metres, within 30 km of the middle and 9 km of height,
 *  at least 100 m and at most 150 km round (the ride keeps a point every 1.5 m). */
export function checkRoute(r: unknown): Point3[] | null {
  const ok = Array.isArray(r) && r.length >= 8 && r.length <= MAX_ROUTE && r.every(p => triple(p)
    && Math.abs(p[0]) < 3e4 && Math.abs(p[2]) < 3e4 && Math.abs(p[1]) < 9000) ? r.map(p => [p[0], p[1], p[2]] as Point3) : null;
  // a point on top of the one before (or the last on the first) makes a zero-length step: dropped, and what is left must still be a loop
  const same = (a: Point3, b: Point3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const pts = ok?.filter((p, i) => !same(p, ok[(i + 1) % ok.length]!));
  return pts && pts.length >= 8 && loopLength(pts) >= MIN_LENGTH && loopLength(pts) <= MAX_LENGTH ? pts : null;
}

/** How a world is lit, with every value checked or clamped; null when it gives no look at all. */
export function checkLook(l: unknown): Look | null {
  if (!l || typeof l !== 'object') return null;
  const o = l as Record<string, unknown>, sun = o['sun'];
  return {
    sun: triple(sun) ? [sun[0], sun[1], sun[2]] : null,
    sunColour: colour(o['sunColour'], '#ffffff'), sunStrength: clamp(o['sunStrength'], 0, 3, 1),
    sky: colour(o['sky'], '#a9b8ee'), ground: colour(o['ground'], '#6b563a'),
    fog: colour(o['fog'], null), fogDensity: clamp(o['fogDensity'], 0, 0.05, 0),
    sounds: SOUNDS.includes(o['sounds'] as WorldSound) ? o['sounds'] as WorldSound : null,
  };
}

/** A journey (a long road ridden over several days, plan 27): at most 40 stages, each with a place along the road. Only with a route. */
export function checkJourney(j: unknown, hasRoute: boolean): Journey | null {
  if (!hasRoute || !j || typeof j !== 'object' || !Array.isArray((j as { stages?: unknown }).stages)) return null;
  const o = j as { name?: unknown; stages: unknown[] };
  return { name: clip(o.name, 60), stages: o.stages.slice(0, 40).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && num((x as { at?: unknown }).at) && (x as { at: number }).at >= 0)
    .map(x => ({ at: x['at'] as number, name: clip(x['name'], 50), note: clip(x['note'], 120), water: WATER.includes(x['water'] as typeof WATER[number]) ? x['water'] as Stage['water'] : '' })) };
}

/** The name a world gives itself, read from world.js without running it (it only ever runs in the sandbox). */
export const nameIn = (text: string): string => /export\s+const\s+name\s*=\s*(['"`])([^'"`\n]{1,40})\1/.exec(text)?.[2] ?? '';

/** world.js may import its own other files as ./name.js: each such file gets its own blob address (from blob), and every import of
 *  it is rewritten to that address before the importing file is made. read gives a file's text, or undefined when there is none.
 *  Gives back the entry's address. It also runs inside the sandbox, as source text, so it must use nothing from outside itself. */
export function linkModules(read: (f: string) => string | undefined, entry: string, blob: (text: string) => string): string {
  const urls: Record<string, string> = {};
  const js = (name: string, seen: string[]): string => {
    if (urls[name]) return urls[name];
    if (seen.includes(name)) throw new Error(name + ' imports itself in a loop');
    const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '';
    const text = (read(name) ?? '').replace(/(from\s*|import\s*\(\s*|import\s+)(['"])\.\/([\w\-./]+\.js)\2/g, (all: string, a: string, q: string, p: string) => {
      const f = (dir + p).replace(/(^|\/)\.\//g, '$1');
      return read(f) === undefined ? all : a + q + js(f, [...seen, name]) + q;
    });
    return urls[name] = blob(text);
  };
  return js(entry, []);
}

// the files a world folder may hold, and what each is served as in the frame
const SKIP = /(^|\/)(\.|node_modules\/|__MACOSX\/)/, KEEP = /\.(js|mjs|json|png|jpe?g|webp|avif|gif|svg|glb|gltf|bin|ktx2|hdr|exr|txt|csv|wav|mp3|ogg)$/i;
const TYPES: Record<string, string> = { js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  avif: 'image/avif', gif: 'image/gif', svg: 'image/svg+xml', glb: 'model/gltf-binary', gltf: 'model/gltf+json', txt: 'text/plain', csv: 'text/csv', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' };
/** Is this path inside a world folder one to keep? (No hidden files, node_modules or __MACOSX, only known kinds.) */
export const keepPath = (p: string): boolean => !SKIP.test(p) && KEEP.test(p);
export const skipDir = (p: string): boolean => SKIP.test(p + '/');
export const typeOf = (name: string): string => TYPES[name.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
/** Counts files and bytes as a folder is read, and throws once it is too big for a world. */
export function sizeGuard(): (bytes: number) => void {
  let n = 0, total = 0;
  return bytes => { n++; total += bytes; if (n > MAX_FILES || total > MAX_BYTES) throw new Error('This folder is too big for a world: keep it under 300 files and 80 MB.'); };
}
