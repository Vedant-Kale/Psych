import { expect, test } from '@playwright/test';

test('about says who he is and lists exactly the owner-given hobbies', async ({ page }) => {
  await page.goto('/about/');
  await expect(page).toHaveTitle('About — PSYCH — Vedant Kale');
  await expect(page.getByRole('main')).toContainText('Vedant Kale');
  const hobbies = await page.getByRole('list', { name: 'Hobbies' }).getByRole('listitem').allInnerTexts();
  expect(hobbies).toEqual(['football', 'movies', 'reading', 'music', 'driving', 'adventures', 'painting', 'philosophy', 'gym', 'psychology', 'physics', 'maths']);
});
