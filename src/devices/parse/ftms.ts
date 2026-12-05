/** FTMS Indoor Bike Data (0x2AD2): a flags word, then only the fields the flags say are there, in a fixed order:
 *  speed (present when bit 0 is clear), average speed, cadence (0.5 rpm), average cadence, distance (3 bytes),
 *  resistance, power. A field cut off by a short packet is left out. */
export function parseIndoorBikeData(d: DataView): { watts?: number; cadence?: number } {
  const out: { watts?: number; cadence?: number } = {};
  if (d.byteLength < 2) return out;
  const f = d.getUint16(0, true), fits = (o: number, n: number) => o + n <= d.byteLength;
  let o = 2;
  if (!(f & 0x01)) o += 2;
  if (f & 0x02) o += 2;
  if (f & 0x04) { if (fits(o, 2)) out.cadence = d.getUint16(o, true) / 2; o += 2; }
  if (f & 0x08) o += 2;
  if (f & 0x10) o += 3;
  if (f & 0x20) o += 2;
  if (f & 0x40 && fits(o, 2)) out.watts = d.getInt16(o, true);
  return out;
}
