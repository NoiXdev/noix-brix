# brix wave 3, addendum — the shell parts the seven slices left out

**Status: draft, not approved.** The owner has seen the findings this is built on
and asked for it to be written; nothing here is built until the owner approves
this document and the mockup that goes with it.

This is an addendum to `2026-11-30-wave-3-layout-and-navigation.md`, not a
replacement. That spec's intent, goals and constraints carry over unchanged. It
adds what the owner asked for after the first slice shipped, plus two things the
first slice learned that have nowhere else to live.

## Intent

Wave 3's seven slices build the shell's _frame_: the layouts, the navigation
column, the top bar, the drawer, the containers. They do not build the things that
sit **in** the frame. Three of those were named in that spec's own intent as part
of what the consuming applications hand-roll, and then no slice was written for
them. Two more came out of using the shipped dialog. One came out of measuring the
playground.

The case for each is the same case wave 2 made, and it is measured rather than
asserted. In the applications this package was extracted from:

- The user menu is **174 lines** and imports **nothing** from the design system.
- The notification bell is built **twice**, at **310 and 236 lines**, and both
  copies import exactly one thing: a badge.
- The search surface is **601 lines** across five files, plus 613 lines of tests.

That is 1,321 lines of production code in the applications. The design system
contributes a badge to the two bells and nothing at all to the user menu. The
search is the one that did reach for the system, and what it had to reach for is
the argument: besides the finished dialog it imports five bare primitives of the
underlying library, which that package re-exports by hand with a comment naming
this very window as the reason — a window whose shape the finished dialog does not
fit. The upstream has already hit the wall this package's own dialog door puts up.

The reason is not neglect: there was nothing to build
on. The two directories that hold this package's own menu panel and popover shell
are internal — absent from the package barrel and from its subpath exports — so a
consumer gets no panel, no menu row, no popover. Nine of this package's own
families compose them; no consumer can.

**So the doors come first.** That is not sequencing hygiene. Without them each of
the three families would build its own panel again, inside the package this time,
and the duplication would merely move.

## Goals

- A consumer can build a dropdown without writing a panel, a row, an outside-click
  handler or an escape handler.
- The user menu, the notification list and the search surface exist as families,
  each composable from the parts rather than only usable whole.
- A dialog can be sized by a named step instead of by knowing which width class to
  override.
- A dialog can be shown as a panel from the edge of the screen, and that panel is
  the same mechanism the navigation drawer uses.
- Every switch a component exposes can be operated in the playground, not only
  read about.

## Non-goals

- No notification transport. Nothing polls, subscribes, or knows an endpoint.
  Notifications arrive as a prop and leave as an event.
- No search transport, no query language, no ranking. Results arrive as a prop.
- No identity. The user menu is given a name, an image and a set of items; it does
  not know what a session is.
- No new icon set. Icons stay slots (ADR 0013).
- Not a command palette. The search surface finds records; it does not run
  commands. If commands are wanted later they are a second family that reuses the
  same shell, and the shell is designed so that is possible without being built.

## Anti-goals

Things that would make this a failure even if every component worked:

- A family that only works whole. If a consumer cannot take the panel and the row
  and build something else, the doors were not opened, they were moved.
- A domain concept entering the package. A notification with a product's own
  category, a search result with a product's own record type, a menu item that
  knows what a permission is — each of those makes the package unusable for the
  next application and is worse than shipping nothing.
- A second off-canvas implementation. If the dialog's edge panel and the
  navigation drawer are two mechanisms, this addendum has made the problem it set
  out to solve.
- A playground switch strip that only some pages use. Ten pages already hand-roll
  a switch row, no two alike; an eleventh shape is not an improvement.

## Approaches considered

### The doors: export the parts, or ship finished components only

Three ways:

1. **Finished components only.** Ship a `Dropdown` that takes an array of items.
   Smallest surface, and the fastest to use for the common case. Rejected: the
   evidence against it is in the consuming applications, where ten hand-rolls
   exist beside a design system that already had the parts. A finished component
   answers the case its author imagined and nothing else, and the eleventh case
   hand-rolls again.
2. **Export the parts only.** Publish the panel, the row, the separator, the
   trigger, and let consumers compose. Rejected on its own: it hands every
   consumer the same composition to get right, including the outside-click and
   escape handling that is the actual work.
