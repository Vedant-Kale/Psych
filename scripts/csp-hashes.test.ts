import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildHeaders, collectInlineScriptHashes, MAX_HEADER_LINE, pagePath } from './csp-hashes.ts';

const sha = (s: string) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;

describe('collectInlineScriptHashes', () => {
  it('hashes each inline script and ignores src scripts', () => {
    const html = `<script>a()</script><script src="/x.js"></script><script id="_R_">self.__next_f=1</script><script src='/y.js' async></script>`;
    expect(collectInlineScriptHashes(html)).toEqual([sha('a()'), sha('self.__next_f=1')]);
  });

  it('hashes JSON-LD data blocks too and keeps exact bytes, including unicode', () => {
    const json = '{"name":"Vedant — Kale"}';
    expect(collectInlineScriptHashes(`<script type="application/ld+json">${json}</script>`)).toEqual([sha(json)]);
  });

  it('matches end tags with whitespace or different case, as browsers do', () => {
    expect(collectInlineScriptHashes('<script>c()</script >')).toEqual([sha('c()')]);
    expect(collectInlineScriptHashes('<SCRIPT>d()</SCRIPT\n>')).toEqual([sha('d()')]);
    expect(collectInlineScriptHashes('<script>e()</script\t\n bar>')).toEqual([sha('e()')]);
  });

  it('does not treat data-src or a src word in content as a src attribute', () => {
    expect(collectInlineScriptHashes('<script data-src="x">b()</script>')).toEqual([sha('b()')]);
  });
});

describe('pagePath', () => {
  it('maps built html files to the URL Cloudflare serves', () => {
    expect(pagePath('index.html')).toBe('/');
    expect(pagePath('facts/index.html')).toBe('/facts/');
    expect(pagePath('palace/why-bars-light-amber/index.html')).toBe('/palace/why-bars-light-amber/');
    expect(pagePath('about.html')).toBe('/about');
  });
});

describe('buildHeaders', () => {
  const headers = buildHeaders({ '/': [sha('a()')], '/facts/': [sha('b()'), sha('b()')] }, [sha('n()')]);
  /** The `_headers` block for one path, as its lines. */
  const block = (path: string) => {
    const lines = headers.split('\n');
    const start = lines.indexOf(path);
    return lines.slice(start + 1, lines.findIndex((l, i) => i > start && !l.startsWith('  ')));
  };
  const cspOf = (path: string) => block(path).find((l) => l.trim().startsWith('Content-Security-Policy:'))!;

  it("no CSP has 'unsafe-inline' or 'unsafe-eval'", () => {
    expect(headers).not.toMatch(/unsafe-inline|unsafe-eval/);
  });

  it("gives each page only its own hashes, and the unmatched-path rule the 404 page's", () => {
    expect(cspOf('/')).toContain(sha('a()'));
    expect(cspOf('/')).not.toContain(sha('b()'));
    expect(cspOf('/facts/')).toContain(sha('b()'));
    expect(cspOf('/facts/')).not.toContain(sha('a()'));
    expect(cspOf('/*')).toContain(sha('n()'));
    expect(cspOf('/*')).not.toContain(sha('a()'));
  });

  it('detaches the site-wide CSP before a page sets its own, so Cloudflare sends one CSP', () => {
    expect(block('/facts/').slice(0, 2)).toEqual(['  ! Content-Security-Policy', cspOf('/facts/')]);
    expect(block('/*').some((l) => l.includes('! Content-Security-Policy'))).toBe(false);
  });

  it('locks down framing, objects and base on every CSP', () => {
    for (const p of ['/', '/facts/', '/*']) {
      expect(cspOf(p)).toContain("object-src 'none'");
      expect(cspOf(p)).toContain("base-uri 'none'");
      expect(cspOf(p)).toContain("frame-ancestors 'none'");
    }
  });

  it('puts the full security header set on every path', () => {
    for (const h of [
      'Strict-Transport-Security: max-age=63072000; includeSubDomains',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'X-Content-Type-Options: nosniff',
      'Permissions-Policy: camera=(), microphone=(), geolocation=()',
    ]) {
      expect(headers).toContain(`  ${h}`);
    }
    expect(headers.startsWith('/*\n')).toBe(true);
  });

  it('dedupes and sorts hashes so the file is stable', () => {
    expect(buildHeaders({ '/': [sha('b()'), sha('a()'), sha('a()')] }, [])).toBe(buildHeaders({ '/': [sha('a()'), sha('b()')] }, []));
  });

  it('refuses a CSP line longer than Cloudflare allows', () => {
    const many = Array.from({ length: 60 }, (_, i) => sha(String(i)));
    expect(() => buildHeaders({ '/big/': many }, [])).toThrow(new RegExp(`/big/.*${MAX_HEADER_LINE}`));
  });
});
