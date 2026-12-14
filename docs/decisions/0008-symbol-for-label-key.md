> Amended by [0020](0020-core-has-no-framework.md): the key now lives in `@noix-dev/brix-vue`.

> Amended by [0035](0035-labels-per-family.md) on 2026-12-14: the context carries the overrides only, under
> `Symbol.for('noix.brix.ui-label-overrides')` (Vue) and `Symbol.for('noix.brix.ui-label-overrides.react')` (React).

# 0008 — The label injection key comes from the global symbol registry

## Context

Components render fixed strings ("Loading data…", "More actions", the appearance picker's
group titles). An application must be able to replace them, so the components inject a label
object that the application provides. Provider and consumer live in different packages.

## Decision

The injection key is `Symbol.for('noix.brix.ui-labels')` — a registry symbol — and it is
module-private: callers go through `provideUiLabels` and `useUiLabels`.

## Consequence

The contract survives a dependency tree that resolves two copies of `@noix-dev/brix-core` (two
versions hoisted differently, a `link:` in one place and a registry install in another). A
module-level `Symbol()` would give each copy its own key, `inject` would quietly return the
English defaults, and the application's own wording would disappear with no error anywhere.
The price is a global name, which is why it is namespaced.

## If this turns out wrong

The failure mode of a registry symbol is a collision with another package choosing the same
string — visible immediately and fixed by renaming the string. The failure mode of the
alternative is silent and only appears in a consumer's install, never here. Changing the
string is a breaking change for anyone who provided labels against the old key, so it is a
one-line change with a major-version cost.
