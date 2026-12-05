# brix wave 3 — layout and navigation

> **Attribute names:** the global DOM attributes this document names were namespaced by
> ADR 0019 (`docs/decisions/0019-namespaced-dom-attributes.md`). The names below are left
> as written: this document records what was decided at the time.

**Status:** draft for the owner. Nothing is built from this until it is approved,
and the look of every part in it goes through the mockup gate first (CLAUDE.md,
house rules) — none of these components has a look in brix today.

**Naming:** this document uses the codenames the wave 2 spec defines. **upstream**
is the package and the applications brix was extracted from; **sibling** is the
separate product in the same workspace. The repository holds no map from codename
to path, for the reason ADR 0007 gives.

## Intent

brix has every control a page needs and nothing to arrange them with. Wave 2
closed with every family in its catalogue shipped: buttons, fields, tables,
overlays, editors, the session surfaces. A consumer can draw every part of a screen and still has to
hand-write the screen.

Upstream has written that screen four times. Measured in its three applications
today: four frames (`AppShell`, `AuthShell`, `PublicShell`, `AccountLayout`), and
in the first of them eight parts totalling **1,129 lines** — the frame and the
layout inside it, the sidebar, the user menu, the bell, the toast strip and two
banners. One of those,
the notification bell, exists **twice**: 310 lines in one application and 236 in
another, two implementations of one idea. A fourth application is planned, which
today means a fifth frame.

The frame is also the piece that consumes wave 2. Upstream's main frame already
composes four families slice H shipped — the idle chip, the session dialogs, the
update notice and the toast host. The arranging parts are what is missing between
those and a running screen.

## Goals

- **A menu that nests.** Sections, groups, items, icons, and a rail that collapses
  to icons. More than upstream's sidebar has today, which is one level.
- **Two doors to it, one implementation.** Hand one component an object, or build
  the same menu out of components.
- **Frames that force nothing.** No region is mandatory. A frame given no footer
  renders no footer element, not an empty one.
- **The containers a page is assembled from:** a section and a box, beside the
  card that already ships.
- **Composable over configurable.** The owner's words: everything should stay as
  modular as possible, and several narrow frames are better than one frame with
  flags.

## Non-goals

- **This is not a port.** Upstream's frames are written against a fixed palette,
  not against brix's roles: across those eight files, **180 uses** of a hard-coded
  colour class (counted by matching the product's own brand ramp, Tailwind's grey
  ramp, and the black/white opacity utilities). Nothing here can be moved across
  and still be a brix component, so every part of this wave gets a look of its own
  — which is why the mockup gate binds the whole wave rather than one slice of it.
- **No application's own affordances.** The global search window, the notification
  bell and its live connection, the impersonation band and the maintenance band
  stay in the application that owns them. They are products of one product's
  rules, and the bell's two implementations differ because the two applications
  differ.
- **No router dependency.** `@noix-dev/brix-vue` must not import `vue-router`; see
  Constraints.
- **No new icons.** ADR 0013 stands: glyphs arrive as slots, and brix ships no
  icon set to pick names from.

## Anti-goals

Things that would make this wave a failure even if every component compiled.

- **Two mechanisms for one job.** If the object door and the component door are
  two implementations, the object door grows a feature the other never sees, and
  a consumer who starts with one and moves to the other finds a different menu.
- **A frame that forces a region.** The moment a frame renders an empty bar for a
  footer nobody asked for, consumers stop using the frame and hand-write it again
  — which is the state this wave exists to end.
- **A menu that cannot say where you are.** A shut group holding the current page
  must say so. Upstream's sidebar already does this and it is the detail most
  likely to be dropped as decoration.
- **A rail that hides its children with no way to reach them.** Collapsed to
  icons, nesting cannot be an accordion: there is no room for it. A collapsed rail
  whose nested items are simply unreachable is worse than a rail that does not
  collapse — and with three levels this applies twice over, to the flyout's own
  children as much as to the rail's.
- **A depth the markup allows and the width does not.** A menu that renders a
  fourth level as an unreadable sliver is a promise the component did not keep.
  The indent clamps and the guide lines carry on; what the look is designed for is
  three levels, and that is written here rather than discovered in a consumer.

## Approaches considered

### The two doors

1. **Two implementations**, one taking an object and one taking slots. Rejected:
   it is the anti-goal above, written down as a plan.
