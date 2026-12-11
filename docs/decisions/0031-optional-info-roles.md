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
