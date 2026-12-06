// Rides on the server: upload from the pending buffer, the recent list, and the ghost (your best ride on a course).
import type { SupabaseClient } from './client';
import { report } from '../diag/ring';
import { allPending, removePending, putPending, type RideRow, type Track, type Pending } from '../storage/pending';
import { pickBest, ghostFrom, GHOST_MIN, GHOST_MAX, type GhostRide } from '../core/ghost-rules';

/** A row of `rides` as the server sends it. */
export interface RideRecord extends RideRow { track_path: string; avg_mps: number | null; strava_activity_id: number | null }
/** ok: the server answered; left: rides still waiting (not counting the one skipped). */
export interface FlushResult { ok: boolean; left: number }

// bytes, not a Blob: storage-js would send a Blob as a multipart form
const gzip = (t: Track): Promise<ArrayBuffer> => new Response(new Blob([JSON.stringify(t)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
const gunzip = async (b: Blob): Promise<Track> => JSON.parse(await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text()) as Track;

/** Track first (overwriting), then the row (a second send of the same id is ignored): either step can be repeated. */
async function send(db: SupabaseClient, uid: string, p: Pending): Promise<void> {
  const path = `${uid}/${p.id}.json.gz`;
  const up = await db.storage.from('tracks').upload(path, await gzip(p.track), { upsert: true, contentType: 'application/gzip' });
  if (up.error) throw Object.assign(up.error, { status: (up.error as { status?: number }).status });
  const ins = await db.from('rides').upsert({ ...p.row, track_path: path }, { onConflict: 'id', ignoreDuplicates: true });
  if (ins.error) throw Object.assign(ins.error, { status: ins.status });
  // a duplicate id is ignored silently even when the row is someone else's: only delete our copy once the row reads as ours
  const mine = await db.from('rides').select('id').eq('id', p.id);
  if (mine.error) throw mine.error;
  if (!mine.data?.length) throw Object.assign(new Error('ride id taken'), { status: 409 });
}

/** A refusal that will not change on a retry (not: signed out, rate limit, timeout, server error). */
const final = (err: unknown) => { const s = (err as { status?: number }).status ?? 0; return s >= 400 && s < 500 && ![401, 408, 429].includes(s); };

// Web Locks keep two tabs apart: one flush at a time, and a tab holds a lock per ride it is still riding.
const RIDE_LOCK = 'golden-hour-ride-ride-';
const locks = (): LockManager | undefined => typeof navigator !== 'undefined' ? navigator.locks : undefined;
const released = new Map<string, () => void>();
/** This tab is riding id: other tabs leave it alone. */
export function holdRide(id: string): void {
  const l = locks();
  if (!l || released.has(id)) return;
  l.request(RIDE_LOCK + id, () => new Promise<void>(done => released.set(id, done))).catch(err => report('upload', err));
}
export function releaseRide(id: string): void { released.get(id)?.(); released.delete(id); }
async function ridden(): Promise<Set<string>> {
  const l = locks();
  if (!l) return new Set();
  const q = await l.query();
  return new Set((q.held ?? []).map(h => h.name ?? '').filter(n => n.startsWith(RIDE_LOCK)).map(n => n.slice(RIDE_LOCK.length)));
}

let running: Promise<FlushResult> | null = null;
/** Send every waiting ride except skip (the one still being ridden), deleting each from the buffer once it is on the
 *  server. Stops at the first failure. With nothing to send it only checks that the server answers. One run at a time. */
export function flush(db: SupabaseClient, skip?: string): Promise<FlushResult> {
  const run = async (): Promise<FlushResult> => {
    let uid: string | undefined;
    try { uid = (await db.auth.getSession()).data.session?.user.id; } catch (err) { report('upload', err); }
    const busy = await ridden();
    // only this rider's rides, and those ridden signed out (claimed now); never one still being ridden here or in a tab
    const all = (await allPending()).filter(p => !p.held && p.id !== skip && !busy.has(p.id) && (!p.uid || p.uid === uid));
    let left = all.length;
    if (!uid) return { ok: false, left };
    try {
      for (const p of all) {
        try { await send(db, uid, p); }
        catch (err) {
          if (!final(err)) throw err;
          report('upload', err);                     // refused for good: keep it aside and go on with the rest
          await putPending({ ...p, held: true }); left--; continue;
        }
        if (await removePending(p.id)) left--;
        report('upload', 'sent ' + p.row.course_id);
      }
      if (!all.length) { const { error } = await db.from('rides').select('id').limit(1); if (error) throw error; }
      return { ok: true, left };
    } catch (err) { report('upload', err); return { ok: false, left }; }
  };
  const l = locks();
  running ??= (l ? l.request('golden-hour-ride-flush', run) : run()).finally(() => { running = null; });
  return running;
}

/** The last n rides, newest first. Throws when the server cannot be asked. */
export async function recent(db: SupabaseClient, n = 10): Promise<RideRecord[]> {
  const { data, error } = await db.from('rides').select('*').order('started_at', { ascending: false }).limit(n);
  if (error) throw error;
  return data as RideRecord[];
}

export async function loadTrack(db: SupabaseClient, row: Pick<RideRecord, 'track_path'>): Promise<Track> {
  const { data, error } = await db.storage.from('tracks').download(row.track_path);
  if (error) throw error;
  return gunzip(data);
}

/** The ghost for a course: the best ride on the server or still in the buffer. A ride without a usable track (old log
 *  entries carried over) is passed over for the next best. null when there is none, or the server cannot be asked. */
export async function bestGhost(db: SupabaseClient, courseId: string): Promise<GhostRide | null> {
  type Cand = { duration_s: number; distance_m: number; track: () => Promise<Track> };
  const { data, error } = await db.from('rides').select('*').eq('course_id', courseId).gte('duration_s', GHOST_MIN).lte('duration_s', GHOST_MAX);
  if (error) report('upload', error);
  let cands: Cand[] = [
    ...((data ?? []) as RideRecord[]).map(r => ({ ...r, track: () => loadTrack(db, r) })),
    ...(await allPending()).filter(p => p.row.course_id === courseId).map(p => ({ ...p.row, track: async () => p.track })),
  ];
  for (;;) {                                    // shortcut: one download per track-less ride faster than the ghost; fine for old logs
    const b = pickBest(cands);
    if (!b) return null;
    try { const g = ghostFrom(await b.track()); if (g) return g; } catch (err) { report('upload', err); }
    cands = cands.filter(c => c !== b);
  }
}
