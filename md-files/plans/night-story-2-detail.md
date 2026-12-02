# Night story, part 2: live 3D detail on the route Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the grey blocks on the `?route` take with detailed, live-lit places and the owner's own worn objects, so each hour tells its part of the story, while staying fast on phones.

**Architecture:** A small material kit (`components/night/kit.ts`) gives every place the same Amber Noir look. The owner's objects live in one file (`components/night/Objects.tsx`), each a component placed by position. Each place becomes its own file under `components/night/places/`, built from simple three.js geometry (boxes, cylinders, lathes, instanced meshes), never imported models. Story motion that depends on the time of night (floodlights going off, the tram passing, the dog's gait) is a pure function of progress in `lib/night/beats.ts`, so it is unit-tested. `GreyBox.tsx` becomes `World3D.tsx` composing the places. Blender baking is part 3, not here.

**Tech Stack:** three 0.187 (incl. `three/examples/jsm` RoomEnvironment for reflections), @react-three/fiber 9.8, @react-three/postprocessing 3.2, vitest, Playwright.

**Spec:** `md-files/plans/night-story.md` (sections 2, 3, 4, 7, 9). Part 1 plan: `md-files/plans/night-story-1-route.md`.

## Global Constraints

- $0, no new npm dependency, no downloaded models or textures; geometry and canvas-drawn textures only.
- No brand marks: plain silver laptop with no logo; no venue signage; skyline stylised, not exact.
- No person shown. Objects show daily wear (frayed edge, worn brass, shiny keys, folded cloth).
- The dog is friendly: trots alongside, looks up, wags, leans in. Never a wolf.
- Only at `?route`; default page unchanged. Soft look kept (DoF + soft bloom on medium/high).
- Budget per frame on the whole take: ≤ 250 draw calls and ≤ 300k triangles, ≤ 8 lights in view (instancing for bottles, windows, lamps, towers).
- Every existing test stays green; `npm run verify` before each push; 3D e2e tests load with `?tier=low`.

## Review Focus

1. **Phone frame rate**: a mid-range phone at medium tier must hold ≥ 30 fps. Pinned by the draw-call and triangle budget test in Task 7.
2. **Never dark**: detail must not shade any sampled frame below the brightness floor (existing `?route` e2e, unchanged).
3. **Reduced motion and still tier**: still download no 3D (existing e2e, unchanged).
4. **Story motion at the edges**: floodlights at 18:00 exactly all on, the tram gone before 21:00, the dog absent outside the walk. Pinned in Task 1's unit tests.
5. **Rotation and clock jumps**: the existing rotation and route tests keep passing with the new places.

---

### Task 1: Story beats as pure functions

**Files:** Create `lib/night/beats.ts`, test `lib/night/beats.test.ts`.

**Produces:**
- `floodlightsOn(progress: number): number` — banks of the 4 pitch floodlights still on: 4 at 18:00 (progress 0), stepping to 0 by 18:40 (minute 40), never negative.
- `tramAt(progress: number): number | null` — tram x along the tram-stop rails (x 25 → 75) between minute 70 and 110, `null` outside.
- `dogGait(seconds: number): { bob: number; tail: number; head: number }` — bob in metres (|bob| ≤ 0.03), tail angle in radians (|tail| ≤ 0.6), head tilt (|head| ≤ 0.25); period 0.5 s for bob and tail.
- `dogHere(progress: number): boolean` — true only from minute 600 to 780.

- [ ] Write tests asserting each bound and edge: `floodlightsOn(0) === 4`, `floodlightsOn(40/780) === 0`, `tramAt(69/780) === null`, `tramAt(90/780)` between 25 and 75, `tramAt(111/780) === null`, `dogHere(599/780) === false`, `dogHere(700/780) === true`, gait bounds over 200 samples, gait periodic at 0.5 s.
- [ ] Run `npx vitest run lib/night/beats.test.ts` → FAIL (no module).
- [ ] Implement; run → PASS. Commit `feat(night): story beats as functions of the night`.

### Task 2: Material kit and the owner's objects

**Files:** Create `components/night/kit.ts`, `components/night/Objects.tsx`.

**Produces (kit.ts):** shared material instances `wood`, `darkWood`, `brass`, `wornBrass`, `glass`, `fabric`, `steel`, `silver`, `concrete`, `grass`, `water`, `glowWarm`, `glowCool`, `screen`; `useEnvironment()` builds one PMREM `RoomEnvironment`, sets `scene.environment`, disposes on unmount.

