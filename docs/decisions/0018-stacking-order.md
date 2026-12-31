# 0018 — One stacking scale, recorded and pinned by a test over the sources

Amended by [0022](0022-data-table-parts-are-public.md): the pinned-cell constant this record
names as `PINNED` is `PINNED_CELL` now.

Amended on 2026-12-09: the scale gains a rung at 70 ("Amendment (2026-12-09)" below).

Amended by [0030](0030-portal-target.md): what the rungs promise inside a portal target and in
place ("Amendment (2026-12-10)" below).

## Context

Brix draws its layers with Tailwind's `z-` utilities, and until now the scale existed only as a
habit: each component picked the number its neighbours had picked, and a docblock here and there
(`ToastHost`, `UpdateNotice`, the pinned-column note) explained one rung. That works while every
layer is a floating thing that portals to the body. The application shell brings parts that sit
in the page flow and still have to rank against those floating things: a sticky top bar, a
navigation column, a drawer that slides over both. Each slice that builds one would otherwise
choose a number by looking at what is nearby, and two such choices that disagree show up as a
menu opening under a bar, not as a failing test.

Two ways to keep the scale were weighed:

1. **Leave it a habit**, with a sentence in the shell's spec. Nothing fails when a slice
   invents `z-35`.
2. **Write it down once and pin it**: a table in this file, and a test that walks the sources
   and fails on any layer outside it.

## Decision

The second. The scale is this table, and a layer is chosen by what the part does, not by what
sits near it.

| layer | what sits there                                                                               | today                         |
| ----- | --------------------------------------------------------------------------------------------- | ----------------------------- |
| 10    | layering inside one component (a focus ring lifted clear of the control beside it)            | shipped                       |
| 20    | a panel anchored inside the page (the appearance picker's, the combobox's listbox)            | shipped                       |
| 30    | application chrome: a sticky top bar, a navigation column                                     | shipped                       |
| 40    | a page-level notice (the update notice), and a stack of panels at the foot of the page        | shipped                       |
| 45    | the navigation drawer and its scrim                                                           | slice E of the shell          |
| 50    | anything that must cover the page: dialog and scrim, menu, popover, select, the rail's flyout | shipped (the flyout: slice D) |
| 55    | the toast viewport                                                                            | shipped                       |
| 60    | a tooltip                                                                                     | shipped                       |
| 70    | a screen that blocks the whole application (the blocking overlay)                             | shipped (stage 3)             |

Both spellings are in use, `z-50` and `z-[55]`, and both are the same layer.

