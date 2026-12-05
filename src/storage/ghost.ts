import { ghostKey } from './keys';
import { readJson, write } from './local';
import { isGhost, type GhostRide } from '../core/ghost-rules';

export function loadGhost(course: string): GhostRide | null {
  const g = readJson(ghostKey(course));
  return isGhost(g) ? g : null;
}
export const saveGhost = (course: string, g: GhostRide): boolean => write(ghostKey(course), JSON.stringify(g));
