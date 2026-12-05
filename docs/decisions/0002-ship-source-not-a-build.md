# 0002 — Ship source, not a build

## Context

A component library usually ships compiled output: `dist/index.js`, a bundled stylesheet,
type declarations. For this system that would mean compiling Vue SFCs and resolving Tailwind
classes at publish time — and a resolved utility is a utility that can no longer follow a
theme, a mode or an accent set chosen at runtime.

## Decision

No build step in any package. Each package's `files` names `src` and nothing else (the two
whose suites live inside `src` exclude them there), the `exports` map
points straight at source — `.css`, `.ts`, and the label catalogues as `./catalogues/*.json`
— and the consuming application's own bundler compiles the components while its own Tailwind
compiles the classes.

## Consequence

The published tarball is readable: a consumer can open the component they are fighting with
and read the comment that explains it. There is nothing to keep in sync, no sourcemaps and
no declaration-emit step. In exchange, the `exports` map _is_ the public API, the consumer
must be able to compile Vue 3 and Tailwind 4 (both are peer dependencies anyway), and any
syntax their toolchain cannot read is a breaking change. The suites stay out of the tarball
but remain in `src` here.

## If this turns out wrong

Adding a build is additive and can be done per package: keep the `src` exports, add built
entry points beside them, move the subpaths over one release at a time. What cannot be
undone cheaply is the opposite move — consumers who have come to rely on reading and
patching source would lose that, and every runtime-themable utility would have to be
re-examined.

## Verifying it

`pnpm proof` (`scripts/tarball-proof.sh`) is the standing check on this decision. It packs
the three packages, installs the tarballs into a throwaway Vite + Vue + Tailwind application
outside the workspace and builds it, opening every door in the `exports` maps and asserting
that Tailwind compiled the package's classes. It runs at the end of every slice rather than
in `pnpm test`, because it installs and builds a whole application. One thing it surfaced:
a consumer must have `typescript` installed, because the Vue compiler resolves the
components' imported prop types through it.
