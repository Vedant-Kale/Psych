/** The five hours of the night, in order (Design §3). The page, and later the clock, read this one list. */
export const hours = [
  { id: 'pitch', time: '18:00', title: 'The pitch', scene: 'Floodlights over a football pitch, narrowing to one amber pool.' },
  { id: 'bar', time: '21:00', title: 'The bar', scene: 'A bar counter under hanging lamps. You are the guest.' },
  { id: 'desk', time: '01:00', title: 'The desk', scene: 'A lit screen at a desk, late, and the projects on it.' },
  { id: 'coffee', time: '05:00', title: 'The coffee walk', scene: 'A misty walk with coffee, a wolf alongside.' },
  { id: 'dawn', time: 'Dawn', title: 'The horizon', scene: 'Sunrise on the horizon, and the work ahead, each marked with how far along it is.' },
] as const;

export type HourId = (typeof hours)[number]['id'];
