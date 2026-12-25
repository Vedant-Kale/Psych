# Audit of the parts the first audit did not read (2026-12-25)

The first audit (see `2026-12-25-run-report.md`) read the Order path, the zone pages, the CI workflow and the wrangler config. This one covers what it skipped: the deploy workflow, three build scripts and the open Dependabot pull requests. Read-only: nothing here changed any code.

Not read: `scripts/gap-report.ts`, `scripts/make-conversations.ts`, the Blender and asset tooling, and `spikes/`.

## Findings

### 1. Dependabot PR #158 may break the production deploy (check before merging)
`.github/workflows/deploy.yml` uploads the build with `actions/upload-artifact@v7` in the staging job and downloads it with `actions/download-artifact@v7` in the production job. PR #158 bumps only the download side to v8. If v7 and v8 do not read each other's artifacts, the production job would fail to find the build on the first `main` deploy after the merge, so staging would deploy and production would not. The PR's own checks pass, because the deploy workflow does not run on Dependabot PRs.
**Fix:** merge the upload and download bumps together, or hold #158 until an `upload-artifact` v8 bump exists. Check the release notes of both actions first. I did not verify whether the two versions are compatible.

### 2. Dependabot PRs #153 and #160 bump the same package (decide which)
Both bump `hono` from 4.13.21: #153 to 4.13.26 (a patch) and #160 to 5.0.3 (a major version). All checks are green on both, but a major bump can change routing and context APIs that `worker/src/index.ts` and the Order handlers use. They conflict with each other.
**Fix:** merge #153 and close #160 for now. Take the major upgrade as its own ticket, with a read of the hono 5 migration notes.

### 3. A failed embeddings call quietly ships keyword-only search
`scripts/embed-chunks.ts` catches any failure, logs a `::warning::` and writes an empty `vectors.json`. The deploy then goes out with plain keyword retrieval, and the Order's answers get worse with no failed check to show for it. Staging builds once and production reuses that build, so production inherits whatever staging got. This is a deliberate choice (a comment says so), but the only sign is one annotation in the CI run.
**Fix, if you want it:** fail the build when `CLOUDFLARE_API_TOKEN` is set and embeddings fail, or have the smoke check confirm `vectors.json` is not empty. This is a decision for you, so I have not changed it.

### 4. Build artifact kept for one day
The staging job uploads the build with `retention-days: 1`. If a deploy run is re-run after more than a day, the production job cannot download it. Low risk, because re-runs normally happen within minutes.

## Checked and fine
- **Deploy ordering.** Only the head commit of `main` deploys, so two close merges cannot deploy out of order. Staging deploys and passes a smoke check before production starts, and the D1 time-travel bookmark is recorded before each migration.
- **Preview deploys** run only for same-repo pull requests and never for Dependabot, so dependency-bot code cannot reach secrets. Shell values come in through `env`, not inlined expressions.
- **CSP build** (`scripts/csp-hashes.ts`): each page gets its own hashes, the 404 page's hashes sit on `/*`, and the script fails the build when a header line is longer than Cloudflare's 2000-character limit. Script end tags are matched as browsers parse them.
- **Asset size check** (`scripts/check-asset-sizes.ts`): stops at 20 MiB against Cloudflare's 25 MiB limit.
- **Vector size guard**: `vectors.json` over 1 MiB fails the build.
- **Launch gates** (`evals/gates.ts`): a gate with too little data reports `no-data` and never passes by default, so the AI cannot be declared launch-ready without enough held-out turns, followups, ratings and daily-call data. The exit code is non-zero unless every gate passes.
- **Graph build** (`scripts/build-graph.ts`): duplicate slugs and links to unknown slugs fail the build, and the layout is seeded, so builds are repeatable.
- **Simulator** (`evals/simulate.ts`): a run is capped by `--max-model-turns`, each turn uses its own client address so it never trips the visitor rate limit, any over-claim fails the run, and the batch rotates daily so a capped run covers a different slice each day.
