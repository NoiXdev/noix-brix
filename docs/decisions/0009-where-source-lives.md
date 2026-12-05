# 0009 — `@source` lives in the package that owns the components

## Context

Tailwind 4 scans the tree of the application it runs in and stops there; it does not look
inside `node_modules`. A class that only a component of this system uses therefore never
compiles for a consumer unless the package says where its own sources are.

## Decision

`packages/vue/src/styles.css` declares `@source './components';` — in the package that owns
the components, written relative to itself — and excludes the suites with
`@source not './components/**/*.test.ts'`. The tokens package deliberately declares nothing,
and says so in a comment where someone would otherwise add it. A consumer imports the
stylesheet beside the tokens and a theme.

## Consequence

One path is correct in both layouts: in this workspace the components sit beside the
stylesheet, and under `node_modules/@noix-dev/brix-vue` they still do. A declaration in the tokens
package would have to name the distance between two packages — `../../ui/src` here,
`../../brix/src` under an install — so one of them would be wrong, and a wrong `@source`
path fails exactly as quietly as a missing one: the markup ships, the rule does not, and
nothing reports it. The declaration also makes `src/components/` a build input for every
consumer: anything dropped there is scanned, including file types that are not components.

## If this turns out wrong

If the components ever move out of that directory the declaration moves with them, and
`portability.test.ts` fails until it does. If Tailwind later gains a way for a package to
declare its sources in its manifest, switching is a two-line change. The thing not to do is
"centralise" the declaration into the tokens package, which looks tidier and breaks silently
in exactly one of the two layouts.
