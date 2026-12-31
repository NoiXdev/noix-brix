# @noix-dev/brix-vue

The Vue components of Brix, a small design system for Vue 3 and Tailwind CSS 4
applications: button, card, badge, input and an appearance picker, each written
against the token roles rather than against colours, so a theme, a colour mode
and a section accent can all change the same utility at runtime.

Shipped as single-file components, not as a build: your bundler compiles them
and your Tailwind compiles their classes.

## Install

```bash
pnpm add @noix-dev/brix-vue @noix-dev/brix-core @noix-dev/brix-tokens
```

All three: the components are drawn with the roles `@noix-dev/brix-tokens` binds and
use `@noix-dev/brix-core` for appearance, the label contract and the toast store.

Your TypeScript checks the shipped source; it may be 5.8 or later, or 6. TypeScript 7 is not
admitted, because `vue-tsc` cannot run on it.

`createUiLabels`, `provideUiLabels`, `useUiLabels` and `useToasts` are exported from
`@noix-dev/brix-vue`. They used to live in `@noix-dev/brix-core`; import them
from here.

## Use

**The stylesheet first, and all three lines in ONE CSS file.** This is the step
that fails silently when it is done differently:

```css
/* src/app.css — one file, imported once from your entry point */
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-vue/styles.css';
```

The third line is what makes the components' classes compile. Tailwind scans the
application it runs in and stops there, so a class only a Brix component uses
would never reach your stylesheet. `@noix-dev/brix-vue/styles.css` carries no
`@import 'tailwindcss'` of its own — it only tells Tailwind where the components
are, and it can only tell the Tailwind root it is imported into. Import these
files separately from your JavaScript entry point and each becomes its own root:
the colours still load, the page still looks themed, and every component class
is dropped, with nothing in the build output to say so.

Then the components:

```vue
<script setup lang="ts">
import { Button, Badge, Card, CardHeader, CardTitle, CardContent } from '@noix-dev/brix-vue';
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Workshop</CardTitle>
    </CardHeader>
    <CardContent class="flex items-center gap-2">
      <Badge tone="info">open</Badge>
      <Button variant="brand" size="xl">Sign in</Button>
    </CardContent>
  </Card>
</template>
```

`AppearancePicker` is the ready-made control for theme, mode and density; give
it the themes your application imports and the storage prefix you passed to
`initAppearance`:

```vue
<AppearancePicker :themes="['kingfisher', 'graphite', 'noix']" storage-prefix="myapp" />
```

Its panel is positioned inside the component rather than teleported, so an
ancestor with `overflow: hidden` clips it — `Card` is one. Pass
`overflow-visible` on the ancestor, or use `layout="rows"`, which has no panel.

## Wording

Every word a component draws of its own comes from one label contract, English by default.
Install your wording once, for the whole application:

```ts
import { createUiLabels } from '@noix-dev/brix-vue';
import de from '@noix-dev/brix-core/catalogues/de.json';

app.use(createUiLabels(de));
```

Only the keys you give are replaced. `labels` may be a ref or a getter, so switching the locale
updates every component without a remount. `provideUiLabels(labels)` in a component's setup sets
the wording for that subtree instead, and wins there: it merges its own keys over the defaults,
not over the application's, so restate every key the subtree needs.

A bundle carries the English defaults only of the families it draws. The whole catalogue above
brings every family's wording; to ship only yours, import the slice named after each family you
use, one file per family beside the whole catalogue, and spread them together:

```ts
import { createUiLabels } from '@noix-dev/brix-vue';
import dataTable from '@noix-dev/brix-core/catalogues/de/data-table.json';
import toast from '@noix-dev/brix-core/catalogues/de/toast.json';

app.use(createUiLabels({ ...dataTable, ...toast }));
```

A word several families share is in each of their slices. Load the slice of every family on the
page, including one another family draws for you (the families each family draws are listed in
the repository's `docs/usage.md`, under "The families a family draws"): a component reads its own
family's words, and a family without its slice draws the English default.

`useUiLabels()` returns every label in force. Called in your own code, it brings the whole table
of English defaults into your bundle; the components never call it.

## Links through your router

Every family that draws a `to` link draws it through one link door. With none, it draws your
registered `RouterLink`, or a plain anchor where there is none. Give a door to hand links to a link
component of your own:

```ts
import { createLinkDoor } from '@noix-dev/brix-vue';

app.use(createLinkDoor({ component: Link, prop: 'href' }));
```

`component` is your router's link and `prop` the prop it takes the address in (`to`, the default,
or `href`). It must pass the class, the attributes and the listeners it is given on to its anchor.
A router with no link component gives `navigate(to, event)` instead, and `href(to)` for a route
object. `provideLinkDoor(door)` sets one for a subtree. `to` may be a route object. An outside
address, `mailto:`, `tel:`, a `target` other than `_self` and a download are always a plain
anchor.

