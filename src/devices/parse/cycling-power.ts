/** Cycling Power Measurement (0x2A63): flags, instantaneous power, then optional fields in flag order. Cadence comes
 *  from the crank revolution counter and its time (1/1024 s) across two packets, even when a 16-bit counter wraps.
 *  With no new crank event for 3 s the rider is coasting: cadence 0. */
export type CyclingPowerParser = (d: DataView) => { watts?: number; cadence?: number };

export const COAST_MS = 3000;

export function createCyclingPowerParser(now: () => number = () => performance.now()): CyclingPowerParser {
  let last: { revs: number; time: number } | null = null, cadence: number | undefined, movedAt = now();
  return d => {
    const out: { watts?: number; cadence?: number } = {};
    if (d.byteLength < 4) return out;
    const f = d.getUint16(0, true);
    out.watts = d.getInt16(2, true);
    let o = 4;
    if (f & 0x01) o += 1;                       // pedal power balance
    if (f & 0x04) o += 2;                       // accumulated torque
    if (f & 0x10) o += 6;                       // wheel revolutions (4) and last wheel event time (2)
    if (f & 0x20 && o + 4 <= d.byteLength) {     // crank revolutions and last crank event time
      const at = { revs: d.getUint16(o, true), time: d.getUint16(o + 2, true) };
      if (last) {
        const revs = (at.revs - last.revs) & 0xffff, dt = (at.time - last.time) & 0xffff;
        if (dt) { cadence = revs * 60 * 1024 / dt; movedAt = now(); }
        else if (revs) cadence = undefined;     // a counter moved without time: not a reading we trust
        else if (cadence !== undefined && now() - movedAt > COAST_MS) cadence = 0;
      }
      last = at;
    }
    if (cadence !== undefined) out.cadence = cadence;
    return out;
  };
}
