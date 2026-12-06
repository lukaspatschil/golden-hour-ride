import { describe, it, expect } from 'vitest';
import { GEAR_SAID, UP, DOWN, gearNumber, waitForMore, MUSIC_OFF, MUSIC_ON } from './words';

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
    expect(said('gears to')).toBe(2);
  });
  it('acts on a partial only once it cannot grow into another command', () => {
    // what the browser hears bit by bit: only the last, longer phrase is acted on
    for (const [parts, act] of [[['start', 'start over'], 'start over'], [['harder', 'harder gear'], 'harder gear'], [['easier', 'easier gear'], 'easier gear']] as const) {
      const acted = [...parts.map(p => [p, false] as const), [parts[parts.length - 1]!, true] as const].find(([h, fin]) => !waitForMore(h, fin))![0];
      expect(acted).toBe(act);
    }
    expect(waitForMore('rain', false)).toBe(false);
    expect(waitForMore('start', true)).toBe(false);
  });
  it('hears up and down, also misheard, but not inside other words', () => {
    for (const s of ['geared up', 'gear app', 'up one', 'up.', 'next gear']) expect(UP.test(s), s).toBe(true);
    for (const s of ['gears down', 'previous gear', 'down']) expect(DOWN.test(s), s).toBe(true);
    expect(UP.test('upstairs')).toBe(false);
    expect(UP.test('pick it up now')).toBe(false);
  });
});

describe('music words', () => {
  const which = (h: string) => MUSIC_OFF.test(h) ? 'off' : MUSIC_ON.test(h) ? 'on' : null;
  it('hears off before on, and on only when meant', () => {
    for (const h of ['music off', 'turn off the music', 'turn the music off', 'stop the music', 'no music', 'less music', 'music down', 'mute music']) expect(which(h)).toBe('off');
    for (const h of ['music', 'music on', 'play music', 'play some music', 'turn on the music']) expect(which(h)).toBe('on');
    for (const h of ['i like this music a lot', 'harder']) expect(which(h)).toBeNull();
  });
});
