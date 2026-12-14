# 0035 — Each family reads its own labels, and a provider carries only the overrides

Amends [0008](0008-symbol-for-label-key.md) (the label key's name) and
[0020](0020-core-has-no-framework.md) (what the label contract in core is made of, and what the
providers deliver).

## Context

Every component read its words from one table. `DEFAULT_UI_LABELS` held all 656 keys of
`UiLabels` in one object, both providers merged an application's wording over that whole table,
and a component read its keys from the merged result. Any contact with the labels — a provider,
`useUiLabels()`, or one component that draws a word of its own — therefore put the whole English
table into the application's entry chunk, and a translation catalogue such as `de.json` added
the same amount again. Issue 84 reports about 31 kB gzipped for a consumer's application that
draws four families.

The cost was measured on 2026-12-14 in two applications built from the tarballs, one Vue and one
React, each with a label provider and the toast host, gzipped entry chunk:

| the application                                   | Vue      | React    |
| ------------------------------------------------- | -------- | -------- |
| the toast reads the whole table (`useUiLabels()`) | 50.85 kB | 92.79 kB |
| the toast reads its family's labels               | 42.78 kB | 84.95 kB |
| the same, with the German toast slice provided    | 42.88 kB | 85.04 kB |
| the same, with the whole `de.json` provided       | 54.18 kB | 96.89 kB |

These figures are the implementers' reports of that day, not a gate: nothing re-measures them.

## Decision

- **Core holds one label module per family**, `packages/core/src/labels/<family>.ts`, named after
  the component directory: 72 of them. Each exports a frozen constant with the English defaults
  of exactly the keys that family reads, `<FAMILY>_LABELS`, and its type, `<Family>Labels`
  (`TOAST_LABELS` and `ToastLabels`). Three types are named `<Family>UiLabels` instead
  (`AddressFieldUiLabels`, `ImageCropDialogUiLabels`, `ImageUploadUiLabels`), because the
  component packages already use `<Family>Labels` as the type of those families' `labels` prop.
  A word several families read is defined once, in `labels/common.ts`, and one shared group,
  `labels/date-format.ts`, is spread into the date families' constants; neither has a slice of
  its own. `labels/merge.ts` holds `mergeFamilyLabels` and `cleanUiLabels`, and `labels/format.ts`
  holds `formatLabel`.
- **The whole table is composed from the families.** `DEFAULT_UI_LABELS` in `labels.ts` is only
  spreads of the family constants, and `UiLabels`, `DEFAULT_UI_LABELS`, `mergeUiLabels` and
  `formatLabel` keep their names, signatures and results. No module of core's shipped source
  but `labels.ts` and the barrel reaches the whole table at runtime.
- **A provider carries the overrides alone.** `createUiLabels` and `provideUiLabels` (Vue) and
  `UiLabelsProvider` (React) keep their signatures and semantics, but what they put into the
  context is the overrides with every `undefined` key dropped, never a merged table. Because the
  content changed shape, the keys changed: Vue `Symbol.for('noix.brix.ui-label-overrides')`,
  React `Symbol.for('noix.brix.ui-label-overrides.react')`, each in the private module
  `lib/labelOverrides.ts`, still on the global registry for 0008's reason.
- **A component reads through a private reader.** `useFamilyLabels(<FAMILY>_LABELS)`
  (`lib/familyLabels.ts` in each package, not exported) lays the overrides over that family's
  defaults and returns exactly the family's keys: a `ComputedRef` in Vue, a memoised object in
  React.
- **`useUiLabels()` stays public** and still returns the complete labels. It merges the
  overrides over the whole table once per overrides object (a `WeakMap` keyed on its identity),
  and its doc comment says that its caller brings the whole table of defaults into its bundle.
- **A catalogue has a slice per family.** `packages/core/src/catalogues/<lang>/<family>.json`, for
  `de` and `en`, holds exactly the keys of that family's constant with the whole catalogue's
  values. `pnpm labels` writes them from `de.json`, `en.json` and the family constants;
  `pnpm labels:check`, in CI, fails on a slice that is missing, stale or has no family. A shared
  word is in every slice whose family reads it. The whole catalogues stay, complete, and are the
  files a person edits; a slice is never edited. The existing pattern `./catalogues/*.json`
  reaches a slice (`@noix-dev/brix-core/catalogues/de/toast.json`).
- **It is held by suites and by the proof.** `labels/reach.test.ts` in core holds the reach of
  the whole table; `labels/families.test.ts` holds that the families compose the whole table
  with exactly the English catalogue's keys and wording; `labels/slices.test.ts` holds every
  slice against its constant and the whole catalogue; `labelReach.test.ts` in each component
  package fails on a module other than `labels.ts` (`labels.tsx`) that names `useUiLabels`,
  `mergeUiLabels` or `DEFAULT_UI_LABELS` in code, the barrel's re-export of `useUiLabels`
  excepted. `pnpm proof` builds the two applications of the table above with the German toast
  slice and asserts the toast's English and German witnesses present and other families' absent.

Two alternatives were rejected. **Defaults beside each component** would have written the
English wording twice, once in each component package, and two copies of one wording drift; it
would also have taken the label contract out of core, against 0020. **Loading a family's table
on demand** with `import()` would make labels asynchronous: text would appear late, and a server
render would have none.

## Consequence

- **A consumer who changes nothing gains**: a bundle carries the English defaults only of the
  families it draws. Every override, provider and nesting rule works as before; a nested provider
  still replaces an outer one's overrides for its subtree.
- **A consumer who loads slices gains again**: the slice named after each family the application
  draws, spread into the provider, costs about 0.1 kB in the table above, where the whole
  `de.json` costs about 11.4 kB in Vue and 11.9 kB in React. The whole catalogue still works.
- **A consumer who loads slices also loads the slices of the families drawn inside the ones it
  uses.** A component reads its own family's words only, so the confirm dialog a pagination opens
  draws its English default unless the confirm dialog's slice is loaded too. Which families each
  family draws is listed in `docs/usage.md`, under "The families a family draws".
- **`DEFAULT_UI_LABELS` lists its keys in the order of the family spreads**, the toast's first,
  where it used to list them in the order the table was written in. The contents are equal; the
  order shows only to code that iterates its keys (`useUiLabels()` and `mergeUiLabels({})` share
  it), for example to build a template for a translation.
- **`useUiLabels()` in application code costs the whole table**, about 8 kB gzipped in the table
  above, wherever it is called. It is the door for an application that wants every word; a
  component never uses it.
- **Two differently old copies of a component package in one tree do not see each other's
  overrides.** A copy from before this change provides and reads a merged table under the old key
  (`Symbol.for('noix.brix.ui-labels')`, `…ui-labels.react` in React); a copy from after it reads
  the overrides under the new one. Each copy's components fall back to the English defaults for
  the other's provider. Within one copy nothing changes, and 0008's guarantee — two installed
  copies of the same version share one key — holds as before.
- **The three `<Family>UiLabels` types are a naming exception** a reader has to know about: the
  constant is still `<FAMILY>_LABELS` and the slice still takes the directory name.
- **A new family that reads a label owes four things**: its module in core's `labels/`, exported
  from the barrel; its components reading through `useFamilyLabels` with that constant, never
  through `useUiLabels()`; any word it shares with another family taken from `labels/common.ts`
  rather than written again; and a run of `pnpm labels`, whose slices are committed with it.
- Four keys, `blockingRetry`, `blockingRetryIn`, `blockingReconnecting` and `blockingConnected`,
  are read by no shipped module: the blocking screen's caller passes them in. They sit in
  `BLOCKING_SCREEN_LABELS`, the family they are named for, and so in its slices.
- Adding a core module can move the event order `pnpm api` writes into the generated data; the
  regenerated file is committed when it does.

## If this turns out wrong

If the per-family split stops paying — a bundler that cannot drop the unused family constants
from core's barrel, say — the components can read the whole table again through the same private
reader without a change to any public name, and the slices stay valid data. If losing the
overrides between two differently old copies turns out to matter in a real install, the reader
can also look under the old key and merge what it finds; that is a fallback with a cost of its
own (two shapes behind one contract), which is why it was not built. Moving the defaults out of
core into each component package is the alternative this record rejected, and choosing it later
reverses 0020's decision to keep the contract in core.
