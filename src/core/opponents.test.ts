import { expect, test } from 'vitest';
import { opponents, laneAt, nearestGaps, JERSEY_LANE, type LiveRider } from './opponents';

const off = { on: false, gap: 0, done: false };
const rider = (uid: string, s: number, jersey = 1, stale = false): LiveRider => ({ uid, name: uid, jersey, s, stale, spd: 5, w: 200 });

test('lists the riders who are on, at their gap from you', () => {
  expect(opponents(100, off, off)).toEqual([]);
  expect(opponents(100, { on: true, gap: 6 }, { on: true, gap: -20, done: false })).toEqual([
    { kind: 'pacer', s: 106, lane: 0.9, opacity: 1 }, { kind: 'ghost', s: 80, lane: 1.6, opacity: 1 }]);
  expect(opponents(100, off, { on: true, gap: 5, done: false })[0]!.lane).toBe(0.9);
  expect(opponents(100, off, { on: true, gap: 5, done: true })).toEqual([]);
});

test('live riders: across the start line, by jersey, faded when quiet, the nearest 5', () => {
  const [a] = opponents(995, off, off, [rider('a', 5, 2, true)], 1000);
  expect(a).toEqual({ kind: 'peer', s: 1005, lane: 2.3, opacity: 0.4, uid: 'a', name: 'a', jersey: 2 });
  const many = opponents(0, off, off, [600, 10, -20, 30, 40, 50, 400].map((s, i) => rider('r' + i, (s + 1000) % 1000, i % 6 + 1)), 1000);
  expect(many.map(o => o.s)).toEqual([10, -20, 30, 40, 50]);
  expect(opponents(0, off, off, [rider('x', 1, 99)], 1000)[0]!.jersey).toBe(6);
});

test('every line stays on the 7 m road, mirrored on the right', () => {
  for (const mine of [-1.75, 1.75]) for (const l of [0, 0.9, 1.6, ...JERSEY_LANE]) {
    expect(Math.abs(laneAt(mine, l))).toBeLessThanOrEqual(3.5);
    expect(laneAt(-mine, l)).toBeCloseTo(-laneAt(mine, l));
  }
  expect(laneAt(-1.75, 0.9)).toBeCloseTo(-0.85);
  expect(laneAt(0, 0.9)).toBeCloseTo(0.63);          // on the crown the pacer rides beside you, not through you
  const crown = JERSEY_LANE.map(l => laneAt(0, l));
  for (const x of crown) expect(Math.abs(x)).toBeLessThanOrEqual(3.2);
  expect(new Set(crown.map(x => x.toFixed(2))).size).toBe(JERSEY_LANE.length);     // every jersey on its own line
});

test('nearest live rider ahead and behind', () => {
  const list = opponents(100, { on: true, gap: 3 }, off, [rider('a', 130), rider('b', 90), rider('c', 160), rider('d', 50)], 1000);
  expect(nearestGaps(100, list)).toEqual({ ahead: 30, behind: -10 });
  expect(nearestGaps(100, [])).toEqual({ ahead: null, behind: null });
});