3. **Both, in that order** — the parts published, and a composed family built from
   exactly those published parts, with nothing private between them. Chosen. The
   composed family is then also the worked example, and if it needs something the
   published parts cannot express, that is a defect in the exports rather than a
   private shortcut.

This repeats wave 3's own answer to the same question for navigation, where the
owner chose both doors.

### The edge panel: a mode of the dialog, or its own family

The owner asked to be able to switch a dialog into a side panel, naming a
precedent that treats it as a flag on the modal rather than a separate thing.
Taken as decided: it is a mode, not a family.

What is **not** decided by that is where the mechanism lives. Two ways:

1. **The dialog grows the mode, the drawer is built separately** in slice E.
   Rejected: two implementations of an off-canvas panel, scrim, focus trap and
   escape, in one wave, by two slices. The second one would be written by someone
   who did not read the first.
2. **One off-canvas primitive, two uses.** Chosen. The primitive owns the panel,
   the scrim, the focus trap, the escape and the entry from a named edge. The
   navigation drawer is one use of it; the dialog's mode is the other.

The consequence is a change to the approved plan and is stated plainly: **slice E
grows and moves earlier**, because it stops being "the drawer" and becomes "the
off-canvas primitive and both its uses". The dialog's mode depends on it.

### The playground: shown, or operable

The owner's words were that one should be able to see these. Two readings:

1. **Shown.** Each missing switch gets a static instance in an existing block.
   Fourteen independent small edits, no shared prerequisite, and the result is a
   reference one reads.
2. **Operable.** A switch strip beside the existing demo block, which the pages
   use to expose a prop as a control. One piece of shared work first, then the
   fourteen edits become cheaper, and the ten hand-rolled switch rows collapse
   into it.

Chosen: operable. Three reasons. The duplication already exists ten times and will
grow with every family. A boolean is only legible when flipped — a static "dialog
without a cross" does not teach that escape still closes it, which is the thing a
consumer must know. And the measured gap is 26 real switches across 14 families,
which is enough to pay for a shared control and not so many that it never
finishes.

## What gets built

### 1. The doors

The menu parts and the popover shell become public. What a consumer needs, and
what the measurement says is missing: the panel, the row, the separator and the
radio row are present but unreachable; the root and the trigger are used raw by
all four of this package's menu families and are **not wrapped at all**, so
exporting the wrappers without them leaves the parts uncomposable from outside.
The radio row additionally needs its group.

Also published: the popover shell, which five of this package's families compose
and which answers six of the ten hand-rolls in the applications on its own.

Sub-menus are new. The underlying library ships the parts — a sub root, a sub
trigger, a sub panel, and a checkable row — and **nothing in either repository has
ever used them**, which was verified by walking both. Wave 3's navigation needs a
three-level cascade, approved by the owner, so the sub-menu parts are needed twice.
They are built once, here, and the navigation composes them.

**The published surface is the constraint, not an implementation detail.** A
directory the barrel does not reach is not a family in this repository — the
family facts script says so structurally — so opening these doors means each gets
a catalogue entry and a playground page, and the forced coupling applies: a family
without its page cannot leave the tree green.

### 2. A dropdown family

Composed from exactly the parts published above, with nothing private between it
and them. It is both the convenient case and the proof the exports are sufficient.

Covers: a trigger, a panel, rows, separators, section headings, radio rows,
checkable rows, sub-menus, and a hint column for a keyboard shortcut (this package
already has a class for that hint, which is better than the native tooltip the
applications use).

### 3. Dialog sizes

A named `size` prop, replacing the current practice of overriding a width class.
The scale is derived from the widths this repository already draws rather than
invented: `max-w-sm` once, `max-w-md` five times, `max-w-2xl` once as the dialog's
own default, `max-w-5xl` once, and `max-w-full` five times with
`max-w-[calc(100vw-2rem)]` three times as its constrained form.

So: five steps, and **the default step must be today's width**, or every shipped
dialog silently changes size. The two internal callers that currently push a width
class move onto named steps, which is the test of whether the scale covers real
use.

The full-width step is not `max-w-full` alone: a dialog flush to the viewport edge
is a layout error on a wide screen. It takes the constrained form the repository
already uses.

Width is not the only axis a caller needs, and the shipped component already
carries a maximum height. Height stays as it is; this adds no height prop until
something asks for one.

### 4. The off-canvas primitive, and the dialog's mode

