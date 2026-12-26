import { describe, expect, it } from 'vitest';
import { newRelay, serve } from './index';

const q = (s = '') => new URLSearchParams(s);

describe('remote relay', () => {
  it('hands a tap to the laptop once and keeps it a minute', () => {
    let t = 1000;
    const r = newRelay(() => t);
    expect(r.handle('POST', '/api/remote/tap', q(), { code: 'abc123', action: 'gear+' })).toEqual({ ok: true, at: 1000 });
    expect(r.handle('GET', '/api/remote/poll', q('code=abc123&after=0'), null)).toEqual({ taps: [{ action: 'gear+', at: 1000 }], now: 1000 });
    expect(r.handle('GET', '/api/remote/poll', q('code=abc123&after=1000'), null)).toEqual({ taps: [], now: 1000 });
    expect(r.handle('GET', '/api/remote/poll', q('code=zzz999'), null)).toEqual({ taps: [], now: 1000 });
    t += 60_001;
    expect(r.handle('GET', '/api/remote/poll', q('code=abc123'), null)).toEqual({ taps: [], now: t });
  });

  it('refuses bad codes, actions and big states', () => {
    const r = newRelay(() => 1);
    for (const body of [null, 'x', { code: 'AB', action: 'gear+' }, { code: 'abc123', action: 'rm -rf' }, { code: 'abc123', action: 5 },
      { code: 'abc123', action: 'look:1000:0' }, { code: 'abc123', action: 'look:1.5:2' }, { code: 'abc123', action: 'look:on' }, { code: 'abc123', action: 'glance:up' }])
      expect(r.handle('POST', '/api/remote/tap', q(), body)).toEqual({ ok: false });
    expect(r.handle('POST', '/api/remote/state', q(), { code: 'abc123', state: 'x'.repeat(700) })).toEqual({ ok: false });
    expect(r.handle('GET', '/api/remote/poll', q('code=../etc'), null)).toEqual({ taps: [], now: 1 });
    expect(r.handle('GET', '/api/remote/nope', q(), null)).toBeNull();
    expect(r.size()).toBe(0);
  });

  it('takes the look actions', () => {
    const r = newRelay(() => 1);
    for (const action of ['glance:left', 'glance:right', 'look:off', 'look:-105:40', 'look:0:-30'])
      expect(r.handle('POST', '/api/remote/tap', q(), { code: 'abc123', action })).toEqual({ ok: true, at: 1 });
  });

  it('takes steering from the phone and keeps only its newest', () => {
    let t = 0;
    const r = newRelay(() => ++t);
    for (const action of ['steer:1000:1', 'steer:1:2', 'steer:-35', 'steer:a:1']) expect(r.handle('POST', '/api/remote/tap', q(), { code: 'abc123', action })).toEqual({ ok: false });
    r.handle('POST', '/api/remote/tap', q(), { code: 'abc123', action: 'gear+' });
    for (let i = 0; i < 150; i++) expect(r.handle('POST', '/api/remote/tap', q(), { code: 'abc123', action: `steer:${i % 2 ? '-' : ''}${i % 101}:${i % 2}` })).toMatchObject({ ok: true });
    expect((r.handle('GET', '/api/remote/poll', q('code=abc123'), null) as { taps: { action: string }[] }).taps.map(x => x.action)).toEqual(['gear+', 'steer:-48:1']);
  });

  it('keeps only the newest 100 taps of a code', () => {
    let t = 0;
    const r = newRelay(() => ++t);
    for (let i = 0; i < 150; i++) r.handle('POST', '/api/remote/tap', q(), { code: 'abc123', action: 'gear-' });
    expect((r.handle('GET', '/api/remote/poll', q('code=abc123'), null) as { taps: unknown[] }).taps).toHaveLength(100);
  });

  it('evicts the least recently used code when full and forgets idle codes after a minute', () => {
    let t = 1;
    const r = newRelay(() => t);
    r.handle('POST', '/api/remote/tap', q(), { code: 'keep00', action: 'hello' });
    for (let i = 0; i < 10_000; i++) {
      r.handle('POST', '/api/remote/tap', q(), { code: 'f' + String(i).padStart(6, '0'), action: 'hello' });
      if (i === 5000) r.handle('POST', '/api/remote/tap', q(), { code: 'keep00', action: 'gear+' });
    }
    expect(r.size()).toBe(10_000);
    expect(r.handle('POST', '/api/remote/tap', q(), { code: 'newone', action: 'hello' })).toMatchObject({ ok: true });
    expect((r.handle('GET', '/api/remote/poll', q('code=keep00'), null) as { taps: unknown[] }).taps).toHaveLength(2);
    expect((r.handle('GET', '/api/remote/poll', q('code=f000000'), null) as { taps: unknown[] }).taps).toHaveLength(0);
    t = 60_002; r.sweep();
    expect(r.size()).toBe(0);
  });

  it('passes the laptop state to the phone and sweeps idle pairs', () => {
    let t = 5;
    const r = newRelay(() => t);
    expect(r.handle('GET', '/api/remote/state', q('code=abc123'), null)).toEqual({ state: null, at: 0 });
    expect(r.handle('POST', '/api/remote/state', q(), { code: 'abc123', state: { gear: 3 } })).toEqual({ ok: true });
    expect(r.handle('GET', '/api/remote/state', q('code=abc123'), null)).toEqual({ state: { gear: 3 }, at: 5 });
    t += 3_600_001; r.sweep();
    expect(r.size()).toBe(0);
  });

  it('serves HTTP and refuses an oversized body', async () => {
    const server = serve(0);
    await new Promise(ok => server.once('listening', ok));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const post = (body: string) => fetch(base + '/api/remote/tap', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    expect(await (await post(JSON.stringify({ code: 'abc123', action: 'stop' }))).json()).toMatchObject({ ok: true });
    expect((await (await fetch(base + '/api/remote/poll?code=abc123&after=0')).json()).taps).toHaveLength(1);
    expect((await post('x'.repeat(5000))).status).toBe(413);
    expect((await fetch(base + '/other')).status).toBe(404);
    server.close();
  });
});
