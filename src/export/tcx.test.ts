import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { rideToTcx, type TrackPoint } from './tcx';
import { bngToLatLon } from '../course/route';

// the ride the fixtures were taken from: index.html's own export before M4, for these five points
const track: TrackPoint[] = Array.from({ length: 5 }, (_, i) => [1700000000000 + i * 1000, i * 3, 100 + i, -i * 2, i * 7.25, 7.1, 201.4]);
const ride = { track, time: 5, dist: 36.25 };
const fixture = (name: string) => readFileSync(new URL(`./tcx-${name}.fixture.xml`, import.meta.url), 'utf8');
const leckhampton = { name: 'Leckhampton Hill', latLon: (x: number, z: number) => bngToLatLon(395640 + x, 218870 - z) };

describe('rideToTcx', () => {
  it('writes the valley exactly as before, without positions', () => {
    const xml = rideToTcx(ride, { name: 'the valley' });
    expect(xml).toBe(fixture('valley'));
    expect(xml).not.toContain('<Position>');
  });
  it('writes Leckhampton exactly as before, with positions', () => {
    const xml = rideToTcx(ride, leckhampton);
    expect(xml).toBe(fixture('leckhampton'));
    expect(xml.match(/<Position>/g)).toHaveLength(5);
  });
  it('has the elements a TCX reader needs', () => {
    const xml = rideToTcx(ride, { name: 'the valley' });
    for (const tag of ['<TrainingCenterDatabase', '<Activity Sport="Biking">', '<Id>2023-11-14T22:13:20Z</Id>', '<Lap StartTime=', '<TotalTimeSeconds>5<', '<Track>', '<Notes>Golden Hour Ride, the valley</Notes>'])
      expect(xml).toContain(tag);
    expect(xml.match(/<Trackpoint>/g)).toHaveLength(5);
  });
  it('writes heart rate and cadence only where they were measured', () => {
    const rows: TrackPoint[] = [[0, 0, 0, 0, 0, 5, 150, 0, 141.6, 88.2], [1000, 0, 0, 0, 5, 5, 150, 5, null, null]];
    const xml = rideToTcx({ track: rows, time: 1, dist: 5 }, { name: 'the valley' });
    expect(xml).toContain('<DistanceMeters>0.0</DistanceMeters><HeartRateBpm><Value>142</Value></HeartRateBpm><Cadence>88</Cadence><Extensions>');
    expect(xml.match(/<HeartRateBpm>/g)).toHaveLength(1);
    expect(xml.match(/<Cadence>/g)).toHaveLength(1);
  });
});
