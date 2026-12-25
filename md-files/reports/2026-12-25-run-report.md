# Run report: 2026-12-25

Covers the unattended run and the follow-up work in the same session. Written for the owner.

## Summary

Nine pull requests merged and nine issues closed (#135, #136, #137, #179, #181, #183, #185, #187, #189). The live site is on the latest deploy and healthy.

The goal was ten tickets. I reached three feature tickets, because those were the only ones not blocked by an owner-only step. The remaining time went on bugs and audit fixes found along the way.

## Merged pull requests

| PR | Issue | What |
|---|---|---|
| #176 | #135 | `/pitch` page |
| #177 | #136 | `/about` page and a `hobbies` field in the profile |
| #178 | #137 | `/study` page |
| #180 | #179 | Audit fixes: logging, evals trigger, route list, shared e2e checks |
| #182 | #181 | Eval accepts either source for "led a team"; Pillai College of Engineering named |
| #184 | #183 | The Order answers behaviour questions from stories |
| #186 | #185 | Signal handler returns 503 on a database error; a missing client address returns 400 |
| #188 | #187 | Weights test no longer times out |
| #190 | #189 | Ship script kept in the repo at `scripts/ship.sh` |

## Feature pages

### /pitch (#135)
- Links the captaincy story and lists two achievements: "Captain of the football team at Pillai College of Engineering" and "Won the inter-college football tournament as captain, final 4-3".
- Uses the existing pitch skin (dark green with a gold accent) as the golden-dusk skin. No new skin was written.
- The achievements are hard-coded from the captaincy post. A `shortcut:` comment says to move them to `profile.yaml` when a second achievement exists.

### /about (#136)
- Shows the name, headline and location from the profile, and exactly the twelve hobbies you gave, in order: football, movies, reading, music, driving, adventures, painting, philosophy, gym, psychology, physics, maths.
- The profile schema gained a required `hobbies` list. The test was written first and failed before the field existed.
- Three test fixtures needed the new field: `lib/order/interview.test.ts`, `scripts/build-search-index.test.ts` and `worker/test/screen.test.ts`.

### /study (#137)
- Shows the degree in progress (Master of Artificial Intelligence, RMIT University) and links to `/influences/`.
- A Certificates section renders only when certificates exist. `content/certificates/` is empty today, so it does not show.

### Across all three
- The Skip the world bar links to all five zones, because each zone is now marked `ready`.
- Sitemap and Lighthouse URLs were added for each page.
- Each page works without JavaScript, and axe found no violations.

## Audit

I ran a repo audit and found nothing that had to be fixed. The Order path holds up:
- Rate limits and the daily AI budget are single atomic SQL statements.
- Turnstile and the IP salt both fail closed.
- Signals are tied to stored turns that passed Turnstile.
- Learning is capped per conversation and per day.
- Purge covers every table.

Fixes applied from the audit:
1. The Order's catch-all in `handler.ts` and embedding failures in `retrieve.ts` now log with `console.error`. Before, they swallowed errors with no trace.
2. The evals workflow no longer triggers on `*.test.ts` edits.
3. `staticRoutes` is built from the ready zones, so a new page no longer needs an edit in `lib/site.ts`.
4. Zone skin, skip-bar and no-JavaScript e2e checks live in one `e2e/zones.spec.ts`. Axe stays in `pages.spec.ts`. About 90 lines removed.
5. A database failure in `POST /api/signal` now logs and returns 503 instead of a bare 500.
6. Orders and signals without a `cf-connecting-ip` header now get a 400, so unknown visitors cannot share one rate-limit bucket. Cloudflare always sets the header, and all existing tests and the eval runner send it.

## The evals regression

**Symptom.** `[interview] tell me about a time he led a team` failed (26/27 passed). The last green scheduled run was 2026-12-21. Triggering `Evals` by hand on `main` confirmed `main` itself fails.

**Cause.** The StellarForge page, merged 2026-12-23, says "I was the idea owner, the team lead for splitting the work…". For "led a team" that chunk now competes with the captaincy story.

**First attempt (your decision: accept either source).** I changed the eval to accept captaincy or StellarForge, using a new `mustCiteAny` field with a unit test. It still failed, now as `kind none`. The citation guardrail drops StellarForge sentences, because that page is a project description and not a first-person story. The visitor got "Nothing in my work supports that yet", which is worse than before.

**Fix (#183).**
- Story chunks are flagged `story: true` in the search index.
- When the top-ranked chunk for a behaviour question is a story, the answer draws only from stories. If the top chunk is a project, nothing is filtered.
- My first version filtered whenever any story appeared in the results. That broke the "why row-level security" test, because a story chunk ranked fifth. Local `verify` caught it before the PR, and the top-chunk rule fixed it.

**Result.** The live eval on PR #184 passed 27/27, and so did the run on PR #186.

## CI and deploy incidents

- **`evals` red on #177.** `evals` was red when I merged #177. It is not a required check, and I merged before investigating. The same case failed again on the next PR, which led to the investigation above. I should have looked at the first failure.
- **Weights test timeout.** The `main` CI run for 7a0ce75 failed on `worker/test/weights.test.ts` ("never leaves [0.5, 2.0], however many days of pressure"). It timed out at 5000 ms in a loop of about 500 sequential D1 writes. The deploy was skipped. I re-ran the failed job, and it passed and deployed. The test now makes 42 calls (seven a day fills the 0.2 day cap, so four days push the floor past 0.5, and two days push the ceiling past 2.0). I confirmed it still fails when the clamp is removed.

## Live site check

After the last deploy:
- `/`, `/desk/`, `/pitch/`, `/venue/`, `/about/`, `/study/`, `/facts/`, `/order/`, `/influences/`, `/privacy/`, the captaincy post, `/sitemap.xml` and `/api/health` all return 200. An unknown path returns 404.
- `/pitch/` shows "Pillai College of Engineering". `/about/` lists the twelve hobbies in order. The sitemap has 18 URLs.
- The Content-Security-Policy, HSTS, `nosniff` and referrer-policy headers are present.
- `/api/order` and `/api/signal` reject bad input with JSON errors (403 and 400), not 500s.

## Ship script

The script died silently after opening a PR, so #180 and #182 needed a manual check and merge. Cause: `set -e` plus `gh pr checks`, which exits non-zero while checks are pending or failed.

It now lives at `scripts/ship.sh` (`scripts/ship.sh <issue> <title>`, run from a feature branch):
- No `set -e`. Every exit prints `SHIP STOPPED: <reason>`.
- It merges only when every check except `evals` has passed. If `evals` failed, it prints a note and still merges.
- It confirms the PR state is `MERGED` and prints the new `main` commit.
- Shipping PR #190 was its first full end-to-end run, and it worked. PR #192 (this report) went through it cleanly too. The failure and pending-check paths are still untested.

## What I did not do or check

- **Test-first slips.** `/about` was test-first. For `/pitch` and `/study` I wrote the spec and the page together. The `mustCiteAny` test was not run red first.
- **Lighthouse** was never run locally. CI passed it on every PR.
- **Not verified live:** real Order answers, the 503 path and the missing-address 400 path. Production has the AI off (`ORDER_ENABLED` is `false`), `/api/order` needs a Turnstile token I cannot mint, and Cloudflare always adds the client address. The worker tests and the green `evals` runs cover these.
- **Untracked files** `.claude/`, `skills-lock.json` and `spikes/dist/` were untracked before I started. I left them alone.
- **This report** was committed afterwards, as PR #192 (issue #191).

## Waiting on you

1. **#138, the W1 quality gate.** It needs your phone check, three recruiter or mentor trials, and the W2 go/no-go recorded in `Context.md`. Everything in W2 and W3 (#140 to #152) is blocked until you record it.
2. **#129.** Confirm the wording of the three project pages. The content is merged.
3. **#144, #60, #70, #71.** These are owner-action tickets.
