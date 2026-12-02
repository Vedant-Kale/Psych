# Night story, part 1: the continuous route (grey-box) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One unbroken camera flies a single grey-box Melbourne route from the pitch to the dawn skyline, driven by scroll and the clock, never going dark, gliding to rest when the visitor stops, so the owner can feel the motion before any art is made.

**Architecture:** A pure route module (`lib/night/route.ts`) turns night progress into a camera eye, a look target and a sky colour. A new canvas component (`components/night/Route.tsx`) draws plain grey blocks for each place (`components/night/GreyBox.tsx`) and damps the camera toward the route each frame. `World.tsx` shows it instead of the current five scenes only when the address has `?route`, so the live site is unchanged until the art plans replace the grey boxes.

**Tech Stack:** three 0.187, @react-three/fiber 9.8, @react-three/postprocessing 3.2, Next.js, vitest, Playwright.

**Spec:** `md-files/plans/night-story.md` (sections 2, 4, 7, 8, 9).

## Global Constraints

- $0 budget: no paid service, no new paid asset. No new npm dependency in this plan.
- No black frames between places; no snap-to-stop; the camera follows with damping (spec §8).
- Keep the soft look: depth blur plus soft bloom, as in `components/night/Scenes.tsx` (spec §2).
- Design §8: "Skip to the facts" always visible; reduced motion and still tier show the still pictures and download no 3D (already true in `World.tsx`; do not change).
- Design §9: ≥ 50 fps on an M-series Mac at the high tier; the grey box must not be the reason a tier steps down.
- Delivery (Workflow.md): GitHub issue, branch `feat/<issue#>-night-route` cut from `feat/94-bar-3d`, failing test first, Conventional Commits, `npm run verify` before push, PR "Closes #N".

## Review Focus

1. **Stopping mid-way between two places**: the frame shows lit grey blocks and sky, never a near-black screen. Pinned by Task 2's "never dark" e2e test.
2. **Dragging the clock from 18:00 to Dawn in one go**: the camera flies the route quickly and lands, without a jump cut. Pinned by Task 1's continuity test plus damping in Task 2.
3. **Tab hidden then shown (huge frame gap)**: the camera must not overshoot or teleport. Clamp delta to `1 / 20` s as `Scenes.tsx` does (Task 2 Step 3).
4. **Scrolling past the end or above the top**: progress is clamped to 0..1; `routeAt(-0.2)` equals `routeAt(0)`, `routeAt(1.3)` equals `routeAt(1)`. Pinned in Task 1.
5. **Rotating a phone mid-route**: the canvas carries on from where it is (no reset to the pitch). Holds because `Route` reads progress every frame and keeps no per-layout state.

---

### Task 0: Keep the soft look

**Files:**
- Modify: `components/night/Scenes.tsx` (already edited in the working tree: depth blur focused on the look target, softer bloom)

- [ ] **Step 1:** Run `npm run typecheck && npm run test`. Expected: pass.
- [ ] **Step 2:** Commit on `feat/94-bar-3d`:

```bash
git add components/night/Scenes.tsx
git commit -m "feat(night): soft depth blur focused on the subject, softer glow"
```

---

### Task 1: The route as a function of progress

**Files:**
- Create: `lib/night/route.ts`
- Test: `lib/night/route.test.ts`

**Interfaces:**
- Consumes: `NIGHT_MINUTES` from `lib/night/clock.ts` (780).
- Produces:
  - `export type Place = 'pitch' | 'tram' | 'bar' | 'street' | 'desk' | 'river' | 'dawn'`
  - `export type Waypoint = { at: number; place: Place; eye: readonly [number, number, number]; target: readonly [number, number, number]; sky: string }`
  - `export const WAYPOINTS: readonly Waypoint[]`
  - `export function routeAt(progress: number): { eye: THREE.Vector3; target: THREE.Vector3 }`
  - `export function skyAt(progress: number): THREE.Color`

Waypoints (metres; `at` is minutes after 18:00; the five hour stops match `hours[].at`):

| at | place | eye | target | sky |
|---|---|---|---|---|
| 0 | pitch | [0, 1.6, 8] | [0, 0.6, 0] | `#3a2a5a` |
| 90 | tram | [40, 1.6, -12] | [48, 1.2, -20] | `#1a1530` |
| 180 | bar | [90, 1.5, -30] | [90, 1.1, -33] | `#05060a` |
| 330 | street | [130, 1.6, -30] | [140, 4, -36] | `#05060a` |
| 420 | desk | [160, 5.4, -40] | [160, 4.9, -42] | `#05060a` |
| 660 | river | [200, 1.6, -10] | [205, 1, -4] | `#2a3140` |
| 780 | dawn | [240, 3, 20] | [300, 40, 120] | `#f0a060` |

