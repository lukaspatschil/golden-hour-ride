import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { putPending, allPending, removePending } from './pending';
import { pendingRide } from './pending-fixture';
import { entries, clear } from '../diag/ring';


beforeEach(async () => { clear(); for (const p of await allPending()) await removePending(p.id); });

describe('pending buffer', () => {
  it('writes, overwrites by id, lists oldest first, deletes', async () => {
    expect(await putPending(pendingRide('b', '2026-12-02T00:00:00.000Z'))).toBe(true);
    expect(await putPending(pendingRide('a'))).toBe(true);
    const again = pendingRide('a'); again.row.distance_m = 3000;
    await putPending(again);
    const all = await allPending();
    expect(all.map(p => p.id)).toEqual(['a', 'b']);
    expect(all[0]!.row.distance_m).toBe(3000);
    expect(all[0]!.track.rows).toHaveLength(400);
    expect(await removePending('a')).toBe(true);
    expect((await allPending()).map(p => p.id)).toEqual(['b']);
  });
  it('reports a failed write to diagnostics and throws nothing', async () => {
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    expect(await putPending(pendingRide('c'))).toBe(false);
    vi.restoreAllMocks();
    expect(entries().map(e => e.kind)).toEqual(['storage']);
    expect(entries()[0]!.msg).toContain('QuotaExceededError');
  });
});