The primitive: a panel entering from a named edge, with a scrim, a focus trap,
escape handling, and focus returned to the opener. Default edge is the trailing
one; the edge is a prop.

**The two switches the dialog already has keep their names and their meanings
here**, because learning them twice would be the defect: one removes the close
control, the other keeps the surface open against escape and an outside press
while leaving the close control working. The second of those is why a persistent
surface never traps anyone.

The dialog's mode selects the off-canvas presentation for the same content, same
props, same events.

**The stacking rung is an open question this addendum does not close.** The
approved stacking record gives the navigation drawer its own rung below dialogs.
A content panel from the edge _is_ a dialog and belongs on the dialog rung. The
same primitive therefore appears on two rungs depending on its use, which the
record does not currently say. Writing that down is part of slice E's work, in the
decision record rather than here.

### 5. An unpadded dialog surface, which the search window cannot do without

This is the prerequisite that blocks the search family, and it was found by reading
the shipped dialog rather than by designing around it.

The dialog's content hardcodes its own padding, its corner radius, its grid gap and
its width, and — the part no class can reach — **its header row renders
unconditionally**. The title inside that row is conditional; the row is not. A
window with no title and no close control therefore still carries an empty element
and the grid row it costs. The body carries a negative margin whose own comment
says the padding absorbs it. The class merge can drop a conflicting width; it
cannot remove an element or restructure a grid.

So a command window cannot be the shipped dialog wearing different classes, and
forcing it would mean bending a component that is correct for its own job.

Two ways out. Publishing the underlying library's dialog primitives would work and
is the same door-opening move as the menu — but on its own it hands every consumer
the focus trap, the scrim and the escape composition to get right, which is the
approach this addendum already rejected for the dropdown. So instead: **an unpadded
surface, published, which the finished dialog itself composes** — the same answer,
for the same reason, as the dropdown's. Nothing private between the two.

The surface is also the right home for the size work of section 3: width belongs to
the surface, and the finished dialog passes it through.

### 6. The user menu

The best of the three models: its coupling is wide but shallow — a store, a route,
a sign-out call — and each coupling is a single reach that becomes a prop or an
event without argument.

What the family owns: a trigger carrying an identity (an image or initials, a name,
a secondary line), a panel, rows, a separator, and a distinguished row for leaving.
Identity arrives as props; a selection leaves as an event. The panel and the rows
are the published menu parts, not new ones.

**The family will differ from its model, deliberately, and the spec says so here
rather than letting a reviewer find it.** The model announces itself as a menu to
assistive technology and then implements none of the behaviour that promise
implies: no arrow keys, no Home or End, no focus moved on open. Composing from this
package's menu parts supplies all of it. The copy is therefore not the target; the
promise the copy makes is.

Two defects in the model that are not to be rebuilt. Its close helper returns focus
to the trigger unconditionally, so a click anywhere else on the page yanks focus
back — the component steals it from whatever the person actually clicked. And the
identity shape wants a round avatar, which this package's existing record avatar
argues against in its own comment on the grounds that a circle reads as a person's
account. Here it _is_ a person's account, so this is the one case the comment
describes and the exception is named rather than assumed.

### 7. The notification list

The strongest case of the three, because the evidence is a controlled experiment:
the same idea was built twice, by different hands, and everything the two copies
disagree about is one prop, one slot, or a decision this package should take on the
merits rather than inherit.

What the family owns: a trigger carrying an unread count, a panel, a filter row, rows,
an empty state, a loading state, a mark-one-read affordance and a mark-all. Items
arrive as a prop; reading, reading-all, filtering and selecting leave as events.
Nothing polls, nothing subscribes, nothing knows an endpoint.

**Read and unread is a filter, not only a mark**, and this is the owner's explicit
requirement. One of the two copies has it and the other does not: two chips, _all_
and _unread_ with the unread count on it, carrying the pressed state for assistive
technology. So the family owns the row of chips, the pressed state and which one is
active; the consumer owns what a filter means — it is the consumer that refetches,
or filters its own array, or does neither. Filters arrive as a prop (a key, a label,
an optional count) with the active key beside them, and a change leaves as an event.
Expressed that way the feature costs the family a row of chips and costs the
consumer nothing it was not already doing.

**Unread is one nullable field**, not a flag beside a timestamp: both copies test a
read-at value against null and nothing else. The family follows that rather than
inventing a second source of truth.

