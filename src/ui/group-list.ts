// The group list (upstream plan 22): top left while others ride this road, one row per rider (you included), ahead
// first: a dot in their jersey, name, power, and the gap in words. Names go in as textContent only. Hidden in body.clean.
import { $, el } from './dom';
import { st } from '../state';
import { gapWords } from '../core/gap-text';
import { signedGap } from '../core/loop';
import { liveRiders, loopLen, myRider } from '../net/live';

/** A row of the list: where they are on the road (s, gap to you in m) as well, for anything drawn along the lap. */
interface Row { name: string; jersey: number; w: number; s: number; gap: number; say: string }

/** Called with the HUD, four times a second. */
export function updateGroupList(): void {
  const box = $('grp-list'), others = liveRiders();
  box.hidden = !others.length;
  if (!others.length) { box.replaceChildren(); return; }
  const me = myRider(), L = loopLen();
  const rows: Row[] = [{ name: me.name + ' (you)', jersey: me.jersey, w: st.power, s: st.s, gap: 0, say: '' }, ...others.map(r => {
    const gap = signedGap(st.s, r.s, L);
    return { name: r.name, jersey: r.jersey, w: r.w, s: r.s, gap, say: r.stale ? 'connection lost' : gapWords(gap, st.v, r.spd) };
  })].sort((a, b) => b.gap - a.gap);
  box.replaceChildren(...rows.map(r => {
    const row = el('div');
    row.append(el('i', undefined, 'j' + r.jersey), el('b', r.name), el('span', Math.round(r.w) + ' W'));
    if (r.say) row.append(el('small', r.say));
    return row;
  }));
}
