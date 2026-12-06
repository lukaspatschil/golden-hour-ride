import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures/test';

// The gate must test this checkout's build (build-e2e/), not some other server on the port.
test('der Testserver liefert den Build dieses Checkouts aus', async ({ page }) => {
  expect(await (await page.request.get('/')).text()).toBe(readFileSync('build-e2e/index.html', 'utf8'));
});