**Marking read is a consequence of opening, not a separate gesture.** Both copies
open a row and mark it read in the same movement, without waiting for the mark, and
neither re-marks a row that is already read. So one click reports two things — the
open and the read — and the family emits both rather than making the consumer infer
one from the other.

The count's cap is a prop — the two copies chose different caps, which is exactly
the shape of a prop. The row is a slot, because the two copies show different
things in it, which is exactly the shape of a slot.

**Correcting this document against its own sources: there is no grouping.** An
earlier draft of this section and its mockup gave the panel a grouping by day.
Neither copy groups — not by day, not by category, not by read state; both are one
flat list, newest first. That grouping was mine and nobody asked for it, so it goes.
With a read filter in the panel a day grouping is also the wrong tool: it splits a
short list a second time along an axis the reader did not choose.

The published popover shell is what this family is made of, and it is the highest
value in the whole addendum: the panel _is_ that shell, and the shell's documented
behaviour is better than either hand-roll's.

Two defects not to rebuild. Neither copy has any loading affordance at all, and one
of them has a test pinning that absence — so this family adds one. And one copy's
backdrop paints over its own trigger button, which means the most likely closing
gesture routes around the path that restores focus: the component with the most
careful focus tests in its repository has a focus bug its tests cannot see, because
they dispatch the event directly on the element rather than through the overlay.

### 8. The search window — named for what it is

The weakest model of the three, and the reason is worth stating plainly because it
decides the family's name and its scope.

The product knowledge that produces the result list is **565 lines across three
files**. The window that displays it is 367. A design system that calls this family
"search" promises help with the first number and delivers help with the second, and
a consumer will discover that after adopting it. So it is a **result window**: it
takes sections and emits a selection. It does not search, rank, or know what a
record is.

What the family owns: the surface (section 5), a field, grouped rows with headings,
a highlighted match, roving selection, an empty state, a failure state, and a
keyboard contract. Sections arrive as a prop; a selection leaves as an event.

Three behaviours from the model that this package should keep, because no consumer
will invent them:

- A group with no rows renders no heading, rather than a heading over nothing.
- The selection survives a refresh by remembering **what the selected row opens**
  rather than its index, falling back to the first row. This is the cleverest thing
  in the model and it operates purely on incoming props, so it is squarely this
  package's to own.
- The match is highlighted on the client, from the query, with the longest terms
  first.

And one the package should fix rather than copy: matching considers both the row's
label and its secondary line, while highlighting is applied to the label only, so a
row can match on something that is never shown as matching.

**The one place ADR 0017 genuinely bites.** Pressing Enter while a query is still in
flight must not open the row that is on screen from the _previous_ answer — a fast
typist would open the wrong record. The model solves it by awaiting its own pending
request, which this package cannot do, because owning a request is exactly what it
must not do.

The resolution, and it is a decision rather than a workaround: **a `pending` prop,
and the component holds Enter while it is true**, emitting the selection once it
clears. State enters by props, the decision stays in the component, and the correct
behaviour is the default rather than something every consumer must remember. A
callback prop returning a promise would also type-check and would be the component
reaching back into the application's transport through a side door.

Also needed, and absent from this package: **a keycap**. The search shows keyboard
hints as keycaps; the package has no such element anywhere, and its menu hint class
is quiet text rather than a key. It is ten lines in the model and belongs here.

The model's accessibility is the worst of the three and the family does not inherit
it: the expanded state is hardcoded, and there is no live region anywhere, so
nothing announces how many results arrived, nothing announces a scope change driven
by a key, and the failure is an unannounced paragraph. For a surface whose primary
control is a filter bound to a key, that is the most serious gap in the model.

**Not adopted:** the shortcut reference sheet that shares the model's folder. It is a
whole-application keyboard reference built on the finished dialog, and its only tie
to the search is a stacking rule. It is a separate idea and gets a separate
decision, not a free ride on this one.

### Common to all three, and binding

Application state enters by props and leaves by events (ADR 0017). None of them
knows a store, a route name, an endpoint or a translation key. Where a model reaches
for one of those, this package takes the shape and leaves the reach to the consumer.

### 9. The playground switch strip

A control beside the existing demo block that a page uses to expose a prop as an
operable switch: a toggle for a boolean, a row for an enumeration.

The scaffolding it joins is already shared — every page runs through one family
page component with four named slots, which throws when a slot or the family's
facts are missing. The switches are what is not shared: ten pages hand-roll a
button row and no two are alike. Those ten collapse into the strip, and the 26
measured gaps across 14 families are then expressible without a fifteenth shape.