2. **Object only, with a named slot per item** (`#item-customers`). One
   implementation, but the "build it yourself" door becomes a slot-naming
   convention, and it breaks at the first row that is not a menu item — a
   separator carrying a count, a live status line.
3. **Components are the implementation; the object is a thin wrapper over
   them.** Chosen. The object door cannot drift from the component door because
   it _is_ the component door: `NavSidebar` with `items` renders the same
   `NavSection`/`NavGroup`/`NavItem` a consumer would have written.

The icon question decides itself under 3. In the component door an icon is a
slot, as ADR 0013 requires. In the object door `icon` holds **the component
itself**, which the application already imports — not a name, so brix needs no
registry and ADR 0013 is untouched.

### One frame or several

Upstream's four hand-written frames fall into three genuinely different shapes,
not four variations of one:

- **sidebar** — a bar across the top, a navigation column, content beside it
  (upstream's main frame and its account frame);
- **centred** — a bar, a column of content at a maximum width, a footer under it
  (its public pages);
- **split** — two columns, one of them decorative or informational, no navigation
  (its sign-in pages).

A single frame covering all three would take a mode flag and then grow a flag per
difference. Three narrow frames were chosen instead: each is a handful of
optional slots, and a consumer who needs a fourth shape composes it from the same
parts rather than asking for a fourth flag.

## What gets built

### The navigation family

`NavSidebar`, `NavSection`, `NavGroup`, `NavItem`, with `NavSidebar` also
accepting `items`.

- **Depth: a group holds groups.** A section holds items and groups, and a group
  holds both in turn — _catalogue → assemblies → wheels_. The owner asked for the
  third level explicitly (2026-11-30), against this document's first draft, which
  capped it at two.
  - **The component recurses and sets no limit**, because a cap is more code than
    recursion, not less, and the real limit is width rather than depth.
  - **The indent grows for three levels and then stops.** Unclamped, a fourth
    level leaves a label about 90px in a 216px rail. Past the third, the nesting
    is carried by the guide line rather than by the step.
  - **In the rail, the third level makes the flyout cascade**: a row with children
    opens a second panel anchored to itself. That is the real price of this
    decision and it is not small — a chain that has to flip at the viewport's
    edge, open and close on pointer intent rather than on a bare hover, and take
    Right and Left from the keyboard while Escape closes the whole chain, not one
    link of it. `CLAUDE.md`'s "Keyboard ends" has a pattern for a listbox and one
    for a radio group and none for a navigation tree; this wave writes the third
    and the next one copies it.
- **Three widths, not two.** Expanded, a group is an **accordion** that opens in
  place. Collapsed to a rail, a group is a **flyout**, because there is no room
  for anything else — a rail whose nested items are unreachable is the anti-goal
  above. Narrower than a rail, on a phone, the whole menu becomes a **drawer over
  the content**: a scrim, a focus trap, dismiss on Escape and on a press outside.
  The drawer is the owner's decision (2026-11-30) and the reason is that the
  alternative is four applications writing it again. Under ADR 0017 its `open` is
  the consumer's: the component takes it and emits, it does not own it.
- All three are one component reading its props, not three components.
- **Where the current page comes from.** `NavItem` takes `current`; brix does not
  read the DOM for it and does not know the consumer's router. A group learns that
  it holds the current page by **registration** — its items announce themselves
  through `provide`/`inject` — which is also how the group header gets the item's
  label to print. The object door sets the same prop by matching a key, so both
  doors drive one mechanism.
- **An icon-only row still has a name.** `aria-label` on the row and `title` for a
  pointer, the precedent `RowActions` and the column menu already set. brix has no
  tooltip family and this wave does not add one.
- **The flyout holds links, not menu items.** It is navigation, so its children
  keep link semantics in a popover rather than taking `menuitem` roles from a
  dropdown — a menu role would make every page of the application a command.
- **A slot above the items** (`#top`), scoped with the collapsed state, for the
  search field the playground's own sidebar has.
- **A shut group that holds the current page names it**, in the group header, the
  way upstream's sidebar does.
- **A section may carry an accent, and the theme decides what that means.** brix
  rebinds `--accent-base` and `--accent-tint` inside a `data-accent` subtree
  already; a section sets that subtree rather than taking a colour. The name is an
  **open string, not an enum** (the owner's decision, 2026-11-30): a fixed list
  would bake one theme's vocabulary into a package whose premise is interchangeable
  themes. Today only one of the three themes ships accent sets at all — the other
  two say so in as many words — so **an accented section renders identically to an
  unaccented one under those two**, and the playground page can only demonstrate
  the accent under the one. That is the honest outcome of the mechanism, not a
  defect to be worked around in the component.
  - **Inside an accented section the bar is not a sufficient cue on its own, and
    the slice that draws the column owes a second one.** The contract enforces
    `--accent-base` at 3:1 against `--sidebar`, and that holds for every
    theme-level binding; an accent set rebinds the role, and `theme:check` walks
    theme-and-mode selectors only, so no accent-set binding is measured anywhere.
    One of them is already under the floor: `kingfisher.css` binds
    `--accent-base` under `[data-accent='amber']` in light to the orange that file
    reserves for "the bar and the group dot", and it reads **2.91** against that
    theme's `--sidebar`. Measured over the declared values with
    `packages/tokens/src/contrast.ts`. Composed with the rest of the contract
    there is nothing left to carry the state: hover and active share
    `--sidebar-accent`, whose fill is recorded under 3:1 against the column, and
    the nesting guide line is recorded under it too. So the current row in an
    accented section must also be said by something the gate does measure — its
    ink, which is gated at 4.5:1 on that same ground, is the cheapest. Widening
    `measure()` to walk accent sets, or recolouring the set, is an owner's
    decision and is open; what this line binds is the component.
- **Links.** `NavItem` renders an `<a>`, and where the consumer's application has
  registered `RouterLink` globally it renders that instead — the mechanism
  `ToastHost` already uses (`resolveComponent`), so the package gains no router
  import and no second mechanism.

### The frames

`FrameSidebar`, `FrameCentred`, `FrameSplit`. Every region is an optional slot and
an absent slot renders no element — tested, because "renders nothing" and "renders
an empty bar" look identical in a passing test that only checks text.

**`FrameSplit` is not a fresh design.** The split entry layout was approved in wave
1 and is recorded in `docs/design/README.md` as the brief for an implementation
that never happened: a brand slot beside a form slot, **55/45** on a desktop frame,
the brand slot becoming a band above the form **below 640px of frame width** — the
frame's width, not the viewport's — and five form states (sign in, forgot password,
set a new password, set up two-step sign-in, enter the code). This wave implements
that record. Any departure from it goes in the deviation list of that same file,
which is where the house rule puts departures from an approved record.

**Who scrolls, decided by the owner on 2026-12-03.** The approved record draws the
three frames as standing blocks — it contains no `overflow`, no `position: sticky`
and no `100vh` — so it does not say which element owns the scroll, and that answer
shapes every region of every frame. It was decided against two alternatives built
side by side and measured in a browser rather than argued from class names, both at
a 1024x768 viewport over the same 40-row table and 24-item menu:

- **`FrameSidebar` does not scroll.** The frame fills the height it is given and
  clips at its own edge; the bar and the navigation column sit outside every
  scroll container, and the content region is the only scroll container inside it.
  It takes `h-full`, not `h-dvh`, for the reason `FrameSplit` gives for its width:
  a frame embedded in a pane must obey the frame, not the window. The consumer
  hands it the viewport. Measured: the document cannot scroll
  at all (`scrollHeight - clientHeight` is 0), the content region scrolls 1,195px,
  and through a 600px scroll of it the bar stays at `y = 0` and the column at
  `y = 46`.
- **`FrameCentred` scrolls as a document.** A column with a footer under it wants
  that footer at the end of the document rather than pinned in sight; the bar is
  sticky and the window owns the scroll. Measured on the same content: the document
  scrolls 1,194px and the content region owns no scroll of its own.
- **`FrameSplit` is untouched, because it already answered this for itself.** The
  shipped component is `h-full overflow-hidden` and its form region is the one
  scroll container (`overflow-auto`, `items-center-safe`), so a form longer than
  the frame scrolls inside it and keeps its heading reachable. That is this
  decision's shape already, settled in wave 1 and recorded in `FrameSplit.vue`'s
  docblock together with the reason the record's own desktop rule did not manage
  it. Nothing here changes it.

The frames differing here costs nothing in consistency, because no application
shows two of them at once. It binds three things:

- **`TopBar` is never sticky by itself.** It receives stickiness from the frame
  that needs it. A bar that stuck on its own would also stick inside
  `FrameSidebar`, where nothing scrolls underneath it.
- **The bar's height is a token, not a literal.** Under `FrameCentred` every
  sticky row in a consuming application offsets by it, so the record's 46px would
  otherwise be written into the bar, into that frame, and into every sticky table
  head in every application — places that must move together and, written
  separately, will not.
- **Under `FrameSidebar` a jump target needs no `scroll-margin-top`** and a sticky
  table head sits at `top: 0`; under `FrameCentred` both carry the bar's height.
  That is the price this split pays, stated rather than discovered later.

**The navigation column owns its own scroll, and its rows own their height.**
Nothing in the shipped navigation family answers "the menu is longer than its
column": `packages/vue/src/components/nav/` holds no `overflow` and no `min-h-0`,
and `navRowClass` carries no shrink guard — `shrink-0` sits on `navSidebarClass`,
against the column growing narrow, not against its rows growing flat. In a flex
column of a fixed height children keep `flex-shrink: 1`, and both mockups rendered
the record's 31px rows at a measured 20.88px until the guard was written in by
hand. The scroll and the guard belong to `NavSidebar`, not to the frame: a
consumer may use the column without a frame, and a frame reaching into the
column's children would be the second mechanism this document's anti-goals forbid.
Both are a change to a shipped family, so both are this wave's work and not a
frame's private fix.

### The top bar

`TopBar`: a brand end, a middle, a trailing end, all slots, nothing required. It
is a separate family from the frames, because a consumer may want the bar without
the frame and the frames must not require the bar.

### The mode toggle

`ModeToggle`, a handle on the colour mode in the bar itself. The mode is already
switchable — the appearance picker offers light, dark and system with a sun, a
moon and a screen — but only inside its popover, which is two clicks from a bar.
Every application that gets a top bar wants the first click, so this is a family
rather than one site's chrome (the owner's decision, 2026-11-30).

**Two layouts in one component**, the way `AppearancePicker` already carries
`rows` and `popover`, because a narrow bar and a wide one want different things
and two components would be two mechanisms:

- a **button** that shows the mode it would switch to and toggles between light
  and dark. It cannot express "system", and that is a stated limit, not an
  oversight: a reader who wants it opens the picker.
- a **three-part switch** — light, dark, system side by side with the active one
  filled. The state is readable instead of inferred, and "system" is one click.
  The same group the picker's popover holds, laid flat.

**It does not own the mode.** `@noix-dev/brix-core` writes the mode to the document
and to storage and notifies every subscriber; the toggle is a handle on that and
never a second copy of it. Two mechanisms for one job is this wave's first
anti-goal, and a toggle that kept its own idea of the mode would be exactly that —
it would also disagree with the picker standing beside it in the same bar.

### The containers

`Section` (a heading, an optional description, content, an optional action) and
`Box` (padding, border, radius, nothing else). `Card` already ships and does not
change.

**Neither carries a page-density hook.** Wave 2 ruled that `form-section`,
`page-head`, `page-identity`, `status-band`, `record-fields` and `collab-block`
stay the application's markup: brix owns the density rules, the application owns
the page. `Section` is page scaffolding by that definition, so it does not quietly
claim `data-slot="form-section"` — a consumer who wants the density axis writes the
hook, exactly as today. Changing that rule is a wave-2 decision and does not get
made as a side effect here.

### What this wave touches that already ships

Three things in wave 2 cannot stay as they are once a frame exists, and each is a
change to a shipped family rather than a new one.

- **The eight `--sidebar-*` roles go live.** The contract binds `--sidebar`,
  `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`,
  `--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-border` and
  `--sidebar-ring` in all three themes and both modes, and **no component draws a
  single one of them** — they are shown as tiles on the playground's token page and
  nothing else. `NavSidebar` is the first component that can, and leaving them
  dormant instead would be invariant 11's failure at eight times the size. The
  contract needs the pairs that go with them (an item's ink on the sidebar, an
  active item's ink on its tint, the sidebar's edge as an indicator), so the wave
  opens with a contract slice in the shape wave 2's A0 had. One caution for
  whoever draws it: the three themes do **not** agree on what `--sidebar-primary`
  is in kind — near-black, a slate, and the brand hue — so a component built on it
  is three different design decisions wearing one name. The mockup avoids it.
- **A measured consequence, settled before it is built.** An active row's tint
  stands between **1.04 and 1.18** against the sidebar in the six theme/mode
  combinations — far under the 3.0 a non-text indicator needs, so **the tint does
  not mark the current row.** The accent bar does: 8.95, 12.11, 9.07, 6.46, 3.12
  and 7.51 over the same ground, the thinnest being one theme in light at 0.12
  above the floor. The row's ink reads 5.11 to 10.23 on its own tint. Both figures
  are taken over the themes' declared values on `theme:check`'s own path — `wash()`
  then `contrastRatio` from `packages/tokens/src/contrast.ts`, which is what that
  gate runs — because a reading no gate can reproduce is not a figure this
  repository keeps, and this bullet's earlier provenance was a browser over painted
  pixels. The bar's second figure was 0.01 high under it; the ink's range came out
  the same. (`wash()` writes its ground back as hex, so the ink's upper figure is
  0.01 above what a bare `contrastRatio` of the two declared values gives in the
  one theme whose dark tint is an `oklch()`. The gate's reading is the one written
  here.) The bar is therefore load-bearing, not decoration, and removing it removes
  the marking.
- **The toast host and the update notice sit where the frame now is.** `ToastHost`
  is fixed to the top right at `z-[55]` and its own docblock records that a
  consumer **cannot** offset it, because its root is a `Teleport` and takes no
  class; with a top bar it lands on the bar. `UpdateNotice` is fixed bottom left at
  `z-40`, over the sidebar column. Both need an offset or anchor, which is a public
  API change to two shipped families, and the stack they live in (picker panel 20,
  update notice 40, dialog 50, toast 55) has never been written down as a scale.
  This wave writes it down and makes room in it for a sticky bar and a portaled
  flyout: above the bar, below dialogs.

### The playground builds its own shell from them

The last slice replaces `apps/playground/src/App.vue`'s hand-written header, aside
and main, and `CatalogueNav.vue`'s hand-written grouped navigation, with the
families this wave ships. It is the strongest acceptance evidence available — wave
2 treated the demo as the wave's acceptance gate — and it is the reason the
navigation family carries a slot above its items: the playground's sidebar has a
search field. Its suites move with it, and `routes.test.ts`, which asserts against
the rendered sidebar on purpose, is part of that move.

A frame cannot be demonstrated inside a family page: `FamilyPage` renders in a
fixed-width column, throws without an "In a form" section, and walks only its own
four sections for contrast. Each frame therefore gets a full-bleed route in the
catalogue's `Patterns` group — which holds pages, not families — **in addition to**
its family page, the way the jobs table and the job record already do.

## Constraints

Inherited, unchanged, and binding on every slice:

- English in the repository; the chat language is free.
- Conventional Commits, commitlint-enforced. Commit and push only when asked.
- No component without tests (`components:check`), and no family without its
  playground page — the catalogue's forced coupling.
- **The package imports no router.** Upstream's sidebar is built on `RouterLink`
  and its route names; brix's cannot be. The link mechanism above is the whole
  answer, and it has one consequence worth stating: **brix cannot decide what the
  current page is.** `NavItem` takes `current` (or reads `aria-current` from the
  element it renders); the application knows its own router and says so.
- **Props in, events out** (ADR 0017). A collapsed rail's state belongs to the
  consumer: `NavSidebar` takes `collapsed` and emits, it does not own it. A frame
  that remembered its own rail across pages would be application state living in
  a component.
- Every colour comes from a role. The 180 fixed-palette uses measured above are
  exactly what may not cross.
- Each new family's figures reach `facts.generated.json`, and the catalogue grows
  by the number of families this wave ships.

## What is left to the builder

- The exact markup of each part, within the shapes above.
- Where the flyout is portaled and how it is positioned — brix already has an
  overlay engine (reka-ui) and the anti-goal "two overlay engines" applies.
- How a group's open state is keyed when a menu comes from an object rather than
  from markup.
- Whether `Section` and `Box` are one family with two components or two families;
  it changes a catalogue count and nothing else.

## Open, and deliberately not decided here

- **How many slices, and in what order.** This document says what is built, not
  when. The slice plan follows approval, written against this spec the way wave
  2's were. What the document does fix is that a contract slice comes first and
  the playground's own shell comes last.
- **The look of every part.** Nothing here states a size, a weight, a radius or a
  spacing; all of it goes through the mockup gate before any of it is built.
- **Whether the wave counter comes back on the playground masthead.** It went
  behind `?dev` when wave 2 closed (`apps/playground/src/lib/devView.ts`). A
  wave 3 that adds families makes the fraction mean something again, and the owner
  may want it back in the default view.
