// Rides on the server: upload from the pending buffer, the recent list, and the ghost (your best ride on a course).
import type { SupabaseClient } from './client';
import { report } from '../diag/ring';
import { allPending, removePending, type RideRow, type Track, type Pending } from '../storage/pending';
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
  if (up.error) throw up.error;
  const ins = await db.from('rides').upsert({ ...p.row, track_path: path }, { onConflict: 'id', ignoreDuplicates: true });
  if (ins.error) throw ins.error;
}

let running: Promise<FlushResult> | null = null;
/** Send every waiting ride except skip (the one still being ridden), deleting each from the buffer once it is on the
 *  server. Stops at the first failure. With nothing to send it only checks that the server answers. One run at a time. */
export function flush(db: SupabaseClient, skip?: string): Promise<FlushResult> {
  running ??= (async () => {
    const all = (await allPending()).filter(p => p.id !== skip);
    let left = all.length;
    try {
      const uid = (await db.auth.getSession()).data.session?.user.id;
      if (!uid) return { ok: false, left };
      for (const p of all) {
        await send(db, uid, p);
        if (await removePending(p.id)) left--;
        report('upload', 'sent ' + p.row.course_id);
      }
      if (!all.length) { const { error } = await db.from('rides').select('id').limit(1); if (error) throw error; }
      return { ok: true, left };
    } catch (err) { report('upload', err); return { ok: false, left }; }
  })().finally(() => { running = null; });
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
