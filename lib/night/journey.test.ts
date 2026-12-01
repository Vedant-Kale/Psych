import { describe, expect, it } from 'vitest';
import { NIGHT_MINUTES } from './clock';
import { hours } from './hours';
import { journey } from './journey';

const stops = hours.map((h) => h.at / NIGHT_MINUTES);
/** Fine steps across the whole night. */
const walk = Array.from({ length: 4001 }, (_, i) => journey(i / 4000));

describe('journey: one take from dusk to dawn', () => {
  it('stands at each hour’s seat, fully lit, at that hour', () => {
    stops.forEach((p, i) => expect(journey(p)).toEqual({ set: i, move: 0, dark: 0 }));
  });

  it('visits the five hours in order and never goes back', () => {
    const order = walk.map((j) => j.set);
    expect([...new Set(order)]).toEqual([0, 1, 2, 3, 4]);
    order.forEach((set, i) => i > 0 && expect(set).toBeGreaterThanOrEqual(order[i - 1]!));
  });

  it('changes scene only in the dark', () => {
    walk.forEach((j, i) => {
      if (i > 0 && j.set !== walk[i - 1]!.set) expect(Math.min(j.dark, walk[i - 1]!.dark)).toBeGreaterThan(0.98);
    });
  });

  it('never jumps: light and camera change a little at a time within a scene', () => {
    walk.forEach((j, i) => {
      const before = walk[i - 1];
      if (!before) return;
      expect(Math.abs(j.dark - before.dark)).toBeLessThan(0.05);
      if (j.set === before.set) expect(Math.abs(j.move - before.move)).toBeLessThan(0.05);
    });
  });

  it('moves forward gently while an hour is being read, and stays lit', () => {
    const early = journey(stops[0]! + (stops[1]! - stops[0]!) * 0.4);
    expect(early.set).toBe(0);
    expect(early.dark).toBe(0);
    expect(early.move).toBeGreaterThan(0.1);
    expect(early.move).toBeLessThan(0.4);
  });

  it('clamps before the first hour and after dawn', () => {
    expect(journey(-1)).toEqual(journey(0));
    expect(journey(2)).toEqual(journey(1));
  });
});
