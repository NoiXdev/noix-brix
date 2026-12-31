# 0030 — Every overlay is drawn where one portal target says, or in place

Amends [0018](0018-stacking-order.md) (what the rungs promise inside a target) and
[0024](0024-react-portals-stop-events.md) (the boundary is a portal's, so an overlay drawn in place
has none).

## Context

Every overlay in both packages is portalled to the end of `document.body`: the dialog and its
scrim, the popover panel and the pickers on it, the menus, the select list, the tooltip, the toast
stack, the date field's calendar, the navigation flyout, the blocking screen's overlay, the rich
editor's mention list, and in React the row actions' cursor anchor. An application that draws
itself inside a frame of its own (a scaled preview, an embedded panel, a container that is not the
page) had no way to keep them there: each overlay left the frame for the body, and could not be
told otherwise. Some hosts want the opposite, an overlay drawn where it is declared.

Two designs were on the table: P1, one target for the whole application, and P2, P1 plus "in
place". **The owner chose P2, with a provider of the target's own on the link door's and the label
contract's pattern rather than a `createBrix` seam, and a per-component prop on the shells a
consumer places (decision recorded 2026-12-10).**

## Decision

- **A target is a selector, an element, or `null`.** `PortalTarget` is `string | HTMLElement |
null`, from core. A selector or an element draws the overlay there; `null` draws it where it is
  declared, with no portal. Unset (`undefined`) everywhere is the behaviour before the target
  existed, exactly: `document.body`.
