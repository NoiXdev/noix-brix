# brix wave 2 — the component catalogue

> **Attribute names:** the global DOM attributes this document names were namespaced by
> ADR 0019 (`docs/decisions/0019-namespaced-dom-attributes.md`). The names below are left
> as written: this document records what was decided at the time.

**Status:** approved in outline (source, dependencies, scope and the playground
shell); the per-slice plans are written against it one at a time. Revised after a
builder check whose measurements corrected several of this document's own.

**Spec for wave 1:** written before this repository existed, which is why it lives
in the upstream repository under `docs/superpowers/specs/`. Wave 2 and everything
after it belongs here.

## How the two sources are named here

This repository's denylist (ADR 0007) forbids both products' names in file
contents and file names, and `scrub:check` enforces it over the whole tree —
specs included, tracked or not. Two codenames therefore carry the whole document,
and they are chosen to say what the relationship is, because that is what a
builder needs to know:

- **upstream** — the package brix was extracted from. It is the source of truth
  for look and behaviour; brix must not drift from it.
- **sibling** — a separate product in the same workspace, no inheritance either
  way. It fills holes upstream does not cover.

**The repository holds no map from codename to path, and that is deliberate.**
`scrub:check` walks the filesystem rather than the git index, so a git-ignored
pointer file would fail the check exactly like a tracked one; the only way to
hold the paths inside the repository would be to add an uncheckable path to the
skip list, which is the one thing ADR 0007 forbids. The two absolute paths are
therefore handed to each slice's executor in its dispatch, where they live for
the length of one task and never land on disk here. Every slice plan, every
commit message and the playground's facts bar use the codenames.

**This also binds every port.** The source carries 170 denylist hits across 45
files — mostly test fixtures and comments. A ported family whose fixtures still
name a product does not pass `scrub:check`, so rewriting fixtures into neutral
terms is part of each port, not cleanup afterwards.

## Intent

Wave 1 proved the contract: 48 roles, three themes, a gate, and a real
application consuming the packages from a tarball. It proved it on **five**
component families. A design system that can only dress a button, a badge, a card
and a text input is not yet a design system — every screen anybody actually
builds needs a select, a checkbox, a dialog and a date field, and today each of
those would be hand-rolled per application, which is exactly the duplication this
repository exists to end.

Wave 2 closes that gap: every component family the two existing products own,
moved onto brix's roles, with a playground page for each.

## Goals

- **Parity with upstream first.** Its 37 families are the source of truth for
  look and behaviour.
- **Then the six only the sibling has**: colour picker, icon picker, code editor,
  time picker, PIN field, address field.
- **A preview page for every family**, in one playground, navigable at 46.
- **Every family keeps its tests.** Upstream ships 47 test files across the 33
  families being ported; a port that drops them is not a port. The sibling's six
  have **no component tests at all** — those must be written, not moved.
- **No new hard dependency for 24 of the 33.** `reka-ui`, `@vueuse/core` and
  `class-variance-authority` are already brix dependencies.

## Non-goals

- Changing how anything looks, where a look already exists on brix's roles. This
  is a move, not a redesign. Where a component is below AA today it stays below
  AA and is recorded, exactly as wave 1 recorded its five pairings — a palette
  decision is a separate decision. The sibling's five are the stated exception:
  they have no brix look yet, so they get one (see slice F).
- New components nobody has asked for.
- Publishing. The npm organisation does not exist yet and wave 1 is still
  unpushed.

## Anti-goals

Things that would make this a failure even if every component compiled:

- **Two sources of truth.** If some families follow upstream and others follow
  the sibling's look, the result is a kit, not a system.
- **A dependency per component.** A consumer installing brix to get a checkbox
  must not thereby install a charting library, a cropper and two editors. Wave 1
  shipped a single entry point, which makes this the hardest constraint in the
  wave — see "The five libraries" below.
- **Two mechanisms for one job.** Two overlay engines, two contrast calculators,
  two icon stories. Each is a seam that drifts.
- **A catalogue nobody can navigate.** 48 families behind a single row of links
  is a list, not a catalogue.
- **Green tests over a component that renders wrong.** Wave 1's lesson: the gate
  measured two pairings the system never draws. A ported component whose suite
  passes while the rendered result is unreadable has not been ported.

## What exists today, measured

