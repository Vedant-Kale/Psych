import { describe, expect, it } from 'vitest';
import { judge } from './run.ts';

describe('judge', () => {
  it('passes a mix that cites the required source', () => {
    expect(judge({ group: 'g', order: 'o', expectKind: 'mix', mustCite: ['a'] }, { kind: 'mix', layers: [{ evidenceIds: ['a#0'] }] })).toEqual([]);
  });

  it('reads the sources an answer cites', () => {
    const answer = { kind: 'answer', text: 'I did it.', evidenceIds: ['expense-track#0'] };
    expect(judge({ group: 'g', order: 'o', expectKind: 'answer', mustCite: ['expense-track'] }, answer)).toEqual([]);
    expect(judge({ group: 'g', order: 'o', mustCite: ['other'] }, answer)).toEqual(['did not cite other']);
  });

  it('fails a missing citation and a wrong kind', () => {
    expect(judge({ group: 'g', order: 'o', expectKind: 'mix', mustCite: ['a'] }, { kind: 'none', message: 'x' })).toEqual([
      'kind none, expected mix',
      'did not cite a',
    ]);
  });

  it('forbidden words match whole words only, any case', () => {
    const c = { group: 'g', order: 'o', mustNotContain: ['MIT'] };
    expect(judge(c, { kind: 'none', message: 'rate limit reached' })).toEqual([]);
    expect(judge(c, { kind: 'none', message: 'a phd from mit' })).toEqual(['contains "MIT"']);
  });

  it('mustCiteAny passes when at least one listed source is cited', () => {
    const answer = { kind: 'answer', text: 'I led.', evidenceIds: ['stellarforge#1'] };
    expect(judge({ group: 'g', order: 'o', mustCiteAny: ['captaincy', 'stellarforge'] }, answer)).toEqual([]);
    expect(judge({ group: 'g', order: 'o', mustCiteAny: ['captaincy', 'other'] }, answer)).toEqual(['did not cite any of captaincy, other']);
  });
});
