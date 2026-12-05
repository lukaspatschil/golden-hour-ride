import { KEYS } from './keys';
import { readJson, write, remove } from './local';

/** One ride in the log: when it began (ISO), course, metres, seconds. */
export interface LogRide { t: string; c: string; m: number; s: number }
export const LOG_MIN = 100, LOG_MAX = 300;   // rides under 100 m are not kept; the last 300 are

export function loadLog(): LogRide[] {
  const a = readJson(KEYS.log);
  return Array.isArray(a) ? a as LogRide[] : [];
}
/** Add or update this ride (by its start time). false when the browser would not keep it. */
export function saveLogRide(ride: LogRide): boolean {
  const all = loadLog().filter(r => r.t !== ride.t);
  all.push({ ...ride, s: Math.round(ride.s) });
  return write(KEYS.log, JSON.stringify(all.slice(-LOG_MAX)));
}
export const clearLog = (): void => remove(KEYS.log);
