import { test as base, expect, type Page } from '@playwright/test';
import { installBluetoothFake, type TrainerKind } from './bluetooth';

export { expect };

type Options = {
  /** localStorage set before the page's own scripts run; null leaves it empty (a first visit). */
  storage: Record<string, string> | null;
  /** A fake Bluetooth trainer in navigator.bluetooth, or none (the browser's own, which finds nothing in tests). */
  bt: 'none' | TrainerKind;
};
type Fixtures = { pageErrors: Error[]; blockOtherHosts: void };

// three.js comes from jsDelivr until M3, the phone shifter's QR code from cdnjs; nothing else may leave the machine
const ALLOWED = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com'];

export const test = base.extend<Options & Fixtures>({
  storage: [{ 'golden-hour-ride-welcomed': '1' }, { option: true }],
  bt: ['none', { option: true }],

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

  page: async ({ page, storage, bt, baseURL }, use) => {
    if (bt !== 'none') await page.addInitScript(installBluetoothFake, bt);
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
