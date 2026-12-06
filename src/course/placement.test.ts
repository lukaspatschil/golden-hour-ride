import { describe, expect, it } from 'vitest';
import { houseSpan, onRoad, pitched, roofHSL, storeysHeight, treesPer, wallHSL } from './placement';

describe('placement', () => {
  it('keeps OSM heights and gives untagged houses one or two storeys', () => {
    expect(storeysHeight(12, 0)).toBe(12);
    expect(storeysHeight(5.6, 0.1)).toBe(3.2);
    expect(storeysHeight(5.6, 0.9)).toBe(6);
  });
  it('spans the walls over a gentle slope and skips a house on a cliff', () => {
    expect(houseSpan(100, 102, 6)).toEqual({ base: 99.6, top: 108 });
    expect(houseSpan(100, 107, 6)).toBeNull();
  });
  it('keeps houses off the road', () => {
    expect(onRoad(null, 10, 10)).toBe(false);
    expect(onRoad(8, 10, 10)).toBe(true);
    expect(onRoad(30, 10, 10)).toBe(false);
  });
  it('pitches houses, not sheds or halls', () => {
    expect(pitched(15, 11, 6)).toBe(true);
    expect(pitched(15, 11, 2.6)).toBe(false);
    expect(pitched(80, 30, 8)).toBe(false);
  });
  it('scales trees with the loop, never below Leckhampton', () => {
    expect(treesPer(11876)).toBe(1);
    expect(treesPer(30000)).toBe(2.5);
  });
  it('picks colours from the palettes', () => {
    expect(wallHSL(0)).toHaveLength(3);
    expect(roofHSL(0.999)).toHaveLength(3);
  });
});
