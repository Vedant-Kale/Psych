import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('pitch shows the captaincy story and what it achieved', async ({ page }) => {
  await page.goto('/pitch/');
  await expect(page).toHaveTitle('Pitch — PSYCH — Vedant Kale');
  const main = page.getByRole('main');
  await expect(main.locator('a[href="/palace/captaincy-college-final/"]')).toBeVisible();
  await expect(main.getByRole('list', { name: 'Achievements' }).getByRole('listitem')).toContainText(['Won the inter-college football tournament as captain, final 4-3']);
});

test('pitch wears the golden-dusk skin and the Skip the world bar links to it', async ({ page }) => {
  await page.goto('/pitch/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(16, 38, 26)');
  await expect(page.getByRole('navigation', { name: 'Skip the world' }).getByRole('link', { name: 'Pitch' })).toHaveAttribute('href', '/pitch/');
});

test('pitch works without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/pitch/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await ctx.close();
});

test('axe finds no violations on /pitch/', async ({ page }) => {
  await page.goto('/pitch/');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations).toEqual([]);
});
