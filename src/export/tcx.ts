/** One point a second of the ride: time (ms since 1970), position x, y, z in local metres, distance (m), speed (m/s),
 *  power (W). From M6a also the place on the loop, heart rate and cadence. */
export type TrackPoint = [t: number, x: number, y: number, z: number, d: number, v: number, w: number, s?: number, hr?: number | null, cad?: number | null];

export interface TcxCourse {
  /** the course's name in the file's notes, as in "Golden Hour Ride, Leckhampton Hill" */
  name: string;
  /** latitude and longitude of a place on the loop (m); absent for an invented course, whose rides then have no positions */
  latLonAt?: ((s: number) => [number, number]) | undefined;
}

/** A segment (after "Keep riding") counts its points' distance from its own first point, as the lap does.
 *  The ride as a file Strava and others can read (TCX): a point a second with time, distance, height, speed and power,
 *  the true position where the course has one, and heart rate and cadence where they were measured. */
export function rideToTcx(ride: { track: readonly TrackPoint[]; time: number; dist: number }, course: TcxCourse): string {
  const iso = (t: number) => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z'), pts = ride.track, t0 = pts[0]![0], d0 = pts[0]![4];
  const body = pts.map(([t, , y, , d, v, w, s, hr, cad]) => {
    let pos = '';
    if (course.latLonAt && s != null) { const [la, lo] = course.latLonAt(s); pos = `<Position><LatitudeDegrees>${la.toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${lo.toFixed(6)}</LongitudeDegrees></Position>`; }
    const bpm = hr == null ? 0 : Math.round(hr), rpm = cad == null ? -1 : Math.round(cad);   // outside what TCX allows: left out
    const heart = bpm >= 1 && bpm <= 255 ? `<HeartRateBpm><Value>${bpm}</Value></HeartRateBpm>` : '', turn = rpm >= 0 && rpm <= 254 ? `<Cadence>${rpm}</Cadence>` : '';
    return `<Trackpoint><Time>${iso(t)}</Time>${pos}<AltitudeMeters>${y.toFixed(1)}</AltitudeMeters><DistanceMeters>${(d - d0).toFixed(1)}</DistanceMeters>${heart}${turn}`
      + `<Extensions><ns3:TPX><ns3:Speed>${v.toFixed(2)}</ns3:Speed><ns3:Watts>${Math.round(w)}</ns3:Watts></ns3:TPX></Extensions></Trackpoint>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2">
<Activities><Activity Sport="Biking"><Id>${iso(t0)}</Id>
<Lap StartTime="${iso(t0)}"><TotalTimeSeconds>${Math.round(ride.time)}</TotalTimeSeconds><DistanceMeters>${ride.dist.toFixed(1)}</DistanceMeters><Calories>0</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod>
<Track>
${body}
</Track></Lap><Notes>Golden Hour Ride, ${course.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</Notes></Activity></Activities>
</TrainingCenterDatabase>`;
}
