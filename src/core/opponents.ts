/** Everyone else on the road, as one list: the pacer, the ghost and live riders. Each is where it is along the loop
 *  (metres, not wrapped, within half a loop of you), with its line across the road and how solid it is, so the scene,
 *  the HUD and the minimap all place it the same way. */
import { signedGap } from './loop';

export type OpponentKind = 'pacer' | 'ghost' | 'peer';
export interface Opponent {
  kind: OpponentKind; s: number;
  /** m from your line toward the road's middle */ lane: number;
  opacity: number;
  /** live riders only */ uid?: string; name?: string; jersey?: number;
}
/** A live rider as the list needs them: where they are drawn now, and whether they have gone quiet. */
export interface LiveRider { uid: string; name: string; jersey: number; s: number; stale: boolean; /** their speed m/s and power W, as last sent */ spd: number; w: number }

/** Lines of live riders by jersey 1–6 (DESIGN.md), and how many are drawn at most. */
export const JERSEY_LANE = [-0.7, 2.3, 3.0, 3.7, 4.4, -1.4] as const;
export const MAX_DRAWN = 5, STALE_OPACITY = 0.4;

interface Gapped { on: boolean; gap: number }

/** The riders shown beside you at road position s on a loop of length L. A finished ghost is no longer on the road.
 *  Of the live riders, the 5 nearest are listed. */
export function opponents(s: number, pacer: Gapped, ghost: Gapped & { done: boolean }, live: readonly LiveRider[] = [], L = Infinity): Opponent[] {
  const out: Opponent[] = [];
  if (pacer.on) out.push({ kind: 'pacer', s: s + pacer.gap, lane: 0.9, opacity: 1 });
  if (ghost.on && !ghost.done) out.push({ kind: 'ghost', s: s + ghost.gap, lane: pacer.on ? 1.6 : 0.9, opacity: 1 });
  const near = live.map(r => ({ r, gap: signedGap(s, r.s, L) })).sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap)).slice(0, MAX_DRAWN);
  for (const { r, gap } of near) {
    const jersey = Math.min(6, Math.max(1, Math.round(r.jersey)));
    out.push({ kind: 'peer', s: s + gap, lane: JERSEY_LANE[jersey - 1]!, opacity: r.stale ? STALE_OPACITY : 1, uid: r.uid, name: r.name, jersey });
  }
  return out;
}

/** Across the road, m from the middle: your line moved by lane toward the middle, mirrored where you ride on the right.
 *  Riding the crown (lane 0), the others take the right of you, their lines closed up to 0.7 so all stay on the tarmac. */
export const laneAt = (mine: number, lane: number): number => mine === 0 ? lane * 0.7 : mine - Math.sign(mine) * lane;

/** The nearest live rider ahead and behind, as gaps in m (plus is ahead), for the HUD. */
export function nearestGaps(s: number, list: readonly Opponent[]): { ahead: number | null; behind: number | null } {
  let ahead: number | null = null, behind: number | null = null;
  for (const o of list) {
    if (o.kind !== 'peer') continue;
    const g = o.s - s;
    if (g >= 0 && (ahead === null || g < ahead)) ahead = g;
    if (g < 0 && (behind === null || g > behind)) behind = g;
  }
  return { ahead, behind };
}
