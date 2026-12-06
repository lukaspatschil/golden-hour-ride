/** Where the scenery's houses and trees go on a real course: pure rules, so they can be tested without three. */

/** OSM's height when the map gives one; for an untagged house (the 5.6 m default) one or two storeys of 3 m, by r in [0, 1). */
export const storeysHeight = (h: number, r: number) => (h === 5.6 ? (r < 0.4 ? 3.2 : 6) : h);

/** Walls from just under the low corner to h above the high corner, or null when the slope across the house is more than
 *  the house is tall (it would be a cliff of wall, or buried by the hill). */
export function houseSpan(lo: number, hi: number, h: number): { base: number; top: number } | null {
  return hi - lo > h ? null : { base: lo - 0.4, top: hi + h };
}

/** Does a house of w × d, centred d0 m from the road's middle, sit on the road? */
export const onRoad = (d0: number | null, w: number, d: number) => d0 !== null && d0 < Math.hypot(w, d) / 2 + 5;

/** Most houses in Lower Austria are pitched; flat for sheds and for wide blocks (factories, halls). */
export const pitched = (w: number, d: number, h: number) => h >= 3 && d <= 20 && w <= 60;

/** Trees for a real loop of len metres: as many per km as Leckhampton's 12 km loop. */
export const treesPer = (len: number) => Math.max(1, len / 12000);

/** Plaster walls and tiled roofs, as [hue, saturation, lightness], picked by r in [0, 1). */
const WALLS = [[0.11, 0.2, 0.86], [0.12, 0.35, 0.8], [0.1, 0.5, 0.7], [0.13, 0.55, 0.78], [0.1, 0.05, 0.72]] as const;
const ROOFS = [[0.02, 0.6, 0.24], [0.03, 0.5, 0.2], [0.05, 0.35, 0.18], [0.08, 0.06, 0.25]] as const;
export const wallHSL = (r: number): [number, number, number] => [... WALLS[Math.floor(r * WALLS.length) % WALLS.length]!];
export const roofHSL = (r: number): [number, number, number] => [... ROOFS[Math.floor(r * ROOFS.length) % ROOFS.length]!];
