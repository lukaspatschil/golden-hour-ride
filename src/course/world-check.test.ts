import { describe, it, expect } from 'vitest';
import { checkRoute, loopLength, checkLook, checkJourney, clip, nameIn, linkModules, keepPath, skipDir, typeOf, sizeGuard, MAX_FILES } from './world-check';

const ring = (n: number) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * 100, 10, Math.sin(i / n * 6.283) * 100]);

describe('checkRoute', () => {
  it('takes 8 to 20000 points of [x, height, z] within reach', () => {
    expect(checkRoute(ring(8))).toHaveLength(8);
    expect(checkRoute(ring(20000))).toHaveLength(20000);
  });
  it('refuses too few, too many, far, high, NaN and odd shapes', () => {
    expect(checkRoute(ring(7))).toBeNull();
    expect(checkRoute(ring(20001))).toBeNull();
    expect(checkRoute([...ring(8), [31000, 0, 0]])).toBeNull();
    expect(checkRoute([...ring(8), [0, 9500, 0]])).toBeNull();
    expect(checkRoute([...ring(8), [0, NaN, 0]])).toBeNull();
    expect(checkRoute([...ring(8), [0, 0]])).toBeNull();
    expect(checkRoute([...ring(8), ['1', 0, 0]])).toBeNull();
    expect(checkRoute('nope')).toBeNull();
    const zigzag = Array.from({ length: 20 }, (_, i) => [i % 2 ? 29000 : -29000, 0, i * 100]);      // 20 × 58 km: within reach, far too long
    expect(checkRoute(zigzag)).toBeNull();
    expect(checkRoute(Array.from({ length: 8 }, () => [5, 5, 5]))).toBeNull();                       // all one point: no length
    expect(checkRoute(Array.from({ length: 8 }, (_, i) => [i, 0, 0]))).toBeNull();                   // under 100 m round
  });
  it('drops repeated points, the last on the first included', () => {
    const r = ring(8), out = checkRoute([r[0], ...r.flatMap(p => [p, p])])!;
    expect(out).toHaveLength(8);
    expect(checkRoute([...ring(8).slice(0, 7), ring(8)[6]])).toBeNull();                              // 7 left once the repeat goes
    expect(loopLength([[0, 0, 0], [3, 4, 0], [0, 0, 0]] as [number, number, number][])).toBe(10);
  });
  it('copies the points, dropping anything extra on them', () => {
    const r = ring(8), out = checkRoute(r)!;
    expect(out[0]).not.toBe(r[0]); expect(out[0]).toEqual(r[0]);
  });
});

describe('checkLook', () => {
  it('clamps and falls back', () => {
    const l = checkLook({ sunStrength: 9, sunColour: 'red', fogDensity: 1, sounds: 'x', sun: [1, 2, 3], fog: '#112233' })!;
    expect(l.sunStrength).toBe(3);
    expect(l.sunColour).toBe('#ffffff');
    expect(l.fogDensity).toBe(0.05);
    expect(l.sounds).toBeNull();
    expect(l.sun).toEqual([1, 2, 3]);
    expect(l.fog).toBe('#112233');
  });
  it('keeps good values and defaults the rest', () => {
    expect(checkLook({ sounds: 'sea', sky: '#AABBCC', sun: [1, 2] })).toEqual({ sun: null, sunColour: '#ffffff', sunStrength: 1, sky: '#AABBCC', ground: '#6b563a', fog: null, fogDensity: 0, sounds: 'sea' });
    expect(checkLook({ sunStrength: -2 })!.sunStrength).toBe(0);
  });
  it('is null without a look', () => { expect(checkLook(null)).toBeNull(); expect(checkLook('x')).toBeNull(); });
});

describe('checkJourney', () => {
  const stages = Array.from({ length: 41 }, (_, i) => ({ at: i * 100, name: 'Stage ' + i, note: 'n', water: 'left' }));
  it('keeps at most 40 stages', () => { expect(checkJourney({ name: 'J', stages }, true)!.stages).toHaveLength(40); });
  it('drops stages without a place, clips text, allows only known water', () => {
    const j = checkJourney({ name: 'x'.repeat(99), stages: [{ at: -1 }, null, { at: 'a' }, { at: 5, name: 'y'.repeat(80), note: 'z'.repeat(200), water: 'sea' }] }, true)!;
    expect(j.name).toHaveLength(60);
    expect(j.stages).toEqual([{ at: 5, name: 'y'.repeat(50), note: 'z'.repeat(120), water: '' }]);
  });
  it('only with a route, and only with stages', () => {
    expect(checkJourney({ stages }, false)).toBeNull();
    expect(checkJourney({ name: 'J' }, true)).toBeNull();
    expect(checkJourney(null, true)).toBeNull();
  });
});

