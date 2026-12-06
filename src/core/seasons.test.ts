import { describe, it, expect } from 'vitest';
import { startYear, startKey, yearAt, weatherFor, dials, seasonGains } from './seasons';

describe('seasons', () => {
  it('starts in autumn unless asked, by name or number', () => {
    expect(startYear(null)).toBeCloseTo(2.5501, 6);
    expect(startYear('winter')).toBeCloseTo(3.6001, 6);
    expect(startYear('2')).toBeCloseTo(2.0001, 6);
    expect(startYear('junk')).toBeCloseTo(0.0001, 6);
    expect(startYear('constructor')).toBeCloseTo(0.0001, 6);
    expect(startYear('-1')).toBeCloseTo(3.0001, 6);
    expect(startKey(startYear(null))).toBe('autumn');
    expect(startKey(4.2)).toBe('spring');
  });
  it('moves on one season a lap, round the year', () => {
    expect(yearAt(2.5, 5000, 5000)).toBeCloseTo(3.5);
    expect(yearAt(3.6, 8000, 5000)).toBeCloseTo(1.2);
    expect(yearAt(1, 0, 5000)).toBe(1);
  });
  it('brings the weather of the year', () => {
    expect([0.58, 0.6, 0.72].map(weatherFor)).toEqual(['spring', 'shower', 'spring']);
    expect([0.99, 1.0, 2.0, 2.1, 2.22].map(weatherFor)).toEqual(['spring', 'summer', 'autumn', 'automist', 'autumn']);
    expect([3.02, 3.03, 3.29, 3.3, 3.89, 3.9].map(weatherFor)).toEqual(['autumn', 'firstsnow', 'firstsnow', 'winter', 'winter', 'spring']);
  });
  it('leafs, turns and goes bare; the lake freezes in winter', () => {
    expect(dials(0).cover).toBe(0);
    expect(dials(1.5).cover).toBe(1);
    expect(dials(3.2).cover).toBe(0);
    expect(dials(0.2).leaf).toEqual([1, 0.86, 0.9]);                // blossom
    expect(dials(1.8).leaf[1]).toBeGreaterThan(dials(1.8).leaf[0]); // green
    expect(dials(2.6).leaf[0]).toBeGreaterThan(dials(2.6).leaf[1]); // turned
    expect(dials(3.5).ice).toBe(1);
    expect(dials(2).ice).toBe(0);
    expect(dials(1.5).tint).toEqual([0.92, 1.02, 0.85]);
    expect(dials(3.99).tint[0]).toBeCloseTo(0.95, 1);
  });
  it('plays each season in its lap and crosses at the turn', () => {
    const g = seasonGains(2.5, 0);
    expect(g).toEqual([0, 0, 0.4, 0]);
    expect(seasonGains(3, 0).filter(v => v > 0)).toHaveLength(2);
    expect(seasonGains(2.5, 1)[2]).toBeCloseTo(0.12);
    expect(seasonGains(0.5, 0)[0]).toBe(0.5);
  });
});
