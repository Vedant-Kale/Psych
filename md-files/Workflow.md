# PSYCH — Workflow

How a change moves from idea to production, and why each step exists. This is **GitHub Flow** (short-lived branches off a protected `main`), the model most product companies use: GitHub, Shopify, Stripe and Cloudflare all run variants of it. It suits PSYCH because there's one deployable thing (the site + Worker) and every merge to `main` ships.

## The flow

```mermaid
flowchart LR
  A[Issue / ticket<br/>acceptance criteria] --> B[Branch off main<br/>feat/05-skeleton-live]
  B --> C[Failing test first<br/>then code]
  C --> D[Small commits<br/>Conventional Commits]
  D --> E[Push often]
  E --> F[Pull request<br/>Closes #N]
  F --> G{CI checks<br/>verify + secrets + lighthouse}
  G -- red --> C
  G -- green --> H[Preview deploy<br/>review the real thing]
  H --> I[Code review<br/>checklist + comments]
  I -- changes --> C
  I -- approved --> J[Squash merge<br/>into protected main]
  J --> K[Deploy to production<br/>branch auto-deleted]
  K --> L[Issue auto-closes]
```

## Each step and why

| Step | What we do | Why companies do it |
|---|---|---|
| **1. Ticket** | Every change starts as a GitHub issue with acceptance criteria and "Blocked by" links | Work is agreed before it's built. Reviewers check the PR against written criteria, not memory. Issues give a searchable history of *why* |
| **2. Branch** | `<type>/<issue#>-<slug>` off the latest `main`, e.g. `feat/05-skeleton-live`, `fix/31-csp-hash` | `main` always works. Each idea is isolated, so a half-done change never blocks others or reaches users |
| **3. Test first** | Write the failing test, watch it fail, make it pass (TDD) | Proves the test can catch the bug. Leaves a safety net so later changes can't silently break this one |
| **4. Commits** | Small, focused, [Conventional Commits](https://www.conventionalcommits.org): `feat(order): rate limit`, `fix(csp): hash inline script`, `docs:`, `test:`, `chore:` | Readable history; each commit is easy to review or revert. Prefixes let tools build changelogs and version numbers |
| **5. Push often** | Push the branch after each meaningful commit | Backup off your laptop; CI starts early so problems surface in minutes, not at the end |
| **6. Pull request** | Open a PR using the template; body says `Closes #N` | One place for the diff, discussion, checks and the decision. `Closes #N` links code to the ticket and closes it on merge |
| **7. CI gate** | `verify` (lint, typecheck, unit, build, e2e + axe) and `secrets` (gitleaks) must pass | Machines catch the boring mistakes every time. Nobody can merge red code, including the owner |
| **8. Preview** | Each PR gets its own Cloudflare preview URL | Review the running site, not just code. Catches visual and real-device problems before users see them |
| **9. Review** | Read the diff against the ticket; a Claude `/code-review` pass plus owner read-through; resolve every comment | A second pair of eyes finds what the author can't see. Solo devs use review tools to get that second view |
| **10. Squash merge** | One commit per PR on `main`, titled like the PR | `main` history reads as a list of finished features; any feature can be reverted in one step |
| **11. Deploy** | Push to `main` triggers verify → `wrangler deploy` (production), then `wrangler deploy --env staging` (staging: own Worker and D1, AI on, for the simulator and the private beta); branch deleted | Production always equals `main`. No manual deploys, so no "works on my machine" releases |
| **12. Release** | Tag milestones (`v0.1.0` at M1, …); evals run on tags | Named points you can roll back to; heavy checks run when they matter |

## Guard rails on `main` (branch protection)

| Rule | Why |
|---|---|
| PR required; no direct pushes | Every change passes the same gate |
| Required checks: `secrets`, `verify` | Red code can't merge |
| Branch must be up to date with `main` | Checks ran against what will actually ship |
| All review conversations resolved | Nothing raised in review is forgotten |
| Linear history, squash merge only | Clean, revertible history |
| No force pushes, no deletion | History can't be rewritten or lost |
| Apply rules to admins too | The owner follows the same rules as everyone |

Approval count is 0 because GitHub won't let you approve your own PR; the review step is still done and recorded in the PR.

## Security built into the flow

| Control | Catches |
|---|---|
| GitHub secret scanning + push protection | A token blocked at `git push`, before it's public |
| gitleaks in CI | Secrets anywhere in the PR's history |
| Dependabot alerts + weekly update PRs | Known-vulnerable dependencies and Actions |
| CodeQL code scanning (free on public repos) | Injection and unsafe patterns in TypeScript |
| CI token `permissions: contents: read` | A compromised step can't write to the repo |
| Cloudflare token scoped to Workers + D1, stored as a GitHub secret | Leaked deploy credentials can't touch anything else |
| `.gitignore` for `.env*`, `.dev.vars`, `captures/` | Secrets and likeness originals never staged |

## Daily commands

```bash
git switch main && git pull
git switch -c feat/06-content-schema
# ...test, code, commit...
git push -u origin feat/06-content-schema
gh pr create --fill
gh pr checks --watch
gh pr merge --squash --delete-branch
```

## Order of work

The tracker is GitHub: milestones W1, W2 and W3 hold the tickets, the "PSYCH" project board shows Todo, Doing, Review and Done, and `Blocked by` links (native blocking edges) say what can start. Work the **frontier**: any ticket whose blockers are all closed. Order v2's owner tickets (#60, #70, #71) are parked on W2 until W1 is done (decision #44).

**Slice size.** A slice is at most 2 days from branch to merge. If it is going to take longer, split the ticket. The WIP limit is 1 ticket in Doing. A zone page that is not finished may merge unlinked from `/`, so it ships dark instead of waiting on a long branch.

The one exception to "PR for everything" was the bootstrap commit that created this repo: branch protection needs a `main` branch to protect.

## Skill allocation

One tool per job. A skill is loaded once, at the start of the ticket that needs it, never "just in case". Decision #46.

| Job | Tool | Not used |
|---|---|---|
| Chat voice, commit messages | `caveman`, `caveman:caveman-commit` | its other skills |
| Code size, reuse, PR diff review, milestone audit | `ponytail`, `ponytail:ponytail-review`, `ponytail:ponytail-audit` | `ponytail-debt/gain/help` |
| Plan documents | `superpowers:writing-plans` | brainstorming (grilling is done) |
| Tickets | owner runs `/mattpocock-skills:to-tickets` | |
| Failing test first | `mattpocock-skills:tdd` | `superpowers:test-driven-development`, `ecc:tdd-workflow`, `ecc:tdd-guide` |
| Done check | `superpowers:verification-before-completion` plus `npm run verify` | `ecc:verification-loop`, `ecc:quality-gate` |
| Bugs | `superpowers:systematic-debugging` | |
| Security | `ecc:security-review`, only when the worker, API, CSP, secrets or user input changes; CodeQL, gitleaks and Dependabot run in CI | |
| 2D design and accessibility | `frontend-design:frontend-design`, `ecc:frontend-a11y` | style-system skills, `taste-skill`, `ecc:accessibility` |
| 3D world | `build-threejs-scroll-worlds`; `3d-retina-resolution` only when tuning phone frame rate; Blender MCP for baking | `threejs`, the GSAP and scroll-storytelling skills |
| Slowness | `ecc:react-performance` only for a real problem; Lighthouse and traces from the Chrome DevTools MCP | |
| Browser checks | the repo's Playwright tests for end-to-end and screenshots | other browser tools |
| Library API | Context7 (needs authorizing via `/mcp`) | |
| Connectors | Gmail, only to email the owner when blocked | Notion, Drive, Calendar, Canva, Microsoft 365, Higgsfield, Expo, Remotion, LinkedIn, slides |

**Caveman and ponytail do not mix.** `caveman` owns how I write to the owner in chat, and commit messages. It never touches code, docs, tickets or PR text, which are plain prose. `ponytail` owns the code and its test: whether to build, what to reuse, the smallest diff, and the review. Its "skipped or risk" line goes in the PR description. Neither reads the project docs; the ticket names what each needs. If they conflict: correctness first, then the smallest diff, then brevity; a clear reply beats a short one.

No sub-agents unless the owner asks.

## Phases (from 2026-12-23)

Phase 1 (W1) builds the 2D portfolio on the final structure, then the world (W2, W3). Work happens on branches and merges to `main` only when a slice passes `npm run verify`, so the live site never breaks.

## Pinned skills (versions in use on 2026-12-23)

| Skill or plugin | Version |
|---|---|
| mattpocock-skills (tdd, to-tickets, grilling) | 1.3.1 |
| ponytail (ponytail, review, audit) | 5.3.3 |
| caveman | 4.1.0 |
| superpowers (writing-plans, verification-before-completion, systematic-debugging) | 7.0.2 |
| ecc (security-review, frontend-a11y, react-performance) | 2.2.3 |
| frontend-design | 1.1.1 |

A skill in the table above may change only in a PR that edits this table. Not used: `taste-skill` (removed from the repo), the voltagent agents, Remotion, Expo, LinkedIn and slides plugins.

## Blender MCP and generators

Use the Blender MCP only with its Poly Haven integration (CC0 assets). Never use its paid generators (Hyper3D, Meshy, Tripo, fal.ai). Higgsfield stays unused. Every downloaded asset gets a line in `CREDITS.md` with its licence before it is committed.
