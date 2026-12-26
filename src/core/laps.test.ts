import { describe, it, expect } from 'vitest';
import { LSTEP, lapCount, levelTable, timeAt, isBestLap, isTarget, newLap, advanceLap, quarterLine, gapLine, finishLine, lapResult, lapNote, levelSub, targetName } from './laps';

const flat = (len: number, y = 0) => new Array(lapCount(len) + 1).fill(y);

describe('levelTable', () => {
  const len = 1000, T = levelTable(flat(len), len, 170);
  it('starts at 0, only grows, and takes about len / speed', () => {
    expect(T[0]).toBe(0); expect(T).toHaveLength(lapCount(len) + 1);
    for (let i = 1; i < T.length; i++) expect(T[i]!).toBeGreaterThanOrEqual(T[i - 1]!);
    expect(T[T.length - 1]!).toBeGreaterThan(80); expect(T[T.length - 1]!).toBeLessThan(160);
  });
  it('is faster with more watts and slower uphill', () => {
    expect(levelTable(flat(len), len, 240).at(-1)!).toBeLessThan(T.at(-1)!);
    expect(levelTable(flat(len, 0.05), len, 170).at(-1)!).toBeGreaterThan(T.at(-1)!);
  });
  it('starts the kept lap at speed', () => expect(T[1]! - T[0]!).toBeLessThan(T[2]! - T[1]! + 0.01));
});

describe('timeAt', () => {
  const T = [0, 10, 20, 26];        // 60 m: two full steps and a short last one of 10 m
  it('reads splits and between them, and the short last step', () => {
    expect(timeAt(T, 0, 60)).toBe(0); expect(timeAt(T, LSTEP, 60)).toBe(10);
    expect(timeAt(T, 12.5, 60)).toBe(5); expect(timeAt(T, 55, 60)).toBe(23); expect(timeAt(T, 60, 60)).toBe(26);
  });
});

describe('isBestLap and isTarget', () => {
  it('needs a number time and one split per step', () => {
    expect(isBestLap({ t: 5, s: [0, 1, 2] }, 2)).toBe(true);
    expect(isBestLap({ t: 5, s: [0, 1] }, 2)).toBe(false);
    expect(isBestLap({ t: '5', s: [0, 1, 2] }, 2)).toBe(false);
    expect(isBestLap(null, 2)).toBe(false);
    expect(isBestLap({ t: 5, s: [0, null, 2] }, 2)).toBe(false);
  });
  it('knows the targets', () => { expect(isTarget('steady')).toBe(true); expect(isTarget('best')).toBe(true); expect(isTarget('fast')).toBe(false); });
});

describe('advanceLap', () => {
  const len = 100;
  const ride = (lap: ReturnType<typeof newLap>, from: number, to: number) => {
    const ev = []; for (let p = from; p !== to; p = (p + 1) % len) { const e = advanceLap(lap, p, 0.1, len); if (e) ev.push(e); } return ev;
  };
  it('times a lap round the line, says each quarter once, and starts the next', () => {
    const lap = newLap(true), ev = ride(lap, 0, 99);
    expect(ev.map(e => e.kind === 'quarter' ? e.q : e.kind)).toEqual([1, 2, 3]);
    advanceLap(lap, 99, 0.1, len);
    const f = advanceLap(lap, 0.5, 0.1, len);
    expect(f).toMatchObject({ kind: 'finish', n: 1 });
    expect(f && f.kind === 'finish' && f.splits).toHaveLength(lapCount(len) + 1);
    expect(lap.n).toBe(2); expect(lap.done).toHaveLength(1); expect(lap.t).toBe(0); expect(lap.live).toBe(true);
  });
  it('voids a lap on a jump, and the next crossing starts a fresh one', () => {
    const lap = newLap(true); advanceLap(lap, 10, 0.1, len); advanceLap(lap, 11, 0.1, len);
    advanceLap(lap, 60, 0.1, len); expect(lap.live).toBe(false);
    expect(advanceLap(lap, 99, 0.1, len)).toBeNull();     // 39 m on: still a jump
    advanceLap(lap, 99.5, 0.1, len); expect(advanceLap(lap, 0.2, 0.1, len)).toBeNull();
    expect(lap.live).toBe(true); expect(lap.done).toHaveLength(0);
  });
  it('a small step back is not a crossing', () => {
    const lap = newLap(true); advanceLap(lap, 1, 0.1, len); advanceLap(lap, 0.5, 0.1, len); advanceLap(lap, 99.8, 0.1, len);
    expect(lap.done).toHaveLength(0); expect(lap.live).toBe(true);
  });
});

