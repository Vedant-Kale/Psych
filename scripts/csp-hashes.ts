import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Cloudflare `_headers` limit per line (name + value + indent). */
export const MAX_HEADER_LINE = 2000;

/**
 * `'sha256-…'` for each inline `<script>` (no `src`). Script text is raw in HTML, so the bytes hashed are the bytes served.
 * End tags match the way browsers parse them: any case, and anything up to `>` after the name.
 */
export function collectInlineScriptHashes(html: string): string[] {
  const hashes: string[] = [];
  for (const [, attrs = '', body = ''] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)) {
    if (/(?:^|\s)src\s*=/i.test(attrs)) continue;
    hashes.push(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
  }
  return hashes;
}

/** URL path Cloudflare serves a built file at: `facts/index.html` is `/facts/`, `about.html` is `/about`. */
export function pagePath(file: string): string {
  return '/' + file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
}

function cspLine(scripts: string[], where: string): string {
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${[...new Set(scripts)].sort().join(' ')} https://challenges.cloudflare.com https://static.cloudflareinsights.com`,
    'frame-src https://challenges.cloudflare.com',
    "connect-src 'self' https://cloudflareinsights.com",
    "img-src 'self' data: blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
  const line = `  Content-Security-Policy: ${csp}`;
  if (line.length > MAX_HEADER_LINE) {
    throw new Error(`CSP for ${where} is ${line.length} chars, over Cloudflare's ${MAX_HEADER_LINE}`);
  }
  return line;
}

/**
 * `_headers` content: each page's CSP lists only that page's inline-script hashes; `/*` carries the 404 page's,
 * for every path no page rule matches. Cloudflare joins duplicate headers with a comma (two CSPs enforced at once),
 * so each page rule first detaches the `/*` CSP with `!`.
 */
export function buildHeaders(pages: Record<string, string[]>, notFound: string[]): string {
  const security = [
    '  Strict-Transport-Security: max-age=63072000; includeSubDomains',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Content-Type-Options: nosniff',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  ];
  const rules = Object.keys(pages)
    .sort()
    .flatMap((path) => [path, '  ! Content-Security-Policy', cspLine(pages[path]!, path), '']);
  return ['/*', cspLine(notFound, '/*'), ...security, '', ...rules].join('\n');
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith('.html'))
    .map((e) => relative(dir, join(e.parentPath, e.name)));
}

function main() {
  const pages: Record<string, string[]> = {};
  let notFound: string[] = [];
  for (const f of htmlFiles('out')) {
    const hashes = collectInlineScriptHashes(readFileSync(join('out', f), 'utf8'));
    if (f === '404.html') notFound = hashes;
    else pages[pagePath(f)] = hashes;
  }
  writeFileSync('out/_headers', buildHeaders(pages, notFound));
  console.log(`csp: ${Object.keys(pages).length} per-page CSPs + 404 fallback → out/_headers`);
}

if (import.meta.main) {
  try {
    main();
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
