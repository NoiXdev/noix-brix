# 0010 — Relative internal imports, and no path alias anywhere

## Context

`@/components/ui/button` is the shape most Vue and React applications use internally, and it
is the shape the components in this system were first written in. An alias is a promise the
defining application's bundler keeps — and nobody else's.

## Decision

Internal imports are relative (`../../lib/cn`). There is no `@/*` alias in any `tsconfig`,
and no `resolve.alias` in any Vite or Vitest config — including the test configs, where an
alias would be most tempting and most harmful.

## Consequence

A published package resolves wherever it is installed. The suites run against the same paths
a consumer gets, so an absolute import cannot pass the tests and break the install;
`packages/vue/src/portability.test.ts` additionally rejects any `from '@/'` in the package. The
cost is some `../../` in deeply nested files, which is a readability tax paid in exchange for
the package working at all.

## If this turns out wrong

Nothing here would resist adding an alias for the _applications_ in the repository, and the
playground could take one tomorrow without touching the packages. Reversing it inside a
published package is the expensive direction: the failure does not show up in this
repository's tests at all, only in a consumer's build, which is why the rule is enforced by a
test rather than by review.
