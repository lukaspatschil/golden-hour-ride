// The gap to a pacer or ghost: the number is how far apart you are, the words say which side (a plus or minus was read the wrong way round).
/** The size of the gap: "—" when level, "12 s", "1:40". */
export function gapNum(secs: number): string {
  const t = Math.round(Math.abs(secs));
  return !t ? '—' : t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

/** Which side of who you are; secs > 0 when they are ahead. */
export const gapSide = (secs: number, who: string): string => !Math.round(secs) ? 'level with ' + who : secs > 0 ? 'behind ' + who : 'ahead of ' + who;

/** A whole number of seconds in words for the ride summary: "42 s", "2 min 5 s". */
export const byText = (t: number): string => t < 100 ? t + ' s' : Math.floor(t / 60) + ' min ' + (t % 60) + ' s';

/** Seconds between you and another rider who is gap metres up the road. */
export const gapSecs = (gap: number, myV: number, theirV: number): number => gap > 0 ? gap / Math.max(myV, 1.5) : gap / Math.max(theirV, 1.5);

/** h:mm:ss, or m:ss under an hour. */
export const clockTime = (t: number): string => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = String(t % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s; };

/** A live rider's gap in words, for the group list: "12 s ahead of you", "1:05 behind you", "beside you". gap in m, plus when they are up the road. */
export const gapWords = (gap: number, myV: number, theirV: number): string => {
  const secs = gapSecs(gap, myV, theirV);
  return !Math.round(secs) ? 'beside you' : gapNum(secs) + (gap > 0 ? ' ahead of you' : ' behind you');
};

/** "A", "A and B", "A, B and C". */
export const names = (list: readonly string[]): string => list.length < 2 ? list[0] ?? '' : list.slice(0, -1).join(', ') + ' and ' + list.at(-1)!;
