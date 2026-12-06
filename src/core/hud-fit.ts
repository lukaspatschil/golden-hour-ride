/** How the bottom-left numbers fit the room up to the left hood: one row, drawn smaller down to six tenths when tight;
 *  below that, even rows of lined-up columns at that scale (least: 1 on a phone, which wraps at full size) (never four and one left over). avail and widths in CSS px. */
export function hudFit(avail: number, rowWidth: number, widths: readonly number[], gap = 22, min = 58, least = 0.6): { cols: number; scale: number } {
  const n = widths.length, k = Math.min(1, avail / Math.max(rowWidth, 1));
  if (k >= least) return { cols: n, scale: k };
  // shortcut: upstream splits at full size; small rows keep the stack low enough for the minimap above it in a 720 × 520 window
  const fit = Math.max(1, Math.floor((avail / least + gap) / (Math.max(min, ...widths) + gap))), rows = Math.ceil(n / fit);
  return { cols: Math.ceil(n / rows), scale: least };
}
