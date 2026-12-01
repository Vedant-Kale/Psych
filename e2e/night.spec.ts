import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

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

const clock = (page: Page) => page.getByRole('slider', { name: 'Clock' });
const topOf = (page: Page, id: string) => page.evaluate((i) => document.getElementById(i)!.getBoundingClientRect().top, id);

test('the keyboard moves the night through the clock', async ({ page }) => {
  await page.goto('/');
  await expect(clock(page)).toHaveAttribute('aria-valuetext', '18:00, The pitch');
  await clock(page).press('End');
  await expect(clock(page)).toHaveAttribute('aria-valuetext', 'Dawn, The horizon');
  await expect.poll(() => topOf(page, 'dawn')).toBeCloseTo(0, -1);
  await clock(page).press('Home');
  await expect(clock(page)).toHaveAttribute('aria-valuetext', '18:00, The pitch');
  await expect.poll(() => topOf(page, 'pitch')).toBeCloseTo(0, -1);
  for (let i = 0; i < 12; i++) await clock(page).press('ArrowRight'); // 12 steps of 15 minutes
  await expect(clock(page)).toHaveAttribute('aria-valuetext', '21:00, The bar');
  await expect.poll(() => topOf(page, 'bar')).toBeCloseTo(0, -1);
});

test('scrolling moves the clock', async ({ page }) => {
  await page.goto('/');
  await expect(clock(page)).toBeVisible();
  await page.evaluate(() => document.getElementById('desk')!.scrollIntoView({ block: 'start' }));
  // scrollIntoView stops short of the top by the page's scroll padding, so allow the step before the hour.
  await expect(clock(page)).toHaveAttribute('aria-valuetext', /^(00:45, The bar|01:00, The desk)$/);
  await page.evaluate(() => window.scrollTo(0, document.getElementById('desk')!.offsetTop));
  await expect(clock(page)).toHaveAttribute('aria-valuetext', '01:00, The desk');
});

test('dragging the clock moves the night', async ({ page }) => {
  await page.goto('/');
  const box = (await clock(page).boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 40, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(clock(page)).toHaveAttribute('aria-valuetext', 'Dawn, The horizon');
  await expect.poll(() => topOf(page, 'dawn')).toBeCloseTo(0, -1);
});

test('with reduced motion a jump between hours is a crossfade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(clock(page)).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { faded: boolean };
    const watch = () => {
      w.faded ||= document.getAnimations().some((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition'));
      requestAnimationFrame(watch);
    };
    watch();
  });
  await clock(page).press('End');
  await expect.poll(() => page.evaluate(() => (window as unknown as { faded: boolean }).faded)).toBe(true);
  await expect.poll(() => topOf(page, 'dawn')).toBeCloseTo(0, -1);
});

test('coming back to the night from another page brings it and its clock back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Skip to the facts' }).click();
  await expect(page).toHaveURL(/\/facts\/$/);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(HOURS);
  await clock(page).press('End');
  await expect(clock(page)).toHaveAttribute('aria-valuetext', 'Dawn, The horizon');
  expect(errors).toEqual([]);
});

for (const [screen, size, file] of [
  ['a wide screen', { width: 1280, height: 720 }, 'bar-wide.webp'],
  ['a phone', { width: 390, height: 844 }, 'bar-phone.webp'],
] as const) {
  test(`the 21:00 hour shows the rendered bar on ${screen}`, async ({ page, request }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    const image = page.getByRole('region', { name: HOURS[1]! }).locator('img');
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    const src = await image.evaluate((i: HTMLImageElement) => i.currentSrc);
    expect(src).toContain(`/night/${file}`);
    // Decorative: the hour's words already say what the scene is.
    await expect(image).toHaveAttribute('alt', '');
    expect((await (await request.get(src)).body()).byteLength).toBeLessThan(250 * 1024);
  });
}

test('the credits name the free assets and the tool the bar was made with', async ({ page }) => {
  await page.goto('/influences/');
  await expect(page.getByRole('link', { name: 'Poly Haven' })).toHaveAttribute('href', 'https://polyhaven.com');
  await expect(page.getByRole('link', { name: 'Blender' })).toBeVisible();
});
