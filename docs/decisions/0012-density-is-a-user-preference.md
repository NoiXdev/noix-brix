# 0012 — Density is a user preference, not a theme property

## Context

"Compact mode" is often shipped as a theme variant. It is a different kind of choice: a
theme says what an application looks like, density says how much of it fits on a screen, and
a person who wants dense tables wants them in every theme.

## Decision

Two independent axes — `data-brix-table-density` for tables, `data-brix-page-density` for
record and form pages — written on the document root by `@noix-dev/brix-core`, stored under their
own keys, and styled in `packages/tokens/src/density.css`. No theme file touches either. The
value `normal` writes **no attribute at all**.

## Consequence

The axes compose with every theme and with each other, and an application that never offers the
preference gets the file for free: with no attribute set, not one rule in it matches. That
inertness is what the `normal` rule buys, and it is why both halves are pinned. On the CSS side
every table rule starts at `[data-brix-table-density='compact'|'dense']` or at bare
`[data-brix-table-density]`, which tests the attribute's presence and is sound only because
`normal` never writes it — the value `normal` is what the pattern excludes — and every page
rule starts at `[data-brix-page-density='compact'|'dense'] [data-brix-page-shape]`. On the
TypeScript side `normal` is asserted to leave no attribute behind. The page axis additionally
needs the opt-in `data-brix-page-shape` marker, so a page that has not been designed for it is
out of reach.

## If this turns out wrong

Folding density into themes would multiply the theme count by nine and re-open the question
in every new theme, so this is the cheap direction by a wide margin. The real risk is the
opposite: adding a third axis. Each one multiplies the states a component can be in, and
`density.css` is already the longest file in the system.

## Amendment (2026-12-13): four table steps, and no presence selector

The table axis has four ordered steps, roomiest first: `comfortable`, `normal`, `compact`,
`dense`. `comfortable` is a written value, as `compact` and `dense` are; `normal` still writes
no attribute. The page axis keeps its three steps.

That retires the bare `[data-brix-table-density]` the Consequence above allows. A presence
selector is sound only while every written value wants the rule, and once `comfortable` was
written the one rule that used it, the row menu's padding, would have reached the roomier step
too and taken its comfortable row to 43px, under normal's 55px. That rule now names `compact` and
`dense`, and no rule in `density.css` tests the attribute's presence any more: every table rule
starts at `[data-brix-table-density='comfortable'|'compact'|'dense']`, and
`tests/density-css.test.ts` refuses the bare form as well as the value `normal`. The inertness the
Consequence describes is unchanged: with no attribute set, not one rule matches.
