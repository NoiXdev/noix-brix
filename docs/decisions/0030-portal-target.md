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
promises a rotated container, and no other shell has been measured under a transform.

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
