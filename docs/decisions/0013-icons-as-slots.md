# 0013 — Icons are drawn here, and changed through slots

## Context

The components this system grows into draw a handful of glyphs: a chevron each way, a
check, a magnifier, a cross. Across all of the UI being ported, exactly twelve distinct
glyphs are used. The source they come from takes them from a third-party icon package.
Taking that dependency here would bind every consumer of this package to that set: its
version, its licence notice, its bundle behaviour, and its visual style when the
consumer's product already has an icon language of its own.

## Decision

The glyphs are drawn in this repository, as small components under
`packages/vue/src/components/icon/` — plain inline SVG on a 24×24 grid, `currentColor`
stroke, `aria-hidden`, not focusable, `size-4` by default and replaceable through `class`.
No icon package is a dependency, direct or peer.

The supported way to change an icon is the slot on the component that shows it. Every
component that renders an icon gives it a slot whose default content is the drawn glyph, so
a consumer passes their own and never needs to know ours exist.

The icon components are an implementation detail. They are not exported from the package
barrel, and a test imports the barrel and fails if any export name ends in `Icon`. That
assertion is the enforcement; this document is only the reason for it.

## Consequence

Consumers take on no icon set and can use any they like. The price is ours: every
component with an icon carries a slot, with a test that the slot overrides the default, and
the twelve glyphs are maintained by us. They look like what they name, but they are not
identical to any other set, so a consumer who mixes ours with theirs may see small
differences in weight or proportion. Because the icons are not exported, a consumer who
wants "the same chevron as the select" in their own markup cannot import it; they draw or
bring one.

## Internal directories are a pattern, and `menu/` is the second

`icon/` is not the only directory under `components/` that the barrel does not reach.
`menu/` (the dropdown panel, its action row and its radio row, with the portal, the
alignment, the offset and the look) is the second: `split-button` composes it and so will
the pagination page-size selector, as `../menu`, exactly as they import `../icon`. A
directory the barrel and the `exports` map do not reach is not a family, and
`scripts/family-facts.mjs` decides that structurally, so it has no catalogue entry, no
playground page and no movement in the count of families. Its components still carry
tests (`components:check` requires them) and any glyph they show is still a named slot.
Make a directory internal when two or more families would otherwise restate the same
markup and a consumer has no reason to mount it alone; the cost is the one above, that a
consumer cannot import it. No new ADR: this is the same decision applied again.

_Later (Wave 3, slice H): **both of the directories that were internal for this reason were
published**, and the sentence above about `icon/` being the only one holds only because of it.
`menu/` went out with its root, trigger and radio group, and `popover-panel/` — the shell every
picker hangs its panel on — went with it. Each is now a family with a catalogue entry and a page._

_The cost named above is the reason in both cases: the parts were being composed by families of
this package, so a consumer wanting the same thing had no way to reach them and would have
hand-rolled it. Four families compose `../menu` (`data-table`, `pagination`, `row-actions`,
`split-button`) and five compose `../popover-panel` (`colour-picker`, `data-table`,
`filter-check-menu`, `icon-picker`, `time-picker`). `grep -rn '\.\./menu\|\.\./popover-panel'
packages/vue/src/components` reaches both lists and prints **thirteen** lines for those nine
imports: four of them are docblock prose naming the path, two of those in the two directories'
own `index.ts`, where a comment about how a family composes them answers the grep describing
it. Count the import lines, not the hits — and two of those nine are a multi-line import's
closing `} from`, not an `import`. `icon/` stays the only internal directory._

**What the facts bar says about one.** The bar counts per family directory, so an internal
directory's roles belong to no family unless the generator says otherwise: when the menu moved
out of `split-button` the family reported `roles: 0` beside a visibly themed panel. The rule is
that an internal directory's facts are attributed to the families that import it, followed
through other internal directories (a family composing one internal directory composes the ones it imports),
by non-test files only, and shown as a separate `+ <directory>` entry under the family's own
figures, never merged into them: a merged count would add the same lines once per importer
wherever anything sums them, and a second entry says what a family owns and what it composes.
It is `composes` in `facts.generated.json`.

**Publishing a directory opens a hole in that rule, and this is its canonical statement.** A
family importing another **family** is not composition, so the moment an internal directory is
published its relation to the families that draw it vanishes from `composes` altogether: their
bars then omit its roles, its lines and its dependencies, and say nothing about where the panel
on their own page comes from. That is the `roles: 0` problem again, one step along — the figure
is no longer zero, it is merely short, which is harder to notice. Slice H published both
internal directories at once, so it is live on **eight** distinct families: the four that compose
`../menu` and the five that compose `../popover-panel`, which overlap on `data-table`
(re-derive from the two lists in the amendment above rather than carrying the eight). Closing it
means a relation model that follows an import into a published family as well as into an
internal directory, which is a slice of its own. `scripts/family-facts.mjs` and `FamilyPage.vue`
both carry the note; it belongs here, because this paragraph is the rule those two implement.

## If this turns out wrong

