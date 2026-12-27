# 0031 — Optional roles with a fallback: the info tone

Amends [0003](0003-token-contract-shape.md) (the contract gains a second list of names beside
`roles`) and [0015](0015-series-roles-for-categorical-charts.md) (a second set is held apart by
the series entry's distance).

## Context

The semantic info tone had no role of its own. Every part that draws it (the badge's
`tone="info"`, the callout, the status dot's active state, the timeline marker, the calendar's info
bars and dots, the running timer chip, the stat tile's info value, the mention atom) named the
primary family: `--primary`, `--primary-foreground` and `--primary-on-wash`. So a theme could not
give info a hue without moving every primary action with it, and an info badge beside a primary
button was the same colour by construction.

A role in `roles` is one every theme must bind. Adding three would have failed every theme written
outside this repository, at its next `theme:check`, until its owner bound them: a breaking change
for a tone that most themes are content to draw in their primary. **The owner chose a fallback
over a breaking change (2026-12-11).**

## Decision

- **Three optional roles**, `--info`, `--info-foreground` and `--info-on-wash`, listed in
  `contract.json` under a new key, `optionalRoles`, each with the role it falls back to:
  `--primary`, `--primary-foreground` and `--primary-on-wash`. `roles` stays at 71.
- **The fallback is written at every use.** The Tailwind aliases are
  `--color-info: var(--info, var(--primary))` and the two siblings the same way, and raw CSS that
  names an info role writes its fallback too, which both portability suites hold. A `var()` is
  resolved on the element that draws it, so an unbound info inside an accent section still follows
  that section's primary, as before.
- **All or nothing.** A theme that binds one optional role binds all three, under the light
  selector and both dark preludes, or `theme:check` fails it (`partialOptionalRoles`). A part
  draws the three together: a bound `--info` wash under an unbound `--info-on-wash` ink is a
  pairing no entry measures, and a role bound in light and forgotten in dark keeps its light value
  there (invariant 1). The rule covers every entry of `optionalRoles` as one family, because the
  list has no group field; a second optional family would need one.
- **The check measures what is drawn.** An unbound optional role is read through its fallback in
  that mode, so every entry that names an info role is measured in every theme, bound or not. The
  info entries are the ones the state roles have: `--info-on-wash` on a 10% wash of `--info` over
  the page, a card and a popover, `--info-on-wash` plain on a card, `--info-foreground` on
  `--info`, and `--info` against the page, a card, a popover and the sidebar.
- **Info is held apart from success**, by the `series` entry's perceptual distance (0.09 ΔEok) in
  normal vision and three simulated dichromacies. The entry is the first of a new list, `sets`
  (`info-success`). Info is not held apart from primary: it is primary wherever a theme does not
  say otherwise.
- **That distance is enforced only for a theme that binds the info roles.** For one that binds
  none it is recorded (`[0.012, 0.16]`, with its `why`), because there it measures the theme's
  primary against its success, which the theme never chose to separate.
- **The shipped themes bind nothing.** Binding info to each theme's primary values would have been
  a copy with no effect, and binding a hue of its own changes how six families look, which needs a
  mockup first. No shipped theme, mode or accent set draws differently.
- Every site that draws the info tone names the info roles; a site that is the primary action
  stays on primary, and a site where that is unclear stays on primary and is listed for the owner
  (`docs/residuals.md`, "The info tone").

## Consequence

A theme written outside this repository passes `theme:check` unchanged and draws info as it did. A
theme that wants an info hue binds three properties per mode, and the check then holds that hue
readable on every ground the info tone is drawn on and apart from success. An ordinary blue can
fail that distance beside a green success under tritanopia (`#1d4ed8`, `#2563eb` and `#4338ca`
read 0.054 to 0.085 beside the shipped green), so `docs/usage.md` shows a hue that leans to violet.
The shipped themes read under the floor in four of their six theme/mode pairs, recorded and not
enforced; closing that is a palette decision with an owner.

"Nothing changes" holds only for an application that declares none of `--info`,
`--info-foreground` and `--info-on-wash`. An application whose theme already sets `--info` sees its
info-tone components take that colour, and its `theme:check` fails until it binds all three in
both modes. One that sets `--info` outside the theme selector, on `:root` say, has its components
drawn with it while the check does not read it. One that defines `--color-info` in its own `@theme`
collides with the new alias.

Inside a `[data-brix-accent]` section an unbound info follows the section's hue, because its
fallback is resolved on the element that draws it. A theme-level bound info keeps the theme's own
hue there: the accent sets do not restate it. A theme that wants info to follow its sections leaves
the roles unbound. Binding `--info: var(--primary)` does not do it, because that `var()` resolves on
the theme element (invariant 2) and the value stops following the sections.

## If this turns out wrong

If info should always be its own hue, the three names move from `optionalRoles` into `roles` and
every theme binds them: that is the breaking change this decision avoided, and the fallbacks in
the aliases and the raw CSS become dead but harmless. If the all-or-nothing rule is too strict, it
is one check in `themeCheck.ts`, and loosening it lets a theme draw a bound wash under a fallback
ink that no entry measures. Taking the roles out again means writing `--primary` back at every
info site, which the residuals' inventory lists by file and line.

## Amendment (2026-12-24): optional roles in groups, and the solid destructive ink

**Context.** Every solid destructive fill draws `--background` as its ink (the forty-third and
hundred-and-tenth of `pairs`), and the contract gave that ink no name: a consumer reached for white,
which reads 2.87 on graphite's and kingfisher's dark fill and 2.50 on noix's. No `--destructive`
can carry white in dark and still read as an ink on a dark card, so the dark ink is dark, which is
what `--background` is there. What was missing is a name, and a way for a theme to choose another
(stage 22, D, approved 2026-12-24).

**Decision.**

- **A fourth optional role, `--destructive-foreground`, falling back to `--background`** (D-1 A,
  D-2 A), aliased `--color-destructive-foreground: var(--destructive-foreground, var(--background))`
  with the utility `text-destructive-foreground`. `roles` stays at 71 and `pairs` at 110: the two
  pairs that held `--background` on the solid fill are respelled with the new ink, and with no
  theme binding it their figures are unchanged (4.90 and 5.81 at worst, kingfisher light).
- **The optional roles take a `group`.** The three info roles are `info`, the new one
  `destructive`. The all-or-nothing rule of this decision now holds per group: a theme that binds
  one role of a group binds every role of that group under the light selector and both dark
  preludes, or `theme:check` names each it leaves out (`partialOptionalRoles`). A theme may bind
  one group and leave the other unbound. One rule across every optional role would have failed
  every consumer theme that binds the info three and not this one, at its next check, for a role
  it never asked for. The trap of invariant 1 stays closed, because the rule is still under all
  three selectors.
- **A set's distance follows the group it names.** `info-success`'s distance is enforced for a
  theme that binds the info group, and recorded for one that does not, whether or not it binds the
  destructive ink.
- **Every solid destructive fill that carries text, and the presence badge, names the utility**
  (D-3 A): both button variants, the faded reason, the navigation's two counts, the task list's
  failure count, the presence badge and the availability grid's danger block, in both packages. A
  theme that binds the role moves them all at once. The point map's pin glyph, drawn in
  `--background` on every tone's body, does not move (`docs/residuals.md`). Both portability suites fail a string that pairs a solid `bg-destructive` with
  `text-background`.
- **The shipped themes bind nothing**, so no pixel moves.

**Consequence.** A consumer's theme passes `theme:check` unchanged. One that binds
`--destructive-foreground` binds it in light and both dark preludes, and the two respelled pairs
then measure its value. An application that already declares `--destructive-foreground` (the name
is a common one) sees every solid destructive fill take it, and its check then measures it; one that
defines `--color-destructive-foreground` in its own `@theme` collides with the new alias. The
`group` field is new in the contract's shape, and a reader of `optionalRoles` that typed its
entries without it still reads them.

**If this turns out wrong.** If a group is the wrong unit, the rule is one set of lines in
`themeCheck.ts` and a field in `contract.json`. If the ink should be required, the name moves into
`roles`, which is the breaking change this amendment avoided (D-1 B).

## Amendment (2026-12-27): the sequential scale's colour

**Context.** 1.9.0 added the `sequential` ramp: `--muted`, then `--primary` at 30, 53, 77 and 100%
over `--card`, each step held 0.09 apart from the one below it in ΔEok under every vision. The
shipped themes clear it, 0.0994 at worst. A consumer's light `--primary` of `#7c3aed` over a white
card reads 0.086 under deuteranopia and 0.071 under protanopia between the last two steps, and
darkening it barely moves the reading, so `checkTheme(...).ok` turned false on upgrade for a theme
that draws none of the charts, and could pass only by changing the hue of its brand colour (#255).
A brand primary is not chosen to keep a scale apart, which is the case `info-success` already
meets.

**Decision.**

- **A fifth optional role, `--sequential`, in a group of its own, falling back to `--primary`**,
  aliased `--color-sequential: var(--sequential, var(--primary))` with the utilities
  `bg-sequential`, `fill-sequential` and the rest. `roles` stays at 71, `pairs` at 124 and
  `indicators` at 156: the ramp and the three step indicators (30, 53 and 77% over a card) are
  respelled with the new role, and with no theme binding it every figure is unchanged.
- **A ramp's distance follows the group of the role it names, as a set's does.** The `sequential`
  entry is `enforced: false` with a `why` and a `recorded` range, 0.099 to 0.17, which covers the
  shipped themes in every vision and selector. For a theme that leaves `--sequential` unbound
  `checkTheme` reports the readings and never fails on them; for one that binds it the ramp is
  enforced at 0.09. `RampEntry` takes `enforced` and `recorded`, which are optional. This
  repository's own gate holds the shipped themes to the floor and to the range, and asks for no
  promotion when they clear it everywhere: the entry is recorded for the consumer's brand primary,
  not for these palettes. The 77% step against the card stays enforced at 3:1 for every theme.
- **Every part that draws the scale names the new role**: the heatmaps' steps and key
  (`HEATMAP_STEP_FILL`, `HEATMAP_STEP_SWATCH`), a treemap by value (`TREEMAP_STEP_FILL`) and a lit
  sankey link (`SANKEY_LINK_LIT`), raw values with the fallback
  (`var(--sequential,var(--primary))`) and the last step as the utility, in both packages, with
  the strings equal.
- **The shipped themes bind nothing**, so no pixel moves.

**Consequence.** A consumer's theme that failed only on the ramp passes again, its distances
reported. One that wants the scale held binds `--sequential` in light and both dark preludes, and
keeps its primary for everything else; the issue's violet with a `#1e3a8a` scale in light and a
`#93c5fd` one in dark passes. An application that already declares `--sequential` sees the
scale take it, and one that defines `--color-sequential` in its own `@theme` collides with the
alias. Inside an accent section an unbound scale follows the section's primary and a bound one
keeps the theme's hue.

**If this turns out wrong.** If the scale should not follow a brand colour at all, the steps can be
built along lightness instead of alpha over the card (the issue's second suggestion), which changes
the ramp's shape and every figure, and is its own decision. If the role is the wrong unit, it is
one entry of `optionalRoles` and two fields of the ramp.
