import { test, expect } from './fixtures/test';

// The gate must test the files deploy.sh publishes: this checkout, not some other server on the port.
test.skip(process.env.TARGET === 'live', 'the live site has no e2e/ folder');
test('der Testserver liefert diesen Checkout aus', async ({ page }) => {
  expect((await page.request.get('/e2e/served-here.spec.ts')).status()).toBe(200);
});
