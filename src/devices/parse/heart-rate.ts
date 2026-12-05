/** Heart Rate Measurement (0x2A37): bit 0 of the flags says whether the value is 8 or 16 bits. */
export function parseHeartRate(d: DataView): { hr?: number } {
  if (d.byteLength < 2) return {};
  if (!(d.getUint8(0) & 0x01)) return { hr: d.getUint8(1) };
  return d.byteLength >= 3 ? { hr: d.getUint16(1, true) } : {};
}
