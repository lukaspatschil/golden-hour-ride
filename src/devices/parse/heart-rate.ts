/** Heart Rate Measurement (0x2A37): bit 0 of the flags says whether the value is 8 or 16 bits. Bits 1–2 = 0b10 means
 *  the strap can sense skin contact and has none: that reading is null, not a number. */
export function parseHeartRate(d: DataView): { hr?: number | null } {
  if (d.byteLength < 2) return {};
  const f = d.getUint8(0);
  if ((f & 0x06) === 0x04) return { hr: null };
  if (!(f & 0x01)) return { hr: d.getUint8(1) };
  return d.byteLength >= 3 ? { hr: d.getUint16(1, true) } : {};
}
