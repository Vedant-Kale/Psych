import { expect, test } from '@playwright/test';

// The detailed route must stay cheap enough for a phone: draw calls and triangles per whole frame, sampled along the route.
const MAX_CALLS = 250;
const MAX_TRIANGLES = 300_000;

test('?route: draw calls and triangles stay inside the budget along the whole route', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?route&tier=low');
  await page.locator('.night-world[data-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const seen: { i: number; calls: number; triangles: number }[] = [];
  for (let i = 0; i <= 12; i++) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round((height * i) / 12));
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => {
      const w = window as unknown as { __nightInfo?: { render: { calls: number; triangles: number } } };
      return w.__nightInfo ? { calls: w.__nightInfo.render.calls, triangles: w.__nightInfo.render.triangles } : null;
    });
    expect(info, 'window.__nightInfo is exposed on ?route').not.toBeNull();
    seen.push({ i, ...info! });
  }
  console.log('route budget samples', JSON.stringify(seen));
  expect(Math.max(...seen.map((s) => s.calls)), 'draw calls').toBeLessThanOrEqual(MAX_CALLS);
  expect(Math.max(...seen.map((s) => s.triangles)), 'triangles').toBeLessThanOrEqual(MAX_TRIANGLES);
});
