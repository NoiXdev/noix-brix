# Contributing to Brix

Thanks for looking. Brix is the design system behind NoiX applications, published because
it is useful outside them — not a community project looking for a direction. That shapes
what is easy to contribute and what is not:

- **Bug reports are welcome and useful.** A component that draws wrong in one theme, mode
  or density, a token that resolves to nothing, a type that lies about what it accepts.
- **Open an issue before a pull request that changes how something looks or behaves.** The
  visual direction and the token contract are held by the maintainers, and a pull request
  that moves them will be closed with an explanation rather than merged, however good the
  code is. An issue first costs you nothing and saves the work.
- **Fixes, tests, documentation and accessibility corrections** rarely need that
  conversation. Open the pull request.

## Setup

Node 22 or newer, and pnpm — the version is pinned in `package.json` under
`packageManager`, so `corepack enable` is enough to get the right one.

```bash
pnpm install
```

Run the playground, which renders every component in every theme, mode and density and is
the fastest way to see a change:

```bash
pnpm --filter playground dev
```

## The gates

Every one of these must pass before a change lands. They are `package.json` scripts on
purpose: a local run gives the same verdict CI does.

```bash
pnpm lint              # held to zero warnings
pnpm typecheck
pnpm test
pnpm build
pnpm format:check      # `pnpm format` writes
pnpm commits:check     # the commit messages a push would send
pnpm scrub:check       # words that must not appear in this repository
pnpm components:check  # every component has a test
pnpm numbers:check     # figures in prose, re-derived from the source they describe
pnpm facts:check       # the playground's generated facts bar, against the source
pnpm api:check         # docs/api/, the component and function API data, against the source
pnpm records:check     # the design records: token copies identical, no unkeyed attribute write
pnpm theme:check       # every theme against the contract, both modes, contrast included
pnpm proof             # packs the packages and builds a consuming app from the tarballs
```

**CI does not run all of them.** `theme:check`, `facts:check`, `proof` and `build` are not
in `.github/workflows/ci.yml`, so a green pull request has not been held to those four. Run
them yourself before asking for a review, especially `theme:check` after touching a palette
and `proof` after touching anything about packaging.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), enforced by commitlint. The
header and every body line are capped at 100 characters — `Co-Authored-By` and other
trailers count as body, which is the part people trip over. `pnpm commits:check` measures
exactly what a push would send, so run it before pushing rather than after.

## Tests

A component without a test does not land; `components:check` enforces it. Two rules that
matter more here than the count:

- **Name the production change that would make your test fail before you write it.** If you
  cannot name one, the assertion is decoration. A substring check against rendered HTML is
  the usual way this goes wrong, because it also matches the variant you did not mean.
- **Measure what is rendered.** What a CSS class is _for_ does not decide what the cascade
  draws. Any claim about contrast or visibility gets a number, measured over the pair's own
  ground, in every theme and mode.

## The component reference

A change to a component's public API or to its doc comments regenerates `docs/api/` in the
same commit (`pnpm api`; `pnpm api:check` fails on a stale file, and on a component with no
docblock directly above its declaration). The same holds for every other
runtime export of the two component packages, a function, a hook or a constant: `pnpm api` writes
them to `docs/api/reference/functions.json`, each described by the first paragraph of the docblock
at its declaration, and `pnpm api:check` also fails on one with no docblock and on an export that
neither file documents. The maintainers then run
`npm run brix:sync` in the `noix-docs` repository so the reference at docs.noix.dev follows,
and that reference goes live before a playground release, whose family pages link to it.

## Adding a theme

A theme that ships with the package needs its CSS file in `packages/tokens/src/themes/` and
one entry in `packages/tokens/src/themes/registry.json`. `pnpm theme:check` then holds it to
the contract: every role bound in both modes, under both dark selectors, and every contrast
pair the contract declares at 4.5:1 or better in both modes. When it fails, the palette is
what changes.

That gate covers the pairs `contract.json` declares and nothing else — it is not a statement
that a theme is accessible. It measures through `checkTheme`, the function the tokens package
exports as `@noix-dev/brix-tokens/theme-check` for consumers' own themes (ADR 0021). `CLAUDE.md` lists the pairings the components draw that no gate
measures, with their figures.

## Where the reasoning lives

- `CLAUDE.md` — the invariants that break silently, and why each one exists. Read it before
  changing anything structural.
- [`docs/decisions/`](docs/decisions/) — one record per decision behind the structure.
- [`docs/usage.md`](docs/usage.md) — what consumers are promised, which is the bar a change
  must not quietly lower.

## License

Contributions are accepted under the MIT licence of this repository.
