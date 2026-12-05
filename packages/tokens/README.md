# @noix-dev/brix-tokens

The CSS half of Brix, a small design system for Vue 3 and Tailwind CSS 4
applications: a contract of 71 role tokens bound in light and dark, three
themes, the two density axes, and the Tailwind wiring that turns the roles into
utilities such as `bg-primary` and `text-muted-foreground`.

No JavaScript and no build step — the package ships CSS, and your application's
Tailwind compiles it.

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

A theme names a font family in `--font-sans` and nothing fetches it. For the
shortcut, `@import '@noix-dev/brix-tokens/fonts.css'` fetches the family the shipped
themes name.

## Components

`@noix-dev/brix-vue` holds the Vue components built on these roles, and
`@noix-dev/brix-core` applies a theme, a colour mode and the densities to the
document. Using the components means one more import line, in the **same** CSS
file — see their READMEs.

## Repository

<https://github.com/NoiXdev/noix-brix> — MIT.
