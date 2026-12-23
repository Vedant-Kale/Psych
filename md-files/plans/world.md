# The miniature world: plan (W1–W3)

Replaces the One Night route plans (night-story, parts 1 and 2). Spec: [Design](../Design.md) §1–§3, §6–§10. Decisions #37–#46 in [Context](../Context.md). Skills and the caveman/ponytail split: [Workflow](../Workflow.md#skill-allocation).

**Goal:** a recruiter can open the site, understand who Vedant is and see his work in under a minute, then optionally explore a miniature anime world that leads into the same pages.

## Global constraints

- $0, no card, no paid generation credits. The character comes from VRoid Studio (free); world assets from Blender.
- Every zone page is a real, server-rendered or static route that works without JavaScript for the content.
- Real facts only on signs and pages; no invented roles, dates or hobbies. Delaware North shows only the venues and start month the owner gave (MCG, Marvel Stadium, January 2027); title: food and beverage attendant.
- No brand marks on signs or clothing; no other people, no dog.
- The world never blocks the 2D page: it loads after first paint, lazily, and falls back to a still image per zone.
- Budgets (set in W2, checked in CI): compressed 3D assets, draw calls, triangle count. Measured on a mid-range Android, not guessed.
- The AI stays off in production until the owner says yes after the gates.
- `npm run verify` green before every PR; the live site is never broken.

## Proposed technical decisions (owner approves before W2)

1. **Planet:** one baked glTF built in Blender, compressed with meshopt and KTX2, one baked lighting set per zone time, cross-faded as the planet turns.
2. **Camera:** three.js live; rotation by scroll and arrow keys; zoom to a sign is a camera move plus a route change.
3. **Character:** VRM exported from VRoid Studio, loaded with `@pixiv/three-vrm`, toon material with an outline pass, costumes as separate outfit meshes or textures swapped mid-turn.
4. **Zoom to page and back:** client navigation with a view transition; the planet's rotation and the clicked object are kept in memory, so Home returns to the same object. A direct visit to `/desk` loads no 3D.
5. **Tiers:** high, medium, low and still, reusing the tier chooser and frame-rate logic from the old route work (`lib/night/chooseTier`, `components/night/frameRate`), moved out of the `night` folder.

## W1: Phase 1, the 2D portfolio

Slices, each a ticket and a PR:
1. Shared base: type pair, spacing scale, components, "Skip the world" bar, skin mechanism (CSS variables per zone), axe zero violations.
2. Landing page: plain hero with name, one line, five zone links, fast path.
3. `/desk`: projects, Palace entry, Order entry. Skin: night technical.
4. `/pitch`, `/venue`, `/about`, `/study`: content moved from `/facts`, posts and profile; each with its skin.
5. Content: Delaware North entry when the owner sends details; hobbies on `/about`; roles reordered so the venue work leads.
6. Quality gate: Lighthouse mobile ≥ 90 performance, ≥ 95 others; `ponytail-audit` for the milestone.

## W2: Phase 2, the world shell

1. Reuse audit: keep the beats, tier chooser, budget guard and tests from `feat/94-bar-3d`, `feat/110-night-route`, `feat/112-night-detail`; delete the rest.
2. Planet grey-box with five zones, rotation by scroll and arrows, still tier, budget guard in CI.
3. Zoom into a sign and back to the same object; reduced-motion crossfade.
4. Desk zone end to end: house, window, laptop, zoom through the window to `/order`.

## W3: Phase 3, zones one per ticket

Pitch, venue, home and lecture hall one at a time. Then the character (VRoid design by the owner, rig, idle actions, costume change), then lighting blends, then detail passes.

## Review focus

1. A zone URL opened directly shows a complete page with no 3D download.
2. Home returns to the object that was clicked, after back, forward and reload.
3. Reduced motion and no-WebGL get the still tier, never a blank screen.
4. Phone frame rate and size budgets hold in CI.
5. Nothing on a sign or page is a claim the profile and posts do not support.

## Owner actions

- Design the character in VRoid Studio (W3).
- Send the Delaware North venue, title and start date.
- Approve the technical decisions above before W2 starts.
- Run `/mattpocock-skills:to-tickets` on this plan.
