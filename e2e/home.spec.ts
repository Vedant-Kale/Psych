import { expect, test } from '@playwright/test';
import { zones } from '../lib/zones.ts';

test('the hero names me, says one line and links all five zones and the fast path', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vedant Kale');
  const main = page.getByRole('main');
  await expect(main.getByRole('paragraph').first()).not.toBeEmpty();
  for (const z of zones) await expect(main.getByRole('link', { name: z.label, exact: true })).toHaveAttribute('href', z.path);
  await expect(main.getByRole('link', { name: 'Facts', exact: true })).toHaveAttribute('href', '/facts/');
});

test('the hero reads with JavaScript off', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.close();
});

test('the hero fits a narrow phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('the page names an icon that loads, so the browser logs no missing favicon', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="icon"]').first().getAttribute('href');
  expect((await request.get(href!)).status()).toBe(200);
});

test('the credits name the free assets and the tool the bar was made with', async ({ page }) => {
  await page.goto('/influences/');
  await expect(page.getByRole('link', { name: 'Poly Haven' })).toHaveAttribute('href', 'https://polyhaven.com');
  await expect(page.getByRole('link', { name: 'Blender' })).toBeVisible();
});
