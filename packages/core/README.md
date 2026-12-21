# @noix-dev/brix-core

The framework-free half of Brix, a small design system for Tailwind CSS 4
applications. These things, with one dependency (below):

- **Appearance.** Applies the choices a user makes about how an interface
  looks — the named theme, the colour mode, the two density axes and, when asked, the content
  width — and the control size an application sets for its device, to
  `document.documentElement`, and remembers each one in `localStorage`, or in the
  storage `setAppearanceStorage` names (`cookieStorage` is one; a value written in a page load
  is answered from that write, so a storage that reads back late shows no stale choice).
  `appearanceBootScript` returns an inline script for the document's head that applies them before first paint.
  Its text changes when the appearance gains an axis or a step (it did with the control size and
  again with the table density's `comfortable`), so a page that allows it by hash (`'sha256-…'` in
  its content security policy) has to recompute the hash on upgrade; with the old hash the browser
  blocks the script, silently, and the appearance arrives late, from `initAppearance`, with a flash
  of the default look.
- **The label contract.** A typed set of interface strings an application fills
  with its own wording, with German, English, French, Dutch, Polish and Romanian catalogues to
  start from, so the components carry no hard-coded text. `mergeUiLabels` lays an application's
  wording over the defaults. Each family's defaults are a constant of their own
  (`TOAST_LABELS`, `DATA_TABLE_LABELS`, …), so a bundle carries the words only of the
  families it draws. The catalogues come whole (`catalogues/de.json`, `catalogues/fr.json`,
  `catalogues/nl.json`, `catalogues/pl.json`, `catalogues/ro.json`) and in one slice per family
  (`catalogues/de/toast.json`); see "Wording" below.
- **The toast store.** `toast.success` and `toast.error` queue a message, and each takes a
  per-toast `duration`. `toast.task` returns a handle that reports progress and then settles in
  place, `toast.promise` does the same for a promise, and a running task is never dropped by the
  queue's limit. Dismissing a task's toast cancels nothing: its outcome arrives as a new toast. A
  duration that is not a finite number above 0 means no clock. `getToasts` and
  `subscribeToasts` let a component package draw them, and `toastClockLength` and
  `startToastClock` give it the clock rule and a clock that keeps its remainder while the
  pointer, focus or an absent window holds it.
- **Panel arrow keys.** `panelFocusables` and `movePanelFocus` move focus through the buttons
  and inputs of a popover panel, wrapping at both ends, for the component packages that hang a
  list of controls on a panel.
- **Data table helpers.** `defaultVisibleKeys`, `isRowActivationTarget`, `isRowActivatable` (whether a row opens, for `rowActivatable` given as `true` or per row), `rowStopKey`, `rowKeyAction`, the selection arithmetic
  (`headSelection`, `withRowSelected`, `withPageSelected`), `nextSort` and `rowPanelId` hold the
  rules of a table that sorts, picks and expands rows, so both component packages draw them alike.
- **Focus return.** `holdFocusReturn`, `takeFocusReturn` and `returnFocusTo` hand a dialog the
  element to give the focus back to when the one it was opened from has left the document — a
  menu's trigger, when a row of the menu opened the dialog.
- **Relative time.** `formatRelativeTime` words a moment against the present ("5 min. ago",
  "yesterday", a date past a threshold) with the browser's own wording, counting days in the
  calendar of a time zone; `relativeTimeCadenceMs` and `relativeTimeRefreshMs` say how often and
  how soon such a text changes, and `subscribeRelativeTimeClock` is the one timer the whole document
  shares to keep every such text current.
- **Reachability.** `createReachability` is the store a screen that blocks the application is
  wired to: told the connection was lost, it probes on a backoff (3 s doubling to 30 s), `retry`
  probes at once, and it reports `online`, `offline` or `checking` and when it next asks. A probe
  that has not answered after 10 s (`probeTimeoutMs`) counts as failed, and its `AbortSignal`
  aborts. `stop()` pauses (no timer is left running, and a loss reported meanwhile is kept) and
  `start()` resumes, so a store created once and driven by an effect (start on mount, stop on
  cleanup) survives StrictMode's double effect; nothing ends it for good.
  `blockDocument` holds the whole document still under one panel (the rest inert, Escape taken,
  focus kept inside and given back), for the blocking screen's overlay in both component packages.
  Holds stack: the last one is on top, and the page is given back when the last is released;
  lifted in either order, two holds give the focus back to where it was before the first.
- **Grouped text.** `groupText` splits a value into groups of a given size with a separator
  (`groupText('DEMO2345BIKE7ABC', 4)` is `DEMO 2345 BIKE 7ABC`), for a copy field's `display`.
- **Copy by hand.** `selectsWholeText` says whether a selection takes exactly the whole text an
  element shows, so a copy field that draws a grouped `display` can copy the plain value then.
