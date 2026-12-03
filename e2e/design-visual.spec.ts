// M2 only: the panels must look pixel for pixel the same before and after the colours move into CSS variables.
// Take the baseline with --update-snapshots on the old CSS, then run it on the new one. Deleted once M2 is done.
import { test, expect, waitForFirstFrame } from './fixtures/test';

const style = '#c, #hud { visibility: hidden !important; } * { transition: none !important; backdrop-filter: none !important; caret-color: transparent !important; }';

test('Panels sehen nach der Umstellung gleich aus', async ({ page }) => {
  await page.route('**/api/remote/**', route => route.fulfill({ json: {} }));
  await page.goto('/');
  await waitForFirstFrame(page);
  await page.addScriptTag({ url: '/remote/remote-laptop.js' });
  await page.addStyleTag({ content: style });   // the screenshot option did not hide the scene, so the panels' backdrop kept moving
  const shot = (sel: string, name: string, mask: string[] = []) =>
    expect(page.locator(sel)).toHaveScreenshot(name, { threshold: 0, maxDiffPixels: 0, mask: mask.map(m => page.locator(m)) });

  await page.locator('#menubtn').click();
  await shot('#menu', 'menu.png');
  await page.locator('#logbtn').click();
  await shot('#log', 'log.png');
  await page.evaluate(() => { document.getElementById('log')!.hidden = true; document.getElementById('menu')!.hidden = false; });
  await page.locator('#helpbtn').click();
  await shot('#help', 'help.png');

  await page.evaluate(() => { for (const id of ['menu', 'help', 'log']) document.getElementById(id)!.hidden = true; });
  await page.locator('#devbtn').click();
  await shot('#devices', 'devices.png');
  await page.locator('#rm-btn').click();
  await shot('#rm-panel', 'shifter.png', ['#rm-qr', '#rm-url']);
  await page.locator('#rm-close').click();

  await page.evaluate(() => { const r = (window as any).ride; r.time = 400; r.dist = 2800; document.getElementById('devices')!.hidden = true; });
  await page.locator('#menubtn').click();
  await page.locator('#stop').click();
  await shot('#done', 'done.png', ['#done .stats b']);
});
