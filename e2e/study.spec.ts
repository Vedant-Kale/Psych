import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('study shows the degree in progress and links to influences', async ({ page }) => {
  await page.goto('/study/');
  await expect(page).toHaveTitle('Study — PSYCH — Vedant Kale');
  await expect(page.getByRole('list', { name: 'Education' })).toContainText('Master of Artificial Intelligence, RMIT University');
  await expect(page.getByRole('list', { name: 'Education' })).toContainText('in progress');
  await expect(page.getByRole('main').getByRole('link', { name: 'influences page' })).toHaveAttribute('href', '/influences/');
});

test('study wears the morning skin and the Skip the world bar links to it', async ({ page }) => {
  await page.goto('/study/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(238, 244, 247)');
  await expect(page.getByRole('navigation', { name: 'Skip the world' }).getByRole('link', { name: 'Study' })).toHaveAttribute('href', '/study/');
});

test('study works without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/study/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await ctx.close();
});

test('axe finds no violations on /study/', async ({ page }) => {
  await page.goto('/study/');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations).toEqual([]);
});
