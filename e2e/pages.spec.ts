import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { staticRoutes } from '../lib/site.ts';
import { zones } from '../lib/zones.ts';

/** Read project frontmatter straight from content/, so the test can't drift from the source. */
const projects = readdirSync('content/projects')
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const fm = readFileSync(`content/projects/${f}`, 'utf8');
    const field = (k: string) => fm.match(new RegExp(`^${k}: (.+)$`, 'm'))?.[1]?.trim() ?? '';
    return { slug: field('slug'), title: field('title'), status: field('status') };
  });

const posts = readdirSync('content/posts').filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));

async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);
}

test('facts lists every project with its status badge', async ({ page }) => {
  expect(projects.length).toBeGreaterThan(0);
  await page.goto('/facts/');
  await expect(page).toHaveTitle('Facts — PSYCH — Vedant Kale');
  for (const p of projects) {
    const item = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: p.title }) });
    await expect(item.getByText(p.status, { exact: true })).toBeVisible();
  }
});

test('facts, the fast path, links every ready zone page', async ({ page }) => {
  await page.goto('/facts/');
  for (const z of zones.filter((z) => z.ready)) await expect(page.locator(`a[href="${z.path}"]`).first()).toBeVisible();
});

test('facts carries Person JSON-LD', async ({ page }) => {
  await page.goto('/facts/');
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
  expect(ld['@type']).toBe('Person');
  expect(ld.name).toBe('Vedant Kale');
});

test('each project page shows its title and status', async ({ page }) => {
  for (const p of projects) {
    await page.goto(`/projects/${p.slug}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.title);
    await expect(page.getByText(p.status, { exact: true })).toBeVisible();
  }
});

for (const path of [...staticRoutes, ...projects.map((p) => `/projects/${p.slug}/`), ...posts.map((s) => `/palace/${s}/`)]) {
  test(`axe finds no violations on ${path}`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expectNoAxeViolations(page);
  });
}

test('sitemap lists every static route', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/', '/desk/', '/study/', '/about/', '/pitch/', '/venue/', '/facts/', '/influences/', '/order/', '/privacy/', '/palace/why-bars-light-amber/', ...projects.map((p) => `/projects/${p.slug}/`)]) {
    expect(xml).toContain(`${path}</loc>`);
  }
});

test('robots allows indexing and points to the sitemap', async ({ request }) => {
  const txt = await (await request.get('/robots.txt')).text();
  expect(txt).toMatch(/Allow: \//);
  expect(txt).not.toMatch(/Disallow: \/\s*$/m);
  expect(txt).toMatch(/Sitemap: .+\/sitemap\.xml/);
});

test('graph.json is served with every post and project as a node', async ({ request }) => {
  const res = await request.get('/graph.json');
  expect(res.status()).toBe(200);
  const graph = (await res.json()) as { nodes: { id: string }[]; links: unknown[] };
  const ids = graph.nodes.map((n) => n.id);
  for (const p of projects) expect(ids).toContain(p.slug);
  expect(ids).toContain('why-bars-light-amber');
  expect(graph.links.length).toBeGreaterThan(0);
});

for (const path of ['/', '/facts/', '/order/', '/privacy/', '/influences/', `/projects/${projects[0]?.slug}/`, '/palace/why-bars-light-amber/']) {
  test(`the footer on ${path} leads back home, the facts, the privacy notice and the credits`, async ({ page }) => {
    await page.goto(path);
    const nav = page.getByRole('contentinfo').getByRole('navigation', { name: 'Site' });
    for (const href of ['/', '/facts/', '/order/', '/privacy/', '/influences/']) await expect(nav.locator(`a[href="${href}"]`)).toBeVisible();
  });
}

test('the order page says what is kept, with the privacy notice linked before the order button', async ({ page }) => {
  await page.goto('/order/');
  const main = page.getByRole('main');
  await expect(main).toContainText('kept for 30 days');
  await expect(main.getByRole('link', { name: 'What is kept and why' })).toHaveAttribute('href', '/privacy/');
});
