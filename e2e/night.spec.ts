import { readdirSync, readFileSync, statSync } from 'node:fs';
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

const SETS = ['pitch', 'bar', 'desk', 'walk', 'dawn'] as const;

for (const [screen, size, layout] of [
  ['a wide screen', { width: 1280, height: 720 }, 'wide'],
  ['a phone', { width: 390, height: 844 }, 'phone'],
] as const) {
  test(`every hour has its rendered picture on ${screen}`, async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(size);
    await page.goto('/');
    for (const [i, set] of SETS.entries()) {
      const image = page.getByRole('region', { name: HOURS[i]! }).locator('img');
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
      const src = await image.evaluate((el: HTMLImageElement) => el.currentSrc);
      expect(src).toContain(`/night/${set}-${layout}.webp`);
      // Decorative: the hour's words already say what the scene is.
      await expect(image).toHaveAttribute('alt', '');
      expect((await (await request.get(src)).body()).byteLength).toBeLessThan(250 * 1024);
    }
  });
}

test('the credits name the free assets and the tool the bar was made with', async ({ page }) => {
  await page.goto('/influences/');
  await expect(page.getByRole('link', { name: 'Poly Haven' })).toHaveAttribute('href', 'https://polyhaven.com');
  await expect(page.getByRole('link', { name: 'Blender' })).toBeVisible();
  for (const name of ['three.js', 'React Three Fiber', 'postprocessing']) await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
});

// ---- the night in 3D: one canvas, one take ----

const world = (page: Page) => page.locator('.night-world canvas');
const ready = (page: Page, set: string) => expect(page.locator(`.night-world[data-ready="${set}"]`)).toBeAttached({ timeout: 30_000 });
const goTo = (page: Page, id: string) => page.evaluate((i) => window.scrollTo(0, document.getElementById(i)!.offsetTop), id);
const watch3d = (page: Page) => {
  const files: string[] = [];
  page.on('request', (r) => r.url().includes('/night/3d/') && files.push(new URL(r.url()).pathname.replace('/night/3d/', '')));
  return files;
};

for (const [screen, size, layout] of [
  ['a wide screen', { width: 1280, height: 720 }, 'wide'],
  ['a phone', { width: 390, height: 844 }, 'phone'],
] as const) {
  test(`one 3D take runs through all five hours on ${screen}`, async ({ page }) => {
    test.slow();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const files = watch3d(page);
    await page.setViewportSize(size);
    // Pinned, so a CI runner with no graphics card cannot step the 3D away mid-test.
    await page.goto('/?tier=low');
    await ready(page, 'pitch');
    for (const [i, id] of ['pitch', 'bar', 'desk', 'coffee', 'dawn'].entries()) {
      await goTo(page, id);
      await ready(page, SETS[i]!);
      await expect(world(page)).toHaveCount(1);
    }
    expect(files.every((f) => f.split('/')[1] === layout)).toBe(true);
    expect(new Set(files.map((f) => f.split('/')[0]))).toEqual(new Set(SETS));
    // Decorative: the words say what each scene is, and it must never swallow a tap or a scroll.
    await expect(page.locator('.night-world')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.night-world')).toHaveCSS('pointer-events', 'none');
    expect(errors).toEqual([]);
  });
}

test('an hour is only downloaded when the take gets near it, small textures first', async ({ page }) => {
  const files = watch3d(page);
  await page.goto('/');
  await ready(page, 'pitch');
  expect(files.some((f) => f.startsWith('desk/') || f.startsWith('walk/') || f.startsWith('dawn/'))).toBe(false);
  const first = files.findIndex((f) => f.endsWith('.low.webp'));
  const full = files.findIndex((f) => f.endsWith('.webp') && !f.endsWith('.low.webp'));
  expect(first).toBeGreaterThanOrEqual(0);
  expect(full === -1 || first < full).toBe(true);
});

test('reduced motion keeps the still pictures and downloads no 3D', async ({ page }) => {
  const files = watch3d(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await goTo(page, 'bar');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#bar .hour-art img')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(files).toEqual([]);
});

test('without WebGL the still pictures stay', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof real;
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#pitch .hour-art img')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('if the 3D files fail to load the still pictures stay, with no crash', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/night/3d/**', (r) => r.abort());
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('#pitch .hour-art img')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(HOURS);
  expect(errors).toEqual([]);
});

test('the 3D code and files stay off the facts page', async ({ page }) => {
  const heavy: string[] = [];
  page.on('response', async (r) => {
    if (r.url().includes('/night/3d/')) heavy.push(r.url());
    else if (r.url().endsWith('.js') && (await r.text()).includes('WebGLRenderer')) heavy.push(r.url());
  });
  await page.goto('/facts/', { waitUntil: 'networkidle' });
  expect(heavy).toEqual([]);
});

test('coming back to the night draws it again, once', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await ready(page, 'pitch');
  await page.getByRole('link', { name: 'Skip to the facts' }).click();
  await expect(page).toHaveURL(/\/facts\/$/);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(HOURS);
  await ready(page, 'pitch');
  await expect(world(page)).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a lost graphics context leaves the still pictures', async ({ page }) => {
  await page.goto('/');
  await ready(page, 'pitch');
  await world(page).evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('#pitch .hour-art img')).toBeVisible();
});

