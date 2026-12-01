export const BURST_LIMIT = 5;
export const BURST_WINDOW_MS = 10 * 60_000;
export const DAILY_LIMIT = 30;
// Worst case ≈ 84 Neurons/call (6 full chunks + 512 output tokens) × 100 = 8,400, under the 10,000/day free
// allowance however much content grows. Measured today: 17.9 avg, 24.7 max (md-files/Research.md §5).
export const DAILY_AI_CAP = 100;

export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * What a rate limit counts as one visitor: an IPv4 address, or the /64 network of an IPv6 address, because a single
 * connection is handed a whole /64 and could otherwise use a new address for every order.
 */
export function networkOf(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head = '', tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

/** sha256 hex of `ip|salt|day`: one-way, and rotates every UTC day so keys can't be linked across days. */
export async function ipKey(ip: string, salt: string, day: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${salt}|${day}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Records the request and returns true only if it is within both limits.
 * One INSERT … SELECT … WHERE statement, so check-and-record is atomic.
 * The key already rotates per UTC day, so every row under it counts toward the daily limit.
 */
export async function checkRate(db: D1Database, key: string, now: number, burst = BURST_LIMIT, daily = DAILY_LIMIT): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `INSERT INTO rate_limits (key, ts)
       SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM rate_limits WHERE key = ?1 AND ts > ?2 - ?3) < ?4
         AND (SELECT COUNT(*) FROM rate_limits WHERE key = ?1) < ?5`,
    )
    .bind(key, now, BURST_WINDOW_MS, burst, daily)
    .run();
  return meta.changes === 1;
}

/** Takes one model call from today's budget; false once `cap` is reached. The UPDATE's WHERE makes it race-safe. */
export async function takeBudget(db: D1Database, now: number, cap = DAILY_AI_CAP): Promise<boolean> {
  const day = utcDay(now);
  const [, update] = await db.batch([
    db.prepare('INSERT INTO ai_budget (day, calls) VALUES (?1, 0) ON CONFLICT (day) DO NOTHING').bind(day),
    db.prepare('UPDATE ai_budget SET calls = calls + 1 WHERE day = ?1 AND calls < ?2 RETURNING calls').bind(day, cap),
  ]);
  return (update?.results.length ?? 0) === 1;
}
