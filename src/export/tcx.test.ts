import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { rideToTcx, type TrackPoint } from './tcx';
import { bngToLatLon } from '../course/route';

// the ride the fixtures were taken from: index.html's own export before M4, for these five points
const track: TrackPoint[] = Array.from({ length: 5 }, (_, i) => [1700000000000 + i * 1000, i * 3, 100 + i, -i * 2, i * 7.25, 7.1, 201.4, i]);
const ride = { track, time: 5, dist: 36.25 };
const fixture = (name: string) => readFileSync(new URL(`./tcx-${name}.fixture.xml`, import.meta.url), 'utf8');
const leckhampton = { name: 'Leckhampton Hill', latLonAt: (s: number) => bngToLatLon(395640 + s * 3, 218870 + s * 2) };   // the same places as before M6a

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
  it('escapes a name it did not write (your own worlds name themselves)', () => {
    expect(rideToTcx(ride, { name: 'Rock & <Roll>' })).toContain('<Notes>Golden Hour Ride, Rock &amp; &lt;Roll&gt;</Notes>');
  });
  it('counts a segment\'s distances from its first point, like its lap', () => {
    const seg: TrackPoint[] = [[0, 0, 0, 0, 5000, 5, 150, 0], [1000, 0, 0, 0, 5005, 5, 150, 5]];
    const xml = rideToTcx({ track: seg, time: 1, dist: 5 }, { name: 'x' });
    expect(xml.match(/<DistanceMeters>[\d.]+</g)).toEqual(['<DistanceMeters>5.0<', '<DistanceMeters>0.0<', '<DistanceMeters>5.0<']);
    expect(xml).toContain('<Calories>0</Calories>');
  });
  it('writes heart rate and cadence only where they were measured', () => {
    const rows: TrackPoint[] = [[0, 0, 0, 0, 0, 5, 150, 0, 141.6, 88.2], [1000, 0, 0, 0, 5, 5, 150, 5, null, null]];
    const xml = rideToTcx({ track: rows, time: 1, dist: 5 }, { name: 'the valley' });
    expect(xml).toContain('<DistanceMeters>0.0</DistanceMeters><HeartRateBpm><Value>142</Value></HeartRateBpm><Cadence>88</Cadence><Extensions>');
    expect(xml.match(/<HeartRateBpm>/g)).toHaveLength(1);
    expect(xml.match(/<Cadence>/g)).toHaveLength(1);
  });
  it('leaves out heart rate outside 1–255 and cadence outside 0–254', () => {
    const row = (hr: number, cad: number): TrackPoint => [0, 0, 0, 0, 0, 5, 150, 0, hr, cad];
    const xml = rideToTcx({ track: [row(0, -1), row(256, 255), row(1, 0), row(255, 254)], time: 3, dist: 0 }, { name: 'x' });
    expect(xml.match(/<HeartRateBpm><Value>(\d+)/g)).toEqual(['<HeartRateBpm><Value>1', '<HeartRateBpm><Value>255']);
    expect(xml.match(/<Cadence>\d+/g)).toEqual(['<Cadence>0', '<Cadence>254']);
  });
  it('has no position for a row without s', () => {
    expect(rideToTcx({ track: [[0, 0, 0, 0, 0, 5, 150]], time: 0, dist: 0 }, leckhampton)).not.toContain('<Position>');
  });
});
