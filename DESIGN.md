# DESIGN.md: Figure (2026-12-25)

The design of the site at the root: home, case pages, writing and the 404. The previous site still
runs under `/v2/` with its own spec, `docs/DESIGN-v2.md`; nothing there applies here. Audience, voice
and what stays off the site are in `PRODUCT.md` (local only, not in the repo).

## Idea

**One idea per screen, and a small 3D character who acts each one out beside the text.** The reader's
scroll plays the scene, forwards and backwards.

- **Friendly, and clearly made by a frontend developer.** The stage is the proof of craft; the words
  stay plain and first person.
- **The drawings are the numbers.** 10.4 MB is 24 blocks of 432 KB and five are left. The shared table
  lights 66 screens. A caption under the stage says what is drawn and at what scale.
- **The text never needs the stage.** It is ordinary HTML, visible on arrival, and the page is complete
  without the canvas.

## Rules that do not bend

1. Every number comes from the resume or an article. Compare like with like: both sizes uncompressed,
   or both compressed.
2. No screenshots, mocks or redrawn UI of Privafy's product. Scenes use abstract blocks, tiles and props.
3. The theme follows the system setting. The dark mode button in the header overrides it, and the choice
   is kept in `localStorage.theme` until the reader switches back to the system's own theme.
4. The plain / 3D switch stays in the header wherever both are possible.
5. Square corners on everything in the page. Only the 3D objects are round.
6. No loader, and no text hidden until a scroll event. In 3D, the waiting steps of a list still show
   their titles.
7. No themed metaphors or borrowed "worlds" on top of this one.

## Colour

Tokens are at the top of `src/styles/figure.css`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#EAF0FB` | `#12141A` | page and header |
| `--card` | `#F7F9FE` | `#1B1F29` | code and tables in articles |
| `--ink` | `#14161B` | `#ECEEF3` | text, strong rules, button borders |
| `--muted` | `#505662` | `#A2A8B4` | secondary text |
| `--line` | `#D9DDE6` | `#2F3440` | rules between list items |
| `--blue` | `#2450D8` | `#93ABFF` | links, results and dates, hover, focus ring |
| `--yellow` | `#FFD84D` | `#FFD84D` | highlight behind text |

- **Contrast on the page, light / dark:** ink 15.8 / 15.9, muted 6.4 / 7.7, blue 5.7 / 8.3.
- **Yellow** marks the hero phrase and selected text, always with `#14161B` on it (13.1). Never yellow
  text: it is 1.2:1 on the light page.
- **Blue** is the only colour that means "you can act on this" or "this is the result".
- **The stage** has its own set (`LIGHT` and `DARK` in `stage.ts`): ink, paper, yellow, blue, dim, floor
  and base. The character's own colours are in `figure.ts` and do not change with the theme.
- The browser toolbar colours are written out in `Site.astro` (`bar`). Change them with `--page`.

## Type

**Mona Sans** for everything: one variable file (40 KB, preloaded), weights 200 to 900, widths 75 to
125%. Code uses the system monospace.

| Role | Class | Size | Setting |
|---|---|---|---|
| Hero and "Say hi" | `.hi` | 2.75 to 4.75rem | 800, 110% wide, -0.03em, line 1 |
| Case title | `.hi--page` | 2.25 to 3.5rem | as above, line 1.04 |
| Section heading | `.h2` | 1.875 to 2.75rem | 800, 110% wide, -0.025em |
| Statement | `.statement` | 1.3125 to 1.625rem | 500, at most 30ch |
| Figure in a stat | `.stats dd` | 1.625rem | 800, 110% wide |
| Body | `.sc` | 1.125rem, 1.0625rem on phones | 400, line 1.6, at most 54ch |
| Article text | `.prose` | as body | line 1.65, at most 44rem |

Sizes in the 3D version on phones are smaller; see the last media query in `figure.css`. No eyebrow
labels above headings.

## Layout

- **Page:** at most 1320px wide, 32px side margins (20px on phones). Sticky header, 72px (84px in two rows on phones).
- **3D version:** text on the left in 5 parts, stage on the right in 7. The stage sticks under the header.
- **Phones (900px and under):** the stage sticks to the top 40% of the screen, less 24px for the header's
  second row, and the text scrolls below it. The camera zooms in to fit each scene (`tops` in `scenes.ts`).
  The section links and Resume are always visible in a row under the name.
