export type Zone = { id: string; path: string; label: string; ready: boolean };

/** The five zones. `ready` flips to true when the zone's page ships, so the bar never links to a missing page. */
export const zones: readonly Zone[] = [
  { id: 'desk', path: '/desk/', label: 'Desk', ready: false },
  { id: 'pitch', path: '/pitch/', label: 'Pitch', ready: false },
  { id: 'venue', path: '/venue/', label: 'Venue', ready: false },
  { id: 'about', path: '/about/', label: 'About', ready: false },
  { id: 'study', path: '/study/', label: 'Study', ready: false },
];

export const fastPath = { path: '/facts/', label: 'Facts' } as const;

/** Links for the "Skip the world" bar: the fast path first, then every zone that is ready. */
export function skipLinks(list: readonly Zone[] = zones) {
  return [fastPath, ...list.filter((z) => z.ready)];
}
