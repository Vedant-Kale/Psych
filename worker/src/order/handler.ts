import type { AsPlainObject } from 'minisearch';
import type { Context } from 'hono';
import type { HouseMenu, Profile } from '../../../lib/content/schema';
import houseMenuJson from '../../generated/house-menu.json';
import profileJson from '../../generated/profile.json';
import searchIndexJson from '../../generated/search-index.json';
import vectorsJson from '../../generated/vectors.json';
import baseWeightsJson from '../../weights/base.json';
import { bump } from '../db/outcomes';
import { history, recordTurn } from '../db/turns';
import type { Env } from '../index';
import { readBodyLimited } from './body';
import { enforceAnswer, enforceCitations } from './citations';
import { answerFromProfile } from '../../../lib/order/facts';
import { checkRate, DAILY_AI_CAP, ipKey, networkOf, takeBudget, utcDay } from './limits';
import { scoreFollowUp } from './followup';
import { orderKind } from '../../../lib/order/kind';
import { callModel, sentencesSchema } from './model';
import { loadWeights, type Weights } from './weights';
import { buildMessages } from './prompt';
import { parseOrderRequest } from './request';
import { preferStories, retrieve, retrieveHybrid, type Vectors } from './retrieve';
import { screenInput } from './screen';
import { verifyTurnstile } from './turnstile';
import type { Answered, HouseMenuReason, OrderResult } from './types';
import { logUnknown } from './unknown';

// Validated by Zod at build time (scripts/build-search-index.ts reads only validated collections).
const profile = profileJson as Profile;
const menu = houseMenuJson as HouseMenu;
const searchIndex = searchIndexJson as unknown as AsPlainObject;
const vectors = vectorsJson as Vectors;
/** Reviewed in a PR (npm run weights:export), then shipped: production starts from what the staging beta learned. */
export const baseWeights = baseWeightsJson as Weights;

const houseMenu = (reason: HouseMenuReason): OrderResult => ({ kind: 'house-menu', reason, menu });

export const NOTHING_SUPPORTS = 'Nothing in my work supports that yet — noted for a future post.';

/** Steps follow Architecture §4. */
export async function handleOrder(c: Context<{ Bindings: Env }>) {
  // 1 parse
  const raw = await readBodyLimited(c.req.raw);
  if (raw === null) return c.json({ error: 'body too large' }, 400);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return c.json({ error: 'invalid JSON' }, 400);
  }
  const parsed = parseOrderRequest(body);
  if (!parsed.ok) return c.json({ error: 'expected {"text": string, "turnstileToken": string}' }, 400);

  // 2 Turnstile
  // Cloudflare always sets this; without it every visitor would share one rate-limit bucket.
  const ip = c.req.header('cf-connecting-ip');
  if (!ip) return c.json({ error: 'missing client address' }, 400);
  if (!(await verifyTurnstile(parsed.turnstileToken, c.env.TURNSTILE_SECRET, ip))) {
    return c.json({ error: 'verification failed' }, 403);
  }

  try {
    return await serve(c, parsed.text, ip, parsed.conversationId);
  } catch (e) {
    // D1 or any later failure: the visitor still gets something useful, never a 500.
    console.error('order: failed', e);
    return c.json(houseMenu('ai-error'));
  }
}

async function serve(c: Context<{ Bindings: Env }>, text: string, ip: string, conversationId?: string) {
  const now = Date.now();

  const query: { queryVector?: number[]; weights?: Weights } = {}; // weights in, the order's embedding out (when embeddings work)

  /** Answers, and keeps the turn (full text, 30 days) when the visitor sent a conversation id. House-menu answers aren't kept: nothing was answered. */
  const answer = async (result: OrderResult, chunkIds: string[] = []) => {
    if (conversationId && result.kind !== 'house-menu') {
      try {
        await scoreFollowUp(c.env.DB, now, conversationId, text, query.queryVector, searchIndex, vectors, baseWeights);
        const turnId = await recordTurn(c.env.DB, { conversationId, text: text.trim(), kind: result.kind, chunkIds, now, vector: query.queryVector });
        await bump(c.env.DB, now, 'turns');
        return c.json<Answered>({ ...result, turnId });
      } catch {
        // The answer exists and may have used budget: send it, without a turn id, so no signals are asked for.
        console.error('order: could not store the turn');
      }
    }
    return c.json<OrderResult>(result);
  };

  // 3 rate limit. Without the salt an IP hash is guessable, so fail closed and store nothing.
  if (!c.env.IP_SALT_SECRET) return c.json(houseMenu('disabled'));
  const key = await ipKey(networkOf(ip), c.env.IP_SALT_SECRET, utcDay(now));
  if (!(await checkRate(c.env.DB, key, now))) return c.json(houseMenu('rate-limit'), 429);

  // 4 screen
  const screened = screenInput(text);
  if (!screened.ok) return c.json<OrderResult>({ kind: 'refused', reason: screened.reason });

  // 5 facts (no AI, no budget)
  const fact = answerFromProfile(text, profile);
  if (fact) return answer({ kind: 'fact', ...fact });

  // kill switch
  if (c.env.ORDER_ENABLED !== 'true') return c.json(houseMenu('disabled'));

  // 7 keyword retrieval first: it's local and free, so with no vectors an order nothing matches never spends budget
  if (Object.keys(vectors).length === 0 && retrieve(searchIndex, text).length === 0) return nothingSupports(c, text, now, answer);

  // 6 daily AI budget. One slot covers the query embedding (under 1 Neuron) and the model call.
  const cap = Number(c.env.AI_DAILY_CAP ?? DAILY_AI_CAP);
  if (!(await takeBudget(c.env.DB, now, Number.isInteger(cap) && cap >= 0 ? cap : DAILY_AI_CAP))) return c.json(houseMenu('budget'));

  // 7b hybrid retrieval: keywords plus meaning; any embeddings failure falls back to keywords
  query.weights = await loadWeights(c.env.DB, baseWeights);
  const chunks = await retrieveHybrid(searchIndex, vectors, c.env.AI, text, 6, undefined, query);
  if (chunks.length === 0) return nothingSupports(c, text, now, answer);

  // 8 model (throws → house menu via the caller) · 9 citations · 10 nothing survived
  const past = conversationId ? await history(c.env.DB, conversationId) : [];
  const behaviour = orderKind(text) === 'behaviour';
  const evidence = behaviour ? preferStories(chunks) : chunks;
  const chunkIds = evidence.map((k) => k.id);
  if (behaviour) {
    const said = enforceAnswer(await callModel(c.env.AI, c.env.ORDER_MODEL, buildMessages(text, evidence, past, 'behaviour'), sentencesSchema), evidence, text);
    return said ? answer({ kind: 'answer', ...said }, chunkIds) : nothingSupports(c, text, now, (r) => answer(r, chunkIds), chunks[0]?.id);
  }
  const raw = await callModel(c.env.AI, c.env.ORDER_MODEL, buildMessages(text, chunks, past));
  const layers = enforceCitations(raw, chunks, text);
  if (layers.length === 0) return nothingSupports(c, text, now, (r) => answer(r, chunkIds), chunks[0]?.id);
  return answer({ kind: 'mix', layers }, chunkIds);
}

/** Step 10: an honest "no", and the order is kept (text only) so it can become a future post. */
async function nothingSupports(
  c: Context<{ Bindings: Env }>,
  text: string,
  now: number,
  answer: (r: OrderResult) => Promise<Response>,
  closest?: string,
) {
  await logUnknown(c.env.DB, text, now);
  return answer({ kind: 'none', message: NOTHING_SUPPORTS, ...(closest ? { closest } : {}) });
}
