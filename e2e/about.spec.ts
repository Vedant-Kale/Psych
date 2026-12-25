import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('about says who he is and lists exactly the owner-given hobbies', async ({ page }) => {
  await page.goto('/about/');
  await expect(page).toHaveTitle('About — PSYCH — Vedant Kale');
  await expect(page.getByRole('main')).toContainText('Vedant Kale');
  const hobbies = await page.getByRole('list', { name: 'Hobbies' }).getByRole('listitem').allInnerTexts();
  expect(hobbies).toEqual(['football', 'movies', 'reading', 'music', 'driving', 'adventures', 'painting', 'philosophy', 'gym', 'psychology', 'physics', 'maths']);
});

test('about wears the dawn skin and the Skip the world bar links to it', async ({ page }) => {
  await page.goto('/about/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(246, 241, 245)');
  await expect(page.getByRole('navigation', { name: 'Skip the world' }).getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about/');
});

test('about works without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/about/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await ctx.close();
});

test('axe finds no violations on /about/', async ({ page }) => {
  await page.goto('/about/');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations).toEqual([]);
});
