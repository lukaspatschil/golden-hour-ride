// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { legacyStorage } from '../../e2e/fixtures/storage';
import { KEYS, ghostKey } from './keys';
import { loadHills, saveHills, loadTrainer, saveTrainer, loadHr, saveHr, firstVisit, loadSound, saveSound } from './prefs';
import { loadLog, saveLogRide, clearLog, LOG_MAX } from './log';
import { loadGhost, saveGhost } from './ghost';
import { loadBestLap, saveBestLap, loadLapTarget, saveLapTarget } from './laps';
import { entries, clear } from '../diag/ring';

beforeEach(() => { localStorage.clear(); clear(); for (const [k, v] of Object.entries(legacyStorage)) localStorage.setItem(k, v); });
afterEach(() => vi.restoreAllMocks());

describe('laps', () => {
  it('round-trips the best lap per course, and drops a wrong one', () => {
    expect(loadBestLap('valley', 2)).toBeNull();
    saveBestLap('valley', { t: 50, s: [0, 25, 50] });
    expect(loadBestLap('valley', 2)).toEqual({ t: 50, s: [0, 25, 50] });
    expect(loadBestLap('valley', 3)).toBeNull();
    localStorage.setItem('golden-hour-ride-lap-valley', '{bad');
    expect(loadBestLap('valley', 2)).toBeNull();
  });
  it('round-trips the lap target, junk is off', () => {
    expect(loadLapTarget()).toBe('off');
    saveLapTarget('steady'); expect(loadLapTarget()).toBe('steady');
    localStorage.setItem(KEYS.lapTarget, 'fast'); expect(loadLapTarget()).toBe('off');
  });
});

describe('sound', () => {
  it('defaults, keeps fields of the right type, round-trips', () => {
    expect(KEYS.sound).toBe('golden-hour-ride-sound');
    expect(loadSound()).toEqual({ world: true, music: false, wv: 0.6, mv: 0.5 });
    localStorage.setItem(KEYS.sound, '{"world":false,"music":"yes","wv":0.3}');
    expect(loadSound()).toEqual({ world: false, music: false, wv: 0.3, mv: 0.5 });
    localStorage.setItem(KEYS.sound, '{"wv":7,"mv":-1}'); expect(loadSound()).toMatchObject({ wv: 1, mv: 0 });
    saveSound({ world: true, music: true, wv: 0.2, mv: 0.9 }); expect(loadSound()).toEqual({ world: true, music: true, wv: 0.2, mv: 0.9 });
  });
});

describe('keys', () => {
  it('are the ones browsers already hold', () => {
    for (const k of Object.keys(legacyStorage)) expect([...Object.values(KEYS), ghostKey('valley'), ghostKey('leckhampton')]).toContain(k);
    expect(KEYS.auth).toBe('golden-hour-ride-auth'); expect(KEYS.hr).toBe('golden-hour-ride-hr');
  });
});

describe('prefs', () => {
  it('reads the kept hills, and ?hills= over them, within 0 to 100', () => {
    expect(loadHills(null)).toBe(0.7);
    expect(loadHills('')).toBe(0.7);
    expect(loadHills('30')).toBe(0.3);
    expect(loadHills('500')).toBe(1);
    localStorage.removeItem(KEYS.hills);
    expect(loadHills('x')).toBe(0.5);
  });
  it('round-trips hills and trainer', () => {
    saveHills(40); expect(loadHills(null)).toBe(0.4);
    expect(loadTrainer()).toEqual({ id: 'fake-trainer-1', name: 'Fake Kickr' });
    saveTrainer({ id: 'b', name: '' }); expect(loadTrainer()).toEqual({ id: 'b', name: '' });
    expect(loadHr()).toBeNull(); saveHr({ id: 'h', name: 'Strap' }); expect(loadHr()).toEqual({ id: 'h', name: 'Strap' });
  });
  it('says first visit once', () => {
    expect(firstVisit()).toBe(false);
    localStorage.removeItem(KEYS.welcomed);
    expect(firstVisit()).toBe(true);
    expect(firstVisit()).toBe(false);
  });
});

describe('log', () => {
  it('reads the old log and writes it back the same', () => {
    const log = loadLog();
    expect(log).toHaveLength(3);
    localStorage.clear();
    for (const r of log) saveLogRide(r);
    expect(localStorage.getItem(KEYS.log)).toBe(legacyStorage[KEYS.log]);
  });
  it('updates a ride by its start time, rounds seconds, and keeps the last 300', () => {
    saveLogRide({ t: 'x', c: 'valley', m: 200, s: 10.4 });
    saveLogRide({ t: 'x', c: 'valley', m: 300, s: 20.6 });
    expect(loadLog().at(-1)).toEqual({ t: 'x', c: 'valley', m: 300, s: 21 });
    expect(loadLog()).toHaveLength(4);
    for (let i = 0; i < LOG_MAX + 10; i++) saveLogRide({ t: String(i), c: 'valley', m: 100, s: 1 });
    expect(loadLog()).toHaveLength(LOG_MAX);
  });
  it('clears, and reads anything else as empty', () => {
    clearLog(); expect(loadLog()).toEqual([]);
    localStorage.setItem(KEYS.log, '{"not":"a list"}'); expect(loadLog()).toEqual([]);
    localStorage.setItem(KEYS.log, '{broken'); expect(loadLog()).toEqual([]);
    expect(entries().map(e => e.kind)).toEqual(['storage']);
  });
});

describe('ghost', () => {
  it('reads the old ghost and writes it back the same', () => {
    const g = loadGhost('valley')!;
    expect(g.t).toBe('2026-11-16T17:00:00.000Z');
    localStorage.clear(); saveGhost('valley', g);
    expect(localStorage.getItem(ghostKey('valley'))).toBe(legacyStorage[ghostKey('valley')]);
    expect(loadGhost('wienerwald')).toBeNull();
  });
});

describe('a browser that will not store', () => {
  it('reports each failure and throws nothing', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError'); });
    vi.spyOn(localStorage, 'removeItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError'); });
    expect(saveHills(10)).toBe(false);
    expect(saveLogRide({ t: 'y', c: 'valley', m: 500, s: 60 })).toBe(false);
    expect(saveGhost('valley', { t: 'y', d: [] })).toBe(false);
    expect(firstVisit()).toBe(false);
    expect(loadHills(null)).toBe(0.5);
    expect(() => clearLog()).not.toThrow();
    expect(entries().length).toBeGreaterThanOrEqual(6);
    expect(entries().every(e => e.kind === 'storage')).toBe(true);
  });
});