If hand-drawing proves a burden (the set grows well past twelve, or the glyphs need
variants such as filled or duotone), adopt an icon set behind the same slots: the default
slot content changes, the public API does not, and consumers who passed their own are
unaffected. If consumers need our glyphs, exporting them is additive, but it turns the six
glyph components in `icon/` into public API, so it should be a deliberate release rather than a
convenience, and the barrel test would be amended in the same change. The cost that cannot
be undone cheaply is a missing slot: a component shipped without one forces a breaking
change to add the override point.

## Amendment of 2026-12-26: the glyphs are exported from a door of their own

**Why.** A consumer drawing a navigation column needs an icon per row (`NavItem`'s `icon`, and
the rail draws nothing else), and found neither our glyphs nor a word on which set to match. Each
application then drew its own SVGs or picked a library, and the column mixed their weight and
proportion with ours: the cost the Consequence above names, met in exactly the place where a
row's icon sits beside ours (the tab bar's More entry, a group's chevron). The owner decided to
export the glyphs, which is the additive path "If this turns out wrong" foresaw.

**What is public now.** Every glyph of `icon/`, seventy-seven of them on the day this was written
(the twelve and the six above are the counts of their own days, and the set did grow well past
twelve without the hand-drawing becoming the burden that paragraph feared),
under the same names in both packages, from `@noix-dev/brix-vue/icons` and
`@noix-dev/brix-react/icons`. Their contract is the one above, now a promise: a 24 by 24 grid, a
2px `currentColor` stroke with round caps and joins and no fill (where a glyph deviates,
`BoldIcon`'s 2.4 stroke and the filled dots of `ListIcon` and `MailDotIcon`, its own docblock
says so, and the icon suites pin that list), `aria-hidden`, not focusable,
`size-4` by default, the caller's attributes (Vue) or props (React) bound last, and the class
merged so that a size class replaces `size-4`. The door is `src/icons.ts`, outside
`components/`, and re-exports `icon/index.ts` name for name; the directory itself stays internal,
so it is still no family: it has no family file, no playground page and no facts bar, and the
facts keep attributing its lines to the families that compose it. The glyphs are documented as a
reference group, "Icons", in `docs/api/reference/functions.json`, with a one-line docblock each.
`scripts/reference-api.mjs` takes the door's module as the group of everything it re-exports
(`owns`), and reads a Vue glyph's docblock as it reads a family component's. The props-type rule
(`propsTypes.test.ts`, a `<Name>Props` beside every component) does not reach them, because it
walks the components the family files record, and the glyphs are in none: their props are
`IconPassThrough` (Vue) and `SVGProps<SVGSVGElement>` (React), with no own prop to name.

**What still holds.** The barrel exports no glyph, and the barrel test keeps failing on any name
ending in `Icon` and on any glyph under another name; `entry.test.ts` in each package holds the
door: the same names and the same objects as `icon/index.ts`, the `exports` entry, and named
re-exports only. `pnpm parity:check` fails when the two packages' doors export different names. The slots stay the supported way to change an icon a component draws. No icon
package becomes a dependency. The door has no side effects (`sideEffects` names `.css` files
only), so a consumer's bundler keeps only the glyphs imported.

**What it costs.** The glyphs are public API to maintain, in two packages that must keep the same
names (`parity:check` holds them equal). Renaming one, removing one, or changing its drawing so that it no longer reads as what it
names is now a breaking change, where before it was an internal edit; so is changing the
contract (the grid, the stroke, the default size). A glyph a component stops drawing stays
exported until a major release removes it. Every glyph added for a component is published the
day it lands, because the door re-exports the whole directory: adding one is a public addition,
and its name and its one-line description are written for a consumer. The set stays the one the
components need: it is not a general icon library, and a request for a glyph no component draws
is answered by the sizing guidance (in `docs/usage.md`, the door's docblock and `NavItem`'s
`icon`), not by growing the set. If it ever has to become a library, the slots above still make
that change invisible to the components.

## Amendment of 2026-12-31: ten glyphs no component draws

**Why.** The amendment above answers a request for a glyph no component draws with the sizing
guidance, not with a new glyph. An application that shows files asked for a folder, a drive and a
shared drive (issue 296), and drew its drives with `InboxIcon` meanwhile, a picture that says
something else. The components here already speak of such places: the drop area takes folders, a
data table row and a crumb take a dragged item, and `FileTextIcon` is one half of a file list. The
owner approved ten drawings on 2026-12-31 (`docs/design/issues-283-304-small-additions.html`,
296-1 A to 296-4 A).

**What is added.** `FolderIcon`, `FolderOpenIcon`, `DriveIcon` and `SharedDriveIcon`, named for what
they stand for and not for what is drawn, and `FileImageIcon`, `FileVideoIcon`, `FileAudioIcon`,
`FileArchiveIcon`, `FileSpreadsheetIcon` and `FilePresentationIcon` on `FileTextIcon`'s page. They keep
the drawing contract with no deviation, in both packages, from the same door.

**What still holds.** This is one decision about one group and not a new rule: the set is still no
general icon library, and the next glyph no component draws needs the owner's decision again. What
it costs is what the amendment above says of every glyph, a public name and drawing to keep.
