# PSYCH — Technology

Every technology used, why, and what was rejected. Evidence in [Research](Research.md). The stack table below was checked against `package.json` on 2026-12-23: rows say **installed** or **planned**, so nothing is listed that is not there.

## 1. Hosting and cost

**Cloudflare free plan, $0, no card.** Workers with static assets + one Worker for the API + Workers AI + D1.

Why Cloudflare: no non-commercial clause (needed once client inquiries start); static asset requests free and unlimited; nothing sleeps; free AI with a hard daily stop (a bill is impossible); free database; Turnstile and analytics included.

Key free limits that shape the build:
| Limit | Value | Consequence |
|---|---|---|
| Static file size | 25 MiB each; 20,000 files | CI fails files > 20 MiB; split or R2 |
| Worker requests | 100,000/day | Only `/api/*` runs Worker code |
| Worker CPU | 10 ms per request | Indexing and heavy work at build time |
| Workers AI | 10,000 Neurons/day, resets 00:00 UTC (~10–11am Melbourne) | Daily cap in code + house menu |
| D1 | 5M rows read/day, 100k written/day, 5 GB | Plenty |
| Firewall rate-limit rules | 1 | Per-IP counters in D1 |
| Email Routing | Needs a domain on Cloudflare DNS | Inquiries stored in D1 until the domain is claimed |

## 2. Stack

| Area | Choice | Version policy |
|---|---|---|
| Runtime | Node.js 24 LTS | `.nvmrc` |
| Framework | Next.js App Router, `output: 'export'`, TypeScript strict. Installed | Next 16.4.x (16.5+ blocked until the per-page CSP ticket #156) |
| UI | React 19, installed. Tailwind and Motion are not installed; zone skins use CSS variables, and the W1 shared-base ticket decides if anything more is needed | pinned minor |
| 3D | Planned for W2: three.js, React Three Fiber, drei (WebGL), loaded after the 2D page. Not installed | pin three.js exactly |
| Post-processing | Planned for W3 (character outline, soft bloom). Not installed | pinned |
| Gaussian splats | Dropped (decision #41: no scans) | — |
| Scroll / camera | Planned for W2: drei `CameraControls`; scroll and arrow keys drive one rotation value. GSAP and Lenis dropped | pinned |
| Palace layout | `d3-force-3d` at build time (seeded). Installed | pinned |
| Content | Markdown + Zod via Content Collections. Installed | pinned |
| Search for The Order | MiniSearch (BM25). Installed | pinned |
| API | Cloudflare Worker, Hono, Zod. Installed | pinned |
| AI | Workers AI, JSON mode; model chosen by evals; Groq free as backup only if needed | config value |
| Embeddings (Order v2) | Workers AI `@cf/baai/bge-small-en-v1.5`; chunk vectors computed at deploy, query vector per order | config value |
| Database | Cloudflare D1 + SQL migrations | — |
| Bot check | Cloudflare Turnstile | — |
| Analytics | Cloudflare Web Analytics (cookieless) | — |
| Tests | Vitest (unit and Worker), Playwright on Desktop Chrome, Pixel 7 and iPhone 15 (WebKit) with `@axe-core/playwright`, Lighthouse CI (mobile). All installed | pinned |
| CI/CD | GitHub Actions (public repo, free), Wrangler deploy | — |
| Security tooling | gitleaks, `npm audit`, Dependabot | — |
| 3D pipeline | Planned for W2: Blender bake → glTF-Transform (meshopt, KTX2) | — |
| Character | Planned for W3: VRoid Studio (free) → VRM → three-vrm; replaces scans and filmed loops (decisions #28, #41) | — |

## 3. Rejected, and why

| Rejected | Why |
|---|---|
| Vercel Hobby | Personal/non-commercial only |
| Netlify Free | ~15 GB/month bandwidth ≈ 150 heavy visits |
| GitHub Pages, Azure SWA Free | Personal / non-business framing; no backend (Pages) |
| Render, Supabase free | Sleep / pause / expiry |
| Deno Deploy | Shutting down ~April 2027 |
| OpenNext server runtime on Workers | 10 ms CPU, script size; pages don't need a server |
| Gemini free tier | Trains on prompts; bars EEA/UK users |
| GitHub Models | Retired 2026-07-30 |
| Contentlayer | Abandoned |
| Vector database | Corpus too small; BM25 static index is enough |
| Hosted CMS, Sveltia token mode | Lock-in; token in browser |
| WebGPU-only code, Theatre.js | iOS risk; not needed |
| RMIT infrastructure, licences, Val | RMIT IT Acceptable Use Standard bans commercial use; Val has no API |

## 4. Student resources to use

| Resource | Use | When |
|---|---|---|
| GitHub Student Developer Pack | Free first-year domain (.me / .tech / Name.com); Copilot Student; JetBrains | Domain at inquiry launch |
| RMIT email | Verify student offers only; never the login for hosting, domain or API accounts | Now |
