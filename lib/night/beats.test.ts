import { describe, expect, it } from 'vitest';
import { dogGait, dogHere, floodlightsOn, tramAt } from './beats';

const m = (minute: number) => minute / 780;

describe('floodlightsOn', () => {
  it('starts with all four banks and is out by 18:40', () => {
    expect(floodlightsOn(0)).toBe(4);
    expect(floodlightsOn(m(40))).toBe(0);
    expect(floodlightsOn(1)).toBe(0);
  });
  it('steps down, never up or negative', () => {
    let prev = 4;
    for (let i = 0; i <= 200; i++) {
      const n = floodlightsOn(i / 200);
      expect(n).toBeLessThanOrEqual(prev);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(n)).toBe(true);
      prev = n;
    }
  });
  it('treats bad input as the start of the night', () => {
    expect(floodlightsOn(NaN)).toBe(4);
    expect(floodlightsOn(-1)).toBe(4);
  });
});

describe('tramAt', () => {
  it('is null outside minutes 70 to 110', () => {
    expect(tramAt(m(69))).toBeNull();
    expect(tramAt(m(111))).toBeNull();
    expect(tramAt(NaN)).toBeNull();
  });
  it('runs from 25 to 75 smoothly', () => {
    const x = tramAt(m(90))!;
    expect(x).toBeGreaterThan(25);
    expect(x).toBeLessThan(75);
    expect(tramAt(m(70))).toBeCloseTo(25, 5);
    expect(tramAt(m(110))).toBeCloseTo(75, 5);
    let prev = tramAt(m(70))!;
    for (let i = 1; i <= 400; i++) {
      const v = tramAt(m(70 + i / 10))!;
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v - prev).toBeLessThan(0.5);
      prev = v;
    }
  });
});

describe('dogHere', () => {
  it('is only there from minute 600', () => {
    expect(dogHere(m(599))).toBe(false);
    expect(dogHere(m(700))).toBe(true);
    expect(dogHere(1)).toBe(true);
    expect(dogHere(0)).toBe(false);
  });
});

describe('dogGait', () => {
  it('stays inside its bounds', () => {
    for (let i = 0; i < 200; i++) {
      const g = dogGait(i * 0.0377);
      expect(Math.abs(g.bob)).toBeLessThanOrEqual(0.03);
      expect(Math.abs(g.tail)).toBeLessThanOrEqual(0.6);
      expect(Math.abs(g.head)).toBeLessThanOrEqual(0.25);
    }
  });
  it('repeats every 0.5 s', () => {
    for (const s of [0, 0.13, 1.7]) {
      const a = dogGait(s);
      const b = dogGait(s + 0.5);
      expect(b.bob).toBeCloseTo(a.bob, 9);
      expect(b.tail).toBeCloseTo(a.tail, 9);
    }
  });
});