brix: 139 families, 320591 lines, counted as `scripts/family-facts.mjs` counts them:
newlines in every file of a family's directory, tests included — `address-field`, `appearance-picker`, `autofill`, `availability-grid`, `badge`, `blocking-screen`, `board`, `breadcrumbs`, `build-stamp`, `button`, `calendar-view`, `callout`, `card`, `change-diff`, `chart`, `chat`, `checkbox`, `chip`,
`code-editor`, `colour-picker`, `combobox`, `comments`, `confirm-dialog`, `containers`, `context-menu`, `copy`, `cron-field`, `dashboard-grid`, `data-table`, `date-picker`, `date-range-picker`, `date-time-picker`, `description-list`, `detail-layout`, `dialog`, `diff-view`,
`disclosure`, `distribution-chart`, `drop-area`, `dropdown`, `duration-field`, `empty-state`, `file-preview`, `file-upload`, `filter-bar`, `filter-check-menu`, `form-field`, `frames`, `funnel-chart`, `gantt-chart`, `heatmap`, `icon-picker`, `image-crop-dialog`, `image-upload`, `input`, `ip-field`, `json-viewer`,
`keycap`, `label`, `location-field`, `location-map`, `log-viewer`, `menu`, `message-list`, `message-reader`, `meter`, `money-field`, `month-navigator`, `morph-select`, `multi-select`, `nav`, `network-graph`, `notification-list`, `numeric-keypad`, `page-header`, `pagination`, `panel-stack`, `pie-chart`, `pin-field`, `point-map`, `popover-panel`, `presence`, `progress-bar`, `prose`, `qr-code`, `radar-chart`, `radio-group`, `rating`, `recipient-field`,
`record-avatar`, `recurrence-field`, `relative-time`, `repeatable-rows`, `result-window`, `rich-editor`, `row-actions`, `rule-builder`, `save-bar`, `search-field`, `search-select`, `section-nav`, `segmented-bar`, `segmented-choice`, `select`, `selection-bar`, `session`, `settings`,
`slider`, `sortable-list`, `sortable-tree`, `sparkline`, `spinner`, `split-button`, `stat-tile`, `status-dot`, `stepper`, `switch`, `table`, `tabs`, `tag-input`, `task-list`, `textarea`, `tile-grid`, `time-picker`, `time-zone-select`, `timeline`, `timeline-rows`, `timer-chip`,
`toast`, `tooltip`, `tree-diagram`, `tree-nav`, `update-notice`, `user-menu`, `waterfall-chart`, `web-address-field`, `workflow-builder`.
Beside them, 3,419 lines in the one internal directory no family owns and the facts bar
reports separately per family that composes it (`icon/` 3,419). Its glyphs are public through
the `./icons` door (`src/icons.ts`, outside `components/`, ADR 0013's amendment of 2026-12-26), so
the directory stays internal. `menu/` and `popover-panel/` were
internal too until they were published (Wave 3, slice H), and are now families with their own
pages. Those figures are gated: `derived-numbers-check.mjs` reads the directory out of the
same generated file, counting it once however many families compose it, and its suite fails if a
second internal directory ever appears with no claim naming it. The figures that went stale were
a different pair, from when there were two such directories: the total read 1,207 and `icon/`
read 681 until a reading in slice F, after going stale four times in three days — ungated, three
lines under a family total that was gated, which is the argument for gating them at all. With one
directory left, the total and the directory's own figure are one number, so that sentence can no
longer be a pair and saying what each figure was a figure OF is the whole of the repair.
`lib/` is a further directory no family owns, and the one the figures above leave out: it is public
API (`createSessionMonitor`, `createUpdateCheck`), `scripts/family-facts.mjs` walks only
`src/components/`, and so the session family's bar says nothing of the module behind it. It holds
8,292 lines in `packages/vue/src/lib/`, tests included, gated like the figures above but read from the
directory itself because the facts file does not carry it. `appearance-picker`,
`badge`, `button`, `card` and `input` were the whole of brix when this
document was written (4,322 lines, measured before the facts script existed, so
close to but not exactly comparable); thirteen more are slice A, the plain
controls; eight are slice B — `dialog`, `confirm-dialog`, `tabs`, `table`,
`pagination`, `split-button`, `toast`, `row-actions`; and the last three are slice C, the date
fields — `date-picker` (which also holds `UntilDatePicker`), `date-range-picker` and
`date-time-picker`; slice D is `file-upload`, `image-crop-dialog` and `image-upload`; and the last five are slice F, the
siblings — `time-picker`, `colour-picker`, `icon-picker`, `pin-field` and `address-field`.

**upstream:** 37 families. Four (`badge`, `button`, `card`, `input`) are the ones
brix already has, so **33 are to be ported**.

**upstream, beside the components:** 2,322 lines of modules the families depend
on and the first draft of this document left out entirely — `sessionMonitor`
(1,105), `dateInput` (639), `updateCheck` (282), `toast` (117), `uploadLimit`
(68), `pageSize` (53), `buildStamp` (58). Four more (`theme`, `density`,
`labels`, `utils`) came across in wave 1. These are assigned to slices and to
packages below; a family without its module does not work.

**upstream, two families outside `components/ui`:** `FormField` (121) and
`RowActions` (577) carry `data-slot` names the density rules address by selector,
and both are reusable controls rather than page scaffolding. They join the
catalogue, taking it from 44 families to **46**.

**sibling:** 17 form-related components, of which **6 have no upstream
counterpart** (1,765 lines for the five in slice F, 170 for the code editor).
Their coupling is **not** as favourable as the first draft claimed: three of the
five share a 429-line anchored-panel component built on `@floating-ui/dom`, and
four more modules travel with them (1,270 lines including specs). Only the PIN
field is self-contained.

**Colour, measured over the source rather than sampled.** The first draft said
"zero hardcoded colours in a sample of seven". That was wrong, and the correction
matters because it decides whether the port is mechanical:

- **88 product-ramp utilities** in component templates. Every one of them
  contains a denylist word, so the denylist and invariant 3 point the same way:
  these _must_ resolve to roles. No judgment needed.
- **~171 fixed-palette utilities** in component templates (`text-white` 34,
  `bg-white` 31, …), concentrated in `image-crop-dialog` (55), `toast` (19),
  `image-upload` (18), `file-upload` (14), `dialog` (11). Three of the seven
  families the first draft called clean are not: `textarea` 8, `checkbox` 4,
  `switch` 2.
- Hex literals remain in both chart families, the cropper, `update-notice`,
  `input` and `button`.

**The rule for the 171** — my call, because invariant 3 and the "no redesign"
non-goal point opposite ways and someone has to pick: a fixed-palette utility
that carries **meaning** (a limit warning, a success state, a destructive edge)
resolves to the role that means that, because a theme that cannot restate its
warning colour is not a theme. A fixed-palette utility that is **a swatch** — a
checkerboard behind a transparent image, a cropper's scrim, a fixed status
colour deliberately independent of theme — stays fixed and is recorded. The
playground's facts bar reports the real remaining count per family, so the
decision is visible per component instead of asserted here.

**The rule's first application found a hole in the contract, and it is the same
hole wave 1 recorded.** The limit states on the textarea are `bg-yellow-100
border-yellow-500` for _reached_ and `border-red-600` for _over_, with separate
inks for light and dark. Both carry meaning, so both must resolve — and there is
nowhere to resolve them to. The 48 roles hold `--destructive` and no warning
colour at all, and `--destructive` stands alone: no ink on it, no ink on a wash
of it. brix's own destructive button already works around that, in a comment
wave 1 left in place — _role ink on a wash of itself, the exact shape
`--primary-on-wash` exists for, and `--destructive` has no on-wash counterpart_ —
and that workaround is what measured **3.98 in kingfisher light** in the demo
walkthrough, one of the four rendered pairings below AA.

**Decision: the catalogue opens by adding four roles** — `--warning`,
`--warning-foreground`, `--warning-on-wash`, `--destructive-on-wash` — taking the
contract from 48 to 52. It is additive, it leaves every existing role untouched,
and it does not pre-empt the open palette decision about `--destructive` itself.
It also converts an unmeasurable pairing into a measurable one: kingfisher's
`--destructive` sits outside sRGB and the gate refuses it by design, while an
`-on-wash` ink inside the gamut can be gated like any other.

`--destructive-foreground` is deliberately **not** added: nothing in the
catalogue puts ink on solid destructive, and a role no component names is a role
that drifts.
(Superseded: since stage 22, D, `--destructive-foreground` is an optional role
that falls back to `--background`, named by every solid destructive fill that
carries text; see ADR 0031's amendment of 2026-12-24.)

**Total: 139 families. Shipped: 139. To build: 0.** The total is the catalogue's entries outside
its page groups; shipped is the families that have generated facts (139), which the catalogue's
shipped entries also number; to build is what remains of the total, whether it is to be built or
ported. Nothing remains: the last one, `autofill`, was application-shaped with existing source.
It was a straight port: it already took every string as a prop and knows nothing about where its
entries come from. `build-stamp`, `update-notice` and `session`, the
other three of the four application-shaped families, were generalisations rather than ports and
have shipped; `session` reads application state a design system cannot know, so it takes it by
props and leaves it by events. An earlier wording of this paragraph had the
generalised-or-ported split exactly inverted, reading the slice table's "(generalised, not
ported)" as attaching to `autofill` alone rather than to the three before it; the source settles
it, and so did the playground's own catalogue, which marked `session`
`to-build` and `autofill` `to-port`. That
composition is checkable against the slice table and nothing else: it was written as "5 still to port and 5 still to build" while four
successive ports came off the BUILD side of it, which is what an ungated figure does when each
task renews it without anyone asking which side a family belongs to. **About 23,400 lines of existing source**
— 19,115 of components, 2,322 of upstream modules, 1,270 of sibling modules, 698
of the two slot families — **plus roughly a thousand lines of tests that do not
exist yet** for the sibling's six. About five and a half times the size of brix
when this was written (4,322 lines); against brix as measured after slice B (15,102 lines, a record, not a live count) it is about
one and a half times.

## Approaches considered

### Where the components come from

1. **upstream first, sibling only for its six** — chosen. The look is already
   brix's look, the roles are already bound, and the port is close to mechanical
   for the families with no fixed-palette debt. The six fill genuine holes.
2. _The sibling as the source_ — rejected. It carries another product's
   appearance and would duplicate what upstream already has.
3. _Per-component choice_ — rejected. Best individual results, a design decision
   per family, and a system that drifts.
4. _Fresh design_ — rejected. Most expensive, and nobody has said the upstream
   form controls are wrong.

### The five libraries, and the door they have to come through

Five families carry a library brix does not have today:

| family                  | library                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `rich-editor`           | `@tiptap/vue-3`, `@tiptap/starter-kit`, `@tiptap/extension-link`                                       |
| `code-editor` (sibling) | `@codemirror/*` — the component takes extensions as a prop, so the consumer chooses the language modes |
| `date-picker`           | `@internationalized/date`                                                                              |
| `image-crop-dialog`     | `cropperjs`                                                                                            |
| `chart`                 | `chart.js`, `vue-chartjs`                                                                              |

The decision was **optional `peerDependencies`**, so a consumer who never renders
an editor never installs one. The builder check found that this cannot work as
the package stands, and it is right: `@noix-dev/brix-vue` exports exactly `.`,
`./styles.css` and `./package.json`, every one of those libraries is a static
top-level import, and the root barrel re-exports everything. A consumer's bundler
therefore reaches `cropperjs` whether they render a cropper or not, and a missing
optional peer is a build failure rather than an absent component.

**Decision — per-family subpath exports for the library-bearing families, and
only those.** The 38 families that neither carry an optional peer nor import a family that does keep the root
barrel (46 in the catalogue, less these eight), so
`import { Button } from '@noix-dev/brix-vue'` is unchanged. The eight that sit behind a
library, seven carrying one and `image-upload` importing the crop dialog, get their own subpath
and leave the barrel:

```
@noix-dev/brix-vue/rich-editor   @noix-dev/brix-vue/code-editor   @noix-dev/brix-vue/image-crop-dialog
@noix-dev/brix-vue/chart         @noix-dev/brix-vue/date-picker   @noix-dev/brix-vue/date-range-picker
@noix-dev/brix-vue/date-time-picker   @noix-dev/brix-vue/image-upload
```

Three date families rather than one, because `@internationalized/date` is reached
through `date-picker/CalendarPanel.vue`, which the other two import. "Optional"
there means no date field at all, so all three go behind the door together.

**Amended 2026-12-02 — the doors are nine.** `@noix-dev/brix-vue/comment-composer` joins them, and the
counts in the decision above are the wave-2 state they were written in rather than today's. It is
the second door of the `image-upload` kind and the first one step further out: it carries no
library, and it does not import a library-bearing family's library either — it statically imports
`rich-editor`, whose optional peers are three tiptap packages. The other two members of the
comment family reach no library and stay in the barrel. Any count of doors is re-derived from
`packages/vue/package.json`'s `exports` map; ADR 0014 carries the list.

This amends invariant 9's single entry point, which makes it an ADR — **0014** —
and the pattern already exists in the repository: `@noix-dev/brix-core` ships
`./appearance` as a second subpath and already declares an optional peer in
`peerDependenciesMeta`. Rejected alternatives: `defineAsyncComponent` (moves the
failure to runtime, where a consumer meets it in front of a user rather than in
a build), and five hard dependencies (the "dependency per component" anti-goal,
verbatim).

Each of the five is also the last thing in its slice, so a slice that cannot
resolve a library still delivers everything else in it.

### The sibling's anchored panel

Three of slice F's five (colour picker, icon picker, time picker) share a
429-line `CfAnchoredPanel` built on `@floating-ui/dom`, plus a focus-trap module.
So slice F's "new libraries: none" in the first draft was wrong.

**Decision — reposition the three on reka-ui's Popover, and do not take
`@floating-ui/dom`.** brix already has reka-ui; a second overlay engine in the
same package is the "two mechanisms for one job" anti-goal written out. This
makes slice F a rewrite of the anchoring layer rather than a port, which is why
it moves behind slice B: B establishes the reka-ui overlay pattern on dialog and
toast, and F follows it.

It also **closes invariant 10**, the teleporting fix wave 1 deferred: reka-ui's
Popover teleports, so the three pickers are the forcing function for it.

### Icons: none, rather than a set

All of upstream's UI uses exactly **12 distinct icons**: `CalendarDays`, `Check`,
`ChevronDown`, `ChevronLeft`, `ChevronRight`, `ChevronUp`, `Clock`, `Columns3`,
`Lock`, `Search`, `Timer`, `X`. Taking a third-party icon set as a dependency
would bind every consumer of brix to it for twelve glyphs.

**Decision:** ship those twelve as internal inline SVG symbols drawn in
`currentColor`, and give every component that shows an icon a slot so a consumer
can pass their own. This needs its own ADR (**0013**) because it is a promise
about the public surface: the slot is the supported way in, the twelve are an
implementation detail nobody should import directly.

**The icon picker follows the same rule, and the user confirmed it.** The
sibling's picker offers 190 curated **emoji** with German search keywords in
domain-named groups, and a keyword search that folds umlauts. None of that can
move: brix is English-only, bans domain words, and has just decided to ship no
icon set.

**Decision:** the picker takes its set from the consumer as a **required prop** —
brix ships the mechanics and no data. Concretely, it accepts a list of entries
(value, label, search keywords, group) and a group order, and it owns the grid,
the search field, the keyboard model and the anchored panel. The folding search
travels as a general-purpose helper, because case- and umlaut-folding is not
domain knowledge; the 190 entries and their German keywords stay with the
sibling, which passes them in.

This is the only component in the catalogue with a required data prop, so the
playground page has to carry a demonstration set of its own. That set is part of
the playground, not of brix, and it uses the workshop vocabulary the rest of the
playground already uses.

### Scope: all of it, including the awkward seven

Seven families were proposed for exclusion and the decision was to include them:
`autofill`, `build-stamp`, `session`, `update-notice`, `data-table`, `chart`,
`filter-check-menu` — 5,332 lines.

Three are **not ports but generalisations**: `session`, `build-stamp` and
`update-notice` read application state (the signed-in user, the build identifier,
a version feed) that a design system cannot know. Each needs its data turned into
props or slots before it can move. That work is real and is scheduled in its own
slice rather than hidden inside another one.

### Where the modules live

The 2,322 lines beside the components split by what they need:

- **No framework** → `@noix-dev/brix-core`: `dateInput` (with slice C), `uploadLimit`
  (D), `pageSize` (B), `buildStamp` (H).
- **Vue reactivity** → `@noix-dev/brix-vue` as composables: `toast` (B), `sessionMonitor`
  (H), `updateCheck` (H).

`toast` is a module-level store today, so invariant 7's argument applies to it
verbatim: two resolved copies of the package mean two queues and no error. It
uses the same `Symbol.for` registry the label contract uses (ADR 0008), and its
port is not done until a test proves two imports share one queue.

## The slices

Order is binding where stated; each slice is independently shippable and
independently reviewable. Line counts are existing source — tests that do not
exist yet are extra and called out.

|        | slice                                                                                                                                                                                                                                                            | families | lines         | new libraries                |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------- | ---------------------------- |
| **A0** | the ground — four roles added to the contract, the first five icons as inline SVG (ADR 0013), the playground shell and its registry, the facts-bar generator, the contrast line, the tarball-proof script. The five shipped families move to the new page shape. | 0 new    | —             | none                         |
| **A**  | plain controls — label, checkbox, switch, textarea, select, combobox, search-select, morph-select, segmented-choice, rating, file-preview, record-avatar, form-field                                                                                             | 13       | 2,812         | none                         |
| **B**  | structure and overlays — dialog, confirm-dialog, tabs, table, pagination, split-button, toast, row-actions · modules: `toast`, `pageSize`                                                                                                                        | 8        | 3,172         | none                         |
| **C**  | dates — date-picker, date-range-picker, date-time-picker · module: `dateInput`                                                                                                                                                                                   | 3        | 4,867         | `@internationalized/date`    |
| **D**  | files and media — file-upload, image-upload, image-crop-dialog · module: `uploadLimit`                                                                                                                                                                           | 3        | 2,296         | `cropperjs`                  |
| **E**  | editors — rich-editor (upstream), code-editor (sibling)                                                                                                                                                                                                          | 2        | 446 + tests   | `@tiptap/*`, `@codemirror/*` |
| **F**  | the sibling's rest — colour picker, icon picker, time picker, PIN field, address field · 4 data modules · anchoring rewritten on reka-ui                                                                                                                         | 5        | 3,035 + tests | none                         |
| **G**  | data — data-table, chart, filter-check-menu                                                                                                                                                                                                                      | 3        | 3,895         | `chart.js`, `vue-chartjs`    |
| **H**  | application-shaped — session, build-stamp and update-notice (generalised, not ported), autofill (ported) · modules: `sessionMonitor`, `updateCheck`, `buildStamp`                                                                                                | 4        | 2,882         | none                         |

**A0 goes first, and A follows it.** The split happened while planning A and is
worth stating plainly: A as first drafted held four different kinds of work — a
contract change, a new icon mechanism, the whole playground shell, and thirteen
ports — and a slice like that cannot be reviewed, because a reviewer cannot tell
a failed port from missing ground under it. A0 is the ground: it changes no
component's markup except to move the five shipped families onto the new page
shape, and it is finished when the shell renders those five with generated facts
and a live contrast line.

**Then A.** It needs no new library, it covers the controls that appear in every
form, and it is the honest test of whether the port really is mechanical. Three
of its thirteen reach for an icon, so A0's five SVGs are proven there, and one of
them — the textarea — is the family that forced the four new roles. If A is
mechanical, B and D follow almost by themselves.

**F follows B**, because F's anchoring rewrite needs the reka-ui overlay pattern
B establishes, and because F is the slice that closes invariant 10.

## The playground shell

Approved from a mockup, now in the repository at `docs/design/wave-2-shell.html`
(the first draft left it in a scratch directory, where no reviewer could check
it). It uses the real theme files rather than copied colours.

- **A grouped sidebar** with a search field, replacing the single row of links.
  Each group shows its count. Groups are for readers and do not have to match the
  build slices.
- **The sidebar is generated from one registry file** listing all 46 entries with
  a status — shipped, to port, to build. An entry that is not shipped renders as
  a disabled row with no route: no placeholder pages, no 32 route loaders for
  pages that do not exist, and the routing test keeps awaiting only real routes.
  Slice A adds its 12 statuses and its 12 pages. _(My call; the alternative was
  32 placeholder pages from slice A, which roughly doubles its playground work
  for nothing a reader gains.)_
- **A status dot per entry** and a progress strip in the header reading _"N of 46
  families"_, so the state of the wave is visible without asking.
- **One page shape for every family:** breadcrumb and title, a one-line statement
  of what the component is for and what stands next to it, then a **facts bar**,
  then the sections _Variants_, _States_, _In a form_, _Usage_.
- **The facts bar** carries source (by codename — `upstream · ui/select`), size,
  dependencies, how many role utilities the component binds, how many
  fixed-palette colours it has left, and its test count. These are wave 1's
  lessons made visible. **The figures are generated from source by a script, not
  hand-written** — 46 pages times six numbers is 276 facts that would start
  rotting the day after they were typed, and wave 1 already proved that recorded
  numbers drift from what the code does.
- **"In a form"** is required on every page, not optional. Controls look right
  alone and wrong beside each other; this section judges them against real
  neighbours, and it is where the page-density axis becomes visible.
- **A measured contrast line** — _my call, not asked for_. Each page measures its
  own rendered foreground against its real composited background and shows the
  figure only when it falls below 4.5. Wave 1's demo walkthrough found that the
  recorded analysis was right, but only after the measuring instrument itself had
  been wrong four times; a number the page computes in front of you is worth more
  than a number in a document. This is the gate wave 1 lacked, living where the
  component is drawn.

**Amended 2026-11-30, by the owner.** The three items in this section that count
the build rather than describe the component — the header's progress strip, the
facts bar and the measured contrast line — are behind a `?dev` switch
(`apps/playground/src/lib/devView.ts`) and off by default. Every reason given for
them above still holds and none of them is removed: a measuring sweep arms the
switch, and the arming is remembered for the tab, so it survives the router links
that carry no query. What changed is who the default page is for. At 48 of 48 the
strip counts nothing, and a reader who came to see a component reads over all
three. With the switch off the instrument does not merely hide its panel: it
**takes no reading at all**, because a hidden panel fed by a full walk of every
text element on every arrival would be the worst of both. The playground overview
keeps its colour tiles either way; its two notes about the gates moved behind the
same switch, and the gate sentence stays in the file because `numbers:check`
derives two figures from it.

### The density slots

The page-density rules address eight `data-slot` names by selector, all under
`[data-page-shape]`: `form-field`, `form-section`, `page-head`, `page-identity`,
`status-band`, `record-fields`, `record-avatar`, `collab-block`, plus
`row-actions` in the table rules. "In a form" is required on all 46 pages and is
where the density axis shows, so those selectors have to match something.

**Decision:** a slot that names a **reusable control** becomes a brix family —
`form-field` (slice A), `row-actions` (B), `record-avatar` (A, already in the 37).
A slot that names **page scaffolding** — `form-section`, `page-head`,
`page-identity`, `status-band`, `record-fields`, `collab-block` — stays the
application's markup, and the playground supplies it from one private wrapper
component. brix owns the rules; an application owns the page. The playground is
an application.

### Where the measuring instrument lives

`packages/tokens/tests/contrast.ts` holds the colour maths, and the playground
cannot reach it: it sits under `tests/`, the package's `files` is `["src"]`, and
its exports are CSS paths only. Its parser also accepts `#hex` and `oklch()` and
refuses everything else — including the `rgb()` that `getComputedStyle` returns.

**Decision:** promote it to `packages/tokens/src/contrast.ts` with a `./contrast`
subpath export, and extend the parser to accept `rgb()`/`rgba()`. One instrument,
shipped, used by the theme gate and by the playground's contrast line. Carrying a
second copy would reproduce wave 1's exact failure — two instruments, and the
wrong one believed. The exports change lands with ADR 0014's.

## Constraints

Inherited, unchanged, and binding on every slice:

- English in the repository; the chat language is free.
- Conventional Commits, commitlint-enforced. Commit and push only when asked.
- No component without tests (`components:check` enforces it). For the sibling's
  six this means writing suites, not moving them.
- Components name roles, never ramp rungs — invariant 3, including its one
  measured exception.
- Source ships, not a build (ADR 0002).
- **The tarball proof becomes a script.** Wave 1 did it by hand, which is why
  nothing can verify the subpath-exports decision above. `scripts/tarball-proof.sh`
  packs all three packages, installs them into a throwaway application, imports
  one component per slice through the door that slice uses, and builds. It runs at
  the end of every slice. A throwaway application, not the upstream one: the point
  is to prove a stranger can consume the package.
- **The mockup gate applies to slice F.** Its five components get a look they do
  not have today, which is user-facing UI by the house rule, so a mockup is
  approved before any of the five is implemented. This is not a new decision —
  it is the standing rule applied.
- **Labels are added to the contract per slice**, and every ported component
  converts its German strings to contract keys. Components that take every string
  as a prop today convert to the contract, keeping the props as an override. A
  German string literal inside a component fails both the English rule and, in
  several cases, the denylist.
- Nothing is published or pushed before the playground has been exercised
  locally.
- The denylist (ADR 0007) applies to every file that moves — see "How the two
  sources are named here".

## What is left to the builder

- Per-component prop and slot naming where upstream's differs from brix's
  conventions.
- Whether a family arrives as one component or several (`select` is 11 files
  upstream; `card` is 7 in brix).
- Which role a ported fixed-palette colour resolves to, under the rule above —
  name the role, do not invent a value.
- The exact twelve SVG paths, and which components take an icon slot.

## Open, and deliberately not decided here

- The six palette decisions from wave 1 are still open and are not blocked by
  this work. One of them — whether the badge's five fixed-palette tones are
  deliberate theme-independent status colours — is the same question as the rule
  for the 171, so answering it answers both.
- ~~Whether `data-table` keeps upstream's column API or gets a narrower one —
  decide when slice G is planned, with the component in front of you.~~ **Decided
  in slice G:** the column API is kept whole, and `inset` becomes `flush`.
- ~~`pairs` gaining a mode dimension (wave 1's parked schema change) would let the
  gate cover the dark-mode washes several of these components use. Worth doing
  before slice C.~~ **Done before slice C.** An entry takes `modes`, giving it
  per-mode grounds, shares and floors, with `null` for a mode it is not drawn in.
  What it bought is not one more entry: with a single share per entry the gate read
  the destructive button's dark hover at 5.34 where the button draws 4.38 — a pass
  reported for a failing state.
- ~~The playground's contrast instrument cannot see a surface that only exists
  after an interaction.~~ **Closed by slice B**, as its first task: a page declares
  the open states it wants measured and the walk drives them, reading both the
  `v-if`-gated surfaces (the combobox list, the search select panel and its
  quick-create row) and the portaled ones (the select dropdown, every dialog, every
  menu, the toast host). Ten of the 26 pages declare states today. Two limits came
  with it and are written in `measureContrast.ts`: a surface portaled to a container
  **inside** the application shell is in neither half of the walk and nothing can
  report it, and a highlighted row is only read if something highlights it — which
  needs the pointer, not focus (see CLAUDE.md, "Measuring this system in a browser").
- ~~**The `pairs` schema has no shape for a non-text indicator.** Every entry is ink
  on a ground at 4.5:1, so nothing in the gate can describe a filled shape against
  what surrounds it at the 3:1 WCAG 1.4.11 asks for.~~ **Done before slice C**, in the
  same change as the mode dimension. `contract.json` has an `indicators` list: `ink`
  paints the thing, `against` is what surrounds it, and `over` is what a translucent
  ink composites on — separate from `against`, because an outset `ring-1` is painted
  outside the border box and so composites over the page while being read against the
  panel it rings. The nine entries cover every edge slice B measured by hand, including
  the four kingfisher-dark figures that could only be composited by hand before.

  **An entry below its floor is recorded, not waved through.** `enforced: false` carries
  a `why` and the range the entry was last measured at, and the gate holds it to that
  range: a palette that drags an edge further down fails, and one that lifts it over 3:1
  fails too, with the message saying to enforce the entry. So the open palette decision
  now has a gate that keeps its own figures honest while it is open.

- **The destructive button's hover fails AA in five of the six theme/mode pairs**
  (3.58 graphite dark over a panel, 3.83 kingfisher light), and no alpha closes it:
  walking the wash back towards the resting figure erases the cue. It needs a
  different hover treatment — a darker ink or an inversion to a filled button —
  which is a design decision. Parked with the owner since slice B's confirm dialog;
  the resting state is fixed and gated.
- **Compact density is taller than normal for a row of text** (35 px against 31.75),
  and the measurement that was expected to explain it does not: the kebab a row's
  actions draw is 22 px at both densities, so the extra 8 px of cell padding at
  compact was never compensating for it. The arithmetic for 4 px and 6 px is in
  slice B's row-actions report; `density.css` is unchanged pending the owner.
- **A right-click on a second row does not switch row menus in one gesture**, which
  the source did. Recorded in `docs/design/README.md` with both possible fixes and
  their cost; it is a departure, not a defect of the port.
- **`FamilyPage.vue`'s settle machinery wants an explicit state machine**
  (idle → settling → walking → closing) rather than another guard. **Twelve** defects
  have been closed in it, and the slice's own ledger is where the breakdown lives: of
  the first nine, six were timing and four of those the same sentence — a writer moved
  a deadline and a timer armed against the old one survived — and the twelfth arrived
  in the same commit as the eleventh. A re-review then traced every guard in the file
  and found **no thirteenth**. The last ones were closed with guards on purpose,
  because rewriting the file mid-slice cost more than the exposure; the rewrite is the
  next substantial change to it. Twelve is the argument for doing it, and an earlier
  revision of this bullet said nine, which is the weaker case.
