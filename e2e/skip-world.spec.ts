import { expect, test } from '@playwright/test';

for (const path of ['/', '/facts/', '/order/', '/privacy/']) {
  test(`"Skip the world" bar is on ${path} and leads to the facts`, async ({ page }) => {
    await page.goto(path);
    const bar = page.getByRole('navigation', { name: 'Skip the world' });
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('link', { name: 'Facts' })).toHaveAttribute('href', '/facts/');
  });
}

test('the facts page wears the light facts skin, and other pages keep the desk skin', async ({ page }) => {
  await page.goto('/facts/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.goto('/privacy/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 10, 8)');
});
