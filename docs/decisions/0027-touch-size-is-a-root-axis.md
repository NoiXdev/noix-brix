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
