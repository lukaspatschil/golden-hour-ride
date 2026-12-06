// The real local Supabase, for the `net` project (npm run verify:net). Accounts are made through the admin API with the
// CLI's service key, read from `supabase status`. Plain fetch: only src/net/client.ts imports supabase-js.
import { execSync } from 'node:child_process';
import type { Page } from '@playwright/test';

export const API = 'http://127.0.0.1:55421';
const env = Object.fromEntries(execSync('npx supabase status -o env', { encoding: 'utf8' }).split('\n')
  .map(l => l.match(/^(\w+)="?(.*?)"?$/)).filter(m => m !== null).map(m => [m[1], m[2]]));
export const ANON_KEY = env['ANON_KEY']!, SERVICE_KEY = env['SERVICE_ROLE_KEY']!;
const admin = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' };

/** A new confirmed account, as the author makes one in Studio. */
export async function createUser(password: string): Promise<{ id: string; email: string }> {
  const email = `rider-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const res = await fetch(`${API}/auth/v1/admin/users`, { method: 'POST', headers: admin, body: JSON.stringify({ email, password, email_confirm: true }) });
  if (!res.ok) throw new Error(`admin create user: ${res.status} ${await res.text()}`);
  return { id: ((await res.json()) as { id: string }).id, email };
}

/** Read with the service key, past RLS: a table query or a Storage path. */
export async function serviceGet(path: string): Promise<Response> {
  return fetch(API + path, { headers: admin });
}

/** Sign in through the page's sign-in panel. */
export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.locator('#login-email').fill(email);
  await page.locator('#login-pw').fill(password);
  await page.locator('#login-go').click();
}

/** A rider's access token, for calling the API as them. */
export async function tokenFor(email: string, password: string): Promise<string> {
  const res = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return ((await res.json()) as { access_token: string }).access_token;
}

/** A bare Realtime socket as some signed-in rider (protocol 1.0.0, JSON both ways), for sending what the app never would. */
export async function rawRealtime(token: string): Promise<{ join(topic: string, presenceKey?: string, priv?: boolean): Promise<string>; push(topic: string, event: string, payload: unknown): void; close(): void }> {
  const ws = new WebSocket(`${API.replace('http', 'ws')}/realtime/v1/websocket?apikey=${ANON_KEY}&vsn=1.0.0`);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let ref = 0;
  const replies = new Map<string, (status: string) => void>(), joined = new Map<string, string>();
  ws.onmessage = e => { const m = JSON.parse(String(e.data)) as { ref: string; event: string; payload: { status?: string } }; if (m.event === 'phx_reply') replies.get(m.ref)?.(m.payload.status ?? ''); };
  // a push carries the ref of its topic's join, or the server drops it
  const send = (topic: string, event: string, payload: unknown) => {
    const r = String(++ref);
    if (event === 'phx_join') joined.set(topic, r);
    ws.send(JSON.stringify({ topic: 'realtime:' + topic, event, payload, ref: r, join_ref: joined.get(topic) ?? r })); return r;
  };
  return {
    join: (topic, key = '', priv = true) => new Promise(done => replies.set(send(topic, 'phx_join',
      { config: { broadcast: { self: false, ack: false }, presence: { key, enabled: !!key }, private: priv }, access_token: token }), done)),
    push: (topic, event, payload) => void send(topic, event, payload),
    close: () => ws.close(),
  };
}