describe('the words', () => {
  it('quarterLine', () => {
    expect(quarterLine(1, 5, 'Steady', 100)).toMatchObject({ a: 'A quarter round', b: '5 s ahead of Steady', gold: true });
    expect(quarterLine(2, 0.5, 'Steady', 100)).toMatchObject({ a: 'Halfway', b: 'Level with Steady', gold: true });
    expect(quarterLine(3, -10, 'Steady', 100)).toMatchObject({ b: '10 s to find', gold: false });
    expect(quarterLine(3, -90, 'Steady', 125)).toMatchObject({ b: '2:05 so far', gold: false });
  });
  it('gapLine', () => {
    for (const q of [gapLine(null, 100, 'x'), gapLine(5, 10, 'x'), gapLine(-61, 100, 'x')]) expect(q).toEqual({ text: '—', word: '', gold: false });
    expect(gapLine(4.4, 100, 'best lap')).toEqual({ text: '4 s', word: 'ahead of best lap', gold: true });
    expect(gapLine(-3, 100, 'best lap')).toEqual({ text: '3 s', word: 'behind best lap', gold: false });
    expect(gapLine(0.2, 100, 'x')).toEqual({ text: '—', word: 'level with x', gold: true });
  });
  it('finishLine', () => {
    expect(finishLine(400, null, null, 'off', '', 1)).toEqual({ a: 'Lap 1', b: '6:40', gold: false, hold: 6 });
    expect(finishLine(400, null, 500, 'steady', 'Steady', 1)).toMatchObject({ a: 'Lap 1 · 6:40', b: 'Your first lap here', gold: true });
    expect(finishLine(400, 410, 500, 'steady', 'Steady', 2).b).toBe('Your best here, by 10 s');
    expect(finishLine(400, 390, 500, 'steady', 'Steady', 2).b).toBe('100 s inside Steady');
    expect(finishLine(400, 390, 300, 'steady', 'Steady', 2)).toEqual({ a: 'Lap 2', b: '6:40', gold: false, hold: 8 });
    expect(finishLine(400, 390, 500, 'best', 'your best', 2).gold).toBe(false);
  });
  it('lapResult', () => {
    expect(lapResult([], null)).toBe('');
    expect(lapResult([432], 418)).toBe('Lap: 7:12. Your best here: 6:58');
    expect(lapResult([1, 2, 3, 4, 5, 6, 7, 8, 9], null)).toBe('Laps: ' + [2, 3, 4, 5, 6, 7, 8, 9].map(s => '0:0' + s).join(' · '));
  });
  it('lapNote, levelSub and targetName', () => {
    expect(lapNote('steady', 520, null)).toBe('Steady is a rider holding 170 watts all the way round, who laps here in 8:40.');
    expect(lapNote('off', null, 418)).toMatch(/^A rider at a steady power.*Your best lap here is 6:58\.$/);
    expect(lapNote('best', null, null)).toBe('');
    expect(levelSub('easy', null)).toBe('130 W'); expect(levelSub('best', 418)).toBe('6:58'); expect(levelSub('best', null)).toBe(''); expect(levelSub('off', 1)).toBe('');
    expect(targetName('best')).toBe('your best'); expect(targetName('strong')).toBe('Strong'); expect(targetName('off')).toBe('');
  });
});
