import { KEYS, ghostKey } from './keys';
import { read, readJson, write, remove, keysFrom } from './local';
import { loadLog } from './log';
import { loadGhost } from './ghost';
import { putPending, type Pending } from './pending';
import { courseById } from '../course/registry';
import type { TrackPoint } from '../export/tcx';
import type { Remembered } from '../devices/connection';

/** How much of the road's gradient the trainer feels, 0 to 1: kept in this browser, ?hills= overrides it for one visit. */
export function loadHills(query: string | null): number {
  let n = 50;
  const k = read(KEYS.hills);
  if (k !== null && isFinite(+k)) n = +k;
  if (query !== null && query !== '' && isFinite(+query)) n = +query;
  return Math.max(0, Math.min(100, n)) / 100;
}
export const saveHills = (pct: number): boolean => write(KEYS.hills, String(pct));

/** The last trainer used. */
export function loadTrainer(): Remembered | null {
  const v = readJson(KEYS.trainer) as Remembered | null;
  return v || null;
}
export const saveTrainer = (v: Remembered): boolean => write(KEYS.trainer, JSON.stringify(v));

/** The last heart-rate strap. */
export const loadHr = (): Remembered | null => (readJson(KEYS.hr) as Remembered | null) || null;
export const saveHr = (v: Remembered): boolean => write(KEYS.hr, JSON.stringify(v));

/** The streaming view, kept in this browser. */
export function loadStream(): { on: boolean; name: string } {
  const v = readJson(KEYS.stream) as { on?: unknown; name?: unknown } | null;
  return { on: v?.on === true, name: typeof v?.name === 'string' ? v.name.slice(0, 24) : '' };
}
export const saveStream = (v: { on: boolean; name: string }): boolean => write(KEYS.stream, JSON.stringify(v));

/** World sounds and music: on or off, and each one's volume 0–1. A field of the wrong type keeps its default. */
export interface SoundPrefs { world: boolean; music: boolean; wv: number; mv: number }
export function loadSound(): SoundPrefs {
  const v: SoundPrefs = { world: true, music: false, wv: 0.6, mv: 0.5 }, k = readJson(KEYS.sound) as Record<string, unknown> | null;
  if (k) for (const f of ['world', 'music', 'wv', 'mv'] as const) if (typeof k[f] === typeof v[f]) (v as unknown as Record<string, unknown>)[f] = k[f];
  v.wv = Math.max(0, Math.min(1, v.wv)) || 0; v.mv = Math.max(0, Math.min(1, v.mv)) || 0;
  return v;
}
export const saveSound = (v: SoundPrefs): boolean => write(KEYS.sound, JSON.stringify(v));

/** True once per browser, the first time someone opens the ride. */
export function firstVisit(): boolean {
  return !read(KEYS.welcomed) && write(KEYS.welcomed, '1');
}

/** A UUID made from text, so moving the same old ride twice gives the same id (the server ignores the second). */
async function uuidOf(text: string): Promise<string> {
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** After signing in: the ride log and ghosts this browser kept before M7 go into the upload buffer as rides (a ghost
 *  becomes its ride's track; a log entry without one gets an empty track), and only once all are safely there are the old
 *  keys deleted. Hills, trainer, strap and welcome stay. false when something could not be moved (the keys then stay). */
export async function migrateLegacy(uid: string, current?: string): Promise<boolean> {
  // current: the log entry of the ride going on now, which the buffer will carry whole
  const ghostKeys = keysFrom(ghostKey('')), log = loadLog().filter(r => r.t !== current);
  if (!ghostKeys.length && read(KEYS.log) === null) return true;
  const ghosts = ghostKeys.flatMap(k => { const c = k.slice(ghostKey('').length), g = loadGhost(c); return g ? [{ c, g }] : []; });
  const rides = log.map(r => ({ c: r.c, t: r.t, m: r.m, s: r.s, rows: [] as TrackPoint[] }));
  for (const { c, g } of ghosts) {
    const t0 = Date.parse(g.t) || 0, rows = g.d.map((d, i): TrackPoint => [t0 + i * 1000, 0, 0, 0, d, (g.d[i + 1] ?? d) - d, 0]);
    const same = rides.find(r => r.c === c && Math.abs(Date.parse(r.t) - t0) < 60_000);   // log and ghost stamp the same ride a moment apart
    const m = g.d[g.d.length - 1]! - g.d[0]!, s = g.d.length - 1;
    if (same) { same.rows = rows; same.m = Math.max(same.m, m); same.s = Math.max(same.s, s); }
    else rides.push({ c, t: g.t, m, s, rows });
  }
  const entries: Pending[] = await Promise.all(rides.map(async r => {
    const id = await uuidOf(r.c + ' ' + r.t);
    return { id, uid, track: { v: 1, rows: r.rows }, row: { id, course_id: r.c, course_version: courseById(r.c).version, started_at: new Date(Date.parse(r.t) || 0).toISOString(),
      duration_s: Math.round(r.s), distance_m: r.m, work_kj: 0, climb_m: 0, avg_w: null, has_hr: false, has_cadence: false } };
  }));
  for (const e of entries) if (!await putPending(e)) return false;
  remove(KEYS.log);
  for (const k of ghostKeys) remove(k);
  return true;
}
