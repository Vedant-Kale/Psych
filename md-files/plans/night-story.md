# One Night as a moving story (design)

Status: DRAFT, awaiting owner approval (2026-12-02). Once approved, its decisions replace the "five rooms with fades" form of Design §3 and the likeness plan in Design §7, and Design.md and Plan.md (M3) link here.

## 1. Intent

A visitor who watches the night once should come away knowing: **Vedant follows his dream and still carries his responsibilities, with pride.** The bar shift is not a detour from the dream; sport, work and building are one life. Passion is a choice he keeps making while showing up for everything else. He is **consistent**: the things he uses every day show it.

Today the night confuses: five empty sets, no character, cuts through black, nothing happens, and the captions describe rooms instead of the story.

## 2. Goals

- One continuous camera journey through one connected Melbourne, dusk to dawn. No black frames, no cuts.
- The story is told through **his real daily objects**, worn from use. No person is ever shown.
- Every point on the path is a composed, good-looking shot, so stopping anywhere looks intended.
- Stopping, starting and dragging the clock feel smooth (the camera glides; it never jumps or freezes half-dark).
- Keep the soft look: depth blur and soft glow (the draft in `components/night/Scenes.tsx`).

## 3. Non-goals

- No likeness: no scans, no filmed loops (Design §7 and decision #28 are dropped for the night).
- No exact replica of Melbourne; recognisable, stylised.
- No brand marks: the laptop is a plain silver laptop with no logo; no real venue signage.
- No wolf (replaced by a dog).

## 4. Anti-goals (failure even if it works)

- It still reads as slides, or any frame goes black between places.
- Visible jank or a hitch when stopping mid-way.
- First picture slower than 3 s on slow 4G, or the iPhone tab crashing from memory.
- Objects that look new and staged instead of used every day.

## 5. Constraints

- $0 budget: Blender (procedural) and CC0 assets only.
- Design §9 quality bar: first meaningful frame < 3 s on a mid-range phone over 4G; ≥ 50 fps on M-series Mac; ≥ 30 fps mid-range Android via tiers.
- Design §8 still holds: "Skip to the facts", quality tiers down to still frames, `prefers-reduced-motion` gets crossfades, every word also in HTML.
- Copy never claims anything the content does not back.

## 6. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Object match-cut: camera closes on the travelling object, the old room blurs away behind it, the new room focuses in | Cheapest way to lose the black; still five rooms |
| **B (chosen)** | **One connected Melbourne route, one unbroken camera** | Most cinematic and literally one night's path; largest Blender job; needs streaming to hold the 3 s target and a new lighting bake |
| C | Light dissolve between scenes | Cheapest; still slides, nothing carries the story |

Owner picked **B**.

## 7. The story, place by place (owner's objects, my staging)

The **captain's armband** travels the whole night: it is in every place, so the eye follows it like a character.

| Time | Place | What the visitor sees | Beat (on-screen words, short) |
|---|---|---|---|
| 18:00 | Floodlit suburban pitch | Armband on the bench by a kit bag, muddy boots. Floodlights shut off bank by bank. | "Captain." |
| ~19:30 | Street and tram stop (connector) | The kit bag at the stop, the city glowing ahead, a tram passing. | "Then the shift." |
| 21:00 | Bar (stylised CBD hotel bar, no signage) | Apron on its hook, armband in its pocket. The **bottle opener**, brass worn smooth, always within reach. A glass polished, a drink slid across. | "Every guest, properly." |
| ~23:30 | Night street home (connector) | Apron folded over the bag, quiet lanes, a window lit above. | "Home. Not done." |
| 01:00 | Desk at home | **Silver laptop** open, code glowing; apron over the chair; opener and armband beside the keyboard. Code lifts into the real projects (existing desk content). | "Still building. Securely." |
| 05:00 | Yarra river walk | Coffee steaming. **The dog** trots alongside, looks up, wags, nudges a hand, leans in. | "Choosing it, every day." |
| Dawn | Southbank / CBD skyline over the Yarra | Recognisable silhouette (Eureka Tower, CBD towers, river, bridges) at sunrise; the projects marked across the city, each with its honest status. Coffee cup and armband set down on the rail. | "All of it is one life." |

Daily-use cues everywhere: frayed armband edge, worn brass, shiny keys, cloth folded the same way, a row of used coffee cups. Small motion without a person: cloth settling, steam, blinking cursor, a door easing shut.

The existing hour stories, links and The Order stay; only the scene captions become the short beats above. Exact wording gets a copy pass before launch.

## 8. How it moves (decided)

- One camera along one authored path through the whole world; scroll and clock both set the position along it.
- The camera follows its target with damping, so stopping glides to rest and dragging the clock flies along the route (never through darkness).
- Time of night changes continuously along the route: sky colour, street lights, window lights.
- Depth blur focuses on the travelling object or the place's subject.

## 9. Calls I made (owner to check)

- The armband is the travelling object.
- Two connector places (street/tram, walk home) so the route is continuous.
- The bar is stylised and unnamed in the 3D; the story text may still name Garden State Hotel as it does now.
- No snap-to-stop: every point is composed, and damping makes stops smooth.
- Lighting is baked **view-independent** (per-object lightmaps) instead of the current seat-projected bake (`assets/blender/export.py`), so it holds from anywhere on the route; glossy reflections come from a small environment map.
- The world is split into chunks along the route; the first chunk plus small textures arrives first (< 3 s), the next chunk streams ahead, passed chunks are freed (iOS memory).
- Still tier and reduced motion use a new set of rendered stills, one per place.
- Build starts with a **grey-box spike**: plain blocks along the full route with the real camera, to feel the motion before weeks of art.

## 10. Left to the builder

- Path tool and format; chunk boundaries and sizes.
- Dog model and motion (CC0 or procedural; a few looped part motions are enough).
- Skyline construction method and level of detail.
- Lightmap resolution per tier.
