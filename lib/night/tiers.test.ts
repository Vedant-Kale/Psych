import { describe, expect, it } from 'vitest';
import { chooseTier, stepDown, type Device } from './tiers';

const desktop: Device = { webgl2: true, software: false, cores: 10, memoryGb: 8, coarse: false, saveData: false, reducedMotion: false };

describe('chooseTier', () => {
  it('gives a capable desktop the high tier, even when memory is unknown (Safari)', () => {
    expect(chooseTier(desktop)).toBe('high');
    expect(chooseTier({ ...desktop, memoryGb: undefined })).toBe('high');
  });

  it('keeps the still frame without WebGL2, with data saving on, or with reduced motion', () => {
    expect(chooseTier({ ...desktop, webgl2: false })).toBe('still');
    expect(chooseTier({ ...desktop, saveData: true })).toBe('still');
    expect(chooseTier({ ...desktop, reducedMotion: true })).toBe('still');
  });

  it('never starts a touch device above medium', () => {
    expect(chooseTier({ ...desktop, coarse: true })).toBe('medium');
  });

  it('starts a browser drawing without a graphics card on low, so depth blur never drowns it', () => {
    expect(chooseTier({ ...desktop, software: true })).toBe('low');
  });

  it('starts a small device on low', () => {
    expect(chooseTier({ ...desktop, cores: 2 })).toBe('low');
    expect(chooseTier({ ...desktop, coarse: true, memoryGb: 2 })).toBe('low');
  });
});

describe('stepDown', () => {
  it('steps down one tier after three slow seconds', () => {
    expect(stepDown('high', [20, 22, 21])).toBe('medium');
    expect(stepDown('medium', [20, 22, 21])).toBe('low');
    expect(stepDown('low', [12, 14, 11])).toBe('still');
  });

  it('ignores one slow second, and too few samples', () => {
    expect(stepDown('high', [60, 12, 60])).toBe('high');
    expect(stepDown('high', [12, 12])).toBe('high');
  });

  it('never steps back up', () => {
    expect(stepDown('low', [60, 60, 60])).toBe('low');
    expect(stepDown('still', [60, 60, 60])).toBe('still');
  });

  it('judges only the latest three samples', () => {
    expect(stepDown('high', [60, 60, 20, 22, 21])).toBe('medium');
  });
});
