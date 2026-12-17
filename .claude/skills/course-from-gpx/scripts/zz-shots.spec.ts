import { test, waitForFirstFrame } from './fixtures/test';
import { settleScene } from './fixtures/pixels';
// Screenshots along a course (course-from-gpx skill). Copy to e2e/zz-shots.spec.ts, never commit it there. COURSE=<id> SHOTS="km[:yaw[:pitch]],..." OUT=dir
type ShotRide = { s: number; v: number; lookTo?: (yaw: number | null, pitch: number) => void };
const out = process.env['OUT'] ?? '/tmp/shots';
const shots = (process.env['SHOTS'] ?? '0.5,3,6').split(',');
test.setTimeout(600_000);
test('shots', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?course=' + (process.env['COURSE'] ?? 'wienerwald'));
  await waitForFirstFrame(page);
  await page.keyboard.press('h');
  for (const sh of shots) {
    const [km, yaw, pitch] = sh.split(':').map(Number);
    const look = () => page.evaluate(({ s, y, p }) => {
      const r = (window as Window & { ride: ShotRide }).ride;
      r.s = s; r.v = 0; r.lookTo?.(y || null, p);
    }, { s: km! * 1000, y: yaw ?? 0, p: pitch ?? 0 });
    await look(); await settleScene(page); await look(); await page.waitForTimeout(1000);
    await page.screenshot({ path: `${out}/${sh.replace(/:/g, '_')}.png` });
  }
});
