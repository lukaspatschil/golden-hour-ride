import { describe, it, expect } from 'vitest';
import { shouldShowTitle, formatRides, lastCourse } from './title-logic';

describe('title screen', () => {
  it('shows only on / without ride parameters', () => {
    expect(shouldShowTitle('')).toBe(true);
    expect(shouldShowTitle('?run=1')).toBe(true);
    for (const q of ['?course=leckhampton', '?theme=christmas', '?scenery', '?hills=30', '?join=x', '?controller', '?world=abcd', '?journey=highlands', '?challenge=downhill']) expect(shouldShowTitle(q)).toBe(false);
  });
  it('formats rides and finds the last course', () => {
    const rows = [
      { id: 'a', started_at: '2026-12-01T17:00:00Z', course_id: 'leckhampton', distance_m: 12345, duration_s: 1800 },
      { id: 'b', started_at: '2026-11-30T17:00:00Z', course_id: 'valley', distance_m: 40000, duration_s: 4000 },
      { id: 'c', started_at: '2026-11-29T17:00:00Z', course_id: 'valley', distance_m: 0, duration_s: 0 },
    ];
    expect(formatRides(rows)).toEqual([
      { id: 'a', day: '1 Dec', course: 'Leckhampton', km: '12.3 km', time: '30 min', kmh: '24.7 km/h' },
      { id: 'b', day: '30 Nov', course: 'Alps', km: '40.0 km', time: '1 h 06 min', kmh: '36.0 km/h' },
      { id: 'c', day: '29 Nov', course: 'Alps', km: '0.0 km', time: '0 min', kmh: '–' },
    ]);
    expect(lastCourse(rows)).toBe('leckhampton');
    expect(lastCourse([])).toBeNull();
  });
});
