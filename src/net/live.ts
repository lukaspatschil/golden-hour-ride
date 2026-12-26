// Live riders over Supabase Realtime. Everyone signed in announces themselves on the private topic `riders` (presence);
// a rider's positions go out once a second on their own `riders:<uid>`, where only they may send (migration 0002).
// Nothing here is ever awaited by the ride: without a server or a session it does nothing, and a channel that fails
// only goes to diag. Incoming entries and positions are untrusted and checked in peers.ts.
import { client, type RealtimeChannel } from './client';
import { storedUserId, loadProfile, onSignedOut } from './auth';
import { report } from '../diag/ring';
import { st } from '../state';
import { isUuid, decodeMeta, decodePos, encodePos, ingest, sAt, status, type Meta, type Peer, type Source } from './peers';
import type { LiveRider } from '../core/opponents';
import { signedGap } from '../core/loop';
import { names } from '../core/gap-text';

const MAX_RIDERS = 8;              // more than the author has friends; past this, entries are ignored
const FAR = 1e9;                   // "loop length" on the title screen, where riders may be on any course
const metas = new Map<string, Meta>(), online = new Set<string>(), peers = new Map<string, Peer>(), subs = new Map<string, RealtimeChannel>();
let course: { id: string; version: number; len: number } | null = null, build = '', me: string | null = null;
let shared: RealtimeChannel | null = null, mine: RealtimeChannel | null = null, mineReady = false;
let myself = { name: 'Rider', jersey: 1 };
const met = new Map<string, { name: string; t: number }>();   // seconds ridden within 50 m of each rider, for "You rode with"
let seq = Math.floor(Date.now() / 1000);     // counts up within a page; starting from the clock keeps it rising across reloads

export const loopLen = (): number => course?.len ?? FAR;
const state = (topic: string) => (s: string, err?: Error) => { if (s !== 'SUBSCRIBED' && s !== 'CLOSED') report('live', `${topic}: ${s}${err ? ' ' + err.message : ''}`); };

function onPos(uid: string, raw: unknown): void {
  const m = decodePos(raw, uid);
  if (!m || (course && (m.c !== course.id || m.cv !== course.version))) return;   // riders elsewhere are not on this road
  peers.set(uid, ingest(peers.get(uid), m, Date.now(), loopLen()));
}

function listen(uid: string): void {
  if (subs.has(uid) || !client) return;
  const ch = client.channel('riders:' + uid, { config: { private: true } });
  ch.on('broadcast', { event: 'pos' }, msg => onPos(uid, (msg as { payload?: unknown }).payload)).subscribe(state('riders:' + uid));
  subs.set(uid, ch);
}

// Name and jersey come from `profiles` (only their owner can change them), never from presence, which anyone signed
// in can write under any key. A key with no profile is nobody and is dropped. null: looked up, no profile.
const profiles = new Map<string, { name: string; jersey: number } | null>();
let asking = '';
function sync(): void {
  if (!shared || !client) return;
  const state = shared.presenceState(), keys = Object.keys(state).filter(k => k !== me && isUuid(k));
  const missing = keys.filter(k => !profiles.has(k)).slice(0, 50);
  if (missing.length && asking !== missing.join()) {
    asking = missing.join();
    void client.from('profiles').select('id, display_name, jersey').in('id', missing).then(({ data, error }) => {
      asking = '';
      if (error) { report('live', error); return; }
      for (const k of missing) profiles.set(k, null);
      for (const p of (data ?? []) as { id: string; display_name: string; jersey: number }[]) profiles.set(p.id, { name: p.display_name, jersey: p.jersey });
      sync();
    });
  }
  online.clear();
  for (const key of keys) {
    const prof = profiles.get(key), meta = prof && decodeMeta(key, state[key]![0]);
    if (!prof || !meta || online.size >= MAX_RIDERS) continue;
    online.add(key); metas.set(key, { ...meta, name: prof.name, jersey: prof.jersey }); listen(key);
  }
  for (const [uid, ch] of subs) if (!online.has(uid) && !peers.has(uid)) { void ch.unsubscribe(); subs.delete(uid); }   // left without riding
}

