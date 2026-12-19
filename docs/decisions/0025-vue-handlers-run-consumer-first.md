# 0025 — A Vue consumer's handler runs before the part's own

## Context

A consumer puts a listener on a Vue component (`<MenuItem @click="mine">`), and the component, or
the engine part beneath it, has a listener of its own for the same event on the same element.
Which of the two ran first was an accident of how each component happened to be built: plain
attribute fallthrough ran the component's own first, `v-bind="$attrs"` written before the
listeners ran the consumer's first, the `v-model` directive on a native field bound its listeners
before anything else, and the engine's parts differed from one another. The React package has
one rule, which it gets from the library's `composeEventHandlers`: the consumer's handler first,
then the part's own.

Two measurements, both in jsdom with synthetic events, settled what was there.

- **A survey of every family.** About eleven families already ran the consumer first (among them
  `checkbox`, `switch`, `select`'s trigger and items, `combobox`, the date pickers and a directly
  used `MenuTrigger`). About eighteen ran the own handler first with both listeners on one element:
  `label`, the three menu rows, the triggers of `dropdown` and `user-menu`, the popover trigger
  and the four families that hand it one, the keydown of the popover and dialog contents and of
  every family drawn on the dialog, `appearance-picker`, the `data-table` and `rating` roots'
  keys, `row-actions`' contextmenu, and `input` and `textarea` through the directive. About
  sixteen put the consumer's listener on an ancestor of the element that acts. On
  `SelectContent` a consumer's listener was registered twice and ran twice per event.
- **A second measurement, of the engine-built parts only,** corrected three entries of the first.
  `MenuContent`'s and `SelectContent`'s keydown were already consumer-first in effect: the list on
  the element is the focus scope's handler, the consumer's, then the part's, and the focus scope's
  acts on Tab alone. The contents' "own pointerdown" is not a second bubble listener but the
  dismissable layer's capture-phase listener, which only sets a flag. And dismissal on Escape
  already honoured a consumer's `preventDefault()`, from a window listener that reads it after the
  event bubbled. Of the main actions, the engine reads `defaultPrevented` in the menu trigger's
  click and keydown, in `MenuContent`'s key handler, in the sub trigger's click, in the select
  trigger's and items' handlers and in that Escape listener; it does not read it in a menu row's
  choice on a click or Enter, the popover trigger's toggle, the focus scope's Tab handling or the
  select list's key handler. That names the main actions, not every listener: a menu row and the
  sub trigger also read it in their hover and focus highlight (`pointermove`, `pointerleave`,
  `focus`, `blur`), and a row in the choice a press released on it makes (`pointerup`).

The owner decided that the Vue package gets the React package's rule, for the reason the prop
translation has one: a consumer who knows one package can read the other.

## Decision

**On one element, the consumer's handler runs first, then the part's own.** "One element" means
the consumer's listener and the part's or the engine's own listener for that event sit on the same
DOM element. A listener key with a modifier (`onClickCapture`, `onClickOnce`) is a distinct event:
a consumer's capture listener is not composed with an own bubble listener.

**A veto follows the React package's rule, and reaches less.** In a part built on the engine, a
consumer's `preventDefault()` stops the part's own action wherever the engine reads
`defaultPrevented`; brix adds no veto of its own. In a part brix draws itself the own handler
always runs, except `Label`'s double-click guard, which stands down when the consumer's
`mousedown` already prevented the default, as in React. Because the Vue engine reads
`defaultPrevented` in fewer places than the React library, a Vue consumer gets the order and no
veto where a React consumer gets both:

- a menu row (`MenuItem`, `MenuCheckboxItem`, `MenuRadioItem`) on click and Enter: the row is
  still chosen (its hover and focus highlight, and the choice a released press makes, do read the
  veto);
- the popover trigger's click (`PopoverPanel`, and through it `colour-picker`, `icon-picker`,
  `notification-list` and `filter-check-menu`): the panel still opens;
- the select list's keys (`SelectContent`): the highlight still moves;
- `Checkbox` and `Switch` on a press: they still toggle (exception B).