**Why the neighbours do not take a part's place.** Within-component layering (10) is relative to
its own parent and must not outrank anything the page draws: the three sites are the split
button's `focus-visible:z-10`, which keeps a focus ring from being painted under the half beside
it, and the two select scroll buttons, which stay over the list that scrolls behind them. (A
pinned table column stood here as the example and draws no layer at all — `PINNED` in
`data-table/pinned.ts` is a sticky position and an opaque fill, nothing more. It still draws
none. A cell pinned to the start, which is not last in its row, takes 10, and so does a windowed
flush table's sticky head, below.) A panel drawn in
place (20) stacks against the cells and rows around it, which is why a pinned cell is not a safe
host for one.
The sites have grown since: a sticky heading takes 10 too, as the task list's group heading
does in its own scroller (`TASK_LIST_GROUP_HEADING_STICKY`, `task-list/taskListClasses.ts`), over
the rows that scroll under it and under nothing the page draws, and so do the head cells of a
windowed flush data table (`STICKY_HEAD`, `data-table/DataTable.vue` and its React twin), which
stick to the top of the table's own scrolling box over the rows that pass under them, the pinned
actions head among them.
A data table with columns pinned to its start ranks three layers of its own: a pinned body cell 10,
a windowed head 20 over it, and the pinned head cells 30 over that head
(`data-table/pinned.ts`). They are inside a scroll box that is a stacking context (`isolate`), so
they rank against one another only, and none of them meets a panel at 20 or the chrome at 30.
Chrome (30) sits above the panels of the page it frames, so a listbox that opens near a bar
scrolls under it instead of over it. The update notice (40) is above the chrome, because it
must be seen on any screen, and below everything that takes the page over. The panel stack (40)
sits there for the same two reasons: its panels stay usable over the page's chrome, and a dialog, a
menu or the navigation drawer covers them. An enlarged panel is not at 40: it is drawn in the shipped
dialog, at 50.

**The drawer is 45.** It is above the chrome it covers: a drawer that opened under the top bar
would show the bar across its own face. It is below 50 because the menus, popovers and
selects that open from inside it are drawn at 50, and a drawer above them would hide the list
a reader just asked for. A dialog opened from the drawer is at 50 as well and covers it, which
is what a dialog is for. The scrim shares the drawer's layer, as the dialog's scrim shares the
dialog's.

**One primitive, two rungs: the panel from an edge.** The dialog's surface can be drawn from an
edge (`edge` on `DialogSurface`), and the part it becomes sits on one of two rungs, chosen by what
the part does and not by how it is drawn. The navigation drawer and its scrim are 45, as above. A
content panel from the edge (a slide-over holding a form or a detail) is **50**, because it _is_ a
dialog: it takes the page over, it has to cover the chrome and a drawer, and a menu or select
opened from inside it is drawn at 50 and portaled after it. That is the table's existing rule
applied, not an exception to it. The surface names `z-50` today and that 50 is pinned by two things:
`ToastHost.test.ts` asserts both the panel and the overlay at 50 (lowering only the overlay reddens
that case and nothing else), and `Dialog.test.ts`'s exact-set guards pin `z-50` on the panel.
`stacking.test.ts` only checks that a named layer is a member of the scale, so it would pass a
`z-45` surface and is not the gate for this. **The 45 rung is not reachable through this primitive as it
stands**: the surface draws its scrim at a hardcoded `z-50` and no class reaches it (`class` is the
panel's only), so a drawer built on it would sit at 45 beneath its own scrim, which contradicts the
rule that a scrim shares its surface's layer. The surface always draws a scrim and offers
no way to suppress or restyle it, so a drawer that wants none, or wants it on 45, needs a change
to the surface. Slice E decides which change (a scrim pass-through, a switch to drop it, or its own
surface) with the drawer in front of it, and no API is shaped in advance for a consumer not yet seen.

**The rail's flyout is 50.** It is a menu in everything but name: it opens from a collapsed
navigation entry, it floats beside the column and it has to cover the page and the chrome.

This **departs from the wave's spec**, which asks for the flyout "above the bar, below dialogs"
and so for a rung of its own between 45 and 50; it is recorded here rather than silently taken.
At 50 the flyout is level with dialogs, and that is the better of the two: the panels are
portaled siblings, so a dialog opened after the flyout still draws over it, while a strictly
lower rung would have to be 45, where it would tie with the drawer — and a flyout opening from a
rail inside the drawer is exactly the case that tie gets wrong. The spec's sentence is with the
owner; this table is what slices C to G read.

**The toast is 55.** A toast raised by a dialog's own action (a save that confirms) has to be
readable while the dialog is still open, so it sits above the dialog's panel and scrim. The
viewport is teleported to the body, a sibling of the dialog portals, so no stacking context
of a dialog can trap it. `ToastHost`'s docblock makes the same argument; this is the one
place the number is recorded.

**The tooltip is 60.** A tooltip describes whatever is under the pointer or holds the focus, and
that can be a button in a dialog, in a popover panel, in a menu or in a toast. It is drawn above
all of them or it is hidden by the surface it describes, so it takes the top of the scale, above
the toast, not a place between the panels and the toast. The mockup proposed a step below the
toast; a toast holds controls that want a tooltip, and a tooltip under its own toast would be the
failure this rung exists to prevent. The part is portaled to the body like every other layer on
the scale, so no ancestor's `overflow` clips it and no stacking context of a dialog can trap it.
It never holds an action and takes no focus, so being on top covers nothing a reader could act
on for more than the moment it is shown.

A layer is added to the scale by editing this table and the test's set together, in the same
change; the test fails if they disagree.

## Amendment (2026-12-09): a rung at 70, for a screen that blocks the whole application

The owner took this on 2026-12-09, from the approved page-and-shell mockup
(`docs/design/README.md`, the stage 3 approval).

**What 70 is for.** A screen that stops the reader from using the application at all, because
the application cannot go on: the server cannot be reached, or the system is in maintenance. It
covers everything, takes no dismissal and is lifted by the application when the condition ends.
The blocking screen's overlay form is the part meant for it; its page form replaces the page and
takes no layer. `BlockingScreen` with `mode="overlay"` draws it (stage 3).

**Why it is above the toast and the tooltip.** Everything below it belongs to an application that
is still working: a dialog, a menu, a toast that confirms a save, a tooltip that names a button.
While the application is blocked none of them can be acted on, and a toast or a tooltip drawn over
the blocking screen would offer a control, or describe one, that the screen exists to take away. A
rung between 55 and 60 would leave the tooltip over it, and one below 55 the toast; so it is the
top of the scale, ten above the tooltip as the scale's rungs are spaced, which keeps room below it.
Like every other layer it is portaled to the body, so no stacking context can trap it.

**What must never take it.** Anything the reader can dismiss, or that belongs to a working
application: a dialog, however urgent (a confirm or the session's warning is 50), a sheet or a
drawer, a menu or a panel, a toast or a notice, a tooltip. Being on top is not a way to win a
collision between two of those; that is fixed on their own rungs. A part that takes 70 holds the
focus inside itself, because nothing under it may be reached while it is shown.

`stacking.test.ts` in both packages allows 70 and pins the scale as a whole, so any other new
value still fails.

## Amendment (2026-12-10): inside a portal target, and in place

An application can now name where the overlays are drawn (ADR 0030): a selector, an element, or
`null` for in place. "Portaled to the body, so no stacking context can trap it" is true only while
nothing names a target. Three sentences replace it for the other cases:

- **Inside a target the rungs hold relative to each other.** A dialog, a toast and a tooltip drawn
  into one target still stack by their layers.
- **Against the rest of the page they hold only if the target is not inside a lower stacking
  context.** A target inside an element with its own `z-index`, `transform`, `filter` or an
  `opacity` below 1 ranks every overlay in it by that element's place, whatever their own rung.
- **In place, invariant 10's clipping returns**: every ancestor with `overflow: hidden` clips the
  overlay, as it clips the appearance picker's panel without `portal`.

The scale itself does not change, and `stacking.test.ts` is untouched. A rotated container is not
promised: measured on the popover panel, it misplaces the panel, while a translated or uniformly
scaled one places it correctly (`docs/residuals.md`).

## Consequence

`packages/vue/src/stacking.test.ts` walks every `.vue` and `.ts` under `packages/vue/src` and
fails on a `z-` layer, in either spelling, that is not in the table. It also reads this table
and requires the layers listed here to be exactly the layers the test allows, so the record
and the check cannot drift apart.

**It reads what a source names, not only what it draws.** The text is scanned raw, so a
docblock naming `z-[55]` matches exactly like a class that draws it. A comment that names an
off-scale layer therefore fails the suite: a false alarm, not a false pass, and the right fix
is to rewrite the comment or put the layer on the scale. Scanning class strings alone would
need a second parser and would miss a layer written into a `cva` variant.

**What escapes it.**

- **A layer declared in CSS.** The walker reads `.vue` and `.ts` only. No stylesheet declares
  a `z-index` today (`styles.css` and `data-table/pinned.ts` mention the word in prose only),
  so the scan is complete now; the first `z-index` added to a `.css` file is invisible to it.
  Whoever adds one must put the layer on this scale by hand, or widen the walker. One shipped
  sheet does declare them, from outside `src`: the map library's own stylesheet, which the
  location map's door imports, with pane and control layers from 100 to 1000. They are held
  inside the map by `isolate` on its box and canvas, so none of them ranks against this scale
  (ADR 0014's later amendment of 2026-12-20).
- **Anything outside `packages/vue/src`.** The playground draws its own header at 30 and a
  `z-20` in `apps/playground/src/App.vue`; both are on the scale, and neither is checked.
- **A layer a consumer passes in.** `ToastHost` and `UpdateNotice` take a position from their
  caller's `class`, and that class goes through `cn()`, where `z-` is one of `tailwind-merge`'s
  groups — so a `z-` utility handed to either family **replaces** the layer the component draws
  rather than losing to it. That is the merge working as designed, and it is the price of
  letting a caller place these two: the layer is the consumer's to break, and no walk over this
  repository's sources can see the class that breaks it. The two docblocks deliberately do not
  repeat this, because a layer named in one of them is a name this walker matches.
- **A layer that is not a `z-` utility**: an inline `style="z-index: …"` or a computed class
  assembled from parts. The `z-` utility itself is read in every spelling Tailwind accepts:
  `z-50`, `z-[55]`, `!z-70`, `z-70!` and a layer followed by punctuation. The repository is on
  Tailwind 4, where the important modifier trails (`z-70!`, `-z-70!`); the Tailwind 3 order
  (`!-z-70`) is read as well, because the test reads what a source names, not what it draws,
  and a spelling pasted in from older code is still a name. A negative layer
  (`-z-70`) is reported as negative and so is off the scale, never as its absolute value.

Today's sources agree with the table: the layers named under `packages/vue/src` are 10, 20, 30,
40, 50, 55, 60 and 70. The 30 is drawn once, by the centred frame's sticky bar, the 70 once, by the
blocking screen's overlay, and the 45 is not drawn yet.

## If this turns out wrong

If a layer is needed between two rungs, add it to the table: the cost is one row and one
number in the test, and the test makes the edit visible. If the raw scan produces false alarms
often enough that people stop reading it, the answer is a narrower walker over class strings
and `cva` variants, which costs a second parser; the ADR then changes, this file does not
get rewritten. What is expensive is the habit this replaces: a layer chosen by proximity looks
right until two such choices meet in a screen nobody tested, and the fix is then a renumbering
across every component that took a neighbour's number.
