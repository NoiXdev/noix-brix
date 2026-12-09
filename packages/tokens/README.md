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

`graphite` (neutral greys, the one to copy when starting a palette), `noix`
(cyan on cool greys) and `kingfisher` (deep teal and orange) ship with the
package. No theme is imported for you: the contract says which roles exist, a
theme says what they look like.

Density is a user preference, never part of a theme: `data-brix-table-density` for tables
and `data-brix-page-density` for pages, both on the root element, where the value
`normal` sets no attribute at all.

The touch size is neither: `data-brix-control-size="touch"` is an application's setting for a
screen used by finger, on the root or on a subtree, and `normal` sets no attribute either. It
gives every control the stylesheet reaches a hit target of at least 48 x 48 CSS pixels and 18px
type (ADR 0027 in the repository). Each size is a minimum, so a larger control stays larger, and
beside a page density the touch size keeps its sizes: density then changes only the spacing
between things.

A theme names a font family in `--font-sans` and nothing fetches it. For the
shortcut, `@import '@noix-dev/brix-tokens/fonts.css'` fetches the family the shipped
themes name.

## Check a theme of your own

A theme you write binds the same 71 roles in both modes. The package exports the
contract and a check, so you can test that yours does:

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
ranges (they describe the shipped palettes) and measures only the pairings the
contract lists. There is no command, because Node does not run TypeScript from
`node_modules`.

Subpaths: `.` (the stylesheet), `./themes/*.css`, `./themes/registry.json`,
`./contract.json`, `./theme-check`, `./fonts.css`, `./contrast`, `./canvasColor`
and `./perceptual`.

## Components

`@noix-dev/brix-vue` holds the Vue components built on these roles, and
`@noix-dev/brix-core` applies a theme, a colour mode and the densities to the
document. Using the components means one more import line, in the **same** CSS
file — see their READMEs.

## Repository

<https://github.com/NoiXdev/noix-brix> — MIT.
