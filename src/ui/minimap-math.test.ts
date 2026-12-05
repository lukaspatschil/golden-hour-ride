import { expect, test } from 'vitest';
import { fitMap, toMap } from './minimap-math';

test('a wide loop fills the width, is centred in height, north up', () => {
  const f = fitMap([{ x: -100, z: -25 }, { x: 100, z: 25 }], 140, 10);
  expect(toMap(f, -100, 0)).toEqual([10, 70]);
  expect(toMap(f, 100, 0)).toEqual([130, 70]);
  expect(toMap(f, 0, -25)[1]).toBeCloseTo(55);      // north (smaller z) is higher up
  expect(toMap(f, 0, 25)[1]).toBeCloseTo(85);
});

test('a tall loop fills the height; a single point does not divide by zero', () => {
  const f = fitMap([{ x: 0, z: 0 }, { x: 10, z: 100 }], 120, 0);
  expect(toMap(f, 0, 0)).toEqual([54, 0]);
  expect(toMap(f, 10, 100)).toEqual([66, 120]);
  expect(toMap(fitMap([{ x: 5, z: 5 }], 100, 10), 5, 5)).toEqual([50, 50]);
});