/** Join the riders. course is null on the title screen; len is the loop length. Safe to call again. */
export function startLive(c: { id: string; version: number; len: number } | null, buildId: string): void {
  course = c; build = buildId;
  void stopping.then(connect);
}

function connect(): void {
  if (!client || shared || !(me = storedUserId())) return;
  const uid = me, ch = client.channel('riders', { config: { private: true, presence: { key: uid } } });
  shared = ch;
  ch.on('presence', { event: 'sync' }, sync).subscribe((s, err) => {
    state('riders')(s, err);
    if (s !== 'SUBSCRIBED') return;
    void loadProfile().then(p => { myself = { name: p?.display_name ?? 'Rider', jersey: p?.jersey ?? 1 }; return ch.track({ uid, name: p?.display_name ?? 'Rider', jersey: p?.jersey ?? 1, course: course?.id ?? null, cv: course?.version ?? null, build }); });
  });
  if (course) {
    mine = client.channel('riders:' + uid, { config: { private: true } });
    mine.subscribe((s, err) => { mineReady = s === 'SUBSCRIBED'; state('riders:me')(s, err); });
  }
}

/** Leave every channel and forget everyone (signed out). */
let stopping: Promise<unknown> = Promise.resolve();
export function stopLive(): void {
  // connect waits for this: until it is done, client.channel('riders') would hand back the old channel being torn down
  if (client) stopping = client.removeAllChannels().catch((e: unknown) => report('live', e));
  shared = mine = null; mineReady = false; me = null;
  metas.clear(); online.clear(); peers.clear(); subs.clear(); profiles.clear();
}
onSignedOut(stopLive);
/** After a sign-in on this page. */
export const reconnectLive = (): void => void stopping.then(connect);

/** Send where I am: called from the frame loop once a second while riding, so never when stopped, in a background tab
 *  (no frames run there) or in scenery mode (live is never started). */
export function sendPos(src: Source): void {
  for (const r of liveRiders()) if (!r.stale && Math.abs(signedGap(st.s, r.s, loopLen())) <= 50) met.set(r.uid, { name: r.name, t: (met.get(r.uid)?.t ?? 0) + 1 });
  if (!mine || !mineReady || !course || !me) return;
  void mine.send({ type: 'broadcast', event: 'pos', payload: encodePos({ uid: me, c: course.id, cv: course.version, s: st.s, spd: st.v, w: st.power, src, seq: ++seq, ...(st.year === undefined ? {} : { y: st.year }) }) });
}

/** Riders on this road now, for the opponent list. Those quiet for 30 s are dropped here. */
export function liveRiders(now = Date.now()): LiveRider[] {
  const out: LiveRider[] = [];
  if (!course) return out;                      // on the title screen nobody rides this road, whatever they ride
  for (const [uid, p] of peers) {
    const s = status(p, now);
    if (s === 'gone') { peers.delete(uid); if (!online.has(uid)) { subs.get(uid)?.unsubscribe(); subs.delete(uid); metas.delete(uid); } continue; }
    const m = metas.get(uid);
    out.push({ uid, name: m?.name ?? 'Rider', jersey: m?.jersey ?? 1, s: sAt(p, now, loopLen()), stale: s === 'stale', spd: p.spd, w: p.w });
  }
  return out;
}

/** My own name and jersey as the others see them, for the group list. */
export const myRider = (): { name: string; jersey: number } => myself;
st.groupResult = () => { const n = [...met.values()].filter(m => m.t > 20).map(m => m.name); return n.length ? 'You rode with ' + names(n) : ''; };
st.groupReset = () => met.clear();

/** A rider's last position, if heard. */
export const peerOf = (uid: string): Peer | undefined => peers.get(uid);

/** Who is online now (title screen), with their last position if they ride. */
export const onlineRiders = (): { meta: Meta; peer: Peer | undefined }[] => [...online].map(uid => ({ meta: metas.get(uid)!, peer: peers.get(uid) }));

/** For the tests: window.ride.peers, every rider heard and not yet gone. */
Object.defineProperty(st, 'peers', {
  enumerable: true,
  get: () => { const now = Date.now(); return liveRiders(now).map(r => ({ ...r, status: status(peers.get(r.uid)!, now), gap: signedGap(st.s, r.s, loopLen()) })); },
});
