import { describe, expect, it } from 'vitest';
import { townHouses } from './placement';

const h = (x: number, z: number, w: number, d: number, ang = 0) => ({ b: [x, z, w, d, ang], fit: { x, z } });

describe('townHouses', () => {
  it('paves big houses and small ones within 40 m of a big one; a lone chapel stays unpaved', () => {
    const big = h(0, 0, 10, 10), near = h(44, 0, 4, 4), far = h(46, 0, 4, 4), chapel = h(500, 0, 2.8, 2.3);
    const [paved, lone] = townHouses([big, near, far, chapel]);
    expect(paved).toEqual([big, near]);
    expect(lone).toEqual([far, chapel]);
  });
  it('measures from the big house turned rectangle', () => {
    const long = h(0, 0, 60, 8, Math.PI / 2), end = h(0, 65, 3, 3);      // turned: its 60 m runs along z
    expect(townHouses([long, end])[0]).toContain(end);
  });
});
