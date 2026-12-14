/** Where the scenery's houses and trees go on a real course: pure rules, so they can be tested without three. */

/** OSM's height when the map gives one; for an untagged house (the 5.6 m default) one or two storeys of 3 m, by r in [0, 1). */
export const storeysHeight = (h: number, r: number) => (h === 5.6 ? (r < 0.4 ? 3.2 : 6) : h);

/** Walls from just under the low corner to h above the high corner (a hillside house stands on a basement storey), or null
 *  when the slope across the house is more than its height and a storey (a cliff of wall). */
export function houseSpan(lo: number, hi: number, h: number): { base: number; top: number } | null {
  return hi - lo > h + 3 ? null : { base: lo - 0.4, top: hi + h };
}

/** Does any part of a house of w × d at x, z, turned ang, come within 4.5 m of the road's middle (the tarmac and a kerb)?
 *  roadAt(x, z) is the distance to the road's middle, null when far. The footprint is checked every 4 m or less, so a
 *  long building beside the road stays, where a check by its centre and size would drop it. */
export function onRoad(roadAt: (x: number, z: number) => number | null, x: number, z: number, w: number, d: number, ang: number) {
  const c = Math.cos(ang), sn = Math.sin(ang), nu = Math.ceil(w / 4), nv = Math.ceil(d / 4);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = (i / nu - 0.5) * w, v = (j / nv - 0.5) * d, r = roadAt(x + u * c - v * sn, z + u * sn + v * c);
    if (r !== null && r < 4.5) return true;
  }
  return false;
}

/** Most houses in Lower Austria are pitched; flat for sheds, wide blocks (factories, halls) and where the map says flat (roof 0). */
export const pitched = (w: number, d: number, h: number, roof = 1) => roof !== 0 && h >= 3 && d <= 20 && w <= 60;

/** Trees for a real loop of len metres: as many per km as Leckhampton's 12 km loop. */
export const treesPer = (len: number) => Math.max(1, len / 12000);

/** Plaster walls and tiled roofs, as [hue, saturation, lightness], picked by r in [0, 1). */
const WALLS = [[0.11, 0.2, 0.86], [0.12, 0.35, 0.8], [0.1, 0.5, 0.7], [0.13, 0.55, 0.78], [0.1, 0.05, 0.72]] as const;
const ROOFS = [[0.03, 0.65, 0.36], [0.04, 0.62, 0.31], [0.05, 0.6, 0.4], [0.035, 0.55, 0.27], [0.6, 0.04, 0.2], [0.08, 0.06, 0.25]] as const;   // terracotta, a third anthracite
export const wallHSL = (r: number): [number, number, number] => [... WALLS[Math.floor(r * WALLS.length) % WALLS.length]!];
export const roofHSL = (r: number): [number, number, number] => [... ROOFS[Math.floor(r * ROOFS.length) % ROOFS.length]!];
/** A roof's colour class from the orthophoto (tools/roof_colour.py: 1 red, 2 brown, 3 anthracite, 4 grey), in the golden-hour palette above. */
export const ROOF_CLASS: readonly (readonly [number, number, number])[] = [ROOFS[0], ROOFS[0], ROOFS[3], [0.08, 0.05, 0.13], [0.08, 0.03, 0.3]];      // the read anthracite and grey warm and dark: a cool hue reads lavender in the low sun

/** A fixed number in [0, 1) for a spot, so the trees' clearing and the drawn house agree on its storeys. */
export const spotRandom = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

/** The drawn house for an OSM building [x, z, w, d, ang, h], or null when it is skipped: on the road, or on a cliff.
 *  roadAt(x, z) is the distance to the road's middle (null: far); ground(x, z) the terrain height; dsm the surveyed roof
 *  (Wienerwald), which sets the walls' height and the roof (kind 1 flat, 2 pitched, roofH high) but not whether the house stands. */
export function houseFit([x0, z0, w, d, ang, h0]: readonly number[], roadAt: (x: number, z: number) => number | null, ground: (x: number, z: number) => number,
  dsm?: { kind: number; eaves: number; ridge: number }) {
  const c = Math.cos(ang!), sn = Math.sin(ang!);
  // the route runs a few metres off the real road in places: a house that just reaches it moves back up to 3.5 m, square to its walls
  let x = x0!, z = z0!, ok = !onRoad(roadAt, x, z, w!, d!, ang!);
  for (const step of [1, 2, 3, 3.5]) for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    if (ok) break;
    const tx = x0! + (u * c - v * sn) * step, tz = z0! + (u * sn + v * c) * step;
    if (!onRoad(roadAt, tx, tz, w!, d!, ang!)) { x = tx; z = tz; ok = true; }
  }
  if (!ok) return null;
  const h = storeysHeight(h0!, spotRandom(x0!, z0!));
  let lo = 1e9, hi = -1e9;
  for (const [u, v] of [[0, 0], [w! / 2, d! / 2], [w! / 2, -d! / 2], [-w! / 2, d! / 2], [-w! / 2, -d! / 2]] as const) {
    const y = ground(x + u * c - v * sn, z + u * sn + v * c); lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  const span = houseSpan(lo, hi, h);          // which houses stand is decided on the guess, so the rest of the layout stays put
  if (!span || !dsm?.kind) return span && { ...span, h, x, z, kind: 0, roofH: 0 };
  // the surface model's eaves, on the game's own ground, counted in storeys as built here (3.3 m: a raised ground floor,
  // high old rooms) and drawn as the game's 3 m storeys; the real roof (ridge - eaves) sits on them, so a storey rounded
  // up or the game's coarser ground never flattens it
  const real = Math.max(1, Math.floor((dsm.eaves - hi - 0.4) / 3.3 + 0.5)) * 3 + 0.4;
  return { base: span.base, top: hi + real, h: real, x, z, kind: dsm.kind, roofH: Math.max(0, dsm.ridge - dsm.eaves) };
}

