/** The one place that knows the courses. */
export interface CourseEntry {
  id: string;
  /** display name */ name: string;
  /** must equal `version` in course.json */ version: number;
  /** where course.json lives, relative to the page */ dataUrl: string;
  /** the side of the road you ride on */ side: 'left' | 'right' | 'middle';
  /** what the scene adds: sheep (and hay stooks), quarry-smoke, chalets (the Christmas look), seasons (each lap one season), coast (the headland in a storm), town (every mapped house), forest (denser woods with conifers), vines (vineyard rows) */ scenery: string[];
  /** text for the ride log */ region: string;
}

export const COURSES: readonly CourseEntry[] = [
  { id: 'valley', name: 'the valley', version: 1, dataUrl: 'courses/valley/course.json', side: 'left', scenery: ['chalets'], region: 'Alps' },
  { id: 'coast', name: 'the Atlantic Coast', version: 1, dataUrl: 'courses/coast/course.json', side: 'middle', scenery: ['coast'], region: 'Atlantic Coast' },
  { id: 'leckhampton', name: 'Leckhampton Hill', version: 1, dataUrl: 'courses/leckhampton/course.json', side: 'left',
    scenery: ['sheep', 'quarry-smoke'], region: 'Leckhampton' },
  { id: 'wienerwald', name: 'Wienerwald', version: 11, dataUrl: 'courses/wienerwald/course.json', side: 'right', scenery: ['town', 'forest', 'vines'], region: 'Wienerwald' },
  { id: 'seasons', name: 'The Four Seasons', version: 1, dataUrl: 'courses/seasons/course.json', side: 'left', scenery: ['seasons'], region: 'The Four Seasons' },
];

/** The course for a ?course= value; anything unknown (or none) is the valley. */
export const courseById = (id: string | null): CourseEntry => COURSES.find(c => c.id === id) ?? COURSES[0]!;

/** Where you ride across the road's middle, m: left is negative; on the coast you have the road to yourself and ride its crown. */
export const laneOf = (c: CourseEntry): number => c.side === 'middle' ? 0 : c.side === 'left' ? -1.75 : 1.75;
