import { expect, test } from '@playwright/test';

test('venue leads with the zoo, stadium and hotel roles, then the usher roles', async ({ page }) => {
  await page.goto('/venue/');
  await expect(page).toHaveTitle('Venue — PSYCH — Vedant Kale');
  const roles = await page.getByRole('list', { name: 'Roles' }).getByRole('listitem').allInnerTexts();
  expect(roles[0]).toContain('Melbourne Zoo');
  expect(roles[1]).toContain('stadiums');
  expect(roles[2]).toContain('Garden State Hotel');
  expect(roles[2]).toContain('bartender');
  expect(roles.length).toBe(6);
  expect(roles[5]).toBe('Food and beverage attendant at Delaware North, Melbourne Cricket Ground and Marvel Stadium, starting January 2027');
});

test('venue links the bar and events posts', async ({ page }) => {
  await page.goto('/venue/');
  const main = page.getByRole('main');
  for (const slug of ['why-bars-light-amber', 'zoo-function-welcome', 'busy-saturday-two-floors']) {
    await expect(main.locator(`a[href="/palace/${slug}/"]`)).toBeVisible();
  }
});
