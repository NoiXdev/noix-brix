# Using Brix

The consumer reference: what to import, how the stylesheet works, and how themes,
accent sets and density are set. For installation and a three-line start, see the
[README](../README.md).

## Import components

```ts
import { Button, Dialog, Tabs } from '@noix-dev/brix-vue';
```

Three components are **not** in that barrel, because they draw a calendar and the
calendar needs a third-party library. Import each from its own path:

```ts
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { DateRangePicker } from '@noix-dev/brix-vue/date-range-picker';
import { DateTimePicker } from '@noix-dev/brix-vue/date-time-picker';
```

`@internationalized/date` is an optional peer dependency of `@noix-dev/brix-vue`. If you
render one of the three date fields, install it yourself
(`pnpm add @internationalized/date`): the three subpaths rely on you declaring it.
No other module of `@noix-dev/brix-vue` imports it. It is nonetheless present in your
dependency tree when you declare nothing, transitively through `reka-ui`, which the
rest of the components use, so do not read "optional" as "absent".

Two more are behind their own paths, because they crop an image and the cropper needs a
third-party library: the crop dialog, and the image field built on it.

```ts
import { ImageCropDialog } from '@noix-dev/brix-vue/image-crop-dialog';
import { ImageUpload } from '@noix-dev/brix-vue/image-upload';
```

`cropperjs` (`^2.3.1`) is an optional peer dependency of `@noix-dev/brix-vue`. If you render
either, install it yourself (`pnpm add cropperjs`). Nothing else in `@noix-dev/brix-vue` imports
it, and unless you ask for it nothing in your dependency tree does either, so an
application that never imports those two paths installs and builds without it.
`FileUpload`, the plain file dropzone, needs no library and is in the root barrel.

Three defaults of the date fields are not configurable, and none of them follows your
catalogue:

- **Month and weekday names** follow `<html lang>`. When it is empty the calendar falls
  back to German (`de`), so set the attribute if your application is not German.
- **The typed format is day first**, `DD.MM.YYYY` (and `DD.MM.YYYY HH:MM` for the date
  and time field), whatever the language. The time list beside the calendar is 24-hour,
  in quarter hours.
- **The range field parses fixed words.** It shows its text from the `dateRangeFrom` and
  `dateRangeTo` labels, but reads typing back only with `from` / `ab` and `until` / `bis`.
  If your catalogue words those two labels differently, the field shows text it then
  rejects; keep them to those words.

## Use the components from React

`@noix-dev/brix-react` is **incomplete**. Today it holds four component families, `Badge`
(with `badgeVariants`, `toneClasses` and the types `BadgeVariants` and `Tone`), `Keycap`, `Card`
and `Button` (with `buttonVariants` and the type `ButtonVariants`), plus the label provider and
its hooks. The rest follow as they land.

```tsx
import { Badge, UiLabelsProvider, useToasts, useUiLabels } from '@noix-dev/brix-react';
```

Install it with the tokens and the core, and put the three stylesheet lines in **one CSS
file**, the same as for Vue with the third line swapped:

```css
/* src/app.css — one file, imported once from your entry point */
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-react/styles.css';
```

The reason is the same as in the next section: the third line only reaches the Tailwind root
it is imported into. The package ships `.tsx` source, and a Vite application with
`@vitejs/plugin-react` and `@tailwindcss/vite` compiles it with no further configuration.
Requires React 19.

- `UiLabelsProvider` takes `labels`, a partial `UiLabels`, and overrides the English defaults
  for everything below it. A nested provider drops what an outer one set.
- `useUiLabels` returns the labels in force.
- `useToasts` returns the live toasts from the core store. Raise one with `toast` from
  `@noix-dev/brix-core`.
- `cn` joins class lists and lets the last utility of a kind win.

## Use the stylesheet

Tailwind CSS 4 is a peer dependency: install it in your application as usual.
The tokens then import it for you, so your stylesheet needs nothing further
than these three lines — **all three in the same CSS file**:

```css
/* src/app.css — one file, imported once from your entry point */
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-vue/styles.css';
```

The third line is only needed if you use the components, and it is what makes
their classes compile: Tailwind scans the application it runs in and stops
there, so a class that only a Brix component uses would never reach your
stylesheet. Leave the line out and the components come up part-styled, with no
error anywhere to say why. The React package has the same line, as shown above.

