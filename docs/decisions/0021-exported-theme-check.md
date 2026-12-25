# 0021 — The contract and the theme check are exported, as a function and not a binary

Amended on 2026-12-25: the repository walks its accent sets, and `checkTheme` still does not
("Amendment (2026-12-25)" below).

Amends [0003](0003-token-contract-shape.md) (the limit on what a consumer can verify).

## Context

0003 recorded that a consumer who writes a theme of their own gets no completeness check and no
contrast check: `contract.json` and `themes/registry.json` were not `exports` subpaths, and the
assertions behind `pnpm theme:check` lived in `packages/tokens/tests/`, wired to the three
shipped themes and not published. The failure is silent. A role left unbound draws nothing, a
role bound only in light serves light values in dark, and the build stays green (GitHub issue 1).

## Decision

The tokens package exports `./contract.json`, `./themes/registry.json` and `./theme-check`.
The last is `checkTheme(css, { theme })`, which returns a report (missing roles per mode,
missing selectors, every reading with its figure and floor, values the maths cannot read, and
`ok`), and `formatThemeReport(report)`, which renders it as text.

- **A function, not a binary.** The package ships source and no build (invariant 9), and Node
  does not run TypeScript from `node_modules`. A command would need either a build step or a
  second copy of the colour maths in JavaScript, and a second copy of the maths is the kind of
  drift this gate exists to prevent. A consumer already has a bundler or a test runner that
  reads `.ts`, so the check is a function they call from a test of about ten lines.
- **One logic.** This repository's suites measure the three shipped themes through
  `checkTheme`, so `pnpm theme:check` gates the published path and not a private one. The CSS
  reader moved from `tests/css.ts` to `src/css.ts` for the same reason.
- **Recorded ranges are not applied to a foreign theme.** An entry the contract marks
  `enforced: false` carries a `recorded` range: where the three shipped palettes read. That is
  a tripwire for these palettes. For someone else's it would fail a legitimate palette for
  being different. `checkTheme` therefore reports the figure of such an entry and never fails
  on it; this repository's suite asserts the ranges on top of the report.
- **It never throws on a stylesheet.** A value the maths refuses (a function it was never
  taught, a translucent colour with no ground, a typo, a dangling `var()`) is an `unreadable`
  entry carrying the maths' own message. The report fails `ok` for an unreadable value in an
  enforced entry.
- **What it resolves and what it matches.** Every role of the contract is resolved, whether or
  not an entry reads it; a role that is declared but does not resolve (a dangling or circular
  `var()`) is an enforced `unreadable` entry of kind `role`. A `var(--x, fallback)` is reported
  the same way: the reader refuses a fallback on purpose, because which arm wins depends on
  whether `--x` is set where the rule matches, and the text does not say. Measurements that need
  a missing or unresolvable role are folded into that role's entry (`blocks`) rather than
  repeated. Selectors are matched by spelling-insensitive comparison: either quote or none
  around the attribute value, and the class in front of or behind the attribute. `@layer` is
  treated as unconditional; `@media`, `@supports` and `@container` stay conditional, so a role
  declared only inside one is missing.
- **Not covered, and said so in the docs:** accent sets, the recorded ranges, and any pairing
  the contract does not list.

## Consequence

The contract and `checkTheme` are public API now: renaming a report field, or a contract key
`checkTheme` reads, is a breaking change for consumers' tests. `contract.json` is also public,
so its shape (`roles`, `pairs`, `indicators`, `series`, `syntax`) is a promise. A new entry
kind in the contract has to be read by `checkTheme` in the same change, or a consumer's check
passes on a gate it does not run. The `pnpm proof` application that installs the tokens alone
opens all three subpaths from the tarball and runs the check on the packed graphite stylesheet.

`src/css.ts`, the reader the check uses, ships in the tarball (`files` names `src`) but is not
an export: it is private, reachable only through `./theme-check`, and may change shape freely.

## If this turns out wrong

If consumers want a command, a binary can be added later on top of the function, with a build
step for it; nothing here prevents that. If the report shape proves too thin, adding fields is
additive; changing existing ones is not. If applying the recorded ranges turns out to be what
consumers want for a theme derived from a shipped one, that can be an option on `checkTheme`,
off by default. The cost of a wrong decision here is mostly documentation and a version bump:
the function is a thin layer over the maths the package already shipped.

## Amendment (2026-12-25): the accent sets are walked by the repository, not by `checkTheme`

The owner's palette decision on the accent sets (`docs/design/palette-decisions.html`, decision 3,
option B) asked for the sets to be measured, and ruled where: in the repository's own
`theme:check` suite, not in the public function. `tests/accent-sets.test.ts` lays each set a
registered theme declares over that theme's rule in each mode, after resolving the theme's own
references there (invariant 2), and hands the result to `checkTheme` as a flat sheet under the
theme's three selectors. So every entry a theme is held to holds each set, enforced at its floor,
and every unenforced one at its recorded range, or at a range the suite records for that set with
its reason, because the contract's ranges describe the theme-level palettes and a set is a
different palette by design.

`checkTheme` keeps the behaviour this record gives it: it does not walk accent sets, and its
documentation says so. A consumer whose theme ships sets can take the same steps, which
`docs/usage.md` gives. Making the function walk them is still a public-API decision of its own: it
would change what a passing report means for every theme that has sets. If it is taken later, the
suite's overlay is the method, and its per-set ranges are what the report would have to carry.

The first walk found what no gate had: amber light failed five enforced entries (the bar at 2.91
against the column, a glyph on its own wash at 4.13 to 4.31, a notice line at 4.04). Amber light's
`--accent-base` is `#d4621f` and its `--primary` and `--ring` `#a34c17` since; amber dark's today
ring on a selected day read 1.00 against the fill, recorded for the set until the owner gave that
ring the fill's ink the same day (ADR 0006's amendment), and it reads 6.29 now.
