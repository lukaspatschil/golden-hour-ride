/** Everyone else on the road, as one list: the pacer and the ghost now, live riders from M8. Each is where it is along
 *  the loop (metres, not wrapped), so the scene, the HUD and the minimap can place it the same way. */
export type OpponentKind = 'pacer' | 'ghost';
export interface Opponent { kind: OpponentKind; s: number }

interface Gapped { on: boolean; gap: number }

/** The riders shown beside you at road position s. A finished ghost is no longer on the road. */
export function opponents(s: number, pacer: Gapped, ghost: Gapped & { done: boolean }): Opponent[] {
  const out: Opponent[] = [];
  if (pacer.on) out.push({ kind: 'pacer', s: s + pacer.gap });
  if (ghost.on && !ghost.done) out.push({ kind: 'ghost', s: s + ghost.gap });
  return out;
}
