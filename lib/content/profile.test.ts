import { describe, expect, it } from 'vitest';
// The build writes the generated collections; `npm run verify` builds before it tests.
const { allProfiles } = await import('../../.content-collections/generated/index.js');

describe('profile roles', () => {
  it('shows Delaware North as hired, starting soon, with no invented venue, title or dates', () => {
    const role = allProfiles[0]?.roles.find((r) => r.title.includes('Delaware North'));
    expect(role?.title).toBe('Delaware North: hired, starting soon');
    expect(role?.title).not.toMatch(/\d|MCG|Marvel|MRC/);
  });
});
