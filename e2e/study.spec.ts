import { expect, test } from '@playwright/test';

test('study shows the degree in progress and links to influences', async ({ page }) => {
  await page.goto('/study/');
  await expect(page).toHaveTitle('Study — PSYCH — Vedant Kale');
  await expect(page.getByRole('list', { name: 'Education' })).toContainText('Master of Artificial Intelligence, RMIT University');
  await expect(page.getByRole('list', { name: 'Education' })).toContainText('in progress');
  await expect(page.getByRole('main').getByRole('link', { name: 'influences page' })).toHaveAttribute('href', '/influences/');
});
