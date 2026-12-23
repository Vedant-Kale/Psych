# PSYCH — Design

What visitors experience. How it is built lives in [Architecture](Architecture.md) and [Technology](Technology.md); why in [Context](Context.md); the build order in [plans/world.md](plans/world.md).

Direction changed on 2026-12-23 (decisions #37–#46): the five-hour One Night route is replaced by a miniature world and a themed 2D page per zone. §10 (The Order) keeps its behaviour; only the scene it sits in changed, to the desk laptop.

## 1. Audiences and journeys

| Visitor | Arrives wanting | Journey |
|---|---|---|
| Recruiter or HR (often on a phone) | Facts in under a minute | Lands on the world, sees "Skip the world" at once, goes to `/facts` or a zone page. Every zone page is a normal page they can link to. |
| Engineer or hiring manager | Depth and judgement | Desk zone: projects, the Palace trails (question → research → options → constraint → decision), code links, the Order. |
| Someone researching him | "Who is he, really?" | Home zone (hobbies, who he is), pitch (captaincy), venue (part-time work), lecture hall (study). |
| Future client | "Can he solve my problem?" | Desk laptop → `/order`: describes a need, gets a tailored mix with evidence. |

## 2. Site map

```
/                      The miniature world (phase 2). In phase 1: a plain hero with the five zone links
/desk                  Projects, the Palace, the Order. Night, 01:00
/pitch                 Captaincy, sport, achievements. Golden dusk
/venue                 Melbourne Zoo, stadium and hotel work, bar and events posts. Evening
/about                 Who he is, hobbies, facts. Dawn
/study                 Education, certificates, influences. Morning
/order                 The Order (opened by zooming into the desk laptop)
/facts                 Fast path: plain, fast, printable summary
/palace/[slug]         Every Palace node as a readable page
/projects/[slug]       Project page: status, what it does, architecture, trail link, code
/influences            Credits for every borrowed idea and library
/privacy               What is collected, retention
/cv.pdf                CV
/admin                 Post-launch, unlisted, owner-only sign-in
```

Every route is a real page, server-rendered or static, readable without the 3D.

## 3. The miniature world

One small planet seen from outside, with five zones around its surface. The camera glides between them with no cuts or fades to black. The visitor scrolls or presses the arrow keys to rotate the planet to the next zone, and zooms in and out. It is a lonely world: no other people, no dog, no brand marks.

| Zone | What is on the planet | Fixed time of day | Leads to |
|---|---|---|---|
| Desk | A small house with a lit window; through it the desk, code on a laptop. Zooming in goes through the window to the laptop. | Night, 01:00 | `/desk`, `/order` |
| Pitch | A floodlit football pitch | Golden dusk, 18:00 | `/pitch` |
| Venue | Zoo gate and a stadium stand as one district, with signs on the road carrying real facts | Evening, 21:00 | `/venue` |
| Home | A cottage and shelves for the hobbies: football, movies, reading, music, driving, adventures, painting, philosophy, gym, psychology, physics, maths | Dawn, 05:30 | `/about` |
| Lecture hall | A small hall | Morning, 10:00 | `/study` |

Lighting blends smoothly from one zone's time to the next as the planet turns.

**Entering a zone.** Clicking a sign or object zooms into it and the view turns into that zone's 2D page. Zooming out, the back button, or a "Home" control on every zone page returns to the same object on the planet. A direct visit to a zone URL shows the 2D page at once; the world loads only if the visitor chooses Home.

**The character.** One anime character, designed by the owner in VRoid Studio, walks on the planet's surface while it turns. At each zone they stop and do a short idle action (typing, juggling a ball, carrying a tray, reading). The costume changes with a quick spin and flash while the camera is mid-turn: hoodie with headphones (desk), football kit with the captain's armband (pitch), plain food and beverage attendant uniform with a name badge (venue), casual clothes (home), smart casual with a satchel (lecture hall).

## 4. The Mind Palace

An explorable world drawn in ink on dark paper; only important things glow. It lives under the desk zone.
- Wings are domains: AI agents, Finance, Geospatial, Psychology, Business cases.
- Node types: Spark (100–300 words), Deep dive, Trail (a project's thinking), Learning.
- Growth stage: seedling, budding or evergreen. Confidence (optional) on opinions.
- Hover shows a preview; click flies to the node; every node also has a normal page.

## 5. Signature moments

- **Zoom into a zone:** the world becomes the page and back, without a cut.
- **The Order:** a page opened from the desk laptop (§10).
- **The Reveal:** deferred until after the world launches; computed in the browser only.

## 6. Visual language

- **World:** anime look with 3D depth. Soft painterly scenery (Studio Ghibli feel, warm light), a crisp cel-shaded character with outlines so they stand out. Detail is high but the scene stays light enough for phones.
- **2D pages:** one shared base (type scale, spacing, components, accessibility) and a per-zone skin: palette, layout character and mood match the zone's time of day. The desk skin is technical, the venue warm and editorial, and so on. Amber Noir survives only as the desk's night skin; it no longer sets the whole site.
- **Type:** a shared pair chosen in phase 1 (a display face and a clean sans), monospace for code and labels.
- **Copy:** plain, warm, confident; never claims anything not backed by content; statuses honest.

## 7. The character and likeness

The owner is represented by one stylised anime character built from his own VRoid Studio design. This replaces the earlier rule of no likeness, and the scans and filmed loops are gone. No photo-derived face, no real footage. Brand marks never appear on clothing or signs. Sign text uses real facts from `content/profile.yaml` and the posts, and nothing else.

## 8. Accessibility and comfort

- "Skip the world" is always visible; every zone also exists as readable HTML with its own URL.
- Full keyboard control: arrow keys rotate, Enter enters a zone, Escape returns.
- `prefers-reduced-motion`: the camera uses crossfades, the character holds still, no spin or flash.
- Quality tiers: high, medium, low, still (a static image per zone). No WebGL or a weak phone gets the still tier. Never a blank screen.
- WCAG 2.2 AA for all text content, on every skin.

## 9. Launch quality bar

- 2D pages: Lighthouse mobile performance ≥ 90 and the other three categories ≥ 95.
- The 3D world loads after the 2D page and never blocks it. First meaningful frame < 3 s on a mid-range phone over 4G; ≥ 50 fps on an M-series MacBook; ≥ 30 fps on a mid-range Android via tiers. A size budget caps the compressed 3D assets.
- Security: strict CSP, no third-party scripts, Turnstile and rate limits on the Order unchanged.
- Zero console errors; CI green; The Order's evals pass.

## 10. The Order

Decisions #23–#31 stay in force. Only the scene changed: the old bar-counter conversation and its filmed loops are gone.

- The visitor reaches it by zooming into the laptop on the desk, which opens `/order`.
- A chat bar answers in plain text. There are no behaviour-state animations.
- Answers are sorted by their words: role fit → a mix; behaviour ("how / tell me about a time") → short answer, one real example, proof; fact → one line and source. Answer first, under 80 words, first person, technical terms explained in brackets. Vague orders get one clarifying question as buttons.
- Gaps: "No story on this yet" plus the closest documented work, labelled "related, not the same", or "how I'd approach it", labelled as approach, not experience.
- The no-guessing rule (#25) applies to every word.
- Every answer ends in an exit: "Did this answer it?" (Yes → receipt PDF and CV; No → what was missing goes into a pre-filled interview request), source links, "ask for an interview" (opens LinkedIn, #34).
- Getting better over time (#29–#31): visitor signals score the answer and tune evidence ranking, follow-ups and style within limits, never facts. A weekly gap report tells the owner which stories to write. The AI goes live only when the launch gates pass (Plan, Order v2) and the owner says yes.
