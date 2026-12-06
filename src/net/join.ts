// "Start with X", without DOM or network: may I join, the link, where I start, and the one correction after.
import { wrap, signedGap } from '../core/loop';
import { predict, status, isUuid, clampNum, AHEAD_MS, type Peer } from './peers';

export const BEHIND_M = 5, CORRECT_M = 20;
export type JoinBlock = 'not riding' | 'stale' | 'unknown course' | 'other version';

/** null when the button works, otherwise why not. peer is their last position, if any. */
export function joinCheck(peer: Peer | undefined, now: number, courses: readonly { id: string; version: number }[]): JoinBlock | null {
  if (!peer) return 'not riding';
  if (status(peer, now) !== 'live') return 'stale';
  const c = courses.find(x => x.id === peer.c);
  if (!c) return 'unknown course';
  return c.version === peer.cv ? null : 'other version';
}

export const joinLink = (p: Peer): string =>
  `?course=${encodeURIComponent(p.c)}&join=${p.uid}&s=${p.s.toFixed(1)}&spd=${p.spd.toFixed(2)}&at=${Math.round(p.at)}` +
  (p.y === undefined ? '' : `&season=${p.y.toFixed(3)}`);          // the Four Seasons: begin in their season

export interface JoinParams { uid: string; s: number; spd: number; at: number }
/** The join parameters from the URL, checked, or null. */
export function parseJoin(search: string): JoinParams | null {
  const q = new URLSearchParams(search), uid = q.get('join');
  const s = clampNum(Number(q.get('s')), 0, 1e6), spd = clampNum(Number(q.get('spd')), 0, 30), at = clampNum(Number(q.get('at')), 0, 1e15);
  if (!isUuid(uid) || s === null || spd === null || at === null || !q.get('s') || !q.get('at')) return null;
  return { uid, s, spd, at };
}

/** Where to start: 5 m behind where they should be now, across the start line if need be. */
export const joinStart = (j: JoinParams, now: number, L: number): number =>
  wrap(j.s + j.spd * Math.min(Math.max(now - j.at, 0), AHEAD_MS) / 1000 - BEHIND_M, L);

/** On their first message: a new place 5 m behind them if I am more than 20 m off, else null. */
export function joinCorrect(own: number, peer: Peer, now: number, L: number): number | null {
  const target = wrap(predict(peer, now, L) - BEHIND_M, L);
  return Math.abs(signedGap(own, target, L)) > CORRECT_M ? target : null;
}
