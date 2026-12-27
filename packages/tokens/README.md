# @noix-dev/brix-tokens

The CSS half of Brix, a small design system for Vue 3 and Tailwind CSS 4
applications: a contract of 71 role tokens bound in light and dark, three
themes, the two density axes, the touch size, and the Tailwind wiring that turns the roles into
utilities such as `bg-primary` and `text-muted-foreground`.

No build step — the package ships CSS, which your application's Tailwind
compiles, and a few TypeScript modules your bundler reads from source.

## Install

```bash
pnpm add @noix-dev/brix-tokens tailwindcss
```

Tailwind CSS 4 is a peer dependency; this package imports it for you.

## Use

Three lines, and a theme is one of them. Put them in your Tailwind entry
stylesheet, **in place of your own `@import 'tailwindcss'`**:

```css
/* src/app.css */
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
```

Then pick the theme on the root element. Dark is a mode of every theme and is
switched with the `dark` class:

```html
<html data-brix-theme="kingfisher" class="dark"></html>
```

The package also sets the CSS `color-scheme` with the mode: `light` on the root
and `dark` on any element carrying the `dark` class, so scrollbars and the native
parts of form controls follow it, in a dark subtree under a light page too. It is
in `wiring.css`, so it comes with every entry; no theme carries it.

`graphite` (neutral greys, the one to copy when starting a palette), `noix`
(cyan on cool greys) and `kingfisher` (deep teal and orange) ship with the
package. No theme is imported for you: the contract says which roles exist, a
theme says what they look like.

Density is a user preference, never part of a theme: `data-brix-table-density` for tables
and `data-brix-page-density` for pages, both on the root element, where the value
`normal` sets no attribute at all. Tables take four steps, roomiest first (`comfortable`,
`normal`, `compact`, `dense`), pages three (`normal`, `compact`, `dense`).

The touch size is neither: `data-brix-control-size="touch"` is an application's setting for a
screen used by finger, on the root or on a subtree, and `normal` sets no attribute either. It
gives the controls the stylesheet reaches 18px type and, for buttons, fields, option rows, chips,
tabs, the calendar, the navigation and the table's kebab and sort head among others, a hit target
of at least 48 x 48 CSS pixels (ADR 0027 in the repository). Some parts it reaches stay under 48 by
the approved scale: a chip's remove button (32 x 32), the checkbox (28 x 28) and a bare switch
(56 x 32), whose 48px target is the label row beside them, a segmented choice's option (44 high in
a 50px track), a nested navigation row (44 high), a date field's two icon buttons, the combobox's
and the search select's clear buttons and the time picker's clock (48 x 46), a calendar view's
events (32 high), and a calendar day in the phone sheet (the sheet's seventh, 46.7 wide on a 375px
screen). The header of `src/control-size.css` and `tests/control-size-targets.test.ts` list them
with their figures. The range picker draws one month at the touch size: it reads the size on the
document root as its calendar opens (`readControlSize` in `@noix-dev/brix-core`), so set it on the
root, not on a subtree, for that. Every size is a minimum, so a larger control stays larger, except three exact ones: the
switch (56 x 32), its thumb (28px) and a radio circle (28px). Beside a page density the touch size
keeps its sizes: density then changes only the spacing between things.

A theme names a font family in `--font-sans` and nothing fetches it. For the
shortcut, `@import '@noix-dev/brix-tokens/fonts.css'` fetches the family the shipped
themes name. Make it the first import of the file: after the others the build warns that
`@import` rules must precede all other rules and drops it, so the fonts are silently gone.

## Inside a shadow root, or without Preflight

The stylesheet imports all of Tailwind, Preflight with it, and styles the page's
`body`. For a widget drawn where that does not fit, there are two recipes:

- **Inside a shadow root**, one file the root adopts: `./shadow.css`, then the
  stylesheet itself (`@noix-dev/brix-tokens`), a theme and the component
  stylesheet. Preflight stays in: inside a shadow root it resets the root's own
  elements, reaches the page only through its `html, :host` rule (the host
  element), and the components rely on it. `./shadow.css` is for a shadow root
  only: it declares the initial values of Tailwind's registered custom
  properties, which a shadow root ignores, in `@layer properties`, and states no
  layer order of its own.
- **In a document page someone else owns, without Preflight**, for utilities and
  tokens on that page: write the layer statement
  `@layer theme, base, components, utilities;` yourself, import
  `tailwindcss/theme` and `tailwindcss/utilities` in their layers, then
  `./wiring.css` (the role utilities, the variants, density, the control size,
  without Tailwind's entry and without the page rules, but with the mode's
  `color-scheme`; an unlayered rule of your own overrides it when it is more specific
  (`html.dark`) or as specific and later (`:root`, `.dark`), and so does any
  `!important` one, while a plain one in a cascade layer or on a bare `html` does
  not), a theme and the component stylesheet. The components are not promised to look right there, because they
  rely on Preflight, and the edge colour on every element is your own rule to
  write.

Inside the root, one wrapper element carries `data-brix-theme`, the `dark` class
and the density, `data-brix-control-size` and content-width attributes, and takes
`bg-background text-foreground font-sans`; your widget writes them. Pass the portal
target as an element inside the root, not a selector, or `null`. A font is loaded
by the host document: a constructed stylesheet drops `@import`, so `fonts.css` does
nothing inside the root. Checked in Chromium only, with the Vue package. The whole
entries, the wrapper and the overlays are in `docs/usage.md` and ADR 0032 in the
repository.