/** Is a point within radius m of the route? A 25 m grid stamped from every route point, so it answers far from the road too
 *  (the road's own nearRoad lookup only sees about 64–128 m). */
export function nearRoute(P: readonly { x: number; z: number }[], radius: number) {
  const C = 25, cells = new Set<number>(), key = (i: number, j: number) => i * 65536 + j, r = Math.ceil(radius / C);
  const disc: [number, number][] = [], centres = new Set<number>();
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if ((i * i + j * j) * C * C <= radius * radius) disc.push([i, j]);
  for (let k = 0; k < P.length; k += 4) {
    const i0 = Math.floor(P[k]!.x / C), j0 = Math.floor(P[k]!.z / C), c = key(i0, j0);
    if (centres.has(c)) continue;          // a 25 m cell holds three or four route points: lay its disc once
    centres.add(c);
    for (const [i, j] of disc) cells.add(key(i0 + i, j0 + j));
  }
  return (x: number, z: number) => cells.has(key(Math.floor(x / C), Math.floor(z / C)));
}

/** Vine rows through one vineyard cell (centre cx, cz, half its side), as [x1, z1, x2, z2] pieces of at most `piece` m.
 *  Rows run at deg (0 = +x, 90 = +z) on one lattice `spacing` m apart for the whole course, so cells with the same
 *  direction join up into unbroken rows. */
export function rowPieces(cx: number, cz: number, half: number, deg: number, spacing: number, piece: number): [number, number, number, number][] {
  const a = deg * Math.PI / 180, dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx, out: [number, number, number, number][] = [];
  const c = cx * nx + cz * nz, reach = half * (Math.abs(nx) + Math.abs(nz));
  for (let k = Math.ceil((c - reach) / spacing); k * spacing <= c + reach; k++) {
    const ox = nx * k * spacing, oz = nz * k * spacing;          // a point on row k; the row is o + d·t
    let t0 = -Infinity, t1 = Infinity;
    for (const [o, d, lo, hi] of [[ox, dx, cx - half, cx + half], [oz, dz, cz - half, cz + half]] as const) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o >= hi) t1 = -Infinity; continue; }
      const u = (lo - o) / d, v = (hi - o) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (t1 - t0 < 0.5) continue;
    const n = Math.ceil((t1 - t0) / piece), step = (t1 - t0) / n;
    for (let i = 0; i < n; i++) {
      const a0 = t0 + i * step, a1 = a0 + step;
      out.push([ox + dx * a0, oz + dz * a0, ox + dx * a1, oz + dz * a1]);
    }
  }
  return out;
}

/** The houses that lay a pavement (over 40 m², or a small one within 40 m of such a house's walls) and the lone small ones. */
export function townHouses<H extends { b: readonly number[]; fit: { x: number; z: number } }>(houses: readonly H[]): [H[], H[]] {
  const big = houses.filter(h => h.b[2]! * h.b[3]! > 40), reach = 40 + Math.max(0, ...big.map(({ b }) => Math.hypot(b[2]!, b[3]!) / 2));
  const at = new Map<number, H[]>(), key = (x: number, z: number) => Math.floor(x / reach) * 65536 + Math.floor(z / reach);
  for (const h of big) { const k = key(h.fit.x, h.fit.z); (at.get(k) ?? at.set(k, []).get(k)!).push(h); }
  const near = ({ fit: { x, z } }: H) => [-1, 0, 1].some(i => [-1, 0, 1].some(j => at.get(key(x + i * reach, z + j * reach))?.some(({ b, fit }) => {
    const c = Math.cos(b[4]!), sn = Math.sin(b[4]!), dx = x - fit.x, dz = z - fit.z;      // the big house's turned rectangle, 40 m wider all round
    return Math.abs(dx * c + dz * sn) <= b[2]! / 2 + 40 && Math.abs(-dx * sn + dz * c) <= b[3]! / 2 + 40;
  })));
  const paved: H[] = [], lone: H[] = [];
  for (const h of houses) (h.b[2]! * h.b[3]! > 40 || near(h) ? paved : lone).push(h);
  return [paved, lone];
}
