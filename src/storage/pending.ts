// The upload buffer: rides waiting for the server, in IndexedDB so they outlive a reload or a server that is down.
// Written every 30 s while riding and at Stop, never at pagehide (IndexedDB may not finish there).
import { report } from '../diag/ring';
import type { TrackPoint } from '../export/tcx';

/** A future row of `rides`, without user_id and track_path (both follow from the account at upload). */
export interface RideRow {
  id: string; course_id: string; course_version: number; started_at: string;
  duration_s: number; distance_m: number; work_kj: number; climb_m: number; avg_w: number | null;
  has_hr: boolean; has_cadence: boolean;
}
/** The ride file kept in Storage: one row a second. */
export interface Track { v: 1; rows: TrackPoint[] }
/** uid: whose ride it is (null: ridden signed out, claimed by the next sign-in). held: the server refused it for good,
 *  so it is kept but no longer sent. */
export interface Pending { id: string; row: RideRow; track: Track; uid?: string | null; held?: boolean }

const DB = 'golden-hour-ride', STORE = 'pending';
let db: Promise<IDBDatabase> | null = null;

const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });

function open(): Promise<IDBDatabase> {
  db ??= new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); r.onblocked = () => fail(new Error('IndexedDB blocked'));
  }).catch(err => { db = null; throw err; });
  return db;
}
async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return (await open()).transaction(STORE, mode).objectStore(STORE);
}
async function finish(t: IDBTransaction): Promise<void> {
  await new Promise<void>((ok, fail) => { t.oncomplete = () => ok(); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error); });
}

/** Write or replace a ride. false (and a note in diagnostics) when the browser would not keep it. */
export async function putPending(p: Pending): Promise<boolean> {
  try { const s = await store('readwrite'); s.put(p); await finish(s.transaction); return true; }
  catch (err) { report('storage', err); return false; }
}
/** All waiting rides, oldest first by start time; [] when the browser will not say. */
export async function allPending(): Promise<Pending[]> {
  try { return ((await done((await store('readonly')).getAll())) as Pending[]).sort((a, b) => a.row.started_at.localeCompare(b.row.started_at)); }
  catch (err) { report('storage', err); return []; }
}
export async function removePending(id: string): Promise<boolean> {
  try { const s = await store('readwrite'); s.delete(id); await finish(s.transaction); return true; }
  catch (err) { report('storage', err); return false; }
}
