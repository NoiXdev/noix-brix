> Amended by [0020](0020-core-has-no-framework.md): core no longer has Vue as an optional peer.

# 0001 — Three packages, not one

## Context

The system is three different kinds of artefact: CSS custom properties, framework-free
TypeScript, and Vue single-file components. One package would make every consumer take all
three, and the two things most likely to be wanted alone are the tokens (a Laravel/Blade
screen, a marketing page, a chart library's palette) and the appearance logic (a page that
has to apply a theme before first paint, with no Vue on it at all).

## Decision

`@noix-dev/brix-tokens` (CSS only), `@noix-dev/brix-core` (TypeScript, Vue an _optional_ peer) and
`@noix-dev/brix-vue` (components, depends on core). Published in that order, because each installs
with the one before it resolved from the registry.

## Consequence

A consumer picks what it needs, and the layering is enforced rather than hoped for: the
tokens package has no JavaScript to import, and `@noix-dev/brix-core/appearance` is checked to
be free of Vue. The cost is three version numbers, three release steps, and one real
workspace-only coupling: `packages/vue/src/portability.test.ts` reads
`../tokens/src/contract.json` by path to check that components name only roles the contract
defines.

## If this turns out wrong

Merging packages later is a breaking change for every consumer (new names, new imports) and
a rewrite of the release workflow — but nothing in the code resists it, because the
boundaries are also the dependency edges. Splitting further later is cheap. The expensive
mistake would have been the other direction: a single package that a CSS-only consumer has
to install Vue for.
