# 0019 — Attributes on an element brix does not own carry `data-brix-`

## Context

The system reads and writes a handful of `data-*` attributes on the document root and on page
containers: elements that belong to the consuming application, not to brix. A bare name like
`data-theme` or `data-density` is a claim on a global vocabulary. Any other library, any
application's own code and any browser extension can make the same claim with a different
meaning, and the collision is silent: both parties read a value neither of them wrote. While
the package is unpublished nobody else depends on those names, so changing them costs nothing
yet; once it is published it costs every consumer a coordinated change.

## Decision

Every `data-*` attribute brix reads from or writes to an element it does not own carries the
prefix `data-brix-`. Five attributes exist today:

| before              | after                     |
| ------------------- | ------------------------- |
| `data-theme`        | `data-brix-theme`         |
| `data-density`      | `data-brix-table-density` |
| `data-page-density` | `data-brix-page-density`  |
| `data-page-shape`   | `data-brix-page-shape`    |
| `data-accent`       | `data-brix-accent`        |

The table density gets `table` in its name because the bare word no longer says which of the two
density axes it is (0012): the page axis already says `page`, and two names that differ only by
that word read as one axis and its sibling instead of two peers.

Two kinds of attribute are deliberately not renamed, because the rule is about claims on
elements brix does not own:

- **`data-slot`** is a per-component marker on elements a component renders itself. It claims
  nothing global, it appears at 540 sites across 125 files under `packages/vue/src` (measured
  2026-12-04, as a historical reading), and prefixing it would be churn with no collision to
  prevent.
- **`data-theme-btn` and `data-theme-pick`** are per-record switcher markers: each design
  record under `docs/design/` marks its own buttons and swatches so its own script can find them
  (20 and 10 sites, in four records and two, measured 2026-12-04). They live inside one
  self-contained file, nothing outside it reads them, and they keep their names.

The `dark` class that `applyTheme` toggles on the host's `document.documentElement` is the same
kind of claim on an element brix does not own, and it is exempt on the same ground as
`data-slot`: it is a convention a reader arrives with from the CSS framework, and renaming it
would break every `dark:` utility in `packages/vue`.

A sixth global attribute needs no new decision: it takes the prefix and is added to
`GOVERNED_ATTRIBUTES` in `scripts/design-record-check.mjs`, which is what `pnpm records:check`
measures the records against. That set also lists the five legacy spellings, which is what
makes a half-finished rename visible; the legacy half can be dropped once the rename is closed.

## Consequence

A consumer's own attributes and brix's cannot collide, and a search for `data-brix-` finds every
place the system touches the host's DOM. The cost is paid once, now, across the tokens, the
core package, the components, the playground and the design records. One site resists the gate:
the density handlers of `docs/design/wave-2-shell.html` write through a computed key
(`root.dataset[attr]`), which no static reader can see, so those are renamed by hand and checked
by a person in a browser.

One part of the slice touches stored state. The table-density storage suffix moved from
`.density` to `.tableDensity`, so a density saved under the old key is orphaned and a reader
falls back to `normal` on first load. It is free only because the package is unpublished, and it
is stated here so nobody rediscovers it as a defect.

## If this turns out wrong

The prefix is verbose: `data-brix-table-density` is longer than anything it replaces, and it
sits in the bracketed selectors of `density.css` that key on the table axis (6 of them, measured
2026-12-04; the page rules key on the page attribute, as 0012 records). If that proves to be a
real cost, the fix is a rename of every consuming application, free only while the package is
unpublished and a breaking change afterwards. The opposite error is cheaper to correct: if some
per-component marker ever turns out to be read from outside its component, it joins the governed
set under this same rule and is renamed then.
