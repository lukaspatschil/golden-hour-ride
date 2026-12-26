// Live riders, without DOM or network: the `pos` message and the presence entry (both checked as untrusted), and
// where a rider is now from their last message (predicted at most 2 s ahead, blended over 0.5 s, gone after 30 s).
// Times are this browser's Date.now() at arrival; the sender's clock is never used.
import { wrap, signedGap } from '../core/loop';

export const STALE_MS = 5_000, GONE_MS = 30_000, AHEAD_MS = 2_000, BLEND_MS = 500, JUMP_M = 50, MAX_BYTES = 512;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, COURSE = /^[a-z0-9-]{1,32}$/;

export type Source = 'trainer' | 'slider';
/** One position, once a second while riding, on the sender's own topic `riders:<uid>`. */
export interface Pos { v: 1; uid: string; c: string; cv: number; s: number; spd: number; w: number; src: Source; seq: number; /** the Four Seasons: where in the year, 0–4 */ y?: number }
/** What a rider announces on `riders`; course and cv are null on the title screen. */
export interface Meta { uid: string; name: string; jersey: number; course: string | null; cv: number | null; build: string }

export const isUuid = (x: unknown): x is string => typeof x === 'string' && UUID.test(x);
/** a finite number, clamped to [lo, hi]; anything else is null */
export const clampNum = (x: unknown, lo: number, hi: number): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null;
const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) ? clampNum(x, lo, hi) : null;
const small = (raw: unknown): raw is Record<string, unknown> => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  try { return JSON.stringify(raw).length <= MAX_BYTES; } catch { return false; }
};

/** The message to send, rounded to what a receiver can use (about 150 bytes of JSON). */
export function encodePos(p: Omit<Pos, 'v'>): Pos {
  const m: Pos = { v: 1, uid: p.uid, c: p.c, cv: p.cv, s: Math.round(p.s * 10) / 10, spd: Math.round(p.spd * 100) / 100, w: Math.round(p.w), src: p.src, seq: p.seq };
  if (p.y !== undefined) m.y = Math.round(p.y * 1000) / 1000;
  return m;
}

/** A `pos` from the wire, or null. topicUid is the uid of the topic it came on: only that rider can send there. */
export function decodePos(raw: unknown, topicUid: string): Pos | null {
  if (!small(raw) || raw['v'] !== 1 || raw['uid'] !== topicUid || !isUuid(topicUid)) return null;
  const c = raw['c'], src = raw['src'];
  if (typeof c !== 'string' || !COURSE.test(c) || (src !== 'trainer' && src !== 'slider')) return null;
  const cv = int(raw['cv'], 1, 1e6), s = clampNum(raw['s'], 0, 1e6), spd = clampNum(raw['spd'], 0, 30), w = clampNum(raw['w'], 0, 3000);
  const seq = int(raw['seq'], 0, Number.MAX_SAFE_INTEGER);
  if (cv === null || s === null || spd === null || w === null || seq === null) return null;
  const y = clampNum(raw['y'], 0, 3.999);                         // optional: a bad year is dropped, not the position
  return { v: 1, uid: topicUid, c, cv, s, spd, w, src, seq, ...(y === null ? {} : { y }) };
}

/** A presence entry from the wire, or null. key is the presence key; the entry must name the same rider. */
export function decodeMeta(key: string, raw: unknown): Meta | null {
  if (!small(raw) || !isUuid(key) || raw['uid'] !== key) return null;
  const name = typeof raw['name'] === 'string' ? raw['name'].trim().slice(0, 24) : '';
  const jersey = int(raw['jersey'], 1, 6), course = raw['course'] ?? null, cv = raw['cv'] ?? null, build = raw['build'];
  if (!name || jersey === null || typeof build !== 'string') return null;
  if (course !== null && (typeof course !== 'string' || !COURSE.test(course))) return null;
  if (cv !== null && int(cv, 1, 1e6) === null) return null;
  return { uid: key, name, jersey, course: course as string | null, cv: cv as number | null, build: build.slice(0, 40) };
}

/** A rider as last heard: s on the loop, speed, local arrival time, and the blend offset from the message before. */
export interface Peer { uid: string; c: string; cv: number; s: number; spd: number; w: number; at: number; seq: number; off: number; y?: number }

/** Where the last message puts them now: at most 2 s ahead at their speed. */
export const predict = (p: Peer, now: number, L: number): number => wrap(p.s + p.spd * Math.min(Math.max(now - p.at, 0), AHEAD_MS) / 1000, L);

/** Where to draw them: the prediction, eased over 0.5 s from where the previous message had them. */
export const sAt = (p: Peer, now: number, L: number): number => wrap(predict(p, now, L) + p.off * Math.max(0, 1 - (now - p.at) / BLEND_MS), L);

export type Status = 'live' | 'stale' | 'gone';
export const status = (p: Peer, now: number): Status => now - p.at >= GONE_MS ? 'gone' : now - p.at >= STALE_MS ? 'stale' : 'live';

/** Take a message in. An older or repeated seq is dropped, unless the rider went stale (they reloaded and count afresh). */
export function ingest(p: Peer | undefined, m: Pos, now: number, L: number): Peer {
  if (p && m.seq <= p.seq && status(p, now) === 'live') return p;
  const s = wrap(m.s, L);
  let off = 0;
  if (p) { const d = signedGap(s, sAt(p, now, L), L); off = Math.abs(d) > JUMP_M ? 0 : d; }   // a skip jumps
  return { uid: m.uid, c: m.c, cv: m.cv, s, spd: m.spd, w: m.w, at: now, seq: m.seq, off, ...(m.y === undefined ? {} : { y: m.y }) };
}