test('turning the phone changes the 3D to the matching framing, like the pictures', async ({ page }) => {
  const files = watch3d(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await ready(page, 'pitch');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => files.includes('pitch/wide/mesh.bin')).toBe(true);
  await ready(page, 'pitch');
});

for (const layout of ['wide', 'phone'] as const) {
  for (const set of SETS) {
    test(`the ${layout} 3D ${set} is complete and light enough`, () => {
      const dir = `public/night/3d/${set}/${layout}`;
      const meta = JSON.parse(readFileSync(`${dir}/meta.json`, 'utf8')) as { groups: string[] };
      const files = readdirSync(dir).sort();
      expect(files).toEqual(['mesh.bin', 'meta.json', ...meta.groups.flatMap((g) => [`${g}.low.webp`, `${g}.webp`])].sort());
      const size = (names: string[]) => names.reduce((total, f) => total + statSync(`${dir}/${f}`).size, 0);
      expect(size(files)).toBeLessThan((layout === 'phone' ? 2 : 4) * 1024 * 1024);
      // What the first 3D frame needs: about three seconds on a slow phone connection, with the code.
      if (layout === 'phone') expect(size(files.filter((f) => !f.endsWith('.webp') || f.endsWith('.low.webp')))).toBeLessThan(450 * 1024);
    });
  }
}

test('?route: one grey-box take from pitch to dawn that is never dark', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  const files = watch3d(page);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?route&tier=low');
  await ready(page, 'pitch');
  const brightness = async () => {
    const png = (await world(page).screenshot()).toString('base64');
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = new OffscreenCanvas(64, 36);
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0, 64, 36);
      const d = g.getImageData(0, 0, 64, 36).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i]! * 0.2126 + d[i + 1]! * 0.7152 + d[i + 2]! * 0.0722;
      return sum / (d.length / 4);
    }, png);
  };
  const seen: string[] = [];
  const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i <= 12; i++) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round((height * i) / 12));
    await page.waitForTimeout(1500);
    expect(await brightness(), `frame ${i}/12`).toBeGreaterThan(18);
    const art = await page.locator('.night-world').getAttribute('data-ready');
    if (art && art !== seen.at(-1)) seen.push(art);
  }
  expect(seen).toEqual(['pitch', 'bar', 'desk', 'walk', 'dawn']);
  expect(files).toEqual([]);
  await expect(world(page)).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('?route: turning the phone mid-route brings the 3D back in the same hour', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?route&tier=low');
  await goTo(page, 'bar');
  await ready(page, 'bar');
  await page.setViewportSize({ width: 844, height: 390 });
  await goTo(page, 'bar');
  await expect(page.locator('.night-world[data-ready="bar"]')).toBeAttached({ timeout: 8_000 });
});
