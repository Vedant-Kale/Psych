import { describe, expect, it } from 'vitest';
// The build writes the generated collections; `npm run verify` builds before it tests.
const { allProfiles } = await import('../../.content-collections/generated/index.js');

describe('profile roles', () => {
  it('shows Delaware North at the MCG and Marvel Stadium from January 2027, with no invented title or MRC', () => {
    const role = allProfiles[0]?.roles.find((r) => r.title.includes('Delaware North'));
    expect(role?.title).toBe('Delaware North at Melbourne Cricket Ground and Marvel Stadium, starting January 2027');
    expect(role?.title).not.toMatch(/MRC/);
  });
});
