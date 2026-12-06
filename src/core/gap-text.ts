/** The gap to a pacer or ghost in seconds, as the HUD shows it: minus when they are ahead, plus when you are. */
export function gapText(secs: number): string {
  const t = Math.round(Math.abs(secs)); if (!t) return '0 s';
  return (secs > 0 ? '−' : '+') + (t < 100 ? t + ' s' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
}

/** A whole number of seconds in words for the ride summary: "42 s", "2 min 5 s". */
export const byText = (t: number): string => t < 100 ? t + ' s' : Math.floor(t / 60) + ' min ' + (t % 60) + ' s';

/** Seconds between you and another rider who is gap metres up the road. */
export const gapSecs = (gap: number, myV: number, theirV: number): number => gap > 0 ? gap / Math.max(myV, 1.5) : gap / Math.max(theirV, 1.5);

/** h:mm:ss, or m:ss under an hour. */
export const clockTime = (t: number): string => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = String(t % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s; };
