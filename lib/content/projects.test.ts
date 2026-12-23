import { describe, expect, it } from 'vitest';
// The build writes the generated collections; `npm run verify` builds before it tests.
const { allProjects } = await import('../../.content-collections/generated/index.js');

const bySlug = (slug: string) => allProjects.find((p) => p.slug === slug);

describe('project pages', () => {
  it('Personal Finance AI is building, finance, and has no repo link (its repo is private)', () => {
    const p = bySlug('personal-finance-ai');
    expect(p?.status).toBe('building');
    expect(p?.domains).toContain('finance');
    expect(p?.repo).toBeUndefined();
    expect(p?.started).toBe('2026-11-10');
  });

  it('StellarForge is a health project that links its public repo', () => {
    const p = bySlug('stellarforge');
    expect(p?.domains).toContain('health');
    expect(p?.repo).toBe('https://github.com/Vedant-Kale/stellarforge');
    expect(p?.started).toBe('2026-11-14');
  });

  it('GeoUrban AI is building, geospatial, and shows no start date (none is sourced)', () => {
    const p = bySlug('geourban-ai');
    expect(p?.status).toBe('building');
    expect(p?.domains).toContain('geospatial');
    expect(p?.started).toBeUndefined();
  });

  it('every project says what it is in one honest sentence of at most 280 characters', () => {
    for (const p of allProjects) {
      expect(p.summary.length, p.slug).toBeLessThanOrEqual(280);
      expect(p.summary, p.slug).not.toMatch(/world-class|cutting-edge|revolutionary/i);
    }
  });
});
