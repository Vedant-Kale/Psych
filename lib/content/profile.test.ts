import { describe, expect, it } from 'vitest';
// The build writes the generated collections; `npm run verify` builds before it tests.
const { allProfiles } = await import('../../.content-collections/generated/index.js');

describe('profile roles', () => {
  it('shows Delaware North at the MCG and Marvel Stadium from January 2027, with the owner-given title and no MRC', () => {
    const role = allProfiles[0]?.roles.find((r) => r.title.includes('Delaware North'));
    expect(role?.title).toBe('Food and beverage attendant at Delaware North, Melbourne Cricket Ground and Marvel Stadium, starting January 2027');
    expect(role?.title).not.toMatch(/MRC/);
  });
});

describe('profile hobbies', () => {
  it('lists exactly the owner-given hobbies', () => {
    expect(allProfiles[0]?.hobbies).toEqual([
      'football', 'movies', 'reading', 'music', 'driving', 'adventures', 'painting', 'philosophy', 'gym', 'psychology', 'physics', 'maths',
    ]);
  });
});
