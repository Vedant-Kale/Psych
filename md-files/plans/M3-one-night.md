# M3 One Night Implementation Plan

> **Status: DRAFT. Waiting for the owner's approval of section "Owner decisions" and for spikes S1 (#3) and S2 (#4).**
> **For agentic workers:** use superpowers:executing-plans, one ticket per branch and PR (md-files/Workflow.md).

**Goal:** the five hours as one continuous, cinematic 3D take that matches the research references and still reads as plain HTML.

**Architecture:** light is computed offline and painted onto the scenes (baked in Blender); the browser only blends two bakes, adds reflections and a thin film-like finish. One canvas sits behind the existing HTML night. Scroll and the clock already give one `progress` value; the camera and the light follow it.

**Tech Stack:** three.js 0.187 (pinned), React Three Fiber, drei, pmndrs postprocessing, Spark (splats), Blender (headless Python scripts), glTF.

**Spec:** [Design](../Design.md) §3, §5–§10; evidence in [Immersive 3D portfolio research](../../reports/Immersive%203D%20portfolio%20research.md) and [Borrowing report](../../docs/research/2026-11-24-borrowing-report.md).

## Where the site stands against the research

| What the references do | Source | PSYCH today | Closed by |
|---|---|---|---|
| Baked global illumination and ambient occlusion | Lusion | Flat CSS gradients | Tasks 2, 5–7 |
| HDRI for reflections only (brass, glass) | Lusion | None | Task 2 |
| Thin finish: bloom, tone mapping, vignette, grain | Lusion, Shopify | None | Task 1 |
| One camera take on an authored path | Santamaria, Giulio | Scrolling still frames | Task 3 |
| Two or three light sets blended by progress | Messenger (atlas) | None | Task 3 |
| Quality tiers with a runtime frame-rate watcher | Laxenaire, itomdev | Still tier only | Task 1 |
| Real captured person | Spark, Martelli | None | Task 5 (S1, S2), M6 |

## Global Constraints

- $0: free tools, no card, no RMIT resources.
- Every deployed file ≤ 20 MiB (CI).
- First meaningful 3D frame < 3 s on a mid-range phone over 4G; ≥ 50 fps on an M-series MacBook; ≥ 30 fps on a mid-range Android through tiers.
- All text and controls stay real HTML over the canvas; the page reads fully without JavaScript or WebGL.
- `prefers-reduced-motion`: crossfades, no camera moves, no parallax.
- CSP gains no `'unsafe-inline'` for scripts; any other loosening is justified in the PR.
- Fast path and content pages never download the 3D code.
- Only owner-approved, true content. Likeness originals are never committed.
- Every third-party asset: licence recorded in `CREDITS.md` and shown on `/influences/`. CC0 or MIT only.
- Smooth edges everywhere (lesson from S4): MSAA on the high tier, anti-aliased shader steps, rounded profiles.

## Review Focus

1. WebGL missing, context lost or an asset failing → the still frames stay, no blank screen (Task 1).
2. Returning to the home page by client navigation → canvas and clock come back, no crash, no second WebGL context (Task 1).
3. A phone that heats up and slows → tier steps down, never oscillates (Task 1).
4. Tab hidden → rendering stops (Task 1).
5. Very tall or very narrow screens → the subject of each hour stays in frame (Task 3).

## Owner decisions (needed before any task starts)

1. Install Blender (free, blender.org, Apple Silicon installer, roughly 350 MB).
2. Add npm packages from registry.npmjs.org. Sizes on disk measured in `spikes/`: three 23 MB, @react-three 6 MB, Spark 17 MB, postprocessing 3 MB.
3. Download CC0 assets from polyhaven.com: one warm interior HDRI at 2K, four to six texture sets at 2K, a few small models. Roughly 150 MB to work from; only compressed results ship.
4. Capture the Scaniverse scan (S1, S2).
5. Approve the 21:00 look test (Task 2) before the other scenes are built.

