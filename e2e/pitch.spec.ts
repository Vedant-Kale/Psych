import { expect, test } from '@playwright/test';

test('pitch shows the captaincy story and what it achieved', async ({ page }) => {
  await page.goto('/pitch/');
  await expect(page).toHaveTitle('Pitch — PSYCH — Vedant Kale');
  const main = page.getByRole('main');
  await expect(main.locator('a[href="/palace/captaincy-college-final/"]')).toBeVisible();
  await expect(main.getByRole('list', { name: 'Achievements' }).getByRole('listitem')).toContainText(['Captain of the football team at Pillai College of Engineering', 'Won the inter-college football tournament as captain, final 4-3']);
});
