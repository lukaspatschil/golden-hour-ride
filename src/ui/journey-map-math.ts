// The journey map's geometry (plan 27), without DOM: the road's box, how it fits the canvas, the stretches of water beside it,
// and where a label goes without covering another.

export interface Box { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export type Rect = [number, number, number, number];      // x, y, width, height

/** The box round points 0..fi of the road, every step-th point. */
export function bounds(P: readonly { x: number; y: number; z: number }[], fi: number, step: number): Box {
  const b: Box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity };
  for (let i = 0; i <= fi; i += step) { const p = P[i]!; b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.z0 = Math.min(b.z0, p.z); b.z1 = Math.max(b.z1, p.z); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y); }
  return b;
}

/** Scale k and offsets that fit the box into W wide and at most maxH high with pad round it, north up and the same scale both
 *  ways (the aspect ratio kept); H is the canvas height that needs. */
export function fit(b: Box, W: number, maxH: number, pad: number): { k: number; ox: number; oz: number; H: number } {
  const w = Math.max(1, b.x1 - b.x0), d = Math.max(1, b.z1 - b.z0);
  const H = Math.round(Math.min(d * (W - pad * 2) / w + pad * 2, maxH)), k = Math.min((W - pad * 2) / w, (H - pad * 2) / d);
  return { k, ox: (W - w * k) / 2, oz: (H - d * k) / 2, H };
}

/** Stretches of water to draw beside the road: neighbouring stages with the same water become one run, from the first's start
 *  to where the last ends (the next stage, or fi). idx turns metres into a point index. first: the run begins at stage 0 (the loch). */
export function waterRuns(stages: readonly { at: number; water: string }[], idx: (s: number) => number, fi: number): { w: string; a: number; b: number; first: boolean }[] {
  const runs: { w: string; a: number; b: number; first: boolean }[] = [];
  stages.forEach((sg, i) => {
    const b = i + 1 < stages.length ? idx(stages[i + 1]!.at) : fi, r = runs[runs.length - 1];
    if (sg.water && r && r.w === sg.water && r.b === idx(sg.at)) r.b = b;
    else if (sg.water) runs.push({ w: sg.water, a: idx(sg.at), b, first: i === 0 });
  });
  return runs;
}

const hits = (used: readonly Rect[], x: number, y: number, w: number, h: number) => used.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]);

/** Where a label tw wide goes beside a dot at x, y: the first of six spots that covers nothing in used and stays inside W
 *  (else the first spot). Gives the offset from the dot to the text's left end and middle. */
export function labelSpot(x: number, y: number, tw: number, used: readonly Rect[], W: number): [number, number] {
  const spots: [number, number][] = [[6, -9], [6, 9], [-6 - tw, 9], [-6 - tw, -9], [-tw / 2, 14], [-tw / 2, -14]];
  return spots.find(([dx, dy]) => !hits(used, x + dx, y + dy - 6, tw, 12) && x + dx > 2 && x + dx + tw < W - 2) ?? spots[0]!;
}
