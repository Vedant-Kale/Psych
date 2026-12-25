import { expect, test } from '@playwright/test';

// What every zone page shares: its skin, its place in the Skip the world bar, and no need for JavaScript. Axe runs in pages.spec.ts.
const skins = [
  { path: '/pitch/', label: 'Pitch', bg: 'rgb(16, 38, 26)' },
  { path: '/venue/', label: 'Venue', bg: 'rgb(15, 42, 47)' },
  { path: '/about/', label: 'About', bg: 'rgb(246, 241, 245)' },
  { path: '/study/', label: 'Study', bg: 'rgb(238, 244, 247)' },
];

for (const { path, label, bg } of skins) {
  test(`${path} wears its skin and the Skip the world bar links to it`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('body')).toHaveCSS('background-color', bg);
    await expect(page.getByRole('navigation', { name: 'Skip the world' }).getByRole('link', { name: label })).toHaveAttribute('href', path);
  });

  test(`${path} works without JavaScript`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await ctx.close();
  });
}
