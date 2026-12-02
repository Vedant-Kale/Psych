import { stepDown, type Tier } from '@/lib/night/tiers';

/** One frame-rate sample a second; asks for a lighter tier after three slow ones. */
export function frameRate(state: { since: number; frames: number; samples: number[] }, tier: Tier): Tier {
  const now = performance.now();
  if (!state.since || now - state.since > 2000) {
    // First frame, or a pause (hidden tab): start a fresh second.
    state.since = now;
    state.frames = 0;
    return tier;
  }
  state.frames++;
  if (now - state.since < 1000) return tier;
  state.samples.push((state.frames * 1000) / (now - state.since));
  state.since = now;
  state.frames = 0;
  const next = stepDown(tier, state.samples);
  if (next !== tier) state.samples = [];
  return next;
}
