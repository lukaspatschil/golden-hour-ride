/* The voice words for gears, kept pure for testing. Each pattern also takes what the browser often hears instead:
   "geared up", "gear app", "gears down", "gear to five". */

const NUM: Record<string, number> = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };

/** A gear by number: "gear four", "gears to 5", "fourth gear", "gear for" at the end, or just "four" or "4" said alone. */
export const GEAR_SAID = new RegExp('\\bgears? (?:number |to |too |into )?(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b|\\bgears? (to|too|for)\\s*$'
  + '|\\b(\\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) gear\\b'
  + '|^\\s*(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[.!]?\\s*$');
export const DOWN = /\b(gears? down|geared down|shift(?:ing)? down|change down|(?:lower|easier|smaller|previous) gear|down a gear|down one)\b|^\s*down[.!]?\s*$/;
export const UP = /\b(gears? up|geared up|gear app|shift(?:ing)? up|change up|(?:higher|harder|bigger|next) gear|up a gear|up one)\b|^\s*up[.!]?\s*$/;

/** Music: off first ("turn off the music", "stop the music", "no music", "music down"…), then on ("music", "music on", "play music"). */
export const MUSIC_OFF = /\b(music (off|down|quieter|stop)|(turn|switch|shut) (off )?(the )?music( off)?|(stop|kill|mute|pause|no|less) (the )?music)\b/;
export const MUSIC_ON = /^\s*(music|(play|start|turn on|switch on|more) (the |some )?music|music (on|up|please|louder))[.!]?\s*$/;

/** The gear a GEAR_SAID match names, or null when it is not 1 to gears. */
export function gearNumber(m: RegExpMatchArray | null, gears: number): number | null {
  const w = m && (m[1] || m[2] || m[3] || m[4]);
  if (!w) return null;
  const n = NUM[w] || parseInt(w, 10);
  return n >= 1 && n <= gears ? n : null;
}

/** Something still being heard that may yet grow into another command ("gear to…" into "gear to five", "start" into
 *  "start over", "harder" into "harder gear"): wait for more, or the end, before acting. */
export const waitForMore = (heard: string, isFinal: boolean): boolean =>
  !isFinal && /\b(gears?|to|too|for|into|number|start|harder|easier|lower|higher|next|previous|bigger|smaller)[.!]?\s*$/.test(heard);
