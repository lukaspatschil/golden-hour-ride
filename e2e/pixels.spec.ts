import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, waitForFirstFrame } from './fixtures/test';
import { pixelsDiffer, settleScene } from './fixtures/pixels';

// Pixel diff for shared-code changes (docs/designs/wienerwald-realism.md, rule 4). Not in the gate.
//   OUT=dir npx playwright test --project=shots e2e/pixels.spec.ts    shoots every course into dir
//   REF=dir npx playwright test --project=shots e2e/pixels.spec.ts    shoots again and fails on any pixel that differs
const COURSES = ['valley', 'leckhampton', 'coast&calm', 'seasons', 'wienerwald'];
const SPOTS = [400, 6000];        // metres along: the start, and somewhere out on the course
test.setTimeout(600_000);

for (const c of COURSES) test(`pixels, ${c}`, async ({ page }) => {
  const out = process.env['OUT'], ref = process.env['REF'];
  test.skip(!out && !ref, 'set OUT or REF');
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto(`/?course=${c}&still`);
  await waitForFirstFrame(page);
  await page.keyboard.press('h');
  await settleScene(page, 3000);          // the verge grass builds a chunk a frame from one shared random sequence: let the start's chunks finish first, so every run builds the same ones in the same order
  for (const s of SPOTS) {
    await page.evaluate(s => { const r = (window as any).ride; r.s = s; r.v = 0; }, s);
    await settleScene(page);          // shadows and streamed textures catch up; nothing moves
    const png = await page.locator('#c').screenshot(), name = `${c.replace('&', '_')}_${s}.png`;
    if (out) { mkdirSync(out, { recursive: true }); writeFileSync(`${out}/${name}`, png); }
    else expect(await pixelsDiffer(page, png, readFileSync(`${ref}/${name}`)), name).toBe(0);
  }
});
