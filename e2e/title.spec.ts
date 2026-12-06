import { test, expect, waitForFirstFrame } from './fixtures/test';
import { addRide, USER, PASSWORD } from './fixtures/fake-supabase';

// CUJ 6: the title screen on a bare /.
test.describe('abgemeldet', () => {
  test.use({ session: false });
  test('/ zeigt das Login; falsches Passwort, dann richtig', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#login-email')).toBeVisible();
    // typing is not a shortcut: H would hide the screen, M open the menu, 1 change the weather
    await page.locator('#login-email').pressSequentially('hm1');
    await expect(page.locator('#title')).toBeVisible();
    await expect(page.locator('#menu')).toBeHidden();
    await expect(page.locator('#wx .on')).toHaveText('Golden');
    await page.locator('#login-email').fill(USER.email);
    await page.locator('#login-pw').fill('wrong');
    await page.locator('#login-go').click();
    await expect(page.locator('#login-msg')).toHaveText('Wrong email or password');
    await page.locator('#login-pw').fill(PASSWORD);
    await page.locator('#login-go').click();
    await expect(page.locator('#title')).toContainText('Your rides appear here.');
    await expect(page.locator('#t-name')).toHaveValue('anna');
  });
  test('Login blockiert nie: ohne Anmeldung fahren', async ({ page }) => {
    await page.goto('/');
    await waitForFirstFrame(page);
    await page.locator('#login-skip').click();
    await expect(page.locator('#title')).toBeHidden();
    const d = await page.evaluate(() => (window as any).ride.dist);
    await expect.poll(() => page.evaluate(() => (window as any).ride.dist)).toBeGreaterThan(d);
  });
});

test('mit Sitzung und 5 Fahrten: Liste, Ride again, Profil', async ({ page, server }) => {
  for (let i = 1; i <= 5; i++) addRide(server, `00000000-0000-4000-8000-00000000000${i}`, i === 5 ? 'leckhampton' : 'valley', `2026-12-0${i}T17:00:00.000Z`, 600, 7);
  await page.goto('/');
  await expect(page.locator('#t-rides tr')).toHaveCount(5);
  await expect(page.locator('#t-rides tr').first()).toContainText('5 Dec');
  await expect(page.locator('#netdot')).toHaveClass(/\bok\b/);
  await expect(page.locator('#t-name')).toHaveValue('anna');
  await page.locator('#t-name').fill('Anna');
  await page.locator('#t-save').click();
  await expect.poll(() => server.profile.display_name).toBe('Anna');
  await page.locator('#t-again').click();
  await expect(page).toHaveURL(/\?course=leckhampton$/);
  await expect(page.locator('#title')).toBeHidden();
});

test('/?course=leckhampton zeigt keinen Titelbildschirm', async ({ page }) => {
  await page.goto('/?course=leckhampton');
  await waitForFirstFrame(page);
  await expect(page.locator('#title')).toBeHidden();
});

test('Server nicht erreichbar: Hinweis, Retry, offline fahren', async ({ page, server }) => {
  server.down = true;
  await page.goto('/');
  await expect(page.locator('#title')).toContainText('Server not reachable');
  await expect(page.locator('#netdot')).toHaveClass(/\bwarn\b/);
  server.down = false;
  await page.locator('#t-retry').click();
  await expect(page.locator('#title')).toContainText('Your rides appear here.');
  server.down = true;
  await page.reload();
  await page.locator('#t-offline').click();
  await expect(page.locator('#title')).toBeHidden();
  const d = await page.evaluate(() => (window as any).ride.dist);
  await expect.poll(() => page.evaluate(() => (window as any).ride.dist)).toBeGreaterThan(d);
});
