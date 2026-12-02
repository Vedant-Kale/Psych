import { expect, test } from '@playwright/test';

// Low-tier guard only: the composer passes at medium and high are not measured.
// The detailed route must stay cheap enough for a phone: draw calls and triangles per whole frame, sampled along the route.
const MAX_CALLS = 250;
const MAX_TRIANGLES = 300_000;

test('?route: draw calls and triangles stay inside the budget along the whole route', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?route&tier=low');
  await page.locator('.night-world[data-ready]').waitFor({ state: 'attached', timeout: 30_000 });
  const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  expect(height, 'the page scrolls').toBeGreaterThan(0);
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
  const maxCalls = Math.max(...seen.map((s) => s.calls));
  const maxTriangles = Math.max(...seen.map((s) => s.triangles));
  // Guard against passing vacuously: a stalled canvas reports 0, and a stuck scroll repeats one value.
  expect(maxCalls, 'canvas is drawing').toBeGreaterThan(0);
  expect(maxTriangles, 'canvas is drawing').toBeGreaterThan(0);
  expect(new Set(seen.map((s) => s.triangles)).size, 'samples vary along the route').toBeGreaterThan(1);
  expect(maxCalls, 'draw calls').toBeLessThanOrEqual(MAX_CALLS);
  expect(maxTriangles, 'triangles').toBeLessThanOrEqual(MAX_TRIANGLES);
});
