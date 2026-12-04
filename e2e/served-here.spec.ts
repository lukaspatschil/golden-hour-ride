import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures/test';

// The gate must test the files deploy.sh publishes: this checkout's build/, not some other server on the port.
test.skip(process.env.TARGET === 'live', 'the live site is not this checkout');
test('der Testserver liefert den Build dieses Checkouts aus', async ({ page }) => {
  expect(await (await page.request.get('/')).text()).toBe(readFileSync('build/index.html', 'utf8'));
});
