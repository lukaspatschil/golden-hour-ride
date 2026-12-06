// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { migrateLegacy } from './prefs';
import { allPending, removePending } from './pending';
import { bestGhost } from '../net/rides';
import type { SupabaseClient } from '../net/client';

const ghost = (t: string, step: number) => JSON.stringify({ t, d: Array.from({ length: 400 }, (_, i) => i * step) });
// a server with no rides yet
const empty = { from: () => { const q = { select: () => q, eq: () => q, gte: () => q, lte: () => q, then: (ok: (x: unknown) => void) => ok({ data: [], error: null }) }; return q; } } as unknown as SupabaseClient;

beforeEach(async () => { localStorage.clear(); for (const p of await allPending()) await removePending(p.id); });

describe('migrateLegacy', () => {
  it('moves log and ghosts into the buffer, merging a ghost into its ride, then deletes only those keys', async () => {
    localStorage.setItem('golden-hour-ride-log', JSON.stringify([
      { t: '2026-11-02T17:00:00.000Z', c: 'valley', m: 30000, s: 1500 },          // faster than the ghost, but no track
      { t: '2026-11-03T17:00:00.000Z', c: 'valley', m: 29000, s: 1500 },
      { t: '2026-11-04T17:00:00.000Z', c: 'valley', m: 28000, s: 1500 },
      { t: '2026-11-16T17:00:00.000Z', c: 'valley', m: 20500, s: 2700 },
    ]));
    localStorage.setItem('golden-hour-ride-ghost-valley', ghost('2026-11-16T17:00:01.234Z', 8));   // stamped a moment after the log
    localStorage.setItem('golden-hour-ride-ghost-wienerwald', ghost('2026-11-20T08:00:00.000Z', 6)); // no log entry
    localStorage.setItem('golden-hour-ride-hills', '70');
    expect(await migrateLegacy()).toBe(true);
    const rides = await allPending();
    expect(rides.map(p => [p.row.course_id, p.row.distance_m, p.track.rows.length])).toEqual([
      ['valley', 30000, 0], ['valley', 29000, 0], ['valley', 28000, 0], ['valley', 20500, 400], ['wienerwald', 2394, 400]]);
    expect(Object.keys(localStorage)).toEqual(['golden-hour-ride-hills']);
    expect((await bestGhost(empty, 'valley'))!.d[1]).toBe(8);
    // again: nothing left to move, nothing doubled
    expect(await migrateLegacy()).toBe(true);
    expect(await allPending()).toHaveLength(5);
  });
});