describe('text', () => {
  it('clip removes control characters and cuts', () => {
    expect(clip('a\nb\u0000c', 10)).toBe('a b c');
    expect(clip(undefined, 5)).toBe('');
    expect(clip('abcdef', 3)).toBe('abc');
  });
  it('nameIn reads export const name without running anything', () => {
    expect(nameIn("import x from 'three';\nexport const name = 'Loch';")).toBe('Loch');
    expect(nameIn('export const name = "Two words"')).toBe('Two words');
    expect(nameIn('export let name = "Nope"; const name = "No"')).toBe('');
    expect(nameIn(`export const name = '${'x'.repeat(41)}'`)).toBe('');
  });
});

describe('linkModules', () => {
  const link = (files: Record<string, string>) => {
    const made: string[] = [];
    const url = linkModules(f => files[f], 'world.js', text => { made.push(text); return 'blob:' + made.length; });
    return { url, made };
  };
  it('rewrites static and dynamic imports of the world\'s own files, and leaves three alone', () => {
    const { url, made } = link({ 'world.js': "import * as THREE from 'three';\nimport x from './a.js';\nconst b = import('./b/c.js');\nimport './missing.js';", 'a.js': 'export default 1', 'b/c.js': "import y from './d.js'", 'b/d.js': '' });
    expect(made[made.length - 1]).toBe("import * as THREE from 'three';\nimport x from 'blob:1';\nconst b = import('blob:3');\nimport './missing.js';");
    expect(made).toContain("import y from 'blob:2'");
    expect(url).toBe('blob:4');
  });
  it('makes a file shared by two importers once', () => {
    const { made } = link({ 'world.js': "import './a.js'; import './b.js'", 'a.js': "import './c.js'", 'b.js': "import './c.js'", 'c.js': 'c' });
    expect(made.filter(t => t === 'c')).toHaveLength(1);
  });
  it('finds a loop', () => {
    expect(() => link({ 'world.js': "import './a.js'", 'a.js': "import './world.js'" })).toThrow('imports itself in a loop');
  });
  it('runs from its own source text, as it does in the sandbox', () => {
    const fn = new Function('return ' + linkModules.toString())() as typeof linkModules;
    expect(fn(f => ({ 'world.js': "import './a.js'", 'a.js': '' } as Record<string, string>)[f], 'world.js', t => t || 'A')).toBe("import 'A'");
  });
});

describe('world folders', () => {
  it('keeps known kinds and skips hidden folders and node_modules', () => {
    expect(keepPath('world.js')).toBe(true);
    expect(keepPath('textures/Road.JPG')).toBe(true);
    expect(keepPath('.git/config.js')).toBe(false);
    expect(keepPath('node_modules/x/a.js')).toBe(false);
    expect(keepPath('__MACOSX/world.js')).toBe(false);
    expect(keepPath('notes.md')).toBe(false);
    expect(skipDir('node_modules')).toBe(true);
    expect(skipDir('textures')).toBe(false);
  });
  it('types files by their ending', () => {
    expect(typeOf('a.js')).toBe('text/javascript');
    expect(typeOf('m/b.GLB')).toBe('model/gltf-binary');
    expect(typeOf('x.bin')).toBe('application/octet-stream');
  });
  it('stops a folder that is too big', () => {
    const many = sizeGuard();
    for (let i = 0; i < MAX_FILES; i++) many(1);
    expect(() => many(1)).toThrow('too big');
    const big = sizeGuard();
    expect(() => big(81 * 1024 * 1024)).toThrow('80 MB');
  });
});

// plan 27: the Highland journey's open 100 km road passes the checks as they stand (closed by its 32 km chord, ~132 km round)
it('takes the Highland journey route and stages as they are', async () => {
  // @ts-expect-error plain JS world file, run here only for its route
  const w = await import('../../public/journeys/highlands/world.js') as { route: unknown; journey: unknown };
  const r = checkRoute(w.route)!;
  expect(r.length).toBeGreaterThan(18000);
  expect(loopLength(r)).toBeGreaterThan(130_000);
  expect(checkJourney(w.journey, true)!.stages.map(s => s.water)).toEqual(['left', '', '', '', 'river-right', 'left', 'left']);
});
