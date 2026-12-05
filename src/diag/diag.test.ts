import { describe, it, expect, beforeEach } from 'vitest';
import { report, entries, clear, installGlobalHandlers, copyText, RING_SIZE } from './ring';
import { buildId } from './build-id';

beforeEach(clear);

describe('ring', () => {
  it('keeps errors, messages and bare events', () => {
    report('error', new TypeError('x is null'), 1); report('bluetooth', 'dropped', 2); report('storage', undefined, 3); report('odd', 42, 4);
    expect(entries()).toEqual([
      { t: 1, kind: 'error', msg: 'TypeError: x is null' }, { t: 2, kind: 'bluetooth', msg: 'dropped' },
      { t: 3, kind: 'storage', msg: '' }, { t: 4, kind: 'odd', msg: '42' }]);
  });
  it('keeps only the last 200', () => {
    for (let i = 0; i < RING_SIZE + 5; i++) report('n', String(i), i);
    const all = entries();
    expect(all).toHaveLength(RING_SIZE);
    expect(all[0]!.msg).toBe('5');
  });
  it('catches uncaught errors and rejections', () => {
    const target = new EventTarget();
    installGlobalHandlers(target);
    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('boom') }));
    target.dispatchEvent(Object.assign(new Event('error'), { message: 'Script error.' }));
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'nope' }));
    expect(entries().map(e => [e.kind, e.msg])).toEqual([['error', 'Error: boom'], ['error', 'Script error.'], ['unhandledrejection', 'nope']]);
  });
  it('folds a repeating event into one entry', () => {
    report('frame', new Error('x'), 1); report('frame', new Error('x'), 2); report('frame', new Error('x'), 3); report('frame', 'y', 4);
    expect(entries()).toEqual([{ t: 3, kind: 'frame', msg: 'Error: x', n: 3 }, { t: 4, kind: 'frame', msg: 'y' }]);
    expect(copyText('b')).toContain('frame Error: x (×3)');
  });
  it('copies as text under the build id', () => {
    report('storage', 'full', Date.UTC(2026, 11, 5, 17));
    expect(copyText('abc123')).toBe('Golden Hour Ride abc123\n2026-12-05T17:00:00.000Z storage full');
  });
});

describe('buildId', () => {
  it('is the value vite set, or dev', () => { expect(buildId('abc-2026')).toBe('abc-2026'); expect(buildId()).toBe('dev'); });
});
