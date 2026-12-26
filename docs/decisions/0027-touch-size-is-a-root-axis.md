# 0027 — The touch size is a third axis on the document root

## Context

Every control in the catalogue is sized for a pointer: a 32px button and field, 32px option rows,
a 20px checkbox, a 36 x 20 switch. A screen used standing and by finger needs one size above that,
with a hit target of at least 48 x 48 CSS pixels and 18px type (`Refs #52`). Two shapes were on the
table. **A** is a `size="touch"` prop on every interactive control, with a provided default, so
that each family grows a second branch of its own class strings. **B** is an attribute on the
document root (or a subtree), written by core like the two density axes and styled by one
stylesheet in the tokens package. The stage 3 inputs mockup recommended B; the owner decided B on
2026-12-09.

It is not a density level. ADR 0012 says density is a user's preference and only ever goes
smaller; a touch screen is a property of the device the application runs on, which the
application sets. It is not a theme property either, for the reason density is not one.

## Decision

A third appearance axis, `data-brix-control-size`, with two values: `normal` and `touch`.

- **`normal` writes no attribute at all**, as the density axes do (CLAUDE.md invariant 5), so an
  application that never sets the size gets the stylesheet for free: not one rule in it matches.
- **Every rule names the value**: `[data-brix-control-size='touch'] …`, never the bare presence
  selector `[data-brix-control-size]`. With one non-normal value the two would match the same
  documents today, and the value is spelled out so that a hand-written
  `data-brix-control-size="normal"` stays inert and a second value later needs rules of its own.
  `tokens/tests/control-size-css.test.ts` pins both.
- **Core writes it**: `applyControlSize(size, storageKey)` applies it to the document root,
  remembers it and notifies `subscribeAppearance`; `initControlSize(storageKey)` applies the
  remembered one; `asControlSize` narrows an untrusted value. The key is
  `<prefix>.controlSize`, read by `initAppearance` and by `appearanceBootScript`, beside the
  four existing keys (invariant 6).
- **One difference from the density axes, on purpose**: with **nothing** stored (or a value that
  is not a size), `initControlSize` and the boot script leave the attribute as they find it. A
  kiosk is likely to write `data-brix-control-size="touch"` into its own markup, and an
  `initAppearance` that deleted it on every load would undo the one setting the device needs.
  A stored `normal` still deletes it, and that is kept on purpose: a stored `normal` is a
  choice someone made on that device (`applyControlSize('normal')`, or the playgrounds'
  `?touch=off`), and honouring it is what "the user chose normal" means. The cost is that one such
  choice removes a kiosk's hand-written attribute on every later load of that browser profile,
  until the key is cleared; core's README says so beside the function.
- **The rules live in `packages/tokens/src/control-size.css`**, imported by the tokens entry as
  `density.css` is, and select parts by their `data-slot`, or by a structural step from a slot
  where a part has none (`> button`, `> div`, `> [role='group'] >`; the stylesheet's header has
  the list). The families' own class strings are not touched, in either package; a part that had
  no slot was given one, with the same value in both packages, and nothing else.
- **The rules are unlayered**, for the reason `density.css` gives: the parts carry Tailwind
  utilities (`h-8`, `text-sm`, `px-2.5`), the utilities layer outranks every layer a rule could
  sit in, and only an unlayered rule beats them, without `!important`. No `!important` is used.

## Consequence

Both packages get the size from one file, with no provider and no class branch in some
twenty-five families per package. Put on the document root, it reaches the panels a control
opens even though they are portalled to the body. Put on a subtree, it reaches what is drawn
inside that subtree and not a portalled panel opened from it.

The size is only as complete as the slots are. A part with no `data-slot`, and no slotted
ancestor a structural step can start from, is out of reach of the stylesheet; those parts are
listed in `docs/residuals.md` as needing a slot, and each one is a change to that family's own
markup in both packages. A reach suite in each package (`controlSize.test.ts`) renders the
reached parts and asserts which declarations land on each, and on the neighbours a selector
could also catch (the search select's clear button, a time picker's clock button, a split
button's two parts), so a slot renamed or a wrapper added fails there rather than silently
dropping the size. It does not prove that nothing else anywhere is reached.

Two cascade facts follow from being unlayered. A consumer's own utility on a reached part (say
`h-10` on a `Button`) does not win under the touch size, as it does not win under a density; the
consumer's own unlayered rule, an inline style and an important utility (`h-14!`) do. Every
target's size is a minimum (`min-height`, and `min-width` where it is square), never a fixed size,
so a larger control stays larger in any case: `Button size="xl"` keeps its 52px, a consumer's
`h-14` gives 56px, and nothing goes under 48.

