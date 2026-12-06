/* Where each recorded world sound lives on a course (upstream 4ca39d8, after ff80d91), and how loud it is from where you
   are. Pure: the player is audio/world.ts. Recordings are only played if their file is listed in audio/files.json. */

/** A loop by the road: how far round (0–1), which side (+1 right, -1 left), metres off the road, how far it carries, how loud. */
export interface SoundSpot { name: string; f: number; side: 1 | -1; off: number; range: number; gain: number }
/** bed: a sound under everything, and its gain. flocks: sheep at the three biggest flocks (a real course with sheep). dry: the bed is not quieted by rain. */
export interface CourseSounds { bed: [string, number] | null; at: SoundSpot[]; flocks: boolean; dry?: boolean }

export const SOUNDS: Record<string, CourseSounds> = {
  valley: { bed: ['birds', 0.5], flocks: false, at: [
    { name: 'stream', f: 0.18, side: 1, off: 12, range: 130, gain: 0.5 },
    { name: 'cowbells', f: 0.45, side: -1, off: 70, range: 300, gain: 0.75 },
    { name: 'pines', f: 0.62, side: 1, off: 14, range: 150, gain: 0.35 },
    { name: 'church', f: 0.85, side: -1, off: 320, range: 620, gain: 1 }] },
  coast: { bed: ['sea', 1], flocks: false, at: [], dry: true },        // surf on rocks heard from the clifftop, through the storm
  leckhampton: { bed: ['skylark', 0.15], flocks: true, at: [{ name: 'church', f: 0.04, side: -1, off: 320, range: 620, gain: 1 }] },
};
export const SHEEP = { name: 'sheep', range: 190, gain: 0.5 };
/** The Four Seasons: one loop per season, spring to winter, faded by core/seasons.ts seasonGains. */
export const SEASON_SOUNDS = ['season-spring', 'season-summer', 'season-autumn', 'season-winter'] as const;
export const musicFor = (xmas: boolean): string => xmas ? 'music-christmas' : 'music-golden';

export interface Placed { name: string; x: number; z: number; range: number; gain: number }
type At = (s: number) => { p: { x: number; z: number }; r: { x: number; z: number } };

/** x/z of each spot; `at(s)` is road.at. A course with no entry has none. */
export function placeSounds(c: CourseSounds | undefined, len: number, at: At): Placed[] {
  return (c?.at ?? []).map(({ name, f, side, off, range, gain }) => {
    const q = at(f * len);
    return { name, x: q.p.x + q.r.x * side * off, z: q.p.z + q.r.z * side * off, range, gain };
  });
}

/** The n biggest flocks: spots after the first `fields` (the hay fields), biggest amt first, as [x, z]. */
export function biggestFlocks(spots: readonly (readonly [number, number, number])[], fields: number, n = 3): [number, number][] {
  return spots.slice(fields).sort((a, b) => b[2] - a[2]).slice(0, n).map(([x, z]) => [x, z]);
}

/** Loudness at distance d from a sound that carries `range` metres: full on top of it, nothing beyond. */
export const falloff = (d: number, range: number): number => Math.max(0, 1 - d / range) ** 2;

/** Left -1 to right 1 for a sound dx, dz away, given the camera's right vector; never fully in one ear. */
export const panFor = (dx: number, dz: number, rx: number, rz: number): number =>
  Math.max(-0.85, Math.min(0.85, (rx * dx + rz * dz) / (Math.hypot(dx, dz) || 1)));

/** How long a time round of music fades in and out, s: six seconds, but never more than a third of the piece so the two
 *  curves never meet; 0 for a piece under a second, which is not played. */
export const musicFade = (dur: number, want = 6): number => dur < 1 ? 0 : Math.min(want, dur / 3);

/** The list of files dropped into public/audio/: names only (no ".mp3"), anything else ignored. */
export function parseFiles(raw: unknown): Set<string> {
  return new Set(Array.isArray(raw) ? raw.filter((n): n is string => typeof n === 'string' && /^[a-z0-9-]+$/.test(n)) : []);
}
