import type { Options } from 'minisearch';

/** A retrievable piece of content. `id` is `<slug>#<n>`, stable for a given body. */
/** `story` marks a chunk from a story post, so a behaviour question can be answered with one. */
export type Chunk = { id: string; sourceId: string; title: string; text: string; story?: boolean };

const STOP_WORDS = new Set(
  'a about am an and any are as at be been but by can could did do does for from had has have he her him his how i if in is it its me my no not of on or our she so some tell than that the their them then there these they this to us was we were what when where which who whom why will with would you your s t'.split(' '),
);

/** Shared by the build (to create the index) and the Worker (to load it): both sides must match. */
export const searchOptions: Options<Chunk> = {
  fields: ['title', 'text'],
  // Filler words match almost every chunk, so an order about something undocumented would still hand the model evidence.
  processTerm: (term) => {
    const word = term.toLowerCase();
    return STOP_WORDS.has(word) ? null : word;
  },
  storeFields: ['sourceId', 'title', 'text', 'story'],
  searchOptions: { boost: { title: 2 }, prefix: true, fuzzy: 0.2 },
};
