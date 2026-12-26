// The phone remote's relay. A phone posts a tap under the pairing code shown on the laptop;
// the laptop asks for taps newer than the last one it saw. Taps are dropped once they are a minute old.
// Plain Node (24+ runs this .ts as is), everything in memory: a restart only loses taps and states under a minute old
// to the rider. Run: `node remote/server/index.ts` (PORT, default 8790).
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';

const CODE = /^[a-z0-9]{6,12}$/, ACTION = /^(gear[+-]|weather(:[a-z]{3,12})?|pacer([+-]|:(on|off|wait|strict))?|stop|restart|hello|glance:(left|right)|look:(off|-?\d{1,3}:-?\d{1,3})|steer:-?\d{1,3}:[01])$/;   // look: whole degrees; steer: tilt in % and the brake; both clamped by the ride
const KEEP_MS = 60_000, STATE_KEEP_MS = 3_600_000;
const MAX_BODY = 2048, MAX_TAPS = 100, MAX_CODES = 10_000;

type Tap = { action: string; at: number };
type Pair = { taps: Tap[]; state: string | null; stateAt: number; seen: number };

export function newRelay(now: () => number = Date.now) {
  const pairs = new Map<string, Pair>();
  // a used pair moves to the end of the Map, so the first one is the least recently used
  const pair = (code: string): Pair => {
    const p = pairs.get(code) ?? { taps: [], state: null, stateAt: 0, seen: 0 };
    pairs.delete(code);
    if (pairs.size >= MAX_CODES) pairs.delete(pairs.keys().next().value!);
    pairs.set(code, p);
    p.seen = now();
    return p;
  };
  const fresh = (p: Pair) => { const t = now(); p.taps = p.taps.filter(x => t - x.at <= KEEP_MS); return p.taps; };

  return {
    /** forget pairs with no fresh tap: without a state after a minute idle, with one after an hour */
    sweep() {
      const t = now();
      for (const [code, p] of pairs) if (!fresh(p).length && t - p.seen > (p.state ? STATE_KEEP_MS : KEEP_MS)) pairs.delete(code);
    },
    size: () => pairs.size,
    /** one request; returns the JSON answer, or null for an unknown route */
    handle(method: string, path: string, query: URLSearchParams, body: unknown): unknown {
      const b = (body && typeof body === 'object' ? body : {}) as { code?: unknown; action?: unknown; state?: unknown };
      if (method === 'POST' && path === '/api/remote/tap') {
        if (typeof b.code !== 'string' || !CODE.test(b.code) || typeof b.action !== 'string' || !ACTION.test(b.action)) return { ok: false };
        const p = pair(b.code);
        const t = now();
        if (b.action.startsWith('steer:')) p.taps = p.taps.filter(x => !x.action.startsWith('steer:'));      // only the newest counts: eight a second would push out the gear taps
        const taps = fresh(p);
        taps.push({ action: b.action, at: t });
        if (taps.length > MAX_TAPS) taps.splice(0, taps.length - MAX_TAPS);
        return { ok: true, at: t };
      }
      if (method === 'POST' && path === '/api/remote/state') {
        const data = JSON.stringify(b.state ?? {});
        if (typeof b.code !== 'string' || !CODE.test(b.code) || data.length > 600) return { ok: false };
        const p = pair(b.code);
        p.state = data; p.stateAt = now();
        return { ok: true };
      }
      if (method === 'GET' && path === '/api/remote/state') {
        const code = query.get('code') ?? '', p = CODE.test(code) ? pairs.get(code) : undefined;
        return p?.state ? { state: JSON.parse(p.state), at: p.stateAt } : { state: null, at: 0 };
      }
      if (method === 'GET' && path === '/api/remote/poll') {
        const code = query.get('code') ?? '', after = Number(query.get('after') ?? 0), p = CODE.test(code) ? pairs.get(code) : undefined;
        if (p) p.seen = now();
        return { taps: p ? fresh(p).filter(x => x.at > after) : [], now: now() };
      }
      return null;
    },
  };
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > MAX_BODY) throw new Error('too large');
    chunks.push(c as Buffer);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'); } catch { return null; }
}

export function serve(port: number) {
  const relay = newRelay();
  setInterval(() => relay.sweep(), 10_000).unref();
  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body));
  };
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://relay');
    let body: unknown = null;
    if (req.method === 'POST') {
      try { body = await readBody(req); } catch { return send(res, 413, { ok: false }); }
    }
    const answer = relay.handle(req.method ?? 'GET', url.pathname, url.searchParams, body);
    send(res, answer ? 200 : 404, answer ?? { error: 'not found' });
  }).listen(port);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env['PORT'] ?? 8790);
  serve(port);
  console.log(`remote relay on :${port}`);
}
