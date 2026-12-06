import { describe, it, expect } from 'vitest';
import { startYear, startKey, newYear, stepYear, resetYear, movedYear, weatherFor, dials, seasonGains } from './seasons';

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
  it('moves on one season a lap at the lap line, round the year', () => {
    const r = newYear(2.5), L = 1000;
    expect(stepYear(r, 100, 100, L)).toBeCloseTo(2.5);                 // at the line
    expect(stepYear(r, 600, 100, L)).toBeCloseTo(3.0);
    expect(stepYear(r, 1050, 100, L)).toBeCloseTo(3.45);
    expect(stepYear(r, 120, 100, L)).toBeCloseTo(3.52);             // over the line: a lap more
    expect(stepYear(r, 900, 100, L)).toBeCloseTo(3.3);              // skipped back over it: a lap less
    resetYear(r);
    expect(stepYear(r, 100, 100, L)).toBeCloseTo(2.5);                 // Restart: the year begins again
    for (let s = 200; s <= 1700; s += 100) stepYear(r, s % L, 100, L);
    expect(stepYear(r, 800, 100, L)).toBeCloseTo(0.2);              // round the year
  });
  it('a join correction keeps the year, however far it jumps', () => {
    const r = newYear(1);
    stepYear(r, 100, 0, 1000); stepYear(r, 150, 0, 1000);
    movedYear(r);
    expect(stepYear(r, 900, 0, 1000)).toBeCloseTo(1.05);
    expect(stepYear(r, 950, 0, 1000)).toBeCloseTo(1.1);
    expect(stepYear(r, 10, 0, 1000)).toBeCloseTo(1.16);                // and the line still counts after it
  });
  it('a ride joined mid-lap begins in its own season', () => {
    const r = newYear(1.5);
    expect(stepYear(r, 700, 0, 1000)).toBeCloseTo(1.5);
    expect(stepYear(r, 100, 0, 1000)).toBeCloseTo(1.9);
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
