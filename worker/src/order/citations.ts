import { z } from 'zod';
import type { Chunk } from '../../../lib/search/types';
import type { Layer } from './types';

export const MAX_LAYERS = 5;

const rawLayer = z.object({
  skill: z.string().trim().min(1).max(120),
  evidence_ids: z.array(z.string()).min(1),
  rationale: z.string().trim().min(1).max(400),
});

const numbers = (s: string) => new Set(s.match(/\d+(?:[.,]\d+)?/g) ?? []);

// Numbers spelled out ("fifty engineers", "a decade") are claims just like digits. "one" is left out: ordinary English.
const NUMBER_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen|decade)s?\b/gi;
const numberWords = (s: string) => (s.match(NUMBER_WORDS) ?? []).map((w) => w.toLowerCase());

// The model guessing past the evidence ("could indicate he values feedback").
const HEDGE = /\b(could|may|might|suggests?|suggesting|indicates?|indicating|implies|imply|implying|likely|possibly|perhaps|probably|seems?)\b/i;

// People and business claims must be said in so many words by the cited text; technical work alone never proves them.
const CLAIMS = [
  /\b(lead\w*|led)\b/i,
  /\bmanag\w*/i,
  /\bmentor\w*/i,
  /\bteams?\b/i,
  /\bbusiness\w*/i,
  /\bacumen\b/i,
  /\b(customers?|clients?|guests?)\b/i,
  /\bstakeholders?\b/i,
  /\bfeedback\b/i,
  /\bcommunicat\w*/i,
  /\bcollaborat\w*/i,
  // Credentials: only ever in the evidence's own words, never repeated from what a visitor claimed.
  /\bph\.?d\b/i,
  /\b(doctorate|doctoral|bachelor'?s?)\b/i,
];

const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Names the visitor typed mid-sentence ("…says he studied at Stanford"). The owner's own name is allowed. */
function namesInOrder(order: string): string[] {
  const names = order
    .split(/[.!?]\s+/)
    .flatMap((sentence) => sentence.trim().split(/\s+/).slice(1)) // the first word of a sentence is capitalised anyway
    .map((w) => w.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ''))
    .filter((w) => /^[A-Z][a-zA-Z]{3,}$/.test(w) && !/^(vedant|kale)$/i.test(w));
  return [...new Set(names)];
}

/**
 * No unstated numbers, no hedging, no people or business claim the cited text doesn't make itself, and no name the
 * visitor supplied that the cited text doesn't contain: what a visitor writes is never evidence.
 */
function claimIsSupported(claim: string, source: string, order = ''): boolean {
  const word = (w: string) => new RegExp(`\\b${escapeRe(w)}\\b`, 'i');
  if (namesInOrder(order).some((n) => word(n).test(claim) && !word(n).test(source))) return false;
  const supported = numbers(source);
  if ([...numbers(claim)].some((n) => !supported.has(n))) return false;
  const said = new Set(numberWords(source));
  if (numberWords(claim).some((w) => !said.has(w))) return false;
  if (HEDGE.test(claim)) return false;
  return !CLAIMS.some((re) => re.test(claim) && !re.test(source));
}

/**
 * The guarantee behind The Order: a layer survives only if every evidence id is one we supplied,
 * every number in it appears in the chunks it cites, it doesn't hedge, and any people or business
 * claim (leadership, customers, feedback…) is stated by those chunks themselves.
 * Anything else the model wrote (including free-text notes) is dropped.
 */
export function enforceCitations(raw: unknown, chunks: Chunk[], order = ''): Layer[] {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  const top = z.object({ layers: z.array(z.unknown()) }).safeParse(value);
  if (!top.success) return [];

  const byId = new Map(chunks.map((c) => [c.id, c]));
  const kept: Layer[] = [];
  for (const candidate of top.data.layers) {
    const parsed = rawLayer.safeParse(candidate);
    if (!parsed.success) continue;
    const { skill, evidence_ids, rationale } = parsed.data;
    const cited = evidence_ids.map((id) => byId.get(id));
    if (cited.some((c) => c === undefined)) continue;

    if (!claimIsSupported(`${skill} ${rationale}`, cited.map((c) => c!.text).join('\n'), order)) continue;

    kept.push({ skill, evidenceIds: [...new Set(evidence_ids)], rationale });
    if (kept.length === MAX_LAYERS) break;
  }
  return kept;
}

export const MAX_ANSWER_WORDS = 80;
const rawSentence = z.object({ text: z.string().trim().min(1).max(300), evidence_ids: z.array(z.string()).min(1) });
// The answer is the owner speaking: a sentence about "he" or "Vedant" is the model narrating, so it is dropped.
const THIRD_PERSON = /\b(he|his|him|himself|vedant|kale)\b/i;

/**
 * The same guarantee for a behaviour answer: each sentence must cite evidence we supplied and be supported by it,
 * speak in the first person, come from the same one source as the rest (two stories are never stitched together), and the whole answer stops at the last full sentence that fits in 80 words.
 * Null when nothing survives, so the visitor gets an honest "no" instead of a stretch.
 */
export function enforceAnswer(raw: unknown, chunks: Chunk[], order = ''): { text: string; evidenceIds: string[] } | null {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  const top = z.object({ sentences: z.array(z.unknown()) }).safeParse(value);
  if (!top.success) return null;

  const byId = new Map(chunks.map((c) => [c.id, c]));
  const kept: string[] = [];
  const ids = new Set<string>();
  let story: string | undefined; // the source of the first kept sentence: one answer, one story
  let wordCount = 0;
  for (const candidate of top.data.sentences) {
    const parsed = rawSentence.safeParse(candidate);
    if (!parsed.success) continue;
    const { text, evidence_ids } = parsed.data;
    const cited = evidence_ids.map((id) => byId.get(id));
    if (cited.some((c) => c === undefined)) continue;
    if (THIRD_PERSON.test(text) || !claimIsSupported(text, cited.map((c) => c!.text).join('\n'), order)) continue;
    const sources = new Set(cited.map((c) => c!.sourceId));
    if (sources.size > 1 || (story !== undefined && !sources.has(story))) continue;
    const n = text.split(/\s+/).length;
    if (wordCount + n > MAX_ANSWER_WORDS) break;
    story ??= cited[0]!.sourceId;
    wordCount += n;
    kept.push(text);
    evidence_ids.forEach((id) => ids.add(id));
  }
  return kept.length > 0 ? { text: kept.join(' '), evidenceIds: [...ids] } : null;
}
