/** How much 3D a visitor gets. `still` is the rendered picture with no 3D at all. */
export type Tier = 'high' | 'medium' | 'low' | 'still';

export type Device = {
  webgl2: boolean;
  /** WebGL drawn by the processor, with no graphics card (SwiftShader, llvmpipe). */
  software: boolean;
  cores: number;
  /** Chrome reports it; Safari does not. */
  memoryGb?: number;
  /** A touch screen. */
  coarse: boolean;
  saveData: boolean;
  reducedMotion: boolean;
};

export function chooseTier(d: Device): Tier {
  if (!d.webgl2 || d.saveData || d.reducedMotion) return 'still';
  if (d.software || d.cores < 4 || (d.memoryGb !== undefined && d.memoryGb < 4)) return 'low';
  return d.coarse ? 'medium' : 'high';
}

/** Below this average frame rate a tier is too heavy for the device. Starting values, to be tuned on real phones. */
const FLOOR: Record<Tier, number> = { high: 40, medium: 30, low: 20, still: 0 };
const NEXT: Record<Tier, Tier> = { high: 'medium', medium: 'low', low: 'still', still: 'still' };
const WINDOW = 3;

/**
 * `fps` holds one sample per second. Steps down only when each of the latest three is under the floor, so one slow
 * second (a tab switch, a loading hitch) changes nothing. It never steps back up, so the picture cannot flicker.
 */
export function stepDown(tier: Tier, fps: number[]): Tier {
  const latest = fps.slice(-WINDOW);
  return latest.length === WINDOW && latest.every((n) => n < FLOOR[tier]) ? NEXT[tier] : tier;
}
