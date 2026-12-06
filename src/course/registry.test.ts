import { describe, it, expect } from 'vitest';
import { courseById, laneOf, COURSES } from './registry';

describe('registry', () => {
  it('finds a course by id and falls back to the valley', () => {
    expect(courseById('leckhampton').id).toBe('leckhampton');
    expect(laneOf(courseById('wienerwald'))).toBe(1.75);
    expect(courseById('seasons').scenery).toContain('seasons');
    expect(courseById('nowhere').id).toBe('valley');
    expect(courseById(null).id).toBe('valley');
  });
  it('puts the lane on the course side', () => {
    expect(laneOf(COURSES[0]!)).toBe(-1.75);
    expect(laneOf({ ...COURSES[0]!, side: 'right' })).toBe(1.75);
    expect(laneOf(courseById('coast'))).toBe(0);
    expect(courseById('coast').scenery).toContain('coast');
    expect(COURSES[1]!.id).toBe('coast');          // just under the Alps, as in the course menu
  });
});
