// The streaming strip's two lines, without DOM.
import { gapNum, gapSide } from './gap-text';

export interface StreamIn {
  name: string; place: string; lap: number | null; power: number; v: number; grade: number;
  /** the lap target's gap as #lapgap shows it ("4 s" or "—") and its words ("ahead of Steady", "" while quiet), while it shows */
  lapGap: { text: string; word: string } | null;
  ghost: number | null; pacer: number | null;
}

/** Who and where, then how it is going: "Lukas · Alps · Lap 2" and "220 W · 31 km/h · +3.0 % · 4 s ahead of Steady". */
export function streamLines(i: StreamIn): [string, string] {
  const a = [i.name, i.place, i.lap !== null && 'Lap ' + i.lap].filter(Boolean).join(' · ');
  let gap = '';
  const g = i.lapGap;
  const words = (x: number, who: string) => { const n = gapNum(x); return (n === '—' ? '' : n + ' ') + gapSide(x, who); };
  if (g && g.word) gap = (g.text === '—' ? '' : g.text + ' ') + g.word;
  else if (i.ghost !== null) gap = words(i.ghost, 'ghost');
  else if (i.pacer !== null) gap = words(i.pacer, 'pacer');
  const b = [i.power.toFixed(0) + ' W', (i.v * 3.6).toFixed(0) + ' km/h', (i.grade >= 0 ? '+' : '') + i.grade.toFixed(1) + ' %', gap].filter(Boolean).join(' · ');
  return [a, b];
}

/** ?stream turns it on, ?stream=Name also sets the name (24 characters at most); ?stream=off, false or 0 turns it off. */
export function streamFromQuery(q: string | null, kept: { on: boolean; name: string }): { on: boolean; name: string } {
  if (q === null) return kept;
  if (/^(off|false|0)$/i.test(q)) return { on: false, name: kept.name };
  return { on: true, name: q ? q.slice(0, 24) : kept.name };
}
