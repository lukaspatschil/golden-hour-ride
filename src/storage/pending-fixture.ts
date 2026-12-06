// A 400 s ride of 2.8 km, for the buffer and upload tests.
import type { Pending } from './pending';

export const pendingRide = (id: string, started = '2026-12-01T17:00:00.000Z'): Pending => ({
  id,
  row: { id, course_id: 'valley', course_version: 1, started_at: started, duration_s: 400, distance_m: 2800, work_kj: 80, climb_m: 12, avg_w: 200, has_hr: false, has_cadence: false },
  track: { v: 1, rows: Array.from({ length: 400 }, (_, i) => [Date.parse(started) + i * 1000, 0, 0, 0, i * 7, 7, 200, i * 7, null, null]) },
});
