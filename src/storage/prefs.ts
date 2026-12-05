import { KEYS } from './keys';
import { read, readJson, write } from './local';
import type { Remembered } from '../devices/connection';

/** How much of the road's gradient the trainer feels, 0 to 1: kept in this browser, ?hills= overrides it for one visit. */
export function loadHills(query: string | null): number {
  let n = 50;
  const k = read(KEYS.hills);
  if (k !== null && isFinite(+k)) n = +k;
  if (query !== null && query !== '' && isFinite(+query)) n = +query;
  return Math.max(0, Math.min(100, n)) / 100;
}
export const saveHills = (pct: number): boolean => write(KEYS.hills, String(pct));

/** The last trainer used. */
export function loadTrainer(): Remembered | null {
  const v = readJson(KEYS.trainer) as Remembered | null;
  return v || null;
}
export const saveTrainer = (v: Remembered): boolean => write(KEYS.trainer, JSON.stringify(v));

/** The last heart-rate strap. */
export const loadHr = (): Remembered | null => (readJson(KEYS.hr) as Remembered | null) || null;
export const saveHr = (v: Remembered): boolean => write(KEYS.hr, JSON.stringify(v));

/** True once per browser, the first time someone opens the ride. */
export function firstVisit(): boolean {
  return !read(KEYS.welcomed) && write(KEYS.welcomed, '1');
}