Which link is the current page stays brix's: the anchor keeps the `aria-current` the part gave
it, also under a router whose link marks the active route itself (`docs/usage.md`, "The current
page under a link door").

## Where overlays are drawn

Every overlay (the dialog, the menus, the select list, the popover panel and the pickers on it,
the tooltip, the toast stack, the date field's calendar, the navigation flyout, the blocking
screen) is drawn at the end of the page's body. Name a portal target to draw them elsewhere:

```ts
import { createPortalTarget } from '@noix-dev/brix-vue';

app.use(createPortalTarget('#app-frame'));
```

A target is a selector, an element, or `null`, which draws each overlay where it is declared.
`providePortalTarget(target)` sets one for a subtree, and takes a ref or a getter too. The shells
you place (`Dialog`, `DialogSurface`, `PopoverPanel`, `MenuContent`, `MenuSubContent`,
`SelectContent`, `Tooltip`, `ToastHost`) take a `portal-target` prop that wins over it. Under
server rendering give a selector. A template ref is `null` before mount, and `null` means in
place, so pass `() => frame.value ?? undefined`. Inside a target the overlays stack by their
layers; in place, an ancestor with `overflow: hidden` clips them.

`usePortalTarget()` gives a getter for the target the nearest `providePortalTarget` names, else the
application's, for a layer of your own that has to go where brix's overlays go: a selector, an
element, `null` for in place, or `undefined` where none is named.

A target inside a container turned by a quarter turn (a screen mounted in portrait, turned with
`transform: rotate(90deg)`) says so, and the panels anchored in it (the popover panel and the
pickers on it, the select list, the menus, the context menu, the tooltip) open beside their
anchors as the container sees them:

```ts
app.use(createPortalTarget('#kiosk-frame', { rotation: 90 }));
```

`rotation` is `0`, `90`, `180` or `270`, clockwise, and takes a ref or a getter. It is read with a
selector or an element only. The select list then opens under its trigger, whatever `position`
says. A `providePortalTarget` further down without `rotation` says no turn for its own target. Only the
turn is mapped: a skew or an uneven scale is not.

## Server rendering

Every family in the root barrel renders under a server and hydrates without a warning, and so do
the `calendar-view`, `date-picker`, `date-range-picker`, `date-time-picker`, `gantt-chart`, `location-map`,
`month-navigator`, `point-map`, `qr-code`, `recurrence-field`, `rich-editor`, `rule-builder` and `workflow-builder` paths. `chart`, `chat-composer`, `code-editor`, `comment-composer`, `image-crop-dialog` and `image-upload` are
client-only: render them, and import the last two, on the client only. The `icons` path renders
under a server too: its glyphs are plain inline SVG.

Give the language, so the server writes dates, numbers and money in it:

```ts
import { createUiLanguage } from '@noix-dev/brix-vue';

app.use(createUiLanguage('en-GB'));
```

Without it a family reads `<html lang>` once it has mounted, so the first paint is in its default.
Raise toasts on the client: where there is no document `toast()` does nothing. An open dialog or
popover appears after hydration. Call `start()` of a session monitor or an update check on the
client. The repository's `docs/usage.md` has the details and what was not checked, and a Nuxt
application, file by file, that the package's release builds and serves from the packed packages.

## Families behind their own path

A family that carries a third-party library is not in the root barrel, and its library is an
optional peer dependency you install only if you import that path. The rich editor is one:

```bash
pnpm add @tiptap/vue-3 @tiptap/starter-kit @tiptap/extension-link
```

```vue
<script setup lang="ts">
import { RichEditor } from '@noix-dev/brix-vue/rich-editor';
</script>
```

Its four presets are opt-in, and three of them need packages of their own, which are optional
peers too. Install only those of the presets you give: `mentions` needs
`@tiptap/extension-mention`, `@tiptap/suggestion` and `@tiptap/pm`, with `@floating-ui/dom`, which
`@tiptap/suggestion` declares as a peer of its own; `tables` needs `@tiptap/extension-table`;
`upload` needs `@tiptap/extension-image` and `@tiptap/pm`. `mergeFields` needs nothing more for its
chips and its Field menu; its typed trigger (`{{`, on unless `trigger: false`) needs
`@tiptap/suggestion` and `@tiptap/pm`, with `@floating-ui/dom`, as `mentions` does. An editor given none of them loads none, and its
bundle carries none of the presets' code beyond a small bridge (the mention bridge, the presets'
types and helpers); the rest is a chunk reached by `import()` only. That holds under Vite (and
Rollup), which stands an absent optional peer in. A bundler that resolves every `import()`
specifier while it builds fails without them, even for an editor given no preset (esbuild's
bundling was tried: "Could not resolve"): there, install the five or mark them external.

A preset whose packages are missing leaves the editor without the presets, reports it with
`console.error` and emits `preset-error`, once. The editor is then editable only when its value loses nothing
without the presets; a value that holds a mention, a table or a picture is shown read-only and
never reported back, so the next keystroke cannot save those away.

