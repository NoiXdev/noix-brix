# 0005 — Components name roles, never ramp rungs

## Context

A theme carries both: a brand ramp (`--brand`, `--brand-light`, `--brand-dark`, …), which is
one palette's ladder, and role tokens (`--primary`, `--primary-foreground`,
`--primary-on-wash`), which are promises about what may be drawn on what.

## Decision

Anything in a component that carries text, or is carried on, names a role. A ramp rung is
allowed only where nothing has to be read on it — a tint, a border, a bar. Checked from the
side that can be checked: `packages/vue/src/portability.test.ts` rejects any role a component
names that the contract does not define, and `pnpm theme:check` gates the role pairs.

## Consequence

A component written against roles behaves under all three themes and both modes without
being re-reviewed per theme, and an accent set rebinding `--primary` carries it along for
free. The rule arrived the hard way: bound to the raw rung, the badge's `teal` tone measured
2.93:1 under one of the three shipped themes, and the brand button drew white ink on a
mid-brand fill, which no theme promises is readable.

A role is a name every theme binds, which is what makes themes interchangeable. It is **not**
a promise that anything is readable on it: that promise is `contract.json`'s `pairs`, which
holds two entries, both of them `--primary`. The distinction matters because the rule above
is about naming, and naming is only half of what the rule is for.

The rule is stated as an absolute, and one place does not keep it: the badge's `orange` tone
draws `--brand-alt-dark` / `--brand-alt-light` on a wash of `--brand-alt`, rung ink on a
rung's wash, because the alternate ramp has rungs and no role pair to bind. It is the only
such place in `packages/vue/src`: the one other rung use in the package is the large input's
shadow in `components/input/Input.vue`, a 4% tint of `--brand` with nothing read on it, and
the badge's five status tones name Tailwind's fixed palette, which is neither a role nor a
theme's rung and is ungated for that reason. Measured over `--background`, it is 3.40:1 in kingfisher's light mode — below
AA — beside 6.99 (graphite) and 7.84 (noix), and above 7 in all three in dark. It is not in
`contract.json`'s `pairs`, both because adding it turns the gate red on that 3.40 and
because a pair carries no mode, so the light ink would also be measured against the dark
wash. The numbers and the ways out are in a comment above `toneClasses` in
`packages/vue/src/components/badge/index.ts`; what nothing can do is catch it, since the
eight brand rungs are contract roles themselves and `portability.test.ts` passes them by
construction.

That is the only RUNG pairing. It is not the only unmeasured one, and saying so would be the
more comfortable half of this record: the rule's purpose — never draw text on a surface no
theme promised was readable under it — is broken in five places, four of them role on role,
which keeps the letter of the rule above and misses its point. Measured in all three themes
and both modes: the badge's `orange` tone at 3.40 in kingfisher light, the badge's `neutral`
tone — its DEFAULT — at 4.34, the button's `destructive` variant at roughly 3.98, the demo's
table head on an accent tint at 4.05–4.20, and kingfisher's dark `--brand-ink` at 3.54. The
full table, with every file and figure and the reason `destructive` cannot be gated at all,
is `CLAUDE.md`'s invariant 3; the five are held together as one palette decision for the
human partner rather than repaired piecemeal. Reading this ADR as "one documented exception"
teaches the next reader that the system has one such hole when it has five.

## If this turns out wrong

If a component genuinely needs a pairing the contract does not describe, the fix is a new
role plus its contrast pair (see 0003 and 0006), not a rung — which means touching every
theme. That is the deliberate friction. Reverting to rungs would be cheap to type and would
re-open exactly the failure above, in whichever theme is added next rather than in the one
being looked at.
