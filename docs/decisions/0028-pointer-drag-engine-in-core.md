# 0028 — Pointer drag is an engine of our own, in core

## Context

Three families of stage 3 reorder things by hand: `SortableList` (a list of rows), `Board` (cards
in columns, within a column and across columns) and `RepeatableRows` (a list of field rows), and
the data table's column menu reorders its shown columns with `SortableList`'s controller. Each of
them ships a first version that moves by keyboard and by buttons only; the pointer half waits for
a foundation, and the inputs spec states what it must give them: a drag starts after 4px of
movement for a mouse and after a 250 ms still press for a finger, so that a list still scrolls
under a finger; the nearest scrolling ancestor scrolls itself within 40px of its edge; the row
being dragged stays where it was as a ghost at 40% while a copy follows the pointer; the list
marks where the row will land with a drop line, the board with a drop slot; and handles show
`cursor-grab`. The column menu adds that a drag inside a popover panel must not close it.

Three ways were on the table: the HTML drag-and-drop API, a library, or pointer events driven by
code of our own. **The owner chose an engine of our own in the framework-free package (decision
recorded 2026-12-09, `docs/design/README.md`'s last section).**

What ruled the other two out:

- **The HTML drag-and-drop API** (`draggable`, `dragstart`, `dragover`, `drop`) does not serve a
  finger at all in most mobile browsers, and where it does, it has no notion of a press that has
  to be held before the drag begins, so the list could not scroll under a finger. Its drag image
  is a bitmap the browser draws at a translucency the page does not choose, which rules out the
  copy and the 40% ghost the pages draw. It gives no auto-scroll the page controls, it cannot be
  locked to one axis, and Escape and the dragover rate are the browser's. `dragover` reports a
  target element, never an insertion index, so the index maths would be ours anyway.
- **A library** would be the first runtime dependency of core, or one more optional peer and one
  more door per component package (ADR 0014) for a list of ten rows. The libraries that serve both
  frameworks are framework-bound at the top (a React provider, a Vue directive) or are drawn by
  the library, which this system does not allow: the look is the approved pages', and every
  family draws its own parts. What the families need of the pointer is small and fully specified,
  which is the case in which our own code is cheaper than a dependency's surface.

## Decision

**`createPointerDrag(options)` in `packages/core/src/moving/pointerDrag.ts`, exported from core's
barrel.** It is framework-free, imports nothing, touches no DOM when its module loads or when the
engine is created (a server can import and create it), and draws nothing. It reports state; the
families draw the ghost, the copy, the drop line and the slot from it.

### The recipe for a family

1. Create it where it dies: Vue in `setup`, `destroy()` in `onBeforeUnmount`; React inside one
   `useEffect` whose cleanup destroys it, held in a ref. `destroy()` is final (StrictMode).
2. State: Vue a `shallowRef` fed by `subscribe`; React `useState<DragState | null>` fed by
   `subscribe` in that effect. Callbacks and `containers: () => …` read live props (React: refs).
3. `guard(root)` once per mounted root; `press(e, id, handle)` from the handle's `pointerdown`
   (React: `e.nativeEvent`, `e.currentTarget`). Keep `touch-action`; a whole card may be a handle.
4. Never move the dragged node mid-drag. Copy at `origin` + `translate`, ghost at 40%, line or
   slot at `target`; `remeasure()` after a slot moves items. The copy is `dragCopyOf(element)`,
   made once when the drag begins: a clone with every id, name and id reference taken off, never
   a second render of the caller's content.
5. `onDrop({ from, to })` calls the family's `move`; `onCancel({ reason })` announces: no move.
6. Fixed rows, refused columns: `constrain` returns `{ container, index }` or `null`. Nested
   lists need nothing: the innermost engine takes the press.
7. jsdom: inject `rectOf` and `scrollerOf`, stub `setPointerCapture`, give moves `buttons: 1`,
   pass `dir` on a right-to-left container (jsdom does not inherit it), and note that a
   `pointerdown` needs `isPrimary: true`, or `press()` returns without starting.

### The contract

```ts
createPointerDrag(options: PointerDragOptions): PointerDrag

interface PointerDrag {
    readonly state: DragState; // a new frozen object on every change
    subscribe(listener: (state: DragState) => void): () => void;
    press(event: PointerEvent, id: string, handle: HTMLElement): void; // a handle's pointerdown
    guard(root: Element): () => void; // once per mounted root: blocks a touch drag's scroll
    cancel(): void; // ends a press or a drag, as Escape does
    remeasure(): void; // re-reads the containers and every rect
    destroy(): void; // on unmount, final: ends everything, removes every listener, guard and style
}
```

The options name the containers by a function, called when a press starts, when a drag starts
and on every re-measure, so the family's live data is read rather than a copy:
`containers: () => DragContainer[]`, each `{ id, element, items: { id, element }[], flow?, dir? }`.
`axis` is `'y'` (the default), `'x'` or `'both'`; `onDrop({ id, from, to })` and
`onCancel({ id, from, reason })` are the two outcomes; `constrain(target, id, from)` lets a family
move a target, returning a `{ container, index }` from which the engine derives `before` (the
index clamped to the container, an unknown container refused), or refuse it with `null`; the
thresholds (`threshold` 4, `touchDelay` 250, `edge` 40, `maxScrollSpeed`, `reach`) have the specs'
values as defaults; and four seams (`rectOf`, `scrollerOf`, `frame`, `reducedMotion`) stand in for
layout, scrolling, animation frames and the media query, so a suite without layout can drive
every path.

**`DragState`** is `{ phase, id, pointerType, from, target, point, offset, translate, origin,
reducedMotion }`: `phase` is `idle`, `pressing` or `dragging`; `from` is `{ container, index }`;
`target` is `{ container, index, before }`, where `index` is the insertion index in the target
container **with the dragged item left out** (so within one container it is exactly the `to` of a
move that takes the item out and puts it back in) and `before` is the id of the item it lands
before, `null` at the end; `origin` is the dragged item's rect when the **press** began, `offset`
the pointer's place inside it, and `translate` the pointer's travel since the press, locked to the
axis. A family draws the copy at `origin` moved by `translate`, in viewport coordinates.

A press may name an `origin` (a container and a rect) for a press on no item; it then starts with
`from.index` −1. (`press(event, id, handle, { origin: { container, rect } })`, added with the
calendar view's range marking; without `origin` an id no container holds is ignored, as before.)

### What the engine does, in the order a drag meets it

- **A press.** Only a primary pointer and, for a mouse or a pen, only the main button. Nothing is
  captured and no click is touched until the press becomes a drag, after 4px of travel; the window
  listeners carry those first pixels. So a press on a link or a button inside a handle that never
  becomes a drag clicks as a press always did, which a board needs because the whole card is its
  handle. Only the handle's native `dragstart` is cancelled during the press.
- **Two engines, one press.** A `pointerdown` bubbles from the innermost handle out. The first
  engine whose `press` takes it marks the event, and an engine handed a marked event does not
  start: of a list nested in another list's row, the inner list drags and the outer does not.
- **A touch press** begins nothing for 250 ms. Travel of 4px before then is the browser's scroll:
  the press is dropped quietly, nothing is captured or prevented, and the list scrolls. A press
  held still for 250 ms becomes a drag where it is. From then on the root `guard()` registered
  cancels `touchmove`, which is what stops the page scrolling under a dragging finger.
- **While dragging.** The pointer is captured on the handle, for every pointer type, from the
  moment the drag begins; text selection is blocked (`selectstart` and `user-select: none` on the
  document element, the selection cleared) and the document element takes `cursor: grabbing`
  (the `cursor` option, `null` to leave it). Those two styles are held by a lock that every engine
  on the page shares: the first drag saves the page's own values, the last one to end restores
  them, so two drags at once never leave `none` behind. The target is found from rects measured
  when the drag began: the container under the pointer; over none, the nearest of the containers
  whose span across their flow holds the pointer (a board column, however short, under the
  pointer's x), else the nearest of all, within `reach`; the index from the midpoints of its items
  along its flow, reversed for a horizontal flow in a right-to-left container. With one axis the
  hit test reads the pointer's position on that axis only, so a list's drag does not wander off
  the list sideways. A scroll anywhere (capture phase) and a resize re-measure and re-target.
- **Auto-scroll.** On every animation frame of a drag, per axis the drag moves on, the scroller of
  the target container (else the origin container) scrolls when the pointer is within 40px of its
  edge, faster the closer it is, up to `maxScrollSpeed` at the edge and beyond it, in steps of at
  most 50 ms. The default scroller is the container itself or its nearest ancestor that scrolls on
  that axis, else the page's scrolling element with the viewport as its rect, but **none** past a
  `position: fixed` or top-layer element: a list in a dialog or a sheet never scrolls the page
  behind it. Rects are read again only when a scroller actually moved. One scroller per axis is
  driven; a nested scroller does not hand over to the one around it.
- **A release.** Releasing over a target calls `onDrop` (even when `to` is where it came from, so
  the family decides what an unchanged drop says); releasing with nothing in reach is a cancel with
  the reason `outside`, and on a target `constrain` refused with `refused`. Either way the one
  `click` the release fires is suppressed.
- **A drag never outlives its button.** A mouse or pen move with no button held ends it
  (`lostrelease`: the context menu of a Ctrl+click on macOS takes the `pointerup`); the handle
  leaving the document ends it (`removed`), checked on every move and every auto-scroll frame, and
  on the lost capture a browser then fires at the document; and a new press handed to the engine
  while a drag is still live cancels that drag first (`cancel`), so a touch whose events stopped
  arriving cannot hold the engine.
- **The other ends that are not a drop**, every one with `onCancel` and every listener and style
  removed: Escape (`escape`, consumed with `stopPropagation` and `preventDefault` in the capture
  phase, so a surrounding dialog or popover panel stays open), `pointercancel`
  (`pointercancel`), a lost capture (`lostcapture`, only of the capture the engine took and only at
  the handle itself: one that bubbles from a child is the finger's implicit capture moving to the
  handle, and is ignored), a blur of the window or a hidden document (`blur`), and `cancel()`
  (`cancel`). After Escape or `cancel()` with the button still down, the click of that button's
  release is swallowed too. Escape on a press that is not a drag yet ends the press with no
  callback, is consumed the same way, swallows that press's release click and hides the key's
  held repeats until its keyup, as `carryEscapeGuard` does for a carry, so a held Escape cannot
  close the dialog behind the list; a fresh Escape afterwards is the dialog's. `destroy()` ends
  the same way and calls no callback, because it runs on an unmount. A press that never became a
  drag ends with no callback at all.
- **A callback that throws** — `containers`, `rectOf`, `scrollerOf`, `constrain`, a subscriber,
  `onDrop` or `onCancel` — ends the drag with no further callback, every listener, the capture,
  the timer, the frame and the document's styles removed, and the error is then rethrown
  **synchronously** from where the engine called it: inside an event listener or a frame the
  browser reports it as any listener's error. Every subscriber is told of every change even when
  one of them throws.
- **Reduced motion.** The engine animates nothing, so there is no settle for it to skip; it reads
  `prefers-reduced-motion` when a drag begins and reports it, and a family that animates the copy
  back on a cancel or into place on a drop does not do so when it is `true`.

### What a family owes the engine

- **The handle's touch action stays as it is** (`auto`, or `manipulation`): `touch-action: none`
  would stop the list scrolling under a finger, which is the point of the 250 ms press. What
  blocks the scroll once a drag has begun is the root guard: one `guard(root)` per mounted list or
  board, registered when it mounts, because a browser decides whether a touch may be blocked when
  the touch begins, so a listener added during the press is too late. Its cost is that every touch
  starting inside the root asks the main thread before it scrolls, dragging or not.
- **The dragged item stays in the document, where it is.** A handle that leaves the document ends
  the drag as `removed`. A preview is drawn with the line or the slot and the copy, never by moving
  the dragged row's node. A slot that pushes the items after it moves them away from the rects
  measured when the drag began until the next re-measure; `remeasure()` after each slot move keeps
  the feel the same before and after the first scroll, and it cannot loop: the displaced items sit
  further from the pointer, which gives hysteresis, never oscillation.
- **The order is the rendered items'.** `index` and a `null` `before` mean "of the items
  `containers()` lists", so the engine does not serve a virtualised list.
- **The keyboard reorder stays the family's**, and the two meet in one function the family
  already owns: `move(from, to)`. The keyboard path calls it on a Space or Enter drop and the
  buttons on a press; `onDrop` calls it with `from.index` and `to.index` (and, across containers,
  the two container ids). The announcements are the family's too: a pointer drop announces
  `…Dropped` and a pointer cancel `…Cancelled`, in the words the keyboard path already uses. The
  engine has no keyboard of its own and does not replace any.

## Consequence

The three families and the column menu add the pointer with no new dependency, no new door and
the same code in both packages, by the recipe above. The engine is public API of core, which is
the cost of having one copy: a change to `DragState` or the options is a change for any consumer
who drives it, as `panelFocus` and `toastClock` already are. `destroy()` is final rather than
reusable, so that an engine never outlives the effect or the component that made it; the price is
that a React family must create it inside the effect, which the recipe says.

**What the suite cannot show.** jsdom has no layout, no pointer capture, no scrolling and no
compositor, so `pointerDrag.test.ts` drives the engine with synthetic pointer events, injected
rects and scrollers, stubbed capture and fake timers. Only a real browser can show: that the guard
really stops a dragging finger's scroll in Safari on iOS and in Chrome on Android, and that a touch
moved before 250 ms really scrolls the list (the browser sends `pointercancel`, which the suite
fakes); that a capture taken at the drag's begin, after the finger's implicit capture on a child,
reports that child's lost capture and nothing at the handle; that a click on a control inside a
card that was pressed and not dragged reaches the control; that the capture survives the pointer
leaving the window; that the one `click` a release fires is the one the engine suppresses, in every
browser, wherever that browser dispatches it, and on a touch screen after a held press; that the
long-press callout and the context menu stay away from a handle (a family adds `select-none` and,
where it wants, `[-webkit-touch-callout:none]`); auto-scroll's real speed and smoothness, and that
a fixed dialog's page stays still; and that the right-to-left index matches what a reader sees in a
row of horizontal items.

## Amendment, 2026-12-31: items that wrap

A container may give `flow: 'wrap'` (#289, the chips of a multi-select): its items run in the
reading direction and go on in the next line. The engine takes the line nearest the pointer first,
then the place in it by the items' midpoints, right to left included. The dragged item's own box
stays in the reading, because its place is still drawn: over it, and over a line it stands alone
on, the target is where it came from. `recipientDropIndex` reads its lines with the same code. The
`vertical` and `horizontal` flows are as they were. An insertion index between two lines is one
place with two pictures, the end of the first line and the start of the second, and the engine does
not say which; a family that draws a line in the flow draws it at the end of the first.

## If this turns out wrong

If a library is judged better later, the families' side does not change: they draw from a state
and call `move(from, to)`, and the engine's contract is small enough to be put in front of a
library behind the same names. What would be lost is a zero-dependency core and the guarantee
that the engine draws nothing. If the 250 ms press is judged too slow on touch, it is one option
(`touchDelay`) per family. If a browser turns out not to honour the guard's cancelled `touchmove`,
the fallback is `touch-action: none` on the handle, which gives up scrolling the list from a
handle: one class string per family, and a visible change, so the owner's.
