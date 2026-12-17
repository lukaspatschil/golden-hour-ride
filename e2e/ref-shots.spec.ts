import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test, waitForFirstFrame } from './fixtures/test';
import { settleScene } from './fixtures/pixels';

// The realism plan's yardstick (docs/designs/wienerwald-realism.md, Phase 0), not in the gate:
//   COURSE=<id> OUT=dir npx playwright test --project=shots e2e/ref-shots.spec.ts      (COURSE: wienerwald if unset)
//   python3 tools/ref_photos.py <id> --sheet dir          photo or orthophoto left, game right: dir/index.html
// Every 500 m point from tools/courses/<id>.photos.json looking ahead, then the course's fixed look viewpoints
// (`views` in tools/courses/<id>.json: yaw degrees left of the road (minus = right), pitch degrees up), fixed in Phase 0
// and kept for every phase.
const COURSE = process.env['COURSE'] ?? 'wienerwald';
test.setTimeout(1_200_000);

test(`reference shots, ${COURSE}`, async ({ page }) => {
  const out = process.env['OUT'];
  test.skip(!out, 'set OUT');
  mkdirSync(out!, { recursive: true });
  const pts = (JSON.parse(readFileSync(`tools/courses/${COURSE}.photos.json`, 'utf8')) as { points: { km: number }[] }).points;
  const views = (JSON.parse(readFileSync(`tools/courses/${COURSE}.json`, 'utf8')) as { views?: { name: string; km: number; yaw: number; pitch: number }[] }).views ?? [];
  const shots = [...pts.map(p => [`km-${p.km.toFixed(3)}`, p.km, 0, 0] as const), ...views.map(v => [v.name, v.km, v.yaw, v.pitch] as const)];
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/?course=${COURSE}`);
  await waitForFirstFrame(page);
  await page.keyboard.press('h');
  for (const [name, km, yaw, pitch] of shots) {
    const look = () => page.evaluate(([s, y, p]) => { const r = (window as any).ride; r.s = s; r.v = 0; r.lookTo?.(y || p ? y : null, p); }, [km * 1000, yaw, pitch]);
    await look(); await settleScene(page);
    await look(); await page.waitForTimeout(1000);          // the phone's look lets go after 2.5 s of quiet: ask again
    writeFileSync(`${out}/${name}.png`, await page.screenshot());
  }
  writeFileSync(`${out}/shots.json`, JSON.stringify(shots));
});
