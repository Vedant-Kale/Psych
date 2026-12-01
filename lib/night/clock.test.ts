import { describe, expect, it } from 'vitest';
import { CLOCK_STEP, clockAt, progressFromScroll, scrollFromProgress, snap } from './clock';

describe('clockAt: progress to the hour', () => {
  it('starts the night at 18:00 on the pitch', () => {
    expect(clockAt(0)).toEqual({ time: '18:00', label: '18:00, The pitch', index: 0 });
  });

  it('ends the night at dawn on the horizon', () => {
    expect(clockAt(1)).toEqual({ time: 'Dawn', label: 'Dawn, The horizon', index: 4 });
  });

  it('crosses midnight', () => {
    // 01:00 is 7 of the night's 13 hours.
    expect(clockAt(7 / 13)).toMatchObject({ time: '01:00', index: 2 });
  });

  it('stays in an hour until the next one starts', () => {
    expect(clockAt(2.75 / 13)).toMatchObject({ time: '20:45', index: 0 });
    expect(clockAt(3 / 13)).toMatchObject({ time: '21:00', index: 1 });
  });
});

// Section tops in pixels: pitch, bar, desk, coffee, dawn. Deliberately uneven, like real sections.
const TOPS = [400, 1300, 2900, 3700, 4500];

describe('scroll position and progress', () => {
  it('converts both ways at every hour, including the first and the last', () => {
    [0, 3, 7, 11, 13].forEach((hoursIn, i) => {
      expect(progressFromScroll(TOPS[i]!, TOPS)).toBeCloseTo(hoursIn / 13);
      expect(scrollFromProgress(hoursIn / 13, TOPS)).toBeCloseTo(TOPS[i]!);
    });
  });

  it('moves evenly between two hours', () => {
    expect(progressFromScroll(850, TOPS)).toBeCloseTo(1.5 / 13);
    expect(scrollFromProgress(1.5 / 13, TOPS)).toBeCloseTo(850);
  });

  it('clamps above the first hour and below the last', () => {
    expect(progressFromScroll(0, TOPS)).toBe(0);
    expect(progressFromScroll(9999, TOPS)).toBe(1);
    expect(scrollFromProgress(-1, TOPS)).toBe(400);
    expect(scrollFromProgress(2, TOPS)).toBe(4500);
  });
});

describe('snap', () => {
  it('rounds progress to the clock step, so a pixel of rounding never changes the time shown', () => {
    expect(CLOCK_STEP).toBe(15);
    expect(snap(2.999 / 13)).toBe(180);
    expect(snap(0)).toBe(0);
    expect(snap(1)).toBe(780);
  });
});