**One file, not three imports.** `@noix-dev/brix-vue/styles.css` carries no
`@import 'tailwindcss'` of its own — it only tells Tailwind where the components
are, and it can only tell the Tailwind root it is imported into. Import the three
files separately from your JavaScript entry point and each becomes its own root:
the tokens and the theme still load, the page still has colours, and every
component class is silently dropped. It looks like the components shipped
unstyled, and nothing in the build output mentions it.

If your application already has a Tailwind entry stylesheet, put the three lines
at the top of that file **in place of your own `@import 'tailwindcss'`** — the
tokens package imports Tailwind for you. Keeping both is not an error, but it is
pure waste: Tailwind does not deduplicate the two, so the preflight and the layer
declaration are emitted twice. Measured, same stylesheet either way: 57,808 bytes
with the three lines alone against 61,978 with your own `@import 'tailwindcss'`
kept beside them — 4,170 bytes more for 399 selectors in both, not one of them new.

No theme is imported for you: the token contract says which roles exist, a theme
says what they look like, and picking one is a decision an application makes.
Three themes ship with the package: `graphite`, neutral greys with one blue-grey
accent and the one to copy when starting a palette of your own; `noix`, cyan on
cool greys; and `kingfisher`, deep teal and orange.

Choose the imported theme by setting `data-brix-theme` on the root element. Dark mode
is a mode of every theme and is switched with the `dark` class:

```html
<html data-brix-theme="kingfisher" class="dark"></html>
```

A theme may offer **accent sets** — a section of the application rebinds the
primary hue by carrying `data-brix-accent` on a wrapper, and everything drawn in that
hue follows:

```html
<main data-brix-accent="indigo">…</main>
```

Density is a user preference and never part of a theme. Table density uses
`data-brix-table-density` and page density uses `data-brix-page-density`; both are set on the
root element, and the value `normal` sets no attribute at all.

A theme names a font family in `--font-sans`; delivering it stays the
application's choice. For the shortcut, `@import '@noix-dev/brix-tokens/fonts.css'`
fetches the family the shipped themes name — the main stylesheet never reaches
the network on its own.

## Define a theme in your application

A theme is one CSS file that binds the token contract for one palette, in both
modes, under a `data-brix-theme` selector. Write it, import it in the same CSS file as
the three lines above, and set `data-brix-theme="harbor"` on the root element:

```css
[data-brix-theme='harbor'] {
  --background: #ffffff;
  --foreground: #1a1f24;
  --brand: #1f6f8b;
  --primary: var(--brand);
  /* ...every role in the contract... */
}

/* Two selectors: the mode class normally sits on the same element as the theme,
   but a preview can put the theme on a subtree under a dark page. */
.dark [data-brix-theme='harbor'],
[data-brix-theme='harbor'].dark {
  --background: #12161a;
  --foreground: #e8edf1;
  --brand: #4fb0cf;
  /* ...and the same roles again for dark mode... */
}
```

The contract covers surfaces and ink, the brand ramp, state colours, section
accents, shape and type, chart colours and the sidebar. Every role must be
defined in both modes — a role bound only in the light block leaves dark mode
serving light values, because the light selector matches that element too and a
declaration on the element beats anything inherited. Role names are identical
across themes, which is what makes themes interchangeable.

### What you cannot do yet from an install

**The contract is readable but not reachable, and the checks do not ship.** What
that costs, plainly: a theme you write in your own application gets no
completeness check and no contrast check, which is the half the contract exists
for.

- The role list lives in `src/contract.json` and the theme index in
  `src/themes/registry.json`. Both files are inside the installed package on
  disk, so you can read them — but neither is an `exports` subpath, so
  `import '@noix-dev/brix-tokens/src/contract.json'` fails with
  `ERR_PACKAGE_PATH_NOT_EXPORTED`. Resolving `@noix-dev/brix-tokens/package.json`
  and joining the path works today and is not a supported interface.
- `pnpm theme:check` is this repository's own script. The suite behind it is not
  in the published package, so there is nothing to run against your theme.
- So the failure mode is the one the contract was written to prevent: a role you
  forget is a light value on a dark ground, or a token that resolves to nothing,
  with a green build and no message. Until the subpaths and a runnable check
  ship, copy `graphite` — the reference palette, written to be copied — and
  change values rather than writing a theme from a blank file, and view every
  screen in both modes before you believe it.

**Named next step:** export `./contract.json` and `./themes/registry.json` as
subpaths, and ship a check a consumer can run. A system only its author can
verify a theme against is the thing this package is meant not to be.