Measured, so the work is bounded: 330 props across the 46 families, 246 already
exercised, 84 never set to a non-default value — of which 26 are real gaps, 27 are
class passthroughs not worth showing, 29 are label overrides with a contract
default, and 2 are uncontrolled-API twins. Fifteen families are already complete.

Two findings from the same measurement are in scope because they are cheap and in
the same files: one family's size enumeration draws two of its eight declared
steps, and one exported wrapper is rendered by nothing in the repository — the item
text wrapper is published from both the family index and the package barrel, while
the component that should render it renders the underlying library's version
instead. That is dead public API and is either used or withdrawn.

Out of scope, and named so it is not forgotten: **23 families declare named slots
and 14 fill none on their page.** That is a second measurement and probably a
larger gap than this one.

> **Correction, 2026-12-01 — the figures above are not current.** They measured a tree of 46
> families; the repository is at 53, and `pnpm census` (`scripts/prop-census.mjs`) is now the
> source for every count in this section. Its own output says the spec counted a different
> population and the two cannot be reconciled, so do not reconcile them: re-run it and scope
> from what it prints. The claim of ten pages hand-rolling a button row, here and under "What
> this touches", was also wrong: slice K found five rows across two pages, and migrated those.
> The sentences above are left standing; this note is the correction. The plan that reshaped
> this section (`docs/plans/2026-12-01-wave-3-slice-k-the-switch-strip.md`) did not update it,
> and records that defect against itself.

## What this touches that already ships

- Two internal directories become public, which means two catalogue entries, two
  playground pages, and whatever the portability test has to say about a wider
  surface.
- The dialog gains a prop and a mode. Both internal callers that push a width
  class change.
- One exported wrapper is either rendered or withdrawn.
- Ten playground pages lose their hand-rolled switch rows.
- The family count rises, which moves every derived count the number gate holds.

## Carried forward from slice A, because it has nowhere else to live

Three things the first slice learned. None is this addendum's work; all three are
recorded here so the next plan reads them.

1. **The contrast gate walks theme and mode selectors only, and never an accent
   set.** The first entry naming a role the accent sets rebind exposed it: one
   shipped accent binding reads 2.91 against the navigation column, under the 3:1
   the entry enforces, and the gate is green because it does not look there. The
   figure is recorded in three places as an unmeasured fact. Teaching the walker a
   third dimension changes the shape of every recorded range and is its own slice.
2. **The gate derives counts, not readings.** Every contrast figure in prose stands
   unanchored: one of them in three places. The counts that _are_ derived rotted
   twice inside one slice, once from the slice's own work, and were only caught
   because a reviewer re-derived them. A derived figure for readings would stop the
   third rediscovery; it needs a shape the number gate derives nothing of today.
3. **A design question for the navigation slice.** Both inks a hovered or active
   navigation row could take are now measured and gated: the column's own ink, and
   the ink all three themes bind separately for exactly that pairing in light mode
   while binding it identically in dark. Both are supported; which one the
   component names is a visible design decision and is the owner's.

## Carried forward from slice H, because it has nowhere else to live

Slice H published the two doors and added the sub-menu parts. Four things it learned are
not its own work and are recorded here so the next plan reads them.

1. **The facts machinery's relation model does not follow a family into another family.**
   `composes` tracks internal directories only, so publishing a directory dissolves the
   relation and the consumer's facts bar stops naming what it drags in. **Eight distinct
   families** are affected — four composing the menu, five the popover shell, overlapping
   on the data table — and the sharpest statement of the cost is that four of them lost
   `reka-ui` from a "Depends on" cell whose own docblock says it answers "what do I have to
   install". Every further door makes it worse. Teaching the walker a second relation moves
   every family's facts and is its own slice.
2. **A drift guard exists for the parts list but not for slot scopes.** Slice H added a case
   that reads the library's exported component names and fails until each is wrapped,
   composed inside a part, or on a commented ignore list — so an upstream addition fails a
   gate. There is no equivalent for slot scopes, and three swallowed scopes in that slice
   were each found by a reviewer rather than a gate. The obstacle is that types do not exist
   at runtime, so it needs a different mechanism than the parts guard.