- **Breakpoints.** `BREAKPOINTS` holds the five viewport widths (`sm` 640 to `2xl` 1536, as
  Tailwind's defaults) once, and `breakpointQuery` turns a name into its `(min-width: …)` query;
  `useBreakpoint` in each component package follows it.
- **Turned portal targets.** `registerRotatedTarget(target, rotation)` says that a portal target
  is turned by a quarter turn (`PortalRotation`: `0`, `90`, `180`, `270`), for a screen mounted in
  portrait whose application is turned with `transform: rotate()`, so that a panel anchored inside
  it opens beside its anchor as the target sees it. The component packages' providers call it
  (`createPortalTarget(target, { rotation })`, `<PortalTargetProvider rotation>`).
  `turnedFrameToScreen` and `screenToTurnedFrame` are the maths, and `turnedClientPoint` maps a
  pointer's point for an element placed inside the target.

Plain TypeScript, shipped as source, with no framework peer. Its one dependency is
`@floating-ui/dom`, the positioning library both component packages' engines place their panels
with: the turned targets wrap its shared platform once for the page, and only a positioning inside a
registered turned target is changed. It has to resolve to the same copy the engines use, which a
package manager does when the ranges meet (`^1.8.0`). Providing labels
to a component tree and reading the toast queue are the job of the component
package: `provideUiLabels`, `useUiLabels` and `useToasts` come from
`@noix-dev/brix-vue`.

## Install

```bash
pnpm add @noix-dev/brix-core
```

## Use

Apply the remembered appearance before the application mounts, so the first
paint is already right rather than flipping a frame later:

```ts
import { initAppearance } from '@noix-dev/brix-core';

// Storage prefix, fallback theme, and the themes this application ships —
// a remembered name outside that list falls back instead of being written
// onto the document, where it would match no stylesheet.
initAppearance('myapp', 'graphite', ['graphite', 'noix', 'kingfisher']);
```

Then change it as the user asks:

```ts
import { applyThemeName, applyTheme, applyTableDensity } from '@noix-dev/brix-core';

applyThemeName('kingfisher', 'myapp.theme'); // the named theme
applyTheme('system', 'myapp.mode'); // light | dark | system
applyTableDensity('compact', 'myapp.tableDensity'); // comfortable | normal | compact | dense
```

A screen used by finger takes the touch size, which the application sets for its device
rather than offering it as a choice: 48px targets and 18px type for the controls the tokens
stylesheet reaches. `normal` writes no attribute, and with nothing stored `initAppearance` leaves
a size written into the page's own markup as it is. A stored `normal` still deletes it, a
hand-written one included: one `applyControlSize('normal')` on a kiosk takes its hand-written
size away on every later load of that browser until the key is cleared. The live size is the
attribute, not the stored value: `readControlSize()` returns `'touch'` while the document root
carries it, and `'normal'` otherwise, where there is no document too. A size set only on a subtree
reads as `'normal'`. Call it when a layout is decided (a panel opening), not while rendering.

The boot script reads the control size too; a page that allows it by hash recomputes the hash on
upgrade (see the appearance entry above).

```ts
import { applyControlSize } from '@noix-dev/brix-core';

applyControlSize('touch', 'myapp.controlSize'); // normal | touch
```

`subscribeAppearance(fn)` reports every change, including the OS flipping its
colour scheme while the mode is `system`, so a control on screen can follow
without watching the document.

The functions read and write the document directly, so call them in a browser.

The roles these attributes bind live in `@noix-dev/brix-tokens`; without that
stylesheet there is nothing for `data-brix-theme` to select.

## Wording

The catalogues are plain JSON, a partial label set each, handed to the component package's
provider (`createUiLabels` in `@noix-dev/brix-vue`, `UiLabelsProvider` in
`@noix-dev/brix-react`). The whole catalogue, `catalogues/de.json`, still works and brings every
family's wording; `catalogues/fr.json` is the French one, `catalogues/nl.json` the Dutch one,
`catalogues/pl.json` the Polish one, `catalogues/ro.json` the Romanian one, and `catalogues/en.json`
the English defaults. To ship only the families you draw, import the slice
named after each of them and spread them together:

```ts
import dataTable from '@noix-dev/brix-core/catalogues/de/data-table.json';
import toast from '@noix-dev/brix-core/catalogues/de/toast.json';

const labels = { ...dataTable, ...toast };
```

A word several families share is in each of their slices. Load the slice of every family on the
page, including one that another family draws for you (the families each family draws are
listed in the repository's `docs/usage.md`, under "The families a family draws"): each component
reads its own family's words, and a family without its slice draws the English default. The type of one family's labels
is exported beside its constant (`ToastLabels`, so a slice of your own can be typed
`Partial<ToastLabels>`).

`useUiLabels()` in either component package returns every label in force, and calling it in
application code brings the whole table of English defaults into the bundle.

## Repository

<https://github.com/NoiXdev/noix-brix> — MIT.
