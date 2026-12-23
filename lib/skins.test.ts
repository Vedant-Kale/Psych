import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zones } from './zones.ts';

const css = readFileSync('app/skins.css', 'utf8');

/** The four colours a skin must define, read from its block in the stylesheet. */
function skin(selector: string): Record<string, string> {
  const block = css.split('}').find((b) => b.includes(selector));
  if (!block) throw new Error(`no skin block for ${selector}`);
  return Object.fromEntries([...block.matchAll(/--(ink|paper|muted|amber):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const skins = ['desk', ...zones.slice(1).map((z) => z.id), 'facts'];

describe('skins', () => {
  it('has a skin for every zone and one for the facts page', () => {
    for (const id of skins) expect(Object.keys(skin(id === 'desk' ? ':root' : `data-zone="${id}"`)).sort()).toEqual(['amber', 'ink', 'muted', 'paper']);
  });

  for (const id of skins) {
    it(`${id}: text, muted text and accent meet WCAG AA (4.5:1) on the background`, () => {
      const s = skin(id === 'desk' ? ':root' : `data-zone="${id}"`);
      for (const k of ['paper', 'muted', 'amber'] as const) {
        expect(contrast(s[k]!, s.ink!), `${id} ${k}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('the contrast helper is right on the known extremes', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 5);
  });
});