3. **The cascade wants a release-gate browser pass that names the pairs and the pointer
   path.** Slice H measured 366 contrast readings over five open states in three
   theme-and-mode combinations, none below 4.5 — but a sub-panel drawn over another panel
   puts the ring and the shadow on `--popover` rather than `--background`, and that stack is
   new ground. The pointer path through a three-level cascade is exercised in jsdom only.
4. **`MenuSubContent` takes no alignment prop, because the library omits it.** Verified: the
   collision props are forwarded, so a third level does flip at a viewport edge and the flip
   is tunable. It matters for the navigation slice, whose cascade opens from a narrow rail.

## Carried forward from slices I and J, because it has nowhere else to live

Slices I and J shipped: the dialog's surface published, the named size scale, and the dropdown
family. Four things outlived them, each re-derived on the slice's final head rather than carried
across from the slice that found it.

**The facts relation, measured.** Slice H recorded that publishing `menu/` and `popover-panel/`
cost eight families their recorded "via" relation. On this head it is **nine**: colour-picker,
data-table (both directories), dropdown, filter-check-menu, icon-picker, pagination, row-actions,
split-button and time-picker. The facts record the relation for none of them — every `composes`
key is `icon` or empty, every `deps` entry an external package. The sharpest case is the new
family: `dropdown` reads `composes=[] deps=[]` and its page prints "DEPENDS ON: nothing" over a
component that cannot render without the menu parts, on the page a consumer copies from. The
damage is bounded, because `reka-ui` is a direct dependency of the package so the cell's own
question ("what must I install") still answers correctly, and the page's lead says the family is
drawn from the Menu family's parts. `scripts/family-facts.mjs` already records the gap in its own
docblock.

**`numbers:check` certifies agreement, not currency.** It compares prose against
`apps/playground/src/facts.generated.json` **as committed**. This slice saw it pass over a stale
file while `facts:check` and `test` failed. The pair is sound only while both run, and the
mitigation is that `facts:check` reddens on a stale file. Two answers are open, neither decided:
the check derives the figures itself, or the gate order makes `facts:check` a precondition.

**The formatter is an input to the line count.** A one-line attribute join by prettier moved the
total by 5 and reddened `facts:check` and `test` together until the facts were regenerated. Nobody
thinks of the formatter as a line-count input, and it is one. Same coupling as the staleness note,
from the other side.

**Comment lines escape `format:check`.** Prettier does not reflow comments, so a docblock line
over the configured width passes the gate in silence. Three such lines are known: slice H's two
and the ROLE paragraph in `DialogSurface.vue`, plus the new `sm` clause in `dialogSizes.ts` at
about 101 characters. A gate that measures prose width would catch the class; nothing does today.

**Still open from the review, deliberately parked.** The render-time throw for an unknown item
`kind` stays fail-loud, because reaching it needs an unvalidated cast past `vue-tsc`. Reka's
"Missing `Description`" warning still reaches a consumer who did nothing wrong, since reka
compares its own generated id rather than the element's — a brix-named warning of its own would
close it, and that belongs with the wider decision about that warning. Six smaller findings keep,
listed in the review and triaged there.

## Carried forward from slice E′, because it has nowhere else to live

Slice E′ shipped: the surface draws itself from any of four edges, `Dialog` switches into a
slide-over with one prop, and the stacking record says what the primitive can and cannot reach.

**The drawer's rung needs a change to the surface, not a choice between options.** The record now
states this, and it is the one thing the parent wave's slice E must know before it starts: the
surface draws its scrim unconditionally with a hardcoded layer, and `class` reaches the panel only.
A drawer that wants no scrim, or wants it on 45, has to change `DialogSurface` or not use it. No
scrim API is shaped in advance, deliberately — a rail-width or non-modal drawer may want something
this dialog's scrim is not.

**Three Minor residuals, parked with rulings rather than fixed, because a review gets one fix
wave.** `DialogSurface.vue:175` tests a given edge with `in`, which is true for an Object.prototype
key, so `edge="constructor"` would hand a function to the class merge — measured in node:
`'constructor' in DIALOG_EDGES` is true where `Object.hasOwn` is false. TypeScript refuses it and no
in-package caller does it. `Object.hasOwn` is the one-word fix, and the unpinned `edgeTakesWidth`
behaviour for an unknown edge travels with it. The third is a comment that no longer says why the
bundler token is avoided.

