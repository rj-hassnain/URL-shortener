const { test, expect } = require('@playwright/test');

test('homepage loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('LinkSnap');
});

test('can shorten a valid URL', async ({ page }) => {
  await page.goto('/');
  await page.fill('#url', 'https://example.com/some/long/path');
  await page.click('#shorten');
  await expect(page.locator('#result')).toContainText('Short link:');
});

test('rejects invalid URL', async ({ page }) => {
  await page.goto('/');
  await page.fill('#url', 'not-a-url');
  await page.click('#shorten');
  await expect(page.locator('#result')).toContainText('Invalid URL');
});

test('health endpoint is ok', async ({ request }) => {
  const r = await request.get('/health');
  expect(r.ok()).toBeTruthy();
});