And where a page also sets a density, **touch wins the size**. Under the touch size no control's
height, type or hit area is reduced by either density axis; density keeps only what it does to the
spacing between things: a form section's padding and gaps, the dense label column, a table cell's
padding where the row still reaches 48px. Heights follow from the minimums: a density `height`
under a touch `min-height` loses in layout whatever the cascade. Type needs rules of its own,
because inside a `[data-brix-page-shape]` form section density sets `font-size` on the same parts
with more attribute selectors; each of those parts has a twin in `control-size.css`, one
specificity step above density's matching rule, with no media block, so it holds below 768px as
well. `tokens/tests/control-size-css.test.ts` measures each twin against density.css's own
selectors at compact and dense. The device's need outranks the user's density there: a 26px field
at a kiosk is not a denser form, it is a control nobody can hit. That is a ruling the owner can
reverse; reversing it means restating, at density's specificity, every property the touch file
sets on those parts.

## If this turns out wrong

Moving to A later costs a class branch in every reached family of both packages, and keeps the
public surface: the attribute and core's three functions can stay as the source of the provided
default. Staying with B costs what `parity:check` cannot see. It holds class strings and slot
names, not a stylesheet's reach, so a family that restructures a part can lose the touch size
with a green parity run; only the reach suites and a browser would notice. And as ADR 0012 warned,
each axis multiplies the states a component can be in: this is the third.

## Amendment (2026-12-12): what stage 4 reached, the density condition, and one read in script

**What the size reaches now.** The five targets the first build left out for want of a slot are
reached (the calendar's day, the time picker's rows and clock button, the until picker's toggle and
the row kebab), with the calendar's month buttons, selects and footer buttons and the until
picker's label beside them. So are the parts stage 4's
approved page draws: the navigation and the user menu's triggers, the calendar view's events, the
data table's sort head, the search select's clear button, the line chart's legend buttons, the
filter bar's Reset and the colour picker's mix well, beside the list fields, the search field, the
folded filter bar's button, the PIN field's second row and the range picker's presets through slots
they already had. Each part was given a `data-slot` (or, for the navigation's rail and the user
menu's two triggers, a `data-rail` or `data-trigger` attribute beside the slot) and nothing else
in its markup, as the decision says, with one exception: the calendar view's week sized its
all-day lanes with inline pixels, which an unlayered rule cannot outrank without `!important`, so
the component now writes those lengths through a custom property, `--brix-calendar-lane`, whose
unset value is the old 20px. `tokens/tests/control-size-targets.test.ts`'s `UNREACHED` is empty;
the parts that keep their normal size, and every target under 48 with its figure, are in
`docs/residuals.md` and in that test's `UNDER`.

**The density condition.** The owner approved stage 4's page on the condition that every touch
size holds beside the table density and the page density, at compact and at dense. That is the
"touch wins the size" rule above, applied to every new rule rather than assumed: where
`density.css` sets the same property on the same part, the touch file carries a twin one
specificity step above it (the kebab's type in a table cell, the actions cell's block padding, the
search select's clear button's height in a page-shaped form, the PIN field's second row's digit),
`tokens/tests/control-size-css.test.ts` pins each twin against density's own selectors, and each
package's reach suite renders the parts with the touch size and both density axes on one root.
Like the rest of the reach, this proves selector matches and specificity, not a browser's layout.

**One read in script.** The decision put the whole size in one stylesheet, with no provider. The
range picker is the one exception: at the touch size its popover draws one month instead of two,
because two months of 48px days beside the presets are wider than a tablet's screen, and a month
count is the calendar's paging, which no stylesheet rule can set. It reads the root's attribute
through a new core function, `readControlSize()`, each time its calendar opens and never while it
renders, so a server render and its hydration agree. A size set on a subtree reads as `normal`
there, and a calendar already open when the size changes keeps two months until it is opened
again. A second family that needs the size in script should read it the same way, at the moment
the layout is decided, and say so in its docblock.

## Amendment (2026-12-26): a density that sets a minimum

The workflow builder's outline row is the first part whose table density is a `min-height` rather
than a `height` (`density.css`), because the row's own `min-h-12` is a minimum and a `height` under
it never shrinks the row. Density's rule and the touch size's rule therefore set the same property
at the same weight, and the touch size wins only because `control-size.css` is imported after
`density.css`. The ruling holds (touch wins the size), but by source order rather than by a
`min-height` against a `height`, so the two files' order is now part of it for this row.
`tokens/tests/control-size-css.test.ts` resolves the row from both files and the row's own utility,
and its shrink guard names this row as the one density rule that sets a `min-height`.