**Two gates in this repository read prose as if it were code**, and both have now caught a writer
rather than a bug: the denylist walker found a word in this session's own ledger three times, and
`noBundlerGlobals.test.ts` reddened on a comment that named the token it forbids. Rewording is the
right answer in both cases; an allow-list entry is not.

**A dialog's width is reachable on a block edge only with `mx-auto`.** The size step is suppressed
there on purpose, so a caller caps the width with a class of their own — and without `mx-auto` in
the map that sheet hugs the leading edge instead of centring. The maps now carry it, inert at auto
width. A development-only warning says so when a `size` is passed with a block edge.

**The playground's switch strip decides the in-panel switch's shape.** Five `aria-pressed` buttons
for a one-of-five choice is the wrong idiom beside a package that ships `SegmentedChoice`, and
"two mechanisms for one job" is this wave's own anti-goal. Parked for the slice that builds the
strip, which is the next one.

## Carried forward from slice K, because it has nowhere else to live

Slice K shipped the prop census, the playground's switch strip and the select family's dead-wrapper
fix. Four things outlived it.

**The census is the source for every count in section 9, and it is not a gate.** `pnpm census`
reports and exits 0 either way; nothing in CI consumes it. That is deliberate — a gate freezes
whatever it counts on the day it is written, which is how the figures above became a target. What
keeps an un-gated instrument true is that someone runs it, so it is listed in CLAUDE.md's Commands
block and the set of families it cannot read is pinned **by name** in its suite. That pin is the one
guard that matters: a new `defineProps` shape could otherwise slide a family into `unknown` and out
of the totals with every test green.

**Its central figure is honest rather than quotable, and that is the right trade.** `declared` is
hard. `checked` is a genuine floor — a literal that differs from a default the script did read.
`exercised` is neither a ceiling nor a floor, and the output says so in both directions. For
scoping, the usable product is the per-family "not set" lists, which carry no hedge.

**Two sentences in that output's legend are garbled**, parked rather than fixed after three fix
rounds and a wave had already been spent on this file's prose: one does not parse as a sentence, and
it uses "steps" without the legend defining it. The next person to open that file should take them.

**`SegmentedChoice` is used past its own documented limit, deliberately and with a measurement.**
Its docblock says three or four options; the reference pages now use five and seven. Measured in a
browser: at a 543px viewport the five-option row is 336px and the seven-option row 479px, neither
overflowing and nothing clipped, and constraining the seven-option row to 343px wraps it to 89px
tall, still clipping nothing. It degrades by wrapping, not by breaking. The docblock sentence is
owed a package-scoped revision saying that, and until then `docs/design/README.md` carries the
record.

## Constraints

Inherited from the parent spec and from the house rules, restated where this
addendum makes them bite:

- Every colour from a role. No fixed-palette class.
- No component without tests. Opening a door creates families, and a family
  without its playground page cannot leave the tree green.
- Application state in by props, out by events (ADR 0017). This is the constraint
  the three modelled families will strain against, and it is not negotiable.
- Icons are slots (ADR 0013).
- The denylist binds every file, and its gate walks the filesystem rather than the
  git index.
- A figure standing in more than one place is re-derived from its source, never
  carried across.
- A visible surface gets a mockup and the owner's approval before it is built.

## What is left to the builder

- Every class name, every internal component boundary, every test's own structure.
- Whether the off-canvas primitive is a family of its own or an internal door, so
  long as both its uses compose the same one.
- The order of the dropdown's own parts, so long as each published part is
  separately usable.
- Which of the 26 measured playground gaps become toggles and which stay static
  instances, judged per switch: a boolean that changes behaviour a consumer must
  know about earns a toggle, a cosmetic enumeration does not.

## Open, and deliberately not decided here

- **Whether the nine internal uses of the two doors move onto the published
  dropdown.** The owner raised it as an idea, not a requirement. It is a refactor
  with no new user-visible behaviour, which means it can only break things, so it
  belongs in its own slice _after_ the component ships, where a regression is
  attributable. It also has a hard boundary: two of this package's surfaces are
  drawn in place rather than portaled, stack against their neighbours by design,
  and have their own rung in the stacking record. Moving those two would be a
  behaviour change, not a cleanup.
- **The stacking rung for a content panel from the edge**, as above: slice E's, in
  the decision record.
- **Whether the search surface's shortcut sheet belongs with the search at all**,
  or is a separate idea that happens to share a folder in the application. The
  extraction answers what it does; whether this package wants it is a separate
  decision.