- **Header:** links first, then the two settings (dark mode, plain / 3D) as plain `--muted` text, not boxed buttons.
  A short 2px ink rule separates the two groups. On phones the settings sit beside the name instead, and a 2px `--line`
  rule closes the header.
- **Plain version:** at most 1040px. Heading in the left third, content in the right two thirds, an ink
  rule above each section.
- **Rules are 2px:** ink between sections, `--line` between items.

## Components

- **Buttons** (`.btn`): 48px tall, 2px ink border. `.btn--ink` is filled and is used once per group, for
  the email. They lift 2px on hover.
- **Text links that lead on** (`.go`): blue, bold, with an arrow that moves 5px on hover.
- **Lists** (`.list`): in 3D, the step being acted out is open and the others are muted titles.
- **Stats** (`.stats`): the figure over its label, in a `<dl>`.
- **Focus:** 3px blue outline, 3px away.
- **Articles:** code and tables sit on `--card` with a 2px border, no syntax colours. On phones they run
  to the screen edges and scroll sideways inside themselves.

## Pages

| Page | Stage |
|---|---|
| Home | Hero, bundle, streaming, shared table, four more cases, career, track record, education and awards, writing, stack, "Say hi". Each section is taller than the screen and its text stays pinned while the scene plays. |
| Case `/work/<slug>/` | The case's own scene, played over ordinary scrolling text (`data-flow`): summary and facts, then Context, What I did, Outcome. |
| `/writing/` | The writing scene, with the list of articles. |
| Article `/writing/<slug>/` | A short stage with the title on the board, then plain full-width reading. |
| 404 | 64 tiles with nothing under any of them. |

Articles with `draft: true` show in `astro dev` only. The home section and the nav link appear once one
article is published. Read time is worked out from the text, never typed.

## The stage

`src/stage/`, hand-written WebGL2 with no 3D library, to stay light on phones.

- `scenes.ts`: what each stop shows and the character's poses, as functions of `p` (0 to 1, how far
  the reader is through that story). **Edit scenes here.**
- `figure.ts`: the character. `labels.ts`: faces, shirt stripes and words on props.
- `stage.ts`: turns scroll into a stop and `p`, and draws. `view.ts`: the plain / 3D switch.
- `gl.ts`: the renderer. `src/data/notes.ts`: the captions.

**The look:** soft rounded shapes on a round floor with a lit blue rim, one sun, soft shadows, and a base
that melts into the page. The camera drifts slightly with the scroll and the mouse.

**The character:** swept-up dark hair, light stubble, white striped shirt with rolled sleeves, dark blue
jeans, off-white shoes, a watch and a yellow wristband. The moods are happy, calm, focus, surprise and
strain. The look is settled: ask before changing the face or the outfit.

**To add a scene:** add its key to `Stop`, `props`, `tops` and `poses` in `scenes.ts`, put
`data-scene="<key>"` on a section (or `data-step` on its items), set its length with `--long` (in
svh), and add a caption to `notes.ts`. Some words on props are typed out in `labels.ts`; keep them in
step with `site.ts`.

## Motion

- **Scroll drives the story.** Props and the character ease towards where the scroll says they should be.
  Small loops (breathing, waving, records falling) run on a clock, so a still page is not dead.
- **Two curves in the page:** `--spring`, with a slight overshoot, for buttons and arrows, and a quick
  ease-out for a step opening (0.4s).
- **Reduced motion:** no loop and no easing. The scene moves only when the reader scrolls.
- The stage stops drawing when it is scrolled off screen or switched off.

## When the stage is not there

The plain version shows with no JavaScript, no WebGL2, a window under 520px tall, or when the reader picks
it (`localStorage.view`). The switch is hidden when 3D is not possible. Switching keeps the reader's place.
The stage is `aria-hidden`, so anything it says must also be in the text. Print leaves it out.

## Not checked yet

A real iPhone, Safari, a screen reader, and the stage's frame rate and battery use.
