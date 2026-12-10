# 0024 — The React shells stop events at their portal

Follows ADR 0023, whose inherited list recorded the difference this closes.

Amended by [0030](0030-portal-target.md): the boundary belongs to the portal. An overlay
portalled to the body or to a portal target still ends React's dispatch at itself; one drawn in
place (`null`) has no portal, spreads no boundary, and a React handler above it hears its events,
as a Vue listener above an in-place overlay does.

## Context

React hands an event along the component tree, not the DOM. Six React parts portal what they
draw to the end of `body` — `PopoverPanel`, `DialogSurface` (its scrim and its panel),
`MenuContent` with `MenuSubContent`, `SelectContent`, `ToastHost`, and the cursor anchor of
`RowActions` — so a press, a key or a focus inside a panel, a dialog, a list, a menu or a toast
ran the React handlers of every component above the part, and of the element a family hands a
consumer's handlers to, although none of them contains it in the DOM. A Vue family's teleported
content is outside those elements for native listeners too, so none of this happens there. Two
suites pinned the React shape: a `<div onClick>` around `FilterCheckMenu` heard a checkbox press
in the open panel, and an `onKeyDown` given to `AddressField` heard the Enter that saved its
dialog. The owner decided the React shells stop the events at their portal, so both packages
agree.

The library reads part of its own nesting from React bubbling through portals, so where the stop
can go was settled by running it, not by reading. **Probed** in a scratch render outside the
repository, on `radix-ui` 1.8.2's primitives directly (popover, dialog, dropdown menu with a
sub-menu, select), each content element given handlers for every bubbling event, in three
variants: no handlers, handlers that call the synthetic event's `stopPropagation()`, and handlers
that end React's dispatch only, each behaviour compared with the no-handler run:

- **React's dispatch only, on each layer's outermost element, the sub-panel's included: every
  behaviour matched but one.** Matched: in a sub-menu, arrows, End,
  ArrowLeft back to the sub-trigger, typeahead in the menu and in the sub-menu, Enter and a
  pointer press on a sub-row, a pointer moving into the sub-panel; Escape in a sub-panel closing
  the whole menu and handing the focus to the menu's trigger (the engine's own rule, the same in
  all three runs); a `Select`'s typeahead, arrows and Enter; and inside a `Dialog`, a `Select`, a
  menu and a popover each closing alone on Escape and on a press elsewhere in the dialog, with the
  focus handed back to their own trigger, and Tab in the dialog unchanged. A listener on
  `document` still heard the press inside a panel.
- **The one that did not match is the sub-panel's, and only for focus and blur.** The menu
  panel clears its typeahead search when a node outside its own DOM loses focus: a sub-row's
  blur, which reaches it along the component tree (`onBlur` on the menu content,
  `@radix-ui/react-menu` 2.2.2, read in source). In the probe's menu (rows "Apple", "Banana" and
  a sub-trigger "Cherry more"), "c" typed on the menu, ArrowRight into the sub-menu, ArrowDown,
  ArrowLeft straight back, then "a" within the search's second: the no-handler run landed on
  "Apple"; with a full boundary on the sub-panel the search read "ca" and stayed on the
  sub-trigger. A second run gave the sub-panel the boundary for every event except `onFocus` and
  `onBlur`, and landed on "Apple" with every other behaviour above unchanged. So the library needs
  the blur to cross between its own nested parts, and nothing else.
- **`stopPropagation()` broke four of them**: after a press inside a popover, inside a sub-panel,
  or inside a `Select` or a popover within a `Dialog`, the next press outside closed nothing, and
  the `document` listener heard nothing. The synthetic method stops the native event too, and a
  portal's events are dispatched by React's listener on `body`, so the native event never reaches
  `document`. Every dismissable layer tells a press inside from a press outside with a
  `pointerdown` listener on `document` that resets a flag its own capture handler on the layer
  sets (`@radix-ui/react-dismissable-layer` 1.2.2, read in source); the native stop left the flag
  standing and the next press outside was read as inside. The same shape holds for its `focusin`
  listener.

Capture-phase handlers are untouched by a bubble-phase stop, which is why the layer's capture
handler, the scroll lock's and the menu's keyboard sensing still see every event.

The event list was then completed from react-dom 19.3.1's own registry (read in source): React
accumulates handlers along the tree for every event it knows except `scroll` and `scrollend`,
which go to the target alone, so clipboard, `keypress`, composition, `select`, animation,
transition, `toggle`, `load`, `error`, fullscreen and media events crossed the portal as well.
None of the seven primitives the package wraps names one of them as a handler on a part (read in
their sources; the `onSelect` of `MenuItem`, `MenuCheckboxItem` and `MenuRadioItem` is a callback
for choosing a row, not the DOM `select` event, and no boundary sits on a row), and the presence
logic that holds a panel through its exit animation listens to `animationstart` and
`animationend` natively on the node (`@radix-ui/react-presence`, read in source). **Probed** with
the completed list on the layers above: no behaviour changed, and an animation end, a transition
end, a copy and a key press inside an open `Select` left it choosing as before while a wrapper
heard none of them.