## Tasks (in build order)

### Task 1: Canvas with quality tiers (#94)

**Files:** create `lib/night/tiers.ts`, `lib/night/tiers.test.ts`, `components/night/Stage.tsx` (lazy, client only), `components/night/Finish.tsx`.

**Interfaces:**
- Produces: `type Tier = 'high' | 'medium' | 'low' | 'still'`; `chooseTier(d: { webgl2: boolean; cores: number; memoryGb?: number; coarse: boolean; saveData: boolean }): Tier`; `stepDown(tier: Tier, fps: number[]): Tier`.

- [ ] Test: no WebGL2 or save-data → `still`; coarse pointer never starts above `medium`; `stepDown('high', [20, 22, 21])` is `'medium'`; one slow sample does not step down; a tier never steps back up in a visit.
- [ ] Implement; run `npx vitest run --project unit tiers`.
- [ ] Browser test: page is readable before the 3D chunk loads; blocking the chunk leaves the still night; `/facts/` requests no three.js; leaving and returning keeps one canvas and no errors.
- [ ] Commit `feat(night): 3D stage with quality tiers`.

### Task 2: Asset pipeline and the 21:00 look test (#97, first half)

**Files:** create `assets/blender/bar.py` (builds, lights and bakes the scene headless), `scripts/pack-assets.ts` (glTF + WebP into `public/assets/`), `components/night/scenes/Bar.tsx`.

**Interfaces:**
- Produces: `public/assets/bar.glb`, lightmaps `bar-dusk.webp` and `bar-night.webp`, env `bar-env.hdr`.

- [ ] Test: `scripts/pack-assets.test.ts` fails on any output over 20 MiB or a bar total over 8 MiB on the phone tier.
- [ ] Build the counter, bottles, brass lamps, glass and back shelf; bake light and ambient occlusion; HDRI for reflections only.
- [ ] Gate: screenshots at 1280 and 390 px beside the Design §6 description; **owner approves the look** before Task 3.
- [ ] Commit `feat(night): the bar, baked`.

### Task 3: One camera take and the light blend (#95)

**Files:** create `lib/night/camera.ts`, `lib/night/camera.test.ts`; modify `components/night/Stage.tsx`.

**Interfaces:**
- Consumes: `progressFromScroll`, `hours` from `lib/night`.
- Produces: `cameraAt(progress: number): { position: [number, number, number]; target: [number, number, number] }`.

- [ ] Test: `cameraAt` hits each hour's pose at `hours[i].at / NIGHT_MINUTES`; it is continuous (no jump over 0.5 units for a 0.001 step); input is clamped to 0–1.
- [ ] Implement along the path exported from Blender; blend lightmaps and fog by progress; render only the current and next scene.
- [ ] Commit `feat(night): one take from dusk to dawn`.

### Task 4: Behaviour states at the bar (#97 second half, #98)

As ticket #98. Produces `nextState(state, event)` in `lib/night/bartender.ts`, tested for typing, waiting, answer, error, house menu, the once-only aside and reduced motion. Placeholder loops until M6.

### Task 5: 18:00 pitch and the move into first person (#96)

Needs S1 and S2. Scene script `assets/blender/pitch.py`; splat budget and camera method taken from `md-files/spikes.md`.

### Task 6: 01:00 desk and ink-to-real (#99)

Reuses the S4 dissolve with its smoothing (MSAA 4×, `fwidth` steps, glow only above full brightness). Scene script `assets/blender/desk.py`; projects come from content.

### Task 7: 05:00 walk and dawn horizon (#100, #101)

Scene scripts `assets/blender/walk.py` and `dawn.py`; statuses come from content.

### Task 8: Quality bar (#102)

Measure on the Mac and the owner's phone, record in `md-files/spikes.md`, run Lighthouse on content pages, fix until the Global Constraints hold.