- **Resolution: the prop, else the provided value, else `body`.** Core's `placePortal(prop,
provided)` decides it for both packages, and it is the one place `undefined` and `null` are
  told apart: `undefined` is "not said", so a prop of `undefined` reads the provided value, while
  `null` is a decision and wins in either position. A prop of `null` overrides a provided target,
  and a prop with a target overrides a provided `null`.
- **Its delivery.** Vue: `createPortalTarget(target)`, a plugin that calls `app.provide`, and
  `providePortalTarget(target)` for a subtree, which takes a value, a ref or a getter. React:
  `<PortalTargetProvider target>`. The names pair with the link door's (`createLinkDoor`,
  `provideLinkDoor`, `LinkDoorProvider`). **The keys are registry symbols**, decided the way ADR
  0029 decided the link door's: Vue's injection key is `Symbol.for('noix.brix.portal-target')`, and
  React's context is created once and kept on `globalThis` under
  `Symbol.for('noix.brix.portal-target.react')`. Two copies of a package in one dependency tree
  must meet on one key, or every overlay goes back to the body with no error (invariant 7). The
  two keys differ on purpose: a Vue provider does not feed a React tree (ADR 0020).
- **A consumer reads the provided target with `usePortalTarget()`** (added 2026-12-31, issue #286),
  for a layer of its own that has to go where the overlays go: the value in React, a getter in Vue,
  so that a target given as a ref is followed. It is what the parts read, the nearest provider
  only; the turn stays private.
- **The shells a consumer places take a `portalTarget` prop**: `Dialog`, `DialogSurface`,
  `PopoverPanel`, `MenuContent`, `MenuSubContent`, `SelectContent`, `Tooltip` and `ToastHost`, in
  both packages. **Every composing family reads the provided value only**, through the shell it is
  drawn on or, where it portals itself, through the same resolution with no prop: the date field's
  calendar, the navigation flyout, the blocking screen's overlay, the rich editor's mention list
  and the React row actions' cursor anchor. A React composite whose props spread a shell's
  (`ConfirmDialog`, `AutoFillDialog`, `ImageCropDialog`, `ResultWindow`, the data table's
  `ColumnMenu`) leaves `portalTarget` out of its type.
- **A selector under server rendering.** Vue writes a teleport aimed at a selector into the
  render's teleport buffer for that selector, and an element exists only in a browser, so a
  server-rendered application names its target by a selector. A selector is resolved after the
  application has mounted (`Teleport`'s `defer`), so a target the same tree draws later is found;
  one that matches nothing draws nothing, with Vue's own warning. React looks a selector up in a
  layout effect, draws nothing until then and nothing when it matches nothing, with a development
  warning, which is what the Vue package does; a server render looks nothing up.
- **Two parts are never drawn in place, and say why.** A sub-menu's panel is drawn where the
  menu's own panel is, beside it: in place it would sit inside the panel that holds its trigger,
  and both engines close a sub-panel on ArrowLeft without stopping the key, so one press would
  close two levels (the cascade case). Unset or `null`, `MenuSubContent` goes beside the root
  panel (the body, the target, or the element a menu drawn in place sits in); a selector or an
  element of its own still moves it. The navigation flyout reads a provided `null` as unset, for
  the same reason: each panel is a link of one chain whose keys must reach that link only, and
  drawn inside the row or the panel that opened it they would reach the rail and the panel above.
- **The portal boundary belongs to the portal** (amends ADR 0024). A React overlay portalled to
  the body or to a target still ends React's dispatch at itself. One drawn in place has no portal
  for the boundary to stand for: it is inside the component in the page as well as in the
  component tree, so it spreads no boundary, and a React handler above it hears its events, as a
  Vue listener above an in-place overlay does. The two packages are aligned on that.
- **The blocking screen's hold follows the layer.** Core's `blockDocument(panel, keep, layer)`
  takes the layer the overlay is drawn in: with one, every sibling of that layer and of each of
  its ancestors below `body` is made `inert`, not only the other children of `body`. On the body
  nothing changes.

### Stacking (amends ADR 0018)

The rungs of ADR 0018 hold inside a target relative to each other: a dialog, a toast and a
tooltip drawn into one target still stack by their layers. Against the rest of the page they hold
only if the target is not inside a lower stacking context: a target inside an element with its own
`z-index`, `transform`, `filter` or `opacity` below 1 ranks every overlay in it by that element's
rung, whatever their own. In place (`null`), every ancestor with `overflow: hidden` clips the
overlay, and invariant 10's clipping returns for every overlay, not only the appearance picker's
panel. A `fixed` overlay drawn in place or in a target inside a transformed or filtered element is
placed against that element, not the viewport. Measured in Chromium on the popover panel only
(`docs/residuals.md`): a translated or uniformly scaled container places the panel correctly, the
gap scaling with it; a rotated one does not, with a target and in place, in both packages, because
Floating UI models a transformed ancestor as a translation and an axis-aligned scale. Nothing here
promised a rotated container until the amendment of 2026-12-20 below, which maps a quarter turn the
target declares, and no other shell has been measured under a transform.

## Consequence

- Nothing changes for an application that names no target: every site is pinned as a child of
  `body` by `lib/portalTarget.pin.test.*` in both packages, recorded before the change, and the
  same suites hold every site against a provided selector, a provided element and a provided
  `null`, and every shell's prop against the provided value in both directions.
- `portalTarget.test.*` in both packages holds the delivery (a subtree's own target, the
  registry key, and in Vue a getter) and what an overlay in place still does in jsdom: its focus is taken and kept, Tab
  stays inside a modal dialog, Escape and a press outside close it, the focus goes back, the
  page's scroll is locked and released, and a three-level menu closes one level on ArrowLeft.
- `AppearancePicker`'s `portal` follows through `PopoverPanel`, so its panel goes where the
  application's target says. Without `portal` it is still drawn inside the component, as
  invariant 10 says.
- No class string changed, and no layer: `parity:check` and `stacking.test.ts` are untouched.

## If this turns out wrong

If a host needs an overlay family to go somewhere other than its siblings (say, toasts on the body
and dialogs in a frame), the prop already covers a shell a consumer places, and a composing family
would need a prop of its own; the resolution in core does not change. If in place turns out to be
a trap more often than a help, the cost is removing the `null` branch of `placePortal` and the
in-place cases from the two matrices: the selector and element paths do not depend on it.

## Amendment (2026-12-20): a target says how far it is turned

### Context

A kiosk screen mounted in portrait turns its application with `transform: rotate(90deg)` on the
root, and draws its overlays into a target inside that root. The measurement above found every
anchored panel placed far from its anchor there: both engines place with Floating UI, which models
a transformed ancestor as a translation and an axis-aligned scale. Neither engine hands Floating UI
a `platform` of its own or takes extra middleware (reka-ui 2.12, `@radix-ui/react-popper` 1.4), so
there was no seam to map the turn through. Five options were weighed: wrapping Floating UI's shared
`platform` object at run time; a virtual anchor whose rectangle is pre-distorted, which the React
select and menus cannot take; brix placing turned panels itself over the engines' inline styles;
patching the engines, which does not reach a consumer; and asking upstream. **The owner chose the
first (decision recorded 2026-12-20), with `@floating-ui/dom` as core's one direct dependency, at
the range the engines' bindings use (`^1.8.0`).**

### Decision

- **The rotation is the provider's.** `createPortalTarget(target, { rotation })` and
  `providePortalTarget(target, { rotation })` in Vue, `<PortalTargetProvider rotation>` in React,
  with `PortalRotation` (`0 | 90 | 180 | 270`, clockwise) from core. A shell's own `portalTarget`
  prop takes no rotation: the turn is a property of where the target sits, and the shells place
  nothing themselves.
- **Core keeps a registry of turned targets and wraps Floating UI's shared platform once.**
  `registerRotatedTarget(target, rotation)` adds an entry (both getters, read at each positioning);
  the providers call it in a browser only, once the provider is mounted (Vue's `onMounted`, the
  plugin's `install`, React's layout effect), and take it back on unmount. The registry lives on
  `globalThis` under `Symbol.for('noix.brix.rotated-targets')` and the wrapped platform carries
  `Symbol.for('noix.brix.rotated-platform')`, so two copies of core share one list and wrap once
  (invariant 7). `wrapPositioningPlatform()` is called while a provider with a rotation renders,
  because an engine copies the platform the moment it starts to place a panel.
- **The wrapper is gated by the floating element.** `getElementRects` and `detectOverflow` look up
  the nearest registered target that holds the panel; with none, or with rotation 0, they are the
  platform's own functions, so every other positioning on the page (and any other Floating UI user,
  such as the rich editor's library) is unchanged. With one, the anchor's screen rectangle is
  mapped into the offset parent's own frame through the quarter turn (`screenToTurnedFrame`), and
  every collision step measures the overflow in that frame, so flip, shift, size and hide act on
  the target's own sides.
- **The select list opens under its trigger under a turned provided target.** `item-aligned`
  measures the screen itself, outside Floating UI, so `SelectContent` takes `popper` whenever the
  provided target is turned and the shell names no target of its own, in both packages.
- **The React cursor anchor is mapped.** The zero-size anchor the React row actions and context
  menu draw at the pointer is placed by `left` and `top`, which run along the target's turned axes;
  `turnedClientPoint` maps the pointer's point into that frame as the anchor is attached. The Vue
  context menu anchors to a virtual point and needs nothing.
- **The combobox needs nothing.** Its list is an absolutely placed element inside the component in
  both packages, which turns with its field.

### Consequence

- `turnedFrame.test.ts` pins the convention and the round trips at every quarter turn and scale;
  `rotatedTarget.test.ts` places a panel with Floating UI's own `computePosition` at 90, 180 and
  270 degrees, flips it at the frame's own bottom, shifts it in at its own right edge, and checks
  that an unturned target is left as it was.
- `lib/portalTarget.rotation.test.*` in both packages opens the popover panel, the select list,
  the date and time pickers, the dropdown and the context menu in a target turned by 90 degrees and
  holds each beside its anchor in the target's frame, with a control case that is not; the
  combobox is held to draw its list in place. `lib/portalTarget.rotation.mount.test.*` holds a panel
  open from the start. All of it is jsdom with stated boxes. In a browser, only the Vue select list
  has been seen so far, in Chromium at 90 and 270 degrees, opening on the turned frame's own below
  side (`docs/residuals.md`).
- `@noix-dev/brix-core` has a runtime dependency for the first time, and it has to resolve to the
  engines' copy: with two copies the engines use the unwrapped one and the panels are placed as
  before, with no error. The tarball proof asserts one copy in its Vue, React and Nuxt
  applications.
- Not mapped: a skew, an uneven scale, a turn that is not a quarter turn, a second turn between the
  target and the offset parent the engine picks, and an overlay drawn in place or on the body,
  where no element names the turned frame.

### If this turns out wrong

If an engine starts passing a `platform` through, the wrapper becomes that platform and the
registry stays; if Floating UI stops copying its shared platform at each positioning, the wrapper
sees nothing and the panels fall back to today's positioning, which the 90-degree suites would
catch. Removing it costs the two core modules, the `rotation` option and prop, the select's
`popper` fallback, the cursor anchor's mapping and the dependency.
