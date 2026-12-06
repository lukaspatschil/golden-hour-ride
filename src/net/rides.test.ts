import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { flush, recent, bestGhost, loadTrack, type RideRecord as Rec } from './rides';
type RideRecord = Rec & { user_id?: string | null };
import { putPending, allPending, removePending } from '../storage/pending';
import { pendingRide } from '../storage/pending-fixture';
import { clear } from '../diag/ring';
import type { SupabaseClient } from './client';

/** A server in memory: a track store and a rides table. fail: what the next calls should fail on. */
function fakeServer() {
  const s = { status: 503, tracks: new Map<string, ArrayBuffer>(), rides: [] as RideRecord[], uploads: 0, fail: '' as '' | 'net' | 'row', user: 'u1' as string | null };
  const err = (what: string) => ({ data: null, error: Object.assign(new Error(what), { status: s.status }), status: s.status });
  const query = (filter: (r: RideRecord) => boolean = () => true) => {
    const q = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: keyof RideRecord, v: unknown) => query(r => filter(r) && r[k] === v),
      gte: (k: keyof RideRecord, v: number) => query(r => filter(r) && (r[k] as number) >= v),
      lte: (k: keyof RideRecord, v: number) => query(r => filter(r) && (r[k] as number) <= v),
      then: (ok: (x: unknown) => void) => ok(s.fail === 'net' ? err('503') : { data: s.rides.filter(r => r.user_id === s.user && filter(r)), error: null }),
    };
    return q;
  };
  const db = {
    auth: { getSession: async () => ({ data: { session: s.user ? { user: { id: s.user } } : null } }) },
    storage: { from: () => ({
      upload: async (path: string, b: ArrayBuffer) => { if (s.fail === 'net') return err('503'); s.uploads++; s.tracks.set(path, b); return { data: {}, error: null }; },
      download: async (path: string) => s.tracks.has(path) ? { data: new Blob([s.tracks.get(path)!]), error: null } : err('404'),
    }) },
    from: () => ({
      ...query(),
      upsert: async (row: RideRecord) => {
        if (s.fail) return err('503');
        if (!s.rides.some(r => r.id === row.id)) s.rides.push({ ...row, user_id: s.user, avg_mps: row.distance_m / row.duration_s, strava_activity_id: null });
        return { data: null, error: null };
      },
    }),
  };
  return { s, db: db as unknown as SupabaseClient };
}

beforeEach(async () => { clear(); for (const p of await allPending()) await removePending(p.id); });

describe('flush', () => {
  it('sends track then row, empties the buffer, and skips the ride still going', async () => {
    const { s, db } = fakeServer();
    await putPending(pendingRide('a')); await putPending(pendingRide('live'));
    expect(await flush(db, 'live')).toEqual({ ok: true, left: 0 });
    expect(s.rides.map(r => r.id)).toEqual(['a']);
    expect(s.rides[0]!.track_path).toBe('u1/a.json.gz');
    expect((await loadTrack(db, s.rides[0]!)).rows).toHaveLength(400);
    expect((await allPending()).map(p => p.id)).toEqual(['live']);
    expect(await recent(db)).toHaveLength(1);
  });
  it('keeps everything on a network error, and says the server is down', async () => {
    const { s, db } = fakeServer();
    await putPending(pendingRide('a'));
    s.fail = 'net';
    expect(await flush(db)).toEqual({ ok: false, left: 1 });
    expect(await allPending()).toHaveLength(1);
    await expect(recent(db)).rejects.toThrow('503');
    s.fail = '';
    expect(await flush(db)).toEqual({ ok: true, left: 0 });
  });
  it('sends once when asked twice at the same time, and again without harm', async () => {
    const { s, db } = fakeServer();
    await putPending(pendingRide('a'));
    const [x, y] = await Promise.all([flush(db), flush(db)]);
    expect(x).toBe(y);
    expect(s.uploads).toBe(1);
    await putPending(pendingRide('a'));            // the same ride again (say, a tab that wrote it late)
    await flush(db);
    expect(s.rides).toHaveLength(1);
  });
  it('after the track but not the row, the next flush finishes it', async () => {
    const { s, db } = fakeServer();
    await putPending(pendingRide('a'));
    s.fail = 'row';
    expect(await flush(db)).toEqual({ ok: false, left: 1 });
    expect(s.tracks.size).toBe(1);
    s.fail = '';
    expect(await flush(db)).toEqual({ ok: true, left: 0 });
    expect(s.tracks.size).toBe(1); expect(s.rides).toHaveLength(1);
  });
  it('does nothing signed out', async () => {
    const { s, db } = fakeServer();
    s.user = null; await putPending(pendingRide('a'));
    expect(await flush(db)).toEqual({ ok: false, left: 1 });
  });
  it('checks the server when there is nothing to send', async () => {
    const { s, db } = fakeServer();
    expect(await flush(db)).toEqual({ ok: true, left: 0 });
    s.fail = 'net';
    expect(await flush(db)).toEqual({ ok: false, left: 0 });
  });
});

describe('owners and refusals', () => {
  it('sends only the rider\'s rides and unowned ones', async () => {
    const { s, db } = fakeServer();
    await putPending({ ...pendingRide('mine'), uid: 'u1' });
    await putPending({ ...pendingRide('theirs'), uid: 'u2' });
    await putPending(pendingRide('nobody'));
    expect(await flush(db)).toEqual({ ok: true, left: 0 });
    expect(s.rides.map(r => r.id).sort()).toEqual(['mine', 'nobody']);
    expect((await allPending()).map(p => p.id)).toEqual(['theirs']);
  });
  it('keeps a ride the server refuses for good aside, and sends the rest', async () => {
    const { s, db } = fakeServer();
    s.rides.push({ ...pendingRide('taken').row, user_id: 'u2', track_path: 'x', avg_mps: 1, strava_activity_id: null });
    await putPending(pendingRide('taken', '2026-01-01T00:00:00.000Z')); await putPending(pendingRide('fine'));
    expect(await flush(db)).toEqual({ ok: true, left: 0 });
    expect(s.rides.filter(r => r.user_id === 'u1').map(r => r.id)).toEqual(['fine']);
    expect((await allPending()).map(p => [p.id, p.held])).toEqual([['taken', true]]);
    expect(await flush(db)).toEqual({ ok: true, left: 0 });   // held: not tried again
    s.status = 400; s.fail = 'row'; await putPending(pendingRide('bad'));
    expect(await flush(db)).toEqual({ ok: true, left: 0 });
    expect((await allPending()).find(p => p.id === 'bad')!.held).toBe(true);
  });
});

describe('bestGhost', () => {
  it('races the fastest ride, from the server or the buffer, passing over rides without a track', async () => {
    const { s, db } = fakeServer();
    expect(await bestGhost(db, 'valley')).toBeNull();
    await putPending(pendingRide('slow')); await flush(db);
    const fast = pendingRide('fast'); fast.row.distance_m = 4000; fast.track.rows.forEach((r, i) => { r[4] = i * 10; });
    await putPending(fast);
    expect((await bestGhost(db, 'valley'))!.d[10]).toBe(100);
    s.rides.push({ ...pendingRide('old').row, user_id: 'u1', distance_m: 9999, track_path: 'u1/missing.json.gz', avg_mps: 25, strava_activity_id: null });
    expect((await bestGhost(db, 'valley'))!.d[10]).toBe(100);
    expect(await bestGhost(db, 'leckhampton')).toBeNull();
  });
});