Tab inside a dialog's content is vetoed in neither package: the focus scope's loop reads no
`defaultPrevented` in reka, and in Radix it is merged onto the panel without the check. Inside a
popover panel Tab is looped by the focus scope in both packages and vetoed in neither: neither
scope's key handler reads `defaultPrevented`. On a menu trigger the veto is where the trigger opens:
the Vue `dropdown` and `user-menu` triggers open on the click and Enter, where the engine reads it,
and the pointer down only starts tracking the press; the React triggers open on the pointer down and
veto there.

**Three exceptions, named, each a list pinned by name in `packages/vue/src/handlerOrder.test.ts`.**

- **A, the ancestor case** (`ANCESTOR`): the consumer's listener lands on an ancestor of the element
  that acts, so the DOM's order holds, the acting element's own first, and nothing the consumer
  does can veto what was already done. Not changed. The families: `address-field`, `chart`,
  `code-editor`, `comments`, `data-table` (a row click), `image-upload`, `nav`, `pagination`,
  `pin-field`, `rating` (a star), `rich-editor`, `segmented-choice`, `split-button`, `tabs`,
  `toast` and `update-notice`. The React package has the same exception.
- **B, what a veto does not stop** (`KEEPS_ACTING`): `checkbox` and `switch` run the consumer first
  and still toggle after its `preventDefault()`, because the engine reads no `defaultPrevented` on
  a press. The React twins veto.
- **C, engine internals not brought under the rule** (`ENGINE_INTERNAL`): `dialog`,
  `popover-panel`, `menu`, `select` and `nav`. In the first four the content's capture-phase
  `pointerdown`, `focus` and `blur` listeners are the dismissable layer's flag setters; they stay
  the engine's and run before a consumer's capture listener of the same name, a capture listener
  on a child given `as-child` included. (A dialog given both a `label` and `as-child` is outside
  that sentence: its content's attributes and listeners land on the hidden title, as they did
  before this decision; `docs/residuals.md`.) Beyond that:
  - `select`: the default `item-aligned` list never hands its listeners to a child, so the mechanism
    below cannot reach it. Its keydown is consumer-first in effect, the engine's own order, and
    every consumer listener on the list is guarded to run once per event, which fixes the doubled
    call (`keydown` and `contextmenu` were both measured twice). The guard is kept per event name,
    position in the consumer's array and handler, so a handler given twice still runs twice.
  - `menu`: the panel keeps the engine's route. Its keydown list starts with the focus scope's
    handler, which in a modal menu calls `preventDefault()` on a Tab that would leave the panel
    before the consumer's handler runs: with the focus on the panel itself (a pointer open), or on
    the last tabbable element inside it. The menu's own handler would prevent the same default and
    then stands down; the consumer can only observe `defaultPrevented` reading `true`. The menu's
    own key handler runs after the consumer's. A sub-panel's focus scope never traps, so nothing
    runs ahead of a consumer's keydown there.
  - `nav`: a `NavItem` with `to`, alone or in `NavSidebar`'s slot, in an application that
    registers a `RouterLink`, hands a consumer's listeners to that `RouterLink`, which draws the anchor with its own click handler
    ahead of them. Measured against vue-router 4.6.5: the router starts the navigation and prevents the
    default first, then the consumer's click handler runs, and its `preventDefault()` stops
    nothing. Bringing it under the rule would mean drawing the anchor through the router's
    `custom` slot and restating the active classes the router writes. A listener given to
    `NavSidebar` itself lands on the column (exception A). The React row knows no router: its
    `onNavigate` runs after a consumer's `onClick` and not when that prevented the default.

Every other family is in the table of rows (a part, an event, the order, the veto) or in
`NO_OWN_HANDLER`, and the suite fails on a family directory that is in none of the lists, so a new
family states its order on purpose.

**How the order is built.**