Two kinds of event cannot be stopped at all. `onMouseEnter`, `onMouseLeave`, `onPointerEnter` and
`onPointerLeave` are computed by React from the component tree as the pointer crosses it, each as
an event of its own, and run outermost first, so a portalled panel is still inside every component
above the shell for them: a pointer moving from the page into the panel **enters** a wrapper whose
DOM it never entered, and one moving from the wrapper's own DOM (the trigger, say) into the panel
**does not leave** it. A Vue wrapper sees the DOM and does the opposite of both: a hover-revealed
toolbar that hides on `onMouseLeave` stays shown, in React only, while the pointer is in a menu it
opened. `onScroll` and `onScrollEnd` never left the target in the first place.

## Decision

- **`portalBoundaryProps(consumer?)`** in `packages/react/src/lib/portalBoundary.ts` returns
  handler props for the outermost element a shell renders inside its portal. The event list is
  fixed in the module: every event React hands along the tree in the bubble phase (pointer,
  mouse, click, key including `keypress`, focus, form and input, clipboard, composition,
  selection, wheel, touch, drag, context-menu, animation, transition, toggle, load and error,
  fullscreen and media), and no capture-phase name. Enter, leave and scroll are not in it, because
  no handler can stop them. Each handler runs the consumer's
  handler of that name first, with the event, then ends **React's dispatch only**: it sets the
  synthetic event's `isPropagationStopped`, which is the method React's own `stopPropagation()`
  sets and React reads before each handler along the tree. The native event is not stopped, so a
  listener on `document` — the library's, or a consumer's — hears it as it would a Vue family's.
- **Where it sits:** the popover panel; the dialog's scrim and panel; the menu panel; the select
  list; the toast viewport; the cursor anchor of `RowActions`; the navigation flyout panel. A
  handler a consumer gives to one of those elements (a shell's `onClick`, `onKeyDown`, …) still
  runs, first, and the library's own handler on that element after it, so ADR 0023's veto rules
  are unchanged.
- **`MenuSubContent` takes the boundary for every event except `onFocus` and `onBlur`**
  (`portalBoundaryProps(rest, ['onFocus', 'onBlur'])`): the library needs the blur to cross
  between its own nested parts, and the owner's fallback keeps the bubble for exactly what the
  library needs. Focus and blur from a sub-panel reach the menu panel, a handler given to it and
  an element inside it that wraps the `MenuSub`, and stop at the menu panel; every other event
  stops at the sub-panel, and nothing outside the menu hears any of them.

## Consequence

A wrapper around a family, and a handler a family hands to an element outside its portal (the
outer element of `AddressField`, the row of `RowActions`), hears nothing from inside the panel,
dialog, list, menu or toast. That is what the Vue family does, and what `AddressField.test.tsx`
and `FilterCheckMenu.test.tsx` now pin in place of the bubble they pinned before. Whole React
suite after the change: the two reversed cases were the only ones that depended on the bubble.

Two differences from the Vue families remain, and both are pinned. Inside a menu, an element
inside the menu panel that wraps a `MenuSub`, and a handler given to the menu panel, hear focus and
blur from the sub-panel, where the Vue sub-panel is teleported away from both (`Menu.test.tsx`).
And enter and leave follow the component tree across every portal, as the context above says
(`portalBoundary.test.tsx`).

Each shell's suite pins both halves (a wrapper hears nothing, a handler on the layer's own element
runs), and `Dialog.test.tsx` drives a `Select`, a menu with a sub-menu and a `PopoverPanel` inside a
real `Dialog`: Escape in the menu and in its sub-menu, a press elsewhere in the dialog after a
press inside the layer or inside the sub-panel, arrow keys, ArrowLeft, and typeahead both after
the search has lapsed and straight back from the sub-menu. Replacing the dispatch-only stop with
`stopPropagation()` fails sixteen cases across nine suites, existing ones among them. Giving the
sub-panel the boundary for focus and blur as well fails three: the typeahead round trip in
`Menu.test.tsx` and in `Dialog.test.tsx`, and the case that pins what crosses. Giving it none fails
that last one.

## If this turns out wrong

If a consumer relied on hearing a portalled panel's events from above, the cost is a handler they
have to move onto the shell's own element, which every shell takes. If React stops reading
`isPropagationStopped()` before each handler, the boundary stops nothing and the shells go back to
today's bubble silently, except that the suites above fail. If the library comes to need the
bubble between a root content and something outside it (a later engine whose dismissal reads a
React bubble instead of a capture handler), the nested cases in `Dialog.test.tsx` are the ones to
fail, and the boundary moves outward to the root portal of that layer only. Taking the whole
decision back is deleting eight spreads, in seven files, and one module.
