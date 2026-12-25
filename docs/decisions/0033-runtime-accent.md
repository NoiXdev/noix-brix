# 0033 — An accent from one colour, derived at run time by the tokens package

Amended on 2026-12-25: the derived ring holds every enforced entry that draws it, as its ink
and as the ground a wash is read against ("Amendment (2026-12-25)" below).

Builds on [0021](0021-exported-theme-check.md) (the contract and the theme check are exported)
and [0032](0032-shadow-root-wrapper.md) (inside a shadow root, an inner wrapper carries the theme).

## Context

A theme binds its primary family, its ring, its brand rungs and its accent base and tint in its
own stylesheet, and an accent set rebinds them under `data-brix-accent`. Both are written ahead of
time. An application that lets a person pick a colour (a tenant's own colour, a colour a user
chooses for a section) has no stylesheet for it, and writing the twelve tokens by hand from one
colour repeats invariant 2's trap: a token that points at another token is resolved where it is
declared, so every derived token has to be restated beside the colour. It also has to know which
of them carry text or mark focus, and against which grounds the contract measures them.

## Decision

- **The tokens package derives it**, in one framework-free module exported as
  `@noix-dev/brix-tokens/accent`. The contract, the colour maths (`./contrast`, `./perceptual`) and
  the readings the theme check takes all live there, so the report an accent returns is the figure
  `theme:check` would compute for the same values. Core would have had to import the tokens package
  for the maths, and a component package would have tied the derivation to one framework.
- **Five functions.** `accentRoles(colour, { mode, background, card, popover, roles? })` is pure and
  returns the twelve roles and a report for one mode. `accentCss(colour, { selector, grounds })` is
  pure and returns a stylesheet of two rules: the light set under the selector, the dark set under
  both dark preludes. `applyAccent(element, colour, { grounds? })` and `clearAccent(element)` write
  and remove it. `accentGrounds(theme)` gives the three shipped themes' grounds for both modes.
- **The twelve derived roles:** `--primary`, `--primary-foreground`, `--primary-on-wash`, `--ring`,
  `--sidebar-primary`, `--sidebar-primary-foreground`, `--accent-base`, `--accent-tint`, `--brand`,
  `--brand-light`, `--brand-dark` and `--brand-deep`. Each rule restates all twelve.
- **`--primary` is the colour, never moved, and a failing colour is returned and reported**, never
  thrown and never adjusted (the owner's decision). `--primary-on-wash` and `--ring` are the colour
  moved in OKLCH lightness only, hue kept, until they read 4.5:1 on a 10% wash and 3:1 against the
  page and a card; chroma is given up only where the gamut needs it. `--primary-foreground` is
  black or white, whichever reads higher. The report lists each role's readings and every
  `pairs` and `indicators` entry whose roles resolve to a derived role, with its ratio, its floor,
  whether it is enforced and whether it passes; `ok` counts the enforced entries only.
- **The search also covers the enforced entries that draw a moved role** (the controller's ruling
  after the final review). Besides its own grounds, `--primary-on-wash` and `--ring` must clear
  every enforced contract entry drawn in the mode with that role as its ink, where the entry's
  other roles resolve from the colour's own roles, the three surfaces or the theme's roles. For a
  shipped theme that adds the active navigation row's `--sidebar-accent` and the shut group's
  `--sidebar` for the ink, and the column for the ring. An unenforced entry never drives the
  search, and each entry that does is a reading on the role. Where no lightness clears an entry,
  the role keeps the lightness its own grounds need and the entry fails in the report; only the
  role's own grounds can make the search throw. The cost: the ink can move further from the colour
  than the three washes need, so it is a little less the colour a person picked. Without the
  theme's roles, 3 of 1,728 sweep cases moved, each where the earlier ink failed the enforced
  plain-on-card entry.
- **One colour serves both modes.** The colour is never moved, so a colour that is dark enough for
  light fails in dark wherever the colour itself is drawn. For `#3d6b8e` that is 12 enforced
  entries in graphite dark and 6 in kingfisher and noix dark, and every one of them draws the
  colour unmoved: `--primary` as a link's ink and the time and date footers' ink, on the page, a
  card, a popover and that footer's hover wash, and as a bar against its `--muted` track and a
  ticked box against the `--accent` fill; in graphite also `--primary` against a card and a
  popover, `--accent-base` against the column, and `--info` (unbound, so the colour) against a
  card, a popover and the column. No entry of a moved role fails. The caller decides, for example
  by passing a lighter colour for dark on an element of its own.
- **The sheet is derived at apply time.** `applyAccent` reads the theme's grounds once, and both
  modes are in the one sheet, so a mode switch needs nothing. When the theme on or above the
  element changes, the moved roles and the tint are still those of the old theme until
  `applyAccent` is called again.
- **A stylesheet, not inline properties.** An inline style cannot say "in dark mode": the dark set
  needs the two preludes `.dark <selector>` and `<selector>.dark`, which only a rule can carry. So
  `applyAccent` gives the element a generated attribute, `data-brix-accent-runtime`, whose value is
  random per copy of the module and counts per element, and adopts one constructed stylesheet on
  the element's root node (its document, or the shadow root it is in; a `<style>` where
  constructed sheets are missing). The rules name the attribute three times, (0,3,0) in light and
  (0,4,0) in dark, above the theme's rules and a named accent set's on the same element. A
  selector list is refused by `accentCss`, because the dark preludes would apply to only one part
  of it, and so is any selector that would break the text: an empty part, a brace, a comment, a
  trailing backslash, an unclosed bracket or quote.
