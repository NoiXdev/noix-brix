# 0039 — A drop target takes native drag and drop

Builds on [0028](0028-pointer-drag-engine-in-core.md) (a family that moves its own items drags them with
core's pointer engine) and on the two approved stage 11 pages, the tree navigation
(`docs/design/stage-11-tree-nav.html`) and the message list, whose rows are dragged out onto it.

## Context

The tree navigation's rows take something dragged onto them from elsewhere: a message from a list,
a file from the operating system, a row of another family. Two ways were weighed.

- **Core's pointer engine** (ADR 0028). Its containers are one family's own lists: it draws the
  carried copy, computes an insertion index and knows no target outside the family that started
  the drag. A target in another family would need a registry the engine does not have, and the
  tree would draw none of what the engine was chosen for: a target draws no copy and no ghost and
  computes no index, because the drag image is the source's.
- **Native HTML drag and drop.** It carries data across families, frameworks and windows, and from
  the operating system (files), and jsdom drives it with synthetic events.

## Decision

**A drop target listens for native `dragenter`, `dragover`, `dragleave` and `drop`.** `TreeNav`
does so on its root, delegated to the row under the event, in both packages. It asks
`canDrop(row, event)` with the native `DragEvent` on every `dragenter` and `dragover`, marks the row
that takes the drag, sets the drop effect to `none` on a refusal and draws nothing for it, and on a
drop emits `drop` (React `onDrop`) with `{ key, event }`. The caller reads `event.dataTransfer`. A
shut folder under the drag for 700 ms opens; what the drag opened shuts again if the drag leaves
the tree or is cancelled. No row takes a drop in the rail, in a drawer or while disabled.

**A later drag-out from another family has to match this contract**: its source must raise native
drag events over the tree, or the tree hears nothing.

## Consequences

- The approved message list plans its drag-out on the pointer engine, which raises no `dragover`.
  When that slice is planned, either its rows also become natively `draggable` for a mouse, or core
  gains a drop-target registry and `canDrop`'s second argument is widened, which is a type change
  for a caller who annotates it (`docs/residuals.md`).
- There is no touch drop: native drag and drop has none on most touch screens, and the drawer,
  where a phone draws the column, takes no drop at all.
- Auto-scroll while dragging is the browser's.
- The drag image, the data and the effect are the source's; the tree reads none of them itself.

## If it turns out wrong

If native drag proves too thin (no touch, a browser that drops events inside the column's scroll
clip), the way out is a drop-target registry in core that the pointer engine consults, with the
native listeners kept beside it for files from the operating system. That changes `canDrop`'s
second argument to a union and needs a decision of its own.
