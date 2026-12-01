import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const HOURS = ['18:00 The pitch', '21:00 The bar', '01:00 The desk', '05:00 The coffee walk', 'Dawn The horizon'];

/** Read a frontmatter field straight from content/, so the page can't drift from the source. */
const field = (file: string, key: string) =>
  readFileSync(`content/${file}`, 'utf8').match(new RegExp(`^${key}: (.+)$`, 'm'))![1]!.trim();

test('the night shows all five hours in order', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(HOURS);
});

test('what each hour says about me comes from the content', async ({ page }) => {
  await page.goto('/');
  const hour = (name: string) => page.getByRole('region', { name });
  await expect(hour(HOURS[0]!)).toContainText(field('posts/captaincy-college-final.md', 'summary'));
  await expect(hour(HOURS[1]!)).toContainText(field('posts/busy-saturday-two-floors.md', 'summary'));
  await expect(hour(HOURS[2]!).getByRole('link', { name: field('projects/expense-track.md', 'title') })).toHaveAttribute(
    'href',
    '/projects/expense-track/',
  );
  // Dawn lists work by its true status: the project that is building and the one that is only planned.
  await expect(hour(HOURS[4]!).getByRole('listitem').filter({ hasText: 'expense-track-agent' })).toContainText('building');
  await expect(hour(HOURS[4]!).getByRole('listitem').filter({ hasText: field('roadmap/orion.yaml', 'title') })).toContainText(
    'planned',
  );
});

test('"Skip to the facts" stays on screen at the end of the night and reaches /facts/', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const skip = page.getByRole('link', { name: 'Skip to the facts' });
  await expect(skip).toBeInViewport({ ratio: 1 });
  await skip.click();
  await expect(page).toHaveURL(/\/facts\/$/);
});

test('the whole night reads with JavaScript off', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/');
  for (const name of HOURS) await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Skip to the facts' })).toBeVisible();
  await page.close();
});

test('the page names an icon that loads, so the browser logs no missing favicon', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="icon"]').first().getAttribute('href');
  expect((await request.get(href!)).status()).toBe(200);
});

test('the night fits a narrow phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
