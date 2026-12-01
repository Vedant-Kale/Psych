/**
 * The five hours of the night, in order (Design §3). The page and the clock read this one list.
 * `at` is minutes after 18:00; the clock treats dawn as the end of the night.
 * `art` names its scene: assets/blender/<art>.py, public/night/<art>-*.webp and public/night/3d/<art>/.
 */
export const hours = [
  { id: 'pitch', art: 'pitch', at: 0, time: '18:00', title: 'The pitch', scene: 'Floodlights over a football pitch, narrowing to one amber pool.' },
  { id: 'bar', art: 'bar', at: 180, time: '21:00', title: 'The bar', scene: 'A bar counter under hanging lamps. You are the guest.' },
  { id: 'desk', art: 'desk', at: 420, time: '01:00', title: 'The desk', scene: 'A lit screen at a desk, late, and the projects on it.' },
  { id: 'coffee', art: 'walk', at: 660, time: '05:00', title: 'The coffee walk', scene: 'A misty walk with coffee, a wolf alongside.' },
  { id: 'dawn', art: 'dawn', at: 780, time: 'Dawn', title: 'The horizon', scene: 'Sunrise on the horizon, and the work ahead, each marked with how far along it is.' },
] as const;

export type HourId = (typeof hours)[number]['id'];
