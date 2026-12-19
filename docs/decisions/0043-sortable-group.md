# 0043 — Sortable lists are connected by a wrapping group that owns the carry

## Context

A sortable list put its own items in order and nothing else. A workshop that hands jobs from one
bench to another, or a checklist whose steps sit in sections, needs an item to move from one list
to another, by the keys and by a pointer, and a caller that is asked before it lands. Two lists
that each run their own carry, their own pointer engine and their own live region cannot do that:
a carry that crosses would have to be handed from one list to the other mid-move, two engines
would both answer one press, and a screen reader would hear the move in two places.

## Decision

A `SortableGroup` wraps the lists, in both packages, and a list joins it with a `listId`:

- **One owner.** The group holds the one carry, the one pointer engine (core's
  `createPointerDrag` with `axis: 'both'`, the board's engine over several containers), the polite
  and the assertive live region, the hint bar and the Escape guard. A grouped list draws its rows
  and asks the group for everything else. A list without a `listId`, or with no group round it,
  is the shipped list, unchanged, which is how a list of sections stays out of the group its
  sections' steps join.
- **A grouped list emits no `reorder`.** Every drop that changes a place, within one list too, and
  every move button asks the group's `onMove({ item, from, to, toIndex })`, as the board asks for
  every move; a string refuses it with a reason. One handler moves the caller's one data structure.
  `accepts(item, to)` refuses a list in advance, and a pointer over it lands home.
- **The keys are `Symbol.for`.** Vue's lists inject `Symbol.for('noix.brix.sortable-group')`, and
  React's context is kept on `globalThis` under `Symbol.for('noix.brix.sortable-group.react')`,
  for invariant 7's reason: two copies of a package must still meet. A shared group name matched
  through a registry in the document was not chosen, because two copies would see two registries.
- **Places are core's** (`groupPlaces`, `nearestGroupPlace`, `groupTarget` in `reorder.ts`), read
  over the lists in document order each time, so both packages move the same way.

## Consequences

- A caller moves an item between lists by handling one `onMove`; a single grouped list is a list
  whose order the caller keeps through `onMove` rather than `onReorder`.
- Item ids are unique across a group: the carried item is found by its id in whichever list holds
  it, and is removed only when it is in none.
- The copy under the pointer is drawn in the group's root, so a card round a list does not clip
  it; the drop line paints over it by tree order, which reaches the ungrouped list too.
- What only a browser or a screen reader can show is in `docs/residuals.md`, "Connected sortable
  lists".

## What it costs if it turns out wrong

If the group should be optional per move (lists that reorder themselves and only ask across lists),
a grouped list would need `onReorder` back beside `onMove`, and every caller written against one
handler would split its code in two. If a deeper tree is wanted, the group does not grow into it:
a tree is a control of its own (depth per row, indent and outdent, collapse), and the approved page
recorded it as a family of its own rather than a third level of this one.
