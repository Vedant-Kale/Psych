import { describe, expect, it } from 'vitest';
import { fastPath, skipLinks, zones } from './zones.ts';

describe('zones', () => {
  it('lists the five zones with a trailing-slash path each', () => {
    expect(zones.map((z) => z.id)).toEqual(['desk', 'pitch', 'venue', 'about', 'study']);
    for (const z of zones) expect(z.path).toBe(`/${z.id}/`);
  });
});

describe('skipLinks', () => {
  it('always starts with the facts fast path', () => {
    expect(skipLinks([])[0]).toEqual(fastPath);
  });

  it('lists only zones that are ready, so the bar never links to a missing page', () => {
    const list = [
      { id: 'desk', path: '/desk/', label: 'Desk', ready: true },
      { id: 'pitch', path: '/pitch/', label: 'Pitch', ready: false },
    ] as const;
    expect(skipLinks(list).map((l) => l.path)).toEqual(['/facts/', '/desk/']);
  });
});
