import { expect, test } from 'vitest';
import { opponents } from './opponents';

test('lists the riders who are on, at their gap from you', () => {
  const off = { on: false, gap: 0, done: false };
  expect(opponents(100, off, off)).toEqual([]);
  expect(opponents(100, { on: true, gap: 6 }, { on: true, gap: -20, done: false })).toEqual([{ kind: 'pacer', s: 106 }, { kind: 'ghost', s: 80 }]);
  expect(opponents(100, off, { on: true, gap: 5, done: true })).toEqual([]);
});
