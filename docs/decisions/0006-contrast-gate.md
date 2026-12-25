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
2. **The four kingfisher pairings.** kingfisher's `--brand-alt-dark` is `#a84f18` in both
   modes, its light `--muted-foreground` `oklch(0.52 0 0)` and its dark `--brand-ink` `#a3b3b3`.
   Three of the "five pairings nothing measures" now clear AA (the badge's `orange` hue 4.99, its
   `neutral` hue 5.05, the demo's table head on a tint 4.72 at worst), and the dark field ink reads
   9.10 on the page. They are still no `pairs` entries. The `orange` hue and the dark field ink
   are rung ink, and the table head sits on a demo's `color-mix()` ground. The `neutral` hue is
   the exception: it is `--muted-foreground` on `--muted`, two roles, and now reads 5.05 at worst
   (kingfisher light), so it could be an enforced pair. Promoting it is left to the owner, because
   it would make a promise of the default badge's ink that the neutral tone carries today. The idle-timer chip's resting ink over a sidebar is enforced (5.19 at
   worst). The theme's carried-over look moves with them, which the owner accepted, and the
   dormant `--accent-head-ink` is retired rather than promoted to a role.
3. **The accent sets.** The repository's `theme:check` walks each accent set laid over its
   theme, and `checkTheme` does not (ADR 0021's amendment of the same date). kingfisher's amber
   light set binds `--accent-base` `#d4621f` (3.61 against the column, it read 2.91) and
   `--primary` and `--ring` `#a34c17` (5.05 on its own wash, it read 4.31). A set's unenforced
   readings that the theme-level ranges do not describe are recorded per set in the suite.
   Amber dark's today ring on a selected day read 1.00, the orange ring on an orange fill; the
   owner's decision of the same date gives a today ring on a selected day the fill's ink,
   `--primary-foreground`, in every theme, and the two selected-day entries are enforced (5.79 at
   worst, noix light; 6.29 under amber dark).
4. **The danger wash ink.** `--destructive-on-wash` is its own deeper (or, in dark, lighter)
   value where it fell short on a ground a step off the page: `#c00012` in kingfisher light,
   `#f58b7f` in graphite dark and `#ad2619` in noix light. The danger badge on a chosen row's
   opaque `--muted` is enforced (4.60 at worst, kingfisher dark; it read 4.26).
5. **The selection band.** The band stays. The eight syntax inks over it are recorded pairs and
   the code ink over it an enforced one (ADR 0016's amendment of the same date). A pair's `mix`
   may be 1 for a role every theme declares translucent, which is how the band is spelled: its
   own alpha over the code surface. `pairs` holds 119 entries.
6. **The resting edges.** Accepted as they are, with no new role. The `--input` entries read
   light too now, where the date picker's open-end label and toggle and the PIN field's readout
   draw `border-input` (1.26 1.28 1.26, as `--border`).
7. **The appearance swatch's ring.** Accepted and recorded: the swatch is seen by its fill.
