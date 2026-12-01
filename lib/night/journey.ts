import { NIGHT_MINUTES } from './clock';
import { hours } from './hours';

/**
 * Where the one camera take is at a given progress (0 dusk to 1 dawn).
 * `set` is the hour's scene on screen; `move` is how far the camera has travelled from that scene's seat
 * (-1 still arriving from behind, 0 at the seat, 1 gone forward out of it); `dark` is how much night has closed in.
 * The take passes from one scene to the next only through full darkness, so the change is never seen.
 */
export type Journey = { set: number; move: number; dark: number };

const STOPS = hours.map((h) => h.at / NIGHT_MINUTES);
/** The share of the way to the next hour spent reading this one, and how far the camera drifts in that time. */
const HOLD = 0.55;
const DRIFT = 0.35;

const smooth = (t: number) => t * t * (3 - 2 * t);

export function journey(progress: number): Journey {
  const p = Math.min(1, Math.max(0, progress));
  const set = STOPS.findLastIndex((stop) => stop <= p);
  if (set === STOPS.length - 1) return { set, move: 0, dark: 0 };
  const along = (p - STOPS[set]!) / (STOPS[set + 1]! - STOPS[set]!);
  if (along < HOLD) return { set, move: (DRIFT * along) / HOLD, dark: 0 };
  const across = (along - HOLD) / (1 - HOLD);
  if (across < 0.5) {
    const out = smooth(across * 2);
    return { set, move: DRIFT + (1 - DRIFT) * out, dark: out };
  }
  const into = smooth((across - 0.5) * 2);
  return { set: set + 1, move: into - 1, dark: 1 - into };
}
