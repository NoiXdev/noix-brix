# The approved designs

This folder holds **records of designs that were approved**, not running code and not a
build input. They are here because each approval happened in a review session whose working
files do not survive, and without them nothing in the repository says what was agreed — a
reviewer could not even tell which logo mark shipped.

Each record is one HTML file, opened straight in a browser (none needs a server; the fonts
come from the network). Where a shipped component departs from its record, the deviation is
written down here, under that record's heading — the house rule in `CLAUDE.md` asks for
that, because the record is the only thing a reviewer can check the component against
afterwards, and a deviation nobody wrote down is indistinguishable from a mistake.

| file                                                                 | what was approved                                                                                       | wave |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---- |
| `index.html`                                                         | the appearance picker, entry layout, marks                                                              | 1    |
| `wave-2-shell.html`                                                  | the playground shell and the family page                                                                | 2    |
| `wave-2-warning-swatch.html`                                         | the proposed warning family, in all themes                                                              | 2    |
| `crop-variants.html`                                                 | one original, several crops; the form state                                                             | 2    |
| `slice-f.html`                                                       | the time, colour, icon, PIN and address fields                                                          | 2    |
| `slice-e.html`                                                       | the syntax palette and both editors                                                                     | 2    |
| `slice-h.html`                                                       | the session, update, build and pick surfaces                                                            | 2    |
| `wave-3-layout.html`                                                 | the three frames, the sidebar menu, Section and Box, the mode switch                                    | 3    |
| `comments.html`                                                      | the comment family: both densities, the thread, the composer, the level model                           | 3    |
| `framework-switch.html`                                              | the playground's framework switch in the top bar, the page at the root                                  | —    |
| `row-selection.html`                                                 | the data table's box column: header box, a row that may not be picked                                   | —    |
| `toast-progress.html`                                                | the toast's countdown and task bars in two positions, the dialog's busy line                            | —    |
| `stage-5-gaps.html`                                                  | the gap-closing stage's new looks, approved on 2026-12-13                                               | —    |
| `stage-6-settings-and-qr.html`                                       | the settings parts, an untitled empty state, the QR code, approved 2026-12-14                           | —    |
| `stage-7-actions-and-levels.html`                                    | a bare status dot, select actions, a muted threshold, approved 2026-12-15                               | —    |
| `stage-9-presence.html`                                              | the avatar with a presence badge, the presence chip, the stack, 2026-12-17                              | —    |
| `stage-10-month-navigator.html`                                      | a month on its own: marks, the shown range, week numbers, 2026-12-17                                    | —    |
| `stage-10-table-cards.html`                                          | the data table drawing its rows as cards below a breakpoint, 2026-12-17                                 | —    |
| `stage-10-list-detail.html`                                          | a list pane beside a detail pane, one column on a phone, 2026-12-17                                     | —    |
| `stage-11-message-list.html`                                         | a dense list of messages: one active row, a selection of several, 2026-12-18                            | —    |
| `stage-11-tree-nav.html`                                             | a tree of folders for the navigation column, rows as drop targets, 2026-12-18                           | —    |
| `stage-11-recipient-field.html`                                      | a field of recipient chips: name and address, groups, a paste, 2026-12-18                               | —    |
| `stage-12-meter.html`                                                | a bar for a value out of a maximum, and a list of them per option, 2026-12-18                           | —    |
| `stage-12-numeric-keypad.html`                                       | an on-screen number pad for a touch screen, beside a PIN field, 2026-12-18                              | —    |
| `stage-12-rich-editor-merge-fields.html`                             | placeholders in the rich editor as chips, and a menu on the toolbar, 2026-12-18                         | —    |
| `stage-12-dashboard-grid.html`                                       | widgets on a column grid, moved and resized in an edit mode, 2026-12-18                                 | —    |
| `stage-12-sortable-connected.html`                                   | sortable lists joined in a group, and a list of lists, 2026-12-18                                       | —    |
| `stage-12-calendar-phone.html`                                       | the calendar view on a phone: a week strip over one day's list, 2026-12-18                              | —    |
| `stage-12-custom-tones.html`                                         | tones from any colour, with an ink and a mark derived per mode, 2026-12-18                              | —    |
| `stage-12-progress-and-transfers.html`                               | a progress bar, and a list of background tasks in a tray, 2026-12-18                                    | —    |
| `stage-12-drag-and-drop.html`                                        | one drag model across families: a drop area, rows that drag and take a drop, 2026-12-18                 | —    |
| `stage-16-compact-picker-menu-slots-save-bar.html`                   | a one-group appearance segment, user menu slots, an always-visible save bar: approved 2026-12-23        | —    |
| `stage-17-blocking-notice-user-menu-status.html`                     | a notice on the blocking screen, a status line in the user menu's head: approved 2026-12-23             | —    |
| `stage-18-compact-fields-flush-card-solid-destructive-link-bar.html` | compact fields, a flush card, a solid destructive button, horizontal links: approved 2026-12-23         | —    |
| `stage-19-note-tab-bar-range-band-map.html`                          | a dialog's note, a phone tab bar, a chart's range band, many map points: approved 2026-12-23            | —    |
| `stage-20-sortable-tree.html`                                        | a sortable tree for page content, rows moved at any depth: approved 2026-12-24                          | —    |
| `stage-21-recurrence-timeline.html`                                  | a weekday's place in the recurrence builder, timeline days: approved 2026-12-24                         | —    |
| `stage-22-wall-calendar-destructive-ink.html`                        | a wall calendar, a growing day head, a solid destructive ink: approved 2026-12-24                       | —    |
| `stage-23-gantt-tree-diagram.html`                                   | a Gantt chart and a tree diagram, two new families: approved 2026-12-25                                 | —    |
| `stage-24-workflow-builder.html`                                     | a workflow builder and a rule builder, two new families: approved 2026-12-25                            | —    |
| `stage-25-charts-and-graphs.html`                                    | the remaining chart and diagram kinds, nine new families: approved on 2026-12-25                        | —    |
| `stage-26-availability-press.html`                                   | block press in the availability grid's day columns and phone bars, coloured titles: approved 2026-12-25 | —    |
| `stage-27-stat-tile-edge.html`                                       | an accent edge on the stat tile's start side in a state tone (#228): approved 2026-12-26                | —    |
| `slider-number-field.html`                                           | a number field beside the slider's track for an exact value (#242): approved 2026-12-27                 | —    |
| `palette-decisions.html`                                             | the open palette decisions, laid out for one sitting: approved 2026-12-25                               | —    |
| `table-density-steps.html`                                           | the four ordered table density steps, approved on 2026-12-13 and shipped                                | —    |
| `appearance-picker-density-grid.html`                                | the panel's table density as two rows, approved on 2026-12-13 and shipped                               | —    |

`index.html` carries a review bar along its top: that is part of the review tool, not part
of the design.

One difference runs through every comparison in this file. The records pin their spacing and type
in pixels; the shipped components express theirs on Tailwind's `rem` scale. Where a record's pixel
value lands on a step of that scale the two agree at a 16px root font size, which is the browser
default and which nothing in this repository overrides, and they drift in proportion for a reader
who changes it. Where it does not land on a step, the component snaps to the nearest one, and that
is a deviation like any other and belongs in a list below: the record's 28px heading, shipped at
30px because the scale goes 24 then 30, is the first one found. The relationship is a
property of the whole package rather than of any one family, so it is written here once.

## `index.html` — what it shows

1. **The appearance picker, in both layouts.** `rows` — the settings-page shape: one card,
   one row per setting, hairlines between. `popover` — the application-chrome shape: one
   trigger showing the current theme, one panel below it. Both are live in the mockup, and
   both are backed by previews of what the two density axes do to a table and to a record
   page.
2. **A split-screen entry layout**, a brand slot beside a form slot (55/45 on a desktop
   frame, the brand slot becoming a band above the form below 640px of frame width), with
   five form states: sign in, forgot password, set a new password, set up two-step sign-in,
   and enter the code.
3. **Three logo marks to choose from**, each at navigation size, 40px and 96px: **A** a
   staggered bond, five squares in a running bond; **B** an isometric block, three rhombi
   forming one cube; **C** a wordmark in geometric strokes with a square brick for the dot of
   the i. All three are one colour, `currentColor`, so the mark follows the theme and the mode.

**Mark A is the one that shipped.** `apps/playground/src/components/LogoMark.vue` carries
exactly the five rectangles of `#logo-a` in this file, on the same `0 0 24 18` viewBox.

Of the three, the appearance picker and the mark were built first. The split-screen layout
followed in wave 3 as the `FrameSplit` family, and the places it departs from this record have
their own heading below. The five form states drawn here are demonstrations on that family's
playground page rather than published components: what shipped is the frame that holds any of
them.

## `index.html` — the two deviations the shipped component makes

`AppearancePicker` differs from this mockup in two places, both in the `popover` layout,
both for the same reason: a `full` segmented group splits its row evenly, so every option
gets the same width whatever its label needs, and the panel is 340px wide. Each dropped
element bought pixels for the words.

1. **No check beside the selected theme.** The mockup draws a swatch, the name and a check.
   An even split leaves a theme option 97px, and the check plus its gap costs 18 of them —
   enough to render "Kingfisher" as "Kingfi…". It was the cheapest of three signals to lose:
   the selected segment is already filled with `bg-primary text-primary-foreground`, and
   `aria-checked` says the same thing to assistive technology. The `rows` layout keeps the
   check, where the room is not contested.
2. **No glyphs on the two density rows.** The mockup draws the three-line density glyph
   before each label. A glyph plus its gap costs 18 of the 73px an option has there, which
   was cutting "Compact" to "Comp…" at every window size. The density glyphs are the least
   load-bearing of the set — the same three lines with shrinking gaps, drawn twice in one
   panel — so they are what gave way. A theme's swatch is not a glyph and is never dropped.

Both are props on the private `AppearanceSegment` (`checks`, `glyphs`), defaulting to on, so
the deviation is visible at the call site and the comments there carry the same reasoning.

The application-owned options of stage 3 (`v-model`s, `persist`, `disabled`, `disabledReason`,
`groups`, `portal`) draw no new look: a disabled option is the recipe's `opacity-50`, the reason
is `sr-only`, and a `portal` panel carries the same panel classes inside the popover shell.

## `index.html` — the places the shipped `FrameSplit` departs from the split

`FrameSplit` builds the second block of this record, `#split`: a brand region beside a form
region, 55/45, stacking below 640px of frame width. The record's own frames are `.frame`,
`.split`, `.panel-brand`, `.panel-image` and `.panel-form` in `style.css`. The five form states
and the brand, image and no-brand fillings are demonstrations on the playground's Frames page, not
published parts: they are an application's own screens, and what the package ships is the frame
that holds any of them. Nine departures, the first eight measured in Chrome 156:

1. **The form region centres with `safe` alignment** (`items-center-safe justify-center-safe`),
   where the record centres plainly. Plain centring on an overflowing flex box puts half the
   overflow above the top edge, and `scrollTop = 0` is already the topmost position, so that part
   can never be scrolled to: measured at 150px of a 500px form lost in a 200px box. The record's
   rule has the same defect, hidden because its frame is a fixed height and its forms are built to
   fit. An engine without the `safe` keyword drops the declaration and lands on `normal`, which is
   also top-aligned and fully scrollable, so the degradation loses the centring and never the
   reachability.
2. **The breakpoint is strict, the record's is inclusive.** `@max-[640px]` compiles to
   `not (min-width:640px)`, where the record's `@container (max-width:640px)` includes 640 itself.
   At a container of exactly 640px the record stacks and the component does not. This is the same
   finding as `min-[900px]` elsewhere in this file, from the other side.
3. **The brand region carries no padding, no flex and no background.** All of it belongs to the
   filling, which is why the record's `.panel-brand` (48px, `--s7`, primary, a column spaced between) and
   `.panel-image` (32px, `--brand-alt`, bottom-aligned) differ from each other. The record's
   stacked rules for the brand filling (24px padding, a 16px gap, the paragraph and the small
   print hidden, the heading shrunk, the image panel hidden) are carried by the demonstrations'
   fillings, in `@max-[640px]/frame-split:` variants, and not by the component.
4. **There is one more element than the record has.** The root declares the named container and
   an inner grid carries the query, because an element cannot be queried against itself. The
   record's `.frame` is both the container and the box.
5. **The form region has neither of the record's backgrounds**, `--background` and, with one
   region only, `--muted`. A layout frame that assigns theme surface roles takes that decision from
   every consumer. The demonstration carries the muted surface itself, as `bg-muted` on the frame
   it passes no brand slot to, so what is drawn still matches the record.
6. **The record's `.frame` has a border and a radius that the component's root does not.** They
   are the mockup's simulated window, not part of an entry screen that fills a viewport; the
   demonstrations draw them on the box that gives the frame its height. Its `overflow:hidden` was
   adopted, because without it a brand filling taller than the frame is painted outside it.
7. **The single-region branch omits the record's `grid-template-rows:1fr`** (`.split.single`
   inside the container query). Measured with and without, in the form-only and brand-only cases:
   no rendered difference, because the implicit auto row stretches to the container.
8. **The brand region carries `min-h-0` and `min-w-0`, which the record has no counterpart for.**
   Its panels are concrete elements; here the region holds a slot, and without these classes a wide
   filling collapses the 55/45 columns (495 and 405 px become 3000 and 64) and a tall one grows
   the region past the frame. The form region needs neither, because `overflow-auto` already
   suppresses a grid item's automatic minimum size.
9. **`brandFrom` drops the brand region below a width of the frame, and the record has no such
   state** (the owner's decision on issue 171). Below that width the brand region is `hidden` and
   the form is drawn alone in the brand-less frame's region, not in `FrameCentred`'s column: it
   keeps the region's 32px padding (24px below 640px), centres the form on both axes from 640px of
   frame width up and top-aligns it below, scrolls inside the frame and caps no width, where the
   centred column is at most 560px wide, padded 18px, 20px and 24px, top-aligned and scrolled by
   the document. Both shapes exist already, so no mockup was made; from that width up the frame is
   the 55/45 split and never stacks at 640px. Not measured in a browser.

Two further departures found while building the page:

10. **The frame takes its height from the caller.** The record's `.frame` is `height:620px`; the
    root here is `h-full`, so every use wraps it in a box with a height, as the demonstrations do.
11. **The stacked demonstration is a 390px box without the phone chrome.** The record's `.phone`
    frame draws a 6px border and a 36px radius around the same stacked layout; the demonstration
    draws the ordinary frame box at the phone's width, since it is the container width that
    stacks the frame, not the bezel.

Three more, each in the demonstrations and not in the component, each re-derived from `style.css`
and from the compiled bundle:

12. **The headings are 30px where the record draws 28px.** The form headings and the brand `h2`
    use `text-3xl`, which resolves to `--text-3xl:1.875rem` (30px); the record's `.fhead h1` and
    `.panel-brand h2` are `--t-xl`, 28px. The scale has no 28px step (`--text-2xl` is 24px), and an
    off-scale arbitrary size on the design system's own reference page would be worse than a
    recorded 2px, so the demonstration snaps to the nearest step.
13. **The strength meter's segments are rounder.** `rounded-sm` is `calc(var(--radius) - 4px)`:
    4px under graphite (`--radius` 0.5rem), 6px under kingfisher and 8px under noix, where the
    record's `.meter i` is a fixed 2px (`style.css:137`). The theme-relative radius is the
    package's own scale; there is no fixed 2px step.
14. **The code key's tracking is 0.05em where the record draws 0.08em.** `tracking-wider` resolves
    to `--tracking-wider:.05em`; the record's `.mono` is `letter-spacing:.08em` (`style.css:142`).
    The image panel's tag takes the same class against the record's `.06em` (`style.css:110`). The
    scale has no 0.08em or 0.06em step.
15. **The code key's radius is fixed where the record's follows the theme**, which is the mirror of
    deviation 13. The page draws `rounded`, a flat 4px; the record's `.mono` is
    `border-radius:calc(var(--radius) - 4px)` (`style.css:142`), and `--radius` is 0.5rem under
    graphite, 0.625rem under kingfisher and 0.75rem under noix, so the record's key is 4px, 6px and
    8px by theme. The two agree under graphite alone. Deviation 13 runs the other way — there the
    record is fixed and the page scales — and the pair is worth reading together: a record drawn in
    one theme cannot say which of its values were meant to follow the theme and which were not.
16. **The brand copy's quieter register is colour alpha, not element opacity, and it is one step
    stronger than the record's.** The record softens `.panel-brand p` with `opacity:.85` and
    `.panel-brand small` with `opacity:.7` (`style.css:104`, `:105`). Two things follow that the
    record cannot see. First, `measureContrast.ts` refuses any reading when element opacity is
    below 1 (`:214`) and composites colour alpha instead (`:159-162`), so under the record's
    spelling these two strings can never be given a contrast figure at all — the house rule's
    unmeasured ink. Expressed as `text-primary-foreground/85`, the same appearance becomes
    measurable. Second, once measurable, the small print at .70 reads **3.40, 3.58, 3.67 and
    4.47:1** against its own background in four of the six theme and mode pairs; .85 is the lowest
    step that clears 4.5:1 in all six, the worst being noix dark at 4.54. So both strings ship at
    .85 and the quieter register rests on size alone, 12px against 16px. This is the second defect
    found in the record rather than in the implementation; the first is deviation 1.

## `wave-2-shell.html` — what it shows

The playground's own chrome and the one page shape every component family gets: a header
with the wordmark, a progress track and the appearance picker; a 248px sidebar holding the
catalogue in groups, each entry with a status dot and a search above them; and, in the
content column, the family page — breadcrumb, title, lead, a bar of facts, then Variants,
States, In a form and Usage in that order.

### The four deviations the shipped shell makes

`apps/playground/src/App.vue` and `CatalogueNav.vue` depart from it in four places.

1. **A disclosure menu below 900px, which the mockup does not have at all.** The mockup
   hides `.side` under `@media (max-width: 900px)` and puts nothing in its place, so a
   narrow window reaches no page but the one it is on. The shipped shell adds a closed
   `<details>` above the content, holding the same catalogue, which closes itself again on
   every navigation. This is an addition rather than a change, and it is the one deviation
   that fixes something the mockup got wrong rather than trading one thing for another.
2. **`Foundations` holds only `Overview`.** The mockup lists four entries, all marked as
   done — `Overview`, `Colour roles`, `Brand ramp`, `Density`. Only the overview page
   exists, and the catalogue refuses an entry marked shipped that has no route, so the
   other three are not listed at all rather than listed as dead links. They go in as they
   are built.
3. **`min-[900px]` where the mockup writes `max-width: 900px`.** Tailwind's bracket
   syntax is a `min-width` query, so the sidebar appears **at** 900px, while the mockup
   hides it at exactly that width and shows it at 901. One pixel, written down because the
   next person to compare the two at a breakpoint will otherwise think one of them is
   broken.
4. **The header drops two things below `sm` (640px).** The wordmark's second word
   ("playground") and the progress track are `hidden sm:inline` / `hidden sm:block`; the
   mockup shows both at every width. The count beside the track ("5 of 46 families") is
   kept at all widths, because it is the part that carries the information — the bar only
   draws it.

## `wave-2-warning-swatch.html` — what it shows

The four roles the catalogue needed and the contract did not have — `--warning`,
`--warning-foreground`, `--warning-on-wash` and `--destructive-on-wash` — drawn on a form's
limit states in all three themes and both modes, with the measured ratio printed beside
each of the three gated pairings, so the palette decision could be taken against figures
rather than against swatches. The hue is the same in all three themes on purpose: a warning
that changes meaning with the brand is not a warning. What shipped in
`packages/tokens/src/themes/` is what this record shows; no deviation.

## `slice-f.html` — what it shows, and the five places the shipped fields depart from it

The mockup draws the five fields of the slice (time, colour, icon, PIN and address) in the
three themes, closed and open, on role tokens only. It was approved with symbols in the icon
panel, which is why the icon picker ships its catalogue as the default (it takes its own set
through `icons` and `groupOrder`).

1. **The field edge is `--muted-foreground`, not `--input`.** The mockup's `.ctl`, `.search`,
   `.custom` and `.box` all draw `border:1px solid var(--input)`. `--input` over the page or a
   popover reads 1.26 to 1.66 in the six theme and mode pairs, an order of magnitude under the 3:1
   an edge needs, and every other field in the catalogue rests on `--muted-foreground` (4.73 to
   7.61 over a popover). A field that differed would look disabled beside its neighbours.
2. **The PIN focus ring is the house recipe, not the mockup's 30% halo.** `.box.on` is a ring at
   30% of `--ring`, a translucent edge that cannot be measured as an indicator. The shipped box
   takes the same focus ring as every field (`--ring`, 2px, offset 2px over `--background`),
   which is the one the contrast gate stands behind.
3. **The country field drops the mockup's chevron.** The mockup shows a trigger beside the
   country, as if it were a picker. It is a text input on purpose (a country list is consumer
   data a design system should not ship), and a chevron promises a list that is not there.
4. **The colour and icon triggers are the whole field box, not a small glyph button.** The
   mockup's `.trig` is a 28px button at the end of the field. Shipped, the field itself is the
   button: the target is the whole 36px-tall box, which is the smallest target on a phone that
   a field can honestly have, and the swatch or symbol it shows is part of what is pressed.
5. **The icon field shows the symbol alone, not the symbol and the word "Chosen".** With a
   symbol stored, the symbol is the answer; the mockup's grey "Chosen" repeated what the glyph
   already said and cost the room a long "No symbol" or a consumer's own wording needs. An empty
   field says "No symbol", in the muted ink.

One smaller difference, not a decision: a swatch's own edge is `--foreground` at 15%, the
mockup's at 16%. The shipped figure, over a popover, is 1.40 1.55 1.37 1.53 1.36 1.52.

## `slice-e.html` — what it shows, and the five places the shipped editors depart from it

The two editors of slice E, approved 2026-11-29. The code editor is drawn twice: once on a
surface that follows the theme, once on the theme's own dark card in both modes. The second
was chosen; the first is kept because it carries the measurement that decided it — a
readable light set reaches a floor of 0.077 ΔEok where the dark set reaches 0.085, and the
page shows what that costs (`@media` beside the selector in the same dark blue-green, the
attribute brown beside the number brown). The eight syntax roles are listed with their
colour and their ratio against the worst ground of each mode.

The five departures are, in order: the ink role's name (`--code-ink` in the mockup,
`--code-foreground` as shipped, so a `var(--code-ink)` copied out of the mockup resolves to
nothing), the box's resting edge, and the three chrome values numbered below.

**The editor box's resting edge is `--muted-foreground`, not the mockup's `--input`.** Both
editors share one box in `slice-e.html`, and its `.ed` draws `border:1px solid var(--input)`; both
shipped boxes draw `--muted-foreground` instead, which is the rule CLAUDE.md states for any active
text field and what every field in the catalogue rests on — the same departure slice F's five
fields made, for the same reason, and the first deviation listed above.

Re-derived with `packages/tokens/src/contrast.ts` over the ground the edge is drawn on, which is
the page or the card behind the box rather than the code surface inside it. All **six** theme and
mode pairs are measured, in the usual order — kingfisher light, kingfisher dark, graphite light,
graphite dark, noix light, noix dark:

```
--input            over the page   1.26  1.48  1.28  1.63  1.26  1.82
--input            over a card     1.26  1.57  1.28  1.50  1.26  1.66
--muted-foreground over the page   4.73  7.63  5.60  7.80  5.54  8.32
--muted-foreground over a card     4.73  6.91  5.60  7.20  5.54  7.61
```

Against the 3:1 a non-text indicator needs, the mockup's edge misses in every pair and the shipped
one clears it everywhere. Kingfisher's dark `--input` is `oklch(1 0 0 / 15%)`, a translucent value
that `contrastRatio` refuses on its own — but refusing is not the end of it: `wash()` is the
documented route, and its own error message says so, so the edge is composited at its alpha first
and comes out `#2f2f2f` over the page and `#3a3a3a` over a card. Those are the two figures in the
second column. An earlier revision of this paragraph counted five pairs and called the sixth
unmeasurable, which contradicted the first deviation above by forty lines; the ranges it stated
were nevertheless right, because both composites fall inside them.

The focus ring on the box is the mandatory recipe behind `focus-within:`, which is what the mockup
draws.

**Three chrome values depart from the mockup, found by measuring the playground's page in a
browser.** They are the last three of the five departures above. All three are the code
editor's furniture, none is in the palette, and each is a defect in what the mockup drew
rather than in how it was read. The figures are composited with
`packages/tokens/src/contrast.ts` over `--code-surface`, which is each theme's own dark card in
both modes, in the usual order of kingfisher, graphite, noix. A browser reading the painted
value can differ from the gate's composite by about 0.01 (kingfisher's gutter at 45% is 4.35
here).

1. **The gutter's numbers are 55% of the ink, not the mockup's 45%.** `.ln > .no` draws
   `--code-ink` at 45%. Line numbers are text, and at 45% they read 4.35, 3.93 and 3.95 over the
   surface, under 4.5 everywhere. At 55% they read 5.91, 5.15 and 5.26; 50% was refused, because
   it clears 4.5 everywhere but sits at 4.51 in graphite. This one is **gated**: an `indicators`
   entry holds it at 4.5. The entry fits because an indicator is already an ink at a share over
   a ground, which is the shape here; a `pairs` entry washes the ground and not the ink, so it
   cannot say it. It is the one entry in that list held to the text floor rather than 3:1.
2. **The active line has no background wash.** `.ln.on` draws `--code-ink` at 8% behind the
   text. The editor draws `transparent`, and the gutter's number in the full ink is the cue. The
   contract measures the eight syntax colours against `--code-surface` and the owner approved
   them against it; the dimmest, the comment, reads 4.89, 4.57 and 4.69 on that ground and
   3.97, 3.73 and 3.80 on the 8% wash. No share repairs it: at 3% graphite still reads 4.26.
   The alternative was changing an approved colour, which was not the component's call. No edge
   or border was added in its place. **What is left is measurable without a browser:** the
   active line's number in the full ink beside its resting neighbours at 55% reads 2.91, 2.74
   and 2.77, just under the 3:1 a non-text cue wants. In a browser it reads plainly at normal
   size, so both things are true, and whether the line is findable enough is the owner's
   judgement, turning on that figure. The wash and the band below are not the same kind of
   cost: the wash is always painted under the text, while the selection band is transient and
   user-initiated.
3. **The selection is the role `--code-selection`, 40% of the theme's `--brand-light`, not 35% of
   `--primary`.** `.sel` draws `--primary`, which follows the page's mode, on a surface that
   does not: in light it is a dark fill on a dark card. The band read 1.20, 1.18 and 1.39 in
   light mode and 1.18 to 2.54 over all six pairs. The new role is written as a value in each
   theme, so it does not follow the mode, and it reads 2.92, 2.16 and 2.28 in every appearance.
   It is a role rather than the rung it is made from because what the editor needs is the
   rung's mode-independence, which a role declares and a rung supplies by coincidence, and
   because the comment token is read over the band, which is the one thing a rung is not
   for. It does not reach 3:1, and no share holds both halves: at 60% the band clears 3:1
   everywhere (5.08, 3.19, 3.51) while the comment token read over it falls to 1.04, 1.43 and
   1.34, so a band visible as a band swallows what it marks. **The trade needs its
   baseline.** At 40% the comment reads 1.67, 2.12 and 2.06 over the band. Over the old
   band it read 4.07, 3.87 and 3.37 in light mode, only because nobody could see that band
   there, and 1.92, 2.36 and 2.31 in dark mode, where it could be seen; the price is that of a
   band that can be seen. The figures are **recorded**, not gated: an unenforced `indicators`
   entry holds them to 2.16 and 2.92 and says why, and the pairing is listed with the others
   in `CLAUDE.md` that nothing measures.

**The code editor's stage 3 opt-ins draw two things the approved page does not show.**

- **The placeholder takes the gutter's ink**, 55% of `--code-foreground` over `--code-surface`, so
  the `--code-foreground` indicator that holds the line numbers at 4.5:1 holds it too (its `site`
  names both). It is drawn only while the document is empty.
- **The text fallback is the shipped text field's look, not the code surface.** With
  `textFallback` and a library that did not arrive, the box draws a `textarea` with no fill:
  `--foreground` on the page or card behind it, `--muted-foreground` for its placeholder, monospace
  at the editor's 13px and 1.6 line height, inside the box's own `--muted-foreground` edge, focus
  ring and invalid edge. This is a deviation: the approved editor is always on `--code-surface`. It
  is taken because the fallback is a field and not an editor (no gutter, no highlighting), and
  every pairing it draws is already a gated entry: `--foreground` on the page and on a card, and
  `--muted-foreground` on both.

The box's invalid edge, with `invalid`, is the control-state recipe's at full strength, as `Input`
draws it. `height` and `maxHeight` change the box's size only.

The rich editor shows three toolbars — the source's letters and emoji, letters with a drawn
link icon, and all six drawn. The third was chosen. Beside them: the content styles the
source never had, the link dialog that replaces the browser's prompt, and the mandatory
focus recipe on the box.

Three calls are stated on the page rather than asked: the content styles are brix's own and
not a plugin's, the code editor takes its language extensions as a prop, and both libraries
sit behind subpath doors.

**The rich editor's opt-in toolbar (stage 3) draws nothing the approved toolbar does not.** Every
button a `features` list adds — strikethrough, inline code, heading levels 1 to 6, quote, code
block, remove formatting — and every consumer button from `toolbarActions` is the shipped toolbar
button: `Button` `ghost` `icon-sm` with the same `TOOL_CLASS`, a drawn glyph and no text, and the
same `--input` separators between groups. Three things the approved page does not show follow from
that and are recorded here as deviations of shape, not of look:

- **A longer toolbar wraps.** With `features` given or any consumer button, the toolbar takes
  `flex-wrap`, so a bar wider than the box breaks onto a second row inside it instead of being cut
  by the box's `overflow-hidden`. Today's six, with neither prop, draw on one line as before.
- **An empty feature list draws no toolbar at all**, not an empty `role="group"` with its hairline.
- **The new buttons have no icon slot.** Today's six keep theirs; a consumer who wants another
  glyph for a new button turns that feature into a consumer action.

The invalid edge is the control-state recipe's, at full strength, on the box beside its focus
classes, as `Input` draws it.

## `slice-h.html` — what it shows, and the seven places the shipped surfaces depart from it

The record draws the four application-shaped families: the two session dialogs and the idle
countdown, the update notice (proposal **A**, the 85 % second line, which is what shipped), the
build stamp, and the pick dialog in both of its shapes.

Three things the shipped components do exactly as drawn. The `DEV` mark is a 10 % warning wash,
the record's own departure from the source's 15 % and the reason it gives — a share five points
off a measured one is a second promise for nothing. The update notice's second line and its
dismiss control are the primary ink at 85 %, which is proposal A and is now a gated contract
entry. The pick dialog changed only its colour: one `text-red-600` became `text-destructive`,
exactly as the record says ("Only its colours change").

**All seven deviations are copy, and they have one cause.** The record was drawn with wording
invented for the drawing; the shipped components take every string from the label set that has
existed since slice A0, and both implementing tasks were told to add no new keys. So the
components are right and the record is the thing that drifted — but a reviewer holding the two
side by side would see seven differences and could not tell which were deliberate.

| #   | the record draws                                                                | the shipped surface says                                                            | key                                    |
| --- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | "Signed out in", beside the number                                              | the same words, but `sr-only`: only the number and unit are seen                    | `idleTimerPrefix`                      |
| 2   | "Signed out in"                                                                 | "Signing out in"                                                                    | `idleTimerPrefix`                      |
| 3   | "112 minutes", "38 seconds"                                                     | "120 min", "59 s"                                                                   | `idleTimerMinutes`, `idleTimerSeconds` |
| 4   | "About to be signed out"                                                        | "Signing out soon"                                                                  | `warningTitle`                         |
| 5   | "You have not done anything for a while. Stay signed in, or sign out now."      | "Your session is about to end because of inactivity. Unsaved changes will be lost." | `warningText`                          |
| 6   | "You were signed out because you had not done anything for a while."            | "Your session ended because of inactivity. Sign in again to continue."              | `endedIdle`                            |
| 7   | "A newer version is available" · "Reload to get it. Nothing you typed is lost." | "New version available" · "Reload to use it."                                       | `updateTitle`, `updateText`            |

Six of the seven are wording. **The seventh is not**: the record's update notice promises the
reader that reloading costs them nothing typed, and the shipped notice does not say it. That
reassurance is the whole reason the record gives for letting the reader decide when to reload —
"the page may hold unsaved input" — so dropping it leaves the notice making the offer without
the fact that makes it safe to accept. It is one label's text, `updateText`, and changing it is
a copy decision rather than a component change. Recorded here, not silently fixed, because the
record is approved and this list is what a reviewer checks against.

Deviation 1 is worth keeping as it is. A chip that carries the whole sentence is as wide as the
sentence, and the rail shape the record itself draws beside it could not hold one; the words
survive for a screen reader, which is where they do the work.

## `wave-3-layout.html` — what it shows

Approved by the owner on 2026-12-01. It is the record for the rest of the layout wave: the three
frames, the sidebar menu at its widths and depths, the containers, and the mode switch.

- **Three frames, not four variants of one.** `FrameSidebar` — top bar, menu on the left, content
  beside it, every region a slot and none required, so a region left out leaves no empty bar but no
  row at all. `FrameCentred` — top bar, one column at a maximum width, footer. `FrameSplit` — two
  columns, no navigation.
- **The menu, with sections, icons and nesting to the third level.** Collapsed to a 56px icon rail,
  the expanding menu necessarily becomes a flyout: a rail that narrow has no room for a group to
  open in place, and without the flyout the children would be unreachable, which the draft names as
  an anti-goal. The third level attaches as a second flyout. One component reading one prop, not
  two components.
- **A closed group that contains the current page says so.** The record calls this the detail a
  rebuild drops first as decoration, and the reason it matters: collapse a group without it and you
  no longer know where you are.
- **The two doors.** A composed form (`NavSidebar`, `NavSection`, `NavItem`) and an object form
  produce exactly the same menu, because the composed form is the implementation and the object form
  renders those same components. Neither can have an edge over the other.
- **The containers.** `Card` already exists and stays unchanged. New are `Section` — heading,
  description, optional action, content — and `Box` — border, radius, padding, nothing else.
- **The mode switch** as a handle in the bar rather than only in the playground, because every app
  that gets a top bar wants it. Light, dark and system already exist in the appearance popover.
- **What is deliberately missing, and stays in the apps:** global search, the notification bell with
  its live connection, and the maintenance and impersonation bands. The bar shows them as
  placeholders only. They are product rules, not system parts — the bell exists in two apps
  differently because the apps are different.

The split drawn as frame 3 of 3 is not a new design. That one is wave 1's, recorded under
`index.html` above, so the deviations of the shipped `FrameSplit` belong under that heading and not
this one. The containers have their own list directly below and the navigation family one after
it; nothing else in this record has one yet, so whoever builds from it starts one here.

**Provenance, because it differs from its siblings in one way that matters.** The design was
approved in German. It is filed with its sample copy translated into English, as the house rule
asks of everything in a repository, and nothing dimensional was touched. That was checked, not
asserted: every tag, attribute, class and CSS declaration of the approved file and the filed one
were compared and differ in exactly one attribute, the root's `lang`, and the comparison was
itself proved against controls that
changed one class and one CSS value and did report a difference. **The approved German original is
filed beside it as `wave-3-layout.de.html`**, so that comparison is reproducible by anyone with
this repository instead of being a claim by the person who made it — without it the repository
would hold no copy of what was actually approved, which is the one thing this folder exists to
prevent. The English file is the record a reviewer compares a component against; the German one is
the evidence of what was agreed. Between them, only the visible copy differs: 424 opening tags, 375
closing, one 19,620-character style block, identical on both. Two smaller differences from the
other records are deliberate and left as approved — the font comes from a different CDN, and the
token links carry `?v=1` where the siblings carry `?v=2`. Swapping a font source would risk
changing how the evidence renders, for consistency alone.

## `wave-3-layout.html` — the places the shipped containers depart from it

The record's containers (`.uisection`, `.uibox`, `.uicard`) are a schematic drawn at reduced scale:
12.5px headings, 11.5px sub-lines, 9 to 10px radii, and padding of 13px (`.uisection .inner`),
`10px 13px` (its header) and `11px 12px` (`.uibox`). Its figures fix the parts and
their arrangement, not the sizes. The sizes come from `Card`, which ships and does not change.
Each value below came from whichever authority has it: the record for what a part is, `Card` for how
big it is. `Section` is `Section`, `SectionHeader`, `SectionTitle`, `SectionDescription`,
`SectionAction` and `SectionContent`; `Box` is one component. Ten departures.

1. **`Box` draws a border where `Card` draws a ring.** Card is `ring-1 ring-foreground/10`; the
   record gives `.uibox` a `1px solid var(--border)`. Card has no border to derive from, so each
   value came from the authority that has it. The consequence: Tailwind's preflight sets
   `border-box`, so a 1px border eats into the padding while a ring paints outside the box. A `Box`
   and a `Card` of equal outer width have inner widths 2px apart, and a `Box`'s content sits 1px
   further in. The record stands them side by side, so a reader sees the edge before the reason.
   The same holds for `Section`'s root: `border border-border` against Card's
   `ring-1 ring-foreground/10`, so a `Section` and a `Card` of equal outer width differ in inner
   width by the same 2px.
2. **`Box` takes the page surface where `Card` takes `bg-card`.** The record paints `.uibox` with
   `var(--background)`, the page colour, and `Card` paints `bg-card`; `Box` follows the record and
   carries `bg-background`. The two therefore agree wherever they sit on the page colour and differ
   on a tinted ground: a `Box` on a muted surface stays page-coloured, which the page's
   muted-surface demonstration shows on purpose. The record's own caption glosses "nothing else"
   as "No head, no divider", so it never meant the background.
3. **`Section`'s header carries a divider**, `border-b border-border`, which the record draws under
   `.uisection > header` and `Card` draws nowhere.
4. **`Section`'s root carries `py-4` like Card, but drops the top padding when a direct-child
   header is present.** The header's own `p-4` supplies the top, so a section with a header
   matches Card; a section without one keeps `pt-4`, so its content does not sit against the top
   border. The switch is `has-[>[data-slot=section-header]]:pt-0`, read in the built stylesheet as
   `:has(>[data-slot=section-header])`.
5. **The accent bar is flush and square**: at the header's left edge, full height, no radius,
   where the record insets it inside the header's padding and rounds it 2px. The root's
   `rounded-xl` with `overflow-hidden` still clips the bar's top-left corner, so the bar is square
   and its corner is nonetheless rounded by the frame. The record's bar is a flex child, so it
   displaces the header's text (13 + 3 + 10 = 26px from the edge); the pseudo-element does not, and
   the text sits at 16px, accent or not.
6. **The title's weight is Card's, not the record's.** The record's `.uisection h4` is
   `font-weight: 700`; Card's title is `font-medium`. Card won as the size authority, and weight
   travels with the scale: a title at 700 beside a Card title at 500 reads as a different level of
   thing.
7. **`SectionHeader` is a sixth part** the plan's file list did not name, because title,
   description and action cannot form a header as loose children of the root: nothing would own
   the header's grid, exactly as `CardHeader` owns it for `Card`.
8. **The accent's reach and its colour.** The bar binds to the direct parent, so wrapping
   `SectionHeader` in any element loses it. And `--accent-base` is bound at theme level in all
   three themes (`graphite.css:148`, `noix.css:150`, `kingfisher.css:141`), so an accented section
   draws a brand-coloured bar under every theme, and an accent name changes the colour only under
   kingfisher, the one theme that ships accent sets.
9. **The action is top-aligned and spans both header rows; the record centres it.** The record's
   `.uisection > header` is `display: flex` with `align-items: center`, so the action sits
   vertically centred against the title. `SectionAction` carries `self-start row-span-2`, copied
   from `CardAction`: the alignment came from Card as the size authority, and the record centres.
   With a description under the title the button sits at the top of the header, not mid-height.
10. **`accent` restyles far more than the bar the record draws.** A theme's accent set rebinds
    `--primary`, `--ring`, `--primary-on-wash`, `--accent-base`, `--accent-tint` and
    `--accent-head-ink` (dormant: no utility reads it) for the whole subtree, so every
    primary button and every focus ring inside an accented section takes the accent's colour. The
    record draws a bar and nothing else. Measured under kingfisher light: `amber` gives `#b4551a` for
    `--primary` and `--ring` (`#8f4214` for `--primary-on-wash`), `indigo` gives `#3c4f9e`, and
    `teal` matches the theme's own `#0d4f4f` for those, so no button or ring changes under it,
    while `--accent-tint` does move (`#e7efef` against `#eef2f2`). `Section` is the first component
    in the package to set `data-brix-accent`, so this capability arrives with it. The component's
    docblock and the page say so, and the page shows a primary button in each. Changed on 2026-12-25
    by the palette decisions: amber's light `--primary` and `--ring` are `#a34c17` and its
    `--accent-base` `#d4621f`, and `--accent-head-ink` is removed from every set.

**A card named as a region (stage 3), with no new look.** `Card` takes `region`: the root then
carries `role="region"` and `aria-labelledby` naming its first `CardTitle` (the title's own `id`, or
a generated one), through a context private to the family that every card provides, so a title in
a nested card never names the outer one and a second title names nothing. With no title mounted
the card writes nothing new; a consumer's `aria-label` or `aria-labelledby` wins over the title.
Nothing is drawn differently.

**A section named as a region (stage 3), the same way.** `Section` takes `region` with the card's
rules, through its own private context: the first `SectionTitle` names it, a nested section keeps
its own title, and a `CardTitle` inside the section never names it. The accent and its bar are
unchanged by it.

## `wave-3-layout.html` — what the shipped `FrameSidebar` is measured to do

This section carries the frame's measured behaviour. The places the two frames depart from the
record are in the section after it, `FrameSidebar`'s and `FrameCentred`'s together.

Every reading below was taken on the real mounted component at its own route,
`/frame-sidebar` of the playground in Chrome, after two animation frames. Each reading names its
own viewport: 1024px wide unless it says otherwise. The page
gives the frame the viewport less the 48px playground header as its host, and the shell drops
its width and padding on that route (`meta.bleed`), so the host is `100dvh − 48px`: 720px in a
768px window.

**A child taller and wider than the frame stays inside it, and the page gains no scroll of its
own.** The unit suite pins the declarations: the root clips (`overflow-hidden`), the content region
scrolls (`overflow-y-auto`), and the body shrinks (`min-h-0`). It cannot show that those
declarations actually contain the overflow, because jsdom has no layout. This reading is what shows
it, and neither half proves it alone.

With the page's own content hidden and one probe child 3000px tall and 1500px wide in the content
region, in a 720px frame with the 46px bar and the 216px column:

- The root is 720px tall with `overflow: hidden`, and its bottom edge sits at 768px, the window's.
  The content region is 674px tall, which is 720 less the 46px bar. Its `scrollHeight` is 3042px,
  which is the 3000px child plus 18px and 24px of padding, and it scrolls itself.
- The content region is 560px wide, which is 776 less the 216px column (776 is 1024 less the 248px
  catalogue aside). Its `scrollWidth` is 1540px, which is the 1500px child plus 20px each side; it
  scrolls by 980px (1540 − 560).
- The document did not move at any point. Its `scrollHeight` was 768px, equal to its
  `clientHeight`, before the probe, with the probe in, and after the probe was removed. Its
  `scrollWidth` stayed 1024px, equal to `clientWidth`. Scrolling the region to both ends left
  `scrollY` and `scrollX` at 0.
- At the end of the vertical scroll the probe's bottom edge sat at 744px, which is the frame's 768px
  less the region's 24px bottom padding. The bar stayed at y 48px and the column at y 94px
  throughout, so the chrome holds still while the content passes.

The page's own content, which is taller than the window, reads the same way: `scrollHeight` 2029px
against `clientHeight` 674px, document 768px against 768px.

**The frame fits the host exactly, at both widths of the shell.** On a bleed route `main` is a flex
column of `100dvh − 48px` and the frame's host is `min-h-0 flex-1` in it, so the shell's in-flow
catalogue disclosure (below 900px) is subtracted by flex and no height is written into the view.
At 1024px the disclosure is not drawn: `main` and the host are both 720px (768 − 48) and the
document's overflow is 0px. At 375px wide and 812px tall, with the disclosure shut: it is 38px
tall, `main` is 764px (812 − 48), the host is 726px (764 − 38) and the document's overflow is 0px.
With it open: it is 525.2px tall, the host is 238.8px (764 − 525.2), the frame follows it, and the
document's overflow is still 0px, because the content region keeps the scroll.

**The column scrolls inside the frame, because the nav region is `grid`.** The column declares no
height, and inside the frame it is a block child of the `frame-nav` wrapper, which nothing
stretches. The first table was taken when the region was `flex`, with the class taken off and put
back; the region has since become `grid`, and the second table below measures `grid` against
`flex` directly. Measured with the real shipped column in the real frame, the `flex` class on the
nav region taken off and put back in the page, in a 200px frame (a 248px window) with a 46px bar, so a
154px nav region (154 = 200 − 46). The page's menu is six rows, 272px tall as drawn:

|                                                  | Nav region block                                                                                    | With `flex` on the nav region |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------- |
| Nav region height                                | 154px                                                                                               | 154px                         |
| Column height                                    | 271.5px                                                                                             | 154px                         |
| Column `scrollHeight` / `clientHeight`           | 272 / 272, does not scroll                                                                          | 272 / 154, scrolls            |
| Spill past the region                            | 117.5px (271.5 − 154)                                                                               | 0px                           |
| Scrollable by                                    | 0px                                                                                                 | 118px                         |
| Last row "Navigation" after scrolling to the end | 353.5px, against a frame bottom of 248px: 105.5px below it (353.5 − 248), reachable by no scrollbar | 236px, inside the frame       |

With `flex` the last row ends 12px above the frame's bottom (248 − 236), which is the column's own
`pb-3`. The column stays 216px wide either way.

**`grid` reads the same as `flex` for the single column, and differs when the slot holds two root
nodes.** `flex` was the shipped class until the whole-branch review; `grid` replaced it, and the
choice was made on the two readings below, each taken on `/frame-sidebar` at 1024 by 768 with the
nav region's class swapped in the page and read after two animation frames. The nav region is
674px tall (720 − 46). For the scroll case the column was given four copies of its own two
sections, so it is taller than the region (the page's own menu fits and does not scroll).

|                                                  | `flex shrink-0` (was shipped) | `grid shrink-0` (shipped) |
| ------------------------------------------------ | ----------------------------- | ------------------------- |
| Nav region width, and the column's               | 216px, 216px                  | 216px, 216px              |
| Column height                                    | 674px                         | 674px                     |
| Column `scrollHeight` / `clientHeight`           | 1029 / 674, scrolls           | 1029 / 674, scrolls       |
| `scrollTop` after scrolling to the end           | 355 (1029 − 674)              | 355                       |
| Last row's bottom, against the column's at 768px | 756px, 12px above (`pb-3`)    | 756px                     |
| Content region's left edge and width             | 464px, 560px                  | 464px, 560px              |
| Document overflow                                | 0px                           | 0px                       |

With a 40px logo block added ahead of the column as a second root node of the nav slot, the two
part: under `flex` the logo and the column sit side by side (the logo at x 248px, the column at x
284.1px), the region widens to 252.1px (216 plus the logo's 36.1px) and the column is stretched to
the whole 674px; under `grid` they stack (the logo at y 94px, the column at y 134px, which is 94
plus the logo's 40px), the region stays 216px wide and the column is 634px tall (674 − 40) and
still scrolls itself. That is why the region is `grid`: it is strictly better for arbitrary slot
content and costs the single-column case nothing.

With a region left out, the frame fills the room: with the bar off the column and the content
start at y 48px and are 720px tall; with the column off the content is 776px wide, at x 248px; with
both off it is the whole 776 by 720px.

On method: a `lastRowBelowFrame` flag is the wrong discriminator and reads `true` in every state,
because scrolled-out content legitimately has a rect outside its scroller. The honest test is how
far the column scrolls, plus where the last row sits after scrolling to the end.

**The footer stays where it is while the content region scrolls.** The commit that added the
region says a long content region scrolls under a footer that stays; this is the reading that puts
a number on it. Taken on `/frame-sidebar` at 1024 by 768 with the page's own demonstration (the
`#footer` template of the view, two spans) and read after two animation frames, on
`[data-slot="frame-footer"]` and `[data-slot="frame-content"]`, with the last row
`[data-testid="last-line"]`:

- The footer is 35.5px tall and sits at y 732.5px to 768px, across the frame's whole 776px. The
  content region is 638.5px tall (720 − 46 − 35.5), from y 94px to y 732.5px, so the two meet
  without a gap or an overlap.
- The content region's `scrollHeight` is 2029px against a `clientHeight` of 639px, so it has
  1390.5px to give (2029 − 638.5). Scrolled to the end, `scrollTop` is 1390.5px.
- Across the scroll, from 0 to the end and back to 0, the footer's box did not change: top 732.5px,
  bottom 768px and height 35.5px in all three readings. The content region's box did not change
  either (top 94px, bottom 732.5px); what moved is its content: the last row's top edge went from y 2083px to
  y 692.5px.
- That last row's bottom edge sits at 708.5px at the end of the scroll, which is the footer's top
  less the region's 24px bottom padding (732.5 − 24), so the last row is reachable and is not
  hidden behind the footer. The document did not scroll: `scrollHeight` 768px against
  `clientHeight` 768px, and `scrollY` 0 throughout.

## `wave-3-layout.html` — what the shipped `FrameCentred` is measured to do

The unit suite pins `FrameCentred`'s declarations (no overflow, no height, `sticky top-0 z-30`,
`max-w-[560px]`). It cannot show what they do, because jsdom has no layout. These readings were
taken on the real mounted component at `/frame-centred` of the playground, in Chrome at 1024 by
768 (a device pixel ratio of 2), after two animation frames. The playground gives the frame no
height and lets it spill out of `main`; its own sticky 48px header stays at the top of the window.

**The document scrolls, and the frame owns no scroll.** The root's `overflow` and `main`'s both
compute `visible`. `main` is 720px tall (768 − 48) and the frame is 1308.5px tall, which is the
46px bar, the 1227px column and the 35.5px footer (46 + 1227 + 35.5). The frame therefore spills
out of `main` and the document keeps the scroll: `scrollHeight` 1356px (the 48px header plus the
frame's 1308.5px) against `clientHeight` 768px, a maximum scroll of 588px.

**The bar holds at its offset.** At `scrollY` 0 the bar's top is 48px, directly under the header,
and its height is 46px. After scrolling 200px it is still at 48px while the column's top has moved
from 94px to −106px (94 − 200). It computes `position: sticky`, `top: 48px` (the playground's
offset for its own header, not the frame's `top-0`) and `z-index: 30`.

**The footer ends the document.** Scrolled to the end (`scrollY` 588.5px) the footer spans y
732.5px to 768px, so its bottom is the window's, and it is 35.5px tall (768 − 732.5). It is
776px wide, the whole frame, and not held to the column. The bar was still at 48px at that scroll.

**The column is centred, and each named step caps it where it says.** Read at the same instrument
on 2026-12-03, clicking the view's width choice and waiting two animation frames before each
reading. The frame stayed 776px wide at x 248px through all three, so a step moves the column and
nothing else:

| step      | computes           | drawn width | drawn x | centred: 248 + (776 − w) / 2 |
| --------- | ------------------ | ----------- | ------- | ---------------------------- |
| `narrow`  | `max-width: 480px` | 480px       | 396px   | 396px                        |
| `default` | `max-width: 560px` | 560px       | 356px   | 356px                        |
| `wide`    | `max-width: 672px` | 672px       | 300px   | 300px                        |

**A step narrower than the frame is a cap; a frame narrower than the step wins.** At a 520px
viewport the same `wide` column still computes `max-width: 672px` and is drawn 520px wide, the
frame's own width. The declaration stays and goes inert, which is what `max-width` does and what
the component's docblock claims — measured here rather than argued from the class.

## `wave-3-layout.html` — the places the shipped frames depart from it

The figures the record fixes and the frames own ship as drawn, and no such value differs from one:
the content region's padding is 18px above, 20px at the sides and 24px below, the footer is
`9px 14px` in 11px type with a top border on the `--card` ground and a 14px gap, and
`FrameCentred`'s column is centred and at most 560px wide at its default step. `FrameSidebar` draws
the record's
footer too, as the last child of the frame, outside the body row; an earlier plan said the record
draws none there, and the record's own caption for that frame names it as the region one may leave
out. The 46px top bar, the 216px navigation column and its 56px rail are not the frames' figures
(the bar's height is a figure of the two playground demo views, and the column's width belongs to
`navClasses.ts`, measured in the section after this one); the frames declare none of them.

One thing differs from the record, and one observation sits beside it; neither is a change made
here:

1. **The centred bar is sticky, which the record never draws.** The record contains no
   `position: sticky` at all. `FrameCentred`'s bar is `sticky top-0`, and that is an addition
   authorised by the spec's 2026-12-03 amendment, not by the record. A consequence, and an open ask
   for the owner: the frame offers no way to express a bar offset. Its bar wrapper is `top-0`, and
   a consumer owns only what goes inside it. An application with a fixed header of its own can say
   "stick below mine" only by reaching through `data-slot="frame-bar"` from outside. The playground
   did exactly that and documented it as a workaround; it was taken out in `ade00e3`, and
   `routes.test.ts` now asserts the centred view leaves the bar where the frame puts it, so no
   consumer in this repository reaches in. **The owner ruled on 2026-12-03: no prop.** The frame
   does not grow to express an offset, and the gap is filed as a residual instead —
   `docs/residuals.md`, "The centred frame's bar has an offset no consumer can set".
2. **Two chromes share one rung, which is an observation and not a departure.** Both the
   application's header and the frame's bar sit on `z-30`, so DOM order decided which one won, and
   the later one, the frame's bar, covered the appearance picker.
   `docs/decisions/0018-stacking-order.md` gives chrome a single rung, which is sound while one
   chrome exists and says nothing about two.

`FrameSidebar`'s document mode (`scroll="document"`) draws no look of its own: its bar reuses the
centred bar's `sticky top-0 z-30`, the same rung, and its navigation region sticks under it at
`--brix-frame-bar-height`, which the frame measures off the bar. The boxes `contentWidth` draws
(1024px and 1152px) and `FrameCentred`'s `page` step (1024px) are widths the spec fixed (67.3,
67.4), not figures from a record; no approved mockup draws them.

A frame follows the reader's content-width preference only when it asks to:
`contentWidth="preference"`, a fourth value of the existing prop. That value draws the box always,
capped at 1152px only under `[data-brix-content-width='boxed']` on the root, so a flip of the
preference changes no element (the fix wave of 2026-12-10; the branch's first build added and
removed the box, remounting the content). **`preference` adds one element between the region and
the slot** (`frame-content-box`): a selector written against the region's children, or the
region's `firstElementChild`, meets the box. The box is a one-column grid at least as tall as the
region (`grid min-h-full grid-cols-1`), so a slot root with `h-full` still fills the region; this
is the CSS rule, not a browser reading. A frame without the prop, or given `full`, `page` or
`boxed`, renders the markup it rendered before the axis existed, byte for byte (pinned in both
packages against BASE's markup), so no existing consumer's tree changes.

The spec (C45.6) has the frame follow the preference with no prop at all; the second fix wave of
2026-12-10 made it an explicit value instead, so that the default tree stays what it was. Which
of the two ships is the owner's.

**Release note, for a consumer who turns the content width on.** `appearanceBootScript({ …,
contentWidth: true })` is a different string from the script without the option, so a CSP that
allows the script by hash needs the new `'sha256-…'` of the exact text, computed from their own
options. Pass the same `contentWidth: true` to `initAppearance`, or the bundle does not re-apply
what the script applied. Without the option both are what they were.

## `wave-3-centred-widths.html` — the record the column's three steps were approved from

`wave-3-layout.html` fixes one centred column width, 560px (`:522`, `.centred .main`), and contains
no second one. Counted in that file, its only other `max-width` figures are its own 1240px page
wrap (`:34`, `.wrap`), three 280px demo boxes (`:1080`, `:1117`, `:1254`) and one `@media
(max-width: 860px)` breakpoint (`:620`) — not one of them a centred content column. So when the
owner asked for the width to be configurable, there was nothing in the approved material to
configure it _to_: a second step would have been a figure invented by whoever typed it. This file
exists to stop that.

**What it is.** One block per proposed width — 480, 560, 672, 768 and 860px — each drawn as
`FrameCentred` draws a frame, with the same bar, the same two-column name fields, the same prose
lead and the same footer in all five, so only the width differs. The theme buttons switch
`data-brix-theme` across the three themes and toggle dark, because the question is partly a type
question. Beside each one a badge states how many characters its line holds, computed as the
page renders from the resolved font rather than written into the markup.

**Provenance.** Drawn in English and approved from the English page on 2026-12-03, so unlike
`wave-3-layout.html` and `comments.html` there is no German original to file beside it. The
approval was a choice among the rendered widths, not a sign-off on a number in prose.

**What was approved.** Three steps — `narrow` 480px, `default` 560px, `wide` 672px — and two
rejections, 768px and 860px. The rejected widths stay on the page: a record that shows only the
winners cannot be used to check the choice.

**The readings that decided it**, taken in the pane at 1024×768 (device pixel ratio 2) with
`kingfisher` selected, after `document.fonts.ready` resolved and two animation frames. The count is
the column's inner measure — the step less its 20px of side padding on each side — divided by the
mean advance of the resolved font:

| width | characters per line | inside the 60–75 reading band | ruling              |
| ----- | ------------------- | ----------------------------- | ------------------- |
| 480px | 62                  | yes                           | approved, `narrow`  |
| 560px | 73                  | yes                           | approved, `default` |
| 672px | 89                  | no                            | approved, `wide`    |
| 768px | 103                 | no                            | rejected            |
| 860px | 116                 | no                            | rejected            |

Two things this table is not. It is **not a claim about every theme**: only `kingfisher` names
Figtree in `--font-sans` (`packages/tokens/src/fonts.css:1`), and `graphite` and `noix` resolve the
system stack, which fits more characters into the same pixels — the page re-measures on each theme
button for exactly that reason, and the pixel figures are what is approved. And `wide` being
outside the band is **not an oversight**: it was approved knowing the count, as the step for a
two-column form, a table or a figure that needs the room. Prose set in it reads worse than prose in
the other two, and a consumer who puts prose there has chosen that.

## `wave-3-layout.html` — the places the shipped navigation family departs from it

The record's menu is `.side`, `.navhead`, `.navitem`, `.navkids`, `.railicon`, `.railsep` and
`.flyout` in `style.css`; what shipped is `NavSidebar`, `NavSection`, `NavGroup`, `NavItem` and the
family's private `NavFlyout`. These are drawn as the record draws them, and each was **measured
rather than read off a class**: the row box (31px / 13px, 0 8px, 9px gap), the depths (28px / 12.5px
and 27px / 12px), the indents (22px then 15px, the guide line at 14px then 7px), the band header
(11px / 4px over a 9.5px 800-weight title with a 7px dot), the rail (56px, a 38×34 row, a 16px
icon, a 22×1 separator) and the flyout (178px minimum, 5px padding, the title at
9.5px / 800 with the record's 5px 8px 4px). The record itself was measured beside it, served over
the dev server so one instrument could read both files (Chrome 156, 2026-12-02). Fourteen
departures, with the figure each was measured at.

**The indent's third step is the one figure the record has nothing to compare with, and it had
never been drawn.** The record nests two levels of kids; `navKidsClass` steps 22px, 15px and then
CLAMPS at 13px for the third level and every one after, and the spec's anti-goal for the clamp —
"a fourth level as an unreadable sliver, about 90px in a 216px column" — is a claim about what is
rendered, which a unit test over a class string cannot answer. The playground's menu now draws a
fourth level, and the clamp is read rather than argued: in a 216px column the three containers
measure `padding-inline-start` 22px, 15px and 13px, with the guide line at 14px, 7px and 7px, and
the fourth level's **label sits 66px** inside the column's leading edge. Drawn unclamped — the
three containers set to the first step's 22px in place, on the page, and read after two frames —
the same label lands at **82px** and its row is 133px wide. So the clamp is worth 16px of the
label's room at the fourth level and grows by 9px a level after that; the anti-goal's ~90px is
where an unclamped fifth level would put it.

1. **The row takes a focus ring, which the record draws nowhere.** `grep -n focus` over the record
   returns nothing: it is a static drawing with no focus state. A row is a link or a button here, so
   it takes the house control-state recipe — `focus-visible:ring-2 ring-inset ring-ring`, measured
   as a 2px inset `--ring` and only under `:focus-visible`.

   **Two instruments, and an earlier revision of this entry credited one of them with the other's
   output.** What the BROWSER established, by **tabbing** onto a drawn row, is that the ring is
   drawn at all and only under `:focus-visible`: a programmatic `.focus()` is not the same
   question — on a page nothing had been typed into it matched `:focus-visible` false, and after
   two real Tab presses the same call matched true, the browser's keyboard modality being sticky.
   No Tab press produces a contrast ratio. The RATIOS below are
   `packages/tokens/src/contrast.ts` over the declared values, on the gate's **indicator** path:
   `inkAndGround` washes the ink over its ground and passes the ground raw, where the **pair**
   path washes the ground as well. That is not a rounding quibble — the two part in the third
   decimal wherever a theme writes a value in `oklch`, which kingfisher does for `--sidebar` and
   `--sidebar-accent`, and three figures here were the pair path's. The `--ring` entries are
   indicators, so the indicator path is the one that counts, and `contract.json`'s own recorded
   range (`[2.9, 10.22]`) is what the gate reads.

   Against the column it reads 9.07 (graphite light), 3.12 (noix light) and 8.95
   (kingfisher light), 6.46 / 7.51 / **12.11** in dark; against a filled row — a hovered or
   current one, where the inset ring's ground is `--sidebar-accent` — 8.29 / 2.90 / **8.56**
   light and 5.58 / 6.47 / **10.22** dark. **noix light's 2.90 is under the 3:1 a non-text
   indicator needs**, and is the recorded, unenforced entry in `contract.json` rather than a
   gated one; `navClasses.ts` carries the reasoning, and CLAUDE.md's below-AA bundle carries it
   to the owner with the palette decisions it belongs with.

2. **The band's title truncates; the record's wraps.** `navSectionTitleClass` is `min-w-0 truncate`,
   measured as `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`, where the record's
   `.navhead` (`wave-3-layout.html:210`) measures `normal` / `visible` / `clip`. A long band name
   ellipsises in a 216px column instead of taking a second line. **A second figure comes with it and
   belongs to the host, not the component**: the title's line-height is an inherited unitless ratio,
   1.5 in the playground against the record's 1.55, so the title draws 14.25px against the record's
   14.725px and the header 29.25px against 29.72px. A host that inherits a length, or a `text-sm`
   ratio, moves it again.
3. **The disclosure chevron's 15px is a class here and an overridden attribute there.** The record's
   six chevrons carry `width="12"` and `width="11"` (787, 804, 842, 1036, 1104, 1140) and
   `.navitem svg { width: 15px }` (242) overrides a presentation attribute, so **the record draws
   all six at 15×15** — measured, not inferred. `navChevronClass` sizes it at 15px with no attribute
   at all, and draws 15×15. The drawn figure agrees; what differs is which line decides it. One
   measurement note for whoever reads this next: Tailwind 4 compiles `-rotate-90` to the standalone
   `rotate` property, so `getComputedStyle(svg).transform` reads `none` on a chevron that is turned.
4. **The panel's shadow is one layer, not two, and mixes a role rather than black.** Measured
   `oklab(0.145 0 0 / 0.14) 0 8px 24px` against the record's
   `0 8px 24px rgb(0 0 0 / 0.14), 0 2px 6px rgb(0 0 0 / 0.08)` (378-380). The offsets and blur of
   the first layer are the record's exactly; the second was a 2px/6px contact shadow this system
   draws nowhere else, and a fixed black cannot follow a theme into dark mode.
5. **The panel stacks at `z-50`, the record at `z-index: 5`** (381). Fifty is the layer every
   overlay in this package takes; a flyout under a dialog would be a flyout nobody could press.
6. **The pointer intent delays are the house's**, 200ms to open and 300ms to close, because the
   record fixes none: it is a drawing with a flyout already open. They are the engine's own defaults
   (`NavigationMenuRoot`'s `delayDuration` and `HoverCardRoot`'s `closeDelay`), and the larger one
   is the close, because the gap between a 38px row and its panel is crossed by hand.
7. **The drawer is not in the record at all.** It is the shipped edge `Dialog` (`edge="start"`,
   `hide-close`) holding the same column, so it invents no look: measured in a real 375px viewport
   (an iframe, because this pane's device emulation reported `innerWidth: 738` while `100vw`,
   `clientWidth` and `visualViewport` all said 375), the panel is the menu's own **216px** with the
   cap at 85vw = 318.75px not binding, the scrim covers the whole 375×812 viewport, and the panel
   carries no close button. At a 240px viewport the cap binds and the panel is **204px**, the column
   filling it. A drawer is always the expanded column.
8. **A current row inside a flyout keeps its ink and draws no bar.** Measured: `::before` computes
   to `content: none` on the current row of an open panel. The record has no `.current` row in a
   flyout, so there is no figure to depart from — the bar is an edge marker against a column, and a
   panel has no such edge (`navRowBarlessClass` carries the reasoning).
9. **The panel sits 3.5px further in than the record's, and a nested panel overlaps its parent
   where the record leaves a gap.** The record positions `.flyout` by hand at `left: 54px` (370),
   2px inside the 56px rail's trailing edge, and `.flyout.second` at `left: 236px` (384), a 4px gap
   past the first panel's 232px edge. The shipped panel is anchored to the **row** instead, with
   `side="right"` and `side-offset: 4`: measured 4.0px from the 38px rail row's trailing edge, which
   is **50.5px** from the rail's leading edge and **5.5px** over the rail; and the second panel's
   leading edge lands 2px **inside** the first panel's trailing edge, because the row it hangs off is
   itself inset by the panel's 5px padding and 1px border. Vertically the two agree: both panels'
   top edges sit level with their row's (`align="start"`, measured 0.0px). **This is a decision and
   not a drift.** A panel belongs beside the row the pointer is on, which is a relationship the
   record cannot express: no row in its flyout is both hovered and nesting, so its `left: 54px` is
   a figure drawn against the column. Re-anchoring to the column would buy 3.5px horizontally and
   give up the vertical relationship, and tuning the offset to land on a demo's pixel would be
   precision this record does not carry — its own preamble says the pins are px where the
   components are on the rem scale. The 5.5px of overlap stays inside the rail's gutter (9px
   nominal, measured 8.5px on the leading side, the trailing border taking the half), so it covers
   no icon.
10. **A row that can be pressed draws the pointer; every row of the record draws `default`**
    (`.navitem { cursor: default }`, 239). A link or a trigger here adds `cursor-pointer`, a
    non-interactive row keeps `default`.
11. **The radius is a pair of named steps, so the record's 2px split is reproduced — exactly in
    the theme the record was drawn in, and proportionally in the other two.** The record pins its
    rows at 8px (`.navitem` 234, `.railicon` 333) and its panel at 10px (`.flyout` 376). Here the
    row is `rounded-md` and the panel `rounded-lg`, which is the shape the package already draws
    (`menuClasses.ts`: `rounded-lg` panel, `rounded-md` rows; the dialog surface `rounded-2xl`).
    `--radius-md` is `calc(var(--radius) - 2px)` and `--radius-lg` is `var(--radius)`, so the pair
    scales with the theme. Measured, five surfaces each:

    | theme            | `--radius` | panel | nested panel | row in the panel | row in the column | rail row |
    | ---------------- | ---------- | ----- | ------------ | ---------------- | ----------------- | -------- |
    | graphite light   | 0.5rem     | 8px   | 8px          | 6px              | 6px               | 6px      |
    | kingfisher light | 0.625rem   | 10px  | 10px         | 8px              | 8px               | 8px      |
    | noix dark        | 0.75rem    | 12px  | 12px         | 10px             | 10px              | 10px     |

    **Kingfisher draws the record's two figures exactly, 8px rows under a 10px panel**, which is
    the theme the record is drawn in; the token is declared identically for light and dark, so the
    radius does not move with the mode (the noix row was read in dark for that reason). **What is
    left as a departure is the absolute px**: a row draws 6px under graphite and 10px under noix
    where the record shows 8px, and the panel 8px and 12px where it shows 10px. That is an absolute
    match in one theme given up for the drawn relationship in all three — a px figure is one
    theme's instance of an intent, the intent being a row tighter than the panel around it, and
    this file's own preamble already says the record's pins are px where the components are on the
    rem scale. A fixed figure for either half would be one theme's value frozen, which in a
    themeable system is the same category of mistake as a fixed colour.

12. **The chevron turns on a different curve.** The record writes `transition: transform 0.15s`
    (`wave-3-layout.html:274`) with no timing function, so it takes CSS's own default and measures
    `ease`; `navChevronClass` is `transition-transform duration-150`, which compiles to Tailwind's
    `--default-transition-timing-function` and measures **`cubic-bezier(0.4, 0, 0.2, 1)`**. The
    duration agrees exactly (0.15s both), and the shipped property list is wider — `transform,
translate, scale, rotate` against the record's `transform` — because Tailwind 4 animates the
    four separately-animatable transform properties under one utility, and `-rotate-90` compiles
    to the standalone `rotate`. So the turn is the same 150ms through a slightly faster-out,
    slower-in curve. This one belongs here because a ledger entry said it did and three rounds
    went by without it: it is the smallest departure in the list, and a list that announces
    eleven while missing a twelfth its own notes identified is worth less than the line it costs.
13. **Three things truncate that the record wraps, and the record truncates exactly one.** The
    record's `.holds` — the page name a shut group prints — is `nowrap` / `hidden` / `ellipsis`
    (322-328), and `navHoldsClass` matches it. Everything else in the record's menu measures
    `normal` / `visible` / `clip`: its rows, and its `.flyout .ftitle`. Here `navLabelClass`
    truncates **every row's label** and `navFlyoutTitleClass` truncates the **flyout's title**,
    both measured `nowrap` / `hidden` / `ellipsis`; the band title is the third and is deviation 2
    above, which recorded its own half of this without seeing the other two. The reasoning is the
    band title's verbatim: a long name ellipsises in a 216px column, or a 178px panel, instead of
    taking a second line and moving every row below it.
14. **Two smaller ones, and the third that looked like one and is not.** `navRowClass` carries
    `select-none`: a row measures `user-select: none` where the record's measures `auto`, so a
    drag across the menu selects nothing. And a row in the RAIL carries a native `title` — read
    `title="Catalog"` on a group's trigger and `title="Overview"` on an item — where the record
    carries no `title` attribute anywhere; the rail prints no labels, so the tooltip is the
    pointer's half of the name the icon stands for, beside the `aria-label` or the hidden text
    that is the screen reader's. Named here rather than left out, because a reader finding them
    in the class strings would otherwise not know whether they had been considered.
    `no-underline` is the one that is NOT a departure: the record's rows are `div`s and measure
    `text-decoration-line: none` by having nothing to decorate, and the shipped row is a real
    anchor, which underlines unless told not to — so the utility is what reproduces the record's
    drawn state rather than what leaves it.

**One limit of the record itself, recorded rather than fixed:** `side` is physical, as the engine's
is. With `dir="rtl"` on the document the column correctly moves to the row's trailing edge and its
border with it (measured `border-inline-end` drawn on the left), but the chain is placed by the
engine's collision handling rather than by the writing direction — measured `data-side="left"` only
because there was no room on the physical right. A right-to-left document needs a slice of its own.

**And one thing the family's own mechanism does to the contrast instrument**, which is not a
departure from the record but will be read as one: a shut group keeps its rows mounted and hidden,
because that is how it knows which page it holds, so the walk reports them under "No reading … That
is not a pass". On the navigation page that is 62 of 489 readings, every one of them a row inside a
shut group. The page says so in the note above the demonstration.

**The column scrolls its own overflow, and its rows keep their height — measured, and no unit test
can hold it.** `navSidebarClass` carries `overflow-y-auto` and `navSectionClass` carries
`shrink-0`; a drawer adds `min-h-full` and keeps the scroll. jsdom has no layout, so the suites
assert the declarations on the rendered element and the proof is this reading, taken on the
playground's `/nav` page in the first open column (natural height 412.5px, eight rows, two
sections), by setting `style.height = '200px'` on the column, toggling the classes with `classList`
(no reload), awaiting two animation frames after each change and reading
`getBoundingClientRect().height`:

| State (column 200px tall)                              | Column scroll / client height   | Sections        | First row | All eight rows |
| ------------------------------------------------------ | ------------------------------- | --------------- | --------- | -------------- |
| Neither guard (the code before this change)            | 401px / 200px, overflow visible | 298.25, 93.25px | 31px      | declared       |
| Column scroll, no section guard                        | 413px / 200px, scrolls          | 298.25, 93.25px | 31px      | declared       |
| Both guards (as shipped)                               | 413px / 200px, scrolls          | 298.25, 93.25px | 31px      | declared       |
| Section `min-height: 0` forced, no section guard       | 306px / 200px                   | 136.37, 42.63px | 31px      | declared       |
| Section `min-height: 0` forced, with the section guard | 413px / 200px                   | 298.25, 93.25px | 31px      | declared       |

In the table above, "declared" is 31, 28, 27, 27, 27, 28, 31, 31px, which is `navRowDepthClass`.
Two things follow from it.
The section guard is not what holds a row's height in the ordinary case: a flex item's automatic
minimum height is its content, so a section does not squash on its own. It is what holds the
section when something resets `min-height`, which is the one state in the table where a section
shrank (to 136.37px and 42.63px). And no row left its declared height in any state, including
that one, because a row is a grid item with a declared height, so `navRowClass` is left without
`shrink-0`. The 20.88px a throwaway mockup once read against a declared 31px was not reproduced
here under any of the five states, and is not restated as a figure of this page.

`min-h-0` is deliberately absent from the column, and the six readings in the table below are why.
The first two rows are on the shipped row host with the column forced to `height: 200px`; the last
four are on a column host with `shrink-0` lifted, the one host where the automatic minimum height
is content-based. On that host the figure 135.25px reconstructs as follows: it was forced to
`height: 200px`, a 1px border top and bottom leaves 198px of content, and two `flex-shrink: 1`
children share it, the column at 135.25px and its sibling at 62.75px, which sum to exactly 198px.
Measured with `classList` toggles, no reload, two animation frames awaited:

| Host   | `shrink-0` lifted | Column declaration            | Box height | scrollHeight | Result             |
| ------ | ----------------- | ----------------------------- | ---------- | ------------ | ------------------ |
| Row    | no                | `min-h-0` + `overflow-y-auto` | 200px      | 413px        | scrolls            |
| Row    | no                | `overflow-y-auto` alone       | 200px      | 413px        | scrolls, the same  |
| Column | yes               | `min-h-0` + `overflow-y-auto` | 135.25px   | 413px        | scrolls            |
| Column | yes               | `overflow-y-auto` alone       | 135.25px   | 413px        | scrolls, the same  |
| Column | yes               | neither                       | 412.5px    | 413px        | no shrink          |
| Column | yes               | `min-h-0` alone               | 135.25px   | 401px        | shrinks and spills |

The 401px in the `min-h-0`-alone row is the same `pb-3` effect as in the first table: a box with
visible overflow whose content spills does not count its bottom padding, and 413 − 12 = 401.

In a row host the height is the cross axis, where the automatic minimum is 0 anyway. In a column
host a non-visible overflow is what suppresses it, so `overflow-y-auto` alone gives both the
shrink and the scroll, and `min-h-0` adds nothing; do not add it back.

**Overflow on both axes does not clip anything the column paints.** `overflow-y-auto` makes
`overflow-x` compute to `auto` too, so what paints outside the column could in principle be
clipped. Measured on `/nav`, all three places are clear:

- Flyouts are portaled. Opening a rail group puts the flyout outside the column entirely: its
  wrapper is `position: fixed` and a direct child of `body`, not a descendant of the column. It
  renders at its full 178 × 128.3px, extends 172.5px past the column's right edge, and the column's
  `scrollWidth` stayed 55px, equal to its `clientWidth`.
- The focus ring is an inset shadow, so overflow cannot clip it. Under real `:focus-visible` it is
  `rgb(55, 71, 79) 0 0 0 2px inset` with `outline: none`, painted inside the row's border box. The
  clearance from the painted extent to the column's clip edge is 7px on either side, and
  `scrollWidth` stayed 215px, equal to `clientWidth`.
- Nothing in flow overflows. Across all ten columns on the page, rail and full, no descendant
  extends beyond its column's box, and `scrollWidth` equals `clientWidth` on every one.

On method, the trap this page already warns about: `:focus-visible` came from a real Tab keypress,
because a programmatic `.focus()` leaves it false, which was confirmed again here.

**The footer region (stage 3, issue 66) is drawn with no look of its own.** `NavSidebar`'s
`footer` sits below an inner scroller that takes the rows; the record has no footer, and its edge,
ground and spacing wait for the drawer-chrome mockup. What it does draw: the scroller reaches back
over the column's gutter (`-mx-2 px-2`, the rail's `-mx-1.5 px-1.5`) so the current row's bar,
which hangs into that gutter, stays inside the scroller's clip; the rail's `items-center` and
first-band rule are restated on the scroller, and it takes the column's top padding back
(`-mt-2 pt-2`) so a control in `top` keeps its focus ring's 4px. In a drawer with a footer the
column is `h-full` of the dialog's bounded body row, so the footer stays pinned there too (derived
from the grid, not seen). None of it has been looked at in a browser: the bar's clearance, the
scrollbar's place, the top ring's room and the drawer's pinning with thirty rows are unread.

## `wave-3-addendum.html` — the shell parts' mockup, filed without an approval

This is the mockup the already-shipped shell parts were drawn from: the five dialog sizes, one
off-canvas mechanism with two uses, the dropdown parts and the family composed from them, the
playground's switch strip, the unpadded dialog surface, the user menu, notifications, and the
result window. Five headings below this one say "no record file" outright, and a sixth says it in its body, and the first of them says those
parts "were approved from a mockup that lived in a session scratchpad and was not copied here, so
there is **no HTML record to open**". This is that file, copied here at last.

**It carries no approval, and it is deliberately absent from the table above**, whose middle column
asks what was approved. The approval given on 2026-12-01 answered a message that named one file,
the layout record; reading a second approval into it is exactly the inference these records exist
to prevent. Its own spec, `docs/specs/2026-11-30-wave-3-addendum-shell-parts.md`, still reads
"Status: draft, not approved" above parts that have since shipped — a contradiction only the owner
can settle. Until they do, read this file as evidence of what those parts were drawn from, not as
the agreement itself; the sections below remain the authority on what the shipped parts do and
where they depart.

It is in German, as it was drawn, and it is not translated: it is evidence rather than a reference
anyone compares a component against. Its figures are a snapshot of 30 November — section 4 counts
330 props across 46 families, where the catalogue now stands at 55. A record says what was true
when it was drawn, which is the whole reason for keeping one.

## The dropdown family and the dialog size scale: no record file, and what the shipped parts add

These two were approved from a mockup that lived in a session scratchpad and was not copied
here, so there is **no HTML record to open** and nothing to compare pixel for pixel. This entry
is the record instead: what shipped, and every place it departs from, or settles a question
the approved design left open, written so a later reviewer does not take a decision for a
mistake. The plan is `docs/plans/2026-12-01-wave-3-slices-i-and-j-the-panels.md`.

**The dropdown** is a menu written as data: `items` of six kinds (`action`, `separator`,
`heading`, `radio`, `check`, `sub`), a trigger and a panel, composed from the published
`menu/` parts and nothing private. The `action` variant keeps `RowAction`'s field names on
purpose, so an array converts either way.

| #   | what shipped                                                                                          | why it is written down                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | A `check` row **keeps the panel open**; `closeOnSelect` opts back in. A `radio` choice still closes.  | Reka closes a menu after any select that is not default-prevented. Measured on the page: one tick closed it. |
| 2   | `class` and attributes (`id`, `data-*`, `aria-*`) land on the **trigger**; `panelClass` is the panel. | The root is a fragment. This is what `FilterCheckMenu` and the other families mean by `class`.               |
| 3   | A disabled row's hint drops the muted ink and keeps `text-[11px]`.                                    | Muted ink under the row's `opacity-50` is the pairing `RowActions` measured out; both are WCAG-exempt.       |
| 4   | A hint's id is built from the row's position, never from its `testid`.                                | `aria-describedby` is an id list; a space in a consumer string unlinks the hint without a sound.             |
| 5   | The caller normalises the list: no empty heading, no stray or doubled separator.                      | `items.filter(...)` is the usual shape, and the component draws what it is given. Not implemented.           |
| 6   | An unknown `kind` throws at render time.                                                              | Fail-loud was chosen over a blank row; the type makes it a compile error first.                              |

Two limits are by design and belong with the family. A label or a hint is text, so a row with
a swatch, an avatar or a shortcut component is built from the `menu/` parts directly. And
`open` must be decided at mount: reka fixes controlled-or-not at setup.

**The size scale** is five named steps of `Dialog` and `DialogSurface`'s `size`: `sm`
`max-w-sm`, `md` `max-w-md`, `lg` `max-w-2xl` (the default, and the width the dialog had
before the scale existed), `xl` `max-w-5xl`, and `full`, which is `max-w-[calc(100vw-2rem)]`
and not `max-w-full`. Three things to know:

- **The names are this package's.** `sm` and `md` match Tailwind's, but `lg` is `2xl` and `xl`
  is `5xl`. The scale was derived from the widths the tree already drew, not from Tailwind's.
- **Seven mounts pushed a width class, not two.** The plan and the spec's section 3 said two.
  Two moved to steps with the scale, and the other five (the address field, the auto-fill
  dialog, the rich-editor link dialog and both session dialogs) moved in the fix wave after.
  Each family's suite passed unedited when its mount moved (the first two then gained a case
  naming the step), and none asserted on the literal class, so none was rewritten.
- **A class still beats a step**, because the surface merges the caller's `class` after the
  step. Width only: there is no height prop.

## Tabs: three residuals of the ring-room structure

Tabs is a port, so there is no approved mockup to show; this records what the shipped
component does that its source did not, so a reader comparing the two finds it here. The
focus ring sits 4px outside a trigger (2px gap, 2px ring) and the underline bar scrolls
sideways, which clips the other axis too. The bar therefore reaches 4px past the triggers
(`py-1 -my-1` on the tab list) and the 1px rule is the border of its non-scrolling parent,
so the ring is whole and the active underline meets the rule. Three things follow from that;
the first is a deliberate loss, the other two are accepted.

- **An overflowing tab bar shows no scrollbar.** A space-taking horizontal scrollbar sits
  below the triggers, in the band the ring needs, and floats the underline off the rule by the
  scrollbar's height: 15px, measured on the "More tabs than fit" demo (738px of content in
  448px) in Chrome with classic scrollbars. That is not a rare platform quirk, so it is fixed
  with the `no-scrollbar` utility on the scroller; the underline then meets the rule (gap 0
  with the list overflowing) and wheel, trackpad, drag and keyboard scrolling still work (the
  arrow keys scroll the focused tab into view). **The cost is an affordance:** the only cue
  that more tabs exist is the clipped text at the edge. Two cues a tab bar could add later,
  neither built: a fade at the clipped edge, or arrow buttons that scroll the bar. (The
  active tab is brought into view, see below; the cues above are still not built.) Hiding the
  scrollbar was chosen over reserving a gutter, which would change the look whether or not the
  list overflows. Kept in place by a test; do not tidy `no-scrollbar` off the class list.
- **A 4px hit-test band above the bar.** The scroller's padding box reaches 4px above the
  triggers, so a pointer in that band scrolls and focuses the tab list rather than reaching
  whatever precedes it. The impact is negligible and it is real.
- **The ring needs 4px above the root.** A caller that wraps a Tabs in an element with
  `overflow-hidden` flush against its top will clip the focus ring there. That is inherent
  to the look plus this structure; give the wrapper 4px of room rather than filing it as a
  bug.

The link bar (`kind="links"`) draws no look of its own: its root, rule, `nav` and links take the
tab bar's root, rule, list and trigger classes unchanged, the current link is drawn by the same
`data-[state=active]` utilities, and a link item without `to` is the resting trigger as a span.
Its count label is `sr-only`, which is no look.

**The active tab is scrolled into view** (a behaviour, not a look; no mockup). Where the bar scrolls
(`overflow` `scroll`, or `menu` above its breakpoint; not `wrap`, not the pill variant, not the
menu button) the list's own `scrollLeft` is set so the active trigger is whole inside the list by
the least distance, with 4px (the focus ring's gap and width, `TAB_SCROLL_INSET`) kept at the edge
it is brought to, and the range clamps the move, so the first tab shows the list's start padding.
It jumps as the bar mounts or replaces the menu button and moves smoothly on a later change of
value, unless `prefers-reduced-motion: reduce`. `scrollIntoView` is not used, because it also moves
the page and every scrolling ancestor. The geometry is core's `tabScrollTarget` (right-to-left
ranges `-overflow` to `0`); the measuring and scrolling is core's `scrollActiveTab`, and each package only calls it.
Keyboard focus is not fought: the list carries `scroll-padding-inline` of 4px (`scroll-px-1`), so
the browser's scroll to a focused trigger leaves the same room this sum does, and the pass that
follows the value finds nothing, or at most a sub-pixel, to move. This was reasoned and is tested
in jsdom, not measured in a browser. A list that measures no width at mount (a hidden parent, an
inactive `forceMount` panel) is observed, and placed again with a jump whenever its width goes from
nothing to something, because the engine drops a hidden box's scroll position; no other resize
moves it. Not followed: a later resize that clips the tab, tabs added after mount, or a font loading
after the value last changed.

## Table and Dialog: the same 4px, and what it costs them

The rule tabs paid for is general — a family that puts a focusable control inside anything
scrollable owes the ring the same 4px — and two families were not paying it. `Table`'s
container is `overflow-x-auto`, which makes the block axis clip too, and a cell holds
checkboxes and row-actions kebabs. `Dialog`'s body is `overflow-y-auto`, and a field in a
dialog is the ordinary case. Measured on the playground before and after, in a 1000×520
window:

| where                                         | cut before  | room after   |
| --------------------------------------------- | ----------- | ------------ |
| the header checkbox's halo, top edge          | 2.3px of 4  | 1.8px spare  |
| the kebab in a density table's last row, foot | 2.9px of 4  | 1.1px spare  |
| a field in the dialog's scrolling body, sides | 4px, _both_ | 0px, exactly |

Both pay it the way the tab list does — padding for the ring, an equal negative margin so
nothing moves — and in the dialog's case the field was measured in the same place to the
pixel afterwards (188 to 812 either way). Two residuals, both accepted:

- **A bordered table container grows 4px above and below its table.** `containerClass` reaches
  the element that now carries `py-1`, so a border passed through it sits 4px off the header
  and the last row rather than flush. That is the look the payment buys; a caller who wants the
  border flush puts it on a wrapper of their own.
- **The dialog's field ring has no headroom.** The body pays exactly 4px and a full-width field
  asks for exactly 4px, so the halo lands on the clip edge rather than inside it. A ring drawn
  wider than `ring-2` with `ring-offset-2`, or a field given a negative horizontal margin of
  its own, would clip again. The number to re-measure if the recipe's ring ever grows.

The inline axis of the table is deliberately not paid: `TableCell` and `TableHead` carry
`px-2.5`, and density never touches the inline padding, so a control in the first or last
column has ten pixels where the ring wants four. The one gap is a cell's
`[&:has([role=checkbox])]:pr-0` — a checkbox in the **last** column would sit flush against the
right clip. No table in the catalogue has one; the fix if one arrives is `px-1 -mx-1` through
`containerClass`.

## Row actions: a right-click on a second row does not switch menus

Row actions is a port, so there is no approved mockup to show; this records a departure
from its source, found in a real browser. **The source switched in one gesture**: with a row
menu open, a right-click on another row closed it and opened the next one. Here that takes
two right-clicks, so this is a departure and not a limitation of the pattern.

- **What the user does:** opens a row's menu (by right-click or kebab), then right-clicks a
  different row that is not under the open panel.
- **What happens:** the first gesture only closes the menu. The row opens nothing, and the
  browser's native menu is not prevented by this component (inferred from `defaultPrevented`
  being false on a target outside the row; not seen). A second right-click opens the row's menu.
- **Why:** the menu is reka's modal dropdown, which sets `pointer-events: none` on the body
  while open. The second right-click's `pointerdown`, `mousedown` and `contextmenu` therefore
  target `HTML` and `MAIN`, never the row, and the row's `contextmenu` handler never runs.
  Measured with capture listeners on the playground's Row actions page: menu open on row 1,
  right-click on row 4, targets `HTML`, `HTML`, `MAIN`, and no menu open afterwards. The
  suite cannot see it: its two-menus case opens through kebab clicks, which press nothing.
- **Two possible fixes, neither tried.** (1) `:modal="false"` on the root: the row then
  receives the event and opens its menu, but reka stops holding Tab inside the open menu, so
  `keeps focus inside the open menu` in `RowActions.test.ts` goes red — measured, along with
  `closes any other open row menu when a second one opens`, which goes red with it — and an own
  Tab trap is needed. What that case proves has since been widened: it asserted only that the
  Tab keydown's default was prevented, which is the mechanism and not the containment, and it
  now also reads the modal lock itself (the body's `pointer-events: none` and the
  `aria-hidden="true"` reka puts on everything outside the panel). The pager's menu asserts the
  opposite of both, which is where to look for what a non-modal row menu would feel like.
  (2) A capture `contextmenu` listener on the document while a menu is open that
  hit-tests the pointer against the rows' rectangles and re-opens at the cursor: it keeps the
  modal, but it is new machinery that has to agree with the registry, the scroll close and
  focus return.
- Note that a right-click on a row that sits _under_ the open panel hits the panel, so a check
  of this has to use a row clear of it.
- **A second departure, recorded rather than fixed: the row suppresses the browser's own
  context menu over everything it holds.** `RowActions.vue`'s root carries
  `@contextmenu.prevent`, and `.prevent` calls `preventDefault()` on every `contextmenu` that
  reaches the root — including one that bubbled from a link, an image or a stretch of selected
  text inside the row's default slot. So a reader who right-clicks a link in a listing row gets
  this menu and never "Open link in new tab", and one who selects a tag and right-clicks it
  never gets "Copy". Measured on the playground: a `contextmenu` raised on a `<span>` inside a
  row comes back `defaultPrevented: true` and opens the row's menu, where the same event on the
  page's heading comes back `false`. This is **not** the native-menu line two bullets up, which
  is about the _second_ right-click while a menu is already open, whose target is outside the
  row and which this component therefore does not prevent; the two sit beside each other. The
  cost of fixing it is a judgement about which gestures a listing row owns — letting a
  right-click through when its target is a link or the selection is inside it would make the
  row's one gesture conditional on what is under the cursor — so it is the owner's call, not a
  defect of the port.

**Both departures are closed (stage 3c, `stage-3c-page-and-shell.html`, "Context menu").** The
second right-click takes fix (2): a capture `contextmenu` listener on the document, installed while
a row menu holds the one open slot (`claimRowMenu`), finds the registered target under the pointer
(`registerMenuTarget`, among the targets of the topmost layer, so a target inside a dialog or a
popover panel is found and one behind it is not; the browser is asked what it draws at the point,
with that layer's `pointer-events` lifted for the one call and restored in the same task, and the
boxes are read only where there is no hit test) and opens its menu at the point, closing the first;
on the open menu's own target it moves the menu.
The right press that precedes it no longer dismisses the menu when it is aimed at a registered
target, so the `contextmenu` still finds one open. The modal lock is unchanged. The browser's menu
is settled for links, images, fields and a selection the right press went down in: those keep it, in
`RowActions` (`keepsBrowserMenu`), the table's rows and `ContextMenu`; every other right-click in
the row opens the row's menu. **Icons.** `icon` on an action draws a 14px glyph (`size-3.5 shrink-0
opacity-80`) before the label, in a `flex items-center gap-2.5` group so a hint stays at the row's
end; the mockup's 10px gap. The mockup's separators between rows are not drawn: the action model
has none. A link row's `href` is dropped only when it is a script address (`javascript:`, `data:`,
`vbscript:`; core's `menuHref`); every other address stays live, as before.

**Link actions.** An action with an `href` (`RowLinkAction`, beside the unchanged `RowAction`)
is drawn as the menu row the breadcrumbs' folded rows already draw: `MenuItem` as-child over a
real anchor, with the same classes, hint, danger ink and disabled fade as a command row, so it
is no new look. An in-app path goes through the application's router (Vue: its registered
`RouterLink`; React: `onNavigate`); an absolute address, a `target` other than `_self` and a
`download` are plain anchors and the browser's, and `target="_blank"` adds `rel="noopener"`. A
disabled link row, and one whose `href` is empty, carries no `href`, because a browser follows a
disabled anchor that has one; it keeps `aria-disabled` and the arrows step over it.

**`RowActionsMenu`.** The menu half of the family, private: the kebab and the panel (in React
also the cursor root and its portalled anchor), and no row. `RowActions` composes it inside its
list row with its DOM, attributes and suites unchanged, and the data table composes it per row.
It takes `returnFocus`, where focus goes on close instead of the kebab, which a command row also
holds for a dialog its action opens.

## Pagination: page sizes

No record file; the look is the shipped pager's and nothing on screen is new. `pageSizes` replaces
the offered sizes and `rangeLabel` the range text, in both packages. On that opt-in path the size
button names the real `perPage` even when the list does not offer it, and then no row is ticked.
The default path does the same since the fix that stopped naming a size outside
`PAGE_SIZE_OPTIONS` as 25.

## Data table: row links, the footer and the row menu

No record file; nothing on screen is new. **The row link** draws the breadcrumbs link's classes
(`breadcrumbs/Breadcrumbs.vue`, `LINK`) without its muted ink, padding and width cap, so a linked
cell keeps the cell's own ink and gains the underline on hover and the recipe's outset focus ring.
**The footer** is the shipped `TableFooter`, `bg-muted/50` and a top rule, with the body's weight:
`FOOTER` in `DataTable` holds that choice in one constant (its figures are in
`docs/residuals.md`). **The row menu** is `RowActionsMenu` inside a `row-actions` span in the
trailing cell, so the density rules for a kebab in a table cell reach it unchanged. Its right-click
leaves the browser's menu on links, images, fields, editable text and selected text, as `RowActions`
now does too, and a right-click on another row while a menu is open switches to that row's menu
(the departure recorded above, closed in stage 3c). **The target row** (stage 3c, alternative A):
while a row's menu is open, however it was opened, the `tr` carries `data-menu-open` and
`data-[menu-open]:bg-muted/50`, the wash it has under the pointer, both only while the menu is
open, so a resting row's class list is unchanged. A focusable row whose menu is not empty carries
`aria-haspopup="menu"`; that is the one change to a table that already passed `rowActions`.

## The file families: what stage 3 adds without a mockup

`crop-variants.html` covers the crop dialog's variants; nothing else in the file families has a
record file. Stage 3 adds behaviour to them that draws nothing new, and the spinner, the stored
file's readout and the sized previews it was asked for wait for a mockup.

- **`FileUpload` while `uploading`.** The headline reads the uploading words and the hint stays;
  the dropzone takes the inactive classes `loading` already draws, unchanged, and carries
  `aria-busy`. The one new element is a `role="status"` paragraph after the dropzone
  (`data-slot="file-upload-status"`), `sr-only`, empty at rest: no visible change. A spinner in
  the dropzone waits for a mockup (stream F's M2).
- **`ImageCropDialog` with groups left out.** `rotatable`, `flippable` and `zoomable` false take
  their group's buttons out of the toolbar; the separators follow the groups, one between each two
  that are drawn and none at an edge, so the toolbar is a subset of the one `crop-variants.html`
  shows, with Reset always last. `output="rect"` draws nothing new: Apply keeps its wording and
  never shows the processing state. "Use as is" for a free ratio waits for a mockup (M3).
- **`FileUpload` refuses a file of a type `accept` does not name** (stage 12, the owner's
  decision O1, 2026-12-18). `accept` was the picker's hint only, so a dropped file of any type, or
  one picked under "All files", was handed on. Now every dropped or picked file is checked with
  core's `matchesAccept` before its size, and one of another type is refused on the existing
  refusal line, "“{name}” is not a file type this field takes." (`fileUploadWrongType`), with the
  dropzone `aria-invalid`, once per file and for its type even when it is too large as well. No
  new look and no opt-in prop.
- **`ImageUpload` changes with it, and is kept as built (a controller's ruling, I1,
  2026-12-18; the owner may change it).** It hands its `accept` to `FileUpload`, so a dropped file
  is now held to the same `accept` the picker already applied, which closes the recorded drop gap.
  Its default `accept` is `image/jpeg,image/png`, with `application/pdf` beside them when
  `convertPdf` is given. So with the default, a dropped or picked file of any other image type
  (WebP, GIF, SVG, AVIF, HEIC, BMP, TIFF and the rest) is refused on the dropzone's line, where a
  dropped one used to open the crop dialog; a caller names the type in `accept` to take it. A PDF
  without a converter is refused there too under the default, and the `error` / `onError` event
  with `uploadPdfUnsupported` fires only when `accept` names PDF and no converter is given. A
  consumer's `error` listener therefore hears nothing for that case under the default; the
  refusal line carries `role="alert"`. Both playground pages give their first upload an `accept`
  that names SVG, because the photo their open state drops is an SVG drawing.
- **An untyped or system-typed file matches by a common extension (a controller's ruling, I2).**
  Engines report an empty type for an extension the system does not map, and some systems report
  their own (a `.csv` as `application/vnd.ms-excel` where a spreadsheet program is installed).
  `matchesAccept` therefore falls back on a short private table (png, jpg, jpeg, gif, webp, svg,
  avif, heic, heif, pdf, csv, txt, json, xml, zip, mp3, mp4, doc, docx, xls, xlsx, ppt, pptx)
  when the type is empty or matches no type token, also through `type/*`. A file with no type
  and an extension outside the table is refused by type tokens alone; a caller lists its `.ext`.
  Tokens of none of the three `accept` forms (`*/*`, `*`, `pdf`) are ignored, as engines ignore
  them, and an `accept` of none at all takes every file (M1).
- **Without `multiple`, the first accepted file of a mixed pick or drop is taken** (M2), not
  the first file; when none is accepted, the first file is named on the refusal line.
- **A drag presence ends once (a controller's ruling, I3).** `trackDragPresence` calls `onGone`
  at most once per presence: a `dragleave` outside does nothing, and a `dragover` outside (a lost
  `dragenter`, or the drag back after the watchdog) starts a new presence as a `dragenter` does,
  so the caller's mark comes back with the drag and the next leave clears it. A caller resets it
  on unmount.

## About the files

`tokens/` holds copies of `graphite.css`, `kingfisher.css`, `noix.css` and `density.css`, so
every record renders in the real palettes offline. They are kept byte-identical to the shipped
files under `packages/tokens/src/` (`density.css` against `src/density.css`, each theme against
`src/themes/<name>.css`), and `pnpm records:check` fails when one is not: the files under
`packages/tokens/src/` are the source of truth, and a copy is updated by copying, never by
editing it here. Nothing here is imported by anything, and nothing here is linted: ESLint reads
no file type in this directory, which is why it needs no ignore entry either. Of the files
themselves only this README is formatted. The copies are listed in `.prettierignore` as a
safeguard against one being reformatted away from its source; that entry is inert today, because
the shipped files are formatted and so the copies already are, and it is `records:check` that
holds them in step. The records and their stylesheet are evidence of what was approved, kept as
they stand. A record is refreshed after its token copies change by a hard reload: the copies are
held byte-identical to the shipped files by `pnpm records:check`, and the records link them
through a version query (or none) that is not bumped when a copy changes.

"As it stands" rather than "as it was approved", for the two wave 2 records: they were
added while `.prettierignore` still named `docs/design/index.html` and `style.css` one by
one, so `pnpm format` reformatted them before anyone noticed, and one commit had already
had to restore styling that a reformat dropped. That entry is now the glob
`docs/design/*.html`, so nothing here is rewritten again — but the two files are kept as
Prettier left them rather than reconstructed, because a reformat changes whitespace and
what they render is unchanged, while a reconstruction from memory would change the
evidence.

The folder is also deliberately outside every build input: no `@source` points at `docs/`,
the playground's Tailwind does not scan it (checked by putting a probe class here and
confirming it did not compile), and the component-has-a-test check only looks under
`packages/*/src/components/`.

## `SwitchStrip` — the playground's one row of switches

Not an approved design, so no record file: a playground component
(`apps/playground/src/components/SwitchStrip.vue`) that replaces the rows of buttons pages
used to hand-roll for a prop the reader should be able to operate. It has two shapes, told apart
by `action`.

- **Picking one of n** (the default) is the package's own `SegmentedChoice`, a radiogroup with
  one tab stop and arrow keys that choose. It is not a group of `aria-pressed` buttons: a one-of-n
  choice is not a set of independent toggles, and the package already ships the control for it.
  Used by the dialog page's position switch and the repair-jobs stage filter.
- **`action`** is a row of outline buttons that each _do_ something, such as the dialog page's
  size and position openers. Nothing is chosen, so it draws no pressed or checked state.

Test ids are `<name>-<id>` in both shapes. It also takes an optional `label`,
the row's accessible name, because `name` is a test-id stem and reads badly aloud.

One contraindication is deliberate. `SegmentedChoice`'s own docblock says to use it for three or
four options and that past that the row stops being readable, while the reference pages use it
with five and seven. The usage stands, measured in a browser: at a 543px viewport the five-option
row is 336px wide and the seven-option row 479px, neither overflowing and nothing clipped, and
constraining the seven-option row's container to 343px wraps it to 89px tall, still clipping
nothing. The sentence in the component is therefore the one out of date, and it is owed a
package-scoped revision: it lives in `packages/vue`, which the slice that added the strip did not
touch.

## The keycap: no record file, and why it has its own family

This family has no record file because it was never a design that went through approval: it
was the one small element the result window's plan needed (a keyboard hint drawn as keys), added
with that plan, so there is no approved mockup to compare against. This entry says what shipped
instead, as the dropdown's does. It is its own family, not a file inside the result window's
directory, because any component that shows a shortcut wants it, and
`scripts/family-facts.mjs` counts a family by its directory. Plan:
`docs/plans/2026-12-01-wave-3-slices-l-m-n-the-shell-parts.md`.

- **The keys are a prop, with no slot.** `keys: string[]` draws one `<kbd>` per key and a `+`
  between them, never after the last. A key's text is its name, and a slot for it would invite an
  icon where a character belongs; an icon has nothing for a screen reader to announce as a key.
- **It is not `menuItemHintClass`.** That class is quiet text at the end of a row, in the row's
  highlighted ink, on an element the caller draws. It has no face, no border and no separate
  keys, so this sits beside it rather than inside it.
- **The face is `--muted` under `--foreground`**, with `--border` as its edge. Measured on the
  playground page, the ink on the face is 12.18:1 at its floor across the six theme and mode
  pairs. The face is deliberately close to the page (1.09:1 at its faintest, light), so the edge
  draws the key, and the edge is below 3:1: `--border` against `--background` (1.26 to 1.57) and
  against `--muted` (1.15 to 1.37) are both recorded, not enforced, in `contract.json`. The cue is
  the key's name, so the usage stands.
- **The separator inherits the surrounding ink** (`currentColor`) and names no role. It first
  named `--foreground`, which sat directly on `--primary` inside a default button: 1.86:1 in
  light mode. Inheriting reads 5.79:1 at its floor (noix, light) on that button across the six
  pairs. A role such as `--primary-foreground` would fix the button and break the same separator
  on a card, which is why no role is named.

## Context menu: the row menu on any element (stage 3c)

Approved in `stage-3c-page-and-shell.html`, section "Context menu", panel "On any element". The
family draws no element: its one child is the target, and the panel is the row actions' cursor
panel, with its rows, icons, flip, shift and close on scroll, and no kebab
(`RowActionsMenu`'s new `kebab` prop, `false` here). The held wash is the caller's class, as the
docblock gives it: on a card `color-mix(in oklab, var(--muted) 50%, var(--card))`, the
interactive stat tile's hover, read by the contract's `--muted-foreground` on a 50% `--muted` wash
over a card entry, whose site names the family. Deviations from the drawing:

- **The first row is focused on a pointer open too**, as row actions' panel does; the mockup draws
  nothing highlighted until the pointer moves. Changing it would change the shipped row actions.
- **No separator.** The drawing's menu has separators between groups of rows (`x-sep`); the
  action model has no separator kind, so none is drawn. Whether to add one is the owner's.
- **The keyboard opens at the target's start corner**, the right edge in a right-to-left page, so
  the panel opens along the reading direction.
- **The Vue panel names itself** with `aria-label` when there is no kebab, because the kebab was
  the trigger its `aria-labelledby` pointed at; the React cursor path keeps its anchor as the
  trigger and is named through it. Both read `label`, default `tableActions`.

## The user menu: no record file, one named exception to the square avatar

Not an approved design, so no record file: the user menu is the shell's account control, filed
as its own family in the application group. Plan:
`docs/plans/2026-12-01-wave-3-slices-l-m-n-the-shell-parts.md`.

- **It composes `menu/` and `record-avatar/` and builds nothing private.** The keyboard promise a
  menu makes (ArrowDown onto the first row, arrows that stop at the ends, Home and End, Escape
  back to the trigger) is the parts' and is tested through this family. The source it replaces
  announced a menu and did none of that, and returned focus to the trigger on every close.
- **The root is not modal.** Reka hands focus back to the trigger unless the menu was dismissed
  from outside, and in a modal menu the outside click is swallowed, so nothing else was clicked
  and the trigger gets focus back. A header menu should let the click through: the person who
  clicks another control means to use it, and keeps the focus it took. Measured with the
  default root, the case in `UserMenu.test.ts` fails and focus is on the trigger.
  What it costs: the body keeps scrolling behind the open panel, and an outside press
  acts on its target instead of being spent on the close. A pointer open lands focus on
  the panel and ArrowDown moves to the first row from there; a keyboard open lands on
  the row itself.
- **The avatar is round, by a named prop.** `RecordAvatar` argues a circle reads as a person's
  account and so draws records as rounded squares; this stands for exactly a person's account.
  `shape="round"` sits in `RecordAvatar`'s own docblock beside that argument, so one place holds
  both cases, instead of a `rounded-full` class a caller passes. Its default is `square`.
- **The leaving row is `--destructive` at rest** and takes the menu's ordinary highlighted ink
  while highlighted, as the row-actions danger row does (the destructive ink on the `--accent`
  wash is 4.495 in kingfisher light). The page's third open state puts the pointer on it.
- **Link and radio rows (stage 3, issue 70) draw nothing new.** A link row is the action row's
  `MenuItem` drawn over an anchor, with the row's own classes and its own `data-slot="menu-item"`;
  a radio row is `Dropdown`'s `radio` kind (a labelled `MenuRadioGroup` of `MenuRadioItem`s).
  `side` and `align` default to where the menu always opened (`bottom`, `end`). None of the
  three has been looked at in a browser or read with `?dev`.

## The notification list: no record file, the shell's popover and one slot more than the plan named

Not an approved design, so no record file: the notification list is the shell's bell, filed as its
own family in the application group. Plan:
`docs/plans/2026-12-01-wave-3-slices-l-m-n-the-shell-parts.md`.

- **The panel is the published popover shell**, not a container beside it: focus, Escape and the
  outside click are that shell's, and the family imports nothing from the popover engine. The
  shell leaves `aria-expanded`, `aria-controls` and `data-state` to the engine, and the trigger
  here writes none of the three.
- **The bell is a slot with a drawn default** (decision 0013), which the plan's slot list did not
  name. `BellIcon` is internal to `icon/` and not exported from the barrel.
- **`cap` has no default.** The two sources chose different caps; without one the count reads in
  full and above it the trigger reads `cap+`. Both sides of the boundary are tested.
- **Opening an unread row emits `open` then `read`; an already-read row emits `open` alone.** A
  separate button on an unread row emits `read` alone.
- **The family draws the chips and never filters `items`.** The trigger's count is the unread
  items it is given, so a consumer that filters to the unread ones still sees every unread row
  counted.
- **No grouping, and a loading line the sources lacked.** Both sources are one flat list; a day
  grouping would split a short list along an axis the reader did not choose.
- **Its copy is in the label registry** (`notifications*`, seven keys, English and German), with
  per-instance override props that never replace the registry, as `Pagination` does. The trigger's
  name is one key with a `{count}` placeholder so a language can reorder it, and the status line
  is one `role="status"` element whose text changes.
  `read-all` is not disabled by the family's partial view of the items, and a row without the
  `row` slot draws nothing and warns in development.
- **Attributes go to the trigger.** `class`, `id`, `data-*` and `aria-*` land on the bell button,
  `class` merged with its own, and the rest forward; the panel is portalled and exists only while
  open, so it is not reachable from outside. The split `FilterCheckMenu` and `IconPicker` make.
- **The pressed chip's focus ring is `--primary-foreground`**, not `--ring`. The ring is inset (the
  panel is `p-0`, so an outset ring clips) and so it is drawn on the chip's fill, which is
  `--primary`: `--ring` over it is 1.00 in five of the six theme and mode pairs and 1.77 in noix
  light. `--primary-foreground` over `--primary` is 9.34 9.63 9.65 6.23 5.79 6.05 in the usual
  order (kingfisher, graphite, noix; light then dark), and 9.34 9.63 for kingfisher's teal set and
  4.94 6.29 for its amber set, every one over the 4.5 the pair is gated at.
- **The status line's text changes while the panel is open; it is not mounted before.** The panel
  renders only while open, so what a screen reader reliably gets is a change after opening. Two
  answers with the same count announce nothing.

## The result window: no record file, the dialog surface, and a name that says what it does not do

Not an approved design, so no record file: the result window is the shell's jump-to overlay, filed
as its own family in the application group. Plan:
`docs/plans/2026-12-01-wave-3-slices-l-m-n-the-shell-parts.md`.

- **It is a result window and not a search.** It takes sections and reports what the chosen row
  opens; it does not match, rank or know what a record is. The page does the matching.
- **It is the published `DialogSurface`**, centred at the default width, named by a visually hidden
  title and with `described` off: it draws no heading and no description of its own.
- **The selection is remembered by what a row opens**, and falls to the first row of the first
  section that has rows when that target is gone. A section with no rows draws no heading and is
  skipped by the selection.
- **The match is highlighted in the label and in the secondary line**, longest term first, from text
  segments rendered as nodes: no `v-html`, so a query containing markup is drawn as typed.
- **`pending` holds Enter** and the selection is emitted once it clears; a failed answer opens
  nothing. A callback prop returning a promise was rejected as the component reaching into the
  application's transport.
- **One polite status element changes its text**: the count, a change of
  headings, the empty state, the failure. The field's expanded state is derived from the rows.
- **All fixed copy is the label registry's** (`resultWindow*`), none of it a prop. The magnifier is
  the one slot (decision 0013); there is no row slot, because highlighting both lines is the
  family's job. Amended in stage 3c: a row still has no slot, but carries data the window draws
  (a leading visual and a trailing word, below).
- **Choosing a row closes the window**: `select` and `update:open(false)` are emitted together, so
  the published `v-model:open` usage is true without a handler. Escape and an outside press
  already emitted `update:open`; a selection was the one dismissal that did not. The component is
  controlled, so a consumer that wants it to stay open does not act on the event.
- **Row and heading ids are built from position**, never from `ResultRow.id` or the section key:
  two sections may hold a row with the same id, and an id with a space names no element, which
  breaks `aria-activedescendant` (one IDREF). The selected row is compared by flat index, not by
  object, so one row object placed in two sections does not mark both.
- **The dialog and the listbox have different names.** The dialog is named for the window; the
  listbox takes the field's label, so the window's name is not announced twice.

## `comments.html` — what it shows

Approved on 2026-12-02. Seven numbered sections, each drawn live from the token files beside it
(`tokens/*.css?v=2`, the same vendored copies the other records link), with the theme and the mode
switchable along the top:

1. **The message atom in both densities**, side by side — a card (34px avatar, 13.5px text) and a
   row (26px, 12.5px) — each with the unread dot, the author, a role pill, the timestamp, a body
   with a list, and an actions row. Decision 1 under them: both ship, as a prop.
2. **The thread**, one level of answers deep, the answer carrying the smaller avatar as an
   _answer role_ rather than as the density prop. The guide line is `--border`, the indent 20px.
3. **The composer**, with its send button deliberately disabled to name the re-entry defect.
4. **3b, the level model**: the consumer's `levels` array in placeholder vocabulary, and a table
   saying what the family does with each of `label`, `reach`, `external` and `tone`.
5. **3c, the four behaviours**, each in its own box: the escalation guard with a disabled level,
   the `external` warning, the 3px level edge beside an unmarked message, and the filter built
   from the same list.
6. **Sections 4 and 5**: the three boundaries that stay with the application, and the table of
   what disappears from the two hand-rolled implementations.
7. **Sections 6 and 7**: the record says "36 readings: six pairings" over three themes and both
   modes, with two failures corrected in the drawing — and then four measurement mistakes the
   author made while taking them, each with the single plausible figure it produced. **The 36 is
   the record's own figure and does not close against its own table**, which lists eight pairing
   rows, not six; 8 × 6 theme-and-mode pairs would be 48. It closes only if the two failing
   pairings are left out of the count, which neither sentence says, and both failing rows do
   report per-theme worst readings — so they were measured. Carried here as the record states it,
   flagged because section 7's count was re-derived from its table and this one was not.

**The deviation list is below**, under its own heading — six departures, written when the family
was built. (This paragraph read "No deviation list yet" until the list arrived; it is corrected
rather than deleted, because a record of what the file claimed is the point of the file.)

## `comments.html` — provenance, and the German original filed beside it

The design was approved in German, like `wave-3-layout.html`. **Two files are filed**, following
that record's precedent: `comments.de.html`, the approved original, and `comments.html`, the
English record a reviewer compares a component against.

**Neither is byte-for-byte what was approved, and the reason is the same for both.** The approved
file names four proper nouns from the originating product and its domain, in **eleven places**,
and every one of them is on the confidentiality denylist. `pnpm scrub:check` walks the filesystem
and rejects them in a file's contents and in its name alike; the house rule says there is no
escape hatch and the script's skip list is not a place to add a file. So the original is filed
with those eleven tokens replaced by bracketed placeholders — `[Produkt]`, `[Dokument]`, `[Rolle]`,
`[Rollen]-Gates`, and `text-[produkt]-teal` / `bg-[produkt]-orange` for the two class names, which
keep their `<code>` element and their shape. **Nothing else in it moved**: not a tag, not an
attribute, not a declaration, not a sentence and not a figure. A reader who wants those eleven
words has to ask the design's author.

An earlier revision of this section filed only the English record and said a copy of the original
"cannot exist in this repository". That was wrong, and the mistake was reading the choice as
"byte-for-byte or nothing": eleven tokens is a far smaller deviation than translating every
sentence, and the approved drawing — which is what a record exists to prove — survives it intact.

### What the two comparisons prove, and what they do not

Both files were compared against the approved original, and both comparisons were proved against
controls, because one that has never failed is not known to work. **They are not the same
comparison, and the difference matters.**

`comments.de.html` — four comparisons, text included, because only eleven tokens change. Every
text node of the filed copy is reverse-substituted to the approved wording and must then equal the
original's:

| compared, in document order                       | result, and what the figure counts |
| ------------------------------------------------- | ---------------------------------- |
| every start and end tag, by name                  | identical, 842 **tag events**      |
| every start tag's attributes, name and value      | identical, 421 **attribute lists** |
| every text node, after reverse substitution       | identical, 377 **text nodes**      |
| the whole style block, after reverse substitution | identical                          |

Both of the first two figures count **comparisons**, not things in the file, and they were
labelled as though they counted tags and attributes until a review caught it. Re-derived with the
same parser the scripts use: each file holds **421 start tags** (7 of them void) and **414 end
tags**, so 842 is the number of tag events compared — a void element emits a start and an end
event — and 421 is the number of attribute lists compared, one per start tag, holding **218**
attributes between them. A number without its unit is not a fact, and these two had the wrong
unit.

Controls: a moved measurement (`5,94 bis 9,16` to `9,17`), one changed word of prose, one renamed
class and one changed CSS length. All four were reported, the first two by the text comparison and
the others by the attribute and style ones. **That is what makes "no figure moved" a measurement
here rather than a claim.**

`comments.html` — three comparisons, and **text is deliberately excluded**, because translating
the copy is the whole point of that file:

| compared, in document order                                                            | result, and what the figure counts |
| -------------------------------------------------------------------------------------- | ---------------------------------- |
| every start and end tag, by name                                                       | identical, 842 **tag events**      |
| every start tag's attributes, name and value, except the five copy-bearing names below | identical, 421 **attribute lists** |
| every CSS declaration, as selector block + property + value                            | identical, 309 **declarations**    |

**So that comparison is blind to a changed number.** It would pass a translation that quietly
moved 5.94 to 5.95, because a figure lives in a text node. The section-7 discrepancy below was
found by **reading** the document, not by measuring it, and nothing in this folder would have
caught it. Read that table as assurance about structure only; for the figures, the German file's
comparison is the one that speaks, and the English record's numbers can be checked against it
line for line.

The five attribute names held apart as copy rather than structure are `title`, `alt`,
`placeholder`, `aria-label` and `lang`. Eight attribute values differ across them: the root's
`lang`, three `title`s on the unread dot and four on the composer's toolbar buttons.

The structural comparison earned its keep on the real file all the same — the first translation
silently dropped two `<code>` elements and reordered a `<b>` and a `<code>` inside one table cell,
and the tag and attribute counts named all three.

### What changed in the English record's copy

Four kinds of change, listed so that nobody has to guess which words moved:

1. **The eleven denylisted occurrences, handled two different ways — not eleven ellipses.** Only
   **two** are elided with an ellipsis, and both are class names where the token is part of the
   identifier: `text-…-teal` and `bg-…-orange`. The other **nine** are not marked at all — they
   were rewritten into generic English ("the two applications today", "nobody's local subject",
   "a tenant's own wording", "the role gates") or absorbed into item 2's move to the invented
   world. The German file brackets all eleven, because there the name is the only thing that
   changes; here the surrounding sentence changed too, so a bracket would have marked a word that
   is no longer the same word. (This item claimed all eleven were ellipses until a review counted
   them: the file holds five ellipses, of which three are ordinary punctuation.)
2. **The sample content moved into the invented world** — the bicycle workshop of
   `apps/playground/src/fixtures/workshop.ts`. Two author names become two of its people, their
   avatar initials with them, and the two-line exchange becomes a workshop exchange. One role pill
   keeps its word (`Team`) and the other becomes `Supplier`. The German file keeps the approved
   names, because changing them there would be a second deviation for nothing.
3. **The German prose became English prose**, which is the bulk of it.
4. **One figure was re-derived rather than translated.** Section 7's heading counted _three_
   measurement mistakes where its own lead says four times and its table has four rows. The
   English heading says four, from the table; **the German file keeps the approved heading**, so
   the discrepancy is visible in the original rather than erased. This is the one place the
   translation changes a number, and it is recorded here because changing a figure in a record is
   exactly the kind of edit this folder exists to make visible.

Two smaller differences from the original are left alone in both files: the font comes from the
same CDN as its siblings, and the token links carry `?v=2`, which is the siblings' version and was
already the original's.

## `comments.html` — the six places the shipped family departs from it

Each with the reason, and each figure with what it is a reading **of**. Four are rules the record
could not have known about, one is a control's own limit, and one is a rounding.

1. **The composer's resting edge is `--muted-foreground`, not the record's `--border`.** The house
   rule for any active text field, and the figures are why: `--border` against the page reads
   **1.26 to 1.57** across the three themes and both modes, under the **3:1** an indicator needs,
   while `--muted-foreground` on the same grounds reads **4.73 to 8.32**. `RichEditor` already
   made this departure for the same reason and records it; the composer inherits both the edge and
   the note rather than re-deciding it.

2. **The disabled level option carries `opacity-50`, not the record's strike-through.**
   `SegmentedChoice` has no per-option class, and the control-state recipe's disabled treatment is
   `opacity-50` in every family with no exceptions. The reason the option is disabled moves into
   words instead, as `commentsNoEscalation` — which is better than a strike-through anyway,
   because a strike-through says "not this one" and the sentence says why.

3. **The selected external option draws the component's own `border-primary bg-accent-tint
text-primary-on-wash`, not the record's green.** Same cause: no per-option tone. The level's
   own ink is carried by the `.leaves` row below it, which the record also draws, so the
   information is not lost — only its position moves.

4. **The thread forwards its `density` to answers, so an answer at the card density has a 13.5px
   author and body where the record's markup gives it 12.5px.** The record draws both answers with
   its `row-d` class, which is the smaller avatar _and_ the smaller text, while the record's own
   lead sentence says the answer role is the smaller avatar. The sentence was taken as the
   decision and the markup as its incomplete expression; the specification and `CommentMessage`
   both settle it that way, with `answer` as an axis separate from `density`.

5. **The comment body's paragraph gap is 6px at both densities; the record draws 5px at the row
   density.** One declaration would have to become density-dependent for 1px, which the list's
   rounding preamble already covers.

6. **A focus ring removal, which no other component in the package makes.** The composer draws the
   record's single box around the editor _and_ the footer, so it takes `RichEditor`'s box over and
   the editor gives up its border, radius and ring through tailwind-merge. `portability.test.ts`
   holds every `focus*:ring-<n>` in the package to `2`; `ring-0` is a removal rather than a width,
   so that gate now names this one file as the only place a ring may be removed, and holds the
   exemption to being used. The ring is not lost — it moves to the composer's root, which the
   component's own suite asserts against the merged class list (the owner's decision, 2026-12-02).

**And one thing the record left open that stays open.** Its section 7 discrepancy is between the
two files' own headings: `comments.de.html:636` reads "Drei Messfehler, alle meine" while
`comments.html:562` reads "Four measurement mistakes, all mine", and the body discusses four, with
four rows in its table. The German heading is the approved original's and is left standing
deliberately, so the discrepancy stays visible in the artefact that carries it; item 4 above says
the same thing, and this paragraph described it as being about level tones until a review caught
the mismatch between the two accounts.

**The attachments slot (stage 3) draws no look of its own.** `attachments` on a message, and the
scoped slot or render prop a thread hands on with `{ comment, answer }`, is a row between the body
and the actions in the actions row's shape (`mt-[5px] flex flex-wrap gap-2.5`): spacing and
wrapping, no surface, no edge, no ink. It is drawn only when given. What goes in it, a
`FilePreview` for each file on the playground, brings its own look. No event row between messages
was built: that is a look the approved page does not show, and it waits for its own mockup.

## `comments.html` — the readings taken in a browser, and what each is a reading of

Taken on the playground's `/comments` page with `?dev` armed and the pane visible, a **fresh load
per theme and mode**. Figures the gates cannot reproduce are marked as such, with the reason.

**The instrument's own control was made to fail first.** The comment author was drawn in
`--input` — a role the list above records at 1.26–1.57 against the page — the playground was
rebuilt, and the walk reported `Contrast 1.28 — <span> "Rike Steinbach": #e1e4e7 on #ffffff,
below 4.5 (×12)`. So the clean runs below are measurements rather than indifference. The change
was reverted and the page re-measured clean.

### The contrast walk, all three themes and both modes

165 readings per load. **Five of the six are clean: "none below 4.5".** Kingfisher light reports
two, both of them the inherited `Badge` palette rather than anything this family draws:

| reading  | of                                                            | ground                 | verdict  |
| -------- | ------------------------------------------------------------- | ---------------------- | -------- |
| **4.35** | the role pill's ink, `neutral` tone (`<span> "Workshop"`, ×8) | `#737373` on `#f5f5f5` | below AA |
| **3.40** | the role pill's ink, `orange` tone (`<span> "Supplier"`, ×2)  | `#d4621f` on `#fdf1ea` | below AA |

Both arrive through `badge/index.ts`'s tone map, which is why `facts.generated.json` reports
`fixed: 0` for this family — nothing here writes a palette value. They are **inherited, not
repaired here**: the pairing is an open palette decision for the whole `Badge` family, and quietly
fixing it in one consumer would hide it. `badge/index.ts` already records the figure.

Two further lines the walk prints, neither a pass and neither new:

- **12 of 165 readings produced none** — every `RecordAvatar`, "no ground colour". The avatar
  draws its ground as an inline `linear-gradient` with `color-mix`, so `background-color` computes
  transparent and there is nothing for the walk to read. **Pre-existing and not this family's**:
  `record-avatar`'s own page reports the same thing, 7 of 30.
- **Not measured — the level badges' ink**, `oklch(0.496 0.265 301.924)` and
  `oklch(0.527 0.154 150.069)`, which the instrument refuses because a channel comes out at −0.026
  and −0.111: outside sRGB, so "the colour a screen would show is not the colour the value names".
  This is the gamut argument of `CLAUDE.md`'s invariant 3, confirmed by the instrument rather than
  asserted — and it is why no `pairs` entry can gate these tones.

### The level edge against the card it sits on — a non-text mark, floor 3:1

Read by rasterising each colour through a canvas, which yields the sRGB a screen actually shows;
that is the only honest reading for an out-of-gamut `oklch` value, and it is what the instrument
refuses to guess at. Each mode with **its own ink**: the light rungs in light mode, the
`dark:text-*-300` rungs in dark.

| at               | card      | purple (narrowest) | blue (between) | green (widest) |
| ---------------- | --------- | ------------------ | -------------- | -------------- |
| kingfisher light | `#ffffff` | 7.07               | 6.83           | 4.95           |
| graphite light   | `#ffffff` | 7.07               | 6.83           | 4.95           |
| noix light       | `#ffffff` | 7.07               | 6.83           | 4.95           |
| kingfisher dark  | `#0a0a0a` | 11.12              | 10.92          | 14.13          |
| graphite dark    | `#141618` | 10.19              | 10.00          | 12.95          |
| noix dark        | `#0b1316` | 10.54              | 10.35          | 13.40          |

**Worst reading 4.95, against a floor of 3:1.** The light figures repeat across the three themes
because the edge's ink is Tailwind's fixed palette and `--card` is `#ffffff` in all three light
modes — the same pairing three times, not three findings.

**These are not the record's 5.94–9.16, and they are not meant to be.** That range is the edge
measured against the four grounds _proposed for a wash_ and rejected; this one is the edge against
the card it actually sits on. Two different pairings, both stated with their ground, which is the
whole point of saying what a figure is a reading of.

### The unread dot against the card — also a non-text mark, floor 3:1

| at               | dot ink   | card      | ratio |
| ---------------- | --------- | --------- | ----- |
| kingfisher light | `#0d4f4f` | `#ffffff` | 9.34  |
| kingfisher dark  | `#5eead4` | `#0a0a0a` | 13.38 |
| graphite light   | `#37474f` | `#ffffff` | 9.65  |
| graphite dark    | `#90a4ae` | `#141618` | 7.00  |
| noix light       | `#00707f` | `#ffffff` | 5.79  |
| noix dark        | `#00bcd8` | `#0b1316` | 8.21  |

**Worst reading 5.79.** This is the measurement that settled `--primary` over `--brand-alt`: the
two dark modes where `--brand-alt` read 2.82 (noix) and 2.94 (graphite) now read **8.21** and
**7.00**.

### Focus, by tabbing

A programmatic `.focus()` does not set `:focus-visible`, so focus was moved with the Tab key from
inside the editor. Both stops report `:focus-visible` true and the recipe's shadow —
`rgb(255,255,255) 0 0 0 2px` then `rgb(55,71,79) 0 0 0 4px`, the 2px `--background` gap and the
2px `--ring`:

- the level switch's first option (`comment-level-internal`), and
- the send button (`comment-send`, which still carries `Button`'s own `data-slot="button"`).

**And the ring the single box depends on is not clipped.** With focus inside, the composer's root
draws `focus-within` as `rgb(255,255,255) 0 0 0 2px, rgb(55,71,79) 0 0 0 4px` while the
`rich-editor` inside it computes `box-shadow: none` — the strip worked. The root's own
`overflow: hidden` does not clip its own shadow, and no ancestor clips either: walking every
ancestor for `overflow: hidden|clip` returned an empty list.

## `framework-switch.html` — what it shows

Approved on 2026-12-06, for the two playgrounds served from one address.

1. **The top bar's framework switch.** A two-segment group beside the wordmark is both the
   marker and the switch: the current framework is the selected segment, and the other one
   opens the same path in the other playground. Where the page has no React counterpart yet,
   the React segment is shown disabled with "Not ported yet" beside it; it does not jump to
   another page.
2. **The page at the root address.** Two choices, Vue and React, each with its standing read
   from the catalogue and a link into its playground. The page that used to be at the root
   stays as the first page inside each playground, and the wordmark leads there.

The record is static: it has no review bar and draws one theme in light mode. It fixes the
shape and the wording, and the shipped parts take their colours from the roles like the rest
of the shell.

**Deviations of the shipped parts** (`FrameworkSwitch.vue` and `FrameworkSwitch.tsx` in the two
playgrounds, and `LandingPage.vue`, which `apps/playground/landing.html` loads):

- **The group has a border and no fill.** It draws `border border-muted-foreground`, where the
  record fills it with `--muted`.
- **The selected segment is the accent tint with a primary edge.** `border-primary
bg-accent-tint text-primary-on-wash`, the classes of the segmented-choice family restated, in
  place of the record's page-coloured chip with a hairline. The ink is the pairing
  `SegmentedChoice` draws, `--primary-on-wash` on `--accent-tint`, which the gate does not measure
  (CLAUDE.md, invariant 3, the second limit): 8.28 / 8.21 / 6.04 / 5.18 / 7.08 by hand in the five
  theme and mode pairs with a flat value, kingfisher dark unmeasured. `aria-current="true"` on a
  span is announced inconsistently, so the text and the tint carry the state, not the attribute.
- **"Not ported yet" is visually hidden below the `sm` breakpoint.** It is `sr-only` there and
  in reading order at every width, and it is the disabled segment's description
  (`aria-describedby`). The segment is a disabled link (`role="link"` with `aria-disabled`, no
  `href`, not focusable). The hint never wraps (`whitespace-nowrap`). The record draws it at every
  width.
- **The disabled segment is `opacity-50`**, exactly as drawn, with `cursor-not-allowed`, which
  the record does not show.
- **The root page's file is `landing.html`**, a second entry of the Vue playground, and its
  choices are `Card` family components, so their radius, ring and padding are that family's and
  not the record's outline and `16px 20px`. Its action is `buttonVariants`, not a hand-drawn
  link.
- **Segment padding is `px-2.5` (10px)**, the family's, where the record draws 12px.
- **The root page's heading is foreground-coloured with no mark beside it**, and the page has no
  muted panel behind the cards. The mark is in the header instead.
- **Spacing and type are on Tailwind's scale, in rem**, not in the record's pixels. Two sizes
  stay arbitrary: the segment label is `text-[11.5px]` (the record has 12px) and the wordmark
  on the root page is `text-[15px]`, as in the shell's top bar.

## `row-selection.html` — what it shows

Approved on 2026-12-06, for issue 3: a leading box column in `DataTable`, drawn only when the
caller binds the chosen keys.

1. **Some rows picked, and one row that may not be picked.** The header box is indeterminate,
   the picked rows keep the row's hover wash, and the refused row draws a disabled box.
2. **Every row that may be picked is picked.** The header box is checked although a refused row
   on the page is not.
3. **No row on the page may be picked.** The header box is disabled and empty: all of nothing
   is not "all".
4. **Beside the caret column.** The box comes first, then the caret.

The record is static and draws one theme in light mode. It fixes the shape and the states; the
shipped column takes its colours from the roles and its box from the `Checkbox` family.

**Deviations of the shipped column** (`DataTable.vue`, `selection.ts`, `pinned.ts`):

- **The box is `Checkbox`'s own.** `h-5 w-5 rounded-md` with a `border-muted-foreground` edge, the
  family's tick and dash, and the family's focus ring (outset, with the gap), where the record
  hand-draws a 20px box with a 6px radius and a 14px mark. The refused row's box is the family's
  disabled form, `opacity-50`, as drawn.
- **A picked row's wash is `bg-muted/50`, written on the row.** `TableRow` washes a
  `data-state="selected"` row with full `--muted`; the data table narrows that to half, because
  `--muted-foreground` on full `--muted` reads 4.34 in kingfisher light. On the half wash over a
  card it reads 4.53 / 6.36 / 5.37 / 6.70 / 5.33 / 7.07 (kingfisher light, kingfisher dark,
  graphite light, graphite dark, noix light, noix dark), measured with
  `packages/tokens/src/contrast.ts`. A flush table's pinned cell takes the same mix through
  `PINNED_CELL_SELECTED_WASH`, so it does not stay card-coloured beside a picked row. No `pairs`
  entry measures this ground (see `docs/residuals.md`).
- **The column's width is the box's.** Its cells are `w-px` with the table's own cell padding, so
  the column shrinks to the box, and the box cells have start padding only (the table cell's
  checkbox rule is `pr-0`), so the gutter is on the start side, where the record fixes a 40px
  column and 10px cell padding. Spacing and type are on Tailwind's scale, in rem, not in the
  record's pixels.
- **The ring has room.** The boxes' outset focus ring fits inside the table's clipping container:
  measured on 2026-12-06 at 16px inline and 11px at the top, against the 4px it needs, at
  normal density.
- **The column is drawn only when the caller binds `selectedKeys`**, `[]` included, and the
  record's fourth state is the box before the caret column. The record shows no group header and
  no unbound table; neither has a box.
- **Measured in the browser on 2026-12-06**, on the playground's demo in all three themes and both
  modes: the instrument took 1187 readings over the resting page and three declared states, and
  none is below 4.5 except the column menu's `off` tag in kingfisher light, which is parked
  (CLAUDE.md, invariant 3, pairing 2).

## `toast-progress.html` — what it shows

Approved on 2026-12-07: the owner saw a sketch with both bar positions and answered "build both".
The bar at the lower edge is the default, the bar under the message is the second position, and
"no bar" is the third mode. The host chooses once. The record shows the same seven toasts in each
mode, a live countdown that stops under the pointer, and `ConfirmDialog` while it is busy.

1. **Bar at the lower edge.** 3px, full width, inside the toast's radius, on a `--muted` track.
   The toast keeps its height, so switching the bar off changes nothing about the stack. A task's
   percentage is in the message line.
2. **Bar under the message.** A 4px rounded line on its own row, the percentage at its end. The
   toast grows by that row.
3. **No bar.** Nothing is drawn for the clock or the progress. The spinner badge and a task's
   percentage in the message line stay.
4. **The seven toasts**: a success mid-countdown; the same paused; a task indeterminate; a task at
   62%; a task turned success; an error, which by default has no bar and no clock; and an error
   given its own duration, whose countdown bar takes the error's tone.
5. **The countdown, running.** Six seconds, linear. The pointer or focus on the toast stops it
   and it carries on from where it was.
6. **The dialog's line.** The frame, title and footer are the shipped dialog's own. Only while
   `busy`: a 4px `--primary` bar on a `--muted` track with "12 of 38" in muted small text under
   it, the buttons disabled. Without a figure the bar is indeterminate.

**Three things in the record were changed after the owner's approval**, in one correction, and
the approval did not see them: the dialog's frame was redrawn as the shipped dialog's (it had been
an approximation with another radius, padding, width, edge and title colour), the "no bar" task at
62% gained the percentage its own text said it kept, and the seventh toast, an error given its
own duration, was added. The owner confirmed that correction on 2026-12-07. The approved progress
line in the dialog, its bar and its count, is unchanged. The seventh toast draws the countdown tone below, which the owner confirmed afterwards.

**The busy confirm button, by the owner's decision of 2026-12-26.** Item 6 draws the buttons
disabled while `busy`. Since that decision the confirm button draws busy as `Button`'s `loading`
does: a spinner before its label, at full strength rather than faded, with `aria-busy` and
`aria-disabled`, and still focusable, so the focus of the reader who pressed it stays there and
can return there after a refusal (issues 246 and 247). Its label at the default size gains about
20px. Cancel stays disabled unless `cancelWhileBusy` keeps it live. A dialog given a `progress`
therefore shows two busy cues: the spinner says the action the reader pressed is running, and the
line in the body says how far it is. Neither is a new pairing: the spinner is the button's own ink
on its own fill, and the line is the one recorded above.

Under `prefers-reduced-motion` the countdown bar is not drawn, so the record's countdown bars
disappear for a reader who has it set. An indeterminate bar stands still and a measured bar is
drawn.

**Tone of the countdown bar.** A countdown bar takes its toast's tone: `--success` on a success and
`--destructive` on an error that was given a duration. The red countdown was not in the sketch the
owner approved: it was added to the record afterwards as a ruling of the plan's controller (the
plan named `--success` for every countdown), and the owner confirmed it on 2026-12-07. The two
figures for `--destructive` are the last two rows of the table below, and both are enforced
`indicators` in `contract.json`.

**Roles.** Everything sits on `--popover`. The countdown bar is `--success`, or
`--destructive` on an error given a duration. A task's bar and its
4px left edge are `--primary`. The task badge is a 10% wash of `--primary` with `--primary-on-wash`
ink and a spinner glyph. The track is `--muted`. The record names no ramp rung.

**Figures** (kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix
dark), read with `pnpm theme:check`'s own readings:

| pairing                                          | KF light | KF dark | GR light | GR dark | NX light | NX dark |
| ------------------------------------------------ | -------- | ------- | -------- | ------- | -------- | ------- |
| `--primary-on-wash` on a 10% wash of `--primary` | 7.89     | 9.80    | 8.21     | 5.50    | 5.03     | 6.36    |
| `--success` against `--popover`                  | 5.48     | 9.32    | 5.48     | 8.71    | 5.48     | 8.93    |
| `--primary` against `--popover`                  | 9.34     | 12.11   | 9.65     | 6.46    | 5.79     | 7.51    |
| `--success` against `--muted`                    | 5.03     | 7.86    | 5.02     | 7.52    | 5.03     | 7.70    |
| `--primary` against `--muted`                    | 8.56     | 10.22   | 8.84     | 5.58    | 5.32     | 6.47    |
| `--muted` track against `--popover` (recorded)   | 1.09     | 1.18    | 1.09     | 1.16    | 1.09     | 1.16    |
| `--destructive` against `--popover`              | 4.90     | 6.24    | 6.57     | 5.83    | 5.69     | 6.86    |
| `--destructive` against `--muted`                | 4.50     | 5.26    | 6.02     | 5.04    | 5.22     | 5.91    |

The first is a pair held at 4.5, the next four and the last two are indicators held at 3, and the
track is recorded rather than enforced: it is decoration beside a bar that carries the reading. The
two `--destructive` rows were added with the countdown's tone, after the record; the worst of them,
kingfisher light against the track, reads 4.495 before rounding. An indicator's `against` is a
bare role, so a bar on a track that itself lies on `--popover` is two entries, one per ground; the
track is opaque in every theme, so nothing is lost by it.

**Departures of the shipped components** (`ToastHost.vue` and `ToastHost.tsx`, `ConfirmDialog.vue`
and `ConfirmDialog.tsx`; the two packages draw the same classes, so each item holds for both).
Each was found by reading the record's markup beside the components.

1. **The bars are named the other way round from the record.** The record names a toast's bar with
   `aria-label`, carrying the title's text, and the dialog's bar with `aria-labelledby`, pointing at
   the title. The toast draws its own title, so it gives it an id and points the bar at it
   (`ToastHost.vue:505` and `:569`), which is what the design note asks and which follows a title
   that changes. The dialog cannot: its title is drawn by the dialog family's engine, which makes
   up the id and does not hand it to a family that composes it, so `ConfirmDialog` names its bar
   with `aria-label` set to its `title` prop (`ConfirmDialog.vue:184`, `ConfirmDialog.tsx:238`).
   The name is the same text; it would part from the title only if the title were drawn some other
   way, and `ConfirmDialog` has no other way to draw one.

2. **The dialog's bar counts in percent, not in jobs.** The record's sample is
   `aria-valuenow="12" aria-valuemax="38"`. The shipped `progress` is a fraction, like a task
   toast's, so the bar is 0 to 100 with the whole percentage as `aria-valuenow` (32 for 12 of 38),
   and the count reaches assistive technology as `aria-valuetext` when the caller passes a
   `progressLabel` (`ConfirmDialog.vue:185-188`). A count would need a second prop for the total.
   Without a label a screen reader reads the percentage.

3. **The dialog is not marked `aria-busy`.** The record's two dialogs carry `aria-busy="true"`;
   nothing in the dialog or confirm-dialog families of either package writes it. The disabled
   buttons and the progressbar carry the state. Writing it is an attribute on the dialog family's
   root, which no change has decided. The line sits after the description, subject, warning and
   refusal, as the record places it after the description (the record draws none of the other
   three).

4. **An indeterminate bar is the data table's sweep.** The record moves a 35% fill from
   `translateX(-100%)` to `290%` in 1.4s. The shipped fill is `w-1/3` with
   `animate-table-progress`, `translateX(-100%)` to `300%` in 1.1s, ease-in-out, the reload bar's
   own motion, so the system has one indeterminate motion. The React package's `styles.css` now
   declares it as well, beside the countdown, because it had neither. Under reduced motion the
   record's fill stands at 32 to 67% of the track and the shipped one at 33 to 67%
   (`motion-reduce:translate-x-full` on a third). The fill is placed with `left-0` and moved with a
   positive translation, so it sweeps left to right in a right-to-left page too; no right-to-left
   page was looked at.

5. **The spinner is `LoaderCircleIcon`, a different arc.** The record draws `M12 3a9 9 0 1 0 9 9`;
   the shipped badge draws a new member of the icon family in both packages, path
   `M21 12a9 9 0 1 1-6.219-8.56`, at `size-3` with a stroke of 3, turning and still under reduced
   motion as in the record. It is an icon-family glyph so that `taskIcon` (the `task-icon` slot in
   Vue) replaces it the way the other badges' glyphs are replaced.

6. **A task turned success takes its second line from an option.** The record's fifth toast reads
   "Wheels trued" over "8 of 8 done". The handle draws that as
   `success('Wheels trued', null, { message: '8 of 8 done' })`; without the option a settled
   success shows its title alone, and the running task's line is not carried over. The owner
   asked for the option on 2026-12-07, after the first shipped handle had none.

7. **The countdown is derived from the clock, not paused with `animation-play-state`.** The
   record's live toast stops its animation with the play state under `:hover` and
   `:focus-within`. The shipped fill runs one animation of the clock's full length with a negative
   `animation-delay` of the time already run, and while the clock is held it has no animation and
   an explicit width of remainder over length; each start, hold, resume and mode switch mounts a
   new fill element. The reason is a hidden document, which produces no frames, so a play-state
   change made while hidden need never reach the animation and the bar would drain under a held
   clock. That was found by reading in review and closed by construction; it was not reproduced in
   a browser. What a reader sees is the record's: the bar stops and goes on from where it was. A
   held toast carries `data-paused`, which draws nothing, as the record's paused figure differs
   from the running one only in its caption.

8. **The toast's own frame is the family's, unchanged.** The record draws a 330px toast with a
   shadow mixed from `--foreground` and an outline focus mark on the close control; the shipped
   toast keeps `w-[20.6rem]` (329.6px at a 16px root), `shadow-2xl` and the recipe's ring. The
   record says the shipped toast takes its classes from the family; this slice added `relative
overflow-hidden` to it, for the edge bar, and nothing else to the frame.

**Read in a browser on 2026-12-07**, with the pane visible, a fresh load per combination, `?dev`
armed and the declared open states driven, in kingfisher, graphite and noix, light and dark, in
the Vue playground and the React reference alike (24 loads, the same result in each application):

- `/toast`: "Measured — 237 readings over the resting page and 5 declared states, none below 4.5"
  in all six combinations. The five states are a success with a link, an error with the fallback
  wording, a full stack of both kinds, a task with measured progress and a task of unknown length.
- `/confirm-dialog`: "Measured — 99 readings over the resting page and 2 declared states, none
  below 4.5" in all six, with "Exempt — 2 of 99 readings were of a faded element": the Cancel and
  Archive buttons of the busy dialog at 12 of 38, disabled while busy.

Not read: a toast with a running countdown (no state declares one, because a running finite
animation holds the walk); the countdown in a hidden tab, which the pane cannot produce and only
unit tests cover; the focus rings. The instrument was not made to fail first in this walk, so the
clean runs rest on the earlier proofs of it rather than on one of their own.

## `stage-2a-feedback.html`, `stage-2b-values.html`, `stage-2c-status.html` — what they show

Three pages of mockups for fifteen families that did not exist when they were drawn (tooltip,
relative time, callout, empty state and the page states, disclosure; chip, the copy parts,
description list, change diff, radio group and choice cards; breadcrumbs, stepper, sparkline,
stat tile, timer chip) and for the badge's semantic tones. Each is drawn on the role tokens under
the review bar, so theme, mode and page density change it as they would the component.

**The approval.** The owner approved all three pages on 2026-12-09 "with the recommendations".
Where a page draws two alternatives marked A and B, the recommended one is the decision, and each
section's "Decisions for the owner" list is settled as the page proposes. Two proposals were left
out of the stage on purpose and are not approved work: moving the notification list's filter
chips onto the chip, and giving the data table the empty state as its empty slot. The second has
since been built on request (the data table's `empty` slot, below), with no new look of the
table's own: the slot's content is the caller's, and the empty row keeps its cell and its status
region.

**What the figures are.** Every contrast figure on the pages is a declared-value reading from the
package's colour maths, not a reading of painted pixels, and the pages were looked at in light
mode at desktop width, with one page also in one dark theme. Phone width was not looked at.

**What is not recorded yet.** Nothing here is built. Each family adds its own section to this
file when it ships, with the places it departs from its mockup.

## Badge semantic tones (`stage-2b-values.html`, "Badge — semantic tones")

Shipped as the mockup draws it, in both packages, with the recommendations: five tones on the
state roles, `neutral` as `--foreground` on `--muted` (alternative B), a 10% wash of the role in
light and in dark alike, a leading 6px dot, and a consumer's `{ wash, ink }` pair of custom
property names. Their class map, `stateToneClasses`, the dot's, `stateToneDotClasses`, and the
edge's, `stateToneEdgeClasses` (the mockup's `--tb`: `border-border` for `neutral` and 40% of the
role for the other four), are public so the chip, the callout and the stat tile draw the same
tones. The badge itself draws no edge, and no contract entry holds the edge to a figure: it is
decoration beside an ink that carries the state.

**Where it departs from the mockup.**

- **The hue prop is `hue`, and `tone` still takes the hue names.** The shipped `Badge` already had
  a prop called `tone`, holding the eight hue names, so the mockup's "two props" could not leave
  `tone` as it was. `tone` now names a state; `hue` takes the eight hue names (default `neutral`),
  and `tone` still accepts the seven hue names other than `neutral`, drawn as before, so no
  shipped `tone="teal"` changes. One shipped spelling changes meaning: an explicit
  `tone="neutral"` is now the semantic neutral (`--foreground` ink), not the hue tone's
  `--muted-foreground`. A badge given neither prop is byte for byte what it was, and the
  library's own badges were moved to `hue`.
- **The dot's neutral colour** is `--muted-foreground`, as the mockup's `--td`. A consumer tone's
  dot is its `wash` property at full strength. The mockup record's dot contrast figures are not
  re-derived here, and no contract entry holds the dot.
- **A malformed consumer pair is ignored, not thrown on.** A pair is valid only when `wash` and
  `ink` are both strings of the form `--name`; otherwise the badge draws as with no `tone` (from
  `hue`, with no dot), because a throw while rendering unmounts a React root. `tone` of `null` or
  `undefined`, and a string that names no tone (`toString` included: only a map's own names
  count), fall back the same way.
- **A consumer tone** reaches the badge as two inline custom properties (`--brix-tone-wash`,
  `--brix-tone-ink`) feeding fixed classes `bg-(color:--brix-tone-wash)/10` and
  `text-(color:--brix-tone-ink)`, since Tailwind cannot compile a class built from a prop.
- **`data-tone`** carries the state name, `custom` for a consumer's pair, or the hue name.

**Not measured:** a semantic badge on a `--muted` row (the data table's hovered row, a selected
row) or on a sidebar; see `docs/residuals.md`. The playground's `?dev` instrument has not been run
on the two new sections.

## Tooltip (`stage-2a-feedback.html`, "Tooltip")

Shipped as the mockup draws it, in both packages, with alternative A: the inverted look
(`--background` ink on a `--foreground` ground, a 6px radius, 12px type at weight 500, padding
5px by 9px), a pointer, the preferred side `top`, a 6px gap, a wrap at 240px. The pairing is a
`pairs` entry in the contract, so every theme and mode keeps it at 4.5:1. The delays are as the
mockup states them: 500 ms on hover (the `delay` prop), none on keyboard focus, and none within
300 ms of the last tooltip closing (fixed). The tooltip describes its trigger by default and names
it with `as="label"`.

**Where it departs from the mockup.**

- **The layer is 60, above the toast.** The mockup proposed a step between the panels and the
  toast. A toast holds controls that want a tooltip, and a tooltip under its own toast would be
  the failure the rung exists to prevent, so ADR 0018 puts it at the top of the scale instead.
- **The pointer is a 12 by 6 triangle**, the engine's arrow drawn on the tooltip's own fill, not
  the mockup's 8px rotated square. It reaches the same 6px gap and the same edge.
- **The skip window is the family's, not the library's.** Each tooltip wraps its own provider, so
  that a consumer never has to place one, and the window is kept in a module-level store that
  every instance reads (`skipWindow.ts` in each package). A hover open inside it only skips the
  wait and carries the opening fade like any other; only an open by keyboard focus is instant
  and unfaded. The fade is the opening one only and is off under reduced motion.
- **`as="label"` writes a hidden copy of the content** beside the trigger, which
  `aria-labelledby` names, so the control has its name before anyone points at it. The open
  tooltip is then not also its description: the Vue trigger is given no `aria-describedby`, and
  the React shell removes the one the library writes after each commit.
- **A pressed trigger closes the tooltip**, and a press that takes focus with the pointer does not
  open it (both are the library's rules, kept).
- **What `aria-describedby` names holds the text once.** The Vue tooltip also holds the engine's
  visually hidden copy, so its id is on the span that holds the content and not on the tooltip;
  the React shell wires only its own tooltip, found through a ref and never in the document, so
  two tooltips open at once each describe their own trigger. The React shell writes no `id` on
  the trigger; it finds the trigger through its ref, which a trigger component has to pass on.
- **A controlled `open` is the truth in both packages.** In Vue, `open` given with no
  `update:open` listener holds the tooltip as the caller says, as a React `open` does; the
  playground's four pinned tooltips pass `open` only while pinned. A tooltip that mounts open and
  disabled is closed and reports it, in both.
- **The Vue content takes the engine's own element** and not one drawn through `EngineChild`: the
  engine's grace area (the pointer travelling from the trigger to the tooltip) reads that element
  and found none when it was drawn as a child. A consumer's listener on the tooltip is therefore
  the engine's route, and the trigger, the one element a consumer's listeners reach, is the one
  `EngineChild` composes (`handlerOrder.test.ts`).
- **No shipped family gains a tooltip here**, as the mockup's decision 5 proposed.

**Added in stage 3, with no new look.**

- **`onlyWhenTruncated`** lets a tooltip exist only while its trigger's text is cut. The shell
  measures the trigger element itself (its own `scrollWidth` and `scrollHeight` against its client
  box) after mount, after every render, from one `ResizeObserver` on that element, when the
  pointer enters or focus arrives, as it is about to open and once the fonts load. While the
  text fits, the tooltip says nothing: it does not open, writes no `aria-describedby`, draws no
  hidden copy with `as="label"`, and gives no tab stop. While it is cut, a trigger that does not
  take focus on its own gets `tabindex="0"`, and the page gives it the recipe's ring with its gap.
  The measurement is the shell's: `DescriptionList` and `Breadcrumbs` keep their own, unchanged.
- **A disabled control**: both docblocks say that a natively `disabled` control cannot open a
  tooltip (no focus, no pointer events), and give two patterns: the reason as text beside the
  control, or `aria-disabled="true"` with the press refused in its own handler and the recipe's
  `opacity-50` from the page. The playground shows the second. A focusable wrapper around a
  disabled control is never the answer.
- **No portal container.** A tooltip is still portalled to the body only; a per-instance target
  waits for the package-wide one.

**Not measured:** the contrast of the tooltip over a page was read from the gate, not from the
playground's `?dev` instrument; see `docs/residuals.md`.

## Relative time (`stage-2a-feedback.html`, "RelativeTime")

Shipped as the mockup draws it, in both packages, with alternative A: a plain `<time>` with no
mark and no colour of its own, so its ink is the surrounding text's, a 3px radius for the focus
ring, and the exact time in a tooltip that is the element's description (decision 2: the visible
text is the content, the exact time comes after it). No threshold by default (decision 3): the text
stays relative for ever until the caller gives `absoluteAfter`. The wording is the runtime's
(decision 4): the label catalogue gains nothing. The wording, the clock and the formats are
framework-free helpers in core (`formatRelativeTime`, `relativeTimeCadenceMs`,
`relativeTimeRefreshMs`, `subscribeRelativeTimeClock`); both components draw from them and share one
timer.

**Where it departs from the mockup.**

- **Under a day the units are elapsed time; from a day on they are calendar days** (decided in the
  fix wave after the final review). The mockup prints calendar words, so a calendar word has to be
  true: from a full day of elapsed time on, the count is the difference of calendar dates in
  `timeZone` (the runtime's when unset) and is worded with `numeric: 'auto'`, so "yesterday" is the
  day before today there and 26 hours back across two midnights reads "2 days ago" ("vorgestern"
  in `de`). Months (of 30 days) and years (of 365) are always numbers, `numeric: 'always'`: "1 mo.
  ago", "1 yr. ago", never "last mo." or "last yr.", because a count of elapsed months is not a
  calendar month (720 days back is two calendar years and read "last yr." before). The mockup's
  "yesterday" row is 17 hours back, which still reads "17 hr. ago": under a day the hours stay, so
  a calendar word never stands for less than a day. The first version counted days of elapsed
  time and said "yesterday" for a moment two calendar days back about half the time. The refresh
  is cut to the next midnight in `timeZone` once days are counted, so the count changes then and
  not at the next hourly tick. The owner item is in `docs/residuals.md`.
- **The words are `Intl`'s short style**: "5 min. ago", "3 hr. ago", "1 mo. ago", not the mockup's
  "5 min ago" and "3 h ago".
- **The exact time is `Intl`'s long date with a short time** ("December 9, 2026 at 6:41 AM" in
  `en`), not the mockup's "9 December 2026, 06:41". A caller who wants another shape gives
  `exactFormat`.
- **`focusable` is on by default everywhere.** The mockup said "on outside a table", but a
  component cannot know it sits in a table; the caller says so with `focusable={false}`, and the
  playground's table does.
- **The description exists only while the tooltip is open**, which is the tooltip's own rule: a
  reader who never focuses or hovers is not given it.
- **`datetime` carries the ISO instant, and the exact local time is in the tooltip.** The mockup
  said the exact time is the element's `datetime`; that attribute is machine-readable by
  definition, so it holds the ISO string and the reader's exact time stays in the tooltip.
- **A value that is not a time** prints the string it was given with no `datetime`, no tab stop
  and no tooltip; the mockup draws no such case.

**Not measured:** the `?dev` instrument was not run on the two pages. The page declares no open
state, because the family has no `open` prop to hold its tooltip with; the tooltip's own page
measures the open look. See `docs/residuals.md`.

## Callout (`stage-2a-feedback.html`, "Callout")

Shipped as the mockup draws it, in both packages, with body ink A (every word in the tone's one
on-wash ink, the title set apart by weight) and banner A (washed, never solid, so `danger` has a
banner). The colour is the badge's: the root takes `stateToneClasses[tone]` and
`stateToneEdgeClasses[tone]` and restates nothing, so the nine pairings it draws are the existing
`pairs` entries (each tone's on-wash ink on its wash over the page and over a card, and neutral's
`--foreground` on `--muted`). Each tone has its own glyph (`InfoIcon`, `CircleCheckIcon`,
`TriangleAlertIcon`, `CircleAlertIcon`, `FileTextIcon`), so the tone is never colour alone.

**Where it departs from the mockup.**

- **The default tone is `info`.** The mockup names none; a callout with no `tone` is the plainest
  of the five that is not the absence of a state.
- **Flex, not the mockup's grid.** The boxes are the same (glyph, content, dismiss); a flex row
  needs no column bookkeeping when the glyph is hidden.
- **The glyphs are the icon door's shapes**, radius-10 circles on the 24 grid, where the mockup
  draws radius 9.
- **The dismiss hover is a 10% tint of the ink** (`hover:bg-current/10`), not a deeper wash: the
  mockup's "Not shown" proposal, so the control reads on every tone without a second colour.
- **The banner wraps its action under the text at narrow widths by `flex-wrap`**, not by a
  breakpoint.
- **A banner's own margins are cleared with the same variant.** The body's `not-first:mt-0.5` is
  replaced by `not-first:mt-0` in a banner (a bare `mt-0` would lose to the variant's higher
  specificity and leave half a pixel between the text and the link).
- **`cursor-pointer` on the dismiss control** is taken from the mockup's `.x`; the brief's class list
  did not name it. The control has no `disabled` look: it cannot be disabled.
- **The dismiss control is drawn from a prop, where the empty state's buttons are drawn from a
  listener.** `dismissible` is the mockup's and the plan's shape: a dismissible notice is a look
  the caller asks for, so the control is there (and does nothing) even when nobody listens. The
  empty state's reset and retry are actions, drawn only when something will act on them. A next
  family copies the first rule for a control that is part of the look and the second for one
  that only does something.
- **The family has no role** (decision 5) and **holds no dismissed state** (decision 6): a notice
  that appears later is announced only as far as the caller's own live region (or a `role` it
  gives the callout) allows, and `dismiss` only reports the press and leaves the focus to the
  caller.

**Not measured:** the `?dev` instrument was not run on the two pages; see `docs/residuals.md`.

## Empty state (`stage-2a-feedback.html`, "EmptyState and the page states")

Shipped in both packages as `empty-state`: `EmptyState`, `Skeleton` and `SkeletonGroup`. The
approved shape is alternative A, the glyph in a tile, and decision 1, one component with a
`variant` prop (`empty`, `no-results`, `error`, `no-access`, `not-found`) that picks the glyph, the
words and the tile's tone; decision 2, loading is a skeleton and nothing spins. Two sizes, `block`
(a card or a table body) and `page` (a whole page area, `py-[72px]`, a 56px tile, a 20px title,
solid built-in buttons). The title is a real heading: `h3` at `block`, `h1` at `page`, `titleAs`
names another level and the classes do not follow it (decision 5). The error's tile takes
`stateToneClasses.danger`; every other tile is `--muted-foreground` on `--muted`. The words are the
label contract's, thirteen new keys (`emptyState*` and `skeletonLoading`) in both catalogues. The
icon door gains `InboxIcon` and `LockIcon`; `SearchIcon`, `CircleAlertIcon` and `RotateCcwIcon`
were there.

**Where it departs from the mockup.**

- **The variant's default words are generic** ("Nothing here yet") where the mockup writes the
  page's own ("No jobs yet"); a page supplies its own through `title` and `description`, and an
  override that holds nothing (an empty string, whitespace, a slot of comments) falls back to the
  variant's words, in both packages.
- **The built-in action is drawn only with a handler.** "Reset filters" needs `reset` listened for
  and "Try again" needs `retry` (a `.once` listener counts); the mockup draws them always. Vue reads the listener from the
  component's own vnode props, so a listener that arrives or goes after the first render shows at
  the next render and not before: Vue leaves a declared emit out of what it compares to decide
  that a render is due.
- **The announcement is a hidden status line beside an `aria-busy` element**, not the mockup's
  `aria-label` on the status region: a region's label is not reliably announced. The line is
  empty at mount and written one tick later. It is a sibling of the busy element and not inside
  it, because assistive technology may withhold changes inside a busy subtree. So `SkeletonGroup`
  is a root holding two children: the status line (`skeleton-group-status`) and the busy element
  (`skeleton-group-busy`, `aria-busy="true"`) that holds the skeletons. The caller's `class` and
  `style` land on the busy element, so a grid of skeleton rows lays out as the mockup shows; every
  other attribute lands on the root, and a caller cannot change `aria-busy`. The first version
  put the line inside the busy element. The root is `display: contents` (fix wave), so it draws no
  box and the busy element is the box a parent lays out: the caller's `class="flex-1"` or a grid
  area places the whole group, and the `sr-only` status line takes no slot in a flex or grid
  parent.
- **A skeleton line is one line box tall** (`h-[1lh]`) around the 10px bar, so a skeleton in a
  table cell takes the height its text will; the mockup draws the bare bar.
- **The shapes `block` and `circle` come from the issue**; no mockup draws them. The nearest shape
  is the bar's ground and radius family (`bg-muted`, a radius from the card's scale).
- **No role and no live region on `EmptyState`**, and no focus move to a page-size title: a state
  that replaces a page is the caller's to announce.
- **The data table takes it in its empty row** (`empty`, a slot in Vue, a node or a render
  function in React), drawn inside the existing cell and its `role="status"` block, so the table
  keeps its head and its columns; the first load still draws the loading row. With the slot the
  cell drops `whitespace-nowrap` for `whitespace-normal`, so the block's description wraps; with
  `emptyText` or nothing the row is byte for byte what it was. The cell's `py-10` stays around
  the block's own `py-8`, which the mockup does not draw (it shows the block on a card, not in a
  table). Not looked at in a browser.

**Not measured:** the `?dev` instrument was not run on the two pages; see `docs/residuals.md`.

## Disclosure (`stage-2a-feedback.html`, "Disclosure")

Shipped in both packages as `disclosure`: `Disclosure`. The approved shape is alternative A, the
caret first, with decision 1 (a `button` with `aria-expanded` and a panel the family renders, not
a `details` element) and decision 2 (drawn by the package itself, no engine and no new importer of
either library). The caret is the shared `CaretGlyph`, pointing down at 15px and half opacity,
stroke width 2.5, and turned a quarter back while the panel is shut. The panel's text starts under
the label (`ps-[33px]`). The row's hover fill is `--muted` under `--foreground`, which is the
enforced pair of the neutral tone; the panel's ink is `--muted-foreground` on `--card` and on
`--background`, both enforced entries.

**Where it departs from the mockup.**

- **The mockup's `level` prop is `titleAs`**, the spec's heading rule, and its default `div` wraps
  the button where the mockup drew a bare button. A heading level wraps the button, so the button
  is inside the heading.
- **The caret turns under `motion-safe:`**; the navigation group's turn is not conditioned. The
  issue asks for reduced motion, and `parity:check` does not follow `../nav`'s constants, so the
  strings are written here and the family imports nothing from `nav`.
- **`aria-controls` is present only while the panel is open**, the rule the navigation chain's
  triggers follow: a trigger names its panel while that panel exists.
- **`end` is inside the button**, so it takes no control of its own: a link or a button there
  would be a control inside a control, and a press on a badge there is a press on the row. Both
  docblocks say so.
- **Who owns `open` differs between the packages when no listener is given.** Vue's `open` with
  no `update:open` listener is a starting value (`defineModel`): a press still toggles the panel.
  React's `open` without `onOpenChange` holds it, and so does the Vue `Tooltip`'s. Both are pinned
  (`takes open without a listener as a starting value`, `holds the panel when open is given
without onOpenChange`) and both docblocks say it; making them agree is an owner item in
  `docs/residuals.md`.
- **A shut panel is not in the document**, so find-in-page does not reach it. That is decision 1's
  known cost, and the reason nothing in a shut panel is a tab stop.
- **Focus returns to the row when the panel closes around it**, whatever the cause. The mockup
  does not draw it. The containment is read before the panel leaves the document: in Vue by a
  `pre` watcher on the model, in React by the cleanup of the panel's ref callback, which runs
  before its node is removed. A close while the focus is elsewhere moves nothing.
- **The row rule between disclosures in a list is the page's**, not the family's; the mockup's
  `dsl` rule is drawn on the demo page with `border-t border-border`.
- **No height animation**: the panel appears, as the table's expanded row does.

**Not measured:** the `?dev` instrument was not run on the two pages, and nothing was seen in a
browser; see `docs/residuals.md`.

## Breadcrumbs (`stage-2c-status.html`, "Breadcrumbs")

Shipped as the mockup draws alternative A, in both packages: a `nav` named "Breadcrumb" holding an
ordered list, links in `--muted-foreground` that darken and underline on hover, the current page
in `--foreground` at weight 600 and marked `aria-current="page"`, and the system's caret turned to
point along the trail between levels. When the trail does not fit, the middle folds into one ghost
`icon-xs` button ("…") that opens the system's menu. The current page's pairing is a `pairs`
entry in the contract (`--foreground` on `--background`); the links' `--muted-foreground` over the
page and over a card were already entries.

**Where it departs from the mockup.**

- **The folded rows are the shipped menu's rows, drawn as links**, not action rows. A row is the
  application's `RouterLink` (Vue) or an anchor routed through `onNavigate` (React), so a modified
  press still opens a new tab. `Dropdown` is not used: its rows are actions.
- **The folded rows are links that carry the menu engine's item role** (`role="menuitem"`),
  because the shipped menu parts are reused as they are. The navigation chain's rule argues the
  other way for links elsewhere: a menu role makes every page of the application a command, and
  a disclosure of links takes no such role. That is an item for the owner (give the menu a
  link-row part, or accept the role here); nothing outside this family is changed by it.
- **The fold goes one stage further than the mockup draws**, as its "Not shown" line proposed:
  when the middle folded and the trail still does not fit, the first entry folds too
  ("… › current"). The current page is never folded. The width the full trail needed is
  remembered, and the trail unfolds only when the `nav` is at least that wide again, so it never
  flips back and forth. `maxItems` folds earlier; the stronger fold wins.
- **The separator sits inside each `li`**, as drawn, wrapped in a `data-slot` span that hides it
  from assistive technology. The `separator` slot (Vue) or prop (React) replaces the caret.
- **Every crumb is capped at `16ch`**, not only the long one, so the cap is a rule of the family
  and a label's width never depends on its neighbours. The cut ones keep their full text as the
  accessible name and show it in a tooltip, enabled only while that link measures as cut.
- **A crumb with no `to` is drawn as plain text** in the link's look and takes no tab stop, so a
  level the application cannot link to is not a dead anchor.
- **The width is measured as the trail's natural width**, the larger of the list's scroll width
  and the sum of its levels at their text width held to the cap, because the levels shrink before
  the list overflows and the list's own scroll width then never exceeds the `nav`'s.
- **The `nav` is `w-full`**, which the mockup does not say, because the room the fold measures is
  the `nav`'s own width: in a flex row (the mockup's top bar, a badge beside the trail) a
  content-sized `nav` shrink-wraps the folded trail and never reports the room coming back. A
  pixel a level of rounding still counts as a fit. Reasoned and tested with stubbed widths; not
  yet seen in a browser.
- **The router door is shared with `NavItem`** through two private helpers (`lib/routerLink.ts`
  in the Vue package, `lib/linkPress.ts` in the React package), until the issue that settles one
  door for every link family. `NavItem` renders exactly what it did.
- **The React "…" button is a plain `button` drawn with `buttonVariants`**, as `SplitButton`'s
  arrow is, because `Button` fixes its own `data-slot` after a consumer's.

**Not measured:** the contrast of the folded menu's rows over `--popover` and the tooltip of a cut
crumb were read from the gate and the suites, not from the playground's `?dev` instrument; see
`docs/residuals.md`.

## Stepper (`stage-2c-status.html`, "Stepper")

Shipped as the mockup draws alternative A (vertical, numbered), in both packages, with the
horizontal and the compact forms as drawn. The list is an `ol`; each step has a mark that differs
in shape and not only in colour: a tick on a filled disc (done), its number in a 2px ring
(current), its number in a quiet circle (upcoming) and `!` on a destructive wash (error). Only the
error step prints its word, before the caller's message; the four states are also hidden text in
front of every label, from the label contract. The first current step is marked
`aria-current="step"`. The connector is `--primary` below a done step and `--border` elsewhere.
The compact form is a group with the count, the name of the step the position falls on (with that
step's state as hidden text in front of it, as in the list), a 4px bar (`--primary`,
`--destructive` for an error) and, for an error, the alert glyph and the step's reason.

New contract entries: three pairs (`--foreground` on `--card`, and `--destructive` on the page and
on a card, the error line's ink) and two indicators (`--primary` against the page and against a
card, the done connector), all enforced and all clearing their floors in every theme and mode; the
figures are in `CLAUDE.md`, invariant 3. The marks' inks, the muted descriptions and the compact bar
on its track were entries already.

**Where it departs from the mockup.**

- **A done or error step is a button, not a link.** The mockup draws anchors; decision 6 puts
  navigation with the caller, so the label is a `<button type="button">` that reports the step's
  index in `steps` (0-based, the array's own) and the step, and only when the caller listens
  (`step-select` in Vue, `onStepSelect` in React). Without it nothing in the stepper takes focus.
- **The compact form sets no `max-width`.** The mockup's 300px is the demo's frame, not a rule of
  the family; the caller's container decides.
- **A skipped step is not a state.** The caller marks it done and says so in its description.
- **The compact switch is a width given by the caller, with no default.** `compactBelow` is
  measured with a `ResizeObserver` on the root, so the root is watched again when it changes from
  the list to the group.
- **An empty `steps` draws nothing**, in every layout, rather than an empty list with a name.
- **In the list, a step with the error state always prints its word**, with or without a
  description. In the compact form an error always draws its line with the alert glyph: the
  step's reason when it has one, as the mockup draws it, and the error word when it has none, which
  the mockup does not show. So an error differs from the current step by the glyph and not only by
  the bar's colour, and the hidden state word in front of the name tells assistive technology which
  of the four states the named step is in.

**Not measured:** the stepper was built without a browser. The layout (the connector against the
real row heights, the horizontal row's wrapping), the focus ring on a label button and the contrast
of the marks on a card were read from the gate and the suites, not from the playground's `?dev`
instrument; see `docs/residuals.md`.

## Sparkline (`stage-2c-status.html`, "Sparkline")

Shipped as alternative A, the line alone at 1.5px, in both packages, with `sparklineGeometry` and
`sparklineRange` in core. It is one `svg` on a `0 0 100 24` box with `preserveAspectRatio="none"`,
so its size is its box: `h-7 w-full` by default and a caller's class (a table cell passes
`h-5 w-24`) replaces it. The stroke stays 1.5px at any size (`vector-effect`). The colour is a role
name, `--series-1` by default, written as the inline custom property `--brix-spark-ink` the class
`text-(color:--brix-spark-ink)` reads, so no class is built from a prop; a name that is not
`--` and word characters is ignored. A gap (`null`, `NaN`, infinity) breaks the line; fewer than two
finite values draw nothing and keep the box. The domain is the data's, padded two units from each
edge, or a fixed `domain` that clamps. The name is `label` plus a summary, or the caller's own;
`decorative` hides it.

New contract entries: two indicators, `--warning` and `--destructive` against `--card` (a line in a
state role, enforced at 3:1, 5.02 and 4.90 at worst). The default line is held by the `series`
entry; over the page it clears 3:1 as the mockup says, and no page entry was added. The figures are
in `CLAUDE.md`, invariant 3.

**Where it departs from the mockup.**

- **A lone value is a round-capped zero-length path, not a `circle`.** Under
  `preserveAspectRatio="none"` a circle becomes an ellipse; a 3px non-scaling stroke on a path of no
  length is a circle at any box shape. It is `data-slot="sparkline-dot"`.
- **The summary's wording and number format are the label contract's.** "1 to 5", "3 throughout"
  and "no data" (`sparklineRangeText`, `sparklineFlatText`, `sparklineEmpty`, with a German
  catalogue), the numbers in the `<html lang>` locale (German when it is empty, as the date
  components do) with at most two decimals. The mockup's "1 to 5" is the English default.
- **One finite value reads "no data".** The mockup's rule is fewer than two points; the summary
  says the same as the empty box.

**Not shown here, and not proposed:** a hover readout (a chart is the place for that), a fill under
the line (alternative B), a last-point marker.

## Stat tile (`stage-2c-status.html`, "StatTile")

Shipped as alternative A, the state as a badge, in both packages, with `StatSummary` as a second
export. A static tile is `div > dl > div > (dt, dd)`: the label (and the state badge) is the `dt`,
the value and unit the `dd`, so each tile is a one-pair list (a row of tiles is several lists); the
detail and trend line and the chart come after the `dl`. The `tile` size is the card of the mockup (`rounded-xl bg-card`, the
foreground ring, `px-4 py-3.5`, a 28px heading-font value in tabular figures, a 12px label), and
`h-full` keeps tiles in a row equal in every state. The `summary` size is a cell of a `StatSummary`:
no card, a hairline on its start edge, a 16px value. The trend is a `Badge` in the caller's tone
(`neutral` by default; the family never decides that up is good) holding an arrow, a hidden
direction word and the caller's label; the state is a dotted `Badge` at the end of the label line.

New contract entries: two pairs on a card, `--card-foreground` (the value) and `--primary-on-wash`
(the retry link), both enforced at 4.5:1. The badges' tones on a card, the muted text on a card, the
error ink (`--destructive` on a card, from the stepper) and the skeleton's `--muted` against
`--card` were entries already, and are reused.

**Where it departs from the mockup.**

- **The chart is a slot, not an embedded sparkline** (the mockup's decision 7, over the brief's
  "may embed"). The tile does not import the sparkline family: Vue `#chart`, React `chart`. It is
  drawn under the detail line, in the `tile` size only. The playground pages and the example put a
  decorative `Sparkline` there, because the tile's value already says what the line shows.
- **An interactive tile draws spans, not a `dl`.** A link or a button cannot hold a list. It draws
  the same parts as spans with the same classes and data-slots, and its name is one explicit
  `aria-label`: "label, value unit, direction trend, detail, state" (for example "Bench time, 31.5
  h, Up +2, since Monday, Low"), so it does not depend on which spans are block-level. `to` makes it a link (Vue: the registered `RouterLink`, the door
  `NavItem` uses; React: an anchor, routed through `onNavigate`), a `press` listener a button, and
  `to` wins when both are given. A tile in `loading` is never interactive.
- **Loading announces from a sibling, and the error is an alert.** The hidden status line is not
  inside the `aria-busy` block, is filled after mount and names its subject ("Loading Bench time").
  A static tile's error line is `role="alert"`; an empty `error` takes the label contract's text.
- **The chart slot is `aria-hidden` unless `chartDecorative` is `false`**, so a chart never lands in
  a control's name. The mockup's tile had no such prop.
- **A `null` value draws "—"**, with the words "No data" hidden for assistive technology. The issue
  asks for a no-data case; the mockup shows only the dash.
- **The neutral state tone stands for "unknown" or stale.** The mockup shows warning and danger
  states only.
- **The skeleton is three `Skeleton` blocks, not lines.** The loading tile draws the skeleton
  family's `shape="block"` cut to the mockup's 10px bars (`h-2.5 rounded-[5px]`, widths 55% and 70%)
  and the value's block at 26px (35%). The `line` shape is not used because it wraps its bar in a
  line box (`h-[1lh]`), which would make the loading tile taller than the mockup draws it. The
  tile keeps its own status line and busy block, so `SkeletonGroup` is not used either.
- **The retry needs a listener.** The "Try again" button is drawn only on a static tile that has a
  `retry` listener (`onRetry` in React), so there is never a button that does nothing. An
  interactive tile in error draws no second control, as the mockup's decision 6 says.
- **Small layout additions the brief's strings do not carry.** The summary root is `grid` and its
  label a flex row, so a link or button cell stacks label over value and can hold a state badge;
  the retry is `justify-self-start text-xs`, so its hit area is its text; the label text is wrapped
  in a span so a badge beside it does not leave a stray space in the name.
- **The detail line holds the trend and the detail text together**, with the trend first, as the
  mockup draws them.

**Not shown here, and not proposed:** a hover readout, an animation when a value changes, a
second tone treatment for the whole tile (alternative B).

**Added in stage 3, with no new look.** `noValueLabel` gives the words a missing value is read as
(the hidden text beside the dash and the value part of an interactive tile's name), and the
detail line takes a node: a `detail` slot over the string prop in Vue, `detail` widened to a node
in React. Both draw in today's detail line with today's classes; a node is left out of an
interactive tile's name. The playground shows a missing reading and a stale value with its age as
a `RelativeTime`, beside a warning tile whose sparkline takes `--warning`. A toned value or a
toned tile, and an all-neutral stale tile, stay mockup items.

## Timer chip (`stage-2c-status.html`, "TimerChip")

Shipped as alternative A, running takes the info tone, in both packages, with `timerElapsedMs` and
`formatTimerElapsed` in core. It is a family of its own (the mockup's decision 1) and imports
nothing from `session`: it shares the idle chip's look and nothing else. A test in each package
mounts the shipped `IdleTimer` and the paused chip and asserts that both carry `rounded-md border
text-xs tabular-nums border-border bg-muted/40 text-muted-foreground`. The three differences are
recorded: a fixed `h-[26px]` with end padding `pe-[3px]` for the 20px controls (the idle chip
reaches 26px through `py-1`), `gap-1.5` for `gap-1`, and the active tone, info for warning, taken
from the badge maps (`stateToneClasses.info`, `stateToneEdgeClasses.info`).

The caller owns `state`, `startedAt` and `elapsed`, so the time survives a reload and the chip
never changes its own state. The shown time is `timerElapsedMs` over `Date.now()`, re-read by a
one-second interval that runs only while the chip is running and the tab is visible; coming back
from a hidden tab re-reads the clock at once, so a sleeping tab cannot drift the figure. The chip
is a `role="timer"`, which is not live; the change of state is said once, in a status region.

New contract entries: four pairs, all enforced at 4.5:1: `--muted-foreground` and `--foreground`,
each on a 40% `--muted` wash over the page and over a card. The first two are also the idle
chip's resting look, which the contract held over a sidebar only. The running chip's pairs
(`--primary-on-wash` on a 10% `--primary` wash, over the page and over a card) were entries
already; the start button's `--foreground` on `--background` came with the breadcrumbs.

**Where it departs from the mockup.**

- **The root is a wrapper, not the chip.** The mockup puts `role="timer"` on the outer element. The
  root here is `div[data-slot=timer-chip]` holding the chip and a persistent `role="status"` region,
  because the announcement of "Timer stopped" has to survive the chip turning into the start
  button, which would unmount a live region that lived inside it. `data-state` is on the root.
- **Fixed height and padding against the idle chip's.** See above: `h-[26px]` and `pe-[3px]`
  (`pe-2` when no control is drawn) replace `py-1`, so a chip with 20px controls and a chip
  without keep one height.
- **A control is drawn only when it is listened to.** The mockup draws pause and stop always. Here
  a chip with no `pause` listener draws no pause button, so there is never a button that does
  nothing; with none at all the chip is only the time (the mockup's "in a list row" form).
- **The lone `idle` without a `start` listener draws nothing visible.** The root and its hidden
  status region stay mounted; there is no button to press.
- **The label underlines only as a link.** The shipped label rule is `underline` for a link only; a label
  without `to` is plain text of the chip's ink, because an underlined word that does nothing reads
  as a link that is broken. As a link it takes the underline and the focus recipe.
- **Pause and resume are one button, and focus follows a swap.** The two controls share one
  element whose name and glyph switch with the state, so a keyboard user who presses Space on it
  stays on it. When stop turns the chip into the start button, or start into the running chip,
  focus moves to the successor (start; then pause, resume or stop) if, and only if, it was on the
  control that was pressed. A state change from outside while focus is elsewhere moves nothing.
- **A start time that has not come, or that is missing, counts as now.** A future `startedAt`
  gives an empty running span (the time shows what `elapsed` holds), and one that is not a finite
  time is read as now. A span never subtracts from earlier time.
- **The start time in the name follows `<html lang>`.** `Intl.DateTimeFormat` with the document's
  language and two-digit hours and minutes; an empty or invalid tag falls back to the browser's.

**Not shown here, and not proposed:** a countdown, a stored history of spans, a seconds-level
announcement, alternative B (a resting running chip with only the dot in the primary colour).

## Chip (`stage-2b-values.html`, "Chip")

Shipped as the mockup draws it, in both packages, with alternative A: a toggle that is pressed is
filled (`--primary` under `--primary-foreground`, weight 600), not washed with a tick. Three kinds
on one pill (12px type, 26px high): a static chip and a removable one are filled and draw no edge
("filled is a fact"), a toggle is outlined at rest and takes `--accent` under the pointer. A
locked chip draws a lock in place of its remove button, at full strength. The pressed toggle keeps
the recipe's outset focus ring and its gap, so it needs no `ring-primary-foreground` branch.

**Contract.** The tone ink is the badge's: the pairs the semantic tones already have, over the
page, a card and a popover. Three `pairs` entries arrived with the chip, all `--foreground` ink:
on the page (15.29 at worst, graphite dark), on a card (14.11, graphite dark) and on `--accent`,
a hovered toggle (11.22, graphite dark). The resting toggle's `--border` edge, 1.26-1.57 against
the page, is already recorded among the indicators and is not enforced: the label is what
identifies the control.

**Where it departs from the mockup.**

- **The tone set is the five semantic tones only.** No consumer pair and no hue is accepted, so
  every toned chip is a gated pair and nothing needs the consumer's own run of the theme check.
- **The locked reason and a cut label have no tooltip.** The mockup proposed the reason as a
  tooltip once that family existed. A static chip is not a control and a tooltip opens only on
  one that takes focus, so the reason is `sr-only` text in the chip itself ("Locked: <reason>" or
  "Locked"), and no tab stop is added. A long label is cut by `truncate` at the width the caller
  gives the chip, and the remove button's name carries the full label.
- **The remove button's name is a template in the label contract**, `chipRemove`
  ("Remove {label}" / "{label} entfernen"); the mockup's "Remove tag tubeless" is a caller's
  `removeLabel`, which replaces the whole name. `chipLocked` ("Locked" / "Gesperrt") starts the
  reason.
- **A chip hands its focus on when it is removed** (the mockup left this open): while the chip
  unmounts with its remove button holding focus, the next chip's control takes it (its remove
  button, or the chip itself for a toggle), else the previous one's. Nothing moves when the chip
  that goes did not hold the focus.
- **A lock replaces the icon, and the lock is shown for any kind** that is `locked`, including a
  toggle. It carries `shrink-0` beside the 13px size so a cut label cannot squeeze it.
- **The notification list is untouched.** Moving its filter chips onto the chip was not part of
  the approval.

**Residuals.** A cut static chip's full text is not shown visually. The remove button is 16px,
under the 24px a pointer target should have (decision 3 of the mockup, kept): the chip's own
height and the gap to the next chip make up for it.

**`ChipGroup` (stage 3), with no new look.** A named `role="group"` around a set of chips, drawn
as exactly the row the chip pages already drew by hand (`flex flex-wrap items-center gap-2`,
`CHIP_GROUP`). `label` is its `aria-label`; it holds no state and no keyboard model, and its chips
are its direct children so that the focus hand-off on removal still finds them. The playground's
toggle row and both examples use it.

## Copy (`stage-2b-values.html`, "CopyButton and CopyField")

Shipped in both packages as one family, `copy`, with `CopyButton`, `CopyField` and `CodeSnippet`
(no library, so all three are in the barrel). Alternative A twice: the tick is drawn in
`--success`, and a value that is shown once carries its warning as a strip joined to the field
(one `--warning` edge at 40%, the strip in the warning wash under `--warning-on-wash`). The
button's name never changes; "Copied" is a polite announcement, the tick and, on the icon-only
form, a tooltip the button holds open for two seconds. A press that fails copies nothing and says
so: a lone button says only that copying did not work, in its live region and its tooltip (a
lone button has selected nothing, so no key would copy anything), and the field and the snippet
select their text and name the keys in the announcement and in a hint with the keys as caps. A masked field keeps its value out of the document until it is shown
(24 bullets, whatever the length) and copies without showing it.

**Contract.** Three `pairs` and two `indicators` arrived with it, each measured in every theme and
mode: `--foreground` on the field's 40% wash of `--muted` over the page (14.11 at worst, graphite
dark) and over a card (13.34, graphite dark); `--code-foreground` on `--code-surface` at full
strength (14.11, graphite), where the contract held that ink on that surface at 55% alpha only;
and the tick's `--success` against the page and against a card (5.48 at worst, light, in all
three themes; 8.71 in dark). The snippet's ring (`--code-foreground` against `--code-surface`) and
the hint's `--muted-foreground` were already entries.

**Where it departs from the mockup.**

- **The icon-only button is named through `Tooltip as="label"`.** The brief's first choice was
  kept: the tooltip's hidden copy of the label is the button's name, and during the copied window
  the tooltip shows `Copied` as `aria-hidden` text beside the label as `sr-only` text, so the name
  is meant to read "Copy job link" before, during and after. That is the name as the suites' own
  helper computes it, which leaves `aria-hidden` children out; whether a browser does so for a
  `hidden` naming target is not settled, and no browser or screen reader has been heard (see the
  residuals). The fallback (an `aria-label` and `as="description"`) stays the answer if one does
  not.
- **The labelled button's name is its label while its text says Copied.** The mockup draws the
  label as text and the word Copied in its place for two seconds; `aria-label` stays the label,
  which is the issue's behaviour, so for two seconds the visible text is not part of the name
  (see the residuals).
- **On the code surface the tick keeps `--code-foreground`.** No `--success` reading exists on
  that surface, so the glyph still changes shape and the announcement says it. The text pair above
  is what covers the tick there.
- **The code-surface button restates two things the ghost variant sets.** `hover:text-` and the
  `dark:` hover wash are written in the code ink, because the ghost variant's hover ink
  (`--foreground`) and its dark wash (`--muted` at 50%) would otherwise land on the dark code
  surface in light mode and in dark mode.
- **The snippet's own ring is the recipe's ring on the page**, on the scrolling `pre`
  (`ring-ring` with a `ring-offset-background` gap), and not the code-ink ring of its button: the
  code ink would vanish against a light page.
- **No `overflow-hidden` on the shown-once frame.** The mockup clips the strip's corners with it;
  it would also clip the buttons' focus rings, so the strip carries its own top radius
  (`rounded-t-[9px]`) inside a `rounded-[10px]` frame.
- **The mask is a fixed 24 bullets**, `aria-hidden`, with `Hidden value` read in its place.
- **Revealing does not time out** (mockup decision 6). A hint that asked for the value to be shown
  turns into the keys hint, and selects the text, once it is shown.
- **React draws its buttons as `<button>` with `buttonVariants`**, not through `Button`: that
  component writes its own `data-slot` after the caller's, so a part could not carry
  `copy-button` or `copy-field-reveal`. The class strings and the `data-variant` and `data-size`
  attributes are the same as the Vue package's, which `parity:check` holds.
- **Not shown in the mockup and drawn here:** the hint's wording (`copyPressKeys` and
  `copyRevealFirst`, English and German), the live region's failure text (`copyFailed`, which names no keys) and the
  labelled form's tick, which is `--success` as the icon-only one is.

**Residuals.** The labelled form's two-second label-in-name mismatch. There is no `execCommand`
fallback: a browser that gives no Clipboard API gets the selection and the hint.

## DescriptionList (`stage-2b-values.html`, "DescriptionList")

Shipped in both packages as the family `description-list` (`DescriptionList`, type
`DescriptionItem`), in the barrel. Alternative A: the copy button is always visible, a 24px ghost
button in `--muted-foreground` after the value, named from the label ("Copy frame number"). The
stacked layout is the `record-fields` slot, so the shipped page density rules reach it with no
change to `density.css`; the two-column layout is `description-rows`, which they do not reach
(mockup decision 1). An empty value is a dash with hidden text from the label contract, "Not set".

**Contract.** Nothing was added. The term and the empty mark are the two `--muted-foreground`
pairs on the page and a card, and the value is the `--foreground` pair on the page and a card that
the chip brought. The row rule is the recorded `--border` against a card.

**Where it departs from the mockup.**

- **The fallback width is fixed at 22rem.** The mockup proposed a width the caller sets; a
  container query cannot take a runtime value, so `@max-[22rem]` is written in the class string.
- **The copy name uses the label as written.** "Copy frame number" is a caller whose label reads
  "frame number"; the template (`descriptionCopy`, "Copy {label}") changes no case.
- **A cut value is reachable through a tooltip, on focus and on hover**, and only while it is
  actually cut. The mockup draws a `tabindex` on a value cut at a width set in the page; the
  component measures `scrollWidth` against `clientWidth` after mount and on each resize of the
  value, and a value that fits is neither a tab stop nor a tooltip trigger. No `title` attribute.
- **The cut value's tooltip names the value while it is cut** (`Tooltip as="label"`) instead of
  describing it, so a screen reader reads the text once and not twice; a value that fits has no
  tooltip and no hidden copy.
- **A stacked item and a two-column item both carry `min-w-0`**, so an unbroken long value cannot
  widen the list; the mockup draws it on the stacked item only.
- **Not shown in the mockup and drawn here:** the value's focus ring with its gap (the recipe's
  ring on a `rounded-[3px]` box), and a value given through the slot, which is drawn as given.

**Residuals.** At `compact` the shipped rule sets the term at 10.5px in `--muted-foreground`
(4.73 at worst, kingfisher light, from the gate's pair on a card). A cut value inside a slot is
not measured.

## ChangeDiff (`stage-2b-values.html`, "ChangeDiff")

Shipped in both packages as the family `change-diff` (`ChangeDiff`, types `ChangeEntry` and
`ChangeList`), in the barrel, with `ArrowRightIcon` added to the icon door. Alternative A, quiet:
no state colour. The old value is `--muted-foreground` and struck through, the new one is
`--foreground` at weight 600, and "empty" is italic `--muted-foreground` text from the label
contract, not a dash (mockup decisions 2 and 3). The family is a `dl` (field as `dt`, change as
`dd`) with `del` and `ins`, and hidden "from" and "to" words, so a screen reader hears "Status:
from Waiting for part to Ready" (decision 1). A list change is the caller's to compute and the
family only draws it (decision 4); there is no word-level diff in a long text (decision 5).

**Contract.** The old value and "empty" are the two `--muted-foreground` pairs on the page and a
card, and the new value is the `--foreground` pair on both. The Show more button is
`--primary-on-wash`, unwashed, on the page and on a card: two `pairs` entries added here, 5.79 at
worst (noix light), both enforced at 4.5.

**Where it departs from the mockup.**

- **An unchanged entry is not drawn, and an empty diff draws nothing.** The mockup shows only
  changes. An entry is dropped when both sides are empty, when the two strings are equal, or when a
  `list` has nothing removed and nothing added; an entry with a `before` or `after` slot value is
  always drawn. With nothing left the root is not rendered (Vue draws no element, React `null`).
  At a `limit` of 0 the root holds the rest line and no list, in both packages.
- **The cut is measured, not drawn by hand.** The mockup puts "Show more" on the long text it
  chose. The component sets a two-line clamp on each string row of the rows form, compares
  `scrollHeight` with `clientHeight` after mount and whenever the values' size changes, and offers
  the button only to a row that is cut. A row whose cut was lifted is not measured again, so the
  button stays to put the cut back. The toggle is a block after the clamped values rather than
  inline at their end, because a clamped box ends its line.
- **The inline form never clamps** and has no toggle. Its list has no container query, so it is
  `inline` and flows with the cell.
- **The inline form runs several rows in one flow.** The mockup shows one field per cell. With
  more than one drawn entry the component sets each row as an unbroken `inline-flex` unit in a list
  that wraps between rows, and the rest line follows on the same line.
- **A list row is never cut.** Only a string row of the rows form is clamped and measured; a long
  list change wraps to as many lines as it needs, with no Show more. Owner note: a list that
  outgrows its row has no cue and no limit of its own.
- **Show more is described by its field.** Each button carries `aria-describedby` pointing at its
  row's `dt`, so several long rows no longer offer buttons a screen reader cannot tell apart.
- **New text under the same key is cut again.** A row whose drawn text changes, or that leaves and
  comes back, forgets that its cut was lifted, so a reused instance does not open the next entry
  already lifted.
- **A value that is not text is printed or drawn as empty.** A number, bigint or boolean is drawn
  through `String()`, and any other kind (an object, a `Date`) is the empty word; sides are
  compared as they are drawn. A list item that would be empty is left out.
- **A list change has hidden separators.** The dots between items are `aria-hidden`, so a hidden
  "; " follows each, or a screen reader would run "Chain, 11-speed" into "removed Brake pads".
- **The two slots apply to a string row only.** A `list` wins over `before`, `after` and the
  slots. A slot value is wrapped in the same `del` or `ins` as the text it replaces.
- **The toggle is not bound through `consumerFirst`.** The family's consumer listeners land on the
  root, which is an ancestor of the toggle, so the order is the DOM's and `handlerOrder.test.ts`
  lists the family under the ancestor exception.
- **Not shown in the mockup and drawn here:** the toggle's focus ring with its gap, "and N more"
  under the rows form as a line of its own, and the stacked form under 22rem of container width
  (the field moves above its values).

**Residuals.** The struck-through old value is `--muted-foreground`, which the gate holds at 4.73
at worst (kingfisher light, the pair on a card). A line through text costs legibility that a ratio
does not show, and this is the thinnest text on the page (mockup decision 2); the alternative is
`--foreground` struck through, set apart by weight alone.

## RadioGroup and choice cards (`stage-2b-values.html`, "RadioGroup and choice cards")

Shipped in both packages as the family `radio-group` (`RadioGroup`, `ChoiceCards`, type
`RadioOption`), in the barrel. The radio is alternative B, filled: the chosen circle is `--primary`
with a `--primary-foreground` dot, as the checkbox beside it in a form is. The cards are alternative
A, with the radio drawn: an empty circle at rest says "pick one" before anything is picked, and a
chosen card has a 2px `--primary` edge (the border plus `inset-ring-1`) and the filled radio, with
**no wash** behind its text, because `--muted-foreground` on a 5% wash measured under 4.5 in
kingfisher light (4.36).

**Contract.** Four enforced `indicators` at 3:1, site `radio-group/`: the resting circle
(`--muted-foreground`) against the page and against a card, 4.74 to 8.32, and the filled circle and
a chosen card's edge (`--primary`) against the page and against a card, 5.79 to 13.38. The
card's resting `--border` edge stays the recorded entry. The title, labels and descriptions rely on
the pairs already in the file.

**Where it departs from the mockup and from the brief.**

- **No library.** The mockup's decision 2 proposed the library's radio primitive; the spec says the
  group restates the segmented choice's keyboard, so `radioKeys.ts` (pure, one per package)
  restates `SegmentedChoice`'s `enabledFrom` arithmetic and serves both components.
- **The group is named by `groupLabel`**, like `SegmentedChoice`, not by `aria-labelledby`: a
  `FormField`'s label carries no id and points at a non-labelable element, so the field's label text
  is passed twice.
- **The card's description fades with a disabled card; the list's does not.** In the list only the
  circle and the label fade, so the description and the reason stay readable; in a card every part
  but the reason fades, as the mockup draws it.
- **The cards' grid is `repeat(auto-fill, minmax(14rem, 1fr))`**, not the mockup's fixed three
  columns, so a narrow container drops a column instead of squeezing three.
- **A card with no icon starts its title at the first column.** The card's grid has three columns
  with the tile first; without a tile the title spans two columns and the description and the reason
  start at the first, so no empty column is left.
- **A card's hover edge is `--muted-foreground`**, drawn only on a card that is enabled, not chosen
  and in a valid group: a chosen card keeps `--primary` on hover, a disabled one takes no hover
  edge, and an invalid one keeps its destructive edge. The mockup draws no hover.
- **The invalid edge is read from the group.** A `FormField` hands the group one `aria-invalid`; each
  circle (each card) names it through a `group/rg` variant, so the edge is at full strength and on
  every part that is drawn, chosen, hovered or not. **A chosen card in an invalid group is
  red:** its edge and its inset ring turn `--destructive`, and its radio stays filled with
  `--primary`, which still says which one is chosen. A chosen circle's edge turns too.
- **Focus outranks the halo.** On the circle and on the card the invalid string restates the focus
  ring one variant deeper, so a focused invalid option shows the recipe's 2px `--ring` ring with its
  gap, in light and dark, and no halo. Each winning rule wins by specificity, not by Tailwind's
  emit order; `radioCascade.test.ts` in both packages compiles the strings and resolves every state
  in both rule orders. Not seen in a browser.
- **The options are not bound through `consumerFirst`.** A consumer's listeners land on the group,
  an ancestor of the options, so the order is the DOM's and `handlerOrder.test.ts` lists the family
  under the ancestor exception, with a row for an option and one for a card.
- **A chosen value is not written again.** Choosing the option that is already chosen, by a click
  or a key, asks for nothing; both suites pin it.
- **A given value latches.** Once the parent has given a value it owns it, in both packages: a
  later `undefined` is nothing chosen, and a value given without a listener holds.
- **The hidden input submits what a native radio group would.** It is drawn only while an option
  still among the options is chosen and the group is enabled; with nothing chosen, a disabled group
  or a chosen option that left `options`, nothing is submitted. `required` sets `aria-required` and
  blocks no submit.
- **A card's badge is read with it**, through `aria-describedby`, after the description and before
  the reason.
- **An arrow pressed with Alt, Ctrl or Meta is left to the browser**, where `SegmentedChoice`
  takes it.
- **Horizontal arrows are not mirrored for right-to-left**, as in `SegmentedChoice`: ArrowRight is
  always the next option.

**Residuals.** The keyboard arithmetic exists twice per package (here and in `SegmentedChoice`),
and the field's label text is passed twice (to the field and as `groupLabel`).

## SearchSelect: descriptions, hints, groups, tree options and a kept value (2026-12-10)

No record file and no mockup: every part added is a shape a shipped family already draws.

- **The second line** is `ResultWindow`'s secondary line (`truncate text-xs`, muted at rest), and
  the **group heading** is `ResultWindow`'s section heading, with this family's row padding: `px-2`
  where `ResultWindow` has `px-3`. That is the one deviation from the shape it copies.
- **The hint** is the menu row's hint (`menu/menuClasses.ts`: the label, and apart from it an
  11px muted text), restated here because the menu's string keys its ink on the menu row's own
  `data-highlighted`, which this row does not carry.
- **The second line's ink switches with the row.** Muted on the resting row (`--muted-foreground`
  on `--popover`, a new enforced pair, 4.73 at worst, kingfisher light); `--foreground` on a chosen
  row and on a hovered row that is not the active one, which is `--muted`, where the muted ink
  reads 4.34 in kingfisher light (the neutral tone's `--foreground` on `--muted` entry holds it);
  and `--accent-foreground` on the active row, as `ResultWindow` switches its secondary line. On
  the row the keyboard highlights that is on `--accent` (a new enforced pair, 11.22 at worst,
  graphite dark). The pointer makes the row it moves over the active one too, and there
  `hover:bg-muted` outranks `bg-accent`, so the row under the pointer draws `--accent-foreground`
  on `--muted`: not an entry, 12.18 at worst by hand (graphite dark). The switch is drawn with
  `group-*/option` variants, so the row takes `group/option` only when it has a description or a
  hint.
- **The tree's indent** is an inline `padding-inline-start` of `0.5rem` plus `1rem` per level, no
  caret and no collapsing. It is flagged for the owner's eyes: a step per level is the plan's
  reading of the shape, not one a shipped family draws.
- **Not drawn**: a colour or icon mark before an option's label (M1) and an "unavailable" marker
  beside a kept value (M2). A caller puts such a marker in `selectedLabel`'s text.

## Combobox and MorphSelect: string ids (2026-12-10)

Nothing is drawn differently. The one change a reader of the DOM sees: an option row's `id` is
built from its place in the list (`<list id>-option-<index>`), no longer from the option's id,
because a string id may hold whitespace and `aria-activedescendant` names one IDREF. The id is
internal and not documented; `data-testid="combobox-option-<id>"` keeps its form.

## SelectField: a select from an options array (2026-12-10)

A part composed from approved parts: `Select`, `SelectTrigger`, `SelectValue`, `SelectContent` and
`SelectItem`, drawn as they are. Full width (`w-full` on the trigger, merged over its `w-fit`) is
the only change, and a consumer's class still wins. `SelectTrigger` keeps `w-fit`, so no shipped
composition changes. The placeholder is the label contract's new `selectPlaceholder`.

## IconPicker: group ids and headings of the consumer's own (stage 3, 2026-12-09)

No new look. `groupNames` changes only the text of a group heading the panel already draws, and
`foldDigraphs` changes only which symbols a query finds. `remapIconGroups` in core hands the picker
the built-in catalogue under the consumer's ids, so the grid, the headings and the order are the
ones that ship. **Not taken:** folding digraphs by default. `foldDigraphs` is off unless set, and the
default is one constant per package (`FOLD_DIGRAPHS_BY_DEFAULT`), for the owner to decide.

## ColourPicker: the consumer's palette and its spelling (stage 3, 2026-12-09)

No new look. `palette` draws the consumer's swatches in the same ten-column grid, the same swatch
and the same rings, so a palette of eight fills one short row. An empty palette draws no grid: the
custom row's disclosure is then the panel's first part and keeps its `mt-2`, so the panel opens
with that small gap above it rather than a class that changes with the palette. `hexCase` changes
only the spelling of the emitted value, the field's text and the custom field's text; under
`lower` and `preserve` the custom field does not draw `uppercase`, so it shows what will be stored.
**Not drawn:** a native colour input as a "mix your own" row (mockup item M3).

## AddressField: an extra line and a default country (stage 3, 2026-12-09)

No new look. With `withAddition` the dialog holds one more row, a `FormField` around the shipped
`Textarea` (two rows), across the grid (`col-span-full`) as the country row is, after the street
and number. The summary draws the extra line's lines as further lines of the same text. Without it
the dialog is today's five inputs. `defaultCountry` changes only what the country input holds on
opening and what counts as no address; it draws nothing.

## PinField: one input under the boxes (stage 3, 2026-12-09)

No new look. With `variant="single"` the boxes are spans in the interactive box's own classes
(the `--muted-foreground` edge, the transparent ground, `dark:bg-input/30`), and the focus ring is
the interactive box's own recipe ring, drawn on the box where the next digit lands while the
transparent input over the row matches `:focus-visible`. A disabled field fades the boxes with
`opacity-50`, as the read-only boxes do. `autocomplete` draws nothing.

## PinField: the confirmation row (2026-12-10)

The owner approved the design on 2026-12-10 from a sketch of three states: the first entry, a
match and a mismatch. `confirm` (Vue `confirm`, off by default) draws a second row under the first:
the same boxes in the same `length`, `masked` and `variant`, the same box classes, under a `Label`
of the contract's `pinFieldRepeat` ("Repeat the PIN"), in a `data-slot="pin-field-repeat"` block
(`grid gap-1.5`, the field's own gap). Until the first row is whole the second is natively
disabled, so it is the recipe's `opacity-50` (the boxes' `disabled:opacity-50`, the drawn boxes'
`opacity-50` with `variant="single"`). A match draws `pin-field-match`: a `size-4` tick and the
text in `text-success-on-wash text-sm`, held by the plain `--success-on-wash` pairs on the page,
a card and a popover (7.68 at worst, every light mode; the page and popover entries arrived with
this row). A mismatch draws `pin-field-mismatch` in `text-destructive text-sm`, a form field's
error line, held by the plain `--destructive` entries on those three grounds (4.90 at worst,
kingfisher light), and the second row takes the recipe's invalid edge and halo, restated under
focus as the first row's field-error edge is. Without `confirm` the markup is byte for byte what it
was (`PinField.base.test.*`, taken from the component before the change).

**Where it departs from the sketch, or settles what it left open.**

- **The second row's label does not fade** while the row waits: the first row's `label` does not
  fade when the field is disabled either, and the recipe fades the control, not the words.
- **The match line is always on the page**, empty until the codes match, so a screen reader is
  already watching it when it speaks. Empty, it still takes the block's 6px gap under the row.
- **The mismatch alert describes nothing.** The box the focus returns to carries `aria-invalid`
  but no `aria-describedby` pointing at the message: the alert is read once, and a description
  would read it a second time as the focus lands.
- **"The first keystroke"** is a digit, a letter (refused), a paste, Backspace or Delete in the
  second row; an arrow or Tab leaves the message standing.
- **`mismatch` carries no value**: the code a person mistyped is not handed out.
- **Inside a `FormField`** the field's wiring and its error are the first row's; the second keeps
  its own label and its own invalid state, and the field's `disabled` disables both.

## PinField: letters as well as digits (2026-12-18)

No new look. A letter is drawn in the same box, in the same classes, ink and ground as a digit
(`BOX_INPUT`, `BOX_SINGLE`, `BOX_READOUT`), so no class string changed and no pairing is drawn on a
new ground. `charset` (`'digits'` by default, or `'alphanumeric'`) and `uppercase` (off by default)
are plain props, under the same names in both packages; a field without them draws and behaves as
it did (`PinField.base.test.*`, `PinField.field.test.*`, `PinField.test.*`,
`PinField.confirm.test.*` and `PinField.form.test.*` pass unedited in both packages), with one
change of behaviour, under decision 5. Core holds the
rule both packages judge a character by (`filterPinFieldText`, `pinFieldCharacterPattern`,
`packages/core/src/pinCode.ts`). As built:

1. **The alphabet is ASCII**: `A`-`Z`, `a`-`z`, `0`-`9`. A non-ASCII letter, a digit of another
   script, a space, a dash and every other character are refused, as a non-digit is refused for
   digits; the digits charset keeps exactly `[0-9]`.
2. **`uppercase` defaults to `false`**, so a case-sensitive code keeps its case; with it, the kept
   letters are upper-cased, and with `charset="digits"` it has no effect.
3. **What the boxes draw is the filter of the stored value**, upper-cased with `uppercase`: a
   stored `k7-rx` draws `K7RX`, the model is not rewritten on mount, and the first edit (or
   Backspace or Delete in an empty box) reports what the boxes show. `complete` never fires for a
   value set from outside.
4. **The match of `confirm` is exact**: without `uppercase`, `b1k3` and `B1K3` are a mismatch; with
   it, both rows are upper-cased before they are compared.
5. **A box shows the kept character** (`a` kept as `A`) whenever its value differs from it. In Vue
   the box writes it back, since a box that already held `A` changes no model and nothing would
   re-render it. In React nothing is written: React puts a controlled input back to its rendered
   value after every input event, in jsdom and in a browser alike, so the write-back first built
   there was dead code and is removed. **This changes a digits field too**, and is the one change
   of behaviour without the new props: a first box with `autocomplete` on has no `maxlength`, so a
   box holding `5` that takes an `a` after it held `5a` in Vue before; it now shows `5`, and
   reports nothing (`PinField.charset.test.*`, "leaves a digits first box holding its digit
   alone"). The React field showed `5` already, by its own restore.
6. **`inputmode` is `text` with letters** (it stays `numeric` for digits), and every input then
   takes `autocapitalize` (`characters` with `uppercase`, `off` without), `autocorrect="off"` and
   `spellcheck="false"`; both rows take the same, and with digits none of those is written.
7. **The boxes' names change with the charset**, through two new labels: `pinFieldCharacter`
   ("Character {position} of {total}") in place of `pinFieldDigit`, and
   `pinFieldCharactersFilled` ("Characters entered: {filled} of {total}") in place of
   `pinFieldFilled`, only with `charset="alphanumeric"`.
8. **An input method's composition is taken once, as it ends** (fix wave). While an input method
   composes (a text keyboard on a phone, an East Asian input method), no input path takes
   anything, no focus moves, no key moves it and nothing is written into the input; on
   `compositionend` the composed text goes through the handler an `input` would have run, so
   through the same filter. The plain `input` Safari fires after `compositionend` is not taken a
   second time: Vue skips the one that repeats the value the composition left, and React takes
   it, because the end's render is already on the page and it changes nothing. A React input
   shows the text being composed in place of its value until the end, since its restore would
   otherwise end the composition. A paste during a composition is ignored by the field, its
   default not prevented, so what the browser pastes into the composition is taken, filtered, at
   its end. A composition that never reports its end, because its input blurs or the field (or
   the second row) is disabled under it, is dropped (controller's ruling, the owner may change
   it): it produced no character, so nothing is taken, the input shows its value again, and the
   field takes input and keys as before; Vue also clears the timer that forgets the end on
   unmount. `PinField.composition.test.*` covers the boxes, the one input and the confirmation
   row, with `uppercase` on and off, in both event orders, and the dropped composition and the
   paste in the boxes and the one input.

**Rulings on the open questions** (controller's ruling, the owner may change it):

- **O1.** The three labels that say "PIN" (`pinFieldRepeat`, `pinFieldMatch`, `pinFieldMismatch`)
  keep their wording; a caller whose code is not a PIN overrides them through `labels`.
- **O2.** `uppercase` defaults to `false` with the alphanumeric charset too.
- **O3.** Look-alike characters (`0` and `O`, `1`, `I` and `l`) are accepted as typed; nothing
  folds them.

**Deviations.** The React package has no write-back (decision 5): its controlled input is put
back by React in every environment. Its case in `PinField.charset.test.tsx` therefore pins the
outcome, the box showing `A`, and cannot tell which of the two put it there; the Vue case fails
without the write-back. Not built: a visible separator between runs of boxes (a new look, not
asked).

## SwitchField: the radio option row with a switch (stage 3, 2026-12-09)

No new look. The row is the radio option row's shape (`RadioGroup`'s option: the same gaps, the
label's and the description's classes) with the switch in the leading column, an `auto` column
for its width. The `sm` switch sits `mt-0.5` to centre on the 20px label line; the default
switch is 20px and needs none. A disabled row fades its label with the recipe's `opacity-50`, and
the switch fades itself. That row is now `side="start"`; the settings row below is the default.

## Date fields (stage 3, no mockup: no new look)

- **The calendar's first column follows `weekStart`** (stage 3). The weekday header is rotated
  to start on that day and the grid starts its weeks there; at the default, Monday, nothing moves.
- **Another typed format words its placeholder and its error from parts** (`datePlaceholderDay`,
  `…Month`, `…Year`, `…Time`, `dateInvalidFormat`): `MM/DD/YYYY`, German `MM/TT/JJJJ`, and "Enter
  a valid date (MM/DD/YYYY).". The default format keeps `datePlaceholder`, `dateTimePlaceholder`
  and `dateInvalid`, so an application's override of those keeps working. No class string changed.
- **A typed date outside `min` or `max` words the limit** (`DatePicker`, issue 151, no mockup: no
  new look). The labels `dateBeforeMin` ("Choose a date on or after {date}.") and `dateAfterMax`
  ("Choose a date on or before {date}.") name the limit in the field's own typed format. The picker
  keeps the refused date and works out the bound it broke at render from the current `min`,
  `max`, format and labels (core's `dateLimitBroken` and `dateLimitText`), so a language, a label
  or a bound that changes while the error shows re-words it. A bound that moves past the refused
  date drops the error without emitting and leaves the text, as a new typed format drops it. A date that does not parse, or
  that breaks a bound which is not a plain `YYYY-MM-DD` date, keeps `dateInvalid` /
  `dateInvalidFormat`; the model, the kept text and the blocked submit are as before.
  `DateRangePicker` and `DateTimePicker` have no bounds of this kind and are untouched.
- **A time row outside `min` / `max` draws the recipe's disabled state** (`DateTimePicker`,
  stage 3): `disabled:opacity-50 disabled:cursor-not-allowed` on the row, in both packages, and
  the arrows step over it. Its hover tint is `enabled:hover:bg-primary/10`, so a disabled row
  stays as it is under the pointer; a disabled button takes no pointer events from the arrows and
  none from a click. Without bounds no row is disabled and nothing moves.

## `stage-3a-data-views.html`, `stage-3b-inputs.html`, `stage-3c-page-and-shell.html`, `stage-3d-additions.html` — what they show

Four pages of mockups for the second round of stage 3: families that did not exist when they
were drawn (the data views, the inputs and arrangements, the page parts and the shell) and new
looks on shipped families. Each is drawn on the role tokens under the review bar, so theme, mode
and page density change it as they would the component.

**The approval.** The owner approved all four pages on 2026-12-09. Where a page draws two
alternatives marked A and B, the recommended one is what is built. Each section's "Decisions for
the owner" list is NOT settled by that approval: a stream acts on the page's recommendation,
lists every decision it acted on, and the owner can reverse each before the stage is released.

**Five decisions the owner took by name on the same day.** A pointer drag engine is built in the
framework-free package rather than taken from a library. The touch size is an axis on the
document root, like the two densities, and not a prop of each control. The layer scale gains a
rung at 70 for a screen that blocks the whole application. A form field's hint stays visible
beside its error, as the inputs page draws it, which changes what a field with both rendered
before. And the pages themselves are the picture to build.

**What the figures are.** Every contrast figure on the pages is a declared-value reading from the
package's colour maths, not a reading of painted pixels. Two figures on the additions page are
defects of shipped families the page found while drawing them (a pending file's label, and the
calendar footer's Clear under the pointer); each is fixed in its family's own commit.

**What is not recorded yet.** Each family adds its own section to this file when it ships, with
the places it departs from its mockup.

## Spinner (`stage-3b-inputs.html`, "Button: the loading state")

The owner approved the page's look for the loading state (alternative A, OD19); the page itself is
an approval document kept outside this tree. `Spinner` is the part it draws, shipped as its own
family in both packages. It is one `svg` on a `0 0 16 16` box: a track circle and an arc, `r=6`,
`stroke-width` 2.5 and `stroke="currentColor"`, the track at `opacity-25`, the arc
`[stroke-dasharray:15_100]` with round caps, turning `animate-[spin_0.8s_linear_infinite]` and
still under `motion-reduce:animate-none`. `size` is `sm` (`size-3.5`, 14px) or `default`
(`size-4`, 16px, alone); inside a busy button the spinner takes the button's glyph box instead,
with `p-px`, so its arc is drawn 1px inside that box. The drawing is always `aria-hidden`. With words (the default slot,
`children` in React) the drawing and the words are wrapped in `inline-flex items-center gap-1.5
text-[12.5px] text-muted-foreground` with `role="status"` and `data-slot="spinner-status"`; the
page's `.saving` line. Words that render nothing draw that region alone, with no arc, so a caller
can keep it mounted and let the words arrive in it, which is the change a screen reader announces
reliably. The class and any attribute land on the outermost element.

No contract entry: the arc is whatever ink the spinner sits in, and an arc owes the 3:1 of a
non-text indicator, which it clears on every ground the shipped families draw it on (3.58 at the
thinnest, a destructive button hovered on a panel in graphite dark, whose ink is a recorded and not
an enforced pairing; 4.73 at worst on a status line), and the track is decoration (1.96 1.57 2.04 1.50 1.64 1.47 on a default button, the
page's figures).

**Where it departs from the page.** In a button, the page's `svg` is 14px; ours is the button's
glyph box (16px at the default size) with the 14px arc centred in it by `p-px`, so the arc is the
page's and a leading icon's box is kept (under "Button loading"). Nowhere else in what the page
draws. Not drawn by the page and not built: a spinner with no words that announces itself (a caller that wants something said gives it
words), and moving the families that draw a spinning glyph of their own today (toast, file preview,
the table's empty row) onto it.

## Button loading (`stage-3b-inputs.html`, "Button: the loading state")

Shipped as alternative A (OD19) in both packages: `loading` on `Button`. While loading the button
carries `aria-busy="true"`, `aria-disabled="true"` and `data-loading`, adds `aria-busy:cursor-progress
aria-busy:[&>[data-icon=inline-start]:not([data-slot=spinner])]:hidden` (on the four `icon`
sizes `aria-busy:[&>:not([data-slot=spinner])]:sr-only` instead), and draws a `Spinner` with
`data-icon="inline-start"` as its first child, in the box the button draws an unsized glyph at
(`size-4` at the default size, `lg` and the `icon`, `icon-sm` and `icon-lg` squares, `size-3` at
`xs` and `icon-xs`, `size-3.5` at `sm`, `size-[18px]` at `xl`), with `p-px`, so the arc is drawn
1px inside that box: 14px at the default size, the page's "14px in a button", and by the same rule
14px at `lg` and the three larger squares, 10px at `xs` and `icon-xs`, 12px at `sm` and 16px at `xl`.
So the spinner takes a marked leading icon's place and the button keeps its exact width, and an
iconless button grows by the box and the gap, less what the start padding gives back: 20px at the
default size, the page's figure (16 + 6 - 2), and `lg`; 14px at `xs` (12 + 4 - 2); 14px at `sm`
(14 + 4 - 4); 28px at `xl` (18 + 10). On an icon size the spinner replaces the glyph, which stays in
the DOM visually hidden, and the square keeps its size; a bare text among its children (`×`, a
digit) is wrapped in a `span` while busy, so the same rule hides it, and a button that is not busy
draws its children unwrapped. Capture-phase guards refuse the
click, the middle click, Enter, Space, ArrowDown, ArrowUp and the pointer going down (the last
keeps its default, so a press still focuses), so a press or a key does nothing: no submit, no
navigation, no consumer handler, and a busy trigger opens no menu, select or popover. The button keeps the focus and its tab
stop, and it is drawn at full strength, the recipe's one named exception to `opacity-50`
(CLAUDE.md, "Disabled"; faded, a default button's label reads 2.59 3.45 2.56 2.54 2.20 2.54
against its fill, the page's figures). No contract entry: the label is the variant's own ink on
its own fill, with the pairings it has without `loading`, and the arc is that ink, measured rather
than gated: 3.58 at the thinnest (the "Spinner" record above), over the 3:1 an arc owes.

**Where it departs from the page.**

- **The loading classes are added only while loading**, not written into the base string the plan
  names, so a button without `loading` renders exactly today's classes and DOM; the result while
  loading is the same.
- **`asChild` draws no spinner.** The attributes, the cursor class and the guard land on the child,
  but its content is the caller's: no spinner is put into it and nothing of it is hidden, at any size
  (a square's rule would leave it blank). `as="a"` draws the spinner as any
  button does. The page draws neither.
- **The spinner's box** is the button's glyph box, not the page's 14px: the 14px arc is centred in
  it by `p-px`, because a 14px box in place of a 16px leading icon would narrow the button by 2px,
  and the page asks for both "14px in a button" and an unchanged width. The page draws the default
  size only; the arc at every other size is derived by the same 1px inset (a ruling the owner can
  reverse).
- **An icon button** is not drawn by the page. Busy, its spinner replaces the glyph in the same
  square, the obvious reading of the page's "the spinner takes the icon's place" (a ruling the owner
  can reverse).
- **`disabled` with `loading`** is natively disabled (faded, out of the tab order) and still
  `aria-busy`, as the spec says; the page does not draw it, and the playground's "Busy" block shows
  it beside the three busy buttons.

## Split button loading (`stage-3b-inputs.html`, "The spinner as a part, and the split button")

Shipped as the page draws it (OD20) in both packages: `loading` on `SplitButton` is handed to the
main part's `Button`, so it is busy as above and emits nothing. The arrow takes
`aria-disabled="true"` and `opacity-50` and its menu does not open: the family refuses the engine's
request to open, from a press or from Enter, Space or ArrowDown, so the arrow keeps its tab stop
(it is not natively disabled). A menu that is open when `loading` turns on closes at once, as it
does for `disabled`. No contract entry: the faded arrow is the disabled look the recipe already
draws, and the page's own reason for it is that its menu would offer the same request again.

**Where it departs from the page.** Nowhere in what the page draws. The arrow's faded glyph on its
fill is the recipe's `opacity-50`, whose figures are the faded button's above.

## LineChart (`stage-3a-data-views.html`, "LineChart")

Shipped with the recommended alternatives: no date adapter (owner decision O8) and the crosshair
readout in the popover look, B (O9), in both packages, inside the shipped `chart` door. Core gains
`timeTicks`, `formatTimeTick`, `formatTimePoint`, `isolatedPoints` and `nearestIndex`
(`timeSeries.ts`). The x scale is chart.js's linear scale over epoch milliseconds; the ticks are
core's, on wall-clock boundaries of `timeZone` (computed with `Intl.DateTimeFormat` parts, daylight
saving included), and the door's libraries are unchanged. Series take the five series roles in order,
dashed `[5, 4]` from the sixth on, a `role` replacing the colour; a hidden series keeps its slot. A
`null` is a gap (`spanGaps` off); a value alone gets a 3.5px point ringed 2px in the ground. The
grid is `--border`, the ticks and the crosshair `--muted-foreground`. A threshold is a 1.5px dashed
line (`[6, 4]`, the mockup's dash) in `--warning` or `--destructive` with an optional 8% band and its
label in the tone's on-wash ink, drawn by a plugin private to the family (`lineChartPlugins.ts`), as
is the crosshair with a ringed point per shown series.

New contract entries: two pairs, a threshold's label on its 8% band over a card, `--warning-on-wash`
(7.13 at worst) and `--destructive-on-wash` (4.80 at worst, kingfisher light), both enforced. The
figures are in `CLAUDE.md`, invariant 3.

**Where it departs from the mockup.**

- **The root holds the plot, the legend and the status line.** `data-slot="line-chart"` is the root,
  which takes the attributes; the box that is `role="img"` and the tab stop is `line-chart-plot`, and
  `class` lands on it (default `h-64`, the bar charts' height). The plan named the box `line-chart`;
  a `role="img"` box cannot hold the legend, whose buttons would be presentational inside it.
- **The readout's heading is `formatTimePoint`** ("Wed 9 Dec, 15:00", the mockup's), and the status
  line mirrors the readout's text, so it says the same heading: "Wed 9 Dec, 15:00: Waiting for parts
  4, Ready for pick-up 2". A missing value reads "–".
- **The readout is the popover look drawn in place**, not the `PopoverPanel` shell, at layer 10
  inside the plot, beside the crosshair on the side with more room and 8px below the plot's top.
- **The label of a band below its line is written below the line**, on its band, so it stays on the
  ground its pair is measured on. With no band it sits above the line on the bare card.
- **The y axis widens past the outermost threshold** (core's `thresholdRange`, as `suggestedMin` /
  `suggestedMax`) unless `yDomain` fixes it: a third of the range from the lowest to the highest
  shown value or threshold beyond it, which is the mockup's capacity 12 over data to 10 on an axis
  to 16; on the low side it stops at zero when nothing is negative. A threshold inside the data is
  only kept on the axis. The mockup's axis starts at 0; this one is chart.js's automatic range
  below. A label with no room on its side inside the plot is written on the other side of its line,
  and a band whose line lies outside a fixed `yDomain` is clamped to the plot (fix wave).
- **The 16-hour day is ticked every three hours** (06, 09 … 21), where the mockup ticks every two
  through 22:00: the spec's step list has no 2-hour step, so the window's end is unlabelled.
- **A window across days dates itself** (fix wave): the summary names its ends with their dates
  ("8 Dec, 14:00 to 9 Dec, 14:00") and, under a day's step, the first tick of each day carries its
  date ("9 Dec, 00:00"), through core's `formatTimeWindow` and `formatTimeTicks`. The mockup's one
  window lies inside a day and shows neither.
- **One timestamp is a point in a minute's window** (fix wave): the x axis runs half a minute either
  side (core's `timeWindow`), so the live demo's first value is drawn before the second arrives.
- **The empty box is a named group** (fix wave): `role="group"` with the chart's `label`, so three
  empty charts on a page are told apart.
- **The empty state is the shipped `EmptyState`** (its tile glyph), titled "No data in this window";
  the mockup draws a chart glyph, which the icon door does not have.
- **Times and values** follow `locale` and `timeZone`, the runtime's when not given, as the bar
  charts' numbers do. `yUnit` follows a value after a no-break space.

## Bar charts: name, formatter, orientation (no mockup)

No mockup, because nothing here is a look the family does not draw already. `label` and `summary`
name and describe the canvas and are never seen: the description is a visually hidden element the
canvas points at. `formatValue` changes text the charts already write, where they already write it:
the value axis' ticks, the tooltip, and now the description. Upright bars (`orientation` on
`BarChart`) are the column mark `StackedBarChart` already draws: the value grid in `--border`, no
grid on the category axis, the ticks in `--muted-foreground`, with no new class string and no new
colour. A role per bar (`colors`) is what `color` already does, applied per bar.

As built, in both packages, inside the shipped `chart` door:

- **`label` is optional** on both bar charts (controller's ruling, the owner may change it). It is
  required on `LineChart`; requiring it here would break every existing caller. Without it a bar
  chart stays an unnamed image.
- **The description** is `summary` when given; otherwise, only when `label` is given, it is
  computed from the data; with neither there is no description element and no `aria-describedby`,
  and `aria-label` is written only for a `label`. An `aria-label` given as an attribute still lands
  on the root. With none of the new props the markup is today's, pinned in both suites (the Vue
  root carries the anchor comment of a `v-if` that draws nothing).
- **The computed description lists the data.** `BarChart` writes "{category}: {value}" per bar,
  joined with ", ", so a category that ends in a number stays apart from its value ("Week 1: 3";
  controller's ruling, the owner may change it; the plan wrote it without the colon).
  `StackedBarChart` writes "{column}: {values}" per column, joined with "; ",
  where `{values}` is every series as "{series} {value}" and then "{Total} {sum}": the word is the
  one new label key, `stackedBarChartTotal` (Total, Summe, Suma). The column's colon and the joins
  are written in the code, as the bar chart's are, because they hold no word to translate, so the
  plan's second key, `stackedBarChartColumn`, was not added (controller's ruling, ratified after
  review). It covers every series, a hidden legend entry's included: it describes the data, not the view.
- **A value** is `formatValue(v)` when given, else `Intl.NumberFormat(locale)`, then `valueSuffix`
  as before. A missing value is "–" with no suffix in a description; the tooltip still writes 0
  for one, as it always did. A value that is not a finite number (`NaN`, `Infinity`) is a dash in
  a description, and in a tooltip only when `formatValue` is given: without it the tooltip writes
  it as `Intl.NumberFormat` does, suffix included ("NaN h", "∞ h"), as before. `formatValue` runs
  while the chart renders, so it must return a string and must not throw. A tick takes `formatValue` and no suffix, as the line chart's do; with
  no formatter no tick callback is set, and chart.js writes its own tick text (the stacked chart
  keeps `precision: 0` either way).
- **`orientation`** defaults to `horizontal`, whose options are unchanged. `vertical` sets
  `indexAxis: 'x'`, puts the value axis on `y` with `beginAtZero` and the grid, and the tooltip
  reads the parsed `y`.
- **`colors`** names one role per bar in the order of `labels`; an entry left out takes `color`.
  Each distinct role is read once, a role no theme declares (a hex value included) throws while the
  chart renders, by name, as `color` does, and without `colors` the fill stays one colour. No new
  contract entry: a bar's fill is a role the caller names, the default stays `--primary`, and the
  sparkline's rule applies. The playground's upright bars paint `--warning` and `--success` on a
  card, which are the sparkline's and the copy tick's entries against `--card`; those entries now
  name the bar chart as a site.

**Left out, needs a mockup.**

- **A whole-column tooltip with a total** on `StackedBarChart`: more rows and a total line on
  chart.js's own tooltip box, which the family has never themed, so it waits for an approved look.
  Approved and built since: "Stage 13: chart column readout and area fill, as built".
- **An area fill under a `LineChart` series**: a translucent wash per series under its line, with
  grounds no contract entry measures. Approved and built since: "Stage 13: chart column readout
  and area fill, as built".

## SegmentedBar (`stage-3a-data-views.html`, "SegmentedBar")

Shipped with B as the default and A as `palette="steps"` (owner decision O10), in the root barrel
of both packages: the series roles in order, cycling past five, or `--primary` at 100, 80, 65, 50
and 35 % over the card, mixed in oklab. A segment's `role` is drawn as `background-color: var(…)`.
Core gains `segmentShares` (tenths of a percent by the largest remainder, ties to the earlier part)
and `formatShare` (`segmentShares.ts`). No contract entry: the series palette is the `series` entry
against `--card`, the legend's inks are entries already (`--foreground` and `--muted-foreground` on
a card), and the steps are `color-mix()` values the gate refuses; their figures are in
`docs/residuals.md`.

**Where it departs from the mockup.**

- **Shares print up to one decimal so they add up to 100.** The mockup's first bar printed whole
  numbers ("12 %", "19 %", "52 %") that add up to 100 only by rounding; here 25 of 210 minutes is
  "11.9%", not "12%", and the five read 11.9, 19.1, 52.4, 7.1 and 9.5.
- **A legend item is read as one phrase from the label contract** (`segmentedBarPart`, "Diagnosis,
  25 min, 11.9%"), held in a visually hidden span; the square, the label and the value beside it are
  hidden from assistive technology, so nothing is read twice.
- **The item always shows the value and the share.** The mockup's share-of-a-whole bar printed the
  share alone; a caller who wants that passes the percent as the value and `unit="%"`.
- **The bar's name without a legend** joins the parts with ", " after `label`, and lists a part at 0
  too, where the mockup's names left absent phases out.
- **Parts grow by their shares, not their values** (fix wave), so parts that add up to less than one
  or to millions fill the track; a negative or non-finite value counts as 0.
- **A drawn part never reads "0%"** (fix wave): a positive part whose share rounds to nothing gets a
  tenth, taken from the largest, so `[9999, 1]` reads 99.9% and 0.1%, not 100% and 0%.
- **A segment's `role` must be a custom property's name** (fix wave), as the line chart's; anything
  else falls back to the palette.

### SegmentedBar: a state tone per part, as built

Approved by the owner on 2026-12-20 as option C of three (A: a ring swatch beside a filled part;
B: a filled swatch with a ring outline; C: a hatched part beside a ring swatch). A segment takes
`tone` (`neutral`, `info`, `success`, `warning`, `danger`), drawn from the status dot's own classes,
so a legend beside a list of status dots for the same states reads alike, and a change to the dot's
classes moves the bar with it.

- **The four filled tones** fill the part and its legend square with `stateToneDotClasses` from
  the badge family, the dot's fill.
- **`neutral`** hatches the part: diagonal stripes of `--muted-foreground` at 35% (`color-mix` in
  oklab) on a transparent ground, 3px on and 4px off at 135 degrees, the availability grid's
  tentative hatch with its ink fixed (`SEGMENTED_BAR_HATCH`), inside the status dot's
  `STATUS_DOT_HOLLOW`, a 1.5px inset ring of that ink. Its legend swatch is the status dot's `lg`
  dot drawn hollow (`STATUS_DOT_DOT_LG` with `STATUS_DOT_HOLLOW`), the dot itself rather than a copy.
  The part keeps its width and its share, and its rounded first or last end clips both the stripes
  and the ring, because both follow the border radius.
- **`role` wins over `tone`, and `tone` over `step`.** A name that is not one of the five is
  ignored. A toned part keeps its position, so the untoned parts around it take the palette's
  colours they would have taken without it.

**Contract.** No new entry: the fills and the ring are read on existing indicators, the status
dot's against the page and a card, and against a popover the toast's (success, warning, danger),
the info roles' (info) and the dialog's field-edge entry (the neutral ring), 5.48, 5.02, 4.90, 5.79
and 4.74 at worst; their sites name the bar (CLAUDE.md, invariant 3). The issue asked for the
fills "against the track": the bar has no track fill, its gaps show the ground, so the ground is
the track.

**Where it departs from the approved option.**

- **The neutral swatch is round and the filled swatches stay square.** The swatch is the status
  dot's ring, which is round, while a filled tone keeps the legend's 3px-rounded square; a legend
  mixing both reads the neutral state by shape as well, as the dots do.
- **Not seen in a browser.** The hatch, the ring and the rounded ends are read from the compiled
  CSS (the suites compile the classes a neutral part and its swatch render) and from the class
  strings; no browser has painted them.

## DiffView (`stage-3a-data-views.html`, "DiffView")

Shipped in both packages as the family `diff-view` (`DiffView`, types `DiffLayout`, `DiffLine` and
`DiffHunk`), in the barrel, with the line diff in core (`diffLines`, `parseUnifiedDiff`,
`diffHunks`, `splitDiffRows`, `formatHunkHeader`): a linear-space Myers search over line ids, no
library (owner decision O5). Alternative A, on the code surface: the old and new gutters at 55% of
the code ink, the marker in the code ink with a hidden "removed" or "added" (decision 2, O6), a
10% wash of `--destructive` or `--success` under the code ink (decision 1), hunk headers in
`--syntax-meta` on an 8% band of the code ink, and folded runs on the same band with the shared
caret (decision 5). Three context lines, `visibleLines` 400 and `maxLines` 20 000 are props
(decisions 3 and 4).

**Contract.** Four enforced `pairs` over `--code-surface`: the code ink on the danger wash (12.30
at worst, graphite dark) and on the success wash (11.67, graphite dark), `--syntax-meta` on the 8%
band (6.28, graphite) and the code ink on that band (11.51, graphite). Two recorded `indicators`,
the two washes against the bare surface, at 1.04-1.17 and 1.08-1.21: the marker carries the
difference. The fold row's inset ring is the code-surface ring indicator, whose site now names this
family. The gutter on the washes has no spelling and is in `docs/residuals.md` (O7).

**Where it departs from the mockup.**

- **A computed diff's hunk headers carry no section text.** The mockup's "Service checklist" after
  `@@` is what a version control tool writes; the family computes the numbers only. A prepared diff
  keeps its section text.
- **Split hunk headers are two halves**, `@@ -a,b @@` with the section on the left and `@@ +c,d @@`
  on the right, as the mockup draws them; a malformed prepared header spans the left half as it was
  written.
- **The split fallback is measured**, with a `ResizeObserver` on the root (40rem), not a container
  query: the layout changes what is mounted, not only how it is laid out.
- **"No changes".** Two equal texts, or neither text, draw one line in `--syntax-comment` on the
  surface and no counts; the mockup does not show the case.
- **The approximate diff past the budget.** Past `maxLines` changed lines the warning callout is
  drawn with the real count ("Changed lines: 48000, more than 20000."), and past the search's
  distance or work bound the region between the common start and end is one removal and one
  addition, with "The comparison was simplified" in the callout. The mockup draws the warning only.
- **Held-back rows are always one press away.** The mockup draws Show all under a cut diff and no
  button under a capped one; the family keeps the button while any row is held back: "Show all"
  when the next step reaches the end, "Show N more" (20 000 rows at a time) when it does not.
- **Split names its sides for assistive technology**: each half's marker carries a hidden "old" or
  "new" with its change, and an unchanged line is read once ("old and new"), its new half hidden.
  The mockup draws the picture only; nothing visible changes.
- **The counts line names no file.** The mockup's "service-checklist.txt ·" is the caller's, in
  `label`; the toolbar holds the switch and the counts only.
- **Not shown in the mockup and drawn here:** the polite status line after a fold opens (hidden), a
  note line such as `\ No newline at end of file` in `--syntax-comment`, and a diff without gutters
  (`lineNumbers` false).

## LogViewer (`stage-3a-data-views.html`, "LogViewer")

Shipped in both packages as the family `log-viewer` (`LogViewer`, types `LogLine` and `LogTone`),
in the barrel, with `DownloadIcon` and `ArrowDownToLineIcon` added to the icon door and the
helpers in core (`parseAnsi`, `stripAnsi`, `logDisplayText`, `logWindow`, `logRowOffset`, `logSearch`, `logPieces`,
`logPlainText`, `formatLogTime`, `saveTextFile`). Alternative B: tones as syntax roles on the code
surface (owner decision O1), the level word the caller's text. Headings sit on the diff's 8% band
of the code ink, bold, with their time. A hit is a 20% band of `--syntax-attribute` with a 2px
underline in that role, the current one 30% with a 1px outline of the code ink; the Jump to latest
pill is the code ink as a fill under `--code-surface` ink.

**Contract.** Three enforced `pairs`: the code ink on the 20% hit band (9.05 at worst, graphite)
and on the 30% band (7.02, graphite), and the pill (14.11, graphite); one enforced indicator, the
hit's underline against the surface (9.39, graphite). The heading band, the gutter and the
code-surface ring entries name this family in their sites.

**Where it departs from the mockup.**

- **The window takes a heading as 36px**, not 28: the heading's `h-7` carries `mt-1.5 mb-0.5`, and
  the arithmetic counts the margins. Above 2 000 lines, 50 rows either side of the view.
- **The first hit is current as soon as the query has one**, and the view jumps to it (and stops
  following); Enter then moves to the second, so the count reads "1 of 5" before any key.
- **Copy all and download are plain buttons in the ghost icon look** (`buttonVariants`), so they
  carry the family's own slot names; previous and next are `Button`s.
- **Follow is a toggle `Chip` inside a `log-viewer-follow` wrapper**, because the chip draws its own
  slot name on its button.
- **The pill reads "Jump to latest · 3 new"**, the two labels joined with a middle dot.
- **No level column.** The mockup draws the level word as a bold 5ch column in the tone's ink and
  the message in the code ink; built, the level is part of the caller's text and the tone inks the
  whole line, not bold (the spec's L4). The picture's first log needs the `line` slot; whether a
  line gains a `level` field is the owner's.
- **A search stops at 10 000 hits**, and the count then reads "1 of 10000+".
- **A line feed inside a line is drawn as `↵`**, and the copy button shows a tick for as long as
  the copy family's does; neither is in the mockup.
- **The pill's shadow is a 70% mix of `--code-surface`**, not the mockup's black at 35%: every
  shadow in the package takes its colour from a role (`portability.test.ts`).
- **A time `Date` cannot read is printed as given**, and a line with no time keeps an empty cell
  while the column is drawn.
- **Not shown in the mockup and drawn here:** the hidden status line that announces the count and
  copy feedback, the search field's Escape, and the toolbar without search or actions.

## JsonViewer (`stage-3a-data-views.html`, "JsonViewer")

Shipped in both packages as the family `json-viewer` (`JsonViewer`, types `JsonPath` and
`JsonViewerMask`), in the barrel, with the lines in core (`jsonLines`, `formatJsonPath`,
`parseJsonPath`, `matchJsonPath`, `initialCollapsed`, `jsonText`). Alternative A: the fold button
and the copy buttons are in the Tab order, line by line, inside one region that is a tab stop of
its own (owner decision O3). Keys, strings and numbers in the code editor's syntax roles, a folded
node as `{…} keys: 4` with the count in `--syntax-comment` italic, and a masked value as the lock
and "hidden" in `--syntax-attribute` italic (decision 1, O4).

**Contract.** No new entry. The gutter indicator and the code-surface ring indicator name this
family in their sites; the syntax roles are gated against the surface already.

**Where it departs from the mockup.**

- **No Copy value above a masked value.** A line whose subtree holds a masked value, folded or not,
  offers Copy path only, the root included ("Copy the document" is gone), so the clipboard never
  carries what the page does not show. A cycle counts the same way.
- **The root line has no Copy path**: its path is empty.
- **The path syntax** (O13): segments joined with `.`, an index as digits, and a key with a dot,
  bracket, quote or whitespace, an empty key or an all-digit key in `["…"]` with JSON escaping.
- **The gutter width comes from the digit count** of the line total (two characters more), through
  `--json-gutter`; without numbers the column is `0px`.
- **The copy buttons take the copy family's own tooltip and status**, with the consumer class
  `focus-visible:ring-inset focus-visible:ring-offset-0`.
- **The copy buttons are hidden by paint, not by `visibility`** (`opacity-0`, shown on hover, on
  focus within the line and always under `pointer-coarse:`). The mockup's own rule,
  `visibility: hidden`, takes a leaf line's two buttons out of the Tab order and the accessibility
  tree, since nothing else on that line can take focus to reveal them, and a touch screen has no
  hover: the whole-branch review found the picture's rule unusable, and every line now has its two
  stops, as decision O3 priced them ("about 90 stops for 40 lines").
- **Copy path draws the copy glyph, not the mockup's link glyph.** The copy family's button has no
  glyph of its own to give, and changing a shipped family's API is not this slice's; the two
  buttons of a line are told apart by their names and tooltips only.
- **A folded node's `…` is the code ink**, where the mockup draws it in comment ink; the count
  beside it is `--syntax-comment` as drawn there.
- **A node 100 levels down is one line**, its brackets and "nested too deep to show" in
  `--syntax-comment` italic, with no fold; the mockup has no such case.
- **An empty string offers no Copy value** (there is nothing to copy, and the copy would fail).
- **Not shown in the mockup and drawn here:** a cycle as "circular reference" in `--syntax-comment`
  italic, a top-level primitive on one line, and the values `JSON.stringify` would change (a
  `Date`, `NaN`, `undefined`, a `bigint`).

## MultiSelect (`stage-3b-inputs.html`, "MultiSelect")

Shipped in both packages as the family `multi-select` (`MultiSelect`, type `MultiSelectOption`), in
the barrel, with no library. The page's alternatives A are built: the chips sit inside the box and
the query input follows the last one, and each option row draws a 16px box before its label,
ticked `--primary` with a `--primary-foreground` tick. The rest of the row, the panel, the groups,
the second lines, loading, the empty line and the create row are `SearchSelect`'s, from the strings
the two families share (`search-select/optionRowClasses.ts`).

**Contract.** Three enforced `indicators` at 3:1, site `multi-select/MultiSelect.vue`: the empty
box against the list's `--popover` (4.74 at worst, kingfisher light) and against the highlighted
row's `--accent` (4.35, kingfisher light), and the ticked box against `--accent` (5.11, noix
light). The ticked box on a resting row is the existing `--primary` against `--popover` entry,
whose site now names the family. Figures are the gate's own.

**Where it departs from the mockup and from the brief.**

- **The chip list is `display: contents`**, so the chips and the input share the box's one flex
  wrap, as the page draws them. Some older engines drop the list's role with it.
- **The chip list and its hidden name are drawn only while something is chosen**, so an empty
  field reads no "Chosen: 0" list.
- **Reaching `max` closes the list**, and the addition's announcement carries the reason after the
  count, which is the "announced once" of the brief. Unticking at the limit is done on the chips.
- **A press on the box opens the list; focus alone does not.** ArrowDown on a closed list opens it
  on the first enabled row and ArrowUp on the last; Home, End and Enter act only while it is open.
- **Closing clears the query**, as `SearchSelect` does; a tick keeps the query and the list open.
- **ArrowLeft and ArrowRight move between the box's buttons** (each chip's remove button and the
  fold toggle), stopping at the first, and ArrowRight from the last goes to the input.
- **The fold toggle's label changes with its state** ("+N more", then "Show fewer"), as the brief
  words it, although a toggle's name is usually constant.
- **The list is named by the input's `aria-labelledby`** when a `FormField` gives one, else by
  the input's `aria-label`.
- **The reason line's gap is the root's** (`grid gap-1.5`).

**After the whole-branch review (2026-12-10).** Three things now follow the page that did not:

- **A focused invalid box keeps its destructive border**, with the focus ring in place of the
  halo, as `.fb.inv.fv` draws it. The focus edge is `:has(input:focus-visible)`, a class deeper
  than `aria-invalid:`, so it won in both modes; the invalid edge is restated under it, and the
  focus ring's colour under the dark halo's `dark:`. A compiled cascade suite
  (`components/fieldBoxCascade.test.*`) resolves both in both rule orders.
- **A ticked row's second line stays muted**, as `.op .de` draws it: the multi select takes the
  description and hint strings without the single select's chosen-row `--foreground`, because a
  ticked row has no `--muted` fill. The ink is `--muted-foreground` on `--popover`, the enforced
  pair the resting row already reads (4.73 at worst, kingfisher light).
- **A read-only or disabled box draws no chevron, and a read-only one no placeholder**, as the
  page's two boxes do. "Limit reached" is the placeholder at `max` only; a picker the caller shut
  keeps the caller's placeholder.

And three keyboard rulings: Backspace in an empty query while chips are folded unfolds them first
and says so ("All N chosen are shown. Backspace again removes X.", label key
`multiSelectUnfolded`), and only the next press removes; a held Backspace or Enter acts once per
press (`repeat` is ignored); ArrowLeft out of the input closes the list, and Escape on a chip
closes one left open. The fold toggle of a disabled field is left usable, because it only shows
what is chosen, so it fades once with the field instead of twice.

## TagInput (`stage-3b-inputs.html`, "TagInput")

Shipped in both packages as the family `tag-input` (`TagInput`), in the barrel, with no library. It
is the multi select's box with a free-text input in place of a query, and the shipped chip's
removable and locked kinds. The box, chip list and input strings are restated from the multi
select (`tagInputClasses.ts`), not imported; the suggestion panel is `SearchSelect`'s, from the
shared strings, with the page's foot line under the rows.

**Contract.** One enforced `indicator` at 3:1: the duplicate's 2px `--warning` ring against the
page, 5.02 at worst (every theme in light). Against a card it is the sparkline's `--warning`
entry, whose site now names the family. The foot line is the `--muted-foreground` on `--popover`
pair.

**Where it departs from the mockup and from the brief.**

- **The page's "Press Enter or a comma to add a tag." line is the caller's `FormField` hint**, not
  the family's: the family draws no hint of its own, so a caller with other separators words it.
- **A refusal reaches the error line through the caller**: `refusal-change` / `onRefusalChange`
  carries the message and the caller hands it to `FormField`'s `error` (OD14).
- **A paste counts duplicates and parts past `max` as refused**, like parts `validate` refuses;
  the first refused part of any kind stays in the input, and only a `validate` refusal is
  reported as one. A duplicate kept that way draws the status line.
- **Text that arrives holding a separator without its key** (a phone keyboard, an input method)
  is split as a paste is, and what follows the last separator stays as typed.
- **A suggestion that is already a tag is not offered**, and the panel is not drawn while no
  suggestion matches, so the foot line appears only over rows.
- **Enter is the field's only with text to commit or a suggestion chosen** (this reverses the first
  cut, where Enter was always the field's, after the whole-branch review of 2026-12-10). An Enter
  on empty text, one with Ctrl or Meta, and any Enter while the field is read only, disabled or at
  `max` are left alone, so a surrounding form submits; read only and at `max` behave alike.
- **The duplicate's status line is the reason line's shape** (`text-xs text-muted-foreground`)
  under the box, with the root's `gap-1.5`.

**After the whole-branch review (2026-12-10).** A focused box with a refusal keeps its destructive
border, as the page's invalid box draws it: the box takes the multi select's restated invalid edge
and the same compiled cascade suite. And these rulings:

- **An input method owns its keys.** While it composes (`isComposing`, or `keyCode` 229, which is
  all Safari reports) nothing is split and no key adds or removes a tag, and the keydown in the
  task of a `compositionend` is ignored too, because Safari sends the confirming Enter there. The
  composed text is split once, when the composition ends, in both packages.
- **A held key acts once**: a held Backspace removes one tag and a held Enter adds one. A
  separator pressed with Ctrl or Meta is a shortcut and is not taken; one typed with AltGr is.
- **Focus after a removal** goes to the remove button of the tag now at that place among the
  removable tags (a locked tag has no button), else the previous one, else the input.
- **One part is one tag**: a single part from a paste, or from text that arrived with a separator
  (a phone's comma), is committed and announced as the keys commit it; the count is for two parts
  or more.
- **One paste adds at most 200 tags**; the parts after those are not read, and the announcement
  says how many ("… 19799 more not read: one paste adds at most 200.", label key
  `tagInputPasteDropped`). The duplicate check is a set, so a 20 000-line paste is read in well
  under the two seconds its case allows.
- **The duplicate's mark holds the tag, not its place**, so a value that changes within the 1.2 s
  does not move the ring to another chip.

**Tab commits, opt-in (`commitOnTab`, `commit-on-tab`).** The page's "Tab leaves the text
uncommitted" stays the default. With the prop a plain Tab chooses the highlighted suggestion, else
commits the text, exactly as Enter does, and is cancelled only when a tag was added, so focus stays
in the input; a Tab that adds nothing (empty text, a refusal, a duplicate, a field read only,
disabled or full) moves on, so it never holds the keyboard. A held Tab's repeats, Shift, Ctrl, Meta
or Alt with it, and a Tab while an input method composes commit nothing. With `commitOnBlur` too,
the blur a Tab that added nothing causes judges nothing again: one refusal, one announcement. No
look changes.

## Timeline (`stage-3a-data-views.html`, "Timeline")

Shipped in both packages as the family `timeline` (`Timeline`, `TimelineEntry`, types
`TimelineItem`, `TimelineState`, `TimelineTransition`, `TimelineDensity`), in the barrel, with
`timelineDays`, `timelineDayKey` and `timelineDayHeading` in core. Marker A, the glyph on its
tone's wash (the badge's `stateToneClasses`, or a consumer's `{ wash, ink }` through
`customToneClasses`), a round `RecordAvatar` for an item with `avatar`, and the tone's 6px dot for
an item with neither. The order is the caller's, and a day the feed returns to is a second group.
The state change is the two badges with `ArrowRightIcon` and the change diff's hidden `changeTo`.
Paging is the caller's (`hasMore`, `loadingMore`, `load-more` / `onLoadMore`).

**Contract.** Every text pairing was an entry already: the badge's five tones over the page and a
card, `--foreground` and `--muted-foreground` plain on both, `--primary-on-wash` unwashed on both
(the action's links), and `--foreground` on the 40% `--muted` wash (the body). Two `indicators`
were written for it, enforced at 3:1, and at the merge both were entries `main` already held (the
tag input's duplicate ring and the navigation's urgent dot), so the family's site was added to
them: the compact dot in `--warning` and in `--destructive` against the page,
5.02 10.62 5.02 9.73 5.02 10.07 and 4.90 6.89 6.57 6.32 5.69 7.50 (kingfisher light, kingfisher
dark, graphite light, graphite dark, noix light, noix dark). The other three dot roles against the
page, and all five against a card, were entries already. The rail is `--border`, recorded under
3:1 (decoration).

**Where it departs from the mockup.**

- **Inside a day group the time is the clock time after an hour** (`absoluteAfter` one hour,
  `{ hour: '2-digit', minute: '2-digit' }`), because the heading already names the day; under an
  hour it is relative ("12 min ago"), as the mockup's first entry. Ungrouped and compact, the time
  keeps the relative time's own defaults, which carry the day.
- **An entry with neither a glyph nor an avatar draws the tone's 6px dot** in the 28px circle. The
  mockup draws every comfortable marker with a glyph.
- **No separator words.** The compact line in the mockup has a "·" before the time; the shipped
  line separates its parts with a space, as the comfortable line does with its gap.
- **The grid is the entry's, not the list item's.** The list item holds the rail and the padding,
  and `TimelineEntry` holds the two columns, so a single entry drawn elsewhere has the same shape.
- **The loading skeleton draws three entries** (the mockup draws two), each a 28px circle and one or
  two lines, inside `SkeletonGroup`, with `aria-busy` on the list as well.
- **The empty state's text is the label contract's** ("Changes will be listed here."), shorter than
  the mockup's, which named the record.
- **The thread composite is not drawn.** `TimelineEntry` is the part a comment thread's event slot
  would take; that slot is not on the base this was built from, and the look of a compact row
  between two messages still needs a mockup.

## StatusDot (`stage-3a-data-views.html`, "StatusDot")

Shipped in both packages as the family `status-dot` (`StatusDot`, type `StatusDotTone`), in the
barrel. Alternative B [O15]: the dot is decoration and hidden from assistive technology, and the
words carry the state. Every tone but `success` prints its state word after the label at weight
600 ("Server down", "Live updates slow"); `success` keeps the line to one word and gives its word
to a screen reader only, so the line reads "Server reachable" aloud and "Server" on screen. The
unknown state (`neutral`) is a hollow ring of `--muted-foreground` rather than a filled dot, a
shape cue beside the colour. The words are the label contract's and `state` replaces them.

**The three cues the dot owes, and how each is met.**

- **A second cue that is not colour**: the state word, on screen for four tones and read for the
  fifth; the hollow ring's shape for the unknown state; and with `title`, a tooltip that describes
  the item and makes it a tab stop.
- **A 3:1 indicator for each tone on each ground it is drawn on**: against `--sidebar` (the build
  stamp's column) five entries were written, enforced; at the merge two of them (`--destructive`
  and `--muted-foreground`) were the navigation's dot entries already and took this family's site,
  and three are new. Against the page and a card the five roles were entries already, and their
  sites now name the family. Figures in invariant 3 of
  `CLAUDE.md`.
- **A pulse that stops under reduced motion**: there is no pulse. The mockup draws none, so the
  dot never animates and there is nothing for reduced motion to stop; both suites pin that no
  animation or transition class is drawn.

**Where it departs from the mockup.**

- **The ink is the host's.** The item names no text colour, so in the build stamp it takes the
  stamp's `--muted-foreground` and in a form it takes the body ink.
- **A change of tone is not announced.** No live region and no role: polling is the application's,
  and an announcement on every poll would be noise.
- **The focus ring is drawn only with `title`**, the recipe's ring with its gap, on a 3px radius.

**A colour tone (2026-12-22).** `tone` also takes a colour tone, `{ colour }` or a `DerivedTone`,
the shapes `Badge`, `Chip` and the calendar view's events take (ADR 0041), for a dot in the colour
stored for a thing (a category, a bay) in a list or a legend. This supersedes "`StatusDot` left on
its five semantic tones" in the Stage 12 record below, which stands as the history of that stage.
It is **not a new look**: the dot is the calendar view's colour dot, `colourToneClasses.dot` (the
derived mark, `--brix-tone-mark` in light and `--brix-tone-mark-dark` in dark) on the status dot's
own 7px circle, which is `CALENDAR_DOT`'s size and shape; `sm` and `lg` keep their 6px and 10px.
The five properties are written inline on the dot (`colourToneStyle`), never on the root, which
keeps the consumer's `style`. Both packages resolve the tone in a private `statusDotTone.ts`, the
same file in each, through `lib/toneColour.ts`, as the other three families do.

- **Every form takes it, and none prints a state word.** A colour says no state, so the labelled
  item prints the label alone after the dot ("Brake service"), a `bare` dot is `role="img"` named by
  the label, trimmed, with the label as its tooltip, and a `decorative` dot is hidden and unnamed as
  for any tone. `state` is ignored in Vue and not taken by the React type. No form is restricted,
  because the labelled form already prints the label and only loses its state word.
- **`label` is required in every form but `decorative`.** React says it in the type (a colour arm
  of the props union with `label`, or with `decorative`); Vue cannot type that union and says a
  missing or blank label in development (`[brix] StatusDot: …`), which is how the family told a
  missing name before: React by type, Vue by nothing. A dot with no label is drawn with no name and
  its tooltip stays shut.
- **Always filled.** The unknown state's hollow ring is not a colour tone's look, at any size.
- **A refused colour** (translucent, or a function the maths does not read) draws the unknown
  state's hollow ring and `data-tone="neutral"`, keeps the colour tone's words (the label, no state
  word), and is said once in development: "The dot is drawn as the unknown state's hollow ring."
  An object of no colour tone's shape, a `{ wash, ink }` pair included, is no tone the dot takes:
  it draws the unknown state, with its word, and is said once. A string that names no state stays
  silent, as before.
- **Contrast**: no `contract.json` entry, as for every colour tone. The mark is derived to 3:1
  against the page, a card, a popover, `--muted` and `--sidebar` of the three shipped themes, and
  its readings are the consumer's to hold in their own test. The playground pages draw the job
  categories (`fixtures/jobCategories.ts`) as a legend of colour dots.

## BuildStamp status slot (`stage-3a-data-views.html`, "StatusDot")

The build stamp takes trailing status items: a `status` slot in Vue, a `status` prop in React. With
it the root takes `flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5` after its own string, the
build is a part of its own and the items follow it in one group (`inline-flex flex-wrap
items-center gap-x-2.5 gap-y-0.5`). The group wraps as a whole, so in a narrow column the items
move under the version together. There is no separator character between the build and the items
or between the items, as the mockup's recommended column draws none.

Without the slot, or with one that renders nothing, the stamp draws exactly the markup it drew
before: both suites pin that markup verbatim, as taken from the component before the change. In
Vue the line is drawn by a private part (`BuildStampLine.vue`) in both branches, so its classes are
written once.

## The touch size (stage 3, 2026-12-09)

Built from the inputs page's touch-size section as one stylesheet,
`packages/tokens/src/control-size.css`, under `[data-brix-control-size='touch']` (ADR 0027). The
scale is the page's: 48px fields, buttons and option rows, 18px type, a 12px radius; a toggle or
removable chip 48px with a 32px remove button; a SwitchField's switch 56 x 32 in a 48px row; a
radio circle 28px in a 48px row; a PinField box 64 x 48 with a 28px digit. At this size the
resting toggle chip's edge is `--muted-foreground`, a field's resting edge (4.74 7.66 5.60 7.80
5.54 8.32 against the page, 4.74 6.93 5.60 7.20 5.54 7.61 against a card, the gate's own
figures, both enforced entries), as the page's fourth decision proposes.

**Where it departs from the page.** Tabs take a 48px trigger in both looks with 16px type, not
the page's 44px in a 48px track, because a pill tab list has no track to count. A date field's
two icon buttons and the combobox's clear button are 48px wide and the box's height less its 1px
edges, 46px. A switch and a checkbox are drawn at the page's 56 x 32 and 28px wherever they are,
and outside a SwitchField their 48px row is the consumer's label row. Every target's size is a
minimum, so `Button size="xl"` keeps 52px. A split button is one control: both parts 48px, the
arrow 48 x 48, the join's inner corners square. Beside a page density the touch size keeps its
sizes and type and density keeps only the spacing (ADR 0027), which the page did not draw. Not
reached, because their families were being edited by other streams: the calendar day (48px on the
page), the time picker's rows and clock button, `UntilDatePicker`'s toggle, the search select's
clear button and the row kebab (`docs/residuals.md`). A static chip keeps its size: it is a fact
to read, not a target. Nothing was looked at in a browser.

**Amended 2026-12-12 (stage 4).** Every part the paragraph above lists as not reached is reached
now: the calendar day, the time picker's rows and clock button and `UntilDatePicker`'s toggle by
this page's scale, the search select's clear button and the row kebab by stage 4's approved page.
What each part takes, and where it departs from the page (the phone sheet's narrower day, the
range picker's one month, the clock at 48 x 46), is in "Stage 4: closing the open issues" below;
what is still left is in `docs/residuals.md`. The text above is kept as it was written.

## DataTable: tree rows (`stage-3d-additions.html`, "DataTable: tree rows", 2026-12-10)

Variant A of the page (no guide lines), as owner decision 3 recommends.

- **The step is 24px a level**, an inline `padding-inline-start` on a flex span inside the first
  drawn data cell (`TREE_STEP_PX`), so a right-to-left page indents from the right and the cell
  keeps its own 10px padding. Level 1 writes `0px`.
- **The caret** is the shipped `ExpandCaret` (20px, a 14px chevron, `--muted-foreground`) before
  the content with a 4px gap (`gap-1`), drawn with its new `focusable: false`: `tabindex="-1"`
  and no `aria-expanded`, and since the fix wave a named button in the accessibility tree
  ("Expand" / "Collapse", or `tableExpandRowNamed` / `tableCollapseRowNamed` with the row's
  `rowLabel`). A row without children keeps the caret's room as an empty `size-5` span, so the
  labels of one level line up.
- **A row with children** draws its content `font-semibold` (the page's weight 600).
- **The depth limit** is `treeIndentLimit`, 4 steps (96px). A deeper row keeps the last step and
  starts with a muted, `aria-hidden` "… / " (`whitespace-pre`, so its trailing space survives the
  flex line).
- **Flat mode** draws the ancestors joined by " / " in `--muted-foreground` before the content,
  and in `--foreground` on a chosen row, inside the label as the page draws it: in the same run of
  text as the name (inside a truncating column's cut text, and a row link's text), so the two wrap
  or are cut together and the path never paints over the next cell. The drawn path is ordinary
  cell text, read when a reader walks the cells (the cell reads "Brakes / Disc brakes / Brake pads,
  resin"), and the row carries no `aria-description`, so the path is not said twice. The fix wave
  had hidden it and moved it to the row's description, which a reader walking the cells never
  hears and older Safari does not map; the second fix round reversed that.
- **Contract**: no new entry. A hovered row's path and marker are `--muted-foreground` on a 50%
  `--muted` wash over the page and over a card, two enforced pairs `main` already held (the page and
  shell parts' table-row entries), whose sites now name the tree rows too. The gate reads **4.53 6.85 5.37 7.03 5.33
  7.52** and **4.53 6.36 5.37 6.70 5.33 7.07** (kingfisher, graphite, noix; light then dark), where
  the page's report wrote 4.54 and 6.87 for two of them.

Deviations from the page:

- **The deep marker's `title` is the whole `rowPath`**, every ancestor joined by " / ", where the
  page wrote "Level 7". Which ancestors are "hidden" depends on what has scrolled away, so the
  table names all of them.
- **The page's caret writes `aria-expanded` on an open parent; the shipped one does not.** The row
  says it, and `TableRow`'s `has-aria-expanded:bg-muted/50` would otherwise draw every open parent
  in the hover wash.
- **The chosen row's wash is `bg-muted/50` in this table, not the page's `bg-muted`.** The table
  already narrows the chosen wash to the half one (`SELECTED_ROW_WASH`), where the muted path would
  read 4.53 in kingfisher light, over its floor; the switch to `--foreground` is kept as the owner
  decision states it.
- **The treegrid is named by the table's own `aria-label` or `aria-labelledby`**, which in tree
  mode move from the outer box to the `table` element that carries the role (the page names its
  grid "Parts on the shelf"). A table that is not a tree keeps them on its outer box, where they
  always landed. A tree with neither warns once in development. The role follows the data: it is
  written while the table has rows to show, every group folded included (in both packages), and
  not round a skeleton or the empty row.
- **The caret is a control for a reader without arrow keys, where the page made it a pointer
  target only (`aria-hidden`).** This departs from spec 3.6 as written and is the controller's
  ruling in the fix wave, for the owner to confirm or reverse: hidden, it left touch, switch and
  voice-control users no way to open a branch, because the row's `aria-expanded` has no action
  that toggles it. It stays out of the tab sequence (`tabindex="-1"`; the row keeps the one stop
  and the arrows) and without `aria-expanded` (the row says it). A press keeps the focus on the row.
- **The side arrows follow the reading direction**: on a right-to-left row ArrowLeft opens and
  moves in and ArrowRight closes and moves out, as the treegrid pattern says. The computed
  `direction` decides; the nearest `dir` attribute is read only when that is empty (jsdom), so it
  never overrules a computed `ltr`. A held key moves but never opens or closes.
- **The deep marker's `title` reaches a pointer's hover only.** It is an `aria-hidden`, unfocusable
  three-character span, so a keyboard or touch reader never sees it; nothing is lost, because the
  ancestors are the rows above. It is a convenience, not the way the path is told.

## Pagination: numbered page buttons (`stage-3d-additions.html`, "Pagination: numbered page buttons", 2026-12-10)

Variant B of the page, as the owner decisions recommend: opt in with `pageButtons`, seven places,
the fold at the pager's own width.

- **The row** replaces the page text between the arrows, and the arrows and the row are one `nav`
  named by `pagerPages`. Each place is the pager's own `xs` outline button (`text-foreground`,
  `min-w-6 px-1.5`, tabular figures), named by `pagerPageButton` ("Page 7"), with a 4px gap
  (`gap-1`). An ellipsis is a muted, `aria-hidden` "…" in a 16px cell.
- **The places** come from core's `pageButtons(current, last)`: the first and the last page, the
  current one and one on each side, an ellipsis for two pages or more, the five first or last
  near an end, so the count of places never changes while one pages through.
- **The current page** keeps `aria-current="page"` and its tab stop, and draws the chosen edge: a
  1px `--primary` border (restated under `dark:`, where the outline variant's
  `dark:border-input` would win) and a 1px `--primary` inset ring, 2px in all with no shift of
  layout, and the number at weight 700. Its edge is the existing `--primary` indicator against the
  page and a card (5.79 at worst, noix light), whose sites now name the pager. No new entry.
- **The fold** is a container query on the pager's root (`@container`): below 30rem of the
  pager's own width (`PAGE_ROW_MIN`) the row is hidden and the page text is drawn between the
  arrows, in `--foreground` as the page draws it.
- **The current page's edge in dark**, measured in the fix wave by hand with
  `packages/tokens/src/contrast.ts`: `--primary` against the button's own dark fill (`--input` at
  30% over the ground, composited in sRGB) reads **12.34 / 6.24 / 7.13** over the page and
  **10.75 / 5.81 / 6.56** over a card (kingfisher, graphite, noix). In light the fill is
  `--background`, so the edge reads the existing `--primary` entries (9.34 / 9.65 / 5.79). All
  clear 3:1; the worst is 5.79, noix light. These are the review's figures, not re-derived here.

Deviations from the page:

- **The folded text is the shipped page text, "Page 3 / 12"**, where the page drew a bare
  "3 / 12" named "Page 3 of 12". The shipped label (`pagerPage`) is kept and no label is added for
  the shorter form. It is the same words as without the prop, not the same drawing: it sits
  between the arrows (without the prop, before them), inside the `nav` landmark, and in
  `--foreground` (without the prop, the strip's muted ink).
- **Variant B's edge in forced colours** is the 1px border and a 1px `inset-ring`, as spec 2.3
  says. The ring is a box shadow, which a forced-colours mode drops, and the border takes the
  system colour, so there only the weight 700 and `aria-current` remain; the page argued that B
  survives that mode. A `border-2` with 1px less padding would keep a thicker edge. Parked for the
  owner (`docs/residuals.md`).
- **The threshold is 30rem (480px) of the whole pager, not about 300px.** The container is the
  pager's root, which also holds the range and the size switch; 300px was the width of the nav
  alone. Measured from the class strings only, not in a browser.

## SortableList (`stage-3b-inputs.html`, "SortableList")

Shipped in both packages as the family `sortable-list` (`SortableList`, type `SortableItem`), in the
barrel, with core's `moveItem`, `reorderTarget` and `reorderKeyAction` (`reorder.ts`). The keyboard
picture is the one built: a handle per row, a picked-up row with a 2px `--primary` edge and a
shadow and **no wash** (a 5% wash put `--muted-foreground` at 4.36), the hint bar under the list
while an item is carried, and the move buttons at the row's end. On a card the rows are divided by
an inset `--border` rule; in a popover (`surface="popover"`) they are not.

**Contract.** One new enforced indicator, `--muted-foreground` against `--popover` (the grip and a
fixed item's lock in a panel), 4.74 6.93 5.60 7.20 5.54 7.61 on the gate (the page wrote 6.94 for
kingfisher dark). The grip on a card and the lifted edge on a card and in a popover are existing
entries, which now name the family as a site.

**Where it departs from the mockup and from the brief.**

- **Pointer dragging is built by the handle** (core's engine, ADR 0028), with the page's
  alternative A: the 40% ghost, the 2px `--primary` drop line with its dot, drawn under the row it
  lands after (over the first row when it lands first), and a copy drawn as the lifted row, with a
  grip glyph in place of the handle. The handle takes `cursor-grab`, `touch-manipulation`,
  `select-none` and no touch callout. The ghost row's handle keeps its name and its focus, where
  the page drew it `aria-hidden` with `tabindex="-1"`: the focus is on it for the drop. The hint bar
  is drawn for a keyboard carry only; a pointer drag shows its line instead.
- **The handle carries `aria-pressed="false"` at rest** (OD18): the page draws the attribute only
  while an item is picked up. It is a toggle button from the first reading.
- **A press on the handle toggles too.** A pointer press, or a screen reader's own activation (which
  sends a click, not the keys), picks the item up and puts it down, so the carry works without a
  keyboard event. Space and Enter cancel the click their keys would make.
- **The row's content sits in `flex min-w-0 flex-1 items-center gap-2`**, not a bare `min-w-0
flex-1`, so a caller's checkbox and name lie in a line as in the page's column menu.
- **The Space key cap reads the label contract's word** (`sortableListKeySpace`, "Space" /
  "Leertaste"), a key the spec does not name: a German screen otherwise prints an English key.
- **The fixed item's hidden text is the label contract's** ("Job, fixed in place"), not the page's
  ", always shown, stays first", which is the column menu's own wording.

## Board (`stage-3b-inputs.html`, "Board")

Shipped in both packages as the family `board` (`Board`, types `BoardColumn`, `BoardCard`,
`BoardMove`, `BoardMoveAnswer`), in the barrel, with core's `boardTarget` (`reorder.ts`) for the
second axis. The column is alternative A, the tray: a 40% `--muted` wash, with the heading and the
count in the header and the family's card shell (the `Card` surface at 10px radius, its 10% ring
and a 2px shadow) around the caller's content. Past its limit the count takes the warning tone, a
line says so in words and the tray a 1px inset `--warning` edge; a refused move leaves a
`--destructive` line at the foot of the column that refused it for 6 seconds or until the next
move. A folded column is a 44px strip, a button with its count above its title.

**Contract.** Two enforced pairs on the tray over the page: the refusal line, `--destructive`, 4.74
6.36 6.35 5.83 5.48 6.93, and the over-limit line, `--warning-on-wash`, 7.69 10.94 7.69 10.03 7.67
10.39, which clears 4.5 everywhere, so it is drawn in that ink as the page draws it. The heading and
the empty line rely on the 40% `--muted` entries already in the file. Three grounds the gate cannot
express are in `docs/residuals.md`.

**Where it departs from the mockup and from the brief.**

- **Pointer dragging takes the whole card, as the page draws it** (core's engine, ADR 0028):
  `cursor-grab` and `touch-manipulation` on the card, a press anywhere but on a caller's control
  starts the drag (the grip too), and a still press opens it. The dragged card stays as a 40%
  ghost, a copy drawn as the lifted card (its 2px edge, turn and shadow) follows the pointer, and
  the dashed `--primary` slot, at least 66px and as tall as the card, opens where it lands, in
  place of an empty column's line. While the card is over a column, the count, the over-limit line
  and the edge read as with the card there (the keyboard's preview), so the source column counts
  one less than the page's, which draws "Waiting" at 3 with the ghost in it (an owner item).
  Because the card is the handle, text in a card cannot be selected by a mouse (an owner item,
  with the whole card as the handle). A press starts no drag on a caller's control: a native
  control, a `label`, an `audio` or a `video`, a `summary`, an editable region, anything with a
  `tabindex` and anything with a widget role (`button`, `link`, `checkbox`, `radio`, `switch`,
  `tab`, `menuitem`, `option`, `slider`, `spinbutton`, `textbox`, `combobox`), focusable or not;
  the click that opens a card reads the same list.
  A carry by keyboard still moves the card itself, lifted, into its new place, which the page did
  not draw (its "Not shown" line).
- **A press on a card opens it**, as Enter does (`open` / `onCardOpen`), and a press on the carried
  card drops it. The brief names Enter only; a pointer user opens a card this way and drags it by
  the card or its grip.
- **Enter drops a carried card as Space does**, as in the sortable list.
- **The collapse button comes after the cards in the DOM**, placed at the header's end
  (`absolute end-2.5 top-2.5`, with `pe-8` kept free in the header), so the tab order is the card
  stop and then the button, as the brief orders it, while a screen reader reads the heading and
  the count first.
- **The count is drawn `aria-hidden` beside a hidden name** ("Cards: 5, limit 4"), not named with
  `aria-label` on a `span`, which a generic element does not take.
- **The refusal is announced in a second live region**, `role="alert"` (`board-alert`), beside the
  polite one, because a region's politeness cannot be switched reliably while it is in the page.
- **The column takes `shrink-0`**, so its fixed width holds in the scrolling row.
- **The focused carried card shows the recipe ring** (`--ring` with its gap) over the lifted 2px
  `--primary` edge, because the card is the focus target; the turn and the deeper shadow say it is
  lifted.
- **Two label keys beyond the brief**: `boardRefusedLine`, the drawn line ("#1045 cannot go here:
  it has no parts on order.", the page's words), and `boardInstructions`, the hidden description of
  every card.
- **A move into an over-limit column is announced on every step inside it**, not only on entering,
  so a person who carries a card down a full column still hears that it is full.
- **Every card draws a grip the page does not** (the fix wave's ruling on what a card is to a
  screen reader, an owner item): a `button` named "Move #1045" (`boardHandle`), before the
  caller's content, drawn as the sortable list draws its handle (24px tall, 20px wide,
  `--muted-foreground`, the recipe's outset ring inside the card's padding). It is not a tab stop,
  the card is; a press or Space or Enter on it lifts and drops the card, so a screen reader in
  browse mode or on a touch screen, which turns Space on a list item into a click, can move a card.
  The card's own press still opens it. The card shell is a flex row for it (`flex items-start
gap-1`), and the caller's content keeps its grid with `gap-1.5` in a wrapper.
- **A control the caller puts in a card keeps its own keys and presses**; the card acts only on a
  key or press aimed at itself or its grip.
- **ArrowLeft and ArrowRight follow the reading direction**: in a right-to-left board ArrowLeft
  goes to the next column.

## RepeatableRows and KeyValueRows (`stage-3b-inputs.html`, "RepeatableRows")

Shipped in both packages as the family `repeatable-rows` (`RepeatableRows`, `KeyValueRows`, types
`RepeatableRowsColumn`, `RepeatableRowsField`, `RepeatableRowsParse`, `RowErrors`, `KeyValueRow`),
in the barrel, with a new `Trash2Icon` in the icon door of both packages. The header and every row
are one grid template (the handle's `1.5rem` with `reorder`, the columns' tracks, the move pair's
`3.125rem` with `moveButtons`, `2rem` for the remove button), each fixed track written from
`RR_TRACK` as a custom property with that length as its fallback, which `control-size.css` sets to
`3rem`, `6.125rem` and `3rem` under the touch size; the headings are hidden from assistive
technology, and every control is named by its column and its row instead. The text view is
alternative A, the segmented switch (OD16).

**Contract.** No new entry. The headings, the count and the empty line are `--muted-foreground`
on the page or a card, a field message `--destructive` there, the switch is `SegmentedChoice`'s
pairing and the empty state's dashed edge is the recorded `--border` entry.

**Where it departs from the mockup and from the brief.**

- **The view switch sits at the top of the family's own box**, at its end, not beside the field's
  label: a family cannot reach into the `FormField` that holds it.
- **A row's caller-drawn controls are the row grid's items** (a `display: contents` wrapper), so a
  field message is placed under its own column on the row's second line and a row message spans the
  row below it.
- **A row message alone does not set `aria-invalid`**: it joins every control's description, and
  only a field entry marks a control invalid.
- **Remove moves the focus to the remove button of the row that took the removed one's place**
  (the same column of that row), else the row above's, else the add button; at `min`, where the
  remove buttons are disabled, to that row's first control.
- **The row's name in the announcements and the reorder handle is appended after a colon** to the
  label contract's line ("Row 3 removed: Chain"), not a second key per line, as the brief writes
  the added and removed lines. Two keys beyond the brief name a control and a handle:
  `repeatableRowsFieldName` ("{column}, row {index}") and `repeatableRowsReorder`.
- **The count says "{count} of {max}" only when there is a `max`**; a `min` alone draws no count.
- **`validate` runs over every row on screen, empty ones included**, in screen order, so its
  answers line up with the rows the person sees.
- **The handle carries `aria-pressed`**, as the sortable list's, and moves the row with that
  family's keyboard and announcements.
- **A pointer drags a row by the handle in the sortable list's look** (the page's "Not shown"
  line): the 40% ghost, the 2px `--primary` line with its dot, here in the middle of the 8px gap
  under the row it lands after (over the first row when it lands first), and a copy of the row on
  `bg-card` with the sortable list's lifted edge and shadow and a grip glyph. The handle takes
  `cursor-grab`, `touch-manipulation`, `select-none` and no touch callout.
- **The text view writes the value, not the drafts**: an empty draft row is left out of the text.

**Additions (2026-12-18): a details line and server errors per row.** Both reuse a look the family
already draws; no new ink, ground or edge, so **Contract. No new entry.** above still holds.

- **The `details` slot** (React `renderDetails`) draws a line under a row's cells with the `row`
  slot's props, spanning the cell columns only (`2 / 2 + columns` with `reorder`, else
  `1 / 1 + columns`), not the handle or remove tracks. It carries no chrome, only
  `RR_DETAILS = 'empty:hidden'`, so a row whose details draw nothing adds no line and no gap, and
  `data-slot="repeatable-rows-details"`. It is drawn after the field messages and before the row's
  own message, and only when the slot is given. `field(key, label)` takes an optional name for a
  control that is not a column; without it the key names the control, as before.
- **A details control's messages** (a key that is not a column) are drawn under the details line,
  one `RR_ERROR` line each, `data-slot="repeatable-rows-detail-error"`, with the id the control's
  `aria-describedby` already names, in the order of the merged entry's keys. **Only when the
  `details` slot is given** (controller's ruling, the owner may change it): without it such a key
  still marks its control and names an id nothing draws, as before. They are drawn under the line,
  not placed by the caller beside each control: there is no `message(key)` slot prop (controller's
  ruling, the owner may change it).
- **`errors`** takes `RowErrors` per row, keyed by the row's index in the value (empty rows not
  counted unless `keepEmpty`), or by `rowKey(row)` when given, a string or a number compared as
  text; a key that matches no row is ignored. The messages are drawn and wired exactly as `validate`'s, and are not announced.
- **A message stays until its row changes.** A new `errors` object, by identity, takes a snapshot
  against the rows the same update's value leaves (controller's ruling, the owner may change it): each
  entry is kept with its row's value, travels with the row through a move, and is dropped for good
  once the row leaves or its value changes (an edit, a parent's change, the text view). The same
  object given again shows nothing; a new object with equal content shows its messages again.
- **`validate` wins** per row and field over the server's message; the row message is
  `validate`'s when it gives one, else the server's.
- **The pointer copy stays a picture of the cells only**: the details line and its messages are
  not in it.
- **`KeyValueRows` takes none of `errors`, `rowKey` and the details line** (controller's ruling):
  the React props omit them, and the Vue component keeps them out of the attributes it hands on.
- **Move buttons (2026-12-19)**, built from `stage-13-repeatable-rows-move.html` ("Stage 13:
  repeatable rows move buttons, as built" below). `moveButtons`, default `false`, with or without
  `reorder`, draws a `repeatable-rows-move` span (`RR_MOVE`, `flex h-8 items-center gap-0.5`)
  between the cells and the remove button: two ghost `icon-xs` buttons, `ChevronUpIcon` and
  `ChevronDownIcon` with `RR_ICON` (16px at both sizes). Up is disabled on the first row on screen
  and down on the last, both under `disabled`. Their names are `repeatableRowsMoveUp` and
  `repeatableRowsMoveDown` with the row's name after a colon ("Move row 2 up: Chain"). A press
  ends a carry first, finds the row by its key in the real order, moves it one place (an empty row
  too, in screen order), says the sortable list's "Position N of M." and keeps the focus on the same
  button, or on its twin at an end; a server message travels with its row. The header and the
  pointer copy take an empty cell in the move track. Under the touch size the tracks read the
  custom properties above and the pair's box takes `min-height: 3rem`. `KeyValueRows` refuses the
  prop: the Vue component keeps `moveButtons` out of the attributes it hands on, the React props
  omit it from the type. **Contract. No new entry.** above still holds: the chevrons are the ghost
  button's `--foreground` at rest on the page or a card, and on its opaque `--muted` under the
  pointer in light, three existing pairs whose sites now name the pair.

## Files and time (stage 3d, `stage-3d-additions.html`, 2026-12-10)

- **The pending frame's words are `--foreground`** (`FilePreview`, a fix, OD15). They were
  `--muted-foreground` on the `--muted` well, 4.34 in kingfisher light (5.84 5.13 6.21 5.09 6.56
  in the other five); `--foreground` on `--muted` is the gated neutral pair and reads 18.16 14.49
  16.31 12.18 15.96 12.58 (house order, `contrast.ts`). The dashed `--muted-foreground` edge stays.
- **`FilePreview` sizes** (`size`, default `md`, OD6): `sm` `size-10 rounded-[6px]` (round
  `size-8`), `md` today's strings unchanged, `lg` `h-[240px] w-[180px] rounded-[10px]` (round
  `size-[120px]`). At `sm` the pending frame is the spinner alone at 16px, `role="img"` named by
  `label`, and **draws no dashed edge**, as the mockup's readout row draws it (`border:0`).
- **A file with no picture draws its type** (`name`, `type`): the name's extension in capitals
  when it is a short word, else the MIME subtype (core's `fileTypeLabel`, extension first since
  the fix wave), in `--foreground` on the `--muted` well. **At `md` and `lg` the page wins** (fix
  wave, ruling 1 reversed): a 22px and a 32px file glyph in `--muted-foreground` above the word,
  11px and 13px bold with `.04em` tracking. **At `sm` the spec's 12px semibold stays**, with no
  glyph, as the page draws it, while the word has at most four letters; a longer word (`WOFF2`)
  and a file no short word names draw the 16px glyph alone, because a five-letter word at 12px is
  about as wide as the 40px frame (read from the font size, not measured in a browser). A stored
  picture of a document is still shown. An image, or a file nothing says is not one, keeps the
  pending frame; a file known to be no image never does. `settled` (fix wave) says no picture is
  coming, so the readout's thumbnail draws the type, or the glyph, for an image with no
  `previewUrl` and at once on a failed load, and never spins for ever.
- **The stored file's readout is variant A** (`FileUpload` `file`, `files`, OD6): card rows above
  the dropzone (`ring-foreground/10 bg-card` with `ring-1`, the card's panel edge), each a `sm`
  `FilePreview` (`aria-hidden`), the name cut with an ellipsis, a line with the type and size, and
  "Open" and "Download" in `--primary-on-wash` drawn plain on the card, then the `actions` slot and
  a ghost `icon-sm` remove button. The dropzone below goes slim (`px-3.5 py-2.5`) and, with one
  stored file, says `uploadReplace` beside the upload arrow. Four glyphs joined the internal icon
  door for it (external link, download, upload, trash), with the paths of the icon set the door
  already draws from. **Fix wave:** the size is core's `formatBytes`, decimal units, as the page
  writes it ("1.2 MB", "84 kB"), where the first build took the spec's whole megabytes rounded
  up; a thumbnail whose `previewUrl` is `null` spins and the second line starts with
  `uploadPreviewPending`, as the page's pending row draws it, while one with no `previewUrl`, or
  one that fails to load, draws the type at once (`settled`). Remove takes the recipe's disabled
  look under `disabled`, `loading` and `uploading`; Open and Download stay. The name is shown
  without direction controls, inside `<bdi>`, and whole in its `title`. Inks: the name is the
  `--card-foreground` on `--card` entry, the type line the `--muted-foreground` on `--card` entry,
  the `sm` well the recorded `--muted` against `--card` indicator, each now naming this site; the
  type glyph is `--muted-foreground` on the `--muted` well, a graphic at 3:1, which reads 4.34
  5.84 5.13 6.21 5.09 6.56 by hand (the shipped pending label's figures) and has no entry on this
  branch (`main`'s `--muted-foreground` against `--muted` indicator takes the site at the merge).
- **Uploading is variant A, at full strength** (OD6): no fade, `cursor-progress`, the tile's
  glyph replaced by the pending frame's spinner at 20px (`border-border border-t-primary`), the
  hover accent off; `aria-busy` and `aria-disabled` as before. `loading` keeps its fade and wins
  when both are set. **The arc is not a contract entry** (fix wave): it is a mark, not text, so
  its floor is the 3:1 of a non-text indicator, and its ground (10% `--primary` over the 50%
  `--muted` dropzone over the page) is washed twice, which an indicator cannot spell. By hand on
  the indicator path, the ink at full strength against the ground as drawn, read raw: **7.59 9.67
  7.87 5.35 4.83 6.27** (house order), 4.83 at worst in noix light against 3:1; over a card
  instead of the page 7.59 8.89 7.87 5.07 4.83 5.87. The first build held it as a pair over
  opaque `--muted` at 4.5 (7.26 8.03 7.55 4.71 4.64 5.41), a ground the component does not draw.
- **The calendar's Clear darkens on hover** (`CalendarPanel`, a fix, OD16): the footer button
  takes a 10% `--primary` wash under the pointer, and Clear's resting `--muted-foreground` read
  **4.00** 5.59 4.76 6.13 4.81 6.44 on it (house order, `contrast.ts`, over `--popover`), under
  4.5 in kingfisher light. It now names `hover:text-foreground` beside its resting ink, an enforced
  pair at 16.72 13.88 15.15 12.02 15.10 12.35. Today keeps `text-primary`, unchanged, and the
  resting Clear is the gated `--muted-foreground` on `--popover` entry.
- **The time picker's footer is variant A, opt-in** (`footer`, default `false`, OD8, where the
  page proposes it always): a `--border` rule, then Clear at the start and Done at the end, in the
  calendar footer's button string restated (`hover:bg-primary/10`, `text-xs font-semibold`, the
  inset ring). Clear is `text-muted-foreground hover:text-foreground` and is not drawn on a required
  field; Done is `text-primary`, pushed to the end with `ms-auto` so it stays there alone. Focus
  order: the columns' one stop, Clear, Done; the engine's loop takes Tab on Done. Contract, house
  order: Done plain on `--popover` 9.34 12.12 9.65 6.46 5.79 7.51 (the calendar's Today too, which
  nothing measured), Done on its hover 7.89 9.80 8.21 5.50 5.03 6.36; Clear's two are the calendar's
  entries. Without `footer` the panel is the two columns, pinned by a snapshot in both packages.
- **The crop dialog's "Use as is"** (`allowOriginal`, default `false`, OD7): an `outline` button
  between Cancel and Apply, drawn only with a free ratio and no variants, described by a hidden
  sentence (`cropUseOriginalHint`, `sr-only`, through `aria-describedby`). **Departure from the
  page, for the owner** (fix wave): while the picture is turned or mirrored the same sentence is
  shown, a muted 12px line under the footer's buttons (`order-last basis-full text-end`), because
  Use as is then drops what the stage shows and the page gave a sighted person no word for it;
  at rest it stays `sr-only`. Its ink is the gated `--muted-foreground` on `--popover` entry. It emits
  `apply-original` with no argument (React `onApplyOriginal`), or with `output="rect"` an
  `apply-rect` of the whole picture with no turn and no mirror; never `apply`. It shares Apply's
  disabled states and the dialog's confirm guard. No new role pairing: the outline button on the
  dialog's panel is the existing Cancel's look.

## FormField: optional, the marker's ink, a faded label (`stage-3b-inputs.html`, "FormField")

Built as the page's recommendations, the marker alternative A included. `optional` draws
"(optional)" (`formFieldOptional`) after the label in `font-normal text-muted-foreground`, the
page's `.opt`; it is the gated `--muted-foreground` on the page and on a card. The required marker
is `font-semibold` in the label's own ink, not `text-destructive`. `disabled` adds `opacity-50`
to the label; the hint, the note and the error stay at full strength.

The hint stays beside an error, as the page's alternative A for that pairing draws it (the
owner's decision, 2026-12-09): the hint above the error, both named by `aria-describedby`, hint
first, the error still the alert. **This changes what a field with both renders**: until this
release the error replaced the hint. A line for the release notes.

Deviation: the label's gap to its marker is `Label`'s shipped `gap-2` (8px), not the page's own
spacing, because the label is the shipped `Label`.

## SwitchField: the settings row, a disabled reason, no visible label (`stage-3b-inputs.html`, "SwitchField")

Built as the page's alternative A, which is now the default (`side="end"`, the owner's decision
OD8 as the spec recommends it, while no release carries the switch-first row); `side="start"` is
alternative B and draws the first round's row unchanged. The settings row is `grid
grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-0.5 py-3`, with the label `text-sm
leading-5 font-medium`, the description `col-start-1`, the switch `col-start-2 row-start-1`.

- **The row's horizontal padding is the container's**, not the row's: the page's rows carry
  `padding: 12px 14px`, and the family draws only the vertical `py-3`. A stack of rows in a card
  takes the card's padding and its `divide-y divide-border`, as the playground's "Settings row"
  shows.
- **The settings label carries `cursor-pointer`**, which spec SF.1's string leaves out: the page
  draws the whole row with a pointer cursor and the leading row's label already carries it.
- **A row disabled with a reason** fades its switch with `cursor-not-allowed opacity-50`
  (`SWITCH_FIELD_FADED`): the switch is not natively disabled, so its own `disabled:` fade does not
  fire. The reason is a line after the description in the description's look, at full strength.
- No hover fill on the row, as the page decides.
- **The default changed, a line for the release notes**: a `SwitchField` written without `side`
  draws the settings row (switch last, `py-3`, `text-sm`) where the first round drew the switch
  first. No release carries the first round's row; `side="start"` draws it byte for byte.
- **The fix wave:** a row with no visible label, no description and no reason is the switch alone
  (`inline-flex`, no grid, no padding), as the page's card header draws it. The settings row
  with a label carries `cursor-pointer`, a disabled one `cursor-not-allowed`, on the whole row
  as the page's `.swf` and `.swf.dis` do; the leading row keeps its base classes. A switch faded
  by a reason takes its half on the track's colour and the thumb (`bg-muted-foreground/50`,
  `data-[state=checked]:bg-primary/50`, `*:opacity-50`), not on the button, so its focus ring
  stays at full strength where the page fades the whole `.sw2`. A reason wins over `disabled`.

## DurationField (`stage-3b-inputs.html`, "DurationField and MoneyField")

Built as the page's alternative B, the reading while typing (OD15 as the spec proposes it): while
the input has focus and its text reads as a duration it would write differently, the unit beside
it reads `= 1:30 h`, hidden from assistive technology. The box is spec NF.1's, restated in
`duration-field/fieldBoxClasses.ts`.

- **The box keeps `Input`'s `text-base md:text-sm`**, where NF.1 writes `text-sm`: the binding rule
  says the box is `Input`'s class string, and the larger phone size is what keeps a phone browser
  from zooming into the field on focus.
- **The name is "Labour time hours and minutes"**, without the page's comma: the hidden unit is a
  node `aria-labelledby` appends, and the name computation joins referenced nodes with a space.
  A comma written into the label key would also stand in the description, where the unit is
  joined when no label references the field.
- **No `locale` prop.** The plan lists one, but every form the field reads and writes is the same
  in every language and its wording comes from the label contract, so the prop would change
  nothing. It arrives the day a form depends on the language.
- **The status line under the box** is `text-muted-foreground text-xs` and drawn only after a
  rounding, until the next edit; the page draws it in the hint's place, and the field draws it in
  its own root, under the box, so a `FormField` hint stays where it is.
- **One polite live region per field** (fix wave) says what the two visible lines say, which the
  first build drew for sighted users only: the rounding when a commit makes it, the reading while
  typing once the typing pauses for 700 ms. It is `sr-only` and there from the first render.
- **A focused invalid box draws the focus ring over the full destructive edge**, as the money
  field's does (below).
- Two pairs join the contract for the unit and the placeholder on the field's ground, over the page
  and over a card: 4.73 7.04 5.60 6.95 5.54 7.23 and 4.73 6.14 5.60 6.46 5.54 6.65, the gate's own;
  the page wrote 4.74 7.07 and 6.23 for three of them, from its own compositing.

## MoneyField (`stage-3b-inputs.html`, "DurationField and MoneyField")

The duration field's box, restated in `money-field/fieldBoxClasses.ts`, with the currency's mark
as the adornment on the side the locale puts it (de-DE after the number, en-GB before it) and no
reading while typing, as OD15 proposes: the number is the number.

- **The currency's name is `Intl.DisplayNames`'s**, "Euro", not the page's plural "euros": the
  name is "Price Euro", read from the runtime's own data for every currency rather than a
  wording table this repository would have to keep. A runtime with no name gives the code.
- **The limit in a refusal carries its mark**, written whole by core's `formatMoneyAmount`
  (`At most 500,00 €.`), so the message reads as an amount out of context. The spec's `{amount}`
  does not say which form; the bare number would read as a count.
- **The locale is read from the document during setup**, as the date fields read it, and not on
  mount: a mount-time read would draw the first frame in the fallback locale and then rewrite it.
- **A negative takes U+2212 and no colour**, as MF.3 says; the field never colours a credit.
- The ground pairs are the duration field's two; this family adds no contract entry.
- **A focused invalid box draws the page's `.fb.inv.fv`**: the recipe's focus ring (2px over a 2px
  gap of `--ring`) and the full-strength destructive edge, not the halo. The ring is restated one
  variant deeper (`aria-invalid:focus-within:`, and its `dark:` twin), as the radio group does;
  `fieldBoxCascade.test.ts` resolves it in both rule orders, light and dark.
- **The prefix mark sits at the box's start edge**, where the page puts `£` beside the number
  (`.ad.pre{margin-left:auto}`). Closing it needs the input sized to its content; recorded, not
  built.
- **A read-only field has no look of its own**, where the page draws `.fb.ro` dashed. It writes
  nothing on a blur, as every untouched field does.
- **Minor digits are ISO 4217's** (fix wave): HUF writes `15.000,00`, where `Intl` alone writes
  `15.000`; `fractionDigits` overrides per field.

## Blocking screen (`stage-3c-page-and-shell.html`, "Blocking screens")

Shipped in both packages as the page draws it, in both forms (the owner's decisions of 2026-12-09:
overlay A, the page as B's form, the rung at 70). `mode="page"` (the default) is `.x-full`: a `main`
on `--background`, `min-h-svh`, the content centred with no gap between its parts (each joint is
the part's own margin, as `.x-full` draws it: 8px under the tile, the message 6px under the title
and capped at `44ch` at its own 14px, the status line 14px under it, the action 14px under that),
the title an `h1` at 22px and 700, the message 14px and the status line 12.5px with tabular
figures, both `--muted-foreground`. `mode="overlay"` is `.x-blk` over `.x-scrim.strong` with `.x-pnl.x-blkc`:
`fixed inset-0 z-70`, a `bg-black/55` scrim with a 3px blur, and the dialog's panel look
(`--popover`, the `--foreground/10` ring, `rounded-2xl`, `shadow-xl`) at 380px, the title an `h2`
at 17px, the message 13.5px at `max-w-[36ch]`. Both draw the 44px tile (`.x-mark`) in
`stateToneClasses[tone]` with WifiOff (warning) or Info (info, the default), or, for the neutral
tile, `--muted` under a still LoaderCircle in `--muted-foreground`, as the page draws the
reconnecting tile; or the `logo` slot in its place (`.x-logo`, an image capped at 40px).
`statusSpinner` draws the shipped `Spinner` at 14px (`size="sm"`) in `text-primary` before the
status line, as the page draws it beside "Trying again in 12 s". `busy` keeps the action mounted
(the caller's `Button` takes `loading`), and draws the shipped `Spinner` at 28px in `text-primary`
only where there is no action.

The overlay is an `alertdialog`, `aria-modal`, named by the title and described by the message,
with no close button and no Escape. Core's `blockDocument` holds the page: every other child of
the body `inert` (and any that arrives later), Escape taken in the capture phase on `window`, Tab
wrapped inside the panel, focus on the action or the panel once, when it is put up, and back to
where it was on lifting (without scrolling). Nothing the caller changes while it is up moves the
focus, so an automatic probe does not have the alertdialog read again; a focus that left the panel
altogether is brought back. The layer is `pointer-events-auto`, because a modal dialog, menu or
select under it has set `pointer-events: none` on the body. Holds stack (a second overlay over the
first); lifted in either order, two end with the focus where it was before the first, when that
element is still in the document and can take it. The status region (`announce`) is polite and exists before it has text; in the overlay
form it sits beside the layer, outside the hold, and stays while `open` is false. Each time `busy`
turns on under unchanged words, the family empties the region and writes them again 100 ms later,
so "Reconnecting…" is heard once per attempt with a caller that never clears it.

**Contract.** One new pair, from the fix wave: the overlay's title and logo draw the panel's own
`--popover-foreground` on `--popover`, which no entry held (nor `--foreground` on `--popover`, nor
any dialog's title), now the fifty-third of `pairs`, enforced at 4.5: 19.79 17.17 17.80 14.11
17.39 14.59 in house order, graphite dark the thinnest, on the gate's pair path. The overlay's
message and status are pair P1 (`--muted-foreground` on `--popover`), whose site already named
the family; the page form's are `--muted-foreground` on `--background`, and both spinners' arcs
are the `--primary` indicator against the page and against `--popover`; the family's site is on
those three. The neutral tile's glyph is the enforced `--muted-foreground` against `--muted`
indicator (4.35 at worst), whose site now names the family. The other tiles' tones are the stage 2
tone entries over the page and a popover. The panel's edge is the `--foreground/10` ring, here
over a scrim rather than the page, which no row measures (`docs/residuals.md`).

**Where it departs from the page.**

- **`busy` does not replace the action.** The page's "while a retry runs" draws the 28px spinner
  in the action's place. Swapping the control out moved the focus twice on every probe, so a
  screen reader read the alertdialog again every few seconds; the fix wave keeps the action
  mounted and its `Button` shows `loading`. The large spinner is drawn only where there is no
  action, which is the page's drawing (that panel has none), at the action's margin, not 4px.
- **The small spinner's track** is the `Spinner`'s own, its arc at 25% of the ink, where the page
  draws a `--muted` ring under a `--primary` arc; the arc is `--primary`, as drawn.
- **The overlay's title is an `h2`** by default (`titleAs`), the page form's an `h1`; the page
  draws an `h4` at 17px inside a mockup that already has its headings.
- **A logo in the overlay** takes the panel's `--popover-foreground`, the title's ink and the
  panel's own (`.x-pnl`'s), now held by the pair above; the page draws the logo in the page form
  only.
- **`open`** is not in the spec: it keeps the status region mounted while the overlay is lifted,
  so "Connected" is heard after it, as the page's keyboard notes ask.
- **Not drawn by the page and not built:** a scroll lock under the overlay (the wheel and a touch
  drag chain to the page, and Space or PageDown with the panel focused scroll it too, visibly
  under the 3px blur), and the overlay at phone width (the panel is `max-w-full` inside 20px of
  padding).

## RichEditor: mentions, a table menu and uploads (2026-12-10)

Built from the approved stage 3 additions page (`stage-3d-additions.html`, "Rich editor").

- **The mention list** is the menu panel (`menuPanelClass`) with menu rows: a 22px round
  `RecordAvatar`, the name, a second line in the menu hint's ink, and a hint footer at 11px. It is
  placed by the suggestion library at the caret, not by the popover shell, because the focus stays
  in the text. The atom is the info tone: `--primary-on-wash` on a 10% `--primary` wash, weight 600.
- **The table menu** is the shipped `Menu`, on one toolbar button after the built-in groups behind
  a separator; the toolbar wraps when it is there. The size grid is 6 × 6 cells of 16px with a 3px
  gap; the cells up to the pointed one take a 10% `--primary` wash and a `--primary` edge, and the
  readout under the grid is `3 × 2`. A table's header row is a 50% `--muted` wash at weight 600; a
  selected cell takes a 10% `--primary` wash and a 2px `--primary` inset ring.
- **The upload block** is a 40% `--muted` block with a 20px spinner (a `--primary` arc on a
  `--border` ring, still under reduced motion), the file's name, a 4px bar on the `--muted` track
  and a cancel button; a failed one is the danger tone's wash and edge with the reason, Try again
  and Remove. Deviation: the spinner's arc is measured against full `--muted` (the toast track's
  entry), the lower bound of its 40% block, because an indicator's ground cannot be a wash.
- **A preset that cannot be loaded** draws no look of its own. Rule (fix wave 2): the editor is
  built without the presets and read-only, and is made editable only when the value round-trips
  through the plain schema unchanged (its HTML read back equals the value, both read through the
  same HTML parser). Otherwise it stays read-only, its toolbar disabled (`opacity-50`, the
  control-state recipe), shows what the plain schema can draw and reports no value change, so a
  stored mention, table or picture is never saved away. `preset-error` / `onPresetError` is
  called once either way. While the presets load there is no editable area and nothing is
  reported.
- **Where the mention list goes**: it keeps the library's `bottom-start` with `flip`, and adds a
  shift of the family's own (`keepInViewport`, 8px from the viewport's side edges), because the
  panel is 256px wide whatever the caret's distance from the edge.

## CodeEditor: diagnostics, a problem list, a Tab hint and a code-surface fallback (2026-12-10)

Built from the approved stage 3 additions page (`stage-3d-additions.html`, "Code editor").

- **The marks** are the lint library's, restyled on the code surface: a 16px column before the
  line numbers (`Prec.highest`), a cross for an error in `--syntax-invalid`, a triangle for a
  warning in `--syntax-attribute`, a circle for a hint in `--syntax-meta`, and a wavy underline
  under the span in the same role. The hover tooltip takes the shipped tooltip's colours.
- **The problem list** sits at the foot of the surface, on `--code-surface` behind a 15% rule of
  the code ink, in 12px mono: the mark, `line:column` in the 55% ink, then the message. Each row
  is a `type="button"` whose name is the whole sentence; a press moves the caret and focuses the
  editor. A row under the pointer takes a 10% wash of the code ink.
- **The Tab hint** is a line in the surface's lower right corner while the editor has the focus,
  in the 55% ink, with the keys as chips (`--code-foreground` on a 10% wash of itself). The
  content gets 26px of room at its foot so the hint covers no text.
- **The fallback text area** now draws on `--code-surface` in `--code-foreground`, with its caret
  in the same ink and its placeholder at 55%, instead of the text field's look.

Deviations: the hint is off by default (`tabHint="none"`), because the editor does not take Tab
itself; the page shows it on, beside an editor given Tab indentation.

## Comments: events in the thread and attachment boxes (2026-12-10)

Built from the approved stage 3 additions page (`stage-3d-additions.html`, "Comments").

- **The event row**: the 24px tone marker (the tone's 10% wash under its on-wash ink, `--muted`
  under `--foreground` for `neutral`) centred in the avatar's 34px column, a 13px glyph or a 6px
  dot in it, the actor at weight 600, the text, and the time at the row's end in a message's
  timestamp classes. 12.5px, one line that wraps. No answers, no actions, no tab stop.
- **A state change** is the caller's content through the `event` slot (two `Badge`s and an arrow,
  with a hidden "to"), not a field; the page shows it.
- **Attachments, variant A**: `CommentAttachments` (a `ul`, flex-wrap, 10px gap) of
  `CommentAttachment` boxes: 1px `--border`, 8px radius, 6 × 10 × 6 × 8 padding, at most 280px, a
  28px picture or a 16px file glyph in `--muted-foreground`, the name as a cut link in
  `--primary-on-wash` at weight 600 with a 3px underline offset, the size in 11px muted tabular
  figures.
- **The mention atom** in a message body wears the rich editor's mention utilities.

Deviations: the size is formatted in decimal units with a point (`1.2 MB`) in every locale; the
default marker glyph is a dot, the page's glyphs are the caller's through `event-icon`.

## Search field (`stage-3c-page-and-shell.html`, "Filter bar parts")

The owner approved the page's look (O6). `SearchField` is the page's `.x-sf`, shipped as its own
family in both packages and usable anywhere: a `type="search"` input in a box drawn with the
shipped `Input` recipe (the resting `--muted-foreground` edge, `dark:bg-input/30`, the focus ring
and its gap behind `focus-within:` as `Combobox` writes it, the invalid edge and halo, and
`opacity-50` while disabled), `h-8`, `ps-[9px] pe-1`, 13px text. The leading glyph is the `icon`
slot, the magnifier by default, at 15px in `--muted-foreground`; the clear button is the copy
field's 24px ghost button (`size="icon-xs"`, `text-muted-foreground hover:text-foreground`) with
`XIcon` at 13px, drawn only while there is text and named by `searchFieldClear`. No contract
entry: every ink and edge is one `Input` and the copy field already draw.

**Where it departs from the page.**

- **The box is `w-full`**, as `Input` is, not the page's fixed 260px: a field fills what holds it,
  and the page's own "outside a table" and phone drawings fill their space. The playground gives
  the stand-alone fields `class="w-[260px]"`; the filter bar sizes its search slot itself.
- **The edge's second focus cue, `focus-within:border-ring`, is left off an invalid box**, so the
  invalid edge survives focus whatever order the two rules are emitted in, and the recipe's ring
  is restated one variant deeper (`aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring
dark:aria-invalid:focus-within:ring-ring`), so an invalid box that holds focus draws the
  full-strength destructive edge and the focus ring over the halo, in both modes and whatever the
  order of the rules (`searchFieldCascade.test` compiles it both ways). The page draws no focused
  invalid field. `Input` and `Combobox` still draw the halo over the ring there (an owner item).
- **A read-only field has no clear button**, and Escape on it is left to whatever holds the field.
- **The browser's own cancel glyph of a search input is hidden**
  (`[&::-webkit-search-cancel-button]:appearance-none`), so it does not stand beside the clear
  button. The page does not draw it.
- **The glyph is wrapped in a span** (`inline-flex shrink-0 [&_svg]:size-[15px]`), so a glyph the
  caller gives is drawn at the same size as the magnifier.

## Filter bar, active filters and result count (`stage-3c-page-and-shell.html`, "Filter bar parts")

The owner approved the page's look, with alternative A for the second row (O6). Three parts in one
family, in both packages. `FilterBar` is the page's `.x-fb` and `.x-fb2`: a `role="search"` root
named by `label`, a first row `flex flex-wrap items-center gap-2 px-3 py-2.5` holding the `search`
slot (`searchWidth` wide, the page's 260px by default), the default slot (quick filters, the
shipped toggle `Chip`, and the shipped filter and column menus) and `actions` (`ms-auto flex
items-center gap-2`), and a second row `flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 pb-2.5`
holding the `active` slot (the pills), "Reset filters" and the bar's own `role="status"` region
with the `count` slot in it. The row takes room only while `active` or `count` renders something
(`flex` and nothing else while it holds the empty region), and the region is mounted with the bar,
so the first count is a change inside a region already there.
Below `foldBelow` (`md`) the first row keeps the search field and an outline `sm` "Filter" button
with `FilterIcon` and, while `activeCount` is above zero, the count in the page's `.x-n` pill
(`bg-primary text-primary-foreground min-w-[18px] rounded-full px-[5px] text-center text-[10.5px]
leading-4 font-bold`) and in its name. `ActiveFilters` draws each filter as the shipped removable
`Chip` in the neutral tone with `class="border-border max-w-[24ch]"`. The bar draws "Reset filters"
while `active` renders something, as the page's `.lk`: `--primary-on-wash` at 12.5px, weight 600,
always underlined (`underline-offset-3`), with the recipe's focus ring. `ResultCount` is the
page's `.x-cnt`: `text-muted-foreground ms-auto text-[12.5px] tabular-nums`, the shown number
`text-foreground font-semibold`; in the bar's `count` it is the region's plain text. No contract entry: the pill is the primary pair,
the chip and the count's inks are gated already, and `--primary-on-wash` is gated plain on the page
and on a card.

**Where it departs from the page.**

- **The pill's value is not drawn at weight 600** (C33.4): the chip's label is one string, so the
  caller writes "Mechanic: Pavel Idris" and the pill draws it in one weight.
- **The build departs from the spec (C33.3) to follow the page on the folded bar.** The spec puts
  the default slot, the actions and the whole second row in the region; the page draws the count
  and Reset under the folded first row, outside the region, open or shut, and only the filters and
  the pills inside it. The page wins (a ruling of the fix wave, for the owner to confirm): a line
  under the first row, under the region when it is open, draws the status region with the count
  first and Reset after it (`ms-auto`), and only the pills fold. Reset moved from `ActiveFilters`
  to the bar so it can stand outside the region. The region is `grid gap-2.5 px-3 pt-0.5 pb-3`,
  its rows `flex flex-wrap items-center gap-2`, without the page's rule under it, and it holds the
  actions, which the page's folded drawing does not draw at all (the spec's place for them).
- **The search slot is sized by the bar**: `searchWidth` (260px by default, the page's A/B bars
  draw 180px) with `max-w-full` on a wide bar, `min-w-0 flex-1` on a folded one, because the field
  itself is `w-full`.
- **The open Filter button takes the outline button's own expanded look** (`aria-expanded`), not
  the page's `--muted` fill drawn by hand; they are the same where the variant draws one.
- **The first row draws no hairline** between the quick filters and the menus: the page's `.x-vr`
  is a part the plan does not name.
- **Reset is drawn as the page's links**: weight 600 and underlined at rest, not the plan's weight
  500 underlined on hover.
- **Focus.** A pill that goes while focus is on it, by its button or because the page dropped it,
  hands focus to the next pill, else the previous one (the chip's own rule), else to Reset, the same
  in both packages; when the pills and Reset go, to the first input of the `search` slot.

## Section nav (`stage-3c-page-and-shell.html`, "SectionNav")

Shipped as the page draws alternative A (O5) in both packages: a `nav` named "On this page" (the
label contract's `sectionNavLabel`) with the same words as its heading (`text-[11px] font-bold
tracking-[0.08em] uppercase`, `--muted-foreground`), and a list hanging off a 2px `--border` rule
(`border-s-2`). The current entry takes a 2px `--primary` bar on the rule (`-ms-0.5` and its own
`border-s-2`), `--foreground` and weight 600; the rest are `--muted-foreground`, `--foreground` on
hover. A badge is the shipped `Badge` in its tone at the row's end. Below `lg` the nav is one 36px
button in the flow ("On this page: Brakes", the prefix in `--muted-foreground`, the section at
weight 600, a trailing `CaretGlyph`) that opens the shipped menu with the sections as radio rows.
The button starts with the page's note glyph (`FileTextIcon`, the icon family's page with a folded
corner and two lines, 16px, `--muted-foreground`). The menu opens with the current section's row
highlighted and focused, by key and by pointer alike, as the page's open sample draws it.

No contract change. A row's badge sits on an opaque `bg-popover` ground in the badge's shape
(`rounded-full`), so on a highlighted row its wash is still read over `--popover`, which the
badge tones' existing popover entries hold, and never over the row's `--accent`.

**Where it departs from the page.**

- **The section's name on the narrow button is weight 600**, where the page writes a `<b>` (700):
  600 is the current entry's weight in the wide form, so the two forms say "current" alike.
- **The narrow menu's highlighted row** is the menu's own `--accent` row with its inset ring, and
  its check is the radio row's tick at the end; the page draws a "current" hint word instead of the
  tick. The tick is what a `MenuRadioItem` draws, and a hint word would need a row shape the menu
  does not have.

## Detail layout (`stage-3c-page-and-shell.html`, "Page parts", "Detail layout")

Shipped as the page draws it (C45.4) in both packages: a grid of a 200px column and the rest
(`grid-cols-[200px_minmax(0,1fr)] items-start gap-7`), the column `sticky` at
`top-[calc(var(--brix-frame-bar-height,0px)+8px)]`, the main column `min-w-0`. Below `stackBelow`
(`lg`) it is `grid grid-cols-[minmax(0,1fr)] gap-4`, the column first, `min-w-0` and not sticky. It draws no colour, so no pairing.

**Where it departs from the page.** The page draws the column at 170px inside its narrower review
cards and at 200px in its own section (`.x-dl`); the family takes the 200px the section names. A
column without content (no slot, or one that renders nothing) is not drawn at all.

## Page header (`stage-3c-page-and-shell.html`, "Page parts", "Page header")

Shipped as the page draws it (C45.2) in both packages: `data-slot="page-head"` (`flex flex-wrap
items-start gap-x-4 gap-y-3`, `p-3.5` on a phone and `px-[18px] py-4` from `sm`) holding
`data-slot="page-identity"` (`basis-full`, so the actions always go under it on a phone, and
`basis-[280px]` from `sm`) and the actions in a `div` with no `data-slot`, so every page rule in
`density.css` takes it unchanged. The back link is 12.5px `--muted-foreground` with a leading left
caret, `--foreground` and underlined on hover; the heading is 19px on a phone and 22px from `sm`,
weight 700, `--foreground`, wrapping anywhere and isolated in a `bdi`; the badges sit beside it in
one line `div`, outside the heading element, as the page draws them; the description 13.5px
`--muted-foreground` at most 70ch. The tabs render under the head inside a wrapper
`data-slot="page-header"`, composed as `Tabs kind="links"` (the page draws links with
`aria-current="page"`), their inline padding the head's at every page density. Every ink is an
entry already (`--muted-foreground` and `--foreground` on the page and on a card), so no contract
change.

**Where it departs from the page.**

- **The density sizes live in the family's own classes as well.** `density.css` names the
  identity's `h1`, so the family gives any `titleAs` the same compact and dense heading size (1rem
  and 0.9375rem), and the head's and the tabs' padding the same values, a second place those
  figures live until Task 20's rules name them (`docs/residuals.md`).

## Settings row and card (`stage-3c-page-and-shell.html`, "Settings row and the save bar")

Shipped as the page draws it (C45.3) in both packages: a row of two columns
(`minmax(0,1fr)` and `minmax(0,1.1fr)`, `gap-x-8`), the label at 13.5px weight 500 and its hint at
12px `--muted-foreground` on the left, the control on the right, `--border` rules between rows,
one column below `sm`. The error is 12px `--destructive` under the control. The card is the shipped
`Card` without its gap and block padding, its heading 15px weight 600. Every ink is an entry
already, so no contract change.

**Where it departs from the page.**

- **The card does not clip.** The page's card is `overflow:hidden`; the family's is
  `overflow-visible`, because a clipping card holds a sticky `SaveBar` in place, and the bar rounds
  its own lower corners instead.
- **The label is a real `<label>`** (the shipped `Label`), where the page draws a `div` with an id;
  the id is kept, so a switch is still named by `aria-labelledby`.
- **The error is `role="alert"`**, as `FormField`'s is, which the page does not say.
- **The line under the label is `hint`, at 12px**, where the page draws it at 12.5px: the prop,
  its `-hint` id suffix and its size are `FormField`'s, so the two families read as one rule.

## Save bar (`stage-3c-page-and-shell.html`, "Settings row and the save bar", alternative A)

Shipped as the page draws alternative A (O7) in both packages: docked as the card's last row,
`sticky bottom-0` on layer 10, `--card` under a `--border` rule with the page's upward shadow and the
card's lower radius. The status is 12.5px `--muted-foreground`: a 7px `--warning` dot and "Unsaved
changes", a small spinner and "Saving…", a `--success` tick and "Saved", a `--destructive` alert
glyph and "Could not save: …" in `--destructive`. The buttons sit at the end: Discard, Save and
close (outline), Save (solid), all `sm`. Every ink and mark is an entry already (`--warning` and
`--success` against a card are enforced indicators), so no contract change.

**Where it departs from the page.**

- **Discard is `ghost`**, as the page draws it, where the plan wrote `outline`.
- **Saved draws no buttons and an error offers Discard and Try again only**, as the page's three
  state samples do; "Save and close" is drawn while dirty and while saving.
- **The root is the region.** The plan describes a wrapper holding a separate bar; the family's root
  is always rendered and takes the region role and the bar's look while shown, so the status line
  is one element in every state and the wrapper adds no box.
- **An error with no reason** reads the label up to its reason ("Could not save"), which the page
  does not draw.
- **While saving, the submits are busy rather than disabled** (`Button`'s `loading`: full strength
  with its spinner, `aria-busy`, presses ignored), so the button pressed keeps the focus; Discard is
  disabled. The page draws the saving sample's buttons faded.
- **"Save and close" is a `type="button"`** that submits the form through a hidden submit button of
  the value `save-close`, so Save is the form's first submit and Enter in a field presses it; the
  drawn order, and the tab order, are the page's.
- **The buttons wrap and end-align** (`flex-wrap justify-end`), so the German labels fit at 375px,
  and the bar pads its foot by `env(safe-area-inset-bottom)`.

## Save bar, always visible (`stage-16-compact-picker-menu-slots-save-bar.html`, S3)

Shipped as the record draws S3 in both packages, with the three recommended choices: `persistent`
draws the bar in every state and, while clean or once "Saved" has cleared, takes no role and no
name and leaves its status line empty; `discardable` (default `!persistent`) draws Discard while
dirty, saving or failed; `secondary` (Vue `#secondary`, React `secondary`) is drawn first in the
row as `data-slot="save-bar-secondary"` (`flex gap-2`), documented as holding `type="button"`
controls only, with a development warning, once per bar, when it holds a submit (S3-1, a native
button with no `type` included); `single` draws one submit, `name="intent" value="save-close"`, so
Enter in a field saves and closes (S3-2), and drops the top shadow (`shadow-none`), the only class
change; Save stays enabled while clean (S3-3). The intent contract is unchanged and documented as
what a form reads (`event.submitter.value`). No new label and no new pairing. Without the new props
both suites pin the markup verbatim, as taken from the component before the change, over eight
cases (the Vue pin with its `<!--v-if-->` placeholders taken out). An `aria-label` you pass names
the root only while it is a region, in both packages (Vue declares it as a prop for that).

**Where it departs from the record.**

- **`single` with `saveAndClose` warns once in development**, as the record's API comment says, and
  draws the one submit.
- **The focus rule for a persistent bar**: when the focused button leaves (Discard, after a save or
  a discard), the focus goes to the first submit still drawn, Save (or `single`'s one submit), with
  the box check and `focus-lost` as before. A bar that is not persistent keeps today's rule (Try
  again after a failure, otherwise the root).
- **`secondary` is drawn only while the bar is drawn**: always with `persistent`, and without it
  only while the bar shows (so beside "Saved" too, which draws no buttons). The record draws the
  slot in persistent samples only.
- **In the dialog sample the record draws the bar at 12px 20px with a 16px lower radius**; the
  shipped `single` keeps the bar's own `px-[18px] pt-2.5` and `rounded-b-xl`, because the record
  names the shadow as the only class change. A dialog passes its own radius (`rounded-b-2xl`), as
  the playground does.

## StatTile toned value (`stage-3d-additions.html`, "StatTile", variant A)

`valueTone` (default `false`) inks the 28px value in the state's tone, drawn plain on the card:
`info` `--primary-on-wash`, `success` `--success-on-wash`, `warning` `--warning-on-wash`, `danger`
`--destructive-on-wash`, and `neutral` `--muted-foreground`, the mockup's all-neutral stale tile.
Without a state the value keeps `--card-foreground`. The badge stays and carries the word. The
three plain on-wash inks on a card are new `pairs` entries; info and neutral reuse the retry
link's and the label's entries. The age of a value is a docblock recipe, not a part: the page's
own 12px clock glyph before a `RelativeTime`, in the detail line.

Deviations: the `summary` size takes no tone, because it sits on the page, where none of these
inks plain is measured (the mockup draws the tile size only); given `valueTone`, it warns once in
development, and the prop's own comment says it is the tile size's. Without the prop every tile draws
the markup it drew before; both suites pin that markup verbatim, as taken from the component
before the change, over twelve cases.

## Callout paragraph gap (`stage-3d-additions.html`, "Callout", a fix)

The body draws `[:where(&>p+p)]:mt-1.5`, 6px between paragraphs, in both variants. A body of one
paragraph renders as before; the only bytes that change in any callout are the body's class,
which gains that one utility (the banner's merge writes it before `not-first:mt-0`). Both suites
pin the base's markup verbatim over seven cases and apply exactly that change to it.

Deviation from the spec's literal utility, `[&_p+p]:mt-1.5` (and `mt-2`, `mt-3` at the larger
sizes), for the owner to confirm. Compiled, that one is `.x p + p`, specificity (0,1,2), which
outranks a margin utility on the paragraph itself (0,1,0): a consumer's own `<p class="mt-3">`,
until then the only way to space a callout's paragraphs, drew 6px. It was also a descendant
selector and reached a `p + p` inside anything nested in the body. The shipped form compiles to
`:where(.x > p + p)`, specificity zero: it still beats the reset (the utilities layer is after
the base layer), loses to any class a consumer writes, and reaches only the body's own
paragraphs. `calloutCascade.test.*` compiles it with the workspace's Tailwind and resolves the
margin in both rule orders. Still spaced: only `p + p`; a list beside a paragraph is not.

## Callout sizes (`stage-3d-additions.html`, "Callout", the size scale)

`size` is `md` (default, the callout as it was), `lg` (15px / 1.5, a 20px glyph, 16 × 18 padding,
8px between paragraphs) or `display` (the body at 22px / 1.4, the title at 28px in the heading
face, a 32px glyph at stroke 2.2, 24 × 28 padding, a 14px radius, 12px between paragraphs and
6px above the body). `md` adds no class to any part, so a callout without a size renders exactly
what it did after the paragraph-gap fix (pinned). `display` draws no actions and no dismiss
control and warns once in development when either is given; the banner takes no size, is drawn
at `md` and warns once. The class maps live in a private `sizes.ts` beside each component.
Deviation: none from the mockup; no `data-size` attribute is written, so the `md` markup stays
byte for byte.

## AppearancePicker visible reason (`stage-3d-additions.html`, "AppearancePicker", variant A)

With `disabled` and a `disabledReason`, the reason is a neutral note: `--foreground` on `--muted`
(the gated neutral pair), a lock glyph, 13px / 1.45 and `outline-none`. In the popover it is the
panel's first child (`rounded-lg px-3 py-2.5`, `tabindex="-1"`, focused on open); in `rows` it is
the card's first row across its width (`px-6 py-3`), above the `divide-y` rules, and takes no tab
index, because nothing focuses it there. It does not fade; the
segments fade as before and the row titles and texts were never faded. The note's text keeps
the reason's id, so every group's `aria-describedby` names the same words. Opening the panel
focuses the note, in place and through the portal's shell (its open-auto-focus is taken over
only while there is a note). `disabled` without a reason draws nothing new and warns once in
development.

Deviations: while the popover is shut the reason stays as it was, an `sr-only` element beside
the trigger, under the same id; the panel's note replaces it only while the panel is open. In
Vue the note travels in the panel groups' own `v-for`, so a picker without a reason renders
exactly the markup it rendered before (no extra anchor comment). Both suites pin that markup,
for six cases, by the SHA-256 and length of each case's HTML taken from the base's sources, and
for four (`rows`, the shut and the open popover, and the open `portal`, read from the whole body)
by file snapshots generated from those sources, a tag to a line, so a failure prints a diff
(`packages/*/snapshots/appearance-picker/`, outside the tarball).

## CalendarView (`stage-3a-data-views.html`, "CalendarView")

Shipped as a door in both packages, `@noix-dev/brix-vue/calendar-view` and
`@noix-dev/brix-react/calendar-view` (owner decision O12): it reads the week-start rule from the
date picker's calendar, which carries the date libraries, and declares no peer of its own. A
read-only month grid, week of hours or agenda of the caller's events; the caller owns the range
(`view`, `date`, the range event on mount and on every change). Core gains `calendarView.ts`: the
grid maths (rows, bars, lanes, week columns, the agenda's days) and the text helpers, every day
decided in one zone. Twenty-one labels (`calendarView…`), in English, German and Polish, three of
them from the fix wave (a span's days, "continued", the name of "+n more") and one from stage 12's
compact presentation (an empty day). Three contract pairs, the 50%
`--muted` wash of a hovered row under its title over a card and a popover and under its time over a
popover, and four recorded indicators from the fix wave, the inset ring on a bar's tone wash
(2.81 to 2.87 in noix light); the other inks and indicators were entries already and their sites
name the family.

**Where it departs from the mockup.**

- **A bar is drawn as one piece per day cell**, joined by negative margins, not one element over
  the week. Each day of the grid then holds its own focusable copy, which is what a `gridcell`
  owning its content and a Tab order that walks only the active day's events need. The title is
  drawn once per week row, on the first piece, and runs on across the pieces it joins as the page
  draws it (the fix wave): the later pieces are not positioned and carry no text, so the lead
  piece's title paints over their washes; each keeps its own name, with "continued" after the
  event's first day. The run-on width is computed from the cell's padding, not seen in a browser.
  In the week's all-day row the column heads are sticky layers with the card's ground, so there
  the run-on title is drawn in one layer after the seven columns, on the heads' own `z-10`, placed
  by the same arithmetic and cut with an ellipsis at the bar's end; that is unseen as well. A
  title takes no pointer events, so a press on a later piece is that piece's and makes its day
  active.
- **The start edge is a 3px start border with the padding given back** (`ps-[3px]`), where the
  page draws an inset shadow; the text stands where the page puts it.
- **A timed event that crosses midnight and is shorter than 24 hours is two blocks in the week**,
  split at midnight and each named with the event's real start and end, and one item on its first
  day in the month (the fix wave, reversing the stream's bar). One that began before the visible
  range shows its part in range in all three views: the week its second block, the month and the
  agenda one item on the range's first day (the second fix wave). Twenty-four hours or longer is a
  bar. An event with no end, or with an end not after its start, lasts 30 minutes for layout and
  prints its start alone; a date-only start is an all-day event, and an all-day event's instant end
  is exclusive like any other.
- **The first hour label is not raised into the head**, as the page has it; the others sit on
  their line.
- **The week's now line has no layer of its own**; only the sticky heads take `z-10`.
- **Today's agenda badge is the neutral tone** (the spec), where the mockup draws it in info.
- **The empty agenda takes the empty state's own glyph**, not the mockup's calendar glyph.
- **The agenda's range is the week** of `date`.
- **The week view's grid row is an element with `display: contents`**, so the seven columns stay
  children of the grid's layout while the ARIA row holds them.
- **The week starts where the date fields start it** (`weekStart`, else the date defaults', else
  Monday), so one page has one week start (the fix wave, reversing the stream's language week);
  `'locale'` gives the language's week.
- **Every date is Gregorian and in the language's digits**, headings and day numbers alike.
- **The week does not scroll itself to the first event or to now** on open; it opens at `hours[0]`.

**Event content, links, names and full days (2026-12-18).** Four additions in both packages, API
and behaviour only. No new look: the link draws the button's class strings, the slot sits in the
title's box, and the extra rows are the cell's 20px rows (34px at the touch size). One class
string is new, `CALENDAR_DAY_ALL` (`auto-rows-[20px]`), and the touch rule gains
`grid-auto-rows: 2.125rem`.

- **`event-content`** (React `eventContent`) takes the place of an event's title, and only the
  title, inside the element that draws it today: a month row's label, a bar's lead piece, a week
  block's title, a run-on title, a "+n more" row and an agenda row. No new wrapper, no new class;
  one line, cut with an ellipsis, as before. A bar piece that draws no title draws no slot. The
  scope is `{ event, view, day, kind }` (`CalendarEventScope`, `CalendarEventKind`), `kind` being
  the element's `data-kind`. The Vue calendar hands the slot to every event as one function for
  its life, so a change to one event does not draw the others again under a compiled template's
  stable slot; when the slot's function is replaced (a `v-if` between two templates, a render
  function's closure) every event draws it again. The React calendar hands `eventContent` on as
  given, and an inline function or element draws every event again.
- **`eventLabel`** is given the event, the day its piece is drawn on and the name the calendar
  builds, and returns that element's name in every view and in the "+n more" list. An empty or
  non-string result keeps the built name; the day's own name is unchanged.
- **`eventHref`** makes an event a link, read per event, `''` and `undefined` meaning none. String
  addresses only: an in-app path goes to the link door (Vue: the provided door, else the registered
  `RouterLink`; React: `onNavigate`, else `LinkDoorProvider`), anything else is a plain anchor. The
  anchor carries the button's `data-slot`, `data-kind`, `data-tone`, `data-event`, `aria-label`,
  `tabindex`, class and style, and no `type`; it emits no `event-open`. Escape still returns to the
  day and a held Enter still acts once; Space does not follow a link. A press on a linked row of the
  "+n more" list closes the panel.
- **`showAllEvents`** lists every event of a month day in its cell, with no "+n more" and no
  panel; the week row grows to its fullest day. Every day cell takes `CALENDAR_DAY_ALL`, so a lane
  a bar holds in a neighbour stays 20px where this day leaves it empty and the pieces line up.

Decisions taken for this change, each a **controller's ruling, the owner may change it**:

- No generic `CalendarView<E>`: a caller reads fields beyond `CalendarEvent` by the event's `id`.
- `eventLabel` is built, rather than a sentence in the docs on how to name the content.
- The names are `event-content` (not `event`, which as a React prop would read as an event
  object), `showAllEvents`, `eventHref` and `eventLabel`.
- Links take string addresses only, not route objects, for the data table's reason: a data
  destination is a string.
- Not built, because each needs a mockup first: a `day-header` slot (a notice beside the day
  number in a month cell and in a week column's head) and an event drawn on more than one line
  (its time range, a place and a note under the title).

## Dialog on phones (`stage-3c-page-and-shell.html`, "Dialog on phones")

Three opt-in props on `Dialog` and `DialogSurface` in both packages, and one size step. Without
them a dialog draws exactly what it drew before, on a phone as on a desktop (pinned in
`DialogPhone.test.*`). `fullscreenBelow` (`'sm' | 'md'`, owner decision O11: opt-in, so no shipped
dialog moves) replaces the centred position and the size step below the breakpoint with
`DIALOG_FULLSCREEN` (edge to edge, `100dvh`, no radius, no ring); it reads the shared breakpoint
table as "narrower than" the step, so without `matchMedia` it is the centred card, and it is
ignored with `edge` or `sheet`. `sheet` (O11: its own prop, not every `edge="bottom"`) draws
`DIALOG_SHEET` with the edge's entry transition and an `aria-hidden` handle row (`bg-border h-1
w-10 rounded-full`, the date field's own handle) as the panel's first child; it implies the bottom
edge. In either form a `Dialog`'s footer adds `env(safe-area-inset-bottom)`, and in the full-screen
form its panel's top padding is `max(1.5rem, env(safe-area-inset-top))` (fix wave), so the header
clears a notch; the footer row is otherwise the shipped end-aligned row that wraps (alternative A).
`100dvh` follows the browser's bars and not the on-screen keyboard, which can cover the footer
(`docs/residuals.md`). A `size` beside `sheet` is dropped with a development warning, as beside a
block edge: the sheet is full width at every viewport and is meant for a phone. `initialFocus`
(`'close' | 'panel' | 'first-field'`) cancels the engine's open auto focus and places the focus by
core's `focusDialogTarget`; a caller's `openAutoFocus` runs first and, if it prevents the default,
wins. `first-field` is the first field a person can see and focus (fix wave): an input, select,
textarea or editable region, or an element with a field role (so a select's or a search select's
trigger, a checkbox, a switch, a radio group's tab stop and a rating count); a disabled, hidden,
`aria-hidden`, inert, `tabindex="-1"` or unrendered one is skipped, a field drawn inside a control
stands for the control (a file input for its dropzone), and a place the browser refuses the focus
to is passed over, ending at the panel. A colour or a symbol picker's trigger is a button and is
not a field. `DialogFirstField.test.*` holds the rule over every shipped field family. The two new
prop types, `DialogFullscreenBelow` and `DialogInitialFocus`, are exported from both barrels.
The size scale gains `wide`, `max-w-4xl` (896px), between `lg` and `xl` (O11's recommended name).
No contract entry is new: the handle (`--border` against `--popover`, recorded at 1.26-1.43) and a
field's edge on the panel (`--muted-foreground` against `--popover`) are the ground's entries.

**Where it departs from the page.**

- **The full-screen form keeps the dialog's padding and gap.** The page's phone dialog draws its
  header and footer as ruled bands with 12-18px padding; ours is the shipped `grid gap-4 p-6` with
  the shipped footer rule, the class set above replacing only the position and the size. The page's
  header rule is not drawn.
- **The sheet in a `Dialog` drops the panel's top padding** (`pt-0`) and takes one more `auto` row,
  so the handle sits at the sheet's top edge as the page draws it; the header then follows after the
  grid's 16px gap, where the page's header sits 4px under the handle row.
- **The safe area is added to the footer row** (`pb-[calc(0.75rem+env(safe-area-inset-bottom))]`),
  under the panel's own 24px padding, where the page puts it in the footer band's padding.
- **On the bare surface `close` is the panel**, because the surface draws no close button.
- **The sheet's scrim blurs** (`backdrop-blur-sm`, the dialog's own scrim), where the page draws a
  plain 40% black one; over an open dialog the date field's sheet therefore stacks a second blurred
  scrim on the first (an owner item).
- **The full-screen form keeps 36px plus the inset under its footer buttons** (the panel's 24px
  padding and the footer row's 12px), where the page draws 12px plus the inset, and an 18px title
  with no header rule (an owner item, with the padding above).
- **Not built:** drag to dismiss (a pointer engine of its own), and `vh` to `dvh` on the centred
  card (O11: its own `fix(dialog)` commit after this stage).

## The date field on the shared sheet (`stage-3c-page-and-shell.html`, "Dialog on phones")

The date field's phone calendar is no longer a sheet of its own: below the picker's breakpoint it
is drawn on `DialogSurface sheet`, in both packages, so the date families and a `Dialog` with
`sheet` share one scrim, one handle, one cap and one entry transition. It keeps its test id, its
visually hidden title (`dateCalendar`), its focus handling (the calendar takes the focus, and the
close puts it back in the field) and no description. Above the breakpoint the popover is unchanged
(pinned in `DateField.test.*`).

**Where it departs from what it drew before.** Every difference the branch review found, in the
render and in behaviour (the commit is a `feat`, not a refactor, for these):

- **The scrim gains the dialog's blur** (`backdrop-blur-sm`) and its test id (`dialog-overlay`).
  Over an open `Dialog` two blurred scrims now stack.
- **The cap is 85dvh, not 90dvh** (owner decision O11, the sheet's cap).
- **The handle has 10px above it, not 12px, and 4px under it, not 10px**: the shared handle row is
  `pt-2.5 pb-1` where the field's sheet had `pt-3` and the handle `mb-2.5`, and the field's content
  has no top padding of its own; the handle's own look is the one it had.
- **The panel's classes change**: it gains `text-popover-foreground`, `mx-auto w-full`,
  `rounded-b-none` and the edge's transition classes, and its outline reset is the surface's
  `focus:outline-none` where it was `outline-none`.
- **The sheet slides in from the bottom** with the edge transition, where it appeared in place.
- **A press on a toast no longer dismisses it**, the surface's toast rule, which the field's own
  sheet did not have.
- **The surface's focus rules apply**: it records the element that opened it, takes a held menu
  trigger (core's `takeFocusReturn`), and may run its fallback return when the opener has left the
  document; the field's own close handler still runs first and returns the focus to the field.
- **In Vue, a listener given to the sheet's content runs through `EngineChild`**, consumer first,
  as on every surface.

## The result window as the command palette (`stage-3c-page-and-shell.html`, "Command palette")

The result window grows rather than a second family (owner decision O1); "command palette" is the
docblock's name for the pattern. New, in both packages: `minQuery` (no default), the loading row
while `pending` (alternative A, O4: a 14px spinner in `--primary` and "Searching…" above the rows,
which stay at full strength), `ResultRow.leading` (an icon tile on `--muted` or the record avatar at
28px, both `aria-hidden`; O2: data, not a slot), `ResultRow.trailing` (part of the option's text),
`ResultSection.icon` (13px before the heading), a retry in the failure state (Vue `retry`, React
`onRetry`, drawn only with a listener), the listbox recipe's inset `--ring` on the chosen row (O3,
yes) and `ResultWindowTrigger`. Labels `resultWindowMinQuery`, `resultWindowSearching` and
`resultWindowRetry`. No contract entry is new: the grounds this draws are the ground's entries
(`--muted-foreground` on `--popover`, the tile's glyph against `--muted`, `--primary-on-wash` and
`--destructive` on `--popover`, `--primary` against `--popover`), and the chosen row's ring is the
recorded `--ring` against `--accent` at 2.90-10.22, under 3:1 in noix light only, which travels with
the navigation-ring decision. Without the new props a row's classes are the shipped tokens, but
not the shipped string: every row's class attribute reads `... text-sm flex-col ...` where it read
`... flex-col rounded-md ...` (same tokens, another order; nothing renders differently). Two
changes reach a consumer who opts into nothing, by decision: the chosen row's ring (O3) and the
loading row for a consumer that already sets `pending` (O4). `minQuery` counts code points, so an
emoji is one character. While `pending` with no rows (the first search) only the loading row is
drawn, with no empty line and no list (fix wave).

**Where it departs from the page.**

- **No "Clear" in the recent heading** (spec C4.3): a button in a listbox heading cannot be reached
  from the field, which keeps the focus; a caller offers it as a row.
- **The retry takes the full focus recipe**, gap included (`ring-offset-2` on `--background`), where
  the plan's class string had none: the house rule allows an inset ring only inside a list, and
  the failure line's 24px of padding has room for the gap.
- **The section glyph sits in a hidden wrapper** (`inline-flex shrink-0`): the caller's icon takes a
  class only, so the window cannot rely on it passing `aria-hidden` on.
- **The failure sentence stays hidden beside its retry** (fix wave). With a retry, the sentence is
  an `aria-hidden` span and the button is exposed, so the failure is read once, by the status;
  without one the line is the shipped `aria-hidden` line, byte for byte. A search that starts
  after a failure clears the status, so a second failure is announced. A press on the retry, by
  pointer or by key, puts the focus in the field before the caller is told (spec C4.6).
- **The loading row is not drawn under the minimum or while failed**, where there is no answer to
  wait for.
- **A row with a visual lays out in a line** (`items-center gap-2.5`, its text in a column); a row
  without one keeps the shipped column.
- **The trigger is the page's `.x-trig`** with the keycaps one per key (`ms-auto` on the first,
  `ms-0.5` after it); its glyph and caps are hidden and its name is its label.
- **Not built:** a section's "more results" link and commands (the page's "not shown").

## Navigation: counts, the menu button and the complete drawer (`stage-3c-page-and-shell.html`, "Navigation")

Counts A (opaque), two tones, the rail threshold 9 as a constant, the footer out of the `<nav>`
and the complete drawer's width only with `brand` (owner decision O14, as the spec recommends). A
row (`NavItem`, a row `NavNode`) takes `count`, `countTone` (`neutral` | `danger`) and
`countLabel`; `NavSidebar` takes `countCap`, reports `update:waiting` (React `onWaitingChange`) and
takes a `brand` slot (React `brand`); the new part `NavMenuButton` takes `waiting`. Core gains
`navCountTotal` and `isNavCount` (`navCount.ts`). No contract entry: the count's inks, the dots and
the neutral pill's fill are the ground commit's entries.

**Where it departs from the mockup.**

- **The drawer's header spans the column's padding** (`-mx-2 -mt-2 mb-2`): the shipped column pads
  its rows by 8px where the mockup's column pads only its scroller, so the header reaches back over
  that padding to draw its rule edge to edge, and gives the 8px back below it.
- **The footer's status line and the wide user trigger are the page's own markup**, not parts of
  the family; the row trigger is the user menu's (its own commit). The mockup's footer rule
  (`border-top`) is not drawn: the shipped footer draws no edge (stream H).
- **The rail's count name is "label, count"**, the mockup's form, with `countLabel` (else the
  number) after the comma; the visible label's `title` stays the label alone.
- **A footer moves the rows' scroller onto the `<nav>`**: with a footer or a complete drawer's
  header, a wrapper (`nav-sidebar-column`) takes the column's classes and `class`, the `<nav>`
  holds the rows and scrolls, and the footer and the header sit beside it. The inner scroller of
  stream H (`nav-sidebar-rows`) is gone; no release carried it.
- **The drawer's close button keeps the ghost button's own ink**, where the mockup writes it in
  `--muted-foreground`: a ghost button's resting ink is the family's, and a second resting ink for
  one site would be a variant of its own.
- **A column row's name is the label and the count's hidden text in two spans** ("Messages" then
  "3 unread"), where the mockup writes one string with a comma; the rail's `aria-label` has the
  comma.
- **The markup door cannot feed the menu button while its drawer is shut**; the object door sums
  its data from mount. A markup consumer passes the button's `waiting` (fix wave, nav review F1).
- **The phone drawer's footer on the playground page** draws the row trigger and a destructive
  sign-out row (`text-destructive hover:text-sidebar-accent-foreground`, spec C66.7) where the
  mockup draws the appearance switch, an account link and the sign-out row.

## User menu: the row trigger and outside links

Approved in the stage-3c mockup (`docs/design/stage-3c-page-and-shell.html`, the footer of the
navigation column), owner decision O16.

- `trigger="row"`: a 28px round avatar, the name at 13px semibold, the quiet line at 11px in
  `--muted-foreground`, and an up-down chevron, on `--sidebar` with `--sidebar-accent` under the
  pointer and while the menu is open. The quiet line takes `--sidebar-accent-foreground` on that
  ground. Named by `name`, described by `secondary` after a consumer's own `aria-describedby` ids,
  which are kept (fix wave). Opens upward when `side` is absent.
- The inset focus ring is the navigation row's (the eighth kind of the inset exception).
- A link row on another origin draws the external glyph (14px, 80% opacity) after its label,
  hidden from assistive technology; a `_blank` link row adds ", opens in a new tab" in a hidden
  span.
- The appearance switch is a recipe (a `radio` row read from and applied through core), not a
  prop.

Deviations: the collapsed rail's avatar is the caller's choice (`trigger="avatar"` while the
column is collapsed); the menu does not switch on its own. The quiet line's ink on
`--sidebar-accent` (`--muted-foreground` replaced by `--sidebar-accent-foreground`) is not a new
pairing: the nineteenth `pairs` entry measures it. The muted line on `--sidebar` at rest is the
idle chip's recorded pairing's ink on the bare column, `--muted-foreground` on `--sidebar`, an
enforced entry.

## Notification list: the foot line and the phone panel

Approved in the stage-3c mockup (`docs/design/stage-3c-page-and-shell.html`, "Notifications"),
owner decision O15.

- When `unreadCount` is larger than the unread rows listed, the panel ends with a foot line,
  "Showing the latest unread: 8 of 30." (`notificationsShowing`), 12.5px `--muted-foreground` on
  `--popover` (an enforced pair) under a `--border` rule, centred, and the `see-all` slot
  (`seeAll` in React) after it with `ms-1`. It is not live; it is read with the panel. It is not
  drawn while the list is loading, nor when no unread row is listed (an empty list included); with
  one listed it is singular (`notificationsShowingOne`, fix wave). The German pair is impersonal,
  as the rest of the catalogue ("Die neuesten 8 von 30 ungelesenen werden angezeigt.").
- Below `sm` every panel is `calc(100vw - 16px)` wide and no taller than the room the engine
  reports, and the panel takes `collisionPadding` 8, so it keeps 8px from each screen edge
  wherever the bell sits (fix wave). Always applied, not behind a prop (O15): the classes change
  the panel's markup on every bell, at every width, and only take effect on a phone; the padding
  moves a desktop panel only when it is within 8px of an edge.

Deviations: the foot assumes `items` is the latest-first window of the unread; under a chip that
narrows the list, "latest" is the page's claim to keep true.

## Tabs: toned counts, the wrapping strip and the menu on phones

Approved in the stage-3c mockup (`docs/design/stage-3c-page-and-shell.html`, "Tabs"), owner
decision O13.

- `countTone` draws a count in the state tone (`stateToneClasses`) inside an opaque
  `bg-background rounded-full` pill, in both variants, so each tone is its gated "wash over the
  page" pair, also on the active pill's `--accent-tint`. Without `countTone` the count is today's
  (O13: the default is not moved to `info`, so no shipped bar changes).
- `overflow="wrap"`: the underline list drops `no-scrollbar overflow-x-auto -my-1 py-1` for
  `flex-wrap`; the rule stays the non-scrolling parent's border. The triggers had no `-mb-px` to
  keep: their underline already meets the rule.
- `overflow="menu"`: below `menuBelow` (`md`) the bar is a full-width outline button (`w-full
justify-between`, the default size) with the current label and its count at the start and a down
  caret at the end, named "label, count text"; the menu is as wide as the button
  (`min-w-(--reka-dropdown-menu-trigger-width)`). Rows are radio rows, or link rows for
  `kind="links"`, each count as the hint as the bar draws it (`countLabel`, else the count, `99+`
  above the cap), the full number read in its place; the current link row carries the radio row's
  tick. A link row closes the menu as it is followed, also when the application cancels the click.
- One tree at both widths (fix wave): the root stays the engine's tabs root and the panels its
  panels; only the strip and the menu button swap, so crossing the breakpoint keeps a panel's typed
  value and focus, and a phone mounts the active panel once. Below the breakpoint each panel keeps
  `role="tabpanel"` and is named by the menu button (`aria-labelledby`). The stream's ruling "plain
  regions below the breakpoint" is withdrawn: it remounted every panel on a resize.

Deviations: where `matchMedia` is missing the bar is drawn, so the playgrounds' suites never see
the menu branch; the component suites drive it with a stand-in. In Vue the bar is the first client
frame and the menu replaces it on mount (`useBreakpoint`'s `initial`), without touching the panels.

## Session: signing in again in place and the check at zero

Approved in the stage-3c mockup (`docs/design/stage-3c-page-and-shell.html`, "Session"), owner
decisions O12 and O18.

- The ended dialog's body (Vue default slot, React `children`) sits under the reason in a
  `grid gap-2.5` text column. With a body the footer draws "Sign out" (outline) beside the
  primary; `signInForm` makes the primary `type="submit"` for the application's form.
- The success state (`signedInAgain` with phase `active`): `bg-success/10 text-success-on-wash`
  tile with `CircleCheckIcon`, `endedAgainTitle`, `endedAgainText`, one "Close" with focus.
- The check at zero (`checking`): a 14px `Spinner` in `--primary` (the toast's enforced
  `--primary` against `--popover` indicator) beside `warningChecking` in `--muted-foreground`, in
  place of the countdown and bar; both buttons disabled, focus on the panel.
- `busy` draws the primary through `Button` `loading` (O12, O18). In the warning it disables the
  other button; in the ended dialog it is the mockup's "signing in" state: the primary busy (a
  second press does not submit again) and "Sign out" `aria-disabled` at `opacity-50`, still
  focusable, its press ignored. Escape and a press outside do nothing on either dialog.
- `hideLogout` draws the warning with the primary alone.
- A check that fails or times out (the monitor's `confirmTimeoutMs`, 10 s by default) ends with
  the countdown at 0:00, the buttons usable again and `warningCheckFailed` under it in
  `--destructive` (plain `--destructive` on `--popover`, an enforced pair). The mockup draws no
  failed check; the line is the fix wave's ruling. A check answered `expired` is not a failure:
  the warning stays checking through the logout it starts, until the ended dialog replaces it.

Deviations: the checking line carries no live region (fix wave): it is read once, as the
description of the panel that takes the focus. The failure and the success state are each said
through a polite `sr-only` status region mounted empty before their words arrive (the failure's
from the moment a check starts, the success state's while the ended dialog holds a body). The
success state needs the application to keep the phase `active` and pass `signedInAgain`; the
monitor's `reauthenticated()` does both, and the monitor clears `signedInAgain` when the phase
leaves `active`, so a later warning and "Stay" do not open the success state again.

## SearchSelect: a mark, an unavailable value and the tree additions (`stage-3d-additions.html`, "SearchSelect")

Shipped in both packages on the family `search-select`, every part opt-in. An option's `colour`
draws a 10px round dot with the colour swatch's `ring-1 ring-foreground/15` edge before the label,
in the row and in the closed trigger; the `option-mark` slot (Vue, `{ option, place }`) and
`renderMark(option, place)` (React) draw a 16px glyph in the same two places, in the description's
inks in a row and the field's adornment ink (`--muted-foreground`) in the trigger. Given both, the
slot wins; a slot that draws nothing for an option falls back to the option's colour dot, or to
no mark without one. A mark is `aria-hidden`.

`selectedUnavailable` (variant A) draws a kept value no option holds in italic, with a tag in the
badge's neutral tone (`BADGE_SHAPE`, `stateToneClasses.neutral`) before the clear button, reading
`unavailableLabel` or the new key `selectUnavailable`. The tag never truncates; the value does.

The planner's two calls are built with the review's additions: the hover switch of the
description and hint to `--foreground` is pinned by a suite case in both packages; a flat match
draws its ancestors (everything to the last " / ") in the description's inks and its last segment
in the row's; the indent stops at four steps, and a deeper row keeps the fourth and starts with a
muted, `aria-hidden` "… / ". Two props the page does not draw by name arrive for the time zone
select: `hintLabel` on an option (the hint's words in `aria-describedby`) and `hintInTrigger` (the
chosen option's hint in the trigger, 11px, muted, `tabular-nums`, before the clear button).

**Where it departs from the mockup.**

- **The tag's weight is 600**, as the mockup draws it over the badge's own 700 (`font-semibold`
  after `BADGE_SHAPE`, which tailwind-merge resolves).
- **A row with a mark and a hint** keeps the mark's 9px gap between all three parts, where the
  mockup's hint adds 12px of its own padding; one gap per row keeps one class string.
- **Holding Escape closes one layer**: the press that closes the list arms a hold, and every
  repeat of that key, wherever focus has gone (the trigger), is cancelled and stopped in the
  window's capture phase until its `keyup`; the next fresh press is the surrounding layer's. A key
  an input method composes with chooses, moves and closes nothing. The rule is one helper per
  package (`lib/escapeHold.ts` in Vue, `lib/useEscapeGuard.ts` in React) and `MultiSelect` and
  the tag input take it too. Both are behaviour rather than look; `components/heldEscape.test.*`
  drives the real sequence (press, three repeats, the key up, a press) inside a `Dialog` and a
  `PopoverPanel`, for all three families, in both packages.
- **An invalid trigger under keyboard focus draws the focus ring**, as the standing rule says, and
  keeps its destructive edge: the trigger restates `ring-2 ring-ring` one variant deeper
  (`aria-invalid:focus-visible:`, and a `dark:` twin for the dark halo), as the radio group and the
  multi select box do. That adds three classes to the shipped trigger string for every consumer,
  invalid or not; `SearchSelect.base.test.*` pins BASE's markup with exactly that difference, and
  `components/fieldBoxCascade.test.*` resolves the trigger in both rule orders and both modes.
  `TimeZoneSelect` inherits it. An owner item.
- **The list says when it opens and closes** (`update:open` in Vue, `onOpenChange` in React,
  once each), which the time zone select needs to drop its search; it draws nothing.

Without the new props the family draws exactly the markup it drew before (the Vue trigger leaves no
comment node for the parts it does not draw), except for the restated focus ring above and in the two
round-one tree cases the additions change by design (a row deeper than four levels, a flat match
whose path has ancestors), which no release has carried: `SearchSelect.base.test.*` pins that
markup, taken from the component before the change.

## ColourPicker: mix your own (`stage-3d-additions.html`, "ColourPicker")

Variant B, opt-in (`mixable`, `false` by default, OD5). The custom row's 16px dot becomes the
system's own colour picker: a native `input type="color"` filling a 20px well with the swatch's
`ring-1 ring-foreground/15` edge, a 1px `--border` rule, then the hex field. The well is named by
the new key `colourPickerMix` ("Mix your own", de "Selbst mischen") and is a tab stop before the
hex field. Mixing writes the hex field (the native `input`), and the system picker closing emits
once (the native `change`) through the typed hex's path, in `hexCase`, which closes the panel as an
Enter in the hex field does. Typing a hex sets the well. The well's focus ring is the recipe's,
outset on a `--background` gap (the custom row is `bg-background`), drawn behind
`has-[input:focus-visible]:` as the multi select box draws its own, so a press that opens the system
picker draws none.

**Where it departs from the mockup.**

- **The well holds a near-black (`#000001`) while the hex field is empty or invalid**, because the
  native input cannot be empty and a picker closed on the colour it opened with reports nothing:
  holding black would leave black the one colour that cannot be mixed from an empty field. The hex
  field, not the well, says what is held.
- **No new contract entry**, as the mockup says: the well's edge is the swatch's recorded
  decoration (1.40 1.46 1.37 1.50 1.36 1.48 against the row's `--background`).

Without `mixable` the panel draws exactly the markup it drew before: `ColourPicker.base.test.*`
pins it, taken from the component before the change.

## TimeZoneSelect (`stage-3d-additions.html`, "TimeZoneSelect")

Shipped in both packages as the family `time-zone-select` (`TimeZoneSelect`), in the barrel, with
variant A. It draws nothing of its own: it is `SearchSelect` with groups, a description, a hint,
`hintLabel` and `hintInTrigger`, filtered through `serverFilter` by core's `matchTimeZone`. A row
is the city, the zone's generic name in the reader's language and the offset now ("UTC+01:00",
U+2212 west of Greenwich), described as "Central European Time, currently UTC+01:00". The device's
zone heads the list under "On this device". The trigger shows the city and the offset. Core adds
`zoneLabel`, `zoneRegion`, `zoneOffset`, `deviceTimeZone`, `allTimeZones`, `timeZoneOptions`,
`matchTimeZone`, `sameTimeZone` and `listedTimeZone`.

Two ids are one zone when they canonicalise to one id (the runtime's own, read through a short map
of the eight spellings engines disagree on, `Asia/Kolkata` and `Asia/Calcutta` among them): a
stored id the list spells the other way is that row, chosen, never rewritten by reading it, and a
new choice emits the id as listed. The list always holds `UTC` (V8's lists no form of it), so its
"Other" group has a row. `''` is no zone. A closed field reads only its chosen zone; the whole list
is built on the first opening and kept per language and hour, with one formatter per zone and
language, and the search is dropped when the list closes.

**Where it departs from the mockup.**

- **Regions follow the page**: the device group, then the device's own region, then Europe and
  America in the page's order, then the others alphabetically and "Other" last. A Berlin device
  reads Europe then America, as drawn; a New York device reads America then Europe. Inside a region
  the rows are ordered by offset, then by city, as the mockup's Europe group is.
- **An offset typed without minutes finds every offset of that hour** (`+5` finds UTC+05:00 and
  UTC+05:30).
- **The language is the date families' rule** (spec 9.2): the prop, else the document's `lang`,
  through `resolveDateLocale`, German for a tag `Intl` refuses; one rule for all five families.
  The family writes the rule out rather than importing the date-picker directory, which is behind
  a door (`pnpm proof` fails a barrel that reaches it), so a later default the date families'
  seam sets does not reach the zone select.
- **An unknown stored zone** is the search select's unavailable value: the id in italic with the
  neutral tag.

## DateTimePicker: the zone in the box (`stage-3d-additions.html`, "M6")

Shipped in both packages with variant A and `showTimeZone?: 'auto' | 'always' | 'never'`, default
`'auto'` (OD9): the box names the zone after the value when it is not the reader's own, in
`--muted-foreground` at 12.5px, `aria-hidden`, with no tab stop. The input is described with "Times
in Helsinki, UTC+02:00" (`dateTimeZone`), joined after a caller's `aria-describedby` and before an
error's. The offset is read at the committed value, else now, so summer time is in it. `'always'`
with no `timeZone` names the device's zone; a wall time and a zone the runtime refuses name none.

**Where it departs from the mockup.**

- **A narrow box shows the offset alone** ("UTC+2", the hour without `:00`). The zone takes at most
  30% of the box (`max-w-[30%] shrink-0`, end-aligned) and is as wide as its content below that: one
  grid track sized by an invisible copy of the city with a `5.4rem` floor, so a short zone (`UTC`)
  takes 5.4rem, not 30%. A part filling that track is the container the city and the offset query:
  the city from `@[5.4rem]` up, which is 30% of the 18rem box the mockup's city first fits in, and
  it truncates. Neither the field nor the zone is a container: inline-size containment on anything
  sized by its content (a table cell, a `w-fit` panel, the zone itself) sizes it to nothing.
- **The zone's label truncates before the value does**: its share is capped, and the value keeps
  the other 70% less the buttons. The mockup drew no box narrow enough to choose.
- **"The reader's zone" is compared by zone, not by id** (`sameTimeZone`): `Asia/Kolkata` on a
  device that reports `Asia/Calcutta` is the reader's own and names nothing.
- **Contract.** The light ground is bare, so the plain `--muted-foreground` entries on the page and
  on a card hold it (4.73 at worst). Two new pairs, dark only, read the dark ground, a 30%
  `--input` wash: 7.04 6.95 7.23 over the page and 6.14 6.46 6.65 over a card (kingfisher,
  graphite, noix), the gate's own figures; the mockup's 6.23 for kingfisher over a card is 6.14.

A field whose zone is the reader's, or that has none, draws exactly the markup it drew before:
`DateTimePicker.base.test.*` pins it, taken from the component before the change.

## Prose (`stage-3c-page-and-shell.html`, "Prose")

Shipped in both packages as the family `prose` (`Prose` and `ProseTable`; no props type is exported
by name, as the house rule says), in the barrel,
with core's `enhanceProse` doing the work after mount. Owner decision O8 as recommended: one rules
module, `prose/contentRules.ts`, read by both families and exported from no barrel (the editor
imports it from `prose/`, ADR 0014's amendment of 2026-12-10); the link ink is
`--primary`, held by the enforced `--primary` pairs on the page and on a card; no sanitising, and
the docblock and the docs page say so in their first paragraph. The content is the default slot
(React `children`), or stored HTML through `v-html` (React `dangerouslySetInnerHTML`) on the
component, which falls through to the container. There is no HTML string prop and so no
sanitiser: this system still draws HTML nowhere of its own. Vue's `essential` lint preset flags
`v-html` on a component; a consumer allows `Prose` in that rule, as this repository does for its
example and page.

- **No node the framework placed moves.** `enhanceProse` wraps tables only with `wrapTables`,
  which `Prose` hands it as a getter for the HTML door, read from what the consumer passed
  (`innerHTML` in Vue's attributes, `dangerouslySetInnerHTML` in React's props) and asked on every
  pass, at the moment core is about to touch the content. Vue has written the new attributes
  before it patches; React writes what the getter reads in a layout effect, in the commit that
  changed the DOM and before the observer's microtask. So stored HTML that arrives after mount is
  boxed, and a swap from stored HTML to children in the same position, in an update from a timer
  or a transition, leaves React's table where React put it. A child table's scroll box is the
  part `ProseTable`, written by the consumer, which makes its own box a stop through core's
  `enhanceProseTable`; a bare child table is drawn as a plain table. The review's sequences (a
  node before a child table, a removed table, one inserted before another, a keyed swap) and the
  door's (late HTML, string to undefined to string, string to children to string, outside `act`
  in React) are pinned in both packages, with an error boundary in React. In Vue the switch
  between the two doors is `v-if` and `v-else`, two instances: one instance switched between
  `v-html` and slot children fails inside Vue itself, with or without Prose.

- **The editor's rules, restated by import**: `RICH_CONTENT_RULES`, `RICH_MENTION_RULES` and
  `RICH_IMAGE_RULES`, so a stored mention and a picture read as the editor drew them.
- **The additions, the mockup's**: `h4` at 14px bold; a code block on `--code-surface` in
  `--code-foreground`, 10px radius, 12.5px, scrolling inline; a table in a scroll box with a 1px
  `--border` ring, 8px radius, a `--muted` head row at weight 600, `--border` row rules, 13px,
  `nowrap` cells; the container at 14px, line height 1.625, `max-width: 72ch`.
- **The offset look**: `data-level` 2 and 3 take the editor's `h2` and `h3`; 4 to 6 take `h4`.
- **The focus stop**: the focus recipe (full strength, with the gap) as descendant variants on a
  `pre` or a scroll box, drawn only while `enhanceProse` makes it a stop.
- **Density**: `[data-slot='prose']` under a page shape, compact 13px at 1.5 with 8px block
  margins, dense 13px at 1.45 with 6px, the first and last block kept flush, and no margin on a
  paragraph in a table cell (the block list is a `:where`, so both outrank it).
- **A table the editor stored** holds a `<p>` in every cell; Prose draws it with no margin
  (`[&_:is(td,th)>p]:my-0`), so its rows are the mockup's height.
- **A link in a code block** takes the block's `--code-foreground` (`[&_pre_a]:text-inherit`),
  underlined: `--primary` on `--code-surface` reads 1.92 / 1.74 / 2.96 in the three light modes.
  The ink rests on the enforced pair of the snippet's text, `--code-foreground` on
  `--code-surface`, 14.11 at worst (graphite). The editor has no such defect: its code block
  takes no marks and draws no code surface.

Every ink it draws is an entry already, on the page and on a card: the body, headings, table cells
and a caption `--foreground` (on `--background`, on `--card`); a link `--primary` (the two plain
`--primary` pairs); inline code and the head row `--foreground` on `--muted`; the quote and the
list marker `--muted-foreground` (on the page, on a card); the code block `--code-foreground` on
`--code-surface`; the mention chip `--primary-on-wash` on its 10% `--primary` wash (over the page,
over a card). The stop's ring is `--ring` with the page-coloured gap; the box's frame and the row
rules are `--border`, recorded under 3:1 like every resting edge. No contract entry was added.

**Where it departs from the mockup.**

- **Logical sides.** The editor's list indent and quote rule are physical (`pl-5`, `border-l-2`,
  `pl-3`) and pinned there; Prose draws those three as `ps-5`, `border-s-2` and `ps-3`, so the
  spec's right-to-left promise holds. The head cells are `text-start`.
- **Long words wrap** (`overflow-wrap: break-word`), and the container takes `min-width: 0`.
- **The table is the mockup's, not the editor's.** The editor's tables (preset `tables`) draw
  bordered cells on a 50% `--muted` head; Prose draws the mockup's frame and rules. The mockup
  says the editor would take Prose's look if it gained tables; it gained them first, with a look
  of its own, so stored tables read differently in the two (`docs/residuals.md`).
- **A link has no 2px radius** (the mockup's `a`), because the editor's link rule has none.
- **A caption is not styled**: the mockup draws none.

## Column menu: reordering the visible columns (2026-12-10)

The owner approved the design on 2026-12-10 from a sketch of two states: the menu at rest, with a
grip before each row, and one row carried, with a 2px `--primary` edge and a drop line.
`ColumnMenu`'s `reorder` (off by default; `DataTable`'s `columnReorder` passes it on) lists the
visible columns in the order of `visibleKeys`, then the hidden ones in definition order. A visible
row has the sortable list's handle before its checkbox (`h-7 w-6`, the grip in
`--muted-foreground`), an `alwaysVisible` column is listed first as a checked row that cannot be
toggled with the lock in the handle's place, and a hidden row draws a blank of the handle's width.
The carry is the sortable list's, by the keys and by a pointer (a ghost at 40%, a copy under the
pointer, the 2px `--primary` drop line), in its words; "Reset order" (`tableColumnsResetOrder`,
"Reihenfolge zurücksetzen") is drawn beside "Show all" while the order differs from the definition
order. The grip and the lock are `--muted-foreground` against `--popover` (4.74 at worst,
kingfisher light) and the carried row's edge and the drop line `--primary` against `--popover`
(5.79 at worst, noix light): both enforced indicator entries, whose sites now name the menu. No
entry was added. Without `reorder` the panel is byte for byte what it was
(`ColumnMenuOrder.test.*`, the pin taken from the component before the change).

**Where it departs from the sketch, or settles what it left open.**

- **The handle's focus ring is inset**, the recipe's third kind: the panel scrolls, and the list
  scrolls inside it, so the outset ring and gap the sortable list's handle draws would be clipped.
- **A row is the menu's 28px row**, not the sortable list's 40px, and takes no rule between rows,
  as the sortable list draws none in a popover.
- **The hint sits under the lists inside the panel** (`px-2 pt-1.5`), above the foot, rather than
  the sortable list's `mt-2` under a free-standing list.
- **"Reset order" sits between "Show all" and "Reset"**: the foot spreads its buttons, and the
  sketch drew it beside "Show all". It is the reset's muted ink, not the show-all's.
- **The always-visible columns go first in what is written, too.** A drop and "Reset order" emit
  the `alwaysVisible` keys that were present first, then the others, so the table draws what the
  menu lists even where `visibleKeys` named a fixed column further down.
- **Tab drops, then closes the panel**: the carried-item rule lets the browser move on after Tab,
  and in this panel moving on is closing it, as Tab always does there.
- **The focus model is the panel's arrows**: a handle is reached by ArrowDown and ArrowUp, before
  its row's checkbox, and is no other kind of stop. While a column is carried the arrows on its
  handle move the column; the panel leaves an arrow the handle cancelled alone.
- **While the search field holds text** the matching rows are drawn as the menu draws them without
  `reorder`, in the menu's order and with no handle and no blank, and typing puts a carry back.
- **The live region and the instructions are in the foot**, so they outlast the search text.
- **A table whose visible keys are unbound** holds the order the menu gives beside its visible
  columns, and its reset forgets it.

## JsonViewer: toolbar with fold all, search and filter (2026-12-10)

The owner approved the arrangement on 2026-12-10 from a sketch of two states: a search, with its
hits marked and the path to the current one unfolded, and a filter, where only the expression's
result is drawn. The toolbar is drawn on the code surface, above the region and inside the
viewer's own box, in one row that wraps: the Search | Filter switch (only when both are on), the
field with its glyph, the count, the previous and next buttons (search only), then Expand all and
Collapse all. Three switches, all off by default: `foldAll`, `searchable`, `filterable`. With all
three off the markup is byte for byte what it was (`JsonViewer.test.*`, the pin taken from the
component before the change).

Every ink the toolbar draws is an entry on the code surface already, so no entry was added; the
sites of those entries now name the viewer. The typed text and a control under the pointer are
the code ink on the surface (the snippet's pair); the placeholder, the glyph, the field's 1px
edge, the switch's edge and its resting side, the count, the notice and the buttons at rest are
the 55% code ink (the gutter's text entry, held to 4.5:1); the pressed side of the switch is the
code ink on a 10% wash of itself (the Tab hint's pair); a hit is the log viewer's, the code ink
on a 20% `--syntax-attribute` wash (30% for the current one) with a 2px underline in that role
(its indicator entry), and a hit never takes a token's syntax ink. The filter's error line, and
the field's edge while the expression does not read, are `--syntax-invalid`, the syntax entry
held to 4.5:1 off the surface. The toolbar's controls are outside the region's clip and take the
code surface's outset ring over a gap of the surface (the log viewer's Jump to latest recipe),
measured by the code-surface ring indicator.

The filter reads a subset of jq, in core (`parseJsonFilter`, `evaluateJsonFilter`), with no
library: identity, fields (bare, quoted, bracketed), indices (negative from the end), `[]`, `..`,
`|`, parentheses, `select()` with `==`, `!=`, `<`, `<=`, `>`, `>=`, `and`, `or`, `| not` and a
bare path, `keys` and `length`; literals are numbers, double-quoted strings, `true`, `false` and
`null`. Anything else of jq is reported as unsupported, with its position. One result is drawn
as that value; several are drawn as a list, the results as the items of one array (a filtered
view's root line is that list's bracket), and none as an empty region with "No results". The
search runs over what the filter shows.

**Where it departs from the sketch, or settles what it left open.**

- **Expand all and Collapse all are words, not glyphs.** The sketch drew two icon buttons; the
  icon family has no pair of glyphs for them, and a new pair would add two icons to both
  packages for one family. The buttons carry their names as text, in the 55% code ink.
- **No rule under the toolbar.** The sketch drew a faint 1px line between the toolbar and the
  document; no entry measures a faint rule on the code surface, so the two are parted by space
  (`pb-1` and the region's own `py-2`) instead.
- **The switch's resting side has no fill.** The sketch drew both sides inside one bordered box
  with a lighter pressed side; the pressed side here is the Tab hint's 10% wash, and the
  resting side is the bare surface, so neither side's ink is read on an unmeasured ground.
- **The error line is `--syntax-invalid`, not `--destructive`.** The form field's error ink is
  not measured on the code surface; the surface's own error role is, and the wording is the
  label contract's. The invalid field takes that role's edge and no halo, since the halo's wash
  is not measured on this surface either.
- **The field does not grow a clear button.** Escape clears a non-empty field (and is stopped
  there, so a dialog around the viewer stays open); in an empty field it is left alone. The
  search field is `type="search"`, so a browser may draw its own clear control.
- **ArrowDown and ArrowUp in the search field step the hits**, as Enter and Shift+Enter do.
- **The count counts what it can reach**: the search stops at 1 000 hits ("1000+"), and the
  filter's output at 1 000 results ("Results: 1000+", with a notice under the toolbar). The cap is
  on the output only: every step before it may produce up to 100 000 items
  (`JSON_FILTER_WORK_LIMIT`), so a `select()` over a 2 000-item list sees all of them and counts
  every match; past either cap the view says it was cut. `..` descends at most 100 levels.
- **A new filter result scrolls the region back to its top**, since the old place means nothing
  in the new value.
- **The folds of a filtered view start open**, and a new result (or Collapse all, or Expand all)
  replaces them; clearing the expression returns the unfiltered value with `initiallyCollapsed`.
- **Copy path writes the path in the document**: a line of a filtered view that is part of the
  value copies its path there (`customer.name`, not `name`), and the copy buttons' names say
  that path. A value the filter made (`keys`, `length`) copies its path in the drawn list.
- **Masks follow the path in the document.** A filtered value that is masked, or holds one, is
  drawn exactly as the unfiltered view draws it; a masked value is never searched (its key is),
  nothing is read out of it by a filter, and a `select()` that reads it is false whatever the
  operator, `not` included.

## Combobox and MorphSelect: the quick-create row (2026-12-10)

The owner approved the row on 2026-12-10 as the search select's own: no new look. `Combobox`'s
`creatable` (off by default) offers a typed term that names no option as the last row of its
list, drawn from `OPTION_CREATE` and `OPTION_CREATE_ACTIVE`, which the combobox imports from
`search-select/optionRowClasses.ts` as the multi-select does, so the row is the search select's
string for string. Choosing it, by Enter on the highlighted row or by a click, reports `create`
(`onCreate` in React) with the trimmed term and closes the list; the component adds nothing to
`options` and leaves the value alone. The rule for offering it is the search select's: a
non-empty trimmed term whose case-folded text equals no option's label, never while `loading`
(the list then draws only its loading line), and in place of the empty line when nothing
matches. Its wording is the label contract's `createOption`. The combobox's list is a `--popover`
panel like the search select's, so the row's ink is on the grounds the ninth pair (the 5% wash)
and the twentieth (the 10% highlight wash) measure; their sites now name the combobox, and no
entry was added. Without `creatable` the markup is byte for byte what it was (`Combobox.test.*`,
the pins taken from the component before the change).

**Where it departs from the search select's row.**

- **The row carries `data-slot="combobox-create"`** beside its `data-testid="combobox-create"`,
  because every row of the combobox's list carries a `data-slot`; the search select's row has
  only its test id.
- **The focus stays in the field.** The search select returns the focus to its trigger, because
  its search field goes away with the panel; the combobox's field is the input, which keeps it.
- **The keyboard is the combobox's**: the arrows clamp, ArrowUp with no highlight lands on the
  row, and Home and End reach both ends, as the search select does; the combobox has no disabled
  options, so there is nothing to pass over on the way.
- **After a create the field shows the value it had**, since the component does not change it;
  the caller that appends the new option and chooses it sees it in the field on the next render.

`MorphSelect` composes that combobox for its entry, so its row is the combobox's row and is not
restated. `creatable` is `true` (every type) or a list of type values (only those types offer the
row), off by default, and with no type chosen the entry offers no row. Choosing it reports
`create` (`onCreate`) with `{ type, term }`, the term trimmed; the value is left alone. Without
`creatable` the markup is byte for byte what it was (`MorphSelect.test.*`, the pins taken before
the change).

- **A caller that chooses the created entry hands its label in through `initialOption`**, because
  the entry's list is the last search's answer and does not hold the new entry yet; the
  playgrounds' "Add a new customer" block does so.
- **The morph select page declares no open state for the row.** The page declares none today,
  reaching the entry's list means driving the type select first, and the row is the combobox's
  own on the same `--popover` ground, whose page declares both of its states.

## Timeline: entries that belong together, and row actions (2026-12-10)

The owner approved the arrangement from a mockup on 2026-12-10: a group is an ordinary entry whose
line is the summary ("Jonas Brandt fitted 4 parts"), with its time the span of its entries
("11:05 – 11:40"); under that line a text toggle with a chevron and the count ("Show 4 entries",
"Hide 4 entries", shipped as "Show entries: 4" and "Hide entries: 4"); open, the entries are
compact dot rows on lines of their own, indented under the group's text behind a 1px guide
line. Shipped in both packages, from the family's own classes.

An item is a group when it has `children`, or a `childCount` while `children` is empty (so an
application can load them when the group first opens; `childrenLoading` draws two skeleton rows in
a `SkeletonGroup` meanwhile). Groups start shut; `defaultOpen` on the item opens one, Vue's
`v-model:open-groups` and React's `openGroups` / `onOpenGroupsChange` hold the open ids instead
(then `defaultOpen` is not read), React's `defaultOpenGroups` seeds them, and every press reports
`group-toggle` / `onGroupToggle` with `{ item, open }`. `TimelineEntry` drawn alone holds its own
state, or takes `open`, and reports the same event. Shut children are not mounted. One level only:
a child's own `children` or `childCount` is ignored, with one development warning per entry. A
group with no `at` is placed under the day of its earliest child and shows the span of its
children through the family's own `RelativeTime`, zone and locale; a group with an `at` shows that.
Both are absolute whatever the distance: the span is two clock times when its ends fall on one
calendar day in the zone, the date and time on each end when they do not, and one time when the
ends are equal. A child draws its clock time, as the mockup shows, with the date when it falls on
another calendar day than the group's first child; a compact entry outside a group keeps its
relative wording and its pinned markup.
Shutting a group while the focus is inside its children puts the focus on its toggle.

The toggle is a real `button` (`type="button"`) with `aria-expanded`, and `aria-controls` naming
the children's `ul` while that list is drawn, as the navigation's disclosures do. Its ink is
`--primary-on-wash` unwashed, on the page or a card: the pairs that already measure the change
diff's Show more button, whose sites now name the toggle. It takes the recipe's outset focus ring:
nothing around it clips (the compact line's `truncate` does, which is why the compact toggle is a
cell of its own beside the line and not inside it). The children's dots are the compact density's
8px dots, whose indicator entries already hold against the page and a card; the guide line is
`--border`, the rail's role, read against the page and a card by the recorded `--border` entries.
No contract entry was added.

**The actions slot is new, and it is not the `action` slot.** `action` replaces the words of what
happened inside the line (links to records are the caller's markup there) and stays as it was,
now also called for each child with that child. `actions` (React: the `actions` render prop) is
drawn at the END of the row, in a column of its own, on every entry, on a group and on each child,
with `{ item, group }` (`group` for a child). An empty slot draws no wrapper, and the entry's grid
gains its extra column only when the slot draws something.

Without `children` and `childCount`, and without `actions`, every entry's markup is byte for byte
what it was (`Timeline.pin.test.*`, inline snapshots recorded from the code before the change, at
both densities, with and without the other slots).

**Where it departs from the mockup.**

- **The chevron is the house's**: `ChevronDownIcon`, turned `-rotate-90` while shut, as the
  disclosure, the navigation and the JSON viewer draw theirs, where the mockup swaps a right and a
  down chevron.
- **No "·" before the time.** The family separates the time from the line with its gap, as every
  entry already does.
- **The child row is the compact entry's**: a 16px column for the 8px dot and an 8px gap, where the
  mockup draws an 8px column and a 10px gap. A child also draws its actor, its state change (as
  text) and its time, as a compact entry does.
- **The guide line is `--border`**, the rail's role, where the mockup names a stronger border; it
  is decoration beside the indent and the dots, like the rail.
- **The span reads "11:05 – to 11:40" to assistive technology**: the dash is hidden and the change
  diff's hidden "to" (`changeTo`) stands in for it, as in a state change.
- **At compact density the toggle is the count and the chevron**, at the end of the one line, with
  `aria-label` saying "Show entries: 4"; the visible count is part of that name.
- **`at` is optional on `TimelineItem` now**, because a group may leave it out. An entry that is
  not a group and has no `at` draws no time.
- **The list's id is a counter (`brix-timeline-group-N`), not `useId()`**, so that an entry that is
  not a group keeps every generated id it had. Nothing is promised for a server render.
- **The Vue entry draws the group's parts through a `v-for` over none or one**, not a `v-if`, so
  that an entry with no group and no actions leaves no comment node behind (the pins hold that).
- **Wording**: `timelineShowEntries`, `timelineShowEntriesOne`, `timelineHideEntries`,
  `timelineHideEntriesOne` in the label contract (EN "Show entries: {count}" / "Show 1 entry", DE
  "Einträge zeigen: {count}" / "1 Eintrag zeigen", and the same with hide and verbergen); the
  singular is its own key, as `notificationsShowingOne` is.

Both playgrounds carry "Entries that belong together" (a job's four status changes as one group,
the parts desk's group loaded on first open, actions on the status group and its last change) and
its compact twin, and declare one open state: the status group open at both densities. Not seen in
a real browser: the arrangement, the focus ring, the chevron and the focus return were checked in
jsdom only.

## CronField: expression field, builder, description and preview (2026-12-10)

Approved from a mockup of the field box, its plain-language line and next runs, an invalid case
and a "Set the schedule" dialog. The parser, the checks, the description, the next runs and the
presets are core's (`packages/core/src/cron.ts`), with no library; both component packages draw
the same markup from restated class strings.

**The arrangement.** The field box is the duration field's (`CRON_FIELD_BOX`, without
`tabular-nums`), its text in the monospace face. With `builder`, a 32px button sits flush on the
box's end. Under the box, in this order: the error line (`text-destructive text-sm`), the
description (`describe`) and the next runs (`preview`, heading "Next runs (zone)", the runs
wrapped on one line, `text-muted-foreground text-xs`). The dialog (`size="md"`, the bottom sheet
below `md`) holds the preset choice, only the inputs of the chosen preset, then, under a rule,
the live expression in a bordered box, its description or its refusal, and its next runs with
`preview`; its footer is Cancel and Apply.

**The three rulings.**

- **Seconds, a year field, `L`, `W`, `#`, `?` and `@reboot` are refused**, each with a reason of
  its own (`unsupported-seconds`, `unsupported-year`, `unsupported-last`, `unsupported-weekday`,
  `unsupported-nth`, `unsupported-any`, `unsupported-reboot`), the field index as typed and the
  position. Six fields are read as seconds first and seven as a trailing year.
- **The shorthands are accepted and normalised**: `@yearly` and `@annually`, `@monthly`,
  `@weekly`, `@daily` and `@midnight`, `@hourly`.
- **Day of the month and day of the week together are "or"**, as classic cron reads them, when
  both are restricted. A field counts as restricted when it does not start with `*`, as the
  manual says, so `*/2` in the day of the month is "and" with a weekday.

**Where it departs from the mockup and the brief.**

- **The glyph is the package's `ClockIcon`**, not the mockup's adjustments glyph; no new icon was
  added. `#builder-icon` (Vue) and `builderIcon` (React) replace it.
- **No divider between the box and the button**: a `--border` rule there would be an edge no
  entry measures. The button is cued by its glyph and its inset ring, as the time picker's clock
  button is, and takes that button's inset ring for that button's reason (CLAUDE.md, the
  twelfth kind).
- **The preset choice is a `SegmentedChoice` of six**, which wraps on a narrow panel; its docblock
  suggests three or four.
- **The time and the day of the month are `SelectField`s** ("at 07 : 30"), the custom rows
  `Input`s with the field's range as the hint and the field's own error.
- **The field draws its own error line** rather than handing it to `FormField`'s `error`, because
  the line is the field's verdict on every keystroke and `validity` carries it for a form.
- **An empty field after an edit is refused** (`empty`, "Enter a schedule."); an empty field
  nobody touched says nothing.
- **A valid schedule can show no runs**: the search is bounded to 8 years (`CRON_SEARCH_YEARS`),
  so 29 February on a Sunday says "No run in the coming years. Years searched: 8." A schedule no
  month allows at all (`0 0 31 2 *`) is refused as `never-runs`.
- **Weekday names are `Intl`'s short names** in the field's language ("Mo." in German, where the
  mockup writes "Mo").
- **A run in another year names its year.** The mockup's runs all fall in one year. A run whose
  year, in the preview's zone, differs from the year of `now` there reads with its year, placed
  where `Intl` places it (`Sat, 27/03/2027, 02:30` in en-GB, `Sa., 27.03.2027, 02:30` in de-DE);
  a run in that year reads as before (`Fr., 11.12., 07:30`). Without it, `30 2 27-29 3 *` from
  December listed two runs of 2027 and three of 2028 that read as out of order. The same holds
  in the builder. Core's `formatCronRun` takes the reference as `from` and never names the year
  without one.
- **The live expression is an `<output>`** in a bordered box (`--popover-foreground` on the panel,
  a `--muted-foreground` edge).
- **Locale and zone default to the document's `lang` and the environment's zone**; the preview
  names the zone in its heading.
- **The error is spoken 700 ms after typing pauses**, through a polite live region, so a person
  typing an expression is not interrupted at every character.

Every reading the field draws is an existing contract entry, whose site now names the family; no
entry was added. Not seen in a real browser: the arrangement, the focus ring, the sheet and the
focus return were checked in jsdom only, and the builder button's ring over the dark field wash is
not measured.

## Stage 4: closing the open issues (`stage-4-closing.html`, 2026-12-12)

**Status: APPROVED by the owner on 2026-12-12, as drawn**, the five extra choices the page lists
included (the 18px nested rows, the 60px rail, the actions cell without block padding, the 20px
icons) and the clear button drawn 48 x 46. The approval carries **one condition**: every touch size
holds beside the table density and the page density, at compact and at dense. So every new touch
rule was checked beside both densities, a part whose property `density.css` also sets got a twin
that outranks density's rule (the kebab's type in a table cell, the actions cell's block padding,
the search select's clear button's height in a page-shaped form, the PIN field's second row's
digit), and each package's reach suite renders the parts with the touch size, a table density and
a page density on one root, at compact and at dense. The page draws the looks before any of their
code was written, each as the shipped normal size beside the proposal, once in a light pane and
once in a dark pane (the pane carries the theme and the `dark` class, the second dark prelude); the
review bar switches the theme and hides the dashed hit boxes. No colour changes on the page: the
touch size is geometry only, so every pairing is the normal size's existing entry, and no contract
entry is added. The page was seen in a browser by the controller (1400px, light and dark) before
the approval; **no built part was looked at in a browser**. The reach suites run in jsdom and prove
that a rule's selector matches the element, not the computed cascade (`docs/residuals.md`).

What each section proposes:

1. **Navigation and the user menu** (`nav-item`, `nav-group-trigger`, the rail, the user menu's
   triggers). Rows at least 48px with 18px type and 20px icons (31px and 13px today); nested rows
   44px (28px today), for `UNDER`; the section title 12px. The rail's cells 48 x 48 (38 x 34
   today), and the rail 60px wide in place of 56 so the 6px gutter the current cell's bar hangs into
   survives. The column stays 216px, so a long nested label truncates sooner. The user menu's row
   trigger at least 48px high (40px today) with its contents unchanged; its avatar trigger 48 x 48
   around the unchanged 32px avatar. The two are told apart by a new
   `data-trigger="row" | "avatar"` beside the slot they share.
   **Built** (2026-12-12), in both packages, as drawn, with a new `nav-icon` slot on a row's glyph
   box and `data-rail` on the element that is the column while it is a rail. Deviations: the rail's
   two gutters are **5.5px**, not 6: the 60px rail also holds its 1px end edge, so 60 - 1 - 2 x 5.5
   leaves the 48px cell; a framed rail's scroller takes the same 5.5px back as its own padding, and
   the current cell's bar hangs 5.5px into the gutter. The count pill keeps its 16px (read, not
   pressed), the flyout panel's title its 9.5px, and the menu dot on the larger menu button is as
   it was; the page draws none of the three.
2. **Calendar view** (`calendar-view-day`, `calendar-view-event`, `calendar-view-more`). Event rows
   and "+n more" at least 32px with 15px type (18px and 11.5px today, under the 24px of WCAG
   2.5.8). The day cell's three event slots grow from 20 to 34px, so a month week is at least 134px
   in place of 108px; the day number keeps 22px. Kept under 48 on purpose and recorded in `UNDER`
   with that reason. Hour blocks keep their computed height with a 32px minimum and their type; a
   short block that grows overlaps what follows it.
   **Built** (2026-12-12), in both packages, with no new slot for the month. Deviation in how, not
   in what: the week's all-day bars, which the component sized with inline pixels no stylesheet
   rule can outrank, now take every length their lanes decide (the lanes, the row's height, the
   hour column's head and the run-on titles' tops) from a custom property, `--brix-calendar-lane`
   (20px when unset, so the normal size is the same figure), which the touch size sets to the
   month's 34px slot on the week; the bars are then the month's 32px, and a run-on title
   (`calendar-view-run-on`, new) takes the bar's 15px type and drops 6px to the bar's middle. The
   agenda's rows, which the page does not draw, keep theirs (about 32px).
3. **Table parts**. The row kebab (`row-actions-trigger`, new) 48 x 48 (about 22px high today),
   its cell without block padding so a row with actions is 48px and not 60. The sort head's button
   (`data-table-sort`, new) and the head row at least 48px high (32px today), their 10px capitals
   unchanged.
   **Built** (2026-12-12), in both packages. Deviations: only a sort head is a target, so a header
   row **without a sortable column** keeps its own head height (32px, or a density's) where the
   page draws every head 48; and a `RowActions` list row (the page draws no list) keeps its own 10px block padding
   around the 48px kebab and is 68px.
4. **The search select's clear button** (`search-select-clear`, new). 48 wide and as high as the
   box inside its edges (48 x 46, the combobox's clear) in the approved 48px box, before the
   chevron, its glyph 20px; 16 x 16 today. The label reserves 54px in place of 24px.
   **Built** (2026-12-12), in both packages, as drawn: 48 x 46, 42px in from the trigger's end
   (16px padding, the 20px chevron and a 6px gap), the chevron 20px. Deviation the page does not
   draw: a trailing hint or an unavailable tag that is the last thing before the chevron takes the
   54px **after itself** (a `margin-inline-end`) in place of its 24px, so the clear button covers
   none of it; the value then reserves nothing.
5. **Small controls**. The chart's legend buttons (`line-chart-series`) at least 48px high with
   18px type, 12px padding and radius (about 25px and 12.5px today). The filter bar's Reset
   (`filter-bar-reset`) a link at 18px in a box at least 48px high, the count beside it 15px. The
   colour picker's mix well (`colour-picker-well`, new) 48 x 48 (20 x 20 today), still round, in a
   custom row 56px high with the hex at 18px.
   **Built** (2026-12-12), in both packages: the legend buttons, Reset with its count at 15px, and
   the mix well in its 56px row, as drawn. Deviations: the page's stand-in panel grows from 320 to
   360px and its "Custom" title from 12 to 15px, and **neither was built**: the panel keeps its
   width, and the title is a disclosure button with no slot, about 32px high. A row with no well
   (no `mixable`), the swatches and "No colour" keep their size. Not on the page and built with
   it: the range picker's presets (`date-range-picker-preset`, new) take the time picker option's
   look, 48px with 18px type, in the popover's column and as the chips in the phone sheet.
6. **The stored file's row with a `md` or `lg` thumbnail** (`FileUpload`'s `previewSize`, default
   `sm`). `sm` unchanged: a 40px frame, parts centred. `md` and `lg` draw `FilePreview`'s 120 x 160
   and 180 x 240 frames; the row aligns its parts to the top, the thumbnail leads, the name and the
   line of type, size and links beside it, the actions (the `actions` slot, then Remove) at the top
   end. Nothing else in the row grows.
   **Built** (2026-12-12), in both packages, as drawn, with no deviation: the row takes
   `items-start` in place of `items-center` and the frame `FilePreview`'s own `md` and `lg`
   classes; the pending frame is the preview family's at the chosen size, and any other value of
   the prop draws `sm`.

The page also lists five questions for the owner: approval of the six looks, the 18px type of a
nested row (16px is the alternative), the 60px rail, the actions cell without block padding, and
the 20px icons, for which the spec gives no figure. The owner approved all five as drawn.

**Built in the same stage against the stage 3 touch page** (`stage-3b-inputs.html#touch-size`,
the entry "The touch size" above), the parts that entry left unreached, under the same density
condition. Each takes the page's 48px and 18px unless named here.

- **The calendar** (`calendar-day`, `calendar-nav`, `calendar-select`, `calendar-footer-button`,
  `calendar-panel`, `calendar-nav-spacer`, all new): a day and the month buttons 48 x 48, the
  selects and Today and Clear 48px high. A 48px-wide day does not fit the panel's 252px, so the
  popover's panel takes a minimum width, 352px for one month (7 x 48 and the grid's 8 x 2px
  spacing) and 718px for two; the two-month header's spacers are as wide as a month button, so the
  titles stay centred. Deviations: **in the phone sheet a day takes the sheet's seventh**, 46.7px
  wide on a 375px screen and 48 from 384px, in place of overflowing it; and **the range picker
  draws one month** at the touch size, read from the document root as its calendar opens (core's
  `readControlSize`, the axis's one read in script, because a month count cannot be a stylesheet
  rule), so the popover is the presets' column beside one month, about 549px, and fits a 768px
  screen, below which the picker opens its sheet. A range picker already open when the size
  changes keeps two months until it is opened again.
- **The until picker** (`until-date-picker-toggle`, `until-date-picker-label`, new): both 48px with
  18px type, the label's start corners and the toggle's end corners 12px, the join square.
- **The time picker** (`time-picker-option`, `time-picker-trigger`, new): the hour and minute rows
  48px with 18px type; the clock button 48 wide over the box's end, so **48 x 46**, and the text
  16px in and ending clear of the clock. The footer's Clear and Done keep their size.
- **The list fields, the search field, the fold and the PIN field's second row**, through the
  slots they had: the multi select's and the tag input's boxes and rows (the rows also take the
  search select's row padding, as they are drawn from its row strings), the search field's box and
  its clear button 48 x 48 (in a box that is 46 inside its edges, so it overhangs them by 1px,
  computed), the folded filter bar's Filter button, and the second row of a confirming PIN field,
  whose boxes take the first row's 64 x 48 and 28px digit.

Nothing of this was looked at in a browser; the figures are the stylesheet's, and what is left is
in `docs/residuals.md`, "Touch size: the parts it does not reach".

## Stage 5: closing the gaps (`stage-5-gaps.html`, 2026-12-13)

**Status: approved by the owner on 2026-12-13**, with these choices: the button's fade is proposal
B; the trigger's marker sits diagonally opposite the count, at the physical bottom left under the
physical top-right count, not in the other top corner; the two toast kinds, the row's two actions,
the editor's two states and the panel's additions stand as drawn, the speech-bubble and the envelope
glyph included. What the shipped families do differently from the page is recorded below it as they
land. The page draws the looks the gap-closing stage (`docs/specs/2026-12-12-closing-the-gaps.md`,
"Mockup first") needs before any of their code is written. Each section draws what ships today
beside the proposal, restated from the shipped class strings, once in a light pane and once in a
dark pane (the pane carries the theme and the `dark` class, the second dark prelude); the review bar
switches the theme. Hover and focus are drawn as static states. Every figure below was computed with
`packages/tokens/src/contrast.ts` from the shipped theme files, over the pairing's own ground, in
house order (kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix
dark); both dark preludes bind the same value for every role read. **The page was not looked at in a
browser.**

What each section proposes:

1. **Button: disabled with a reason** (S2), in all seven variants, resting, hovered with the
   reason as a tooltip (`--background` on `--foreground`, 15.29 at worst) and keyboard-focused,
   beside today's native `disabled`. The fade is `opacity-50` with `cursor: not-allowed` and no
   hover fill. **The open choice is between two proposals.** **A**: the element fades and returns
   to full strength while its focus ring shows, so the ring the element draws is not halved; the
   focused button then looks enabled, and the tooltip says it is not. **B**: the element is never
   faded; its fill, edge, ink and glyph are each drawn at half strength (as `SwitchField` halves its
   track and thumb), so it stays faded under focus and the ring outside it is whole, with no wrapper
   element; it costs a per-variant fade in place of one class, and at rest it is a hair different
   from `opacity-50`. The ring is the recipe's in both, 3.28-13.38 against the page.
2. **Toast: a warning and a neutral kind** (S5), beside success, error and task, each with its
   countdown at the foot (`progress="edge"`). Warning: a `--warning` edge and bar, the badge a 10%
   `--warning` wash with `--warning-on-wash`, a triangle glyph. Neutral: a `--muted-foreground`
   edge and bar, a `--muted` badge with `--foreground`, a speech-bubble glyph that is a placeholder.
   Figures, indicator path:

   ```
   --warning          against --popover  5.02 9.61 5.02 8.98 5.02 9.21   new, enforced at 3:1
   --warning          against --muted    4.60 8.11 4.60 7.75 4.61 7.94   new, enforced at 3:1
   --muted-foreground against --popover  4.74 6.93 5.60 7.20 5.54 7.61   existing indicator
   --muted-foreground against --muted    4.35 5.85 5.13 6.21 5.09 6.56   existing indicator
   ```

   Every bar clears 3:1, so the spec's stop condition (S5.5) is not met. The badges are existing
   pairs: `--warning-on-wash` on a 10% `--warning` wash over `--popover`, 6.94 at worst (6.945 to
   three places), and `--foreground` on `--muted`, 12.18 at worst.

3. **Notification row: mark as unread, and dismiss** (S7). With `unreadable` a read row draws
   "Mark as unread" (an envelope with a dot) where an unread row draws "Mark as read"; with
   `dismissible` every row draws a dismiss button (an ×) after it. Both are the row's existing
   action column (`--muted-foreground`, 4.74 at worst against `--popover`), with the panel's inset
   ring. Touch: the row at least 48px, each action 48px wide and as high as its row, glyphs 20px;
   the row's own text, the caller's content, keeps its size.
4. **Rich editor: placeholder and read-only** (S4.1-2). The placeholder is the first line's text
   in `--muted-foreground` on `--background` (4.73 7.63 5.60 7.80 5.54 8.32, an existing pair). The
   read-only state is the editor's existing locked look: the toolbar's buttons disabled at
   `opacity-50`, the box, its edge and its ring unchanged, the text selectable.
5. **Notification panel** (S8), beside today's panel. The error line where the status line stands,
   in `--destructive` (4.90 6.24 6.57 5.83 5.69 6.86) with a "Try again" text button in `--primary`
   (9.34 12.12 9.65 6.46 5.79 7.51), alone and over rows already given; a summary row with a chevron
   after its content, shut and open, its region indented 28px to the row's text and holding three
   entries; a section after the list under a rule, its heading "Other workshops" in
   `--muted-foreground` at 12px (4.73 at worst on `--popover`), with two link rows and counts; the
   head's own action ("Settings") beside "Mark all as read" and in its place (`hideReadAll`); and
   the bell with a count, with the marker and with both. The marker is an 8px `--primary` dot with a
   2px ring of the ground's colour, at the corner diagonally opposite the count (the physical bottom
   left, the count being at the physical top right); the other top corner is drawn as an
   alternative. Against the page it reads 9.34 13.38 9.65 7.00 5.79 8.21, against a card 9.34 12.11
   9.65 6.46 5.79 7.51. Touch: the chips, the head's buttons, "Try again", the rows and the bell (48
   x 48, a 24px glyph) at 48px, the head wrapping.

The page lists five questions for the owner: proposal A or B for the button, the two toast kinds
(and the neutral glyph), the row's two actions, the editor's two states, and the panel's additions
including the marker's corner. If the toast is approved, two contract entries are added
(`--warning` against `--popover` and against `--muted`); every other pairing on the page is an
existing entry.

**Shipped: the toast's warning and neutral kinds (S5)**, in both packages, as drawn: the edges,
badges and countdowns name the roles the page names, both kinds are polite `status` regions, and a
warning keeps ten seconds (`TOAST_WARNING_MS`) unless it names a duration. What differs from the
page: the warning's triangle is the package's existing `TriangleAlertIcon`, whose path is a later
drawing of the same glyph than the page's symbol; the speech bubble is a new private icon,
`MessageSquareIcon`, with the page's path. Both are drawn at `size-3` with the page's stroke of 2.6,
where the check and the spinner keep their 3. A task may also settle to a warning (`warn`), which
the page does not draw: it is the warning toast, replacing the task in place. Not looked at in a
browser.

**Shipped: the button disabled with a reason (S2)**, in both packages, as proposal B: the element
never takes `opacity-50`, so its focus ring (the recipe's, untouched) stays whole under focus, and
the tooltip is the existing `Tooltip` showing the reason, anchored to the button from a hidden
element inside it rather than wrapped around it, so the button stays mounted when a reason arrives.
The half is spelled differently from the
page, and draws the same colours. The page puts the fill and the edge on a `::before` layer at 50%
opacity and the label in a `span` at 50%; the button cannot count on its label being an element (a
bare text is the usual child), so each variant's own utilities are restated at half strength
instead (`reasonButtonClass`, `button/busy.ts`): a solid fill or edge at `/50` (the destructive
wash's 10% at 5%, the outline's dark 30% at 15%), the ink at `/50`, and the brand gradient's two
stops each mixed half with `transparent`. A colour at half alpha over a ground is that colour on a
layer at half opacity, so each is the page's pixel. A glyph drawn in `currentColor` takes the
halved ink; a glyph a caller inks with a colour class of its own keeps that colour at full
strength, which the page, whose glyphs were all in the ink, does not show. The hover classes
restate the faded fill and ink, the link loses its hover underline, the brand variant its shadow
(`shadow-none`, as `disabled:shadow-none`), and a press does not move the button. A halved ink is
under every contrast floor by definition, which is what unavailable means, so it is no contract
entry. Not looked at in a browser.

**Shipped: the rich editor's placeholder and read-only state (S4.1-2)**, in both packages, as drawn.
The placeholder is the editable area's own `::before`, holding its `data-placeholder` while
`data-empty` is set (one empty text block), floated to the start with no height so the caret stays
at the start of the line, in `--muted-foreground` on the box's `--background`; the rule
(`PLACEHOLDER_CLASS`) is the editor's and not a content rule, because `Prose` never draws a
placeholder, and the attributes and the rule are there only while a placeholder is given. The
read-only state is the locked look unchanged: every toolbar button disabled at `opacity-50`
(the table menu's too), the box, its edge and its ring as they are, the text selectable. What
differs from the page: nothing drawn; the page's placeholder text is the page's, the editor's is the
caller's. Not looked at in a browser.

**Shipped: the notification row's mark as unread and dismiss (S7)**, in both packages, as drawn.
Both are the row's action column, drawn from the mark-read button's own class string
(`ROW_ACTION_CLASS`) with the panel's inset ring, each described by its row's open control. With
`unreadable` the two marks are one button that changes its name, glyph and test id with the row, so
focus stays on it while the consumer flips `readAt`. The envelope with a dot is a new private icon,
`MailDotIcon`, with the page's path; the cross is the package's existing `XIcon`. Both glyphs are
`size-3.5`, as the tick is. What differs from the page: **the touch size is not shipped.** The family
has no rule in `control-size.css` today, not even for the mark-read button, so the row's 48px and the
actions' 48px width at the touch size are left to the panel's touch rules (S8.6) and are recorded in
`docs/residuals.md`. Not looked at in a browser.

**Shipped: the notification panel's error, rows that open in place, the section after the list and
the head's own action (S8.1-4, S8.6)**, in both packages, as drawn. What differs from the page:
the region under an open row is a sibling of the row's buttons inside the same list item, which
wraps (`flex-wrap`, the region `basis-full`), where the page nests the row in a wrapper; it is
indented 28px (`ps-7`) and holds the caller's content with no look of its own, where the page
gives its links 13px type and a 2px gap. The chevron is the package's `ChevronDownIcon` at
`size-4`, turned with `rotate-180`. The head's own action and the mark-all button sit in one
wrapping group at the head's end. The touch size ships for the whole family, the row and its
actions (S7) included: the bell 48 x 48 with a 24px glyph, the chips, the mark-all button and "Try
again" at least 48px high with 18px type, a row's open button at least 48px high, each action 48px
wide with a 20px glyph, the chevron 20px, the heading 15px and the head wrapping. The region's links
and the after section's link rows at 48px are the caller's, as the page draws them, and no rule
sizes them. Not looked at in a browser.

**Shipped: the bell's marker (S8.5)**, in both packages, as drawn, at the corner the owner chose:
an 8px `--primary` dot (`size-2`) at the bell's bottom left (`left-0.75 bottom-0.75`, 3px in; 6px
in at the touch size, on the 48px bell), ringed 2px. What differs from the page: the ring is
always `--background`, where the page rings it in the colour of the ground it sits on, because the
family cannot know that ground (on a card it is the page's colour, 1.08-1.10 apart in dark). The
marker is placed physically, bottom left, as the count's badge is (`-right-1`), so the two stay
diagonally opposite in right-to-left too; neither mirrors. Not looked at in a browser.

## Table density: four ordered steps (`table-density-steps.html`, 2026-12-13)

**Status: approved by the owner on 2026-12-13, as drawn**: comfortable with the round padding
(39.75px on a text-only row), compact at 26px, the comfortable row keeping the row menu's padding
(63px with a menu), and four segments in the picker. When the page was written the status read:
nothing in the packages changes until the owner approves the
two new row heights. The page draws the table axis with four steps in order, roomiest first:
`comfortable`, `normal`, `compact`, `dense` (spec `docs/specs/2026-12-13-open-issues-round-2.md`,
S3). One table of the workshop's repair jobs (job, customer, bicycle, status, due date) is drawn
four times with text only and four times with a row-actions kebab in the last cell, in a light and
a dark pane, with today's `compact` beside the proposed one; the review bar switches the theme. The
table is restated from the shipped class strings of `table/` (`Table`, `TableHeader`, `TableBody`,
`TableRow`, `TableHead`, `TableCell`) and the kebab from `row-actions` (`RowActions`' root and
`RowActionsMenu`'s trigger). `normal` and `dense` restate `density.css` as it ships; the steps are
classes on a wrapper, and the page writes no density attribute.

**Every height is computed from the stylesheet, not measured in a browser**: block padding + font
size x line height + the 1px rule under the row (the last body row has none and is 1px lower). A
row with a kebab adds the menu's block padding and the kebab, 2px + 2px around one line of its glyph
at line height 1 (18px, 15px under `dense`). A header is the head's `height` and its rule.

```
step                  cell padding   text          text-only   with kebab   header
comfortable (new)     10px           12.5px x 1.5  39.75px     63px         36 + 1px
normal (ships)        6px            12.5px x 1.5  31.75px     55px         32 + 1px
compact (proposed)    3.5px          12px x 1.5    26px        30px         28 + 1px
compact (today)       8px            12px x 1.5    35px        39px         28 + 1px
dense (ships)         1px            11.5px x 1.25 17.375px    22px         24 + 1px
```

The arithmetic reproduces the three figures the shipped comment in `density.css` records for
text-only rows (31.8px, 35px, 17.4px); the kebab column is computed only. The order holds in both
columns (39.75 > 31.75 > 26 > 17.375; 63 > 55 > 30 > 22) on one condition: the presence selector
that takes the menu's padding out (`[data-brix-table-density] … [data-slot='row-actions']`) names
`compact` and `dense` instead, because under `comfortable` it would give 43px, lower than normal's
55px. The proposed rules: `comfortable` sets the cell's `padding-block: 0.625rem` and the head's
`height: 2.25rem`; `compact` changes its cell padding from `0.5rem` to `0.21875rem` and keeps its
12px text and 28px head. Comfortable is 39.75px rather than 40 (printed 39.8, as normal's 31.75 is
printed 31.8); exactly 40 needs `0.6328125rem`.

The page ends with four questions for the owner: comfortable's height (39.75 or 40, and its 36px
header), compact's 26px (a stored `compact` keeps its name and its rows become 9px lower), the 63px
of a comfortable row beside a kebab, and whether the picker shows four segments or a select.

**Shipped** as approved: `density.css` carries the comfortable rules (`padding-block: 0.625rem`, a
`2.25rem` head) and compact's `0.21875rem`, and the row menu's padding rule names `compact` and
`dense`; core takes `comfortable` as a table density and writes it, the page axis keeps its three
steps; the appearance picker draws four table segments in the order comfortable, normal, compact,
dense, in both layouts and both packages, with a fourth glyph of three lines 6px apart. Not
drawn, and so not approved in detail: the page draws no picker, and in the 340px popover panel
four equal segments leave each label about 44px, so "Comfortable" is cut with an ellipsis there,
and "Compact" likely too (computed from the classes; seen afterwards, below; `docs/residuals.md`).
The figures in `density.css` are the computed ones above, and the page prints the same computed
figures; neither was measured when it was written.

**Measured afterwards, in a browser, on 2026-12-13, by the controller.** The mockup page at 1440px:
text-only rows 39.75, 31.75, 26 and 17.38px, rows with a menu 63, 55, 30 and 22px, heads 36, 32, 28
and 24px, which is the table above. The Vue playground's table and row-actions pages at 1280px:
text-only rows 39.75, 31.75, 26 and 17.38px, rows with a row menu 62.5, 54.5, 29.5 and 21.5px, half
a pixel under the computed figure at every step. The order holds in both columns; the cause of the
half pixel is not established (`docs/residuals.md`). The same look found the popover picker's
labels cut: "Comfortable" and "Compact" are drawn as "Comf…" and "Comp…", each option 62px wide in
a 258px group; the rows layout is not cut. That is the owner's layout decision.

## The picker's table density as two rows (`appearance-picker-density-grid.html`, 2026-12-13)

**Status: approved by the owner on 2026-12-13, as drawn, with the three recommendations (label
centred, keys unchanged, explicit setting on the table axis).**
The table axis has four steps, and in the `popover` layout four equal segments in the panel's
258px density group leave each label 43.5px, so "Comfortable" and "Compact" are cut (the look
above). The owner chose the fix, and the page draws it before any code: **in the popover panel
only, the table density group is two rows of two segments**, comfortable and normal above,
compact and dense below. The page density group stays one row of three, nothing else in the
panel changes, and the `rows` layout does not change.

The page draws today's panel (English, Compact selected, the labels cut), the proposed panel in
English (Comfortable selected) and with the German catalogue's labels (Kompakt selected), the
proposed group with keyboard focus on the selected segment (Normal) and disabled with a reason
(Dense), and question 1's alternative, each in a light and a dark pane; the review bar switches
the theme, and the theme group's selection follows it. The panel is restated from the shipped
class strings of `AppearancePicker.vue` (`PANEL_LOOK`, the group heading, the density axis row
`grid-cols-[2.5rem_minmax(0,1fr)]` and its label) and `AppearanceSegment.vue` (the group's
`bg-muted` track, an option drawn `full` with `min-w-0 flex-1 px-2 text-xs` over `Button`'s
`sm` size, the selected `default` variant with `font-semibold`, the swatch, the mode glyphs);
the panel draws no density glyphs, as it ships. The trigger is not drawn.

**Every figure is computed from the classes, not measured in a browser**, at a 16px root:

```
group                 per row   option width              label room   group height
tables, today         4         (252 - 3 x 2) / 4 = 61.5  43.5px       34px
tables, two rows      2         (252 - 2) / 2 = 125       107px        2 x 28 + 2 + 6 = 64px
pages, unchanged      3         (252 - 2 x 2) / 3 = 82.67 64.67px      34px
```

The panel's content is 340 - 2 - 32 = 306px, a density group 306 - 40 - 8 = 258px, and its
options share 258 - 2 - 4 = 252px; an option's label has its width less 18px (`px-2` and the
transparent border). The panel grows from 282px to **312px, 30px more**: one segment row (28px)
and the gap between the rows (2px). The 61.5px reproduces the 62px seen in the playground.

The focus ring is not clipped: the group and the in-place panel have no `overflow`, and the
teleported panel's `overflow-y-auto` clips 19px from any segment (1px border, 2px padding, 16px
panel padding) where the ring needs 4px. Between the rows it behaves as between two segments of
a row today: the 2px gap holds its offset, and the ring lies over the edge of the ghost segment
below, since focus follows the selection and only the selected segment is filled.

What would change: `grid grid-cols-2` on the table group in the panel (it wins over the group's
`flex` in `cn`, and `gap-0.5` spaces both axes), in both packages. The page recommends asking
for it with an explicit prop on the table axis, because a rule of "drawn `full` with four
options" would also turn a theme group of four offered themes into a grid. The keys do not
change, and they are not left and right only: `move` takes ArrowRight and ArrowDown as the next
option and ArrowLeft and ArrowUp as the previous one, wrapping, plus Home and End, each move
selecting. In the grid ArrowDown from Comfortable lands on Normal, beside it; moving by a row is
not added unless the owner asks.

The page ends with three questions for the owner, each with a recommendation: whether "Tables"
stays centred across both rows (recommended, no class) or sits at the top row's centre line;
whether ArrowUp and ArrowDown move by a row in the grid (recommended: no, keep them linear, as
every other group); and whether the grid is asked for by a prop or inferred from four options
(recommended: the prop).

**Shipped** (2026-12-13), in both packages. `AppearanceSegment`, which is private, takes a `columns`
setting; 2 adds `grid grid-cols-2` to the group's class string (it wins over `flex` in `cn`); the
picker passes it for the table axis in the panel only, so the panel drawn in place and the
teleported one carry it, and a picker offering four themes keeps its theme group one row. The
label keeps the axis row's `items-center`, and `move` is unchanged. The `rows` layout's markup is
byte for byte as before; the panel's pinned markup changed in the table group's class string
alone. The two rows were not seen in a browser by the commit that drew them, and the German
"Tabellen" runs 4px into the gap beside its column (`docs/residuals.md`).

## Stage 6: settings parts and the QR code (`stage-6-settings-and-qr.html`, 2026-12-14)

**Status: approved by the owner on 2026-12-14, with both proposals built** wherever the page offers
an A and a B, A the default and B behind a prop: the card's badge (`badgeLayout`, `beside` for A
and `inline` for B), the settings list (`variant`, `rows` for A and `tray` for B) and the QR code's
loading and cannot-draw states (`placeholder`, `plate` for A and `themed` for B). The page's open
questions were left as drawn: the label's `leading-none` for a label that wraps, the block's note
in `--muted-foreground`, an empty state's `py-8` inside a block, and the figure in `--foreground`.
The page's banner still reads "proposed", as the earlier stage pages do after their approval. The
page draws six looks before their code was written, each in a light pane and a dark one, and every
figure on it was computed with `packages/tokens/src/contrast.ts` from the shipped theme files, in
house order (kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix
dark).

What each section proposes:

1. **A badge beside a settings card's title**: a slot after the heading and outside it, so the
   heading's name stays the title. A keeps the badge one unit after the title and drops it under
   a title that wraps; B lets it follow the title's last word.
2. **A settings row's aside and figure**: a badge after the row's label, outside the label, and a
   figure in the hint drawn in monospace tabular numerals at weight 600 in `--foreground` (14.11
   at worst on `--card`).
3. **A settings list** of items under a row: a glyph, a title, a muted meta line and small actions
   or one kebab. A draws each item as a row with the row's padding and rule; B draws the items on a
   40% `--muted` tray inside the card's padding, where the meta line reads 4.57 at worst (kingfisher
   light). Long titles wrap.
4. **A settings block** of free content, with the row's padding and rule and no type of its own.
5. **An empty state without a title**, asked for as `titleAs="none"` or `untitled`.
6. **A QR code**: `#0E1117` modules on a `#FFFFFF` plate in every theme and mode (18.90:1), the plate
   the quiet zone, rounded at the theme's radius with a card's hairline; three sizes; the setup
   composition round it with the key in groups of four in a copy field; and the loading and
   cannot-draw states on the plate (A) or on a ground in roles (B).

**Seen in a browser** (2026-12-14), the pane on screen, with `?dev`, on the resting page of the
settings, empty state, copy, data table and QR code pages, a fresh load per theme and mode. In the
Vue playground all six theme and mode pairs: settings 104 readings, empty state 53, copy 49, data
table 502, QR code 35, none below 4.5 on any page but the QR code (below). In the React reference
all six pairs of the settings and QR code pages, with the same counts and the same result, and
kingfisher light and dark of the other three (the data table 504 readings). The copy page's 16
unread readings are the copy buttons' hidden tooltips, as before this stage. The declared open
states of the data table pages were not driven. At 320px the settings and QR code pages draw no
part wider than its box. **No code was scanned with a phone**, at any size or in any mode.

**What the shipped parts do differently from the page:**

- **The card's layout prop is `badgeLayout`, with the values `beside` (A) and `inline` (B).** The
  page names neither the prop nor its values. In `inline` the 2px offset (`align-[2px]`) is on the
  span that holds the caller's badge, where the page puts it on the badge itself; a caller's badge
  is not the family's to restyle.
- **A card is not a region named by its heading.** The page says the region is named by the heading
  alone today. It is not: `SettingsCard` draws the shipped `Card`, a `div` with no role, so a card
  is a region only when the caller gives it a role and a name of its own, and then the name is the
  caller's. The badge stays outside the heading all the same, so the heading's own name is the
  title alone.
- **The row's slot is `label-aside` in Vue and `labelAside` in React, and the figure is a part of
  its own, `SettingsFigure`**, where the page names a slot `aside` and a part `RowFigure`. A hint
  that holds a figure is the `hint` slot (Vue) or a node given to `hint` (React); a string hint
  draws as before.
- **The list's kebab is a `menu` slot beside `actions`**, where the page marks a lone kebab inside
  the actions. Below `sm` the actions go under the text and a menu stays at the end of the first
  line, so with both given the visual order differs from the focus order there
  (`docs/residuals.md`).
- **The list carries `role="list"` and resets itself.** A browser is known to drop the list role of
  a list drawn with `list-style: none`, so the `ul` says it is one; that behaviour was not verified
  in this round. It draws `list-none` in both variants, and
  `m-0 p-0` in `rows`; `tray` sets every margin and its padding itself
  (`mx-[18px] -mt-1 mb-3.5 p-1`), so a page without Preflight draws no bullet, margin or indent
  either way.
- **The playground pages' kebab is the `Dropdown`'s outline trigger shrunk by a class**
  (`size-7 px-0`, with a glyph as its trigger), where the page draws a `ghost` `icon-sm` button.
  `Dropdown` has no variant or size prop, so a page that uses it draws its outline trigger; the
  list's `menu` slot takes whatever trigger the caller puts there.
- **The item's gaps are split by axis**: `gap-x-3 gap-y-2` in `rows` and `gap-x-2.5 gap-y-1.5` in
  `tray`, where the page's notes say `gap-3` and `gap-2.5`; it is what the page measures, 12px and
  10px between the parts on a line and 8px and 6px between the lines that wrap below `sm`. The
  actions' indent stays 44px past a tile and 26px past a bare glyph.
- **The first item's rule is taken off by one variant on the list**,
  `[&:first-child>li:first-child]:border-t-0`, so a list that is the card's first child draws no
  rule above its first item, as a first row does.
- **The tray's glyph keeps `grid place-items-center`** with its tile taken off, as the page's bare
  glyph does, so an svg does not sit on the text's baseline.
- **The item's title and meta line are `div`s**, where the page draws `p`s, so a page without
  Preflight adds no paragraph margins.
- **The item's glyph container is `aria-hidden="true"`**, as the page's tile is. The glyph is
  decoration and the title carries the meaning; a caller who needs a meaningful image there loses
  it, and the docblock says so.
- **The empty state's option is `hideTitle`**, a boolean, where the page offers `titleAs="none"` or
  `untitled`. Without a title the sentence sits 12px under the tile, as the page measures, and an
  empty `title` still falls back to the variant's words.
- **The copy field's `display` is a string, with the separators in it, and a copy listener**, where
  the page draws the groups as spans with a gap and no space between them and puts an `aria-label`
  on the `code` that reads the value whole. `groupText(value, 4)` from `@noix-dev/brix-core` makes
  the string. The copy button writes the plain `value`, and copying by hand writes it too when the
  selection is the whole drawn value; a partial selection copies what the browser copies. **The
  `code` carries no `aria-label`**: ARIA prohibits naming the role a `code` element has, so the
  label would be ignored, and a screen reader reads the groups as drawn. The field in a dialog
  is the eighty-sixth pair, `--foreground` on a 40% `--muted` wash over `--popover`, 13.34 at worst
  (graphite dark), as the page predicts.
- **The QR code's sizes are the three the page draws, 128, 160 and 200, and no other**, and the
  module is a whole number of CSS pixels, where the page rounds it to a whole device pixel: reading
  the device pixel ratio while rendering breaks a server render, and a CSS pixel is a whole device
  pixel at 1x and 2x (ADR 0036). Measured on the page's demo value, 29 modules a side, at a device
  pixel ratio of 1: modules of 3, 4 and 5 pixels, with a quiet zone of 20, 22 and 27 pixels from
  the plate's edge. At 1.5x a module edge can fall between device pixels (`docs/residuals.md`).
- **An empty `value` is the loading state**, which the page does not draw: a caller still fetching
  the value renders the part at once and the plate does not jump.
- **The loading state is a skeleton hidden from assistive technology and a visually hidden
  sentence** ("Loading the code") with `aria-busy` on the root, where the page draws the plate as
  `role="img"` with a name: nothing is an image until there is a code. The hidden sentence takes
  its ground's ink, never the page's: the module ink on the plate (`#0E1117`, 18.90:1 in every
  theme and mode) and `--muted-foreground` on the themed ground, the pair that ground's message is
  drawn in. Nothing paints it, but the contrast walk reads it, and in the page's own ink it read
  1.04 to 1.19 on the plate in every dark mode.
- **The QR code page's "cannot draw" demo is driven by a value the generator refuses**: a number
  cast to a string type (`1042 as unknown as string`), which the generator does not encode, because
  it encodes strings and bytes only. The page draws that failed state, on the plate and on the
  themed ground; a generator that fails to load, the other way to reach it, is not shown there.
- **The too-long glyph is `FileTextIcon`** and the failed one `CircleAlertIcon`, because the page's
  three-line glyph is not in the icon family.
- **The root is a `span`**, where the page draws a `div`, so the part can sit inside a line of text.
- **The themed ground carries `overflow-hidden`** as the plate does.
- **The composition is not a site of `--primary` plain on `--popover`.** The page draws "Can't
  scan?" in `--primary`; the shipped `Disclosure`'s summary draws `--foreground`, so the usage
  example's composition draws that. The themed sentence in a dialog is the eighty-seventh pair,
  `--muted-foreground` on a 40% `--muted` wash over `--popover`, 4.57 at worst (kingfisher light).

**Shipped without a mockup: a data table row that stops opening while its menu is open.** With
`rowActivatable` given per row, a row that held focus and stops opening hands the tab stop on, and
focus moves to the stop now at its position. The round's design said the same of a row whose menu
was open. It does not happen there, and the rule is one: **focus moves to the stop only if it was
in the row itself when the change was seen.** With the row's menu open, focus is in the menu's
panel, so nothing moves: the menu stays open or closes as the user's own action decides. When the
change is seen while the menu is open and the kebab is still there, focus goes back to the kebab
when the menu closes. That holds whether the menu opened from the kebab or from the row (a
right-click, Shift+F10), whether the change came from outside or from the chosen menu item
("Archive", say), as long as the item makes it before the menu closes, and however long the menu
stays open. Two cases end on the stop instead. If the change takes the kebab away (the row has no
actions left), the menu has no button to give focus back to, so focus goes to the stop; focus is
never left on the document while the table has a stop. If the change arrives after the menu has
closed (an item that changes the row after an awaited request), focus is back in the row, so it
goes to the stop as for any focused row. It is the owner's ruling: closing a menu under the user is
worse than a focus move that comes late.

**A row `rowActivatable` refuses that leaves the drawn rows hands focus on too.** It is no stop,
but focus can sit in it (its kebab, a link, a control in a cell) or in the menu it opened. When it
leaves (its own menu item takes it out of the data, say), focus goes to the stop now at its
position, the one that took the place of the next stop after it, else the last stop; with no stop
left in the table, focus is left where the browser puts it.

## Stage 7: actions and levels (`stage-7-actions-and-levels.html`, 2026-12-15)

**Status: approved by the owner on 2026-12-15, with the page's recommended variants**: P1 A (the
neutral ring stays 1.5px at the new 10px size), P2 B (an action row's label and glyph in the primary
ink), P3 the muted threshold drawn dotted beside a dashed warning or danger line, with all three line
styles available, P4 A (no pending chip: a spinner at the box's end while the caller's write runs),
P5 (an action on a settings card's title line) and P6 (the data table's expanded panel at the
visible width, described in words, with no look of its own). The page's banner still reads
"proposed", as the earlier stage pages do after their approval. The page draws each look in a light
pane and a dark one; **no figure on it was computed for it**: every figure it quotes is an existing
contract entry, and the one pairing it names as new (P2 B's ink on a hovered row) is unmeasured.

What each section proposes:

1. **A bare status dot**: the dot alone, `role="img"`, named by the state word, with that word as
   its tooltip; a `decorative` form hidden from assistive technology; and a size step `lg` at 10px
   for a dot beside a page heading. On the open questions: a bare dot is a tab stop only when it is
   given a `title`, and `PageHeader` gets no slot before its title (a dot before a heading goes into
   the title as a decorative dot, or beside the header by the caller).
2. **Action rows in a search select**: rows below a rule that stay in the list, never become the
   value and take the ordinary highlight; B draws them in `--primary-on-wash` at `font-medium`.
3. **A muted threshold**: a `muted` tone in `--muted-foreground` with no band, and a line style,
   `dashed` (today's default), `dotted` or `solid`, for every tone.
4. **A tag input that waits** for its caller's write: the box busy, the typed text kept, a spinner
   at its end; a refused add takes the shipped invalid edge.
5. **An action on a settings card's title line**, after the heading and the badge, pushed to the
   end, on a line of its own at the start on a narrow card.
6. **The data table's expanded panel** drawn at the visible width of the table's scroll box.

**What the shipped parts do differently from the page:** recorded below as each family lands.

- **The bare dot keeps the item's root**, a `span` with `STATUS_DOT_ROOT` (an inline flex row,
  centred), carrying `role="img"`, the name and `data-bare`, around the `aria-hidden` dot, where the
  page draws the bare dot either as an `inline-grid` box around the dot (P1 a) or as the dot itself
  with the role (P1 b and c). The box is the dot's size either way, and the root takes the 3px
  radius only with the focus ring, when a `title` makes it a tab stop.
- **`lg` is a size of every status dot**, labelled ones included, not of the bare form only.
- **The settings card's container is its title line, not the card.** The page puts the container
  query on the card. The shipped card is a flex column whose title line stretches to its full
  width, so the line itself is the container (`@container/settings-card-title`, drawn only while an
  action is given): inline-size containment then reaches the heading, the badge and the action and
  nothing in the rows, and a card without an action is not a container at all. The query measures
  the line's content box, the card less its 18px padding on each side.
- **The settings card's wrap width is `18rem` of that line** (`@max-2xs/settings-card-title`), a
  card under 324px, which the page left to the owner ("between 320px and 360px"). It is Tailwind's
  named step nearest the bracket's lower end. Between that width and the one where the line no
  longer fits, a wrapped action still lands at the end of its line.
- **The inline layout's first item is `flex-[1_1_12ch]`**, the page's CSS, where its list says
  `flex-1`: with a zero basis the action would never wrap under a long title.
- **The rule above the action rows is `role="presentation"` and `aria-hidden`**, where the page's
  markup gives it `role="separator"`: a listbox owns options and groups only, so the rule is drawn
  and not heard. Its look is the page's, the menu separator's `bg-border -mx-1 my-1 h-px`.
- **An action row is its own constant, `OPTION_ACTION`**, the page's `OPTION_ROW` with
  `flex items-center gap-2`, `font-medium` and `text-primary-on-wash` restated in one string, and
  its glyph `OPTION_ACTION_GLYPH`, `size-4 shrink-0`, in the row's ink. The page's markup draws the
  glyph `aria-hidden`; the shipped glyph is too.
- **P2 B's ink on a hovered row is measured now**: `--primary-on-wash` on an opaque `--muted`, a
  `pairs` entry enforced at 4.5:1, 8.57 10.23 8.84 5.58 5.32 6.47 in house order (noix light the
  thinnest). That ground is drawn while the pointer rests on an action row and the keyboard's
  highlight is on another row. The row the pointer moves over becomes the highlighted one, and
  `hover:bg-muted` outranks `bg-accent`, so that row draws `--accent-foreground` on `--muted`, the
  existing option rows' pointer pairing, which is not an entry.
- **A tag being removed keeps its remove button**, `aria-disabled`, with the spinner in place of
  its cross and its presses ignored, where the page draws a hidden `span` there: the button keeps
  its place in the tab order and the focus it holds, so a refusal finds the focus where it was.
  The look is the page's. It is the chip's own new `busy` prop, so `Chip` draws it in both
  packages; the 11px is the cross's own `CHIP_REMOVE_ICON` (`size-[11px]`) laid over `Spinner`'s
  `sm`, and `Spinner` gets no new size.
- **The box's spinner is `TAG_BUSY`**, the page's `.tbs` as utilities,
  `grid h-[26px] w-5 place-items-center text-muted-foreground`, after the input. It is drawn for an
  addition only; a removal draws its spinner in the chip, as the page's removing pane does.
- **The refusal's message takes the shipped route**, `onRefusalChange` / `refusal-change` to the
  caller's `FormField` error, as the page draws it (the page's second open question). The live
  region says "Tag {tag} was not added", "Tag {tag} was not removed" or, for a change of more than
  one tag, "The tags were not saved".
- **A plain Enter while a commit waits is cancelled**, so it neither adds nor submits the form
  around the field; the page's third question answered "no second commit", and a busy button
  ignores its presses the same way.
- **A split paste that is refused leaves the input as it was before the paste**: the parts are
  still on the clipboard, and text with a separator in it cannot stand in the input as one tag.
- **The muted threshold and the line styles (P3) and the data table's expanded panel (P6) ship as
  the page draws them**, with no deviation to record.

## Stage 8: range and frame (`stage-8-range-and-frame.html`, 2026-12-15)

**Status: approved by the owner on 2026-12-15, with the page's recommended variants**: P1 A (a 4px
track, a `--background` thumb with a 2px `--primary` edge), P2 A (the value at the end of the label
line), P3 A (the ends under the track, on by default, can be turned off), P4 A (a tick and a
caption for a marker), P5 (two thumbs that may meet and never pass), P6 no ticks by default and B
behind a `ticks` prop, P7 A (the 28px thumb, a 6px track and a 48px row at the touch size), P8 (the
navigation column from top to bottom, its head at the bar's height), P9 (a mark-only head in the
rail, a full-width bar at phone width), P10 A (`bar="frame" | "content"`, default `frame`) and P11 A
(the bar stays while the content scrolls). The page's banner still reads "proposed", as the earlier
stage pages do after their approval. The page draws each look in a light pane and a dark one; **no
figure on it was computed for it**: every figure it quotes is an existing contract entry. The
pairings it named as unmeasured were measured when the slider shipped and are entries in
`contract.json` now, whose sites name `slider/`.

The page's three open points, decided as it recommends:

1. **The brand goes to the head of the navigation column** behind a new prop of `NavSidebar`,
   `columnBrand`: the column draws its brand outside a drawer too, in the drawer head's look.
2. **In `content` mode the footer sits under the content column only**, because the column runs to
   the bottom of the frame.
3. **A marker's caption near an end hides that end's label** rather than taking a second line.
   The slider measures the caption against the two end labels after layout, with a 12px gap, and
   draws an end label it would cover `invisible`, so it keeps its place and stays out of sight.
   A caption that centring would take past the track's start or end is held to that edge instead
   (`start-0` or `end-0`, logical, so it holds in a right-to-left page; core's
   `sliderCaptionPlace`), so it never leaves the slider's width.

The page records the whole stage: the frame's arrangement, the navigation column's brand, the
field's label line and the `Slider` family.

**What the shipped parts do differently from the page:**

- **The prop is `barOver`, not `bar`** (P10 A), in both packages, with the page's two values and
  `frame` the default: in React `bar` is already the bar's node, and one name in both packages is
  worth more than the page's name in the Vue package alone. The root carries `data-bar="content"`.
- **The content column is an element of its own**, `data-slot="frame-column"`, a flex column
  beside the navigation region that holds the bar, the content region and the footer, where the
  page draws the frame as one grid with named areas. A frame without `barOver="content"` draws no
  such element.
- **`barOver` is set once.** The page draws the two arrangements as two frames and says nothing of
  switching between them. The two are different trees, so changing `barOver` at run time remounts
  what the frame holds: in Vue the bar, the navigation and the content, with their scroll position,
  open navigation groups and focus; in React the bar and the navigation (the content stays mounted,
  measured in jsdom). Both docblocks say so.

The slider (P1 to P7) differs from the page in these places:

- **The value of a range folds a shared unit itself.** `format` is given one value at a time, so the
  page's "10 – 40 days" cannot come from the caller: the slider writes both ends and drops the first
  one's unit where the two end in the same unit after a space (core's `sliderRangeText`). "30 – 30
  days" is written as the page draws it; a caller that wants "30 days" writes its own text beside a
  slider with `hideValue`.
- **Outside a `FormField` the value takes a row of its own** above the track, at the end of the row,
  in the label line's value look, because there is no label line to put it at the end of. The page
  draws the slider only inside a field.
- **The thumb's hover and drag washes are rings of the thumb**, a 4px and a 6px `--primary` wash
  at 15% and 20%, drawn outside the 2px edge, which the page names without drawing their widths.
  They are recorded in `contract.json`, not enforced, as decoration.
- **A press on two thumbs that have met moves the one the drag travels toward** (P5), decided on
  the first move rather than on the press, since a press alone does not say which way it is going.
  Home and End on a range move the focused thumb, as far as the other, where both engines would
  move the first or the last thumb whichever has focus.
- **The ticks' and the marker's positions are computed by the family** with the thumbs' formula;
  the engines place the thumbs. Whether a thumb set on the marker's value covers its tick exactly
  has not been looked at (`docs/residuals.md`).

## Stage 9: presence (`stage-9-presence.html`, 2026-12-17)

**Status: approved by the owner on 2026-12-17, with all nine of the page's recommendations**: a new
`Avatar`, with `RecordAvatar` unchanged and no other family moved onto it; the state roles as the
tones, with no new role and no new token; a centre dot of its own for "in a meeting"; badge
separation P1 B, the face cut out round the badge with a CSS mask (a 2px gap, 1.5px at 22px); P2
as drawn, a glyph per state from the 10px badge up and fill against hollow only at 22px; chip P3
A, filled, `CHIP_BASE` on the timer chip's resting 40% `--muted` ground; `until` as a string the
caller formatted; no "offline" state, `unknown` covering it and `state` renaming the word;
`AvatarGroup` named by everyone when nothing is printed and by the sentence with `summary`; and
`AvatarGroup` shipped (P5 B), without badges and without a press on the counter. The page's banner
now says so; its section tags still read "proposed", as the page was drawn. The page draws each
look in a light pane and a dark one; **no figure on it was computed for it**: every figure it
quotes is an existing contract entry, and the pairings it names as new are measured or recorded
where the family ships (`contract.json`, `docs/residuals.md`).

What each section proposes:

1. **The badge and its separation** (P1): four sizes, 22, 28, 34 and 44px, with an 8, 10, 12 and
   14px badge on the edge at the bottom end; B cuts the face round the badge, so the gap shows
   whatever the avatar sits on.
2. **The state beyond colour** (P2): a tick for available, a solid fill for busy, a centre dot for
   in a meeting, clock hands for away, a bar for do not disturb, a hollow ring for unknown, and no
   badge for hidden; the avatar is an image named "name, state".
3. **The presence chip** (P3): the dot or a 20px face with the name, the state word, an optional
   "until" time and a pencil for a state set by hand; a tab stop with a tooltip only with `title`.
4. **In context** (P4): a card's list with decorative faces and chips, and a navigation column whose
   faces are named by their state.
5. **The stack** (P5): overlapping faces cut round the next one, a counter of `--muted` with
   `--foreground` ink, and a printed sentence with `summary`.
6. **The API** (P6): `Avatar`, `PresenceChip` and `AvatarGroup` in one family, `Presence` and its
   tone map in core, twelve labels.

**What the shipped parts do differently from the page:** recorded below as each family lands.

**The Vue family** (`packages/vue/src/components/presence/`), read against the page and looked at
in a browser once, by the controller: the Vue page in Chromium, noix light (see the React line
below for what was and was not seen):

- The badge sits at the bottom **end** (`end-0`), and each cut-out mask has an `rtl:` twin, so in
  a right-to-left page the badge and the cut move to the bottom start together; the page drew the
  left-to-right case only (`right: 0`). A stack's masks have the same twin.
- The badge glyphs are the page's own paths, byte for byte, at the page's size (the badge less 3px).
  The chip's two marks are not the page's symbols: the pencil of a state set by hand and the crossed
  eye of the hidden state are the icon family's `PenLineIcon` and `EyeOffIcon`, at 12px.
- A stack's overlap is a fixed length per size (28% of 22, 28, 34 and 44px: 6.16, 7.84, 9.52 and
  12.32px), and its cut is centred 1.22 faces from the face's start, because a mask cannot take a
  percentage of a sibling.
- In a compact or dense table the face form folds to a dot before the name, as the page's compact
  row does, and the dot after the name goes with the face. The page keeps the separator there
  ("dot, name, ·, word"); the shipped rule hides it too, so the folded chip reads "dot, name, word"
  (`density.css`). The plain chip only gets smaller.
- The stack's accessible name, with nothing printed, is every name joined by a comma and no "and":
  the label contract has no list pattern, and adding one for a single join was not worth a key.
- A person whose name is blank is skipped by a stack everywhere: no face, no count, no name. The
  page has no such person.
- A picture that fails leaves the initials; a failure before hydration is read from the image on
  mount. The initials stay under a loaded picture, so a picture with transparent areas shows them
  through it (`docs/residuals.md`).

**The React family** (`packages/react/src/components/presence/`) draws the same markup from the same
class strings, every point above included: rendered side by side over 189 cases in English, German
and Polish, the two trees are identical apart from the tooltip engine's attribute on a titled
chip's root (`data-grace-area-trigger`, which the Vue engine writes and Radix does not). The
controller looked at the React page in Chromium, kingfisher dark, and at the Vue page in Chromium,
noix light: the badges, the cut-outs on a hovered navigation row, the chips, the stack and the
fold in a dense table drew as the page does. Nothing was looked at in graphite, in Safari or
Firefox, in a right-to-left page or over a photograph.

## Stage 10: month navigator (`stage-10-month-navigator.html`, 2026-12-17)

**Status: approved by the owner on 2026-12-17, with all thirteen of the page's recommendations**:
a new `MonthNavigator` family (M7 A), the date fields' panel staying their private part and the
calendar view one view model; its own grid on the calendar maths core already holds, with the
grid's keys moved into one core helper both calendar families call; a door, `month-navigator`, for
the calendar view's reason, in `DOORS_COVERED`, with moving the locale week start into core left as
a separate decision for both calendar families; the mark A, one dot per marked day, neutral unless
the caller gives a tone; `marks` (days) from the caller, plus `calendarMarks(events, timeZone)` in
core, which spreads the calendar view's events over their days with the view's own zone rules; the
shown range B, the opaque `--muted` band, for any range shorter than the month on show and none when
it covers it; the header A, the title between the chevrons, with PageUp and PageDown a month and
Shift with them a year; week numbers pressable only when something listens, and then in the grid's
one tab stop; today on a selected day keeping the panel's look, so the two stay one decision; the
date defaults' week start (Monday), as the calendar view, with `weekStart="locale"` for the
language's; contract entries for the sidebar ground rather than a `surface` prop; six weeks always;
and no footer with "Today". The page's banner now says so; its section tags still read "proposed",
as the page was drawn. **No figure on it was computed for it**: every figure it quotes is an existing
contract entry, and the pairings it names as new are measured or recorded where the family ships
(`contract.json`, `docs/residuals.md`).

What each section proposes:

1. **The day** (M1): the date fields' panel's day, string for string, in every state, on a card, a
   popover and the navigation column; one selected day or none.
2. **The mark** (M2): a dot under the number, one per day (A); `--primary-foreground` on a selected
   day, at half strength with an unavailable one; the count in the day's name.
3. **The shown range** (M3): the opaque `--muted` band (B), its ends rounded as the range picker's.
4. **Header and week numbers** (M4): the title between the panel's chevrons (A); the ISO week
   number in front of each week, plain, or a button when something listens.
5. **Sizes** (M5): 32px days, 40px with `large`, 48px under the touch control size; the width
   follows the container up to the panel's 252px; no density axis.
6. **In context** (M6): beside the agenda, in the navigation column, in a popover.
7. **Where it lives** (M7): a new family on core's maths, behind its own door.
8. **The API** (M8): `MonthNavigator`, `MonthMark` and `calendarMarks` in core, the labels.

**What the shipped parts do differently from the page** (the month navigator, both packages):

- **The mark is one element.** The page draws a container holding a dot; the family draws the dot
  alone, a `span` under the number (`MONTH_NAVIGATOR_MARK`), hidden from assistive technology,
  because a day draws one dot at most and the count is in the day's name.
- **The band is rounded at each row's ends as well as at the range's.** The page rounds the
  range's two ends; a range that wraps onto a second week would then run square into the grid's
  edge, so a band day in the first or the last column takes the rounded end too.
- **A selected day keeps its fill inside the band**, as the page's recommendation on today keeps
  the panel's look: the band is a ground, and the selected day is drawn on it, not under it.
- **Under the touch size a day is 48px high, not 48px wide.** The width follows the container up to
  22rem (24.625rem with week numbers, read with `:has` on the week column rather than with an
  attribute of its own), so a day in a narrower container is narrower than 48px. It is recorded in
  `docs/residuals.md` rather than counted as a target the size meets.
- **A week number is a little more than the page draws.** Its ArrowUp and ArrowDown stop at the
  first and the last of the six weeks, as a listbox's arrows do; Enter and Space are taken whole,
  so a held key asks for the week once; the number of a week wholly past `min` or `max` is
  disabled with the recipe's `opacity-50` and is never reached; and back from the first available
  day of a week that `min` cuts reaches that week's number.
- **The chevrons mirror in a right-to-left reading direction**, as the calendar view's do
  (`rtl:-scale-x-100`), where the date fields' panel they are restated from does not.
- **The fill is the page's rule, after a fix wave.** The first commit kept a pressed day filled
  with no `date` given, and the Vue family kept a cleared `date` filled. Now the fill is the given
  `date` alone (and in React `defaultDate` with the component's own day, under the fixed
  translation); a press only asks.
- **The calendar view's keys changed with it.** Both families now take the arrows, Home and End
  from core's `calendarGridKey`, so in the calendar view Home and End with Alt or Meta are the
  browser's, as a modified arrow already was, and with Ctrl as well; each calendar view suite
  holds it.

## Stage 10: table cards (`stage-10-table-cards.html`, 2026-12-17)

**Status: approved by the owner on 2026-12-17, with all nine of the page's recommendations, and
built on 2026-12-17 in both packages**: a prop on `DataTable`, `cardsBelow`, with the card list a private part of the family
(`DataTableCards.vue`) that the table draws in its place; the script swap on the breakpoint,
without `initial`, so a server and jsdom draw the table and a client mount that is not hydrating
draws the cards in its first render; the viewport's width, a breakpoint name or a media query
(`cardsBelow="(min-width: 0px)"` forces cards); the touch size following the application's axis
rather than written on the list, with the family's documentation telling an application that draws
cards on phones to set it; `cardTitleColumn` and `cardStatusColumn` on the table and `card: false`
on a column; A–Z and Z–A as the sort words, a per-column direction word left for later; a tree
table-only, with a development warning, and `treeFlat` drawn as cards with the path; the row menu at
the pointer only from a mouse, a touch's long press left to the browser; and `tableSelectAllRows`
printed as it is. The page's summary carries the rest of the decision: the card look A, a card per
row (B, a divided list, under `flush`); fields A, one line per field, values wrapping and an empty
value printing the dash; the outset focus ring (inset under `flush`); sort A, one button and the
head's menu; the head's box with its words printed; groups and panels supported in cards; the
table's spinner on the first load; and a list of cards with a `dl` each, the row keyboard kept. The
page's banner now says so; its section tags still read "proposed", as the page was drawn. **No
figure on it was computed for it**: the grounds it names as unmeasured are the table's own today
(a status badge on the hovered, chosen or menu-open wash, the inset ring under `flush`, the group
band and the reload bar), to be measured or recorded where the family ships.

**What the shipped parts do differently from the page** (the data table, both packages):

- **No private `DataTableCards` part.** The table draws the cards itself, from one place (render
  functions in the Vue family, plain functions in the React one), because a card carries every
  state a row does (the stop, the washes, the press, the menu, the keys, the panel) and that state
  is the table's. A card is an `li` with the row's `data-testid="data-table-row"`,
  `data-row-key` and `data-body-row`, so the row keyboard and the focus rules walk cards unchanged,
  across the groups' nested lists.
- **The sort control is the outline `Button`, found by `data-testid="data-table-sort-control"`**
  rather than by a slot of its own: it keeps `data-slot="button"`, which is what the touch size's
  button rule reaches. Its glyph is up and down chevrons where the page draws an arrow pair, and a
  caller replaces it (`sort-icon` slot, `sortIcon` prop). Its menu is the sort head's, with
  `data-table-sort-<column>-<direction>` rows and Clear sort except under `asc-desc`.
- **The column menu keeps its glyph through a new `compact` prop on `ColumnMenu`**, which names the
  trigger `tableColumns` and gives it `data-slot="column-menu-trigger"`, the touch rule's target.
  The table passes it only while it draws cards, so the table's own trigger is unchanged.
- **A column with an empty label**, which the page does not draw, goes under the fields with no
  term (`data-table-card-extra`), since a `dt` with nothing in it names nothing.
- **The cell slot is told the layout** (`layout: 'table' | 'card'`), so a caller can draw a
  shorter value on a card without a second slot; the page names no mechanism for it.
- **The caret's 48px target is a wrapper** (`data-table-card-caret`) the touch rule grows, because
  `ExpandCaret` takes no slot and every pinned table snapshot would move with one.
- **The washes are one opaque mix**, `color-mix(in oklab, var(--muted) 50%, var(--card))`, so a
  hovered, chosen or menu-open card reads the same over the page and over a card. The gate cannot
  read a `color-mix()`, so the contract's 50% `--muted` entries, which composite the share in sRGB
  as a table row's `bg-muted/50` does, stand in for it: a flush card's inset ring reads 3.15 at
  worst there (noix light) and 3.14 by hand on the oklab mix, and the field labels 4.53 on both
  (kingfisher light).
- **The density steps the page leaves open are interpolated**: `compact` sits between the page's
  normal and dense (10px block padding, 8px between lines, 2px between fields), and `comfortable`
  pads 16px on every side.
- **Focus crosses the swap**: a row or a card, or a control in it, that holds focus when the
  viewport crosses the breakpoint hands it to the same row in the other layout: to the matching
  control (by its `data-testid`, else its `data-slot`, else the slot it sits in; in a panel, the
  control at the same place), else to the row when it is a stop, else to the row's first control,
  else to the stop at its position. It never falls to the page, whether or not rows are stops.

## Stage 10: list and detail (`stage-10-list-detail.html`, 2026-12-17)

**Status: approved by the owner on 2026-12-17, with all ten of the page's recommendations, and
built on 2026-12-17 in both packages**: flush panes and a rule (L1 A); `fill` on `FrameSidebar`, additive and with its own
test, as the seam, rather than the frame cancelling the region's padding; no boxed content width
under `fill`; `resizable` as an opt-in, the width a model the caller stores and no storage in the
frame (ADR 0017); the phone's back control a link through the door (`backTo`) by default, `@back`
for a caller that knows the list is behind; focus on the back control when the detail opens on a
phone; no empty detail while `listBusy` is set, and `emptyHidden` for an empty or failed list; no
key between the panes now (the skip link and the two named regions cover it); `stackBelow` as a
prop taking a breakpoint name, `md` of the frame's width by default; and no third pane (L6 A, the
navigation column is the third). The page's summary carries the rest of the decision: named list
sizes (`md` 340px), resizable opt-in; the separator A, a rule with its grip at rest; the empty
detail built in (`EmptyState`) and loading composed, with `aria-busy` props; the phone A, a swap in
place with the list kept mounted and invisible, `open` the caller's from its route; each pane's
head, scrolling body and foot, the list's rows taking the inset ring; a container query on the
frame (L7 A); a skip link and named regions; and `FrameListDetail`, `fill` on `FrameSidebar` and
four labels as tabled (a fifth followed, below). The page's banner now says so; its section tags still read "proposed", as
the page was drawn. **No figure on it was computed for it**: the pairings it names as new (a
badge's tone wash over a chosen row's `--muted` and over a hovered row's 50% wash, the inset
`--ring` on both) are now entries where the gate can spell them (CLAUDE.md, invariant 3, "the
list-detail frame"); the badge on a hovered row is a wash over a wash and is in
`docs/residuals.md`.

**What the shipped parts do differently from the page** (`FrameListDetail` and `FrameSidebar`'s
`fill`, both packages):

- **The stacking is a table of class strings per `stackBelow` name** (`frames/listDetailClasses.ts`,
  restated in each package), because a container query's width has to be a literal Tailwind can
  read. Every name of core's `BREAKPOINTS` has its row; the page draws `md` only.
- **The detail's head is drawn while an item is open even with no `detail-head`**, because it
  holds the back control; side by side it is then hidden (`hidden`, and `inline-flex` below the
  breakpoint), so a wide frame draws no empty head. The page draws the head with a row in both.
- **The back control is a button that emits `back` (React `onBack`) whenever no link can be
  drawn**: with no `backTo`, as the page says, and also with a `backTo` the link door cannot draw
  (a route object with no way to an address), so the stacked detail always has its way out. The
  React frame takes `onNavigate` for it, as `PageHeader`'s back link does.
- **Focus is moved only while it is in the frame or nowhere** (on `body`): the page's table says
  when it moves, and this is what "never stolen" was taken to mean. The way back into the list
  looks for the element that last held focus in the list pane, then a row with `aria-current` or
  `aria-selected="true"` in the list body, then the pane itself, which takes focus
  (`tabindex="-1"`) as the detail pane does for the skip link and `focusDetail()`.
- **The separator's focus ring is drawn on the grip**, as the page draws it (the recipe's ring and
  gap, through a `group-focus-visible` variant), not on the 1px rule, which takes the hovered and
  dragged look (`--ring`, and a 1px ring of it) instead. Its reach is 4px either side of the rule
  (a `before` element).
- **A key at an end writes nothing**: Home at the minimum, or an arrow clamped at an end, leaves
  the width as it was and emits no `update:listWidth` (React calls no `onListWidthChange`), in both
  packages, so a caller that stores the width is not written to for nothing. A double click is
  compared with the stored width instead, so it puts back the size even while the frame draws a
  stored width clamped. An arrow, Home or End pressed with Alt, Ctrl or Meta is the browser's
  (core's `frameSeparatorStep` answers `null`), as the radio families leave it; Shift is the
  large step.
- **A frame narrower than the width allows draws the width clamped and writes nothing back**: the
  caller's stored width stays the reader's preference, and a wider frame draws it again.
  `aria-valuemax` follows the frame, down to 240 when the frame has less than 600px.
- **The pointer engine guards the separator, not the root**, because the root is where a
  consumer's listeners land, and the engine's guard adds listeners of its own (a touch's held
  `contextmenu`, a `touchmove`). A touch press becomes a drag after the engine's 250ms hold, as on
  the board and the sortable list; the separator is `touch-none`, so the page does not scroll
  under it meanwhile.
- **Under a frame that scrolls as a document** the list-detail frame finds the mode itself, from
  the `data-scroll="document"` the sidebar frame writes on its root (`in-data-[scroll=document]:`),
  and takes the viewport less the bar and sticks under it, as the page says; a caller sets nothing.
- **The detail is a named region in every state**: by `detailLabel` while an item is open, by the
  empty state's title while the built-in empty state is drawn, and otherwise (an open item with no
  `detailLabel`, a caller's `empty`, a busy or hidden empty detail) by a fifth label,
  `frameListDetailDetails`, "Details". The page tabled four labels.
- **The hidden pane is also `inert`** once the frame has measured itself after mount, beside the
  page's `invisible`, so a caller's child made `visible` cannot take focus or a press; painting
  such a child is still the caller's. The server's markup carries no `inert`.
- **The stacked check reads the root's content box**, as the container query does, and the root
  takes `w-full`, so it keeps its width as a flex item (a size container has no content width of
  its own).
- **Focus that would fall to the page is moved**: widening with focus on the back control (drawn
  only stacked) moves it to the detail pane, and narrowing with focus in a caller's empty detail
  moves it into the list. Narrowing with an item open also moves focus on the page to the back
  control, but only when this frame held focus last (a row the swap blurred), never focus the
  reader left on the page or another frame's; such a move scrolls nothing (`preventScroll`), and
  the frame's first width above 0 is its first layout, not a change.
- **Left as they are, and recorded** (`docs/residuals.md`): the separator's 4px reach covers the
  inner 4px of the list's scrollbar at its end edge; the touch hold is the engine's 250ms and the
  reach 9px, with no control-size rule; the list body pays no ring room, so a control with the
  outset recipe in it is the caller's to inset; the back caret does not mirror in a right-to-left
  page, as `PageHeader`'s does not.
- **The skip link takes `z-10`**, the separator's layer, rather than a layer of its own: it is
  inside the list pane and never meets the separator.

## Stage 11: message list (`stage-11-message-list.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built since (in both packages on 2026-12-18; as built below)**: a new family, `MessageList`, in the barrel of both packages, with its words in a core
label module; fixed fields (sender, subject, preview, date, the unread, flagged, attachment, answered
or forwarded markers, a thread count and an optional face) rather than a row slot, so every row's
height is known per density and line count; a "load more" end with `autoLoad`, windowing left for
later behind a prop; dragging rows out to a folder tree later, in its own slice with the drop target;
the date formatted by the family from a `Date`, a number or an ISO string through `Intl` in the
provider's language, with a `now` prop, and `formatDate` for another form; two models, `active` and
`selected`, and three events, `open`, `load-more` and `retry`, marking a row read being the caller's
rule on `update:active`; the active row on opaque `--muted` with a 3px `--primary` bar at its start,
every muted ink on it turning `--foreground`; a checked row on the 50% row wash, as `DataTable`'s
chosen row; and an opt-in face per message, off by default. The page carries the rest: unread as
three cues (the 8px dot, the weight, the date's ink); the thread count a new outlined count rather
than the neutral badge; the four table densities; a listbox with one tab stop, `aria-activedescendant`
and `aria-multiselectable`, its keys clamping; a head slot that a selection bar replaces while rows are
checked; skeleton rows on the first load and `EmptyState` for empty and failed; and a container query
below 400px that wraps the preview. The page's banner now says so; its section tags still read
"proposed", as the page was drawn.

**The contract entries the family will add** (M8), both indicators enforced at 3:1 and spelled the
wash as the ink over the page, the shape as the ground: the unread dot and a checked box,
`--primary` against the 50% `--muted` wash, 8.95 12.00 9.25 6.32 5.57 7.42 in house order; and the
flag star, `--warning` against that wash, 4.81 9.53 4.81 8.78 4.83 9.10. Every other pairing is an
existing entry. The thinnest it leans on are the active row's focus ring, `--ring` against `--muted`
at 3.01 (noix light), and the muted ink on the row wash at 4.53 (kingfisher light).

**What the shipped parts do differently from the page:** in "Stage 11: message list, as built" below.

## Stage 11: tree navigation (`stage-11-tree-nav.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with all eighteen of the page's recommendations, and
built in both packages on 2026-12-18, the first slice (no moving rows)**: a new family, `tree-nav`, with `TreeNav` and `TreeNavSection` in the barrel, put in
`NavSidebar`'s slot and importing nav's class constants; flat rows with `parentKey`, as the data
table's tree; the open folders a caller's model (`v-model:open`), the current row's shut ancestors
opened once and no storage in the family; a shut folder showing the sum of what it hides in the same
pill (A), danger if any hidden count is; unread in bold from a row flag, `strong`, never from the
count; the chevron at the row's start in `ExpandCaret`'s ink at full strength, an `aria-hidden` pointer
target inside the treeitem rather than a button; roving tabindex, not `aria-activedescendant`; rows as
links with `role="treeitem"` through the link door, `aria-current="page"` on the current row, `select`
for a row without `to`; drop targets in the first slice (`canDrop` and `drop`, no mark on a refusal,
hover-open after 700 ms); moving rows opt-in (`movable`) and in a second slice; the drop mark a dashed
`--primary` edge on a 10% `--primary` wash; rename through the caller's dialog (A); the kebab in the
count's place on hover and focus, `aria-hidden` and no tab stop, drawn on the current row where there
is no hover; one tree per account under a `TreeNavSection` whose heading can be a disclosure (A); in
the 56px rail, the top rows that carry an icon (A); a cut-short row's full name as its accessible name
always and a tooltip only while it is cut; the optional `*` key; and the tree recorded as a fourth
"Keyboard ends" pattern in the family's commit. The page's banner now says so; its section tags still
read "proposed", as the page was drawn.

**The contract entries the first slice added** (the page's contrast record, now the
hundred-and-fifth and hundred-and-sixth of `pairs` and the ninety-fifth to the ninety-ninth of
`indicators`: two pairs and five indicators), in house order. Pairs, enforced at 4.5:1: a
drop-marked row's name, `--sidebar-foreground` on 10% `--primary` over `--sidebar`, 16.09 13.88
14.23 12.02 14.35 12.35; the current row while drop-marked, `--primary-on-wash` on that wash, 7.59
9.80 7.71 5.50 4.78 6.36. Indicators, enforced at 3:1: the dashed edge's outer side, `--primary`
against `--sidebar`, 8.95 12.11 9.07 6.46 5.51 7.51; the dashed edge on the wash it encloses, spelled
the wash as the ink, 7.59 9.80 7.71 5.50 4.78 6.36. Recorded: the drop wash alone against the
column, 1.15-1.24; the focus ring on a drop-marked row, 2.71-9.80, **2.71 in noix light, under
3:1**, which joins the owner's ring bundle; and the neutral count's `--muted` fill on a filled row,
1.00-1.07. The second slice, which moves rows, will add what the page records for it: the drop line
and the lifted ring as sites of `--primary` against `--sidebar`, and `--primary` against
`--sidebar-accent`, 8.56 10.22 8.29 5.58 5.11 6.47. The inline-rename pair is not added, rename
being the caller's dialog.

**What the shipped parts do differently from the page** (`TreeNav` and `TreeNavSection`, both
packages):

- **`current` is the caller's key**, not the route's match (T8): the family reads no router.
- **`countCap`** falls back to the column's cap (`NavSidebar`'s `countCap`), then 99.
- **A shut folder's spoken sum** is the family's sentence with the number (`treeNavSum`, "In this
  folder and its sub-folders: 5"), never the caller's `countLabel` wording, which names one row's
  count only. The section's sum is `treeNavSectionSum`, which says the full number.
- **The section's sum takes the column's cap** (`countCap`, else 99), as every row's pill does, so a
  shut account with 1,240 waiting draws `99+` and the screen-reader sentence says 1240. This is the
  controller's ruling in the fix wave, not the page's (the page drew no sum that large); the owner
  may change it.
- **The tooltip of a cut-short name is a description**, so while it is open a screen reader hears
  the name twice, once as the row's name and once as its description.
- **Drop targets take native drag and drop only** (ADR 0039). The 700 ms hover-open applies to any
  shut folder with children, and auto-scroll while dragging is the browser's.
- **Moving rows is not in this slice.** A drag that starts on one of the tree's own rows (a link row
  is a native drag source) is not a drop from elsewhere: the tree watches `dragstart` on its root and
  ignores that drag until it ends, so it asks `canDrop` nothing, draws no mark, opens no folder and
  emits no `drop`. The second slice's `movable` is what will take such a drag.
- **A drag leaves the tree when its depth is back at 0.** The root counts one up for every
  `dragenter` it hears and one down for every `dragleave`, never below 0, and resets on a drop and
  on `dragend`; no `relatedTarget` is read. The drag model fires the enter on the new element
  before the leave on the old one, so a crossing inside the tree never reaches 0. The end that 0
  asks for waits one task, and a `dragenter` inside cancels it, which is only for an engine that
  fires the two the other way round (`docs/residuals.md`).
- **A drag of the tree's own row that never sends `dragend`** (the row was removed while dragged)
  is forgotten when a drag that carries files arrives.
- **A focused row that leaves the rows hands the focus on**, to its next drawn sibling, else the one
  before it, else its parent, else the first row (core's `treeNavRefocus`), and only while the tree
  held the focus; a row a shut folder hides hands it to that folder.
- **`*` with no shut sibling does nothing** and starts no type-ahead prefix.
- **`handlerOrder.test.ts` has no `drop` row.** `drop` is the family's emit, so a consumer's `@drop`
  on `TreeNav` is the family's event and never a native listener on the root that could run first
  (React: `onDrop` is the family's callback). A consumer reaches the native `drop` through a
  listener on the element, which is the DOM's order and not the family's to state. The root's
  `keydown` and `dragover` rows stand for the drop path's own listener order.
- **A disabled row is a `div`**: it stays focusable, opens and shuts, keeps its menu, and takes no
  drop and selects nothing.
- **A shut section keeps its tree mounted and hidden**, so its counts still reach the heading and
  the column.
- **The chevron's pointer labels the page drew are not added**: the chevron is `aria-hidden`.
- **The rail with an `icon` slot** (React: the `icon` prop) draws every top row, since each has a
  glyph then; the page's rule, the top rows that carry an icon, holds for the `icon` field.
- **A right-click on a link row opens the row menu.** Core's `keepsBrowserMenu` and
  `registerMenuTarget` gained `ownLink`: a target that is itself a link no longer keeps the
  browser's menu by being one, while a link, image or field inside it still does.
- **Type-ahead does not cycle on a repeated letter** (`docs/residuals.md`).
- **The column says whether it is a drawer** through a private `NAV_DRAWER`, keyed on
  `NavSidebar`'s `drawer` prop, not on whether `open` is given as the plan wrote.
- **The focus ring on a drop-marked row** reads 2.71 in noix light against the drop wash, under 3:1,
  and is recorded, not fixed: it is an open point of the owner's ring bundle.
- **React**: the model is `open`, `onOpenChange` and `defaultOpen`; the events `onSelect` and
  `onDrop`, whose `event` is the native `DragEvent`; the slot an `icon` render prop; and
  `onNavigate` overrides the column's for a string `to`, as on `NavItem`.

**The second slice, moving rows, built in both packages on 2026-12-20** (T3's "Moving the tree's
own rows", T4's "Move" row and T8's `movable`): `movable` (`true` or a predicate) and the `move`
event (React: `onMove`) with `{ key, parentKey, index }`, which the caller writes with core's
`moveTreeNavRow`; a pointer drag on core's engine (ADR 0028) with the ghost at 40%, a lifted copy
under the pointer, a drop line between rows and the drop mark for "into"; the keyboard's carry
from the menu's "Move", drawn in place with the lifted look; core's `treeNavMove.ts` holds the
places, the keys, the pointer's quarters and the words. Its contract entry is the
hundred-and-thirty-fifth of `indicators`, `--primary` against `--sidebar-accent` (8.56 10.22 8.29
5.58 5.11 6.47, enforced at 3:1); the drop line, the lifted edge on the column and the copy's edge
are sites of the ninety-fifth, `--primary` against `--sidebar`, as the page recorded.

**What the second slice does differently from the page:**

- **"Move" is the menu's first row**, above the caller's `actions`, where the page drew it last.
  It is the tree's own row and the only keyboard way into a carry, so it is put where a keyboard
  user lands first, and it never moves with what a caller adds.
- **A movement's line says the place only** ("In Suppliers, 2 of 3."), not the row's name as the
  page's example does; the name is said when the row is picked up, dropped and put back.
- **The drop line takes the indent of the row it is drawn against**, the row before or after the
  place, which is the depth the row takes in every case but the end of an open folder's rows,
  where the line sits under the folder's last row.
- **The pointer reads the row under it, never its x**: the quarters decide before, after and into,
  and below the last row is the end of the top level. Leaving the tree sideways takes the target
  away, and a release there puts the row back.
- **The keyboard reaches places the pointer does not**: ArrowRight puts the row into the row above
  it even when that row is a leaf, which makes the leaf a folder, and opens a shut folder (a cancel
  shuts it again); the pointer's "into" is a folder's or a leaf's middle half, so both reach a
  leaf, but only the keyboard walks a level at a time. A held arrow moves but never opens a shut
  folder, which is the tree's own rule for a held key.
- **The row's own pointer drag opens no shut folder it rests over**: the page's 700 ms hover-open is
  kept for a native drag from elsewhere and not wired into a move. A row goes into a shut folder
  over its middle half, at the end of its rows, and the keyboard is the way to a place inside one.
- **End goes to the last place of the top level** from any depth, where a pointer below the last
  row lands; Home to the first place.
- **The lifted look is an inset shadow, not a ring**: a 2px `--primary` edge and a soft drop
  shadow (`TREE_NAV_ROW_LIFTED`), so a carried row that holds the focus draws the focus ring over
  it, and the ring-inset counts are unchanged.
- **The rail moves nothing**; a drawer does. A disabled row cannot be carried and still takes a row
  dropped into it.
- **A movable link row is no native drag source**: the engine cancels `dragstart` on the row it
  presses, so dragging a movable row's link to another window or tab is gone (`docs/residuals.md`).
- **The hint bar** sits under the tree while the keyboard carries a row, outside the `tree` role,
  with the keys as `Keycap`s; the live region is drawn whenever `movable` is on.
- **React focuses the lifted row a task later than Vue.** After the menu's "Move", Vue puts the
  focus back on the row on the next tick; React waits one task, because focused while the menu is
  still open, the menu's focus scope takes it back, and the row's blur would put it down.

## Stage 11: recipient field (`stage-11-recipient-field.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built in both packages on 2026-12-18**: a new family, `RecipientField`, in both packages (b), drawn on the tag input's class
strings, with the tag input's commit, paste, refusal and chip-keyboard machinery moved into one
private composable (Vue) and hook (React) that both families call, and
`SearchSelectOption` unchanged; the value `Recipient = { address; name?; avatar?; group? }`, the
address required and the identity, compared ignoring case; a deliberately loose default
`isRecipientAddress(text)` in core, replaceable by a `validate` prop that may be asynchronous;
`parseRecipients(text)` in core, returning `{ recipients, rest }`, for both packages and for callers;
the field, the chip kinds, suggestions and paste first, with group expansion and drag between To, Cc
and Bcc (keyboard: Alt+ArrowUp and Alt+ArrowDown) taken together in one later slice; one model, the
whole `Recipient[]`, and `search` with the typed text, nothing per chip; the invalid chip outlined in
a full-strength `--destructive` edge and ink with the alert glyph (A); an invalid chip only for a
recipient already in the value, typed or pasted text that is not an address refused and kept as text;
known or unknown by the caller's `isKnown`, nothing marked unknown without it; and a chip capped at
16rem (20rem at the touch size), with a 28px avatar rule in `control-size.css`. The page carries the
rest: the address at the end of the chip's and its remove button's accessible names and in a tooltip;
the round 18px face in a chip and the 28px face in a suggestion row; the unknown chip's dashed edge and
at glyph; the group chip's glyph and member count; and the tag input's keys, with `,` and `;` as the
separators and a separator inside quotes or angle brackets kept as part of the name. The page's banner
now says so; its section tags still read "proposed", as the page was drawn.

**The contract entries the family will add** (R8), on the field box's ground (transparent in light, a
30% `--input` wash in dark, the duration field's spelling), in house order. Pairs, enforced at 4.5:1:
typed text and the unknown chip's label, `--foreground`, 19.79 17.49 17.80 13.62 17.39 13.85 over the
page and 19.79 15.24 17.80 12.67 17.39 12.75 over a card; the invalid chip's label and glyph,
`--destructive`, 4.90 6.36 6.57 5.63 5.69 6.51 over the page and 4.90 5.54 6.57 5.24 5.69 5.99 over a
card. Indicators, enforced at 3:1: the unknown chip's dashed `--muted-foreground` edge, 4.74 7.07 5.60
6.95 5.54 7.23 over the page and 4.74 6.16 5.60 6.46 5.54 6.65 over a card; the invalid chip's
`--destructive` edge, the same figures as its ink. The drag's 2px `--primary` drop bar (two more
indicators, 5.79 at worst, noix light) came with the later slice (below). Nothing new is under its floor.

**What the shipped parts do differently from the page** (`RecipientField`, both packages):

- **The chip is the family's own markup, not `Chip`.** `Chip` takes one `label`, which can carry
  neither the visually hidden rest of the name (the group, the members, the address, the kind) nor
  a count hidden from assistive technology, so the family draws the chip's shape and remove button
  from restated strings under slots of its own (`recipient-field-chip`, `-remove`, `-chip-icon`,
  `-group-glyph`, `-chip-count`), and `control-size.css` names those slots where it names the
  chip's.
- **The member count reads "members: 4"**, where the page writes "4 members": the label contract
  has no plural forms, so a count label is worded the same for every number.
- **Tab always commits and is never cancelled.** A plain Tab adds a valid typed address, or the
  highlighted row, and focus moves on; on a text that is not an address it moves on and leaves the
  text and its error. There is no `commitOnTab` prop. `commitOnBlur`, off by default, is kept from
  the tag input.
- **`validate` answers at once, and an asynchronous check goes through `commit`**, which is the
  route the record above approves ("through the tag input's commit hook"), so this conforms rather
  than deviates: `validate` returns a message or `undefined`, and `commit` holds the field busy
  while its promise is open and refuses on a string or a rejection, as the tag input's does. With a
  `validate` given, an invalid chip's message is `validate`'s own.
- **The default check refuses the characters that structure a list** (`<`, `>`, `"`, `,`, `;`)
  besides spaces and a second `@`, so an unbalanced bracket, text beside a bracket and an empty
  pair of brackets (`Ann <>`) are refused text, never a chip.
- **The create row is the last row, and only when no suggestion row shows**: it is drawn when the
  trimmed text reads as a valid address that is not a recipient yet and the field is not full, with
  `PlusIcon` as its glyph.
- **At `max` the placeholder is dropped and the status line counts** ("Recipients: 3 of 3"), where
  the tag input puts the count in the placeholder; the duplicate's line wins while it stands.
- **Focus after a removal by its button follows the tag input's rule** (the remove button now at
  that place, else the previous one, else the input), because the two families share one machine.
- **The kinds take a precedence**: invalid, then group, then unknown, then known.
- **The faces are hidden from assistive technology.** A chip's and a row's `RecordAvatar` carry
  `aria-hidden`, so the initials are not read before the name.
- **The tooltip opens on keyboard focus of the remove button only** (`:focus-visible`), not on a
  press that focuses it, and on hover of the chip.
- **`search` is asked for text that is not empty**, debounced by a quarter of a second, and with
  `''` at once when the text empties (by a key, a commit or a paste), so a caller drops the rows of
  the text that was there; a search still waiting when the list closes is dropped.
- **A duplicate dropped from a paste is not counted as refused**: nothing of it is put back, and
  the status line names the recipient already there, as it is drawn.
- **An invalid group chip is drawn as invalid**: no member count and no "group, members" in its
  name, since the kind's precedence puts invalid first.
- **A suggestion row's second line is the address only when the row has a name**; a row named by
  its address draws it once.
- **The unknown chip's edge reads 4.73 at worst, not 4.74.** The contract entries are the gate's own
  figures: over the page 4.73 7.04 5.60 6.95 5.54 7.23 and over a card 4.73 6.14 5.60 6.46 5.54
  6.65, in house order, where the page printed 4.74 7.07 and 4.74 6.16 for the first two of each.
  Every other figure of R8 is the gate's to the digit.

**Amended on 2026-12-18 by stage 12** (`stage-12-sortable-connected.html`, decision 1): the later
slice that drags chips between To, Cc and Bcc joins the fields through a wrapping component, not
through a shared `group` name, which the recipient page sketched (its R5). A name matched through a
document registry is what invariant 7 warns about: two copies of the package would see two
registries and the drag would stop crossing. The amendment named `SortableGroup`, the wrapper
connected sortable lists use; the next paragraph records why the slice has a wrapper of its own.

**Amended on 2026-12-20, approved by the owner on 2026-12-20:** the recipient field's wrapper is
`RecipientFieldGroup`, not `SortableGroup`. The decision's point, a wrapper found through a registry
key (invariant 7) rather than a name, is kept. `SortableGroup` reports every move through one
`move` callback, which would be a fourth model beside the three fields' own; the recipient group
has no value, and each field reports its own. What it costs: a chip cannot be dragged between a
recipient field and a `SortableList`, which no approved page asks for. The stage-12 page's decision 1
still reads "takes the same wrapper"; this record supersedes it for the recipient field.

**The later slice, as built (2026-12-20, issue #116):** dragging chips between fields and expanding a
group chip, in both packages. What it does differently from R5 and from the amendment above:

- **The wrapper is `RecipientFieldGroup`, not `SortableGroup` itself**, as the owner approved on
  2026-12-20 (above). The amendment's point, a wrapper found by a registry key rather than a matched
  name, is kept: the Vue group is injected
  under `Symbol.for('noix.brix.recipient-field-group')` and the React one kept on `globalThis`
  under its `.react` twin. `SortableGroup` reports every move through one `move` callback, which
  would be a fourth model beside the three fields' own; the recipient group has no value, and each
  field emits its own `update:modelValue` (`onValueChange`). Its pointer engine is core's
  `createPointerDrag`, as `SortableGroup`'s is.
- **A move is the target's addition first, then the source's removal**, each through that field's
  own `commit`. A refused addition leaves both fields as they were; a refused removal, which is
  rare, leaves the recipient in both, and the source field says it was not removed. A recipient the
  target already holds is marked there for 1.2 s and nothing moves.
- **The keys are on the remove button.** Alt+ArrowUp and Alt+ArrowDown move the recipient to the
  end of the previous or next field that takes it, in document order, skipping a disabled, read only,
  full or busy field; at the first and the last such field nothing happens. The move is said by the
  field it went to ("Jonas Brecht moved to Cc", the field named by its `listLabel`) and focus
  follows the chip. Every remove button in a group names the group's hidden instruction line.
- **No reordering within a field.** A chip released over its own field, or over no field, goes back
  and nothing is said; a field that does not take is no target. The page left order within a field
  open; the value's order is the order recipients were added.
- **The look**: the chip left behind is a dashed `--border` outline with its content hidden; the copy
  under the pointer is a picture of the chip (`dragCopyOf`) with a 2px `--primary` ring and the
  lifted shadow; the field it would land in takes a 1px `--primary` edge and **no wash**, and a 2px
  `--primary` bar, 22px tall, marks the place among its chips, worked out on both axes because chips
  wrap (core's `recipientDropIndex`). An empty field draws the bar alone.
- **Expansion**: with `expandGroup`, a group chip draws a 16px chevron button before its remove
  button that opens a `PopoverPanel` with the members, read only (a face, the name and the address),
  under the heading "{name} · members: {count}", and one action, **Replace with members**, which is
  drawn only when the field removes. It puts the members in the group's place, drops those already
  there, reads none beyond `max` and says how many it did not read, hands the whole change to
  `commit` as one change, and gives focus to the first member's remove button. A promise shows a
  loading line; a rejection shows "The members could not be loaded." Inside a group of fields it
  also leaves out every member another field of the group holds, so one recipient never sits in
  two fields, and adds "Already in another field: {count}" to what it says (a follow-up after the
  merge, approved by the owner on 2026-12-20); outside a group nothing changes.
- **One move at a time.** While any field of the group waits for its commit, no move starts, by the
  keys or by a pointer, so a second move of the same chip cannot land it in two fields. A source
  busy with its own commit when the target reports removes the recipient once that commit is over.
  Focus follows a moved chip only if it is still where the move left it. Moves wait for any field
  of the group that is committing, a move or its own typed address alike, and a move asked for
  meanwhile is refused without a word.
- **The expand button is named "Show the members of {name}"**, where the page wrote "Show the 4
  members of Workshop team": the label contract has no plural forms (ADR 0035), and the chip's own
  count already says how many.
- **A chip a group can drag** takes `select-none`, `touch-manipulation` and no touch callout, as every
  pointer-drag source does, and at the touch size the expand button is 32px, as the remove button is.
- **The chip's focus hand-on** after a removal now names the remove button (`removeSelector` in the
  shared chip machine), because a group chip holds two buttons.

## Card as a link (no mockup: the stat tile's look, 2026-12-18)

**Status: built in both packages on 2026-12-18 without a mockup**, because a linked card draws no
look the system does not already draw: it reuses the interactive `StatTile`'s strings, token for
token, on the same element (the card's own border box). `Card` takes `to` and `href`; `to` goes
through the link door (ADR 0029), `href` through core's `safeHref` as a plain anchor, and `to` wins.
React's `Card` also takes `onNavigate`, for a string `to` only.

What is drawn, from `card/cardLink.ts` in each package (`CARD_LINKED`, `CARD_LINK`,
`CARD_ACTION_LINKED`):

- **The hover ground** is the first token of the stat tile's `INTERACTIVE`,
  `hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]`, on the card root. A test in each
  package compares the two `hover:` tokens on mounted components, so they cannot drift apart.
- **The focus ring** is the control-state recipe's outset ring with its gap, `ring-2 ring-ring
ring-offset-2 ring-offset-background`, as `INTERACTIVE` draws it, on the root. Only the variant
  differs: `has-[[data-slot=card-link]:focus-visible]:` in place of `focus-visible:`, because focus
  sits on the link inside the title, not on the root. It cannot go on the link's stretched
  pseudo-element instead: `Card` is `overflow-hidden`, which would clip an outset ring drawn inside
  it. What is painted is the recipe's ring, 3.28-13.38 against the page.
- **The link draws nothing of its own**: `text-inherit no-underline outline-none`, plus
  `after:absolute after:inset-0`, the stretched cover; the root takes `relative` for it. The title
  keeps its ink, size, weight, element, `id` and slot. At rest a linked card is the card of today
  plus those classes.
- **The claim.** The link is drawn by the title that holds the card's existing title claim
  (`cardRegion.ts`), or by every title while nobody holds it: in a server render and the first
  client render every title of a linked card draws it (normally there is one); once mounted, the
  claiming title keeps it and a second drops it; when the first title leaves, the next one claims
  and draws it. Every card provides its link, `null` or not, so a nested unlinked card's title
  draws none.
- **`CardAction` is lifted** (`relative`), so a control in it is painted above the cover. Content
  and the footer are not positioned, so they stay part of the press target; a control a consumer
  puts there needs `relative` of its own (the docblock says so).

**The controller's rulings on the plan's open points** (the owner may change each):

- **O1, a linked card's footer under the pointer: controller's ruling, the owner may change it.**
  Built as planned: the footer is not redesigned and its figure under hover is recorded in
  `docs/residuals.md` ("A card as a link"), travelling with the destructive-hover decision.
  Superseded since by stage 13 ("Stage 13: card link cues"): a linked card's footer keeps its rest
  ground, and the residual is closed.
- **O2, no `target`, no `download`, no new-tab wording: controller's ruling, the owner may change
  it.** The card takes neither prop and draws no ", opens in a new tab" label.
- **O3, the stretched link costs text selection: controller's ruling, the owner may change it.**
  Recorded in `docs/residuals.md`, not worked around.
- **The (B) list is not built: controller's ruling, the owner may change it.** No arrow glyph of
  the family's own (the playground pages draw their own arrow inside the title, as a consumer
  would; the icon family is not in the barrel, so the page draws an inline glyph rather than
  `ArrowRightIcon`), no hover or focus cue on the title itself, and no changed footer look.
  Built since, from the approved page, by stage 13 ("Stage 13: card link cues").

**Deviations from the plan:**

- The Vue `plainLink` builds its anchor through a new private `plainAnchor(href)` in
  `lib/routerLink.ts` rather than writing `{ is: 'a', … }` inline: `parity:check` reads a
  same-directory function whose result a class position names, and the literal `'a'` counted as a
  Vue-only class token.
- The React `SettingsCard` omits `to`, `href` and `onNavigate` from its props: it spreads its
  props onto `Card`, draws no `CardTitle` and holds controls, so the three would otherwise have
  joined its documented API with nothing to draw. The Vue `SettingsCard`, whose type never had
  them, drops `to` and `href` from the attributes it hands its card (`inheritAttrs: false`), so a
  non-strict consumer's `to` cannot give it a link's hover ground either.
- The server render is pinned in its own suite, `card/Card.server.test.ts`, under the node
  environment (no `document` at all), rather than inside the jsdom suite.

## Stage 12: meter (`stage-12-meter.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 12: meter, as built" below)**: a new family, `meter`, with `Meter` and `MeterList` in both packages, restating the
segmented bar's head, value and share strings and calling core's share helpers; a `div` track with
`role="meter"`, named by its label, the readout as `aria-valuetext`; `tone` with a `role` escape
hatch, the series roles reachable through `role` and documented with their figures; the leading
option marked by a neutral "Leading" badge, off by default; a stacked layout by default and an
aligned `inline` one that falls back below 26rem of container; shares of the sum, or of `outOf`,
and a bar as long as its share; a value over the maximum clamped in the fill and written true; the
progress bar in a family of its own (below). **Open for the slice**: the role is heard in VoiceOver
and NVDA before the slice lands; if a reader says nothing useful, the segmented bar's legend model
(text read as text, the bar hidden) replaces it with no visual change. The page's banner, its
section tags and its decisions now say so.

**Contract**: no new entry. Every fill a `tone` draws is an enforced indicator against the track,
the page, a card and a popover, and every ink an enforced pair; the track's 1.09 is the recorded,
by-design reading the toast, the skeleton and the slider share. **Under the floor, and reachable**
only through `role`, so the family's docblock prints them: `--series-1` against the track in dark,
2.92 (graphite) and 2.99 (noix), and `--series-5` against it in every light mode, 2.77. **Under the
floor in a rejected option**: the leading mark C's faded fill, 2.02 to 2.46 in five pairs.

**What the shipped parts do differently from the page:** none yet; recorded here as the family lands.

## Stage 12: numeric keypad (`stage-12-numeric-keypad.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 12: numeric keypad, as built" below)**: a `NumericKeypad` family in both packages, next to `PinField`, driving one string of
digits with `maxLength`, `minLength` and `submit`; keys drawn as the shipped outline button (1A);
a press that inverts the key, `--background` on `--foreground`, settling 2% smaller (2a); 64px keys
at the normal size and 72px with a 28px digit at the touch size, the pad 248px wide; backspace at
the bottom left, one digit per press and no repeat, clearing left to the hardware Delete key and
the caller; one tab stop for the pad, the arrows clamping at the grid's edges; hardware keys
forwarded from the window while the pad is mounted, the exclusions in one core function with its
own suite and `hardwareKeys` to switch it off; OK `aria-disabled` with a reason below the minimum,
and an `action` slot that replaces OK entirely (no `submit` then); a polite "Digits entered:
{count}" after each change, never the digit; choosing and repeating a PIN as a documented
composition on the docs page rather than a new contract with `PinField`. The page's banner, its
section tags and its decisions now say so.

**The contract entries the family will add**, in house order where the page gives them: a pair,
enforced at 4.5:1, the digit on its key over a popover (a pad inside a dialog), `--foreground` on
the key's ground, 19.79 15.24 17.80 12.67 17.39 12.75, graphite dark the thinnest; two indicators,
enforced at 3:1, a pressed key's shape, `--foreground` against the page and against a card, 14.11
at worst (graphite dark). Nothing new is under its floor. **Under a floor, and existing**: a key's
resting edge is the outline button's `--border` (light) and `--input` (dark) edge, 1.26 to 1.82,
recorded and not enforced, as on every outline button; the digit names the key. **Under the floor
in rejected options**: filled `--muted` keys (1B) at 1.09 to 1.31, and the press as a `--muted`
fill (2b) at 1.09 or a 10% `--primary` wash (2c) at 1.15.

**What the shipped parts do differently from the page:** in "Stage 12: numeric keypad, as built"
below.

## Stage 12: rich editor merge fields (`stage-12-rich-editor-merge-fields.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built since (Stage 12: rich editor merge fields, as built below)**: a fourth opt-in preset on
`RichEditor`, `mergeFields`, taking `{ token, label }`; the
value holds plain `{{token}}` text only, the chip drawn from it on reading (A); the chip an atom,
neutral, `--foreground` on `--muted` with a braces glyph (A); a `{{name}}` the list does not hold
drawn as a chip outlined in full-strength `--destructive` with the alert glyph and the token as its
text, written back unchanged, with no invalid state of the editor for it (A); the toolbar button a
glyph, the word "Field" and a chevron, ghost `sm` (A); the `{{` trigger on by default, `trigger:
false` to turn it off; a failed library load dropping only the trigger and keeping the chips and the
menu (A); `items` on `RichEditorAction`, drawing a consumer's action as a `Menu` with the toolbar's
look (A); and an opt-in `mergeFields` on `Prose` (A). The page's banner, its section tags and its
decisions now say so.

**Contract**: no new entry, and nothing drawn is new and under its floor. Every pairing the chip,
the picker and the menu draw is an existing entry at a new site, whose sites will name `rich-editor`
and `prose`; the thinnest text is the toolbar's resting ink, 4.53 in kingfisher light, as shipped.
**Under the floor, and existing**: the menu's highlighted row ring, `--ring` against `--accent`,
2.90 in noix light (recorded, in the owner's ring bundle). **Avoided on purpose**: the token in the
muted ink on the chip's `--muted`, which reads 4.34 in kingfisher light.

**What the shipped parts do differently from the page:** recorded in "Stage 12: rich editor merge
fields, as built" below.

## Stage 12: dashboard grid (`stage-12-dashboard-grid.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints but one,
and built since ("Stage 12: dashboard grid, as built" below)**: a `DashboardGrid` family in both packages, in the barrel, with widgets placed
by `{ id, x, y, w, h }` on a column grid with a fixed row height; no layout library, core's pointer
engine for the drag and a new pure layout module in core for cells, collisions and order;
collisions push down, live while carried, and the gaps a person leaves are kept; a second handle,
its own tab stop, for keyboard resizing; no moving or resizing below the collapse width, the
caller's chrome kept and a note saying why; "narrow" measured on the grid's own width by a
container query, `collapseBelow` taking `'sm'`, `'md'` (the default) or `'lg'`, or `false`; and the
widget's content `inert` in edit mode. **The one decision taken against the page (decision 3)**: in
edit mode a widget's edit controls (the move handle, then the caller's `chrome` slot) are a **32px
strip above its content, inside its cells**, not the panel over the content the page recommends
and draws in D2, D3, D5 and D6: at 1024px that panel covered narrow tiles' titles. The page is not
redrawn; each of those sections carries a marked note, and the slice draws the strip. **Open for
the slice**: the strip at the touch size, where the drawn 44px buttons do not fit 32px, and the
strip's ground (the widget's own surface or the page), whose pairings D9 measured only for the panel
on `--popover`. The page's banner, its section tags and its decisions now say so.

**The contract entries the family will add** (D9), in house order: the column guides, a 40%
`--muted` wash over the page against the page, a recorded indicator at 1.03 to 1.08, under 3:1
everywhere by design (decoration, as the board tray and the slider track are; the entry names a
theme that binds `--muted` to the page's value); `--primary` against the guide wash, the lifted
widget's edge and the drop slot's edge, enforced at 3:1, 9.03 12.34 9.32 6.46 5.58 7.59; and
`--ring` against the guide wash, a resize handle's outset ring, enforced at 3:1, 9.03 12.34 9.32
6.46 3.16 7.59, noix light the thinnest with 0.16 to spare, the noix light `--ring` of the owner's
ring bundle. The strip's pairings are added by the slice.

**What the shipped parts do differently from the page:** the edit strip above (decided at
approval), and the rest in "Stage 12: dashboard grid, as built" below.

## Stage 12: connected sortable lists (`stage-12-sortable-connected.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 12: connected sortable lists, as built" below)**: two additions to `SortableList` in both packages. A wrapping `SortableGroup` (provide
and inject in Vue, a context in React) that lists join with a `listId`, holding the group's one
pointer engine, its keyboard carry, its `onMove` and its live regions; two fixed levels by
composition, an outer list whose rows hold inner lists in one group; ArrowUp and ArrowDown crossing
at a list's end and ArrowLeft and ArrowRight crossing to the neighbouring list, Home and End
staying within the list; `onMove` and a synchronous `accepts`; every drop in a group asking the
group's `onMove`, a grouped list emitting no `reorder`; the copy of a dragged section its line only,
with its count; and the touch rules in `control-size.css` in this slice (a 56px row, a 48 × 48
handle, the empty line, the inner indent). The recipient field's later drag slice takes the same
wrapper (its record above is amended). The page's banner, its section tags and its decisions now
say so.

**Controller's ruling, added at approval (the owner may change it)**: in C1's dragging state the
copy under the pointer covers the drop line. The built list keeps the drop line visible while a copy
is dragged by **drawing the line above the copy**, the copy keeping its place under the pointer.
Today `SORTABLE_DROP` and the copy (`SORTABLE_ROW_LIFTED`) both sit at `z-10` in the list and the
copy, later in the markup, wins, so the slice changes that order. Offsetting the copy from the
pointer was not chosen, because it changes how the shipped drag feels in every list.

**Contract**: no new entry, and nothing drawn is under its floor that is not already recorded. Every
mark is `--primary` against the list's ground, enforced at 3:1 (5.79 at worst, noix light), and
every text an existing pair; the new parts add sites to I33, I25, P28 (the empty line) and P33 (the
refusal line on a card). The handle's ring at 3.28 in noix light is the recipe's known floor; the
`--border` rule and the empty line's dashed edge are the recorded `--border` entry, 1.26 to 1.43.
**Avoided on purpose**: marking a receiving list with a 5% `--primary` wash, under which
`--muted-foreground` reads 4.35 in kingfisher light; the mark is a bar.

**What the shipped parts do differently from the page:** the drop line over the copy (ruled at
approval); the rest is in "Stage 12: connected sortable lists, as built" below.

## Stage 12: calendar view on a phone (`stage-12-calendar-phone.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 12: calendar view on a phone, as built" below)**: a compact presentation of `CalendarView` in both packages, not a second component: a
strip of the week's seven days over the chosen day's list. The family takes it by itself below
`compactBelow` (a viewport media query through `useBreakpoint`, `layout: 'auto'` by default) and a
caller can ask for it or forbid it with `layout`; the chosen day is the existing `date` model, and
`range-change` gains `layout`; the strip is `aria-pressed` buttons in one roving tab stop, the
arrows stopping at the week's ends, PageUp and PageDown turning the week; only the chosen day's
number is filled; a chosen today keeps its ring as an outline 2px outside the circle (3.04 at
worst); a dot per event, up to three, in list order and tone; two-line rows in the compact list,
with the existing `event-status` slot inside the row's button; the month and year as the title.
Each day lists every event that touches it, split at midnight in one core helper
(`calendarDayPieces`) that the agenda takes in the same change. The page's banner, its section tags
and its decisions now say so.

**Controller's ruling, added at approval (the owner may change it)**: the agenda must not print a
multi-day event's overall start and end times on every day; the first day prints the start, the
last day the end, and a middle day says the event runs all day. The page's pieces meet the first
two (14:00–24:00 on the first day, 00:00–11:00 on the last). On a middle day the page draws
00:00–24:00 and keeps "All day" for all-day events; whether a middle day's 00:00–24:00 is enough or
it takes a word of its own is the one point the slice settles with the owner.

**Contract**: no new entry; the strip and the list are new sites of existing entries (today's ring,
`--brand-alt` against a card, 3.04 at worst in kingfisher light, is the date panel's entry with a
new site). **Under the floor**: the rule under the strip (the recorded `--border` entry, as every
row rule); a caller's danger badge on a hovered row, 4.43 in kingfisher light, a wash over a wash
with no spelling, which travels with the destructive-hover decision. The weekday on a hovered day
clears its floor by only 0.03 in kingfisher light. **Under the floor in a rejected option**: the date panel's ring
on a filled chosen today, 1.05 to 3.08 in light and 1.03 to 1.53 in dark.

**What the shipped parts do differently from the page:** see "Stage 12: calendar view on a phone,
as built" below.

## Stage 12: tones from any colour (`stage-12-custom-tones.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 12: tones from any colour, as built" below)**: `Badge`, `Chip` and the calendar view's
events take a colour value as a tone, `tone: { colour }` (and a `DerivedTone`); the tokens package
derives an ink and a mark from it by moving OKLCH lightness to the floor with the hue kept, giving
up chroma only where sRGB ends, the runtime accent's rule (ADR 0033); one result per mode for the
five grounds (page, card, popover, `--muted`, `--sidebar`) of all three shipped themes at once, and
`grounds` for a theme of one's own; the mark derived to 3:1 like the ink, the wash keeping the exact
colour at 10%; a colour outside sRGB mapped into it and reported as `mapped`; every rejected tone,
the `{ wash, ink }` pair included, warned about once per value in development and never in
production; `StatusDot` left on its five semantic tones. The page's banner, its section tags and its
decisions now say so.

**Contract**: no entry is possible, because a consumer's colour is in no theme; the derivation is
the measurement and returns its readings. **What the consumer measures (recorded, not a
blocker)**: the near-black's and the blue's washes are invisible in dark (1.00 to 1.01), so a bar of
those colours is drawn there by its ink and its edge alone; and a derived tone, like a `{ wash, ink }`
pair, is the consumer's own pair, which the family's documentation tells the consumer to measure
with the exported theme check (or the derivation's readings) in their own test. **Under the floor,
and drawn**: the calendar's inset `--ring` on a colour's wash over a card in noix light, 2.68 (the
blue, the near-black), 2.93 (the grey), 2.96 (the orange), 2.99 (the green), 4.98 at worst
elsewhere; recorded with the owner's ring bundle, beside the semantic washes' 2.81 to 2.87. **Under
the floor only as given**, which the derivation exists to prevent: in light the pale yellow (1.21),
the green (2.07), the orange (2.53) and the grey (3.53); in dark the near-black (1.00), the blue
(1.95) and the grey (3.75). **Not measured**: a colour badge on a hovered row's wash, a chip on a
field box's dark `--input` wash, and a theme of the consumer's own.

**What the shipped parts do differently from the page:** in "Stage 12: tones from any colour, as
built" below.

## Stage 12: progress bar and task list (`stage-12-progress-and-transfers.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 12: progress bar and task list, as built" below)**: a `ProgressBar` (`role="progressbar"`, determinate or indeterminate) in a family of its
own, `progress-bar`, taking the meter's track, fill, head and readout strings from one class module
both families import, its strings pinned by its own suite in both packages because
`pnpm parity:check` does not follow it; `TaskList` and `TaskTray` as the names; reduced motion as a
third of the bar standing in the middle (`TableProgressRow` is not changed in this slice); an
opt-in `announce` (quarters, at most every 10 s, and the end), the task list announcing outcomes
only; the meter's `StateTone`, paused and cancelled `neutral`; the tray a popover from a status-bar
button, `TaskList` usable on its own; up to two icon buttons per task, chosen by state;
`clearDoneAfter`, held while the pointer or focus is inside, never for failed or cancelled tasks;
groups by state, failed first, five rows each with "Show all"; the failure count on the trigger as
a solid badge, `--background` on `--destructive`. Settled by the owner on the page: a task row is
the name line, then the state word and readout line, then the bar, then the current item or the
error, always; group headings sit above their rows and are sticky on opaque `--popover`. **Open for
the slice**: the bar is heard in VoiceOver and NVDA before the slice lands. The page's banner, its
section tags and its decisions now say so.

**The contract entries the family will add**: four indicator sites, enforced at 3:1, on the hovered
or open trigger's `--accent`: `--success`, `--warning` and `--destructive` against it (4.40 at
worst, graphite light, `--warning`) and `--foreground` as a glyph against it (11.22, graphite
dark); no new text pairing. **Under the floor, and drawn**: the `--muted` track against a chosen
row's `--muted`, against a hovered row's wash and against the `--accent` trigger, 1.00 to 1.17 (the
empty part vanishes, the fill and the text still read); the existing recorded `--ring` on `--accent`
at 2.90 in noix light, on a hovered and focused action, in the owner's ring bundle. **Under the
floor in rejected options**: reduced-motion B, 2.54 to 2.96 in three pairs; and the danger tone
badge on the hovered or open trigger, 4.02 to 4.88, under 4.5 in kingfisher light, graphite dark
and noix light, which the solid count replaces.

**What the shipped parts do differently from the page:** recorded in "Stage 12: progress bar and
task list, as built" below.

## Stage 12: drag and drop across families (`stage-12-drag-and-drop.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built since (the drop area, the data table's rows and the breadcrumbs' crumbs, in both packages, as
built below; the message list's drag-out is that family's)**: one model across families: native drag and drop with a documented type and a core
payload helper (`dragItems.ts`, with a new ADR) for "move these onto that", the pointer engine of
ADR 0028 kept for reordering inside one family (1a). A `DropArea` that wraps any region, takes files
and folders from the desktop, walks a dropped folder, filters by `accept`, and while files are over
it draws a dashed `--primary` edge and an opaque message panel with no wash; an inner target wins
over the area; a refusal is said after the drop and what was accepted is handed on; with
`disabledReason` the panel shows the lock and the reason. `DataTable` rows as a drag source (a row,
or the whole selection through a keyed `dragItems(keys)` hook, with the counted chip as the
preview through `setDragImage` and a `text/plain` copy of the labels, `text: false` to opt out) and
as a drop target, on the tree's contract everywhere (`canDrop(row, event)`, `{ key, event }`); every
ink of a marked row or crumb `--foreground`. "Move to…" a documented row and selection action with
a catalogue word, the dialog a usage example; uploading by click or keyboard the caller's buttons
with core's `pickFiles`. The message list's drag-out is native and mouse-only, touch using its
selection bar's "Move to…"; the pointer-engine sketch in the message list's plan is withdrawn.
`TreeNav` is unchanged. The page's banner and its decisions now say so.

**Verified at approval**: the shipped `FileUpload`, in both packages, applies `accept` to its picker
only (`<input accept>`); a dropped file of another type is handed on through `select`, because
`handOn` checks the size alone (read in the code on 2026-12-18). The core `matchesAccept` the page
names is proposed there and does not exist yet; whether `FileUpload` should refuse such a drop is
the owner's.

**The contract entries the family will add**, in house order: the drop mark's edge, `--primary`
against a 10% `--primary` wash over the page (7.89 11.35 8.21 6.04 5.03 7.08) and over a card (7.89
9.80 8.21 5.50 5.03 6.36), enforced at 3:1, noix light the thinnest; the mark's wash alone against
its ground, recorded at 1.15 to 1.24 (the edge carries the cue, as the tree's I97). **Under the
floor, and drawn**: the inset focus ring on a marked row, the wash against `--ring`, 2.85 in noix
light (7.89 11.35 8.21 6.04 2.85 7.08), recorded and in the owner's ring bundle beside the tree's
2.71; the menu's highlighted row ring, 2.90, the existing recorded I49. **Avoided on purpose**:
`--muted-foreground` on the drop wash, 4.00 in kingfisher light (every ink of a marked row turns
`--foreground`), and a 5% `--primary` wash over the whole area, under which the caller's
`--muted-foreground` reads 4.35. **Not measured**: anything inside the caller's region, and the
system's own file picture by the pointer.

**What the shipped parts do differently from the page:** recorded in "Stage 12: drag and drop,
as built" below.

## Stage 12: meter, as built (`stage-12-meter.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built in both packages on 2026-12-18**: a new family, `meter`, with `Meter` and `MeterList` (a),
not a list mode of `SegmentedBar`; a `div`-like track with `role="meter"`, named by the label, the
readout as `aria-valuetext` and the visible readout hidden from assistive technology (a), on the
condition that it is heard in VoiceOver and NVDA before the slice is relied on (`docs/residuals.md`,
"Meter"); `tone` (the badge's `StateTone`) with a `role` escape hatch, the series roles reachable
only through `role` (a); the leading option marked by A, a neutral badge with the word, off by
default (`markLeading`); both layouts, stacked by default, the inline one falling back by a
container query; shares of the sum by default (the largest remainder, adding up to 100%) and of
`outOf` when given, each on its own, a bar as long as its share; above the maximum the fill stops at
the track, `aria-valuenow` is clamped and the value text writes the true value, the tone staying the
caller's; and the determinate progress bar in a family of its own, which takes this family's track,
fill, sizes and readout strings from one shared module, `meter/meterBarClasses.ts`, pinned by its
own suite in both packages. The family adds no contract entry: every ink and fill it draws by
default or by tone is an entry already, and each names the meter as a site.

**What the shipped parts do differently from the page** (both packages):

- **A third core helper, `readMeter`.** The page names `meterShares` and `leadingIndexes`; one
  bar's value text, share text, clamped `aria-valuenow`, width and whether a fill is drawn are
  framework-free too, so both packages take them from core.
- **`meterShares` returns `(number | null)[]`**: `null` is "no share is written", for an `outOf` of
  0 or below. Without `outOf` it is `segmentShares` exactly. A single `Meter` takes
  `meterShares([value], max)[0]`, so its `max` of 0 or below writes no share.
- **A positive value never reads 0% with `outOf`** (and so in a single meter): a share that rounds to
  no tenth is written as one tenth ("0.1%"), as `segmentShares` does, because a 4px fill is drawn
  beside it.
- **The width is the share**, `min(share, 1000) / 10` percent, in `Meter` too, where the page
  computes a single meter's width from `value / max`. The two differ by under 0.05 points, and the
  share keeps the drawn length and the written percent in agreement everywhere.
- **Without `label` the head is still drawn whenever `readout` is not `none`**: the readout alone,
  on the end side, where the page's E8 draws no head without a label. This is the plan's choice,
  kept because otherwise an unlabelled meter would show its value only as the bar's length; the
  owner may change it.
- **An empty range is 0 to 1 for a reader**: with a maximum of 0 the track writes
  `aria-valuemax="1"` and `aria-valuenow="0"`, never 0 to 0.
- **The label and the value take the host's ink**, as the page draws them: no colour class, so
  `--foreground` on the page, `--card-foreground` on a card and `--popover-foreground` on a popover,
  and the contract's entries for those three pairings name the meter.
- **The value text without a share is the value text alone**, not passed through `meterValueText`.
- **`role` takes the place of the HTML attribute.** The Vue pass-through type is
  `Omit<ElementPassThrough, 'role'>`, and the React props omit `role` and `children` from the
  `div`'s own; the root takes no ARIA role.
- **A caller's `aria-label` and `aria-labelledby` name the track** (`Meter`) or the `ul`
  (`MeterList`), never the root; the page names `aria-label` only, and `aria-labelledby` follows
  because a root `div` with no role cannot carry a name. With `label`, the track's or the list's
  `aria-labelledby` is the label's id.
- **The list's root is `data-slot="meter-list"` and its `ul` `meter-list-items`.** The page calls
  the `ul` `meter-list`; the root has to hold the head and be the container the inline grid
  queries, so it carries the family's slot. The inline row's two readout cells, which the page does
  not name, are `meter-value` and `meter-share`.
- **The `ul` carries `role="list"`**, because `list-none` takes list semantics away in Safari's
  VoiceOver.
- **The leading mark is restated, not the `Badge` component**: one `span`,
  `data-slot="meter-leading"`, with an id for the track's `aria-labelledby`, and the badge's shape
  with the neutral tone restated as one string, because the React `Badge` writes its own `data-slot`
  after the rest.
- **The head's share has no slot of its own**: it is a plain `span` inside `meter-readout`.
- **The leading word** is "Führend" in German and "Prowadzi" in Polish; `meterValueText` is
  `{value}, {share}` in all three catalogues.
- **An inline row with `readout="share"` and no share written** (an `outOf` of 0 or below) writes
  the value in its value cell, as a lone meter's readout does with `readout="share"` and no share;
  otherwise the page's rule holds, the value cell empty for `share` and `none` and the share cell
  empty for `value` and `none`.
- **The playground pages add a form section**, "Beside an hours field" (a number field and the meter
  that reads it), because every family page needs one; the page draws none.
- **The playground fixtures declare their own item shape** rather than importing `MeterItem` from
  `@noix-dev/brix-vue`, because the React playground imports the same file, as the segmented bar's
  fixtures do.

Every class string is the page's quote as the plan restated it; `BADGE_SHAPE` and the neutral state
tone were re-checked in `badge/index.ts` before the leading mark restated them, and are unchanged.

## Stage 13: availability grid (`stage-13-availability-grid.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 13: availability grid, as built" below)**: a new family, `AvailabilityGrid`, in the date-and-time group of both packages, one row
per person or resource across the hours of one or more days, the caller supplying every block and
any suggestion, in the barrel with its time maths from core only, importing no date library; a
block drawn in its tone's dot fill at full strength (A); busy in the neutral tone (A); the meeting range's 10% wash in the head band only, across the rows two 2px `--primary` edges
each with a 1px card gap (A); tentative as a 1.5px dashed edge over a 35% hatch (A); the two handles
"Meeting time" (moves the range, keeps its length) and "Meeting length" (moves the end) (A); the
calendar's now line as it ships, with the card gap (A); one bar per row on a phone, the range moved
with buttons under the box (A); the range emitted per press and once when a drag ends, Escape
cancelling (A). **Open for the slice**: how it shares the drag code with the calendar's editing
(#118, whose page is below), which the page leaves out of its scope. The page's banner, its section
tags and its decisions now say so.

**The contract entries the family will add** (A7): three pairs, `--card` on `--muted-foreground` (a
busy block's title) and `--foreground` on the tentative hatch over the card and over `--muted`; one
enforced indicator, the suggestion's outline on its head wash; one recorded indicator, the hatch's
stripes. **Under the floor, and drawn**: the hour lines and row rules (recorded, as every rule), the
off-hours ground and the no-permission band (1.03, decoration), the tentative hatch (texture beside
a full-strength edge). **Under the floor in rejected options**: the range's edge without its gap
(1.01 across a busy block), secondary ink on the range's wash (4.00), an inset ring on that wash
(2.85), tentative at half strength (under 3:1). **Not measured**: a consumer's `{ wash, ink }` tone,
and the presence face's gradient.

**What the shipped parts do differently from the page:** none yet; recorded here as the family
lands.

## Stage 13: calendar day header and longer events (`stage-13-calendar-day-header.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 13: calendar day header and longer events, as built" below)**: the two parts the calendar view's slots work held back, added to `CalendarView` in both
packages. A caller's words in a day's header: beside the number in a month cell's 24px row, cut with
an ellipsis (1A); on a second line in the week's column heads, every head 52px while the slot is
given, `--brix-calendar-head` moving the hour column's head (2B); the header's box named in the
day's `aria-describedby`, read-only content only (3A). **Beyond the issue's held list, and
approved**: the header also follows the day into the agenda's day headings, the "+n more" heading
and the phone's day list heading (`kind: 'heading'`) (4A); the request named only the month cell and
the week column. An event on more than one line: `detail?: string` on the event, drawn and put in
the name (5A); `eventLines={2}`, opt-in with the default 1, a month's timed row taking two lanes and
the cell six, a core change to `calendarMonth`'s lanes (6B); bars kept on one lane (7A); a week
block's detail in as many whole lines as its height leaves, in the block's tone ink (8A). The page's
banner, its section tags and its decisions now say so.

**Contract**: no new entry; the header and the detail line are new sites of existing entries.
**Under the floor, and drawn**: the inset ring on a tone wash in noix light (2.81 to 2.87, recorded,
in the owner's ring bundle), drawn on more of a taller block; a caller's danger badge on a hovered
row (4.43), the destructive-hover case; the row rules. The muted ink on a hovered row clears by 0.03
in kingfisher light, as today. **Under the floor in a rejected option**: the detail in
`--muted-foreground` on the tone washes, 3.97 to 4.34 (8C). **Not measured**: a caller's own ink or
badge in the header. **Open**: a description is read after the name and some readers pause before
it; a `dayLabel` resolver (3B) can follow if that proves too quiet.

**What the shipped parts do differently from the page:** none yet; recorded here as the family
lands. **Superseded on 2026-12-24 by stage 22's H** ("Stage 22, H: the growing day head, as
built"): 1A and 2B no longer hold; the header wraps with no cap, in a month head the week row sizes
and in week heads measured to the tallest.

## Stage 13: calendar editing (`stage-13-calendar-edit.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 13: calendar editing, as built" below)**: `CalendarView` in both packages gains `'day'` and `'workweek'` views with `workDays`
and a `views` list for the switch (2A), and, opt-in, creating, moving and resizing timed events by
pointer, keyboard and touch, snapped to the caller's step and emitted for the caller to accept by
replacing `events`. Marking empty time rides core's pointer engine through an additive `origin` on
`createPointerDrag`'s `press`, with one sentence added to ADR 0028 (1A); a move drawn as the lifted
copy snapped over the ghost (3A); Space picks an event up and Enter opens it (4A); nothing held
between a drop and the caller's answer (5A); a 24px resize grip on the active event only, at the
touch size and on a coarse pointer (6A); tentative as a 1px dashed edge in the tone's edge role with
no wash, cancelled struck through (7A); no new keys for creating, the caller's "New event" button
and `day-open` (8A). The page's banner, its section tags and its decisions now say so.

**The contract entries the family will add**: four enforced indicators, the lifted copy's
`--primary` ring against the success, warning, danger and info 10% washes over a card (4.96 at
worst, noix light); the mark's edge and wash are stage 12's drag entries. **Under the floor, and
drawn**: the inset ring on a block's tone wash, 2.81 to 2.87 in noix light, the existing recorded
entries in the owner's ring bundle, now also the ring of an event carried by keyboard. **Under the
floor in rejected options**: tentative B's edge on its kept wash (four more entries, 4.11 at worst);
a dimmed ink on a tone wash (4.00); a separate time chip on `--popover` (1.00 against `--card`).
**Not verified**: the engine mapping a free point to a column and a minute (read from ADR 0028 and
`pointerDrag.ts`, not run); the copy over neighbours in a narrow work-week column; the grip zone's
hit-testing at the touch size, drawn by the block's wrapper outside its clip; auto-scroll at the
box's edges with a finger.

**What the shipped parts do differently from the page:** none yet; recorded here as the family
lands.

## Stage 13: card link cues (`stage-13-card-link-cues.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built in both packages on 2026-12-19**: **a change to a shipped family**, `Card` with `to` or `href` in both packages (above,
"Card as a link"), for the three parts that were held. A linked card's footer keeps its rest ground
under the pointer, one class string (B); an opt-in `arrow` on `Card`, off by default (B), drawn as
`arrow-right` in the title's ink at 0.875em with a 0.3em gap and mirrored by `rtl:-scale-x-100`; and
an underline on the title under the pointer and under keyboard focus, on every linked card (B). The
page's banner, its section tags and its decisions now say so.

**Contract**: no new entry. The footer's ink moves onto the enforced P49 (4.53 at worst) and so
closes the 4.42 in kingfisher light that `docs/residuals.md` carries with the destructive-hover
decision; the arrow in the title's ink reads at least 13.18 on both grounds. **Under the floor, and
existing**: the footer's `border-t`, 1.21, a resting rule recorded like every other. **By hand
only**: every figure on the hover ground, a `color-mix()` the gate refuses. **Under the floor in
rejected options**: the footer as shipped (A), 4.42; the title in `--primary` (C), colour alone.
**Not measured**: an arrow or a cue under an accent set, a caller's own footer ink. **Not
verified**: the word joiner before the arrow, not heard in a screen reader for this page.

**What the shipped parts do differently from the page:**

- **The glyph is the icon family's `ArrowRightIcon`**, `M5 12h14M13 6l6 6-6 6`, not the page's
  `M5 12h14` and `m12 5 7 7-7 7`: its head is a little shorter (it starts at 13 and 6, where the
  page's starts at 12 and 5). Its size, gap, baseline, ink, stroke and mirroring are the page's:
  `CARD_LINK_ARROW` is `ms-[0.3em] inline-block size-[0.875em] align-[-0.1em] rtl:-scale-x-100`,
  and `cn` drops the icon's own `size-4`. One arrow in the system, rather than a second spelling.
- **`CARD_FOOTER_LINKED` is written `bg-[color-mix(…)]`**, as the page's E8 proposes:
  tailwind-merge groups the arbitrary value as a background colour and drops `bg-muted/50` for it,
  so the `bg-[color:…]` spelling was not needed. A caller's `bg-*` still wins.
- **The word joiner and the svg share one `aria-hidden` span**, `CARD_LINK_ARROW_WRAP`
  (`whitespace-nowrap`): the page draws the
  joiner, `CARD_LINK_JOINER`, as a bare text node before the svg, which put it in the link's
  computed name after the words (testing-library's name computation kept it), against E6's "the
  link's name stays the words alone". Inside the span the name is the words alone, asserted in
  both packages. The joiner alone did not hold the glyph: measured in Chromium on the playground's
  card page, a title box narrower than its last word and the arrow dropped the arrow alone onto its
  own line ("Stat tile" at 50-65px, "Containers" at 30-85px), because the engine allows a wrap
  beside an atomic inline despite the joiner. With the span not wrapping, the only boundary left is
  the last letter and the joiner, which the joiner holds: the arrow stayed on the word's line at
  every width from 30 to 140px. Safari and Firefox were not measured. The svg keeps
  `data-slot="card-link-arrow"`.
- **The playground pages** pass `arrow` instead of drawing their own glyph, and the last link card
  carries a footer, so the kept ground is seen.

What was built, from `card/cardLink.ts` in each package: `CARD_FOOTER_LINKED`, taken by
`CardFooter` while the card's link context is set; `CARD_LINK` with `hover:underline
focus-visible:underline underline-offset-4 decoration-from-font` added (the last is the page's
"at the font's thickness", which E8's sketch left out); `CARD_LINK_ARROW`, `CARD_LINK_JOINER` and `CARD_LINK_ARROW_WRAP`, drawn
by the title that draws the link while `Card`'s `arrow` is set (a private provide in Vue, a
private context in React; every card provides it). The React `SettingsCard` omits `arrow` from its
props with the other link props. Contract: no new entry; P49 names the footer as a site and P34
the arrow. Not seen in a browser: the underline, the arrow's paint, the footer under the pointer;
the arrow's wrapping was measured in Chromium only, above (`docs/residuals.md`, "A card as a link").

## Stage 13: chart column readout and area fill (`stage-13-chart-column-and-area.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and
built since (in both packages on 2026-12-19, but `BarChart`'s readout, as built below)**: the two
held parts of the chart additions, in both packages. `StackedBarChart`'s
whole-column readout drawn in the line chart's approved `READOUT` panel rather than the chart
library's own box (b); the one-segment tooltip and `BarChart`'s tooltip following as a one-row
readout, a look change for every bar chart with no API change, the default staying `segment` (b)
(not built, see the as-built section below); rows in series order, bottom first (a); no mark on the read column (a); the line chart's keyboard
model, one tab stop, the arrows and a polite status line, which needs `label` (a). A per-series
`area` on `LineChart`: a 1.5px casing of the ground under every line drawn over a wash, plates under
the threshold labels and the washes drawn first (b); a 10% wash; the area filling to zero, the
automatic axis taking zero (a); no area past the fifth slot unless the series names its own role
(a). The page's banner, its section tags and its decisions now say so.

**The contract entries the family will add** (decision 10a): five recorded indicators, each series'
10% wash over the card against the card, 1.09–1.31, catching a theme that moves the card until a
wash vanishes or turns into a colour. Nothing else: with the casings every line keeps its entry's
ground, and the readout is P70 and the `series` entry. **Under the floor in rejected options**: a
line where two washes overlap, down to 2.04, and an uncased crosshair over three washes, 2.82 (6a);
the column band, 1.04 (4b); the library's box, the light series at 1.16–4.18 against it (1a). **Not
measured**: a wash in a role the caller names, washes over another ground, four or five overlapping
washes. **Not verified** (the page was not seen rendered by its author): the casing's knock-out
where lines cross and in the dashed sixth series; a line crossing a threshold label; the plates' fit
with the system font; the readout beside the column at narrow widths; whether the library's filler
and the family's plugins draw in the order described.

**What the shipped parts do differently from the page:** none yet; recorded here as the change
lands.

## Stage 13: chat (`stage-13-chat.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and its
first slice built on 2026-12-19 in both packages; decision 9's second slice is not built** (see
"Stage 13: chat, as built"): a new family, `chat`, in both packages, with four parts: `ConversationList`,
`ChatStream` and `ChatMessage` in the barrel, `ChatComposer` behind its own door, `chat-composer`,
because it is a rich editor (1); own messages as rows marked by a 3px `--primary` edge and the
delivery state, not bubbles (2A); `role="log"` with `aria-live="off"` and one polite status the
family writes (3); a `submitKey` prop on the rich editor, default unchanged, and `enterSends` on the
composer, default true, which the caller sets false on a phone (4); `groupWithin`, default five
minutes, never across a divider (5); the stream one tab stop with roving focus over the messages,
only the focused message's controls tabbable (6); the conversation list's own rows now from the
approved message list's strings, moved into one shared module by whichever family lands second (7);
slots for the caller's emoji picker, a picker family later (8); and the page's slices: stream,
message, composer and list first, touch gestures, the row menu, dropping files and upload progress
second (9). The page's banner, its section tags and its decisions now say so.

**The contract entries the family will add**: five enforced indicators, spelled the wash as the ink:
the count and the three presence badges on a hovered conversation row's 50% wash, and the ring on
the composer's footer wash. Two of them (`--primary` and `--warning` against the 50% wash) are the
approved message list's; whichever family lands first adds them. **Thinnest readings**: the active
row's ring 3.01, the composer footer's ring 3.16, the message's inset ring 3.28 (all noix light),
the muted ink on a hovered row 4.53 (kingfisher light). **Under the floor, and existing**: the
mention list's highlighted ring, `--ring` on `--accent`, 2.90 in noix light, in the owner's ring
bundle. **Under the floor in a rejected option**: bubbles, the time at 4.00 on the own wash and 4.34
on `--muted`. **Not verified**: how a screen reader reads a silent log whose articles move by roving
focus (two readers in the implementation); a 24px follow threshold with images that load late; every
height on the page; whether `FrameListDetail`'s detail pane takes a full-height column whose stream
is the only scroller, or needs a fill option first.

**What the shipped parts do differently from the page:** recorded in "Stage 13: chat, as built".

## Stage 13: data table long lists (`stage-13-data-table-long-lists.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
on 2026-12-19 in both packages except the windowed card list** (see "Stage 13: data table long
lists, as built"): the held parts of the windowed `DataTable` in both packages, on top of the planned
`virtual` mode (`docs/plans/2026-12-18-data-table-virtual.md`, part A). `stickySurface`, `'page'` or
`'card'`, for the stuck head of a table that is not flush, the 1px rule always and the shadow only
while stuck (A); an opt-in `selectionCount` line in the toolbar, "Selected: {count} of {total}" with
Clear selection, announced after 500 ms of rest (A), its total `rows.length` (A); an opt-in
`backToTop` pill centred at the box's foot in the tooltip's colours (A); an opt-in `reserveRows`
that reserves `rowCount` rows, drawn as a skeleton line per cell, `aria-hidden`, with one hidden
status line (A); fetching page after page through `endReached` (A, `rangeNeeded` its own slice if
asked); a compact loading line after the card list (A); and a windowed card list against the page's
scroll, each card measured, in a slice after part A (A). The page's banner, its section tags and its
decisions now say so.

**Contract**: no new entry. The pill's `--foreground` fill against the page and a card (14.11 at
worst) is spelled by no entry and not proposed as one, because its words carry it (the tooltip's
pair). **Under the floor, and drawn**: the head's lower edge and every row rule (1.26, recorded),
the placeholder bars (1.09, recorded, faint by design). **Under the floor in rejected options**: L1
B's tinted edge (1.21), L3 B's square edge (1.26), and the muted ink on L2 B's selection bar (4.35
in kingfisher light). **Open**: a caller who forgets `stickySurface` on a card gets a band 1.08–1.10
off in dark.

**What the shipped parts do differently from the page:** recorded in "Stage 13: data table long
lists, as built".

## Stage 13: location field (`stage-13-location-field.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints;
`LocationField` built since, and `LocationMap` on 2026-12-20, once the owner chose the map library
on issue 128** (below): two new families in both packages.
`LocationField`, in the barrel: latitude and
longitude as two typed boxes, usable with no map, with range checks, a precision, an optional "Use
my location" and a clear button, and a `map` slot; `LocationMap`, behind its own door,
`location-map`, with a raster-tile map library as an optional peer, loaded with `import()` (1a, 2a).
The value is `{ lat, lng } | null` (3a); `tileUrlDark` for dark tiles, the same tiles in both modes
without it (4a); decimal degrees only for now, a pasted pair filling both boxes (5a); "Use my
location" drawn only after mount where geolocation exists in a secure context (6a); the map in a
dialog or inline by `mapLayout`, the dialog by default, `isolate` on the inline box (7a); the map
one tab stop whose arrows move the marker, the library's own arrow-key panning off (8a). The tile
source is always the application's, `tileUrl` and `attribution` required. The page's banner, its
section tags and its decisions now say so.

**The contract entries the family will add**: three pairs, the field ground over `--popover` under
`--foreground`, `--muted-foreground` and `--destructive`, because the boxes are drawn in a dialog
(they would also measure the address field's dialog inputs, which nothing measures today). **The map
adds no entry**, because its ground is imagery; it is drawn so a bound holds for any tile: the pin's
two-tone edge at least 3.91, the attribution plate's `--foreground` at least 9.77. **Under the floor
in rejected options**: `--muted-foreground` on `--muted` (4.35) and on the plate (3.36),
`--primary-on-wash` on the plate (4.11), a pin with no edge (1.48). **Not measured**: the zoom
plate's outline against tiles. **Not verified**: how screen readers read a group with
`aria-roledescription="map"`; whether the library writes focusable elements into its tiles or
controls; whether its touch handling lets a press and hold then a drag move the marker; its exact
z-index ceiling, which `isolate` contains whatever it is.

**`LocationMap`, as built (2026-12-20).** The owner chose Leaflet (1.x) on issue 128, as an
optional peer of both packages behind the `location-map` door, loaded with `import()` from one
private module, and driven with no wrapper package (React: one private lifetime hook). The family
draws its own box, pin, drag, zoom plate, attribution and states; the library draws only the tile
layer, in an `aria-hidden` element, with its keyboard, controls, attribution, wheel, box zoom and
animations off. The tiles are the caller's: `tileUrl` and `attribution` required, `tileUrlDark`
drawn while the map sits in dark mode, and nothing fetched from a server of brix's own. It fills
the field's slot in both layouts, and the empty dialog's sentence now lands (below).

**An as-built addition, approved through the owner's choice on issue 128: `readonly`** (React:
`readOnly`, the package's spelling for the field too). It shows one marker and sets nothing: no
press, no drag, no keys, and **no tab stop**, because a map with nothing to set has no key of its
own to offer and a tab stop that does nothing is noise in a form's tab order; the zoom buttons
stay focusable and the map still pans and zooms to look around. It is named by `label` and
described by "Marker at {lat}, {lng}" rather than the hint, which would promise keys that do
nothing. `readonly` rather than a `display` mode or a second component, because the field's own
read-only state is the same idea and the slot hands it on; beside `disabled` it is read-only that is
drawn, so a read-only field (whose slot passes both) shows its map rather than fading it.

**What `LocationMap` does differently from the page:**

- **A `layout` prop**, `dialog` or `inline` (default `inline`), which the field's slot now hands on
  with `readonly`, because the page's wheel rule differs by where the map sits: in the dialog the
  wheel zooms, inline it needs Ctrl or Meta.
- **The empty dialog's sentence is drawn by the map**, above its box, in the dialog only, while it
  has no point and can set one ("Type the coordinates, press the map, or press Enter on the map to
  put the marker in the middle."), from the map's own label key, `locationMapEmpty`. The page put
  it under the boxes; the field knows no map, so the map says it.
- **The arrows with no marker do nothing**; Enter puts one in the middle first, as the page's key
  table says.
- **No zoom animation.** The library's zoom, fade and marker animations are off, so a zoom is one
  step and the pin is placed again at once; the page drew none.
- **The zoom plate's edge is `border-border`**, not the panel hairline `ring-foreground/10`: the
  plate sits on imagery, where neither is measurable, and the ring would be one more site in a count
  the contract's prose keeps by hand.
- **Each zoom button carries `data-slot="location-map-zoom"`**, the plate no slot; the touch size
  reaches the buttons (48 x 48) and the plate by `:has()`.
- **The attribution keeps only `http:` and `https:` links**, opened in a new tab with `noopener
noreferrer`; any other scheme is drawn as text, and no markup is read.
- **Two rules of the library's stylesheet are overridden.** The sheet comes in through the door,
  as decision 7 approved (imported by `LocationMap.vue` / `LocationMap.tsx`, never by `styles.css`
  or the barrel; ADR 0014's later amendment of 2026-12-20, after a first build had left it out and
  restated its tile rules as utilities). It is unlayered, so it outranks a utility on the same
  property: the canvas clears its fixed grey ground (`bg-transparent!`), so the box's `--muted`
  shows while tiles load, and an interactive box keeps its crosshair over the library's grab hand
  (`[&_.leaflet-grab]:cursor-[inherit]!`). A read-only map shows the library's grab and grabbing
  hands.
- **The point is set once, where the marker is dropped** (E9's API: "a press, the end of a drag, or
  an arrow key sets it"). During a drag only the marker moves, so the boxes do not follow the drag,
  as E3's sentence had them; they take the point on release. A cancelled drag sets nothing.
- **A zoom button at the end of the range is `aria-disabled`**, keeps its tab stop and refuses its
  press, with its ink at half strength; only a disabled map disables it natively, under the box's
  one fade.
- **Longitudes are wrapped** into -180 to 180: the page said nothing of the date line, and the
  library returns a press past it, or on a repeated world, a turn away.
- **A failed map tries other tiles**: a new `tileUrl` or `tileUrlDark` is a first round again. The
  page's state sentence says the library retries later tiles; it does not, and a later failed tile
  stays blank.

**Settled by tests, of the page's "Not verified"**: the library writes nothing focusable and no
control or marker into its element (a jsdom suite with the library itself); its arrow keys move
nothing; `isolate` is on the box and the canvas. **Still not verified**, in `docs/residuals.md`
("Location map"): a screen reader on the role description, real touch, real tile layout, and the
library's own z-index ceiling.

**What `LocationField` does differently from the page:**

- **No `location-field-action` slot.** The locate, map and Clear buttons are `Button`s and keep
  `data-slot="button"`, which the touch size's button rule already reaches; only the box has a slot
  and a touch rule of its own (`location-field-box`, 48px, the field boxes' type and radius).
- **Clear's word is the family's own key**, `locationFieldClear`: the contract has no common
  `clear` word to name.
- **The rounding line is worded for every number** ("Rounded, decimal places: {precision} (typed
  {typed}).") rather than the page's plural sentence, because the label contract has no plural forms
  (ADR 0035).
- **The empty dialog's sentence about the map** is `LocationMap`'s (above): the dialog draws the
  caller's content and says nothing of a map it does not know.
- **"Fill both boxes" is said when focus leaves the two boxes, or on Enter**, not on a Tab from one
  box to the other, so a person typing latitude then longitude is never refused half way.
- **Use this location is disabled while a refusal stands** in the dialog's boxes, or while they and
  the draft hold nothing. A press reads text still in the boxes first, as Enter does, because a
  press takes no focus; it goes through the confirm guard.
- **A caller's `aria-invalid` marks both boxes only while no refusal of the field's own stands**;
  a refusal marks the box it is about and the given `aria-invalid` is then not read, because a
  `FormField` whose error is the refusal sets it (page E1 wins over plan O2 there).
- **The `id` goes on the latitude input**, not on the group, so a `FormField`'s label points at an
  input and focuses latitude when pressed; the group stays named by the label. `aria-required`
  goes to both inputs, as `aria-describedby` does.
- **The map dialog has one polite live region of its own**, mounted with the dialog, and its
  inputs are described by its refusal and its lines. A sentence said twice in a row is told apart
  by a trailing no-break space, in the field's region and the dialog's, so it is read again.
- **Clear drops a locate still under way**, so a late answer refills nothing.
- **The label text** that names the dialog and the Clear button is the surrounding `FormField`'s
  label, else the field's `aria-label`.
- **An unreadable box's example** is its placeholder, else `12.5`.

**Contract, as built**: one pair, the hundred-and-eighth of `pairs`: `--muted-foreground` on the
field ground over `--popover`, enforced at 4.5:1 and 4.73 at worst (kingfisher light), the gate's own
figure. **A ruling on plan decision 18 and page E8, for the owner**: of the three pairs the page listed
as new, two were dropped at review. The typed numbers' ink is the panel's inherited
`--popover-foreground`, not `--foreground` as the page wrote: in light it is the existing
`--popover-foreground` on `--popover` entry, and in dark the numeric keypad's entry (the same 30%
`--input` wash over the panel, with `--foreground`, which every shipped theme binds to the same value
as `--popover-foreground`), so the field is named as a site of both instead. `--destructive` on that
ground is drawn by nothing: the dialog's refusal line sits on the bare panel, which the existing
plain `--destructive` on `--popover` entry enforces, and the field is named there.

**Not verified**: the field in a browser at all (no dev server
in this slice): the container query that stacks the boxes under 22rem, the dialog as a bottom sheet
below `sm`, the touch size, geolocation in a real secure context, and a screen reader's reading of
the boxes' names and the live region.

## Stage 13: message reader (`stage-13-message-reader.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and not
built yet**: a new family, `message-reader`, in both packages, exporting `MessageHeader` and
`MessageBody` with no wrapper (1). The body draws a message's HTML or plain text in a frame
sandboxed with `allow-same-origin` alone, which runs nothing, with no prop to change the flags;
links are caught and opened by the page with `noopener,noreferrer` after the caller has seen them,
and never `allow-scripts` with `allow-same-origin` (2a). Before writing the mail the family removes
every `<meta>`, `<base>` and `<link>`, and, while blocked, remote picture addresses, and cleans
nothing else (3b): cleaning the HTML stays the caller's. A neutral `Callout` banner above the frame
(4); dark mode as far as the mail allows, a coloured mail on the light paper, `scheme` to force
(5c); the frame sized to its content, a wide mail scrolling inline, with the loop guard (6);
recipients as names folded after `collapseAfter` with one toggle (7); actions as data in the row
actions' shape, folding into "More" (8); `CommentAttachments` composed by the caller (9a). The
page's banner, its section tags and its decisions now say so.

**Contract**: no new entry, and nothing drawn under its floor. **Thinnest readings**: the outset
ring against the banner's `--muted`, 3.01 (noix light, enforced, 0.01 to spare), against the page
3.28, and the blocked box's alt text 4.57 (kingfisher light). **Under the floor in rejected
options**: the info and warning banners, whose ring reads 2.85 and 2.87 in noix light. **Measured by
nothing**: everything inside a mail that sets its own colours. **Not verified, to be checked in a
browser before the slice**: Space and PageDown from a link in a frame that cannot scroll; how a
keyboard user reaches the inline scroll of a wide mail with no link; whether a `<meta>` policy in
`srcdoc` is honoured in all three engines; a root in `vh` units while its height is set; how the
family reads a theme's light values while the page is dark (to be settled in the plan); the `srcdoc`
document's referrer and policy; the row heights at the touch size.

**What the shipped parts do differently from the page:** in "Stage 13: message reader, as built"
below.

## Stage 13: recurrence field (`stage-13-recurrence-field.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
in both packages on 2026-12-19**: a new family, `RecurrenceField`, in the date-and-time group of both packages, behind
its own door because its last date is a `DatePicker`, editing a subset of the RFC 5545 repeat rule.
A select of presets that follow from the start, composed from the select's parts, with "Custom…"
opening the builder in a dialog, a sheet below `md` (1A); the rule read, written and described in
core, `recurrence.ts`, beside `cron.ts`, with no library (2A); the rule's text as the model (3A); a
plain `DatePicker` with `min` the start for the last date (4A); monthly and yearly choices that
follow from the start, the weekdays free with a warning when the start's is not pressed (5A); a rule
the field cannot edit shown as its text and kept (6A); the parts that came from a moved start
following it, the field writing the rewritten rule, never on the first render or with the value in
the same tick (7A); count keys that read right for every number, as ADR 0035 allows (8A). The page's
banner, its section tags and its decisions now say so.

**The contract entry the family added**: one pair, `--muted-foreground` on the field ground over
`--popover`, the hundred-and-eighth of `pairs`, whose site names the cron builder's fields too (4.73
6.14 5.60 6.46 5.54 6.65 in house order, the gate's own pair path). The typed fields' `--foreground`
is the eighty-ninth in light and the hundred-and-seventh in dark, which name the family, and the
builder's sentence is the eighty-sixth. **Under
the floor, and existing**: the highlighted list row's inset ring in noix light (2.90, recorded); a
resting chip's `--border` edge and the sheet's handle (1.26 to 1.43, recorded, decoration). **Not
measurable**: the chosen segment in kingfisher dark, as at every `SegmentedChoice`. **Not
verified**: that a repeat-rule library builds its sentence in English word order (B, not chosen).
**Open** then: an occurrence preview was not part of this; it has since been built, with core
computing the dates, in "Recurrence field: dates, limits and a yearly place (issue 162)" below.

**What the shipped parts do differently from the page** (both packages):

- **An empty last date refuses Apply without an error line.** The page names the error for a last
  date before the start, which the builder draws; a last date not yet chosen only disables Apply.
- **A monthly rule is editable only when its day part is one of the start's choices.** A rule on
  the fourth Monday whose start is a Monday in the last week of its month is kept, as a rule the
  field cannot edit, rather than offered under a choice the start does not give.
- **The trigger takes a button's attributes**, not a text field's: it is the select's trigger, so
  the button's keys reach it, and `disabled` is the field's own prop. A `type` is accepted in both
  packages and changes nothing: the select keeps its trigger `type="button"` (the Vue engine writes
  it over a fallthrough, the React trigger drops a given one), so a field in a form never submits.
- **The trigger keeps `data-slot="select-trigger"`; no `recurrence-field-trigger` is written**
  (C10 lists one). The Vue field gives the focus back by that slot when the builder closes, and
  `control-size.css`'s touch rule and the select family's suites key on it, so renaming it on this
  one trigger would take the touch size and the select's slot away from it.
- **Core exports four helpers the page does not list**: `recurrenceStartDate`,
  `recurrenceWeekdayName`, `formatRecurrenceDate` and `recurrencePositionWord`. Both component
  packages need the start's day and the words the builder draws, and core is where a helper both
  share lives.
- **A rule's weekdays are core's `Weekday`** (0 for Sunday to 6 for Saturday), the type the date
  and cron helpers already use, rather than a type of the family's own.
- **`parseRecurrence` takes `{ start?, timeZone? }`**: the start fills a day the rule leaves to it
  and reads a last date's kind, and the zone reads a start or a last date with a time.
- **A row's first word is a constant.** It is `RECURRENCE_ROW_WORD`, `min-w-[3.2em] font-medium`,
  which the page drew inline.
- **The playground opens the builder by pointer** (a press on the trigger, a release on the last
  row), for the reason the select's pages do; that driver has not been run in a browser.

## Recurrence field: dates, limits and a yearly place (issue 162, 2026-12-22)

**Status: approved by the owner on 2026-12-22 and built in both packages on 2026-12-22**: three
additions to `RecurrenceField` and core's `recurrence.ts`. This answers the record above, which held
an occurrence preview open: core now computes occurrences, with no library, as `cron.ts` does.

**Core.** `expandRecurrence(rule, { start, timeZone, exdates, limit, horizon })` lists every date a
rule the field edits falls on, from `DTSTART`, the excluded ones included and marked, and says why it
stopped (`'end'`, `'limit'` when it listed `limit` dates, `'horizon'`, and `'scan'` when it looked
through its most periods without reaching any of those). It follows RFC 5545: the start is always the first date
and counts towards `COUNT`, also off the pattern; `COUNT` counts before `EXDATE`; a date that does
not exist (the 31st, 29 February, a fifth weekday) is skipped, never moved; a weekly rule's weeks
count from its own `WKST`, Monday when it names none; an `UNTIL` with only a day includes that day,
and one with a time is that moment for a start with a time (a UTC one as an instant, a floating one
read in the zone), which `parseRecurrence` keeps beside the day as `end.at`. A start with a time
repeats at its wall time across the zone's changes of offset (see the last decision for a wall time
the zone skips). A scan limit of 20,000 periods stops a rule
that never falls on a day. Beside it: `RECURRENCE_OCCURRENCE_LIMIT` (100),
`formatRecurrenceOccurrence` (the wall date and time in a locale, with no zone, so server and browser
word it alike), `recurrenceExcludes`, `recurrenceMonthName`, `recurrenceWithin` and the types.

**The decisions the approved design left to the build:**

- **The excluded dates are a second model**, `exdates` (`v-model:exdates`; React `exdates`,
  `onExdatesChange`, `defaultExdates`), never part of the rule's text: the value stays the `RRULE`
  value, and `parseRecurrence` keeps any text with a part it does not know, so an `EXDATE` in the
  text would make the field read-only the moment a date was unticked. Unticking writes the date in
  the start's kind (a day, a wall date and time, or an instant, as `UNTIL` follows the start's kind)
  and in the ISO forms `start` takes, not iCalendar's: `'2027-01-26'`, `'2027-01-26T18:00'` and
  `'2027-01-26T17:00:00.000Z'`, where an `EXDATE` line would read `VALUE=DATE:20270126`,
  `TZID=…:20270126T180000` and `20270126T170000Z`. A caller writing the line converts them; both
  docblocks say so. Ticking again takes out every entry that names that date, in either form.
- **`preview`** turns the list on. **Five rows**, then "Show {count} more", which shows the rest at
  once and moves the focus to the first date it showed, since the button goes. The list stops at 100
  dates and says so in a line under it. The count reads "9 of 10 kept": excluded dates still count
  towards `COUNT`.
- **No start, no list.** The field's `start` is required already; a start that cannot be read, no
  repeat, and a rule kept as text (one outside `frequencies` or `ends` included) list nothing and
  show no hint.
- **`occurrenceBadge` is asked about the shown dates only**: five, then every listed date once the
  rest is shown, in both packages, so a caller's lookup runs for what is on the screen.
- **`occurrenceBadge` takes the occurrence**, not a bare string: `{ date, time?, instant?, value,
excluded }`, so a caller can key on the day whatever the start's kind. The badge sits outside the
  label, so the checkbox is named by its date alone.
- **A choice of one is not drawn.** With one frequency the frequency control is gone; with one end
  kind the ends control is gone; the sentence still says both. The builder then opens on the first
  allowed frequency (weekly when allowed) and end (never when allowed), and the focus goes where the
  dialog puts it, since no frequency is drawn to start on.
- **A rule outside `frequencies` or `ends` is shown as a kept rule**: its text, the lock note, never
  rewritten by a moved start, and replaced only by a preset or the builder. Its dates are not
  listed, as for any kept rule. Presets outside the limits are not listed.
- **The yearly place follows from the start**, as the monthly choices do (decision 5 of the page
  above): the start's date, its place in the start's month, and the last working day when the start
  is one, written `BYMONTH=3;BYDAY=-1SA` (or `BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1`), in the monthly
  rule's forms. A yearly rule in either form whose month and place are the start's is editable; any
  other month or place is kept. A free month picker was not built: it would break the start's place
  in `parseRecurrence`, `recurrenceOffStart` and `followStart`, which all assume a yearly rule holds
  its start. The yearly note now shows only under the start's date. `followStart` moves a yearly
  place to the new start's month and place.
- **A wall time the zone skips is listed at the time the rule writes, not the time the clock
  shows.** A daily 02:30 in Berlin is listed on 28 March 2027 as "Sun, 28 Mar 2027, 02:30", a time
  the clock never reads that day; its `instant` is 03:30 local, forward by the gap
  (`wallToInstant`'s rule, as RFC 5545 has it), and an exclusion of it is written as that instant
  or as the 02:30 wall time, by the start's kind. Listing the clock's 03:30 instead, from
  `instant`, is the owner's call and is not made here.

**Contract**: no new entry. Every ink and ground the list draws was an entry already, and the list is
now a site of them: `--foreground` and `--muted-foreground` on the page, a card and a popover (the
date, the heading, the count, the limit line and a struck date), `--primary-on-wash` plain on the
three (Show more, the change diff's toggle restated), the badge's semantic tones over the three, the
checkbox's resting `--muted-foreground` and ticked `--primary` against the three, its tick's
`--primary-foreground` against `--primary`, and `--ring`
against the three. Two badge entries carry no `site` at all (the success and danger tones over the
page) and were left so. No hover wash is drawn on a row, because that ground has no entry.

**Labels**: seven keys, `recurrenceOnPositionOfMonth`, `recurrenceChoiceDate`,
`recurrenceChoicePositionOfMonth`, `recurrenceDates`, `recurrenceDatesKept`, `recurrenceDatesLimit`
and `recurrenceDatesShowMore`, in English, German, French, Polish, Dutch and Romanian. French words a
place in a month as ", en {month}", which needs no elision before a vowel.

## Stage 13: repeatable rows move buttons (`stage-13-repeatable-rows-move.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
since ("Stage 13: repeatable rows move buttons, as built" below)**: **a change to a shipped family**, `RepeatableRows` in both packages, for its held part:
`moveButtons`, a move-up and a move-down button in every row, the sortable list's chevron pair, in a
track of its own before the remove button. Under the touch control size the tracks read custom
properties that `control-size.css` sets, the pair side by side at 48 x 48, 98px wide (a); the
chevrons take `RR_ICON`, 16px at both sizes (B). Settled before the page and only drawn there: the
pair's place, its names ("Move row 2 up: Chain"), the sortable list's announcement and the focus
rule. The page's banner and its decisions now say so.

**A finding on the shipped family**: at the touch control size every icon `Button` is at least 48 x
48, but the row's grid tracks are fixed lengths in an inline `style` and do not grow, so the shipped
48px handle sits in its 24px track and the 48px remove button in its 32px track, and overflow.
Derived from `control-size.css` and the inline template, **not yet seen in a browser**; neither the
touch suites nor `docs/residuals.md` mention the family. The approved option (a) fixes it, because
the same custom properties size the handle and remove tracks. It costs width on a phone (about 117px
left for the fields on a 375px phone, with the handle).

**Contract**: no new entry, and nothing under its floor: the pair draws the ghost button's inks on
the row's existing grounds, and the sites of P26, P30 and P31 will name the move buttons. The
thinnest figure is the focus ring in noix light, 3.28. **Not verified**: the focus ring's overlap of
the twin button and the right-to-left mirroring, drawn from the CSS rules. **Open**: announcing the
row's name with the move; the owner may reopen it.

**What the shipped parts do differently from the page:** none yet; recorded here as the change
lands.

## Stage 12: numeric keypad, as built (`stage-12-numeric-keypad.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with all of the page's recommendations, and built in
both packages on 2026-12-18**: a new family, `numeric-keypad`, with `NumericKeypad` in the barrel of
both packages; twelve native buttons in the phone layout (1 2 3 on top, backspace, 0 and OK at the
foot) drawn from the shipped outline and default button recipes under a slot of the family's own
(1A); the press inverts the key, `--background` on `--foreground`, and settles 2% smaller, for as
long as it is held and at least 120ms (2a); 64px keys at the normal size and 72px with a 28px digit
at the touch size (3b); backspace with no repeat, clearing left to the hardware Delete key and the
caller (4a); one tab stop with arrows that clamp at the grid's edges (5a); hardware keys heard on the
window while the pad is mounted, through one core function, `keypadKeyOf`, and `hardwareKeys` to
turn it off (6a); OK `aria-disabled` with a reason below `minLength`, and the `action` slot in OK's
place (7a); a polite "Digits entered: {count}" after each change, never the digit (8b); and the
choose-and-repeat flow as a composition on the playground page and the docs page (9a).

**The contract entries the family added** (K6), in house order, all of them the gate's own figures
and the page's to the digit: one pair, the hundred-and-seventh of `pairs`, a digit on its key inside
a dialog, `--foreground` on the key's ground over `--popover` (transparent in light, a 30% `--input`
wash in dark), 19.79 15.24 17.80 12.67 17.39 12.75, enforced at 4.5:1; and three indicators, the
hundredth to the hundred-and-second, a pressed key's shape, `--foreground` against the page (19.80
18.96 17.80 15.29 17.39 15.95), a card and a popover (19.80 17.16 17.80 14.11 17.39 14.59 on both),
enforced at 3:1. Every other pairing the page lists was an entry already and names the family as a
site. Nothing new is under its floor.

**What the shipped family does differently from the page** (`NumericKeypad`, both packages):

- **The minimum label reads "Minimum number of digits: {min}"**, where the page writes "Enter at
  least {min} digits": the label contract has no plural forms, so a count label is worded the same
  for every number.
- **The modal rule reads what the dialogs write.** The page leaves a key alone when the pad is
  outside an open `[aria-modal="true"]`. The brix `Dialog` writes no `aria-modal` in either package;
  it hides the rest of the page with `aria-hidden="true"` as it opens. So a key is also left alone
  when the pad is inside an `aria-hidden="true"` or `inert` element, and the blocking screen's
  overlay, which writes `aria-modal`, is read as the page says. A pad put on the page beside a dialog
  after the dialog opened is not hidden by it, and still takes the keys (`docs/residuals.md`).
- **Busy OK says nothing extra.** The page gives the busy OK "the Spinner's hidden word"; the shipped
  `Spinner` drawn alone is `aria-hidden` and has none. OK keeps its name and carries `aria-busy`, as
  the group does.
- **OK's reason is a description with no tooltip.** The page draws none, and a tooltip opens on hover
  and keyboard focus, never on a tap. The reason is a hidden element inside OK that OK's
  `aria-describedby` names; the caller's visible copy says it for sight.
- **The React `onSubmit` is the family's.** The page omits the element's `onSubmit` from the
  pass-through type in both packages. The Vue pass-through type has no `onSubmit`, so the `submit`
  emit collides with nothing there; in React the div's form event is omitted and replaced by
  `onSubmit(value: string)`.
- **The pad is as wide as its keys until a caller widens it.** "Takes the width it is given" is
  drawn as a 216px pad (248px at the touch size) that a class such as `w-80` or `w-full` widens; the
  group is `grid w-fit`, and the keys share what it is given.
- **The pressed look is restated under `dark:` and `hover:`.** The outline variant's dark fill and
  edge and its hover fill and ink are rules of the same reach on the same element, so the pressed
  fill, edge and ink are restated one variant deeper; the suite that compiles the class strings
  resolves the pressed key to the inverted look in both modes, under the pointer or not, in either
  rule order. The fill is restated under `dark:hover:` as well: without it, a pressed key under the
  pointer in dark meets the outline's dark hover wash at the same reach as the two one-variant
  restatements, and wins only because the wash is emitted between them. The suite takes those two
  away and holds the pressed fill to win alone.
- **A busy pad keeps its arrows.** A busy key refuses a click, a middle click, Enter, Space and the
  pointer going down, but not ArrowUp and ArrowDown, which the button's busy guard also refuses: the
  pad's arrows move between its keys and start nothing.
- **A third indicator for the pressed shape.** The page adds two indicator entries for it, against
  the page and a card. A pad inside a dialog draws the same pressed key on `--popover`, the ground
  the page's new pair names for the digit, so the shape is held there too, as the hundred-and-second
  of `indicators`.
- **The pad switched on last takes the keys, as well as the one mounted last.** A pad whose
  `hardwareKeys` turns off gives them back to the pad claimed before it, and claims them again when
  it turns back on, so it is then the last claim.
- **The tab stop follows a pointer press**, set as the pointer goes down and as the key takes the
  focus, and is never forced onto a key that did not take it.
- **The choose-and-repeat flow's match line is the page's look restated** (`--success-on-wash` with
  the tick, the PIN field's `CONFIRM_MATCH` string) in the playground's own markup, because the PIN
  field's string is private to that family. Its "Start over" link is the caller's and is not drawn.

**The fix wave after the whole-range review** (2026-12-18) changed what the pad does, and the page
says none of it:

- **A focused widget elsewhere keeps its keys.** The page leaves a key alone on a field, a button or
  a link. Core's `keypadKeyOf` also leaves it alone when the focused element, outside the pad and
  not holding it, has a widget's role (a tree's, a grid's or a list's row or cell, an option, a
  menu's row, a tab, a checkbox, a slider, a switch and the like) or a `tabindex` of 0 or more, and
  on a `summary`. So Enter on a focused `TreeNav` row selects the row and does not also submit the
  pad, and Backspace there leaves the pad's value alone. A heading focused with `tabindex="-1"`, as
  the playground's choose-and-repeat flow moves the focus, still hands its keys to the pad, and so
  does a focusable element that holds the pad, such as a tab panel in the tab order. The rule reads
  the focused element alone, never its ancestors. Core's suite pins each role and both exceptions.
- **A pad nobody can see takes no key**: not in the document, `hidden`, `display: none` (`v-show`),
  or inside either, read with `checkVisibility` where the browser has it. The Vue pad gives its
  claim back while a `<KeepAlive>` caches it and claims again, on top, when it returns. A claimed pad
  out of sight is passed over: the keys go to the newest claim on screen, an earlier visible pad
  included, and come back to the hidden pad as soon as it is seen.
- **A disabled or busy pad holds no claim.** It gives the keys back to the pad claimed before it and
  claims them again, on top, once it is enabled and no longer busy, so the docblock's "mounted,
  enabled and not busy" is what the claim follows.
- **Shadow roots.** The key's target is the first element of the event's composed path, and the
  ancestor tests (the pad's own keys, `aria-hidden`, `inert`, `hidden`, `display: none`) cross a
  shadow root to its host. An `aria-modal` element is looked for in the document and in every
  shadow root the pad is in. A digit typed in a field inside a shadow root is the field's alone.
- **A press is let go when its key loses the focus or its pointer capture**, and every press is let
  go at once when the pad turns disabled or busy, so a key whose keyup lands elsewhere (a submit
  handler that moves the focus, say) does not keep its inverted look.

## Stage 12: progress bar and task list, as built (`stage-12-progress-and-transfers.html`, 2026-12-18)

**Status: built in both packages on 2026-12-18**, Part 1 then Part 2 (below): a new
family, `progress-bar`, with `ProgressBar` in the barrel of both packages. The track is
`role="progressbar"`, named by `label` or, without one, by a caller's `aria-label` or
`aria-labelledby`, which land on the track and not the root; `aria-valuenow` is the whole percent
(`progressPercent` in core, `Math.round`, as the toast writes it) and absent while indeterminate,
and the fill is the unrounded share, clamped, never under 4px, and not drawn at 0. The value text
is the caller's `readout` and, when given, `share`, or the locale's percent (`formatShare`) without
a readout; the visible readout is `aria-hidden` and sits after the label, after the bar or nowhere.
`detail` is a second line, outside the name and the value text. The sweep is the toast's (decision
3 A); `announce` speaks a new quarter at most every ten seconds and the end at once (`announceDue`
in core, decision 4). Every string the bar shares with the meter is taken from
`meter/meterBarClasses.ts`, which the meter owns, and the tone fills from the badge's
`stateToneDotClasses` through that module's `meterBarFillClass`; `ProgressBar.shared.test.*` holds
each constant to the page's literal and each rendered part to exactly its constants' tokens, in both
packages (decision 1 (a)). The family adds no contract entry: each existing entry the meter names
names the progress bar beside it.

**The names the plan assumed.** The plan was written before the meter landed and named
`meter/meterClasses.ts` and `METER_*`; the module is `meter/meterBarClasses.ts` and the constants
`METER_BAR_*`, and the bar uses those names. No string the bar needs was missing from the meter's
module, so nothing went into `progressBarClasses.ts` in its place.

**What the shipped parts do differently from the page** (both packages):

- **The sweep is anchored `left-0`, not at the inline start.** The page sets
  `inset-inline-start: 0`; the shipped string the toast and the confirm dialog draw is
  `absolute inset-y-0 left-0 w-1/3` and the `table-progress` keyframes move it with `translateX`, so
  the bar takes that string unchanged (the plan's code-wins item 2). In a right-to-left document the
  third still sweeps left to right.
- **The head readout carries the meter's `ms-auto`.** The page's `.pb-r` has no start margin; the
  landed `METER_BAR_READOUT` has `ms-auto`, which keeps the readout at the end of the head when the
  label is short. Nothing moves where the head is `justify-between`.
- **The readout after the bar keeps the share in the meter's share string** (`ms-1` and the muted
  ink inside the 12px muted readout), where the page draws no share after the bar at all.
- **Without `label`, a readout placed `head` is not shown**: the head is drawn only with a label,
  as the plan settles (a bar named from outside uses `end`). The value text still carries it.
- **The development warning reads as the plan wrote it**, "Warning: `ProgressBar` needs a name:
  …", without the `[brix]` prefix other families' warnings carry. It is given once per bar, at
  mount, and not on a server.
- **The track is written in two branches**, alone or inside the end row beside the readout, in both
  packages alike, so `parity:check` counts the same tokens on each side; the optional parts are
  `v-if` in Vue, as the meter draws them, rather than the zero-or-one lists the plan named.
- **The React family exports no `ProgressBarProps`.** The plan named it for the barrel; the meter
  exports no props type either, and `parity:check` holds the family's exports equal on both sides.
  A caller types the props with `ComponentProps<typeof ProgressBar>`.
- **A restart is spoken as a new run** (the fix wave): when the value falls back under the first
  quarter (below the one last announced), to 0, or goes indeterminate, a second run or a retry, the
  bar takes that percent as its last announcement and forgets the 10 s window, so the new run's
  quarters and end are spoken. A smaller drop is jitter and keeps both the last announced value and
  the window. `announceDue` is unchanged; the component resets what it hands it.
- **The 150ms width transition the page mentions is not built**; the determinate width is set.

The playground pages draw the page's P1 to P3: the bars on a card and in a popover, the five tones,
the readout's three places and the small size, a table whose bars are named by their job cells (one
row drawn hovered with `bg-muted/50`, one chosen with the table's `data-state="selected"`), list rows
with `w-40` bars, the sweep, and a bar with `announce` that a button advances. The reduced form of
the sweep is the system setting; the page has no switch for it.

### Part 2: the task list and the tray, as built

**Status: built in both packages on 2026-12-18**: a new family, `task-list`, with `TaskList` and
`TaskTray` and the type `TaskItem` in the barrel of both packages (`task-list/tasks.ts`, because
`TaskItem.tone` is the badge's `StateTone`; core's `tasks.ts` works on the state alone, settled 6).
Core decides what both packages draw: `taskSummary` (settled 7), `taskActions` (settled 10),
`taskStateTone` and `taskGroups` (settled 12) and `taskOutcome` (settled 15). The rows take the
progress bar (`ProgressBar`, `size="sm"`), and the tray's summary bar the meter's track and fill
strings and the progress bar's `PROGRESS_BAR_SWEEP`, which `TaskTray.test.*` holds because
`pnpm parity:check` does not follow another directory's constants. `CircleStopIcon` is new in the
icon set, the page's stop glyph for Cancel.

The settled decisions as built, in both packages: the trigger's text, its name with the failures
and the solid failure badge (`--background` on `--destructive`, `aria-hidden`; settled 7 and 8); the
head's label and muted count, Cancel all and Clear finished drawn only for their listener and their
states (settled 9); up to two actions per row by state, each drawn only for its listener (settled
10); focus kept on a position and handed to the next row, the previous one, the panel or the list's
`tabindex="-1"` root when a row leaves (settled 11); the state word's tone, the readout split on
`' · '` into unbroken parts, and the four groups in fixed order, empty ones not drawn (settled 12);
the scrolling region and its sticky heading at `z-10` only with `grouped` (settled 13, ADR 0018);
`clearDoneAfter`, once per id, held under the pointer and focus on a control (not on the list's own
root, which a click on a row's text focuses) and restarted with at least 1000 ms, never for failed
or cancelled tasks, cleared on unmount (settled 14), from core's `createTaskClearer`, which both
packages' list and tray run; one outcome per change in the
list's status line, nothing at mount, cancelled never spoken (settled 15); the tray's own status
line while its panel is shut (settled 16); and the panel shut when the trigger stops being drawn
(settled 17).

**What the shipped parts do differently from the page** (both packages):

- **The tray's panel is named by its trigger, not by the list's head** (the plan's code-wins item
  1): `PopoverPanel` names its panel after the trigger and has no label of its own. The list's `ul`
  is named by the head (or a group's heading).
- **A task action is the notification list's ink, hover and inset ring on the page's 32px square**
  (`inline-grid size-8 place-items-center rounded-md`; code-wins item 3), not the notification list's
  unboxed `px-3 text-xs` text button.
- **`task-tray-status` is a slot the page does not name** (settled 16): a visually hidden
  `role="status"` outside the panel, filled only while the panel is shut and emptied when it opens,
  because the list's own status line exists only while the panel does.
- **`data-slot="task-tray"` is the panel content's own `div`**, inside the shell's
  `popover-panel`, because the shell draws no element of the family's; the arrow keys are bound
  there.
- **ArrowDown and ArrowUp move through the panel's controls and wrap** (`movePanelFocus`); Tab is
  the shell's focus loop, and the tray does not close on Tab.
- **The summary bar draws no fill at `summaryValue` 0**, as the progress bar's empty track does;
  with nothing left it is full in the outcome's tone (success, warning, danger).
- **The docked panel is left to the caller** (decision 6): the playground pages draw a region of
  their own on `--popover` around a `TaskList`, which keeps its head.
- **At the touch size** (`control-size.css`, "The task list") an action is at least 48px with an
  18px glyph and a 12px radius, a head action and a group's Show all at least 48px tall, Show all a
  flex row so its text stays centred, and the trigger at least 48px tall with 18px text. Each is a
  minimum, which `control-size-targets.test.ts` requires.
- **Virtualisation is not built** (decision 9): the long set is capped at five rows a group with
  Show all.
- **`clearDoneAfter` on the tray is the tray's** (the fix wave, by the controller's ruling). The plan
  forwarded it to the list inside the panel, which exists only while the panel is open, and focus
  stays in an open panel, so nothing ever cleared. The tray now holds the timers for as long as it is
  mounted, and the list in its panel gets none: a shut tray clears a done task after
  `clearDoneAfter`; while the panel is open the list's rule applies (the pointer or the focus inside
  the panel holds every timer), and they resume, with at least 1000 ms, when it closes.
- **The Vue list and tray notice a task changed in place** (the fix wave): they watch a signature of
  the items' ids, states and tones, as the notification list watches its ids, so a mutated item, a
  push and a splice are noticed as a new array is.
- **An emptied list forgets what it said** (the fix wave): its status line and the tray's are
  emptied when the list empties, so a task added later never brings an old outcome back.
- **A group heading names its list with a comma** ("Needs attention, 2"): a visually hidden ", "
  between the name and the count, so the two are not read as one word.
- **A task's id is encoded in the ids the row builds**, so an id with a space still gives one idref.

**The four new indicators** are entered as the page measured them: `--success`, `--warning` and
`--destructive` against `--accent` and `--foreground` against it as a glyph, enforced at 3:1, 4.40 at
worst (graphite light, `--warning`) and 11.22 for the glyph (graphite dark). The task list and the
tray are named as a site on the existing entries they draw.

The playground pages draw every state on a popover with its actions, the long set grouped and the
one-task-per-batch alternative, the empty list, the tray's trigger at rest, with a failure and all
done, a live run that finishes, fails and clears, the tray in a status bar (a declared open state),
and a list docked by the page.

## Stage 12: tones from any colour, as built (`stage-12-custom-tones.html`, 2026-12-18)

**Status: built in both packages on 2026-12-18**: `Badge`, `Chip` and the calendar view's events
take a colour tone, `{ colour }` or a `DerivedTone`, which `@noix-dev/brix-tokens/tone` derives at
run time against the five grounds of the three shipped themes (ADR 0041).

**What the shipped parts do differently from the page** (both packages):

- **`CustomTone` keeps its meaning; the colour shapes are a type of their own.** The page's C9
  sketch widens `CustomTone` to all three shapes. `CustomTone` stays `{ wash, ink }`, because
  `Timeline` takes it too and would accept a colour it draws as nothing; `ColourTone`
  (`{ colour } | DerivedTone`) is added beside it and exported as a type from both barrels.
  `Badge`, `Chip` and `CalendarEvent.tone` take `StateTone | CustomTone | ColourTone`. What a caller
  writes is the page's API.
- **Shape order**: a `DerivedTone` (an object with `light` and `dark`) first, then a pair (with
  `ink`), then `{ colour }`. A `DerivedTone` given ahead is drawn as given once each of its five
  drawn values is a `#rrggbb`; anything else refuses the whole tone, because it goes into inline
  style and server output. It is not measured again.
- **`DerivedTone.chroma`**, `{ given, drawn }`, present when `mapped` is true, so the development
  message can say "chroma 0.300 reduced to 0.227" without the component packages reading the colour
  again.
- **Each refusal says what is drawn instead**: the badge "is drawn with no tone", the chip and an
  event "in the neutral tone". A string that names no tone (`'bogus'`) is refused and said too;
  `null` and `undefined` are no tone and are not. A toggle chip ignores any tone and says nothing.
- **A cache of 256 colours** per package, the colour used least recently dropped first, the same
  on server and client; the warnings already said are held to the same 256, the oldest forgotten.
- **A failure is said apart from a refusal**: anything the derivation throws other than the maths's
  own refusal is said as "the tone could not be derived from it", not as an unreadable colour. A
  lightness outside 0..1 is clamped, and the mapped message says "lightness clamped" instead of
  "lightness and hue kept" (`DerivedTone.lightness`, `{ given, drawn }`, beside `chroma`).
- **The calendar's start edge has a dark half** (`dark:border-s-(color:--brix-tone-edge-dark)`),
  and every tone writes both edge properties: a state tone its role twice, a pair its wash twice,
  a colour its light and its dark mark. A dot draws its inline style when the tone owns one
  (`ownsStyle`, a pair or a colour), so a state tone's markup is unchanged.
- **No usage example changes**: `tone` is optional, which the house rule keeps out of an example;
  `docs/usage.md` carries the recipe.
- **The chip's resolver lives in `lib/chipTone.ts`**, not in the chip's directory: `parity:check`
  reads a same-directory function where a class position uses it, and a Vue computed is such a
  use where a React render local is not, so the tone names counted on one side only. The tone
  classes are the badge's maps, which `parity:check` does not read at all (it reads no map read by
  property); both suites pin the strings instead.
- **Figures.** Every ink and mark of the six colours is the page's C1 table, hex for hex, and the
  worst readings are C8's. The out-of-gamut green maps to `#00c737`, chroma 0.300 to 0.227. The
  calendar's inset ring on a colour's wash over a card, re-derived with `contrast.ts`, is the
  page's: in noix light 2.68 (the blue, the near-black), 2.93 (the grey), 2.96 (the orange), 2.99
  (the green) and 3.22 (the pale yellow), so five of the six are under 3:1, where the page's C4 text
  says four while listing five; 4.98 at worst elsewhere (the pale yellow, graphite dark). A hovered
  row's dot on its 50% `--muted` wash over a card reads 3.22 at worst (the pale yellow, kingfisher
  and graphite light). A search takes about 0.34 ms on the building machine (1.36 ms for one colour's
  four searches), against the page's 0.2 ms; the 4,096-colour grid is a suite of its own. The
  near-black's and the blue's dark washes read 1.00 to 1.03 over every dark ground, where the
  page's 1.00 to 1.01 holds against the page alone.

## Stage 12: calendar view on a phone, as built (`stage-12-calendar-phone.html`, 2026-12-18)

**Status: built in both packages on 2026-12-18**: `CalendarView` takes `layout` (`'auto'`,
`'full'` or `'compact'`, `'auto'` by default) and `compactBelow` (`'sm'` by default), and draws the
compact presentation, a strip of the chosen day's week over that day's list, in two private parts
per package (`CalendarStrip`, `CalendarDayList`). Core gains `calendarDayPieces` and
`calendarPieceTime`, which the agenda takes in the same change, and one label,
`calendarViewEmptyDay`, in English, German and Polish. `range-change` (`onRangeChange`) carries
`layout` on every call, and `CalendarLayout` and `CalendarLayoutName` are exported from both
packages.

**The controller's ruling, as settled**: a middle day of a timed event over several days reuses
"All day" (`calendarViewAllDay`) rather than a word of its own, and the row's name adds the event's
days and "continued", as a bar's later piece is named. The first day prints its start until 24:00
and the last day 00:00 until its end, in the agenda and in the compact list alike.

**What the shipped parts do differently from the page** (both packages unless named):

- **`compactBelow` takes a media query that states the wide side**, as `useBreakpoint` reads one:
  a name is compact when the viewport is narrower than it, and `'(min-width: 500px)'` is compact
  when it does not match. A name that is not a breakpoint throws.
- **A strip day's name has no year**: it is the day's long name (`text.dayName`), "today" and the
  count of its events, as a month cell's name is.
- **Choosing a day in the strip says nothing**; the status line says the week's title when the
  week turns, inside one month too (decision 9). The strip's choice goes to the `date` model
  without the announcement Previous, Next and the page keys make.
- **Two range events at mount under `auto`.** Vue reads the viewport on mount
  (`useBreakpoint(…, { initial: true })`), so the server and the first client frame draw full and
  a phone then turns compact. React reads it while rendering (`useSyncExternalStore`), so only a
  server render and the hydration of its markup draw full first. `layout="compact"` draws compact
  from the first frame; no suite counts its range events at mount.
- **The class strings are the page's, with six constants added** because its rules needed a name:
  `CALENDAR_STRIP_DOT`, `CALENDAR_DAY_LIST_HEADING` and `CALENDAR_DAY_ROW_DOT`, `_TITLE`, `_TIME`
  and `_STATUS`. The list's heading is `CALENDAR_AGENDA_DAY` with `mx-2`, so its top margin is that
  string's `mt-3` (12px) where the page draws 10px.
- **The strip day takes the inset ring**: the tenth kind of
  `ring-inset` (the calendar view's) goes from six declarations to seven, `CALENDAR_STRIP_DAY`. A
  day row takes the outset recipe.
- **The agenda's day parts.** A day lists its part of every event that touches it. A night job
  (22:00 to 02:00) is listed on both days, 22:00–24:00 and 00:00–02:00; an end at the next
  midnight is written 24:00, and a timed event from one midnight to the next reads "All day", as
  does the first day of one that starts at 00:00 and runs on (beyond plan step 4, which would have
  printed 00:00–24:00; it is the whole day). A timed event of 24 hours or more, which the agenda
  used to list first among its day's rows, is now sorted by the minute its part starts on the day
  (00:00 on a later day) with the others, and both components' docblocks say so; the week still
  draws such an event in its all-day lane, so the two order it differently. On a day the clocks go
  back, two readings of the repeated hour are sorted by the wall clock.
- **Crossing between the two presentations** (decision 13): focus that was inside the view goes to the same event
  if the new presentation draws it, else to the chosen day, and focus outside the view is never
  taken. Vue reads the focus in a pre-flush watcher; React tracks it on the inner containers
  (never the root, where a consumer's handlers land) and refocuses in a layout effect, and a blur
  with no next element is checked once the crossing has refocused.
- **The compact row honours `event-content` (`eventContent`), `eventLabel` and `eventHref`**, as
  the other presentations do: the content in the title's box with `kind` `'day'` (a new
  `CalendarEventKind`) and the caller's `view`, the name through `eventLabel`, and a linked row an
  anchor through the link door with the row's classes, emitting no `event-open`.
- **Suites.** The compact cases live in `CalendarView.compact.test.*` beside each package's
  `CalendarView.test.*`, and the Vue server case in `CalendarView.server.test.ts`. Two pins in each
  `CalendarView.test.*` gained `layout: 'full'`. The playground pages' suites count the new block
  among their calendars, which moves the later demos' indices by one. In core the helpers were
  written ahead of their cases in Task 1, not after a failing case; every later task wrote its
  cases first.
- **Figures.** The gate's own readings of every entry the compact presentation names are the
  page's C6, digit for digit: the chosen number 9.34 9.63 9.65 6.23 5.79 6.05, its fill 9.34 12.11
  9.65 6.46 5.79 7.51, today's ring 3.04 7.91 5.69 7.80 6.08 7.28, a strip day's ring 9.34 12.11
  9.65 6.46 3.28 7.51 at rest and 8.95 11.14 9.25 6.02 3.15 6.97 on its hover wash, a row's outset
  ring 9.34 13.38 9.65 7.00 3.28 8.21, and a hovered row's title 18.96 15.79 17.07 13.13 16.72 13.55
  and time 4.53 6.36 5.37 6.70 5.33 7.07 (house order). Re-derived by hand with `contrast.ts`, a
  caller's danger badge on a hovered row reads 4.43 5.02 5.33 4.70 4.68 5.45 and the rule under the
  strip 1.26 1.32 1.28 1.33 1.26 1.43, as the page says.
- **Today's ring on the strip day's hover wash** (fix wave, by hand with `contrast.ts`, no
  entry): a strip day under the pointer takes `hover:bg-muted/50`, so an unchosen today's inset
  ring reads against that wash (a chosen today's ring is drawn on its fill since the palette
  decisions' deviation of 2026-12-25, and is no longer read against it): 2.91
  7.28 5.45 7.26 5.84 6.76 in house order, **under 3:1 in kingfisher light only**, against the
  card's 3.04 7.91 5.69 7.80 6.08 7.28. The day's name and `aria-current` carry today; it travels
  with the rung decisions (`docs/residuals.md`).
- **Fix wave.** The React strip forgets the day the arrows last focused on any week turn, so the
  chosen day is the stop again after a turn back, as in Vue. A crossing between the presentations
  says nothing on the status line in either package (Vue said the week once a phone turned
  compact after mount). React tracks focus on the toolbar too, so focus on the view switch goes
  to the chosen day on a crossing, and clears its blur check's timer on unmount. The compact
  suites pin a colour tone's and a pair's dot in the strip and in a row.
- **Touch size.** A strip day is 68px high (`4.25rem`), its number a 34px circle (`2.125rem`), a
  day row a 48px target (`3rem`) with 15px type (`0.9375rem`), in `tokens/src/control-size.css`'s
  calendar view block. A strip day is under 48 by its width only; the plan's widths, 47.9px at 375
  and 45.7 at 360, are a seventh of the compact box and were not measured in a browser.

## Stage 11: message list, as built (`stage-11-message-list.html`, 2026-12-18)

**Status: built in both packages on 2026-12-18**: `MessageList` and `MessageListHead`, with the
type `MessageListItem`, in the barrel of both packages; the words in core's
`labels/message-list.ts`; the date, key, range and selection helpers in core; the rows' density
and touch rules in `density.css` and `control-size.css`; two indicators in `contract.json` (the
unread dot and a checked box, 5.57 at worst, noix light, and the flag star, 4.81 at worst,
kingfisher and graphite light, both on the row wash), every other pairing an existing entry that
names the family as a site.

**The twelve decisions the page left open**, as the plan made them and the family ships them:

1. **The head is its own component.** `externalHead` on `MessageList` draws no head; the caller
   places `MessageListHead` with the same `messages`, `selected` model, `hasMore`, `total` and
   `loading`, and its slots, wherever it wants (the playground puts it in a `FrameListDetail`'s
   list head). Without it the list draws `MessageListHead` itself.
2. **The selection bar does not fold the caller's actions.** The `selection-actions` slot (React:
   the `selectionActions` prop, a node or a function) receives `{ selected, narrow }`, `narrow`
   being the list's own width under 400px by a `ResizeObserver`, `false` on the server, before the
   first measure and without the observer. The playground folds into an icon button and a
   `Dropdown` named "More actions", the caller's words.
3. **`label` is required** and is the listbox's `aria-label`.
4. **Dates**: `now`, `locale` and `timeZone`; today a time, this year a day and month, otherwise
   with the year, a future date by the same rule; `formatDate(date, { now, locale, timeZone })`
   replaces the text and `datetime` stays ISO. Without `now` the clock is read at setup and at
   mount and again whenever the rows' keys change, and never ticks. React reads it at the first
   render and, for new keys, while rendering (React's pattern for state that follows a prop),
   because the package promises no server render.
5. **Load-more counts** come from `pageSize`: "Load {count} more" with the busy and failed forms
   counted, never more than are left when `total` is known; the uncounted wordings without it.
   "Showing {shown} of {total}" needs `total` and `hasMore`, "All {total} shown." `total` alone,
   and with neither the end is not drawn.
6. **Count wordings are number-neutral**: "{count} selected", "{count} in the thread", "Load
   {count} more", "Attachments: {count}".
7. **Fields**: `attachments` (0 draws nothing), `threadCount` drawn above 1, `face` read only with
   `faces`, every row then drawing a decorative small `Avatar` named by the sender.
8. **Pointer**: Shift, Ctrl or Cmd and a press on the box never move the active row. The anchor is
   the last row checked by Space, the box or Ctrl or Cmd; else the active row; else the target.
9. **States**, in order: `loading` with no rows the skeleton, `error` the failed state whatever the
   rows, no rows the empty state, else the rows. `error` and `loadMoreError` take a string.
10. **Skeleton**: eight rows on the server and the first render, then the body's height over a
    skeleton row's, clamped to 1-20.
11. **Attributes** land on the root in every branch; the family's listeners are on the listbox
    inside it, so a consumer's runs after them (`ANCESTOR` in `handlerOrder.test.ts`).
12. **Escape** that clears a selection is cancelled; one with nothing to clear is not touched.
    The two packages differ here: Vue cancels the key and stops it on the listbox, so a listener on
    the list's root never hears it; React cancels it from the window's capture phase and does not
    stop it, so a consumer's `onKeyDown` on the list hears it, already cancelled, after the
    selection is cleared (the package's consumer-first order is kept). The guard is scoped to the
    listbox: Escape on the head's box or the bar's clear button clears nothing. Rows replaced so
    that the active key is gone emit nothing.

**What the shipped parts do differently from the page** (both packages):

- **The thread count is outlined with an inset shadow**
  (`shadow-[inset_0_0_0_1px_var(--border)]`), not a ring or a border, so it takes no layout and
  keeps its 16px line on the row; on the active row's `--muted` the edge is decoration and the
  number carries the count.
- **At `dense` a three-line list draws two lines**: the preview moves after the subject behind its
  dash, as `lines={2}` draws it (`density.css`). Under 400px of the list's own width it still
  wraps to its own two lines, so dense and narrow together draw the narrow form. The skeleton keeps
  its line count (`docs/residuals.md`).
- **The focus ring is a group variant on the active row**
  (`group-focus-visible/message-listbox:data-active:`), the fifteenth inset kind in `CLAUDE.md`,
  because the listbox holds the focus and names the row by `aria-activedescendant`.
- **Strings the page did not name**: the bar's wrapper is `display: contents`
  (`MESSAGE_LIST_SELECTION`), so its count and actions lay out in the head's own row; the head's
  box sits in a lead span of its own (`MESSAGE_LIST_HEAD_LEAD`) that the swap leaves in place, so
  it keeps its focus while the bar comes and goes; the tick is drawn always and made `invisible`
  while the box is empty, so a row keeps its height; the skeleton's bars, widths and box, the busy
  end's spinner row, the error ink and the status region are constants of their own.
- **Clear puts the focus on the listbox**, or, in a `MessageListHead` drawn apart, on its own box.
- **Escape is held until the key comes up** (Vue `takeListEscape`, React `useEscapeGuard`), so a
  held key that cleared the selection does not go on to close a dialog round the list; the next
  fresh press is the dialog's.
- **React**: the models are `active` and `selected` with `onActiveChange`, `onSelectedChange` and
  their defaults; the events `onOpen`, `onLoadMore` and `onRetry` (Try again drawn while
  `onRetry` is given); the slots `head`, `selectionActions`, `selectionNote` and `empty` are props.
  The Escape guard is a window listener in the capture phase, so it cancels the key before a
  consumer's `onKeyDown` on the list sees it.
- **The listbox draws its own inset ring** while it holds keyboard focus and no row is active
  (`MESSAGE_LIST_BOX_FOCUS`, `focus-visible:not-has-data-active:`), the row ring's ink; focusing
  the list makes no row active, so without it the first Tab onto a list with no active row showed
  nothing (the fix wave).
- **The first load draws no listbox.** The skeleton rows sit in a plain wrapper with no role, name
  or `aria-busy`, so a screen reader is not told of an empty listbox; the status line says
  "Loading messages", and the listbox appears with the rows.
- **A Shift range is taken over what is checked now.** The family remembers the selection it wrote
  while setting the anchor; when Escape, Ctrl or Cmd+A, the head box, the bar's clear button or the
  parent changed it since, the range's base is what is checked now, and an empty selection drops
  the anchor, so cleared or removed rows never come back.
- **`autoLoad` observes the end afresh** whenever the rows change or the prop is turned on, so an
  append asks again only when the end is seen again, and a new list (not an append, even of the
  same length) is asked for again.
- **React reads `<html lang>`** after `locale` and the provided language, for the dates and the
  counts, as the Vue family does, and brings the active row back into view on a key that clamps.
- **The playground declares no open state.** A hovered row is the one state the page draws that
  the contrast walk cannot reach: it drives a press, not a pointer resting on a row, and the row
  wash under the pointer is the same wash a checked row draws, which the walk reads.

## Stage 12: windowed data table rows, as built (no page, 2026-12-18)

`DataTable`'s `virtual` (ADR 0042), in both packages, built without a page: no new look was
approved, and none was drawn. What a windowed table shows is the table it was, with fewer rows in
the document.

- **The rows not drawn** are two `aria-hidden` spacer rows (`data-slot="data-table-spacer"`), no
  border, no padding, nothing to read.
- **The box** is the table's own container, bounded by `virtualHeight` and scrolling on both axes
  (`overflow-y-auto [overflow-anchor:none]`); a flush table keeps its top rule.
- **The sticky header is flush-only.** A flush windowed table's head cells stick to the top of the
  box (`sticky top-0 z-10`, layer 10 of ADR 0018) on `PINNED_CELL_WASH`, the opaque wash the
  pinned actions head already draws, and each draws the header's rule as an inset shadow
  (`shadow-[inset_0_-1px_0_var(--border)]`), because a collapsed row border stays with the table
  when the cells move. The contract names the head as a site of the five entries its label, its
  sort head's ink and ring, and the header box are read on, the sRGB 50% `--muted` wash standing in
  for the oklab mix.
- **The non-flush header does not stick**: it has no opaque fill to stick on.
- **The loading row** at the end (`loadingMore`) is `TableLoadingRow`, the first load's row, in any
  table with rows.
- **The playground** draws it in a "Many rows" section on both data table pages.

Awaiting a mockup, and not built: a non-flush sticky header, a count of the rows chosen in the
table's own chrome, a jump to the top, skeleton rows in place of the loading row, and the cards'
load-more line. All five were built on 2026-12-19 ("Stage 13: data table long lists, as built"),
and since then the non-flush header sticks too.

## Stage 12: dashboard grid, as built (`stage-12-dashboard-grid.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints but one
(the edit strip), and built in both packages on 2026-12-18**: a new family, `dashboard-grid`, with
`DashboardGrid` in both barrels, widgets placed by `{ id, x, y, w, h }` on a column grid with a
fixed row height; a pure layout module in core (`dashboardGrid.ts`: `normaliseLayout`,
`readingOrder`, `moveTo`, `resizeTo`, `pushedCount`, `firstFreePlace`, `cellAt`, `clampSize`,
`sizeLimits` and the keyboard arithmetic); collisions push down only, live from the current model,
so nothing is pushed twice; core's pointer engine for the drag, one engine per handle kind; a
second handle for resizing, its own tab stop; the one-column collapse by a container query on the
grid's own width (`collapseBelow`, `md` by default); and the content `inert` in edit mode. Three
indicators arrived in `contract.json`, all on the guides' 40% `--muted` wash over the page (CLAUDE.md,
invariant 3).

**What the shipped parts do differently from the page** (both packages):

- **The strip in place of the panel**, the approval's change. In edit mode a widget's cells hold a
  32px strip above its content, 4px apart (`grid-rows-[2rem_minmax(0,1fr)] gap-1`), so the content
  is 36px shorter than at rest, and it is clipped to what is left (`overflow-hidden`) rather than
  spilling over the next widget. The strip keeps the panel's look, `--popover` with the 10%
  `--foreground` ring and a small shadow, so the grip and the caller's ghost buttons read on the
  ground D9 measured; the strip adds no pairing. At the touch size it is 48px and its controls
  44 by 44 (`control-size.css`), which answers the page's open question for the strip.
- **The separator between the grip and the caller's controls is dropped.** The strip has the room
  the panel did not: the grip sits at its start and the `chrome` slot at its end (`ms-auto`).
- **Two slots beyond `item`**: `chrome`, the caller's controls at the strip's end, and `empty`,
  what an empty grid says inside its box. In React they are the props `chrome` and `empty`, which
  take render functions.
- **The size readout is `aria-hidden`.** The live region says the size at every step in the label
  contract's words, so the readout would be read twice.
- **The hint bar is the sortable list's, string for string**, with a `·` between its three groups
  (the arrows, Space, Esc), each `aria-hidden`; on a resize handle its words are "resize" and
  "done".
- **A click with `detail === 0` picks up and drops**, as Space does: a screen reader's own
  activation sends a click and no key, so the keyboard way stays reachable from a virtual cursor.
  A pointer's click on a handle does nothing.
- **Eight label keys the page's D8 does not name**: `dashboardGridResizeCancelled`,
  `dashboardGridAtMostTall`, `dashboardGridAtLeastWide`, `dashboardGridAtLeastTall` (the page shows
  one of the four limit lines), `dashboardGridSize` and `dashboardGridSizeLimit` (the readout, which
  the page writes as literal text), and `dashboardGridHintResize` and `dashboardGridHintDone` (the
  hint bar's resize words). The four sortable-list hint words are named from `labels/common.ts`.
- **`move` and `resize` follow `update:modelValue`** (React: `onMove` and `onResize` after
  `onValueChange`) whenever a drop changed anything, the moved widget's place or size included;
  `from` is its place or size at the pick-up, as drawn (the model made valid). A cancel, and a drop
  where nothing changed, write nothing.
- **"Pushed down: n" counts against the layout as drawn at rest**, the model made valid, so a
  model that overlapped before the carry does not count its own repair as a push.
- **The family's private custom properties carry a fallback** (`var(--dashboard-grid-columns,12)`,
  `56px`, `1`, `auto`): `portability.test.ts` reads a `var()` with no fallback as a role name and
  holds it to the contract.
- **The collapse classes come from a function**, `dashboardGridCollapse(below)`, with a literal
  string per breakpoint, so Tailwind compiles each from the source and `parity:check` reads it.
- **Gate figures where they differ from the page's**: none. The three entries read the page's D9
  figures: the guide against the page 1.03 1.08 1.03 1.08 1.04 1.08 (recorded), `--primary` against
  the guide wash 9.03 12.34 9.32 6.46 5.58 7.59 and `--ring` against it 9.03 12.34 9.32 6.46 3.16
  7.59, in house order, noix light the thinnest of both.

## Stage 12: rich editor merge fields, as built (`stage-12-rich-editor-merge-fields.html`, 2026-12-18)

**Status: built in both packages on 2026-12-18**: core's `mergeFields.ts` (the pattern, the
reading, the chip's DOM) and two label keys in `labels/common.ts` with four in
`labels/rich-editor.ts`; `RICH_MERGE_FIELD_RULES` in `prose/contentRules.ts`; `Prose` with
`mergeFields`; `RichEditor` with the `mergeFields` preset (the chip, the typed and pasted rules, the
Field menu, the `{{` trigger and `insertMergeField`); and `toolbarActions` taking a
`RichEditorMenuAction`. No new optional peer, no `exports` change, no new contract entry: sixteen
existing entries name the new sites. Both playgrounds' rich editor and prose pages show it.

**What the shipped parts do differently from the page:**

- **A second action type** (decision 1): the page adds `items` to `RichEditorAction` and makes
  `run` optional, which would break a consumer that reads `run`. `RichEditorAction` is unchanged; a
  new `RichEditorMenuAction` has `items` and no `run`, and `toolbarActions` takes either. They are
  told apart by `'items' in action`.
- **More core exports than the page's API** (decision 2): `isMergeFieldToken`, `MergeFieldWords`,
  `wrapMergeFields` and `createMergeFieldElement`, because both families and `Prose` need the same
  reading and the same chip DOM. `MERGE_FIELD_PATTERN` is exported without the `g` flag;
  `splitMergeFields` builds its own global copy.
- **The chip's accessible text is one hidden string** (decision 3): the visible label is
  `aria-hidden="true"` and the whole name ("Total, field"; unknown: "frame_size, unknown field") is
  an `sr-only` element after it, because a label key cannot be split round a visible label.
- **The trigger opens after any character** (decision 4): `allowedPrefixes: null`, so `(frame {{`
  opens the list. The first trigger case pins that the library takes `'{{'` as written.
- **The Field menu draws the fields without a group first**, under no heading (decision 5).
- **One combobox attribute plugin for both lists** (decision 12): the mention's own plugin is
  replaced by `brixListAria`, which takes the open list's attributes, else the first list's closed
  shape; opening one list dismisses the other.
- **A consumer's menu is a disabled button of the same look** (decision 13), with
  `aria-haspopup="menu"`, until its module arrives by `import()`. An `import()` that fails leaves
  the button disabled, is named once on the console and is not asked for again.
- **`insertMergeField` returns whether it inserted the chip**, and refuses (`false`) where its
  other refusals do and while the selection sits in code: a code block, or a code mark at the caret
  or among its stored marks (decision 9). The Field menu is disabled there and for an empty field
  list. The typed trigger and the typed and pasted rules refuse the same places.
- **A chip's arrow keys follow the reading direction**: under right to left, ArrowLeft steps
  forward over the chip, as each arrow moves to its own side of the screen.
- **`Prose` takes back only the chips it made**: they are held in a module-level `WeakSet`, and
  `data-prose-made` is a selector hook, so stored HTML that carries the attribute keeps its
  content.
- **The selected chip's ring is written in the editor**, as `MERGE_FIELD_SELECTED_CLASS` on the
  editable area, not in the content rule: `Prose` draws no selection.
- **The chip is written back as `{{token}}` through a serializer wrap**, not through the node's
  `renderHTML`: ProseMirror's `renderSpec` reads a string as a tag name and threw on `{`. The node
  wraps the schema's cached DOM serializer so that `getHTML()` and the clipboard write the token as
  text; `renderHTML` keeps a `span[data-type=merge-field][data-token]` as the fallback
  (`docs/residuals.md`).
- **A focus a menu row's `run` moves is given back to it**: the open menu pulls the focus back
  inside itself, so the action menu notes where `run` put it (on `focusin` while `run` runs) and
  focuses that element as it closes; otherwise the text takes it.
- **Figures**: every R7 figure the page prints is the gate's, worst for worst (12.18, 4.35, 5.79,
  5.32, 4.90, 1.09, 4.53, 14.11, 4.73, 11.22 and 2.90), read from `checkTheme` over the three
  themes on 2026-12-18. None differs.

## Stage 13: repeatable rows move buttons, as built (`stage-13-repeatable-rows-move.html`, 2026-12-18)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints, and built
in both packages on 2026-12-19**: `moveButtons` on `RepeatableRows`, a move-up and a move-down
button in every row, the sortable list's chevron pair, in a track of its own before the remove
button; the tracks follow the control size through custom properties (a), and the chevrons take
`RR_ICON`, 16px at both sizes (B). The pair's place, its names ("Move row 2 up: Chain"), the
sortable list's announcement ("Position 2 of 3.") and the focus rule (the same button, or its twin
at an end) are as the page draws them. "RepeatableRows and KeyValueRows" above records the parts.

**The finding is fixed** in its own commit, ahead of the pair: the grid template now names
`var(--brix-rows-handle, 1.5rem)` and `var(--brix-rows-remove, 2rem)` always, and
`[data-brix-control-size='touch'] [data-slot='repeatable-rows']` sets both to `3rem`, so the 48px
handle and remove buttons stand in 48px tracks. The move track is
`var(--brix-rows-move, 3.125rem)`, `6.125rem` under the touch size, and the pair's box takes
`min-height: 3rem` there. Read from the CSS and the suites, **not seen in a browser**
(`docs/residuals.md`).

**Contract**: no new entry and no figure changed; the sites of the three pairs the page names
(`--foreground` on `--muted`, on `--background` and on `--card`) name the move buttons, found by
their content.

**What the shipped parts do differently from the page:**

- **The tracks are one constant**, `RR_TRACK` (`handle`, `move`, `remove`) in each package's
  `repeatableRowsClasses.ts`, restated in both; it is used in the inline template, not in a class
  position, so `parity:check` does not compare it.
- **`KeyValueRows` refuses the prop** rather than leaving it out alone: the Vue component drops
  `moveButtons`, `move-buttons` and `movebuttons` from the attributes it hands on, and the React
  props omit `moveButtons` from the type, as they do `errors`, `rowKey` and `renderDetails`.

## Stage 13: chart column readout and area fill, as built (`stage-13-chart-column-and-area.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**, but `BarChart`'s readout, which is left out (below).
`StackedBarChart` takes `tooltip` (`'segment'`, the default, or `'column'`) and draws its readout in
the line chart's `READOUT` panel, whose strings now live in `chart/chartClasses.ts` with the
readout's heading, row, swatch, total and the bar charts' plot box. `LineSeries` takes `area`. The
contract has the five recorded wash indicators the page names (decision 10a), and nothing else.

**What the shipped parts do differently from the page:**

- **`BarChart`'s readout is left out, and needs a mockup.** The page names a one-row readout for
  `BarChart` and draws none; a look without an approved page is not built (the controller's ruling
  on O1). `BarChart` keeps chart.js's own tooltip box and its markup as shipped. Only the stacked
  chart's `segment` mode is drawn as a one-row readout, so the family shows two tooltip looks until
  `BarChart`'s is approved.
- **The stacked chart's canvas sits in a plot box** (`stacked-bar-chart-plot`, `BAR_PLOT`), which the
  readout is placed in, so its rest markup gains one `div`. With `tooltip="column"` and a `label`
  the box is the chart's one tab stop, `role="img"` with the name and the description; the canvas
  inside keeps the unnamed `role="img"` the chart wrapper writes, as the line chart's does. Without
  a `label` the column readout is read by pointer only, the canvas keeps its name, and a
  development warning says so once.
- **A missing or non-finite value reads "–"** in the readout, as in the description; chart.js's box
  wrote `0`, `NaN` or `∞`.
- **chart.js's recolour of the segment under the pointer is kept** (O2), so in `column` mode one
  segment is marked while the readout reads the column.
- **A tap shows the readout and a press outside the plot hides it**: a capture-phase `pointerdown`
  listener on the document, added while a tapped readout shows. `LineChart` takes no touch handling
  (O4).
- **The readout is placed upright only** (`barReadout.ts`): 22px beside the column's centre on the
  roomier side, 8px below the plot's top. The stacked chart is upright only, so nothing else needs it.
- **chart.js's filler is handed to the line chart in its `plugins`, never registered** (the
  controller's ruling on O3), so a chart.js chart of the application's own that sets `fill` does not
  fill because of brix; `LineChart.filler.test.*` builds one in each package and pins it. The
  line chart's plugins are four: the crosshair, the thresholds, the casing and the filler.
- **The draw order is "under the grid"**: the page lists the grid ahead of the washes while saying
  the washes lie under it. The washes are drawn at `beforeDraw`, then the grid, then the bands, the
  cased threshold lines and their plates and labels, then each series' casing and line, then the
  cased crosshair.
- **The casings**: a series 5px under its 2px line, round joins and caps, broken at its gaps and
  clipped to the plot grown by 2.5px; a threshold 4.5px under its 1.5px line, butt caps; the
  crosshair 4px under its 1px line. A label's plate reaches 3px past its text and 1px above it, in
  the ground, with the band over it where the label sits on its band. All of it is drawn only while
  a shown series has an area; a line chart with no area hands chart.js the same data and options as
  before, and its plugins draw the same calls (pinned).
- **One figure**: the page prints the light washes at 1.10–1.23; the gate reads `--series-1` at 1.24
  in kingfisher light, so its recorded range is 1.09–1.24. The overall 1.09–1.31 holds.

**Not verified**: none of this was seen on a screen by the work that built it, in any theme, mode or
density (`docs/residuals.md`).

## Stage 12: connected sortable lists, as built (`stage-12-sortable-connected.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**: `SortableGroup`, a new component of the
`sortable-list` family, and three additions to `SortableList` (`listId`, `emptyText`, and a nested
list under a row's line through the Vue `list` slot or the React `renderList` prop). Core adds
`groupPlaces`, `nearestGroupPlace` and `groupTarget` (`reorder.ts`) and nine labels;
`control-size.css` reaches the family. ADR 0043 records the shape.

**What shipped, as the page's decisions were adopted:**

- **Decision 1, a wrapping owner.** A list joins the nearest `SortableGroup` with a `listId`; one
  without a `listId`, or with no group round it, is the shipped list, unchanged. The group holds
  the one carry, the one pointer engine (`axis: 'both'`, so a bench beside another is reached), the
  polite and the assertive live region, the hint bar and the Escape guard. Its lists are read in
  document order every time (`compareDocumentPosition`), never in the order they joined. The keys
  are `Symbol.for('noix.brix.sortable-group')` and `Symbol.for('noix.brix.sortable-group.react')`
  (invariant 7).
- **Decision 2, two levels by composition.** A row that draws a nested list takes
  `SORTABLE_ROW_NESTS` (`flex-wrap gap-y-0.5 pb-1.5`, the plan's decision 14) and draws the list in
  `<div data-slot="sortable-list-nested" class="basis-full ps-7">`. Every query a list makes of its
  own rows, handles and move buttons is scoped to its own `ul` (`:scope >`), so an outer list never
  reads an inner list's rows. A section's pointer copy is its line only: no inline height.
- **Decision 3, the keys.** ArrowUp and ArrowDown move one place and cross into the neighbouring
  list at a list's end; ArrowLeft and ArrowRight go to the nearest place of the previous or next
  list in the reading direction (read from the group root); Home and End stay within the list.
  After a crossing the carried row is scrolled into view (the plan's decision 12).
- **Decision 4, `accepts`.** The keys pass a refusing list by. **A pointer over it targets the
  item's home place**, which is this build's reading of the page's "the nearest place that
  accepts": no line is drawn in the refusing list, and a release there lands home and asks
  nothing (the engine's `constrain` never returns `null`, so no `refused` cancel is reached).
- **Decision 5, `onMove`.** Every drop that changes a place, within one list too, and every press
  on a move button (with `from` equal to `to`) asks `onMove`; a grouped list calls no `onReorder`.
  A string refuses: the item goes back, the focus stays on its handle, the reason is said
  assertively and drawn under the list that refused for 6 seconds or until the next lift. A
  pending answer shows the item where it was dropped and starts no carry and no drag; a rejected
  one is said as a cancel.
- **Decision 7, the touch size**, in "Touch" below.

**The drop line over the copy, by paint order (the controller's ruling at approval).** The copy is
drawn before every element that can hold a drop line, so the line, in the same `z-10` layer and
later in tree order, paints over it. In a group the copy is the group root's first child, placed
against the root, which takes `relative` while a pointer drags (`SORTABLE_GROUP_DRAGGING`), so a
`Card`'s `overflow-hidden` round a list does not clip it. **The ruling reaches the ungrouped list
too**: its copy `li` moved from the `ul`'s last child to its first, with no change of geometry.
It holds while nothing between the line and the copy makes a stacking context
(`docs/residuals.md`).

**Strings:** the refusal line is `mt-1 px-1 text-[12.5px] text-destructive`, the board's string
plus `mt-1`, the 4px the page's line sits below its list (the plan's decision 13). The empty line is
an `li` in the board's dashed shape at a row's height, and the drag's empty slot the board's dashed
`--primary` slot at `min-h-10`. The target bar is `SORTABLE_LIST_TARGET`, drawn for every carry in a
group, by the keys and by a pointer, its own list included.

**Touch.** At `data-brix-control-size="touch"` a row and its copy are 56px with 18px type, the
handle 48 × 48, the empty line and the slot 56px, and a nested list's indent 52px. **The fixed lock
takes the handle's box too**, one selector beyond the page's four, so a fixed row's content lines
up with a free one's. The handle's and the lock's box is a `min-width` and `min-height`, not the
plan's `width` and `height`, because the hit-target suite holds every target to a floor. The rules
reach every `SortableList`, grouped or not.

**Where the code won over the page or the plan:**

- React's row prop is `renderItem`, as shipped, and the nested one `renderList`, not the sketch's
  `item=` and `list=`. Vue's slot is `list`.
- `SortableMove` and `SortableMoveAnswer` live in each package's `sortable-list/sortableItem.ts`,
  as the board's `BoardMove` lives in `board/types.ts`, not in core.
- The core helper is `groupTarget(lists, at, key, home, dir)`, not the sketch's signature.
- The board's strings are restated in `sortableListClasses.ts`; parity follows no constant across
  directories.
- **ArrowUp and ArrowDown clamp at a fixed entry end** (decision 4 read strictly): a list whose
  first row is fixed offers no place above it, so ArrowDown from the list above stays rather than
  skipping that list; ArrowLeft and ArrowRight are the way past it. The exit side clamps too: a
  list whose last row is fixed cannot be left by ArrowDown, nor one whose first row is fixed by
  ArrowUp, and ArrowLeft and ArrowRight are the way out.
- The group names itself with `role="group"` and `aria-label`, because none of the contract's
  sentences has a place for the group's label.
- The React context module is `sortableGroupContext.ts`, because `sortableGroup.ts` would resolve
  to `SortableGroup.tsx` on a case-insensitive filesystem (the shape "For React contributors"
  records). Its context has one member the Vue one keeps empty, `itemsChanged`: a React list says
  after each change of its items that the group should look for its carried item, where the Vue
  group watches the items itself. The React group asks once the commit is over (a microtask), and
  also when a list leaves the group, so that an item the caller moves from one list to another is
  in the second one by then and a list that unmounts with the carried item ends the carry; the Vue
  watch runs after the render (`flush: 'post'`) for the same reason. When the carried item's list
  has left, the focus goes to the group's first handle.
- **A nested list is reached by its outer row only when that row holds this one list** and lies
  inside the group's root; a row that holds two grouped lists, or one outside the group, would be
  one box for both, so each list is reached by its own `ul` there.
- The copy is placed from the root's padding box: the root's `clientLeft` and `clientTop` are
  taken off, so a bordered root does not shift it by its border.
- **A drop with no `@move` or `onMove` is said as a cancel.** Nothing moves the item, so it stays
  home, and the group says the cancelled line naming the home list rather than "dropped in". The
  fix wave's ruling asked for the line a refused move gets; that line carries the caller's reason,
  and with no handler there is none, so the cancelled line, which names where the item is, is
  said instead (`docs/residuals.md`).
- React keeps the group root's own `role="group"` and its `aria-label` from `label` over a
  caller's props; in Vue a fallthrough attribute wins, the package difference "For React
  contributors" records.

**Contract:** no new entry. The new parts are sites of the entries that hold them, found by ink and
ground: `--primary` against a card, a popover and the page (the target bar, the empty slot and the
copy's lifted edge, on each), `--muted-foreground` on the page, a card and a popover (the
empty line, the group's hint bar), `--destructive` on the page, a card and a popover (the refusal
line), and the recorded `--border` against a card and against the page (the empty line's dashed
edge, in a card and on the page). `pnpm
theme:check` reads them unchanged.

## Stage 12: drag and drop, as built (`stage-12-drag-and-drop.html`, 2026-12-19)

**Status: approved by the owner on 2026-12-18, with every recommendation the page prints (the
approval is recorded under "Stage 12: drag and drop across families" above), and built in both
packages on 2026-12-19**: core's payload and presence helpers (`dragItems.ts`, ADR 0040), the new
family `drop-area` (`DropArea`), and the drag and drop half of `DataTable` and `Breadcrumbs`. The
owner's rulings O1 to O3 hold: `FileUpload` is untouched (O1), the crumb's event is `crumb-drop`
(React `onCrumbDrop`) and a native `@drop` still reaches the `nav` unchanged (O2), and "Move to…",
"Upload files" and "Upload a folder" are documented words the caller's own controls say (O3).

What the shipped parts do differently from the page:

- **The item is `DraggedItem`**, not the page's `DragItem`: `{ id, kind, label }`, the same shape.
- **The counted wordings are number-neutral** (decision 1): "Files read: {count}", "Files not
  uploaded: {count}" and the drag chip's "Items: {count}", worded the same for every number, as the
  label contract has no plural forms.
- **`uploadFiles` and `uploadFolder` live in the drop area's label module**, not in `common.ts`;
  `moveTo` is in `common.ts` and named by the data table's module. No family draws any of the three
  (O3): the playgrounds' buttons and dialogs say them.
- **The hover refusal is for type tokens only.** With an `accept` of MIME types and no `.ext`, a
  drag whose every item is a typed file `accept` does not name is refused while it hovers; with an
  extension in `accept` nothing is refused before the drop. There is no "2 of 2" line. A file the
  hover refused is still sorted if a drop arrives.
- **The reading count is written at most every 200 ms** and kept out of the status region, which
  says "Reading folders…" once; the count starts at "Files read: 0".
- **The dropped shape carries `unwalked` and `unreadable`**, and a refusal has a fifth reason,
  `unreadable`, beside `type`, `size`, `count` and `folder`. Without `maxBytes` no size is checked.
- **`clearRefusals()`** takes the refusal lines away before the next drop; the summary line draws no
  glyph of its own. The refused panel's "no" glyph is a new `BanIcon` in both icon sets.
- **The refusals are one `role="alert"` region**, not one alert per line: the summary, then a line
  each for the first five refusals, then "And {count} more" (`dropAreaMoreRefused`, with no glyph),
  so a drop of thirty refused files is one announcement. An item the engine gave neither an entry
  nor a file is said as "A dropped item could not be read." (`dropAreaUnreadableItem`).
- **A drop while one is read is refused.** A drag of files over the area while it walks a folder
  keeps the reading panel, with a drop effect of `none`, and a second drop is prevented and taken
  by nobody; the panel's "Reading folders…" is the reason, and no word was added.
- **An area claims the drag of files over it** with its `target`, else its `label`, unless a
  target inside it claimed first, so an area nested in another wins and the outer one stands back
  and names it; over an unnamed inner area the outer one draws nothing.
- **The area's edge takes the region's radius** with `rounded-[inherit]`, so a region flush with
  the screen draws a square edge.
- **The area reads an inner claim in a document listener** for `dragenter`, `dragover` and `drop`,
  after every inner target has run (the plan named `dragover` and `drop`), and only for an event
  its own root heard, which each area keeps for itself.
- **The table's drag classes are a module of their own**, `data-table/dataTableDragClasses.ts`
  (`ROW_DROP_MARK`, `CELL_DROP_MARK`, `PINNED_CELL_DROP_MARK`, `ROW_DRAGGED`, `DRAG_PREVIEW`,
  `DRAG_PREVIEW_COUNT`); only the pinned cell's opaque drop wash, `PINNED_CELL_DROP_WASH`, is in
  `pinned.ts` beside the other pinned washes.
- **The dashes are drawn by each cell**, as a `before:` pseudo-element with a dashed border, since
  a table row draws no outline of its own; the pinned actions cell keeps `sticky` and draws the
  same dashes without `relative`.
- **The preview's text is written straight into the chip at `dragstart`**, before the payload,
  because the engine pictures the chip as it stands then; the chip sits outside the table (a `div`
  in a `tbody` is moved out by the HTML parser), and in a windowed table outside the spacer rows.
- **The default source is an id of the table's own** (`data-table-<id>`), from the id it already
  takes; `dragId` names another.
- **`draggable` is on the body rows only**, never on an expanded row's panel row, which carries the
  same `data-row-key`. The table finds its own rows through its own table's box, so neither a
  caller's `data-testid` on the table nor a caller's table in the toolbar slot breaks the drag.
- **A table or a trail stands back for a drag a target inside it took**, so the innermost target
  wins: when something inside it claimed or prevented the drag, by `dragenter`, `dragover` or
  `drop`, it marks no row or crumb, claims nothing, writes no drop effect and hands on no drop. A
  crumb in a table's toolbar takes its drop, and a drop area in a row's cell is marked alone. A
  consumer's own `dragover` on the table's or the trail's root runs first and counts as an answer
  too, so one that calls `preventDefault()` turns the marking off.
- **The pinned actions cell's drop wash names `data-drop-target` twice**, to outrank the hover,
  chosen and menu-open washes, which it ties with otherwise and which Tailwind emits later.
- **A drop is claimed on the `drop` event too**, with the row's or the crumb's label, so a drop area
  round the table or the trail hands nothing on for it.
- **A caller's own muted ink inside a slot is the caller's to switch**: every cell of a marked row
  takes `--foreground`, but a `text-muted-foreground` the caller wrote inside a cell keeps its ink
  (4.00 on the wash in kingfisher light) until the caller switches it while `data-drop-target` is
  on the row; the docblock says so.
- **Vue's server markup without the new props gains one empty comment**, the anchor of the drag
  chip's `v-if` at the end of the table's root. No pin holds the table's server markup byte for
  byte; the React markup is unchanged.
- **A crumb is found by its position** among the shown links, with no index attribute; the current
  page, a crumb without a link and a folded crumb are never asked, and a drag over the "…" button
  opens nothing.
- **The playgrounds' "Documents" section** draws the trail "Customers › Mara Linden › Job #1042"
  above the table, and the drop area's page wraps the same table, whose folder rows also take files
  from the desktop there.

Not built, as the plan says: reordering rows between rows, hover-open of a folder row or of the
folded crumbs, dragging out to the desktop, a drag preview slot, rows of the card layout as sources
or targets, and the `TreeNav` changes (`docs/residuals.md`).

## Stage 13: calendar day header and longer events, as built (`stage-13-calendar-day-header.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**: `CalendarView` takes a `day-header` slot (React
`dayHeader`, a function of `CalendarDayScope { day, view, kind }`), an event's `detail` and
`event-lines` (`eventLines`, 1 or 2). Core's `calendarMonth` takes `lines` and says how many lanes
each row takes, and `calendarEventName` reads the detail after the title. No label is added by this
half, and no contract entry: the header and the detail are new sites of existing entries.

**What the shipped parts do differently from the page** (both packages unless named):

- **Every row of a month carries `lanes`**, one or two, rather than only the rows that take two, so
  a reader of the layout never infers a one-lane row from a missing field.
- **Three constants beyond the page's**: `CALENDAR_HEAD_HEIGHT` (the `--brix-calendar-head` length,
  36px unset, which `runOnBox` and `hoursHeadHeight` now write as a `var()` with the same value
  unset), `CALENDAR_MORE_HEADING_ROW` (the "+n more" heading with its header) and a changed
  `atNormalLane`, which reads the head height through the variable.
- **`CalendarDayKind`** (`'cell' | 'column' | 'heading'`) is exported beside `CalendarDayScope`. A
  header "drew something" when its box holds a node with text or an element after the slot ran;
  only then is the day described by it. Vue draws the box through a private functional `DayHead`
  with vnode hooks to see the slot's result, which carries one `eslint-disable` for the hook names.
  The head variable is set on the root, so every head of the week is 52px while the slot is given
  (since stage 22, H, the tallest head measured, never under 52px).
- **A two-line row carries `data-lines`**, the "+n more" panel's rows included, and draws its lines
  with `row-gap: 0` at the touch size, the second at 13px; those rules are pinned in
  `tokens/tests/control-size-targets.test.ts`.
- **The accessible name prints the start only** (conflict 2): a same-day timed block's name keeps
  `calendarEventName`'s start, and the block still shows the range.
- **Suites and counts**: the facts and the spec's line total were recounted in the playground
  commit.

## Stage 13: calendar editing, as built (`stage-13-calendar-edit.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**: `CalendarView` gains the `'day'` and `'workweek'`
views, `views` and `workDays`; an event's `state` (`'tentative'` or `'cancelled'`) and `editable`;
and, opt-in, `editable` (move and resize by pointer and keyboard, `event-change` /
`onEventChange`, `CalendarEventChange`), `selectable` (mark a range, `range-select` /
`onRangeSelect`, `CalendarRangeSelect`) and `step`. Core gains `calendarShownDays`,
`calendarSnap`, `zonedInstant`, `calendarMoved` and `calendarResized`, and `createPointerDrag`'s
`press` takes an optional `origin` (ADR 0028). The family's labels are 35 keys of its own, 21 before
this stage and 14 added (four for the views and the day's arrows, two for the states, seven for the
carry and one for the mark), plus the sortable list's four hint words from the common set, in
English, German and Polish. Six indicators are added (invariant 3, 122 to 128).

**The rulings taken** (the plan's recommendations): the lift ring under focus is kept as planned
(conflict 5, decision 20); the ring on a tone wash under 3:1 in noix light stays in the owner's ring
bundle; widening `CalendarViewName` is additive and documented (the React README says it); no undo
and no pending look after a drop.

**What the shipped parts do differently from the page** (both packages unless named):

- **The coarse-pointer grip zone is not an `@media` rule** (conflict 1): the class strings carry a
  `pointer-coarse:` half and `control-size.css` restates it for the touch size, an inactive block
  showing no grip and the active block's a 24px zone reaching 12px below its foot.
- **The block opens its clip only while active or lifted** (conflict 7): `CALENDAR_BLOCK_OPEN`.
- **The tentative edge** (conflict 8): the merge order keeps the solid 3px start edge, pinned by a
  test, and a tentative bar's outline is Tailwind's inset ring rather than the page's arbitrary
  shadow, which named a private property in a raw `var()` that the portability suite refuses. A
  tentative month row's dot is hollow (`CALENDAR_DOT_TENTATIVE`), and `tentativeDotInk` was added
  for its ink; the "+n more" panel's rows take the states too.
- **A press on empty space starts at index -1** (conflict 6) through the engine's `origin`.
- **One press handler per block** reads whether the press landed on the grip; one engine per hours
  grid, its cursor `grabbing`; the page's `z-2` on the copy is dropped. `CALENDAR_COPY` and
  `CALENDAR_COPY_BLOCK` were added for the copy and its card ground. Only a block that lies whole
  on its day is editable.
- **The day and work-week arrows.** `calendarStep` takes the week start; the work week's arrows
  skip the days it does not show, and `text.title` takes the work days.
- **The keyboard carry.** A carried change is `kind: 'resize'` only when the end alone changed,
  else `'move'`. Shift with ArrowLeft or ArrowRight does nothing; an arrow with Alt, Ctrl or Meta is
  left to the browser. Steps snap to the step grid, and a resized end stops at 24:00. The hint bar's
  string is restated in the family (`CALENDAR_HINT`, with `CALENDAR_HINT_GROUP` added) rather than
  imported from the sortable list. A step never moves against its key: a move whose clamped start
  lies on the far side of the current start keeps the current start (an event resized past the
  last hour, or one that starts before the first), and the pointer's move follows the same rule. A
  Space keyup on an editable block is default-prevented, so the click a button makes on it cannot
  open the event in the middle of a carry.
- **Home and End** (fix wave): in the work week they go to its first and last shown day, never to
  another range's; the day view takes none of Home, End, Ctrl+Home and Ctrl+End and leaves them to
  the browser, so they never change the date. The run-on into the next or the previous range is
  the arrows' only.
- **The pointer works from the event's minutes**, not from its drawn box (which has a 14px floor
  and a 2px gap), so a short event moves and resizes from its real start and end; the pointer's
  travel is read against the hours as they lie at each move, so a scroll while dragging counts.
- **The mark's drag id** cannot meet an event's: the engine knows an event as `event:<id>`, and
  the mark by an id no such string takes.
- **The mark.** `CALENDAR_MARK` adds the block's padding, type and `pointer-events-none` to the
  page's look, and `CALENDAR_MARK_TIME` is added for its bold range. A press that travels marks in
  the column it started in, upward too, keeping the pressed step; a release outside every column
  reports the range drawn; a press on an event marks nothing.
- **Suites**: the cases live in `CalendarView.pointer.test.*`, `CalendarView.carry.test.*` and
  `CalendarView.mark.test.*` (the plan named one edit suite), with `calendarCascade.test.*` and
  the private parts' own suites. The core catalogue suite names the carried event's step words
  among the keys that read alike in two languages.
- **Contract** (conflict 3): the mark's entries over a card are added with the lift ring's; the
  neutral block's ring and the mark's text name existing entries.

## Stage 13: data table long lists, as built (`stage-13-data-table-long-lists.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19, all but L6.** `DataTable` gains `stickySurface`
(`'page'` by default, or `'card'`), `selectionCount`, `backToTop` and `reserveRows`, all opt-in
except the sticky head, which every non-flush windowed table now draws. Core gains three labels,
`tableSelectedCount` ("Selected: {count} of {total}", one wording for every number, ADR 0035),
`tableClearSelection` and `tableBackToTop`, in English, German and Polish, and `placeholderSpan`.
The icon sets gain `ArrowUpIcon`. The class strings are in `data-table/virtualClasses.ts` and, for
the cards' line, `cardClasses.ts`, restated in React. No contract entry was added; the sites the
page names were added to the entries they are read on (the head labels and the cards' line on the
page and a card, the pill's words on `--foreground`, the count line, the cards' spinner, and the
placeholder bars against the page and a card).

**What the shipped parts do differently from the page** (both packages):

- **The lift is a cell variant.** The page writes `data-[stuck]:` on the head; the row does not
  stick, its cells do, so each cell takes `[[data-stuck]_&]:` and one shadow value that stacks the
  1px rule, a 4px cover of the box's ring room in the surface's colour (the head sticks at
  `top-1`) and, while the header row carries `data-stuck`, the lift. `stickyCascade.test` compiles
  the strings and holds the lift's rule above the resting one.
- **A flush windowed table is unchanged**: its head keeps the shipped wash and rule, no lift and no
  `data-stuck`.
- **Clear selection is named by `data-testid="data-table-clear-selection"`**, not a `data-slot`:
  it is a `Button`, which writes its own. It moves focus before it asks for the empty selection,
  to the header box, or where that box is disabled to the first sort head (the cards' sort
  control), else to the table's box, which takes `tabindex="-1"` for it. Back to top falls back to the
  same order when no row is a stop.
- **The count and Clear selection are one group** (`data-slot="data-table-selection"`,
  `inline-flex items-center gap-2`) that leads the toolbar, then a spacer (`flex-1`) when there is
  no `toolbar` slot, then the column menu, as the page draws it. In the cards the group leads the
  same toolbar before the sort control, where the page's phone draws it on a second line under the
  sort and the columns; the toolbar wraps, so a narrow one breaks after the group instead.
- **The count is `selectedKeys.length`**, so a chosen key whose row is not loaded is counted, and
  the count can then be larger than the total: a caller that chooses all 20,000 keys with 1,000
  rows loaded prints "Selected: 20,000 of 1,000". The owner approved `rows.length` as the total;
  whether the total should be the larger of the two is the owner's (`docs/residuals.md`, "Data
  table long lists").
- **The pill is drawn after the drag preview**, as the root's last child but for the status line.
  The preview is `fixed` and the status line `sr-only`, so the root's foot is still the box's.
- **Vue's server markup without the opt-ins is the markup from before them.** The cards
  toolbar and the root's foot go through two functional parts (`CardsToolbar`, `RootFoot`) that
  return exactly the nodes the template drew before when `selectionCount`, `backToTop` and the
  status line are absent: no extra anchor and no comment. `DataTable.server.test.ts` pins a cards
  table's toolbar and foot as that markup, and the toolbar branch without `cardsBelow` was already
  unchanged. A windowed table's head classes differ by design (the sticky head). The React
  package draws nothing extra either, but the toolbar's children moved, so the `useId` values
  React derives from tree position (the column menu trigger's `id`, and the ids after it) differ
  from before. Its touch rule is a
  `min-height` of 3rem, which the hit-target suite asks for and which outranks its `h-7`.
- **A placeholder row's height is fixed** (`style="height: …px"`, as a gap row's is), at the height
  the window counts every index at: the measured height of the first loaded row drawn, or the
  32px estimate before anything is measured. The page's "exactly as tall as a loaded row" held only
  for a row of text, because a loaded row that holds a box or a kebab is taller than the one text
  line a placeholder holds. The touch size needs no figure of its own: it makes the loaded rows
  taller, the window measures that, and the placeholders take the same figure. Seen in jsdom
  only, not in a browser.
- **Placeholder widths repeat** after the fourth column (62%, 70%, 55%, 70%). The loading row
  gives way to the status line only while placeholder rows are reserved (`rowCount` above
  `rows.length`). With `reserveRows` and no `rowCount`, or one no larger than the rows given, the
  ordinary loading row is drawn and counted, because nothing else on screen would show the page on
  its way.
- **The status line** is drawn for a table given `selectionCount`, or `reserveRows` with
  `virtual`, and is empty at rest. It says the loading words while placeholders stand for a page
  and is empty again when the page lands. It says the count when the count, its label or the
  language changes, never because a landed page moved the total; a count that rests while the
  loading words hold the line is said when they leave.

**Not built: the windowed card list (L6).** It is the windowed table's machinery a second time
against the page's scroll (each card measured by key, the stop and an open menu kept drawn, keys
moving to cards not drawn, `aria-setsize` and `aria-posinset`), in both packages, and did not fit
the slice; `virtualCardWindow` was not added either. `virtual` stays ignored while the cards are
drawn, and so does `backToTop`: the cards' pill (`sticky bottom-3` against the page, page L3) is
built on L6 and is not drawn. Both are in `docs/residuals.md` ("Data table long lists").

## Stage 13: message reader, as built (`stage-13-message-reader.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**: a new family, `message-reader`, in the barrel of
both packages, exporting `MessageHeader` and `MessageBody` and the types `MessageAction`,
`MessageAddress` and `MessageScheme`, with no wrapper. Core gains the mail pass
(`prepareMessageMail`, `resolveMessageScheme`), the frame document (`messageFrameDocument`,
`messageFramePolicy`, `messageBaseStyle`), the light rule and role reading (`readThemeLightRule`,
`messageFrameEnvironment`, `readMessageRoles`, `messageFrameLook`, `MESSAGE_PAPER_ROLES`), the
link routing and the height guard (`messageLinkRoute`, `handleMessageLinkPress`,
`attachMessageFrame`, `measureMessageFrame`, `nextFrameHeight`, `messageFrameNavigated`,
`messageFrameTampered`), the header's folds, date and action split (`foldRecipients`,
`isSelfAddress`, `formatMessageHeaderDate`, `splitMessageActions`), and the family's labels, 17
keys of its own and the common `moreActions`, in English, German and Polish. No
contract entry is added; the family is named as a site on the entries it reuses (invariant 3), and
`control-size.css` gives the recipient toggle a 48px hit height.

**The open items the page left to the plan, settled in code:**

- **A theme's light values while the page is dark.** The body reads the theme's light rule
  (`[data-brix-theme='<theme>']`, exactly) from the CSSOM, grouping rules included and a
  cross-origin sheet skipped, puts its custom properties inline on a hidden probe inside its root,
  reads each role through `color: var(--role)` and removes the probe. With no light rule found the
  paper takes fixed light values (`MESSAGE_PAPER_ROLES`: a white ground, `#1a1a1a` ink 17.40, a
  `#0b57d0` link and ring 6.39, `#595959` muted text 7.00, all against the white), never the page's
  dark roles. Accent sets are not read.
- **Re-theming** writes the base style again in place, from a `MutationObserver` on `<html>` and on
  the closest theme element, and into the document a later rewrite writes; the bound `srcdoc` is
  left alone, because setting it loads the frame again.
- **Remote** is everything but `data:`, `blob:` and a mapped `cid:`, a relative address included.
  Shown, a remote address loads only when it is absolute `https:` (a protocol-relative one resolved
  to `https:`) and its origin as written is not the page's (a trailing dot on a host is read as the
  same host); every other one is taken out and boxed as when blocked, and counted. That rule judges
  the address, not where it leads, and is **no boundary**: a redirect back to the page's origin, a
  same-site host of another name and an alias of the page's host still reach the page's server
  (`docs/residuals.md`). A `srcset` is read as HTML reads it, so a `data:` address and an address
  with commas in it stay whole.
- **CSS fails closed.** Every `@import` (with a space after the keyword or none) and every
  `image-set(…)` is removed and counted as one in both modes (the policy refuses them anyway); a
  `url(` ends at the end of the text as it does in CSS, quoted or not; a `url(#…)`, which names a
  part of the mail, stays in `fill`, `stroke`, `filter`, `mask`, `clip-path` and `marker…` only,
  and becomes `none`, counted, in any other property, because Chromium resolves it there against
  the frame's base address and requests the reader's own page (`docs/residuals.md`). A style attribute or a `<style>` that still names anything that may
  fetch afterwards, or whose escapes, undone, name more of these than it shows, is dropped whole and
  counted.
- **SVG references are judged.** An `image` and a `feImage` are judged as pictures (a `feImage` may
  also name a part of the mail); a `use` and an `mpath` stay only while they name a part of the
  mail; an animation that sets `href` or `xlink:href`, or holds a `url(…)` other than `url(#…)`,
  is removed, so nothing re-points a reference after the pass; any other element loses a reference
  that is not `#…`, except a link; and every attribute keeps `url(#…)` where it is a paint or a
  reference, as the CSS does, and loses every other `url(…)`.

**A reading of B5 for the owner to confirm: the loop guard.** B5 says the frame stops following its
content after growths "by the same step". The coordinator's ruling goes further, and the shipped
guard follows it: three growths in a row of any size stop it, so `min-height: 110vh` and
`calc(100vh + 10%)`, which grow by a larger step each time, are stopped too. Only growths measured
as the echo of the frame's own resize count, which is what keeps a mail whose pictures load one
after another from being stopped: a measurement within 250ms of the last growth the page reported
is an echo, a later one is not. That window is a judgement, not a measurement: pictures that load
from a cache in quick succession may be taken for echoes, and the frame then scrolls on its own
rather than growing. The count starts again on a new document and on a new width, which also lets a
stopped frame follow its content again.

Two more parts of that reading, for the owner too. **The width is the frame element's**, read on
the page's side, and the base style gives the root `scrollbar-gutter: stable`: a stopped frame lets
in a classic scrollbar, which narrowed the root, read as a new width and started the guard again,
so a window-sized mail grew without end (stop, two growths, stop). **A ceiling stops the frame
whatever the timing**: `MESSAGE_FRAME_MAX_HEIGHT`, 20,000px, after which the frame scrolls on its
own as a stopped guard does. It is the backstop against a mail whose echoes dodge the 250ms
window (a delayed transition, a stepped animation slower than the window), which the count alone
never stops. The frame is measured by the tallest of the root's box, the body's box and the body's
content, so a template that ties both to the window (`html, body { height: 100% }`) is no longer
drawn at height 0; the root's own `scrollHeight` is left out, because it is never less than the
window and the frame could then never shrink.

Two readings from the reader's Chromium check (2026-12-19), for the owner. **The count stops a
`110vh` mail late, and the ceiling is what bounds it**: such a mail stopped on its own at 783 and at
898px, after about fifteen growths (some 800px) rather than three, because most of its growths
arrive outside the echo window; a mail that keeps dodging the window is stopped only by the
ceiling. **A protocol-relative picture is judged as `https:`**: the pass writes `//host/x.png` as
`https://host/x.png` before the same-origin check, so on a page served over plain http the check
sees another scheme and keeps the address even when the host is the page's. On an https deployment
the schemes match and such an address is dropped as the page's own, so this costs nothing there.

**What the shipped parts do differently from the page** (both packages unless named):

- **`MessageBody` takes `subject`** beside `title`, for the default frame name "Message: {subject}";
  B9 lists `title` only.
- **The date always carries the weekday.** B2's fourth case drops it; not built, accepted by the
  coordinator, because B2's own text says the date is written in full and the mockup is the
  inconsistent part. For the owner to note.
- **The banner's slot is a wrapper.** `Callout` writes its own `data-slot`, so
  `data-slot="message-body-banner"` is a `div` around it; the look is unchanged.
- **No banner while `loading`.** A body still being fetched draws the skeleton alone.
- **A navigation of the frame is known by the base style.** The plan read the frame's address; the
  shipped check (`messageFrameNavigated`) asks whether the frame's head still holds the base style
  the page wrote, which reads the same in every engine and in the suites. Every navigation is
  undone by writing the document again; a rewrite that is itself navigated away gets the empty
  document. After every load the document is also checked for anything the pass removed
  (`messageFrameTampered`), and replaced by the empty document, with a status, when one is found.
- **The pass removes more than the page named**: every `<template>` (a declarative shadow root
  would otherwise attach in the frame, out of reach of the pass and the link catcher), every nested
  document (`<iframe>`, `<frame>`, `<frameset>`, `<object>`, `<embed>`, `<applet>`, `<portal>`,
  counted nowhere; the policy adds `frame-src`, `child-src` and `object-src 'none'`), and scripts
  and event attributes, which the frame refuses anyway, so the loaded document can be checked for
  them. A blocked SVG `image` is removed rather than boxed, because an HTML box inside `<svg>`
  breaks out of it on the frame's parse.
- **Links**: the catcher takes any `a` or `area` on the press's composed path, in any namespace,
  and reads an SVG link's animated address first. `link` (`onLink`) carries the parsed address and
  fires only for an address the page would open or report; a dropped one is kept from the frame
  without an event.
- **A "More" row unavailable with a reason** stays focusable, is described by its reason, draws
  its glyph and words at half strength and chooses nothing. It carries `data-disabled-reason`, not
  `aria-disabled`: the menu part writes that attribute itself, from `disabled`, in both packages.
- **The frame's document is written on mount** in React as in Vue, though the React package
  promises no server render: the base style needs the resolved roles.
- **React only:** "More" opens on the pointer going down (and Enter, Space, ArrowDown), as every
  composed React menu does (ADR 0023), where the Vue one opens on the click.
- **B6, rendered once.** The actions are drawn once, after the recipients, in both widths; the
  header's root is a wrapping row and `order` puts them beside the subject while the header is wide
  and under the recipients while it is narrow. Crossing 480px therefore remounts nothing: a focused
  action keeps its focus and an open "More" stays open. The cost, for the owner: on a wide header
  the actions are read, and reached by Tab, after the recipients' toggle though they are drawn
  beside the subject, and an action that folds into "More" as the header narrows cannot keep its
  focus.

**Not verified in a browser** (`docs/residuals.md`, "Message reader: what no browser has seen").

**Amendments of 2026-12-26** (both packages):

- **A "More" row's glyph sits beside its label** (#252): the glyph and the label are one group at
  the row's start, the glyph at 14px (`size-3.5 shrink-0 opacity-80`), as the row actions' menu
  draws them, so a reason still goes to the row's end. The menu row's own layout puts its children
  at its two ends, for a label and a hint, which pushed the label away from its glyph.
- **An action may carry `children`** (#250), one level deep. A child's choice reports the child's
  key and the parent reports nothing, so keys are unique across the header, children included. An
  empty `children` draws the action disabled, and a parent with a `disabledReason` opens nothing
  and is drawn as any reasoned action.
  - **In "More" on a wide header** it is the menu family's sub-menu row and sub-panel, with the
    family's chevron, and follows the reading direction read from the page as "More" opens, as the
    row actions' submenu does. Enter, Space and the arrow into it open the sub-panel.
  - **As a visible button, owner decision of 2026-12-26: it opens a menu of its children on that
    button and draws a trailing caret**, the shipped `ChevronDownIcon` at `size-3.5 shrink-0`
    (`MESSAGE_HEADER_CARET`), `aria-hidden`, in the button's own ink and at the gap the button
    keeps between its glyph and its label, with no other styling. Only a parent that opens draws
    it: a disabled parent and one with a `disabledReason` open nothing and draw no caret. Enter,
    Space and ArrowDown open it, `aria-expanded` says whether it is open, and a choice or Escape
    gives the focus back to the button. In React it opens on the pointer going down, as every composed React menu does. Its
    menu takes no reading direction, because it has no level to enter; a nested level would have
    to take it, as "More" does.
  - **On a narrow header, owner decision of 2026-12-26: the sub-panel replaces the panel in place,
    with a back row.** It is keyed on the header's own narrow state (under 480px of its width), not
    on the touch control size: the trouble is the width two side-by-side panels need (256px and
    256px at 375px), which the header already measures, and a touch kiosk with a wide header has
    the room. The parent's row is an ordinary menu row with the family's chevron at its end,
    pointing the way in (`ChevronLeftIcon` right to left, as the back row's glyph turns); Enter,
    Space, a press or the arrow into it in the reading direction show its children in place of the
    panel's rows, under a back row, and move the focus to the first child. The back row is an
    ordinary menu row with `ChevronLeftIcon` at its start (`ChevronRightIcon` right to left), at the
    "More" row's glyph size, showing the parent's label, and named "Back to {label}"
    (`messageReaderBack`, a new key in the label contract and the six catalogues); it, or the arrow
    out, shows the rows again and moves the focus to the parent's row. Escape closes "More" from
    either view, and "More" always opens on its rows.
  - **Crossing 480px with a menu open, decided by the lane, for the owner:** the focus is never
    left on the page. A visible parent whose menu is open and that folds into "More" loses its
    menu, as the engine unmounts it, and the focus goes to "More"; a "More" row that is redrawn (a
    parent's row between the in-place row and the sub-menu row) hands the focus to its new row, and
    the in-place view, on widening, to its parent's row, else to the panel's first row; a wide
    sub-panel that holds the focus as the header narrows hands it to its parent's row too. The
    React engine hands a lost focus to the panel's first row on the way, which counts as lost. The
    open menu itself is not carried over.
  - **Not verified in a browser**: the in-place view, the caret and the focus hand-over were
    settled in jsdom only.
- **One action may carry emphasis** (#251), `primary: true`: it is the default (primary) button at
  size `sm`, and the others stay outline, or ghost when icon-only. The first worded action that
  sets it wins, and it is not read on an icon-only action, which stays ghost. Below 480px the first
  action stays a button and keeps its emphasis; **decided: an emphasised action that lands in
  "More" is an ordinary row**, with no look of its own, and nothing is reordered to keep it
  visible. No contract entry is added: the button's words are `--primary-foreground` on
  `--primary` and its shape `--primary` against the page and a card, entries that now name the
  header as a site.
- **`narrowVisibleActions`** (#253), default 1, is the count of buttons before "More" while the
  header is narrower than 480px, in place of the fixed 1; icon-only actions count as one each, as
  in the wide row, and a value that is not a finite number is 1, not the wide default. The row
  still wraps when the count does not fit the width. The threshold stays 480px; the issue's other
  option, a `narrowBelow` prop, is not built.

## Stage 13: availability grid, as built (`stage-13-availability-grid.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**, from the approved page with every recommendation
(A) the page prints: a new family, `availability-grid`, in the barrel of both packages, exporting
`AvailabilityGrid` and the types `AvailabilityRow`, `AvailabilityBlock`, `AvailabilityDraft`,
`AvailabilitySuggestion`, `AvailabilityRowScope` and `AvailabilityTone`. It imports nothing from
`date-picker/` or `calendar-view/`: the calendar's toolbar, now line and hour strings are restated in
`availabilityGridClasses.ts`, and its time maths come from core (`availabilityAxis`,
`availabilityPieces`, `availabilityRange`, `availabilityInstant`, `availabilityKeyMove`,
`availabilityDrag`, `availabilityPlace`, `availabilitySnap`, `availabilitySummary`,
`availabilityRowEntries`, `availabilityShift`, `availabilityZoneName`), with the family's labels in
English, German and Polish. The contract gains the three pairs and two indicators A7 named
(invariant 3); `control-size.css` gives the touch size a 28px thumb, a taller head and 28px bars.

**The page's open item, settled in code.** The drag is the shared pointer engine every other drag
family uses (`usePointerDrag`, Vue and React), the calendar's editing included; nothing is shared
with the calendar beyond it. The engine is bound to the scroller, with one container, the head's
timeline, so it measures every grip against the same 0 to `total` minutes.

**Deviations from the page:**

- **The summary's counts are joined by commas**, "2 free, 1 busy, 1 tentative, 1 not shown", where
  the page separates them with "·". The same sentence is what the status line speaks once the range
  rests, and a middle dot reads as nothing or as "dot". The "·" stays between the range and the
  counts, where nothing speaks it.
- **Slots the page does not name**: `availability-grid-axis` (the head's timeline),
  `-band`, `-suggested` (the head's wash with its words), `-bar` (a phone's row),
  `-start-edge` and `-end-edge` (the edges' grips across the rows), `-scroller`, `-table`, `-title`
  and `-status`, so a suite and a caller can reach each part.
- **The scroller pays the focus ring's room with padding alone** (CLAUDE.md, "Focus"): `py-1`, and
  18px of timeline at each end, a touch thumb's radius and its ring.
- **A block's title is drawn only when the block is 64px wide or more**; a narrower block keeps its
  words in the tooltip and in the row's cell.
- **The range band in the head draws its times only where they clear the two handles** (added
  2026-12-20): on a short range the times stood under the handles. The band's line wraps after a
  zero-width first item (`before:h-full before:w-0`, `flex-wrap`), and the times carry half a thumb
  of padding at either end (`AVAILABILITY_BAND_TEXT`), so times wider than the band less a thumb go
  to a second line the band's 20px clips. Such a band draws its wash alone; the toolbar line and
  the handles' values still say the range. It needs no measurement, follows the control size's
  thumb and every time format, and adds no look: the band, its wash and its times are the page's.
  Seen in compiled CSS (the cascade suites), not in a browser.
- **"Use this time" moves the focus to the time handle**, so a keyboard user lands on the range it
  just moved.
- **The head is the page's 44px, and 56px with several days**, where each day's name (11.5px, weight 700) has a line of its own at the top and the hours stand under it at 18px, as the page's two-line
  heads do. An hour label's line is 12px (`leading-3`), not 16. The band is 20px at 11px bold, 4px
  off the head's foot, and a handle is centred on it, so a 16px handle stands 22 to 38px from the
  top and its focus ring 18 to 42px, clear of hour labels that end at 16px (30px under several
  days' names, against a ring from 30px). At the touch size the band stands 8px off the foot (the page's figure) and the head is 56px, 68px with
  several days, so a 28px handle and its ring stay inside the head and clear of the labels; the
  first build's 52px head let the ring spill about 5px below it.
- **The handles' group lets the pointer through** (`pointer-events-none`, the handles
  `pointer-events-auto`), so a press on the band between the handles drags the band.
- **A block is the page's**: inset 8px top and bottom, 5px radius, 11.5px at 15px, weight 600, a 5px
  gap; the first build drew 9px, 4px, 11px and 4px, fixed in the fix wave.
- **The order of a row's controls is the DOM's, which puts an error row's "Try again" (in the
  table) before the handles' group (laid over the head after the table)**. The page's A6 says
  both "the group first" and "after the table"; the order that ships is the second, kept because
  the group is drawn over the head row it sits on and moving it ahead of the table would part it
  from the table it describes.
- **On a phone the four range buttons have no card round them**, and the axis prints every second
  hour from the first without the page's last-hour label at the end; the band on that axis is the
  page's 16px at 10.5px, at the axis's foot.
- **The draft is a model in both packages**: `v-model:draft` in Vue (`defineModel`), `draft`,
  `onDraftChange` and `defaultDraft` in React. A Vue grid given a draft and no `update:draft`
  listener holds the draft itself and moves it, as React's `defaultDraft` does, while a React grid
  given `draft` and no `onDraftChange` does not move it (`docs/residuals.md`); a grid with no draft
  draws none and stays read-only in both.
- **A date, hours or a snap the grid cannot read is said once in development** (`console.warn`, the
  calendar view's pattern), and the grid draws today, 07:00 to 19:00 or a 15-minute snap.
- **On a day the clocks change on, every place counts real minutes**: a position is written back as
  the instant that many real minutes after the day's first shown hour, and an hour's label stands
  where its wall hour starts (none for the hour the clocks skip). A range is placed as the blocks
  are, each end through its own day, and with several days shown from 0 to 24 the keys, the drag
  and a press move it in real minutes, so it keeps its real length across the change. The page drew
  no such day.

**Not built**: a draft off the shown hours draws neither edges nor handles (the summary still
counts it), so the reader moves it back with the day buttons or "Use this time"; a consumer's
`{ wash, ink }` or colour tone on a block is drawn and not measured. Both are in
`docs/residuals.md`.

## Availability grid: create on a press, closures, overlaps and day columns, as built (no page, 2026-12-22)

**Status: approved by the owner on 2026-12-22 as four written decisions, with no mockup page, and
built in both packages the same day.** Each addition draws only looks the grid already had (the
tentative hatch, the neutral fill, the range's gap-and-edge shape, the danger ink), which is why no
page was asked for; the decisions below are the record a reviewer checks the component against.

**1. Create on a press.** With `onSlotPress` (a function prop in both packages, written
`@slot-press` in Vue, as the board's `onMove` is, so the grid follows a listener that comes or goes;
`.once` is not read), a press on a row's empty time, a click and not a drag, says
`{ rowId, start, day }`: the row, the instant at or before the press on the `snap` grid, and its
day. It moves no range, and it works on a read-only grid; without a listener a press places the
range as before. Decided in code, as the brief asked:

- **The press is hit-tested where it lands, and the snap never goes back into a block.** A press at
  09:25 after a block that ends at 09:20 is empty time, and on a 15-minute grid its point, 09:15,
  is inside the block, so it says 09:20, the block's end, rather than 09:15 (core's
  `availabilitySlot`).

- **A press on a block of any kind, or on a closure, says nothing**, and neither does a press on a
  row that does not show its calendar or on a disabled grid. A press outside working hours does:
  the time is empty, and the caller decides what may be booked there. Core's `availabilitySlot`
  holds the rule, so the two packages cannot part on it.
- **The phone's bars take the press too**, with the same payload.
- **The hours have no tab stop per slot**, so there is no Enter on a slot there: a keyboard creates
  through the caller's own control, which `docs/residuals.md` records. The day columns have one
  (below).
- **The listener is the grid's own, on internal elements** (the rows' timelines and bars), so no
  consumer listener reaches it; `handlerOrder.test.ts` keeps the family in `NO_OWN_HANDLER` and its
  reason now names the press and the day cells.

**2. Closures** (`row.closures: { start, end, label? }[]`). A hatched band in the row's background,
the row's full height, under the blocks and the range: the tentative block's hatch restated
(`AVAILABILITY_CLOSURE`, 35% `--muted-foreground` stripes) with no edge. **It carries no words at
any width**, so no text is drawn on it and no pair is asked: the label is in the band's tooltip and
the row's cell ("Closed 07:00 to 11:00, Floor cleaning"). A press on it creates nothing, and a
range over it is an overlap (below). Its stripes are the
recorded hatch indicator (1.57-2.06 against the card), whose site now names the closure; unlike a
tentative block, nothing at full strength edges the band, so it is carried by its words alone.

**3. Overlaps.** Where the range overlaps a busy or out-of-office block, both the block and the
range's band in the head take a 2px `--destructive` ring, and the summary and the polite line name
the first: "Overlaps {title} ({name})", or "Overlaps {title} ({name}) and more: {count}". A
tentative block is no overlap; the summary already counts it as tentative. **The ring is the gap
form** (`AVAILABILITY_CONFLICT`: `0 0 0 1px var(--card), 0 0 0 3px var(--destructive)`), as the
brief preferred wherever a plain ring fails, and a plain ring fails everywhere: against the fills it
would ring, on the gate's indicator path in house order, it reads 1.04 1.11 1.17 1.23 1.03 1.11 on
the neutral fill, 1.90 1.94 1.47 1.11 1.02 1.09 on the info fill (its primary, unbound), 1.12 1.49
1.20 1.49 1.04 1.30 on success, 1.02 1.54 1.31 1.54 1.13 1.34 on warning and 1.00 on danger. Across
its 1px gap it is read against the card, 4.90 6.24 6.57 5.83 5.69 6.86, and outside working hours
against `--muted`, 4.50 5.26 6.02 5.04 5.22 5.91, the existing enforced entries whose sites now name
it. The summary's words are `--destructive` on the page, also an entry. Labels: `availabilityGridConflict`
and `availabilityGridConflictMore`, in the six catalogues.

**A range over a closure is not free** (the fix wave's ruling). The row counts as busy in the
summary, the words name the closure ("Overlaps Closed: Floor cleaning (Bench 2)", or "Overlaps a
closure" with no label), and **the head's band takes the ring while the closure band takes none**:
the closure has no edge to ring, the row's full height is the hatch, and a ring round it would be a
second look the decision did not ask for. Core's `availabilityConflicts` gives each overlap `of:
'block' | 'closure'`, and only a block takes the ring. A block with no title is named "busy time"
(`availabilityGridConflictBusy`), an out-of-office block with none by its kind; the closure's words
are `availabilityGridConflictClosed` and `availabilityGridConflictClosure`.

**4. The day columns** (`scale="days"`, `dayColumns: 'month' | number`). One 36px column per day,
the month `date` falls in or that many days from `date` (1 to 62), for each row, on the full
layout; a phone keeps its hours. Decided in code:

- **A day's window** is the shown `hours` within the row's working hours that day, or the shown
  hours where the row gives none; **taken** is its busy and out-of-office blocks and its closures
  within that window (core's `availabilityDays`). Its minutes are real ones, so a day the clocks
  change on is 23 or 25 hours long.
- **A partly busy day draws a bar of the neutral fill at full strength, as tall as the busy
  share**, standing 8px off the cell's foot and 6px in from its sides (`AVAILABILITY_DAY_FILL`); a
  wholly busy day is the full bar. A full-strength fill needs no new entry: it is the neutral fill
  against the card (4.74 at worst, kingfisher light), whose site names it. A reduced-opacity fill
  was not taken, because it would have needed a recorded indicator of its own.
- **A partly closed day stacks its closed share on the bar, as the closure's hatch**
  (`AVAILABILITY_DAY_CLOSED_PART`, the same 35% stripes, its foot at the bar's top), so a closed
  morning reads as closed rather than as more busy time; busy time under a closure counts once, as
  closed (`busyShare`, `closedShare`). Stacked rather than beside it, because a 24px bar has no
  room for two columns that could still be told apart. **A day its closures cover** is hatched
  whole, 4px in (`AVAILABILITY_DAY_CLOSED`); **a day with no working window** takes the off-hours
  `--muted` ground and still draws its closures' hatch, measured against the shown hours, and says
  their labels; a free day is the bare card.
- **Each cell says its day and its state** to a screen reader ("Thursday 10 December: Partly busy,
  1 hour of 10 hours"; Free, Busy throughout, Closed with its labels, No working hours, with a
  closure's labels after it); the hours are `Intl.NumberFormat` hour units, long, at most one
  decimal, in the grid's locale. The head prints the short weekday over the day's number.
- **The cells are one tab stop** with a roving `tabindex` (today's cell, else the first): the
  arrows move a day in the reading direction or a row, Home and End go to the row's first and last
  day, every key clamps (core's `availabilityCellMove`), and an arrow with Alt, Ctrl or Meta is the
  browser's. **Enter, Space or a press call the same `onSlotPress`**, with `start` the day's first
  working instant that no block or closure takes (core's `firstFree`) and `day` the day. A day with
  none (busy throughout, closed, or with no working hours) is not pressable: while something listens
  it is `aria-disabled="true"` and Enter does nothing. A held Enter or Space acts once
  (`event.repeat` is ignored). A row that does not show its calendar calls nothing. No separate
  "open day" event was added.
- **The focus ring is inset** (`ring-2 ring-inset ring-ring`), because the cells sit edge to edge
  with a 1px rule; it is `--ring` against the card (3.28 at worst, noix light) and against `--muted`
  on an off day (3.01, noix light), both entries.
- **Previous and Next move a month** ("Previous month", "Next month", the calendar's words), or the
  count of days ("Earlier days", "Later days"), and the title is the month's name or the first and
  last day. The range, its handles, the suggestion and the summary are not drawn in the day
  columns, and moving the dates there leaves the range where it is.

**Not built**: an Enter on an hour slot; a ring on a phone's bar, which its `overflow-hidden` would
clip (the words carry the overlap there). Both are in `docs/residuals.md`.

## Availability grid: pressing a block, as built (no page, 2026-12-24)

A block may carry the caller's `id`, and given `onBlockPress` (`@block-press` in Vue) a press on a
block says `{ row, block }`, both as given. Without the listener nothing changes. No new look: the
shapes are the recipe's.

- **Every block of the hours on the full layout is a button**, named by its row and then the words
  the row's cell would say for it: its kind, times and title, its day with several days, and the
  overlap where the range overlaps it. The tooltip shows those words and is the name's second
  half (`as="label"`), and the cell leaves its blocks out, so a screen reader hears each block once.
  The buttons are drawn in time order. A press is a click that does not end a drag, or Enter, once
  however long it is held; Space is the button's own. It moves no range and is no slot press.
- **A disabled grid's blocks keep their stop and press nothing**: `aria-disabled`, and not faded,
  because fading halves a title's ink, and `--card` on the neutral fill reads 4.74 at worst
  (kingfisher light).
- **The blocks are one tab stop with a roving `tabindex`**, with the timeline rows' keys (core's
  `timelineFocusKey` and `timelineFocusMove`): the arrows clamp, Home and End go to the row's ends.
  The stop sits before the range's handles, so the Tab sequence grows by one, not by a block each.
  A block drawn on several days is one stop per day, and the stop is remembered by the block's `id`
  where it has one, else by its index.
- **The focus ring is the recipe's outset one** (`AVAILABILITY_BLOCK_BUTTON`), read beyond its
  `--background` gap against the card or the off-hours `--muted` (3.28 and 3.01 at worst, noix
  light). An inset ring was rejected: on the info fill it is `--ring` on `--primary`, 1.00 in five
  theme and mode pairs of six, and on the other fills a ground no entry holds. A focused block is
  lifted to layer 10 (ADR 0018, the split button's precedent) inside a cell that is `isolate`, so a
  neighbouring block does not paint over its ring and the block stays under the sticky names.
- **While the range can be moved, its edges' grips take a press** within about 5px of an edge, over
  a block there.
- **Left over** (`docs/residuals.md`): the range's layer over a focused ring, the ring over the
  overlap ring, and a short block under the 24px target size. The phone's bars and the day columns
  drew no block buttons until stage 26, which presses a block there (below, "Stage 26 as built").

## Stage 13: chat, as built (`stage-13-chat.html`, 2026-12-19)

**Status: the first slice built in both packages on 2026-12-19** (decision 9): a new family, `chat`,
with `ConversationList`, `ChatStream` and `ChatMessage` in the barrel of both packages and
`ChatComposer` behind its own door, `chat-composer`, in both. The composer is a door because it
renders `RichEditor`, whose tiptap packages are optional peers (decision 1, ADR 0014's amendment of
2026-12-19); a composer on a plain text area could have stayed in the barrel, and was not chosen
because the page draws mentions as atoms in the box. Core gains the family's rules
(`packages/core/src/chat.ts`): the grouping pass (`chatGroups`, `groupWithin` five minutes by
default, never across a divider), the day and row time formatters, the state, count, preview,
name, typing and reaction words, the follow threshold (`chatAtBottom`, 24px), the list change
classifier and the refocus after a removal, the burst announcer (`createChatAnnouncer`, one second),
and the two DOM helpers (the scroll anchor across a prepend and the body's tab stops). Its labels
are `CHAT_LABELS` in English, German and Polish, and the presence words both families read moved to
`labels/common.ts`. The rich editor gains `submitKey` (`'mod-enter'` by default, `'enter'` for the
composer), and the composer `enterSends`, true by default (decision 4).

**Contract**: two indicators, the hundred-and-thirty-first and hundred-and-thirty-second
(invariant 3, "Two indicators arrived with the chat family"). The page counted five; two were the message list's,
which landed first, and the composer's footer ring is the dashboard grid's guide ring entry, the
hundred-and-eleventh, the same `--ring` against the same 40% `--muted` wash over the page.

**The open items the page left to the plan, settled in code:**

- **The detail pane.** `FrameListDetail`'s detail body keeps its own scroll and padding; a
  full-height column inside it works (`h-full`), and the playground's column cancels the padding.
  No frame option was added (`docs/residuals.md`).
- **Narrow.** The composer's footer drops its hint and its mention button under 480px of its own
  width, by a container query (`@container/chat-composer`), with no script. The stream's text stays
  13.5px at every width; the phone drawing's 14px is not built.
- **Which messages carry a delivery state**: the latest own message, and every own message that is
  sending or failed. Every other one names its state in its description only.
- **Mentions of the reader** are read from the message's `mentions` (ids), which the caller gives,
  and the warning wash is drawn on a mention whose `data-id` is the reader.
- **Enter in a code block or a list.** With `submitKey` `enter` (the composer's `enterSends`), a
  plain Enter is left to the editor while the caret is in a code block (a new line) or a list item
  (a new item; on an empty item tiptap's own Enter leaves the list, and the next Enter then sends
  from the paragraph). The composer passes no `features`, so the editor's own input rules (a fence,
  `- `, `1. `) still make those blocks; this keeps a second line in them from being a send.
- **An edit keeps the draft.** An edit that starts fills the box and keeps what was written; when
  `editing` goes back to `null` without a save, the composer gives that draft back. The edit bar
  names the key that saves: "Enter to save", or "Ctrl+Enter or Cmd+Enter to save" with
  `enterSends` false (`chatEditingHintModEnter`).
- **The first message of an empty conversation** is announced and counted as an arrival when the
  empty list was drawn as a conversation (not `loading`, no `error`); a first page that follows
  `loading` opens the conversation as before (core's `chatListChange`, `emptyShown`). A list that
  is replaced (another conversation) drops the seen wait and the announcer's waiting burst.

**What the shipped parts do differently from the page** (both packages unless named):

- **The toolbar is hidden by a class, not left out.** A message's toolbar is always in the markup
  and is `invisible` until the message is hovered or holds the focus, so roving focus can reach its
  buttons without a re-render. Only the focused message's buttons are tab stops. It is also drawn
  while a trigger in it is open (`has-[[aria-expanded=true]]:visible`) and while its panel hands
  the focus back (`data-held`, let go at the next focus anywhere or after a second), because a
  hidden trigger cannot take the focus back and the pointer leaves the message for the panel.
- **Focus after a cancelled reply or edit is the caller's.** The approved page
  (`stage-13-chat.html`, its focus list) returns it to the message the reply or edit came from; the
  composer does not know that message, so it leaves the focus where it is and its docblock says the
  caller moves it.
- **Shift+F10 and the ContextMenu key on a message open its More menu** from the message itself, not
  only from the toolbar's button, which has to be visible first.
- **The reaction chips stay 36px at the touch size**, under the toggle chip's 48px, as the page
  says; `control-size.css` restates that with `[data-kind]`, because the toggle chip's own rule
  would otherwise make them 48px. The composer's bar has no touch rule of its own: its buttons are
  48px by the button rule, and the bar grows with them. The editor's text is 18px there.
- **More data slots than the page names.** The page names three (`conversation-list`, its row and
  its count); every part a caller or a suite needs to find carries one, `chat-` or
  `conversation-list-` before the part's name.
- **The toolbar's buttons and the menu's rows carry a `data-testid`**, not a `data-slot`: a
  `data-slot` given to a `Button` replaced the button's own in Vue, which the touch size reads, and
  React's `Button` and `MenuItem` keep their own whatever a caller gives.
- **The composer's footer ring** is the contract's existing entry, not a new one (above).
- **Long press, the row menu, dropping files and upload progress** are the later slice of decision
  9 and are not built: on a touch screen a message's actions are reached by the toolbar while it
  holds the focus only.
- **React only:** a message's More menu opens on the pointer going down (and Enter, Space,
  ArrowDown), as every composed React menu does (ADR 0023), where the Vue one opens on the click.

**Not verified in a browser** (`docs/residuals.md`, "Chat: what no browser has seen").

## Stage 14: button warning, as built (`stage-14-button-warning.html`, 2026-12-19)

**Status: built in both packages on 2026-12-19**, as Option A with hover A1, the owner's choice:
`variant="warning"` on `Button`, the destructive variant's class string with the warning role,
`bg-warning/10 hover:bg-warning/20 dark:bg-warning/10 text-warning-on-wash
dark:hover:bg-warning/30`, in every theme. No theme falls back to the solid pair: the wash clears
4.5 everywhere (6.94 at worst at rest, 5.08 at worst hovered, graphite dark over a panel).

**What it touches.** `buttonVariants` in both packages; `REASON_FADE` in `busy.ts`, which is typed
by variant and so would not compile without the new key: `bg-warning/5` under `text-warning-on-wash/50`
with the hover restated, as the destructive fade does; the `variant` doc line; both playgrounds'
Button pages, whose variant matrix lists it. `loading`, `asChild`, every size and the focus ring are
the base recipe's and need nothing of their own. The split button takes its variant from `Button`
and so accepts it.

**The contract.** Rest is no new entry: the warning tone's three entries over the page, a card and
a popover name the button as a site. Hover is three new entries (the hundred-and-twelfth to the
hundred-and-fourteenth of `pairs`), `--warning-on-wash` on `--warning` at 0.2, 0.3 in dark, over the
page, a card and a popover, enforced at 4.5, where the destructive hover entries are recorded under
their floor. The figures are in CLAUDE.md, invariant 3.

**Deviations from the page.** None in the look. The page promised two hover entries, over the page and over a popover; the build adds a third, over a card, because a button on a card is drawn. The page's open item stands: A1 lowers the label's
contrast under the pointer (8.25 to 5.08 in graphite dark over a panel), as the destructive hover
does. If the parked destructive-hover decision lands on another treatment, the warning variant takes
the same one; the pin in each `Button` suite names exactly the two hover classes, so that change is
visible.

## Stage 15: tree folders that load their children, as built (`stage-15-tree-lazy.html`, 2026-12-20)

**Status: built in both packages on 2026-12-20**, with every recommendation the owner approved:
the row flags `unloaded` and `loadError?: boolean | string` on core's `TreeNavNode`, and one event,
Vue `load-children(key)` and React `onLoadChildren(key)`, emitted when an unloaded folder opens and
again for Try again.

**What it touches.** Core holds the logic (`treeNavLoad.ts`): `treeNavLoadPhases` tells the open
folders that wait (`loading`, or `failed` while `loadError` is set), `treeNavLoadNews` compares two
phase maps and says what to ask and what to say, `treeNavLoadWords` puts the words together,
`treeNavWithFailed` adds the failed rows to the rows the keyboard walks, `treeNavFailedKey` and
`treeNavFailedOf` name a failed row, and `TREE_NAV_LOADING_SAY_MS` is the second before "Loading
{name}…" is said. `treeNavVisible` draws an unloaded row with no children as a folder, and
`treeNavKey` gives an open folder with nothing drawn under it nothing to enter. Both `TreeNav`s draw
the spinner (`TREE_NAV_TOGGLE_SPINNER`, `Spinner` filling the toggle's box), `aria-busy`, no group
and no `aria-owns` while a folder loads, the failed row (`TREE_NAV_FAILED`, `_GLYPH`, `_WORDS`,
`_RETRY`) one level down, and an always-mounted `tree-nav-status` region beside the move's
`tree-nav-live`. Seven labels in en, de and pl.

**The contract.** One new indicator, the hundred-and-thirty-sixth: `--muted-foreground` against the
10% `--primary` drop wash over `--sidebar`, enforced at 3:1, 3.85 5.59 4.47 6.13 4.57 6.44, which
names the spinner and the shipped chevron. The other inks are the existing entries the page lists,
whose sites now name the loading folders.

**Deviations from the page.**

- **A seventh label.** The page names six. A string error is said as "{name}: {reason}", which the
  page writes out ("Wheels: The stock list did not answer") but gives no key, so it is
  `treeNavLoadFailedReason`, the same in all three catalogues, and the catalogue suite lists it
  among the strings that need no translation.
- **The phases are read from the caller's rows and `open`, not from what is drawn.** A row a
  keyboard carry draws shut for its carry is still the opening it was, so a carry neither asks again
  nor resets "once per opening". What is drawn (the spinner, the failed row) follows the drawn rows.
- **The rail freezes the loads.** The page says the rail opens nothing and asks nothing, and leaves
  the way back unsaid. Collapsing is a change of how the column is drawn, not a shut, so the tree
  stops watching while it is a rail and takes up where it left off on the way back: a folder still
  loading is not asked again, a failed one stays failed (only Try again asks again), a folder the
  caller opened meanwhile is asked, and an answer that arrived meanwhile is said when the column
  returns rather than dropped, because it is the result of something the reader started and the
  status region is the only place it is heard.
- **An answered folder asks no more in its opening.** A caller may answer by adding the children
  and leaving `unloaded` set. If those children then leave (moved out, or deleted) the folder would
  wait again; the tree remembers the folders it saw answered and asks again only once the folder has
  been shut and opened, and such a folder draws no group. The docblocks tell the caller to clear
  `unloaded` when it answers, and `loadError` when Try again asks: a kept error leaves the failed row
  in place with no spinner, and the same error set twice is no change the tree can see.
- **Moving rows: a carry never goes into a folder that waits.** The page does not say. The safe
  choice: neither the keyboard nor a pointer carry puts a row into an `unloaded` folder no row names
  as parent, because the carried row would land among children the tree has not seen and the
  caller's answer would put it somewhere the reader did not choose. ArrowRight under such a folder
  stays at its level; a pointer over it places before or after it, never into it. A native drop on an
  unloaded folder stays the caller's `canDrop`, and a drag resting 700 ms on it opens it and asks,
  as the page lists.
- **A pointer carry over a failed row** reads as the place before the next drawn row: the failed row
  is not one of the caller's rows, and the pointer carry lists only theirs (`docs/residuals.md`).
- **The spinner is 15px, the toggle's box.** `size-full` lets it take the box at both control sizes,
  as the page asks; the page's own drawing was 14px at the pointer size.
- **Refocus on a failed row that leaves.** The page's rule, followed: a focused failed row that the
  caller clears hands the focus to its folder, by the shipped refocus rule's "else its parent" step,
  which core's `treeNavRefocus` now takes for a failed key.

## Calendar view: three lines, a span of days, a month agenda and a day press, as built (no page, owner-approved 2026-12-22)

**Status: built in both packages on 2026-12-22**, from issue 161 and the owner's rulings of the same
day, with no page of its own: the look is the two-line row's and the hour block's, one line longer.
`event-lines` (`eventLines`) takes 3, `agenda-range` (`agendaRange`) takes `'month'`, the view
`'days'` takes `days`, and a press on a month cell's empty area calls `day-open` (`onDayOpen`). No
contract entry is added: every ink is one an entry already holds.

**Three lines** (both packages):

- **A month row** spans three lanes (`CALENDAR_ROW_THREE` over `CALENDAR_ROW_TWO`, `data-lines`
  `3`): the title in the row's `--foreground` at weight 500 (`CALENDAR_TITLE_MEDIUM`), "time ·
  detail" and the third line in `CALENDAR_ROW_DETAIL`'s `--muted-foreground`, the two-line row's
  inks on the card and on a hovered row's 50% wash over a card, which entries already hold. Each
  line is cut with an ellipsis.
- **A block** draws the title at weight 500 where one and two lines keep it bold, "time · detail" on
  one line (`CALENDAR_BLOCK_TIME`), and the third line in `CALENDAR_BLOCK_NOTE`, all in the block's
  tone ink on its 10% wash, the badge tones' entries. The third line never takes
  `--muted-foreground`, which reads 3.97 to 4.34 on those washes (the stage 13 page's option 8C).
  The lines are clipped at the block's height by `blockLines`: the title alone, then the second
  line, then the third; there is no fourth, so `CALENDAR_BLOCK_DETAIL`'s clamp is not used.
- **The slot fills the third line**, with `area: 'note'` added to its scope; on three lines the
  title is the event's own and the slot is not asked for it. Elsewhere the scope carries no `area`
  and the slot takes the title's place as before. With no slot (React: content that gives `null` or
  `undefined`) a row still takes three lanes and draws two lines, so every row of a month is the
  same height.
- **The month cell grows**: `eventLines` 3 lays the month out with no limit, as `showAllEvents`
  does, and draws `CALENDAR_DAY_ALL`, so no "+n more" is drawn and no panel opens.
- **Left as on one line**: the agenda, the compact day list, the bars, the week's all-day row and
  its run-on titles. The agenda already draws its detail under the title.
- **Touch size**: a three-line row keeps no gap between its lines and draws its second and third at
  13px; a block keeps its own type.

**A span of days**: the view `'days'`, a view of its own rather than a count on the week, so the
week keeps its start, its number and its words. It draws the hours grid with `days` columns (1 to
14, 3 when not given) from `date`, and its switch word is "Days", its buttons "Previous days" and
"Next days" (the day's words with one day). `from` and `to` are not built.

**A month agenda**: `agendaRange: 'month'` lists the anchor's month day by day, leaves empty days
out as the week's agenda does, titles it by its month, steps by a month, and draws no week number.

**A day press**: a press on a month cell's ground, its number or its day header calls `day-open`,
only when something listens (core's `calendarCellGround` decides); a press on an event or on "+n
more" keeps its own action.

## Tree navigation: an answered move and the row's end, as built (issue 165, 2026-12-22)

**Status: built in both packages on 2026-12-22**, with no page of its own. Neither part gives the
tree a look it does not have: the answer takes `Board`'s contract and draws nothing new, and the
row's end is a box for the caller's content.

**The answer.** `onMove` (Vue: the `onMove` prop, written `@move`, as `Board`'s is; React: the
`onMove` it had) now returns `TreeNavMoveAnswer`, `boolean | string | void` or a promise of one, and
is given `TreeNavMoveRequest`: core's `{ key, parentKey, index }`, which `moveTreeNavRow` takes as
it is, with the caller's `row` and where it was (`from: { parentKey, index }`). It is one channel,
as on the board: the Vue `move` emit is gone from `defineEmits` and the prop takes its place, so a
caller's `@move` binds as before and is called once per drop that changes a place, never before or
after it as a second event. `true` or nothing keeps the move and says the drop; `false` puts the
row back and says the cancelled line; a string puts it back and says `treeNavRefused`, "{label} was
not moved: {reason}" (`boardRefused`'s wording), in a new `role="alert"` region, `tree-nav-alert`,
beside `tree-nav-live` and mounted with it; a promise is waited for, and a rejection or a throw is
`false`. Putting a row back shuts the folders a keyboard carry opened, and the focus stays on the
row in its old place after a keyboard drop.

**What it does differently from `Board`:**

- **A plain answer is taken at once.** `Board` always awaits, so even a plain answer is said a
  microtask later. The tree awaits a thenable only, so every caller that answers with nothing sees
  the drop said in the same turn as before; the existing move suites changed only to leave the
  payload's new fields out of what they compare.
- **`false` is an answer.** The board's type has no boolean; the issue asked for one. It is the
  board's rejection path: the row goes back as on Escape, said with the cancelled line, no reason.
- **No visible refusal line.** The board draws its reason at the foot of the column that refused for
  6 seconds; the tree has no place for a line and no approved look for one, so the reason is only
  said (`docs/residuals.md`). A caller that wants a sighted reader to see it shows it.
- **While an answer waits** the row is drawn where it was dropped, by either way of moving, and no
  row is lifted, by the menu's "Move" or a pointer, as the board starts no drag. There is no busy
  look, as there is none on the board.

**The row's end.** A `row-end` slot (React: `rowEnd`, a render function), given
`TreeNavRowEndProps`: the row, its level, whether it is current and whether it is an open folder. It
is drawn after the label and the count and before the kebab, in `TREE_NAV_ROW_END`
(`inline-flex shrink-0 items-center`, `data-slot="tree-nav-row-end"`), so the label
(`min-w-0 flex-1 truncate`) gives way and the kebab is never pushed out; a slot that draws nothing
leaves no box and so no gap. It is drawn on a row a keyboard carries and in the pointer's copy,
which is a picture of the row; it is not drawn in the rail or on a failed row. Its content joins the
row's accessible name, must hold nothing that can be pressed or focused, and its contrast is the
caller's: no contract entry names it.

## Frames: the inspector frame, as built (no page, 2026-12-22, issue #159)

**Status: approved by the owner on 2026-12-22 and built in both packages the same day.** The
approved mockup shows three states: wide with the panel open (a wide table with a toolbar holding a
Details toggle, the panel at the end edge in `sm`, `md` or `lg`, with an optional resize separator,
a head holding a title and a close button, and a body that scrolls on its own), the panel closed
(the main region takes the whole frame), and a frame narrower than its breakpoint (the panel as a
sheet from the end edge over the main region, with a scrim, the focus moved into it and Escape
closing it). It is `FrameInspector` in the `frames` family, beside `FrameListDetail`, and not an
option on it: that frame leads with a narrow list and shows its detail instead of the list on a
phone, this one leads with a wide main region and opens and closes its detail as a panel.

**What it touches.** Core holds the sizes and the range (`frameInspector.ts`):
`FRAME_INSPECTOR_SIZES` (320, 380 and 440px), `FRAME_INSPECTOR_MIN_WIDTH` and `_MAX_WIDTH` (280 and
560px), `FRAME_INSPECTOR_MAIN_MIN_WIDTH` (360px), `frameInspectorBounds` and
`clampFrameInspectorWidth`. The separator's keys and drag are `FrameListDetail`'s own
(`frameSeparatorStep`, `frameSeparatorDrag`), which take a new last parameter, `side`, `'start'` by
default: an end pane turns the arrows and the drag round. The separator, its grip, the pane head and
the panel body are `listDetailClasses.ts`'s strings, imported; the rest is `inspectorClasses.ts`
(the root's `@container/frame-inspector`, the main region, the panel, the title, and the per-breakpoint
table that hides the side-by-side parts). The sheet is `DialogSurface` with `edge="end"`, so the
focus move, Escape, the scrim, the focus return, the portal target and the layer are the dialog's.
Two labels: `close`, the common word, and one new key, `frameInspectorResize` ("Resize the panel"),
in en, de, fr and pl.

**The contract.** No new entry. The panel sits on the page's ground, as the list-detail frame's
detail pane does, and the sheet on the surface's `--popover`, so every pairing was an entry already;
the `--border` rule, the grip's `--muted-foreground`, the `--ring` against the page, and
`--foreground` and `--muted-foreground` on the page name `frames/FrameInspector` as a site, and so
do the sheet's: `--foreground` and `--muted-foreground` on `--popover` (its title and close glyph),
and `--border` and `--ring` against `--popover` (the rule under its head and the close button's
ring).

**Decisions the mockup left open, taken here.**

- **The numbers.** The mockup names the three sizes and no range. The resizable panel is held to
  280-560px and to what leaves the main region 360px, the list-detail frame's detail minimum; the
  breakpoint is `sheetBelow`, a name of core's `BREAKPOINTS`, `md` (768px) by default, as
  `stackBelow` is.
- **A fixed size gives way too.** Without `resizable` the size is drawn narrower where it would
  leave the main region under 360px (`lg` reads 420px in a 780px frame), never under 280px. Of the
  two ways the review offered, shrinking beats falling back to the sheet: a sheet for a frame wide
  enough to hold a panel beside the main region would open a modal where none is needed, and since
  the smallest breakpoint is 640px, 280px always leaves the main region its 360px.
- **The frame's width is read at its fraction** (the bounding box less padding and border), as the
  container query reads it, so at 767.5px the panel is a sheet rather than open and drawn nowhere.
- **`panelId`** names the panel's `id`, so a caller's toggle can point `aria-controls` at it; one is
  made up when it is not given.
- **The arrows.** The arrow pointing away from the panel widens it: ArrowLeft in a left-to-right
  page, ArrowRight in a right-to-left one, the mirror of the list-detail frame's list.
- **A closed panel is not drawn**, so what it held is rendered again when it opens; the list-detail
  frame keeps its hidden pane mounted because a phone swaps the two, which this frame never does.
- **The sheet is drawn only once the frame has measured itself.** A server and a first render
  cannot know the width, so they draw the panel beside the main region and a container query hides
  it below the breakpoint; the frame then swaps it for the sheet. Nothing differs at hydration.
- **Deviation: a frame that narrows closes the panel.** The mockup shows the narrow frame with the
  sheet open. A narrow frame that mounts with the panel open does show it, since the caller asked
  for it open. But a frame that narrows under its breakpoint with the panel open writes `open`
  false, because a window resize, a column collapsing or a tablet turning is no request from the
  reader, and a modal sheet appearing then would take the focus from wherever it was (a field in
  the page's bar, say), lock the page and return the focus to an opener minutes old. This follows
  the list-detail frame, which moves focus on a layout change only when the focus is its own. The
  exception is the same: a panel that holds the focus as the frame narrows becomes the sheet and
  carries the focus in, without scrolling, because the reader was working there. The next explicit
  open draws the sheet.
- **A frame that widens with the sheet open** draws the panel beside the main region again, and
  focus the sheet held goes to the panel without scrolling, not to the opener, which is kept for
  the panel's own close.
- **Focus beside the main region.** Opening moves nothing (the panel is not modal there); closing
  while the panel held the focus returns it to the element that held it as the panel opened, else
  to the main region (`tabindex="-1"`). The toggle that opens the panel is the caller's.
- **The sheet's title.** The sheet is named by the surface's `label`, a visually hidden title, so
  the visible `h2` in its head is `aria-hidden` there; beside the main region the `aside` is named
  by its visible `h2` through `aria-labelledby`.
- **The playground's demo starts closed**, so a page under 768px wide loads behind no sheet.
- **The main region pays no ring room**: it is the caller's scroller, with no padding, as the
  list-detail frame's list body is. A windowed `DataTable` inside keeps its own box (`virtualHeight`)
  and scrolls in it; the region's own `overflow-auto` scrolls whatever is taller than the frame.

## Timeline rows, as built (issue 164, no page, owner-approved 2026-12-22)

**Status: built in both packages on 2026-12-22**, from issue 164 and the owner's sketch of the
same day, with no page of its own. The sketch, in words:

- **One row per resource**, top to bottom, inside a card (`TIMELINE_ROWS_BOX`, the card's
  `--foreground/10` hairline). At the start of each row a 160px label column holds the name in
  `--foreground` at weight 600 and a second line in `--muted-foreground`, which is the row's window
  ("09:00–15:00") unless the caller gives another.
- **One shared time axis** runs across the top: whole hours from the earliest window's start to the
  latest window's end, unless `axis` is given, with an hour label above each hour and a 1px
  `--border` line through every row under it.
- **Each row is open in its own window.** Outside it the row is `--muted`, with a 1px
  `--muted-foreground` edge at the window's bounds. Nothing ever stands there: every move and
  resize is clamped to the window.
- **Blocks** are drawn as the calendar view's hour blocks: the badge's tone (a 10% wash and its
  on-wash ink, the neutral tone an opaque `--muted`), a 3px tone edge at the start, the title in
  bold and the time below it, 36px tall in a 40px lane. **Overlapping blocks stack into lanes**
  (core's `timelineLanes`, shared so the availability grid can take it later), and the row grows by
  a lane for each.
- **The selected block shows two edge handles**, 8px wide (24px under a coarse pointer), each a
  3px by 16px bar in the block's own ink. A press or the focus selects.
- **The focused block draws the inset focus ring**, the control-state recipe's seventeenth kind.
- **A carried block, and the copy a pointer drag draws, take the calendar's lift**: a 2px
  `--primary` ring and a soft shadow. During a pointer drag the block stays behind at 40% and the
  copy, snapped to where it would land, spans the target row's height over an opaque card. A hint
  bar under the rows names the keys while a block is carried.

**Decisions taken in the build, not in the sketch.** Times travel as the time picker's `'HH:MM'`
strings (`'24:00'` the end of the day), drawn with no locale so a server and a browser print the
same. A key move to another row goes to the nearest row that way whose window holds the block,
skipping rows that cannot; a pointer over such a row keeps the block in its own. `change` is a
prop, as on `Board` and `TreeNav`, because its return value is the answer. Each row is a `group`
named by its label and its second line, and each block a button whose name says its title, its row
and its two times: a block is one thing to press and move, so a grid of cells would make a reader
walk minutes that carry nothing. While a block moves (carried, or dropped and waiting for its
answer) the other blocks keep the lanes they have at rest, and the moving one takes the lowest lane
free where it is drawn (core's `timelineFreeLane`), adding a lane while it needs one; the lanes are
worked out anew once the move is settled. The selected movable block draws its overflow open
(`TIMELINE_ROWS_BLOCK_OPEN`, the calendar's `CALENDAR_BLOCK_OPEN`), so the 24px coarse handles
keep their pointer events past its edges.

**Deviations from the sketch.** One: a block's `tone` also takes the badge's consumer pair
`{ wash, ink }`, as the calendar's events do, beside the state tones and `{ colour }` or a
`DerivedTone` the sketch named. Like every consumer pair it is the caller's to measure. No contract
entry is added; every pairing is an entry's, and invariant 3's paragraph on the family gives the
figures.

## Stage 16: the compact appearance segment, as built (`stage-16-compact-picker-menu-slots-save-bar.html`, S1, 2026-12-23)

**Status: built in both packages on 2026-12-23**, issue 169, with the owner's approved choices
S1-1 to S1-3: `layout="segment"` on `AppearancePicker`, one group drawn alone at its container's
full width. The root is `@container/appearance w-full` (`data-layout="segment"`) and holds, in
order, the heading (only with `heading`, the panel's caps heading string), the reason's note
(`NOTE` and `NOTE_PANEL` with `mb-2`, no `tabindex`) and the shipped `AppearanceSegment`, whose
options take `min-w-0 flex-1 px-1 text-xs` at `size="sm"` and draw no check. The mode glyph takes
`@max-[14.25rem]/appearance:hidden`; the theme group's track takes
`@max-[17.5rem]/appearance:flex-col` and its options `@max-[17.5rem]/appearance:flex-none
@max-[17.5rem]/appearance:justify-start @max-[17.5rem]/appearance:px-2`, swatches kept. Without
`heading` the group is named by `aria-label`, with it by `aria-labelledby` on the heading. More
than one group in `groups` (the default names four) draws the first in the picker's own order and
warns once in development. Storage, the models, `persist` and its rollback are the other layouts'.
Both suites compile the two thresholds with the workspace's Tailwind and assert the container
queries they produce.

**The contract.** No new pairing, as the page says: the resting option is the inherited
`--muted-foreground` on `--muted`, 4.34 in kingfisher light, and the note is the shipped note's.

**Deviations from the page.** None in a pixel or a string the page draws. Three things the page
does not show:

- The heading carries `data-slot="appearance-heading"`, which the page's sketch has no slot for.
- The track keeps the shipped `flex-wrap`, which the page's `.seg2` does not write. It changes
  nothing drawn: the options are `flex-1` with a basis of 0 and `min-w-0`, so they never wrap,
  and a stacked column has no height to wrap in.
- The page draws the mode and the theme group only. The two density groups can be drawn too, with
  the same option strings and the same glyph threshold; the table density's four options are
  narrow in a 228px box ("Comfortable" truncates), and no threshold of the page answers that.
  A segment whose one group has nothing to offer (`groups: ['theme']` with no themes) draws its
  root and nothing in it, as the other layouts drop an empty group.

## Stage 16: the user menu's slots, as built (`stage-16-compact-picker-menu-slots-save-bar.html`, S2, 2026-12-23)

**Status: built in both packages on 2026-12-23**, issue 170, with the owner's approved choices
S2-1 to S2-3. `content` (a Vue slot, a React node prop) is drawn under the identity behind a
separator, in `data-slot="user-menu-content"` with `px-2.5 pt-1 pb-2`; `footer` under the leaving
row behind a separator, in `data-slot="user-menu-footer"` with `text-muted-foreground px-2.5
pt-1.5 pb-1 text-[11px] leading-[1.4]`. React's `content` is left out of the trigger's attributes.
With `content` the panel is `role="dialog"` named by the person (`aria-label`, no
`aria-orientation`), holding the identity, the slot and a `role="menu"` of the rows named by the
person too, and the trigger says `aria-haspopup="dialog"`; without it the panel is the shipped
menu, which both suites pin by its markup. The family draws the Tab loop itself (core's
`panelTabTarget`): the slot's controls in document order, then the rows as one stop, looping both
ways, and only for a Tab pressed inside the panel (React hands a portalled overlay's key along the
component tree, so a Tab in a menu a slot control opened would otherwise be taken). The slot keeps
every keydown but Escape from the engine: React ends its own dispatch there and the key still
reaches the document, Vue stops the key itself (`docs/residuals.md`). While the focus is inside the
slot a pointer leaving a row does not take it to the panel (Vue cancels the engine's entry focus
rather than undoing it), and the pointer moving onto a row takes it to that row. The menu family's panel learns the dialog
form from a private key (`menu/panelDialog.ts` in Vue, where the panel is then drawn as-child over
an element of its own because the engine writes `role="menu"` over a fallthrough; `PanelDialog`
in React's `menu/menuContext.ts`, which the trigger reads too), and neither barrel exports it. The
Vue trigger's `aria-haspopup="dialog"` is written by the family on its as-child button, whose own
attribute wins the engine's merge.

**The contract.** No new pairing, as the page says.

**Deviations from the page.** None in a pixel or a class string the page draws. What the page
does not show, or leaves open:

- The rows' menu carries `data-slot="user-menu-rows"`, which the page's sketch has no slot for.
- The dialog drops the engine's `aria-labelledby`, which points at the trigger, so it is named by
  its `aria-label` alone; both suites assert the name behind either trigger.
- Shift+Tab from the panel itself (where a press opens it) goes to the rows, the last stop; a slot
  with no control leaves the rows as the only stop, so Tab stays on the row. The page names
  neither case.
- A slot that renders nothing (Vue) or a prop of `null`, `undefined`, `false` or `''` (React)
  draws nothing, its separator and the dialog form included.
- The playground's footer line reads "Version 1.4.2 · Connected to the bench" and its failed line
  "Your choice was not saved, so the mode is back to what it was.", where the page writes
  "Version 1.4.2 · Connected" and names the mode it went back to. Both are the caller's words.

## Stage 17: the user menu's status line, as built (`stage-17-blocking-notice-user-menu-status.html`, S2, 2026-12-23)

**Status: built in both packages on 2026-12-23**, issue 182, with the owner's approved choices
S2-1 to S2-5. `status` (a Vue slot, a React node prop) is drawn in the open panel's identity under
`secondary`, on a line of its own, in `data-slot="user-menu-status"` with `text-muted-foreground
mt-1 flex min-w-0 max-w-full items-center gap-1.5 text-[11px]` and the id `<uid>-status`. It never
replaces `secondary` and is drawn in neither trigger: the row trigger stays the name and
`secondary`, named and described as before. While it is drawn the panel takes
`aria-describedby` naming it: the `role="menu"` panel, or with `content` the `role="dialog"`, never
the rows' own menu inside it. Both engines were probed first, and neither writes or overwrites the
attribute: reka's menu content keeps a fallthrough `aria-describedby`, and in the dialog form the
as-child merge carries it onto the dialog element; Radix's content spreads it and the menu family's
`PANEL_STATE` does not take it off. Both suites assert the id on the panel in both forms. The slot
is not a live region, which both docblocks say. A Vue slot that renders nothing, or a React prop of
`null`, `undefined`, `false` or `''`, draws no line and describes nothing; without the slot the head
is the shipped markup, which both suites pin. React's `status` is owned by no HTML attribute, so it
needs no omission from the trigger's pass-through type; a suite asserts the trigger carries no
`status` attribute.

**The contract.** No new pairing, as the page says. The copy field's `--foreground` and the QR
code's `--muted-foreground` entries on a 40% `--muted` wash over `--popover` name `user-menu/` as a
site, for the chip in the slot.

**Deviations from the page.** None in a pixel or a class string the page draws. What the page does
not show, or leaves open:

- The usage examples (`examples/user-menu.*`) show `PresenceChip` in `status`, as S2-5 asks, although
  the house rule for examples keeps optional props out unless a family is meaningless without them.
  The approved record decides it.
- The playground's demonstration draws the avatar trigger with `secondary` and an available chip,
  and beside it a row trigger with no `secondary` and an away chip until 14:30 set by hand, so the
  row shows the name alone and its head the name and the status. The page draws the two states in
  separate scenes.

## Stage 17: the blocking screen's notice, as built (`stage-17-blocking-notice-user-menu-status.html`, S1, 2026-12-23)

**Status: built in both packages on 2026-12-23**, issue 180, with the owner's approved choices
S1-1 to S1-4. `notice` (a Vue slot, a React node prop) is drawn after `message` and before
`status`, in both forms, in a `div` with `data-slot="blocking-screen-notice"`, the record's
`NOTICE` string and `NOTICE_PAGE` (`mt-3.5 max-w-[44ch]`) or `NOTICE_OVERLAY` (`mt-1`), all three
verbatim. In the overlay form the alertdialog's `aria-describedby` names the message and then the
notice, each only while it is drawn (the notice alone when there is no message); the page form
describes nothing. The notice is not live. A Vue slot that renders nothing (comments or
whitespace only), or a React prop of `null`, `undefined`, `false`, or an empty or whitespace-only
string, draws no notice and describes nothing; without it the panel's parts and its description
are the shipped ones, which both suites pin. React's `notice` is owned by no HTML attribute, so it
needs no omission from the root's pass-through type; a suite asserts the root carries no `notice`
attribute.

**The opening focus.** As the record proposes, core's `blockDocument` takes a fourth argument,
`opening`: the opening focus goes to its first control (or to it, when it is one), and to the panel
when it holds none, is `null`, or is not inside the panel; left out, the opening focus is the
panel's first control, as before. It is read once: `focusInside`, which brings back a focus that
left the panel, keeps taking the panel's first control, which may be a notice link (the record's
third keyboard point). The family passes the action's box, or `null` when none is drawn, so the
opening focus is "Try now", or the panel without an action, and with `busy` and no action (the
28px spinner) the panel as well: a notice link never takes it. Without a notice nothing moves,
because the action was already the panel's only place for a control; a link in the `logo` slot,
which today's rule would have focused first, now also leaves the opening focus to the action, as
the docblock always said.

**The contract.** No new pairing, as the page says. The notice names `blocking-screen/` as a site
on the neutral tone's `--foreground` on an opaque `--muted`, the search select action row's
`--primary-on-wash` on an opaque `--muted` (its link), and `--ring` against `--muted` and against
`--background` (the link's outset ring beyond and inside its gap).

**Deviations from the page.** None in a pixel or a class string the page draws. What the page does
not show, or leaves open:

- The approved look is the reason note's colours, type and panel shape, not its string: the
  appearance picker's note (`NOTE` with `NOTE_PANEL`) is a flex row for its glyph, where the notice
  is a block that holds the caller's paragraphs, start-aligned (`w-full text-start`), with the
  paragraph spacing and the link rules the record adds.
- The usage examples are unchanged: `notice` is optional, and the house rule keeps an optional slot
  out of an example the family is meaningful without.
- The playground's scene is the record's page form ("Back shortly", the booking calendar's move,
  two paragraphs and a status-page link, "Try now"), drawn in a block at 420px rather than the
  viewport's height; its link points at an example address.

## Stage 18: compact fields, a flush card, a solid destructive button, horizontal links (`stage-18-compact-fields-flush-card-solid-destructive-link-bar.html`, 2026-12-23)

**Status: approved by the owner on 2026-12-23, with every recommended choice** (F1-1 to F1-5,
F2-1 to F2-3, F3-1 to F3-6 with F3-5 option A, F4-1 to F4-4). F2 is built (below, "as built"); the rest is not yet. Four requests on
families that ship in both packages, each with its scenes in light and dark in all three themes,
its proposed class strings, every pairing measured in the six theme/mode pairs, and the choices
the owner took, recommendation first.

- **F1 (issues 194 and 199), one compact size.** `size="sm"` on `Input` and on `SearchSelect`'s
  trigger, `SelectTrigger`'s shipped `sm` restated (`h-7`, the corner at
  `min(var(--radius-md),10px)`, which is the same 8, 6 and 10px as `Button`'s `sm` cap in the three
  themes), the text, edge, ring, invalid edge and fade unchanged, `Input`'s 16px phone text kept.
  The trigger's glyphs drop to 14px and its clear button moves in to `right-[26px]`. A filter bar is
  the caller's `flex flex-wrap gap-2`; one that scrolls owes `p-1 -m-1`. No new pairing.
- **F2 (issue 197), a flush card.** `flush` drops the root's `py-4 gap-4`; the header takes `py-4`,
  the content `pb-4` (and `pt-4` first), the footer is unchanged, and a bare child such as a
  `DataTable flush` runs edge to edge, its `border-t` the one rule under the header. No new pairing.
- **F3 (issue 198, and CLAUDE.md invariant 3, item 3), a solid destructive button.**
  `variant="destructive-solid"`: `--background` on `--destructive` (the urgent count's entry, 4.90
  at worst), its hover 10% `--foreground` mixed into the fill in sRGB (5.81 at worst, kingfisher
  light), the stage's one new pairing; `bg-destructive/90` is rejected at 4.61. The parked hover of
  the wash variant is put as options: A, the hover is the solid rest (approved; 4.90 at worst,
  removing the two recorded hover entries), B, the wash kept with a full-strength edge (ink 4.63,
  edge 4.11), C, a darker ink with no role. `warning` follows the choice, and `ConfirmDialog
tone="danger"` draws the solid variant.
- **F4 (issue 201), horizontal links.** No new family: `Tabs kind="links"` already draws a named
  `nav` of door links with `aria-current`, `onNavigate` in React and `scroll`, `wrap` or `menu`
  overflow. The page draws it on a record page, in a top bar (`barClass="border-b-0"`) and at
  375px, and adds a core helper, `currentLink(items, path, { match })`, for a segment-aware
  prefix match. Two alternative top-bar looks are drawn and not chosen; the pill one keeps the
  outset ring because an inset one reads 2.85 in noix light. No new pairing for the approved look.

### F1, the compact size, as built (issues 194 and 199, 2026-12-23)

**Status: built in both packages on 2026-12-23**, with the owner's approved choices F1-1 to F1-5.
`Input` takes `size?: 'sm' | 'default' | 'lg'` and `SearchSelect` `size?: 'sm' | 'default'`. At
`sm` the field adds the page's `h-7 rounded-[min(var(--radius-md),10px)] py-0.5` over its default
string (`px-2.5` and `text-base md:text-sm` kept), and the trigger adds `h-7 gap-1
rounded-[min(var(--radius-md),10px)] px-2 py-0.5 [&_svg:not([class*=size-])]:size-3.5`, its clear
button `right-[26px] [&_svg:not([class*=size-])]:size-3.5` and its label's clear room `pr-5`. Every
colour, the ring, the invalid edge and halo and the fade are the default's. The siblings (F1-5),
`TimeZoneSelect` among them, keep their one size: the React `TimeZoneSelectProps` leaves `size`
out of its type, as the Vue field's props do not declare it. In Vue a `size` attribute still falls through to
`SearchSelect` and draws the compact trigger, untyped; the field's docblock says so.

**The contract.** No new pairing, as the page says.

**Deviations from the page.** None in a pixel. What the page does not show, or leaves open:

- `data-size` is drawn for a size other than `default` only, on the input and on the trigger, so a
  field or a select given no size (or `default`) draws the markup it drew before; the page's API
  note says `data-size` without saying when. `Input size="lg"` now writes `data-size="lg"` too.
- The family's own glyphs carry `size-4`, which the page's `[&_svg:not([class*=size-])]` does not
  reach, so at `sm` the default chevron and clear glyph are given `size-3.5` themselves; the page's
  rule is kept for a caller's glyph in the `chevron-icon` or `clear-icon` slot (React:
  `chevronIcon`, `clearIcon`) that names no size. A mark's glyph (`option-mark`, React `renderMark`) drops to 14px
  at `sm` too, a package icon's `size-4` included, by `[&_[data-slot=search-select-mark]_svg]:size-3.5`
  on the trigger.
- A trailing hint (`hintInTrigger`) or the unavailable tag keeps the clear room after itself at
  `me-5` in place of `me-6`, the label's `pr-5` beside it; the page names only the label.
- Under `data-brix-control-size="touch"` the touch rules raise an `sm` field and trigger as they
  raise the default ones (height, type, padding, corner); they restate no `gap`, so an `sm`
  trigger keeps its 4px gap there, and its clear button still sits clear of the chevron.
- The contract takes no new entry: the sites of the field-ground, resting-edge, invalid-edge and
  focus-ring entries now name `input/Input.vue` and `search-select/SearchSelect.vue`, `sm` included.
- The playgrounds draw the filter bar, the trigger's states at `sm` and the field's states at `sm`
  on the search select's page, and the field's states and a filter bar in a card's header on the
  input's page. The phone and the scrolling bar (F1-3) and the chip look (F1-4 B) are not drawn:
  the bar is the caller's, and the chip was not chosen.

**F4 as built (2026-12-23).** Built as approved (F4-1 A, F4-2 A, F4-3 A, F4-4 none), with one
change of name. The segment-aware match is core's `currentLink(targets, current, match)`, which the
link door's current marking (issue 202) added first: `match` is `'exact'` by default, the root and
a route object match exactly only, a fragment and a trailing slash are ignored, the longest destination
wins, and of two equal ones the earlier one whose query the path holds, else the earlier. The page's `currentLink(items, path, { match })`
is therefore the thin adapter `currentLinkItem(items, path, { match })` in core's `linkBar.ts`: it
reads the items' `to`, hands them to `currentLink`, defaults `match` to `'prefix'` (a bar marks the
section a page is in) and gives back the item's `value` for `modelValue` (`value` in React). No
class string and no pairing changed. Both playgrounds draw the record page and the top bar on the
Tabs page over paths that exist nowhere (a stand-in door whose `navigate` writes the path,
`onNavigate` in React). The usage example of Tabs is unchanged: a family has one, and the helper's
entry is in the functions reference.

### Stage 18, F2: the flush card, as built (issue 197, 2026-12-23)

**Status: built in both packages**, with the owner's approved choices F2-1 to F2-3. `Card` takes
`flush` (a boolean, `data-flush` on the root, written empty and only when set). `CardHeader` and
`CardContent` read it through the card's group, `CardFooter` is unchanged, and a bare child
(a flush `DataTable`, a list) runs to the edges, clipped by the card's `overflow-hidden` and
`rounded-xl`. Both suites compile the strings the parts draw and read the rules that come out. The
Card docblock says that the table's top rule is the only line under the header, so a header takes no
`border-b`.

**The contract.** No new pairing, as the page says; the flush table's rule, header row and cells are
the entries the page names.

**Deviation from the page's class strings: the root's two rules are written twice.** The page
puts `data-flush:gap-0 data-flush:py-0` on the root and says they win for `size="sm"` by being
written after the size rules. Compiled with the workspace's Tailwind (4.3.5) the order is the other
one: `[data-flush]` rules come out before `[data-size="sm"]` rules and have the same reach, so a
small flush card kept its `py-3 gap-3`. The root therefore also carries
`data-[size=sm]:data-flush:gap-0 data-[size=sm]:data-flush:py-0`, a compound attribute rule that
is stronger whatever the order. The header and content strings are the page's, with the small
size's compound rule (`group-data-[size=sm]/card:group-data-flush/card:…`) already stronger. The
content's small-size values are `pb-3` and `first:pt-3`, as the page's "and 3 under size=sm" says.

**Open edge.** The group is the card, so a card that is not flush, nested in a flush one, draws
the outer card's flush room in its header and content on top of its own, as a nested card reads the
outer card's size today; and a flush card inside a small card takes the small header and content
padding. Not changed, and both docblocks say it. `SettingsCard` (React) omits `flush` from its
props, where it would be a no-op; the Vue one does not declare it.

**Playgrounds.** Both card pages draw the page's four scenes in a block "A flush card" (a table with
a header and a footer, a list with no footer, a table alone, content before a table), with the
bicycle workshop's parts and mechanics. The usage examples stay as they were: `flush` is optional
and the family is not meaningless without it.

## Stage 18: the solid destructive button, as built (`stage-18-compact-fields-flush-card-solid-destructive-link-bar.html`, F3, 2026-12-23)

**Status: built in both packages on 2026-12-23**, issue 198, with the owner's approved choices F3-1
to F3-6 and F3-5 option A. `Button` takes a ninth variant, `destructive-solid`: `bg-destructive
text-background hover:bg-[color-mix(in_srgb,var(--destructive)_90%,var(--foreground))]`, the page's
colour with its operands written the other way round (below), with the base recipe's ring, invalid edge and fade. The wash variant's hover is the solid
rest (`hover:bg-destructive hover:text-background`), `warning`'s a solid `--warning` under
`--warning-foreground`, and `ConfirmDialog` with `tone="danger"` draws its confirm button with the
solid variant, and so does every caller of it with that tone, the dialog's discard question
included. A disabled-with-a-reason button of the new variant halves its fill and ink
(`bg-destructive/50 text-background/50`, and the hover restated at half), and the two wash variants'
faded hover restates the faded ink as well, because their hover now changes the ink.

**The contract.** The five hover entries of the two wash variants go (the destructive hover's two,
recorded at 3.58-4.68, and the warning hover's three), and the new pairing is the last of `pairs`:
`--background` on 10% `--foreground` over `--destructive`, enforced at 4.5:1, reading 5.81 7.52 7.45
6.83 6.54 8.04 in house order on the gate's pair path, the page's figures. The hovered fill against
the page and a panel, which the page measures and names no entry for, is two new enforced
indicators, the mix spelled as the ink (`--foreground` at 0.1 over `--destructive`) against
`--background` and `--popover`: 5.81 7.52 7.45 6.83 6.54 8.04 and 5.81 6.81 7.45 6.31 6.54 7.35.
The resting pair (the urgent count's), the warning pair, the fill's `--destructive` and `--warning`
indicators against the page and the panel, and the ring's against both name the button as a site.
`pairs` goes from 114 to 110 and `indicators` from 136 to 138.

**Deviations from the page.**

- The page's hover strings for option A and for warning are bare `hover:` utilities; as built they
  are also restated under `dark:` (`dark:hover:bg-destructive`, `dark:hover:bg-warning`, in place of
  the `/30` washes). Both variants keep `dark:bg-*/10`, which ties with a bare `hover:` fill on
  specificity and is emitted after it, so without the restatement a hovered wash button in dark kept
  its 10% wash under `--background` ink. `buttonCascade.test.*` compiles the strings and resolves
  both modes.
- The page's comment beside the new variant names `dark:aria-invalid:border-destructive`; the base
  already carries it, so the variant's string does not repeat it.
- The hover's operands are swapped: the page writes `color-mix(in_srgb,var(--foreground)_10%,
var(--destructive))`, as built it is `color-mix(in_srgb,var(--destructive)_90%,var(--foreground))`,
  the same sRGB colour. Tailwind emits an arbitrary `color-mix()` fill twice, a fallback of its first
  colour and the mix behind `@supports (color: color-mix(in lab, red, red))`; with the page's order
  a browser that cannot read `color-mix()` drew the hovered button as `--background` on
  `--foreground`, and with the swap it draws the resting `--destructive`, so the fallback is the
  solid rest. The contract entry and the figures are unchanged (5.81 at worst), and the cascade
  suites resolve the swapped string.
- The playground draws the page's scenes in one block on the button page: the solid variant with
  a glyph, plain, disabled and at `sm`; a panel with the wash's "Remove parts" beside the solid
  "Delete job"; and a danger confirmation opened from an outline button. The focused and hovered
  states are left to the pointer and the keyboard, as the page's other demos are.

## Stage 19: a dialog's note, a phone tab bar, a range band, a map of many points (`stage-19-note-tab-bar-range-band-map.html`, 2026-12-23)

**Status: approved by the owner on 2026-12-23, with every recommendation the page prints. T1 is
built (below); the rest of the page is not built yet.** Four pieces of work, each with its choices numbered on the page and the
approved one first in each.

- **T1, a note on the confirm dialog** (issue 203). `note: string | readonly string[]` on
  `ConfirmDialog`, one paragraph per string in `data-slot="confirm-dialog-note"`, drawn after the
  warning and before the error, in the description's `--muted-foreground` at 12px behind a 14px
  info glyph in the same ink. It takes no tone. The dialog's sr-only description becomes the
  description, the warning and the note, in the order drawn (T1-4 D2), which also describes the
  warning for the first time. No new pairing: the forty-first of `pairs` and the forty-sixth of
  `indicators`, 4.73 and 4.74 at worst (kingfisher light).
- **T2, a tab bar for phones** (issue 204). `NavTabBar`, a part of the `nav` family: `items`, three
  to five `NavNode` rows, and `more`, the rest of the nodes, sections included, which a last "More"
  entry opens in the dialog family's sheet drawn by a `NavSidebar` column. The current entry
  matches `current` and carries `aria-current="page"`; a count is the column's count pill at the
  icon's top end. The bar is the column's `--sidebar` ground, so every pairing it draws is an entry
  already (the current ink on its `--sidebar-accent` pill 5.11, the `--accent-base` bar 3.12 and
  the inset ring 3.12, all noix light at worst); one new recorded indicator, the sheet's handle,
  `--border` against `--sidebar` at 1.20-1.43. A `tab-bar` slot on `FrameSidebar` draws it in the
  frame's flow below `md` (`hideFrom`), and `--brix-nav-tab-bar-height` (3.5rem, 4rem at the
  touch size) serves a bar placed `fixed` at layer 30 outside a frame. Entries are 56px high, 64px
  at the touch size; the bottom safe area is padding under the cells. The accent sets are not
  measured against the bar, as they are not against the column (kingfisher's amber `--accent-base`
  reads 2.91 there, invariant 3).
- **T3, a range band on the line chart** (issue 205). `range: { low, high }` on a `LineSeries`,
  drawn as a 14% wash of the series' role in both modes, under the grid, with the line in the
  casing the area already brings, so the line keeps the card the `series` entry measures (without
  it `--series-5` would read 2.64 on its band in every light mode). Five new recorded indicators,
  one per series role, the band against `--card`, 1.14-1.48. A range beside `area` wins and the
  area is ignored. The readout puts the low and the high under the value in `--muted-foreground`;
  three new label keys (`lineChartRange`, `lineChartReadoutRange`, `lineChartSummaryRange`) word the
  readout, the status line and the summary. A band over a threshold band, and two bands
  overlapping, are washes over washes and would go to `docs/residuals.md`.
- **T4, a map of many points** (issue 206). `PointMap`, a new family behind its own door
  (`point-map`) with `leaflet` as the optional peer, as `location-map`. `points` carry a state tone
  or a colour tone and an optional `status`. Each marker is the location map's pin with its body in
  the tone's dot fill and a glyph per state tone in `--background`, so the tone never rests on
  colour alone; its two-tone edge holds at least 3.91 over any tile, and the body is always read
  against its `--background` edge, the status dot's page entries (4.74 at worst). The markers are
  one tab stop beside the map's own, roving in the caller's `points` order and clamping; Enter
  opens a non-modal popup on `--popover` and reports `select`. The view fits the points on first
  draw and on `fit()` or the plate's "Show all", never by itself. No clustering in this stage: the
  library does it only through a second optional peer.

The approved choices, numbered on the page: T1-1 to T1-4, T2-1 to T2-6, T3-1 to T3-4 and T4-1 to
T4-6. When the page was approved no contract entry, label, class string or component existed for
any of them; the entries, labels and residuals named above are what the build adds. T1, T2, T3
and T4 are built, and their as-built notes follow this section's list.

### Stage 19, T3: the range band on the line chart, as built (issue 205, 2026-12-24)

**Status: built in both packages**, with the owner's approved choices T3-1 A (14% in both modes),
T3-2 (no edges), T3-3 (the range wins over an area) and T3-4 A (the range under the value).
`LineSeries` takes `range?: { low: (number | null)[]; high: (number | null)[] }`, padded with
gaps like `values`. The band is drawn by a private plugin of the family (`brixRange`,
`lineChartPlugins.ts`, the same file in both packages) in chart.js's `beforeDraw`, the hook the
area's filler uses, so it sits under the grid; it is clipped to the plot. The readout's second
line is the page's `READOUT_RANGE` (`text-muted-foreground col-start-2 col-span-2 -mt-[3px]
tabular-nums`, `data-slot="line-chart-readout-range"`), and the legend's swatch draws the page's
14 x 10 band (`data-slot="line-chart-series-range"`) behind the 2.5px line of a shown series. The
three keys are in core's chart slice and in all six catalogues: `lineChartRange` ("{low} to
{high}", the unit once after it), `lineChartReadoutRange` ("{label} {value}, {range}") and
`lineChartSummaryRange` ("{summary}; a range is shown for {series}", the series joined by
`Intl.ListFormat` in the chart's locale).

**The contract.** The five recorded indicators the page names, the hundred-and-thirty-ninth to
the hundred-and-forty-third of `indicators`, appended after the entries already there: each
series role at 14% over `--card`, read against the card, not enforced. In house order (kingfisher light, kingfisher dark, graphite
light, graphite dark, noix light, noix dark) `--series-1` reads 1.35 1.14 1.35 1.15 1.35 1.14,
`--series-2` 1.28 1.21 1.28 1.22 1.28 1.22, `--series-3` 1.24 1.29 1.24 1.30 1.24 1.30,
`--series-4` 1.19 1.36 1.19 1.39 1.19 1.37 and `--series-5` 1.15 1.46 1.15 1.48 1.15 1.47, so
1.14-1.48 together, as the page says. The reused entries name the band as a site: the forty-first
of `pairs` (the readout's range line), the sixty-eighth (the readout's value), the fifty-first and
fifty-second (the threshold labels on their plates) and the threshold lines' and the crosshair's
indicators on a card (in their casing). The `series` entry has no site field and is unchanged.

**Deviations from the page, and what it left open.** None in a pixel. What the page does not show:

- **The value axis takes the band's reach in as suggested ends.** chart.js reads only the lines'
  values, so the lows and highs of the shown ranges are handed to the y scale as `suggestedMin`
  and `suggestedMax` (with the thresholds' room, where there are thresholds). A range takes no zero
  in, where an area does.
- **A timestamp alone between gaps takes no band**, as the page's drawing does; a range with no two
  places in a row that have both a low and a high is not drawn at all, and then the readout, the
  status line, the summary, the legend and the casing do not mention it either.
- **The readout writes no range where the low or the high is a gap** at the crosshair, and the
  status line then says the value alone. A range without a value still draws its band, and a value
  of `–` keeps its range line.
- **A chart whose values are all gaps but whose range draws a band is not empty**: it draws the
  band, where before a chart with no value showed its empty state.
- **A caller's `summary` replaces the clause too**, as it replaces the computed summary.

**Playgrounds.** Both chart pages draw the page's three scenes in a block "A range band" after the
area's: the front bay alone, the two bays overlapping with the warning band above 26 °C, and the
same chart with the back bay hidden. The back bay's bucket at 16:00 is a gap, so the scenes show
the band's break. The view suites pin the swatches, the hidden series and the summary's clause. The
usage examples are unchanged: `range` is optional and the family is not meaningless without it.

### Stage 19, T1: the confirm dialog's note, as built (issue 203, 2026-12-24)

**Status: built in both packages on 2026-12-24**, issue 203, with the owner's approved choices T1-1 A,
T1-2 P3, T1-3 B and T1-4 D2. `ConfirmDialog` takes `note: string | readonly string[]`: one
paragraph per string in `data-slot="confirm-dialog-note"`, after the warning and before the refusal,
in `text-muted-foreground grid grid-cols-[14px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs
leading-[1.45]` behind the info glyph (`row-span-full mt-0.5 size-3.5`, `aria-hidden`), each line
`col-start-2`. It takes no tone. The dialog's screen-reader description is the description, the
warning and the note joined with a space in the order drawn, else the title.

**The contract.** No new entry: the note's ink is the secondary ink on a popover (the forty-first of
`pairs`, 4.73 at worst, kingfisher light) and its glyph that ink against `--popover` (the
forty-sixth of `indicators`, 4.74), and both sites now name `confirm-dialog/ConfirmDialog.vue`.

**Deviations from the page.**

- An empty string inside a list draws no paragraph either, and a note whose every string is empty
  draws no block at all; the page names only the empty string and the empty list.
- The page names the note's pair the forty-third of `pairs`. It is the forty-first
  (`--muted-foreground` on `--popover`); the forty-third is `--background` on a solid `--destructive`.
- The page's glyph is a lucide `Info`; as built it is the family's own `InfoIcon` from `icon/`.
- The page's slot variant of T1-1 B (a link in the note) was not chosen and is not built.
- The playground draws the page's first two scenes (the session with one note, the second factor
  with a list of two) in a block of the states section, and the measured open state, the danger
  dialog with a refusal, carries a note too, so the contrast instrument reads it on its panel.
  The page's look and position alternatives are not drawn.

### Stage 19, T2: the phone tab bar, as built (issue 204, 2026-12-24)

**Status: built in both packages on 2026-12-24**, issue 204, with every approved choice T2-1 to
T2-6. `NavTabBar` in both packages, `FrameSidebar`'s `tab-bar` slot (React
`tabBar`) and `--brix-nav-tab-bar-height`, with the page's class strings and figures. Where the build
differs from the page, or adds what the page does not say:

- **Three strings the page does not list.** The entries sit in a list (`NAV_TAB_LIST`, a `<ul>`, and
  `NAV_TAB_ITEM`, each `<li>`), because the page's markup is a landmark holding a list; and
  `NAV_TAB` carries `cursor-pointer`, since an entry without `to` is a `<button>`.
- **The resting glyph is faded, not the pill.** `NAV_TAB_PILL_REST` is `[&>svg]:opacity-[0.72]`
  rather than the column's rest class on the pill, so the count pill inside it keeps its full ink
  and its gated pairing.
- **More is described, not renamed.** Its waiting words (`navMenuWaiting` with the sheet's total)
  are an `aria-describedby` span, as the page says, where `NavMenuButton` puts them in its name.
  More's dot takes the danger tone when any count in the sheet is danger (core's new
  `navCountTone`), and More takes the current look and `data-current`, never `aria-current`, when
  the current page is in its sheet: the sheet's row carries it.
- **Where it sits.** The bar knows it is in the frame's slot through a private provider round the
  slot; anywhere else it is `fixed` on layer 30. The slot's row is the frame's last, after the
  footer, and in `scroll="document"` it is `sticky bottom-0 z-30`.
- **A followed row closes the sheet.** `NavSidebar` now passes an enclosing follow handler on when
  it is not itself a closing drawer, so the sheet's column closes the sheet as a drawer closes
  itself; a modified press does not.
- **The touch size.** `--brix-nav-tab-bar-height` is 3.5rem in the wiring, in `:where(:root,
:host)`, and 4rem under `[data-brix-control-size='touch']` set where the attribute is: the one
  rule in `control-size.css` without a descendant step and a slot, pinned by name. The entries
  declare the 48px floor there; their labels are 12px and the pill 64 x 32 with a 24px glyph. The
  sheet's rows are 44px at the normal size and the navigation rows' 48px at the touch size.
- **The height carries a fallback.** `NAV_TAB_BAR` reads
  `var(--brix-nav-tab-bar-height,3.5rem)`, where the page writes no fallback, so a bar drawn
  without the tokens wiring keeps its normal height (and the packages' role check, which reads a
  bare `var()` as a role, passes it as it passes the frame's bar height).
- **The touch scene marks Parts current rather than focused.** The page's touch scene focuses
  Parts; a static playground scene cannot hold a focus, so it makes Parts the current entry.
- **Not enforced.** Three to five entries is documented, not checked; a `section` or a group in
  `items` is not drawn in the bar.

### Stage 19, T4: the map of many points, as built (issue 206, 2026-12-24)

**Status: built in both packages**, with the owner's approved choices T4-1 to T4-6. `PointMap` is a
new family behind the `point-map` door in both packages, with `leaflet` the optional peer it shares
with `location-map`; core holds the frame (`pointMapFrame`, `POINT_MAP_ONE_ZOOM`,
`POINT_MAP_EMPTY_ZOOM`) and the label slice (`POINT_MAP_LABELS`).

**The contract.** No new entry, as the page says. The sites the page names were added to the
entries that hold them: the five state bodies and the untoned body against `--background`, the
recipe's ring against its gap and against `--popover`, the popup's title, status words and link on
`--popover`, its status dots against `--popover`, the empty plate's `--foreground` on
`--background`, and the location map's box edge and loading lines.

**Deviations from the page.**

- **The loader is the location map's.** The door has no `loadMap` of its own: it imports
  `location-map/loadMap.ts` (and in React `location-map/useLeafletMap.ts`), so the one module that
  names the library's code stays one. The location map's driver gained `fit`, `show` and `panBy`
  for it, and its library type `fitBounds` and `panBy`; the location map draws nothing new.
- **`z-10`, not `z-[1]`.** The open marker is raised with `z-10` inside the markers' own `isolate`
  layer, because the stacking scale (ADR 0018) has no layer 1 and its test refuses one.
- **No `pointMapClose`.** The close button reads the existing common `close` word ("Close"), which
  the slice names, rather than a second key with the same English.
- **Fit padding.** The page's room for a pin is 40px above and 24px at the sides; the foot takes
  24px too, and a fit never zooms in past 15, the zoom one point opens at, so two points a street
  apart do not fill the box.
- **The popup is kept inside the box by panning the map**, once, as it opens; the page says "kept
  inside the box" without saying how.
- **The glyphs are drawn inline**, as the pin is: no icon was added.
- **The popup's ring gap is `--background`**, the house recipe's `ring-offset-background`, not the
  page's `--popover`: the close button's and a slot link's ring sit on a page-coloured seam inside
  the popup, the recipe's known deviation (the shipped themes bind the two to one value in light).
- **A refused colour draws the untoned pin** (the location map's `--primary` body), where the badge,
  the chip and the status dot fall back to the neutral tone: a neutral marker would carry the ring
  glyph and say "neutral", which the caller did not ask for.
- **The strings carry their place.** `POINT_MAP_MARKER` is `LOCATION_MAP_MARKER`'s classes
  written out with the page's `cursor-pointer outline-none` after them, one constant in the
  family's own file. The popup adds `absolute z-20 -translate-x-1/2
-translate-y-[calc(100%+50px)] leading-[1.4]` to the page's panel look, which places it above
  its marker's head, and the empty plate adds the centring (`absolute top-1/2 left-1/2 grid
max-w-[80%] -translate-x-1/2 -translate-y-1/2 justify-items-center gap-1.5 text-center`). Both
  layers are ADR 0018's by meaning, inside the map's `isolate` box: `z-10` is layering inside one
  component (the open marker over the others), `z-20` a panel anchored inside the page.

**What is left.** In `docs/residuals.md`, "Point map": no clustering, the popup's place unseen in a
browser, the colour tone measured at run time only, points across the date line, the markers' touch
size and the arrows that ignore the reading direction.

**Playgrounds.** Both point map pages draw the page's scenes: the five vans and the pick-up point
(the popup opens on a press, with the page's job line and link), the marker legend, one point at zoom
15, no points at zoom 3 with the plate, and tiles that cannot be drawn; and a button that calls
`fit()`. The page's open popup is a declared open state on both pages ("Van 3's popup open", a
press on its marker), so the walk reads the popup's pairings on `--popover`; the focused marker is
reached by Tab only, because a script's focus sets no `:focus-visible`.

## Stage 20: a sortable tree for page content (`stage-20-sortable-tree.html`, 2026-12-24)

**Status: approved by the owner on 2026-12-24, with every recommendation the page prints. Built
as S1 (below, "as built").** One piece of work, S1
(issue 208), with its choices numbered on the page and the recommended one first in each.

- **S1-1, the home.** A new family, `SortableTree` (`sortable-tree/`, in the barrel), on page
  ground, recommended over `TreeNav` with a page surface (every nav row string names a sidebar
  role, and the rows are links with one aria-hidden kebab and no selection), over the data table's
  tree rows made movable (a carry inside a `treegrid` whose arrows already walk cells; right for a
  tree with columns, and a later piece then) and over a nested `SortableGroup`, which ADR 0043
  closes. The new family reuses core's `treeNavMove.ts` whole: the places, the keys, the pointer's
  quarters, the sub-tree a row cannot go into and the carry's words.
- **S1-2, core.** The move logic moves to a neutral `treeMove.ts` (`moveTreeRow`, `treeCarryKey`,
  `treePointerPlace`, `treeSubtree`, `treeCarryWords`), and `treeNavMove.ts` re-exports each under
  its shipped name, so `TreeNav` and its callers change nothing; the other way imports the
  `treeNav*` names as they ship.
- **S1-4 to S1-6, the role and the keys.** `role="tree"` with a roving `tabindex`, the fourth
  "Keyboard ends" pattern as `TreeNav` draws it; the row's buttons are `aria-hidden` pointer targets
  with `tabindex="-1"`, each mirrored as a row of the row's menu (Shift+F10, the ContextMenu key,
  the kebab on a phone), "Move" first. Space lifts and Enter selects, as on the calendar and the
  timeline, except inside a running type-ahead prefix, where Space stays a character. The carry is
  `TreeNav`'s, with its depth axis, ArrowRight going into the row above, a leaf included. A pointer
  drags by the sortable list's grip only, which is no tab stop; a lock in its place means the row
  cannot be lifted, and it still takes rows beside it and into it, as core's places stand. Where
  there is no hover, and below `sm`, TreeNav's kebab (`aria-hidden`, no tab stop) opens the menu;
  a screen reader on a touch screen still has no way to it, TreeNav's gap too, for
  `docs/residuals.md`.
- **S1-7, the selection.** One selected row (`selected`, a key or `null`), drawn as the message
  list's active row: the opaque `--muted` and a 3px `--primary` bar, the second value turning
  `--foreground` (4.34 in `--muted-foreground` in kingfisher light otherwise). A 10% `--primary`
  wash is rejected because it is the "into" mark's fill.
- **S1-8, into a leaf.** The "into" mark (`TREE_NAV_ROW_DROP` restated: a 10% `--primary` wash in a
  2px dashed `--primary` edge, inset) on a leaf's middle half, as core's quarters read it, and the
  keyboard's ArrowRight; no row ever draws an empty slot. A drop line one level in, read from the
  pointer's x, is drawn and not recommended.
- **S1-9, the answer.** `TreeNav`'s answered `onMove` (`{ key, parentKey, index, row, from }`,
  answered with a boolean, a reason or a promise of one), and, because a page has room for it, a
  busy row drawn at its new place with `aria-busy` and the Spinner while a promise waits, and
  `SORTABLE_REFUSAL`'s line under the tree for 6 seconds when a reason puts the row back. The
  caller checks a cycle on its side as well; the tree never offers a row's own sub-tree.
- **S1-13, a shut row under a pointer drag** does not open, as `TreeNav`'s own drag does not; the
  other way wires TreeNav's 700 ms hover-open into the move.
- **S1-10 to S1-12.** 20px a level from a 4px start, capped at `indentLimit` (8), no guide lines;
  below `sm` the actions fold into the kebab, rows 44px and buttons 36px at the touch size; an
  empty tree draws one line in `SORTABLE_EMPTY`'s look ("Nothing here yet.") or the caller's
  `empty` slot.

**The contract.** Two new indicators, enforced at 3:1: the chevron, handle and action glyphs on a
row that carries the "into" mark, `--muted-foreground` against the 10% `--primary` wash, spelled
the wash as the ink and the glyph as the ground, over `--background` (4.00 6.47 4.76 6.72 4.81 7.18
in house order) and over `--card` (4.00 5.59 4.76 6.13 4.81 6.44), kingfisher light the thinnest;
they would be the next two of `indicators` (the hundred-and-thirty-seventh and
hundred-and-thirty-eighth of today's 136, later if stage 19's six pending indicators land first),
and `pairs` stays at 114. A danger action's glyph is `--muted-foreground` at rest and
`--destructive` only on its own hovered `--muted` fill (4.50 at worst, kingfisher light), so it
never sits in `--destructive` on a wash that has no entry. Every other pairing is an entry already and would name the family as a site;
the page lists them with their ordinals. The inset focus ring on a marked row reads 2.85 in noix
light (the recorded hundred-and-twenty-first and hundred-and-twenty-second of `indicators`, the
data table's drop mark), under 3:1, and travels with the owner's ring bundle. The second value on
the "into" wash would read 4.00 in kingfisher light, so it turns `--foreground` there.

**What the build would add beyond the page.** Four label keys in all six catalogues
(`sortableTree`, `sortableTreeMoving`, `sortableTreeHintInto`, `sortableTreeEmpty`), the carry's
sentences shared with `TreeNav` through `labels/common.ts`; the tree as a new kind of inset focus
ring in the control-state recipe (the row, `ring-2 ring-inset ring-ring`, for the navigation row's
reason: rows sit edge to edge with a 1px gap); and the family named in the carried-item paragraph
of "Keyboard ends".

### Stage 20, S1: the sortable tree, as built (issue 208, 2026-12-24)

**Status: built in both packages**, with every recommendation the page prints. `SortableTree` is in
the barrel of both packages with the types `SortableTreeNode`, `SortableTreeAction`,
`SortableTreeMoveRequest`, `SortableTreeMoveAnswer` and `SortableTreeRowEndProps`. Core holds the
move logic in `treeMove.ts` (`moveTreeRow`, `treeCarryHome`, `treeCarryResolve`, `treeCarryKey`,
`treeCarryWords`, `treePointerPlace`, `treeSubtree`, the types and a `TreeMoveNode`), and
`treeNavMove.ts` re-exports every one under its shipped `treeNav` name, the same functions. The
carry's sentences moved to `labels/common.ts` with their keys and words unchanged; the four new
keys are in all six catalogues.

**The contract.** The two new indicators are the hundred-and-forty-fifth and hundred-and-forty-sixth
of `indicators` (144 when the family was rebased onto stage 19's tab bar and point map, 138 when the
build began, not the page's 136), and `pairs` stays at 110 (not the page's 114): the page counted a
contract with stage 19's pending entries in it. Every reused entry
the page names, found by its spelling rather than its ordinal, names the family as a site.

**Deviations from the page's class strings.**

- **The indent is written inline, not through `--sortable-tree-depth`.** A row's
  `ps-[calc(4px+var(--sortable-tree-depth)*20px)]` and the drop line's
  `start-[calc(8px+var(--sortable-tree-depth)*20px)]` name a custom property the token contract
  does not define, which `portability.test.ts` refuses in both packages. So the row carries
  `padding-inline-start` and the line `inset-inline-start` in its `style`, from
  `sortableTreeIndent(depth)` and `sortableTreeLineStart(depth)` (the same figures: 4px and 8px
  plus 20px a level), and the line takes the depth of the row it is placed against, also where an
  `after` edge is drawn under that row's last drawn descendant. The data table writes its tree
  indent inline the same way.
- `SORTABLE_TREE_DROP` writes `end-1` where `SORTABLE_DROP` writes `inset-x-1`, because the start
  is the inline one above and `inset-x-1` would set it too.
- `SORTABLE_TREE_FIXED` is 20px wide (`w-5`), where `SORTABLE_FIXED` is 24px, so that a locked
  row's label lines up with a movable row's under the 20px handle the page draws.
- `SORTABLE_TREE_TOGGLE` is `TREE_NAV_TOGGLE` at `size-4` without its `-me-1`, which tightens the
  navigation row's wider gap and is not wanted on the tree's `gap-1.5`.
- The page names the fold and the kebab and writes no string for them. As built the actions are
  folded by `SORTABLE_TREE_ACTIONS_FOLD` (`max-sm:hidden [@media(hover:none)]:hidden`), and the
  kebab is `SORTABLE_TREE_MORE`, the action's look behind `hidden … max-sm:grid
[@media(hover:none)]:grid`. An action button carries `disabled:opacity-50` as well, for
  `disabled`, and the action's `label` as its `title`.
- The Spinner sits in a `SORTABLE_TREE_SPIN` box (`grid size-7 shrink-0 place-items-center`), the
  action's box, so a busy row's end keeps its width.

**Behaviour the page leaves open, as built.**

- **Opening on a carry.** A keyboard carry into a shut row or a leaf opens it through the `open`
  model, so the carried row stays in sight, and a held key never opens one. A cancel or a refusal
  shuts every row the carry opened. A kept drop shuts the ones the row does not end in: its new
  parent and that parent's ancestors stay open.
- **The indent cap.** `indentLimit` counts levels drawn with an indent: a row's depth is
  `min(level - 1, indentLimit - 1)`, so the default 8 indents up to seven steps (144px past the 4px
  start), and a deeper row is drawn at that depth.
- **Without `onMove`.** Nothing is movable whatever `movable` says: no handle, no lock, no Space
  lift and no "Move", because nothing could keep a move.
- **An empty tree.** Its line, or the caller's `empty`, is drawn after the `role="tree"` element
  rather than in it, because a tree holds treeitems only.
- **An action button.** A press on it does not take the focus (`pointerdown` is prevented), and the
  row is focused before the action's `onSelect` runs, so the row is the opener a dialog gives the
  focus back to.

The row menu is named "Actions for {label}" (`sortableTree`).
The hint bar's Space key is the sortable list's word (`sortableListKeySpace`). At the touch size
(`control-size.css`) the row is 44px and the buttons and the kebab 36px; the handle and the chevron
keep their box. The usage examples draw no actions, because neither package exports a glyph for
them.

**Playgrounds.** Both family pages draw the page's scenes that can be drawn live: the tree on the
page with its buttons and the locked Tools, in a card, right to left, a caller that refuses a move
into Brakes with its reason, a caller that answers after 1.5 seconds, an empty tree, the storage
areas at 360px and the touch size, and a tree in a form. A carry, a drag and the "into" mark are
the live trees' own.

## Stage 21: the recurrence builder and timeline days (`stage-21-recurrence-timeline.html`, 2026-12-24)

**Status: approved by the owner on 2026-12-24, with every recommendation the page prints.
R and T are built ("Stage 21, R" and "Stage 21, T", below).** Two pieces of work, R (issue 219)
and T (issue 220), each with its choices numbered on the page and the recommended one first.

**R, the recurrence builder.** The builder's monthly and yearly rows offer only the start's own
choices today, so a rule on another weekday (the last Friday with a Tuesday start) cannot be built
and a stored one is kept as text. And `preview` lists the dates the browser expands, which a
caller whose own service computes them can disagree with.

- **R-1 A, the monthly row.** Two options, as the rule has two kinds: "On day 26" and "On the
  [place] [weekday]", the two selects drawn under the option while it is chosen, a `role="group"`
  named by the option's label and each select by `aria-label`, the cron builder's "At" row. They
  open on the start's own place and weekday. A pattern the start is not on draws the weekly row's
  off-start note. B adds a fourth option, "On another weekday"; C puts a segmented choice of the
  kind before the selects.
- **R-2 A, the yearly row.** The same row with a third select, the month. This reverses the
  2026-12-22 note that left the month to the start: `parseRecurrence`, `recurrenceOffStart` and
  `followStart` drop the assumption that a monthly or yearly rule holds its start. `followStart`
  then moves only a place that was the old start's own. B frees the place and weekday only.
- **R-3 A, the working day.** "Weekday (Monday to Friday)" ends the weekday select after a
  separator, at any place, read and written as `BYDAY=MO,TU,WE,TH,FR;BYSETPOS=n` (1 to 4, or -1).
  B keeps it to "last", as today.
- **R-4 A, the caller's dates.** A prop, `occurrences`: the dates to list, in the shape the field
  already lists, each with an optional `badge`. Given, the field expands nothing; a date is
  excluded when `exdates` names it, as today, so the caller lists its excluded dates too.
  `occurrencesLimited` draws the limit line. A kept rule lists the caller's dates too. B is an
  `expand` function the field awaits, C a slot for the whole list.
- **R-5 A, while the caller fetches.** `occurrencesPending` keeps the old dates at full ink with
  their boxes disabled (`opacity-50`, the control alone), "Updating the dates…" beside a spinner
  in the count's place and `aria-busy` on the group; `occurrencesError` draws "The dates could not
  be listed." with "Try again" (`occurrences-retry`, React `onOccurrencesRetry`). B replaces the
  list with the waiting line.
- **R-6, the day of the month**, stays the start's day in this stage.

**T, timeline days, on the availability grid's terms.** A row's window and a block's times are
`'HH:MM'` on one unnamed day, so a window from 18:00 to 08:00, a test through the night and the
night the clocks go back cannot be said. The page's first draft drew its own axis and head; on the
owner's word ("match the mockup to the grid") it now takes the availability grid's wherever the
timeline can.

- **T-1 A, the time.** The grid's: instants (ISO with an offset, or epoch ms) read in
  `timeZone`, written back by core's `availabilityInstant` with the zone's offset then. `'HH:MM'`
  stays today's one-day form on today's own axis. B reads an end before its start as the next
  day; C takes zone-less wall date-times.
- **T-2 A, the axis.** The grid's core axis, with one shared change. `AvailabilityAxis` carries
  each day's position and drawn instants (`starts`, `bounds`), so each day is as long as it really
  is, and a second constructor, `availabilityRunAxis(start, end, timeZone)`, builds one run of hours
  across days on the same type. The pieces, hour marks, instants and ranges are then the grid's
  functions; no `timelineInstantAxis`. **What it changes for the grid:** only a day the clocks change
  inside its shown hours (in Europe, hours that include 02:00 to 03:00). That day is drawn 60 minutes
  wider or narrower instead of being cut at its last drawn minute or left with an empty hour, and
  every later day moves by that much. A block or the range in the repeated hour is drawn where today
  it is cut, and the day rules and day names follow `starts`. A grid with 07:00 to 19:00 draws
  nothing differently, and its hour lines stay right because every real hour is 60 minutes. B is the
  grid's axis as it ships, which cuts the long night and cannot draw a run from Friday 18:00 to
  Saturday 10:00. C is a timeline-only axis (the first draft's).
- **T-3 A, the day's boundary.** The grid's several-day head: 56px, with the day's name on its own
  line (`AVAILABILITY_DAY_LABEL`, the grid's `dayName`) and the hours under it at 40px an hour. It
  takes the grid's hour lines (`AVAILABILITY_TIMELINE`), its 2px day rule and its 18px of room at
  each end. One day keeps the grid's 44px head at 56px an hour. B draws no day line, only the rule
  and 00:00 in bold.
- **T-4 A, the name column.** The grid's sticky name column (`AVAILABILITY_NAME`, at 160px) over
  the timeline, and the grid's scroller with its `scroll-padding-inline`. The day's name stands at
  its day's start, as in the grid. B also sticks the day's name (the first draft's).
- **T-5 A, a block over midnight.** The grid's pieces joined where they meet at a midnight: one
  block over the rule, its time plain, its name saying both days. B draws the pieces as the grid
  does.
- **T-6 A, the hours the clocks change.** The grid's rule for the skipped hour (no label, no
  width). With the shared axis drawing the repeated hour, both its labels and a time inside it
  carry the zone's short name ("02:00 GMT+2", "02:00 GMT+1"), in both families, which
  `availabilityHourMarks` supports with a `repeat` on the hour's two marks. B is the grid's rule as
  it ships: one label, plain times, "02:30–02:30".
- **T-7 A, the zone.** The grid's "Times in {zone}" line (`AVAILABILITY_ZONE`,
  `availabilityZoneName`) above the box, and in the rows' caption.

**Where the timeline differs from the grid**, one line each:

- **Lanes:** a row grows a lane for each overlapping block (its first lane the grid's 48px),
  because a timeline row holds several blocks.
- **Blocks:** a block keeps a title and a time in a tone's 10% wash, because it is read and edited,
  where the grid's busy fill is a mark.
- **The plate:** a block sits on an opaque `--card` plate (`TIMELINE_ROWS_PLATE`), because the
  grid's hour lines and day rule would otherwise run through a translucent wash. Where one crosses
  it, the danger ink reads **3.69** (kingfisher light) and the info ink **4.03** (noix light), by hand
  and by no entry.
- **One block:** a block is joined across midnight, because it is moved, resized and carried as one
  thing.
- **The name column:** it is 160px, because a row holds no face. It stays beside a scroller on a
  phone, because the grid's phone bar has no titles and nothing to carry.
- **The window:** a row's window keeps the timeline's closed time and edges, because a grid row's
  working hours are a band inside one day.

**Contract.** No new entry for either piece. In the builder: the option's and a select's
`--foreground` on `--popover` (the eighty-seventh of `pairs`) and, in dark, on a 30% `--input`
wash over it (the hundred-and-fifth); the circle and a select's edge `--muted-foreground` against
`--popover` (the forty-sixth of `indicators`), the chosen circle `--primary` against it (the
twenty-fifth), a select's ring against its `--background` gap (the eighty-sixth, 3.28 at worst,
noix light); the list's rows (the sixty-eighth and forty-second of `pairs`) and the highlighted
row's ring, `--ring` against `--accent`, recorded at **2.90** in noix light (the forty-ninth of
`indicators`, the owner's ring bundle); the note (the forty-first of `pairs`) and its `--warning`
glyph (the sixty-sixth of `indicators`). Under the field, the readings the list has drawn since
issue 162, with the waiting words on the count's entries and the spinner on the box's. In the
timeline: the day's name on the twenty-ninth of `pairs`, the hours on the twenty-sixth, the zone
line above the box on the twenty-fifth, the grid's hour lines and day rule on the recorded `--border` entries against `--card` and `--muted` (the
fifth and fourth of `indicators`), and the blocks' tones and rings as today, the rings on a tone's
wash recorded at **2.81 to 2.87** in noix light. Every figure on the page is the gate's maths in
all three themes and both dark preludes, in house order.

### Stage 21, R: the recurrence builder, as built (issue 219, 2026-12-24)

**Status: built in both packages**, with every recommendation the page prints. Core's
`parseRecurrence` reads a monthly or yearly place at any weekday and month, and the working day at
any place (`BYDAY=MO,TU,WE,TH,FR;BYSETPOS=n`, n in 1 to 4 or -1), and still keeps several places,
several months and every part it does not know. `recurrenceOffStart` says a monthly or yearly
pattern the start is not on, and `followStart` moves a place only when it was the old start's own;
a working-day place follows to the new start's own working day where that is the first to fourth.
`RecurrenceListedDate` is a new type of both packages. The eight new label keys are in all six
catalogues.

**The contract.** No new entry: `pairs` stays at 110 and `indicators` at 146. Every entry the page
names, found by its spelling, names the family as a site; the danger badge on the page (the eighth
of `pairs`) had no site at all and now has this one.

**Deviations from the page.**

- **The place's group is named by `aria-label`, not `aria-labelledby`.** The radio group's label
  ids are its own and not reachable from outside, so the group carries the option's sentence as its
  name, the same words.
- **The weekday select is composed from the select's parts**, because `SelectField` draws no
  separator; the place and the month are `SelectField`s at `w-auto`, the weekday's trigger
  `w-auto` too.
- **An eighth key beyond the page's seven, `recurrenceMonthOf` ("of")**, is the word between the weekday and the month
  in the yearly place, drawn `aria-hidden`, because the group's name already says the sentence.
- **The error line's words take a constant of their own**, `RECURRENCE_DATES_ERROR_TEXT`
  (`text-destructive`), inside the page's `RECURRENCE_DATES_ERROR` line, so "Try again" keeps the
  Show more look (`RECURRENCE_DATES_MORE`).
- **A spinner without words.** The page's spinner sits beside the waiting words, so it is drawn
  without its slot (`aria-hidden`, not a live region); the words are the count's, which the group's
  description names.

**Behaviour the page leaves open, as built.**

- **Pending wins over the error**, so a retry shows the waiting look; a failed list draws no
  dates, no count and no Show more, and the group then has no description.
- **The group is drawn while pending or failed** even with no dates to keep. The caller's dates are
  listed for a rule the field keeps as text, never for no repeat, and only under `preview`.
- **"Try again" hands the focus to the group.** The button goes once the caller sets
  `occurrencesPending`, so its press moves the focus to the dates' group, which takes
  `tabindex="-1"` (after `nextTick` in Vue, in a layout effect in React), as Show more moves it to
  the first date it shows. The group is then `aria-busy` with the waiting words as its description.
- **A new `occurrences` array shows the first five again**, as a new list; the field's own list
  keeps "Show more" shown as before. A caller fetching its first list passes `[]` with
  `occurrencesPending` for the waiting look, and each `value` is unique in the list.
- **A caller's badge wins**, `null` included; `occurrenceBadge` is asked only for a date whose
  `badge` is `undefined`.
- **R-6:** a stored `BYMONTHDAY` other than the start's day stays kept.

**Playgrounds.** Both family pages draw the page's scenes: the last Friday from a Tuesday start,
the fourth Thursday of November, the caller's dates with their badges and one excluded, the waiting
list, the failed list on a card with "Try again", a kept rule with the caller's dates, and the
caller's dates on a card right to left. A third declared open state opens the builder on the place
the start is not on.

### Stage 21, T: timeline days, as built (issue 220, 2026-12-24)

**Status: built in both packages**, with every recommendation the page prints. `TimelineRows`
takes `timeZone` and `locale`; a row's window, a block's times and `axis` take an instant (an ISO
string with an offset, or epoch ms) as well as `'HH:MM'`, typed `TimelineTime`. Core adds
`timelineForm`, `timelineRunAxis` and `timelineRunSpan` to `timelineRows.ts`, and to
`availabilityGrid.ts` the axis's `starts` and `bounds`, `availabilityRunAxis`,
`availabilityDayAt`, `availabilityRepeats`, `availabilityZoneShortName` and the hour marks'
`repeat`. `'HH:MM'` draws today's one day exactly as before: the family's suites pass unchanged.

**The shared axis, for the grid.** Each day is as long as it really is, so a day whose shown
hours hold the change is 60 minutes wider or narrower, every later day moves by that much, and the
"cut" the grid drew at the long day's last drawn minute is gone; a place, a range and a key move
now run on one continuous axis. Both grids label the hour that comes twice at both of its starts,
each with the zone's short name on a second line, and a time inside it says the name too. A run
axis's `span`, `first` and `last` are the run's minutes and the start's and end's wall minutes
(`last` is 1440 at a midnight end), so a caller reading them as one day's hours reads a run.

**Deviations and choices the page leaves open.**

- **The form is the first time given**: the axis, else the first row's window, else the first
  block. A time in the other form does not read, as a time that does not parse does today, and no
  warning is drawn (`docs/residuals.md`).
- **The run**, unset `axis`, is the earliest window's start to the latest window's end, out to
  whole hours in the zone; a given `axis` that does not read falls back to it.
- **Four label keys, not three.** The page names `timelineRowsZone`, `timelineRowsBlockDays` and
  `timelineRowsWindowDays`; a window inside one day of a run reads "Fri 18:00–22:00" on the page,
  and the announcements say each time with its day, so `timelineRowsDayTime` (`'{day} {time}'`)
  is the fourth. It composes `timelineRowsWindow`'s start for the one-day window, and stands for
  `{start}` and `{end}` in the carry's sentences, which keep their keys. A row's second line takes
  the short weekday (`calendarText`'s `weekday`), a block's name the day's name (`dayName`).
- **One day of a run** (the night the clocks go forward) keeps today's words: the block's name has
  no days and the second line plain times.
- **No caption.** The rows have none to name the zone in (T-7 says "and in the rows' caption"), so
  the zone is said by the visible line above the box only; a caption would be a new label.
- **Lanes after the first** are today's 40px, so the first lane is 48px (6px above a 36px block
  and 6px under the last lane) and each further one adds 40px. A block keeps 1px from its
  neighbours and the rules (`calc(pc + 1px)`, `calc(pc - 2px)`), the page's geometry.
- **The grid's strings are restated** as `TIMELINE_ROWS_*` constants in both packages (the zone
  line, the scroller, the head, the name column, the cell, the timeline, the day rule, the day
  name and `top-[18px]`), with `TIMELINE_ROWS_PLATE` as the page writes it. A block's time is
  drawn `dir="ltr"` in the run form, as the page draws it, because "02:30 CEST–02:30 CET" mixes
  digits, a dash and letters that a right-to-left page would reorder; today's form keeps its
  markup. The page's `<bdi>` round each hour label is not drawn: the labels are digits alone,
  which a right-to-left page keeps in order.
- **`TimelineBlock<T>` and `TimelineRow<T>`** take the time's form, `string` by default, so a
  caller of today's form keeps `string` where it read a time; the props take either form.
- **The pointer's copy** in the run form takes the block's own place, height and offset.
- **The zone's short name is the locale's.** The playgrounds draw `en-GB`, which names Berlin's
  "CEST" and "CET" where the page's figures read "GMT+2" and "GMT+1".
- **The runtime's zone is named once mounted**, as in the grid, so a server draws no zone line
  unless `timeZone` is given.

**Contract.** No new entry. `timeline-rows` is a site of the twenty-fifth of `pairs` (the zone
line on the page), the twenty-ninth (a day's name), and the fourth and fifth of `indicators` (the
hour lines, the day rule and the name column's edge, against the closed time's `--muted` and the
card); the twenty-sixth named the hour labels already. The plate's 3.69 and 4.03 are in
`docs/residuals.md`.

**Playgrounds.** Both family pages draw the page's scenes: the night across midnight (movable,
written back as instants), the night the clocks go back, the night they go forward, and the night
at 360px, left to right and right to left.

## Stage 22: a wall calendar, a growing day head and a solid destructive ink (`stage-22-wall-calendar-destructive-ink.html`, 2026-12-24)

**Status: approved by the owner on 2026-12-24, with every recommendation the page prints and
the three consequences it names (the theme check's role groups, the touch rules on the week row,
the `calendarViewNow` label). All three are built ("Stage 22, D", "Stage 22, H" and "Stage 22, W", below).** Three pieces, each with its choices
numbered and the recommended one first; every pairing is measured in house order on the page, and
no new contract entry is proposed.

**W, the wall (#222).** A read-only presentation of `CalendarView` for a display across a room.

- **W-1 A**, `layout="wall"` beside `auto`, `full` and `compact`, reported by `range-change`; B a
  `readonly` and a `toolbar` prop on today's views; C a new family behind a door of its own.
- **W-2 A**, the view decides the columns (the week's seven, the work week's `workDays`, the
  `days` view's count, the day's one; a month or an agenda the week of `date`); B always the week.
- **W-3 A**, an entry is its time over its title (two lines at most), its detail on one line and
  its tone a 4px start edge, in the agenda's order and parts of the day; B one line.
- **W-4 A**, nothing focusable: no grid, no tab stop, no button and no link, whatever listens, and
  `event-open`, `day-open`, `eventHref`, `editable` and `selectable` said once in development; B
  the agenda's buttons when something listens; C plain events in every view when nothing listens,
  which the month's and the week's cell names and Tab walk rule out.
- **W-5 A**, the range's title kept as the `titleAs` heading; B none.
- **W-6 A**, every size an em of the inherited font size, so a class around the calendar scales
  the wall; neither a density nor the control size; B a fixed scale.
- **W-7 A**, today's column a 3px `--primary` bar and its heading in `--primary-on-wash` with the
  neutral "Today" badge, an ended event's title muted, the running one a neutral "Now" badge (a
  new label, `calendarViewNow`); B the badge alone; C a 10% `--primary` wash on today's column,
  under which the muted ink reads 4.00 in kingfisher light, on no entry.
- **W-8 A**, an omitted `date` follows today in the wall, across midnight and into the next week;
  B the day it mounted on, as the other layouts keep.
- **W-9 A**, every event listed; B a limit and a plain "+n more" line.
- **W-10 A**, a container query stacks the days under 42rem of the wall's own width; B
  `compactBelow`'s viewport rule.
- The day's notes are the `day-header` slot, kind `'heading'`, a line of its own beneath the
  column's heading (H-3 A).

**H, the growing day head (#223).** The issue places the month's header in a 52px head; that head
is the week's (`--brix-calendar-head`, `CALENDAR_COLUMN_DAY_TWO`), and the month's is the 24px
first track of `CALENDAR_DAY`. Each month cell is its own grid and a bar is joined across cells, so
the seven cells of a week must share one head height.

- **H-1 A**, the week row carries the tracks (`minmax(24px,auto)`, the lanes, a `1fr` filler) and
  every cell is a `subgrid` of them; the header wraps beside the number; the touch rules of
  `control-size.css` move to the week row. B a head measured per week after mount; C a 40px head
  clamped to two lines.
- **H-2 A**, the week's tallest column head measured after mount, after every render and on a
  resize into `--brix-calendar-head`, never under 52px; B 52px and one line, as today; C 68px.
- **H-3 A**, in every heading (the agenda, the "+n more" panel, the phone day list and the wall)
  the header is a wrapping line of its own beneath the heading, still its description; B
  `CalendarDayList` only; C the span kept in the heading and wrapping.
- **H-4 A**, no cap on the lines; B `line-clamp-3`.

**D, the solid destructive ink (#224).** No `--destructive-foreground` exists; every solid
destructive fill draws `--background` (the forty-third and hundred-and-tenth of `pairs`). White
reads 2.87 on graphite dark's fill (the issue's figure, re-derived), 2.87 on kingfisher dark's and
2.50 on noix dark's, and no `--destructive` can carry white in dark and still read as an ink on a
dark card, so the dark ink is dark.

- **D-1 A**, an optional role `--destructive-foreground` falling back to `--background`, with its
  alias and utility. The optional roles take a `group`, and `partialOptionalRoles` holds per group,
  under all three selectors, because one all-or-nothing rule across every optional role would fail
  each consumer theme that binds the info three and not this one. `roles` stays 71 and `pairs` 110;
  the two pairs are respelled with the same figures. B a required role (72), a breaking change for
  every consumer theme and the counted sentences of the maintenance guide; C `--background`
  documented; D an alias no theme can rebind; E a darker solid fill under white.
- **D-2 A**, the fallback `--background`, so nothing moves; B `--primary-foreground` (4.96 in
  kingfisher dark, and it follows an accent set); C white, which fails in every dark mode.
- **D-3 A**, all eight class strings in each package take the utility (both button variants, the
  faded reason, the navigation's two counts, the task list's failure count, the presence badge and
  the availability grid's danger block); B the button only.

**Contract.** No new entry. W and H draw on existing entries named on the page; D respells the
forty-third and hundred-and-tenth of `pairs` with the optional ink, their figures unchanged, and
adds a `group` to `optionalRoles`, with an amendment to ADR 0031 or a new ADR.

### Stage 22, D: the solid destructive ink, as built (issue 224, 2026-12-24)

D-1 A, D-2 A and D-3 A, in both packages, with the page's strings and figures:

- **The role.** `contract.json`'s `optionalRoles` gains `--destructive-foreground`, falling back
  to `--background`, and every entry a `group` (`info` for the three info roles, `destructive` for
  it). `roles` stays 71, `pairs` 110 and `indicators` 146. The forty-third and hundred-and-tenth of
  `pairs` take it as their `text`, with their `on`, `over` and `mix` unchanged, and read 4.90 to
  7.50 and 5.81 to 8.04 as before, because no shipped theme binds it. The accent's slice of the
  contract (`accentEntries.json`) is regenerated with the groups.
- **The theme check.** `partialOptionalRoles` holds per group under all three selectors, and a
  set's distance is enforced only for a theme that binds the group of an optional role it names:
  `info-success` stays recorded for a theme that binds the destructive ink and no info role. The
  report's message says "binds all of that group".
- **The wiring.** `--color-destructive-foreground: var(--destructive-foreground, var(--background))`,
  so `text-destructive-foreground` and its `/50` compile.
- **The eight strings**, every solid destructive fill that carries text and the presence badge,
  in `button/index.ts` (the `destructive` hover and `destructive-solid`),
  `button/busy.ts` (`destructive-solid`'s faded reason, `text-destructive-foreground/50`),
  `nav/navClasses.ts` (the danger count and the rail number), `task-list/taskListClasses.ts`
  (`TASK_TRAY_FAILED`), `presence/presenceClasses.ts` (`AVATAR_BADGE_DANGER`) and
  `availability-grid/availabilityGridClasses.ts` (the danger block's ink). The tree navigation,
  the tab bar and the confirm dialog draw these strings and gained none of their own. No string in
  `calendar-view/` draws text on a solid destructive fill, so the calendar lane's files are
  untouched. The point map's pin glyph (`POINT_MAP_PIN_GLYPH`, `POINT_MAP_PIN_GLYPH_DOT`) stays on
  `--background` on the danger body, because one glyph string serves every tone's body; it is in
  `docs/residuals.md`. Both portability suites now fail any string literal that pairs a solid
  `bg-destructive` (or its `/50`) with a `text-`, `fill-` or `stroke-background` ink.
- **The playgrounds.** The Button page draws the page's scene in both: Cancel beside the solid
  button, the wash variant, and a consumer's solid choice (Repair, Wait, Scrap) on the sibling
  fills' own inks, with `text-destructive-foreground` on the last. Deviation: the choice is three
  plain spans, not a radio group, because it shows a consumer's own markup and no family. The Vue
  overview's optional-role tiles gain the new role; the React reference has no overview page, so
  its scene is the Button page's alone.
  The page's middle column (the urgent navigation count, the "2 failed" badge and the busy avatar
  badge) is not repeated on the Button page: those are drawn on their own families' pages, which
  take the new ink from the same strings, and the Button page carries the button half.
- **Docs.** ADR 0031's amendment of 2026-12-24, `docs/usage.md` ("The solid destructive ink"),
  the tokens README, and `docs/residuals.md` ("The solid destructive ink: what the optional role
  costs and leaves open").

### Stage 22, H: the growing day head, as built (issue 223, 2026-12-24)

**Status: built in both packages**, with every H choice the page recommends (H-1 A, H-2 A, H-3 A,
H-4 A); stage 13's 1A and 2B are superseded. A month's week row (`data-slot="calendar-view-week"`,
new) carries `grid-rows-[minmax(28px,auto)_repeat(3,20px)_minmax(4px,1fr)]` and every day cell is
`row-span-full grid-rows-subgrid` of it, so the tallest header of the seven sets one head for the
week and every bar's pieces stay in line. The header wraps beside the number (`items-start`, the
page's `py-[3px] leading-4 wrap-anywhere`). The week's `--brix-calendar-head` is the tallest column
head, measured after mount, after every render and on a `ResizeObserver` of the header boxes, never
under 52px, which a server and the first frame draw. The agenda's, the "+n more" panel's and the
compact day list's header is a `div` of its own after the heading, which keeps `aria-describedby`.
The touch rules of `control-size.css` moved from the day cell to the week row.

**What the shipped parts do differently from the page.**

- **The head is measured from the header box's bottom**, less the head's top, plus the head's
  bottom padding and border, not from the head's `scrollHeight`: the head has the measured height,
  so its `scrollHeight` never falls below it and a header that grows shorter would keep the old
  height.
- **`CALENDAR_COLUMN_HEADER` adds `whitespace-normal`.** The column head keeps `truncate` for the
  weekday's line, whose `white-space: nowrap` the header inherits, so the header takes its wrapping
  back; without it the page's string would not wrap.
- **The week number spans the row** (`row-span-full` on `CALENDAR_WEEK_NUMBER`). The cells are
  placed on their rows first, so a week number placed after them would land after the seventh day;
  spanning the rows like a cell, it keeps its first column.
- **`showAllEvents` and `eventLines` 3 write the tracks inline** (`monthWeekTracks`, which replaces
  `CALENDAR_DAY_ALL`): the head, one lane per lane of the week's fullest day, never under three, and
  the filler, the lanes through `--brix-calendar-lane`. An inline style outranks the touch rule, so
  the touch size sets that lane to 2.125rem on the month's week row as it does on the hours views.
  `CALENDAR_DAY_SIX` is `CALENDAR_WEEK_SIX`, on the row.
- **The panel's header takes the heading's `px-1.5`** (`CALENDAR_MORE_HEADER`), so it stands in
  line with the day's name; the panel's heading keeps its `pb-1`. The agenda's and the day list's
  heading drop to `mb-0.5` (`CALENDAR_AGENDA_DAY_HEADED`) once the header drew something, read
  after mount as the description is; `CALENDAR_MORE_HEADING_ROW` is gone.
- **The cell's 4px above and below are the edge tracks' own.** A subgrid takes no padding of its
  cells into its tracks, so the cell's `py-1` moved the first lane up 2px and lost its foot; the
  cell drops it, the head track is `minmax(28px,auto)`, the number and the header take `mt-1` (a
  padding would move the number's figure off its circle's middle), and the filler is
  `minmax(4px,1fr)`, so every pixel is today's: a 108px week, and a touch week of 134px.
- **The touch rules** are `minmax(1.75rem, auto) repeat(3, 2.125rem) minmax(0.25rem, 1fr)`, and
  `repeat(6, …)` with `eventLines` 2, on `[data-slot='calendar-view-week']`; `grid-auto-rows` is
  gone, because a subgrid has no implicit rows.

**Contract.** No new entry: the header is the twenty-sixth and forty-first of `pairs` on more
lines, the number the twenty-ninth, a taller cell's ring the eighty-third of `indicators`, and the
rules the fifth, all of which name the family already.

**Playgrounds.** Both family pages draw the page's scene, "A day header that grows": Wednesday's
three lines in the month with the course bar across it, the work week's heads and the agenda's
line beneath its heading.

### Stage 22, W: the wall, as built (issue 222, 2026-12-24)

**Status: built in both packages**, with every W choice the page recommends (W-1 A to W-10 A) and
the new label `calendarViewNow` ("Now") in all six catalogues. `layout="wall"` draws
`data-slot="calendar-view-wall"`: the range's title as the `titleAs` heading (with the week's
number under `weekNumbers`), then `calendar-view-wall-days`, a grid of the view's days
(`--brix-calendar-days`) inside an `@container`, which stacks under 9em of the wall a day. Each day is a `section`
named by its heading (the weekday, the date and, today, the neutral "Today" badge), the
`day-header` slot (kind `'heading'`) a line beneath it, then an `ol` of every entry in the agenda's
order and parts of the day, or "Nothing planned". No toolbar, no status line, no grid and nothing
focusable is drawn, whatever listens; `range-change` reports `layout: 'wall'`, and without `date`
the wall follows today.

**What the shipped parts do differently from the page.**

- **Two wrappers the page draws as CSS**: the title and the week number sit in a row of their own
  (`CALENDAR_WALL_TITLE_ROW`), and a day's heading and its header in a head box
  (`CALENDAR_WALL_HEAD`, `grid gap-[0.15em]`), so the header keeps its place under a heading that
  wraps.
- **The week number is `CALENDAR_TITLE_WEEK` at `text-[0.875em]`** (`CALENDAR_WALL_WEEK`), the
  toolbar's look scaled with the wall, not a string of its own.
- **The badges are sized in em**: "Today" at `0.55em` of the heading and "Now" at `0.8em` of the
  time, the neutral badge otherwise unchanged.
- **Today's date takes the heading's ink too** (`CALENDAR_WALL_HEADING_TODAY` on the date span),
  so the heading reads as one line in `--primary-on-wash`, the thirty-third of `pairs` plain on a
  card.
- **An all-day part is never ended or running**, and the state is read from `calendarPieceState`, a
  new core function (an event with no end lasts 30 minutes, as everywhere in the family).
- **The state and `status` are hidden words** (`sr-only`) after the entry, since the entry is no
  button whose name could carry them; `event-status` draws after the time.
- **`<time datetime>` is the start**, in UTC, or the day for an all-day part and for a part that
  began on an earlier day.
- **The day words are two optional formatters on `CalendarText`**, `weekdayName` (the long weekday)
  and `shortDay` (day and short month), so a caller's own `CalendarText` still checks.
- **No day is today before mount unless `now` is given**, so a server and the hydration of its
  markup agree; the bar, the badges and the muted titles arrive on the client.
- **W-10 A is amended: the days stack under 9em of the wall's own width a day** (owner approved,
  2026-12-24), not under 42rem. Seen in the browser, the scene's week at 18px was 710px wide, so
  its seven columns were 101px and "Wednesday" ran 21px into Thursday, with the Today badge over it
  and notes and titles past the column. The threshold is a container query in em by the count of
  days (`CALENDAR_WALL_STACK`, `calendarWallStack`): 18em for two days up to 63em for seven, and
  none for one. A query's em resolves against the query container's font size (the wall's, checked
  in Chromium 156), so it scales with W-6. As a fallback a day's one column is `minmax(0,1fr)` and
  its heading `min-w-0 wrap-anywhere`, so a long word breaks rather than widening the day (the
  header and the title already wrapped anywhere), and the Today badge wraps under the weekday.

**Contract.** No new entry: the day words, times, details, header and an ended title are the
twenty-sixth of `pairs` on a card, the headings and titles the twenty-ninth, today's heading the
thirty-third, the badges the twenty-fourth, the rules the fifth of `indicators`, the today bar the
thirty-third, and the tone edges the thirty-fifth, thirty-sixth, thirty-eighth, thirty-ninth and
sixty-second; each names the wall as a site.

**Playgrounds.** Both family pages draw "On a wall": the week at 18px with Wednesday's long day
header, the work week at 15px, and a three-day box 360px wide (under its 27em), right to left,
which stacks.

## Stage 23: a Gantt chart and a tree diagram (`stage-23-gantt-tree-diagram.html`, 2026-12-25)

**Status: approved by the owner on 2026-12-25, with every recommendation the page prints**,
G-13 A among them (the Gantt chart is a door), and B-10 A (the filter hides the rest). Two new
families, G and B, each with its choices numbered on the page and the recommended one first,
every mode drawn. Every pairing is measured
in house order on the page. As recommended, G needs one new contract entry and B none:
`--foreground` against `--muted` as an indicator (G-23 A), so `indicators` would be 147, `pairs`
stays 110 and `roles` 71.

**G, a Gantt chart (`gantt-chart`, `GanttChart`), editable in every mode.** Tasks in phases, each
a bar over calendar days at four scales, with progress, milestones, dependencies of four kinds,
today's line, weekends and closed days, the critical path, a baseline, assignees and a resizable
column set; bars, ends, progress, links, the plan and new tasks edited by pointer, touch and
keyboard.

- **G-1 A, a new family**, reusing by name the availability grid's scroller, sticky column, cell
  ends, today's line, closure hatch and conflict ring, the timeline's box, plate, start edge,
  handles and lifted ring, the sortable tree's toggle, indent, handle, depth carry and drop mark,
  the frames' separator, the data table's column menu, and core's `treeRows`, `treeKeyAction`,
  `carryEscapeGuard`, `isHeldCarryKey` and `placeCarried`. B a presentation of `timeline-rows`; C
  a bar column in `DataTable`.
- **G-2 A, every mode now**, behind `editable` (off by default), with a task's own `readonly`
  (focusable, selectable, never carried or a drop target). B read-only first.
- **G-3 A, calendar dates** (`'YYYY-MM-DD'`, the end inclusive, UTC days, today in `timeZone`) at
  `day`, `week`, `month` and `quarter` (28, 12, 4 and 1.5px a day), stepped by the head, Ctrl with
  the wheel, a pinch, `+` and `-`, keeping the day under the pointer. B instants; C a continuous
  zoom.
- **G-4 A, a bar** is the tone's 10% wash on the timeline's `--card` plate with its 3px start edge,
  the progress a 3px `--primary` strip along its foot. B the strip in the tone's fill (4.38 and
  4.11, two new indicators and an info twin); C a solid done share.
- **G-5 A, a phase follows its tasks**: a 6px `--muted-foreground` summary bar, no grips or knob;
  moving it moves its tasks. B dates of its own.
- **G-6 A, a milestone** is a 14px `--foreground` diamond that moves and never resizes; B a tone.
- **G-7 A, all four kinds** (FS, SS, FF, SF) with a lag in working days, orthogonal elbows in
  1.5px `--muted-foreground` under the plates (4.74 against a card, 4.35 across a weekend), the lag
  on a plate. B finish to start only; C diagonals.
- **G-8 A, a screen reader** gets a `role="tree"` task column whose rows carry the dates, working
  days, progress, assignee, baseline difference and critical path; the time is `aria-hidden`. B a
  `treegrid`; C a hidden table.
- **G-9 A, the keyboard** is the tree view pattern at rest, and every edit is a carry with the
  system's carry rules, from Space or the row's menu. B every bar a tab stop.
- **G-10 A, today** is `AVAILABILITY_NOW`; **G-11 A, a built-in head** (scale, Today, Critical
  path, Baseline, Columns); **G-12 A, a phone** keeps the chart (132px column), and a coarse pointer
  gets 24px grips, no link dots and held-press drags.
- **G-13, the door, both options open.** A a door (`resolveWeekStart` in
  `date-picker/CalendarPanel`; a React consumer installs three date libraries only for a week's
  start); B the barrel with a named week start only.
- **G-14 A, moving and resizing** by a drag on the bar or its grips (ghost, lift ring, tip) and by
  the dates carry (a working day, a week, the bounds, Shift for the end). B the pointer only.
- **G-15 A, Space lifts the dates**; "Move in the plan" is in the menu. B Space lifts the row, the
  sortable tree's precedent.
- **G-16 A, a progress knob** (5% steps) and its carry from the menu. B a column field only.
- **G-17 A, a dependency** drawn from a bar's end or start dot, removed from a pressed connector,
  and by keyboard "Link to…" (skipping loops; arrows for the lag, Shift for the end) and
  "Dependencies…" (kind, lag, Remove). B the panel only.
- **G-18 A, successors are pushed** (`scheduling="push"`), live while carried and handed over as
  `pushed`. B `free`, a broken link ringed; C refuse.
- **G-19 A, working days** (`workWeek` less `closed`) for durations, lags, pushes and steps. B
  calendar days.
- **G-20 A, the plan** moves by the sortable tree's depth carry and the row's handle; a task that
  takes a child becomes a phase. B within a phase only.
- **G-21 A, a task added inline** in the column, its bar drawn dashed. B an event only.
- **G-22 A, answers as props** (`change`, `move`, `link`, `add`, as on `TimelineRows`): a loop and a
  date out of `bounds` never reach them; the carry clamps or skips, a pointer is refused with the
  conflict ring. B events after the fact.
- **G-23 A, the critical path**, opt-in (`critical`), a 2px `--foreground` ring outside a 1px gap,
  2.5px connectors and words; the selected `--primary` wins. It needs the one new entry
  (`--foreground` against `--muted`, 12.18 at worst). B `--destructive`; C dashed.
- **G-24 A, a baseline**, a 4px bar under a 20px bar; B a hollow outline.
- **G-25 A, the assignee**, a face after the title and a column; B inside the bar.
- **G-26 A, weekends and closed days** (the closure hatch) at the day and week scales only; B
  every scale.
- **G-27 A, the columns**: one separator and the `ColumnMenu`; B a grip per column.
- **G-28 A, snap** a day, a week at the quarter scale (keys always a working day); bars at least
  6px, no grips under 24px. B one snap.
- **G-29 A, print rules**; B `fitToPage`; C an export, out of scope.
- Rows follow the table density and are 44px at the touch size; the inset focus ring on the task
  column's cell is a new kind of the recipe's exception, the twenty-first.

**B, a tree diagram (`tree-diagram`, `TreeDiagram`, in the barrel), fully flexible.**

- **B-1 A, a tidy tree in core** (`treeDiagramLayout`, Buchheim, Jünger and Leipert's linear form
  of Walker's algorithm), pure, with `compact`. B `d3-hierarchy` behind a door (ISC, 105 kB
  unpacked); C `d3-flextree` (WTFPL, 704 kB); D `elkjs` (EPL-2.0 or GPL-3.0, 8.2 MB). Sizes are
  the registry's unpacked figures.
- **B-2 A, four orientations** (`down`, `up`, `across`, `across-reverse`) and `compact`; B two; C
  radial, weighed and not recommended.
- **B-3 A, three templates**: a 200×64 card, a 150×32 pill and the `node` slot; B the card only.
- **B-4 A, the card's own look** sets it apart; B a `--muted-foreground` edge; C a `--muted`
  canvas.
- **B-5 A, a "+n" badge** on a shut branch, `openDepth` 2, "Levels" (everything, or to a level)
  and the node's menu; B a chevron in the card.
- **B-6 A, a continuous zoom** from 25% to 200% (Ctrl or ⌘ with the wheel, a pinch, `+` and `-`,
  the plate with Fit and Fit the branch); indicators keep their width at every zoom. B steps; C
  always fitted.
- **B-7 A, the tree view pattern** in all four orientations; `+`, `=`, `-`, `/` and the page keys
  never start type-ahead; Shift with the arrows extends a selection, Ctrl+A selects all,
  Shift+F10 opens the node's menu. B spatial arrows.
- **B-8 A, an outline** under `compactBelow`; its rows take an inset ring, the twenty-second kind.
- **B-9 A, panning** by a drag on the canvas and the page keys; B the scrollbars only.
- **B-10 A, the filter hides the rest**, opens the paths to the hits, underlines them in
  `--warning` and rings the current one, Enter and Shift+Enter step. B dim at 40% (2.52 and 1.69,
  under every floor); C dim the connectors only.
- **B-11 A, "Show from here"** with a `Breadcrumbs` trail back; B Fit the branch only.
- **B-12 A, single, multiple or no selection**, with events; B single only.
- **B-13 A, the path to the root** in 2px `--primary`; B none.
- **B-14 A, a minimap**, offered and off; B always on; C none.
- **B-15 A, large trees** laid out whole and drawn in view (`virtual`, as `DataTable`'s), and lazy
  `unloaded` children with a spinner and a failed card; B everything drawn.
- **B-16 A, moving** from "Move" by the sortable tree's carry and by a pointer drag with its "into"
  mark and a drop line; the marked card's second line turns `--foreground` (4.00 muted). B
  read-only.

**Labels.** `labels/gantt-chart.ts` (`GANTT_CHART_LABELS`, 67 new keys) and `labels/tree-diagram.ts`
(`TREE_DIAGRAM_LABELS`, 31 new keys): 98 new keys, with `calendarViewTodayLabel`, the two zoom
keys and the tree navigation's carry sentences and hints reused from `common.ts` by name, as the
sortable tree reads them; the page lists them.

**Contract.** One new entry, G-23 A's `--foreground` against `--muted` (18.15 14.48 16.31 12.18
15.96 12.58, enforced at 3:1). Everything else is an entry already, named on the page by its
spelling and place; the readings no entry holds (muted ink on a drop wash at 4.00, B-10 B's dimmed
text) are avoided and said so. A bar's tone edge against its own wash has no spelling, as the
calendar's bar edge has none.

### Stage 23, B: the tree diagram, as built (2026-12-25)

**Status: built in both packages**, with every recommendation the page prints for B, and B-10 A:
the filter hides; `filter="dim"` is not shipped. `TreeDiagram` is in the barrel of both packages
with the types `TreeDiagramNode`, `TreeDiagramTone`, `TreeDiagramAction`, `TreeDiagramMoveRequest`,
`TreeDiagramMoveAnswer` and `TreeDiagramNodeSlotProps`. Core holds the layout in `treeDiagram.ts`
(`treeDiagramLayout`, an iterative Buchheim, Jünger and Leipert pass under a virtual root, in four
orientations, mirrored right to left, with `compact` stacks), and the pure helpers beside it: the
drawn rows, the open set to a level, the scope under a root, a branch, the paths to the root, the
depth, the count under each node, the filter's hits and marks, the path, the fit, the zoom about a
point, the reveal, the nodes in view and the pointer's place, each one walk over the rows (a 10,000
node tree is pinned well inside a second). The family adds no contract entry.

**Labels.** `labels/tree-diagram.ts` holds 44 keys, 26 of them new (the page counted 31): the
sortable tree's and the tree navigation's carry sentences, hints and "Move", the location map's two
zoom words and the sortable list's Space and drop words are named from `common.ts`, as the sortable
tree reads them. The French "Moving" line takes the sortable tree's wording and its narrow no-break
space, and the percent in "Zoom" takes the language's space before `%`.

**Deviations from the page.**

- **The node menu is an `actions` prop, not a `menu` slot**, as on the sortable tree: the menu is
  `RowActionsMenu`, which takes rows, not markup. The family's own rows (Open, Show from here, Fit
  the branch, Open and Shut the branch, Move) come first; a disabled node offers the family's rows
  only.
- **`selected` is a generic prop with its event in Vue** (`S extends string | string[] | null`),
  not a `defineModel`, so a caller's `v-model:selected` of `string | null` passes the strict
  `v-model` check, as `Pagination`'s does. React keeps the prop translation.
- **The rings keep their width by not scaling the canvas**, where the page compensates every ring
  by the zoom (`calc(2px/var(--brix-tree-zoom))`, which `portability.test.ts` would refuse). A
  node's box is placed at `x·zoom, y·zoom` and sized `w·zoom × h·zoom`, and only its content is
  scaled (`TREE_DIAGRAM_NODE_INNER`, from the box's padding edge), so the focus, selected and current
  rings are the recipe's 2px at every zoom; the 4px start edge stays 4px too. The connectors are an
  SVG at the zoom's size with a `viewBox` at zoom 1, and keep their 1.5px by
  `vector-effect: non-scaling-stroke`; the "+n" count, the spinner and the drop line are placed at
  the zoom and not scaled.
- **The box is written `dir="ltr"`** and the canvas inside it takes the page's direction: the layout
  is mirrored in core, so the box scrolls left to right in both, and the zoom about a point, the
  pan, the minimap and the window `virtual` draws share one arithmetic. On a right-to-left page the
  root is brought into view on mount.
- **The zoom plate has no percentage row**: the zoom in words is the Fit button's `title`. The
  plate is the location map's buttons (in, out) with the page's Fit to the box and Fit the branch,
  whose glyph is the page's own, drawn inline: Fit the branch fits the focused node's branch, else
  the selected node's, else the tree's tab stop's.
- **The box takes its height from the caller's class**, and is never shorter than 272px
  (`min-h-68` in `TREE_DIAGRAM_BOX`): the zoom plate's four buttons at its top end corner take 141px
  with their 8px inset, and the minimap at its bottom end corner at most 120px (a 100px picture in
  its 6px padding, `box-content`, 8px in), so the two never meet.
- `TREE_DIAGRAM_HIT` adds `bg-transparent text-inherit` to the `--warning` underline, so a `mark`
  draws no user-agent fill. `TREE_DIAGRAM_MORE` takes no ring: the "+n" badge is `aria-hidden` and
  no tab stop, the branch opens from the node. The "into" mark's wash is drawn opaque
  (`bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))]`) so the connectors under it do not show
  through. The gate composites a share in gamma sRGB, so that opaque mix is the colour the drop
  wash entries over a card read, and they hold it.
- **`compact` stacks only down and up.** Across, it does nothing; a stacked leaf is drawn 24px in
  from its parent's start, and every unit of a compact tree is 24px wider for it. A stack reserves
  its depth: its parent takes a chain of undrawn walks in the tidy pass, one a level the stack
  covers, so no branch beside it is drawn under it (a property suite pins no overlap over random
  trees, four orientations, both directions, both templates). Between two stacked siblings the
  pointer's drop line is drawn across, in the 12px between them.
- **`surface="card"`** gives the zoom plate and the minimap the card's ground (`TREE_DIAGRAM_ON_CARD`).

**Behaviour the page leaves open, as built.**

- **The filter** draws the hits and their ancestors; with no hit it draws the whole tree and says
  "No match". It opens the ancestors of the hits and, when it is cleared, shuts only those it
  opened. A filter given at the first render opens them too.
- **The "+n" count** is every node under a shut branch, not its children. An `unloaded` node with no
  known children draws a bare "+", and opening it asks `load` (`onLoad`) whoever opens it: a key,
  `*`, the menu, "Open everything", a level, the filter or the caller's `open`, and a node open
  from the first render asks once the tree is mounted. `openDepth` opens
  every level up to and including it, and, while `open` is not given and nobody has opened or shut
  a node, it follows the prop and the rows (a load's children); what a filter opens, one given at
  mount included, is said in `open` but does not count as a person's change.
- **The zoom.** Ctrl or ⌘ with the wheel zooms continuously (`zoom · e^(−0.002·deltaY)`, lines and
  pages turned into pixels), held unrounded across a gesture so small steps add up; two fingers on
  the box pinch about their middle (`touch-action: pan-x pan-y` leaves one finger to scroll), and
  Safari's `gesturechange` does the same. A second finger stops a node drag the first began. The
  zoom about a point allows for the box's 4px padding. `+` and `-` say the new zoom politely.
- **A Shift range** grows and shrinks from its anchor: a plain press, Space, a toggle or a focus
  move without Shift sets the anchor and the selection it adds to, and a range is that selection
  with the span from the anchor to the focus. A selection changed from outside clears the anchor.
- **Under `virtual`** the tab stop is always drawn, wherever it is, and is brought into view (not
  focused) on mount and after Fit.
- **A lift clears the filter**, so the place drawn is the place dropped; what the filter opened
  stays open, and the "picked up" line stands. The polite line is cleared, and the current hit
  reset, only by a new filter or a new set of hits, so a drop the caller applies, or a load, keeps
  the line it said. While a pointer drags over the dragged node's own branch the box shows
  `cursor-not-allowed` and the polite line says why, once each time it starts.
- **A locked node** is never lifted and refuses to take a node into it; a drop into the carried
  node's own branch is refused with the reason "It is in its own branch" (`treeDiagramOwnBranch`).
- **The menu's Move in React** lifts once the menu has shut and leaves the focus to the menu's own
  return, as the sortable tree's does.

**Playgrounds.** Both family pages draw the page's scenes that can be drawn live: down as cards with
a selected path, across as pills, compact with several selected and the minimap, right to left, a
filter, a branch that fails to load once and then loads, a refused move into the hire fleet, an
empty tree in a card and a tree in a form. The fixture, `fixtures/workshopPeople.ts`, names neither
package.

### Stage 23, G: the Gantt chart, as built (2026-12-25)

Built in both packages behind `@noix-dev/brix-vue/gantt-chart` and `@noix-dev/brix-react/gantt-chart`, with its maths in core
(`ganttChart.ts`) and its words in `labels/gantt-chart.ts`. The owner approved every mode of the
page, and every mode is built; what follows is what the built family does against the page.

- **Built.** The task column as a `role="tree"` with the tree view keys of "Keyboard ends"; the
  head's four scales, its Critical path and Baseline toggles, and its "Columns" `ColumnMenu`
  (G-11, G-27 A); bars on their tone's wash over a `--card` plate with a `--primary` progress
  strip, phases following their tasks, milestones as diamonds; weekends and closed days; today's
  line; the connectors' layer, with the critical path in `--foreground` (G-23 A, the one new
  contract entry); the frames' separator, by key and by pointer; the dates carry (Space, G-15 A),
  and from the row's menu the start, the end, the progress, a link to another task and the task's
  place in the plan, each a carry with the system's carry rules, successors pushed live by working
  days (G-18 A, G-19 A) and held inside the bounds; the link carry with all four kinds (Shift and
  an arrow); the Dependencies panel (a row per link, named by its predecessor, with a `SegmentedChoice` of
  the four kinds, a number field for the lag, and Remove) and a press on a connector, which offers "Remove the link" (G-17 A); a pointer drag
  of a bar, its two grips and its progress knob, snapped as G-28 A says; a link drawn by pointer
  from a selected bar's end dots, with the refused ring and the tip under the pointer on a loop
  (G-17 A, G-22 A); a row dragged by its handle in the column to a place in the plan (G-20 A); a
  pinch that steps the scale (G-3 A); the coarse pointer's 24px grips and 26px knob target, with
  no link dots, and the same at the touch control size (G-12 A); the inline add field (G-21 A),
  and an add control in the head of an empty chart; the `surface` prop; the `bar` slot and the
  caller's menu rows; the print rules (G-29 A); and every change as a prop that answers (G-22 A),
  its refusal said in the alert region.
- **The rows and the bars follow the table density and the touch size** (`density.css`,
  `control-size.css`), through `--brix-gantt-row` and `--brix-gantt-bar`: rows of 44, 36, 32 and
  28px, and 44px at the touch size; a 24px bar, 22px at the dense step, and 20px over a baseline.
  Every mark in a lane is centred on its row.
- **Print.** The head's controls, the separator, the grips, the knob, the dots, the handles, the
  hint and the connectors' hit paths are hidden; the head repeats as a table header; a row does
  not break across pages; the shading and the bars keep their colours (`print-color-adjust`); and
  every phase is drawn open while the page prints. Not done: fitting the time to the page's width
  (a wide plan is cut at the page's edge rather than scaled), and a page break chosen by phase.
- **Not part of the page's modes, and not built:** a windowed (`virtual`) body and resizing a
  phase by pointer (a phase follows its tasks, and its bar moves them all).
- **Not built, against the page:** a drag across an unplanned row that plans it. An unplanned
  task is planned from its row's menu ("Change the start") only.
- **Deviations, approved by the owner on 2026-12-25** (the first four):
  - The page's `menu` slot is a `menuRows` prop in both packages: a function from a task to extra
    rows (`label`, `testid`, `handler`), because the row's menu is the row actions menu, which
    takes rows, not markup.
  - `columns` is a model (`v-model:columns`; `columns`, `onColumnsChange` and `defaultColumns` in
    React), because the head's `ColumnMenu` changes it.
  - A press on a connector opens a menu at the pointer with "Remove the link" and "Dependencies…",
    where the page draws the choice beside the line.
  - Core names the connector router `ganttRoute` (the page wrote `ganttRoutes`) and the row's
    spoken words `ganttWords`; `ganttSnap(scale, by)` keeps the page's name.
  - The lag is a number field of working days, not the page's `DurationField` (the owner's ruling,
    2026-12-25): that field holds whole minutes from 0, written hours and minutes, and a lag counts
    working days and may be negative (a lead). The field is named with its unit ("Lag in working
    days"), and an emptied field writes nothing. Each dependency row is a group named by its link
    ("After Order the frame finishes"), so its Kind, Lag and Remove are named by the row they sit
    in.
- **Deviations, not yet ruled:**
  - With `surface="page"` the chart sits on the page's ground, and its readings are the page
    entries (`--background`) rather than the card's.
- **The family's slots round a shared part** (the head's add control, the add field, the lag field
  and Remove) are on a `display: contents` box round the `Button` or `Input`, in both packages,
  because a shared part keeps its own `data-slot` in React; both DOMs draw the same slots. The
  control is inside its box, so a consumer's query names both, as in
  `[data-slot="gantt-chart-lag-field"] input`; the docblocks and the API data say so.
- **Where an edit may reach.** With `bounds` unset a step and a pointer drag reach anywhere, as the
  prop says; Home and End reach the range drawn from the tasks, and never back past where the carry
  already is (End never moves a task earlier). A link that would push a locked task, or push one
  past `bounds`, is refused and said (on landing, and again on a drop), and asks nothing; so is a
  phase carry that would move a locked task under it, a pointer drop or a plan carry into a locked
  task or a task under a locked phase, and any carry, drag or push of a task under a read-only or
  disabled phase, which locks every task under it (core's `ganttLocks`, built again when the tasks
  change). A task a read-only phase locks draws the lock and is described as locked; one under a
  disabled phase is drawn disabled, and its menu rows stay disabled. A plan carry moved up or down
  passes over a locked phase to the place just before or after it. Home and End say the bound only
  where `bounds` sets one and the part moves that way, and otherwise where the carry is. A
  phase's own finish to finish and start to finish links hold its end: a task of the phase is held
  by its own end only when no other task of the phase already reaches it. Ctrl with the wheel and
  a pinch keep the day under the pointer.
- **Counted words keep one form for every number**, as the label contract has no plural forms:
  "Working days: {count}", "Lag: {count}" and the like, where the page wrote "3 working days".
- **The add rows** are hidden from the tree (`aria-hidden`); the field, while it is open, is a
  `role="treeitem"` at its level named "New task", and the row menu's "Add a task below" is the
  keyboard's way in.
- **A pointer drop needed a drop container.** In the first pass the pointer engine dropped
  nothing, because a drag with no container ends in a cancel; the body is now the one container,
  and the suites in both packages assert that a grip, a link dot and a handle each reach their
  answer.

The React twin draws the same class strings (`parity:check` holds them equal) and takes the same
keys, answers and live words. Its render state is one immutable object in `useState`, written only
through `write`, with a mirror ref for the handlers and a separate ref for scratch values. Two
things differ by the engine and are recorded rather than hidden: the wheel is taken by a native
listener (`passive: false`), because React's own wheel listener is passive and cannot cancel the
page's scroll, so a consumer's `onWheel` runs after the chart's zoom rather than before it; and a
carry ends when focus leaves the row only after a second look a task later, because the menu
library returns the focus to the row a task after its menu closes and the first look finds the
page's body. Neither is seen in a browser (`docs/residuals.md`).

## Stage 24: a workflow builder and a rule builder (`stage-24-workflow-builder.html`, 2026-12-25)

**Status: approved by the owner on 2026-12-25, with every recommendation the page prints**, W-3 A
among them (every built-in kind in this stage). Two new families, W and R, each with its choices numbered
on the page and the recommended one first; every pairing is measured in house order on the page,
and neither family as recommended needs a new contract entry (`pairs` stays 110, `indicators` 146,
`roles` 71). One core change is proposed (W-8).

**The owner's requirement, the saved object.** Everything the builder shows is one plain JSON
object, `WorkflowDocument` (core `workflow.ts`, re-exported by both packages): `version` (1), a
`trigger` apart from the `steps`, conditions with ordered `branches` (the last may be the else),
`forEach` and `parallel` blocks with steps of their own, `wait` and `end`, and `canvas` (a position
per step and the hand bends of connectors by id), with `view` (presentation, zoom, scroll) and
`collapsed` written only with `storeView` (default `true`). The connectors are the structure, so
none can point at nothing. Nothing is written on load, so an object loaded and not changed comes
back exactly as it went in, unknown keys included; every change is one update through the model
(the default `v-model` in Vue, whose `update:modelValue` carries the change as its second
argument, and a `change` event; React `value`, `onValueChange(next, change)`, `defaultValue`) with a `WorkflowChange`
(`kind`, `keys`, `undoable`). A step with no position is placed beside its predecessor, badged
"Placed" and named in `load-report`, and its position is written with the first undoable change (a `view` or
`collapse` change touches only `view` and `collapsed`); a step of
an unknown kind or type is kept with every key, drawn as "Unknown step" with a warning badge and
counted as a problem, never dropped; a stray connector bend is kept and reported; a newer
`version` is drawn read-only. The outline reads and writes the same object.

**The demo.** "When a repair job is done, for each part ordered, wait for the delivery (timeout 3
days, then remind the supplier, retried three times); if the customer wants a text, send it, else
an email", and a caller's own "Quality check" kind with three outcome branches.

**W, a workflow builder (`workflow-builder`, `WorkflowBuilder`).**

- **W-1 A, a new family** restating the sortable tree's row strings, the badge's tones, the status
  dot, the callout and stage 23's card, connectors and zoom plate by name. B a `SortableTree` with
  slots; C a node-and-edge editor library behind a door.
- **W-2 A, a structured tree in one object**; B a free graph of nodes and edges, which can hold a
  workflow no outline shows and no rule checks.
- **W-3 A, every built-in kind ships now** (section K): condition and switch; `forEach`,
  `repeatUntil` with a required `max` and `repeatTimes`; `wait`, `waitUntil` and `waitForEvent`
  with an optional timeout branch; `parallel` joining all or the first; `try` and every step's
  `retry` and `onError`; `callWorkflow`; `end` with an outcome. B ships condition, `forEach`,
  `wait`, `waitForEvent`, `parallel` (all) and `end` now and the rest later, with no change to
  the object; C only what the example needs.
- **W-4 A, three layouts**, fork, body and aside, named by every kind with its branch slots
  (min, max, last, rules or a value), so a caller's branching or looping kind is drawn, carried
  and checked like a built-in one; a step after an End draws "Never runs". B a caller's own block
  drawing; C built-in branching only.
- **W-5 A, the outline primary**, the canvas a second view over the same object, a
  `SegmentedChoice` in the head; a phone draws the outline only. B the canvas first; C both side
  by side.
- **W-6 A, free positions**: positions stored per step, the canvas never moves a block on its own,
  a new block placed beside its neighbour by core's series-parallel `workflowLayout` while the
  blocks under it make room in the same change, "Tidy up" an explicit `tidy` change. B an
  automatic layout with stored offsets, where adding a branch above moves every block below it.
  Stage 23's tidy tree does not fit: a workflow joins again after its branches.
- **W-7 A, a neutral kind tile** (info for the trigger), the kind told by glyph and words; a
  problem a danger edge, badge and line; off a 50% fade and an "Off" badge. B a tone per kind.
- **W-8 A, an `accepts(parentKey, key)` predicate** added to core's `treeCarryKey` and
  `treePointerPlace`, so a place the structure or the caller refuses is never offered (the carry
  knows only `unloaded` today). B refuse at the drop.
- **W-9 A, one catalogue**, core's `defineWorkflowCatalogue`, handed to either package:
  `triggers`, `actions`, `events`, `kinds`, `fields` and `workflows`, each entry with an icon,
  label, group, `summary`, `validate`, `outputs`, and settings as fields the builder draws or the
  caller's `form` (a component in Vue, a render function in React). B the form only; C fields
  only.
- **W-10 A, a 360px side panel**, a dialog sheet below `md`. B inline expansion; C always a dialog.
- **W-11 A, problems** from the structure and the caller's `validate`, on the step and in a danger
  callout of links, emitted as `problems`. B on request only.
- **W-12 A, the sortable tree's pointer drag and carry** over the outline's places, drawn as slots
  on the canvas, a palette for the pointer, "Add a step" menus at every insertion point, Alt with
  the arrows to nudge a block. B no palette.
- **W-13 A, stage 23's zoom plate, no minimap**; B a minimap.
- **W-14 A, a built-in history of 50 changes**, view and collapse skipped, `history` false to
  leave undo to the application. B the application's only.
- **W-15 A, `readonly` and `run`** on the same family: status dot fills and words per step, the
  taken path a 2px `--primary` line, an untaken branch dashed at full strength (half strength
  reads 1.96, rejected). B a family of its own.
- **W-16 A, the outline only under `md`**; B the canvas panned.
- **W-17 A, a door**, `@noix-dev/brix-vue/workflow-builder` and `@noix-dev/brix-react/workflow-builder`,
  because it draws `RuleBuilder` (R-4 A). B the barrel, only with R-4 B.
- **W-18 A, a data picker**: a `data` field is a search select over `workflowScope` (the outputs
  of the steps on the path before it), stored as `{ "$data": "steps.parts.item" }` by step key and
  drawn as a chip; a `template` field takes the same chips through the rich editor's merge fields;
  a reference out of scope is kept and counted as a problem. B a typed path.
- **W-19 A, errors both ways**: a `try` block, and `retry` and `onError` on any step, shown as a
  "Retries: 3" badge and an aside error branch. B the `try` block only.
- The builder stays generic: it runs nothing and names no service; a webhook or a message is a
  caller's event or action type.
- The outline's rows draw `SORTABLE_TREE_ROW`, so its inset ring is the twentieth kind's and adds
  no declaration; the canvas blocks stand apart and take the outset recipe. The into mark's and
  the slot's recorded rings, 2.85 in noix light, travel with the owner's ring bundle. The outline
  follows the table density (56, 48, 44 and 36px) and is 52px at the touch size.

**R, a rule builder (`rule-builder`, `RuleBuilder`).**

- **R-1 A, its own family**, usable beside a filter bar; B a private part of the workflow builder.
- **R-2 A, groups one level deep** (`maxDepth` 2), "All of these" or "Any of these" in words; B any
  depth; C no groups.
- **R-3 A, values by the field's type** from the shipped fields (choice, yes or no, number, money,
  text, set, date) with core's operator table and a `value` slot; B the caller's every control.
- **R-4 A, a door**, `@noix-dev/brix-vue/rule-builder` and `@noix-dev/brix-react/rule-builder`,
  because a date rule draws `DatePicker`, as `recurrence-field` does. The cost is uneven, as
  stage 23's G-13: a React consumer installs the date libraries even with no date field. B the
  barrel, a date only through the slot.

**Labels.** `labels/workflow-builder.ts` (`WORKFLOW_BUILDER_LABELS`) and `labels/rule-builder.ts`
(`RULE_BUILDER_LABELS`): 101 new keys (77 and 24), counts without plurals (`'Problems: {count}'`), with the
zoom plate's keys reused from `common.ts`; the page lists them.

**Contract.** No new entry for either family as recommended. W draws on the twenty-ninth,
twenty-sixth, seventy-fourth, forty-seventh, twenty-fourth, eighty-ninth, eightieth, eleventh,
fourth, thirty-third, thirty-first, eighth, twenty-eighth, twenty-fifth, sixty-ninth and thirtieth
of `pairs`, and the twenty-seventh, thirty-ninth, forty-fifth, eighty-third, eighty-fifth,
eighty-seventh, hundred-and-eighteenth, hundred-and-forty-sixth, thirty-third, thirty-sixth,
fortieth, thirty-fourth, eighty-sixth, hundred-and-seventeenth, thirty-eighth, thirty-fifth and
sixty-second of `indicators`, with the fifth, seventh, eighth, hundred-and-nineteenth,
hundred-and-twentieth, hundred-and-twenty-first and hundred-and-twenty-second recorded. R draws on
the hundredth, sixty-seventh, second, thirty-third, thirty-first, twenty-sixth, sixty-eighth,
forty-first, hundred-and-fifth and hundred-and-sixth
of `pairs`, and the thirty-ninth, thirty-sixth and forty-sixth
of `indicators`. The data picker's highlighted row is the forty-second of `pairs`, with the recorded `--ring`
against `--accent` (2.90 in noix light), in the owner's ring bundle. Avoided: a selected row's summary in `--muted-foreground` (4.34, kingfisher
light), which turns `--foreground` as `SORTABLE_TREE_META` does. The canvas depends on stage 23's
B-4 and B-6 being approved, not on its B-1.

**R as built, and how it differs from the page.** `RuleBuilder` shipped in both packages behind the
R-4 A door, with the page's model, props, event and slot. The model, the operator table, the words
and every edit are core's (`ruleBuilder.ts`), so W can write a branch's `when` with the same
functions. Where the page left a choice open, or the build had to part from it:

- **A new rule's field takes the focus and opens its list** by being pressed once it holds the
  focus, because `SearchSelect` has no way to be opened from outside and its API stays as it is;
  its search field then holds the focus. A press that changes nothing (a refused group) moves no
  focus, and nor does one whose change the parent does not take: the focus waits for the group
  written and is dropped when another is drawn.
- **A change of field always drops the value** (a choice's option, an amount in another
  currency's units), and keeps the operator only where the new type takes it. `ruleProblems` also
  counts a choice's value none of its options holds, a text of white space only and a rule whose
  key an earlier rule or group holds (`duplicate`).
- **`RuleField`** is `{ key, label, type, group?, phrase?, options?, currency? }`: `group` groups
  the field list ("Customer › Wants a text" in the trigger), `phrase` is the words a rule reads by
  in place of "group › label" ("Customer wants a text is Yes"), `options` are a choice's and a
  set's values, and `currency` a money field's (EUR when not given). A money amount is held in minor
  units, as `MoneyField` holds it, and read in words as "EUR 120.00", the same in every language.
- **The `value` slot is given more than the page names**: `{ rule, field, update }` and also
  `invalid`, `describedBy` (the message's id), `label` ("Value") and `readonly`, so the caller's control can
  carry the invalid edge, the description and a name; under `readonly` no problem is drawn, so it is
  given `invalid: false` and no `describedBy`. A slot that draws nothing for a rule (a
  `v-if`) keeps the builder's control. In React the slot is `renderValue`, because `value` is the
  model, and `undefined` or `null` keeps the builder's.
- **A new nested group takes the other match** ("Any of these" under "All of these"), with one empty
  rule whose field takes the focus. **Removing a nested group's last rule removes the group**; an
  empty group loaded that way is drawn as it is.
- **Only a missing value and a shared key print a message.** A rule with no field or no operator
  draws the invalid edge on that part and no words; a rule whose key another rule holds draws the
  edge on its field and "This rule is listed twice" (`ruleBuilderDuplicate`), because nothing else
  tells the two apart. Core's `ruleProblems` names all four kinds for the caller's own count. Rows
  are keyed by place and key, so two such rules are both drawn (`docs/residuals.md`).
- **A value its field's type cannot draw** (an object on a text field, say: core's
  `ruleValueFits`) is drawn in a read-only input as it is, as an unknown field's value is, and
  kept.
- **`readonly` draws each rule as its words** (`RULE_BUILDER_WORDS`, `--foreground` at 14px, the
  body ink on the page and on a card, entries already) and each group's match as its words in the
  head's own string, with no field, operator, value, remove or add controls, so nothing is faded:
  a halved ink is under every floor. Disabled controls at full strength would have needed a look
  of their own on six shipped parts. A rule whose field or type the builder does not know reads
  like its siblings, its key in place of the field. The value slot is still asked, with
  `readonly`, and what it draws stands for the value after the rule's other words.
- **`formatValue(value, field)`** words a value as the caller reads it (a date, an amount, a
  `{ "$data": … }` reference), in a rule's name and under `readonly`; `undefined` keeps the
  builder's. A rule with nothing chosen is named "Field: Not set" (`ruleBuilderEmptyRule`, a key
  of its own, so a language words it whole).
- **The head's "Match" word is `aria-hidden`**, and names the segmented choice instead
  (`groupLabel`), so it is read once.
- **Class strings beyond the page's three**: `RULE_BUILDER` (the root, `@container`, which the
  520px query needs), `RULE_BUILDER_RULES`, `RULE_BUILDER_PARTS` (`contents`, and the three parts'
  own grid under 520px), `RULE_BUILDER_VALUE`, `RULE_BUILDER_MESSAGE`, `RULE_BUILDER_HEAD`,
  `RULE_BUILDER_FOOT`, `RULE_BUILDER_WORDS`, `RULE_BUILDER_ADD` and `RULE_BUILDER_REMOVE`. "Add a rule" and "Add a group"
  are `--primary-on-wash` plain, underlined under the pointer, with the outset ring; the remove
  button is a 28 x 32 ghost glyph in `--muted-foreground`, `--foreground` under the pointer.
- **No contract entry**, as the page measured. The figures were not re-measured in a browser
  (`docs/residuals.md`, "Rule builder").

**W as built, and how it differs from the page.** `WorkflowBuilder` shipped in both packages behind
the W-17 A door, with every built-in kind (W-3 A), over the page's `WorkflowDocument`. The model,
the catalogue (`defineWorkflowCatalogue`), the rows, the series-parallel layout, the connectors,
the scope, the problems, the history and every edit are core's (`workflow.ts`), so an application
can read, check and change a saved object with no door at all. The carry is core's tree carry with
the W-8 A predicate (`accepts`, landed first, on `treeCarryKey` and `treePointerPlace`). Where the
page left a choice open, or the build had to part from it:

- **A load writes nothing and calls nothing back**: no update, no `change`. It reports once, through
  `load-report` (`onLoadReport`) and `problems` (`onProblems`). A step with no position is placed
  for drawing and badged "Placed", and a change writes **only the positions it touches**: an add
  writes the added steps' and the room it made, a move the moved branch's, a nudge the one block's,
  a remove drops the removed keys, and only `tidy` writes every position. A settings, note, off,
  rules or branch change leaves `canvas` as it was loaded. A placed step keeps its badge until a
  change writes its position. Unknown keys are kept at every level.
- **The labels are 150 keys**, against the page's 77: the built-in kinds' names, summaries and
  settings, the problems' sentences and the run's words each have a key, and sixteen rule-builder
  words moved to `labels/common.ts`, because the panel draws `RuleBuilder` and a family reads only
  its own constant. The review took out four words nothing read and added Move up, Move down and the
  retry's backoff; the second review added the add menu's search, its "no match" line and its
  "Flow" heading, "Insert field", and the `notOutput` problem.
- **A key is a dot-free slug, and never `trigger`.** New keys and a copy's keys are slugged
  (`parts.check` becomes `parts-check`), the reserved `trigger` takes a suffix, and a reference is
  read by its path against the scope's fields, so a loaded key with a dot in it still resolves. A
  duplicate points the references inside the copy at the copy and keys its rule groups anew.
- **The add menu is a menu with a search field**, a private part of the family
  (`WorkflowAddMenu`) on the menu family's parts, opened at a point as the row menu is: the
  catalogue's entries with no `group` first, then each `group` heading in catalogue order, then the
  built-in kinds the `kinds` prop offers under "Flow" (the caller's `kinds` take their own
  headings). An entry's `description` is its row's second line. The search field takes the focus
  as the menu opens and filters by name and second line, ArrowDown goes to the first row shown, a
  printable key typed there never reaches the menu's type-ahead, and "No step matches" stands in
  for the rows when none is left; ArrowUp on the first row shown goes back to the search field.
  Escape closes it, and the focus goes back to what opened it. The search field takes the inset ring
  with no gap (`WORKFLOW_ADD_SEARCH`), the recipe's third kind, because the panel scrolls. It keeps
  `role="menu"`, as the page draws it, and the search field and the "no match" line sit inside that
  panel, because the engine writes the role on the panel itself (`docs/residuals.md`). It takes no
  row-menu claim and does not close on a scroll, and that is accepted: `MenuRoot` is modal, so
  nothing behind it scrolls or opens a second menu while it is open.
- **The canvas carries a block by keyboard, by the outline's rule.** Space on a block, or Move in
  its menu (Shift+F10, the ContextMenu key: Settings, "Add a step after", Move, Duplicate, Turn
  off, Delete), lifts it; the arrows walk core's `treeCarryKey` over the outline's carry rows with
  `workflowAccepts`, the place it would land is drawn as the page's slot (`WORKFLOW_SLOT`, the data
  table's drop mark, its words a span of their own so a long name ends in an ellipsis) on the
  connector it would land on, with the "+" hidden meanwhile, Space or Enter drops, Tab drops and
  moves on, and Escape or the focus leaving puts it back. A held Space or Enter acts once. The
  carried block takes the outline's lifted row's look (`WORKFLOW_BLOCK_LIFTED`: a 2px inset
  `--primary` edge and its shadow), not the pointer's grab. A direction
  `accepts` refuses says the caller's reason, in the alert region and in the refusal line under the
  canvas for 6 seconds, beside the outline's hint bar; both sit in a foot held at the canvas's start
  and bottom edge as it scrolls (`WORKFLOW_CANVAS_FOOT`), a place the page does not draw. A dropped
  block is placed again by the layout, as a move in the outline places it.
- **A branch's label is a treeitem**, as the page says: in flow order under its step, with the
  step's blocks under it, and its menu holds Settings and "Add a step", which adds at the branch's
  start. That is the keyboard's "+" between the branches; the "+" itself stays a pointer target
  (`aria-hidden`), drawn at the page's 20px with a 24px hit area from a pseudo-element 2px past each
  side, the target size WCAG 2.5.8 asks for. It, the slot and a branch's label are centred by
  `-translate-x-1/2` on a physical `left` that is already mirrored in a right-to-left page, so no
  mirrored `translate` is written.
  ArrowLeft climbs from a block to its branch's label and from the label to the step, and never
  shuts anything, because nothing on the canvas shuts. A block is nudged with Alt and the arrows
  (8px, 40px with Shift), drawn where it goes while the key is held and written as one place when
  it is released; the page draws no lifted look for a nudge, and none is drawn. A pointer drag
  places a block and selects nothing. The canvas has no palette and no hand-bend handles.
- **The canvas is drawn at the zoom**, as the tree diagram is: every place and size is multiplied
  by it and only a block's content is scaled, so the focus and the selected rings stay 2px. A
  branch label's gap above its connector is in canvas units, so it scales; the slot's box and words
  scale with the zoom too, and its dashed edge stays 2px.
- **A data field is a `SearchSelect`** over `workflowScope`, grouped by step and filtered by
  `accepts`, stored as `{ "$data": path }`; the chosen option reads "Step: Field". A reference out
  of scope is kept and drawn as the page's danger chip beside the select, and the field is invalid
  with its words. A step whose entry lists no `outputs` offers its outputs open: a reference to it
  is kept with no problem and read "Step: path". A reference to a field a step does not give is a
  problem of its own, `notOutput` ("Refers to a field that step does not give"), not `outOfScope`
  ("Refers to a step that does not run before this one"). A step that runs before and is known to
  give nothing (a delay, a call, a loop after its body, an entry whose `outputs` is `[]`) has a scope
  group with no fields, so a reference to it is `notOutput` too. A step no catalogue entry names
  is headed, in the list and in a chip, by its title in the builder's words ("For each …", "Wait
  1 day"), never by its kind's key. The chosen option is relabelled
  "Step: Field" in the list as well as the trigger: `SearchSelect`'s `selectedLabel` is drawn only
  for a value no option holds, so it cannot carry the trigger's words (`docs/residuals.md`).
- **A template field is a plain `Textarea` that stores `{{tokens}}`** (the owner's option A, in
  place of the page's rich editor merge fields, so the door takes no editor and no new peer). Under
  it each token is drawn as a chip in the neutral tone (`WORKFLOW_TOKEN`, `--foreground` on an
  opaque `--muted`, the twenty-fourth of `pairs`), a token out of scope as the danger chip, and an
  "Insert field" search select over the same grouped, filtered scope puts `{{path}}` at the caret
  as one undo step. A token out of scope, or naming a field its step does not give, is a problem in
  the panel's list (`outOfScope`, `notOutput`) and on the step; a duplicate points the copy's tokens
  at the copy.
- **The step panel sits beside the outline from `md`; under `md` it is a bottom sheet** (`Dialog`
  with `sheet`), and the outline is drawn whatever the stored view says (W-16 A). Opening a step,
  from a row, a block or a problem link, moves the focus to the panel's first field, and the panel
  lists every problem of its step that no field below shows.
- **Typing is one undo step**: a text, number, template, note, retry or case value field writes an
  edit per keystroke, and the builder records one history step for the run until the field loses
  the focus or a second passes (999ms continues it, 1000ms ends it). Only the retry's number fields
  carry a run; its unit and backoff selects are a step each. A load ends a run.
- **Branches move in their slot**: a branch's menu offers Move up and Move down among its own
  slot's branches, to the slot's neighbouring branch rather than the next in the list (core's
  `moveBranch`), and Delete only while the slot keeps its minimum
  (`workflowCanRemoveBranch`); core refuses the removal too. Branches are not carried.
- **The retry has its wait and its backoff** ("The same time", "Twice as long") once a step is
  retried; a case value keeps its type; a rule's `$data` value is read in the step's words.
- **The outline follows the table density** (56, 48, 44 and 36px, the summary inline when dense)
  and the touch size (52px), in the tokens' `density.css` and `control-size.css`, as a
  `min-height`, so a row whose summary wraps grows. Under the table density an "Add a step" row
  keeps its own 32px; the touch size's 52px reaches every row, the "Add a step" rows and the branch
  rows included, as the page's touch rule reads.
- **The phone sheet takes the focus to its first field** (`initialFocus="first-field"`), not to
  its Close button.
- **A move makes no room** on the canvas: the moved branch is placed again by the layout, the
  blocks around it stay where they are.
- **A loop's body joins below the loop** on the canvas, as a condition's branches do, with no line
  drawn back to the loop's head.
- **Redo is the Undo glyph mirrored** (`Undo2` with `-scale-x-100`), because the package ships no
  Redo glyph.
- **The shipped parts keep their own `data-slot`**: the header's buttons and the panel's switch and
  buttons are named by `data-testid` (`workflow-undo`, `workflow-redo`, `workflow-tidy`,
  `workflow-panel-off`, `workflow-panel-close`, `workflow-panel-delete`). The first build put a
  `data-slot` on them, which the Vue fallthrough wrote over the part's own, so a Vue button lost
  its touch size; the React parts already kept theirs.
- **The playground page arrived in two commits**: the Vue page with the Vue door, the React page
  with the React port.
- **No contract entry**, as the page measured: every pairing the family draws was an entry
  already, and names it as a site. The canvas's slot is a site of the data table's drop-mark
  entries (the sixty-ninth of `pairs`, the hundred-and-seventeenth and hundred-and-nineteenth of
  `indicators`); it is never focused, so the drop-mark ring entry is not its site. The danger chip
  is the eleventh of `pairs` on the panel's `--card` and the twenty-third on the sheet's
  `--popover`; the token chips and the hint bar's keycaps the twenty-fourth (`--foreground` on an
  opaque `--muted`); the hint bar's words the twenty-fifth (`--muted-foreground` on the page); the
  refusal line the thirtieth (`--destructive` on the page); a branch label's outset ring the
  eighty-sixth of `indicators` (`--ring` against the page); and a carried block's inset edge the
  thirty-third (`--primary` against `--card`). The figures were not re-measured in a browser
  (`docs/residuals.md`, "Workflow builder").

## Stage 25: the remaining chart and diagram kinds (`stage-25-charts-and-graphs.html`, 2026-12-25)

**Status: approved on 2026-12-25.** The owner took every recommendation (A in every
choice), the build order X-13 A among them. Every chart and diagram kind brix does not draw yet, as
the owner asked: P pie and donut, H the calendar and the matrix heatmap, S scatter and bubble, F
funnel, V waterfall, N a network graph, K sankey, T treemap and sunburst, Y radar and Q box plot and
histogram, with X for what every kind shares. Each choice is numbered on the page, the recommended
one first, and listed again at its foot. Every pairing is measured in house order with
`contrast.ts` and `perceptual.ts`, ratios to two places and ΔEok distances to four.

- **X-1 A, the home.** Every kind but the scatter is drawn by hand in SVG in the barrel, its layout
  a pure, seeded function in core, so it renders on a server, gives every mark a focusable element
  and follows a theme without re-reading colours. The scatter goes on chart.js in the `chart` door,
  which stays client-only. The chart.js plugins and the graph and layout libraries were weighed by
  their registry sizes; none is recommended.
- **X-2 A, past five.** Five series colours and one "Other", the segmented bar's hatched neutral
  part; `--muted-foreground` as a sixth colour sits 0.0159 ΔEok from a series.
- **X-3 A, the sequential scale.** `--muted` for zero, then `--primary` at 30, 53, 77 and 100% over
  `--card`, 0.0994 ΔEok apart at worst (graphite dark), drawn on a card box only (over the page it
  falls to 0.0866). It needs a new kind of contract entry, `ramps`, read by the theme check.
- **X-4 A.** No text in a cell; a matrix's `showValues` prints each on a card plate. No ink clears
  the scale's second and third steps in all six theme and mode pairs.
- **X-5 A.** The readout's and the legend's strings move from the door's `chart/chartClasses.ts` to
  a private module of each package, `src/lib/chartReadout.ts`, which the door and the barrel
  families import; `parity:check` does not compare `src/lib/`, so the chart suites pin them.
- **X-6 A to X-12 A.** A hidden data table on every kind, with a Chart and Table choice behind
  `table="toggle"`; one tab stop per chart with a roving `tabindex` and each kind's pattern from
  "Keyboard ends"; focus on a mark as a 2px `--ring` outside a 1px gap of the chart's ground (4.09
  at worst against the card), because an inset ring reads 1.00 on a `--primary` mark; `loading`,
  `error` and `empty` on every kind; print rules; and no motion, as `LineChart` today.
- **X-13 A, the order.** 25a the groundwork and the pie, 25b the heatmaps, 25c box plot, histogram,
  funnel and waterfall, 25d radar and scatter, 25e treemap and sunburst, 25f sankey, 25g the network
  graph read-only and 25h its editing, after stage 23's canvas lands, which it shares.
- **Families.** Nine, all in the barrel: `pie-chart`, `heatmap`, `distribution-chart`,
  `funnel-chart`, `waterfall-chart`, `radar-chart`, `treemap-chart`, `sankey-chart` and
  `network-graph`, with `ScatterChart` added to the `chart` door and the shared
  `lib/chartReadout.ts`, which holds no component: thirteen new components in both packages.
- **The network graph** stores one `GraphDocument` JSON object (nodes, edges, positions, view),
  written only by a change with a `GraphChange`; force and layered layouts in core move only nodes
  without a stored or pinned position; arrows move to the nearest node within 45 degrees, clamping;
  paths, the filter, zoom, Fit and the minimap follow stage 23; editing sits behind `editable`.
- **The waterfall** draws rises in `--success` and falls in `--destructive` with a sign and a
  glyph on each, because the two are 0.0481 ΔEok apart under deuteranopia; totals in
  `--foreground`.

**Labels.** One core `labels/` module per new family, the door's `labels/chart.ts` extended and
shared words in `labels/common.ts`: 90 new keys, listed on the page.

**Contract.** As recommended, `pairs` 119 to 124 (`--foreground` on each series' 10% wash over
`--card`, 10.76 at worst), `indicators` plus 9, all recorded (each series against its own wash, the
scale's first three steps, a resting sankey link), one `ramps` entry and one recorded `sets` entry
(`rise-fall-total`); `roles` stays 71.

### 25a as built: the groundwork and the pie

The groundwork and `pie-chart` shipped in both packages, from the page as approved; what the
shipped code does that the page does not say, or says otherwise:

- **The contract took 25a's share of the entries, not the stage's.** `pairs` went from 119 to 124
  and `indicators` from 146 to 154: the five series washes against their own series and the
  scale's first three steps. The resting sankey link's indicator waits for 25f and the
  `rise-fall-total` set for 25c, which draw them. The `ramps` kind is in the gate with its one
  entry, `sequential`, enforced at 0.09 ΔEok in every vision (0.0994 at worst, graphite dark under
  deuteranopia, 77 to 100 %), and the heatmap that draws it is 25b's.
- **Five of the eight indicators are enforced, where the page recorded all of them.** A recorded
  entry that clears its floor in every theme and mode is the signal to promote it, so the first
  four series against their own 10% wash (3.08, 4.62, 5.56 and 3.70 at the least, the gate's own) and the scale's
  77% step (3.67, noix light) are held to 3:1. `--series-5` against its wash (2.74 at the least) and
  the 30% and 53% steps (1.57 and 2.34) stay recorded, for the page's reasons.
- **`maxCategories` counts the marks, "Other" included,** clamped to 2 to 6: at the default five
  parts or fewer draw as they are, and with six or more the five largest keep their colour and the
  rest fold into "Other" (six parts fold the smallest one, seven the smallest two), so no chart
  draws more than five colours (core's `foldOther`). A smaller `maxCategories` keeps one part fewer
  than it names. A tie keeps the earlier part.
- **The pie's labels are eight, not four.** Beside the page's four, the table's three heads (Part,
  Value, Share) and the summary's sentence for the parts with no value above 0, under 0 and not a
  number among them (`pieChartLeftOut`), are keys of their own. The common chart words are in `labels/common.ts`, and the stat tile's "Try again"
  (`statTileRetry`) moved there by name, so the chart's error reads the same.
- **`caption`** is a prop for the word under a donut's total, "Total" when not given.
- **No visible title.** `label` names the group and the table's caption, as on `LineChart`; the
  caller draws the card and its heading. The head is drawn only for `table="toggle"`, and holds the
  Chart and Table choice alone.
- **A donut's hole is its readout;** the readout panel (`READOUT`) is drawn beside the held slice
  for a pie only.
- **The legend is hidden from assistive technology** (`aria-hidden`), because the data table holds
  the same list; each slice is named by its label, value, share and place ("Brakes: 28, 21.5%, 2
  of 6"), and the polite status line says that name as the keyboard reaches it.
- **The hatch is an SVG `<pattern>`** (6 by 6, turned 45 degrees, a 2.4px stripe of
  `--muted-foreground` at 35 % over `--card`), since a CSS gradient cannot fill a path; the legend's
  swatch keeps the segmented bar's gradient, and `PIE_OTHER` is the 1.5px ring drawn 2.25 inside
  "Other".
- **The arrows follow the page literally:** ArrowRight and ArrowDown go to the next slice in the
  caller's order, ArrowLeft and ArrowUp to the one before, in either reading direction; right to
  left the drawing runs anticlockwise, so ArrowRight then moves the other way on screen.
- **The ring needs the keyboard, and follows the focus, not the lift.** A slice the pointer
  focused lifts and shows its readout but draws no ring, as `:focus-visible` would, until the focus
  leaves the chart and comes back. The held slice (lifted, read out) and the focused one (ringed)
  are kept apart: a pointer over another slice lifts that one and leaves the ring where it is, and
  Escape lets the held slice go and keeps the ring, from which the arrows go on. The keys act on
  the focused slice, never on the one the pointer lifted: Enter presses it and the arrows move
  from it. The ring is one path drawn after every slice, so no neighbour paints over it. A slice
  of half a turn or less whose ring would miter beyond twice its offset is bevelled there instead
  (core's `pieSlicePath`); a larger slice's edges meet in the gap's notch and are never bevelled,
  and a slice whose offset closes its gap, or leaves a chord of less than half a pixel of it,
  draws the whole circle or ring.
- **Escape and Enter are the chart's only when they act.** The Escape that lets a slice go is
  hidden from a dialog or a panel around the chart (core's `carryEscapeGuard`), and the next one is
  theirs; Enter and Space press a slice only where `slice-press` is listened for, and otherwise
  stay the page's. Enter held down presses once.
- **The readout opens away from the pie on both sides:** a start-side readout ends at its anchor
  (`inset-inline-end`) rather than being moved back over its own width, so right to left it does
  not cover the pie.
- **Print, as X-11 A:** the chart keeps its colours (`print-color-adjust: exact`), the readout, the
  focus ring and the Chart and Table choice stay off paper, and `printTable` prints the table under
  the drawing.
- **"Other" says what it holds, as X-2 A,** by the owner's ruling for the donut, which has no
  readout: on a second line of its legend entry, under its name, for a pie and a donut alike, so it
  prints too; under its name and value in a pie's readout; and under its name in its table row,
  each in the secondary ink (`PIE_CHART_OTHER_HOLDS`) on a gated ground. Its slice's name, and so
  the status line, ends with the same list ("Other: 9, 6.9%, 6 of 6. Includes Bells, Lights"). A
  donut's hole keeps its two lines and names "Other" only.

### 25b as built: the heatmaps

`heatmap` shipped in both packages, `CalendarHeatmap` and `MatrixHeatmap` in the barrel, their
layout, steps and keys in core (`heatmap.ts`); what the shipped code does that the page does not
say, or says otherwise:

- **No contract entry is new.** The scale is the `sequential` ramp and the three step indicators
  25a added; their sites now name `heatmap/heatmapClasses.ts`, as do the entries the family reads
  by: the plates' `--foreground` on `--card`, the readout's, the key's and the table's inks, the
  error and its "Try again", `--muted` against `--card` and the focus ring against `--card` (4.09
  at worst, noix light).
- **The steps.** Equal ranges of the largest value, or the caller's `thresholds` when they are
  exactly three, rising and above zero, each an inclusive upper bound of its step (core's
  `heatmapSteps`); any other `thresholds` falls back to equal ranges. A value at or under zero
  draws the zero look, one that is not finite draws no data, and a largest value of 0 puts every
  value on the zero step. For whole-number data a step's range is whole numbers ("Step: 5 to 6 of
  9").
- **A missing day, or a cell missing from `values`, is zero; only `null` is no data.** The key
  names No data always, whether or not the range holds one, and it is hidden from assistive
  technology, as the pie's legend is.
- **`start` and `end` are required;** the family never reads today. The chart is empty when the
  range is unreadable or reversed, when no key of `days` falls in it, or when a matrix has no row
  or no column. It has no empty slot.
- **The calendar's keys.** ArrowUp and ArrowDown move a day within its week and stop at its ends,
  ArrowLeft and ArrowRight a week in the reading direction and stay put where that week has no
  such day, PageUp and PageDown a month, clamped to the range, and Home and End go to its first
  and last day. The tab stop starts on the last day, the matrix's on its first cell; the matrix's
  Home and End go to the row's ends and Ctrl with them to the first and last cell. The ring, the
  held cell and Escape follow the pie's model exactly (25a).
- **The plates are HTML, not SVG.** A matrix's `showValues` draws each plate as a `bg-card` box
  placed over its cell by percentages, so that the cells' group can be mirrored right to left
  (`rtl:-scale-x-100` round the view box) without turning any number; the row, column, month and
  weekday names are HTML for the same reason, placed with `inset-inline-start`.
- **The readout is drawn in the card box, outside the scroller,** and placed from the held cell's
  box 8px past it, on the side with room, so a weeks scroller never clips it.
- **Touch.** At the touch size the days are 24px and the matrix's cells 47 by 36px
  (`--brix-heatmap-scale`, 2 and 1.3847, in `control-size.css`); the drawing scrolls sideways and
  the row names stay put. The calendar scrolls its newest week into view each time the drawing
  is drawn.
- **The hidden table's buttons are out of the tab order** while the table is hidden
  (`tabindex="-1"`), where a press is listened for; shown by the Chart and Table choice, they are
  in it. The matrix's row heads are table heads without `scope`, which the table family's
  pass-through does not type; the corner over them is a plain cell (`TableCell`), not a head
  with no name.
- **Four label keys the page does not name.** `heatmapCellHeading` (a matrix cell's readout
  heading, "{row}, {column}"), `heatmapMatrixSummary` (the matrix's summary sentence, "Rows:
  {rows}, columns: {columns}, the most: {max}"), `heatmapDate` (the calendar table's date head)
  and `heatmapValue` (the value head where the caller names no `valueLabel`), in all six
  catalogues.
- **A plate is the cell's `formatValue` text, and zero has none.** The plates write what the
  readout and the table write; zero's `--muted` step is its own answer, as no data's hatch is.
  A plate wider than its cell is cut with an ellipsis (`truncate`), and the readout and the table
  carry the value whole.
- **The ring is drawn in screen units at the touch size.** Its stroke keeps 2px by
  `vector-effect: non-scaling-stroke` (`HEATMAP_RING`), and its box is CSS geometry
  (`heatmapRingStyle`: `x`, `y`, `width`, `height` and `rx` as `calc()` over
  `--brix-heatmap-scale`), so it stays 2px past a 1px gap on the screen at every scale, as the
  tree diagram's cards keep theirs; the day's `[rx:2]` is the same CSS property already.
- **The readout follows the held cell.** It is placed after a key has moved the focus (so after
  the browser has scrolled the cell into view), again on the scroller's scroll and on a window
  resize, and hidden (`visibility: hidden`) while the cell's centre is out of the scroller's view.
- **A pointer moving over the cells draws no plate and no table again**, and only the one or two
  rows holding the held cell or the tab stop: each row of cells is its own part, drawn again with
  its data or those two indices (`v-memo` in Vue, `memo` in React), and the plates and the table
  are drawn with the data alone. In jsdom a 50 by 50 matrix with `showValues` takes 50 hovers in
  about 100 ms in both packages, where it took 5.7 s (Vue) and 11.5 s (React).
- **The calendar scrolls to the newest week again** when the range or `weekStart` moves the
  layout, and loads as a grid of 26 weeks where `start` or `end` cannot be read.
- **The grid keeps its own name** beside the group's, because a grid needs one; the pie's
  slices are a group with no grid, so the pie keeps the group's alone. The group keeps its
  `aria-label` too: the family draws no visible title for an `aria-labelledby` to point at, and
  while it loads, fails, is empty or shows its table there is no grid, so the group's is then the
  chart's only name.
- **React redraws a row only for new data.** A caller gives `values`, `days`, `rows`, `columns`,
  `thresholds` and `formatValue` as stable references; an inline one is new data on every render
  of the parent and draws every row again, which each component's docblock says.
- **A step's range never reads past the largest value**: a threshold above the data reads up
  to it ("Step: 1 to 1 of 1", core's `heatmapStepRange`).

### 25c as built: the box plot and the histogram

`distribution-chart` shipped in both packages, `BoxPlot` and `Histogram` in the barrel, their
figures and layouts in core (`distribution.ts`), with the value scale, the label wrapping, the
mirroring and the keys every bar-shaped kind of 25c shares in `barChartScale.ts`; what the shipped
code does that the page does not say, or says otherwise:

- **No contract entry is new.** The box's 10% tint, its edge against the tint and the median on it
  are the five tint pairs and the five tint indicators 25a added, whose sites now name
  `distribution-chart/distributionClasses.ts`; the box edge, the whiskers and the outliers against
  the card are the `series` entry; the bars are `--primary` against `--card`, the ticks, names and
  edges `--muted-foreground` on a card, the grid the recorded `--border` against a card, the
  readout the panel's inks on `--popover` and the ring `--ring` against `--card` (4.09 at worst,
  noix light). Each of those names the family as a site.
- **The held bin's bar on its band is measured by hand and by no entry.** The band is the bar
  chart's column band, `color-mix(in srgb, var(--muted) 50%, var(--card))`, and `--primary` reads
  8.95 11.14 9.25 6.02 5.57 6.97 against it in house order (noix light the thinnest), with the
  gate's maths over the sRGB mix; the ring on it is the flush card's ring entry.
- **The quartiles are the inclusive ones** (core's `boxSummary`), the whiskers end at the furthest
  value within 1.5 times the box, and a group whose `values` hold no finite number draws nothing:
  it is not a mark, not a table row and not counted in the summary ("Groups: {count}").
- **The bins.** By default Freedman and Diaconis's width rounded to 1, 2, 2.5 or 5 times a power of
  ten, starting on a multiple of it, Sturges's count where the middle half is 0, and at most 60;
  a count gives equal bins from the lowest to the highest value; a list gives those edges, sorted.
  The last bin holds its upper edge, and a value outside the edges is not counted.
- **Neither chart takes a press.** The page shows none, so Enter and Space stay the page's.
- **The rows are built from the page's words and approved as built** (owner, 2026-12-27;
  [`#q-rows`](stage-25-charts-and-graphs.html#q-rows), drawn at 360px in light, dark and right to
  left). The page names `orientation="horizontal"`, "which a phone takes", and draws
  none: a 44px row per group, a 24px box, 12px whisker caps, the names at the inline start (at most
  35%, one line, not wrapped), the value axis along the foot, mirrored right to left, and ArrowUp
  and ArrowDown between the groups, as on the waterfall's rows. With no `orientation` a drawing
  narrower than 480px takes rows by itself (owner, 2026-12-27); `orientation="vertical"` keeps
  columns on a phone. A row's readout opens under it, or over it in the lower half, from the
  inline start.
- **On a phone the rows arrive after hydration.** The width is measured once mounted
  (`useChartFrame`), so a server and the first render draw columns at 640px, and a phone without
  `orientation` redraws them as rows; `orientation="horizontal"` draws rows from the first render
  (`docs/residuals.md`).
- **A caller's five figures are sorted** (core's `orderedSummary`), so a `summary` given out of
  order never draws a box of negative width.
- **The value axis holds 0 only where the values reach it.** A box plot is read by position, so
  bike weights of 9.5 to 14 kg draw on an axis of 8 to 14; the histogram, a length, keeps 0.
- **The ring stands 6 units past the box and its whiskers' reach (`BOX_PLOT_RING_OFFSET`), the
  histogram's 2 (`HISTOGRAM_RING_OFFSET`)**, as the page's drawings place them, where X-8 A's words
  give a 2px ring past a 1px gap: the box's ring has to clear its 18px whisker caps, and reaches
  them under a slot narrow enough to make the box thinner than its caps. The histogram's overlaps
  the bin beside it by 1.5px and is drawn last, as X-8 A allows.
- **The readout heading is the group's name or the bin's range alone**, and the rows are the
  page's: Median, Middle half, Whiskers and Outliers ("none" where there are none), and Count and
  Share.
- **Six label keys the page does not name**, in all six catalogues: `boxPlotRange` ("{low} to
  {high}"), `boxPlotSummary`, `boxPlotGroupHead` and `histogramBinHead` (the tables' first heads),
  `histogramBinName` (a bin's name, "{range}: count {count}, {share}") and `histogramShare`.
- **Every negative figure is written with U+2212** (core's `minusSign` over the number format), so a
  tick, a value and a readout never mix it with a hyphen.
- **The drawing is laid out at 640px from left to right on a server and in the first render**, and
  again at its box's width and direction once mounted (`useChartFrame`), as the other kinds of
  25c are; a box plot's box is at most 36px wide and the hit target is the group's whole column.

### Stage 25, N: the network graph, read-only (25g), as built (2026-12-26)

**Status: the read-only half built in both packages**; editing (N-9) is stage 25h. `NetworkGraph`
is in the barrel of both packages with the types `GraphDocument`, `GraphNode`, `GraphEdge`,
`GraphPosition`, `GraphView`, `GraphChange` and `GraphLoadReport`. Core holds the object and its
walks in `networkGraph.ts`: `isGraphDocument`, `graphDrawn`, `graphLoadReport` and
`graphUsablePositions` (a stored position with a coordinate that is not finite is ignored); the two
layouts, `graphForceLayout` (300 seeded steps of spring and charge with cooling, each free node
started from a hash of its key, no trigonometry, the layered layout above 500 nodes; a free node
linked to a stored one starts beside it and is drawn toward it, and the free nodes are then scaled
so the median link that moves is `length`, shortened past 170 nodes, each about its home, the
stored node it hangs off, or the middle of the nodes no stored one reaches; then they are pushed
apart where two pills would touch, by a pass that compares only the nodes in neighbouring cells of
a grid one pill wide and high, `networkGraphSeparate.ts`, private to core) and `graphLayeredLayout` (longest-path layers with loops
turned round in node order, barycentre sweeps, down or across, its free nodes pushed off the stored
ones); `graphCentres`, which keeps every stored position under `free` and only the pinned ones
under `force` and `layered`, and `graphDraw`, which cuts every link at both pills, bows parallel
links apart, gives a directed one its arrow's tip and mirrors for right to left, so the reading
direction never runs the layout again (`graphLayout` is the two together); and `graphArrowPath`
(an arrowhead at a zoom, never longer than two fifths of its link, `GRAPH_ARROW_SHARE`),
`graphLinkWidths`, `graphFit`, `graphPath`, `graphNeighbours`, `graphAdjacency`, `graphNearest`,
`graphArrowDirection`, `graphReadingOrder` (rows grouped within half a pill's height),
`graphFilter` (a query, or `around`: one node and its neighbours by key, the node itself kept while
its group is hidden), `graphGroups` and
`graphGroupRole`. The family adds no contract entry: it names itself as a site of the twenty-five
it reads. The legend's dots sit on the page and the `series` entry measures the five roles
against `--card` only.

**Labels.** `labels/network-graph.ts` holds 40 keys, 28 of them new; the zoom plate's four are
named from `common.ts`, where the tree diagram's Fit and Zoom words live by name, and so are the
charts' common words (`chartLoading`, `chartEmptyTitle`, `chartTableCaption`, `chartOther`, the
Chart and Table choice's three) and the stat tile's Try again (`statTileRetry`).

**Deviations from the page.**

- **The canvas is the tree diagram's, by its class strings, not a shared private module.** The
  pill, the head, the box, the zoom plate, the minimap and the hint bar are imported from
  `tree-diagram/treeDiagramClasses.ts`; the zoom, pan and fit helpers are core's tree diagram ones.
  The pan, the wheel, the minimap and the drawing in view are restated in the family. The
  legend's toggle is every chart's `LEGEND_BUTTON` (`lib/chartReadout.ts`).
- **Focus is the outset recipe's 2px gap**, as the page's N section says (the eighty-sixth of
  `indicators`), not X-8's 1px gap, which is for a chart's marks.
- **"Go to a neighbour" is a submenu**, drawn by `RowActionsMenu`'s new submenu row
  (`RowSubmenuAction`, additive: a row with `children` and neither `handler` nor `href`), the menu
  family's `MenuSub`. It reaches every host of the row menu (`RowActions`, `ContextMenu`, whose
  `select` reports a submenu's rows, and the data table's). Its rows are commands only; a link row
  given among them is not drawn. Enter, Space and the arrow into it in the reading direction open
  it, the other arrow closes it onto its row, and Escape closes the whole menu. The menu engine
  reads only a direction provider of its own, so `RowActionsMenu` takes `dir` (the graph passes
  its own) and otherwise reads the computed direction of the element it belongs to as it opens,
  in both packages: a submenu on a right-to-left page opens with ArrowLeft. `Dropdown` keeps the
  engine's left to right (`docs/residuals.md`).
- **A hinted row is named by its label alone, in every host.** The submenu's rows carry the rule
  `fix(row-actions): name a hinted action by its label alone` (`e94e1d324`, on main before this
  stage) gave the top-level rows: a row with a `hint` points `aria-labelledby` at its label and
  `aria-describedby` at its hint, so a screen reader reads the hint once, as the description. It
  is a deliberate change to every host of the row menu, `RowActions`, `ContextMenu`, the data
  table's row menu and the network graph's, and the owner kept it: a host that read the hint as
  part of the row's name now reads the label alone, and the hint after it.
- **The head's Free, Force and Layered choice is built**, with `layout` as a model (`v-model:layout`,
  `layout` with `onLayoutChange` and `defaultLayout`); it never writes the document, so there is
  no "Lay out again".
- **The legend draws five groups and "Other"**, which hides and shows every group past the fifth.
- **`table="toggle"` and N-12's phone layout are built**: the Chart and Table choice draws the
  table in the canvas's place, and under `md` the table is drawn first, the canvas behind the
  choice. The table's caption is the charts' `{label}: the data`.
- **The pick hint names all four arrows, Enter and Escape**; Escape cancels a pick and does not
  clear a drawn path, which the menu's Clear the path does.
- **An arrowhead keeps its size on screen at every zoom**, as the line does, but never passes two
  fifths of its link, so a short link zoomed far out still shows its line.
- **The view is fitted again when the layout choice changes**, and Chart after Table brings the
  box's scroll back where the table found it. The first fit waits for a box that is still there a
  task later, so a phone's first wide render, gone once the breakpoint is read, fits nothing and
  the canvas is fitted when Chart is chosen.
- **No pinch.** The wheel with Ctrl zooms; a touch pinch is not handled.
- **Ten keys the page did not list**: a node's name without a group, its links' sentence, the
  table's two heads, the menu's name, the legend's name, the layout choice's name, "Show every
  node", Clear the path and the path hint.

### 25e as built: the treemap and the sunburst

Section T, in the barrel family `treemap-chart` (`TreemapChart`, `SunburstChart`, the type
`ShareNode`), in both packages, with the layout in core (`treemapChart.ts`: `shareTree`,
`shareTreeShown`, `squarify`, `treemapTiles`, `treemapTileWords`, `sunburstArcs`,
`shareKeyAction`) and the labels in `labels/treemap-chart.ts`. What the page shows is built as
shown; where it left a choice, or a look it does not draw, this is what was done.

- **One level at a time.** The treemap draws the shown part's children only (`depth` 1). Depth 2,
  children drawn inside a 20px head, has no picture on the page and is not built.
- **`path` holds the ids below the root**, not the root's own: `[]` is the root. It is followed
  only as far as it names parts with children, so a path that ends on a leaf shows the leaf's
  parent. Vue writes it `v-model:path`; React takes `path`, `onPathChange` and `defaultPath`.
- **The trail is the breadcrumbs' look restated on buttons**, in the family's own strings
  (`TREEMAP_TRAIL_*`), not `Breadcrumbs`: a crumb there is a link through the link door or an inert
  span, and a crumb here changes the shown level and opens no page. It is a `nav` named "Levels",
  its last crumb `aria-current="location"`, its separator the breadcrumbs' caret where the page
  draws a "›". A crumb puts the focus back on the tile the level was left by.
- **The sunburst's keys over two rings.** ArrowUp and ArrowDown walk the arcs depth first (an inner
  arc, then its own outer arcs) and clamp; ArrowRight on an inner arc enters its first outer arc,
  and on an outer arc with children goes into them; ArrowLeft climbs from an outer arc to its inner
  arc, and from an inner arc goes up a level. Enter on a branch goes into it. A press of a leaf is
  `arc-press` (`onArcPress`); the treemap's is `tile-press` (`onTilePress`).
- **The centre is a button only while drilled**, named "Go up to {label}"; at the root there is
  nothing above, and the hole is words only. Going up from the last level puts the focus on the arc
  it left, because the centre is gone.
- **After a change of level the status line says where it is**: the shown part's name after going
  in, "Up a level" after going up, then the focused mark.
- **`colourBy="value"` is built for the treemap**, on the four steps of the `sequential` ramp over
  the shown level (core's `heatmapSteps`), with no words and no edge (X-4 A); "Other" stays hatched.
- **The readout**: the treemap's opens beside the held tile, on the side with room; the sunburst's
  is its hole, as the donut's is.
- **The width is measured**: the treemap lays out at `width` (640) on a server and until its box
  is measured, then at the box's width; the height stays `height` (360). The page's 320 by 240
  phone drawing is the same layout at a narrow box, with the caller's `height`.
- **The data tables**: the treemap's holds the shown level (Part, Value, Share); the sunburst's
  holds every drawn arc with its inner arc as a Group column. Neither has a total row.
- **Five label keys the page did not list**: "Includes {labels}" for "Other", and the tables'
  heads Part, Group, Value and Share.
- **No contract entry.** The tile's ink on each series wash and each series edge on its wash were
  entered with 25a; their sites now name `treemap-chart/treemapChartClasses.ts` (`TREEMAP_NAME`,
  `TREEMAP_VALUE`, `TREEMAP_EDGE`, and `TREEMAP_STEP_FILL` for the scale's steps and the ramp). The
  sunburst's full fills are the `series` entry against `--card`, and the hatch the recorded hatch
  entry.
- **A request to focus a new level waits for that level.** Going in or up by a key, a crumb, the
  centre, and a press that drills while the focus is on the marks (a click, or a screen reader's
  activation) all ask for the new level's mark; the request is kept until the shown path is the
  one it asked for, and is dropped when the path becomes another, when the focus is taken to a
  control outside the chart, and on the next key or press anywhere. It takes the focus only from
  inside the chart, or from nowhere (a removed mark's), so a caller who declines or defers a
  controlled `path` loses nothing to it.
- **The tiles' words are laid out left to right** (`[direction:ltr]` on `TREEMAP_WORDS`) inside the
  mirrored drawing, as the page's right-to-left treemap does on its `svg`; only the words take it,
  because the marks' group keeps the page's direction for the keys.
- **"Other" stays a target.** A level's "Other" that would be drawn under 6px on a side is given
  more room than its value, up to a tenth of the level; its share and value stay its own.
- **The hole's words are fitted to the hole** (core's `sunburstCentreFit`, by the tiles' estimate
  from the characters), cut with an ellipsis; the mark's name and the table carry them whole. A
  centre press that keeps the centre says "Up a level" and the new level in the status line.
- **A sunburst arc's name carries its place**, "n of m" over the depth-first walk, as a tile's
  does.

### 25f as built: the sankey

`sankey-chart` shipped in both packages, `SankeyChart` in the barrel with the types `SankeyNode`,
`SankeyLink` and `SankeyGroup`, its layout and keys in core (`sankeyChart.ts`: `sankeyLayout` and
`sankeyKeyAction`); what the shipped code does that the page does not say, or says otherwise:

- **One contract entry is new**, the resting link: `--muted-foreground` at 20% over `--card`,
  against `--card`, recorded at 1.31-1.47 and not enforced (1.31 1.42 1.31 1.46 1.31 1.47 in house
  order, the gate's indicator path, the page's figures). A lit link is the sequential scale's 30%
  step, whose entry names it (`SANKEY_LINK_LIT`). The node bar against a link (2.30 at worst on the
  page) is measured by hand only, as the page has it.
- **The columns' order is computed, not the caller's.** Each column starts in the caller's order;
  up to four rounds of a weighted barycentre sweep forwards and backwards are kept only where they
  cross fewer links (pairs of links that swap places over the columns both span, a link that skips
  a column included, weighted by their values), so the page's data draws Second-hand above
  Wholesaler and Kept as spares above Fitted to a bike. A link that skips a column still runs
  behind the bars and names of the columns between: no dummy node lifts it clear.
- **A node stands in the column of its longest path from a source**, and is as tall as the larger
  of its flows in and out, at least 2px; the scale is the tightest column's, with the bars at 2px
  taken from the room first. A crowded column narrows its 10px gap, down to 2px, and one that
  cannot stand in `height` even then makes the drawing taller, so no bar or name leaves it. A
  link's bands leave and reach a bar in the order of the far nodes' centres.
- **A link that would close a loop is left out and said** (K-5: links are taken in the caller's
  order, and one whose target already reaches its source is the one left out). A link at 0 or
  under, not a finite number, or naming a node not given is left out without a word, and so is a
  node no drawn link touches; a chart with no link to draw is the empty state.
- **The colours are the groups'.** A node's group takes a series colour in the order of `groups`
  and then of the nodes; past `maxCategories` (6, "Other" counted) the groups with the least flow
  fold into the hatched "Other" of X-2 A, each bar inside its 1.5px ring. Every node that names no
  group shares one key (core's `SANKEY_UNGROUPED`), so a chart without groups is drawn in
  `--series-1` and hatches nothing: K says "their group's series role", and a hatch on a real
  node that is in no fold would be a state the page never names. The page's own drawing cycles
  the five colours down each column; nothing in the props can ask for that. A group's `role` (a
  custom property) replaces its colour. A group's `label` is read nowhere yet: the page draws no
  legend.
- **"Other" says what it holds**, as X-2 A asks of the readout and the table: a folded node is
  named "Other: {label}" (`sankeyOtherNode` over `chartOther`) by its bar, the readout, the status
  line, its neighbours' flows and the table's cells.
- **A pointer's target is a hit area, not the bar.** Under each bar lies a transparent rect
  (`SANKEY_HIT`) 24px wide and tall (core's `SANKEY_HIT_MIN`, X-12), cut halfway to the nodes
  above and below it, which takes the pointer's hover and press only; the bar keeps the tab stop,
  its name and the ring, and is drawn over its hit area. A press on a hit area focuses its bar as
  the pointer goes down, as a press on the bar does, and draws no ring for the pointer. **X-12 is
  not met in a crowded column**: there the cut leaves less than 24px (about 4px for 40 nodes at the
  least gap), because two hit areas never overlap; a dense column is read by the keyboard, the
  readout and the table.
- **A crowded column drops names**, as the page allows: in each column the names are kept by flow,
  largest first, and one whose middle is nearer than a name's height (31px, 17px without values)
  to a kept one is not drawn (core's `sankeyNamed`). Its bar, the readout, the status line and the
  table still name it.
- **The names and values are HTML over the drawing**, placed in the reading direction beside each
  bar (the last column's on the bar's start side), so that the bars' group can be mirrored right to
  left (`rtl:-scale-x-100`) without turning a word; `SANKEY_VALUE` is the drawing's 11.5px
  secondary ink, where the page's class list says only "as the funnel's".
- **The chart is laid out at its measured width**, 640 on a server and until it is measured, and
  `height` (280) sets the drawing's height. Narrower than 480 the values move into the readout and
  narrower than 360 the table is the chart, with no Chart and Table choice.
- **The readout** opens beside the held node, on its name's side, headed "{label} · {value}", with
  a row per link in and out ("From Wholesaler 100", "To Billed 128"); the rows carry no swatch.
- **The status line** says the node with its flows in and out and each link by name ("Fitted to a
  bike: 150 in, from Second-hand 30, …; 150 out, to Billed 128, Under warranty 22"), in the order
  the bands are drawn.
- **The ring** is a rect 2 out from the bar (`SANKEY_RING_OFFSET`), past the 1px gap of X-8 A,
  drawn after every mark for the keyboard only, off paper. Escape, the held node and a press only
  where `node-press` (`onNodePress`) is listened for follow the pie's model (25a).
- **The empty state has no slot**, as the heatmaps' has none (25b): a chart with no link to draw
  draws the `EmptyState` X-9 names as the default, with the charts' "No data".
- **The breakpoints are the family's own.** "A phone" is 480px, where the values leave the bars;
  360px, where the table is the chart, is the page's. The loading look is three columns of
  `--muted` bars, the kind's own shape (X-9 A).
- **Eight label keys the page does not name**: the status line and its parts (`sankeyStatus`,
  `sankeyFlowIn`, `sankeyFlowOut`, `sankeyFlowLink`), the table's three heads (`sankeyLinkFrom`,
  `sankeyLinkTo`, `sankeyLinkValue`) and a folded node's name (`sankeyOtherNode`), in all six
  catalogues.
- **A source and a sink name a zero side**: a node's name is the page's "{label}: {in} in, {out}
  out", so a source reads "Wholesaler: 0 in, 120 out"; the status line names only the sides that
  carry flow. Naming only those sides in the bar's name too is the owner's wording call.

### Stage 25, N: the network graph, editing (25h), as built (2026-12-27)

N-9 A, behind `editable` (off), in both packages. Every edit is a `GraphChange` on the one
`GraphDocument`: core's `applyGraphEdit` (`networkGraphEdit.ts`) takes a move, an add, a remove,
a link, an unlink, a rename or a pin and returns the new document and its change, or `null` for an
edit that changes nothing. Vue writes `update:modelValue` with the change second and then
`edit`; React calls `onValueChange(next, change)` and then `onEdit(change)`, with `defaultValue`
for a graph that keeps its own document. The event is not named `change`, so that a native
`change` from a field inside the graph (the filter) still reaches a consumer's `@change` or
`onChange` on the root, as it did before editing existed.

- **Adding and renaming ask for the name in a dialog.** The head's "Add a node" (an outline `sm`
  button with the plus) puts the node in the middle of the view, a double press on the canvas puts
  it under the pointer, and the menu's Rename opens the same dialog with the name in it. The page
  shows the entry points and not the dialog: it is a `Dialog` of size `sm` with one `FormField`
  ("Name"), Cancel and a save button that is disabled with the reason "Give the node a name" while
  the field is empty. A new node is `node-N`, a new link `link-N`, the first free number. **The
  dialog was approved as built on 2026-12-27**: it is drawn in `stage-25-charts-and-graphs.html`
  (section N, "N-9 · the name dialog", `#n9-dialog`), light and dark, page and phone, empty, filled,
  Rename and both focus states. A cancelled "Add a node" hands the focus back to the head's button
  that opened it; a save hands it to the node added or renamed; a cancelled Rename to its node.
- **The carry is the tree diagram's.** Space on a node, or the menu's Move, lifts it
  (`NETWORK_NODE_LIFTED`); the arrows move it 16px, 4px with Shift, in the reading direction; Space
  or Enter drops and pins it (a drop where it was lifted pins it and moves nothing); Tab drops and
  lets the focus move on; Escape puts it back under `carryEscapeGuard`; a held key acts once.
  The hint bar draws the four arrows (left, right, up, down), Space and Esc as keycaps before the
  words; Space is the sortable list's word (`sortableListKeySpace`), so it is translated.
- **Space lifts while editable, except while "Path from here…" waits for its other end**: then
  Space chooses that end, as Enter does, and lifts nothing. Choosing an end is the task the
  reader started, and a lift there would leave it half done.
- **Pin, and a drop that did not move, pin the node where it is drawn.** Under `force` and
  `layered` a node is drawn off its stored point; the pin edit carries the drawn centre (`at`), so
  the layout keeps the node exactly where the reader saw it. Under `free` the drawn centre is the
  stored point.
- **A drag moves a node and pins it**, past 4px; the click it ends presses nothing. A touch does not
  drag a node, so a phone moves one with Move in its menu. While a pointer drags, another node is
  kept where it is drawn (core's `graphDraw` takes an `anchor`), so the dragged node stays under
  the pointer past the drawing's top or inline start instead of the drawing starting at it; when
  the drag ends the drawing starts at its nodes again and the box scrolls by what that moved.
  **Known limit**: a keyboard carry has no anchor, so a node carried past the top or the start
  draws the rest further in, and the view follows the carried node (it is kept in view).
- **Escape cancels a drag**, of a node or of a link from the end dot, under the same guard: the
  node goes back, the would-be link goes, and the pointer's release and the click after it press
  nothing.
- **Linking.** "Link to…" walks only the nodes not linked to the start yet (the arrows and the
  type-ahead), draws the would-be link, and Enter or a press links; Escape cancels. A start that
  every node is linked to already is refused with that reason. The selected node draws a 12px end
  dot; a drag from it to another node links them, and a link that is there is refused with
  "{from} and {to} are linked already". Refusals are said and shown under the graph for six
  seconds, in the tree diagram's refusal line.
- **Unlinking.** Every link has a 12px press target (`NETWORK_LINK_HIT`) that opens its own menu
  ("Remove the link"), and the node menu's "Remove the link" submenu names each neighbour.
- **Remove** takes the node with its links (one change, keyed node first, then its links' keys, so
  `keys` mixes the two there) and moves the focus to the next node in reading order, else the one
  before; the last node's removal moves it to the head's "Add a node", which an empty editable
  graph keeps drawn over its empty state. **Pin** and **Unpin** keep the node where it stands; a pinned node's name ends in
  ", pinned" while the graph is editable.
- **History**: with `history` (on), Ctrl or Meta with Z undoes and with Shift redoes, 50 changes,
  outside a text field and never while a node is carried; the head draws Undo and Redo. A document
  the caller hands back after an edit keeps the history; any other is a load and clears it.
  `history` off draws no buttons and leaves the keys to the application.
- **A node that leaves the document ends its carry or its "Link to…"** (a parent that hands back
  a document without it), in both packages, and the guard lets the next Escape go.
- **Deviations**: `NETWORK_NODE_LIFTED` is not the page's `ring-2 ring-primary shadow-lg` but the
  tree diagram's and the workflow builder's lifted string, a 2px inset `--primary` shadow and the
  drop shadow, with `z-10`, so the carried pill draws above the pills it crosses and shares one
  lifted look with the other canvases. The page's pin glyph is drawn: a new `PinIcon` (in both
  icon doors) at 13px in `--muted-foreground` (`NETWORK_NODE_PIN`) on a carried node and on every
  pinned node while the graph is editable, beside the name; the name ends in ", pinned"
  (below). The layout and the view are not
  written to the document by an edit.
- **Looks the page does not show**, built from the parts named: the end dot (the Gantt chart's link
  dot at 12px: a `--card` circle in a 2px inset `--primary` ring on the pill's inline end edge,
  `NETWORK_NODE_END_DOT`, fine pointers only), the link's menu (the row actions' menu with one
  row), the refusal line (the tree diagram's), Undo and Redo (outline `icon-sm` buttons with the
  undo glyph, mirrored for Redo) and the would-be link (the path's 2.5px `--primary` line,
  `NETWORK_PATH`), whose reached node takes the lifted look. The page's "Pinned" is shipped as
  `networkNodePinned`, "{node}, pinned", the node's name with the word after it.

### 25d as built: the radar

`radar-chart` shipped in the barrel of both packages, from section Y as approved, drawn in SVG from
core's `radarChartLayout`; what the shipped code does that the page does not say, or says
otherwise:

- **The held axis is cued by its spoke alone.** The page draws the focused axis's spoke in
  `--muted-foreground` at 1.5px (`RADAR_SPOKE_ACTIVE`) and no ring, so no `CHART_MARK_FOCUS` is
  drawn: an axis has no shape of its own to ring. The spoke is the radio circle's
  `--muted-foreground` against `--card` entry (5.49 at worst, kingfisher light), enforced at 3:1.
  This is the one chart kind whose focus cue is not X-8's ring, and the owner's to confirm.
- **While an axis holds the focus the pointer lights no spoke.** With the spoke as the only focus
  cue, a pointer that lit a second spoke would leave two identical spokes and a readout that
  follows the pointer while the status line says the focused axis. So a pointer over a wedge holds
  its axis only while no axis has the focus; with the focus inside, also after Escape, the pointer
  changes nothing, and once the focus leaves it holds again. The other ways (a weaker hover spoke,
  or the pointer moving the roving focus) were not taken; the owner's to confirm with the spoke.
- **On paper the held spoke is a spoke at rest** (`print:stroke-border print:[stroke-width:1]` in
  `RADAR_SPOKE_ACTIVE`): it goes with the readout, which is off paper (X-11 A), so a page printed
  while an axis is held draws no cue that nothing on the page explains.
- **An axis's place is a wedge** round its spoke, half way to each neighbour and out to the outer
  ring, transparent: it takes the focus, the roving `tabindex` and a pointer's hover, and draws
  nothing.
- **The tint is opaque**: `color-mix(in srgb, var(--series-n) 10%, var(--card))`, the page's mix
  without its `fill-opacity: .9`, so a tint is exactly the 10% wash over a card the area entries
  read (the hundred-and-twelfth to the hundred-and-sixteenth of `indicators`, whose sites name the
  radar). Where two tints overlap the later one covers the earlier; the lines are drawn after
  every tint, each in its 5px casing of the card, so no line is read on a tint.
- **The shapes are core's** (`SERIES_SHAPES`, `seriesShapePath`), so the scatter in the chart
  door draws the same five: circle, square, triangle, diamond and cross, the cross stroked at
  2.2px and the others filled inside a 1px `--card` stroke, at the page's size 3.4.
- **Five rings, one scale.** The scale runs from 0 to the largest `max`, or the largest value where
  no axis names one (1 when nothing is above 0), and the hidden series count in it, so the scale
  does not move when a series is hidden. Past the fifth, series are ignored and left out of the
  scale. A value under 0, not a finite number or not given is drawn at the middle, and one that is
  not a finite number reads as a dash.
- **Fewer than three axes, or no series, is the empty state.**
- **No press.** The page names none, so Enter and Space stay the page's; the arrows clamp (core's
  `chartMarkKey`) and Escape lets the held axis go under `carryEscapeGuard`, as on the pie.
- **The axis names are HTML**, placed by core's label place (a side and a vertical place, chosen
  at sin ±0.1 and cos ±0.6) with `inset-inline-*`, so right to left only the drawing is mirrored
  and the names read in their own direction. The readout opens in the drawing's top corner away
  from the held axis's name.
- **The legend is a group of toggles** (`LEGEND_BUTTON`) named "Series", each with its series'
  shape; a hidden series' mark is an empty ring of the secondary ink. `hiddenSeries` is a named
  model (`v-model:hidden-series`; `hiddenSeries`, `onHiddenSeriesChange`, `defaultHiddenSeries`).
- **Five keys beyond the common chart words**: the summary, an axis's name, "{value} of {max}",
  the legend's name ("Series") and the table's first head ("Axis"). The table's rows are the axes
  and its columns the shown series.
- **The loading look is three muted bars**, as for every kind but a pie and a heatmap.
- **No new contract entry.** The rings and spokes are the `--border` against `--card` entry
  (recorded), the held spoke the `--muted-foreground` against `--card` entry, the axis names the
  `--muted-foreground` on `--card` pair, the tints the area entries and the lines and points the
  `series` entry, by their casing; each of those names the radar as a site.

### 25d as built: the scatter

`ScatterChart` shipped in the `chart` door of both packages, from section S as approved, on
chart.js's `scatter` type and client-only like the line chart; what the shipped code does that the
page does not say, or says otherwise:

- **The points are drawn by the chart's own plugin, not by `pointStyle`.** Every dataset hands
  chart.js a radius of 0, and the chart's own plugin (`createScatterPlugin`,
  `chart/scatterChartPlugins.ts`) draws each point
  from core's `seriesShapePath`, the radar's shapes, so the canvas, the legend's swatches and the
  radar draw the same five: a filled shape in a 1px casing of the ground, the cross stroked 2.2px
  over a 4.2px casing of the ground, since a cross has no fill to case. chart.js lays out the
  scales and nothing else. What the plugin paints is not in chart.js's options: the component
  hands it a read function, so a held point that moves repaints the canvas (`chart.draw()`) and
  lays nothing out again, and no mark passes through chart.js's option resolver. A shape's path is
  built once per shape and moved to each point.
- **A given domain fixes its axis.** A point outside `xDomain` or `yDomain` is not drawn, walked,
  pointed at, counted in the summary or listed in the table, and every mark is clipped to the plot
  area, as chart.js clips a dataset it draws, so a bubble at the domain's edge stops at the axis.
  The ring is drawn outside the clip, round a mark whose centre is inside the area only.
- **A bubble's tint is opaque**, the 10% wash mixed over the ground in sRGB, so it reads on the
  entries the line chart's area names, and the largest bubble is drawn first across every series,
  not only within one (`paintOrder`). The page's `fill-opacity: .92` is not kept.
- **A bubble's radius** is 20px at the largest size drawn and in proportion to the square root
  below it, never under 3px (core's `bubbleRadius`); the page's `5 + 5√size` is a drawing, not a
  rule. With no `xDomain` or `yDomain` a bubble chart takes 8% of grace on each axis, so an edge
  bubble is not cut.
- **The ring** is 2px of `--ring` at 7.5px round a point and 3px outside a bubble, the page's two
  sizes, drawn after every mark. The plot's own focus is `BAR_PLOT`'s outset ring.
- **The keys** are core's `scatterKeyAction`. **ArrowUp goes to the next shown series and
  ArrowDown to the previous one**: the page's S-4 A says "ArrowUp and ArrowDown to the nearest
  point in x of the next or previous shown series", and this follows that wording literally,
  respectively, which is the reverse of the pie's and the radar's ArrowDown-is-next; the owner's to
  confirm. With nothing held, ArrowRight, ArrowDown and Home arrive on the first point in x of the
  first shown series, and ArrowLeft, ArrowUp and End on the last point of the last one, as a
  listbox does ("Keyboard ends"). ArrowUp and ArrowDown pass over a hidden or an empty series, and
  a tie in x goes to the earlier point. Enter and Space stay the page's: a point has no press.
- **Escape lets go of any held point**, whether the keys or the pointer hold it, while the plot has
  the focus, under `carryEscapeGuard` as the pie's does, so a dialog round the chart stays open
  and the next Escape is its. A change of `series` finds the held point again by its series' id
  and its two values; a hold whose point is gone, or whose series is hidden, is let go, so no stale
  hold swallows an Escape.
- **The readout** heads with the point's `label` and its series, the page's "Job 2417 · Brakes",
  through `scatterChartPointName`, then one row per axis and the size, with no swatch. The status
  line says the two names with a comma instead (`scatterChartPointSpoken`, "Job 2417, Brakes"), so
  no screen reader says the dot, through `scatterChartPoint` or `scatterChartPointSize`.
- **The size key** is the page's two rings, then the smallest and the largest size drawn
  ("1 · 4", `scatterChartSizeRange`); `sizeLabel` names it, "Size" (`scatterChartSize`) when not
  given. The key is `aria-hidden`: the table carries every size. Its rings are the page's two fixed
  sizes, a symbol of the rule rather than the smallest and the largest bubble.
- **Eight words arrived** in `CHART_LABELS`, in all six catalogues: the summary, the point's and
  the bubble's reading, the size's default name, the table's point column, the readout's heading,
  the status line's name and the size key's range. The loading, error,
  empty and table words are the common chart words the pie and the radar take.
- **States follow the radar's**: three loading bars, the error with "Try again" when `retry` is
  listened for, the `EmptyState` when no series has a finite point, and the hidden table with
  `table="toggle"` and `printTable`. The line chart's `empty` slot is not taken (one owner question
  for every stage-25 kind, `docs/residuals.md`).
- **The table lists the drawn points of the shown series**, as X-6's "of what it draws" asks; a
  hidden series, and a point outside a given domain, leave it, where S-4 A's sentence says the
  hidden table "lists every point".
- **No contract entry arrived.** The scatter is a site of the bubble edge entries (the
  hundred-and-forty-eighth to the hundred-and-fifty-second of `indicators`), the area washes (the
  hundred-and-twelfth to the hundred-and-sixteenth), `--border` against a card and `--ring` against
  a card; the points are the `series` entry against `--card`.

## Stage 26: block press in the availability grid's other views (`stage-26-availability-press.html`, 2026-12-25)

**Status: approved on 2026-12-25.** The owner took every recommendation on the page (E-1 A,
E-2 A, E-3 A, E-4 A, P-1 B, P-2 A, P-3 A, T-1 A, T-2 A, T-3 A). Issue #226, three pieces, each with its choices numbered on the page and the
recommended one first; every pairing is measured in house order with `contrast.ts`, and every
colour tone's values come from `toneFromColour` over the shipped grounds. No new contract entry is
proposed.

**E, entries in a day cell** (`scale="days"`, `dayColumns="month"`). The cell is 36px by 48px, so
a titled chip does not fit (28px inside its 4px).

- **E-1 A**, while `block-press` listens, a day's blocks as untitled 14px entries in the block's
  tone, 4px in, stacked from the top in time order, in place of the share bar, the cell's last 14px
  left free to book; B the share bar and a count that opens the day's list; C 96px columns with
  titled chips, a 2976px month.
- **E-2 A**, at three or more the first entry and "+n", which opens `CalendarView`'s "+n more"
  panel restated, each row a `block-press` button; B two entries and no "+n"; C the row as tall as
  its fullest day.
- **E-3 A**, `CalendarView`'s month keys: the day cells stay the one roving stop with the shipped
  keys, Tab from the active day walks its entries and "+n", then leaves, Escape returns to the day;
  B the entries in the roving set; C the grid's widget mode.
- **E-4 A**, an entry or a panel row calls `block-press` only, "+n" opens the panel, the rest of
  the cell calls the shipped `slot-press`; B an entry that also says the slot.
- The entries take the hours' outset block ring (`AVAILABILITY_BLOCK_BUTTON`), 4.09 against the
  card and 3.76 against `--muted` at worst (noix light), lifted to layer 10 in an `isolate` cell.
  An entry is 28 by 14px, under the 24px target, as a short block in the hours already is.

**P, the phone's bars** (`layout="compact"`). At 360px the bar of `[8, 18]` is 304px, 30.4px an
hour, so the issue's 15px bar is a half-hour booking.

- **P-1 B**, a slop of 20px from each edge, at most a third of a free gap from either side, the
  block under the finger first, then the nearest edge, a tie to the earlier block, so the middle
  third of every gap still books; A the issue's 20px and the nearest edge, under which a gap under
  40px (79 minutes) opens a block wherever tapped; C a 44px target, (44 − width) / 2 a side.
- **P-2 A**, the slop not drawn, and the block a tap took shows a 2px `--primary` ring outside a
  1px `--card` gap while the finger is down (5.79 against the card and 5.32 against `--muted` at
  worst, entries already); B nothing; C the slop drawn as a wash.
- **P-3 A**, the blocks in the bars as buttons, one roving stop with the hours' keys, the bar no
  longer `aria-hidden` or `overflow-hidden`, so the outset ring is whole; B a list of the row's
  blocks under its bar; C nothing. The slop is the pointer's alone.

**T, a title on a colour tone and on a consumer pair.** The derivation's ink is held at 4.5:1 on
the colour's 10% wash, never on its mark, and a pair's ink is defined on its wash too.

- **T-1 A**, a titled colour or pair block drawn on an opaque plate of its 10% wash over the card
  (`color-mix(in srgb, …)`), the derived ink (a pair's ink) and a 1.5px inset outline in the mark
  (a pair's wash): `CalendarView`'s pairing, held by the derivation, the start edge carried round
  the block. For the six job categories the ink reads 4.90 at worst on the plate and the outline
  3.26 against it; the plate is 1.00 to 1.30 against the card. B `CalendarView`'s look unchanged,
  a 3px start edge; C the solid mark under white or black (4.58 at least), a new fill ink in
  `DerivedTone` and no answer for a pair; D the theme's `--card` or `--foreground` on the mark,
  under 4.5 for Storage, E-bike and Frame repair (4.01 at worst, graphite dark), rejected.
- **T-2 A**, where no title is written (the phone's bars, a day's entries) the solid mark, or a
  pair's solid wash, as today; B the plate everywhere.
- **T-3 A**, the plate and the outline at every width in the hours, the title where it fits; B the
  solid mark below the width a title needs.

**Labels.** Three keys in the six catalogues: `availabilityGridMore` ("+{count}"),
`availabilityGridMoreName` ("{count} more on {day}") and `availabilityGridDayList` ("{name},
{day}").

**Contract.** No new entry: the state fills, the rings and the panel's inks are entries already, a
colour is held by its derivation and a pair by its owner. `AvailabilityBlock.tone`'s docblock,
which says a pair or a colour carries no title, changes with T.

### Stage 26 as built (2026-12-25)

Built in core, Vue and React. Core gains `availabilityDayBlocks` (a day's blocks within the shown
hours, in time order, and which are drawn: every one under three, else the first and a count) and
`availabilityTapBlock` with `AVAILABILITY_TAP_SLOP` (P-1 B's slop: the block under the tap, the
later start of two that overlap there, else the nearest edge within the slop capped at a third of
the free gap on that side, a tie to the earlier start). No contract entry was added; the day
list's inks and its ring are sites of the entries that hold them (the 41st, 68th, 75th, 76th, 86th
and 87th of `pairs`, the 84th of `indicators`).

**What the shipped parts do differently from the page, or settle where it left a choice** (both
packages):

- **A row of the "+n" panel closes the panel** when pressed, as `CalendarView`'s rows do (not in a
  disabled grid, where the row presses nothing); Escape closes it and returns the focus to "+n".
  The arrows walk the rows and wrap (core's `movePanelFocus`), and Enter presses once however long
  it is held.
- **The panel's rows draw the inset ring** (`AVAILABILITY_MORE_ROW`), as every control inside a
  popover panel does; "+n" itself draws the outset ring of an entry, lifted to layer 10.
- **An entry's and a panel row's name always carry the day**, whatever the number of days shown:
  the row's name, then the block's kind, times, title and day. The cell's own words keep the day and
  its share, and leave the blocks out. "+n" is named "{count} more on {day}" and has no tooltip.
- **A day that draws entries stands its closed part on the cell's foot**, where the share bar's
  closed part stood on the taken share; the share bar itself is not drawn. A closed day that holds
  bookings draws its entries and "+n" over its hatch (the review's ruling).
- **The day stop follows the focus**: a day whose entry or "+n" takes the focus becomes the grid's
  one stop (`focusin` in Vue, React's bubbling `onFocus`). Escape on a row of the list is the
  panel's, which closes and returns to "+n", also where the panel is drawn in place.
- **A tap's slop reaches across a closure**: a closure is no bookable time, so a tap on one within
  20px of a block presses the block, and one beyond every slop presses nothing. The pressed ring
  and the tap agree, and a row whose calendar is not shown takes no block.
- **A phone's bar draws its off hours and closures in a clipped layer** (`AVAILABILITY_BAR_CLIP`),
  so its rounded corners hold while the bar itself no longer clips and the block buttons beside the
  layer draw their rings whole.
- **A press on an entry, on "+n" or in the day's list never reaches the cell's slot press**: the
  cell ignores a click whose target is inside one of them or inside the list's panel, which matters
  where a portal target of `null` draws the panel in place, inside the cell; portalled, the panel's
  clicks do not reach the cell at all.
- **A titled colour or pair block's plate is an inline property** (`--brix-tone-plate`, the wash's
  10% over `--card` mixed in sRGB), which the plate's class reads: a class naming
  `--brix-tone-wash` raw is refused by `portability.test.ts`, which holds raw values to the
  contract's roles.
- **The pressed ring is computed at the pointer's down** from the same slop as the tap, and let go
  at up, cancel or leave. A tap that the slop gives a block calls `block-press` and is no slot press;
  a tap beyond every slop is the slot press or places the range, as before.
- **A bar whose blocks are buttons** is `isolate overflow-visible` (`AVAILABILITY_BAR_OPEN`), and
  each decorative part inside it (off hours, closures, the suggestion, the range's edges, the now
  line, a no-permission bar's words, a loading bar's skeleton) is `aria-hidden` on its own.
- **The usage examples are unchanged**: neither listens for `block-press`, and the example rules
  keep an optional prop out. The server and hydration suites render the day columns and the phone
  bars with `block-press` as two variants (`VARIANTS`, `examples/serverHarness.ts`). Both playgrounds' month and phone demos listen and print what was
  opened, and the month's 15th holds three bookings, which draws its first and "+2".
- **The Vue template reads an entry from a list** (`dayEntries`) rather than calling `dayEntry` in a
  class position, because `parity:check` reads a same-directory function called there whole.
- **Left over** (`docs/residuals.md`): an entry under the 24px target, a disabled day's pressable
  entries, a day's share in words alone once entries are drawn, no overlap ring on a phone's bar,
  the pressed ring held to the first block, and "+n" opening in a disabled grid.

## The palette decisions (`palette-decisions.html`, 2026-12-25)

**Status: approved on 2026-12-25.** The owner took every recommendation on the page. Each group is
carried out in its own commit, with the gate green after it; ADR 0006's amendment of the same date
records the decisions and the entries they promoted.

- **1, the ring bundle, option A, as built.** noix light's `--ring` is `#008a9e`; the nine recorded
  ring entries are enforced (3.38 at worst, the drop-marked tree row). Every `--ring` reading in
  noix light rises with it: against the page 3.28 to 4.09, against the column 3.12 to 3.90, against
  `--muted` 3.01 to 3.76. The colour tones' ring, measured by hand, reads 3.34 at worst (the blue
  and the near-black).
- **2, the four kingfisher pairings, option A, as built.** `--brand-alt-dark` is `#a84f18` in both
  modes, the light `--muted-foreground` `oklch(0.52 0 0)` and the dark `--brand-ink` `#a3b3b3`; the
  dormant `--accent-head-ink` is retired and the demo's table head keeps `--muted-foreground`. One
  register entry clears its floor and is enforced, the idle-timer chip over a sidebar (5.19 at
  worst). The slider's marker tick against `--primary` falls from 1.97 to 1.70 in kingfisher light
  and stays inside its recorded range.
- **3, the accent sets, option B, as built.** The repository's `theme:check` walks each set over its
  theme (`packages/tokens/tests/accent-sets.test.ts`); the exported `checkTheme` does not, by the
  owner's ruling. amber light binds `--accent-base` `#d4621f` and `--primary` and `--ring`
  `#a34c17`; `--primary-on-wash` stays `#8f4214`. Amber dark's today ring on a selected day read
  1.00 against the fill and was recorded for the set at first; the deviation below closed it.
  amber's and indigo's info-success distances are recorded per set.
- **4, the danger wash ink, option A, as built.** `--destructive-on-wash` is `#c00012` in kingfisher
  light, `#f58b7f` in graphite dark and `#ad2619` in noix light; 18 readings move, and the chosen
  row's danger badge is enforced (4.60 at worst).
- **5, the selection band, option A, as built.** The band is kept. The eight syntax inks on it are
  recorded pairs (1.67 to 5.10) and `--code-foreground` on it is enforced (5.87 at worst), the band
  spelled as `--code-selection` at a `mix` of 1 over `--code-surface`.
- **6, the resting edges, option A, as built.** Accepted as they are, no new role. The light
  `border-input` edges are recorded in the `--input` entries, which now read both modes (1.26 to
  1.82 against the page, 1.26 to 1.66 against a card).
- **7, the appearance swatch's ring, option A, as built.** Accepted and recorded; the entry's reason
  says so.

**Deviation, approved by the owner on 2026-12-25: the today ring on a selected day.** The approved
pages draw today's ring in `--brand-alt` (`--brand-alt-light` in dark) on every day, the selected
one included, and on the compact strip's chosen today as an outline 2px outside the fill. Against
the selected `--primary` fill the orange read 1.05 to 3.08 in light and 1.03 to 1.53 in dark, and
1.00 under kingfisher's amber set in dark, whose `--primary` is that orange; no single colour
clears both the fill and the grounds (2.58 at best). The owner chose the fill's ink: a today ring
on a selected day is an inset 1.5px ring of `--primary-foreground`, as the focus ring there already
is, in every theme and both packages. On the date panel's selected day and a range's ends
(`date-picker/CalendarPanel.vue`, `dayClass`) and the month navigator's selected today
(`MONTH_NAVIGATOR_DAY_TODAY_SELECTED`) the ring stands 2px in from the edge behind a strip of the
fill, `shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]`, so
the 2px inset focus ring, drawn over the same edge, never covers it and the two are not taken for
each other (the owner's second decision of 2026-12-25). The strip's chosen today
(`CALENDAR_STRIP_NUMBER_CHOSEN_TODAY`) keeps a 1.5px inset ring with no gap, on the fill now rather
than outside it, because the strip's focus ring is drawn on the day button and never reaches the
number. It
reads 9.34 9.63 9.65 6.23 5.79 6.05 in house order, and 6.29 under amber dark; the contract's two
selected-day entries (the thirteenth and fourteenth of `indicators`) name every site and are
enforced at 3:1. A today that is not selected keeps the orange ring, and a day inside a range,
on its `bg-primary/20` band, keeps it too.

## Consumer requests, 2026-12-25

Two requests that add an option to a shipped family and draw no new look, so no page was made.

### Recurrence field: an opt-out for following a moved start, as built (issue 227)

`RecurrenceField` takes `followStart` (Vue `follow-start`), `true` by default, which is the
behaviour of Stage 13's decision 7: a start that moves on its own rewrites the parts of the rule
that came from it, and the field writes the rewritten rule. With `false` the field leaves the
rule's text as it is and writes nothing, for an event that already has a stored rule (a weekly
series on Mondays whose first date moves to a Tuesday still repeats on Mondays). Everything that
reads the start still reads the new one: the sentence, the presets, the dates under the field and
the builder's off-start warning. Turning the prop back on writes nothing by itself; only a start
that moves after it does. Both packages, with suites in each; the playground's "A moved start"
block has a "Follow the start" checkbox beside its button.

### Timeline rows: open on one press, and a minimum hit width, as built (issue 225)

`TimelineRows` takes `openOn` (Vue `open-on`), `'double' | 'press'`, `'double'` by default, which
keeps today's opening: Enter on a block at rest, or a double click. With `'press'`, one press or
tap on a block that did not become a drag opens it too (`open`, the event Enter fires), and still
selects it, and so does an assistive technology's click, which has no press count. The focus
never opens; the click a browser makes of Enter or Space (`detail` 0) is the key's, so Space lifts
and Enter opens once, as before. The key is remembered on its block until that click is taken, its
keyup is past, the focus leaves the block or a pointer goes down, so an Enter whose keyup lands in
a dialog it opened blocks no later press. A carried block does not open; the second click of a
double click and the `dblclick` are left out, so a double click opens once; a drag's release
click is swallowed by the pointer engine, as before. A press on a selected block's edge handle
that did not drag opens the block as a press on it does, because the engine swallows the click of
every press that did drag: a narrow selected block is mostly its handles, and a tap on it has to
open it.

Every block is given a hit area, a transparent `span` (`TIMELINE_ROWS_BLOCK_HIT`,
`data-slot="timeline-rows-hit"`, `aria-hidden`) at the block's top and height, at least 44px wide
(WCAG 2.5.5's target size) and 48px under the touch control size (the house floor there, set as
`--brix-timeline-hit` on the root in `control-size.css`), centred on its block. It is clamped
inside a stretch of its row: the row's window, cut halfway across the gap to the nearest block
before and after it in the same lane (core's `timelineHitBounds`). So a block at the window's end
is never pushed and its hit area never leaves the window, and of two neighbours **the nearer one
takes a press in the empty time between them**. Every hit area of a row is drawn before every
block, so **a drawn block always takes a press before any hit area** (its own or a neighbour's,
in another lane included), and the lifted block's layer is untouched. A press on a hit area is a
press on its block: it focuses and selects the block as the pointer goes down, starts the block's
drag from the block's own box, and opens it as the block does. The hit areas are drawn under
`'double'` too, where a double click on one opens its block, and a movable block's hit area takes
the block's move cursor: the cursor over the empty time near a narrow block says that a press
there takes the block, which is intended. The block's drawn look, its place and its markup are
unchanged, so no page was made. The hit area is the block's sibling rather than a part of it,
because the block's `overflow-hidden` box clips a child's hit-testing as well as its paint. Both packages, with
suites in each and core's; the "Two benches" block of both playground pages has an "Open a job on
one press" checkbox. What no browser has seen is in `docs/residuals.md`.

## Stage 27: an accent edge on the stat tile (`stage-27-stat-tile-edge.html`, 2026-12-26)

**Status: approved on 2026-12-26.** The owner took every recommendation on the page (E-1 A to
E-6 A): `edge?: StateTone` alone; a 3px inline-start border with the start padding reduced to
13px; the edge inside the ring, at full strength on the hover ground and under focus; no edge
while the tile loads or is in error; the tone draws the edge and nothing else; the tile size
only, not the summary. Every edge is a status dot entry against `--card` and the page already,
so no contract entry arrives.

### 27 as built

`StatTile` takes `edge?: StateTone` in both packages, as the page draws it, with no deviation.
The edge is one map of class strings, `TILE_EDGE`, restated in both packages: `border-s-[3px]`
and `ps-[13px]` with the tone's border fill (`border-s-info`, `border-s-success`,
`border-s-warning`, `border-s-destructive` for `danger`, `border-s-muted-foreground` for
`neutral`), the roles `stateToneDotClasses` fills the status dot with. It is added after the
interactive classes and before a consumer's `class`, so a tile with no `edge` keeps its root
string byte for byte. A tile that is `loading` or in `error` draws none, and the `summary` size
draws none and gives no warning. `stat-tile/StatTile.vue` is named as a site of the five
`--card` entries the page's table names (the thirty-fifth, thirty-sixth, thirty-eighth,
thirty-ninth and sixty-second of `indicators`). The suites in both packages pin the five strings,
the root without the prop, the logical side under `dir="rtl"`, the interactive tile, the loading
and error states and the summary size; both playground pages have an "An accent edge" block. The
usage examples are unchanged, because they set no optional prop. Not seen in a browser: the edge
against the hover ground and the focus ring, and its place in a right-to-left page.

## Tree navigation: a tree that selects, as built (issue 248, no page, 2026-12-26)

**Status: built in both packages on 2026-12-26**, with no page of its own, because it gives the
tree no look it does not have: the selected row takes the current row's look
(`navRowCurrentClass`, `navIconCurrentClass`), and the chevron keeps `TREE_NAV_TOGGLE`.

`mode?: 'navigation' | 'select'`, `navigation` by default. In `select` the root is
`aria-multiselectable="false"`, a `selected` model (Vue `v-model:selected`; React `selected`,
`onSelectedChange` and `defaultSelected`) names the chosen row, which is `aria-selected="true"`
and every other row `aria-selected="false"`; a failed row carries neither, because it is not a
record. No row is `aria-current`, and `current` is not read, so one key never means two things. A
press, Enter, or Space outside a running type-ahead prefix (once however long it is held), on a row
that is not disabled, sets the model and then emits `select`, as before; Space inside a prefix is
still part of the name being typed.
No row is a link (`to` is not drawn), so every row is a `div` that takes the pointer cursor
(`navRowInteractiveClass`) unless it is disabled. The selected row's folders open as the current
row's do, and it is the tab stop.

**The chevron** is a `button` (`type="button"`, `tabindex="-1"`) named "Expand {name}" or
"Collapse {name}" (`treeNavExpand`, `treeNavCollapse`, in all six catalogues), and keeps its name
while its spinner shows. **It is not a tab stop, and that answers the issue**: the issue asks for
it to be reachable "by Tab or by the tree's arrow keys", and the tree's arrow keys are the answer
taken, as decided on review. The tree view pattern already opens and shuts a folder with
ArrowRight and ArrowLeft on one tab stop, so a second stop per folder would only break that
pattern; the arrows do the chevron's work without putting the focus on it. The name serves a
pointer, a voice control and a screen reader's reading cursor. **It never keeps the focus**: a
press calls `preventDefault` on `mousedown`, so the focus does not move to it, and focus that
reaches it some other way (a screen reader's cursor, a script's `focus()`) is handed to its row
on `focus`. So it draws no ring of its own and needs none: the row holds the focus, with its ring
(the sixth kind) and the tree's keys. A press opens or shuts without selecting and puts the focus
on its row. **Its hit area is 24px** (WCAG 2.5.8) round the 15px glyph, an empty `after:` box
4.5px past each edge (`TREE_NAV_TOGGLE_TARGET`), which draws nothing, so the look is unchanged;
it takes a press 4.5px into the row beside it.
A real button is valid there because no row of a tree that selects is a link. So that the
chevron's name does not join the row's, the row is named by `aria-labelledby` over its label, its
spoken count and its end. Without `mode` nothing changes: the chevron stays an `aria-hidden`
`span`, and the suites pin that. Not seen in a browser: the chevron's name in a screen reader's
reading cursor, and the focus a press on it hands back.

## Slider: a number field beside the track (`slider-number-field.html`, 2026-12-26)

**Status: approved on 2026-12-27.** The owner took every recommendation on the page (N-1 A to
N-8 A), and added one point: the unit reaches assistive technology. It joins the field's
`aria-describedby` through a visually hidden span with an id, and the visible unit stays
`aria-hidden`, so the field reads "Tyre pressure, edit text, 4, bar". Every pairing the field
draws is an entry already, so no contract entry arrives.

### #242 as built, owner decisions of 2026-12-27

`Slider` takes `editable` and `unit` in both packages. The field box is `Input`'s look restated
in `sliderClasses.ts` (`SLIDER_FIELD`, with `SLIDER_FIELD_INPUT` and `SLIDER_FIELD_UNIT`): the
resting `--muted-foreground` edge, a transparent ground in light and `dark:bg-input/30`, the
recipe's outset ring behind `focus-within:` and the edge recoloured to `--ring` while valid, the
full-strength invalid edge and the halo, and the ring restated under `aria-invalid:focus-within:`
so it wins over the halo in both rule orders (`sliderCascade.test.*` in both packages). An
editable root is a grid (`SLIDER_EDITABLE`, and `SLIDER_EDITABLE_RANGE` for a range), so the
bounds row sits under the track's column (`SLIDER_BOUNDS_RANGE`) and a marker's caption keeps its
place. The field is `type="text"` with `inputmode="decimal"`; its width is `ch` from core's
`sliderFieldChars` (the longest integer part, a minus sign, the step's decimals), so it follows
the touch size's larger type. Under `data-brix-control-size="touch"` the field is 48px with a
12px corner, 18px type and 16px of inline padding (`control-size.css`, a target in
`control-size-targets.test.ts`).

Core gains `sliderPlaces`, `writeSliderNumber`, `parseSliderNumber`, `snapSliderValue` and
`sliderFieldChars`. A number is written with no grouping and read only with the page's decimal
separator, so "6,5" is a number in German and "4.5" is not; a unit, a group separator and an
empty text are no number. It is written in the page language's own digits, and read in them or
in Latin digits with the direction marks ignored, so whatever the field writes reads back
(measured in `ar`, `ar-EG` and `fa`, where the first build refused its own text). A committed number is clamped and snapped to the step from `min`; a
value at or past an end stays that end, so a step that does not divide the range still reaches
`max`. The typing rules are the page's table: nothing is emitted while typing; Enter (which never
submits the form) and leaving the field commit, emitting the value and `commit` once each and
only when the value changed; ArrowUp and ArrowDown step and commit, ten steps with Shift or by
Page Up and Page Down, from the typed number where there is one; an arrow with Alt, Ctrl or Meta
and Home and End are the field's caret keys. Escape puts the value back while the text differs
from it or the field is invalid, taken before a layer round the slider hears it (Vue
`takeListEscape`, React `useEscapeGuard`), and an Escape with nothing to put back is left to the
dialog round it. A thumb's move is shown in the field unless the field holds the focus with a text
of its own: a focused field with nothing typed follows the value, and a value a parent refuses
after Enter is shown again (the first Vue build kept the old text and wrote it back on leaving). A range draws "From" before the track and "To" after it (`sliderFrom`, `sliderTo`); a
"From" past "To" is clamped to it, and the other way round.

A text that is not a number is named once the field is left, and Enter does nothing for it: the
field and its box take `aria-invalid`, and the new word `sliderNotANumber` ("Enter a number from
{min} to {max}.", in all six catalogues) is shown. Inside a `FormField` it goes through the new
`setControlError` on the field's context, beside `setLabelEnd`: the field draws it as its error
line and names it in `describedBy`, a caller's own `error` wins, and the field's `invalid` and
`aria-invalid` stay the caller's, so the thumb does not turn red for a text in the field (N-5 A).
Outside one, the slider draws it under its row (`SLIDER_ERROR`, `role="alert"`), and the
field and the thumbs are described by it, as a `FormField`'s error describes both. With `editable`
the value shown is never drawn, at the label's end or in its row, also without `hideValue`.

Naming: the field takes the slider's `id` (a `FormField`'s, so its label focuses the field; a
range's goes to "From", and the group keeps `aria-labelledby`), its `aria-label` or
`aria-labelledby`, `aria-describedby`, `aria-invalid` and `aria-required`; the thumbs keep their
names and stay tab stops before the field. The unit's hidden span is first in the field's
description, then the caller's ids, then the slider's own error; the span is `aria-hidden`, so
the description reads it and browse mode does not read it on its own. Without `format`, `unit` also
follows the number after a no-break space in the end labels and `aria-valuetext`, as the meter
writes it; the page drew "0%" with no space there. Without `format` and without `unit`, an
editable slider writes its end labels as its field writes the value, in the page's language. A consumer's `tabIndex` reaches the thumbs
only, never the field.

`slider/` is named as a site of the sixteen entries the page's table names, and of the two over
`--popover` its note names (the ninety-ninth, hundredth, hundred-and-fifth, hundred-and-sixth,
sixty-sixth, sixty-seventh, thirtieth and thirty-first of `pairs`; the fortieth, thirty-ninth,
ninety-first, ninety-second, eighty-sixth, eighty-third, forty-second, thirty-sixth,
ninety-third and ninety-fourth of `indicators`). The number field is a row of
`handlerOrder.test.ts`, and both playground pages have an "Editable value" block. The usage
examples are unchanged, because they set no optional prop. Not seen in a browser: the field's
width in each theme's type, its focus ring beside a focused thumb, the touch row, and a screen
reader's reading of the field with its unit.