- `packages/vue/src/lib/consumerFirst.ts` takes a component's attributes and the handlers it owns
  and returns attributes in which every event that has both is one function: the consumer's
  handlers in their order, then the own one (or own ones, where the engine's side holds an array),
  with the same arguments. It never calls
  `preventDefault()` or `stopPropagation()` and never reads `defaultPrevented`. It keeps what Vue's
  own invoker gave: a consumer's `stopImmediatePropagation()` skips the own handler, a thrown
  handler is not caught (the own one then does not run, as in React), a returned promise goes to
  Vue's error handling, and an argument that is not an event is passed through untouched. A part
  brix draws binds through it: `Label`, `Rating`, `DataTable`, `RowActions`, `AppearancePicker`.
- `Input` and `Textarea` (the limited textarea with them) no longer use the `v-model` directive on
  the native field; `lib/textFieldModel.ts` binds the same four handlers (`input`, `change`,
  `compositionstart`, `compositionend`) through the helper, so a consumer's `@input` sees the model
  as it was. What the field emits, in what order, and the composition behaviour are unchanged, and
  the model is written as the directive wrote it, into the DOM property only: never into the
  `value` attribute, so a password stays out of the markup and a form's `reset()` still clears
  the field, and a consumer's own `value` attribute lands as it did.
- An engine part whose listeners are set inside the engine is rendered `as-child` over
  `lib/EngineChild.vue`, a brix-owned element: the engine's slot merges its attributes and
  listeners into it, the consumer's arrive through a prop, and the element is drawn by the
  engine's `Primitive` with every shared event composed by the helper. The menu rows, the
  `dropdown` and `user-menu` triggers, `PopoverPanel`'s trigger and panel, and `DialogSurface`'s
  content (which `Dialog`, `confirm-dialog`, `result-window`, `autofill` and `image-crop-dialog`
  draw) take it. What it has to keep, each a way it was seen to go wrong:
  - the engine's props and emits are split out to the engine part by its public runtime `props`
    and `emits` (`splitForEngine`); an unsplit `onOpenAutoFocus` was lost without an error;
  - a content (`splitForContent`) keeps every attribute that is not a bubble listener on the
    engine's route, because several layers decide who wins `role`, `id`, `aria-labelledby`,
    `data-state` and the style; a capture listener stays there too, and so does a listener for an
    emit of the content's inner layers: the focus scope's `mountAutoFocus` and `unmountAutoFocus`,
    read from its exported `emits`, the dismissable layer's `dismiss` and, under a popover, the
    popper layer's `placed`, both named by hand because the engine exports neither layer (every
    other emit of those layers is one of the content's public emits);
  - the names on which the part's attribute beat the consumer's before stay the part's
    (`ownWins`: `aria-disabled`, `data-disabled` and `data-highlighted` on a menu row; `data-slot`,
    `aria-label` and `type` on the `user-menu` trigger);
  - `data-slot`, the class output, and where `id`, `aria-*` and `data-*` land are as they were;
  - either side may hold an array of listeners for one event (Vue merges two of one name), and
    every one of them runs; a capture listener both sides hold is not composed but keeps the order
    the engine's own `as-child` merge gave it, the engine's first;
  - a content takes its split again before each of its renders and holds it in a ref, because the
    engine's layers draw the slot that reads it in their own render and, when the slots a
    compiled parent template passes are stable, do not re-render for a change to the attributes
    alone;
  - `as` and `as-child` are honoured by `EngineChild` itself, through the engine's `Primitive`,
    so its guard against an unsafe tag still applies.

**No prop was removed.** Every part that takes the mechanism keeps its public `as` and
`as-child`, and no event or prop signature moved, so the API data did not change.

## Consequence

The order is one rule a consumer can read off the React package's pages, and a new family cannot
ship a different order without an edit to `handlerOrder.test.ts`. The commits that changed an order
carry the breaking marker, so the release notes name each one.

A consumer who called `preventDefault()` in a handler for another reason now stops a dropdown or
user-menu trigger from opening, because the consumer's handler runs before the engine reads it;
before, the trigger had already acted. A consumer's handler on a text field reads the model before
the keystroke, where it used to read it after.

The orders are pinned in jsdom, as the React package's are. Several rows find an engine listener's
effect by the file it comes from in the engine's build (`MenuItem.js`, `DropdownMenuRoot.js`,
`FocusScope.js`), so an engine update that moves a file fails those rows loudly rather than letting
them pass on nothing.

