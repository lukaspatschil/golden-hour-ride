/** Course x/z to minimap pixels: the whole loop fits a size × size square inside pad, keeps its aspect ratio and is
 *  centred, north up (course z points south, so it maps straight onto canvas y). */
export interface MapFit { k: number; ox: number; oy: number }

export function fitMap(points: readonly { x: number; z: number }[], size: number, pad: number): MapFit {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const inner = size - 2 * pad, k = inner / (Math.max(x1 - x0, z1 - z0) || 1);
  return { k, ox: pad + (inner - (x1 - x0) * k) / 2 - x0 * k, oy: pad + (inner - (z1 - z0) * k) / 2 - z0 * k };
}

export const toMap = (f: MapFit, x: number, z: number): [number, number] => [f.ox + x * f.k, f.oy + z * f.k];
