# 0029 — Every link goes through one door, which carries a component

## Context

Twelve families draw a link to a destination, a `to` or a menu row's `href`: the navigation row and its column, the breadcrumbs, the
stat tile, the timer chip, the page header's back link, the link tab bar, the user menu's rows,
the toast, and the link rows of the dropdown, the row actions, the context menu and the data
table. Before this, the two packages answered the router question two ways. The Vue families
looked the application's `RouterLink` up by name (and the toast with `resolveComponent`, which
warns when there is none); the React families drew a plain anchor and handed a plain press to an
`onNavigate(to, event)` prop, given to each family separately, and the React toast had none. A
route object as `to` was taken by the Vue toast alone. An application whose router has a link
component of its own, and not a registered `RouterLink`, had no way in, and one that wants a
route object had it in one family.

Three shapes were on the table: a component the door carries (with the prop that takes the
address), a `navigate` function the door carries, or a seam on a package-wide `createBrix`.
**The owner chose the first, with `navigate` as the alternative for a router with no link
component, and a provider of the door's own on the label contract's pattern rather than a
`createBrix` seam (decision recorded 2026-12-10).**

## Decision

One door per application, read by every family that draws a link.

- **Its shape.** `LinkDoor` is `{ component?, prop?, navigate?, href? }`: the application's link
  component and the prop it takes the address in (`'to'`, the default, or `'href'`), or
  `navigate(to, event)` and `href(to)` for a router with no link component. The same shape in
  both packages; `component` is a Vue `Component` or a React `ElementType`.
- **Its delivery.** Vue: `createLinkDoor(door)`, a plugin that calls `app.provide`, and
  `provideLinkDoor(door)` for a subtree, under `Symbol.for('noix.brix.link-door')` for the reason
  invariant 7 gives. React: `<LinkDoorProvider door>`, a context kept on `globalThis` under
  `Symbol.for('noix.brix.link-door.react')`. Neither touches `window` or `document`, so both
  render on a server.
- **One planner.** Core's `planLink(to, door, options)` says what to draw: the door's component,
  a plain anchor whose plain press goes to `navigate`, a plain anchor the browser follows, or
  nothing. An outside or protocol-relative address, `mailto:`, `tel:`, a `target` other than
  `_self` and a download are always a plain anchor. A record's address in a menu row or a table
  row is routed only when it is an in-app path (`pathOnly`).
- **`to` takes a route object** (`LinkTarget`) in every link family. Only the door's component,
  or `navigate` with `href(to)`, can draw one; with neither, no link is drawn, and the family
  draws what it draws without a destination.
- **No old call changes.** With no door the Vue families still draw the registered `RouterLink`,
  as an implicit door (`lib/routerLink.ts`), and the React families still draw a plain anchor.
  With a door, no Vue family looks `RouterLink` up. React keeps `onNavigate` on every family that
  had it, and gives it to `ToastHost`; it overrides the door for a string `to`, by the rule it
  always had. The order stays consumer-first (ADR 0025): a door's `navigate` runs after the
  consumer's handler and stands down on its `preventDefault()`, and a menu row it cancels is
  closed by the family, as one `onNavigate` cancels.
- **The class strings do not move.** The door changes which element draws a link, never its
  classes, so `parity:check` holds as before.

## Consequence

An application installs its router once and every link follows it, a route object included. The
door's component is trusted with the part's class, attributes and listeners, which it must pass on
to its one anchor; the doc comments say so, and nothing can check it. Three Vue behaviours change
where a `RouterLink` is registered: an outside address, a `target` other than `_self` and a
download are now plain anchors rather than handed to the router. The React package keeps two ways
to route until the owner retires `onNavigate`. A toast whose route object cannot be drawn draws no
link but keeps the clock of a toast with one (`docs/residuals.md`).

## If this turns out wrong

The door is two functions in Vue, one component in React and six functions in core, with three
shared types, beside the `LinkTarget` widening of `to` in the twelve families. Taking it back means keeping `to: LinkTarget`
(narrowing it would break a caller) and drawing from `onNavigate` and the registered `RouterLink`
again, which the no-door path still does today. A `createBrix` seam added later can deliver the
same door object without changing its shape.

## Amendment (2026-12-18): the calendar view's event links

`CalendarView` draws an event as a link when `eventHref` gives it an address. The address is a
data destination, a string, drawn through the anchor door as the data table's rows are: only an
in-app path (one leading `/`) is routed, by the provided door (Vue), else the registered
`RouterLink` (Vue), or by `onNavigate`, else `LinkDoorProvider` (React); anything else is a plain
anchor. A route object is not taken. Re-derived from the code rather than added to the count
above: sixteen families now draw through the door, the twelve this record names, the list-detail
frame's back control, the tree navigation, the linked card and the calendar view (`grep -rlE
"useLinkDoor|useAnchorDoor" packages/vue/src/components` names fifteen directories, the context
menu drawing its link rows through the row actions' menu).

## Amendment (2026-12-28): the door maps a destination to the component's props

`LinkDoor` is `{ component?, prop?, props?, navigate?, href? }`. `props(target)` returns the props
`component` takes the destination as, in place of `{ [prop]: target }`; `prop` is not read when it is
set. It exists for a router whose link takes a route object spread over its props (issue #270): handed
the object in one prop, such a link reads it as its path. A door without `props` hands its component
what it did before.

- **The part's key wins.** What `props` returns lies under what the part hands the link, key by key,
  as a plain spread: no class is joined and no listener is chained, and a key the part gives as
  `undefined` is still the part's. Every part gives a class, so one that `props` returns never reaches
  the link. An application that wants its own class or listener on every link hands the door a
  component that wraps its router's link.
- **`aria-current` stays the part's.** One that `props` returns is dropped before the component is
  drawn, in both packages and in a server's markup.
- **One place merges.** The mapped props travel to the wrapper `guardCurrent` draws, under a private
  key, and are merged there. Families spread the drawn link before or after their own attributes, so a
  merge in each family would have had no one order. No family changed.
- **When it is called.** Only where `planLink` answers with the door's component: never for a plain
  anchor (an outside address, `mailto:`, `tel:`, a `target` other than `_self`, a download), a door with
  no `component`, a string a React family's `onNavigate` takes, or Vue's registered `RouterLink`.
  `planLink` itself is unchanged.
