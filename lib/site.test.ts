import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { staticRoutes } from './site.ts';
import { zones } from './zones.ts';

describe('staticRoutes', () => {
  it('lists the home page, every ready zone and the fixed pages, once each', () => {
    for (const z of zones.filter((z) => z.ready)) expect(staticRoutes).toContain(z.path);
    for (const p of ['/', '/facts/', '/order/', '/influences/', '/privacy/']) expect(staticRoutes).toContain(p);
    expect(new Set(staticRoutes).size).toBe(staticRoutes.length);
  });

  it('leaves out a zone that is not ready, so the sitemap never lists a missing page', () => {
    for (const z of zones.filter((z) => !z.ready)) expect(staticRoutes).not.toContain(z.path);
  });
});

describe('lighthouserc', () => {
  it('audits every built page: static routes, each project and each palace post', () => {
    const urls: string[] = JSON.parse(readFileSync('lighthouserc.json', 'utf8')).ci.collect.url;
    const slugs = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
    const pages = [
      ...staticRoutes,
      ...slugs('content/projects').map((s) => `/projects/${s}/`),
      ...slugs('content/posts').map((s) => `/palace/${s}/`),
    ];
    for (const p of pages) expect(urls).toContain(`${p}index.html`);
  });
});
