import { describe, it, expect, vi } from 'vitest';
import { DeviceConnection, type ConnectionOptions, type Remembered, RETRIES, rejoinDue } from './connection';

interface Dev { id: string; name?: string }
const a: Dev = { id: 'a', name: 'Kickr' }, b: Dev = { id: 'b' };

function setup(o: Partial<ConnectionOptions<Dev>> = {}) {
  let t = 0, kept: Remembered | null = null;
  const states: string[] = [], sleeps: number[] = [];
  const conn: DeviceConnection<Dev> = new DeviceConnection<Dev>({
    use: async d => conn.connected(d),
    memory: { get: () => kept, set: v => { kept = v; } },
    onState: s => states.push(s),
    sleep: async ms => { sleeps.push(ms); },
    now: () => t,
    ...o,
  });
  return { conn, states, sleeps, tick: (ms: number) => { t += ms; }, kept: () => kept };
}

describe('DeviceConnection', () => {
  it('passes a reading only while live', () => {
    const { conn, tick } = setup();
    expect(conn.reading(72)).toBeNull();
    conn.connected(a); expect(conn.reading(72)).toBe(72);
    tick(3001); expect(conn.reading(72)).toBeNull();
    conn.data(); expect(conn.reading(null)).toBeNull();
  });
  it('goes idle → connecting → live and remembers the device', () => {
    const { conn, states, kept } = setup();
    expect(conn.state).toBe('idle');
    conn.connecting(); conn.connected(a);
    expect(states).toEqual(['connecting', 'live']);
    expect(kept()).toEqual({ id: 'a', name: 'Kickr' });
    expect(conn.dev).toBe(a); expect(conn.known).toBe(a);
  });
  it('remembers a device without a name with an empty one', () => {
    const { conn, kept } = setup(); conn.connected(b);
    expect(kept()).toEqual({ id: 'b', name: '' });
  });
  it('goes stale after 3 s without data and live again with data', () => {
    const { conn, tick } = setup();
    conn.connected(a);
    tick(3000); expect(conn.check()).toBe('live');
    tick(1); expect(conn.check()).toBe('stale');
    expect(conn.lastDataAt).toBe(0);
    conn.data(); expect(conn.state).toBe('live'); expect(conn.lastDataAt).toBe(3001);
    conn.data(); expect(conn.state).toBe('live');
  });
  it('rejoins a lost device after one wait of 2.5 s', async () => {
    const { conn, states, sleeps } = setup();
    conn.connected(a); conn.lost();
    expect(conn.dev).toBeNull(); expect(conn.state).toBe('idle');
    await conn.rejoin(a);
    expect(sleeps).toEqual([2500]);
    expect(states.slice(-3)).toEqual(['idle', 'retrying', 'live']);
    expect(conn.tries).toBe(0);
  });
  it('tries 6 times, then fails', async () => {
    const onError = vi.fn();
    const { conn, states, sleeps } = setup({ use: () => Promise.reject(new Error('asleep')), onError });
    conn.connected(a); conn.lost();
    await conn.rejoin(a);
    expect(sleeps).toHaveLength(RETRIES);
    expect(onError).toHaveBeenCalledTimes(RETRIES);
    expect(states.at(-1)).toBe('failed');
  });
  it('stops retrying when a click takes over', async () => {
    const { conn, sleeps } = setup({ use: () => Promise.reject(new Error('asleep')) });
    conn.connected(a); conn.lost(); conn.takeOver();
    await conn.rejoin(a);
    expect(sleeps).toEqual([]);
    expect(conn.state).toBe('failed');
  });
  it('stops when another device was picked or connected during the wait', async () => {
    const s1 = setup();
    s1.conn.connected(a); s1.conn.lost();
    const p1 = s1.conn.rejoin(a); s1.conn.known = b; await p1;
    expect(s1.conn.state).toBe('retrying');
    const use = vi.fn();
    const s2 = setup({ use, sleep: async () => { s2.conn.connected(b); } });
    s2.conn.connected(a); s2.conn.lost();
    await s2.conn.rejoin(a);
    expect(use).not.toHaveBeenCalled();
    expect(s2.conn.dev).toBe(b);
  });
  it('lists the known device, then the remembered one first among the browser\'s', async () => {
    const c: Dev = { id: 'c' };
    const { conn } = setup({ getDevices: async () => [b, c, a] });
    conn.connected(c); conn.known = null;
    expect((await conn.candidates()).map(d => d.id)).toEqual(['c', 'b', 'a']);
    conn.known = a;
    expect((await conn.candidates()).map(d => d.id)).toEqual(['c', 'a', 'b']);
  });
  it('carries on without the browser list when it fails or is missing', async () => {
    const onError = vi.fn();
    const { conn } = setup({ getDevices: () => Promise.reject(new Error('no')), onError });
    expect(await conn.candidates()).toEqual([]);
    expect(onError).toHaveBeenCalled();
    const plain = setup().conn; plain.known = a;
    expect(await plain.candidates()).toEqual([a]);
    expect(plain.remembered()).toBeNull();
  });
  it('uses the real clock and timer by default', async () => {
    vi.useFakeTimers();
    const conn = new DeviceConnection<Dev>({ use: async () => {}, memory: { get: () => null, set: () => {} } });
    conn.known = a;
    const p = conn.rejoin(a);
    await vi.advanceTimersByTimeAsync(2500);
    await p;
    expect(conn.tries).toBe(1);
    vi.useRealTimers();
  });
});

describe('rejoin after a page change', () => {
  it('is due only for a flag from the last 2 minutes', () => {
    const n = 1_000_000;
    expect(rejoinDue(null, n)).toBe(false);
    expect(rejoinDue('abc', n)).toBe(false);
    expect(rejoinDue(String(n - 1000), n)).toBe(true);
    expect(rejoinDue(String(n - 120_001), n)).toBe(false);
    expect(rejoinDue(String(n + 1000), n)).toBe(false);
  });
  it('tries the allowed devices up to three times, 1.5 s apart', async () => {
    let calls = 0;
    const s = setup({ getDevices: async () => [a], use: async d => { if (++calls < 3) throw new Error('busy'); s.conn.connected(d); } });
    expect(await s.conn.rejoinAfterLoad()).toBe(true);
    expect(s.sleeps).toEqual([1500, 1500]);
  });
  it('gives up after three rounds, and with nothing allowed', async () => {
    const s = setup({ getDevices: async () => [a], use: async () => { throw new Error('gone'); } });
    expect(await s.conn.rejoinAfterLoad()).toBe(false);
    expect(await setup().conn.rejoinAfterLoad()).toBe(false);
  });
});
