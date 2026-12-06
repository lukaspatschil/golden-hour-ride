import { describe, expect, it } from 'vitest';
import { SOUNDS, placeSounds, biggestFlocks, falloff, panFor, parseFiles, musicFor, musicFade } from './sounds';

const straight = (s: number) => ({ p: { x: s, z: 0 }, r: { x: 0, z: 1 } });

describe('sounds', () => {
  it('places a spot by fraction, side and distance off the road', () => {
    const c = { bed: null, flocks: false, at: [{ name: 'cowbells', f: 0.5, side: -1 as const, off: 70, range: 300, gain: 0.75 }] };
    expect(placeSounds(c, 1000, straight)).toEqual([{ name: 'cowbells', x: 500, z: -70, range: 300, gain: 0.75 }]);
    expect(placeSounds(undefined, 1000, straight)).toEqual([]);
    expect(placeSounds(SOUNDS['valley'], 1000, straight)).toHaveLength(4);
  });
  it('takes the biggest flocks after the fields', () => {
    expect(biggestFlocks([[0, 0, 9], [1, 1, 0.2], [2, 2, 0.9], [3, 3, 0.5], [4, 4, 0.7]], 1)).toEqual([[2, 2], [4, 4], [3, 3]]);
  });
  it('fades with distance and pans by side', () => {
    expect(falloff(0, 100)).toBe(1);
    expect(falloff(50, 100)).toBe(0.25);
    expect(falloff(200, 100)).toBe(0);
    expect(panFor(10, 0, 1, 0)).toBe(0.85);
    expect(panFor(0, 0, 1, 0)).toBe(0);
    expect(panFor(-1, 1, 1, 0)).toBeCloseTo(-Math.SQRT1_2);
  });
  it('reads the list of files, keeping only plain names', () => {
    expect([...parseFiles(['birds', 'music-golden', 3, '../x', 'a.mp3'])]).toEqual(['birds', 'music-golden']);
    expect(parseFiles({}).size).toBe(0);
    expect(musicFor(true)).toBe('music-christmas');
    expect(musicFor(false)).toBe('music-golden');
  });
  it('keeps the music fades apart, and skips a piece too short to loop', () => {
    expect(musicFade(140)).toBe(6);
    expect(musicFade(9)).toBe(3);
    expect(musicFade(0.5)).toBe(0);
  });
});
