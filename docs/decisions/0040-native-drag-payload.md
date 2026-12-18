# 0040 — Moving items onto another family is a native drag; core writes and reads its payload

Builds on [0028](0028-pointer-drag-engine-in-core.md) (a family that reorders its own items drags
them with core's pointer engine), on [0039](0039-drop-targets-are-native-drag-and-drop.md) (a drop
target takes native drag and drop) and on the approved stage 12 page
(`docs/design/stage-12-drag-and-drop.html`, section M).

## Context

Three families start or take a drag between families: a data table's rows are dragged onto a
folder of the tree navigation, onto a crumb of the breadcrumbs or onto another row; files and
folders from the operating system are dropped onto a region a drop area wraps, or onto a row
inside it. ADR 0039 settled that a target listens for native events, and left the source side
open: its consequence named the message list's drag-out, planned on the pointer engine, which
raises no `dragover`, and offered either native `draggable` rows or a drop-target registry in core
with a widened `canDrop`.

The page weighed both for "move these onto that" (M):

- **(1a) Native drag for moving items onto another family, the pointer engine for reordering in
  one.** The payload crosses families, frameworks, copies of the package and windows; files from
  the operating system arrive by the same events; every target already listens for them.
- **(1b) The pointer engine everywhere, with a registry of targets.** One model and a finger drag,
  at the price of a registry every target joins, a second path for files from the operating system
  all the same, and a changed `canDrop` for every caller of the tree.

## Decision

**(1a). A drag that moves items onto something else is native; a reorder inside one family stays
on the pointer engine.** Core's `dragItems.ts` writes and reads what travels:

- **The payload type and its shape.** `application/x-brix-items+json` (`DRAG_ITEMS_TYPE`, lower
  case because engines lower-case types), holding `{ source, items: [{ id, kind, label }] }`, never
  an empty list. `writeDragItems` also writes one line of text per item for a target outside brix,
  sets the move effect and the drag image. `readDragItems` parses the data on `drop` and checks its
  shape.
- **The in-page record.** Engines hide the data until the drop, so a target that asks `canDrop`
  during the hover reads the payload from a record on the global object, under
  `Symbol.for('noix.brix.drag-items')`, for invariant 7's reason: a table built against one copy of
  core writes what a tree built against another reads. The record is cleared by one-time capture
  listeners on the document for `dragend`, `drop` and the first `pointermove`, never by the source
  element, which a caller may remove on drop or a windowed table may unmount mid-drag. A drag from
  another window has no record and reads `null` until the drop.
- **Claims without `stopPropagation`.** An inner target that takes a drag calls `claimDrop(event,
name)`; an outer one (a drop area round a table) reads `claimedDrop(event)` as the event bubbles
  past it, stands back and prints the inner target's name. The claims live in a `WeakMap` keyed by
  the native event, on the global object under `Symbol.for('noix.brix.drag-claims')` for the same
  reason, and created by the first claim, so importing the module writes nothing. Nobody stops the
  event, so a caller's own listener above both still hears it.
- **The watchdog.** `trackDragPresence` counts `dragenter` against `dragleave`, so crossing a child
  never ends the drag, and never reads `relatedTarget`, which one engine reports as `null` on inner
  leaves. An engine that loses the last `dragleave` is caught by a watchdog that ends the drag when
  no `dragover` came for 1000 ms (`DRAG_WATCHDOG_MS`): engines raise one every 350 ± 200 ms while
  the pointer rests, so 1000 ms outlasts the slowest of them and is not shortened.
- **No touch drag.** A row drag whose press was a touch is cancelled in `dragstart`; a mouse, a
  pen or no recorded press drags. Native drag has no finger drag on most touch screens, and the
  one some engines offer starts on a long press that a list also wants for scrolling and menus.
- **"Move to…" is the keyboard way**, and the touch way. A native drag adds no key: a caller's row
  or selection action moves the same items, in the label contract's word `moveTo`.

## Consequences

- There is no finger drag across families. A touch user moves items with the caller's "Move to…"
  action.
- There is no live preview of the move: the target marks itself, and the drop is the caller's.
- The drag picture is the engine's picture of the element the source names: its opacity, fade and
  shadow are the engine's, not brix's, and nothing in the repository measures them.
- The tree navigation keeps its contract unchanged (`canDrop(row, event)`, `drop { key, event }`):
  its callers read the payload with `readDragItems` and `dragHasFiles` inside `canDrop`. Adopting
  `trackDragPresence` and `claimDrop` inside the tree is a later, internal change.
- The record leans on engines raising no pointer events in the source document while a native drag
  runs. Where one does, the record clears early and a target reads `null` mid-drag, falling back
  on the type check (`dragHasItems`) that a caller's `canDrop` already makes.

## If it turns out wrong

If native drag proves too thin across families (a finger drag is wanted after all, or an engine
drops events inside a scroll clip), the way out is the registry of ADR 0039's last section: a
drop-target registry in core that the pointer engine consults, with the native listeners kept
beside it for files from the operating system, and `canDrop`'s second argument widened to a union,
which needs a decision of its own.
