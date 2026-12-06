import { KEYS, lapKey } from './keys';
import { read, readJson, write } from './local';
import { isBestLap, isTarget, type BestLap, type LapTarget } from '../core/laps';

export function loadBestLap(course: string, ln: number): BestLap | null {
  const b = readJson(lapKey(course));
  return isBestLap(b, ln) ? b : null;
}
export const saveBestLap = (course: string, b: BestLap): boolean => write(lapKey(course), JSON.stringify(b));
export function loadLapTarget(): LapTarget { const k = read(KEYS.lapTarget); return isTarget(k) ? k : 'off'; }
export const saveLapTarget = (k: LapTarget): boolean => write(KEYS.lapTarget, k);
