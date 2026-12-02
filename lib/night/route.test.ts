import { describe, expect, it } from 'vitest';
import { hours } from './hours';
import { NIGHT_MINUTES } from './clock';
import { WAYPOINTS, routeAt, skyAt } from './route';

const p = (minutes: number) => minutes / NIGHT_MINUTES;

describe('routeAt', () => {
  it('rests exactly on each waypoint at its time', () => {
    for (const w of WAYPOINTS) {
      const { eye, target } = routeAt(p(w.at));
      expect(eye.toArray()).toEqual([...w.eye].map((n) => expect.closeTo(n, 5)));
      expect(target.toArray()).toEqual([...w.target].map((n) => expect.closeTo(n, 5)));
    }
  });
  it('has a waypoint at every hour of the night', () => {
    for (const h of hours) expect(WAYPOINTS.some((w) => w.at === h.at)).toBe(true);
  });
  it('never jumps: 2000 even steps move the eye under 1 m each', () => {
    let last = routeAt(0).eye;
    for (let i = 1; i <= 2000; i++) {
      const { eye } = routeAt(i / 2000);
      expect(eye.distanceTo(last)).toBeLessThan(1);
      last = eye;
    }
  });
  it('clamps progress outside the night', () => {
    expect(routeAt(-0.2).eye.toArray()).toEqual(routeAt(0).eye.toArray());
    expect(routeAt(1.3).eye.toArray()).toEqual(routeAt(1).eye.toArray());
  });
});

describe('skyAt', () => {
  it('runs dusk to night to dawn', () => {
    expect(skyAt(0).getHexString()).toBe('3a2a5a');
    expect(skyAt(p(180)).getHexString()).toBe('05060a');
    expect(skyAt(1).getHexString()).toBe('f0a060');
  });
});
