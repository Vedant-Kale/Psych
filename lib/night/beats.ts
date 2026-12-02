import { NIGHT_MINUTES } from './clock';

/** Minutes into the night; bad input counts as 18:00 so a glitchy scroll never breaks a beat. */
const minutesOf = (progress: number) => (Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0) * NIGHT_MINUTES;

/** Banks of the 4 pitch floodlights still on: all lit at 18:00, one switched off every 10 minutes, dark by 18:40. */
export function floodlightsOn(progress: number): number {
  return Math.max(0, Math.ceil(4 * (1 - minutesOf(progress) / 40)));
}

/** Tram x along the stop rails (25 to 75) from minute 70 to 110, eased at both ends so it glides; null while it is away. */
export function tramAt(progress: number): number | null {
  const t = (minutesOf(progress) - 70) / 40;
  if (!(t >= 0 && t <= 1)) return null;
  return 25 + 50 * t * t * (3 - 2 * t);
}

/** The friendly dog's trot: bob (m), tail wag (rad) and head tilt, all repeating every 0.5 s. */
export function dogGait(seconds: number): { bob: number; tail: number; head: number } {
  const phase = (2 * Math.PI * seconds) / 0.5;
  return { bob: 0.03 * Math.sin(phase), tail: 0.6 * Math.sin(phase + 1), head: 0.25 * Math.sin(phase + 2) };
}

/** The dog is only about in the last three hours, minute 600 to dawn. */
export function dogHere(progress: number): boolean {
  return minutesOf(progress) >= 600;
}
