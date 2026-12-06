import { describe, it, expect } from 'vitest';
import { streamLines, streamFromQuery, type StreamIn } from './stream-text';

const base: StreamIn = { name: 'Lukas', place: 'Alps', lap: 2, power: 220.4, v: 10, grade: 3, lapGap: null, ghost: null, pacer: null };

describe('streamLines', () => {
  it('joins name, place and lap', () => {
    expect(streamLines(base)[0]).toBe('Lukas · Alps · Lap 2');
    expect(streamLines({ ...base, name: '', lap: null })[0]).toBe('Alps');
  });
  it('signs the grade', () => {
    expect(streamLines(base)[1]).toBe('220 W · 36 km/h · +3.0 %');
    expect(streamLines({ ...base, grade: -1.24 })[1]).toBe('220 W · 36 km/h · -1.2 %');
  });
  it('words the lap gap, before ghost and pacer', () => {
    const l = (text: string) => streamLines({ ...base, lapGap: { text, name: 'Steady' }, ghost: 5, pacer: 3 })[1];
    expect(l('+4 s')).toContain('4 s ahead of Steady');
    expect(l('−12 s')).toContain('12 s behind Steady');
    expect(l('0 s')).toContain('level with Steady');
    expect(l('—')).toContain('−5 s ghost');
  });
  it('falls back to the pacer, or no gap', () => {
    expect(streamLines({ ...base, pacer: -3 })[1]).toContain('+3 s pacer');
    expect(streamLines(base)[1].split(' · ')).toHaveLength(3);
  });
});

describe('streamFromQuery', () => {
  const kept = { on: false, name: 'Old' };
  it('keeps the stored choice without the param', () => expect(streamFromQuery(null, kept)).toBe(kept));
  it('turns on, with or without a name', () => {
    expect(streamFromQuery('', kept)).toEqual({ on: true, name: 'Old' });
    expect(streamFromQuery('x'.repeat(30), kept).name).toHaveLength(24);
  });
  it('turns off with off, false or 0', () => {
    for (const q of ['off', 'FALSE', '0']) expect(streamFromQuery(q, { on: true, name: 'A' })).toEqual({ on: false, name: 'A' });
  });
});
