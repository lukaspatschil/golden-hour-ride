import { describe, it, expect } from 'vitest';
import { GEAR_SAID, UP, DOWN, gearNumber, waitForMore } from './words';

const said = (s: string) => gearNumber(s.match(GEAR_SAID), 12);

describe('voice gear words', () => {
  it('reads a gear number in its many forms', () => {
    expect(said('gear four')).toBe(4);
    expect(said('gears to five')).toBe(5);
    expect(said('gear into 3')).toBe(3);
    expect(said('fourth gear')).toBe(4);
    expect(said('7')).toBe(7);
    expect(said('gear for')).toBe(4);
    expect(said('gear number twelve')).toBe(12);
    expect(said('nice weather')).toBeNull();
  });
  it('rejects gears out of range', () => {
    expect(said('gear 0')).toBeNull();
    expect(said('13')).toBeNull();
  });
  it('waits while "gear to" may still become a number', () => {
    expect(waitForMore('gear to', false)).toBe(true);
    expect(waitForMore('gear to', true)).toBe(false);
    expect(waitForMore('gear up', false)).toBe(false);
  });
  it('hears up and down, also misheard, but not inside other words', () => {
    for (const s of ['geared up', 'gear app', 'up one', 'up.', 'next gear']) expect(UP.test(s), s).toBe(true);
    for (const s of ['gears down', 'previous gear', 'down']) expect(DOWN.test(s), s).toBe(true);
    expect(UP.test('upstairs')).toBe(false);
    expect(UP.test('pick it up now')).toBe(false);
  });
});
