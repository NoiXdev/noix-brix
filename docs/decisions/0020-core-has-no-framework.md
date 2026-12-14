# 0020 — Core has no framework, and the delivery of labels and toasts belongs to the component package

Amends [0001](0001-three-package-split.md) (Vue as an optional peer of core) and
[0008](0008-symbol-for-label-key.md) (where the label key lives).

Amended by [0035](0035-labels-per-family.md) on 2026-12-14: the defaults are composed from one module per
family, and the providers carry the overrides only, under `Symbol.for('noix.brix.ui-label-overrides')`
(Vue) and `Symbol.for('noix.brix.ui-label-overrides.react')` (React).

## Context

`@noix-dev/brix-core` was framework-free except for two things: `provideUiLabels` and
`useUiLabels` used Vue's provide and inject, and `useToasts` handed out a Vue ref. Vue was
therefore an optional peer of core. A second component package, for React, is planned, and it
cannot sit on a core that imports Vue.

## Decision

Core has no framework peer and imports no framework anywhere in its shipped source.

- The label contract stays in core: `UiLabels`, `DEFAULT_UI_LABELS`, `formatLabel`, and the new
  `mergeUiLabels(overrides)`, which lays overrides over the defaults and drops a key whose value
  is `undefined`.
- The toast store stays in core as plain state: `toast`, `getToasts()` (the same array until the
  queue changes) and `subscribeToasts(listener)`, which returns its unsubscribe function.
- Delivery is each component package's. `@noix-dev/brix-vue` owns `provideUiLabels`,
  `useUiLabels` and `useToasts`, built on those, and exports them from its barrel. The label
  key of 0008, `Symbol.for('noix.brix.ui-labels')`, now lives there.
- The React package will use a registry symbol of its own. The two keys deliberately do not
  meet: a Vue provider does not feed a React tree.

## Consequence

A test in core fails on any import of `vue` or `react` in shipped source and on any declared
peer, so the property is held rather than hoped for. The breaking change for Vue consumers is
the import path of three functions: `provideUiLabels`, `useUiLabels` and `useToasts` come from
`@noix-dev/brix-vue` instead of `@noix-dev/brix-core`. Signatures are unchanged.

## If this turns out wrong

If both component packages end up needing the same delivery code, a shared package could take
it, but only for the part that is not framework API. Moving the functions back into core would
reintroduce the peer and is a second breaking change. Until then the cost is two small modules
per component package.
