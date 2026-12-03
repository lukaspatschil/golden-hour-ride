/** What a browser that has ridden before holds today, in exactly the formats index.html writes. */
const ghost = (t: string, step: number) => JSON.stringify({ t, d: Array.from({ length: 400 }, (_, i) => i * step) });

export const legacyStorage: Record<string, string> = {
  // the ride log: t when it began, c the course, m metres, s seconds
  'golden-hour-ride-log': JSON.stringify([
    { t: '2026-11-02T17:00:00.000Z', c: 'valley', m: 12000, s: 1500 },
    { t: '2026-11-09T17:00:00.000Z', c: 'leckhampton', m: 8500, s: 1800 },
    { t: '2026-11-16T17:00:00.000Z', c: 'valley', m: 20500, s: 2700 },
  ]),
  // the fastest ride per course: metres ridden at each whole second (8 m/s is 28.8 km/h)
  'golden-hour-ride-ghost-valley': ghost('2026-11-16T17:00:00.000Z', 8),
  'golden-hour-ride-ghost-leckhampton': ghost('2026-11-09T17:00:00.000Z', 7),
  'golden-hour-ride-hills': '70',
  'golden-hour-ride-trainer': JSON.stringify({ id: 'fake-trainer-1', name: 'Fake Kickr' }),
  'golden-hour-ride-welcomed': '1',
};