- **The grounds come from the theme.** For a shipped theme `applyAccent` reads the nearest
  `data-brix-theme` and takes `accentGrounds(theme)`; `tests/accentGrounds.test.ts` holds each value
  to its theme file. A theme of the consumer's own passes `grounds`, and a theme that is neither
  shipped nor given throws, naming it, before anything is written.
- **Inside a shadow root** the sheet is adopted by that root, and its dark rules see only what is
  inside it, as the theme's own rules do: the mode class sits on the wrapper of ADR 0032.
- **Without a document** `applyAccent` returns `undefined` and `clearAccent` does nothing.

### What is not derived, and why

- **The info roles**, when a theme binds them: a bound info is the theme's own hue on purpose
  (ADR 0031). An unbound info reads as its primary fallback and so follows the accent, and the
  report measures its entries through that fallback.
- **`--chart-*`**: the categorical series is held apart from itself in ΔEok and under three
  simulated dichromacies (ADR 0015). One colour cannot be dropped into that set without measuring
  the whole set again.
- **`--progress-high`**: one of three steps of a scale whose other two are not the primary.
- **`--code-selection`**: a band on the code surface, which does not follow the mode, held to its
  own recorded figures.
- **`--brand-alt`, `--brand-alt-light`, `--brand-alt-dark`**: a second hue, which one colour does
  not give.
- **`--brand-ink`**: a grey, the ink rung, not a shade of the brand.
- **`--sidebar-ring`**: no component names it (the navigation row takes `--ring`, for the reason
  `nav/navClasses.ts` records), so deriving it would change nothing that is drawn.

Several of these are bound to a copy of a brand rung in a shipped theme's file, as a value and not
as a `var()`, so they keep the theme's hue under an accent: `--sidebar-ring` in graphite (light,
its `--brand-light`) and noix (both modes, its `--brand`); `--progress-high` in noix and
kingfisher (`--brand-dark` and `--brand` in light, `--brand-light` in dark); `--chart-1` in noix
(both modes) and `--chart-2` in noix light (its dark value is not a rung); and `--code-selection`
in all three, a rung at 40% alpha.

## Consequence

- A theme whose `--sidebar-primary` is not its primary changes there under an accent: kingfisher's
  is a near-black grey in light and a blue in dark, and becomes the colour in both.
- A runtime accent wins over a named accent set on the same element; the two are not meant to be
  combined, and an element carrying both draws the runtime one.
- The sheet stays on its root until `clearAccent` is called, and an element moved to another root
  keeps its sheet in the old one until it is applied again.
- The tokens package's functions are not in the generated functions reference (it reads core, vue
  and react), so the user docs describe the accent by hand.
- The tarball proof opens the door in section 6: the tokens-only page imports `accentRoles`,
  `accentCss` and `accentGrounds`, the bundle carries a sentence only the module writes, and the
  Node run derives twelve roles in both modes over graphite's grounds and a two-rule stylesheet.
  `applyAccent` needs a browser and is not opened there.
- The Vue playground's token page tries it on a preview box of its own, with the report for the
  current mode. The React reference has no token page and gets nothing.
- Checked by hand in Chromium once, on the playground's preview box, before the search covered
  the entries; not checked: the same-element specificity, Safari, Firefox, a shadow root and a
  consumer's own theme (`docs/residuals.md`).

## If this turns out wrong

If the owner wants a failing colour adjusted rather than reported, `--primary` can be moved the way
`--primary-on-wash` is and the report keeps saying what moved; the twelve tokens and the
stylesheet stay. If one colour for both modes is too little, a second, optional colour for dark is
additive to the four that take a colour. If the wider search moves the ink too far for an
owner's taste, the entries can be reported instead, as before this ruling. If a role excluded above turns out to need following the accent, it is
one more token in each rule and one more line in this record. If constructed stylesheets prove
unreliable somewhere, the `<style>` path is already there and can become the only one.

## Amendment (2026-12-25): the ring holds every enforced entry that draws it

The search moves `--ring` until it clears every enforced contract entry that draws it and whose
grounds the theme's grounds give, and leaves an unenforced one to the report. An entry draws the
ring in one of two spellings: as its ink (the ring against a ground), or as its ground, a wash
read against the ring, which is how a focused block's inset ring on its tone wash is written. The
owner's palette decision on the ring bundle (ADR 0006's amendment of the same date) enforced the
ring against `--sidebar-accent` and against `--accent`, and seven entries of the second spelling:
the calendar's ring on its success, warning, danger and info washes and the drop-mark rings of
the tree row and the data table row. The search holds all of them, together with the three of the
second spelling that were enforced before (a hovered row's and a guide's `--muted` washes).

Measured over the suite's sweep of 288 colours (24 hues, five lightnesses, three chromas, the ones
inside sRGB) on the three shipped themes' grounds in both modes: before the search held these
entries, its rings left 880 enforced ring readings failing across the 1,728 derivations, and now
none. Against the module as it stood before the palette decisions, 440 derivations moved their
`--ring` a step for the ink entries; the ground entries move 390 of them, measured against the
module that held those (115 in kingfisher light, 85 in kingfisher dark, 75 in graphite light, 115
in noix light), and no other role moves. The usage example `#3d6b8e` in kingfisher dark derives `#477599`, where
the 10% `--warning` wash over a card read 2.97 against the earlier ring and reads 3.02. A consumer
who pinned a derived ring for such a colour sees it change.
