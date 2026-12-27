# 0045 — TypeScript 6 and 7: which package admits which major, and how each is checked

Builds on [0037](0037-strict-template-check.md) (a consumer's `vue-tsc` reads the shipped `.vue`
sources under its own options).

## Context

The packages ship source, so an application's own compiler reads `packages/*/src` under the
application's options, and the `typescript` peer of the two component packages says which compilers
that promise covers. It was `^5.8.3`, so an application on TypeScript 6 could not install the
packages without overriding the peer (npm reports `ERESOLVE`).

Two majors followed 5.8, and they differ in kind:

- **TypeScript 6** is the last JavaScript compiler. It changes defaults, among them
  `noUncheckedSideEffectImports` (now on) and `types` (now empty). Measured on 2026-12-20 with
  6.0.3, every workspace's own `typecheck` passed unchanged, because `tsconfig.base.json` names
  `vite/client`, whose types declare every `*.css` import. A consumer without those types failed on
  one line in each component package: the location map's side-effect import of its library's
  stylesheet (TS2882). TypeScript 5.8 reports TS2307 on the same line for a consumer who turns the
  flag on.
- **TypeScript 7** is the native compiler. Its `typescript` package carries a launcher for a binary
  and no JavaScript compiler API: its main export is a version file, and its `lib/tsc.js` starts the
  binary. Measured with 7.1.2, its `tsc` passed every workspace that runs `tsc` and a consumer of
  the tokens, core and React packages once the stylesheet was declared. `vue-tsc` cannot run on it:
  it patches the JavaScript `tsc` (`Failed to replace: /supportedTSExtensions = .*(?=;)/`), and the
  Vue tooling's own answer for a project on 7 is to keep a TypeScript 6 beside it
  (`@typescript/typescript6`, which `vue-tsc` already recognises), not to run on 7.

## Decision

- **The stylesheet is declared, by name, in each package.** `location-map/stylesheet.d.ts` declares
  `leaflet/dist/leaflet.css` as a module with nothing in it, and the door's `index.ts` brings it
  into the consumer's program with a `/// <reference path>`. It is a script rather than a module,
  because a `declare module` inside a module is an augmentation, which TypeScript refuses for a name
  it cannot resolve, and so it cannot be imported as `attributes.d.ts` is. The reference needs the
  one exception to `@typescript-eslint/triple-slash-reference`, with its reason beside it. A
  `*.css` pattern was not used: it would loosen the consumer's own imports. `@ts-ignore` was not
  used: it would hide any other error on that line, and `@ts-expect-error` fails wherever the
  import is not an error.
- **The peers differ by package.** `@noix-dev/brix-react` admits `^5.8.3 || ^6.0.0 || ^7.0.0`.
  `@noix-dev/brix-vue` admits `^5.8.3 || ^6.0.0`, because nothing can check its `.vue` files
  under 7. A Vue application on 7 that keeps `typescript` aliased to `@typescript/typescript6` for
  `vue-tsc` should install a 6 under that name, which the range admits; the alias package's own
  version has not been measured.
- **The repository's toolchain stays on `~5.8.3`.** Its scripts (`pnpm api`, the pass-through
  fixture, `vue-component-meta`) and `vue-tsc` need the JavaScript compiler API, which 7 lacks, and
  `typescript-eslint` declares `typescript <6.1.0`. Nothing forced a move to 6.
- **Each admitted major is checked by `pnpm typescript:check`** (`scripts/typescript-check.mjs`),
  and CI runs it once per major in a matrix. It takes a TypeScript package directory, runs every
  workspace's own `typecheck` with that compiler (`vue-tsc` driven over it through `vue-tsc`'s
  `run(tscPath)`), and then a consumer's check: a throwaway project importing each package's
  barrel and every door, with `types: []`, no `vite/client` and `noUncheckedSideEffectImports` on.
  Under 7 it skips the `vue-tsc` steps by name. The consumer's project imports the workspace
  sources by path, so it does not exercise the exports map; `pnpm proof` does, from the tarballs. CI installs the major into a directory of its own
  with npm, so the lockfile and the frozen install are untouched: `pnpm add -w` would have moved the
  root's copy only, while every workspace's `tsc`, and each `vue-tsc`, resolves its own 5.8.

## Consequence

- An application on 6 installs both component packages; one on 7 installs the React package, and a
  Vue application on 7 installs the Vue package only with a 6 under the name `typescript`.
- 7 is checked by a different binary from the one every other gate runs, and only for `.ts` and
  `.tsx`. A Vue file is never checked under 7.
- The consumer's check is the one that sees what the repository's own options hide. A new side-
  effect import of a non-code file in a shipped source fails it until that file is declared the
  same way.
- CI pins the versions it installs (6.0.3, 7.1.2). A later minor of either major is admitted by the
  range and checked by nothing until the pin moves.

## If it turns out wrong

If `vue-tsc` comes to run on 7, the Vue peer widens to 7 and the matrix's 7 leg stops skipping the
Vue steps; nothing else changes. If a consumer reports that a later 6.x or 7.x fails, the pin
moves to it and the fix lands like this one.

## Amendment (2026-12-27): unused names in the shipped source

**Context.** Vite's application templates set `noUnusedLocals` and `noUnusedParameters`, and a
consumer's compiler reads the shipped source under them, as under every other option of its own.
1.9.0 shipped two unused names, the React `InputProps`'s type parameter and `workflowStepSummary`'s
first parameter, and such a consumer's `tsc --noEmit` failed on both (#254). `skipLibCheck` does not
reach them, because they are `.ts` files and not declarations. Nothing here checked either flag.

**Decision.** The consumer's check sets both flags, and its entry file re-exports each entry under
a namespace (`export * as`), so that the file's own imports are not reported as unread. Under them
the shipped source held four more names than the issue's two, all in Vue files: two template refs
nothing read (`ChatStream`, `FunnelChart`), which are removed, and two unread loop or callback
parameters (`MatrixHeatmap`, `FileUpload`). The repository's own `tsconfig.base.json` sets both as
well, which held every workspace, tests, examples and applications included, for the cost of seven
more names in suites and in the stepper's two usage examples. An unused name that is part of a public
signature, or a position before a used parameter, stays with an underscore (`InputProps<_T>`,
`_doc`, `_row`), which both flags exempt; one that is not is removed.

**Consequence.** An unused local or parameter in any workspace fails `pnpm typecheck`, and one in
a shipped file that a barrel or a door reaches fails the consumer's check under every admitted
major. A parameter kept for a signature's shape takes an underscore. A type parameter renamed that
way changes no consumer's code, since a type argument is passed by position.
