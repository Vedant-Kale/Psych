import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const projects = readdirSync('content/projects')
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const fm = readFileSync(`content/projects/${f}`, 'utf8');
    const field = (k: string) => fm.match(new RegExp(`^${k}: (.+)$`, 'm'))?.[1]?.trim() ?? '';
    return { slug: field('slug'), title: field('title'), status: field('status') };
  });

test('desk lists every project with its status, and links the Palace and the Order', async ({ page }) => {
  await page.goto('/desk/');
  await expect(page).toHaveTitle('Desk — PSYCH — Vedant Kale');
  const main = page.getByRole('main');
  for (const p of projects) {
    const item = main.getByRole('listitem').filter({ has: page.getByRole('link', { name: p.title }) });
    await expect(item.getByText(p.status, { exact: true })).toBeVisible();
    await expect(item.getByRole('link', { name: p.title })).toHaveAttribute('href', `/projects/${p.slug}/`);
  }
  await expect(main.getByRole('link', { name: /why bars light amber/i })).toHaveAttribute('href', '/palace/why-bars-light-amber/');
  await expect(main.getByRole('link', { name: /order/i }).first()).toHaveAttribute('href', '/order/');
});

test('desk wears the night skin and the Skip the world bar links to it', async ({ page }) => {
  await page.goto('/desk/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 10, 8)');
  await expect(page.getByRole('navigation', { name: 'Skip the world' }).getByRole('link', { name: 'Desk' })).toHaveAttribute('href', '/desk/');
});

test('desk works without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/desk/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: projects[0]!.title })).toBeVisible();
  await ctx.close();
});

test('axe finds no violations on /desk/', async ({ page }) => {
  await page.goto('/desk/');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations).toEqual([]);
});
