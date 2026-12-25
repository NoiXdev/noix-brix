# 0016 — Eight syntax roles on one dark code surface, shared by every theme, gated at 4.5:1

Amended on 2026-12-25: the syntax roles are measured over the selection band too ("Amendment
(2026-12-25)" below).

## Context

The code editor paints syntax, and brix has no colours for it. The source it was ported from
gives each token group a colour out of its own palette; a value may not be named here
(ADR 0005), so each group needs a role, and a role needs a number that holds it. That is
eight roles and an entry in the contract's gate, beside `series` (ADR 0015).

A syntax token is **text**, so the bar is the 4.5:1 of `pairs`, not the 3:1 a graphical
object such as a chart series clears. That bar is what makes the ground a decision. Against
white it pushes every colour dark, into the narrow end of the gamut, and the eight then
crowd each other: measured, the best a readable light set reaches is **0.077 ΔEok** between
its closest pair, against **0.085** for the same eight over a dark ground. The cost is
visible rather than abstract: `@media` sits beside the selector in nearly the same dark
blue-green, and the attribute brown beside the number brown.

## Decision

Ten new roles in `contract.json`'s `roles`: `--syntax-tag`, `--syntax-attribute`,
`--syntax-string`, `--syntax-keyword`, `--syntax-number`, `--syntax-comment`,
`--syntax-meta`, `--syntax-invalid`, plus `--code-surface` and `--code-foreground` (an eleventh,
`--code-selection`, the selection band, was added when the editor's page was measured; it is
recorded in `docs/design/README.md`). And a
fourth kind of contract entry, `syntax`, of the same shape as `series`, held by
`pnpm theme:check` in every registered theme and under both dark preludes:

- Each syntax role at **≥ 4.5:1 against `--code-surface`**, because it is text.
- Every pair of syntax roles at **≥ 0.08 ΔEok** under normal vision and simulated
  deuteranopia, protanopia and tritanopia, the same instrument as `series`.

**The ground is `--code-surface`, one dark surface in both modes**, bound in every theme to
that theme's own dark card, with `--code-foreground` bound to its dark foreground. The editor
keeps a dark panel on a light page, the convention a documentation site uses for code blocks.
That is why **one set of eight serves all three themes and both modes**, instead of two sets
of eight: the eight are written identically in `kingfisher.css`, `graphite.css` and
`noix.css`, and so are identical in the light block and the dark block of each file. The
three roles that carry the surface, the ink and the selection band differ per theme; the
eight do not. **That identity is deliberate and
is not an omission against invariant 1**: invariant 1 requires every theme to bind every role
in both modes, and these eleven are bound in both; they are simply the same colour in each,
because the panel does not change when the mode does.

**The owner chose this against a surface that follows the theme**, with both rendered side by
side. The alternative was a light set on the card in light mode and the dark set in dark
mode: sixteen colours to approve instead of eight, and a floor of 0.077 ΔEok in the light
set against 0.085 in the dark. Folding `meta` into `tag` was also considered and rejected; it
does not rescue the light set and is not needed with a dark ground.

**The declared floor is 0.08, below the measured 0.085**, for the reason `series` declares
0.09 below its own measurements: a floor that sits exactly on the measurement fails on the
next rounding.

**Deliberately no `@theme` alias.** Like `--series-*`, these roles reach a highlighter as a
`var()` in a stylesheet, so a Tailwind utility would never be used; the Tailwind-map test
lists all eleven as unmapped, each with that reason.

**The colours are owner-approved and are not a free substitution.** They were approved from
a rendering in `docs/design/slice-e.html`. A different set that also clears the gate is a look
nobody has seen. The values are written in the theme files and nowhere else; components name
roles.

## Consequence

A theme can no longer be added by writing colours alone: it must restate the eight syntax
values, bind its own dark card and foreground as the surface and ink, and write its own
selection band (`--code-selection`: its `--brand-light` at 40%, as a literal), in both blocks,
or `theme:check` fails on a missing role.

The floor's provenance is a search, not a standard, exactly as for `series`: there is no
published minimum perceptual distance for syntax colours, and 0.085 is what the search
reached on a dark ground. Raising the floor later is additive. The dichromacy simulation is
an approximation that finds collapses; clearing it does not show the palette works for
everyone.

The gate measures the roles against `--code-surface` only. A consumer who paints syntax on
the page or the card is outside what it read, and the honest fix is an entry that names that
ground, not a wider reading of this one.

## If this turns out wrong

If a light code surface is wanted, the entry grows a per-mode form, which is additive:
`syntax` would carry a second ground and a second set the way `pairs` carries `modes`. The
cost is the one the owner declined: eight more colours to approve, and a light set whose
closest pair is 0.077 ΔEok, visibly tighter than the dark one. What is not cheap is undoing
the sharing after themes diverge: three themes each carrying their own eight would be three
looks to approve and three gates to keep honest. And if the gate is believed to mean more than
it measures, "the code is readable" rather than "these eight clear 4.5:1 off the dark surface
and do not fold into one another under three simulated dichromacies", the failure is the one
ADR 0006 records for contrast.

## Amendment (2026-12-25): the syntax roles over the selection band

The owner's palette decision on the selection band (`docs/design/palette-decisions.html`,
decision 5, option A) keeps the band as it is: transient, drawn over the one span a person has
chosen, and the only cue that marks it. What was measured by nothing is now in the contract. The
eight syntax roles over the band are recorded `pairs` (1.67 to 5.10, the comment the lowest at
1.67 in kingfisher), so a palette that drags one further down fails the gate; the code ink over
the band is an enforced pair (5.87 at worst, kingfisher). The band is spelled as
`--code-selection` at a `mix` of 1 over `--code-surface`, its own alpha over the surface: the
contract's shape allows a share of 1 only for a role every theme declares translucent, which
`tests/contract.test.ts` holds.
