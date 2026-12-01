import { hours } from './hours';

/**
 * The night as one number: progress 0 (18:00) to 1 (dawn). Scroll and the clock both read and write it,
 * and later the camera follows it.
 */
export const NIGHT_MINUTES = hours[hours.length - 1]!.at;
export const CLOCK_STEP = 15;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Progress as whole clock steps after 18:00. */
export const snap = (progress: number) => Math.round((clamp(progress, 0, 1) * NIGHT_MINUTES) / CLOCK_STEP) * CLOCK_STEP;

export function clockAt(progress: number) {
  const minutes = snap(progress);
  const index = hours.findLastIndex((h) => h.at <= minutes);
  const hour = hours[index]!;
  const total = 18 * 60 + minutes;
  const digits = (n: number) => String(n).padStart(2, '0');
  // The last stop has a name, not a time: dawn in Melbourne moves through the year.
  const time = minutes === NIGHT_MINUTES ? hour.time : `${digits(Math.floor(total / 60) % 24)}:${digits(total % 60)}`;
  return { time, label: `${time}, ${hour.title}`, index };
}

/** Straight-line mapping between matching points of two rising lists, clamped at both ends. */
function between(value: number, from: readonly number[], to: readonly number[]) {
  const next = from.findIndex((point) => point >= value);
  if (next === 0) return to[0]!;
  if (next === -1) return to[to.length - 1]!;
  const share = (value - from[next - 1]!) / (from[next]! - from[next - 1]!);
  return to[next - 1]! + share * (to[next]! - to[next - 1]!);
}

const STOPS = hours.map((h) => h.at / NIGHT_MINUTES);

/** `tops` is where each hour's section starts on the page, in pixels, in order. */
export const progressFromScroll = (y: number, tops: readonly number[]) => between(y, tops, STOPS);
export const scrollFromProgress = (progress: number, tops: readonly number[]) => between(progress, STOPS, tops);