**Produces (Objects.tsx):** each takes `{ position, rotation?, scale? }`:
- `Armband` — open band (lathe), amber fabric, frayed edge of short offset segments, stitched "C" in darker thread (two thin tubes).
- `Apron` — dark canvas cloth (subdivided plane with a sine sag), front pocket, neck strap; `folded` prop.
- `BottleOpener` — brass flat bar with a ring end; lighter worn brass on the grip faces.
- `Laptop` — silver base and lid at 110°, no logo, instanced keys with a few shinier ones, screen from a canvas texture of code lines on dark.
- `CoffeeCup` — takeaway cup (lathe), lid and sleeve; `steam` prop adds 6 rising translucent sprites.

- [ ] Implement; `npm run typecheck` and the night e2e pass. Commit `feat(night): material kit and the owner's worn objects`.

### Task 3: Pitch and tram stop

**Files:** Create `components/night/places/Pitch.tsx`, `components/night/places/Tram.tsx`.
- Pitch: grass with mown stripes (canvas texture), white line markings, two goals with nets, 4 floodlight towers whose glow follows `floodlightsOn`, team bench with **kit bag, muddy boots and the Armband** at the pitch target.
- Tram stop: glass and steel shelter, cool-lit timetable panel, kerb, rails, overhead wire poles, a tram (lit windows) moving by `tramAt`, the **kit bag** on the seat.
- [ ] Implement, replace grey Pitch and Tram, night e2e passes, screenshots 18:00 and 19:30. Commit `feat(night): the pitch and the tram stop in detail`.

### Task 4: Bar and street home

**Files:** Create `components/night/places/Bar.tsx`, `components/night/places/Street.tsx`.
- Bar: dark-wood counter with brass rail, back shelves with ≥ 60 instanced bottles (3 shapes; amber, green, clear), 2 hanging brass lamps, stools, **Apron on a hook with the Armband in its pocket**, **BottleOpener** on the counter beside a coupe and a rocks glass.
- Street: terraces with instanced lit windows (some dark), awnings, street lamps, kerbs, **folded Apron over the kit bag** on a step.
- [ ] Implement, replace grey Bar and Street, e2e passes, screenshots 21:00 and 23:30. Commit `feat(night): the bar and the walk home in detail`.

### Task 5: Desk loft and the lamp lane

**Files:** Create `components/night/places/Desk.tsx`; move `Lane` from `GreyBox.tsx` to `components/night/places/Lane.tsx` and detail it (cast-iron posts, glass heads).
- Desk loft: desk, chair with **Apron over the back**, **Laptop** open with code, **BottleOpener** and **Armband** beside the keyboard, desk lamp, a book shelf, window frame on the open side.
- [ ] Implement, e2e passes, screenshots 01:00 and 03:30. Commit `feat(night): the desk loft and the lamp lane in detail`.

### Task 6: River walk with the dog, and Melbourne at dawn

**Files:** Create `components/night/places/River.tsx`, `components/night/Dog.tsx`, `components/night/places/Dawn.tsx`.
- River: water with a slowly moving ripple (canvas noise normal map), stone edge, iron rail, bench, path lamps, **CoffeeCup** with steam carried at hand height beside the camera path.
- Dog: friendly medium dog (retriever-like proportions) from capsules and spheres, warm golden colour, animated by `dogGait`, shown by `dogHere`; trots just ahead-left of the camera and looks back up at it at minute 690.
- Dawn: stylised Melbourne skyline across the river — a tall slim tower with a gold crown, a stepped dark tower, a curved tower, ~20 instanced towers, two bridges, Southbank promenade; low sun disc; **CoffeeCup and Armband on the rail** at the dawn target; projects as small light points on buildings, taken from the dawn hour's project list with honest statuses.
- [ ] Implement, e2e passes, screenshots 05:00 and Dawn. Commit `feat(night): river walk with the dog, and Melbourne at dawn`.

### Task 7: Budget guard and clean-up

**Files:** Create `e2e/route-budget.spec.ts`, `components/night/World3D.tsx`; delete `components/night/GreyBox.tsx`; `Route.tsx` renders `World3D`.
- [ ] Route exposes `renderer.info` as `window.__nightInfo` only when `?route` is on. e2e at `/?route&tier=low` samples 13 points and asserts max `render.calls ≤ 250` and `render.triangles ≤ 300000`.
- [ ] Fix any overrun by instancing; green. `npm run verify`. Commit `test(night): draw-call and triangle budget for the route`.
- [ ] Feel-check: 13 GPU screenshots at 1280×800 and 390×844; phone fps on a real device if available; send to owner; update the PR.

---

## Next (part 3)

View-independent Blender bake per place, chunked streaming, new stills, then make the route the default and delete the old five scenes.
