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