`docs/residuals.md` holds what was parked: the jsdom-only reading, the menu's Tab, the dialog's
doubled `dismiss`, and what a consumer's `stopImmediatePropagation()` skips.

## If this turns out wrong

If a consumer needs the own handler first on some part, that part moves to an exception list with
its reason, and the rule stays. If the owner counts the menu panel's Tab, `MenuContent` takes the
`EngineChild` mechanism as the dialog content did, and its `as` and `as-child` move with it. If an
engine update reorders its listeners or renames `dismiss` or `placed`, the rows and the content cases fail and
the part is re-measured. Undoing the rule altogether means undoing the breaking commits, a second
breaking release, and a Vue package whose order differs from the React one again, part by part.

## Amendment (2026-12-09): a busy button's guard runs first

`Button`'s `loading` brings the one own listener that runs before the consumer's on purpose. While
the button is busy, capture-phase listeners on it refuse the click and the middle click (default
and all), Enter and Space (default and all), ArrowDown, ArrowUp and the pointer going down (all but
the default, so a press still focuses the button). The consumer's listener for a refused event,
capture or bubble, is not called, and nor is an engine's on the same element, which is the point:
a busy button that is a menu, a select or a popover trigger opens nothing, in both packages. Tab,
Shift+Tab and Escape pass, and so do hover and focus. A consumer handler that ran first could not
be told the press was refused, so the rule above is not applied here. `handlerOrder.test.ts`
names it in a fifth list, `GUARD_FIRST`, pinned by name like the other four, with a case that
fires every refused event and the two that pass. The React package does the same by stopping the
synthetic event in its capture phase, and its docblock says which consumer capture handlers the
guard stands in for while busy.

What it costs: a capture-phase listener on an ancestor, the document or the window still sees a
refused event, and a bubble-phase listener on the document does not, so a press on a busy button
does not reach a dismissable layer that listens there. An open non-modal panel elsewhere is closed
by the focus moving onto the button only where a press focuses a button; in Safari, and in Firefox
on macOS, a press does not, and that panel stays open (`docs/residuals.md`). If a consumer needs to hear a
refused press, the guard moves behind the consumer and the busy button vetoes in its own handler
instead, which a consumer that calls `stopImmediatePropagation()` would then get around.

## Amendment (2026-12-19): drop targets that stand down for an answered drag

The decision's exception for `Label`'s double-click guard gains two more, in both packages: the
data table's rows and the breadcrumbs' crumbs as drop targets (`canDrop`). Each reads, first in its
`dragenter`, `dragover` and `drop` handlers on the root, whether something already answered the
drag, by claiming it with core's `claimDrop` or by preventing its default. If something did, the
row or the crumb is not marked, nothing is claimed, no drop effect is written and no drop is
handed on. A consumer's own handler on the table's or the trail's root runs before that check, by
the rule above, so a consumer's `preventDefault()` there is an answer too, and the part stands
down. `handlerOrder.test.ts` holds the four rows as `guard`, and each React drag suite pins the
same veto.

Why: the innermost target wins. A drop area in a row's cell, or a crumb in a table's toolbar, has to
be the only target marked and the only one given the drop. And a native target inside the part,
one that prevents the drag without calling `claimDrop`, must still win, so the check cannot read
the claim alone; it cannot tell that target from a consumer's handler on the root, and treats both
alike.

What it costs: a root `dragover` that only prevents the default to allow a drop, or to keep the
browser from opening a dropped file, turns the row and crumb marking off. Such a handler belongs
on an ancestor instead. The cost is recorded in `docs/residuals.md`. If it turns out wrong, the
check reads the claim only, and a native target inside the part has to claim the drag to win.