- [ ] **Step 1: Write the failing tests** in `lib/night/route.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { hours } from './hours';
import { NIGHT_MINUTES } from './clock';
import { WAYPOINTS, routeAt, skyAt } from './route';

const p = (minutes: number) => minutes / NIGHT_MINUTES;

describe('routeAt', () => {
  it('rests exactly on each waypoint at its time', () => {
    for (const w of WAYPOINTS) {
      const { eye, target } = routeAt(p(w.at));
      expect(eye.toArray()).toEqual([...w.eye].map((n) => expect.closeTo(n, 5)));
      expect(target.toArray()).toEqual([...w.target].map((n) => expect.closeTo(n, 5)));
    }
  });
  it('has a waypoint at every hour of the night', () => {
    for (const h of hours) expect(WAYPOINTS.some((w) => w.at === h.at)).toBe(true);
  });
  it('never jumps: 2000 even steps move the eye under 1 m each', () => {
    let last = routeAt(0).eye;
    for (let i = 1; i <= 2000; i++) {
      const { eye } = routeAt(i / 2000);
      expect(eye.distanceTo(last)).toBeLessThan(1);
      last = eye;
    }
  });
  it('clamps progress outside the night', () => {
    expect(routeAt(-0.2).eye.toArray()).toEqual(routeAt(0).eye.toArray());
    expect(routeAt(1.3).eye.toArray()).toEqual(routeAt(1).eye.toArray());
  });
});

describe('skyAt', () => {
  it('runs dusk to night to dawn', () => {
    expect(skyAt(0).getHexString()).toBe('3a2a5a');
    expect(skyAt(p(180)).getHexString()).toBe('05060a');
    expect(skyAt(1).getHexString()).toBe('f0a060');
  });
});
```

- [ ] **Step 2:** Run `npx vitest run lib/night/route.test.ts`. Expected: FAIL, cannot find `./route`.
- [ ] **Step 3: Implement `lib/night/route.ts`.** One `THREE.CatmullRomCurve3` over the eyes and one over the targets (`'centripetal'`), built once at module level. Map progress to the curve's index space so each waypoint is hit exactly: find segment `i` with `WAYPOINTS[i].at <= minutes < WAYPOINTS[i+1].at`, local share `s`, then `curve.getPoint((i + ease(s)) / (WAYPOINTS.length - 1))`. `ease` rests near each place, as `journey.ts` holds: the first 45% of the segment covers 10% of the travel, then smoothstep for the rest:

```ts
const HOLD = 0.45, DRIFT = 0.1;
const ease = (s: number) => (s < HOLD ? (DRIFT * s) / HOLD : DRIFT + (1 - DRIFT) * smooth((s - HOLD) / (1 - HOLD)));
```

`skyAt` lerps the two neighbouring `sky` colours by the same `ease(s)` (`Color.lerpColors`). Clamp progress to 0..1 first.
- [ ] **Step 4:** Run `npx vitest run lib/night/route.test.ts`. Expected: PASS (5 tests).
- [ ] **Step 5:** Commit: `feat(night): one continuous route through the night`.

---

### Task 2: Grey-box world and the gliding camera, behind `?route`

**Files:**
- Create: `components/night/GreyBox.tsx`
- Create: `components/night/Route.tsx`
- Create: `components/night/frameRate.ts` (moved out of `Scenes.tsx`, imported by both)
- Modify: `components/night/World.tsx` (choose `Route` when `?route` is in the address)
- Modify: `components/night/Scenes.tsx` (import `frameRate` instead of defining it)
- Test: `e2e/night.spec.ts` (new test at the end)

**Interfaces:**
- Consumes: `routeAt`, `skyAt`, `WAYPOINTS` (Task 1); `clockAt(progress).index` from `lib/night/clock.ts` for the hour showing; `nightProgress()` from `components/night/scroll.ts`; the `Props` and `Layout` types exported from `Scenes.tsx` (export `Props`).
- Produces: `export default function Route(props: Props)`; `export function GreyBox()`; `export function frameRate(state: { since: number; frames: number; samples: number[] }, tier: Tier): Tier`.

- [ ] **Step 1: Write the failing e2e test** in `e2e/night.spec.ts`:

```ts
test('?route: one grey-box take from pitch to dawn that is never dark', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?route');
  await ready(page, 'pitch');
  const brightness = async () => {
    const png = (await world(page).screenshot()).toString('base64');
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = new OffscreenCanvas(64, 36);
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0, 64, 36);
      const d = g.getImageData(0, 0, 64, 36).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i]! * 0.2126 + d[i + 1]! * 0.7152 + d[i + 2]! * 0.0722;
      return sum / (d.length / 4);
    }, png);
  };
  const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let i = 0; i <= 12; i++) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), Math.round((height * i) / 12));
    await page.waitForTimeout(1500);
    expect(await brightness(), `frame ${i}/12`).toBeGreaterThan(18);
  }
  await expect(world(page)).toHaveCount(1);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 2:** Run `npx playwright test e2e/night.spec.ts -g "route"`. Expected: FAIL (`?route` is ignored; brightness check or `ready` fails).
- [ ] **Step 3: Implement.**
  - `GreyBox.tsx`: at each waypoint, plain `meshStandardMaterial` blocks (`#8a8a8a`, roughness 1) sized to read as the place: pitch (40×60 m plane, 4 floodlight poles with emissive heads), tram (shelter, rail strips), bar (counter, 3 shelf rows, 2 hanging lamps), street (two rows of 3–5 storey blocks with emissive windows), desk (room box, desk, a laptop slab with emissive screen), river (water plane `#1a2633`, path, rail), dawn (15 towers 30–90 m tall plus one 120 m tower near the river). A small amber torus (radius 0.06 m, emissive `#e8b04a`, intensity 3) sits at every waypoint's `target`: the armband. Lights: one `hemisphereLight` whose sky colour follows `skyAt` each frame, plus a warm `pointLight` at each place. Emissive parts use intensity > 1 so they bloom.
  - `Route.tsx`: same `<Canvas>` setup as `Scenes` (dpr by tier, `flat`, `webglcontextlost` → `onFail`, `pointerEvents: 'none'`) and the same `EffectComposer` (DepthOfField with a focus `ref`, Bloom `intensity 0.7, luminanceThreshold 0.85, radius 0.8`, Vignette). Each frame: `progress = nightProgress() ?? 0`; `want = routeAt(progress)`; `dt = Math.min(delta, 1 / 20)`; damp the camera position and a held look point toward `want.eye` / `want.target` per axis with `THREE.MathUtils.damp(…, 4, dt)`; `lookAt` the held point; copy it into the DoF target; set `scene.background` and the hemisphere sky colour from `skyAt(progress)`. On the first frame jump straight to `want` (no fly-in from the origin). Call `onShow(hours[clockAt(progress).index]!.art)` when it changes, so `World` sets `data-ready` and hides the still. Sample frame rate with the shared `frameRate` and call `onTier`.
  - `World.tsx`: `const Route = dynamic(() => import('./Route'), { ssr: false })`; in the start effect, read `new URLSearchParams(location.search).has('route')` into `view`; render `Route` instead of `Scenes` when set. Nothing else changes.
- [ ] **Step 4:** Run `npx playwright test e2e/night.spec.ts`. Expected: all night tests PASS, including the existing five-hours take (proves the default is unchanged).
- [ ] **Step 5:** Run `npm run verify`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat(night): grey-box route with a gliding camera behind ?route`.

---

### Task 3: Owner feel-check

- [ ] **Step 1:** Start the dev server; open `http://localhost:3000/?route` at 1280×800 and at 390×844. Scroll slowly end to end, stop mid-way between every pair of places, and drag the clock from 18:00 to Dawn.
- [ ] **Step 2:** Record what was seen: frames per second (Performance panel), any dark or empty frame, any hitch on stop. Capture one screenshot per place and one between each pair (13 total) and send them to the owner.
- [ ] **Step 3:** Open the PR ("Closes #N") with the screenshots and measured fps in the body. Ask the owner whether the motion and pacing feel right before art starts; their answers (speed, rest length, route order, camera height) feed the art plans.

---

## Next plans (not in this one)

2. View-independent bake pipeline in `assets/blender/` plus chunked streaming loader (replaces grey boxes place by place).
3. Art per place with the owner's objects (armband, apron, bottle opener, silver laptop, coffee) and worn-use details.
4. The dog: model and friendly motions.
5. Melbourne dawn skyline.
6. Short story beats in the page copy, new stills for the still tier, then make the route the default and delete the old scenes and `journey.ts`'s darkness.
