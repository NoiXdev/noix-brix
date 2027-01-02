# brix

A design system for Vue 3, React 19 and Tailwind CSS 4 applications, in four published
packages plus two demo applications:

| Path                    | Package                 | What it owns                                              |
| ----------------------- | ----------------------- | --------------------------------------------------------- |
| `packages/tokens`       | `@noix-dev/brix-tokens` | CSS, the colour maths, the contract and its theme check   |
| `packages/core`         | `@noix-dev/brix-core`   | Framework-free TypeScript: appearance, the label contract |
| `packages/vue`          | `@noix-dev/brix-vue`    | Vue 3 components built on the roles                       |
| `packages/react`        | `@noix-dev/brix-react`  | React components built on the roles                       |
| `apps/playground`       | —                       | The demo: every component, every theme, both modes        |
| `apps/playground-react` | —                       | The React reference: the ported families, same pages      |

`README.md` is the consumer's view and `docs/decisions/` records why the structure is what
it is. This file is the contributor's view: the rules that are not visible from the code,
and the handful of invariants that break **silently** — no error, no failing test, just a
screen that is wrong somewhere nobody is looking.

## Language

Everything in the repository is **English**: code, comments, tests, fixtures, commit
messages, documentation, branch names, file names. The chat language is free — this rule
survives being addressed in another language, which is exactly when it gets broken.

The carve-out is label **data**, and it is not confined to one file. The German, the Polish,
the French, the Dutch and the Romanian catalogue (`packages/core/src/catalogues/de.json`,
`pl.json`, `fr.json`, `nl.json` and `ro.json`) are data, not prose: their values are user-facing
wording, while their keys and the code around them stay English. Their per-family slices under
`catalogues/de/`, `catalogues/pl/`, `catalogues/fr/`, `catalogues/nl/` and `catalogues/ro/` are
generated from them and are the same data. A count label is worded the same for every number in every catalogue
(`Results: {count}`), because the label contract has no plural forms (ADR 0035's amendment of
2026-12-17). The same holds for the German
label values inside `packages/vue/src/components/appearance-picker/AppearancePicker.test.ts`
(the case "takes every word from the label contract"): they stand for an application's own
wording, and a value in another language is the one kind that cannot satisfy that assertion
by coincidence — translate them into English and the test still passes while proving
nothing. Everything around them, names and comments included, is English.

## No product and no domain words

This repository is meant to be readable by people outside the team that started it, so no
product or domain word from anywhere else appears in it — not in code, not in a test
fixture, not in a comment, not in a commit message. Nine words are forbidden as a
case-insensitive substring and two more wherever they are not part of a lowercase word; the
list lives in `scripts/scrub-check.mjs`, and `pnpm scrub:check` fails the build on a hit in
any file's contents **or** in its name.

There is no escape hatch. A hit is fixed in the source; the denylist is never shortened to
make a check pass, and the skip list in the script is not a place to add your file. If you
need a name, take it from the demo world (below) — never from the application a pattern
came from, not even in a comment saying where it came from.

`scrub:check` walks the **filesystem**, not the git index, so it also reads whatever happens
to be lying in the tree: a plan, a scratch file, an agent's report. Two reports in one run
tripped it, both while _describing_ the gate catching a word — quoting the word in order to
say it was caught is itself a hit. Name the gate, not the word.

## The invariants that break silently

### 1. Every theme declares all 71 roles, in both modes, and the dark rule carries both preludes

`packages/tokens/src/contract.json` lists 71 roles, each required in `light` and `dark`. A
theme's dark rule is written under two selectors:

```css
.dark [data-brix-theme='harbor'],
[data-brix-theme='harbor'].dark {
}
```

Both are needed because the mode class and `data-brix-theme` normally land on the same element
(the document root), while a preview can put the theme on a subtree under a dark page.

A role declared in the light block and forgotten in the dark one keeps its **light** value,
and nothing rescues it. The light selector is satisfied in dark mode too — `[data-brix-theme='x']`
matches that element whether or not `.dark` is also on it — so the light value is declared
right there on the element, and a declaration on the element beats anything that could be
inherited from an ancestor, whatever the specificity. The result is one light colour on a
dark ground: a white card in the middle of a dark page, or ink nobody can read on it, with
everything around it correct. `pnpm theme:check` checks each mode separately, which is the
only reason this is ever caught.

Accent sets are the same rule one level down: each set restates its whole token list in
dark, and lists every way its three attributes can be arranged (four combinations in dark,
two in light), because a descendant-only rule gives no accent at all to an application that
puts `data-brix-accent` on the root beside `data-brix-theme`.

The optional roles are the same rule with an escape, one group at a time: the three info roles
are one group, `--destructive-foreground`, the ink on a solid `--destructive`, is another, and
`--sequential`, the sequential scale's colour, a third. A theme binds no role of a group, or every
role of it under the light selector and both dark preludes, because one bound in light and left
out of dark keeps its light value there just as silently; it may bind one group and leave the
others unbound. `theme:check` fails a partial binding (`partialOptionalRoles`); ADR 0031 and its
amendments of 2026-12-24 and 2026-12-27 record why.

### 2. A `var()` inside a custom property is substituted on the element that declares it

`--primary-on-wash: var(--primary)` written on the theme element resolves **there**, and
the resolved colour is what inherits. Rebinding `--primary` further down the tree does not
change it. So a token that points at another token has to be restated in every block that
rebinds what it points at — which is why every accent set repeats
`--primary-on-wash`, in both modes, even where it is simply its own `--primary`.

Getting this wrong is not theoretical: with `--primary` rebound to the indigo set on a
child, the inherited `--primary-on-wash` still computed to the theme's teal, so an active
filter chip inside an indigo section drew indigo-tinted with teal ink. The note above the
accent sets in `packages/tokens/src/themes/kingfisher.css` records the measurement.

### 3. Of a theme's colours, components name roles, never ramp rungs — and only a declared `pairs` entry is a promise about readability

Anything that carries text, or is carried on, names a role: `--primary`,
`--primary-foreground`, `--primary-on-wash`. The brand ramp (`--brand`, `--brand-light`, …)
is one palette's ladder.

A role is a **name every theme binds**. That is what makes themes interchangeable, and it
is all that naming a role buys. Readability is a second, separate promise, and it is made
in exactly one place: `contract.json`, which `pnpm theme:check` measures in every registered
theme, in light and under both dark preludes. It holds **six** kinds of entry — **132**
`pairs`, ink on a ground at 4.5:1, **170** `indicators`, a shape against what surrounds
it at the 3:1 of WCAG 1.4.11 (two of them are text and are held to 4.5: the code gutter's
line numbers, and the update notice's second line and dismiss control at 85% alpha), one `series`, the categorical chart palette, which is held
apart from itself in ΔEok and under three simulated dichromacies rather than in contrast at
all (ADR 0015), and one `syntax`, the eight code-editor colours (ADR 0016), which are held 4.5:1 off
`--code-surface` and apart from one another under the same simulations, `sets`, named sets of
the same shape, which today holds two, `info-success`, the info tone held apart from success,
and `rise-fall-total`, a waterfall's rise, fall and total (stage 25c), and `ramps`, steps of
one role over one ground held apart from the step below them in ΔEok and
under the same simulations, which today holds one, `sequential` (stage 25):

```
--primary-on-wash     on a 10% wash of --primary      over --background
--primary-foreground  on --primary
--warning-on-wash     on a 10% wash of --warning      over --background
--warning-on-wash     on a 10% wash of --warning      over --card
--warning-foreground  on --warning
--success-on-wash     on a 10% wash of --success      over --background
--success-foreground  on --success
--destructive-on-wash on a 10% wash of --destructive  over --background
--primary-on-wash     on a 5%  wash of --primary      over --popover
--primary-on-wash     on --sidebar-accent
--destructive-on-wash on a 10% wash of --destructive  over --card
--muted-foreground    on a 40% wash of --muted        over --sidebar        (recorded)
--muted-foreground    on --sidebar
--sidebar-foreground  on --sidebar
--primary-on-wash     on --sidebar
--sidebar-foreground  on --sidebar-accent
--sidebar-accent-foreground on --sidebar-accent
--primary-on-wash     on a 10% wash of --primary  over --popover
--primary-on-wash     on a 10% wash of --primary  over --card
--success-on-wash     on a 10% wash of --success  over --card
--success-on-wash     on a 10% wash of --success  over --popover
--warning-on-wash     on a 10% wash of --warning  over --popover
--destructive-on-wash on a 10% wash of --destructive over --popover
--foreground          on --muted
--muted-foreground    on --background
--muted-foreground    on --card
--background          on --foreground
```

**Three fields make an entry say more than a single figure could.** `modes` gives a pairing
per-mode values, because several of them have them: the destructive button hovered at `/20`
in light and `/30` in dark until stage 18 turned that hover solid, the field's disabled fill
is `/50` against `dark:/80`, and the field's dark fill, a 30% `--input` wash, has no light
counterpart at all (`modes.light` gives it `mix` 0). A single share per entry measured one of
the two and reported a pass for the other — with the override removed, the gate read the dark
hover at `5.34` where the button drew `4.38`.
`null` for a mode says the pairing is not drawn there and must not be measured.

`enforced: false` with a `why` and a `recorded` range is the **register**, and it is not the
same as unchecked. An entry the palette does not clear is held to the range it was last
measured at rather than to its floor, so a role that drifts further under it fails the gate
— and a palette that _clears_ the floor fails it too, which is the signal to promote the
entry. Every unenforced entry carries its reason in the contract, because a gate that can be
switched off without saying why is a gate nobody can read.

Three arrived with the warning family and the washed-destructive ink — the
**third, fifth and eighth** rows above — the **sixth and seventh** with the success family
(the toast's emerald, which forced it), and the **ninth** with the quick-create row of
`SearchSelect` — the first row's ink on a second surface,
measured separately because `--popover` is not `--background` in dark and the share is half
that row's. (These ordinals are positions in `contract.json`'s `pairs`, which is the order
the block above prints; they are not arrival order, and an earlier revision of this sentence
numbered them as though they were. Re-derive them from the file rather than adjusting
them.) The **fourth** and the **twelfth** arrived with the idle-timer chip: the
warning ink on a card, because a chip a consumer puts in a top bar sits on whichever surface
that bar is, and the resting chip's ink on a sidebar, which was recorded rather than enforced
because it read 4.46 in one theme and mode, until the palette decisions of 2026-12-25 darkened that
ink; it is enforced now, 5.19 at worst (kingfisher and noix light). The **tenth, thirteenth, fourteenth and sixteenth** arrived ahead of
the component that draws them: four of the five labels a navigation column prints — a resting
row's and a hovered row's (`--sidebar-foreground` on the column and on `--sidebar-accent`), the
active row's (`--primary-on-wash` on that same hover ground) and a section heading's
(`--muted-foreground` on the column) — so that `nav-sidebar` is measured from its first commit
rather than afterwards. The **seventeenth** is the fifth, and it closes a gap the four left:
`--sidebar-accent-foreground` on `--sidebar-accent`. Those two names are the hover pair of the
vocabulary they come from, so a theme that re-inks a hovered row binds that token, and nothing
measured it. The **sixteenth** stays beside it, because a theme that leaves a hovered row's
ink unchanged is a real case and is exactly what all three do in dark, where the two tokens
are one value; each of the two carries a `site` saying which of the two cases it is. All five
clear 4.5:1 in every theme and both modes, the heading's at 5.26 at worst (graphite light; it read
4.53 in kingfisher light before that theme's ink moved on 2026-12-25) and the seventeenth's
worst reading at 12.18. Those are the five labels this count names; the sixth, which a shut
group prints, is counted apart from them. The tree navigation's rows are the navigation row, drawn
from the same constants, and print the same five, so those entries name `tree-nav` as a site too.

The **fifteenth** is that sixth label: `--primary-on-wash` on bare `--sidebar`, the name a
shut group prints on the column itself rather than on a row tint. It reads 5.51 at worst,
which is the thinnest of its nine readings (three themes by three mode selectors), against the
same 4.5 floor.

Three `indicators` entries arrived with the five labels: the active row's bar and the
section dot (`--accent-base`, enforced, 3.12 at worst **of the theme-level bindings** — the
accent sets are a separate matter, below), the nesting guide line against the column
(`--sidebar-border`, recorded at 1.20-1.43), and the fill of a hovered or active
row read against the column (`--sidebar-accent`, recorded at 1.04-1.18). The last is the one
worth explaining: a faint tint is what that fill is **for**, so the figure is not a defect, and
the enforced bar beside it is what carries the cue. It is measured because nothing else would
notice a theme that bound the fill to the column's own value — such a theme reads 1.00, falls
out of the recorded range and is named by the gate, instead of shipping an active row whose
ground had gone flat.

**Three more arrived with the component that draws them**, and this paragraph named none of
them until the fix wave, while counting them. All three are read on the figures the gate's
INDICATOR path produces, which washes the ink over its ground and reads the ground raw — not
the pair path, which washes the ground as well; the two differ in the third decimal wherever a
theme writes a value in `oklch`, and the difference has now cost two documents a wrong digit.
A navigation row's focus ring against the column it sits in (`--ring`, enforced, 3.90 at worst
in noix light to 12.11 in kingfisher dark — and deliberately not `--sidebar-ring`, which reads
2.44 (graphite light, a hex value, so the same on both paths) and 2.47 (kingfisher light, on the
indicator path; the pair path reads 2.48) against the same column); **the same ring against the
fill a hovered or active row takes** (`--sidebar-accent` is then its ground, because an inset
ring is painted inside the border box: enforced since 2026-12-25, 3.61 at worst in noix light,
where it read 2.90 before that theme's `--ring` was darkened); and the
column's own outer edge against the page (`--sidebar-border` again, recorded at 1.26-1.57,
the other side of the guide line's 1.20-1.43).

The **ninth** row is `v-if`-gated, so the playground's own instrument never
reads it
(see the note in `FamilyPage.vue`) and the gate entry is the only thing that measures it at
all. The closing paragraph of this section records the pairings the system drew that none of them
measured, and which of them are closed.

Naming `--brand` in a component carries one palette's assumptions into all three themes,
and it is measurably not safe: the badge's `teal` tone bound to the raw rung measured
**2.93:1** under one of the shipped themes, and the brand button's gradient drew white ink
on a mid-brand fill, a pairing no theme promises. Both now bind a gated pair.

A ramp rung is still right where nothing has to be read on it: a tint, a border, a bar.

**Six entries arrived with the toast's progress bar and the task badge**, ahead of the code
that draws them: one pair and five indicators, all naming `toast/ToastHost.vue`. The pair is the
badge's ink, `--primary-on-wash` on a 10% wash of `--primary` over `--popover`, enforced at 4.5:1;
it reads 5.03 at worst, in noix light. The enforced indicators are the countdown bar's
`--success` against `--popover` (5.48 at worst) and against its `--muted` track (5.02), the task
edge's `--primary` against `--popover` (5.79), and the task bar's `--primary` against the track
(5.32, noix light again), which the confirm dialog's bar shares: both bars always lie on a track. The fifth is the track itself,
`--muted` against `--popover`, recorded at 1.09-1.18 and not enforced: a track is a faint tint of
its panel by design, and the filled part carries the amount.

**Two more followed**, when the countdown took its toast's tone: an error that was given a
duration drains a `--destructive` bar, read against `--popover` (4.90 at worst, kingfisher light)
and against its `--muted` track (4.50, kingfisher light again), both enforced at 3:1.

**Nine pairs and two indicators arrived with stage 2**, ahead of the families that draw them, and
all nine pairs follow the eighteen earlier ones in `pairs` (the nineteenth to the twenty-seventh), so the ordinals
above still name the same rows. Five are the semantic tones on a ground the earlier entries did not
cover: info on a card as it was drawn then (`--primary-on-wash` on a 10% `--primary` wash, 5.03 at
worst, noix light), an entry that now names the stepper's current marker and the badge's `teal` hue,
since the info tone moved to the `--info-on-wash` card entry; success on a card and on a
popover (6.70 in light, in all three themes), warning on a popover (6.94, kingfisher light) and danger on
a popover (5.42, kingfisher light; 4.63, the thinnest of the nine then, before the danger wash ink
was deepened on 2026-12-25, which leaves the info entry's 5.03 the thinnest). The sixth is the neutral tone, `--foreground` on
`--muted`, 12.18 at worst (graphite dark), where the ink the badge draws today reads 5.05 (4.34
before kingfisher light's ink moved on 2026-12-25). Two are the secondary text ink on the page and
on a card, `--muted-foreground`, both 5.51 at worst (kingfisher light); the one on the page also names the rich editor's placeholder, which an empty
editor draws on its box's `--background`. The last of the nine is the tooltip's `--background` on `--foreground`, 15.29 at worst
(graphite dark). The two indicators are the focus ring on the code surface, `--code-foreground`
against `--code-surface`, enforced at 3:1 and reading 14.11 at worst (graphite), and the skeleton
block, `--muted` against `--card`, recorded at 1.09-1.18 and not enforced for the reason the toast's
track is not: a faint tint of its ground is what it is for, and the entry is there to catch a theme
that binds the two to one value. Figures are the gate's own, pair path for the pairs and indicator
path for the indicators, in all three themes and both dark preludes.

**The twenty-eighth pair arrived with breadcrumbs**: `--foreground` on `--background`, the current
crumb's ink on the page it sits on, 15.29 at worst (graphite dark), the tooltip's pairing read the
other way round. The chip names the same entry (below).

**Three pairs and two indicators arrived with the stepper**, the twenty-ninth to the thirty-first of
`pairs`: a step's label, `--foreground` on `--card`, 14.11 at worst (graphite dark), and the error
message's ink, `--destructive`, on the page and on a card, both 4.90 at worst (kingfisher light), the
form field's own error ink. The two indicators are the connector below a done step, `--primary`
against `--card` and against `--background` (the thirty-third and thirty-fourth of `indicators`),
enforced at 3:1 and reading 5.79 at worst on both (noix light), and the notification bell's marker
dot is a site of both. Figures are the gate's own, in all three themes and both dark preludes.

**Two indicators arrived with the sparkline**, the thirty-fifth and thirty-sixth of `indicators`: a
line drawn in a state role, `--warning` and `--destructive` against `--card`, enforced at 3:1 and
reading 5.02 and 4.90 at worst (both light; `--warning` is the same 5.02 in all three themes,
`--destructive` is lowest in kingfisher). The default line, `--series-1`, is held by the `series`
entry against `--card` and needs none; any other role a caller names is theirs to measure. Figures
are the gate's own, indicator path, in all three themes and both dark preludes.

**Two pairs arrived with the stat tile**, the thirty-second and thirty-third of `pairs`: the tile's
value, `--card-foreground` on `--card`, and the retry link of a tile in error, `--primary-on-wash`
plain on `--card`, both enforced at 4.5:1. In house order (kingfisher light, kingfisher dark, graphite
light, graphite dark, noix light, noix dark) the value reads 19.79 17.17 17.80 14.11 17.39 14.59, graphite
dark the thinnest, and the link 9.34 12.12 9.65 6.46 5.79 7.51, noix light the thinnest, the same
readings as `--primary-on-wash` on the card in the sidebar entries beside it. Figures are the gate's
own, pair path, in all three themes and both dark preludes. The change diff names the link's entry
too (below). The tile's other grounds were entries
already and are reused: the badges' tones on a card, the muted text on a card, `--destructive` on a
card (the error line) and the skeleton's `--muted` against `--card`.

**The tile's `edge` draws no new entry.** At the `tile` size it is a 3px start border, and at the `summary` size a 3px bar inside the part (`SUMMARY_EDGE`, a `before:` box with a border, so that it prints), in the status dot's fills against a card and the page, whose ten entries name the bar as a site. `relative` is in the edge's string alone.

**The hover ground of an interactive tile is a different ground, and it is not an entry.** It is
`color-mix(in oklab, var(--muted) 50%, var(--card))`, which the gate cannot read (the `color-mix()`
limit above), so the figures were taken by hand with the gate's own maths over the oklab midpoint of
the two roles. The ink does not change but the ground does, and the muted text over it reads, in the
same house order, 5.28 6.43 5.35 6.72 5.30 7.13 (5.51 6.91 5.60 7.20 5.54 7.61 on a card), kingfisher
light the thinnest (4.53, with 0.03 of headroom, before that theme's ink moved on 2026-12-25). The
value reads 18.96 15.97 17.02 13.18 16.61 13.68
and the error ink, `--destructive`, 4.70 5.81 6.29 5.45 5.44 6.43. A danger trend or state badge on a
hovered tile reads 5.19 5.07 5.32 5.73 5.63 5.50, kingfisher dark the thinnest; it read 4.43 in
kingfisher light, under 4.5, until the owner's palette decision of 2026-12-25 deepened the danger
wash ink (`--destructive-on-wash`). The info, success and warning washes all clear, 4.80 at the
lowest. The summary size, which sits on the page, takes the same
mix with `--card`. A toned value (`valueTone`) on that ground, measured the same way, reads 7.62 9.99
7.61 9.37 7.60 9.64 in `--warning-on-wash`, 6.19 5.81 6.29 6.61 6.54 6.43 in `--destructive-on-wash`,
7.36 10.94 7.35 10.26 7.34 10.56 in `--success-on-wash`, 8.95 11.27 9.23 6.04 5.53 7.04 in
`--primary-on-wash` and, muted under a neutral state, the 5.28 above: all over 4.5, though the 28px
bold value is large text and held to 3:1 only. A linked `Card` (`to`, `href`) draws the same ground under the
pointer, with the same figures for its description and its title; its footer keeps its rest ground
there (`CARD_FOOTER_LINKED`, the 50% `--muted` wash over `--card` drawn as one opaque sRGB colour),
so its secondary ink reads on the forty-seventh of `pairs`, 5.28 at worst (kingfisher light), where a
wash over the hover ground read 4.42 before (both figures before 2026-12-25 moved that theme's ink;
the entry read 4.53).

**Four pairs arrived with the timer chip**, the thirty-fourth to the thirty-seventh of `pairs`: the resting ground of a chip, a
40% `--muted` wash, under the secondary ink (`--muted-foreground`) and under the primary ink
(`--foreground`, the paused chip's time at weight 600), each over the page and over a card, all enforced
at 4.5:1. The first two are also the idle-timer chip's resting look, which was recorded over a sidebar
only and now has its page and card grounds measured: 5.32 7.04 5.41 7.20 5.34 7.69 over the page and
5.32 6.50 5.41 6.80 5.34 7.21 over a card, in house order, kingfisher light the thinnest. The time reads
19.13 17.49 17.20 14.11 16.76 14.74 over the page and 19.13 16.15 17.20 13.34 16.76 13.82 over a card.
The running chip's ink is the info tone's, already an entry over the page and a card, and over a sidebar
since #272 (below). Figures are the gate's own, pair path, in all three themes and both
dark preludes.

**Three more pairs arrived with the chip**, all `--foreground` ink: on the page, on a card and on
`--accent`, the fill a hovered toggle chip takes. The first two are the body ink a resting toggle
chip draws on a page or a card, and the one the description list's value, the change diff's new
value and the radio labels set on those grounds; they read 15.29 and 14.11 at worst (graphite dark).
They are the same entries as breadcrumbs' and the stepper's, the twenty-eighth and twenty-ninth of
`pairs`, whose sites name both families. The third, the thirty-eighth, reads 11.22 at worst (graphite
dark). The resting toggle's `--border` edge is already recorded among the indicators and is not
enforced.

**Three more pairs and two indicators arrived with the copy family.** Two are the value of a copy
field, `--foreground` on its 40% wash of `--muted`, over the page and over a card (14.11 and 13.34
at worst, graphite dark; the field is a read-only ground, not an input's edge): the same entries as
the paused timer chip's time, the thirty-sixth and thirty-seventh of `pairs`. The third, the
thirty-ninth, is the snippet's text, `--code-foreground` on `--code-surface` at full strength (14.11
at worst, graphite): the contract held that ink on that surface only at 55% alpha, for the gutter.
The two indicators, the thirty-seventh and thirty-eighth of `indicators`, are the tick that
replaces the copy glyph, `--success` against the page and against a card, enforced at 3:1 (5.48 at
worst in light, in all three themes; 8.71 in dark). The tick has no reading on the code surface:
there the button keeps `--code-foreground` for the tick, which the snippet's text pair covers.

**Two more pairs arrived with the change diff**: the Show more button's `--primary-on-wash`, drawn
unwashed, on the page and on a card. It is a text link with no fill, so the contract's washed
entries for that ink did not cover it. The card entry is the stat tile's retry link, the
thirty-third of `pairs`; the page entry is the fortieth. Both read 5.79 at worst (noix
light) against the 4.5 floor. The struck-through old value is `--muted-foreground` and the new one
`--foreground`, both already entries on those grounds.

**Four indicators arrived with the radio group.** Two are the resting circle of a radio option and
of a choice card, `--muted-foreground` against a card and against the page, the thirty-ninth and
fortieth of `indicators`; two are the filled circle of a chosen option and a chosen card's
2px edge, `--primary` against a card and against the page, which are the stepper's connector
entries and name both families. All four are enforced at 3:1. The resting circle reads 5.49 at
worst (kingfisher light) on both grounds and the chosen one 5.79 (noix light). A card's resting
`--border` edge is the recorded `--border` entry, under 3:1 like every resting edge; the circle and
the chosen edge are what carry the state.

**Two pairs arrived with the search select's second line**, the forty-first and forty-second of
`pairs`, both enforced at 4.5:1: a resting row's description and hint and a group's
heading, `--muted-foreground` on `--popover` (5.51 6.91 5.60 7.20 5.54 7.61 in house order,
kingfisher light the thinnest), and the label, description and hint of the row the keyboard
highlights, `--accent-foreground` on `--accent` (16.43 14.49 12.80 11.22 12.75 11.50, graphite dark
the thinnest). A chosen row, and a hovered row that is not the active one, is `--muted`, where the
second line switches to `--foreground`, the neutral tone's entry. Figures are the gate's own, pair
path, in all three themes and both dark preludes.

**The row under the pointer is neither of those, and it is not an entry.** The pointer makes the
row it moves over the active one, and on that row `hover:bg-muted` outranks `bg-accent`, so it
draws the active row's `--accent-foreground` (label, description and hint) on `--muted`. By hand,
with the gate's maths on the pair path: 16.43 14.49 13.40 12.18 13.25 12.58 in house order, 12.18
at worst in graphite dark. Whether it becomes a third pair is the owner's. The first of the two
also serves the page and shell parts (below), whose sites it names.

**Eight pairs and nine indicators arrived with the page and shell parts**, ahead of the families
that draw them, the forty-third to the fiftieth of `pairs` and the forty-first to the
forty-ninth of `indicators`. In house order (kingfisher light, kingfisher dark, graphite
light, graphite dark, noix light, noix dark), all enforced at 4.5:1: an urgent navigation count,
`--destructive-foreground` (an optional role that reads as `--background` where a theme leaves it
unbound, as every shipped theme does) on a solid `--destructive`, 4.90 6.89 6.57 6.32 5.69 7.50, the first solid
destructive fill that carries text; a link's `--primary` on the page, 9.34 13.38 9.65 7.00 5.79
8.21, and on a card, 9.34 12.12 9.65 6.46 5.79 7.51; a target or chosen table row's
`--muted-foreground` on a 50% `--muted` wash over the page, 5.28 6.85 5.37 7.03 5.33 7.52, and over
a card, 5.28 6.36 5.37 6.70 5.33 7.07, kingfisher light the thinnest; plain `--destructive`
on `--popover`, 4.90 6.24 6.57 5.83 5.69 6.86, plain `--primary-on-wash` on `--popover`, 9.34 12.12
9.65 6.46 5.79 7.51, and a sign-out row's `--destructive` on `--sidebar`, 4.70 6.24 6.18 5.83 5.42
6.86. Six indicators are enforced at 3:1: `--destructive` against `--sidebar` (4.70 at worst) and
against the page (4.90), `--muted-foreground` against `--sidebar` (5.26, kingfisher and graphite
light), against `--sidebar-accent` (4.81, graphite light), against `--muted` (5.03, kingfisher
light) and against `--popover` (5.49, kingfisher light). Two are recorded: the sheet's handle,
`--border` against `--popover`, at 1.26-1.43, and the neutral navigation count's fill, `--muted`
against `--sidebar`, at 1.03-1.18. The ninth, the command palette's chosen-row ring, `--ring`
against `--accent`, was recorded at 2.90-10.22, under 3:1 in noix light only, and is enforced
since the owner's palette decision of 2026-12-25 darkened that theme's `--ring`: 3.61 at worst. Figures are the gate's own, pair path for the pairs and indicator path for the
indicators, in all three themes and both dark preludes.

**Two pairs arrived with the line chart**, the fifty-first and fifty-second of `pairs`: a threshold's
label on its 8% band over a card, `--warning-on-wash` on `--warning` and `--destructive-on-wash` on
`--destructive`, both enforced at 4.5:1. In house order the warning label reads 7.13 9.27 7.13 8.61
7.13 8.89 and the danger label 4.80 5.66 5.75 5.23 5.02 6.12, kingfisher light the thinnest. Figures
are the gate's own, pair path. The threshold lines are the sparkline's two indicators against
`--card`, and the crosshair the radio's `--muted-foreground` against `--card`; their sites name the
chart too.

**Four pairs and two indicators arrived with the diff view**, the fifty-third to the fifty-sixth
of `pairs` and the fiftieth and fifty-first of `indicators`, all over `--code-surface`, which
stays dark in both modes. A removed and an added line keep the code ink on a 10% wash of
`--destructive` and of `--success` (12.30 and 11.67 at worst, graphite dark); a hunk header is
`--syntax-meta` on an 8% band of the code ink (6.28, graphite) and a fold row's text is the code
ink on that band (11.51, graphite). The two washes read against the bare surface are recorded,
not enforced, at 1.04-1.17 and 1.08-1.21: the marker in the text, in the code ink with a hidden
word, carries the difference. The gutter on the washes has no spelling (an indicator's ground is
a bare role) and is in `docs/residuals.md`.

**Three pairs and one indicator arrived with the log viewer**, the fifty-seventh to the
fifty-ninth of `pairs` and the fifty-second of `indicators`, over `--code-surface` again. A search
hit keeps the code ink on a 20% wash of `--syntax-attribute` (9.05 at worst, graphite) and the
current hit on a 30% wash (7.02, graphite); a tone ink is never drawn on a hit, because
`--syntax-comment` would read 3.19 there. The Jump to latest pill is `--code-surface` as ink on a
fill of the code ink (14.11, graphite), and the hit's 2px underline is `--syntax-attribute`
against the surface, enforced at 3:1 (9.39, graphite). A heading reuses the diff's band entry,
the line numbers and times the code editor's gutter entry, and the pill's outset ring the
code-surface ring; the five tone inks, `--syntax-tag` for `info` among them, are the syntax entries. Figures are the gate's own, in all
three themes and both dark preludes.

**Two pairs hold the zone a date and time field names**, and they are the duration field's
entries (below), the sixty-sixth and sixty-seventh of `pairs`, whose sites name the zone:
`--muted-foreground` on the field box's ground over the page and over a card, both enforced at
4.5:1. The ground is a 30% `--input` wash in dark and transparent in light (`modes` gives light
`mix` 0, so there the entries read the plain ink on the page and on a card, 5.51 at worst). In
dark they read 7.04 6.95 7.23 over the page and 6.14 6.46 6.65 over a card (kingfisher, graphite,
noix). Figures are the gate's own, pair path.

**Three indicators arrived with the multi select**, all enforced at 3:1, and two of them are new
entries, the fifty-third and fifty-fourth of `indicators`: the empty option box of a row,
`--muted-foreground` against the `--accent` fill of the highlighted row (4.89, noix light),
and the ticked box, `--primary` against that fill (5.11, noix light). The third, the empty box
against the list's `--popover` panel (5.49 at worst, kingfisher light), is the dialog's field-edge
entry, the forty-sixth, whose site names both families and the sortable list. The ticked box on a resting row is the
toast's `--primary` against `--popover` entry, whose site names both families too. Figures are the gate's own, indicator path, in all three themes and
both dark preludes.

**One indicator arrived with the tag input**, the fifty-fifth of `indicators`: the 2px
`--warning` ring that marks the chip a duplicate repeats, against the page, enforced at 3:1 and
reading 5.02 at worst (every theme in light). Against a card it is the sparkline's `--warning`
entry, whose site names both families.

**Two indicators arrived with the timeline**, and both were entries already: the 8px dot a
compact entry draws in a warning and in a danger tone, `--warning` and `--destructive` against the
page, enforced at 3:1, are the tag input's duplicate ring (the fifty-fifth of `indicators`) and the
navigation's menu-button dot (the forty-second), whose sites name the family. They read 5.02
(every theme in light) and 4.90 (kingfisher light) at worst. The other three dot roles against the
page, and all five against a card, were entries already; the comfortable marker is the badge's
tones, gated pairs.

**Five indicators arrived with the status dot**, three of them new entries then, of which the
fifty-sixth and fifty-seventh of `indicators` remain: the dot of each of its five states against
`--sidebar`, where the build stamp puts it at the foot of a navigation column, all enforced at 3:1.
The third, the active dot's `--primary` against the column, was removed when that dot moved to the
info tone: its only site is now the `--info` against `--sidebar` entry (below). The down dot
and the unknown state's ring are the navigation's rail-dot entries, the forty-first and the
forty-third, whose sites name the family. In house order the fine dot (`--success`)
reads 5.25 9.32 5.16 8.71 5.22 8.93, the slow one (`--warning`) 4.81 9.61 4.72 8.98 4.78 9.21, the
down one (`--destructive`) 4.70 6.24 6.18 5.83 5.42 6.86, the unknown state's hollow ring
(`--muted-foreground`) 5.26 6.93 5.26 7.20 5.28 7.61 and the active dot (`--info`, unbound and so
its primary) 8.95 12.11 9.07 6.46 5.51 7.51. On the page and a card the same five were entries already, and their sites
name the family. The words carry the state; the dot is the second cue, and the ring's shape the
third for the unknown state.

**One more site, and no new entry, arrived with the sortable list.** The handle's grip and a fixed
item's lock in a popover panel are `--muted-foreground` against `--popover`, the dialog's
field-edge entry, the forty-sixth of `indicators`, enforced at 3:1 and reading 5.49 at worst
(kingfisher light). On a card the grip is the radio circle's entry, as is every board card's grip,
and the picked-up row's 2px `--primary` edge and a pointer drag's 2px drop line are the entry
against a card or a popover that already holds; those entries name the family as a site, and the
one against a card and the one against the page name the repeatable rows' drop line and copy too.

**Two pairs arrived with the board**, the sixtieth and sixty-first of `pairs`, both
on a column's tray, a 40% `--muted` wash over the page, and both enforced at 4.5:1: the refusal line,
`--destructive`, which reads 4.74 at worst (kingfisher light), and the over-limit line,
`--warning-on-wash`, which reads 7.67 at worst (noix light). Four of the board's grounds are not
entries, because the gate has no shape for them: the over-limit count is a wash over a wash, and the
tray's warning edge, a card's ring and a pointer drag's dashed `--primary` slot are read against the
tray, which an indicator's bare `against` cannot name (`docs/residuals.md`).

**Four pairs arrived with the file and time additions**, the sixty-second to the sixty-fifth of
`pairs`, all enforced at 4.5:1: the dropzone's headline, `--foreground` on a 50% `--muted` wash
over the page (13.79 at worst, graphite dark), which a rich editor's table head shares; the
calendar's and the time picker's Clear under the pointer, `--foreground` on a 10% `--primary` wash
over `--popover`; and the time picker's Done and the calendar's Today, `--primary` plain on
`--popover` and on that 10% hover wash over it, the plain entry's site naming the notification
panel's "Try again" as well. Figures are the gate's own, pair path.

**Two pairs arrived with the duration field**, the sixty-sixth and sixty-seventh of `pairs`,
both enforced at 4.5:1: the unit beside a field box's text, and the placeholder of every field, are
`--muted-foreground` on the field's ground, which is transparent in light (`mix` 0, `modes.light`)
and a 30% wash of `--input` in dark, over the page (5.51 7.04 5.60 6.95 5.54 7.23 in house order)
and over a card (5.51 6.14 5.60 6.46 5.54 6.65), kingfisher light the thinnest. Figures are the
gate's own, pair path, in all three themes and both dark preludes.

**One pair arrived with the blocking screen's fix wave**, the sixty-eighth of `pairs`: the
overlay's title and logo, the panel's own `--popover-foreground` on `--popover`, enforced at 4.5:1.
In house order it reads 19.79 17.17 17.80 14.11 17.39 14.59, graphite dark the thinnest, on the
gate's pair path. No entry held that pairing before, nor `--foreground` on `--popover`, so no
dialog's title was measured either; its site names the blocking screen alone.

**Two pairings arrived with the rich editor's tables**, both `--foreground` and enforced at
4.5:1: a selected cell's text on its 10% `--primary` wash over the page, the sixty-ninth of
`pairs` (16.72 16.08 15.15 13.18 15.10 13.76), and the header row's on a 50% `--muted` wash over
the page (18.97 17.01 17.07 13.79 16.72 14.42), which is the dropzone headline's entry, the
sixty-second, whose site names the table head; graphite dark the thinnest of both. An
upload's bar and its spinner's arc are `--primary` on the toast's `--muted` track, which that
entry's site now names too.

**One pair arrived with the code editor's Tab hint**, the seventieth of `pairs`: a key
chip, `--code-foreground` at full strength on a 10% wash of itself over `--code-surface`, enforced
at 4.5:1 (13.01 13.01 10.71 10.71 11.19 11.19, graphite the thinnest). A problem row takes no
wash under the pointer: its message is underlined, as the page draws it, because the positions'
55% ink on that wash is the pairing the page rejected (4.43 in graphite). The diagnostics' marks are
named as a site of the `syntax` entry, and the hint's line and the list's positions of the gutter
entry.

**Three pairs arrived with the stat tile's toned value**, the seventy-first to the
seventy-third of `pairs`: the value of a tile with `valueTone`, plain on `--card`, in `--warning-on-wash`
(7.96 10.74 7.96 10.03 7.96 10.28 in house order), `--destructive-on-wash` (5.51 6.24 6.57 5.83 5.69
6.86, kingfisher light the thinnest) and `--success-on-wash` (7.68 11.76 7.68 10.98 7.68 11.26), all
enforced at 4.5:1. The info tone's value is the eighty-third (below) and the neutral tone's muted
value the tile's label entry, whose site names it. The badge stays beside the value and carries the word.
Figures are the gate's own, pair path, in all three themes and both dark preludes.

**Three pairs arrived with the calendar view**, the seventy-fourth to the seventy-sixth of
`pairs`, all on the 50% `--muted` wash a hovered event row takes: `--foreground`, the row's title,
over a card and over a popover (the "+n more" panel), 18.96 15.79 17.07 13.13 16.72 13.55 in house
order on both, graphite dark the thinnest; and `--muted-foreground`, the row's time, over a popover,
5.28 6.36 5.37 6.70 5.33 7.07, kingfisher light the thinnest. The time over a card is the
table row's entry, the forty-seventh, whose site names the calendar too, as do the date picker's
today ring, the stepper's `--primary` against a card (the now line), the `--info` against a card
entry (the info dot) and the state lines' dots. The wall layout (stage 22) draws no new pairing:
the entries it reads by (the badges, the muted text, the headings and titles, today's heading, the
rules, the today bar and the tone edges, all on `--card`) name it as a site. A bar's start edge, the tone role against the bar's own wash, has no spelling
(an indicator's ground is a bare role) and is in `docs/residuals.md`.

**Two pairs arrived with the PIN field's confirmation row**, the seventy-seventh and seventy-eighth of
`pairs`: the line that says the two codes match, `--success-on-wash` plain on the page and
plain on `--popover` (a dialog), both enforced at 4.5:1. In house order it reads 7.68 12.99 7.68
11.90 7.68 12.31 on the page and 7.68 11.76 7.68 10.98 7.68 11.26 on a popover, 7.68 in every light
mode. On a card it is the toned stat tile's entry, the seventy-third, whose site names the field
too; the mismatch message is plain `--destructive`, the entries on the page, a card and a popover,
whose sites name it. Figures are the gate's own, pair path, in all three themes and both dark
preludes.

**Four indicators arrived with the calendar's fix wave**, of which the fifty-eighth to the
sixtieth of `indicators` remain and the sixty-fifth took the fourth's place: the inset
`--ring` of a bar or an hour block on its own 10% tone wash over a card, success, warning and
danger, and info, enforced at 3:1 since the owner's palette decision of 2026-12-25 darkened noix
light's `--ring`. The info entry was a wash of `--primary` until the
info bars named the info roles; it is now a wash of `--info`, appended after the info roles'
entries, with the same figures because the shipped themes bind no info role. They are spelled the other way round
(the wash as the ink with `alpha` and `over`, the ring as the ground), because a ground is a bare
role and a ratio reads the same either way. In house order the info entry reads 7.89 9.80 8.21 5.50
3.55 6.36, and the four floors are 3.55, 3.57, 3.58 and 3.50, all **noix light** (2.85, 2.86, 2.87
and 2.81 before that theme's `--ring` was darkened). The same ring against the bare card (4.09), the
neutral bar's `--muted` (3.76) and a hovered row's 50% `--muted` wash (3.94) clears 3:1 and is no
entry of this family's. Figures are the gate's own, indicator path.

**Four pairs, four indicators and a set arrived with the info roles**, the seventy-ninth to the
eighty-second of `pairs` and the sixty-first to the sixty-fourth of `indicators` (the sixty-third to
the sixty-sixth when they arrived: two entries before them have since gone, above).
`roles` stays at 71: `--info`, `--info-foreground` and `--info-on-wash` are **optional** roles
(`optionalRoles`), which a theme may leave unbound and which then read as `--primary`,
`--primary-foreground` and `--primary-on-wash`; a theme that binds one binds all three under all
three selectors, or `theme:check` fails (the rule is per group since stage 22:
`--destructive-foreground` is an optional role in a group of its own, falling back to
`--background`, and so is `--sequential` since 2026-12-27, falling back to `--primary`). The
shipped themes bind none, so every figure here is its
primary twin's. The pairs, all enforced at 4.5:1: `--info-on-wash` on a 10% wash of `--info` over
the page (7.89 11.35 8.21 6.04 5.03 7.08 in house order), over a card and over a popover (7.89 9.80
8.21 5.50 5.03 6.36 on both), and `--info-foreground` on `--info` (9.34 9.63 9.65 6.23 5.79 6.05).
The indicators, all enforced at 3:1: `--info` against the page (9.34 13.38 9.65 7.00 5.79 8.21),
against a card and a popover (9.34 12.11 9.65 6.46 5.79 7.51 on both) and against the column (8.95
12.11 9.07 6.46 5.51 7.51). The set is the first of a new key, `sets`: `info-success` holds `--info`
and `--success` at 3:1 against `--card` and apart from each other by the series' own 0.09 in ΔEok
and under the three simulated dichromacies. For a theme that binds the info roles the distance
half is enforced at 0.09 in every vision, and `checkTheme` fails it below that. For a theme that
leaves them unbound, where info is its primary by fallback, the half is recorded rather than
enforced, because a primary is not chosen to stand apart from success. The shipped themes are that
case, recorded at 0.012 to 0.16: they read 0.013 to 0.159, under 0.09 in
noix light in every vision (0.076 0.071 0.072 0.013, normal, deuteranopia, protanopia,
tritanopia), under tritanopia in kingfisher dark (0.077) and noix dark (0.036), and under
deuteranopia in graphite dark (0.088). Binding info to a hue of its own is the owner's palette
decision. Figures are the gate's own, pair path for the pairs and indicator path for the
indicators, in all three themes and both dark preludes.

**One pair and one indicator followed, when the families moved onto the info roles**, the
eighty-third of `pairs` and the sixty-fifth of `indicators`. The pair is an info
stat tile's value, `--info-on-wash` plain on `--card`, enforced at 4.5:1: 9.34 12.12 9.65 6.46
5.79 7.51 in house order, noix light the thinnest, the reading of `--primary-on-wash` plain on a
card. The indicator is the calendar's info ring entry above, on a 10% wash of `--info`: 7.89 9.80
8.21 5.50 3.55 6.36, enforced at 3:1. Two primary entries were removed because no site drew
them any more: the status dot's active dot against the column and the calendar's info ring on a
`--primary` wash; every other primary entry an info site had named keeps a primary site and names
it. Figures are the gate's own, pair path for the pair and indicator path for the indicator.

**Two indicators arrived with the toast's warning and neutral kinds**, the sixty-sixth and
sixty-seventh of `indicators`, both enforced at 3:1: a warning toast's 4px edge and its
countdown bar, `--warning` against the toast's `--popover` panel (5.02 9.61 5.02 8.98 5.02 9.21 in
house order), and the same bar against its `--muted` track (4.60 8.11 4.60 7.75 4.61 7.94), light
the thinnest in every theme. Everything else the two kinds draw was an entry already and names the
toast as a site: the warning badge is the warning tone's wash over `--popover` (the twenty-second
of `pairs`, 6.94 at worst), the neutral badge `--foreground` on an opaque `--muted` (the
twenty-fourth, 12.18 at worst), and the neutral edge and bar are `--muted-foreground` against
`--popover` and against `--muted` (the forty-sixth and forty-fifth of `indicators`, 5.49 at worst
in kingfisher light and 5.03 at worst in kingfisher light). Figures are the gate's own, indicator path, in all three themes and
both dark preludes.

**One pair arrived with the copy field's grouped value**, the eighty-fourth of `pairs`:
the field's value inside a dialog, `--foreground` on its 40% `--muted` ground over `--popover`,
enforced at 4.5:1. A copy field can sit in a dialog, and no entry measured its ground over a
popover, only over the page and a card. In house order it reads 19.13 16.15 17.20 13.34 16.76
13.82, graphite dark the thinnest, the same figures as the entry over a card, because the shipped
themes bind `--popover` and `--card` to one value; a theme that parts them is measured on its own.
Figures are the gate's own, pair path, in all three themes and both dark preludes.

**One pair arrived with the QR code**, the eighty-fifth of `pairs`: the sentence the
`themed` placeholder prints when the code sits in a dialog, `--muted-foreground` on its 40%
`--muted` ground over `--popover`, enforced at 4.5:1. Over the page and a card that ground was an
entry already, the timer chip's. In house order it reads 5.32 6.50 5.41 6.80 5.34 7.21, kingfisher
light the thinnest, the timer chip's figures over a card for the reason the pair above gives. The
part's visually hidden loading sentence takes the same ink on that ground, so a contrast walk reads
it on a pair rather than in the page's ink. The code itself is two fixed colours and no entry, and
on the plate that sentence takes the module ink (ADR 0036). Figures are the gate's own, pair path, in
all three themes and both dark preludes.

**One pair arrived with the search select's action rows**, the eighty-sixth of `pairs`:
an action row's label and glyph, `--primary-on-wash` at weight 500, on the opaque `--muted` that
`hover:bg-muted` gives a row under the pointer, enforced at 4.5:1. It is drawn while the pointer
rests on an action row and the keyboard's highlight is on another row; the row the pointer moves
over becomes the highlighted one and then draws `--accent-foreground` on that `--muted`, the
pairing "The row under the pointer" above leaves to the owner. At rest the ink is plain on
`--popover`, the forty-ninth of `pairs`, whose site names the row. In house order it reads 8.57 10.23
8.84 5.58 5.32 6.47, noix light the thinnest. Figures are the gate's own, pair path, in all three
themes and both dark preludes.

**Six indicators arrived with the slider**, the sixty-eighth to the seventy-third of
`indicators`, all recorded and none enforced, because none of them carries a cue alone. The first is the
track against the page, `--muted` against `--background`, at 1.09 1.31 1.09 1.26 1.09 1.27 in house
order: a track is a faint tint of its ground, as the toast's is of its panel, and against a card it
is the skeleton's entry. The other four are the washes round a thumb, `--primary` at 15% under the
pointer and at 20% while it is dragged, over a card and over the page: 1.28 1.42 1.29 1.29 1.24 1.30
and 1.28 1.35 1.29 1.27 1.24 1.27 for the hover wash, 1.41 1.62 1.40 1.43 1.35 1.45 and 1.41 1.54
1.40 1.40 1.35 1.42 for the drag wash. The sixth is the marker's tick where it crosses the filled
part, once the value has passed the marker, `--muted-foreground` against `--primary`, at 1.97 1.75
1.72 1.11 1.05 1.01: the tick is the approved look and reaches past the track on both sides, where
it reads against the page or the card, so the cue survives on that part of it. Everything else the
slider reads by was an entry already and names it as a site: a thumb's 2px `--primary` edge against its own `--background` face, the page and a
card (5.79 at worst, noix light) and against the `--muted` track, which the filled part shares (the
twenty-seventh of `indicators`, 5.32 at worst, noix light); the marker and the step ticks,
`--muted-foreground` against the page and a card (5.49 at worst, kingfisher light) and the marker
against the track (5.03); an invalid thumb's `--destructive` edge against the page, a card (4.90)
and the track (4.50, kingfisher light); the value, `--foreground` on the page and on a card (15.29 and
14.11 at worst, graphite dark); and the end labels and the marker's caption, `--muted-foreground` on
the page and on a card (5.51 at worst, kingfisher light). Figures are the gate's own, indicator path
for the indicators and pair path for the pairs, in all three themes and both dark preludes. The
number field beside the track (`editable`, #242) adds no entry: its box, its ink, placeholder and
unit, its error and its rings are the field-ground, page, card and popover entries already there,
and each of the eighteen it reads by names `slider/` as a site.

**Three indicators arrived with the presence family**, the seventy-fourth to the seventy-sixth of
`indicators`, all enforced at 3:1: an `Avatar`'s badge on a hovered or current navigation
row, read against the row's `--sidebar-accent` fill, which the cut-out round the badge shows. In
house order `--success` (available) reads 5.03 7.86 4.71 7.52 4.84 7.70, `--warning` (away) 4.60
8.11 4.32 7.75 4.43 7.94 and `--destructive` (busy, in a meeting, do not disturb) 4.50 5.26 5.65
5.04 5.02 5.91, light the thinnest but in graphite for the danger badge. The unknown badge's hollow
ring on that fill is the rail count dot's `--muted-foreground` entry. Everything else the family
reads by was an entry already and names it as a site: the badge against the page, a card, the
column and a popover; the glyphs on their fills (`--success-foreground` on `--success`,
`--warning-foreground` on `--warning`, `--destructive-foreground` on a solid `--destructive`); the chip's words
on its 40% `--muted` wash over the page, a card and a popover; and the stack's counter,
`--foreground` on `--muted`. The badge against the face's gradient or a picture, the chip's dot on
its wash, and the chip over a sidebar have no spelling and are in `docs/residuals.md`. Figures are
the gate's own, indicator path, in all three themes and both dark preludes.

**Six pairs and nine indicators arrived with the month navigator**, the eighty-seventh to the
ninety-second of `pairs` and the seventy-seventh to the eighty-fifth of
`indicators`. The pairs, all enforced at 4.5:1, are a day's number where the family is drawn and the
date fields' panel was not measured: `--foreground` on `--popover` (19.79 17.17 17.80 14.11 17.39
14.59 in house order) and on `--sidebar` (18.96 17.17 16.74 14.11 16.55 14.59); a hovered day's
number on its 10% `--primary` wash over a card (16.72 13.88 15.15 12.02 15.10 12.35) and over a
sidebar (16.09 13.88 14.23 12.02 14.35 12.35); and a hovered chevron's glyph, `--primary` on that
wash over a card (7.89 9.80 8.21 5.50 5.03 6.36) and over a sidebar (7.59 9.80 7.71 5.50 4.78 6.36),
a glyph held to the text floor because the gate has no other shape for ink on a wash. Seven
indicators are enforced at 3:1: today's ring in dark, `--brand-alt-light`, against the column (7.28
at worst, noix dark) and against the shown range's `--muted` band (6.28); an info mark against the
band (`--info`, 5.32, noix light); a mark on the selected day, `--primary-foreground` against
`--primary` (5.79, noix light); and the inset focus ring, `--ring`, against a card and a popover
(4.09, noix light) and against the band (3.76, noix light). Two are
recorded: today's ring in light, `--brand-alt`, against the column at 2.91-5.79 and against the band
at 2.78-5.58, **under 3:1 in kingfisher light**, where the same ring reads 3.04 against a popover. It
is the date fields' panel's ring, which the approved page keeps as one decision with the panel's,
and the day's name and `aria-current` carry today, so it travels with the rung decisions below.
A selected today's ring is the fill's ink since the owner's decisions of 2026-12-25
(`MONTH_NAVIGATOR_DAY_TODAY_SELECTED`), drawn 2px in from the edge behind a strip of the fill so
the inset focus ring never covers it: `--primary-foreground` against `--primary`, the thirteenth
and fourteenth of `indicators`, enforced at 3:1 (5.79 at worst, noix light), where the orange read
1.05 to 3.08 against the fill in light and 1.03 to 1.53 in dark.
Everything else the family reads by was an entry already and names it as a site: the dots against a
card, a popover, the column and the band, the band against its three grounds, the weekday heads and
week numbers in `--muted-foreground`, and a banded day's `--foreground` on `--muted`. A dot on the
10% hover wash has no spelling (an indicator's ground is a bare role) and is in `docs/residuals.md`.
Figures are the gate's own, pair path for the pairs and indicator path for the indicators, in all
three themes and both dark preludes.

**Two pairs and four indicators arrived with the data table's cards**, the ninety-third and
ninety-fourth of `pairs` and the eighty-sixth to the eighty-ninth of
`indicators`. The pairs, enforced at 4.5:1, are a group's header, `--foreground` on the group
band's 5% `--primary` wash, over the page (18.21 17.70 16.44 14.28 16.21 15.00 in house order) and
over a card (18.21 15.50 16.44 13.01 16.21 13.51), graphite dark the thinnest; a table's group row
draws the same band, which no entry measured before. Two indicators are enforced at 3:1: a card's
outset focus ring, `--ring` against the page beyond its gap (9.34 13.38 9.65 7.00 4.09 8.21), and the
reload bar, `--primary` against its 20% `--primary` track over the page and over a card (6.64 8.66
6.87 5.00 4.30 5.78 and 6.64 7.46 6.87 4.53 4.30 5.18), noix light the thinnest, which a table's
progress row draws too. The fourth is a `flush` card's inset ring on the 50% `--muted` wash a
hovered, chosen or menu-open card takes, spelled the wash as the ink and the ring as the ground,
enforced at 3:1 and reading 8.95 11.14 9.25 6.02 3.94 6.97, noix light the thinnest; a
table's activatable row draws the same ring on the same wash, which the seventh kind of inset ring
below left unmeasured. **What it measures is the row's wash, not the card's.** The gate composites
the share in gamma sRGB, which is what a row's `bg-muted/50` draws; a card draws
`color-mix(in oklab, var(--muted) 50%, var(--card))`, which the gate cannot read, so for the card
the entry is a stand-in. By hand on the oklab mix, with the gate's maths and in house order, the ring
reads 8.95 11.27 9.23 6.04 3.91 7.04, 0.03 under the entry in noix light, and the field labels'
`--muted-foreground` 5.28 6.43 5.35 6.72 5.30 7.13 (the stat tile's hover figures, the same mix)
against the entry's 5.28 6.36 5.37 6.70 5.33 7.07, kingfisher light the thinnest in both. The `flush` card's ring at rest is the `--ring` against `--card` entry,
whose site names it. Everything else a card reads by was an entry already: the title and values
in `--foreground` on a card, the field labels and the empty dash in `--muted-foreground` on a card,
the badges' tones on a card, a card's 50% `--muted` wash under the muted text (the row's sRGB
entry standing in for the card's oklab mix, as above), the panel's 40%
`--muted` wash over a card, and the box and kebab as the table draws them. A badge on a card's wash
is a wash over a wash and has no spelling (`docs/residuals.md`). Figures are the gate's own, pair
path for the pairs and indicator path for the indicators, in all three themes and both dark
preludes.

**Four pairs and one indicator arrived with the list-detail frame**, the ninety-fifth to the
ninety-eighth of `pairs` and the ninetieth of `indicators`, for the list rows its
approved page draws, which are the table's body rows: the frame draws neither, and the entries name
`table/TableRow.vue`. The pairs are a badge's tone wash over a chosen row's opaque `--muted`
(`data-[state=selected]:bg-muted`), which no badge entry covered: info 7.26 8.03 7.55 4.71 4.64
5.41 in house order, success 6.13 8.21 6.16 7.78 6.13 7.91 and warning 6.40 7.40 6.40 7.05 6.41
7.27, and danger 4.99 4.60 5.13 5.33 5.39 5.08, all enforced at 4.5:1. The danger badge read 4.26
4.60 5.13 4.39 4.48 5.08 and was recorded until the owner's palette decision of 2026-12-25 deepened
the danger wash ink; kingfisher dark, 4.60, is now its thinnest. The
indicator is the table row's inset ring on the 50% `--muted` wash a hovered row takes over the page,
spelled the wash as the ink and the ring as the ground: 8.95 12.00 9.25 6.32 3.94 7.42, enforced
at 3:1, noix light the thinnest. The same ring on a chosen row's opaque `--muted` is the month
navigator's `--ring` against `--muted` entry (3.76 at worst), whose site names the row. What the
frame itself draws was an entry already and names it: the rule between the panes (`--border`
against the page, recorded at 1.26-1.57), the separator's grip (`--muted-foreground` against the
page, 5.49), its focus ring and its hovered rule (`--ring` against the page, 4.09), and the back
control (`--muted-foreground` on the page, 5.51, and `--foreground` under the pointer), and the
skip link (`--primary-on-wash` plain on its own `--background`, 5.79). A badge on a
hovered row's 50% wash is a wash over a wash and has no spelling (`docs/residuals.md`). Figures are
the gate's own, pair path for the pairs and indicator path for the indicator, in all three themes
and both dark preludes.

**Four pairs and four indicators arrived with the recipient field**, the ninety-ninth to the
hundred-and-second of `pairs` and the ninety-first to the ninety-fourth of `indicators`, all
enforced, for the chips that carry no fill of their own and so sit on the field box's ground:
transparent in light (`mix` and `alpha` 0, `modes.light`) and a 30% wash of `--input` in dark,
over the page and over a card. The pairs are the typed text and an unknown chip's label and at
glyph, `--foreground` on that ground, 19.79 17.49 17.80 13.62 17.39 13.85 in house order over the
page and 19.79 15.24 17.80 12.67 17.39 12.75 over a card, graphite dark the thinnest; and an
invalid chip's label and alert glyph, `--destructive` on it, 4.90 6.36 6.57 5.63 5.69 6.51 over
the page and 4.90 5.54 6.57 5.24 5.69 5.99 over a card, kingfisher light the thinnest. The
indicators are an unknown chip's 1px dashed `--muted-foreground` edge, 5.51 7.04 5.60 6.95 5.54
7.23 over the page and 5.51 6.14 5.60 6.46 5.54 6.65 over a card (kingfisher light the thinnest),
and an invalid chip's 1px `--destructive` edge, with the invalid label's figures, all four spelled
the wash as the ink and the edge as the ground, as the calendar's ring entries are. Everything else
the field reads by was an entry already and names it as a site: a known and a group chip on the
opaque `--muted`, the status line, the address tooltip, the box's edges and rings, the duplicate's
`--warning` ring, the suggestion rows on `--popover`, `--accent` and the quick-create washes, and
the highlighted row's ring, enforced since 2026-12-25 (3.61 at worst, noix light). A dragged chip's drop bar arrived later, with the group
of fields (below). Figures are the gate's own, pair path for the pairs and indicator path for
the indicators, in all three themes and both dark preludes.

**Two pairs and five indicators arrived with the tree navigation**, the hundred-and-third and
hundred-and-fourth of `pairs` and the ninety-fifth to the ninety-ninth of `indicators`, for the drop
mark a row takes while something dragged from elsewhere is over it and the row accepts it: a 10%
`--primary` wash over `--sidebar` inside a 2px dashed `--primary` edge drawn inset
(`TREE_NAV_ROW_DROP`). The pairs, enforced at 4.5:1, are a marked row's name,
`--sidebar-foreground` on that wash, 16.09 13.88 14.23 12.02 14.35 12.35 in house order, graphite
dark the thinnest, and the current row's name while it is marked, `--primary-on-wash` on it, 7.59
9.80 7.71 5.50 4.78 6.36, noix light the thinnest. They share their figures with the month
navigator's `--foreground` and `--primary` on the same wash over a sidebar, because the shipped
themes bind those inks to the same values on that ground; the spellings differ, so they are entries
of their own. Three indicators are enforced at 3:1: the dashed edge's outer side, `--primary`
against `--sidebar`, 8.95 12.11 9.07 6.46 5.51 7.51, and its inner side, the wash spelled as the ink
and the edge as the ground, as the calendar's ring entries are, 7.59 9.80 7.71 5.50 4.78 6.36, noix
light the thinnest of both, and the inset focus ring on a marked row, the wash against `--ring`,
7.59 9.80 7.71 5.50 3.38 6.36, recorded with 2.71 in noix light until the owner's palette decision
of 2026-12-25 darkened that theme's `--ring`. Two are recorded: the wash alone against the column,
1.15-1.24, because the enforced edge is what carries the mark, and the neutral count's `--muted` fill against a filled row's
`--sidebar-accent`, 1.00-1.07, which `NavItem` draws too and nothing measured, the number inside it
being the content. Everything else the tree reads by was an entry already and names it as a site:
the navigation row's inks on the column and on `--sidebar-accent`, its focus ring on both, the bar,
the guide line, the row fill, the counts and the rail's marks, the section heading on the column
and under the pointer, the chevron and the kebab (`--muted-foreground` against the column and a
filled row), and the full-name tooltip. Figures are the gate's own, pair path for the pairs and
indicator path for the indicators, in all three themes and both dark preludes.

**One more family, and no new entry, arrived with the meter.** A meter's track is `--muted`
against the page, a card and a popover; its fill is `--primary` by default, or a state tone's dot
fill (`--info`, `--success`, `--warning`, `--destructive`, `--muted-foreground`), against that
`--muted` track and against the page, a card and a popover; its label and value take the host's ink,
`--foreground` on the page, `--card-foreground` on a card and `--popover-foreground` on a popover,
and its share and the list's total are `--muted-foreground` on all three; and the
leading mark is the neutral badge, `--foreground` on `--muted`. Every one of those was an entry
already, and each names the meter as a site. A fill in a role the caller names is the caller's to
measure, as the sparkline's is: the series roles are reachable only through `role`, and against the
track `--series-1` is under 3:1 in graphite dark (2.92) and noix dark (2.99), while kingfisher dark
clears it at 3.05, and `--series-5` reads 2.77 in every light mode (`docs/residuals.md`, "Meter"). Figures are
the gate's own maths, indicator path, in all three themes and both dark preludes.

**One pair and three indicators arrived with the numeric keypad**, the hundred-and-fifth of
`pairs` and the hundredth to the hundred-and-second of `indicators`, all enforced. The pair is a
digit and the backspace glyph on a key inside a dialog, `--foreground` on the outline key's ground:
`--background` in light (the entry's light override reads it) and a 30% `--input` wash over
`--popover` in dark, 19.79 15.24 17.80 12.67 17.39 12.75 in house order, graphite dark the
thinnest, the card's figures because the shipped themes bind `--popover` to `--card`. The three
indicators are the press feedback itself, a pressed key's `--foreground` fill read against the page
(19.80 18.96 17.80 15.29 17.39 15.95), a card and a popover (19.80 17.16 17.80 14.11 17.39 14.59 on
both) beyond the 12px gap, enforced at 3:1, graphite dark the thinnest. The dark hover, `--foreground`
on a 50% `--input` wash, is drawn by every outline button and is not an entry. A key's resting edge
is the outline button's recorded `--border` (light) and `--input` (dark) edge, under 3:1 as on every
outline button, and the digit carries the key. Everything else the pad reads by was an entry
already and names it as a site: a key's digit on its ground over the page and over a card (the
recipient field's entries), a hovered key's digit on `--muted` in light, a pressed key's digit or
word, `--background` on `--foreground`, OK's word and its busy spinner (`--primary-foreground` on
and against `--primary`), OK's `--primary` shape and a key's focus ring against the page, a card and
a popover. Figures are the gate's own, pair path for the pair and indicator path for the
indicators, in all three themes and both dark preludes.

**No entry arrived with the IP field and the web address field** (`IpField`, `WebAddressField`).
Their boxes, placeholders, adornments and buttons stand on the field ground's entries, their lines
and refusals on the plain inks over the page, a card and a popover, the IP field's table on the 40%
`--muted` wash, and its list of sizes is a menu. Each of those entries names them as a site. Not
measured, as for the cron field's button: the two buttons' inset `--ring` on the dark field ground.

**No pair of its own arrived with the location field.** Its boxes' short names, degree sign and
placeholder in the map dialog are the hundred-and-sixth entry, the recurrence field's
`--muted-foreground` on the field box's ground over `--popover`, whose site names the field. The
typed numbers on that ground take the panel's inherited `--popover-foreground`: in light that is
the `--popover-foreground` on `--popover` entry, and in dark the numeric keypad's entry, whose
ground is the same 30% wash over the panel but whose ink is `--foreground`, the same value in every
shipped theme and both modes (a theme that parts the two is not measured there). A refusal's
message in the dialog sits on the bare panel, so it is the plain `--destructive` on `--popover`
entry. All three name the field and the address field, whose dialog inputs (an `Input`:
transparent, and `dark:bg-input/30`) draw the same ground. Everything else the field reads by was
an entry already: the boxes on the page and a card (the field-ground entries), the status line and
the hint in `--muted-foreground` on the page, a card and a popover, a failed locate in
`--destructive` on them, the buttons, the boxes' resting `--muted-foreground` edge, the invalid edge
and the focus ring. Figures are the gate's own, pair path, in all three themes and both dark
preludes.

**One more family, and no new entry, arrived with the location map.** Its ground is imagery, which
no theme binds, so it is drawn for a bound that holds over any tile rather than measured against
one: the pin's two-tone edge (a `--foreground` hairline outside a `--background` edge round a
`--primary` body) reads at least 3.91 against whatever is under it, and the attribution's
`--foreground` on its 85% `--background` plate at least 9.77, both by hand on the approved page and
by no entry. What it draws on a role was an entry already and names it as a site: a zoom button's
glyph on the opaque `--background` plate, the twenty-eighth of `pairs` (15.29 at worst, graphite dark);
the loading and failed lines, `--foreground` on the box's `--muted`, the neutral tone's
twenty-fourth (12.18, graphite dark), which a hovered zoom button draws in light too; the line above
an empty map in the field's dialog, `--muted-foreground` on `--popover`, the forty-first (5.51,
kingfisher light); the box's resting `--border` edge against the page and the panel, the third and
forty-seventh of `indicators` (recorded); the box's outset ring against the page and the panel,
the eighty-sixth and eighty-fourth (4.09 at worst, noix light); and a zoom button's or an
attribution link's outset ring on its inner side, against its own `--background` gap, the
eighty-sixth again. The box clips (`overflow-hidden`), and both stay clear of it: the zoom plate
sits 8px in from the box's edges and the attribution keeps 4px of padding below its links, which
is the 4px a ring and its gap ask for. Not measured: those two rings on their outer side, where they
sit on the plate or on tiles, the zoom plate's outline against tiles, and a hovered zoom button's
dark fill, the outline button's unmeasured hover. A zoom button at the end of the range keeps its
tab stop and halves its glyph's ink (`aria-disabled`), which is under every floor, as a faded
control is, and no entry. Figures are the gate's own, in all three themes and both dark preludes,
where an entry holds them.

**The progress bar arrived with no entry either**: it draws the meter's track, fills, label, readout
and share on the same grounds, and every entry that names the meter's part names the progress bar's.

**One more family, and no new entry, arrived with the point map.** Its markers stand on imagery,
as the location map's pin does, so each is drawn inside the pin's two-tone edge (3.91 at least over
any tile) and its body is read against that `--background` edge: the five state bodies are the
status dot's entries against the page (4.90 at worst, the danger body in kingfisher light), the
untoned body the stepper's `--primary` against the page, and each glyph, `--background` on its
body, the same reading the other way round. The danger body's glyph stays on `--background` when
a theme binds `--destructive-foreground`, because one glyph string serves every tone
(`docs/residuals.md`, "The solid destructive ink"). A colour tone's body is the derived mark core measures
at run time. The focus ring is the recipe's against its gap (4.09, noix light); the popup is the
panel's look on `--popover`, its title, status words, link, ring and status dots all entries already;
the empty plate is `--foreground` on `--background` (15.29, graphite dark). Every one names the
family as a site.

**Four indicators arrived with the task tray**, the hundred-and-third to the hundred-and-sixth
of `indicators`, all enforced at 3:1 and read against `--accent`, the fill the tray's trigger
takes under the pointer and while its panel is open: the summary bar's fill once every task is done
(`--success`, 5.03 7.86 4.80 6.93 4.84 7.04 in house order), once one of them carries the warning
tone (`--warning`, 4.60 8.11 4.40 7.14 4.43 7.26) and once a task failed (`--destructive`, 4.50 5.26
5.75 4.64 5.02 5.40), and a row action's glyph under the pointer on that fill (`--foreground`, 18.15
14.48 15.58 11.22 15.35 11.50), graphite light and graphite dark the thinnest. Everything else the
task list and the tray read by was an entry already and names them as a site: the inks on
`--popover`, the failure count's `--destructive-foreground` on a solid `--destructive`, the trigger's
`--foreground` on `--accent`, `--primary` and `--muted-foreground` against `--accent`,
`--muted-foreground` against `--popover`, `--ring` against the page and a popover, and `--ring`
against `--accent` (3.61 at worst, noix light). The summary bar's
`--muted` track on the trigger's `--accent` is no entry (`docs/residuals.md`). Figures are the
gate's own, indicator path, in all three themes and both dark preludes.

**Two indicators arrived with the message list**, the hundred-and-seventh and hundred-and-eighth
of `indicators`, both enforced at 3:1 and spelled the wash as the ink and the shape as the ground,
as the calendar's ring entries are, because an indicator's ground is a bare role: the unread dot and
a checked box on a hovered or checked row, `--primary` against the row's 50% `--muted` wash over the
page (8.95 12.00 9.25 6.32 5.57 7.42 in house order, noix light the thinnest), and the flag star on
that wash, `--warning` (4.81 9.53 4.81 8.78 4.83 9.10, kingfisher and graphite light the thinnest).
Everything else a row reads by was an entry already and names the family as a site: the sender and
subject in `--foreground` on the page and on the wash, the muted inks on the page and on the wash
(5.28 at worst, kingfisher light, where the empty box's edge is the same composite held to the text
floor), every ink of the active row turned `--foreground` on its opaque `--muted` (the neutral
tone's entry, because `--muted-foreground` there read 4.34 in kingfisher light, 5.05 since
2026-12-25), the active row's
3px `--primary` bar, its dot and its checked box against `--muted`, the dot, the box, the empty
box's edge and the star against the page, the star and the empty box against `--muted`, the active
row's inset focus ring (`--ring` against `--muted`, 3.76 at worst, noix light), the buttons' outset
ring against the page, the row rule and the thread count's `--border` ring (recorded), and the
active fill and the skeleton's `--muted` against the page (recorded). Not measured: a face's
initials on its gradient, which are the presence family's and measured by hand there, and the drag
preview, which is not built. Figures are the gate's own, indicator path, in all three themes and
both dark preludes.

**Three indicators arrived with the dashboard grid**, the hundred-and-ninth to the
hundred-and-eleventh of `indicators`, all read on the column guides its edit mode draws: a 40%
`--muted` wash over the page, the board tray's, spelled the wash as the ink and the edge as the
ground, as the calendar's ring entries are, because a ground is a bare role. The first is the
guide itself against the page, 1.03 1.08 1.03 1.08 1.04 1.08 in house order, recorded at 1.03-1.08
and not enforced: a guide is a faint tint of the page by design, and the slot, the lifted edge and
the handles carry every cue. The second is the lifted widget's 2px `--primary` edge and the drop
slot's dashed edge where they cross a guide, enforced at 3:1, 9.03 12.34 9.32 6.46 5.58 7.59,
noix light the thinnest. The third is a handle's outset focus ring where it reaches past the
widget onto a guide, `--ring`, enforced at 3:1, 9.03 12.34 9.32 6.46 3.94 7.59, noix light the
thinnest. No pair arrived: the edit
strip keeps the panel's `--popover` ground, whose pairings were entries already, and everything else
the grid reads by names it as a site (the lifted edge and the slot against the page and a card,
the grip against `--popover`, the resize glyph against a card, the rings against the page, a card
and a popover, the hint bar's keycaps, the size readout, the muted words on the page and on the
guides' wash, and the empty box's recorded `--border` edge). Figures are the gate's own, indicator
path, in all three themes and both dark preludes.

**No new entry arrived with the dashboard grid's strip laid over a widget** (#342, `strip="over"`). The widget's label in it is `--popover-foreground` on `--popover`, the sixty-eighth of `pairs` (14.11 at worst, graphite dark), whose site names it; the grip, the caller's buttons and the strip's edge are the strip's above a widget, and the item takes `isolate`, so a strip never paints over a carried widget.

**Five indicators arrived with the line chart's area**, the hundred-and-twelfth to the
hundred-and-sixteenth of `indicators`, all recorded and none enforced: each series' 10% wash over a
card, read against the card, one entry per role. In house order `--series-1` reads 1.24 1.10 1.23
1.10 1.23 1.09, `--series-2` 1.19 1.14 1.19 1.15 1.19 1.14, `--series-3` 1.16 1.19 1.16 1.20 1.16
1.20, `--series-4` 1.13 1.23 1.13 1.25 1.13 1.24 and `--series-5` 1.10 1.29 1.10 1.31 1.10 1.30. An
area is a faint tint of its ground by design, and the entries are there to catch a theme that moves
the card until a wash vanishes or becomes a colour of its own. Every line drawn over a wash keeps
the ground its entry measures, by its casing of the ground: the series lines (the `series` entry),
the threshold lines (the thirty-fifth and thirty-sixth of `indicators`) and the crosshair (the
thirty-ninth); the threshold labels keep theirs by their plates (the fifty-first, fifty-second and
twenty-sixth of `pairs`), and a warning or danger label the plugin flips off its band, which then
sits on the bare card, by the seventy-first and seventy-second (`--warning-on-wash` and
`--destructive-on-wash` plain on `--card`), whose sites name it. Not measured: a wash in a caller's `role`, a wash over another ground,
and four or five overlapping washes. The stacked chart's readout, which arrived beside it, is the
sixty-eighth of `pairs`, whose site now names it, with the `series` entry for its swatches, and the
rule above its total the forty-seventh of `indicators` (recorded). The swatches sit on the readout's
`--popover` while the `series` entry is read against `--card`; the shipped themes bind the two to one
value, and a theme that parts them is not measured. Both plots' outset focus ring is the
eighty-third of `indicators`, `--ring` against `--card`, whose site names them. Figures are the gate's own, indicator path, in all
three themes and both dark preludes.
**Six indicators arrived with the data table's drop mark**, the hundred-and-seventeenth to the
hundred-and-twenty-second of `indicators`, ahead of the code that draws them: the tree navigation's
drop entries over `--sidebar`, restated over the page and over a card, for the mark a row takes
while something dragged is over it and the row takes it, a 10% `--primary` wash inside a 2px dashed
`--primary` edge, which a breadcrumb draws over the page too. Two are enforced at 3:1: the edge's
inner side, the wash spelled as the ink and the edge as the ground, over the page (7.89 11.35 8.21
6.04 5.03 7.08 in house order) and over a card (7.89 9.80 8.21 5.50 5.03 6.36), noix light the
thinnest. Two more are enforced at 3:1 since the owner's palette decision of 2026-12-25 darkened
noix light's `--ring`: an activatable row's inset focus ring on a marked row, the wash against
`--ring`, over the page (7.89 11.35 8.21 6.04 3.55 7.08) and over a card (7.89 9.80 8.21 5.50 3.55
6.36), where noix light read 2.85 before. Two are recorded: the wash alone against the page,
1.15-1.18, and against a card, 1.15-1.24, because the enforced edge carries the mark. The card's ring entry has the figures of the calendar's info ring and is a `--primary` twin
of it rather than a site there, so that a theme that binds `--info` does not move it. No pair
arrived: a marked row's cells are `--foreground` on the 10% `--primary` wash over the page and over
a card, the rich editor's and the month navigator's entries, the edge's outer side is `--primary`
against the page and a card, the stepper's entries, and the drag preview's count and words are
`--primary-foreground` on `--primary` and `--popover-foreground` on `--popover`; their sites name
the family. Figures are the gate's own, indicator path, in all three themes and both dark preludes.

**One more family, and no new entry, arrived with the drop area.** Its 2px dashed edge is
`--primary` against the page and a card, the stepper's entries (5.79 at worst, noix light), and
its refused edge `--muted-foreground` against the page and a card, the radio circle's (5.49,
kingfisher light). Its message panel is `--popover`: the headline is `--foreground` on it (14.11,
graphite dark), the hint and the count of files read `--muted-foreground` on it (5.51), the upload
glyph `--primary-on-wash` on its 10% `--primary` tile over it, the refused panel's glyph
`--destructive` against it (4.90) and the lock `--muted-foreground` against it (5.49). The refusal
lines under the area are `--destructive` on the page and on a card (4.90, kingfisher light). Every
one of those was an entry already, and each names the drop area as a site. The caller's region
under the edge is the caller's.

**No new entry arrived with the data table's totals row** (`footerCells`, `footer-cell:<key>`). Its cells draw `--foreground` on the shipped `TableFooter`'s 50% `--muted` ground, over the page (the sixty-second of `pairs`, 13.79 at worst, graphite dark) and over a card (the seventy-fourth, 13.13 at worst, graphite dark), whose sites name it; a caller's `--muted-foreground` inside a cell is the forty-sixth and forty-seventh (5.28 at worst, kingfisher light). The row takes no hover wash and no wash while a control in it is open (`has-aria-expanded:`), because a wash over the footer's would be a ground no entry measures, and under `flush` its empty actions cell is pinned on the head's opaque mix (`PINNED_CELL_WASH`), on which nothing is read.

**Six indicators arrived with the calendar's editing**, the hundred-and-twenty-third to the
hundred-and-twenty-eighth of `indicators`. Four are the 2px `--primary` ring (`CALENDAR_LIFTED`) of
the copy a pointer drag draws of a block (`CALENDAR_COPY`), on its 10% tone wash over the copy's
card, spelled the wash as the ink and the ring as the ground, as the calendar's ring entries are,
and enforced at 3:1: in house order success reads 8.14 10.14 8.41 5.35 5.05 6.22, warning 8.15 10.03
8.44 5.32 5.07 6.23, danger 7.84 10.66 8.18 5.64 4.96 6.44 and info 7.89 9.80 8.21 5.50 5.03 6.36,
noix light the thinnest of each. The neutral block's ring is the `--primary` against `--muted`
entry. Two are the mark a range of empty time takes while it is marked (`CALENDAR_MARK`), the tree
row's drop mark over a card: its 2px dashed `--primary` edge on its own 10% `--primary` wash,
enforced at 3:1 with the info figures, and the wash against the card, 1.18 1.24 1.18 1.17 1.15 1.18,
recorded at 1.15-1.24 and not enforced, because the edge carries the mark. The mark's time and words
are `--foreground` on that wash, the month navigator's entry over a card (12.02 at worst, graphite
dark), whose site names the calendar. The lift ring on a caller's colour or custom tone has no
spelling and is measured by hand only (`docs/residuals.md`). Figures are the gate's own, indicator
path, in all three themes and both dark preludes.

**One pair arrived with the recurrence field**, the hundred-and-sixth of `pairs`, enforced at
4.5:1: the last date's placeholder and glyph in its builder dialog, `--muted-foreground` on the field
box's ground over the dialog's `--popover` panel, transparent in light (`mix` 0, `modes.light`) and a
30% wash of `--input` in dark, 5.51 6.14 5.60 6.46 5.54 6.65 in house order, kingfisher light the
thinnest. A field inside a dialog was measured over the page and a card only, and in dark no entry
held the secondary ink on that wash. The typed fields' `--foreground` needed no entry of its own: in
light it is plain `--foreground` on `--popover`, the eighty-seventh, and in dark the numeric keypad's
reading, the hundred-and-fifth, whose site also names the builder's outline Cancel button; both
name the field, and the cron field's builder, which draws the same fields, is a site of all three.
The builder's sentence is the copy field's `--foreground` on a 40% `--muted` wash over a popover, the
eighty-fourth. The same entry holds the location field's boxes in its map dialog (their short names, degree
sign and placeholder) and the address field's dialog inputs, which draw the same ground; its site
names all four. Figures are the gate's own, pair path, in all three themes and both dark preludes.

**One more family, and no new entry, arrived with the message reader.** Its header draws
`--foreground`, `--muted-foreground` and the toggle's `--primary-on-wash` plain on the page (and on a
card, where a caller puts it), and the outset ring against the page; its actions' hover in light and
its neutral banner are `--foreground` on `--muted`, with that ring against `--muted` (3.76 at worst,
noix light), a `--border` edge against `--muted` and a `--muted` fill, all recorded or
enforced already; and inside a frame that follows the mode, the base style draws the same inks, a link's
ring against the page (4.09 at worst, noix light) and a blocked picture's alt text on a 40% `--muted`
wash (5.32 at worst, kingfisher light). Every one names the family as a site. On paper (a coloured mail
in dark mode) the family takes the theme's light roles over its light `--background`, so the light
figures are its figures; where no light rule can be read it takes core's `MESSAGE_PAPER_ROLES`, fixed
values on white (ink 17.40, link and ring 6.39, muted text 7.00), which no entry measures because no
theme binds them. Measured by nothing: everything inside a mail that sets its own colours, the
face's initials (the presence family's hand measurement), and the buttons' dark hovers, washes the
contract has no entry for, as on every outline and ghost button. The banner's
info and warning tones were rejected because the ring read 2.85 and 2.87 on their washes in noix
light, which no entry measures; since that theme's `--ring` was darkened on 2026-12-25 it reads 3.55
and 3.58 there, and the banner has not been revisited.

**Three pairs and two indicators arrived with the availability grid**, the hundred-and-seventh to the
hundred-and-ninth of `pairs` and the hundred-and-twenty-ninth and hundred-and-thirtieth of
`indicators`. A busy block is its tone's dot fill at full strength rather than a wash, because a block narrower than 28px of text room (40px, 57px with the out-of-office glyph, at 56px or 40px an hour or a caller's `hourWidth`) carries no text and the fill has to carry it alone; so its title, or "Busy", is
`--card` on the neutral fill, `--muted-foreground`, enforced at 4.5:1 (5.49 6.93 5.60 7.20 5.54
7.61 in house order, kingfisher light the thinnest), the first entry whose ink is `--card`. A
tentative block's title is `--foreground` on the darker stripe of its 35% `--muted-foreground`
hatch, over a card (12.08 8.90 10.89 6.95 10.62 7.09) and over `--muted` where the translucent
hatch lies outside working hours (11.35 7.60 10.14 6.15 9.92 6.21), both enforced, graphite dark the
thinnest. The indicators are the suggestion's 1.5px dashed `--success` outline at the head band, on
its own 10% `--success` wash over a card, spelled the wash as the ink and the outline as the ground,
as the calendar's ring entries are, enforced at 3:1 (4.78 7.80 4.78 7.21 4.78 7.40), and the hatch's
stripes against the card, recorded at 1.57-2.06 and not enforced, because the dashed edge at full
strength carries the block. Everything else the grid reads by was an entry already and names it as a
site: the names, hour labels and toolbar inks on a card and on the page, a toned block's foreground
on its fill, the head band's `--primary-on-wash` and the suggestion's `--success-on-wash` on their
10% washes over a card, the suggestion line on the page, the no-permission words on the 40% `--muted`
band, an error row's `--destructive` and its "Try again", the tooltip, the fills, edges and outlines
against a card and against `--muted`, the range's `--primary` edges and the now line read across
their 1px `--card` gap, a handle's edge and its invalid edge against its own face, the outset focus
ring against a card, and the recorded hour lines, row rules and off-hours `--muted`. Avoided on
purpose, and so no entry: the range's edge without its gap (1.01 against a busy block in noix dark),
secondary ink on the range's wash (4.00, 4.65 since kingfisher light's ink moved on 2026-12-25),
and an inset ring on that wash (2.85, 3.55 since noix light's `--ring` moved). Not measured: a
consumer's `{ wash, ink }` or colour tone, the caller's to measure, and the presence face's gradient,
the presence family's. Figures are the gate's own, pair path for the pairs and indicator path for the
indicators, in all three themes and both dark preludes.

**The warning button's hover is a solid `--warning` under `--warning-foreground`** since stage
18, the fifth of `pairs`, whose site names the button: 5.02 in every light mode and 9.95 in every dark
one. Its three hover entries, `--warning-on-wash` on a 20% wash of `--warning` (30% in dark) over
the page, a card and a popover, were removed with the destructive hover's two, because the hover no
longer draws them. Its rest state is no new entry: a 10% `--warning` wash under `--warning-on-wash`
over the page, a card and a popover are the warning tone's entries, the third, fourth and
twenty-second of `pairs`, whose sites name the button (6.94 at worst, kingfisher light). A reason's
fade, `bg-warning/5` under the ink at half strength with no hover, is no entry, as for every
variant. Figures are the gate's own, pair path, in all three themes and both dark preludes.

**One pair and two indicators arrived with the solid destructive button**, the hundred-and-tenth of
`pairs` and the hundred-and-thirty-seventh and hundred-and-thirty-eighth of `indicators`, all
enforced. The pair is the hovered solid button's label, `--destructive-foreground` on a 10% `--foreground` wash
over `--destructive`, at 4.5:1: 5.81 7.52 7.45 6.83 6.54 8.04 in house order, kingfisher light the
thinnest. The indicators are that hovered fill against the page (the same figures) and against a
panel's `--popover` (5.81 6.81 7.45 6.31 6.54 7.35), at 3:1. The button draws the mix in sRGB with
`--destructive` first, so a browser without `color-mix()` keeps the resting fill. Its rest is the
urgent count's pair, `--destructive-foreground` on a solid `--destructive` (4.90 at worst, kingfisher light),
whose site names it, and the wash variant's hover is that rest. Figures are the gate's own, pair
path for the pair and indicator path for the indicators, in all three themes and both dark
preludes.

**Two indicators arrived with the chat family**, the hundred-and-thirty-first and
hundred-and-thirty-second of `indicators`, both enforced at 3:1 and spelled the wash as the ink and the
badge as the ground, as the message list's entries are: a presence badge on a hovered conversation
row, whose cut shows the row's 50% `--muted` wash over the page, against `--success` (available,
5.25 9.24 5.26 8.51 5.27 8.83 in house order) and against `--destructive` (busy, in a meeting or do
not disturb, 4.70 6.18 6.30 5.70 5.47 6.78), kingfisher light the thinnest of both. The page counted
five new entries; two were the message list's, which landed first (the 50% wash against `--primary`,
the count on a hovered row, and against `--warning`, the away badge), and the third, the composer's
footer ring on its 40% `--muted` wash, is the dashboard grid's guide ring entry, the
hundred-and-eleventh; all three name the family as a site. Everything else the family reads by was
an entry already and names it: the inks on the page, on the row's 50% wash and on the active row's
opaque `--muted` (whose muted inks switch to `--foreground`, because `--muted-foreground` there
read 4.34 in kingfisher light, 5.05 since 2026-12-25), the count's `--primary-foreground` on `--primary`, the "New"
divider's `--primary-on-wash` word and `--primary` rule, the mention washes (the info wash for
someone else, the warning wash for the reader), `--destructive` on the page, the jump pill's
`--background` on `--foreground`, the toolbar's inks on `--popover`, the composer bar's and
footer's inks on their 40% wash, the badges against the page and against `--muted`, the own edge
against the page, the quote's `--muted-foreground` edge, and the rings against the page, `--muted`
and `--popover` (3.76 at worst, the active row's inset ring in noix light), and the mention list's
highlighted row's ring, the rich editor's own `--ring` against `--accent` (3.61 at worst, noix
light). Not measured: emoji, which are colour pictures; a face's initials (the presence family's
hand measurement); and the pairings inside the caller's heads. Figures
are the gate's own, indicator path, in all three themes and both dark preludes.

**Two indicators arrived with the recipient field's group**, the hundred-and-thirty-third and
hundred-and-thirty-fourth of `indicators`, both enforced at 3:1: the 2px `--primary` drop bar a
field draws among its chips while a dragged chip would land there (`RECIPIENT_DROP`), on the field
box's ground over the page and over a card, spelled the wash as the ink and the bar as the ground,
as the chip edge entries above are. In house order it reads 9.34 12.34 9.65 6.24 5.79 7.13 over the
page and 9.34 10.75 9.65 5.81 5.79 6.56 over a card, noix light the thinnest. Everything else the
drag and the members panel read by was an entry already and names the field as a site: the target
field's 1px `--primary` edge and the dragged copy's 2px `--primary` ring against the page and a
card (the stepper's entries) and against a chip's `--muted` fill, the dashed `--border` outline a
dragged chip leaves (recorded, under 3:1, because the copy under the pointer carries the chip), and
the members panel's name in `--foreground`, and heading, address and status lines in
`--muted-foreground`, on `--popover`. The target takes no wash, so nothing is read on one. Figures
are the gate's own, indicator path, in all three themes and both dark preludes.

**One indicator arrived with the tree navigation's moving rows**, the hundred-and-thirty-fifth of
`indicators`, enforced at 3:1: the 2px inset `--primary` edge of a row the keyboard carries
(`TREE_NAV_ROW_LIFTED`), against the `--sidebar-accent` fill the row takes while it is current,
hovered or holds its menu, 8.56 10.22 8.29 5.58 5.11 6.47 in house order, noix light the thinnest.
The inset focus ring paints over that edge while the row holds the focus, so the edge is what is
left once the focus moves on. Everything else the move reads by was an entry already, and the tree
navigation's drop entries name it as a site: the same edge on a resting row and round the copy a
pointer drags (`bg-sidebar`), and the drop line between two rows, are `--primary` against
`--sidebar` (the ninety-fifth, 5.51 at worst, noix light); the "into" mark is the drop mark
itself; the hint bar's words are `--muted-foreground` on the column. The ghost a pointer leaves
behind is the row at 40%, which is what a carried place is, and no entry, as a faded control is
none. Figures are the gate's own, indicator path, in all three themes and both dark preludes.

**One indicator arrived with the tree navigation's loading folders**, the hundred-and-thirty-sixth
of `indicators`, enforced at 3:1: `--muted-foreground` against the 10% `--primary` drop wash over
`--sidebar`, spelled the wash as the ink and the arc as the ground, as the calendar's ring entries
are. It is the spinner a folder that waits for its children draws in the chevron's place
(`TREE_NAV_TOGGLE_SPINNER`) while a drag that opened it still marks it, and the shipped chevron
(`TREE_NAV_TOGGLE`) on any drop-marked folder, which drew the same pairing since the drop mark
landed with no entry to measure it: 4.48 5.59 4.47 6.13 4.57 6.44 in house order, graphite light
the thinnest (kingfisher light read 3.85 before that theme's ink moved on 2026-12-25). Everything else the loading folders read by was an entry already and names them as a
site: the spinner on the column and on a filled row (the forty-third and forty-fourth of
`indicators`, 5.26 and 4.81 at worst, graphite light), the failed row's words in
`--sidebar-foreground` on the column and under the pointer (the fourteenth and sixteenth of
`pairs`), its "Try again" in `--primary-on-wash` on both (the fifteenth and tenth, 5.11 at worst,
noix light), its `--destructive` glyph against both (the forty-first and seventy-sixth of
`indicators`, 4.50 at worst against the fill, kingfisher light), and the inset `--ring` on a
loading folder and a failed row (the eighteenth, 3.90 at worst) and on a failed row under the
pointer (the nineteenth, enforced since 2026-12-25, 3.61 at worst, noix light). The failed row's
words stay in the row's ink, as the approved page draws them: `--destructive` against the hover
fill reads 4.495 in kingfisher light (indicator path), under the 4.5 text needs. Figures are the gate's own, indicator path for the indicators and pair path for
the pairs, in all three themes and both dark preludes.

**One more family, and no new entry, arrived with the segmented bar's tones.** A part with a
`tone` takes the status dot's fill (`stateToneDotClasses`), and so does its legend square: `--success`,
`--warning`, `--destructive` and `--info`, read against the page, a card and a popover: on the
page and a card the entries the status dot names, and on a popover the entries already there, the
toast's for the first three and the info roles' for `--info`, each of which names the bar as a
site. The bar has no track of its
own: its 2px gaps show the ground, so the ground is what a part is read against. A neutral part is
not filled but hatched, stripes of `--muted-foreground` at 35% on a transparent ground inside the
status dot's 1.5px inset ring of that ink, and its swatch is the status dot's hollow ring itself;
the ring is `--muted-foreground` against the page and a card, the status dot's entries, and
against a popover, the dialog's field-edge entry, all of which name the bar too. In house order, on the gate's indicator path, against a card: `--success` 5.48 9.32 5.48
8.71 5.48 8.93, `--warning` 5.02 9.61 5.02 8.98 5.02 9.21, `--destructive` 4.90 6.24 6.57 5.83 5.69
6.86, `--info` (unbound, so its primary) 9.34 12.11 9.65 6.46 5.79 7.51 and `--muted-foreground`
5.49 6.93 5.60 7.20 5.54 7.61; the same on a popover, and against the page 5.48, 5.02, 4.90, 5.79
and 5.49 at worst. The stripes are a gradient the gate cannot read, and are in `docs/residuals.md`;
the enforced ring carries the part. Figures are the gate's own, in all three themes and both dark
preludes.

**No new entry arrived with the availability grid's closures, overlaps and day columns.** An
overlapped busy or out-of-office block, and the range's band in the head (also when the range
overlaps a closure, which takes no ring itself), take a 2px `--destructive` ring outside a 1px
`--card` gap (`AVAILABILITY_CONFLICT`), the range's edges' shape, because a plain ring is read
against the fill it rings and fails on every one: in house order 1.04 1.11 1.17 1.23 1.03 1.11 on
the neutral fill, 1.90 1.94 1.47 1.11 1.02 1.09 on the info fill (its primary, unbound), 1.12 1.49
1.20 1.49 1.04 1.30 on success, 1.02 1.54 1.31 1.54 1.13 1.34 on warning and 1.00 on danger. Across
its gap the ring is `--destructive` against `--card` (4.90 6.24 6.57 5.83 5.69 6.86) and, outside
working hours, against `--muted` (4.50 5.26 6.02 5.04 5.22 5.91, kingfisher light the thinnest), the
sparkline's and the toast's enforced entries, whose sites name it. A closure is the tentative
block's 35% `--muted-foreground` hatch with no edge and no words, and a closed day in the day
columns the same hatch, as is a day's closed share stacked on its busy bar, so all three are sites
of the recorded hatch entry (1.57-2.06); the hatch over off-hours `--muted` is measured by nothing
(`docs/residuals.md`). A day's taken share is a bar of the neutral fill at full strength, the radio
circle's `--muted-foreground` against `--card` entry (5.49 at worst, kingfisher light), whose site
names it; a reduced-opacity share was not drawn, because it would have needed an entry of its own.
The overlap's words are plain `--destructive` on the page, and a day cell's inset focus ring
`--ring` against a card and against `--muted` (4.09 and 3.76 at worst, noix light), entries already.
Figures are the gate's own, indicator path, in all three themes and both dark preludes.

**No new entry arrived with the availability grid's block press.** A day's 14px entries and a
phone's bar blocks keep their solid fills, the entries the status dot's and the radio circle's
entries against the card; their outset ring is the recipe's against its gap (4.09 at worst, noix
light) and against `--muted` (3.76). "+n" is `--primary-on-wash` plain on the card (5.79 at
worst, noix light) and on `--muted` (5.32). A phone's pressed ring is `--primary` against the
card (5.79) and against `--muted` (5.32) across its 1px `--card` gap. A titled colour or pair
block in the hours sits on an opaque plate of its 10% wash over the card under the derived ink or
the pair's ink, outlined in the mark or the wash: the calendar view's pairing, held by the
derivation or by the pair's owner, and no entry.

**No new entry arrived with the availability grid's day labels and marks** (#264). An entry that prints its label (`dayLabel`) takes the hours' titled look, so its ink is the busy, tentative and out-of-office titles' entries and a toned block's plate ink, the hundred-and-seventh to the hundred-and-ninth of `pairs` among them, whose sites name the grid. A day mark's 6px dot sits in a 1.5px `--card` casing and is read against the card, the status dot's tone entries, and a phone row's mark beside its name the same; in a crowded day's list a mark's dot is read against `--popover` and its label is `--muted-foreground` on it, the forty-first of `pairs`. Each of those entries names the grid as a site.

**One more family, and no new entry, arrived with the timeline rows.** Its box is a card, and
everything it draws there was an entry already and names it as a site. A block takes the badge's
tone on the card: the title and the time are each tone's on-wash ink on its 10% wash (warning 6.94,
danger 5.42, success 6.70 and info 5.03 at worst, all light) and the neutral block's `--foreground`
on an opaque `--muted` (12.18 at worst, graphite dark). The row's label is `--foreground` on the
card (14.11, graphite dark), and its second line and the hour labels `--muted-foreground` on it
(5.51, kingfisher light). A label cut short beside its row shows whole in the tooltip, `--background` on `--foreground` (the twenty-seventh of `pairs`, 15.29 at worst, graphite dark); below `compactBelow` (`layout`, `sm` by default) it is a wrapping line above its row on the card, the same `--foreground` and `--muted-foreground` on `--card`, and over several days that line sticks at the scroller's start on the card too. The time outside a row's window is `--muted` against the card, the
skeleton's recorded entry (1.09-1.18), and no block ever stands on it, because every place is
clamped to the window; the 1px `--muted-foreground` edge at a window's bounds carries the bound,
against the card inside (5.49, kingfisher light) and the `--muted` outside (5.03, kingfisher
light). The hour lines and rules are the recorded `--border` against a card. A carried block, and
the copy a pointer drag draws, take the calendar's 2px `--primary` lift ring: on each tone's wash
the calendar's editing entries (4.96 at worst, danger in noix light), on the neutral `--muted` the
`--primary` against `--muted` entry (5.32, noix light), and on its outer side against the card
(5.79, noix light). A selected block's edge handles are bars in the block's own ink
(`bg-current`), so the ink's figures above hold them. A block's inset focus ring is `--ring` on its own ground: on the four tone
washes the calendar's entries, enforced since 2026-12-25 (3.57, 3.58, 3.50 and 3.55 at worst, noix
light), and on the neutral `--muted` the enforced entry (3.76, noix light). A colour tone is
measured by hand only: for the page's violet (`#7c3aed`) its ink reads 4.91 at worst on its wash
(light) and the ring 3.52 in noix light (`docs/residuals.md`). A block's
tone edge on its wash has no spelling, as the calendar's bar edge has none. In house order the
warning ink reads 6.94 8.89 6.96 8.25 6.96 8.54, the danger ink 5.42 5.49 5.58 6.17 5.86 5.88, the
success ink 6.70 9.84 6.70 9.09 6.70 9.33 and the info ink 7.89 9.80 8.21 5.50 5.03 6.36. Over
several days (stage 21, T) the rows draw the availability grid's box, and its readings are the
grid's entries, whose sites name the family: a day's name in the head on the twenty-ninth of
`pairs`, the zone line on the page on the twenty-fifth, and the hour lines and the 2px day rule on
the recorded `--border` entries against the card and against `--muted`. A block sits on an opaque
`--card` plate there, without which the danger ink reads 3.69 (kingfisher light) and the info ink
4.03 (noix light) where a line crosses its wash, by hand and by no entry. Figures are the gate's
own, pair path for the inks and indicator path for the rest, in all three themes and both dark
preludes.

**Five indicators arrived with the line chart's range band**, the hundred-and-thirty-ninth to
the hundred-and-forty-third of `indicators`, all recorded and none enforced: each series' 14%
wash over a card, read against the card, one entry per role, the area's shape at the band's
share. In house order `--series-1` reads 1.35 1.14 1.35 1.15 1.35 1.14, `--series-2` 1.28 1.21
1.28 1.22 1.28 1.22, `--series-3` 1.24 1.29 1.24 1.30 1.24 1.30, `--series-4` 1.19 1.36 1.19
1.39 1.19 1.37 and `--series-5` 1.15 1.46 1.15 1.48 1.15 1.47. A band is a faint tint of its
ground by design, as the area is, and the entries are there to catch a theme that moves the card
until a band vanishes. A shown band turns the area's casing on, so every line drawn over it
keeps the ground its entry measures: the series lines (the `series` entry; without the casing
`--series-5` would read 2.64 on its band in every light mode, and `--series-1` 2.95 in graphite
dark), the threshold lines and the crosshair (the thirty-fifth, thirty-sixth and thirty-ninth of
`indicators`), and the threshold labels on their plates (the fifty-first and fifty-second of
`pairs`; the danger label would read 3.57 in kingfisher light on a 14% range band over its 8%
danger band, without its plate). The readout's range line is `--muted-foreground` on
`--popover`, the forty-first of `pairs` (5.51 at worst, kingfisher light), and its value the
sixty-eighth; their sites name the band. Not measured: a band over a threshold's band and two
bands overlapping, washes over washes (`docs/residuals.md`), and a band in a caller's `role`.
Figures are the gate's own, indicator path, in all three themes and both dark preludes.

**One indicator arrived with the phone tab bar**, the hundred-and-forty-fourth of `indicators`,
recorded and not enforced: the grab handle of the sheet a tab bar's More entry opens, `--border`
against the sheet's `--sidebar` ground, 1.21 1.32 1.20 1.33 1.20 1.43 in house order. The handle is
decoration, as on the dialog's own sheet. Everything else the bar reads by was an entry already and
names it as a site: the resting and current inks (the fourteenth and tenth of `pairs`), the counts
(the twenty-fourth and forty-third), the `--accent-base` bar and the inset ring against the column
(3.90 at worst, noix light), the pill against the bar (recorded, 1.04-1.18), the top edge against
the page (recorded, 1.26-1.57), and the count fills and More's dot against the column.

**Two indicators arrived with the sortable tree**, the hundred-and-forty-fifth and
hundred-and-forty-sixth of `indicators`, both enforced at 3:1: the handle, the chevron and the
action glyphs of a row that carries the "into" mark (`SORTABLE_TREE_ROW_DROP`, the tree
navigation's drop mark restated), `--muted-foreground` against the 10% `--primary` wash, spelled
the wash as the ink and the glyph as the ground, as the tree navigation's hundred-and-thirty-sixth
is. Over the page they read 4.65 6.47 4.76 6.72 4.81 7.18 in house order, and over a card 4.65 5.59
4.76 6.13 4.81 6.44, kingfisher light the thinnest in both (4.00 before that theme's ink moved on
2026-12-25). Everything else the tree reads by was an
entry already and names the family as a site: the label, the second value and the hint bar's words
on the page, a card and a hovered row's 50% `--muted` wash; a selected row's inks, a hovered
action's glyph and the keycaps, `--foreground` on `--muted` (the second value turns `--foreground`
there, because in `--muted-foreground` it read 4.34, 5.05 since 2026-12-25); a selected row's bar and its glyphs
against `--muted`; a danger action's `--destructive` glyph, drawn only on its own hovered `--muted`
fill (4.50 at worst, kingfisher light); the inset focus ring against the page, a card, the hover
wash and the selected row (3.76 at worst, noix light); the lifted edge and the drop line; the
"into" mark's edges, wash and inks; the refusal line; and the empty tree's recorded `--border`
edge. A focused row under the "into" mark draws its ring at 3.55 in noix light, the data table's
drop-mark ring, enforced since 2026-12-25.

**One more family, and no new entry, arrived with the tree diagram.** Its card is a card's look:
the title in `--card-foreground` and the second line in `--muted-foreground` on `--card`. Its
outline's rows draw the page's inks, and a selected row draws `--foreground` on an opaque
`--muted` (its second line too, where `--muted-foreground` read 4.34, 5.05 since 2026-12-25), as
does the "+n" badge. The rest is drawn against the page or a card: a selected card's 2px
`--primary` ring, its path to the root and the drop line are the stepper's entries, the filter's
current hit the tag input's `--warning` ring, the connectors the radio circle's
`--muted-foreground`, and a selected outline row's inset ring `--ring` against `--muted` (3.76 at
worst, noix light). The "into" mark is the data table's drop mark over a card, drawn opaque
(`color-mix(in srgb, var(--primary) 10%, var(--card))`) so the connectors under it do not show
through; the gate composites a share in gamma sRGB, so the drop-wash entries over a card read that
same colour: the outline, the wash, a title on it, and the focus ring on it, the data table's
drop-mark ring, enforced since 2026-12-25 at 3.55 in noix light. Each of those entries names the
family as a site.

**One indicator arrived with the Gantt chart**, the hundred-and-forty-seventh of `indicators`,
enforced at 3:1: the critical path's connector where it crosses a weekend, `--foreground` against
`--muted`, 18.15 14.48 16.31 12.18 15.96 12.58 in house order, graphite dark the thinnest. The
pairing is held as text by the twenty-fourth of `pairs`, but an indicator is spelled as one, as the
hundred-and-first is beside the twenty-ninth. Everything else the chart reads by was an entry
already and names it as a site, as the approved page lists: the task column's inks on `--card`, a
hovered row's 50% `--muted` wash and a selected row's opaque `--muted` (whose muted inks turn
`--foreground`, because `--muted-foreground` there read 4.34 in kingfisher light, 5.05 since
2026-12-25), a bar's tone ink on its 10% wash over the plate's `--card`, the progress strip and the
knob in `--primary`, the connectors, the summary bars, the baseline and the separator's grip in
`--muted-foreground` against `--card` and `--muted`, a milestone's `--foreground` against `--card`,
the inset ring against `--card`, `--muted` and the hover wash, and the recorded day rules, weekends
and closed days' hatch. A bar's tone edge on its own wash, and a connector across the hatch, have
no spelling (`docs/residuals.md`). Figures are the gate's own, indicator path, in all three themes
and both dark preludes.

**Five pairs, eight indicators and a ramp arrived with stage 25's groundwork**, the
hundred-and-twentieth to the hundred-and-twenty-fourth of `pairs` and the hundred-and-forty-eighth
to the hundred-and-fifty-fifth of `indicators`, ahead of the kinds that draw them (25b's heatmap,
25c's box plot). The pairs, enforced at 4.5:1, are `--foreground` on each series'
10% wash over `--card`, 10.76 at worst (`--series-5`, graphite dark). Five indicators are each
series against its own wash, spelled the wash as the ink and the series as the ground, as the
calendar's ring entries are; the first four are enforced at 3:1, because each clears it in every
theme and mode (`--series-1` 3.08, `--series-2` 4.62, `--series-3` 5.56 and `--series-4` 3.70 at
worst), and `--series-5`, 2.74 at worst, is recorded at 2.73-11.85. Three are the sequential
scale's first three steps against the card, `--sequential` (unbound in every shipped theme, so its
`--primary`) at 30%, 53% and 77%: the 77% step is enforced at 3:1 (3.67 at
worst, noix light), and the 30% and 53% steps are recorded at 1.57-2.18 and 2.34-4.23, because a
step is told by its neighbours and its value, not by its edge against the card. The page
recorded all eight; promoting the five that clear their floor is the register's rule. The first
kind of its own is `ramps`. Its `sequential`
entry holds `--muted` for zero, then `--sequential` at 30, 53, 77 and 100% over `--card`. Each
step is held 0.09 ΔEok from the step below it in every vision: 0.0994 at worst, in graphite dark
under deuteranopia, between 77 and 100%. `checkTheme` reads it in every theme and both dark
preludes. `--sequential` is an optional role in a group of its own (#255, ADR 0031's amendment of
2026-12-27), and the entry's distance follows it as `info-success`'s follows the info roles: for a
theme that leaves it unbound, where the scale is its brand `--primary`, the distance is recorded
at 0.099-0.17, and for one that binds it the gate enforces it, so the exported `checkTheme` fails
a consumer's theme on the ramp only when that theme chose the scale's colour. This repository's
own suites hold the shipped themes and every accent set to the 0.09 floor all the same
(`tests/contrast.test.ts`, `tests/accent-sets.test.ts`), and ask for no promotion when they clear
it everywhere. The `sets` entry `rise-fall-total` arrived with the waterfall
(25c, below). Figures are the gate's own: pair path for the pairs, indicator path for the
indicators.

**One more family, and no new entry, arrived with the heatmaps** (25b): `CalendarHeatmap` and
`MatrixHeatmap` draw the `sequential` ramp and the three step indicators above on their own card
box (`HEATMAP_BOX`, `heatmap/heatmapClasses.ts`), in `var(--sequential,var(--primary))` and the
`fill-sequential` and `bg-sequential` utilities, as the treemap's `TREEMAP_STEP_FILL` and the
sankey's `SANKEY_LINK_LIT` do, which is why the ramp is read over `--card` and
the family never draws it on the page. Zero is `--muted` against the card, the skeleton's recorded
entry; no data is the hatch's 35% `--muted-foreground` stripe, the availability grid's recorded
hatch entry, with no edge, because its name and its table row carry it. No cell carries text: a
matrix's `showValues` prints each value as `--foreground` on an opaque `--card` plate (14.11 at
worst, graphite dark). The key's words, the weekday, month, row and column names are
`--muted-foreground` on a card (5.51, kingfisher light), the error `--destructive` on a card and its
"Try again" `--primary-on-wash` plain on a card, the readout the panel's inks on `--popover`, and
the focus ring `CHART_MARK_FOCUS`, `--ring` against `--card` (4.09 at worst, noix light). Every one
of those was an entry already and names the family as a site. The hatch is a pattern the gate
cannot read (`docs/residuals.md`, "Heatmaps"). Figures are the gate's own, in all three themes and
both dark preludes.

**One more family, and no new entry, arrived with the network graph** (stage 25, N, read-only).
Its nodes are the tree diagram's pill, so a node's label is `--card-foreground` on `--card` (the
thirty-second of `pairs`) and the pill's hairline the recorded `--foreground/10` entries (the
seventh and eighth of `indicators`), and its group's dot a series role, held by the `series` entry
against `--card` (the legend's dots sit on the page, which no entry reads), or past five groups the
status dot's hollow `--muted-foreground` ring against a card. A link and its arrowhead are
`--muted-foreground` against the page and a card (the fortieth and thirty-ninth of `indicators`,
5.49 at worst, kingfisher light), its label `--muted-foreground` on a plate of the ground (the
twenty-fifth and twenty-sixth of `pairs`); a selected node's ring, a path's links and rings and the
minimap's view frame are `--primary` against the page and a card (the thirty-fourth and
thirty-third, 5.79 at worst, noix light); the path's From and To badges are the info tone's wash
over the page and over the pill's card (the seventy-ninth and eightieth of `pairs`); a filter hit's
underline is the sparkline's `--warning` against the pill's `--card` (the thirty-fifth, 5.02 at
worst, every light mode); a node's outset focus ring is `--ring` against the page and a card (the
eighty-sixth and eighty-third, 4.09 at worst, noix light); the zoom plate's glyph is `--foreground`
on its opaque `--background` or `--card` (the twenty-eighth and twenty-ninth of `pairs`) and on
`--muted` under the pointer (the twenty-fourth, which the hint bar's keycaps share), the hint bar's
words `--muted-foreground` on the page and a card, the plate's and the minimap's edge the recorded
`--border` entries (the third and fifth of `indicators`) and a minimap node the recorded `--muted`
entries (the sixty-eighth and thirty-second); and the error line and Try again are plain
`--destructive` and `--primary-on-wash` on the page and on a card. Each of those entries names the
family as a site. A hidden group's legend toggle under the pointer is `--muted-foreground` on
`--muted`, the badge hue `neutral`'s pairing (item 2 below), an entry since #269, as on the
line chart's legend.

**One more family, and no new entry, arrived with the treemap and the sunburst** (25e). A tile's
name and value are `--foreground` on its series' 10% wash over `--card` (`TREEMAP_NAME`,
`TREEMAP_VALUE`), its start edge the series against its own wash (`TREEMAP_EDGE`), a
`colourBy="value"` tile the `sequential` ramp's steps (`TREEMAP_STEP_FILL`), the sunburst's arcs the
`series` entry against `--card`, "Other" the recorded hatch entry with the `--muted-foreground`
ring against a card, the level trail the breadcrumbs' inks on the page, and the focus ring
`CHART_MARK_FOCUS`, `--ring` against `--card` (4.09 at worst, noix light). Each of those entries
names the family as a site.

**One indicator arrived with the sankey** (25f), the hundred-and-fifty-sixth of `indicators`,
recorded and not enforced: a resting link, 20% `--muted-foreground` over `--card`, read against the
card (`SANKEY_LINK`, `sankey-chart/sankeyChartClasses.ts`), 1.31 1.42 1.31 1.46 1.31 1.47 in house
order. A link is a faint band of the card by design; the node bars and the lit links carry the cue.
A lit link is the sequential scale's 30% step, whose entry names it (`SANKEY_LINK_LIT`). A node bar
against a resting link reads 2.30 at worst, by hand and by no entry, because its other three sides
are on the card. The names are `--foreground` and the values `--muted-foreground` on the card, the
readout the panel's inks on `--popover`, and the focus ring `CHART_MARK_FOCUS`, `--ring` against
`--card` (4.09 at worst, noix light): entries already, which name the family. Figures are the
gate's own, indicator path, in all three themes and both dark preludes.

**One indicator arrived with the multi select's reorder** (#289, `reorder`), the
hundred-and-fifty-seventh of `indicators`, enforced at 3:1: the 2px `--primary` bar where a dragged
chip lands (`MULTI_DROP`), on the field box's ground over a dialog's `--popover`, spelled the wash
as the ink and the bar as the ground, as the recipient field's drop bar entries are, 9.34 10.75 9.65
5.81 5.79 6.56 in house order, noix light the thinnest. The recipient field's bar inside a dialog is
a site of it too. Over the page and a card the bar is the hundred-and-thirty-third and
hundred-and-thirty-fourth, and the copy's 2px `--primary` ring is `--primary` against the page, a
card, a popover and a chip's `--muted`, entries already, whose sites name the family. The dragged
chip's old place is a dashed `--border` outline (recorded, under 3:1, because the copy under the
pointer carries the chip). Figures are the gate's own, indicator path, in all three themes and both
dark preludes.

**One more family, and no new entry, arrived with the radar** (25d). Its rings and resting spokes
are the recorded `--border` against `--card` entry; the held axis's 1.5px spoke
(`RADAR_SPOKE_ACTIVE`) is the radio circle's `--muted-foreground` against `--card`, the
thirty-ninth of `indicators` (5.49 at worst, kingfisher light), and since the owner's decision of
2026-12-27 the name of the axis the keyboard focuses takes a 2px `--ring` outline 2px out
(`RADAR_CHART_LABEL_FOCUS`), the `--ring` against `--card` entry (4.09 at worst, noix light),
whose site names it; the axis names are `--muted-foreground` on `--card`
(5.51, kingfisher light); a series' tint, drawn opaque (`RADAR_TINT`), is the line chart's area
wash over a card, the hundred-and-twelfth to the hundred-and-sixteenth of `indicators` (recorded);
and the lines and points keep the `series` entry against `--card` by their 5px and 1px casing of
the card, so no line is read on a tint. The readout is the panel's inks on `--popover` and the
legend's toggles the line chart's (`LEGEND_BUTTON`). Each of those entries names the radar as a
site. A hidden series' legend toggle under the pointer is the badge hue `neutral`'s pairing, as on
the line chart's legend, an entry since #269.

**No new entry arrived with the scatter and bubble chart either** (25d, `ScatterChart` in the
`chart` door). A point is its series' role against `--card`, the `series` entry, inside a 1px
casing of the ground (the cross's 4.2px); a bubble is its series' 10% tint drawn opaque over the
card, the area washes again, inside a 1.5px edge in its role, the hundred-and-forty-eighth to the
hundred-and-fifty-second of `indicators`, the first four enforced at 3:1 and `--series-5`'s
recorded (2.74 at worst); the grid is the recorded `--border` against `--card` entry; and the
held point's 2px ring and the plot's outset focus ring (`BAR_PLOT`) are `--ring` against `--card`,
the eighty-third of `indicators` (4.09 at worst, noix light). The axis titles and ticks, the
readout and the size key take entries the line chart reads by. Each of those entries names the
scatter as a site.

**One more family, and no new entry, arrived with the box plot and the histogram** (25c,
`distribution-chart`). A box's 10% series tint, its edge against the tint and the median on it are
the tint pairs and indicators 25a added; the box edge, the whiskers and the hollow outliers are
the `series` entry against `--card`; a bin's bar is `--primary` against `--card`, the stepper's
entry; the ticks, names and edges are `--muted-foreground` on a card, the grid the recorded
`--border` against a card, the readout the panel's inks on `--popover`, and the focus ring
`CHART_MARK_FOCUS`, `--ring` against `--card` (4.09 at worst, noix light). Each of those entries
names the family as a site. The held bin's `--primary` bar on its 50% `--muted` band over the card
reads 8.95 11.14 9.25 6.02 5.57 6.97 in house order, the hundred-and-fifty-eighth of `indicators`,
enforced at 3:1 since the tile grid added it (#290), whose site names the bin.

**One more family, and no new entry, arrived with the funnel** (25c). Its rows are HTML: a bar is
`--primary` against `--card`, the drop band between two bars the 10% `--primary` wash against the
card (the recorded "into" mark entry, 1.15-1.24, because the bars on either side carry the step),
a name and a value `--foreground` on the card, the share `--muted-foreground` on it, the readout
the panel's inks on `--popover`, and the recipe's outset focus ring `--ring` against its
`--background` gap (4.09 at worst, noix light). Each of those entries names the family as a site.

**No new entry arrived with the combo chart** (#260, `ComboChart` in the `chart` door). A bar and a line are each a series role against `--card`, the `series` entry, every line in a 5px casing of the card and every point ringed 2px in it, so no line is read on a bar; an incomplete bar is its role's 10% tint over the card, the area washes (the hundred-and-twelfth to the hundred-and-sixteenth of `indicators`, recorded), inside a 1.5px edge in the role, the tint indicators (the hundred-and-forty-eighth to the hundred-and-fifty-second, the first four enforced at 3:1 and `--series-5`'s recorded at 2.74 at worst); the grid and the zero line are the recorded `--border` against `--card`; the ticks, a hidden series' name and the incomplete key are `--muted-foreground` on the card (the twenty-sixth of `pairs`), a shown name `--foreground` on it (the twenty-ninth); the readout is the panel's inks on `--popover` (the sixty-eighth and forty-first, the note under an incomplete heading among them); and the plot's outset ring is `--ring` against `--card` (the eighty-third, 4.09 at worst, noix light). Each of those entries names the combo chart as a site. A hidden series' legend toggle under the pointer is the badge hue `neutral`'s pairing, as on the line chart's legend, an entry since #269.

**One set arrived with the waterfall** (25c), the second of `sets`: `rise-fall-total`, a rise's
`--success`, a fall's `--destructive` and a total's `--foreground` against `--card`, each enforced
at 3:1 (5.48, 4.90 and 14.11 at worst), and 0.09 ΔEok apart in every vision, recorded at
0.048-0.54 rather than enforced: under deuteranopia every shipped theme's green and red come within
0.048 of each other, and the sign, the glyph, the bar hanging from the level before and the legend
carry the step. None of its tokens is an optional role, so the exported `checkTheme` never fails a
consumer's theme on the distance half. Everything else the waterfall reads by was an entry already
and names it as a site: the names, axis numbers and change values `--muted-foreground` on the card,
a total's value and the legend's words `--foreground` on it, the grid the recorded `--border`
against the card, the dashed link `--muted-foreground` against it, the readout the panel's inks on
`--popover`, and the ring `--ring` against the card (4.09 at worst, noix light).

**No new entry arrived with the column head's hint** (#267, `hint` on a `DataTableColumn`). Its
glyph at rest is `--muted-foreground` against the page and a card, the fortieth and thirty-ninth of
`indicators` (5.49 at worst, kingfisher light), and on the sort button's 50% `--muted` hover wash,
and at rest in a `flush` header, the forty-sixth and forty-seventh of `pairs`, read at the text
floor (5.28 at worst, kingfisher light); under the pointer or while its hint is open it is
`--foreground` on that wash, the sixty-second and seventy-fourth (13.13 at worst, graphite dark).
Its inset ring is `--ring` against the page and a card, the eighty-sixth and eighty-third of
`indicators` (4.09 at worst, noix light), and on the hover wash, the ninetieth and eighty-seventh
(3.94 at worst, noix light). The hint is the tooltip's `--background` on `--foreground`, the
twenty-seventh of `pairs`, and on a card its second line is `--muted-foreground` on the card, the
twenty-sixth (5.51 at worst, kingfisher light), and on a hovered, chosen or menu-open card the
forty-seventh, standing in for the card's oklab mix. Not measured, each a wash over a wash: the
glyph's hover in a `flush` header, as the sort button's hover there is, and the glyph held open
while the pointer rests on the rest of the sort button, its 50% `--muted` wash over the button's
own, where the ring reads about 3.8 at worst by interpolation (noix light). None of those entries
names the sort head or the hint as a site.

**No new entry arrived with the data table's wrapping columns** (#268, `wrap` on a
`DataTableColumn`). A wrapping cell is the body cell it was, on the same grounds, with
`whitespace-normal wrap-anywhere`; while a drawn column wraps every cell of its rows takes its own
`align-top`, merged before the caller's `class` and `cellClass`, so a caller's `align-*` still
wins; its head keeps its one line and, without a width of the caller's, a 12rem floor
(`min-w-48`) merged before the caller's head classes; and a wrapping row link draws its ring
round each line (`box-decoration-clone`), `--ring` against the page and a card as before (4.09 at
worst, noix light). A windowed table ignores `wrap`, because it measures one row's height, and
`truncate` wins on the same column, each with one warning in development. The trailing `actions` cell wraps with `actionsWrap` (#323) on the same terms: its head takes the 12rem floor, which is then the column's width, pinned under `flush` or not, and `virtual` ignores it with a warning of its own; on a card the actions take half of the head line at the most (`CARD_ACTIONS_WRAP`). A plain `TableCell` takes `wrap` for the same three classes and sets no width. Columns pinned to the start edge (#333, `pinned: 'start'`, under `flush` only) draw the end pin's opaque mixes over `--card` and add no entry; without `flush` the table warns once and pins nothing, because the page's own ground would be a new one. The box and the caret are pinned with them, and the insets are measured with no render. **A tree's cards** (#332, `parentKey` with `cardsBelow`) add no entry either: a level is a 16px margin on the card, or padding inside it under `flush`, three steps at the most, and a deeper card's path is `--muted-foreground` on the card (the flat path's ink, `--foreground` on a chosen card). They are `div`s, a `treegrid` of `row`s each holding one `gridcell`, because a list item can say no level, position or expanded state and a `treeitem` may not hold a box, a link and a kebab. No card is a drag source or a drop target.

**One pair arrived with the data table's current row** (#269, `currentKey`), the hundred-and-twenty-fifth of `pairs`: `--muted-foreground` on an opaque `--muted`, enforced at 4.5:1, 5.05 5.84 5.13 6.21 5.09 6.56 in house order, kingfisher light the thinnest. The current row and the current card take the opaque `--muted` the chosen row takes (`ROW_CURRENT`, `CARD_CURRENT`, `CARD_CURRENT_FLUSH`, `data-table/currentRowClasses.ts`) and keep their secondary ink there, where a chosen row's turns `--foreground`: a card's field labels, hints and empty dash, a flat tree row's path and a caller's own `text-muted-foreground` in a cell. The entry also names the four sites item 2 of "Five pairings this system drew that nothing measured" lists, which it now measures. Everything else the row reads by was an entry already and names it: `--foreground` on `--muted` (the twenty-fourth of `pairs`, 12.18 at worst, graphite dark), the badges' tones over a chosen row's `--muted` (the ninety-fifth to the ninety-eighth), a caller's own `--primary-on-wash` link in a cell (the eighty-sixth, 5.32 at worst, noix light), the 3px `--primary` bar and a ticked box against `--muted` (the twenty-seventh of `indicators`, 5.32 at worst, noix light), the bar's outer side against a card and the page (the thirty-third and thirty-fourth, 5.79 at worst, noix light), an empty box, an expand caret and the kebab at rest against `--muted` (the forty-fifth), and the inset ring against `--muted` (the eighty-fifth, 3.76 at worst, noix light); the bar steps 2px in under that ring, and its cell's `relative` sits in `:where()`, at no weight, so a caller's own `sticky` first column stays pinned. A drop-marked current row takes the drop mark's fill and keeps its bar, the drop entries. Figures are the gate's own, pair path, in all three themes and both dark preludes.

**No new entry arrived with the search trigger's compact form and hover** (#275,
`ResultWindowTrigger`). At rest its label is `--muted-foreground` on the page, the twenty-fifth of
`pairs`, and the square's lone glyph the fortieth of `indicators`; under the pointer both forms take
an opaque `--muted` under `--foreground`, the twenty-fourth of `pairs` and the hundred-and-forty-seventh
of `indicators`, which the keycaps read by too; the tooltip's label is the twenty-seventh of `pairs`;
the outset ring is `--ring` against the page and a column (the eighty-sixth and eighteenth); and the
edge and the hover fill are recorded entries. Each names the trigger as a site. A keycap's `--border`
edge against the tooltip is decoration and no entry (1.00 in kingfisher dark; the cap's face carries
it). The square's side is `--brix-result-window-square`, which `control-size.css` sets to 3rem: a
`min-width` rule there would take the full form's 160px floor away. Its tooltip opens only while the
drawn label is out of the flow, which is the stylesheet's own answer under `compactBelow`, and where
the main pointer is a finger a press keeps it shut until Tab leaves the square, so a closing window
that hands the focus back opens nothing there.

**Two pairs arrived with the timer chip's pending stop** (#272, `stopping` and `stopHint`), the
hundred-and-twenty-sixth and hundred-and-twenty-seventh of `pairs`, both over `--sidebar`, where a
header or a navigation column draws the chip, and both enforced at 4.5:1: the running chip's
`--info-on-wash` on its 10% `--info` wash, 7.59 9.80 7.71 5.50 4.78 6.36 in house order, noix light
the thinnest, and the paused chip's time, `--foreground` on its 40% `--muted` wash, 18.64 16.15 16.60
13.34 16.27 13.82, graphite dark the thinnest. Both were drawn before and not measured. Everything
the change draws was an entry already and names the chip: the paused ink over a sidebar (the twelfth
of `pairs`), the tooltips (the twenty-seventh), the stop spinner and the word "Stopping…" in the
chip's own ink, and the outset ring against its gap (the eighty-sixth of `indicators`). A hovered
control's 10% `--foreground` fill on the chip's wash is a wash over a wash and has no spelling
(`docs/residuals.md`; 3.91 at worst by hand, noix light over a sidebar). Figures are the gate's own,
pair path, in all three themes and both dark preludes.

**Three pairs arrived with the comments' semantic tones** (#315, `CommentTone`), the
hundred-and-twenty-eighth to the hundred-and-thirtieth of `pairs`, all enforced at 4.5:1: the line a
composer writes when a level leaves the organisation, in that level's tone, plain on the page, where
the bar beside it and a message's 3px level edge draw the same ink. In house order
`--info-on-wash` reads 9.34 13.38 9.65 7.00 5.79 8.21, noix light the thinnest, `--warning-on-wash`
7.96 11.86 7.96 10.87 7.96 11.24 and `--destructive-on-wash` 6.46 6.89 6.57 7.67 6.84 7.50,
kingfisher light the thinnest. `--success-on-wash` on the page and all four on a card were entries
already and name the family. A level's and a role's `tone` and `roleTone` take a hue of the badge or
one of these four; `neutral` stays the hue of that name. `orange` and `teal` follow the theme's brand
colours. Figures are the gate's own, pair path, in all three themes and both dark preludes.

**No new entry arrived with the toast's action** (#349). Its label on the toast's `--popover` panel is the numeric keypad's entry in a dialog, the hundred-and-fifth of `pairs` (12.67 at worst, graphite dark), and its outset ring the eighty-fourth of `indicators` (4.09 at worst, noix light); both name the toast as a site.

**No new entry arrived with the data table's error** (#366, `error` and `onRetry`). Without rows it is the empty state's error look in the table's place. With rows it is the tile grid's line below the table, `--destructive` on the page and on a card, the thirtieth and thirty-first of `pairs` (4.90 at worst, kingfisher light), with the back-to-top pill above it. While it stands, neither a windowed table nor a windowed tile grid asks for more by itself.

**No new entry arrived with the navigation row's drop mark** (#378, `canDrop` on `NavItem`). It is the tree navigation's mark restated (`navRowDropClass`), and that mark's entries name the row as a site. A row in the rail is a target, where a tree's is not; none is in a drawer or with `aria-disabled`.

**No new entry arrived with the selection bar** (#291). Its count, buttons, tooltips, rings and docked
panel are entries already and name it as a site.

**Two pairs and twelve indicators arrived with the availability grid's today and weekend** (#318), the hundred-and-thirty-first and hundred-and-thirty-second of `pairs` and the hundred-and-fifty-ninth to the hundred-and-seventieth of `indicators`. In the day columns today's head takes the wall calendar's 3px `--primary` bar and `--primary-on-wash` ink and its cells a 5% `--primary` wash; a weekend's head is `--muted` and its cells half of it; and the full `--muted` stays the ground of a day with no working hours, over both. Today's wash wins over a weekend's, and a row that shows its calendar to no one takes neither, because a later cell's ground would cover its words. The pairs are "+n" on each wash, enforced at 4.5:1 (5.40 and 5.57 at worst, noix light). Ten indicators are enforced at 3:1 and spelled the wash as the ink: the inset focus ring on today's wash (3.82 at worst, noix light), and an entry's fill on each of the two (4.51 at worst, danger on today in kingfisher light). A neutral entry on a weekend is the forty-seventh of `pairs`, and the ring there the eighty-seventh of `indicators` (3.94, noix light). The two washes against the card are recorded, at 1.07-1.12 and 1.03-1.1, because the head carries the cue. The heads are entries already: the bar and today's ink on a card and on a weekend's `--muted`, and a weekend's weekday and number on it. The weekend is the language's region's own, from core's `weekendDays`, whose table is fixed so that a server and every browser agree. A block's `detail` (#320) is drawn in its title's ink on the same fill and adds no entry, and neither does `compactLayout="stacked"`. Figures are the gate's own, in all three themes and both dark preludes.

**One indicator arrived with the tile grid** (#290), the hundred-and-fifty-eighth of `indicators`,
enforced at 3:1: a chosen tile's 2px `--primary` edge while the tile is under the pointer or its menu
is open, read on its inner side against the 50% `--muted` wash over a card, spelled the wash as the ink
and the edge as the ground: 8.95 11.14 9.25 6.02 5.57 6.97 in house order, noix light the thinnest. The
tile draws the oklab mix the data table's cards draw, which the gate cannot read, so the wash stands in
for it. The histogram's held bin draws the same pairing and is its second site. Everything else a tile
reads by was an entry already and names it: its words on a card, on the hover wash, on the current
tile's opaque `--muted` and on the drop wash, where the second line turns `--foreground`; the group band;
the box on its opaque `--background` plate; the current tile's bar and the chosen edge against `--muted`;
and the outset ring against its gap. **Nothing is read on a picture**: the picture is set in by 8px, so
no edge lies on it, and the box stands on the plate. The current tile's words begin 12px in, as every
tile's do, and its bar ends 5px in, so the bar never touches them. Figures are the gate's own, indicator
path, in all three themes and both dark preludes.

**No new entry arrived with the panel stack** (#306, `PanelStack`). It is a popover's look at the foot of the page: its words are `--popover-foreground` on `--popover` (the sixty-eighth of `pairs`), its glyphs `--muted-foreground` against it (the forty-sixth of `indicators`), a name or a glyph under the pointer `--foreground` on `--muted` in light (the twenty-fourth of `pairs`, the hundred-and-forty-seventh of `indicators`) and on a 50% `--muted` wash over the popover in dark (the seventy-fifth of `pairs`), its rings `--ring` against the popover and the page (the eighty-fourth and eighty-sixth of `indicators`, 4.09 at worst, noix light), and the lit row of its "+N" menu the menu's own. Its edges, its header's rule and its hover fill are recorded entries. Each names the stack as a site.

#### Five pairings this system drew that nothing measured

The rung half of the rule was broken in exactly one place. Its **purpose** — never draw text
on a surface no theme promised was readable under it — was broken in five, and all five were
below AA somewhere. The owner's palette decisions of 2026-12-25 closed the first four (the
table's kingfisher column gives each figure with the one it replaced), and the fifth is measured
now, recorded rather than enforced (item 5). The record below keeps the five as they were found.

Two of them pair a ramp rung — the first in a component, where the rule binds, and the
fourth in the theme file itself, where naming a rung is the theme's own job. The other
three pair ordinary roles, which keeps the letter of the rule above and misses its point — and in all five cases **both** tokens
are listed in `contract.json`, which is exactly why nothing in the repository objects. A
token in the contract is a promise that every theme binds it, never a promise that anything
is readable on it.

Every figure below was measured over the pairing's own ground with
`packages/tokens/src/contrast.ts`, in all three themes and both modes, and reproduced
independently from the WCAG 2.1 definition. Re-derive them before trusting them.

| the pairing                                              | where it is written                                           | kingfisher                          | graphite / noix |
| -------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------- | --------------- |
| badge hue `orange`: rung ink on a rung's wash            | `packages/vue/src/components/badge/index.ts`                  | 4.99 light (was **3.40**)           | 6.99 / 7.84     |
| badge hue `neutral` and the column menu's `off` tag      | `badge/index.ts`, `data-table/ColumnMenu.vue`                 | 5.05 light (was **4.34**)           | 5.13 / 5.09     |
| the demo's table head on an accent tint                  | `apps/playground/src/views/JobsView.vue`, `JobRecordView.vue` | 4.72–4.89 light (was **4.05–4.20**) | 4.76 / 4.96     |
| kingfisher dark `--brand-ink` on `--background`          | `packages/tokens/src/themes/kingfisher.css`                   | 9.10 dark (was **3.54**)            | both restated   |
| the code editor's selection band under the comment token | `packages/vue/src/components/code-editor/CodeEditor.vue`      | **1.67** both modes                 | 2.12 / 2.06     |

1. **badge hue `orange`** (the `hue` prop, not a semantic `tone`) — `--brand-alt-dark` / `--brand-alt-light` on a wash of `--brand-alt`.
   The one rung pairing **with text on it** that nothing measures (the initials on the two faces'
   gradient, below, are measured by hand), and the rule's cost rather than a precedent: the
   alternate ramp has rungs and no role pair to bind. All three themes are above 7 in dark, and
   the comment above the `brand` variant in `components/button/index.ts` says why that button
   names `--primary` instead.

   **Eight production sites bind a rung, not two** (re-derived with the month navigator, which
   added one, as the presence family had before it; the calendar view's today ring had been missed
   before that; its compact strip's chosen today drew an outline in a second string of the same file
   until 2026-12-25, when that string turned to the fill's ink and stopped binding a rung),
   and the command has to
   be able to find them: `grep -rnE -- '--brand|brand-alt' packages/vue/src` reaches all eight. A bare `--brand`
   does **not** — a utility is written `text-brand-alt`, with no `--` in it, so the family whose
   figures this paragraph adds is absent from that output altogether. Two earlier revisions
   named the bare form, the second of them while correcting the first for the same species of
   error. Beside the badge's tone:

   - `components/rating/Rating.vue` draws a given star in `text-brand-alt`. Measured against
     the page: **3.04** kingfisher light, 6.52 kingfisher dark, 5.69 graphite light, **3.19**
     graphite dark, 6.08 noix light, **3.09** noix dark — below 4.5 in three of the six pairs,
     and the playground's walk reports all three on every run, because the walk applies 4.5 to
     anything carrying a text node. It is **not** in the table above and the judgement is
     deliberate: a star is a graphic, WCAG asks 3:1 of a graphic, and all six figures clear it
     — the floor is 3.04 — while the component also differs the two states in **shape** (filled
     against outline), which its docblock records. A reader of that table should know the
     figures all the same, which is why they are here.
   - `components/record-avatar/RecordAvatar.vue` uses `var(--brand-alt)` as the far stop of a
     gradient, and its initials are read on it: `--primary-foreground` at weight 700 on a
     `--primary` to `--brand-alt` mix that stops at 65/35, which its docblock holds at 4.5:1 or
     better in all six theme/mode pairs, measured by hand and by no entry, because the gate refuses
     a `color-mix()` (the second limit below). `components/input/Input.vue` takes a 4% tint of
     `--brand` as a shadow, and nothing is read on that, which is the case the last line of this
     section allows.
   - `components/date-picker/CalendarPanel.vue` draws today's day with an inset 1.5px shadow of
     `--brand-alt` (`--brand-alt-light` in dark), unless the day is selected or a range's end: there
     the ring is `--primary-foreground`, the fill's ink, 2px in from the edge behind a strip of the
     fill so the inset focus ring never covers it, by the owner's decisions of 2026-12-25, because
     the orange read 1.05 to 3.08 against the `--primary` fill in light and 1.03 to 1.53 in dark.
     It is a ring, not ink:
     no text is read on it, and the day's own number is `--foreground`. That makes the badge's `orange` the
     one site where a rung's own ink carries **text** again (the two faces' initials are a role's
     ink on a mix that reaches a rung) — `UntilDatePicker`'s open-end label named
     `text-brand` until the date-component fix wave, measured **2.93** in noix light, and now
     names `text-primary`, which `noix` binds to `--brand-dark` for exactly this reason.
     `components/calendar-view/calendarClasses.ts` draws the same ring on its today cell and on
     the compact strip's unchosen today, read against the card (3.04 at worst, kingfisher light,
     the date panel's `--popover` entry with a new site); a chosen today in the strip takes the
     fill's ink as a 1.5px inset ring on the filled number (`CALENDAR_STRIP_NUMBER_CHOSEN_TODAY`),
     where an outline 2px outside it stood until 2026-12-25, and binds no rung; it needs no gap,
     because the strip's focus ring is drawn on the day button and never reaches the number.
     `components/month-navigator/monthNavigatorClasses.ts` draws it too (`MONTH_NAVIGATOR_DAY_TODAY`)
     on its today day, the panel's string, with the panel's gapped ring in the fill's ink on a
     selected today; against the
     column its light ring is recorded at 2.91-5.79
     and against the band's `--muted` at 2.78-5.58, both under 3:1 in kingfisher light only, and
     the dark ring is enforced (invariant 3, the month navigator's paragraph).
   - `components/presence/presenceClasses.ts` (`AVATAR_FACE`) takes `RecordAvatar`'s gradient
     for the presence face, the same `--brand-alt` far stop at the same 65/35 mix. The initials
     are read on it, as on the record avatar, and are held at 4.5:1 by that component's docblock
     and by no entry (`docs/residuals.md`, "Presence: what the contract cannot spell"). The two
     faces are not a sixth row of the table above, because they are measured, by hand, and clear
     4.5:1 everywhere; what they lack is an entry the gate could hold them to.

2. **badge hue `neutral`** — `bg-muted text-muted-foreground`, and the hue a badge gets when
   the caller names neither `tone` nor `hue`; the semantic `tone="neutral"` is `--foreground` on
   `--muted` and is a gated pair. Slice G gave the pairing a second site: the column menu's `off`
   tag, at 10px, where the playground's walk found it again at the same 4.34. Two sites is
   not a new decision, but it was more weight on the parked one, which the darker kingfisher
   light `--muted-foreground` of 2026-12-25 closed: every site reads 5.05 there now. The line chart's legend gave it
   a third: a hidden series' button under hover (`LEGEND_BUTTON`, `chart/LineChart.vue`), the same
   4.34 at 12.5px. Stage 16's compact appearance segment gave it a fourth: an option at rest in
   `AppearancePicker`'s `layout="segment"` (`appearance-picker/AppearanceSegment.vue`), the same
   4.34 at 12px. The pairing is the shipped segment's in every layout, but the segment layout is
   the only one drawn in a menu or a column.

   **Same pairing and same figure is not the same exposure, and the tag is the worse of the
   two sites.** Both sit well under WCAG's large-text threshold, so both are held to 4.5 and
   neither has an allowance to argue for — but the tag draws its 10px at `font-medium` and
   `uppercase` (`ColumnMenu.vue`), where the badge draws 10.5px at `font-bold` in mixed case
   (`badge/index.ts`). The same 4.34 is therefore carried by a lighter stroke, half a pixel
   smaller, in all caps. The owner's palette decision should see that asymmetry: the figure
   it turns on is the badge's, and the site that reads worst at that figure is the tag's.

   Both sides are contract
   roles, so nothing in the repository objects. It is also one of the ten tiles on the
   playground's own token page, whose note
   says unreadable text there is a theme bug: of those ten pairings in three themes and two
   modes, this is the only one below 4.5. All three themes are above 5.8 in dark. Since #269 the
   pairing is an entry, the hundred-and-twenty-fifth of `pairs`, enforced at 4.5:1 (5.05 at worst,
   kingfisher light), whose site names all four of these sites and the data table's current row.

3. **the demo's table head** — `<thead class="bg-accent-tint">` with
   `class="text-muted-foreground …"`. 4.196 with no accent, then 4.054 / 4.198 / 4.083
   under the teal, amber and indigo sets; graphite and noix pass at 4.76 and 4.96, with no
   headroom. `themes/kingfisher.css` identifies this exact problem and ships the cure —
   `--accent-head-ink: #5a5a5a`, which restores 5.909 — but that token is dormant and
   unreachable, so the demo cannot use it. (Closed 2026-12-25: kingfisher's light
   `--muted-foreground` is darkened to `oklch(0.52 0 0)` and `--accent-head-ink` is removed.) The demo is a wave's acceptance
   gate and doubles as the mockup a later UI approval is checked against, which is why it
   is on this list rather than filed as demo polish.

4. **kingfisher's dark `--brand-ink`** — `#5b6b6b`, restated unchanged from the light
   block under the comment "same rungs, same values". For this one rung that is
   substantively wrong: it is the rung the themes describe as ink, there is no second rung
   for a utility to pick in dark, and graphite and noix both change it in their dark blocks
   and say why in terms that apply here verbatim. The value is frozen by
   `tests/kingfisher.test.ts` because this theme carries an existing look over, so it is
   inherited rather than introduced — but a later wave moves utility sites onto
   `text-brand-ink`, and nothing else in the repository said so.

**Still five after the overlay slice, and that is a re-derivation rather than an assumption.**
At the close of the overlay slice, all 26 shipped families were walked in the browser in three themes, both modes and three
densities — 468 pages — and the eight overlay families produced no reading below 4.5 at all:
every finding was one of the four then above (three since stage 18 turned the destructive
button's hover solid), in kingfisher light, plus the rating glyph item 1 accounts for. No new rung use arrived with them. The list is the same list; nothing was
incremented.

5. **the code editor's selection band under the comment token** — `--syntax-comment` read over
   `--code-selection`, which is the band the editor paints behind selected text. The eight
   syntax roles are gated 4.5:1 against `--code-surface`, and the band is a second ground that
   nothing measures: the comment reads **1.67 / 2.12 / 2.06** over it in kingfisher, graphite and
   noix, the same in both modes because the surface does not follow the mode, and worse than
   any row above. It is a choice rather than an oversight. A share that clears 3:1 as a band
   (60%) takes the comment to 1.04 / 1.43 / 1.34, and the band the editor first drew, 35% of
   `--primary`, left it at 3.37 to 4.07 in light mode only because nobody could see that band
   there. In dark mode, where that band could be seen, it left the comment at 1.92 / 2.36 /
   2.31, so the new band is **worse** than the old one in dark mode in every theme: kingfisher
   reads 1.67 against 1.92, graphite 2.12 against 2.36, noix 2.06 against 2.31. The band's own figures are recorded in `contract.json` (`--code-selection`, an
   unenforced `indicators` entry). Since 2026-12-25 the text on the band is measured too: nine
   `pairs` entries read each of the eight syntax inks over `--code-selection` at its own alpha
   over `--code-surface`, recorded at 1.67-5.10, and the plain code ink there, enforced at 4.5:1
   and reading 5.87 at worst (kingfisher). **This commit removes one ground and adds another, and what
   separates them is when each is painted.** The active line's 8% wash was always under the
   text and cost the comment 0.84 to 0.92, so it is removed; the selection band is transient
   and user-initiated, appears over the one span a person has chosen, and is the only cue that
   marks it, so it is kept at a share that can be seen.

**Two new text-on-tint surfaces did arrive, and an earlier revision of this paragraph said
none had.** `Tabs` draws `--primary-on-wash` on `--accent-tint` in three places from two class
strings — the **selected pill tab** (`tabs/Tabs.vue:304`), and the untoned count tag of the
underline variant (`:313`), drawn inside a tab and inside the tabs menu button, where it sits on
the outline button's fill — which is the exact pairing the second limit below singles out as the
one the gate **refuses** rather than measures. That paragraph named one site, `SegmentedChoice`;
there are four, and `grep -rn accent-tint packages/vue/src` prints every class string that draws
them (three, beside comments). The figures do not change, because
the tokens and the grounds do not: 8.28 / 8.21 / 6.04 / 5.18 / 7.08 in the five theme/mode
pairs with a flat value, re-derived. What changes is the exposure. The selected tab is the
most-used control the slice shipped, and in **kingfisher dark** its label sits on a tint
nothing in this repository can evaluate.

**One more went to the owner with them, and it was deliberately not a sixth row: it was
measured.** The navigation row's focus ring, read against the fill a hovered or active row
takes — `--ring` on `--sidebar-accent`, `nav/navClasses.ts`, recorded in `contract.json` at
**2.90-10.22** until 2026-12-25. The floor is 3:1 rather than 4.5, because a focus ring is a
non-text indicator, and the 2.90 was **noix light**: under it there and nowhere else. Why it
belonged in this bundle although the gate held it: on a filled row the ring is the ONLY thing
that says where focus is. The ink is gated at 4.5 and the active row carries its bar, but neither
of those moves when focus arrives, so in that one theme and mode a keyboard user tabbing onto the
current row, or onto the row the pointer is over, got the cue at 2.90 against the surface it sits
on. **The owner's palette decision of 2026-12-25 closed it**: noix light's `--ring` is `#008a9e`,
and every ring entry is enforced at 3:1. The ring
stays inset on purpose (an outset ring clips at the list's edge, and the active row's bar hangs
outside its start edge), and it is `--ring` rather than `--sidebar-ring`, which reads 2.44
(graphite light) and 2.47 (kingfisher light, indicator path; 2.48 on the pair path) against the
column itself. In noix light the ring now reads, at worst: 3.90 against the column, 3.61 against
`--sidebar-accent` and `--accent` (the command palette's chosen row), 4.09 against the page, a
card and a popover, 3.76 against `--muted`, 3.94 on a 50% `--muted` wash and on the guides' 40%
one, 3.50, 3.55, 3.57 and 3.58 on the calendar's danger, info, success and warning washes, 3.38 on
a drop-marked tree row's wash over `--sidebar` and 3.55 on a drop-marked data table row's wash over
the page and a card; noix light was the thinnest of each before, at 3.12, 2.90, 3.28, 3.01, 3.15,
2.81-2.87, 2.71 and 2.85. A consumer colour's 10% wash over a card is still held by no entry,
because no entry can hold a consumer's colour: by hand the ring reads 3.34 to 4.02 on it in noix
light (the approved page's blue and near-black the thinnest), 4.98 at worst elsewhere
(`docs/residuals.md`, "Colour tones"), and a timeline row's ring on the playground's violet
(`#7c3aed`) reads 3.52 there.

This is the record, in one sentence: the gate measures 132 pairings
over thirty-one inks (`--primary-on-wash` thirteen times — on its own 10% wash over `--background`, over
`--card`, over `--popover` and over `--sidebar`, where the current tree row is drop-marked, on a 5% one over `--popover`, and plain on `--sidebar-accent`, where a navigation row is active,
plain on `--sidebar`, where a shut group names its page, plain on `--card`, where a stat tile's retry link and the
change diff's Show more button sit, plain on the page, where that button also sits, and plain on
`--popover`, where a panel's retry line or see-all link and a search select's resting action row sit, and on an opaque `--muted`, where a search select's action row is under the pointer, and on a 5% wash and on a 50% `--muted` wash over a card, where an availability grid's "+n" stands on today's column and on a weekend —
`--warning-on-wash` eight times, on a 10% wash over the page, over a card, over a popover and over a chosen row's opaque `--muted`, on an 8% one over a card, on a board's tray, plain on the page, where a comment composer's warning sits, and plain on a card, where a toned stat tile's value sits, `--sidebar-foreground` three times, a
resting row's label and a hovered row's where the theme leaves that ink unchanged, and a drop-marked tree row's name on a 10% `--primary` wash over `--sidebar`,
`--sidebar-accent-foreground` once, a hovered row's label where the theme re-inks it, plus
`--card-foreground` once, the stat tile's value on `--card`, `--primary-foreground`, `--warning-foreground`, `--success-on-wash` seven times, over the page, over a card, over a popover and over a chosen row's `--muted` and plain on the page, on a card and on a popover, `--success-foreground`,
`--info-on-wash` seven times, on a 10% wash of `--info` over the page, over a card, over a popover, over a chosen row's `--muted` and over a sidebar, where a running timer chip stands, plain on the page, and plain on a card, where an info stat tile's value sits, `--info-foreground` once, on `--info`,
`--muted-foreground`, whose fifteen entries are the idle chip's resting ink over a sidebar,
enforced since 2026-12-25 (it read 4.46 and was recorded before), a navigation section heading on the column itself, plain on the
page, on a card and on a popover, the paused timer chip's ink on a 40% wash of `--muted` over the page and over a
card, the QR code's themed placeholder sentence on that wash over a popover, and a target or chosen table row's secondary text, or a flat tree row's path on a hovered
row, on a 50% wash over the same two (the dropzone's hint on the one over the page), and a field box's unit and placeholder on the field's ground over the page and over a card (the date and time field's zone and the search select trigger's text among them) and over a popover, inside a dialog (a recurrence or a cron builder's fields), and a hovered calendar row's time on a 50% wash over a popover, and the current row's secondary ink on an opaque `--muted`, `--foreground` twenty-nine times, on `--muted`, on `--background`, on a card, on `--popover`, on `--sidebar`, on `--accent`, the paused
chip's time and the copy field's value on the same two 40% washes, the paused chip's time on that wash over a sidebar, the copy field's value inside a dialog on that 40% wash over a popover, the dropzone's headline on the 50% one over the page, the calendar's and the time picker's Clear on the 10% `--primary` hover wash over a popover, a rich editor's selected table cell on a 10% `--primary` wash over the page, a month navigator's hovered day on that wash over a card and over a sidebar, a data table's group header on a 5% `--primary` band over the page and over a card, and a hovered calendar row's title on a 50% wash over a card and over a popover, and on the field box's ground over the page and over a card, and on a numeric keypad key's ground inside a dialog: its `--background` fill in light, a 30% `--input` wash over a popover in dark, and an availability grid's tentative block's title on its 35% `--muted-foreground` hatch over a card and over `--muted`, and a chart's label on each series' 10% wash over a card,
`--card` once, an availability grid's busy block's title on the neutral fill, `--muted-foreground`, `--code-foreground` eight times, on
`--code-surface`, on `--code-selection` at its own alpha over it, where the code editor marks a selection, on a 10% wash of `--destructive` and of `--success` over it, where a diff
marks a line, on an 8% band of itself, where a diff folds a run and a log draws a heading, and on
a 20% and a 30% wash of `--syntax-attribute`, where a log marks a search hit and the current one, and on a 10% wash of itself, where the code editor's Tab hint draws a key chip,
`--syntax-meta` twice, a diff's hunk header on that band and over `--code-selection`, the other
seven syntax inks once each, over `--code-selection`, `--code-surface` once, the log's Jump to
latest pill on a fill of the code ink, `--accent-foreground` once, on `--accent`, `--background` once, on `--foreground`, `--destructive-foreground` twice, on a solid `--destructive` (a count, the solid destructive button and the wash button's hover) and on a 10% `--foreground` wash over `--destructive`, where the solid destructive button is hovered,
`--primary` six times, a link on the page and on a card, the time picker's Done and the calendar's Today plain on `--popover` and on their 10% hover wash over it, and a month navigator's hovered chevron on that wash over a card and over a sidebar, `--popover-foreground` once, the overlay's
title on its `--popover` panel,
`--destructive` seven times, over the page, a card, a popover, the column and a board's tray, and on the field box's ground over the page and over a card, and
`--destructive-on-wash`, which carries seven of the 132: the resting wash over the page, over a card and over a
popover, the badge's wash over a chosen row's `--muted`, an 8% wash over a card, and plain on the page and on a card). Of the
five above, four are closed and the fifth is among those 132, recorded; the second is among them
too since #269, enforced.

**One more the navigation ground adds, and it is not a pairing**, which is why the five above
stay five. It is a mark rather than an edge, and it is named here because the entry in
`contract.json` does not reach it. The second thing this paragraph used to list — the rail's
outer edge — is now an entry, closed below.

- **The column's outer edge is measured now**, and the sentence that said "nothing draws it
  today" was false from the commit that drew it: `navSidebarClass` carries
  `border-e border-sidebar-border` (`nav/navClasses.ts`), on the 216px column and the 56px rail
  both, so this branch draws the role against the content area beside it. The contract's older
  entry for that role measures the **guide-line** side, against `--sidebar`, which is a
  different colour from `--background` in all three themes and both modes, so its 1.20-1.43
  said nothing about the outer side. An edge with two sides is two entries rather than one
  figure that is wrong on one of them (`tests/contrast.test.ts`), and the second entry is now
  in the file: **1.26 to 1.57** on the gate's indicator path, 1.26 at worst in noix light, under
  3:1 everywhere and so recorded and unenforced, in the shape the guide line's range already
  had. Worth knowing before a theme moves on the strength of it: every shipped theme binds
  `--sidebar-border` and `--border` to one value today, which is why that range equals the
  `--border` against `--background` entry's — two roles all the same, and a theme may part them.
- **`--accent-base` under an accent set.** The role is enforced at 3:1 against `--sidebar`,
  and that holds for every **theme-level** binding: 8.95 / 12.11 / 9.07 / 6.46 / 3.12 / 7.51
  in the six theme/mode pairs, noix light setting the floor. But the accent sets rebind the
  role, and `pnpm theme:check` walks theme-and-mode selectors only, so no accent-set binding
  was measured anywhere until 2026-12-25, when `tests/accent-sets.test.ts` joined
  `pnpm theme:check` and began walking every set over its theme in both modes and all selector
  arrangements. Five of kingfisher's six read 7.17 to 12.11 against the column;
  `[data-brix-accent='amber']` in light bound `#e8732a` and read **2.91:1**, under the floor
  the entry enforces, and binds `#d4621f` now, 3.61 (the owner's palette decision, with
  `--primary` and `--ring` at `#a34c17`). Amber dark's today ring on a selected day read 1.00, the
  orange ring on the set's orange fill; since the owner gave that ring the fill's ink,
  `--primary-foreground`, it reads 6.29 and the suite enforces it. The public `checkTheme` still
  walks theme-and-mode selectors only.

The badge's semantic tones (`tone`: `neutral`, `info`, `success`, `warning`, `danger`) are the
role-bound alternative to the hue tones: `neutral` is opaque `--muted` under `--foreground` and the
other four are each a 10% wash of their role under that role's on-wash ink, in both modes with no
per-mode share, and every pairing is a `pairs` entry that
`pnpm theme:check` measures over the page, a card and a popover. A consumer's own `{ wash, ink }`
pair is drawn the same way and is the one thing that gate cannot see, so its owner adds it to
their own run of the exported theme check. A colour tone (`{ colour }`, or a `DerivedTone`), on the
badge, the chip and the calendar's events, is no entry either: `@noix-dev/brix-tokens/tone` derives
its ink and mark at run time and measures them there, against the page, a card, a popover,
`--muted` and `--sidebar` of the three shipped themes, and its `readings` are the consumer's to
hold in their own test; a theme of one's own passes its grounds (`toneFromColour(colour,
{ grounds })`).

One more thing worth knowing before reading this rule as absolute: the badge's `gray`,
`blue`, `purple`, `green` and `red` hue tones (the `hue` prop) name Tailwind's fixed palette (`bg-blue-50
text-blue-700`), which is neither a role nor a rung of a theme — deliberately
theme-independent status colour, and outside the gates because no `pairs` entry
measures it in any theme.

**"Not listed" is the weaker half of it, and an earlier revision of this paragraph stopped
there.** Four of those five hue tones hold at least one value this repository cannot evaluate
**at all**: Tailwind 4 writes its palette in `oklch()`, several of those rungs are outside
sRGB, and `src/contrast.ts` refuses an out-of-gamut colour outright rather than clipping it —
a clipped colour is not the one the value names, so a figure for it would describe a different
screen. Adding a `pairs` entry would not measure these; it would make the gate throw. Put
through `parseColor`, with the channel each one comes out at (re-derived here against
`tailwindcss@4.3.5`, which is what the lockfile holds — a palette revision moves them):

```
blue    dark  blue-500   1.023      purple  light purple-700  -0.026
blue    dark  blue-300   1.015      purple  dark  purple-500   1.027
green   light green-700 -0.111      purple  dark  purple-300   1.017
green   dark  green-500 -0.404      red     light red-700     -0.066
                                    red     dark  red-300      1.010
```

`gray` is the only one that parses throughout, in both modes. Nine values across four tones do
not, so **which colour a reader sees depends on their display's gamut and their browser's
mapping**, and no number in this repository describes it. That is a different kind of gap from
the five pairings above: those were measured and below AA, these cannot be measured here at all.

#### `pairs` carries a mode now, and what that cost to find out

This section used to say a `pairs` entry carries no mode, so the gate could only describe a
pairing whose tokens and shares are the same in light and in dark — which is not the normal
shape of a themed component here. It carries one: `modes` gives an entry per-mode values and
`null` says it is not drawn in that mode at all. A `mix` of 1 (the ground drawn at its own
alpha, as the code editor's selection band is) is allowed only for a role every theme declares
translucent, which `tests/contract.test.ts` holds.

What the change bought is not coverage of one more entry, it is the end of a false pass. The
destructive button hovered at `/20` in light and `/30` in dark until stage 18. With one share per
entry the gate measured the light share in both modes and reported **5.34** for a dark state the
button actually drew at **4.38** — a pass, in the one place a reader is told the ink is
readable. `text-brand-alt-dark dark:text-brand-alt-light` is the other shape, an entry whose
ink token itself differs by mode, and `modes` holds that too.

Knowing this is the difference between a gate with 132 entries and a gate that is
believed to cover the system. ADR 0006's instruction — "the list is the thing to extend when
a component invents a new text-on-tint surface" — can now be followed for the normal shape.

There is a **second** limit, and it is the one that stopped the obvious seventh entry. A
pair's `over` has to be an opaque colour the gate can parse: `src/contrast.ts` refuses a
translucent surface rather than guessing what is behind it, and it reads hex, `oklch()`,
`oklab()` and `rgb()` and nothing else. **Four sites** draw `--primary-on-wash` on
`--accent-tint` — `SegmentedChoice.vue:134`, and, new in the overlay slice, the selected pill
tab and the count tag inside a tab (`Tabs.vue:304` and `:313`), and the same count tag inside the
tabs menu button, over the outline button's fill — which clears AA everywhere it
can be measured by hand — 8.28 / 8.21 / 6.04
/ 5.18 / 7.08 in the five theme/mode pairs that have a flat value — but kingfisher's **dark**
`--accent-tint` is `color-mix(in oklab, var(--brand-light) 10%, transparent)`, a translucent
value by design, so that it reads as a tint over a card and over the page alike. Pointed at
it the gate does not fail the pairing, it refuses the measurement, which is a louder failure
than the one being prevented. Nor can the pairing be restated as a wash of `--accent-base`:
that is what the dark value is, and the light value is a flat hex that is **not** 10% of
`--accent-base` over anything. So `--accent-tint` is a token whose _kind_ changes by mode,
not just its value, and one entry cannot describe both.

**This limit is not the schema's, and an earlier revision of this paragraph said it was** —
"taken together with the mode limitation above, that is the schema change this needs". The
mode limitation is closed and this one did not move with it, because the two have nothing in
common. An entry can already name the opaque surface a translucent value sits on, which is
how kingfisher's dark `--border` and `--input` are measured: those are written
`oklch(1 0 0 / 10%)`, and `src/contrast.ts` reads an oklch alpha. `--accent-tint`'s dark
value is a **`color-mix()`**, and the maths has no branch for that function at all — so it
is refused one step earlier, before any ground could help. Closing it means teaching
`parseColor` to read `color-mix(in oklab, <colour> <share>, transparent)`, which is a change
to the shipped colour maths and its own decision, not a by-product of a schema change. Until
then the five flat values are measured by hand and the sixth is not measured.

A **third** limit stood here, and it is now **closed**. Every entry used to be ink on a ground
at 4.5:1, so the schema had no shape for a filled indicator measured against what surrounds it
— the 3:1 of WCAG 1.4.11, which a border, a divider or a resting pill edge has to clear.
`contract.json` has `indicators` for exactly that, and the edge pairings below are entries in
it, measured by `pnpm theme:check` and held to their recorded ranges rather than typed out
here. Re-derive them from the contract, not from this file.

Two consequences. The four figures this block used to describe as "composited by hand" are
machine-measured now: an indicator names the ground a translucent role composites over, so
kingfisher's dark `--border` and `--input` — declared `oklch(1 0 0 / 10%)` and `/ 15%`, which
the maths refuses on their own — go through the same path as everything else and come out at
**1.26**, **1.32**, **1.48** and **1.57**, which is what this file had written by hand. And
the register is what keeps them honest: a palette change that drags one of these further down
fails the gate, and one that lifts it over 3:1 fails too, with the message saying to enforce
the entry.

**Four** tokens draw the edges that do not clear it — `--input`,
`--border`, `--primary-foreground` and `--foreground`, the last at three alphas — over **nine**
pairings, and the figures are not a near miss — they are an order of magnitude out:

```
--input   against the page   1.26 1.48 1.28 1.63 1.26 1.82     (the outline button's dark edge,
--input   against a card     1.26 1.57 1.28 1.50 1.26 1.66      the open-end label, the readout box)
--border  against the page   1.26 1.26 1.28 1.44 1.26 1.57     (the tabs pill's resting edge,
                                                                the toast's container)
--border  against a card     1.26 1.32 1.28 1.33 1.26 1.43     (a row rule: the appearance
                                                                picker's, a row-actions row)
split-button join divider    2.54 1.93 2.63 1.80 1.98 1.74     (`primary-foreground/35`)
--foreground/10 vs its panel 1.24 1.13 1.23 1.18 1.23 1.16     (thirty-four declarations, below — a card's
--foreground/10 vs the page  1.24 1.24 1.23 1.28 1.23 1.27      own edge is this, not --border)
--foreground/25 vs the group 1.78 2.23 1.71 2.11 1.70 2.10     (the appearance swatch's ring,
                                                                over the --muted behind it)
--foreground/15 vs a popover 1.40 1.55 1.37 1.53 1.36 1.52     (a colour swatch's own edge,
                                                                `ColourPicker.vue`, and the colour
                                                                dot of `SearchSelect`'s option mark,
                                                                `optionRowClasses.ts`: decoration on
                                                                a filled swatch, recorded not raised)
```

Order: kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix dark.
`grep -rn border-input packages/vue/src` prints test lines and one comment in `button/index.ts`
as well as **four declarations**, in three files: the outline button writes `dark:border-input`,
so in light mode that edge is not drawn there. `UntilDatePicker.vue` draws `border-input` in both
modes, on the open-end label and on the toggle at rest, and `PinField.vue`'s read-only readout box
(`BOX_READOUT`) draws it too, so the two rows read light as well: 1.26 1.28 1.26, as `--border`
does, because every theme binds the two to one value there. (The colour picker's custom-hex field and the
icon picker's search field drew `--input` as well, over `--popover` at **1.26 1.57 1.28 1.50 1.26
1.66**, and were moved to `--muted-foreground`, **5.51 6.91 5.60 7.20 5.54 7.61**, which is the
rule for any active text field: its resting edge is `--muted-foreground`, never `--input`.) (`--input` is drawn in light as a _fill_ —
`disabled:bg-input/50` — which is a surface and not the indicator this block is about.)
kingfisher's dark `--border` and `--input` are translucent white (`oklch(1 0 0 / 10%)` and
`/ 15%`), so the gate refuses them outright and **all four** of their figures in that column are
composited by hand over the ground named — the same refusal `--accent-tint` gets above.

**`--foreground/10` is the edge of every panel and card in the catalogue, and thirty-four declarations
in twenty-four files draw it** (re-derived on 2026-12-31, from the grep below, which prints 69 lines,
after the tile grid's tile, loading shape and drag chip took it; on 2026-12-26 66 lines,
after the heatmaps' card box took the card's hairline and with the workflow builder's three and a
twelfth stat tile snapshot line, which had arrived since the last recount without one; on
2026-12-25 61 lines, after the readout's string moved from `chart/chartClasses.ts` to `lib/chartReadout.ts` and a pin
suite took it; earlier that day 60 lines, after the tree diagram's card, pill and caller-drawn node
took the card's hairline; on 2026-12-24
57 lines, after the calendar view's wall took the card's hairline and the timeline rows' suite pinned it in
a snapshot; earlier that day 55 lines, after the point map's popup took the panel's hairline; on 2026-12-23 54 lines,
after the user menu's slot suite pinned the panel's hairline in a snapshot; on 2026-12-22 53 lines,
after the timeline rows' box took the card's hairline; on 2026-12-19 twenty-one in eighteen files,
after the chat family's message toolbar took the panel's hairline; earlier that day twenty in
seventeen files, after the availability grid's box took the card's hairline, and nineteen in
sixteen files, after the drop area's
message panel and the data table's drag chip took the panel's hairline; earlier still on 2026-12-19 it
was re-derived after the line chart's readout moved into `chart/chartClasses.ts`, which left both
counts as they were; on 2026-12-18 it was re-derived after the dashboard grid's edit strip took the
panel's hairline, and with it the data table's two card strings and
the card suite's line, which had arrived since the last recount without one; on 2026-12-14 this paragraph said fourteen in twelve files,
re-derived after the QR code's plate took the card's hairline; on 2026-12-12 this paragraph said thirteen in eleven files, re-derived
after the file upload's stored row took a second, top-aligned string for its larger thumbnails; on 2026-12-10 this paragraph
said twelve, and its count of suite lines had missed two suites; before that it named
`date-picker/DateField.vue` and the small-screen sheet as two more sites after the date field's
phone calendar had moved onto the dialog's shared sheet, and before that said eleven and had missed
the calendar view, and eight, seven and six before that): `card/Card.vue`,
`appearance-picker/AppearancePicker.vue`, `select/SelectContent.vue`,
`dialog/DialogSurface.vue`, which also draws the small-screen sheet a date field's calendar and a
dialog's `sheet` are drawn on, a `--popover` panel that reads on the same pair, `menu/menuClasses.ts`,
`stat-tile/StatTile.vue`, the tile's card, which is a card's edge like `Card`'s,
`blocking-screen/BlockingScreen.vue`, the overlay's panel, which is the dialog's panel look over a
darker scrim (that ground is not one of the two rows), `board/boardClasses.ts`, a board card,
`lib/chartReadout.ts`, the readout of every chart that draws one, a `--popover` panel, `file-upload/readout.ts`,
the stored file's row at the small thumbnail and at the larger two, two declarations that are a
card's edge, `calendar-view/calendarClasses.ts`, the grid's box, the agenda's and the
wall's, three declarations that are a card's edge, `data-table/cardClasses.ts`, a data table's card and the
card that stands for an empty or a failed list, two declarations that are a card's edge,
`dashboard-grid/dashboardGridClasses.ts`, a widget's edit strip, which is the panel's look on
`--popover`, `drop-area/dropAreaClasses.ts`, the message panel while files are over the area, and
`data-table/dataTableDragClasses.ts`, the chip pictured under the pointer while rows are dragged,
both the panel's look on `--popover`, `availability-grid/availabilityGridClasses.ts`, the grid's
box, which is a card's edge, `timeline-rows/timelineRowsClasses.ts`, the rows' box
(`TIMELINE_ROWS_BOX`), a card's edge too, `point-map/pointMapClasses.ts`, the popup
(`POINT_MAP_POPUP`), the panel's look on `--popover`, `tree-diagram/treeDiagramClasses.ts`, a tree diagram's card, pill and caller-drawn node (`TREE_DIAGRAM_NODE`, `TREE_DIAGRAM_PILL`, `TREE_DIAGRAM_CUSTOM`), three declarations that are a card's edge, `heatmap/heatmapClasses.ts`, the heatmaps' card box (`HEATMAP_BOX`), a card's edge,
`workflow-builder/workflowBuilderClasses.ts`, a workflow builder's outline and canvas box on a card,
a canvas block and the side panel (`WORKFLOW_SURFACE.card`, `WORKFLOW_BLOCK`, `WORKFLOW_PANEL`),
three declarations that are a card's edge,
`chat/chatClasses.ts`, a chat message's toolbar (`CHAT_TOOLBAR`), the
panel's look on `--popover` too, `tile-grid/tileGridClasses.ts`, a tile and a loading shape (`TILE`,
`TILE_SHAPE`), a card's edge, and the drag chip (`TILE_DRAG_PREVIEW`), the panel's look, and `qr-code/qrClasses.ts`, the QR code's plate, whose ground
is the fixed white of ADR 0036 rather than a role, so of the block's two rows only the one against
the page reads it. `grep -rn 'ring-foreground/10' packages/vue/src`
is the whole list; it prints thirty-five more lines, a comment in `menuClasses.ts` and one in
`data-table/cardClasses.ts`, and thirty-three in the suites: twelve snapshot lines in
`stat-tile/StatTile.test.ts`, four in
`dialog/DialogBaseRender.test.ts`, two in `session/SessionDialogs.again.test.ts` and in
`lib/linkDoor.pin.test.ts`, and one each in `card/Card.test.ts`,
`dialog/Dialog.test.ts`, `dialog/DialogPhone.test.ts`, `blocking-screen/BlockingScreen.test.ts`,
`board/Board.pointer.test.ts`, `nav/NavSidebar.counts.test.ts`, `file-upload/FileUpload.test.ts`,
`row-actions/RowActions.test.ts`, `settings/Settings.test.ts`, `qr-code/QrCode.test.ts`,
`timeline-rows/TimelineRows.test.ts`, `user-menu/UserMenu.slots.test.ts` and
`chart/chartReadout.pin.test.ts`. It
has **two** rows because it is a `ring-1`, which Tailwind paints as a box-shadow _outside_ the
border box: the translucent ink therefore composites over whatever is behind the panel rather
than over the panel, and is then read on both of its sides. In light mode `--background`,
`--card` and `--popover` are the same colour in all three themes, so the two rows agree; in
dark the panel is lighter than the page and the edge reads **lower** against the panel it rings
(1.13–1.18) than against the page beyond it. A single figure of 1.23–1.32 is what an _inset_
ring would measure, which is not what any of the thirty-four declarations draws.

**The appearance swatch's ring is the same shape, and the edit that added the row above got it
wrong first.** `appearance-picker/AppearanceSegment.vue:181` is `ring-foreground/25 … ring-1` on
a `size-3.5` circle filled `bg-[var(--primary)]`, inside a `ghost` `Button` — which has no
resting background — inside the group's `bg-muted` container (`:150`). So the outset ink
composites over `--muted`, not over the fill it circles, and the row above reads that side:
**1.78 2.23 1.71 2.11 1.70 2.10**, under 3:1 in all six. Against the `--primary` fill it rings
it is **4.81 4.59 5.18 2.65 3.13 3.08**, which clears in five pairs of six and is in the closing
paragraph with its one miss. The figures first shipped here — 1.27 1.08 1.19 1.24 1.34 1.15 —
were the ink composited over the fill and read against the fill, which is the inset reading this
very paragraph was written to correct, made two rows down from it.

One thing the two rows do not say, because the block has no column for it: the swatch carries
`:data-brix-theme="option.value"`, so its ink and its fill are the **offered** theme's and the
`--muted` behind it is the **current** theme's. The diagonal is what the six figures read. Off
it the numbers barely move — kingfisher's swatch reads 4.81 / 4.82 / 4.82 against its own fill
in the three light modes and 4.59 / 4.41 / 4.51 in the three dark ones — but they move enough to
change the sentence: **graphite's swatch misses 3:1 in every dark mode** (2.76 kingfisher, 2.65
graphite, 2.71 noix), not only on its own theme, and noix's sits on the bar in graphite dark at
3.00. So the near miss belongs to a swatch, not to a theme.

That row also **corrects an attribution**: a card's own edge is this ring, not `--border`.
`components/card/Card.vue` carries no border class at all, and an earlier revision of the
`--border`-against-a-card row named one. What that row actually describes is a row rule drawn
on a card — the appearance picker's `divide-border`, a row-actions row's `border-b`.

**None of these is a gate failure, because none of them is gateable**, and none is a finding
either: the playground's instrument reads ink, not edges. Whether a 1.26 edge is acceptable (it
is decoration beside a cue that carries the state) or whether these want a 3:1 role of their own
was one palette decision with all nine rows above, not nine oddities, and the owner's palette
decision of 2026-12-25 accepted them as they are: the rows are recorded and stay under 3:1.

What is deliberately **not** in the block. A figure here needs its ground named or it is not a
figure, so each of these carries every ground it is drawn on:

- `--muted-foreground`, the resting edge of every field (`Input`, `SearchField`, `Textarea`, `SelectTrigger`,
  `Combobox`, `Checkbox`, `SegmentedChoice`, `SearchSelect`, `FilePreview`, and the field boxes
  of `TimePicker`, `ColourPicker`, `IconPicker`, `MultiSelect`, the tag input, the recipient field and the slider's number field): **5.49–8.32**
  against the page, **5.49–7.61** against a card.
- `--primary` as a checked or active edge (`Checkbox`'s checked box, the active pill in `Tabs`,
  the chosen option in `SegmentedChoice`): **5.79–13.38** against the page, **5.79–12.11**
  against a card or a popover, and **5.18–8.28** against the `--accent-tint` it fills on the two
  active sites, in the five theme/mode pairs with a flat value — kingfisher dark's is the
  translucent `color-mix` the gate refuses. Across every other surface role the contract
  defines, the worst is **4.31** on `--input` in graphite dark; no site puts this edge there, so
  that figure is a floor rather than a reading.
- `--warning`, the textarea's limit edge: **5.02–10.62** against the page, 5.02–9.61 against a
  card, and **4.38–9.18** against the `bg-warning/10` it encloses.

The appearance swatch's ring, read against the `--primary` fill it circles, is the one entry
here that does not simply clear: **4.81 4.59 5.18 2.65 3.13 3.08**, where **graphite dark's
2.65 misses**, and off the diagonal graphite's swatch misses in all three dark modes (the
paragraph above has those). It sits here rather than in the block because the block's premise is
that its rows are an order of magnitude out and this is a near miss — but it is a real miss, and
the palette decision the block asks for should carry it.

One ground the contract cannot yet express: the calendar's today ring read against a day inside
a range, which sits on `bg-primary/20` (`date-picker/CalendarPanel.vue:212`). An indicator's
`against` is a bare role, and only its ink side carries `alpha` and `over`, so a translucent
ground has no spelling; measuring the ring against full `--primary` would report a pairing the
component never draws. The ring's other two grounds are registered. A ground share with its
own backdrop (the ground read as `wash(against, againstOver, againstMix)`) would close it.

The focus ring, the invalid border and `SearchSelect`'s halved quick-create edge are measured in
"The control-state recipe" below rather than here.

`packages/vue/src/portability.test.ts` additionally rejects any role a component names that
the contract does not define — a utility naming a role that does not exist compiles to
nothing at all.

### 4. In raw CSS, write `var(--brand)`, not `var(--color-brand)`

`--color-*` are Tailwind's `@theme inline` aliases in `packages/tokens/src/wiring.css`. They
exist so that `bg-primary` and `text-brand-alt-dark` resolve; the **utility** names are
fine and expected. But a raw CSS value — a gradient stop, a `color-mix()`, a shadow — names
the role token, because the alias is an implementation detail of `@theme inline` that has
already moved once inside Tailwind 4.x, and a value leaning on it breaks on an upgrade with
nothing to say why. The role token is also what every theme file writes, so the two read
alike. Enforced by `portability.test.ts`.

### 5. `normal` deletes the density attribute

Both density axes are user preferences written to the document root, and `normal` writes
**no attribute at all** — never `data-brix-table-density="normal"`. `applyTableDensity` and
`applyPageDensity` in `packages/core/src/appearance/appearance.ts` delete the attribute for that value. The content
width keeps the same rule on its own axis: `full`, its default, writes no
`data-brix-content-width` attribute, and only `boxed` is ever written.

The table axis has four ordered steps, roomiest first: `comfortable`, `normal`, `compact`,
`dense`; the page axis has three (`normal`, `compact`, `dense`). Every rule in
`packages/tokens/src/density.css` is built on the rule above and names a written value. None
tests the attribute's mere presence any more: the row menu's padding rule did
(`[data-brix-table-density] [data-slot='table-cell'] [data-slot='row-actions']`), and once
`comfortable` became a written value that form would have reached the roomier step too, so it
names `compact` and `dense`. A presence selector is sound only while every written value wants
it, and writing `normal` would fire it on a page whose owner chose the default. Both halves are
pinned, and it is worth knowing exactly what to: `tokens/tests/density-css.test.ts` holds every
**table** rule to `[data-brix-table-density='comfortable'|'compact'|'dense']` — the pattern is
what keeps the value `normal`, and the bare presence form, out of the file — and every **page**
rule to `[data-brix-page-density='compact'] [data-brix-page-shape]` or its `dense` twin.
`core/src/appearance/appearance.test.ts` asserts that `normal` leaves no attribute behind. Keep both sides
that way rather than "simplifying" either.

The control size (`data-brix-control-size`, ADR 0027) is a third axis on the same rule, and it
is not a density: the application sets it for its device. `normal` deletes the attribute, and
every rule in `packages/tokens/src/control-size.css` names the value,
`[data-brix-control-size='touch']`, never the bare presence form
(`tokens/tests/control-size-css.test.ts`). One half differs on purpose: with **nothing** stored,
`initControlSize` and the boot script leave the attribute as the markup wrote it, because a
kiosk writes it into its own document and an empty store must not take it away. The content
width does not: it is a person's preference like the densities, so `initContentWidth` with
nothing stored deletes a hand-written attribute.

The control size is read in script in exactly one place: the range picker draws one month at the
touch size, because a month count is not something a stylesheet rule can set, and it reads the
root's attribute through core's `readControlSize()` as its calendar opens, never while rendering
(a server cannot know the attribute); a size set only on a subtree reads as `normal` to that
call. Every other part takes the size from `control-size.css` alone.

### 6. The appearance storage keys cross over

```
<prefix>.theme        the theme NAME         applyThemeName    / initThemeName
<prefix>.mode         light | dark | system  applyTheme         / initTheme
<prefix>.tableDensity the table axis         applyTableDensity / initTableDensity
<prefix>.pageDensity  the page axis          applyPageDensity  / initPageDensity
<prefix>.controlSize  normal | touch         applyControlSize  / initControlSize
<prefix>.contentWidth full | boxed           applyContentWidth / initContentWidth
```

The content-width key is opt-in: `initAppearance` and `appearanceBootScript` read it only when given
`contentWidth: true`, so without the option both do exactly what they did before it existed.

The function names read backwards and are inherited: `initTheme` applies the colour
**mode**, `initThemeName` applies the **theme**. Read the key, not the name. Point
`initThemeName` at the mode key and the page gets `data-brix-theme="dark"` — an attribute no
theme stylesheet matches, so all 71 roles are unbound at once and every utility built on
them resolves to nothing.

### 7. The label injection key is `Symbol.for`, deliberately

The key is `Symbol.for('noix.brix.ui-label-overrides')`, taken from the global symbol registry
in the private module `packages/vue/src/lib/labelOverrides.ts` (core holds the label contract,
the family constants and the merges, and no framework; ADR 0020). What it carries is the
overrides alone, with every `undefined` key dropped, never a merged table: each component lays
them over its own family's defaults (ADR 0035). The contract
only works if the provider and the consumer — which live in different packages — hold the
same key. The React package keeps its own key,
`Symbol.for('noix.brix.ui-label-overrides.react')` in its `lib/labelOverrides.ts`, and does not
meet this one (see "For React contributors"). Both keys replaced the older `noix.brix.ui-labels`
ones when the content changed shape, so a copy of a package from before that change and one from
after it do not see each other's overrides. If the dependency tree ever resolves two copies of the package (two versions
hoisted differently, a `link:` beside a registry install), a module-level `Symbol()` gives
each copy its own key, `inject` falls back to the English defaults, and the application's
own wording disappears with no error anywhere. Do not "modernise" it. The language provider
(`packages/vue/src/language.ts`) takes its key from the same registry, for the same reason, and
so does `SortableGroup`: its lists inject `Symbol.for('noix.brix.sortable-group')`, and the React
group keeps its context on `globalThis` under `Symbol.for('noix.brix.sortable-group.react')`, so a
second copy of the package still finds the group round its lists.

### 8. `@source` lives in the package that owns the components, relative to itself

Tailwind 4 scans the tree of the application it runs in and stops there — it never reaches
`node_modules`. A class that only a component here uses therefore never compiles for a
consumer unless the package declares its own sources. That declaration is
`@source './components';` in `packages/vue/src/styles.css`, beside the components, and it is
written relative to itself because that is the only path that is correct both in this
workspace and under `node_modules/@noix-dev/brix-vue`. A declaration in the tokens package would
have to name the distance between two packages, and that distance differs between the two
layouts — so one of them would be wrong, and **a wrong `@source` path fails exactly as
quietly as a missing one**: the markup ships, the rule does not.

The same stylesheet excludes the suites (`@source not './components/**/*.test.ts'`), so a
fixture class in a test cannot compile into a consuming application.

The one class-bearing module outside `./components` is named on its own:
`@source './lib/chartReadout.ts';`, the readout, legend and mark-focus strings every chart kind
shares (stage 25, X-5 A). Without it those classes compiled in this workspace, where the
playground scans the whole package, and dropped out of a consumer's stylesheet with a green
build (`min-w-[170px]`, `stroke-ring`, the readout's row grid, the legend's
`aria-[pressed=false]:` ink). `src/styleSources.test.ts` in each package asks Tailwind for the
declared sources, walks the files they reach and requires every class token of the module to
be written in one of them; a new module of class strings under `src/lib/` is named the same
way, and its tokens joined to that suite.

Two consequences worth knowing: the declaration makes that directory a build input for
every consumer, so anything dropped in `src/components/` is scanned (an `.html` file there
is, measurably, picked up) — and a consumer who forgets to import
`@noix-dev/brix-vue/styles.css` gets part-styled components with no error.

There is a third, and it is the one consumers actually hit: `styles.css` holds no
`@import 'tailwindcss'`, so `@source` binds to the Tailwind root the file is imported
**into**. All three stylesheet lines must therefore sit in **one CSS file**. Three
separate imports from a bundler entry such as `main.ts` is three roots, not one, and the
component stylesheet then compiles to nothing: measured in a real application, 16 kB of
component CSS silently gone with a green build. Giving `styles.css` its own
`@import 'tailwindcss'` to make the standalone case merely fat instead of empty was
measured and rejected — in the one-file layout it duplicates the preflight and the layer
declaration for +4,094 bytes and not one new selector. The README carries the warning;
that is the whole defence, so do not quietly reword it away.

The same holds for `@noix-dev/brix-tokens/wiring.css`, the wiring without Tailwind's entry and
without the page rules (ADR 0032). It holds no `@import 'tailwindcss'` either, so its
`@theme inline` aliases, its variants and its `font-heading` utility bind to the Tailwind root the
file is imported **into**, as `styles.css`'s `@source` does. A document page without Preflight
therefore puts the layer statement, Tailwind's theme and utilities, the wiring, the theme and
`styles.css` in one file. A shadow root takes the ordinary entry, Preflight included, in one file
with `shadow.css`, the theme and `styles.css`; `shadow.css` holds the registered properties only
and states no layer order, because Tailwind's entry states it.

### 9. The packages ship source, not a build

There is no compile step and no `dist`. Each package's `files` names `src` and nothing
else — the three packages whose suites live inside `src` exclude them there — and the
`exports` map points straight at source: `.css` (the entry; `./wiring.css`, the wiring without Tailwind's entry and without the page rules; `./shadow.css`, Tailwind's registered properties for a shadow root only, beside the ordinary entry; `./host.css`, the four properties a host page sets on a widget, mapped to roles inside its root, ADR 0044; the themes; the fonts; ADR 0032), `.ts` (the colour maths, the theme check, the runtime accent; ADR 0033; a tone from any colour, `./tone`; ADR 0041) and `.json` (the contract, the registry; ADR 0021) in the tokens package — where `src/css.ts`, the reader the check uses, ships in the tarball but is not an export and is private, reachable only through `./theme-check`, as `src/readings.ts` is only through `./theme-check` and `./accent`, `src/accentEntries.json`, the accent's slice of the contract that `pnpm accent:entries` writes and the tokens suite holds to it (ADR 0044), only through `./accent`, `src/lightness.ts` only through `./accent` and `./tone`, and `src/accentGrounds.ts` only through `./accent`, which re-exports its function, and `./tone`, and `src/base.css`, the entry's page rules, ships and is imported by the entry alone — `.ts`, `.tsx` and `.css`
in the components packages (the React package's barrel is a `.ts` file that re-exports `.tsx`
components), and in `core` both `.ts` and the label catalogues as
`./catalogues/*.json` (`de.json`, `en.json`, `fr.json`, `nl.json`, `pl.json` and `ro.json` are public API, not internals, and so are the
per-family slices the same pattern reaches, `catalogues/<lang>/<family>.json`; ADR 0035), plus
`./package.json` in all four. So the consuming application's own bundler compiles the
components and its own Tailwind compiles the classes. That is what lets a theme, a mode and
an accent set all change the same utility at runtime. Core has one runtime dependency,
`@floating-ui/dom` (`^1.8.0`, the range the engines' Floating UI bindings use), and it is there
for one reason: a portal target said to be turned (`rotation`, ADR 0030's amendment of 2026-12-20)
wraps that library's shared platform, so it has to be the very copy the engines place with. Two
copies in a consumer's tree fail silently (the panels are placed as though nothing were turned),
which is why the proof asserts one copy in its Vue, React and Nuxt applications.

It also means the `exports` map **is** the public API, that a syntax a consumer's toolchain
cannot read is a breaking change, and that `src/index.ts` is the only door for the families in the barrel and **not** for
eighteen — a figure re-derived from `packages/vue/package.json`'s `exports` map, never carried forward
from the number written here before, because it was stale by three the first time anyone checked. One more entry is a door but not a family's: `./icons` (`src/icons.ts`) re-exports every glyph of the internal `icon/` directory, name for name, and nothing else (ADR 0013's amendment of 2026-12-26). It sits outside `components/`, so the directory stays internal: no family file, no page, no facts bar of its own, and the barrel still exports no glyph. Ten of its glyphs are drawn by no component (the folders, the drives and the file types, ADR 0013's amendment of 2026-12-31). Its glyphs are documented as the "Icons" group of `docs/api/reference/functions.json`, the server suites list it in `NOT_A_DOOR` (`examples/serverHarness.ts`), and the first proof applications import one glyph from it in each package. `pnpm parity:check` holds the two packages' doors to the same names (`iconsParity` in `scripts/parity-check.mjs`), and the icon suites pin the glyphs whose docblocks name a deviation from the 2px, no-fill drawing (`BoldIcon`, `ListIcon`, `MailDotIcon`).
`DatePicker`, `DateRangePicker` and `DateTimePicker` ship as `@noix-dev/brix-vue/date-picker`,
`@noix-dev/brix-vue/date-range-picker` and `@noix-dev/brix-vue/date-time-picker`, and carry
`@internationalized/date`, declared as an optional peer; `ImageCropDialog` and `ImageUpload` ship
as `@noix-dev/brix-vue/image-crop-dialog` and `@noix-dev/brix-vue/image-upload`, and carry `cropperjs` (`^2.3.1`),
declared the same way. `ImageUpload` carries no import of the library itself: it statically
imports the crop dialog, which is why it is behind a door (the ADR's amendment of 2026-11-27).
`FileUpload`, the plain dropzone of the same slice, needs no library and is in the barrel.
`GanttChart` ships as `@noix-dev/brix-vue/gantt-chart` for the same reason: its week scale takes
the week start from `date-picker/CalendarPanel.vue`, and it declares no peer of its own (the ADR's
amendment of 2026-12-25). `MonthNavigator` ships as `@noix-dev/brix-vue/month-navigator` for the calendar view's reason: it
takes the week-start rule from `date-picker/CalendarPanel.vue` and declares no peer of its own
(the ADR's amendment of 2026-12-17). `RecurrenceField` ships as
`@noix-dev/brix-vue/recurrence-field` for the same reason: its builder's last date is a
`DatePicker`, and it declares no peer of its own either (the ADR's amendment of 2026-12-19).
`RuleBuilder` ships as `@noix-dev/brix-vue/rule-builder` for the same reason: a date rule's value
is a `DatePicker`, and it declares no peer of its own (the ADR's amendment of 2026-12-25).
`WorkflowBuilder` ships as `@noix-dev/brix-vue/workflow-builder` for the same reason one step
further out: its branch conditions and `rules` settings are a `RuleBuilder`, and it declares no
peer of its own (the ADR's third amendment of 2026-12-25).
`RichEditor`, `CodeEditor`, the two bar charts, the line chart and the scatter chart ship as
`@noix-dev/brix-vue/rich-editor`, `@noix-dev/brix-vue/code-editor` and `@noix-dev/brix-vue/chart`,
and carry the fourteen editor packages (the eight they always need, with
`@codemirror/lint` for the code editor's diagnostics and the rich editor's five preset libraries,
each loaded with `import()` only for its prop, from a module the editor itself reaches only by
`import()`, so a plain editor bundles none of the presets' code and a consumer's type check reads
none of their types) and `chart.js` with `vue-chartjs`. The barrel's own chart kinds (stage 25:
`pie-chart`, `heatmap`, `treemap-chart`, `sankey-chart`, `radar-chart`, `distribution-chart`,
`funnel-chart` and `waterfall-chart` today) draw in SVG, the funnel in HTML rows, from core's layouts and reach no chart library, so they are not behind the door; the scatter and bubble
chart (`ScatterChart`) draws on chart.js and is in it, beside the line chart. `entry.test.*`
forbids the door's directory and its exports in the barrel, not the word. `CommentComposer` ships
as `@noix-dev/brix-vue/comment-composer` and is
the second door of `ImageUpload`'s kind and the first one step further out: it carries no library
and does not import a library-bearing family's library either — it statically imports
`rich-editor`, whose own optional peers are the three tiptap packages it always needs and the five
its presets load with `import()` only for their prop (`@tiptap/extension-mention` and
`@tiptap/suggestion`, `@tiptap/extension-table`, `@tiptap/extension-image` and `@tiptap/pm`), so an
editor given no preset builds without them (the proof's plain editor applications). The fourth
preset, `mergeFields`, adds no peer: its chip is a node of the library the editor always needs, and
its typed trigger reuses two of the five, `@tiptap/suggestion` and `@tiptap/pm`; its run time, its
Field menu and a consumer's toolbar menu are reached by `import()` only, because the menus draw the
menu family (ADR 0014's amendment of 2026-12-18). Proven, not argued:
exporting it from `src/index.ts` on purpose reddens `pnpm proof` (measured 2026-12-02).
`CommentMessage` and `CommentThread`, its siblings, reach no library and are in the barrel. The composer names the editor props a caller may set in `CommentComposerEditorProps` (`editorProps`), so a new prop of `RichEditor` is added there or is the composer's own.
`ChatComposer` ships as `@noix-dev/brix-vue/chat-composer` and is a door of the comment composer's
kind (stage 13's approved page, decision 1): it renders `RichEditor`, and its door module is one
module of the barrel family `chat` (`chat/composer.ts`), whose `ConversationList`, `ChatStream` and
`ChatMessage` reach no library and are in the barrel. The proof's graph check catches it through
the editor's directory, and its first application renders it through the door. The rich editor's content rules live in the barrel family `prose` (`prose/contentRules.ts`, which imports nothing), and the editor imports them from there: a door family may import a barrel family's module, never the other way round, so the proof needs no exemption (ADR 0014's amendment of 2026-12-10).
`CalendarView` ships as `@noix-dev/brix-vue/calendar-view` and is a door of the same kind: it
imports the week-start rule from `date-picker/CalendarPanel.vue`, which carries the date library,
and declares no peer of its own. ADR 0014 decides this and its
"Measured afterwards" note records what the split does and does not buy: `reka-ui` depends on the
library directly, so it is in every consumer's tree, and a barrel that reached it would still
build (the package manager links it beside `@noix-dev/brix-vue`). What the split gives is the declared
peer contract and an invariant: **no module of `@noix-dev/brix-vue` outside the three subpaths may import
the library.** `pnpm proof` holds that on the module graph, in a third application that imports
`Button` from the barrel (regression-checked by exporting `DatePicker` from the barrel on
purpose; the build and the bundle both stay green then, only the graph check fails).

`cropperjs` is the other kind of peer: unlike the date library it is in nobody's tree unless
they ask for it, so the same third application installs the packages **without** it (asserted
absent from the install, not assumed) and builds against the barrel. Two things are proven there
and the proof's summary names them separately. **The install** shows the barrel builds with the
cropper absent, which is what a consumer who never renders one gets; it does **not** catch a
regression, because a barrel that exported the crop dialog on purpose still built (measured, as
with the date library: nothing renders it, and the bundle held no trace of it). **The module
graph** (neither cropper family nor `cropperjs` is in it) is the check that failed on that
regression. A first application, with `cropperjs`
installed, renders both cropper subpaths and asserts the bundle carries them. `QrCode` ships as `@noix-dev/brix-vue/qr-code` and carries `uqr`
(`^0.1.3`), declared the same way and named by one private module of the family,
`qr-code/loadGenerator.ts`, only through `import()`, so an application that imports the door and
draws no code fetches no generator chunk (ADR 0036). The "Can't scan?" companion a setup flow
draws round it is a composition and not a component: the door exports `QrCode` alone, and the usage
example composes the code, a caption and a `Disclosure` holding a `CopyField` whose `display` is
`groupText(key, 4)`. `uqr` is a peer of the
same kind as the cropper and is proven the same way: the first application installs it and renders the QR door,
the bare one has it absent, and its graph check fails on any module of `qr-code/`, on `uqr` or on
the stand-in Vite puts in its place (regression-checked by exporting `QrCode` from the barrel on
purpose: the graph check failed, and whether the build would fail without it is not measured;
ADR 0014's amendment of 2026-12-14). `LocationMap` ships as `@noix-dev/brix-vue/location-map` and
carries `leaflet` (`^1.9.4`), declared the same way and named by one private module of the family,
`location-map/loadMap.ts`, only through `import()`, so a server draws the map's loading state and an
application that imports the door and draws no map fetches no library chunk. The library's own
stylesheet, `leaflet/dist/leaflet.css`, is imported by the family module the door exports
(`location-map/LocationMap.vue`, not the re-exporting `index.ts`, which a bundler may skip because
`sideEffects` names only `.css` files) and by no other file, never by `styles.css` or the barrel,
so importing the door needs the peer installed to build (the approved page's decision 7; ADR 0014's later
amendment of 2026-12-20). The proof's lists name the door and the library as they name the
QR code's, and **that part of the proof has not been run**: no regression run was made for it.
`PointMap` ships as `@noix-dev/brix-vue/point-map`, a second door on the same peer: it names no
library of its own and loads it through the location map's loader (`location-map/loadMap.ts`), so
that module stays the only one that names the library's code, and its family module
(`point-map/PointMap.vue`) imports the library's stylesheet as the location map's does. The proof's
graph checks reach its directory, and it has not been run either. The three families
once listed here as planned — `rich-editor`, `code-editor`, `chart` — have all landed, and
`comment-composer` with them.

**The React package takes the same doors under the same names** (ADR 0014's two amendments of
2026-12-08 and its amendment of 2026-12-09), and which of its families are doors is read from
`packages/react/package.json`'s `exports` map, never from a count written here. Today that map
names `calendar-view`, `month-navigator`, `recurrence-field`, `rule-builder`, `gantt-chart` and
`workflow-builder` (doors for the
date libraries they reach through `../date-picker`),
`image-crop-dialog` and `image-upload` (`cropperjs`, `^2.3.1`), `chart` (`chart.js`,
`^4.6.1`), `code-editor` (`codemirror`, `@codemirror/state`, `@codemirror/view`,
`@codemirror/language` and `@lezer/highlight`, and `@codemirror/lint`, `^6.9.8`, which the
diagnostics load with `import()` only when they are given), `rich-editor` (`@tiptap/core`, `@tiptap/starter-kit`
and `@tiptap/extension-link`, and for the presets the same five as the Vue door, each `^3.35.1`),
`comment-composer`, `chat-composer`, `date-picker`,
`date-range-picker` and `date-time-picker` (`react-aria`, `^3.54.0`, `react-stately`, `^3.52.0`,
and `@internationalized/date`, `^3.12.4`; ADR 0026), `qr-code` (`uqr`, `^0.1.3`; ADR 0036), and
`location-map` and `point-map` (`leaflet`, `^1.9.4`; ADR 0014's amendment of 2026-12-20), every library declared in the same three
places as in the Vue package and, where the Vue package declares it too, at the same range. Four of
them carry no library of their own and are doors for what they import: `ImageUpload` imports the
crop dialog, `CommentComposer` and `ChatComposer` import the rich editor, and `WorkflowBuilder`
imports the rule builder; the range and the date-and-time picker
reach their libraries only through `../date-picker`, as in Vue, and so do `calendar-view` and
`month-navigator`, which take only the calendar's week-start rule and the private date defaults
from there, `recurrence-field`, which takes the week-start rule and draws a `DatePicker`, and
`rule-builder`, which draws a `DatePicker` for a date rule's value, and `gantt-chart`, which takes
only the calendar's week-start rule from there, and `workflow-builder` reaches them through
`../rule-builder`. The React families drive their
libraries with no wrapping package, so nothing stands for `vue-chartjs` and `@tiptap/core` is
declared where the Vue package declares `@tiptap/vue-3`; and the date doors declare `react-aria`
and `react-stately`, which the Vue ones do not, because the React calendar is React Aria's where
the Vue one is `reka-ui`'s. A React consumer has none of the three date libraries unless they
install them (`radix-ui` brings none, where `reka-ui` brings the date library to every Vue one).
**No module of `@noix-dev/brix-react` outside a door family's directory imports that family's
library**: `chart.js` only under `components/chart/`, the CodeMirror and Lezer packages only under
`components/code-editor/`, tiptap only under `components/rich-editor/`, `cropperjs` only under
`components/image-crop-dialog/`, the three date libraries only in
`components/date-picker/CalendarPanel.tsx`, `uqr` only in `components/qr-code/loadGenerator.ts`,
`leaflet` only in `components/location-map/loadMap.ts` (and its stylesheet only in
`components/location-map/LocationMap.tsx` and `components/point-map/PointMap.tsx`), of the comments directory only
`CommentComposer.tsx` imports the rich editor, of the chat directory only `ChatComposer.tsx`, and of
the workflow-builder directory only `WorkflowPanel.tsx` imports the rule builder. The proof holds it the same two ways: its React
application, with all twenty-one libraries, renders every door, and asserts a bundle witness for
each family (written in exactly one shipped file) and for each library (written in no file of
`packages/react/src`), and one installed copy each of `@internationalized/date` and
`react-stately`; a bare React application without any of them builds against the barrel, the
install and the module graph proved separately (regression-checked by exporting `ImageCropDialog`,
then `RichEditor`, then `CommentComposer`, then `DatePicker`, then `DateRangePicker`, then `QrCode`
from the React barrel on purpose: the cropper's bundle was byte for byte the clean one and only the
graph check failed; for the QR code the graph check failed, and no run without it was made; for the two that reach tiptap the graph check failed too, and the build failed without
it, because Rollup refuses the named `Editor` import from the stand-in Vite puts in place of an
absent optional peer; for the two date families both failed in one run, Rollup refusing the named
`parseDate` import the same way; no such run was made for the chart, the code editor or
`DateTimePicker`, which `docs/residuals.md` records). That React bundle's Vue line reads names
only a Vue runtime writes (`__vue_app__`, `__v_isRef`, `__v_isReactive`, `__VUE_`), because the
minifier gave two of the rich editor library's functions that bare word as their name (measured).
Every
throwaway application names the root `packageManager`, and after each install that carries the
tarball overrides the proof asserts that pnpm version and that core and
tokens came from the tarballs: measured, without the pin a newer pnpm on the same machine ignored
the overrides and installed core from the registry.
The proof also serves its first application with Vite's dev server, and builds a Nuxt
application from the tarballs and serves it with the built server and with `nuxt dev`
(`docs/usage.md`, "Use brix from Nuxt", is that application file by file); it starts no browser.

Outside the barrel, those subpaths and `./icons` a component is private (see `AppearanceSegment`). The suites are the one thing
deliberately left out of the tarball. Each package also ships a `README.md` of its own —
npm renders the package-local one, so without it the registry page is blank for a package
whose whole premise is that another team installs it.

### 10. The popover panel is clipped by any `overflow: hidden` ancestor

`AppearancePicker`'s `popover` layout, by default, positions its panel `absolute` inside the
component and does **not** teleport it to the body. Any ancestor with `overflow: hidden` clips
it — `Card` is one, it carries `overflow-hidden` in its base classes — and the symptom is not a
broken layout but a dead control: pressing the trigger looks like nothing happening. Pass
`overflow-visible` on the ancestor (a consumer class wins: both are in `tailwind-merge`'s
`overflow` group), use `layout="rows"`, which has no panel, or pass `portal`: the panel is then
drawn through the `PopoverPanel` shell, which teleports it to the body (or to the application's
portal target, ADR 0030) and positions it beside the trigger, with the picker's own panel look; Escape, a press outside and the focus return are
the shell's, and the panel is named by its trigger. `portal` is `false` by default, so a picker
that does not pass it keeps the clipping described here. And under a provided portal target of
`null` (in place) the shell does not teleport either, so with `portal` the clipping returns.

**The same clipping returns for every overlay drawn in place.** A portal target of `null`
(`createPortalTarget(null)`, `providePortalTarget(null)`, `<PortalTargetProvider target={null}>`,
or a shell's `portalTarget` prop) draws the dialog, the menus, the select list, the tooltip, the
toast stack and the rest where they are declared, and every `overflow: hidden` ancestor clips
them as it clips this panel. Inside a target the stacking layers rank the overlays against one
another, and against the page only if the target is not inside a lower stacking context (ADR
0018's amendment of 2026-12-10).

### 11. (retired 2026-12-25)

`--accent-head-ink` is removed from kingfisher's accent sets: the darkened light
`--muted-foreground` clears the table head on every accent tint (4.72 at worst), so the dormant
cure is gone and nothing remains to guard. The number is kept so that later invariants keep theirs.

### 12. The Vue engine copies a `<label for>` once, so a label that can change names by reference

reka's `SwitchRoot` and `CheckboxRoot` copy the `innerText` of the `<label>` whose `for` is their
id into `aria-label` once, as they mount (a `computed` over `document.querySelector`, which tracks
no DOM).
A label whose words change later (a prop, a language switch, a date worded again) leaves the switch
or the box announcing its first words, with no error and nothing on screen to show it. jsdom has no
`innerText`, so the copy never happens in a suite and a test of the name passes either way. Give the
label an id and the control `aria-labelledby`, which outranks the copy: `SwitchField`, `CheckboxField`, the network
graph's neighbours box and the recurrence field's dates do, and `SwitchField` writes no reference
beside a consumer's `aria-label` or non-empty `aria-labelledby`, which name it as the browser
ranks them. A suite that proves it defines `innerText` as `textContent` for its run ("SwitchField
name" in `switch/SwitchField.test.ts`). A box inside a wrapping `<label>` with
no `for` is not copied. reka's `SelectValue` copies the same way (the `textContent` of the chosen
option, taken as it registers), which is why `SelectField` passes it the chosen option's current
label in its slot; a hand-composed `Select` whose option labels change has to do the same. Radix
copies nothing, so the React twins follow a changed label by themselves.

## The control-state recipe

How a control draws **focus**, **disabled** and **invalid**, and what it does at the ends of
a keyboard list. Thirteen families set three different precedents for the first three in one
slice, because nothing in the spec, the plan, this file or any ADR said what the recipe was.
Eight more have followed since and copied this; **twenty of the catalogue's 46 are still to
come**, and every one of them will copy whatever is already here, so this is it. A control
that deviates says why in a comment, with a number.

Every figure below was measured over the pairing's own ground with
`packages/tokens/src/contrast.ts`, in all three themes and both modes — six theme/mode pairs.

### Focus

```
outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
focus-visible:ring-offset-background
```

Full strength, always with the gap. It is the only form that survives `--ring` being the
same colour as `--primary`, which it is in **five of the six** theme/mode pairs — noix light
is the single exception, and even there the two are 1.42 apart. Without the gap, a ring on a
`bg-primary` button measures **1.00** against the button's own fill. A halved ring is not an
indicator either: `ring-ring/50` measures **1.96–3.92** against the page and **1.96–3.91**
against a card, under the 3:1 a non-text indicator needs. At full strength the same ring
measures **4.09–13.38** against the page and **4.09–12.11** against a card; the 4.09 is noix
light (`--ring` `#008a9e` since the palette decisions of 2026-12-25), and is the number to re-measure if a theme is
recoloured.

A control that already draws a resting edge may recolour it as a second cue —
`focus-visible:border-ring`, which `Input`, `Textarea` and `SelectTrigger` carry. A control
whose edge is transparent must not rely on that: `border-ring` over `border-transparent` on
`bg-primary` was `Button`'s whole focus indication, and it is the 1.00 above.

**The gap costs 4px of room, and a clipping ancestor takes it away.** The ring is 2px of width
outside a 2px gap, so a container that clips — `overflow` of any kind, in either axis, because
a scrolling axis clips the other one too — cuts the indicator off. `Tabs` is where this first
cost a round, and its answer is the pattern: the scrolling tab list extends 4px past the
triggers with `py-1 -my-1` (padding for the ring, an equal negative margin so nothing moves),
and the 1px rule underneath is the border of a **non-scrolling** parent, because a border on
the scroller would sit outside its own clip. Three residuals came with it and are recorded in
`docs/design/README.md`. A family that puts a focusable control inside anything scrollable owes
the same 4px.

**Seven families pay it, and `grep -rnE -- "[^-a-z]-my?-1( |\"|')" packages/vue/src` is the whole
list** of them — seven declarations and the twenty-two lines in the suites that pin them,
assertions and snapshot lines (thirty-one lines in all). The grep prints one more declaration
and its assertion, which pay nothing: the description list's copy button (`DESCRIPTION_COPY`,
`description-list/descriptionClasses.ts`) takes `-my-1` to keep its 24px out of the line height.
(A bare `-m` also reaches the `-mx-1` a menu and a select separator use to cancel a panel's
padding, which is a different thing entirely.)
A dashboard grid's widget content (`DASHBOARD_GRID_CONTENT`, `dashboard-grid/dashboardGridClasses.ts`,
`-m-1 overflow-hidden p-1`; one), a windowed tile grid's box (`TILE_GRID_BOX`, `tile-grid/tileGridClasses.ts`, `-m-1 p-1`; none),
`Tabs`'s list (three suite lines), `Table`'s container (`overflow-x-auto`, with checkboxes and
row-actions kebabs in its cells; eight, seven of them the data table's tree snapshots),
`Dialog`'s scrolling body (`p-1 -m-1`, because a vertical scroller clips the inline axis too and
a field in a dialog is full width; five, two of them the session dialogs' snapshots), the board
(`BOARD`, `board/boardClasses.ts`, `p-1 -m-1`: columns of focusable cards scrolling sideways;
two) and the rich editor's table box (`tableScrollClass`, `rich-editor/presetRuntime.ts`,
`-m-1 overflow-x-auto p-1`; three). Two of them were shipped without it and
measured in the browser before and after: the header checkbox's halo was cut **2.3px** of its 4
at the top and the kebab in a density table's last row **2.9px** at the foot, and a field in the
dialog's body lost **4px on both sides** — the whole ring, gap included. Afterwards: 1.8px and
1.1px of room, and exactly 0 in the dialog, whose body pays precisely what a full-width field
asks for and no more. Their residuals are in the same record.

**An eighth family pays it with padding alone, and more than 4px of it**, so the grep above does not
reach it: the availability grid's scroller (`AVAILABILITY_SCROLL`,
`availability-grid/availabilityGridClasses.ts`) sits inside the calendar's box, which clips, so a
negative margin would only move the cut to the box's edge. It takes `py-1` and grows by it, and its
timeline keeps 18px at each end (`AVAILABILITY_CELL`, `px-[18px]`): a 28px touch thumb's radius and
its 4px ring, so a handle at the first or last hour keeps its ring whole. Its
`scroll-padding-inline` brings a focused handle to rest clear of the sticky name column.
The timeline rows over several days restate that scroller (`TIMELINE_ROWS_DAYS_SCROLL`,
`timeline-rows/timelineRowsClasses.ts`) with the 160px name column's padding, and its 18px ends
(`TIMELINE_ROWS_CELL`).

Where focus lands on an inner element, the same recipe behind `focus-within:` is the same
recipe (`Combobox`, and the slider's number field, whose box restates the ring under
`aria-invalid:focus-within:` so that it outranks the halo, which `sliderCascade.test.*` resolves
in both rule orders). `MultiSelect`, the tag input and the recipient field spell it
`has-[input:focus-visible]:` instead, because their box also holds the chips' remove buttons and a
focused remove button must show only its own ring; that variant is a class deeper than
`aria-invalid:`, so all three restate the
invalid edge under it (and the ring's colour under the dark halo), which
`components/fieldBoxCascade.test.*` resolves in both rule orders.

**The known deviation.** The gap is `--background` even when the control sits on a card, so a
control inside a card shows a page-coloured seam. A component cannot know its host's surface
and a visible seam beats an invisible ring. The cost is measured and small: in light mode
`--background` and `--card` are the same colour in all three themes (1.00), and in dark they
are **1.08–1.10** apart.

**The exception, and `grep -rn ring-inset packages/vue/src` is the whole list but for one.** Twenty-four kinds of
site keep an inset ring, with no offset and no gap. Twenty-three of them write it
`ring-2 ring-inset`, **sixty-nine declarations**, out of
the **one hundred and forty** lines that grep prints; the seventh is an `outline`. Four more are declarations but not of a
focus ring: the board tray's 1px `--warning` edge past its limit (`board/boardClasses.ts`,
`BOARD_COLUMN_OVER`), an edge, the calendar view's tentative dot
(`calendar-view/calendarClasses.ts`, `CALENDAR_DOT_TENTATIVE`), a 1.5px ring that draws the dot
hollow, a muted conversation's outlined count (`chat/chatClasses.ts`,
`CONVERSATION_LIST_COUNT_MUTED`), the message list's thread count's 1px `--border` ring, and the
workflow canvas's "+" on a connector (`workflow-builder/workflowBuilderClasses.ts`,
`WORKFLOW_PLUS`), a 1px `--muted-foreground` edge round a 20px circle; none of them is this
exception. The other sixty-seven are not declarations:
sixty-five assertions, comments and snapshot lines in the suites (`portability.test.ts` three, one
each in `SplitButton`, `Menu`, `Select`, `ColumnMenu`, `AutoFillDialog`, `SearchSelect`, the last
an inline snapshot, `Combobox`, the inline snapshot that pins its markup without `creatable`, `DiffView` and `ResultWindow`, three in `JsonViewer`'s, the third the inline snapshot that pins its markup with the toolbar off, two in `TimePicker`'s, an assertion and
an inline snapshot, three in its field suite's, `TimePicker.field.test.ts`, inline snapshot lines of
the pins that hold the picker drawn alone, one in `DataTable`'s, one in its
tree suite's, `DataTable.tree.test.ts`, on a sort head, one inline snapshot in `RowActions`',
two in the column menu's order suite, `ColumnMenuOrder.test.ts`, the pinned markup of the menu
without `reorder` and an assertion on the handle's ring,
two in `CalendarView`'s, nine in the navigation counts suite's snapshots, two in the user
menu's row-trigger suite, one, a snapshot, in the notification list's foot suite, one, an
assertion on the retry button's ring, in its panel suite, and the base
suites' pinned markup, three each in `ColourPicker.base.test.ts` and `SearchSelect.base.test.ts`
and five in `DateTimePicker.base.test.ts`, two snapshot lines in the link door's pin suite,
`lib/linkDoor.pin.test.ts`, one assertion on a highlighted action row's ring in
`SearchSelect.actions.test.ts`, one on a highlighted menu row's ring in `MenuItem.tone.test.ts`,
one on the collapsible tree heading's ring in `TreeNavSection.test.ts`, two in
`messageListCascade.test.ts`, on the message list's active row ring and on its listbox's own, two
snapshot lines in `TimelineRows.test.ts`, the pinned rows over several days, one in
`TreeDiagram.test.ts`, on the outline row's ring, one in `WorkflowBuilder.test.ts`, on the add menu's search field's ring, one in `DataTable.hint.test.ts`, on a column head's hint button's ring, and one inline snapshot each in `SelectField.test.ts` and `UserMenu.slots.test.ts`, the pinned panels)
and two comments in production source,
`menuClasses.ts`'s own note and the deviation comment on the sort head below. **That last one
is why this sentence's own figures were wrong once already**: writing a comment that names the
utility adds a line to the grep it is describing, so these three numbers have to be re-derived
after the edit that prompted them and not before. Re-derive each kind's count the same way;
every count below was wrong at least once from being carried forward instead.

**The first kind is the date components' controls, and it is eight declarations across five
families.** They draw it as a `focus-visible` ring (`CalendarPanel.vue`: the day cells, the month
buttons, the month and year selects and the footer buttons; `DateField.vue`: its two icon buttons;
`DateRangePicker.vue`: the preset rows; `DateTimePicker.vue`: the time rows;
`UntilDatePicker.vue`: the open-end button), inside a grid with `border-spacing-0.5` or a list
that scrolls, where an offset ring would clip or collide with the next cell. On a selected
day, a selected time row and a pressed open-end button the fill is `--primary` and `--ring` is
the same token in five of six theme/mode pairs (**1.00**) and 1.42 in noix light, so those
three branches name `focus-visible:ring-primary-foreground`, a gated 4.5 pair. The second kind
is a highlighted row inside a listbox, `ring-2 ring-inset ring-ring`.
Six declarations of that second kind, across the rows of six families: `SelectItem`, the option row of
`Combobox`, the option row and the quick-create row of `SearchSelect` (both declared in
`search-select/optionRowClasses.ts`, and drawn by `MultiSelect`, the tag input's and the recipient
field's suggestions too, and the quick-create row by `Combobox` with `creatable`, and so by
`MorphSelect`'s entry, and by the recipient field's create row), `menu/menuClasses.ts`,
whose one declaration is drawn by both the split button's menu and row actions (the overlay
slice added that one, and the recount with it), and the chosen row of `ResultWindow` (stage 3c,
owner decision O3). An outset ring inside
a scrolling list clips at the list's edge, and the ring is a second cue there rather than the
only one — the row also takes a wash, and the wash alone is **1.09–1.27** against the popover,
which is exactly why the ring is there. Measured inset against the row's own wash:
**3.61–10.22** for the three option rows, the result window's chosen row and the menu row, and
**3.55–9.80** for the create row, all of them noix light at the bottom (2.85 to 2.90 there before
the owner's palette decision of 2026-12-25 darkened that theme's `--ring`); against the popover
beyond the row, **4.09–12.11**.

**The third kind is a control inside a popover panel, and it is twenty-one declarations in eight
families** (the slice that added the colour, icon and time pickers, slice G's column menu, the
notification list's panel, the time picker's footer, the task list, the availability grid's
day list, and the workflow builder's add menu):
`ColourPicker.vue`'s
listbox, its "Custom" disclosure and its "No colour" entry;
`TimePicker.vue`'s option rows; `IconPicker.vue`'s search field, which draws it behind
`focus-within:`, its active cell and its "No symbol" entry;
`data-table/ColumnMenu.vue`'s search field, behind `focus-within:` on the wrapper because the
input draws no edge of its own, and with `reorder` a row's grip handle (`COLUMN_MENU_HANDLE`,
`data-table/columnMenuClasses.ts`), whose list scrolls inside the scrolling panel;
`notification-list/NotificationList.vue`'s filter chips, its mark-all button (one constant,
`READ_ALL_CLASS`, drawn bare in the head or beside the head's own action), its row buttons (an
`expandable` row's included), its row action buttons (mark read, with `unreadable` mark unread,
and with `dismissible` dismiss, all three drawn from one constant, `ROW_ACTION_CLASS`) and, with
`error` and a `retry` listener, the error line's "Try again", five declarations in a panel that is `p-0`,
where an outset ring clips harder than at any other site; and
`TimePicker.vue`'s footer buttons, Clear and Done, one declaration in the calendar footer's
restated string, kept inset so the panel's controls draw one ring;
`task-list/taskListClasses.ts`'s head actions (Cancel all, Clear finished), a group's Show all
and a row's action buttons, three declarations: the list is drawn in `TaskTray`'s `p-0` panel,
whose rows reach its edges and whose grouped region scrolls, and keeps the same inset ring where a
caller docks it, so it reads as one thing wherever it sits (a hovered action's `--accent` under the
ring is the command palette's entry, 3.61 at worst in noix light); and
`availability-grid/availabilityGridClasses.ts`'s day list row (`AVAILABILITY_MORE_ROW`), one
declaration: a crowded day's "+n" opens the calendar view's "+n more" panel restated, whose rows
are buttons that sit edge to edge in `PopoverPanel`'s scrolling panel (a hovered row's 50%
`--muted` wash under the ring is the activatable row's entry over a card, 3.94 at worst in noix
light, which the shipped themes' `--popover` equals);
`workflow-builder/workflowBuilderClasses.ts`'s add menu search field (`WORKFLOW_ADD_SEARCH`), one
declaration, which turns `Input`'s outset ring inset and drops its gap through tailwind-merge: it
sits at the top of the "Add a step" menu's panel, which scrolls; and
`TimePicker.vue`'s clock button, which is the one with a reason of its own, below. The
panel (`PopoverPanel`) is `overflow-y-auto` with `p-2`, and a scrolling axis clips the other one
too; inside it the time columns (`overflow-auto`, no padding) and the symbol list (`p-0.5`, 2px)
are tighter than the 4px an outset ring and its gap need, and the rest take the same ring so
the panel reads as one thing. The ring is `--ring` over `--popover` (**9.34 12.11 9.65 6.46 4.09
7.51**, the six pairs in the usual order) and the active cell's is `--foreground` over it
(**14.11–19.79**), every one over 3:1. **The clock button deviates for a different reason:** it is
not in a scroller at all. It sits flush on the right edge of the field box, which draws its own
outset focus ring (2px, with a 2px offset) the moment the input or the button holds focus, so the
button's outset ring would land on those same 4px; the inset ring says which of the two holds
focus, inside the box.

**The pressed filter chip in the notification list carries the first kind's collision, and names
the same fix.** An inset ring is drawn on the chip's own fill, and a pressed chip's fill is
`--primary`, so `--ring` over it is the one colour over itself: **1.00** in five of the six
pairs and 1.42 in noix light, which is a focus indicator nobody can see on the control the
keyboard lands on first (the current filter). The pressed branch names
`focus-visible:ring-primary-foreground`, the pair the chip's own label already clears at 4.5.
Measured over the chip's own fill, in the usual order: **9.34 9.63 9.65 6.23 5.79 6.05**, and in
kingfisher's two accent sets **9.34 9.63** (teal, light and dark) and **4.94 6.29** (amber, light
and dark). The inset form is kept over the outset one the chip row's `p-2` would allow, so that
every control in the panel draws the same ring.

**The fourth kind arrived with slice G and is one declaration in one family**: the table's sort
head (`data-table/SortableHead.vue`), a button that fills its whole cell. The number is 4px,
and only on one axis. An outset ring is `ring-2` outside `ring-offset-2`, so it asks for 4px on
every side; the table's own box is `overflow-x-auto` (`table/Table.vue`), which clips the inline
axis at the first and last column, and a scrolling axis clips the other one too. The vertical
axis is already paid for — that box carries `py-1 -my-1`, the pattern recorded above — so the
head could have taken an outset ring in that direction and in no other, and a ring that is
drawn on two sides out of four is not an indicator. The ink is `--ring`, whose figures against
the page (**4.09–13.38**) and against a card (**4.09–12.11**) are in "Focus" above; the head
takes no fill of its own unless the table is `flush`, where the header row is `bg-muted/50`. It
stays inset, by ruling 31.

**The fifth kind is one declaration in one family**: the single-mode entry row of
`autofill/AutoFillDialog.vue`, a real `<button>` inside the dialog's `overflow-y-auto` list,
where an outset ring and its gap would be clipped at the list's edge. It draws the inset form
(`outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`) and the
disabled treatment every other control draws, `disabled:opacity-50 disabled:cursor-not-allowed`.
It is the same `opacity-50` the multiple mode's `Checkbox` fades with, so one dialog no longer
ships two different "unavailable" looks; an earlier port carried upstream's
`disabled:text-muted-foreground` and no focus style across untouched.

**The sixth kind is one declaration in one family**: the navigation row
(`nav/navClasses.ts`, the row's base string), drawn by every row and group trigger of `nav` and
by every row of `tree-nav`, which adds no declaration. It
stays inset because an outset ring clips at the list's edge and the active row's bar hangs
outside its start edge; its figures, against the column and against a filled row, are in
invariant 3 above. Earlier revisions of this section counted five kinds, twenty-eight and
thirty-eight, and had missed it.

**The seventh kind is one declaration in one family**: the body row of an activatable
`data-table/DataTable` (`ROW_FOCUS_RING`, on the `tr` of an activatable row of a flat table, which
is every row with `rowActivatable` and the rows its predicate accepts when it is a function, and on
every body row of a tree, `parentKey` without `treeFlat`, and on a card of a `flush` card list
that is a stop, a tree's every card included, which draws the same constant and so adds no declaration). The row takes focus so that a keyboard user can reach it and open it (one tab stop for the
table, the arrows, `Home`, `End`, `Enter`), and it stays inset for the reason the sort head
gives: the table's box scrolls sideways and clips the inline axis, so an outset ring and its gap
would be cut at the first and the last column. It is the one kind drawn as an `outline` of 2px with an
offset of -2px rather than as `ring-2 ring-inset`, because WebKit paints no `box-shadow` on a `tr`
(#365); `outline-ring` stands outside `focus-visible:`, so the row's colour transition does not fade
the ring in. Its ink is `--ring`, over the row's own fill, which
is the page while the row is at rest and a wash while the pointer is over it or the row is chosen
(`bg-muted/50`). Over a card that wash is measured since the data table's cards drew the same
ring on it (invariant 3: 3.94 at worst, noix light), and over the page since the list-detail
frame's entry (3.94 too).
The paint was seen in Chromium with the keyboard, where an opaque pinned actions cell of a `flush`
table covers the ring's end, and has not been checked in Safari or Firefox (`docs/residuals.md`). A windowed table (`virtual`) draws the
same constant on the rows it draws, and adds no declaration.

**The eighth kind is one declaration in one family**: the diff view's fold rows
(`DIFF_FOLD`, `diff-view/diffClasses.ts`), full-width buttons inside the diff's scrolling region on
the code surface. The region scrolls on both axes, so an outset ring would clip at its edges, and
the ink is `--code-foreground` rather than `--ring`, which reads under 3:1 against the surface in
two light themes; the code-surface ring indicator measures it (14.11 at worst, graphite).

**The ninth kind is two declarations in one family**: the JSON viewer's controls
(`json-viewer/jsonClasses.ts`), the fold button (`JSON_FOLD`) and the consumer class it hands each
copy button (`JSON_COPY`, which turns the copy family's outset ring inset and drops its gap through
tailwind-merge). Both sit on every line of a region that scrolls on both axes, so an outset ring
would clip at its edges, and both draw the code ink, which the code-surface ring indicator
measures; `--ring` reads under 3:1 against the surface in two light themes.

**The tenth kind is seven declarations in one family**: the calendar view's day cell, week column,
event row, bar, hour block, "+n more" button and, in the compact presentation, the strip day
(`CALENDAR_STRIP_DAY`, `calendar-view/calendarClasses.ts`), whose seven days sit edge to edge in
one row. The month
and the week are one `grid` whose cells sit edge to edge with a 1px rule between them and whose
events fill a cell's width, so an outset ring and its gap would land on the next cell, and the
week scrolls on its block axis, which clips the inline one too. The ink is `--ring` over the
cell's or the row's own ground: the card, the 50% `--muted` wash of a hovered row, or a bar's 10%
tone wash. **Only the tone washes are entries of this family's** (four indicators, enforced since
2026-12-25, 3.50 to 3.58 at worst, noix light); the card (4.09) and the hovered row's wash (3.94)
are entries of other families. A colour tone's wash is no entry at all, measured by hand at 3.34
at worst (invariant 3). The agenda is no grid: its rows
take the outset recipe.

**The eleventh kind is one declaration in one family**: the user menu's row trigger
(`trigger="row"`, `user-menu/UserMenu.vue`), a full-width button flush in a navigation column's
footer, which takes the navigation row's inset ring for the navigation row's reason: an outset
ring and its gap clip at the column's edge. Its ground is `--sidebar` at rest and
`--sidebar-accent` under the pointer and while the menu is open, the two grounds the navigation
row's ring is measured on in invariant 3.

**The twelfth kind is three declarations in three families**: the IP field's size button
(`IP_FIELD_SIZE`, `ip-field/ipFieldClasses.ts`) and the web address field's scheme button
(`WEB_ADDRESS_SCHEME_BUTTON`, `web-address-field/webAddressClasses.ts`), flush on the end and on the
start of their boxes, and the cron field's builder button
(`CRON_FIELD_BUILDER_BUTTON`, `cron-field/cronFieldClasses.ts`), which sits flush on the end of the
field box for the reason the time picker's clock button gives: the box draws its own outset ring
the moment the input or the button holds focus, so the button's outset ring would land on those
same 4px, and the inset ring says which of the two holds focus. Its ink is `--ring` over the
field's ground, which is the page or a card in light and a 30% `--input` wash in dark; the figures
against the page and a card are in "Focus" above (4.09 at worst, noix light), and the dark wash is
not measured.

**The thirteenth kind is three declarations in one family**: the month navigator's day, its
pressable week number and its two chevrons (`MONTH_NAVIGATOR_DAY`, `MONTH_NAVIGATOR_WEEK` and
`MONTH_NAVIGATOR_NAV`, `month-navigator/monthNavigatorClasses.ts`). The days sit edge to edge in a
grid whose band runs across them, and the family is drawn in a navigation column and in popovers,
so an outset ring and its gap would land on the next day or clip at the column's edge. The ink is
`--ring`, enforced against a card, a popover and the band's `--muted` (4.09, 4.09 and 3.76 at
worst, noix light); against the column it is the navigation row's entry. A selected day names
`focus-visible:ring-primary-foreground`, as the date fields' selected day does, which is enforced
against `--primary` (5.79 at worst, noix light).

**The fourteenth kind is one declaration in one family**: the collapsible heading of a
`TreeNavSection` (`TREE_NAV_SECTION_BUTTON`, `tree-nav/treeNavClasses.ts`), a full-width button
flush in the navigation column, which takes the navigation row's inset ring for the navigation
row's reason: an outset ring and its gap clip at the column's edge. Its ground is `--sidebar`, and
its figures are the navigation row's against the column (3.90 at worst, noix light). The tree's own
rows add no declaration: they draw `navRowClass`, the sixth kind's string, and its figures, on the
column and on a hovered or current row's `--sidebar-accent` fill. A drop-marked row's ring is read on
the drop wash, an entry enforced since 2026-12-25 at 3.38 at worst in noix light (invariant 3,
the tree navigation's paragraph). In `mode="select"` a folder's chevron is a `button` with `tabindex="-1"` that never keeps the focus: it prevents the default of `mousedown`, and focus that reaches it some other way (a screen reader's cursor, `focus()`) is handed to its row on `focus`, so it draws no ring, and the row's ring, the sixth kind's, is the one drawn.

**The fifteenth kind is two declarations in one family**: the message list's active row
(`MESSAGE_LIST_ROW_FOCUS`, `message-list/messageListClasses.ts`), drawn while the listbox holds
keyboard focus, and the listbox itself (`MESSAGE_LIST_BOX_FOCUS`), drawn while it holds keyboard
focus and no row is active (`focus-visible:not-has-data-active:`), so that a focus with nothing
active to show is still seen; focusing the list makes no row active. The listbox is one tab stop that names its active row by
`aria-activedescendant`, so the ring is a group variant on the row
(`group-focus-visible/message-listbox:data-active:`) rather than the row's own `focus-visible`, and
the rows sit in a scroller, where an outset ring and its gap would clip. Its ground is always the
active row's opaque `--muted` (`--ring` against `--muted`, the month navigator's entry, 3.76 at
worst, noix light, whose site names the row). `messageListCascade.test.ts` (and its React twin)
compiles the strings and resolves both rings in both rule orders. The listbox's ring is drawn on
the page or the card the list sits on, the recipe's figures above (4.09 at worst, noix light).

**The sixteenth kind is three declarations in one family**: the chat stream's message
(`CHAT_MESSAGE`, `chat/chatClasses.ts`), its system line (`CHAT_SYSTEM`) and a message toolbar's
buttons (`CHAT_TOOLBAR_BUTTON`, which turns the `Button`'s outset ring inset and drops its gap
through tailwind-merge). The stream is one tab stop with a roving `tabindex` on its messages and
system lines, inside a scroller, where an outset ring and its gap would clip at its edges, and a
message is drawn edge to edge with the next one; a toolbar sits on a message's top edge, where an
outset ring would land on the message above. The message's and the line's ink is `--ring` over the
page or the card the stream sits on, which a message never washes (the approved page draws no row
wash), so the recipe's figures above are theirs (4.09 at worst, noix light); the toolbar's is
`--ring` against its `--popover` ground, the same 4.09. The conversation list adds no declaration:
its rows and its listbox draw the message list's strings, the fifteenth kind's.

**The seventeenth kind is one declaration in one family**: the availability grid's day cell
(`AVAILABILITY_DAY_CELL`, `availability-grid/availabilityGridClasses.ts`), with `scale="days"`.
The cells sit edge to edge with a 1px rule between them, inside a scroller under the sticky name
column, so an outset ring and its gap would land on the next day or clip at the scroller's edge.
Its ink is `--ring` against the card (4.09 at worst, noix light) and, on a day with no working
hours, against `--muted` (3.76 at worst, noix light), both entries already.

**The eighteenth kind is one declaration in one family**: a timeline row's block
(`TIMELINE_ROWS_BLOCK`, `timeline-rows/timelineRowsClasses.ts`). The blocks are one tab stop with a
roving `tabindex`, inside a box that scrolls sideways and clips, and a block sits flush with the next
lane and the next block, so an outset ring and its gap would clip at the box's edge or land on its
neighbour. Its ink is `--ring` over the block's own ground: a tone's 10% wash over the card, where
the calendar's entries read it (3.50 to 3.58 at worst in noix light, enforced since 2026-12-25),
or the neutral block's opaque `--muted` (3.76 at worst, noix light, enforced).

**The nineteenth kind is one declaration in one family**: an entry of the phone tab bar
(`NAV_TAB`, `nav/navClasses.ts`). The entries fill the bar's cells edge to edge, and the bar sits
flush on the screen's bottom edge, so an outset ring and its gap would land on the next entry or
fall off the screen. The ring is drawn on the cell's edge, outside the current entry's pill, so its
ground is always the bar's `--sidebar`: the navigation row's entry against the column (3.90 at
worst, noix light), never the pill's `--sidebar-accent`, where it read 2.90 when the bar was
built (3.61 since 2026-12-25).

**The twentieth kind is one declaration in one family**: a sortable tree's row
(`SORTABLE_TREE_ROW`, `sortable-tree/sortableTreeClasses.ts`). The rows sit edge to edge with a
1px gap and the tree is one tab stop with a roving `tabindex`, so an outset ring and its gap would
land on the next row. Its ink is `--ring` over the page and a card at rest (4.09 at worst, noix
light), a hovered row's 50% `--muted` wash (the ninetieth and eighty-seventh of `indicators`), a
selected row's opaque `--muted` (3.76 at worst, noix light, enforced), and the "into" mark's wash,
the data table's drop-mark entry, enforced since 2026-12-25 at 3.55 in noix light.

**The twenty-first kind is one declaration in one family**: a tree diagram's outline row
(`TREE_DIAGRAM_OUTLINE_ROW`, `tree-diagram/treeDiagramClasses.ts`), the indented outline the
diagram draws below `compactBelow`. Its rows sit edge to edge and are one tab stop with a roving
`tabindex`, so an outset ring and its gap would land on the next row. Its ink is `--ring` over the
page or a card (4.09 at worst, noix light) and over a selected row's opaque `--muted` (3.76 at
worst, noix light, enforced). The diagram's cards keep the recipe's outset ring: they stand apart
on the canvas, and are drawn at the zoom rather than scaled, so the ring is 2px at every zoom.

**The twenty-second kind is one declaration in one family**: a Gantt chart's task cell
(`GANTT_CHART_NAME`, `gantt-chart/ganttChartClasses.ts`). The rows sit edge to edge inside a
scroller under a sticky task column, and the column is one tab stop with a roving `tabindex`, so
an outset ring and its gap would land on the next row or clip at the scroller's edge. Its ink is
`--ring` against `--card` (4.09 at worst, noix light), on a selected row's opaque `--muted` (3.76,
noix light, enforced) and on a hovered row's 50% wash (3.94), and a row under the "into" mark draws
it on the drop wash, the data table's drop-mark entry, enforced at 3.55 in noix light.

**The twenty-third kind is one declaration in one family**: a workflow builder's outline row
(`WORKFLOW_ROW`, `workflow-builder/workflowBuilderClasses.ts`), the sortable tree's row string
restated at 48px. The rows sit edge to edge and the outline is one tab stop with a roving
`tabindex`, so an outset ring and its gap would land on the next row. Its ink is `--ring` over the
page or a card at rest (4.09 at worst, noix light), on a hovered row's 50% `--muted` wash (3.94),
and on a row under the "into" mark, the data table's drop-mark entry (3.55 in noix light). The
canvas's blocks keep the recipe's outset ring: they stand apart, as the tree diagram's cards do.

**The twenty-fourth kind is one declaration in one family**: a column head's hint button
(`HINT_BUTTON`, `data-table/hintClasses.ts`, issue #267), the 24px info button a column with `hint`
draws beside its label, in a plain head and over a sortable one. It stays inset for the sort head's
reason: the table's box scrolls sideways and clips an outset ring at the first and the last column,
and at the dense step's 24px head an outset ring's foot would land on the first body row. Its ink is
`--ring` against the page and a card at rest (4.09 at worst, noix light), and on the sort button's
50% `--muted` hover wash, which it draws under the pointer and while its tooltip is open (3.94 at
worst, noix light).

**The React package draws the same kinds from the same class strings**, the first included now
that its date families are ported, with the same `focus-visible:ring-primary-foreground` branches
on a selected day, a selected time row and a pressed open-end button.
`grep -rn ring-inset packages/react/src` prints **one hundred and forty-two** lines: **sixty-nine**
declarations (the first kind's eight, in the same five files as the Vue package's, the second
kind's six, the third kind's twenty-one, one each of the fourth to the sixth and of the eighth, the ninth's
two, the tenth's seven, the eleventh's one, the twelfth's three, the thirteenth's three, the fourteenth's one, the fifteenth's two, the sixteenth's three, the seventeenth's one, the eighteenth's one, the nineteenth's one, the twentieth's one, the twenty-first's one, the twenty-second's one, the twenty-third's one and the twenty-fourth's one), the board tray's over-limit edge, the calendar view's tentative dot, a muted conversation's outlined count and the workflow canvas's "+", which are not focus rings, **three**
comments in production source (`menuClasses.ts`'s note, the sort head's deviation comment and a
docblock in `AutoFillDialog.tsx`) and **sixty-six** lines in the suites, four of them in
`Combobox.test.tsx` (the fourth the inline snapshot of its markup without `creatable`), one each in
`DataTable.test.tsx`, `DataTable.tree.test.tsx` and `RowActions.test.tsx`, two
in `ColumnMenuOrder.test.tsx`, two in `CalendarView.test.tsx`, one in `ResultWindow.test.tsx`, three in
`TimePicker.field.test.tsx`, three in `JsonViewer.test.tsx` (the third the inline snapshot of its markup
with the toolbar off), one in `NotificationList.panel.test.tsx` and eleven in
the base suites of the colour picker, the search select and the date-time picker (three, three and five), one in `lib/linkDoor.pin.test.tsx`, one in `SearchSelect.actions.test.tsx`, one in `MenuItem.tone.test.tsx`, one in `TreeNavSection.test.tsx`, two in `messageListCascade.test.tsx`, one in `TimelineRows.test.tsx`, one in `TreeDiagram.test.tsx`, one in `WorkflowBuilder.test.tsx`, one in `DataTable.hint.test.tsx` and one inline snapshot each in `SelectField.test.tsx` and `UserMenu.slots.test.tsx`. The counts above are the
Vue package's; do not fold these into them.

Worth knowing about every one of those rows, because it cost the overlay slice a blind spot
rather than a figure: **a highlighted row is only on the page while something highlights it**,
and until that slice's closing task nothing in the playground did. A keyboard-driven open
cannot do it in a browser pane — see "Measuring this system in a browser" below — so each of
these pages now drives its highlight by pointer and refuses the reading when the row does not
light up (`apps/playground/src/lib/pointerHighlight.ts`).

**Four sites deviate, and here is the whole list.** The rule above says a deviating site says
why in a comment with a number; these four also say it here, because a reader auditing the
recipe should not have to find them.

- The radar's focused axis name (`RADAR_CHART_LABEL_FOCUS`, `radar-chart/radarChartClasses.ts`
  of each package, the owner's decision of 2026-12-27) takes its ring as an `outline`, not as the
  recipe's `ring-*`: `rounded-[3px] outline-2 outline-offset-2 outline-ring print:outline-none`.
  The name is HTML over the drawing and the focus is on the axis inside it, so no `focus-visible:`
  reaches it: the component adds the class while the keyboard holds that axis, never for a
  pointer's focus (core's `onNextKeydown` gives it back on the next key). Its 2px gap is
  transparent, so it shows the `--card` the chart sits on, not `--background`, and the ring is
  read on the `--ring` against `--card` entry, 4.09 at worst (noix light).
- `AppearancePicker`'s trigger carries `aria-expanded:border-ring aria-expanded:ring-ring
aria-expanded:ring-1` — a 1px ring with no offset. It is **not** a focus indication: focus
  still comes from `Button`'s own recipe ring, which that class string does not touch. It says
  "the panel below me is open" by lifting the trigger's resting `--border` (**1.26–1.57**
  against the page) to `--ring` (**4.09–13.38** against the page, **4.09–12.11** against a
  card). An outset gap here would read as a second focus ring beside the real one.
- `SearchSelect`'s quick-create row (drawn from the same string by `MultiSelect` and, with
  `creatable`, by `Combobox` and `MorphSelect`'s entry) carries `border-primary/35`, which is a halved edge, the
  one thing **Invalid** below forbids. Measured against the row's own wash it is
  **1.69–2.53** (1.65–1.99 on the 10% highlight wash, 1.81–2.80 against the popover beyond the
  row). It stays because it is decoration on a row whose _text_ carries the state at
  **5.40–10.94**, and because it is dashed, which is a shape cue. An edge anything depended on
  would be at full strength.
- A chart's mark drawn in SVG (`PieChart`'s slices, the heatmaps' cells, the treemap's tiles and the sunburst's arcs, stage 25) takes its ring as a path of its
  own, `CHART_MARK_FOCUS` in `lib/chartReadout.ts` of each package
  (`pointer-events-none fill-none stroke-ring [stroke-width:2]`), because a shape draws no
  `outline` and no `box-shadow`, so the recipe's utilities do nothing on it. The ring is the
  mark's outline moved 2 out (core's `pieSlicePath` with `PIE_CHART_RING_OFFSET`; a slice of
  half a turn or less is bevelled at twice the offset, a larger one never): a 2px `--ring` stroke past a **1px** gap, the one the
  mark's own `--card` stroke leaves, not the recipe's 2px `--background` gap. That is stage
  25's X-8 A: `--ring` against `--card`, **4.09** at worst in noix light; an inset ring would
  read 1.00 on a `--primary` mark. It is one path drawn after every mark, so no neighbour
  paints over it, it follows the focus rather than the held mark, it is drawn only while the
  keyboard holds the focus, never for a pointer's, and it is off paper (`print:hidden`). A
  heatmap's ring is a rect 2 out from its cell (`HEATMAP_RING_OFFSET`), rounded 3.5 for a day and
  4.5 for a matrix cell, drawn once after the grid on the same terms, and in screen units: its
  stroke keeps 2px by `vector-effect: non-scaling-stroke` (`HEATMAP_RING`) and its box is CSS
  geometry over `--brix-heatmap-scale` (`heatmapRingStyle`), so at the touch size it is still 2px
  past a 1px gap, as the tree diagram's ring is 2px at every zoom. A treemap's ring is a rect 2 out
  from its tile (`TREEMAP_RING_OFFSET`), rounded 5, and a sunburst's the arc's outline 2 out
  (`pieSlicePath` with `PIE_CHART_RING_OFFSET`), drawn once after every mark on the same terms. A
  sankey's ring is a rect 2 out from its bar (`SANKEY_RING_OFFSET`), rounded 4, past the 1px gap the
  bar leaves; a pointer takes the bar by a transparent hit area under it (`SANKEY_HIT`), 24px square
  where its column has room, and a press there focuses the bar without drawing the ring. The 25c
  kinds stand their rings where their approved drawings place them, past more than a 1px gap: a
  box plot's 6 out from its box and its whiskers' reach (`BOX_PLOT_RING_OFFSET`), clearing the
  18px caps, a histogram's 2 out from its bar (`HISTOGRAM_RING_OFFSET`), over the bin beside it by
  1.5px and drawn last, and a waterfall's 3 out from its bar (`WATERFALL_RING_OFFSET`). The funnel's
  rows are HTML, so they take the recipe's outset ring behind `focus-visible:`, raised over the next
  row (`focus-visible:z-10`), and no `CHART_MARK_FOCUS`.
  Two stage-25 kinds draw no `CHART_MARK_FOCUS`. The radar's held axis lights its spoke
  (`RADAR_SPOKE_ACTIVE`, `--muted-foreground` at 1.5px, the `--muted-foreground` against `--card`
  entry; on paper a spoke at rest), and since the owner's decision of 2026-12-27 the focused
  axis's name takes the ring as an outline instead (`RADAR_CHART_LABEL_FOCUS`, the first of the
  deviating sites above). The scatter draws on a canvas, so its chart.js
  plugin strokes the ring (`createScatterPlugin`, `chart/scatterChartPlugins.ts`): 2px of `--ring`
  at 7.5px round a point and 3px outside a bubble, drawn after every mark and outside the plot's
  clip, for a hold by the keys and by the pointer alike, and the plot's own focus is `BAR_PLOT`'s
  outset ring. A canvas takes no `print:hidden`, so a held point prints its ring
  (`docs/residuals.md`).

### Disabled

`opacity-50`. Every family, every variant, no exceptions — a variant that fades further or
less is a variant that reads as a different kind of unavailable. What fades is the control, not
the words that explain it: the reason a disabled option gives stays at full strength in
`RadioGroup` and `ChoiceCards`, and so does a list option's description, which is read text
rather than part of the control (a card's description fades with its card). `FormField`'s hint,
note and error stay at full strength while its label fades, and so does `SwitchField`'s
`disabledReason`.

**A control disabled with a reason stays focusable, and its fade never halves its focus ring.**
`SwitchField` with `disabledReason` (which wins over `disabled` beside it) is `aria-disabled`
rather than natively disabled, so a keyboard user reaches the switch and hears the reason. Its
half is the same 50%, put on the track's colour and the thumb (`SWITCH_FIELD_FADED`), not on the
button as `opacity-50`, because element opacity fades the ring the button draws, and a halved ring
is not an indicator (above). The split button's arrow while loading has the same shape and still
fades the button whole; it is left for the owner (`docs/residuals.md`). `CheckboxField` with `disabledReason` is the same rule on a box: `aria-disabled`, focusable, its half put on the edge, the fill and the tick (`CHECKBOX_FIELD_FADED`); the Vue box library writes its own `aria-disabled` after every attribute it is handed, so the field draws the box through the library's `as` in every state (`checkbox/fieldBox.ts`), which writes it last and keeps the box mounted while a reason arrives or leaves.

A disabled `Tabs` item, with or without `disabledReason` (which wins over `disabled` beside it),
is the same rule on every tab. It is `aria-disabled`, stays focusable and in the arrow sequence,
and refuses its selection in the family's own change path rather than through the engine's
`disabled`, which would take it out of both. It fades its children
(`aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50`) and its own edge and fill at `/50`,
never the tab, so its ring stays whole. A reason is described and shown in a tooltip as
`Button`'s is, from a `tabs-reason` box (`contents`, `aria-hidden`) that the fade leaves out, so a
tooltip drawn in place is neither faded nor part of the tab's name; in the overflow menu the reason
is the disabled row's second line.

`Button` with `disabledReason` (which wins over `disabled` and over `loading` beside it) is the same
rule on every variant. It is `aria-disabled` and `data-disabled-reason`, stays a tab stop, refuses
its presses with the guard `loading` uses (`button/busy.ts`), and is described by the reason,
which a tooltip shows on hover and on keyboard focus. The reason's hidden element sits inside the
button and the tooltip is anchored to it rather than wrapped around it, so a reason that arrives
or leaves (the usual case: after a submit) leaves the button mounted and focused. Its half is put on each variant's fill, edge
and ink (`reasonButtonClass`, `cursor-not-allowed`, no hover fill), never on the element as
`opacity-50`, so a focused button stays faded and its ring stays whole (the approved page's
proposal B, `docs/design/README.md`, Stage 5). The fade is keyed on the reason, never on
`aria-disabled`, which a busy button writes as well and must not fade by. A halved ink is under
every contrast floor, which is what unavailable means, and is no contract entry. `SplitButton`
with `disabledReason` gives it to both parts: the main part is that `Button`, and the arrow takes
the same attributes and the default variant's half, is described by a hidden copy of the reason,
draws no tooltip of its own and does not open its menu. `ConfirmDialog` with `pending` holds
its confirm button by the same reason while the consequences load, and drops a press on it for
`CONFIRM_GUARD_MS` after the answer lands; `busy` beside it wins.

`loading` and busy are the named exception: a busy control is working, not unavailable, so it stays
at full strength with `aria-disabled` and ignores its presses and the keys that would start one
(faded, a default button's label reads 2.20-3.45 against its fill). Six sites draw it. `Button`
and the main part of `SplitButton` draw it for `loading`; `disabled` beside it still fades and
disables natively. `ConfirmDialog`'s confirm button is that `Button` while `busy` (the owner's
decision of 2026-12-26): it keeps the focus of the reader who pressed it, and after a refusal a
focus that fell to the body or onto the panel returns to it. Its Cancel stays natively disabled
while busy unless `cancelWhileBusy` keeps it live; then a Cancel pressed inside the window a
Confirm opened ends the confirm guard's window and reports at once, and a second Cancel is still
one report. The split button's arrow is not the busy control: while the main part is busy
it fades to `opacity-50`, `aria-disabled` and still focusable, and opens nothing. `FileUpload`
draws it while `uploading`: the dropzone carries `aria-busy="true"` and `aria-disabled="true"`,
stays focusable, takes no new file, and its cursor is `progress` and its glyph a spinner. **The
asymmetry is deliberate and worth knowing:** `FileUpload`'s own `loading` (the stored files are
still being fetched) **fades**, with `disabled`, where `Button`'s `loading` does not.
`NumericKeypad` draws it while `busy`: every key stays at full strength and focusable with
`aria-disabled`, refuses a click, a middle click, Enter, Space and the pointer going down (its
arrows still move between the keys), and OK carries `aria-busy` and a spinner; `disabled` beside it
wins. Its OK below `minLength` is a further control disabled with a reason: `aria-disabled` and
`data-disabled-reason`, focusable and in the arrow order, described by a hidden reason with no
tooltip, and faded by `reasonButtonClass('default')` on its fill and ink, its ring whole.
`TimerChip` draws it while `stopping`: the stop button holds a spinner at full strength with
`aria-busy` and `aria-disabled`, keeps its focus and refuses every press, and pause or resume is
`aria-disabled` beside it, refuses the same presses and fades its glyph alone, so its ring stays
whole. The chip's status region says "Stopping…" and then the state the stop ended in.
A row action draws it while its `busy` is set, in `SelectionBar` as that `Button` and in every row menu
as an `aria-disabled` row with a spinner in its glyph's place, which stays in the arrows' path, refuses
the press and leaves the menu open.

**A tooltip that repeats a control's name stays out of its description.** The shipped tooltip adds
its id to its trigger's `aria-describedby` while it is open. `TimerChip`'s controls, whose tooltips
show their own name and stop's `stopHint`, drop that id and name the hint's hidden element instead,
so the name and the hint are each heard once, open or shut. A chip with a `label` names it in all three (`timerChipPauseFor`, `timerChipResumeFor`, `timerChipStopFor`), except where an application worded only the plain name: that word is kept, one button at a time, while the `…For` word is still the default.
They open on hover and keyboard focus only: `trackPointer` (`timer-chip/focusHandoff.ts`, once per
package) keeps them shut for a press on a refused control and for a focus the chip hands on after a
pointer press, which both engines would take for the keyboard's.

### Invalid

`aria-invalid:border-destructive` at **full strength**, on the element that draws the border,
plus the halo pair `aria-invalid:ring-3 aria-invalid:ring-destructive/20
dark:aria-invalid:ring-destructive/40`. Where a `dark:` border utility would outrank the bare
one, `dark:aria-invalid:border-destructive` restates it — the comment above `buttonVariants`
says which variant needs that and why.

**No halved edges.** This is the slice's most expensive lesson. `border-destructive/50`
measures **2.34–2.72** against the page and **2.34–2.65** against a card, under the 3:1 an
edge needs; at full strength the same edge is **4.90–7.50** against the page and
**4.90–6.86** against a card. And the halo is not a substitute: `ring-destructive/20`
measures **1.38–1.44** against the page and the dark `/40` **1.95–2.15**. The halo is weight,
the border is the state.

One halved destructive border ships, and it is not an invalid edge: the danger tone's edge in
`stateToneEdgeClasses` (`border-destructive/40`, 1.95–2.15 against the page), decoration on a part
whose ink carries the state. `portability.test.ts` takes out exactly that entry, by name, before it
applies the rule, so a second one anywhere fails.

**Where the halo and the focus ring share an element, the ring wins by specificity.** Both are
`ring-*` utilities and write the same two variables, so an invalid control that takes focus shows
whichever rule Tailwind emitted last. On the radio circle and on a choice card the invalid string
restates the recipe's `ring-2 ring-ring` one variant deeper (`group-aria-invalid/rg:` before
`focus-visible:`, and a `dark:` twin), so it outranks the halo in both modes whatever the order;
a chosen part's invalid edge is restated the same way under `aria-checked:`. The halo is not
drawn under focus there, and the full-strength border still carries the state.
`radio-group/radioCascade.test.ts` (and its React twin) compiles the class strings and resolves
every state in both rule orders. A slider's thumb is the same shape: its invalid string restates the
recipe's ring and its gap under `aria-invalid:focus-visible:`, with a `dark:` twin, and
`slider/sliderCascade.test.ts` (and its React twin) resolves it the same way. `CheckboxField`'s box restates a ticked box's edge under `aria-invalid:data-[state=checked]:` and the ring and its gap under `aria-invalid:focus-visible:`, with a `dark:` twin (`CHECKBOX_FIELD_INVALID`), and `checkbox/checkboxCascade.test.ts` (and its React twin) resolves it.

`aria-invalid` has to reach the element the border is on. In a component that routes its
attributes to an inner control, it goes on **both** — the inner control, because that is where
assistive technology reads it, and the bordered wrapper, because that is where it is drawn.

### Keyboard ends

Four patterns, and which one a control takes follows from its shape rather than from taste.
The first two move **inside one list**, and the end of that list is the whole question. The
third has a second axis that moves **between lists**, and that axis has no end to reach. The
fourth is a tree drawn in place, whose second axis moves **up and down its levels**:

- **A listbox-shaped control clamps.** At the last row ArrowDown stays put; at the first,
  ArrowUp does. `Combobox` and `SearchSelect` both clamp, because a user moves between the
  two interchangeably and a list that wraps under one of them is a list that loses its place.
  Arriving from no highlight at all is not an end: ArrowUp with nothing highlighted goes to
  the last row in both. A printable key on `SearchSelect`'s closed trigger is no end either: it
  opens the list with the key as its term and the focus in the search field (the select-only
  combobox's type-ahead), in both packages. Space still opens it empty; Ctrl or Meta with a key
  and Alt with a plain letter or digit stay shortcuts, while a character AltGr or Option types
  opens it; a repeat, a composing key, or any key while `disabled` or `loading` opens nothing.
  The combobox, the multi-select and the tag input need none: their closed control is the text
  field itself. The line `SearchSelect` draws for `moreText` is no option: the arrows pass it by,
  and a polite region says it with the number of options, once per answer. `ResultWindow` clamps as well, in both packages; it always highlights a
  row while it shows rows, so it has no arrival from nothing. Enter pressed before its
  answer is there, in the debounce or while `pending`, is held and opens the answer's selected row,
  unless the person types on, the answer failed or found nothing, or `holdEnter` is false. The rich editor's mention panel with no row ("Loading…", "No one found") is no listbox: Enter, Tab and the arrows are the text's, only Escape is taken, and Tab shuts the panel as it leaves. `MultiSelect` and the tag input's
  suggestion list clamp too, with the same arrival, in both packages, and so does the recipient
  field's, whose Home and End go to the first and the last row while the list is open (and move
  the caret while it is shut), in both packages. `MessageList` clamps as well, in both packages,
  with the same arrivals; PageUp and PageDown move by the rows that fit and clamp, and Shift with
  any of its keys checks the range from the anchor.
  `AvailabilityGrid`'s day columns (`scale="days"`) clamp on both axes, in both packages: one tab
  stop with a roving `tabindex`, whose ArrowLeft and ArrowRight move a day in the reading direction
  and whose ArrowUp and ArrowDown move a row, whose Home and End go to the row's first and last
  day, and which leaves an arrow, Home or End with Alt, Ctrl or Meta to the browser. The stop starts
  in the first row that is not `pressable: false`; such a row stays in the arrows' path. Enter or Space
  on a day calls `onSlotPress` once however long it is held (`event.repeat` is ignored), and a day
  with no free working time is `aria-disabled` and takes neither.
  `TimelineRows` clamps as well, in both packages: one tab stop of blocks whose ArrowLeft and
  ArrowRight go to the block before or after in its row in the reading direction, whose ArrowUp
  and ArrowDown go to the nearest row holding a block, at the block closest in time, and whose
  Home and End go to the row's ends. `AvailabilityGrid`'s blocks, given `onBlockPress`, are the
  same tab stop with the same keys (core's `timelineFocusKey` and `timelineFocusMove`), in both
  packages, in the hours and on a phone's bars, where the blocks are buttons and a tap within
  20px of one (capped at a third of the free gap, across a closure too) presses it; Enter
  presses a block once however long it is held. In the day columns a day's blocks are inner
  tab stops of the day, not a stop of their own: Tab from the stop's day walks that day's
  entries and its "+n", then leaves the grid, Escape on one returns to its day, the arrows on
  an entry move nothing, and the stop follows the focus, so a day whose entry or "+n" takes
  it becomes the stop. The "+n" list's rows wrap under ArrowUp and ArrowDown (core's
  `movePanelFocus`), a press on one closes the list, and Escape in it closes the list and
  returns to "+n", also where a portal target of `null` draws it inside the day. Entries a label draws without `onBlockPress` are hidden lines and no stops: the day says their words, "+n" is still its inner stop, and its list's rows are lines that take no focus unless their text is cut, so Escape on "+n" with its list open closes the list and keeps the focus there. A day mark's dot is no stop either.
  A windowed `DataTable`'s rows (`virtual`) clamp under `PageUp` and `PageDown` as under the
  arrows, moving by the rows that fit under the header, and every one of those keys reaches a row
  that is not drawn, which is scrolled into view, drawn and focused, in both packages. The page
  keys are taken only under `virtual`.
  `FrameListDetail`'s separator is a one-value control and clamps the same way: ArrowLeft and
  ArrowRight in the reading direction stop at 240px and at what leaves the detail 360px, and a
  key at an end writes nothing, in both packages. It leaves an arrow, Home or End pressed with
  Alt, Ctrl or Meta to the browser, as the radio families do.
  The slider's number field (`editable`) clamps too, in both packages: ArrowUp and ArrowDown step
  and commit, ten steps with Shift or by PageUp and PageDown, from the typed number where there
  is one, and stop at `min` and `max`; Enter commits and never submits the form; Escape puts the
  value back and is taken only while there is something to put back; an arrow with Alt, Ctrl or
  Meta, and Home and End, are the field's caret keys.
  `PointMap`'s markers clamp too, in both packages: one tab stop with a roving `tabindex` in the
  order of `points`, whose ArrowDown and ArrowRight go to the next marker and ArrowUp and ArrowLeft
  to the one before (not by the reading direction), whose Home and End go to the first and the
  last, and which leaves an arrow, Home or End with Alt, Ctrl or Meta to the browser.
  `PieChart` clamps too, in both packages: one tab stop with a roving `tabindex` on its slices in
  the caller's order, whose ArrowRight and ArrowDown go to the next slice and ArrowLeft and
  ArrowUp to the one before (not by the reading direction), whose Home and End go to the first and
  the last, and whose Enter or Space presses the slice once however long it is held, only where
  `slice-press` (`onSlicePress`) is listened for, and is otherwise the page's (core's
  `chartMarkKey`). Escape lets the held slice go and is cancelled in the window's capture phase
  (core's `carryEscapeGuard`), so a dialog or a panel around the chart stays open, and the next
  Escape is theirs; the focused slice keeps its ring, and the arrows go on from it. The keys act on
  the focused slice, never on the one the pointer lifted. An arrow, Home
  or End with Alt, Ctrl or Meta is the browser's.
  The heatmaps clamp on both axes, in both packages: each is one tab stop, a `role="grid"` with a
  roving `tabindex`. `MatrixHeatmap`'s arrows move a cell (ArrowLeft and ArrowRight in the reading
  direction), Home and End go to the row's ends and Ctrl with them to the first and the last cell
  (core's `heatmapKeyAction`); `CalendarHeatmap`'s ArrowUp and ArrowDown move a day within its week,
  ArrowLeft and ArrowRight a week in the reading direction (staying put where that week has no
  such day), PageUp and PageDown a month, clamped to the range, and Home and End go to the range's
  first and last day (core's `calendarHeatmapKeyAction`). The matrix's stop starts on the first
  cell, the calendar's on the last day. Enter or Space presses the cell once however long it is
  held, only where `day-press` or `cell-press` (`onDayPress`, `onCellPress`) is listened for, and is
  otherwise the page's. Escape, the ring and the held cell are the pie's: Escape lets the held cell
  go under `carryEscapeGuard`, so a dialog round the chart stays open and the next Escape is its,
  and the keys act on the focused cell. Any other key with Alt, Ctrl or Meta is the browser's.
  `SankeyChart` clamps on both axes, in both packages: one tab stop with a roving `tabindex` over
  its nodes, whose ArrowUp and ArrowDown move within a column, whose ArrowLeft and ArrowRight in the
  reading direction go to the node of the column before or after whose middle is nearest, the upper
  one on a tie, and whose Home and End go to the column's first and last node (core's
  `sankeyKeyAction`). Enter or Space presses once however long it is held, only where `node-press`
  (`onNodePress`) is listened for. Escape lets the held node go under `carryEscapeGuard`, as the
  pie's does. An arrow, Home or End with Alt, Ctrl or Meta is the browser's. Links are not stops.
  `BoxPlot`, `Histogram` and `WaterfallChart` clamp too, in both packages: one tab stop with a
  roving `tabindex` over their groups, bins or steps, whose ArrowLeft and ArrowRight go to the mark
  before or after in the reading direction (ArrowUp and ArrowDown where a box plot or a phone's
  waterfall draws rows), and whose Home and End go to the first and the last (core's
  `chartListKey`); the other axis's arrows are the page's. None of them has a press: Enter and
  Space are the page's. Escape lets the held mark go under `carryEscapeGuard`, as the pie's does.
  `FunnelChart`'s steps are the same tab stop down the block axis, ArrowDown on and ArrowUp back,
  and Enter or Space presses once however long it is held, only where `step-press`
  (`onStepPress`) is listened for; a step is then a `button`. An arrow, Home or End with Alt, Ctrl
  or Meta is the browser's.
  `RadarChart` clamps too, in both packages: one tab stop with a roving `tabindex` over its axes in
  their order, the first axis the stop until another is held, whose ArrowRight and ArrowDown go to
  the next axis and ArrowLeft and ArrowUp to the one before (not by the reading direction, though
  right to left the axes run anticlockwise), and whose Home and End go to the first and the last
  (core's `chartMarkKey`). It has no press: Enter and Space are the page's. Escape lets the held
  axis go under `carryEscapeGuard`, as the pie's does. While an axis holds the focus the pointer
  holds no axis. An arrow, Home or End with Alt, Ctrl or Meta is the browser's.
  `ComboChart` clamps too, in both packages: the plot is one tab stop, `role="img"`, whose
  ArrowRight and ArrowLeft go to the next and the previous category (not by the reading direction,
  as the stacked chart's), whose Home and End go to the first and the last, and which from nothing
  read goes to the first on ArrowRight and Home and to the last on ArrowLeft and End. It has no
  press. Escape hides the readout under `carryEscapeGuard` while the plot holds the focus and reads
  a category, so a dialog round the chart stays open; with nothing read the Escape is the page's. An
  arrow, Home or End with Alt, Ctrl or Meta is the browser's.
  `ScatterChart` clamps on both axes, in both packages: the plot is one tab stop and its points
  are not, the held point being said by a status line (core's `scatterKeyAction`). ArrowLeft and
  ArrowRight go to the point before or after in x within the held point's series, Home and End to
  that series' first and last point, and ArrowDown to the next shown series and ArrowUp to the
  previous one, at its point nearest in x, the earlier one on a tie, passing over a hidden or an
  empty series, as the pie's and the radar's ArrowDown-is-next (the owner's decision of
  2026-12-27, which changed the approved page's S-4 A). Arriving from no held point
  is the listbox rule's: ArrowRight, ArrowDown and Home go to the first point in x of the first
  shown series, ArrowLeft, ArrowUp and End to the last point of the last one. It has no press.
  Escape lets go of a point the keys or the pointer hold, while the plot has the focus, under
  `carryEscapeGuard`; a hold whose point leaves the series, or whose series is hidden, is let go.
  An arrow, Home or End with Alt, Ctrl or Meta is the browser's.
  `NetworkGraph` clamps too, in both packages: one tab stop with a roving `tabindex` over its node
  buttons, whose arrows go to the nearest node whose centre lies within 45 degrees of that
  direction (ArrowLeft and ArrowRight in the reading direction) and do nothing when none does
  (core's `graphNearest`), whose Home and End go to the first and the last node in reading order,
  and whose Enter or Space selects the node and presses it once however long it is held; with
  `editable`, Space lifts the node instead (the carried-item rule below) and Enter still presses. A
  printable key is type-ahead over the names; `+` or `=` and `-` zoom only while no prefix runs,
  and inside one they, and Space, are part of it ("E-bike"). While "Path from here…" waits for
  its other end, Space chooses that end, as Enter does, and lifts nothing. An arrow, Home or End
  with Alt, Ctrl or Meta is the browser's. It is the numeric keypad's clamp generalised
  from a grid to free positions, not a fifth pattern.
  The calendar view's compact strip clamps too, in both packages: one tab stop of seven
  `aria-pressed` days whose ArrowLeft and ArrowRight follow the reading direction and stop at the
  week's ends, whose Home and End go to them, and whose PageUp and PageDown turn the week rather
  than reach an end.
  A key grid clamps on both axes: `NumericKeypad`, in both packages, is one tab stop whose arrows
  move in the drawn grid and stop at its edges, whose Home and End go to the ends of the key's row,
  with Ctrl to `1` and to the last key, and which leaves an arrow, Home or End with Alt or Meta to
  the browser. The grid is drawn left to right in every reading direction.
  `TileGrid` clamps on both axes too, in both packages: one tab stop, a `role="grid"` of one-cell rows
  with a roving `tabindex`. ArrowLeft and ArrowRight go to the tile before or after in the reading
  direction and stop at the ends of the line; ArrowUp and ArrowDown go to the same column of the line
  above or below, into the next group as well, and to the last tile of a shorter line; Home and End go to the
  line's ends and with Ctrl or Cmd to the first and the last tile; PageUp and PageDown move by the lines
  that fit, under `virtual` only. Space chooses, Shift with a move chooses the range from the anchor,
  Ctrl or Cmd with A chooses every loaded tile that may be chosen, and Escape lets the selection go and is
  taken only while there is one. Enter opens, once however long it is held; Shift+F10 and the ContextMenu
  key open the tile's menu. A key with Alt, and a key in a control the caller drew into a tile, are left
  alone.
  A `DataTable` with `selectOnPress` takes the same choosing keys on its rows, as rows, windowed rows, a
  tree and cards alike, over the table's own moving keys: Space, Shift with a move, Ctrl or Cmd with A,
  and Escape on a row or its box, after an open panel and a tooltip. Every row is then a stop.
  The calendar view's wall layout (`layout="wall"`) has no keyboard at all: it draws nothing that
  takes focus, so none of these patterns reaches it.
  A slider clamps too, and `AvailabilityGrid`'s two (`role="slider"`, a tab stop each) are the
  first beside `Slider`'s thumbs: the time handle moves the whole range and the length handle its
  end, one snap per arrow (ArrowLeft and ArrowRight in the reading direction), an hour onto the snap grid per
  PageUp and PageDown, and to the first or last place with Home and End, and a key at an end moves and
  emits nothing, in both packages. An arrow, Page key, Home or End with Alt, Ctrl or Meta is the
  browser's. A range slider's number fields stop at the other end as well: an arrow on "From"
  at "To", or on "To" at "From", is taken and moves and emits nothing, in both packages.

- **A radio-group-shaped control wraps**, which is what the ARIA radio group pattern asks
  for. `SegmentedChoice`, `RadioGroup` and `ChoiceCards` wrap, in both packages, and so do the `Radio`s of a `RadioGroup` drawn from free content, in document order across the rows that hold them. The two radio
  families leave an arrow pressed with Alt, Ctrl or Meta to the browser; `SegmentedChoice` still
  takes it. `Tabs` wraps too, and its arrows land on a disabled tab without selecting it. An Enter or Space that changed the tab is cancelled, in both packages, so the same key cannot press what the change moved the focus to; a link tab's never is.
- **A navigation tree's chain nests: its own axis neither wraps nor clamps.** `ArrowRight` on a
  row that has children opens its panel and enters it; `ArrowLeft` closes one link and returns
  to the trigger that opened it; `Escape` closes every link at once, never one of them, and
  returns to the row the chain started from; `Enter` (or a press) **follows** a link and closes
  the whole chain with it, and on a row that has children opens that row's panel instead;
  `ArrowUp` and `ArrowDown` clamp **within** a panel, by the listbox rule above, and never step
  into another link. `NavGroup` and `NavFlyout` are the first of these, in both packages. What
  makes it a third pattern and not a variant of the other two is that second axis: there, the
  arrows walk one list and the argument is what happens at its ends. Here one axis walks a list,
  by the listbox rule unchanged, and the other walks the tree — where the question is not what
  happens at an end but which link you are in, so the key that leaves a list is not the key that
  ends it.
  It governs the **flyout** shape only: a tree that draws its children in place is a column of
  ordinary rows and a stack of disclosures, the arrows are the browser's, and `ArrowRight` does
  nothing there. A flyout chain is a disclosure and not a menu: the rows in it are links, each
  trigger carries `aria-expanded` and names its panel while that panel is open, and no row takes
  a `menuitem` role — a menu role would make every page of the application a command.

  **`Tab` IS NOT THE WAY IN, AND THE ROWS ARE STILL IN THE SEQUENCE.** Both halves have to be
  written down, because each on its own is misleading. The panel is portalled to the end of
  `body`, so tab order follows DOM order and its rows sit at the end of the document rather than
  after the trigger: `Tab` from the trigger does not reach them, and `ArrowRight` is the designed
  entry. But the rows are links, and a region an `aria-controls` names that holds no tab stop at
  all is a broken contract — so the overlay engine's blanket `tabindex="-1"` over everything
  tabbable in a hover card (`HoverCardContentImpl`'s `onMounted`) has to be taken back off, which
  `NavFlyout` does. A later engine that stops writing it costs nothing; one that writes it
  somewhere else is what the family's own test would catch.

  **The React chain meets the same two halves on another engine.** Its panel is Radix's
  `Popover` (ADR 0023's amendment), which writes nothing on the rows, so there is nothing to take
  off; what it adds is a focus scope that loops Tab inside the panel. The React `NavFlyout`
  undoes that with a native `keydown` listener on the panel that stops Tab before React's
  listener sees it, so the browser's own Tab moves on untouched, and passes `tabIndex` as
  `undefined` so the panel is not a focus target itself. The cost is that no React `onKeyDown`
  inside the panel, and no native bubble-phase listener on `body` or the document, hears that Tab.
  It also cancels the scope's focus on opening (`onOpenAutoFocus`), which took focus on a pointer
  open, and the dismissal on focus leaving the panel (`onFocusOutside`), which closed the chain
  when focus went back to the rail's row.

  **A dismissal returns focus to the row only if the chain was holding it.** `ArrowLeft` and
  `Escape` from inside the chain put it back on the trigger, as the pattern says. Escape and a
  press outside reach the engine's layer wherever the user is, and a chain the pointer opened
  asked for no focus at all — so focusing the trigger unconditionally took the caret out of the
  field being typed in. The question is asked at the link the dismissal arrives at, which is the
  innermost open one, and the answer travels up to the root with the request. The React chain
  asks it at the same link: Radix answers Escape only from the innermost open panel's layer, and
  the panel calls the chain's `closeAll` from there.

- **A tree view clamps on its vertical axis, and its horizontal axis opens, enters, shuts or
  climbs.** `TreeNav` is the first, `SortableTree` the second, `TreeDiagram` the third, the Gantt chart's task column the fourth and the workflow builder's outline the fifth, in both packages (a `DataTable` with `parentKey` clamps, enters and climbs the same way, as rows and as cards alike, with no type-ahead and no `*`); its canvas takes the same keys over its blocks and branch labels, except that ArrowLeft always climbs and never shuts, because nothing on the canvas shuts. The tree is one tab stop (the current row,
  else the row focused last, else the first) with a roving `tabindex`, not
  `aria-activedescendant`. ArrowUp and ArrowDown walk the drawn rows and clamp by the listbox
  rule; Home and End go to the first and the last drawn row. ArrowRight in the reading direction
  opens a shut folder and enters an open one, and does nothing at a leaf; ArrowLeft shuts an open
  folder and otherwise climbs to the parent, and does nothing on a shut top row. A key at an end or
  a no-op is still the tree's (its default is prevented), and an arrow, Home or End with Alt, Ctrl
  or Meta is the browser's. `*` opens every shut sibling, and with none shut does nothing and
  starts no type-ahead. A held key moves but never opens or
  shuts. A folder whose children are not loaded yet (`unloaded`) opens like any other, `*`
  included, and asks for them; while it loads ArrowRight on it has nothing to enter and does
  nothing. A load that failed draws a failed row one level down, in the arrow sequence and skipped
  by type-ahead, with no menu; Enter on it, or a press, asks again and puts the focus on its
  folder, the one move of the focus a load makes: the rows arriving, failing or turning out to be
  none move nothing. A printable key is type-ahead over the drawn names for 500 ms (Space only inside a running
  prefix), wrapping once. Enter follows a link row (or selects a row without one) and closes
  nothing; in `mode="select"` no row is a link, and Enter, a press or Space outside a running type-ahead prefix selects the row (the `selected` model, then `select`; a held Space selects once), and a folder's chevron is a button named "Expand {name}" or "Collapse {name}" that is not a tab stop: the tree stays one tab stop, and ArrowRight and ArrowLeft open and shut the folder; Escape does nothing; Shift+F10 and the ContextMenu key open the row's menu. Shutting a
  folder that holds the focus hands it to the folder, whoever shuts it; a focused row that leaves
  the rows hands it to its next sibling, else the one before, else its parent (core's
  `treeNavRefocus`), and only while the tree held it. It is not the flyout chain above (no panel,
  nothing to close) and not the in-place `NavGroup`, whose arrows are the browser's. All of this
  holds outside a carry: while a `movable` tree's row is carried, its keys are the carried item's
  below. `SortableTree` takes the same keys over its rows, with no link rows: Enter selects the row
  (the `selected` model), `*` opens every shut sibling, and with `onMove` Space outside a running
  type-ahead prefix lifts the row, where the tree navigation lifts only from its row menu. `TreeDiagram` takes the same keys over its
  nodes in depth-first order, in every orientation, with no link rows: Space selects (toggles
  under `multiple`, Shift+Space takes the range), Enter is `node-open` (`onNodeOpen`), Shift with an
  arrow extends the selection and Ctrl+A selects every drawn node. `+`, `=` and `-` zoom, `/` goes
  to the filter, and PageUp and PageDown pan (Shift for the inline axis); none of them starts
  type-ahead. Its menu's "Move" lifts, as the tree navigation's does. `TreemapChart` and `SunburstChart`
  take the same keys over the shown level, with no `*` and no carry: Enter goes into a branch and
  presses a leaf (`tile-press`, `arc-press`) only where that is listened for, ArrowLeft climbs and,
  at the top of the shown level, goes up a level; the sunburst's ArrowUp and ArrowDown walk its two
  rings depth first and ArrowRight enters an arc's outer ring, and a drilled sunburst's centre is a
  button that goes up. A held key never goes into or up a level. A level change by a press moves
  the focus into the new level and says it; a request made for a controlled `path` waits for that
  path and is dropped on any other key, pointer or focus move.

**A carried item is not a fifth pattern but the listbox rule with a lift around it**, and every
family that moves an item by keyboard copies it: `SortableList`, `Board`, the reorder handle of
`RepeatableRows`, the column menu's handle with `reorder` (whose Tab drops and then closes the
panel, as Tab always does there), `DashboardGrid`'s move handle and an editable block of
`CalendarView`'s hours views, a `TreeNav` row with `movable`, a block of `TimelineRows`, a `SortableTree` row, a `TreeDiagram` node, a `GanttChart` task's dates, ends, progress, link and place, a `WorkflowBuilder` step in its outline and on its canvas, and a `NetworkGraph` node with
`editable`, in both packages. The grid's second axis is a second dimension: the
four arrows move one cell (ArrowLeft and ArrowRight in the reading direction), Home and End go to
the first and the last column the widget fits, ArrowDown stops one row below the lowest other
widget, and what the widget would overlap is pushed down (with `compact="vertical"`
every widget rises into a gap above it, so ArrowDown goes to the next row the widget can stay in and
says the row it ends in); its resize handle is a second carry whose
arrows change the size and stop at its limits. Space or Enter on the handle (a board card is its own
handle, and carries a grip button too) picks the item up; the arrows clamp at the ends and at a
fixed item, the board's ArrowLeft and ArrowRight follow the reading direction; Space or Enter drops;
Tab drops and lets the browser move on; Escape from anywhere inside the family, a control the caller
put in an item included, puts it back and is cancelled in the window's capture phase (core's
`carryEscapeGuard`, which ends the carry itself and never cancels an Escape that ends nothing), so a
dialog or a panel around it stays open, also while the key is held, and the next Escape is theirs;
any other way of leaving the handle, into such a control too, cancels. A held Space or Enter acts
once (`isHeldCarryKey`). A press that lifts moves the focus to the handle. The carry belongs to the
carried item's id, never to the array it was lifted from (`placeCarried`): a parent's re-render or a
new array keeps it, and only the item leaving the data ends it, said as a removal. `SortableGroup`
carries an item across its lists, in both packages: ArrowUp and ArrowDown cross into the
neighbouring list at a list's end and clamp at the group's ends and at a fixed neighbour, ArrowLeft
and ArrowRight go to the nearest place of the previous or next list in the reading direction, and
Home and End stay within the list. The calendar's carry has three axes and no handle of its own:
Space on the block lifts it and Enter still opens it, ArrowUp and ArrowDown move it by `step`,
ArrowLeft and ArrowRight move it to the previous or next drawn day in the reading direction, and
Shift with ArrowUp or ArrowDown moves its end instead, all clamped to the shown hours and days;
Space or Enter drops, and only a drop that moved says `event-change` (`onEventChange`, `by: 'key'`).
The tree's carry has a depth axis and no handle: the row menu's "Move" lifts the row in place, the
row is drawn where it would land, ArrowUp and ArrowDown walk the places at the level they reach and
clamp (never deeper, except under an open folder that shows rows), ArrowRight in the reading
direction puts it into the row above, a leaf included (opening it when it is shut, which a cancel, a
refusal or a drop that does not end there shuts again, and which a held key never opens; never a
folder whose children are not loaded yet, which neither the keys nor a pointer go into) and
ArrowLeft one level out, Home goes to the first place and End to the
last place of the top level; type-ahead, `*` and the menu key do nothing while it is carried, a
right press opens no row menu (on another row it moves the focus there, which puts the row back),
and only a drop that moved says `move`.
The sortable tree's carry is the tree's, with two differences: Space on the row lifts it, outside a
running type-ahead prefix, and so does "Move", first in the row's menu, while Enter selects the row;
and a pointer drags by the handle only.
The workflow builder's carry is the tree's over its outline's steps and branches, on the outline and
on the canvas alike: Space on a step's row or block lifts it, outside a running type-ahead prefix,
and so does Move in its menu; the arrows walk only the places the structure and `accepts` allow,
and a direction `accepts` refuses says the caller's reason; the canvas draws the place as a slot
on the connector it would land on. A trigger, a branch and a branch label are never lifted.
The network graph's carry has no handle and two free axes: Space on the node or the menu's
Move lifts it, the arrows move it 16px (4px with Shift; ArrowLeft and ArrowRight in the
reading direction), and Space or Enter drops it and pins it where it is drawn; only a drop
that moved says `edit` (`onEdit`) with a move. A pointer drags a node by its card, and
Escape cancels that drag and a link drawn from the end dot, whose release presses nothing.
The tree diagram's carry is the tree's too: "Move" in a node's menu lifts it, the diagram is laid
out again with the node where it would land, and a pointer drags a node by its card, with the
"into" mark on a card it would go into and a drop line between siblings. A locked node is never
lifted and takes no node into it, and a drop into the carried node's own branch is refused with
its reason.
The timeline's carry has no handle: Space on the block lifts it and Enter still opens it;
ArrowLeft and ArrowRight move it by `step` in the reading direction; ArrowUp and ArrowDown move it
to the nearest row that way whose window holds its length, skipping those that cannot; Shift with
ArrowLeft or ArrowRight moves its end. All of these are clamped to the row's window. Space or Enter
drops, and only a drop that moved calls `onChange` (`by: 'key'`).
The Gantt chart's carries have no handle: with `editable`, Space on a task's row lifts its dates
and Enter still says `task-open`; ArrowLeft and ArrowRight move them by a working day in the
reading direction, PageUp and PageDown by a week, Home and End to the first and last place the
drawn range and `bounds` allow, and Shift with an arrow its end; with `bounds` unset the steps
reach anywhere. The row's menu lifts the start, the end, the progress (ArrowLeft and ArrowRight by
5%, PageUp and PageDown by 25%, Home and End), a link (ArrowUp and ArrowDown walk the tasks, the
ones that would loop skipped and said with the one landed on, ArrowLeft and ArrowRight the lag,
Shift with them the target's end) and the plan, which is the sortable tree's carry. Successors are
pushed live; a carry that would move or push a locked task, or a link that would push one past
`bounds`, is refused and said; up and down, the plan carry passes over a locked phase to the place
just after it, or just before it going up; and only a drop that changed something calls
`onChange`, `onMove` or `onLink`.

**A recipient moved between fields is a stepped move, not a carry** (the approved recipient page's
R5). In a `RecipientFieldGroup`, Alt+ArrowUp and Alt+ArrowDown on a chip's remove button move the
recipient at once to the end of the previous or next field that takes it, in document order,
clamping at the first and the last such field; nothing is lifted and there is no drop, so neither
Space, Enter nor Escape is the move's. A held key moves once. `MultiSelect` with `reorder` is the
second, in both packages: Alt+ArrowUp and Alt+ArrowDown on a chip's remove button move the chip one
place earlier or later in the value and keep the focus on that button, clamping at both ends, once
per press however long it is held; a move past the last drawn chip opens the "+N more" fold. The
arrows with Ctrl, Meta or Shift beside Alt, and all of them without `reorder`, are left alone.

**A panel stack keeps the page's Tab order and adds two keys** (`PanelStack`, in both packages). Escape in a panel minimises it, after anything open inside it, and never closes it; from the enlarged dialog it shrinks first. F6 goes from the page to the panel used last and back to the control it came from. It is taken only while the stack holds something, without a modifier and not under a modal layer. Both act once per press however long the key is held.

**A toast with an action takes one key** (`ToastHost`, in both packages). F8 (`actionKey`, `null` for none) goes from anywhere to the newest such toast's button, out of an open dialog too, and back to the control it came from. It is taken only while such a toast is up, without a modifier and where no control took it first, and a held key moves once. A toast that goes while it holds the focus gives it back.

**A toolbar is one tab stop and wraps.** The rich editor's (`role="toolbar"`, in both packages) is the first, by core's `connectToolbar`: ArrowLeft and ArrowRight in the reading direction, Home and End, the stop where it was left. ArrowUp and ArrowDown, and any key with a modifier, are the button's. A natively disabled tool is passed over and one with a reason stays reachable; where the focused tool is disabled, the next one takes the focus. `connectToolbar` writes the `tabindex`, so a tool sets none of its own. Each tool's tooltip repeats its name, so the tool leaves the tooltip's id out of its `aria-describedby`, as `TimerChip`'s controls do.

**A native drag adds no key.** A data table row or a tile dragged onto a folder row, a crumb, a tree row or a navigation row,
and files dropped on a `DropArea`, are pointer gestures (ADR 0039); their keyboard way is a row or
selection action of the caller's ("Move to…", `moveTo`) and the caller's upload buttons
(`pickFiles`), never a key on the row. A Gantt chart's pointer link, drawn from a selected bar's
end dots, and its row handle's drag are pointer gestures too; their keyboard way is the row menu's
"Link to…" and "Move in the plan" carries, never a key on the dot or the handle. A network
graph's link drawn from the selected node's end dot is a pointer gesture too; its keyboard way
is the node menu's "Link to…", never a key on the dot.

## Measuring this system in a browser

Every colour decision in this repository is settled by a number, because reasoning from what
a utility is _for_ has given the wrong answer four times — a switch track that made the
control invisible, a listbox highlight at 1.1:1, a resting input border at 1.26:1, and a
focus border measuring 1.00 against its own button, because `--ring` and `--primary` are the
same token value in five of six theme/mode pairs. Compute figures with
`packages/tokens/src/contrast.ts` over the pairing's **own** ground, in every theme and mode.

**The playground's instrument is behind `?dev`.** `apps/playground/src/lib/devView.ts`: with
the switch off the facts bar and the contrast panel are not on the page **and no reading is
taken at all**, so a sweep that forgets the query walks a site that looks clean and has
measured nothing. Arm it once — `?dev` on any page, kept in `sessionStorage` for the tab, so
it survives the router links that carry no query — and `?dev=off` to put it away.

When a figure has to come from a real browser instead, seven traps have each already produced
a wrong measurement here:

- **An off-screen element does not tick its transition.** `getComputedStyle` right after
  setting an attribute returns the colour from before the change until the element is
  scrolled into view. It reads exactly like a cascade that did not apply.
- **A reload via `location.href` restores the stored appearance**, so a "switch" against an
  already-settled panel is a no-op measured twice. Switch in place instead — and either route
  does it: the picker the page offers, or `@noix-dev/brix-core`'s `apply*` helpers, which notify
  every `subscribeAppearance` listener. This line used to say the helpers notified nothing.
  Measured from the console on the running playground: a direct `applyThemeName` moved
  `data-brix-theme`, fired an injected subscriber once, and carried the picker's own label from
  Kingfisher to Graphite — which only the picker's own subscription does. The listener set is
  module state, so a script that loads a SECOND copy of the module has its own empty one and
  would see exactly the silence this line recorded; under vite the import URL is the app's, so
  it lands on the app's instance. What genuinely notifies nobody is writing `data-brix-theme` or the
  `dark` class onto the document by hand. But see the hidden-pane trap below for how far
  in-place switching can be trusted: a fresh load per combination is the recipe that has held.
- **A programmatic `.focus()` sets no `:focus-visible`.** A focus ring measured that way is
  the resting state with extra steps; the keyboard path is the only one that proves it.
- **In a browser pane the document has no focus at all, so a programmatic `.focus()` fires no
  `focus` event either** — and that is worse, because nothing on screen says so.
  `document.hasFocus()` is `false` there, and a navigation loses focus again, so a walk that
  runs on mount is always unfocused. Reka takes `SelectItem`'s `data-highlighted` from a real
  `focus` event, so a keyboard-driven open leaves the row **unhighlighted** and the page
  reports a clean panel about a surface it never read. Six families were measured that way and
  three were approved on it. Drive a highlight by **pointer** instead: a `pointermove` with
  `pointerType: 'mouse'` sets reka's `highlightedElement` outright, needs no focus, and is
  also the only way to reach the hover highlight — a pointer user's highlight and a keyboard
  user's are different surfaces. Where only focus will do, click into the page first and then
  navigate by clicking links rather than by loading a URL. **The React reference has no pointer
  route around it.** Radix draws a select row's and a menu row's `data-highlighted` from the
  row's own `focus` event, and its `pointermove` handler only calls `.focus()` on the row, so in
  an unfocused document the pointer lights nothing either.
  The page then refuses the reading rather than reporting a clean one: measured on 2026-12-06,
  `/select` in an unfocused pane reports both its declared states as "Not measured", and with a
  focused document all six theme/mode pairs measured clean, 148 readings and 2 declared states
  each. The recipe that held: put the appearance in `localStorage`, load any page with `?dev`,
  click into the page for real, then follow the sidebar link to the family (a script's
  `a.click()` is enough once the document has focus). A URL load loses the focus again.
- **A hidden browser pane cannot settle.** With the pane not on screen the playground's
  contrast instrument ends in "Nothing measured — still moving after 15000ms": a hidden page is
  a background page, its frames are throttled, and the settle check never sees the page stop. It
  reads like a broken instrument or a page that never rests, and is neither. Show the pane
  before a sweep. A visible pane is necessary and has not been shown to be enough: on the upload
  page a single theme switch through the picker settled, but a burst of four 150 ms apart did
  not, and two density switches with a full settle wait between them did not either, all with
  the pane on screen. The cause is not established. Treat in-place switching as a convenience
  that has been seen to abandon, and take a fresh load per combination when a figure matters.
  An abandoned panel is **zero readings, not a clean result**: "Nothing measured" is an
  absent measurement and must never be read as a pass. The same throttling stops a DRIVING
  script dead, which looks like nothing else: `requestAnimationFrame` does not fire at all in a
  hidden pane, so a wait written as a frame poll never resolves and the tool call times out at
  its own limit — while the page has in fact already done the thing. Measured: a 90-frame poll
  for `cropper-canvas` timed out at 45s on a dialog that was open, with the canvas present, the
  whole time. Where the pane may be hidden, wait with `setTimeout`.
- **Reading a property on the frame it changes returns the prior value**, which is how three
  of this instrument's five timing defects presented. `FamilyPage`'s settle window exists for
  this reason; do not read on the frame a transition starts.
- **A synthetic event dispatched in the render's own tick is dropped.** Vue ignores an event
  whose `timeStamp` is not later than the moment its listener was attached, so a
  `dispatchEvent` fired straight after a mount or a re-render reaches no handler at all. The
  probe then reports that nothing happened, which is indistinguishable from a missing
  listener or a broken binding — and the handler is fine. Let a few milliseconds pass on a
  real timer first; and since the pane may be hidden, that timer is `setTimeout`, never a
  frame poll.

A running finite animation holds a walk as well, without a wrong figure: `stillSettling` waits
for it to end, up to `SETTLE_LIMIT_MS`, and skips only an infinite one. A toast's countdown is such
an animation for as long as its toast has a clock, so a page declares no state with one running.

A silence is not a pass, and it is two different things. Before accepting a clean reading,
lower one pairing deliberately and confirm the line fires — an instrument that has never
failed is not known to work, and a false all-clear is worse than no instrument. And make the
instrument **say** it read something: `FamilyPage`'s panel used to be rendered only when it
had a finding to print, so a clean page rendered nothing at all and two readers took absence
for a pass. A finished walk states how many readings it took and over what, which is the same
rule applied to the report rather than to the measurement. The `?dev` switch above is not that
same hole from the other side: with it off there is no walk whose result could go unreported.

## For React contributors

`packages/react` ported the Vue families one at a time; `pnpm parity:check` says how many are
done and names any still missing, which since the date doors slice is none, and it fails on a
ported family that differs from its Vue original, in what a port cannot change: every
utility as written, the `data-slot` values and the exported names. What is not visible from the
code:

- **The prop translation is fixed**, so a consumer who knows one package can read the other.
  The default `v-model` is `value`, `onValueChange` and `defaultValue`; a named model `x` is `x`,
  `onXChange` and `defaultX`. An event is an `on…` callback. The default slot is `children`; a
  named slot is a prop that takes a node or a render function, and one whose name is the model's
  (`value`) takes a `render` prefix (`RuleBuilder`'s `renderValue`). Fallthrough attributes are DOM props, and `className`
  lands on the same element the Vue class does. Two rules follow from how React composes
  props, and the Vue package keeps the first (ADR 0025). On one element a consumer's event
  handler runs first and the component's own after it, in both packages (measured in jsdom with
  synthetic events, not in a real browser; the Vue orders are pinned in
  `packages/vue/src/handlerOrder.test.ts`). The Vue package names four exceptions there, each a
  list pinned by name. A busy `Button` (`loading`) refuses the click, the middle click, Enter,
  Space, ArrowDown, ArrowUp and the pointer going down in the capture phase, ahead of the
  consumer's listener for the same event, which is not called (`GUARD_FIRST`, in both packages). Where the consumer's lands on an ancestor of the element that acts
  (`ANCESTOR`), the DOM's order holds: a press on one of `Rating`'s stars runs the star's own
  first and the root's `onClick` after it, in both packages, as `Tabs` does below in both.
  `Checkbox` and `Switch` run the consumer first and still toggle after its `preventDefault()`
  (`KEEPS_ACTING`), where the React twins, built on the library, veto. And the engine internals
  of `dialog`, `popover-panel`, `menu`, `select` and `nav` (`ENGINE_INTERNAL`): the contents'
  capture-phase listeners stay the engine's, the select list's keydown is consumer-first only by
  the engine's own order (with a consumer's listener guarded to run once per event), in a
  modal menu the focus scope takes the default of a Tab that would leave the panel ahead of a
  consumer's keydown on it, and a `NavItem` with `to`, alone or in `NavSidebar`'s slot, hands a
  consumer's listeners to the application's `RouterLink` (or a link door's component), which
  starts the navigation first, so a `preventDefault()` there stops nothing; a door's `navigate`
  runs after the consumer's handler and stands down on its `preventDefault()`.
  A Vue `preventDefault()` vetoes the part's own only where the engine reads `defaultPrevented`.
  Of the main actions that is a menu trigger's click and Enter, the select trigger and items, the
  menu panel's keys, the sub trigger's click, and Escape in a dialog or a popover; a menu row
  also reads it in its hover and focus highlight and in the choice a released press makes, and
  this is not every listener that reads it. So it does not stop a menu row's choice on a click or
  Enter, the popover trigger's click or the select list's keys, which the React parts veto. In a family the package draws itself there is
  no veto (`Label`'s double-click guard is one exception: it stands down when the
  consumer's `onMouseDown` already prevented the default; the data table's rows and the
  breadcrumbs' crumbs as drop targets are another, in both packages: they stand down for a
  `dragover` or `drop` the consumer's handler on the root already prevented, because the
  innermost target wins; and `SearchSelect`'s type-ahead is a third, in both packages: a
  printable key on the closed trigger opens nothing when the consumer's keydown handler
  prevented its default; and the tile grid is a fourth, in both packages: a press that opens, a key, a
  `dragover` or a `drop` whose default was prevented opens, chooses and marks nothing, so a control the
  caller drew into a tile can answer it). In the families that wrap
  `radix-ui` (ADR 0023: seven, and `nav`, whose flyout panel is an eighth importer and is
  private, so no consumer prop reaches its library part and what follows has nothing to act on
  there, and `date-picker`, the ninth, whose `DateField.tsx` is private too: a picker's other
  props land on the field's text input, where a consumer's handlers run first and veto nothing,
  and `tooltip`, the tenth, whose trigger is the consumer's own element: a consumer's `onFocus`
  or `onPointerMove` on it runs first and a `preventDefault()` there keeps the tooltip shut, and
  `slider`, the eleventh, whose consumer props land on a root of the family's own around the
  library's parts, so a consumer's handler there runs after the thumb's and vetoes nothing) a
  consumer handler that calls `preventDefault()` **does** veto the
  part's own, because that is the library's contract and it is kept; each of those suites pins
  the order and the veto. The panel stack is a further exception to "no veto", in both packages: an Escape whose default the consumer's keydown on the root prevented folds nothing. The veto does not reach the dialog's focus loop: a `preventDefault()` in an
  `onKeyDown` given to `DialogSurface` leaves Tab cycling inside the panel (probed;
  `docs/residuals.md`). `Tabs` is the one of the seven without it: its consumer handlers land
  on the root, which has no handler of its own, so a press on a tab runs the tab's handler
  first and the root's after it, and nothing the root does can veto the change already asked
  for. A family that composes those parts (`Dropdown`, `Pagination`, `MorphSelect`,
  `ColourPicker`, `AddressField`, `DataTable` and the rest of the composites and popover slices)
  imports no `radix-ui` itself, which `primitives.test.ts` holds, so the
  "no veto" rule above qualifies there: the one way a veto reaches such a family is through a
  part it hands the consumer's handler to, which then applies its own rule. A `preventDefault()`
  in an `onPointerDown` given to `Dropdown` lands on its `MenuTrigger` and keeps the menu shut
  (probed, not pinned); one in an `onClick` given to `FilterCheckMenu` or `NotificationList`
  lands on the `PopoverPanel` trigger and keeps the panel shut (pinned in both suites). And
  `{...rest}` is spread **before** the component's own state attributes (`role`,
  `type`, `tabIndex`, `aria-expanded`, `aria-controls`, `aria-value*`) and its `data-slot`, so a
  consumer cannot overwrite them (read from the React code, not probed; one private part spreads its caller's props after its own `data-slot`, the presence family's `AvatarFace`, so the chip can name its face `presence-chip-face`, and it is no precedent for a public part), where a Vue fallthrough can (measured on `Button`, `Switch`,
  `Rating`, the `Tabs` root and `MenuItem`; the `role`, `type`, `aria-*` state and `data-state`
  the engine writes on `Checkbox` and `SelectTrigger` survive a Vue fallthrough), except on a popover trigger: the
  Vue `PopoverPanel` takes `aria-expanded`, `aria-controls` and `data-state` off its trigger
  child as well, so those three are the shell's in both packages. That is a slot the family draws: a
  part that draws none takes a consumer's `data-slot` in both packages, as `IconPicker`'s and
  `FilterCheckMenu`'s triggers do, while `NotificationList`'s bell draws
  `notification-list-trigger` and keeps it, with its `type` (a consumer's wins on the Vue bell).
  One React part lets the consumer's value win by design, and it is the slider thumbs' `tabIndex`
  (ADR 0037's amendment of 2026-12-16, decision 2): `Slider` takes `tabIndex` out of `rest`
  (`ROUTED`), so the root never gets it, and spreads it on every `SliderPrimitive.Thumb` as a
  prop, which the library spreads after its own `tabIndex` of `0`, so the given value wins there.
  It spreads nothing when no `tabIndex` is given, or while the slider is disabled, where the
  library's `undefined` keeps the thumbs out of the tab order. The library spreads a consumer's
  props over its own state attributes, and with `asChild` the child's win, so in the seven
  families every part removes the names the library writes on it (`role`, `type`, `tabIndex`,
  `aria-*` state, `data-state`, `data-disabled`, `data-highlighted`, and the root's `dir` on the
  parts it is written on) from the consumer's props,
  and from an `asChild` child, before the library part sees them; `SelectValue`, which carries
  none of them, removes nothing and only leaves `className` and `style` out of its props. A
  removed name passed as `undefined` is removed too, and where a part lets a consumer set a name
  the library also writes, a key passed as `undefined` is dropped rather than allowed to erase
  the library's value (`DialogSurface` for `role`, `id`, `aria-labelledby` and
  `aria-describedby`; `Checkbox` and `Switch` for `aria-required`; every `Menu` part, and
  `PopoverPanel`'s panel and trigger child, for any key). The exceptions are
  deliberate and named: a consumer's `aria-label` wins over the computed one on `Rating`,
  `Combobox` and `PinField`'s single input and over `label` on `ChipGroup`, and a consumer's `role="alertdialog"` replaces `role="dialog"` on `Dialog` and
  `DialogSurface`, as the Vue family documents.
- **A shell that portals ends React's dispatch at its portal.** React events follow the
  component tree, so the outermost element each shell renders in its portal (the popover panel,
  the dialog's scrim and panel, the menu panel and sub-panel, the select list, the toast viewport,
  `RowActions`' cursor anchor, the navigation flyout panel, the date field's popover and its
  sheet's scrim and panel, the tooltip) spreads `portalBoundaryProps` from
  `lib/portalBoundary.ts` after the consumer's props: a press, a key or any other event React
  bubbles from inside reaches no handler above the family, as a Vue family's teleported content
  reaches none, while a handler given to that element still runs first and the native event
  still reaches `document`. A new shell that portals takes the same spread. It does not stop
  enter and leave, which React computes from the tree, nor focus and blur from a menu's
  sub-panel, which stop at the menu panel because the engine's typeahead reset reads them; and it
  works only because React reads `isPropagationStopped()` before each handler (ADR 0024,
  `docs/residuals.md`).
- **The boundary is a portal's, so an overlay drawn in place spreads none.** Every site above
  that can be drawn in place takes its boundary from `boundaryFor(place, …)` in
  `lib/portalTarget.ts`, which gives the
  handlers while the overlay is portalled (to the body or to a portal target) and nothing in
  place: there the overlay is inside the component in the page too, and a React handler above it
  hears it, as a Vue listener above an in-place overlay does (ADR 0030). A new shell that portals
  draws through `drawPortal` and `usePortalPlace` from the same module, never `document.body`
  directly, or the portal target passes it by. The menu's sub-panel and the navigation flyout
  are never drawn in place (ADR 0030) and keep `portalBoundaryProps`. A consumer's own overlay reads the nearest provider with `usePortalTarget()`, exported by both packages.
- **Focus return and the confirm guard are shared helpers, not per-family code.** A menu row
  holds the menu's trigger with core's `holdFocusReturn` as it is chosen, and `DialogSurface`
  takes it as it opens and returns the focus there when its opener has left the document
  (`packages/core/src/dom/focusReturn.ts`; the hold lives for one task). A confirming button calls
  `take()` on a guard from `lib/confirmGuard.ts`, which drops a further press for 500 ms or
  until the dialog closes or reopens; the module exists once per package, like the session
  monitor below, and a new confirming dialog uses it rather than a flag of its own.
  What a part does to the page round its markup when it moves a panel is core's as well (`packages/core/src/shell/panelStackSession.ts`, `movedContent.ts`; ADR 0046): a panel's content is one element, moved with `Element.moveBefore` or `append`, never drawn twice. A component draws a layout and calls `beforeDraw` and `afterDraw` round it.
  Where a dialog starts the focus is core's too (`packages/core/src/dom/dialogFocus.ts`): `initialFocus`
  names a place or an element of the caller's (`DialogFocusElement`, a template ref or a getter in
  Vue, a ref object or a getter in React; each package's `dialogFocusMode` turns it into core's
  getter), read as the dialog opens, and one that is missing, outside the panel or refuses the focus
  gives the panel.
- **A `--reka-…` name in a copied class string is aliased, not rewritten.** The class strings
  carry over unchanged, so a panel's utilities still read the Vue engine's custom properties.
  The part that reads one sets it in its own `style` to a literal `var(--radix-…)` of the name
  Radix declares on the same element (ADR 0023 has the table), and a consumer `style` is merged
  over it. `packages/react/src/portability.test.ts` exempts the `--radix-` prefix by name.
- **Class strings are restated, never shared.** The two packages hold their own copy of each
  string, and `parity:check` holds each family's utilities (every class token in a class position,
  variants, `!`, opacity suffix and arbitrary values kept, a multiset), `data-slot` values and
  exported names equal, naming what each side has alone. A dropped `focus-visible:ring-2`,
  `ring-offset-2`, `ring-inset`, `disabled:opacity-50`, `z-50` or `px-3` fails with every colour
  unchanged. A React tree with no family is an error, never a pass. A React directory with an index that the barrel does not export fails too. A mismatch is fixed in the component. It is never answered with an exception, so
  `EXCEPTIONS` in the script stays empty until the owner decides otherwise. **A class position is**
  `class`, `:class` and any `…-class` attribute in a `.vue` template, and `className`, `…Class` and
  `…ClassName` as an attribute or an object property in a `.ts` or `.tsx`; inside one, the string
  and template literals of `cn(…)`, `cva(…)` (its base and variant values, not its keys or
  `defaultVariants`), a ternary or `&&`, and the constants and functions of the same family
  directory that it names, read where they are used. A word in a comment, a `data-testid`, an aria
  string or a message is never a token. **The check has limits, and a green run says nothing about
  them:** per family and not per part (two swapped branches, or a `data-slot` dropped from one of two parts that share its value, passes); a `data-slot` read from a variable or chosen by a ternary is unseen (which is why the Vue `TreeNav` draws its count part in a branch of its own); a constant from another directory is not followed (`menuItemHintClass` from `../menu`, used by dropdown, split-button, row-actions, user-menu, keycap, tabs and rich-editor in both packages, and `buttonVariants(...)` from `../button`, used by filter-check-menu, the data table's `ColumnMenu` and the log viewer's copy all and download, in both packages, and by the React split button's arrow, the React search field's clear button and the React filter bar's Filter button, where the Vue twins draw a `Button` with props, so neither side's variant or size is compared, and with `reasonButtonClass` from `../button/busy` by numeric-keypad in both packages, whose keys draw `buttonVariants(...)` too; and `menuLabelClass` from `../menu`, used by dropdown, user-menu, rich-editor and the data table's sort head and sort menu in both packages; and `menuItemLayoutClass` from `../menu/menuClasses`, used by rich-editor's Field menu and toolbar menu in both packages; and the `OPTION_*` row strings from `../search-select/optionRowClasses`, used by multi-select, tag-input and recipient-field in both packages, `OPTION_LOADING` and `OPTION_EMPTY` by rich-editor's mention list in both, and `OPTION_CREATE` and `OPTION_CREATE_ACTIVE` by combobox and recipient-field in both, where the strings are compared in `search-select` but their use in the four families is not, so an `OPTION_ROW_ACTIVE` dropped from one side passes; and `RICH_CONTENT_RULES`, `RICH_MENTION_RULES`, `RICH_IMAGE_RULES` and `RICH_MERGE_FIELD_RULES` from `../prose/contentRules`, used by rich-editor in both packages, which are compared in `prose`, where `Prose` draws them, but whose use by the editor is not: the editor's pins hold that; and nav's row, count, icon, rail and section constants (`navRowClass`, `navRowDepthClass`, `navKidsClass`, `navCountClass`, `navCountToneClass`, `navIconClass`, `navSectionHeadClass`, `navSectionTitleClass` and the rest) from `../nav/navClasses`, used by tree-nav in both packages, which are compared in `nav` but whose use by the tree is not; and `stateToneDotClasses` from `../badge`, used by status-dot, presence, calendar-view, timeline, meter (its `meterBarClasses.ts`), availability-grid, segmented-bar, point-map (through `point-map/pointMapTone.ts`) and tree-diagram (a pill's dot) in both packages, which is compared in `badge` but whose use in the nine families is not; and the location map's strings (`LOCATION_MAP`, `LOCATION_MAP_CANVAS`, `LOCATION_MAP_PIN`, `LOCATION_MAP_PIN_HAIRLINE`, the zoom plate's, the attribution's and the status box's) from `../location-map/locationMapClasses`, used by point-map in both packages, which are compared in `location-map` but whose use by the point map is not; and `STATUS_DOT_DOT_LG` and `STATUS_DOT_HOLLOW` from `../status-dot/statusDotClasses`, used by segmented-bar in both packages for a neutral part and its swatch, and the second by presence's `PresenceChip` in both packages, which are compared in `status-dot` but whose use by the bar and the chip is not: each package's `SegmentedBar` suite pins the bar's; and the tree diagram's canvas strings (`TREE_DIAGRAM_PILL`, `TREE_DIAGRAM_NODE_SELECTED`, the head's, the box's, the zoom plate's, the minimap's, the hint bar's and the hit's) from `../tree-diagram/treeDiagramClasses`, with `STATUS_DOT_HOLLOW` from `../status-dot/statusDotClasses`, used by network-graph in both packages, which are compared in `tree-diagram` and `status-dot` but whose use by the graph is not: each package's `NetworkGraph` suite pins the pill's; and the meter's bar strings (`METER_BAR_*`, `meterBarTrackClass` and `meterBarFillClass`) from `../meter/meterBarClasses`, used by progress-bar in both packages, which are compared in `meter` but whose use by the progress bar is not: `ProgressBar.shared.test.*` holds that, and the badge's tone fills those functions return; and the same meter strings with `PROGRESS_BAR_SWEEP` from `../progress-bar/progressBarClasses`, used by task-list's tray in both packages, whose use is held by `TaskTray.test.*`; and the tone maps `stateToneClasses`, `customToneClasses` and `colourToneClasses` from `../badge`, used by chip (through `lib/chipTone.ts`), calendar-view and timeline-rows in both packages, and the last two by availability-grid in both, and `colourToneClasses` by status-dot (through `status-dot/statusDotTone.ts`) and point-map (through `point-map/pointMapTone.ts`) in both, which are maps read by property and so not compared even in `badge`, where each package's suite pins their strings instead); nothing under `src/lib/` is compared at all, so `lib/toneColour.ts`, `lib/chipTone.ts` and `lib/chartReadout.ts`, the same file in both packages today, can drift with the check green (the chart's strings are pinned by `chart/chartReadout.pin.test.ts` in each package); a constant whose initialiser is another constant's bare name (`const A = B`) reads as nothing, where `[B].join(' ')` or `cn(B)` is read; the strings in the arguments of a call other than `cn`/`cx`/`clsx`/`twMerge`/`cva` are unseen (`pick(on, 'ring-2')`); `cva` `defaultVariants` and variant keys are not compared, so changing a default or renaming a variant passes; a `let` is read at its first initialiser only (`let c = 'a'; c = 'b'` reads `a`); a constant that holds words used as a condition (`on && lbl` with `lbl = on ? 'Open' : 'Close'`) adds those words on the side that writes the condition, and a Vue model is such a constant (`defineModel('shut')` used as `shut ? A : B` in a class position adds `shut`, which is why `TreeNavSection` passes its model to a function); a same-directory function or block body is read whole, so a string in any of its statements (an assignment such as `label = 'Open'`) is read on the side that writes it, a bare tag-name string included (a Vue card's `{ is: 'a', … }` read `a` as a Vue-only token, which is why `plainAnchor` is exported from `lib/routerLink.ts`), though a literal in a type position (an annotation, `as`, `satisfies`, type arguments, a `type` or `interface`) never is; two constants of one name in a family directory read as the first declaration, so a class dropped from the second passes; a name in a class position is resolved by name alone, whatever binds it, also before a `.`: a parameter or a local that shares its name with any `const` or `let` declared anywhere in the directory, a function's local included, is read as that declaration (a `frame.wraps` in the Vue table's tree frame read the query strings of a focus helper's local `frame`, until it was bound to a local of another name), so of `a.b` the property is unseen but the object's name is not; the keys of an object a function returns are not read (`return { 'ring-2': on }`, where its values are); a constant whose initialiser is a ternary (`const t = on ? a(x) : b`) is not a symbol, so its classes are unseen where it is used, while the same ternary inside `computed(…)` or `useMemo(…)` is read, which is why the React `RepeatableRows` memoises its `stack`; a second declarator in one `const` is not a symbol (`const A = 'p-1', B = 'ring-2'` never reads `B`); and, loud, a default in the parameter list of an arrow function that a class position calls is read as a class on the side that writes it (`({ x = 'ring-2' }) => 'p-1'` reads `ring-2` too, where a `function` declaration's does not); a property, a call result and `classList.add(...)` are unseen, and of a concatenation the literal halves are read but the joined class is not (`'p-' + n` yields `p-`); a `.vue` `<script>` is read for an object property in key position (`class:`, `className:`, `…Class:`) and for no attribute form, though the matcher is textual: a `class:` inside a string literal or a type member in the script is read too, as in a `.ts`; so `rich-editor/RichEditor.vue`'s `CONTENT_CLASS` (43 words, handed on as `{ class: cn(CONTENT_CLASS, …) }`) is counted, while a `class=` or `className=` written in a script, and `attrs.class`, are unseen; and a literal class attribute in a `.tsx` that holds a quote inside an arbitrary value (`className="[&_[data-slot='x']]:m-2 p-1"`, `content-['*']`) reads as nothing, the whole attribute, where the same string inside `cn(…)` is read. An `el.className = '...'` literal in a `.ts` or `.tsx` is seen; a ternary or a template assigned to it is not. A string hoisted into a same-directory constant on one side only passes when the;
  render is equal, which is the point; a `cva` compound entry's `class` is read, its selectors are not.
- **A family behind a Vue door is ported behind the same door.** Its React door is an `exports`
  entry under the Vue name, its optional peer is declared as the Vue package declares it, it stays
  out of the barrel (`src/entry.test.ts` pins the barrel's keys and each door), and the proof's
  React application with the optional peer imports it by its subpath, while the bare one imports
  only `Button` from the barrel (invariant 9). Where the Vue family sizes a
  library's element with a scoped rule, the React family says it inline: the crop dialog sets the
  cropper canvas's `display`, `width` and `height` in `style` after every construction, because a
  class with an arbitrary variant adds tokens `parity:check` fails and a rule in `styles.css`
  ships to every consumer.
- **A library is driven by its family, never through a React wrapper package** (ADR 0014's
  second amendment of 2026-12-08). The chart, code-editor, rich-editor and location-map families
  each hold their library's lifetime in one private hook, which the door does not export:
  `chart/useChartInstance.ts`, `code-editor/useEditorView.ts`,
  `rich-editor/useEditorInstance.ts` and `location-map/useLeafletMap.ts`, which the point map
  reuses (the crop dialog keeps its cropper inside the component). The
  hook builds the
  library's instance in an effect and destroys it in that effect's cleanup, so StrictMode leaves
  exactly one alive (the rich editor's door also exports `richEditorNodeView(Component)`, which draws a consumer's component as a leaf node from the editor's own tree; ADR 0014's amendment of 2026-12-31); the code editor imports its library inside that effect, and the flag that
  stops a cleaned-up run from building belongs to the run, never to the component. A prop the Vue
  family reads once is read once per construction and its docblock says so (`extensions`). A
  chart.js plugin that paints state the options do not carry reads it through a function the
  family hands it (the scatter's `createScatterPlugin(read)`), so a change repaints with
  `chart.draw()` and lays nothing out again. In React the plugin is made once
  (`useState(() => [createScatterPlugin(() => paintRef.current)])`, under an
  `eslint-disable-next-line react-hooks/refs` with its reason, because the function only reads the
  ref when the chart draws) and a `useLayoutEffect` writes the ref and calls `draw()`; in Vue it
  reads a computed and a post-flush `watch` draws. A
  Vue `defineExpose` becomes a `ref` filled with `useImperativeHandle`. Its type is exported
  only where the Vue family exports a name for it, and under that name (the code editor's `CodeEditorHandle`, which both doors export; autofill's
  `AutoFillDialogHandle`; the rich editor's `RichEditorExposed`, because its generic Vue
  component has no instance type); `parity:check` compares type exports too. Otherwise a caller
  types the ref as `ComponentProps<typeof PointMap>['ref']`. Props that depend on a prop's
  value (the rich editor's `value` and `onValueChange` on `format`) are typed with overloads, the
  default form last, because `ComponentProps` reads the last signature. A Vue `v-model` that is required becomes the fixed
  translation all the same, so `value` is optional on both editors and the comment composer. A
  parent that stops giving it leaves the text as it is, on all three: the code editor and the
  composer take `keepOnRelease` from `lib/useControllableState.ts` for it, and the rich editor
  stops re-seeding (`docs/residuals.md`). A new outside text is no step of the code editor's undo history, in both packages, and `clearHistory()` on its handle empties the history without a new peer (`code-editor/undoHistory.ts`). React's `Input` and `Textarea` are natively uncontrolled until a `value` is given (`lib/useFieldText.ts`), so a form library may write through the ref; `SearchField` and `LimitedTextarea` read their own text and stay controlled.
- **The date families' calendar is React Aria's hooks, and its wording is the label contract's**
  (ADR 0026). `components/date-picker/CalendarPanel.tsx` is the one file that imports
  `react-aria`, `react-stately` or `@internationalized/date`, the first two by subpath only, and
  calls the hooks in render: there is no instance to build, so no lifetime hook either. The hooks
  replace exactly what `reka-ui` supplies in Vue (the grid, its roving tab stop, its arrow, Enter,
  Space and plain page keys); everything the Vue panel draws itself is drawn here from the same
  strings, and the hooks' props are spread first, so the family's own attributes win. No word of
  the library's reaches a name: the month buttons are the family's, and the calendar's name and
  each day's name are written over the hooks'. What the library announces on its own, in its own
  wording and through a live region it leaves in `document.body`, cannot be turned off, and is in
  `docs/residuals.md`. A family that needs a behaviour the hooks do not give draws it itself, as
  the range picker does its whole range (the panel gives the state `null`) and the panel does Home, End
  and Shift with a page key, in one capture-phase handler.
- **`provideDateFieldGuard` is a hook under its Vue name, and the package writes its own small
  hooks.** `provideDateFieldGuard` keeps its Vue name, because `parity:check` holds the export
  names, and is a hook: it holds the guard in `useState`, returns the same guard on every render,
  and the guard carries `Provider`, which the host renders around its fields, because a React
  context needs a provider in the tree. The
  hooks lint rule does not see a name without `use`, so it neither flags a conditional call nor
  lets the function call `useState` without the one `eslint-disable` it carries; call it
  unconditionally. `lib/useMediaQuery.ts` is the private hook under `useBreakpoint`, which the date
  families of both packages ask for their small-screen sheet ("narrower than" a name of core's
  `BREAKPOINTS`): over `useSyncExternalStore`, and `false` on the server and wherever
  `window.matchMedia` does not exist, jsdom included, so the popover is drawn there.
- **A lowercase Vue module beside a component of the same name is renamed on the React side.**
  The Vue `dropdown/dropdown.ts` and `row-actions/rowActions.ts` sit beside `Dropdown.vue` and
  `RowActions.vue`, which the extension keeps apart. Beside `Dropdown.tsx` they would not be: on a
  case-insensitive filesystem `./Dropdown` resolved to the types-only module and every render
  failed. So the React modules are `dropdown/dropdownItem.ts` and `row-actions/rowAction.ts`
  (each says why in its header), and the next family with that shape takes another name
  the same way.
- **A Vue module that holds its state in refs is restated as a store.** The session monitor is
  `packages/react/src/sessionMonitor.ts`: the same options, constants and format functions as the
  Vue `lib/sessionMonitor.ts`, with `phase`, `reason` and `remainingMs` as plain getters and
  `subscribe(listener)` saying when one changed, the shape `createUpdateCheck` already has.
  `useSessionMonitor(monitor)` reads the three, as `useToasts` reads the toast queue. It is a
  name the Vue package does not have, held by `src/entry.test.ts`'s list of runtime exports; its
  return type `SessionState` is React's alone too, and as a type it is in no runtime list, so
  only the code that imports it holds it. The monitor
  therefore exists twice, once per package (`docs/residuals.md`).
- **A module of core lives in the folder of its topic**, with its suite beside it: `appearance`, `calendar`
  (dates, times and schedules), `charts`, `code`, `dataTable`, `dom` (focus, portals, the clipboard), `fields`,
  `labels`, `maps`, `messages`, `moving` (pointer and keyboard reordering), `net`, `shell` (navigation, panels,
  toasts), `trees` and `workflow`. Only `index.ts`, `labels.ts` and the suites over the whole package sit in
  `src/` itself. The folders are no doors: a consumer imports from the barrel, or `./appearance`.
- **A framework-free helper both packages need lives in core.** `splitMatches`
  (`packages/core/src/fields/searchFold.ts`), which splits a text into marked and unmarked runs as
  `foldSearch` compares them, is one. `panelFocusables` and
  `movePanelFocus` (arrow-key movement over the controls of a popover panel) are in
  `packages/core/src/dom/panelFocus.ts`, with the suite beside them, and both component packages
  import them from `@noix-dev/brix-core`, so a fix reaches both. They are in core's barrel and so
  part of its public API. The panel keyboard they serve is the Vue family's, not a rule of the
  shell: `FilterCheckMenu` closes on Tab, `TimePicker` without `footer` keeps Tab and Shift+Tab,
  cancelled, on its one stop (with `footer` its stops are the column's one, Clear and Done, and
  the loop takes Tab on Done and Shift+Tab on the column), `TaskTray` moves focus through its
  panel's controls with ArrowDown and ArrowUp, wrapping, and leaves Tab to the shell's loop, as
  `AvailabilityGrid`'s day list does over its rows (a row's Escape is left to the panel, which
  returns to "+n"), and the other popover families loop focus inside the panel, each as its
  Vue twin does. `panelTabTarget` and `tabStops` (`packages/core/src/dom/panelTabLoop.ts`)
  are the Tab loop a panel with a region of controls beside its rows draws (`UserMenu` with
  `content`), because neither menu engine gives one. The toast's clock is the same kind of helper: `toastClockLength` and `startToastClock`
  are in `packages/core/src/shell/toastClock.ts`, and both `ToastHost`s draw their countdown from it.
  The floors of a filling chart are one too: `chartFillFloor` (`packages/core/src/charts/chartFill.ts`) turns `minHeight` into the inline `min-height` of the chart and of the plot beside its legend. The copy field's copy by hand is another: `selectsWholeText` (`packages/core/src/dom/copySelection.ts`)
  says whether a selection takes the whole shown value, and both `CopyField`s ask it.
  The data table's five pure modules (`types`, `columns`, `rowActivation`, `selection`, `sort`)
  are such helpers too, in `packages/core/src/dataTable/`, with their suites beside them; both
  data table families import them from `@noix-dev/brix-core` and re-export the names unchanged.
  `pinned.ts` is the one pure module that stays, once per package, because it holds class strings
  and those do not leave a component package. What a column says about its own sort (`sortFirst`,
  `sortLabels`) is looked up there as well (`sortDirections`, `sortDirectionLabel`): the column a sort
  names among all of the table's columns, else the column whose `sortChoices` offer it.
- **A composing family's menu opens on the pointer down.** `Dropdown`, `SplitButton`'s arrow,
  `RowActions`' kebab, `UserMenu`'s avatar and `Pagination`'s size button are `MenuTrigger`s, so
  they open on the pointer down of a primary press, and on Enter, Space and ArrowDown, where the
  Vue families open on the click (ADR 0023). A suite opens them with `pointerDown`, and a bare
  `click` opens nothing, which all five suites pin. A data table head with `sortChoices` is a
  sixth: its menu opens the same way (probed), and its suite opens it with `pointerDown` and pins
  the bare click too. The data table's row kebab (`rowActions`) is a seventh, `RowActionsMenu`'s
  kebab: `RowActionsMenu`'s suite opens it with `pointerDown`, and the table's opens it so and
  pins the bare click. `MessageHeader`'s "More actions" and a visible action with `children` are an eighth and a ninth: its suite opens both with `pointerDown`, and pins the bare click on both. The panel stack's "+N" button is a `MenuTrigger` and opens the same way. `SelectionBar`'s "More actions" and an action with `children`, and a tile's menu button, are `RowActionsMenu` triggers and open the same way.
- **Every family that draws a `to` link draws it through one link door, and React keeps one prop
  beside it** (ADR 0029). The door carries the application's link component and the prop that
  takes the address (`to` or `href`), or in its place `props(target)`, whose result the component
  receives laid under everything the part hands it (the part's key wins; `guardCurrent` merges it,
  so a family spreads the drawn link as before), or `navigate(to, event)` and `href(to)` for a router with
  no link component; Vue installs it with `createLinkDoor` or `provideLinkDoor`
  (`src/linkDoor.ts`), React with `LinkDoorProvider` (`src/linkDoor.tsx`), and core's `planLink`
  decides for both. `to` takes a route object, which only the door's component, or `navigate`
  with `href(to)`, can draw; with neither, no link is drawn. An outside or protocol-relative
  address, `mailto:`, `tel:`, a `target` other than `_self` and a download are always a plain
  anchor. With no door the Vue families draw the registered `RouterLink` as before, and the
  React ones a plain anchor. `NavSidebar` (and a lone `NavItem`), `Breadcrumbs`, `StatTile`,
  `TimerChip`, `UserMenu`, `PageHeader` (its back link, `backTo`), `FrameListDetail` (its back
  control, `backTo`), `TreeNav`, `NavTabBar`, `ToastHost` and `Card` (for a string `to`, never for `href`) also
  take
  `onNavigate(to, event)` in React, an override of the door for a string `to`: called for a
  primary press without modifier keys on a link with `to` and no `target` other than `_self`,
  after the consumer's own `onClick` and not when that prevented the default (on `Card` the
  consumer's `onClick` lands on the card around the link, runs after it has acted and cannot veto
  it). The consumer cancels
  the event and routes. In the navigation it reaches every row the column draws, in the drawer and
  in every flyout panel (`docs/residuals.md`). A menu row that `onNavigate` or the door's
  `navigate` cancels (a folded crumb, a `UserMenu` link row) is closed by the family itself,
  because the menu library skips its own select on a cancelled click, and the `UserMenu` row still
  calls `onSelect`. `RowActions`, `ContextMenu`, `Dropdown`, `DataTable`, `SelectionBar`, `TileGrid` and `CalendarView` take
  `onNavigate` the same way, for a menu's link rows, the table's row links and an event link, and
  only for an in-app path with no `download` (`routesInApp` in `lib/linkPress.ts`; the door's
  rule is `planLink` with `pathOnly`, and the Vue twin is `useAnchorDoor`). The door's component
  must pass the class, the attributes and the listeners it is given on to its anchor.
- **The label context does not meet the Vue key.** It is created once and kept on `globalThis`
  under `Symbol.for('noix.brix.ui-label-overrides.react')` (`lib/labelOverrides.ts`), for the
  reason invariant 7 gives, and like the Vue key it carries the overrides only. A Vue
  provider does not feed a React tree, on purpose (ADR 0020).
- **The language provider is the label context's twin.** `UiLanguageProvider` and
  `useUiLanguage` (`src/language.tsx`) keep one context on `globalThis` under
  `Symbol.for('noix.brix.ui-language.react')`, which does not meet the Vue package's
  `Symbol.for('noix.brix.ui-language')`, so `createUiLanguage` does not feed a React tree. The
  families that format read it after their own `locale` and before `<html lang>`; a nested
  provider wins over an outer one, and the provider itself touches no `window` or `document`.
- **React 19 is the floor.** A ref is a prop and a context is its own provider, so no
  component uses `forwardRef`. Server rendering is not promised: nothing is tested under it.
- **A family page that uses a family not yet ported restates it as plain markup** with the Vue
  family's exact class strings and a comment naming it. The family's own commit swaps the
  markup for the component.
- **The reference is on port 5180**, beside the Vue playground on its own port, so the two can
  run together and be compared. Its instrument reads the resting page. The open
  states a page declares have a switch of their own, and it is not `?dev`: `?dev` only puts
  the panel on the page, and with it alone every declared state stays closed and the panel says
  which it left unmeasured. The states are driven after the panel's button ("Measure N declared
  states") is pressed, which keeps the choice in `sessionStorage` under the key in
  `apps/playground/src/lib/openStatesState.ts`, shared with the Vue page. A hover or
  a focus state beyond those is not driven, so a family that needs one has to bring that first.
- **The release image serves both playgrounds**: the Vue one under `/vue/`, the React reference
  under `/react/`, a choice page at `/`, and any other old address, `/table` say, redirected to
  `/vue/table`. Each top bar carries a framework switch that opens the same page in the other
  playground, or shows the other segment disabled where the page is not ported. The addresses
  are build settings: Vite's `--base` and `VITE_PEER_URL`, `VITE_VUE_URL`, `VITE_REACT_URL`;
  unset, they derive from the hostname and the other dev port, so `pnpm dev` is unchanged on
  5179 and 5180. Two ports are two storages, so the appearance is carried only in the image.
  `VITE_DOCS_URL` is a build setting of both too: it is where each family page's "Docs" link
  points (the component reference), `https://docs.noix.dev` when unset.

## House rules

- **Conventional Commits**, checked by commitlint in CI — a step in both `ci.yml` and
  `release.yml`, over the range the event carries, because the shared release workflow
  derives the version and the changelog from these messages. There is no git hook on
  purpose: a hook holds on one machine, and this has to hold for every push. Locally:
  `pnpm exec commitlint --from <base> --to HEAD`. Commit and push **only when asked** —
  never automatically after an edit.
- **Every component ships a test.** `pnpm components:check` enforces it: a `.vue` file under
  `packages/*/src/components/`, or a `.tsx` component under `packages/react/src/components/`,
  needs a suite in its own directory that **declares at least
  one case** and either is named after it or imports `./<Name>.vue` — matched as an import,
  so a comment naming the path does not count, and an empty `Chip.test.ts` does not either.
  The exceptions are listed in the script, with their reason and the suite that covers them,
  they must be private — a part exported from `src/index.ts` loses the exception — and the
  list is pinned by name in the script's suite, so adding one is a visible edit.
- **The Vue barrel renders under a server and hydrates without a warning** (ADR 0034), and so do
  the doors in `DOORS_COVERED`; every other door is client-only. Two suites in
  `packages/vue/examples/`, `server.test.ts` (no DOM at all) and `hydrate.test.ts` (jsdom, the
  DOM's globals hidden while rendering), hold it over every usage example, and their lists in
  `serverHarness.ts` are pinned by name. A family that reads `window`, `document` or `<html lang>`
  while it renders, or arms a timer there, fails them: read the document in `onMounted`, and a
  language through `lib/pageLanguage.ts`. The React package makes no such promise ("For React
  contributors").
- **The Vue sources pass a consumer's strict template check** (ADR 0037), because a consumer's
  `vue-tsc` reads them under its own options. `packages/vue/tsconfig.json` sets `strictTemplates`,
  `strictVModel` with it, so `pnpm typecheck` reports any attribute a template hands an element or
  a component that does not declare it, and any `v-model` whose bound value is narrower than what
  the component emits: a model is typed by the value bound to it, with a type parameter whose
  default is the type it had, and never wider than what the component can emit (a textarea
  emits a `string`; `typecheck/StrictVModel.vue` pins the shapes). Where what it emits depends on
  an attribute, the parameter is the caller's promise: `Input`'s `T` may be `number`, which it
  emits only with `type="number"` (an emptied or unreadable field gives `''`), as its docblock says. Every exported component is
  handed `id`, `title`, `@click` and `@focus` in `typecheck/PassThroughEvery.vue`, and the keys
  only the pass-through type it names carries, none to three (`TYPE_PROBES`: a button's `type`
  and `disabled`, with a link's `target` on a button that can be drawn as a link, a field's `name`
  and `autocomplete`, a cell's `colspan`, an icon's `viewBox`, a popover's `collisionPadding`, a
  dialog's `portalTarget`, a link's `target`), less those it omits and those the script's
  `OWN_WRITE` names (an `id` or `title` the component writes over a consumer's); `pnpm passthrough` generates it from the `exports` map and `pnpm passthrough:check` holds
  it; the only ones left out are those whose attributes land nowhere, named in the script's
  `DROPS_ATTRIBUTES` with the reason. So a new family types each component that hands attributes
  on, in `defineProps` from `lib/passThrough.ts`, behind `/* @vue-ignore */`, never as props, by
  the element they land on in every branch (a link's type where one branch draws a link), and runs
  `pnpm passthrough`. A type the script does not know fails the run by the component's name, so a
  new type gets its probes in `TYPE_PROBES`. An own prop or emit whose name, or `on…` form, is a
  key of the type is always omitted from it (`Omit<…>`), which the script's suite holds
  (`collisionProblems`), and so is a key the component writes after the attributes in every
  branch, with an `@ts-expect-error` in its suite; a component whose attributes land on a button
  in every branch takes `PlainButtonPassThrough`, which has no link keys. A value or a key beyond the probes goes in
  `typecheck/PassThroughAccepts.vue`, because the fixture probes a few keys per type only.
  An engine part that does not declare one gets a `<!-- @vue-ignore: … -->` naming it and why, or,
  for listeners only, an object of listeners, which leaves its other bindings checked;
  `@vue-expect-error` is never used, because a check that is not strict reports it. A new door imports `attributes.d.ts` as a type (`entry.test.ts`),
  and a shipped file that reads `process` declares it, in the Vue and core packages and in the
  React one alike (each component package's `noBundlerGlobals.test.ts`).
- **Every public component exports its props type beside it**, as `<Name>Props`, from the module
  a consumer imports the component from (the root barrel or its door), under the same name in
  both packages, because `parity:check` compares the type names a family's `index.ts` exports;
  `src/propsTypes.test.ts` in each package walks `docs/api/` and fails on a component without
  one. In Vue the interface lives in the family's `props.ts`, with every local type it names,
  never in the `.vue` file: the component takes it with `import type` for `defineProps`, with
  the `/* @vue-ignore */` pass-through left in `defineProps` itself, where `pnpm passthrough`
  reads it, and the family's `index.ts` re-exports it from `./props`. A module the barrel or a
  door reaches takes nothing but `default` from a `.vue` file, because a consumer's plain `tsc`
  behind a shim that declares a `.vue` module's default export only fails on any other name
  (TS2614); the Vue `src/propsTypes.test.ts` walks those modules and fails on one. A generic
  component's interface takes its own type parameter (`InputProps<T>`), and the React twin takes
  the same one where it has no use for it. `pnpm api` follows the import to read the members'
  comments. The glyphs of `./icons` are the exception: no family records them and they have no own prop,
  so their props are the pass-through type, `IconPassThrough` (Vue) and
  `SVGProps<SVGSVGElement>` (React) (ADR 0013's amendment of 2026-12-26). `Button` and `CardTitle` also export their `cva` unions (`ButtonVariant`,
  `ButtonSize`, `CardTitleSize`); any other size or kind is reachable as `<Name>Props['size']`.
- **A part with a listener of its own states its order.** In new work, a listener of the part's
  own on an element a consumer's listeners reach is bound through
  `packages/vue/src/lib/consumerFirst.ts`, so a consumer's handler for the same event runs first;
  an engine part whose listeners the engine sets is drawn `as-child` over `lib/EngineChild.vue`
  (a content through `splitForContent`), and a native text field a consumer's listeners reach
  takes its model from `lib/textFieldModel.ts`, not the `v-model` directive. Older families are
  not all built that way and are not rebuilt for it: private fields no consumer's listener
  reaches keep the directive (in `ColourPicker`, `IconPicker` and the data table's `ColumnMenu`),
  and families that already ran the consumer first keep the attribute order that does it. A new
  family is put in `packages/vue/src/handlerOrder.test.ts`, as rows or in one of its four pinned
  lists, or that suite fails (ADR 0025). One own listener runs first on purpose: a busy `Button`'s
  guard (`GUARD_FIRST`), because a handler that ran first could not be told the press was refused.
- **A hand-written total standing beside a generated one is checked.** `pnpm numbers:check`
  derives the family count and the line total from `facts.generated.json`, and the role count
  and the pair count from `contract.json`, then requires this file and the catalogue spec to
  agree. It exists because four record errors in one slice were that one shape, and the thing
  it really guards is the _sentence_: each claim is a pattern anchored on the words around the
  figure, and a claim that **matches nothing** fails exactly as loudly as a wrong number. When
  a sentence legitimately moves, move its pattern with it — never delete the entry, which
  would leave a number reading as guarded while nothing guards it.
- **A change to a component's public API, to what core exports, to the doc comments of either, or
  to an example regenerates the API data in the same commit.** `pnpm api` writes `docs/api/<family>.json` and
  `docs/api/reference/functions.json`, the reference for the exported functions, hooks and
  constants. `pnpm api:check` fails in five ways: on a data file that is missing, stale or has no
  family in the source; on a family the docs repository refuses (no summary, no catalogue place);
  on a component, in either package, with no description (a docblock parted from its
  declaration by a statement describes nothing); on a functions entry with no description or a runtime export of a barrel or a subpath door
  that neither data set documents; and on a usage example: a family with no example in a package it
  is ported to, or one longer than 40 lines. A new family gets its "Docs" link on both playgrounds' family pages by
  having a JSON file, with nothing to add by hand. The slice that changes the data also runs
  `npm run brix:sync` in `noix-docs` and commits the result there, with a difference note on the
  page where the two packages behave differently; nothing in CI notices docs that are behind
  (`docs/residuals.md`). By the owner's decision those docs go live first, before a playground
  image that carries the link is released, or the link answers 404 until they do.
- **Every family's usage example lives in `packages/vue/examples/<family>.vue` and
  `packages/react/examples/<family>.tsx`**, outside `src` so that it never ships (the tarball
  proof fails on a path with `/examples/`), and `pnpm api` copies its text, exactly as on disk,
  into the family's `vue.example` and `react.example` (a file named after no family fails the run,
  and `api:check` fails on a family with no example in a package it is ported to, and on one over
  40 lines). The rules, one sentence each:
  - Imports are the consumer's: by package name, never a relative path into `src`, and no fixture or test helper.
  - An example is minimal, at most 40 lines.
  - It carries no `class` or `style` attribute, and no optional prop unless the family is meaningless without it.
  - It is accessible: a control that needs a label has one.
  - Names and data come from the demo world, the bicycle workshop.
  - Both packages show the same thing, except where the two packages differ by design (the navigation rows).
  - A family with functions and components shows both.

  Each package's `examples/examples.test.*` mounts every example, so one that no longer renders
  fails `pnpm test`; the `TYPECHECK_ONLY` list in those suites is pinned by name and must stay
  empty unless the owner decides otherwise. A new family ships its example in its own commit.

- **A family that reads a label has a module in core's `labels/`** (ADR 0035):
  `packages/core/src/labels/<family>.ts`, named after the component directory, exported from
  core's barrel, with a frozen `<FAMILY>_LABELS` holding exactly the keys the family reads and
  their English defaults, and its type `<Family>Labels` — `<Family>UiLabels` where a component
  package already names its `labels` prop's type `<Family>Labels` (the address field, the crop
  dialog and the image upload). Its components read through the private
  `useFamilyLabels(<FAMILY>_LABELS)` (`lib/familyLabels.ts` in each package), never through
  `useUiLabels()`, which brings the whole table into the bundle; `labelReach.test.ts` in each
  package holds that, and core's `labels/reach.test.ts` holds that no other core module reaches
  the whole table. A word several families read is defined once, in `labels/common.ts`, and
  named by each family that reads it. A family's constant may also carry a word it documents for
  its caller's own control and does not draw itself (`moveTo`, `uploadFiles`, `uploadFolder`), so
  that every caller's button says it the same way. When a family's keys change, run `pnpm labels` and commit
  the slices it writes; `pnpm labels:check` holds them.
- **Density is a user preference, never a theme property.** A theme says what the
  application looks like; density says how much of it fits on a screen. No theme file
  touches `data-brix-table-density` or `data-brix-page-density`.
- **One invented world for demos and fixtures**: a bicycle workshop, its customers, the
  repair jobs on the bench, the parts on the shelf (`apps/playground/src/fixtures/`). It is
  not decoration — it is what keeps real domain language out of the repository.
- **No deployment files or server details in the repository.** It is public, so no compose file for
  a server, no `deploy/` folder, no setup or update steps for one, and nothing about the host, its
  proxy, its networks or its registry login. What builds and publishes the packages and the image
  (the workflows, the `Dockerfile`) stays. How and where it runs is kept privately.
- **Internal imports are relative.** There is no `@/*` alias and no `resolve.alias` in any
  config; an alias is a promise only the defining application's bundler keeps.
- **Before implementing user-facing UI that gives a component a look it does not have
  today**, show a mockup and get it approved. The gate does not bind a port onto an existing
  page shape (a family page, a form field, a dialog already specified), where the shape is the
  approval; four slices have proceeded on that reading. Approved
  designs are recorded under `docs/design/`, together with the deviations the shipped
  component makes, because the record is the only thing a reviewer can check the component
  against afterwards.
- **A layer comes from the scale in ADR 0018, never from what sits nearby.** The `z-` values
  are 10, 20, 30, 40, 45, 50, 55, 60 and 70, each with the part that belongs there, and
  `packages/vue/src/stacking.test.ts` fails on any other. Read the ADR before giving a shell
  part a layer; a layer declared in CSS escapes the test.
- **A decision that would surprise the next reader gets a file in `docs/decisions/`** —
  context, decision, consequence, and what it costs if it turns out wrong.

## Commands

```bash
pnpm lint             # ESLint over the packages, the apps and scripts/
pnpm typecheck        # tsc / vue-tsc per workspace
pnpm test             # Vitest per workspace + node:test over scripts/
pnpm build            # the playground; the packages have no build step
pnpm format:check     # Prettier over the repository (`pnpm format` writes)
pnpm theme:check      # every role in both modes, every contrast pair at 4.5:1
pnpm scrub:check      # the denylist, over contents and file names
pnpm components:check # every component has a test
pnpm commits:check    # Conventional Commits over what a push would send
pnpm facts:check      # both playgrounds' generated facts bars, against the source
pnpm parity:check     # every ported React family against its Vue family: every utility, slots, exports
pnpm api:check        # docs/api/ (families and reference/functions.json) against the source; every family has a summary and a page; every export is documented; every family has an example of at most 40 lines
pnpm records:check    # the design records: token copies byte-identical, no unkeyed attribute write
pnpm labels:check     # every family's catalogue slices against de.json, en.json, fr.json, nl.json, pl.json, ro.json and its label constant (`pnpm labels` writes them)
pnpm passthrough:check # the strict pass-through fixture against the exports (`pnpm passthrough` writes it)
pnpm proof            # packs the four packages and builds strangers' applications from the tarballs, a React one, a framework-free one and a Nuxt one among them, and serves two with a dev server
pnpm numbers:check    # the counted figures in this file and the spec, against the generated sources
pnpm census           # not a gate: per family, which props the playground pages set (exit 0)
pnpm accent:entries   # writes the accent's slice of the contract; `theme:check` fails while it is behind
pnpm typescript:check [<dir>] # the type check under the TypeScript in <dir>, and a consumer's (ADR 0045)
```

The component packages admit TypeScript by major (ADR 0045): React `^5.8.3 || ^6.0.0 || ^7.0.0`,
Vue `^5.8.3 || ^6.0.0`, because `vue-tsc` cannot run on 7, which has no JavaScript compiler API.
The repository itself stays on `~5.8.3`; CI runs `pnpm typescript:check` once per admitted major,
each installed apart from the workspace, and its consumer's check is the one that sees a shipped
import the repository's `vite/client` types would hide. That check sets `noUnusedLocals` and
`noUnusedParameters`, as Vite's application templates do, and so does `tsconfig.base.json` for
every workspace (#254, ADR 0045's amendment of 2026-12-27): a parameter kept for a signature's
shape takes an underscore (`InputProps<_T>`, `workflowStepSummary(_doc, …)`).

Every lint script carries `--max-warnings 0`, so a **warning** fails the build like an
error, and a local `pnpm lint` gives the same verdict as CI. That is deliberate: a warning
nobody is required to fix is a rule that is off, with extra noise attached. If a rule is
wrong for this repository, turn it off in `eslint.config.mjs` with the reason written
beside it — do not leave it warning.