A host page may restyle such a widget through four custom properties on its element:
`--brix-radius`, `--brix-font`, `--brix-surface` and `--brix-text`. `./host.css`, in the root's
file, maps them to `--radius`, the two font roles, the three surface roles and their three
inks, on an element carrying `data-brix-host` inside the theme wrapper; that element takes
`bg-background text-foreground font-sans` and holds the portal target, and the wrapper keeps
the theme, the mode class, the densities and the control size. A fifth, `--brix-accent`, is
read by the widget and handed to `applyAccent` (below), which derives and measures it, and
throws on a colour it cannot read, so catch it. Nothing the host sets is measured by the theme
check; the host measures its own pairings. None of this has been looked at in any browser: the
host properties were checked on the built text and in jsdom only, unlike the recipe above.
ADR 0044 in the repository.

## An accent from one colour

`./accent` derives an accent at run time from one colour, with five functions:
`applyAccent`, `clearAccent`, `accentCss`, `accentRoles` and `accentGrounds`. It derives `--primary`, its
foreground and on-wash ink, `--ring`, the sidebar primary and its foreground,
`--accent-base`, `--accent-tint` and the four brand rungs, twelve roles in both
modes.

```ts
import { applyAccent, clearAccent } from '@noix-dev/brix-tokens/accent';

const reports = applyAccent(section, '#3d6b8e'); // { light, dark }, or undefined on a server
clearAccent(section); // when the element goes away
```

`applyAccent` writes one generated attribute on the element and one stylesheet
on its root (the document, or the shadow root it is in), never inline styles.
`accentCss(colour, { selector, grounds })` returns that stylesheet's text for one
selector of your own, and `accentRoles(colour, { mode, background, card, popover })`
the roles and a report for one mode, with nothing written. `accentGrounds(theme)`
gives the grounds of the three shipped themes; a theme of your own passes
`grounds`.

The colour is never changed. The on-wash ink and the ring move in lightness to
reach 4.5:1 and 3:1, on their own grounds and on every enforced contract entry
that draws them whose grounds the theme's grounds give; a colour that still
fails somewhere is applied as given, and the report lists every reading and
every contract entry it touches. One colour
serves both modes, so a colour dark enough for light fails in dark wherever the
colour itself is drawn (`--primary`, and `--accent-base` and an unbound
`--info`, which are the colour). The sheet is derived from the theme's grounds
when it is applied: call `applyAccent` again when the theme changes; a mode
switch needs nothing.
The info roles a theme binds, the sequential colour a theme binds, the chart and
progress colours, the code selection, the alternate ramp, `--brand-ink` and
`--sidebar-ring` keep the theme's hue. A
runtime accent wins over a named accent set on the same element. In a shadow
root, put the `dark` class inside the root. ADR 0033 and `docs/usage.md` in the
repository have the rest.

## Check a theme of your own

A theme you write binds the same 71 roles in both modes. Five more are optional,
in three groups: `--info`, `--info-foreground` and `--info-on-wash`, which fall
back to `--primary`, `--primary-foreground` and `--primary-on-wash`;
`--destructive-foreground`, the ink on a solid `--destructive` fill, which falls
back to `--background`; and `--sequential`, the colour of the charts' sequential
scale, which falls back to `--primary`. The shipped themes bind none of them. A
theme that binds one role of a group binds every role of that group, in both
modes, and may leave the other groups unbound. Bind `--sequential` when your
primary cannot keep the scale's steps apart; the check enforces the scale only
for a theme that binds it.
The package exports the contract and a check, so you can test that yours does:

```ts
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkTheme, formatThemeReport } from '@noix-dev/brix-tokens/theme-check';

it('binds the Brix contract, readably, in both modes', () => {
  const report = checkTheme(readFileSync('src/themes/harbor.css', 'utf8'), { theme: 'harbor' });
  expect(report.ok, formatThemeReport(report)).toBe(true);
});
```

Vitest needs no setting for this. If your own `tsc` type-checks the test, use
`"moduleResolution": "bundler"`; `node16`, `nodenext` and `node10` reject the
package's source.

`checkTheme` never throws on your stylesheet: a value it cannot read is in the
report, and so is a role whose `var()` is dangling, circular or written with a
fallback (declare the property instead); each fails `report.ok`. It does not walk accent sets, does not apply the contract's recorded
ranges (they describe the shipped palettes; the one exception is the distance between info and
success, enforced for a theme that binds the info roles) and measures only the pairings the
contract lists. There is no command, because Node does not run TypeScript from
`node_modules`.

Subpaths: `.` (the stylesheet), `./wiring.css`, `./shadow.css`, `./host.css`, `./themes/*.css`, `./themes/registry.json`,
`./contract.json`, `./theme-check`, `./fonts.css`, `./contrast`, `./canvasColor`,
`./perceptual` and `./accent`.

## Components

`@noix-dev/brix-vue` holds the Vue components built on these roles, and
`@noix-dev/brix-core` applies a theme, a colour mode and the densities to the
document. Using the components means one more import line, in the **same** CSS
file — see their READMEs.

## Repository

<https://github.com/NoiXdev/noix-brix> — MIT.
