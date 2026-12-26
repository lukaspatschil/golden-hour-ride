import { test as base, expect, type Page } from '@playwright/test';
import { installBluetoothFake, type TrainerKind } from './bluetooth';
import { newFakeServer, routeFakeSupabase, routeFakeRealtime, sessionStorageItems, type FakeServer } from './fake-supabase';

export { expect };

type Options = {
  /** localStorage set before the page's own scripts run; null leaves it empty (a first visit). */
  storage: Record<string, string> | null;
  /** A fake Bluetooth trainer in navigator.bluetooth, or none (the browser's own, which finds nothing in tests). */
  bt: 'none' | TrainerKind;
  /** gate: start signed in to the fake Supabase (a session in localStorage, as after login) */
  session: boolean;
  /** Faded buttons ignore clicks, as for a rider. Off by default: Playwright clicks without moving the mouse, so a test idle for 3 s could not click them. */
  idleBlocksClicks: boolean;
};
type Fixtures = { pageErrors: Error[]; blockOtherHosts: void; server: FakeServer };

// the phone shifter's QR code comes from cdnjs; nothing else may leave the machine, but the local Supabase in `net`
const ALLOWED = ['cdnjs.cloudflare.com', ...(process.env['NET'] ? ['127.0.0.1:55421'] : [])];

export const test = base.extend<Options & Fixtures>({
  storage: [{ 'golden-hour-ride-welcomed': '1' }, { option: true }],
  bt: ['none', { option: true }],
  session: [true, { option: true }],
  idleBlocksClicks: [false, { option: true }],
  // gate: the fake Supabase's store, for the test to read and change
  server: async ({}, use) => use(newFakeServer()),

  blockOtherHosts: [async ({ context, baseURL }, use) => {
    const own = new URL(baseURL!).host;
    await context.route('**/*', route => {
      const host = new URL(route.request().url()).host;
      return host === own || ALLOWED.includes(host) ? route.continue() : route.abort('blockedbyclient');
    });
    await use();
  }, { auto: true }],

  pageErrors: [async ({ page }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', e => errors.push(e));
    await use(errors);
  }, { auto: true }],

  page: async ({ page, storage, bt, baseURL, session, server, idleBlocksClicks }, use, info) => {
    if (bt !== 'none') await page.addInitScript(installBluetoothFake, bt);
    if (!idleBlocksClicks) await page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(
      document.createElement('style'), { textContent: 'body.nocursor #place, body.nocursor #ctl > * { pointer-events: auto !important; }' }))));
    const gate = info.project.name !== 'net';          // gate and shots: the fake Supabase, signed in
    if (gate) { await routeFakeSupabase(page, server); await routeFakeRealtime(page, server); }
    if (gate && session) storage = { ...storage, ...sessionStorageItems() };
    // seed once per test, so a reload sees what the page itself saved, not the fixture again
    await page.addInitScript(([items, origin]) => {
      if (location.origin !== origin) return;
      if (sessionStorage.getItem('e2e-seeded')) return;
      sessionStorage.setItem('e2e-seeded', '1');
      localStorage.clear();
      for (const [k, v] of Object.entries(items ?? {})) localStorage.setItem(k, v);
    }, [storage, new URL(baseURL!).origin] as const);
    await use(page);
  },
});

/** Waits for the ride's first rendered frame (the loading cover fades) and returns the page's performance.now() at that point. */
export async function waitForFirstFrame(page: Page): Promise<number> {
  const handle = await page.waitForFunction(() => {
    const l = document.getElementById('loading');
    return (!l || l.style.opacity === '0') && performance.now();
  }, null, { timeout: 60_000, polling: 50 });
  return (await handle.jsonValue()) as number;
}
