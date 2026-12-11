# 0015 — One categorical series palette, shared by every theme, gated in ΔEok

Amended by [0031](0031-optional-info-roles.md): a second set, `info-success`, is held apart by
this entry's distance and visions, enforced for a theme that binds the info roles.

## Context

A multi-series chart has to name a colour per series, and naming a value is forbidden here
(ADR 0005), so it has to name a role. Two roles carried the look a chart wanted,
`--primary` and `--brand-alt`, and beyond those two there was nothing a third series could
name — `--brand-alt` is also under 3:1 against the card in two of the six theme/mode pairs,
and nothing held it there.

Five chart roles did already exist, `--chart-1` … `--chart-5`, and they cannot serve. In
every shipped theme they are a **ramp**, not a set: kingfisher's are five greys of chroma 0
(`oklch(0.87 0 0)` down to `oklch(0.269 0 0)`), graphite's one steel ladder, noix's two
accents with their lighter rungs. A ramp is right for an ordered quantity and wrong for
categories, because neighbouring rungs are meant to look alike. They are also ungated:
nothing measures one rung against another, or any of them against the surface they are
drawn on.

Contrast ratio is the wrong instrument for the question anyway, and that is measured, not
argued. `--primary` against `--brand-alt` in noix light is **1.05** in contrast and
**0.181** in perceptual distance, more tellable apart than graphite light at 1.70 and
0.133: a teal and a violet of nearly equal luminance differ plainly in hue and not at all
in luminance. Worse, a pairwise 3:1 promise caps a palette at three colours — the
luminance chain it forces is [0, 0.10, 0.40], and a fourth would need 1.300 where white is
1.0.

## Decision

Five new roles, `--series-1` … `--series-5`, in `contract.json`'s `roles` like any other,
and a third kind of contract entry beside `pairs` and `indicators`: a `series` entry naming
the set and the two floors `pnpm theme:check` holds it to, in every registered theme and
under both dark preludes.

- Each role at **≥ 3:1 against `--card`**, which is the `indicators` shape — a graphic
  against what surrounds it.
- Every **pair** of roles at **≥ 0.09 ΔEok**, Euclidean distance in OKLab, under normal
  vision and under simulated deuteranopia, protanopia and tritanopia (Machado et al. 2009,
  severity 1.0, in `packages/tokens/src/perceptual.ts`).

**The unit is ΔEok and not a contrast ratio**, and it is the only entry in the contract
that is not read in ratios. About 0.02 is a just-noticeable difference and 0.1 is clearly
perceptible, so a figure here is read on a different scale from every figure beside it.

**One palette serves all three themes, one set per mode**, and that deliberately breaks the
pattern every other colour role follows. Every other role is a theme's own; these five are
written identically in `kingfisher.css`, `graphite.css` and `noix.css`, light and dark. The
reason is the gate: a categorical set has to hold its own minimum pairwise distance AND
clear the card it is drawn on, in each of three dichromacies, and a set that satisfies all
of that per theme is three searches with three looks for the owner to approve rather than
one. It was also measured rather than assumed that one dark set can do it: the search
produced a kingfisher-specific dark set with slightly better gaps, and it draws 2.84
against graphite's card and 2.92 against noix's, so it could not be the shared one.

**Deliberately no `@theme inline` alias.** `index.css` aliases `--chart-1` … `--chart-5` as
`--color-chart-*`, so `bg-chart-1` compiles; there is no `--color-series-*`, so
`bg-series-1` compiles to nothing (invariant 3's last paragraph). These roles are read out
of the stylesheet and handed to a canvas as a string, which is what `chartColor.ts` and
`canvasColor` do, and a utility is not the way in. `SERIES_ROLES` is exported from
`@noix-dev/brix-vue/chart` so that a consumer drawing a legend swatch beside the canvas names the
same five roles rather than retyping them.

**The rule for choosing, because a contributor adding a chart today faces two five-role
chart palettes**: a quantity that is ordered — a magnitude ramp, a heat scale, a single
series shaded by size — takes `--chart-*`, which is a ladder and themed per theme. Anything
where the colours stand for _different things_ takes `--series-*`, which is the only one of
the two that is held to being tellable apart. If a chart needs more than five categories,
there is no sixth role to default to: `StackedBarChart` refuses, naming the series and the
size of the palette, unless that series names a role of its own — wrapping round would give
two series one colour in silence.

**The colours themselves are owner-approved and are not a free substitution** (ruling 10).
They were found by grid search, and the owner approved the resulting look from a rendering
of these colours on each appearance's own card with the dichromacy renderings beside them.
A different set that also clears the gate is a look nobody has seen. If a set has to move —
a floor it misses, a value that cannot be expressed — that is reported, and the owner sees
the replacement before it ships.

- light, in all three themes: `#460011` `#4d3a05` `#096c45` `#0985b2` `#b575ff`
- dark, in all three themes: `#916748` `#82986a` `#77bcc0` `#becbfc` `#fee7f3`

Re-derived from the shipped stylesheets with this package's own maths: in light, the
smallest pair gap is 0.150 for normal vision, 0.112 deuteranopia, 0.115 protanopia, 0.113
tritanopia, and the lowest contrast against the card 3.02 — the same six figures in all
three themes, because the set and the light card are the same. In dark the gaps are
likewise shared (0.121, 0.098, 0.096, 0.114) while the cards differ: 3.61 against
kingfisher's, 3.38 against graphite's, 3.46 against noix's.

## Consequence

**The floor's provenance is a search, not a standard, and that has to be said plainly or
0.09 reads as authority it does not have.** There is no published minimum perceptual
distance for a categorical palette. 0.09 is what a coarse grid search could reach across
the three dichromacies: it found 0.102 in the light modes but only 0.095–0.097 in the dark
ones, so a 0.10 floor would be unsatisfiable in dark mode and the gate could never pass.
The search stepped lightness by 0.02 and hue by 6°, with the five hues always 72° apart, so
0.097 is a lower bound on what is reachable rather than a ceiling. If a hand-tuned palette
does better, raising the floor is additive and costs nothing.

A theme can no longer be added by writing colours alone: it must restate these five values,
in both modes, or `theme:check` fails on the missing role — and restating them with
_different_ values fails the gate or changes a look the owner approved. That is the cost of
one shared palette and it is paid by whoever adds the next theme.

The dichromacy simulation is an approximation used to find collapses, not a claim about any
individual's vision, and the module says so. A set that clears 0.09 under all three has not
been shown to work for everyone; it has been shown not to fold in the three ways this
instrument can see.

## If this turns out wrong

If the shared palette proves too constraining — a theme whose card is light enough that the
dark set misses 3:1, or an owner who wants a chart that looks like their theme — the entry
grows a per-theme form, which is additive: `series` would carry overrides the way `pairs`
carries `modes`. That is cheap. What is not cheap is the other direction. If `--series-*`
had been left out and charts had named `--chart-*`, every chart shipped in the meantime
would be drawing a near-monochrome ramp for categories, and the fix would be a look change
in every consumer's application at once. And if the gate is ever believed to mean more than
it measures — "the palette is accessible" rather than "no two of these five fold into one
under three simulated dichromacies, on the card" — the cost is a chart nobody can read with
a green build, which is the failure ADR 0006 records for contrast and this entry inherits.
