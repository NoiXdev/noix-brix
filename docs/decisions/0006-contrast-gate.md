# 0006 — A contrast gate with declared pairs, in CI

Amended on 2026-12-25: the owner's palette decisions, and the entries they moved out of the
register ("Amendment (2026-12-25)" below).

## Context

A free palette choice can be wrong in a way that still looks deliberate. The case that
matters here is text on a surface derived from its own hue: a colour that clears WCAG AA on
the page background does not necessarily clear it on a 10% wash of itself, and nobody
notices until a chip label has to be read.

## Decision

`contract.json` carries a `pairs` list — today `--primary-on-wash` on a 10% wash of
`--primary` over `--background`, and `--primary-foreground` on `--primary` — each with its
own minimum. `pnpm theme:check` measures every registered theme, in light and in both dark
preludes, and fails below the minimum. The colour maths (hex and `oklch` parsing, relative
luminance, the wash composite) is tested against values that can be checked by hand, and the
gate asserts it measured something rather than nothing.

## Consequence

A theme cannot be added or re-coloured below AA on the gated pairs, and the failure names
the theme, the mode and the pair. The gate only covers what the contract declares: a new
pairing has to be added to `pairs` to be protected, so the list is the thing to extend when
a component invents a new text-on-tint surface.

**That instruction cannot be followed today for most pairings, and this is the honest
limit of this decision.** A `pairs` entry carries no mode, so the gate can only describe a
pairing whose ink is the same token in light and in dark. Every text-on-tint surface the
components actually draw uses a different ink per mode —
`text-brand-alt-dark dark:text-brand-alt-light`, `bg-destructive/10 dark:bg-destructive/20`
— which is not an edge case but the normal shape of a themed component here. So the list is
extensible in principle and, for the normal shape, not in practice; growing the schema a
mode dimension is a later wave's work, and until it lands a component that invents such a
surface can only be measured by hand and written down. Five pairings are in that state now,
with their figures, in `CLAUDE.md`'s invariant 3.

One of those five cannot be gated even with a mode dimension. kingfisher's light
`--destructive` is `oklch(0.577 0.245 27.325)`, 0.12 of a channel outside sRGB, and the
colour maths refuses what it cannot measure rather than clamping it — a refusal
`contrast.test.ts` pins by that exact value, and the right behaviour, because a clamped
measurement reports headroom the screen cannot show. A `pairs` entry naming it would turn
the gate into an error rather than a measurement. The way out is a red inside the gamut, or
a gate that can record "unmeasurable" as a third outcome; neither is wave-1 work.

A mode dimension would not be enough on its own, which wave 2 found the hard way. A pair's
`over` has to be an opaque colour the maths can parse, because a translucent surface has no
contrast of its own and the gate refuses it rather than guessing what is behind it. One of
the surfaces the components draw on — kingfisher's dark `--accent-tint` — is a
`color-mix(…, transparent)` on purpose, so that the tint reads over a card and over the page
alike, while the same token in light is a flat hex that is not a wash of anything. A token
whose _kind_ changes by mode cannot be one entry whatever dimensions the schema grows; it
needs a surface the gate can be told to composite, or a third outcome for "unmeasurable".
`CLAUDE.md`'s invariant 3 carries the figures.

## If this turns out wrong

If the gate is ever too strict it is one number in a JSON file; if it is too loose, the cost
is a pairing nobody measured, which is how 2.93:1 shipped before the gate existed. The real
risk is treating a passing gate as "the themes are accessible" — it checks the declared
pairs and nothing else, and it says nothing about contrast a component builds at runtime
from an opacity modifier.

## Amendment (2026-12-25): the owner's palette decisions

The register (`enforced: false` with a `why` and a `recorded` range) held a number of pairings
that the palette, not a component, kept under their floor, and named them one palette decision
for the owner. `docs/design/palette-decisions.html` laid the seven of them out with every figure
re-derived through the gate's own maths, and the owner approved its recommendations on
2026-12-25. Each is carried out as a token change, and every register entry that then clears its
floor in all six theme and mode pairs is promoted to enforced, because the register test fails an
entry that has left its range upwards.

1. **The ring bundle.** noix light's `--ring` is `#008a9e`, a cyan between `--brand` and
   `--brand-dark`: 4.09 on white where the accent read 3.28, and 1.42 apart from `--primary`
   where it was 1.77. Nine entries are enforced: the ring against `--sidebar-accent` and
   `--accent` (3.61 at worst), on the four tone washes over a card (3.50 to 3.58) and on the 10%
   `--primary` drop wash over the column, the page and a card (3.38, 3.55, 3.55), all noix light.
   The other five pairs keep their figures. The runtime accent's search holds a derived ring on
   every enforced entry that draws it, so it now holds it on the filled row and on `--accent` too
   (ADR 0033's amendment of the same date).