The two composers are built on the rich editor, so each is behind a path of its own and needs the
editor's packages and nothing more. The conversation list, the stream and a single message draw
no editor and come from the root barrel.

```vue
<script setup lang="ts">
import { ChatComposer } from '@noix-dev/brix-vue/chat-composer';
import { CommentComposer } from '@noix-dev/brix-vue/comment-composer';
</script>
```

The QR code is another. It draws its code with a small generator, which is an optional peer too:

```bash
pnpm add uqr
```

```vue
<script setup lang="ts">
import { QrCode } from '@noix-dev/brix-vue/qr-code';
</script>
```

The generator is loaded only when a code is first drawn, so a server render draws the loading
state. The code is drawn dark on a white plate in every theme and both modes, because a scanner
reads dark on light.

Beside a code, a setup flow usually offers the value to type in. That is a `CopyField` whose
`display` is the value in groups, from `groupText` in `@noix-dev/brix-core`: the groups are drawn,
and the copy button, and copying the whole drawn value, write the plain `value`.

```vue
<CopyField :value="key" :display="groupText(key, 4)" label="Copy the key" />
```

The location map is another. It draws its tiles with a map library, an optional peer too:

```bash
pnpm add leaflet
```

```vue
<script setup lang="ts">
import { LocationMap } from '@noix-dev/brix-vue/location-map';

const tiles = 'https://tiles.example/{z}/{x}/{y}.png';
</script>

<LocationField v-model="point">
    <template #map="{ value, update, ...state }">
        <LocationMap
            :model-value="value"
            :tile-url="tiles"
            attribution="Tiles © Example Maps"
            v-bind="state"
            @update:model-value="update"
        />
    </template>
</LocationField>
```

The library is loaded once the map is mounted, so a server render draws the loading state. Its
own stylesheet is imported by the door, so there is nothing to add to your CSS. The tiles are always
yours: `tile-url` and `attribution` are required, `tile-url-dark` is drawn in dark mode, and brix
asks no server for anything of its own.

The point map, a map of many places with a marker and a popup each, is behind its own path on the
same library and peer, and takes the same tiles:

```vue
<script setup lang="ts">
import { PointMap } from '@noix-dev/brix-vue/point-map';
</script>

<PointMap
  label="Vans on the road"
  :tile-url="tiles"
  attribution="Tiles © Example Maps"
  :points="vans"
  @select="(id) => (open = id)"
>
    <template #popup="{ point }">Open the jobs of {{ point.label }}</template>
</PointMap>
```

## Icons

The glyphs the components draw are behind `@noix-dev/brix-vue/icons`, for your own markup, with ten
more for folders, drives and file types (`FolderIcon`, `DriveIcon`, `FileImageIcon` and the rest);
the root barrel does not export them. Each is a named export with no side effects, so your bundler
keeps only the glyphs you import.

```vue
<script setup lang="ts">
import { NavItem } from '@noix-dev/brix-vue';
import { CalendarDaysIcon } from '@noix-dev/brix-vue/icons';
</script>

<template>
  <NavItem to="/bookings">
    <template #icon><CalendarDaysIcon /></template>
    Bookings
  </NavItem>
</template>
```

Each glyph is an inline SVG on a 24 by 24 grid with a 2px `currentColor` stroke, round caps and
joins and no fill, except where its own docblock names a deviation (`BoldIcon`'s 2.4 stroke, the
filled dots of `ListIcon` and `MailDotIcon`); it is `aria-hidden` and `size-4` unless a class says
otherwise, and your attributes win. A navigation row draws the svg at 15px in an open column and
16px in the rail, and the phone tab bar at 20px, whatever class it carries, so an icon of your own
matches when it keeps the same grid, stroke, caps and joins. The component reference lists every
glyph under "Icons".

## Strict template checks

The package ships its `.vue` files, so your `vue-tsc` checks them with your options. They pass
`strictTemplates: true`, `strictVModel` included: a text field, a segmented choice and a slider
emit the type of the value bound to their `v-model`, and a textarea emits text.

```json
{
  "vueCompilerOptions": { "strictTemplates": true }
}
```

Importing the package (the barrel or any of its own paths) adds attribute types to your program:
any `data-*` attribute on an element, and any `data-*` or `aria-*` attribute on a component, with
any value. That loosens your own templates for those names too. Every component types the attributes it
hands on to its element, such as a `Button`'s `type` and `@click`, or an `id`, a `title` and a
listener; the three that draw no element of their own (`Select`, `MenuRoot`, `MenuSub`) drop them,
and a strict check reports one written on them. `SessionDialogs` hands them to its ended dialog. Those attributes are
checked on every component, strict or not, as Vue checks them on the element, with `null` beside
them (`id` and `title` also take a number, a listener `null`): a value of another kind, such as
`:hidden="'yes'"`, is now an error where most components took any value before. No Node types are
needed.

## Repository

<https://github.com/NoiXdev/noix-brix> — MIT.
