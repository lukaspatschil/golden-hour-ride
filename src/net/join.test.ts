import { expect, test } from 'vitest';
import { joinCheck, joinLink, parseJoin, joinStart, joinCorrect } from './join';
import { ingest, type Pos } from './peers';

const A = '00000000-0000-4000-8000-0000000000a1', L = 1000, COURSES = [{ id: 'valley', version: 1 }];
const peer = (o: Partial<Pos> = {}, at = 0) => ingest(undefined, { v: 1, uid: A, c: 'valley', cv: 1, s: 500, spd: 10, w: 200, src: 'trainer', seq: 1, ...o }, at, L);

test('the button is blocked, with a reason, for a quiet rider, another version or an unknown course', () => {
  expect(joinCheck(peer(), 1000, COURSES)).toBeNull();
  expect(joinCheck(undefined, 1000, COURSES)).toBe('not riding');
  expect(joinCheck(peer(), 6000, COURSES)).toBe('stale');
  expect(joinCheck(peer({ cv: 2 }), 1000, COURSES)).toBe('other version');
  expect(joinCheck(peer({ c: 'mars' }), 1000, COURSES)).toBe('unknown course');
});

test('the link carries course, rider, place, speed and arrival time, and reads back', () => {
  const link = joinLink(peer({}, 1234.4));
  expect(link).toBe(`?course=valley&join=${A}&s=500.0&spd=10.00&at=1234`);
  expect(parseJoin(link)).toEqual({ uid: A, s: 500, spd: 10, at: 1234 });
  expect(joinLink(peer({ c: 'seasons', y: 3.25 }, 0))).toMatch(/&season=3\.250$/);   // the Four Seasons: their season
  expect(parseJoin('?course=valley')).toBeNull();
  expect(parseJoin(`?join=${A}&s=x&spd=1&at=1`)).toBeNull();
  expect(parseJoin(`?join=not-a-uid&s=1&spd=1&at=1`)).toBeNull();
  expect(parseJoin(`?join=${A}&spd=1&at=1`)).toBeNull();
  expect(parseJoin(`?join=${A}&s=1e9&spd=500&at=1`)).toEqual({ uid: A, s: 1e6, spd: 30, at: 1 });
});

test('start 5 m behind where they should be, at most 2 s on, across the start line both ways', () => {
  expect(joinStart({ uid: A, s: 500, spd: 10, at: 0 }, 1000, L)).toBe(505);
  expect(joinStart({ uid: A, s: 500, spd: 10, at: 0 }, 60_000, L)).toBe(515);
  expect(joinStart({ uid: A, s: 2, spd: 0, at: 0 }, 0, L)).toBe(997);          // just after the line: start just before it
  expect(joinStart({ uid: A, s: 995, spd: 10, at: 0 }, 1000, L)).toBe(0);       // just before it: start on it
});

test('one correction, only when more than 20 m off, across the line', () => {
  expect(joinCorrect(495, peer(), 0, L)).toBeNull();
  expect(joinCorrect(475, peer(), 0, L)).toBeNull();
  expect(joinCorrect(474, peer(), 0, L)).toBe(495);
  expect(joinCorrect(990, peer({ s: 30, spd: 0 }), 0, L)).toBe(25);
  expect(joinCorrect(20, peer({ s: 30, spd: 0 }), 0, L)).toBeNull();
});
