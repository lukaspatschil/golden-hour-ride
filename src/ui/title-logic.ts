// The title screen's rules, without DOM or network.
import { courseById } from '../course/registry';

/** Any of these in the URL rides straight away, so every link from before the title screen still works. */
const RIDE_PARAMS = ['course', 'theme', 'scenery', 'hills', 'join', 'controller', 'stream', 'world', 'journey', 'challenge'];
export const shouldShowTitle = (search: string): boolean => {
  const p = new URLSearchParams(search);
  return !RIDE_PARAMS.some(k => p.has(k));
};

export interface RideLine { id: string; day: string; course: string; km: string; time: string; kmh: string }
type Row = { id: string; started_at: string; course_id: string; distance_m: number; duration_s: number };

/** One line per ride: day, where, distance, riding time, average speed. */
export function formatRides(rows: readonly Row[]): RideLine[] {
  return rows.map(r => {
    const s = Math.round(r.duration_s), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return {
      id: r.id,
      day: new Date(r.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      course: courseById(r.course_id).region,
      km: (r.distance_m / 1000).toFixed(1) + ' km',
      time: h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`,
      kmh: s ? (r.distance_m / s * 3.6).toFixed(1) + ' km/h' : '–',
    };
  });
}

/** "Ride again" goes to the course of the newest ride, or null with none. */
export const lastCourse = (rows: readonly Pick<Row, 'course_id'>[]): string | null => rows[0]?.course_id ?? null;
