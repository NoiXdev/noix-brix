# Using Brix

The consumer reference: what to import, how the stylesheet works, and how themes,
accent sets and density are set. For installation and a three-line start, see the
[README](../README.md).

## Import components

```ts
import { Button, Dialog, Tabs } from '@noix-dev/brix-vue';
```

Eight components are **not** in that barrel, because they draw a calendar or reach the
date fields' one, and that calendar needs a third-party library. Import each from its own
path:

```ts
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { DateRangePicker } from '@noix-dev/brix-vue/date-range-picker';
import { DateTimePicker } from '@noix-dev/brix-vue/date-time-picker';
// The calendar view reads its week start from the date fields' calendar, so it is a door too.
import { CalendarView } from '@noix-dev/brix-vue/calendar-view';
// So does the month navigator, for the same reason.
import { MonthNavigator } from '@noix-dev/brix-vue/month-navigator';
// The recurrence field's last date is a date field, so it is a door as well.
import { RecurrenceField } from '@noix-dev/brix-vue/recurrence-field';
// A date rule's value is a date field, so the rule builder is a door as well.
import { RuleBuilder } from '@noix-dev/brix-vue/rule-builder';
// The workflow builder's conditions are the rule builder, so it is a door as well.
import { WorkflowBuilder } from '@noix-dev/brix-vue/workflow-builder';
```

`@internationalized/date` is an optional peer dependency of `@noix-dev/brix-vue`. If you
render one of the three date fields, the calendar view, the month navigator, the recurrence
field, the rule builder or the workflow builder, install it yourself
(`pnpm add @internationalized/date`): those subpaths rely on you declaring it.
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

The QR code is behind a path of its own too, because it draws its code with a third-party
generator:

```ts
import { QrCode } from '@noix-dev/brix-vue/qr-code';
```

`uqr` (`^0.1.3`) is an optional peer dependency of `@noix-dev/brix-vue`. If you render a code,
install it yourself (`pnpm add uqr`). The part loads it with `import()` once it has mounted, so a
server render draws the loading state, and an application that never imports the path installs
and builds without it. The code is dark on a white plate in every theme and both modes, because a
scanner reads dark on light ([ADR 0036](decisions/0036-qr-code-fixed-colours-and-door.md)).

A setup flow usually pairs the code with a way to type the value in instead. That is a
composition, not a component: the code, a caption, and a `Disclosure` holding a `CopyField` whose
`display` is the value in groups. `display` is drawn, and the plain `value` is what the copy
button writes and what copying the whole drawn value writes; `groupText` from
`@noix-dev/brix-core` makes the groups:

```vue
<script setup lang="ts">
import { groupText } from '@noix-dev/brix-core';
import { CopyField, Disclosure } from '@noix-dev/brix-vue';
import { QrCode } from '@noix-dev/brix-vue/qr-code';

const key = 'DEMO2345BIKE7ABC';
const link = `otpauth://totp/Workshop:mara?secret=${key}&issuer=Workshop`;
</script>

<template>
  <QrCode :value="link" label="Code for the sign-in app" />
  <p>Scan this code with the sign-in app on your phone.</p>
  <Disclosure summary="Can't scan?">
    <p>Enter this key in the app instead.</p>
    <CopyField :value="key" :display="groupText(key, 4)" label="Copy the key" />
  </Disclosure>
</template>
```

The location map is behind a path of its own, because it draws its tiles with a third-party map
library:

```ts
import { LocationMap } from '@noix-dev/brix-vue/location-map';
```

`leaflet` (`^1.9.4`) is an optional peer dependency of `@noix-dev/brix-vue`. If you render a map,
install it yourself (`pnpm add leaflet`). The part loads it with `import()` once it has mounted, so
a server render draws the loading state, and an application that never imports the path installs
and builds without it. The library's stylesheet comes in with the door: the map's module imports
it, so there is nothing to add to your CSS, and an application that never imports the path carries
none of it. Importing the path therefore needs `leaflet` installed to build. Inside a shadow root
that import does not reach the map, because it goes to the document: add
`@import 'leaflet/dist/leaflet.css';` to the file the root adopts. A Nuxt dev server may need
`leaflet` in `vite.optimizeDeps.include` ("Use brix from Nuxt" says when). None of the library's
own controls, markers or pop-ups is drawn. The tiles are yours: `tileUrl`
(a `{z}/{x}/{y}` template) and `attribution` are required, `tileUrlDark` is drawn while the map
sits in dark mode, and nothing in brix asks a server of its own for anything. A content security
policy has to allow your tile host in `img-src`. The map fills `LocationField`'s `map` slot: hand
it the slot's `value` as its model, `update` as its update listener, and `disabled`, `readonly`,
`layout` and `label` as they are.

The point map, a map of many places, is behind a path of its own on the same library:

```ts
import { PointMap } from '@noix-dev/brix-vue/point-map';
```

It takes the same `leaflet` peer, loads it the same way and brings the same stylesheet, and it
takes the location map's `tile-url`, `tile-url-dark`, `attribution`, `min-zoom` and `max-zoom`.
`points` is a list of `{ id, lat, lng, label, tone?, status? }`, where `tone` is a state tone or a
colour tone; each point is a marker, and a press on it (or Enter) opens its popup with the label,
the status and the `popup` slot, and emits `select` with the id. The view fits the points on the
first draw and again only on the exposed `fit()` and on the zoom plate's Show all button. The
React door is `@noix-dev/brix-react/point-map`, with `onSelect`, a `popup` render prop and `fit()`
through `ref`. Markers are not grouped: a map of a few hundred points draws them all.

The date fields take their language, their typed format and their week start as props, and
the defaults stay what they were:

- **Month and weekday names** follow `locale`, else the language a date defaults provider or
  `createUiLanguage` gives, else `<html lang>`, read once the field has mounted (see "Server
  rendering" below). When that is empty, or a
  tag the browser refuses (`en_US`), the calendar falls back to German (`de`), so pass
  `locale` or set the attribute if your application is not German.
- **The typed format is day first**, `DD.MM.YYYY` (and `DD.MM.YYYY HH:MM` for the date
  and time field), unless `format` names another order and separator (`MM/DD/YYYY`,
  `YYYY-MM-DD`, …) or `'locale'`, the one the language writes. A language the browser has
  no data for gives `DD.MM.YYYY`, never the machine's own order. Typed ISO (`2026-03-05`) is
  read in every format. The time list beside the calendar is 24-hour, in quarter hours.
- **The week starts on Monday** unless `week-start` names another day or `'locale'`.
- **The range field reads its own words back.** It shows its text from the `dateRangeFrom`
  and `dateRangeTo` labels and reads typing in those words, as well as `from` / `ab` and
  `until` / `bis`, so a catalogue that words them differently gets its own text read back.

## Icons

The glyphs the components draw are behind a path of their own, for your own markup: a
navigation row's icon, a button's, a heading's. The root barrel does not export them, so an
application that never imports the path carries none it does not draw.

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

In React the path is `@noix-dev/brix-react/icons`, with the same names, and the row takes the
glyph as its `icon` prop: `<NavItem to="/bookings" icon={<CalendarDaysIcon />}>Bookings</NavItem>`.

Every glyph is an inline SVG on a 24 by 24 grid, drawn with a 2px stroke in `currentColor`, with
round caps and round joins and no fill. Where a glyph deviates (`BoldIcon`'s 2.4 stroke, the
filled dots of `ListIcon` and `MailDotIcon`), its own docblock says so. It is `aria-hidden` and not focusable, and `size-4`
(16px) unless a class (`className` in React) says otherwise. All of these are defaults: your attributes win, so
`stroke-width="3"` (`strokeWidth={3}` in React) draws at 3 and `aria-hidden="false"` puts the
glyph in the accessibility tree, and a size class replaces `size-4`. Each name is a named export
and the path has no side effects, so your bundler keeps only the glyphs you import. The set is
the one the components need, with ten glyphs for an application that shows files, and not a general
icon library; the reference lists every glyph under "Icons".

**Folders, drives and files.** `FolderIcon` and `FolderOpenIcon` are a folder shut and open,
`DriveIcon` a drive and `SharedDriveIcon` one several people share. Beside `FileTextIcon` there are
`FileImageIcon`, `FileVideoIcon`, `FileAudioIcon`, `FileArchiveIcon`, `FileSpreadsheetIcon` and
`FilePresentationIcon`, all on the same page shape. The spreadsheet's grid is tight at 16px; draw it
at 20px or more where the grid has to be made out. A glyph is hidden from assistive technology, so the
kind of a file needs its words where the name does not say it.

**An icon of your own beside them** matches when it keeps the same drawing: a 24 by 24
`viewBox`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`,
`fill="none"` and `stroke="currentColor"`. **The navigation sizes the svg itself**: a row draws it at
15px in an open column and 16px in the rail, and the phone tab bar at 20px, whatever class
(`className`) the svg carries. A row dims the icon at rest
and draws it at full strength on the current row. Hand the row the svg itself, not a wrapper
around it, because the row sizes its direct svg child only.

## Check your templates strictly

The package ships its `.vue` files, so your `vue-tsc` checks them under your own
`vueCompilerOptions`. They pass `strictTemplates: true` (ADR 0037), `strictVModel` included (your
own `v-model`s still meet a few limits, `docs/residuals.md`):

```json
{
  "vueCompilerOptions": { "strictTemplates": true }
}
```

- **A model is typed by the value you bind to it.** `Input` emits what its `v-model` holds, a
  `string` or a `number`; a `number` only from a `type="number"` field, and `''` when that field is
  emptied, so bind a `number` only with `type="number"` and expect `''`. `Textarea` and
  `LimitedTextarea` emit text, so bind a `string`. `SegmentedChoice` emits the type of its
  options' values, so a union of literals binds when the options are typed with it
  (`SegmentedOption<WheelSize>[]`) or written inline; `Slider` emits a `number` for one thumb and a
  `[number, number]` for a range. Bound to no model, each emits what it did before. `Input`,
  `SegmentedChoice` and `Slider` are generic components, so a template ref is typed with Vue's
  `ComponentInstance<typeof Input>` rather than `InstanceType<typeof Input>`.

- **Importing the package adds attribute types to your program**, through the barrel and through
  every one of its own paths: any `data-*` attribute on an element, and any `data-*` (which a
  template hands a component as `dataTestid`) or `aria-*` attribute on a component, with any value.
  They loosen your own templates in the same way: a strict check no longer reports those names
  anywhere in your program, on your components and on other libraries' too, and does not check an
  `aria-*` value. Without the package you would set `dataAttributes: ["data-*"]` for the elements.
- **Every component types the attributes it hands on to its element**: a `Button`'s `type`,
  `disabled` and `@click`, a field's `id`, `placeholder` and `autocomplete`, a table cell's
  `colspan`, and an `id`, a `title` and listeners on every other component. They are not listed
  among a family's props in the reference. A key the component writes itself is left out, so a
  strict check reports it where it would do nothing (a search field's `type`, a date picker's
  `placeholder`), and a component that draws a button takes no link keys such as `href`. Such a
  component holds `type` to a button's three values, and that check is made whether your template
  check is strict or not, so a `type` bound to a value typed `string` is an error there
  (`Checkbox`, `MorphSelect`, `NotificationList`, `SearchSelect`, `SelectField`, `Switch`,
  `SwitchField`). Four components drop every attribute, so a strict
  check reports one written on them: `Select`, `MenuRoot` and `MenuSub` draw no element of their
  own, and `SessionDialogs` draws two dialogs and no single element an attribute could go to. `docs/residuals.md` says what else the types leave.
- **Those attributes are checked on every component, strict or not.** A value is checked as Vue
  checks it on the element, with `null` beside it; `id` and `title` also take a number, and a
  listener any function or `null`. Before, most components took any value there, so a template
  that binds another kind (`:hidden="'yes'"`, `:lang="3"`, `:tabindex="true"`) now gets the error
  the native element would give.
- **No Node types are needed.** The sources read `process.env.NODE_ENV` for their development
  warnings, which your bundler replaces, and each file declares `process` itself.

## TypeScript versions

Your own compiler checks the shipped source, so the `typescript` peer says which compilers it
admits (ADR 0045). CI checks one version of each major, 5.8.3, 6.0.3 and 7.1.2:

- `@noix-dev/brix-react`: TypeScript 5.8 and later 5.x, 6 and 7.
- `@noix-dev/brix-vue`: TypeScript 5.8 and later 5.x, and 6.

The Vue package stops at 6 because `vue-tsc` needs TypeScript's JavaScript compiler, which 7 does
not carry. A Vue application on 7 keeps a 6 for `vue-tsc` under the name `typescript` (the
`@typescript/typescript6` package), which the range should admit. The sources pass with
`noUncheckedSideEffectImports` on, TypeScript 6's default, and with `types: []`: the one stylesheet
a family imports, the location map's, is declared by the package itself, so your program needs no
`*.css` declaration for it.

## Use the components from React

`@noix-dev/brix-react` holds the label provider and its hooks and the component families listed
in [`packages/react/README.md`](../packages/react/README.md), which are every family of
`@noix-dev/brix-vue`.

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
- `useUiLabels` returns the labels in force, and brings the whole table of English defaults into
  the bundle of whoever calls it. To load a translation per family, see "Wording: a catalogue per
  family" below.
- `UiLanguageProvider` takes `language`, a BCP 47 tag, and is the language of every family below
  it that writes dates, times, numbers, money or time zones (the families the Vue package's
  `createUiLanguage` reaches) when the family is given no `locale` of its own. A nested provider
  wins over an outer one. Without one a family reads `<html lang>` where it read it before, and
  the segmented bar, the filter check menu and the text limit counter keep the runtime's own
  language. It is the React package's own: a Vue `createUiLanguage` does not reach a React tree.
- `useUiLanguage` returns the provided language, or `undefined` where none is provided.
- `useToasts` returns the live toasts from the core store. Raise one with `toast` from
  `@noix-dev/brix-core`.
- `cn` joins class lists and lets the last utility of a kind win.

The crop dialog and the image field built on it are behind their own paths in this package too,
for the same reason:

```tsx
import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';
import { ImageUpload } from '@noix-dev/brix-react/image-upload';
```

`cropperjs` (`^2.3.1`) is an optional peer dependency of `@noix-dev/brix-react`. If you render
either, install it yourself (`pnpm add cropperjs`). Nothing in the root barrel imports those
paths or the library, so an application that never imports them installs and builds without
it.

The two bar charts are behind a path of their own as well, because they draw with a third-party
charting library:

```tsx
import { BarChart, StackedBarChart } from '@noix-dev/brix-react/chart';
```

`chart.js` (`^4.6.1`) is an optional peer dependency of `@noix-dev/brix-react`. If you render a
chart, install it yourself (`pnpm add chart.js`). The React charts draw with it directly and need
no wrapping library beside it. Nothing in the root barrel imports the path or the library, so an
application that never imports it installs and builds without it.

The code editor is behind a path of its own for the same reason: it edits with a third-party
editor library.

```tsx
import { CodeEditor } from '@noix-dev/brix-react/code-editor';
```

`codemirror` (`^6.0.2`), `@codemirror/state` (`^6.7.6`), `@codemirror/view` (`^6.44.2`),
`@codemirror/language` (`^6.13.1`) and `@lezer/highlight` (`^1.2.5`) are optional peer
dependencies of `@noix-dev/brix-react`. If you render an editor, install them yourself, and add a
language grammar of your own through `extensions`. Nothing in the root barrel imports the path or
the library, so an application that never imports it installs and builds without them.

The library is loaded when the editor mounts. If that load fails (a chunk that does not arrive, a
peer that is not installed), the box stays empty and the failure is reported: pass
`onLoadError={(error) => …}` to receive it, or leave it out and it goes to `console.error`. The
Vue component emits `loadError` the same way. Nothing is retried. A React `onLoadError` that
throws has what it threw logged with `console.error`; a Vue listener that throws reaches the
application's error handler. A React `onLoadError` that returns a rejected promise is not
caught: that stays an unhandled rejection.

The rich editor is behind a path of its own too, for the same reason.

```tsx
import { RichEditor } from '@noix-dev/brix-react/rich-editor';
```

`@tiptap/core`, `@tiptap/starter-kit` and `@tiptap/extension-link` (each `^3.35.1`) are optional
peer dependencies of `@noix-dev/brix-react`. If you render an editor, install them yourself. The
React editor builds the library's own editor and needs no wrapping package beside it. Nothing in
the root barrel imports the path or the library, so an application that never imports it installs
and builds without them.

The two composers are built on the rich editor, so each is behind a path of its own as well.

```tsx
import { ChatComposer } from '@noix-dev/brix-react/chat-composer';
import { CommentComposer } from '@noix-dev/brix-react/comment-composer';
```

They need the three editor packages above and no library of their own. `CommentMessage`,
`CommentThread`, the comment helpers, `ConversationList`, `ChatStream` and `ChatMessage` draw no
editor and come from the root barrel.

The date fields are behind a path of their own as well, because their calendar is built on a
third-party calendar library:

```tsx
import { DatePicker, UntilDatePicker } from '@noix-dev/brix-react/date-picker';
import { DateRangePicker } from '@noix-dev/brix-react/date-range-picker';
import { DateTimePicker } from '@noix-dev/brix-react/date-time-picker';
// The calendar view reads its week start from the date fields' calendar, so it is a door too.
import { CalendarView } from '@noix-dev/brix-react/calendar-view';
// So does the month navigator, for the same reason.
import { MonthNavigator } from '@noix-dev/brix-react/month-navigator';
// The recurrence field's last date is a date field, so it is a door as well.
import { RecurrenceField } from '@noix-dev/brix-react/recurrence-field';
// A date rule's value is a date field, so the rule builder is a door as well.
import { RuleBuilder } from '@noix-dev/brix-react/rule-builder';
// The workflow builder's conditions are the rule builder, so it is a door as well.
import { WorkflowBuilder } from '@noix-dev/brix-react/workflow-builder';
```

`react-aria` (`^3.54.0`), `react-stately` (`^3.52.0`) and `@internationalized/date` (`^3.12.4`)
are optional peer dependencies of `@noix-dev/brix-react`. If you render a date field, the calendar view, the month navigator, the recurrence field, the rule builder or the workflow builder, install them
yourself. Nothing in the root barrel imports the paths or the libraries, so an application that
never imports them installs and builds without them. The date fields take the same props as the Vue
ones (`locale`, `format`, `weekStart`, and on the date and time field its zone, model and bounds)
and keep the same defaults: month and weekday names follow `locale`, else the language a
`UiLanguageProvider` gives, else `<html lang>`, German
when that is empty or refused (`en_US`), the typed format is `DD.MM.YYYY` (`DD.MM.YYYY HH:MM`
with a time), the week starts on Monday, the time list is 24-hour, and the range field reads its
own labels' words back.

The QR code is behind a path of its own as well, because it draws its code with a third-party
generator:

```tsx
import { QrCode } from '@noix-dev/brix-react/qr-code';
```

`uqr` (`^0.1.3`) is an optional peer dependency of `@noix-dev/brix-react`. If you render a code,
install it yourself. It is loaded in an effect, so a server render draws the loading state, and an
application that never imports the path installs and builds without it. The grouped key beside it
is the same composition as in Vue: `<CopyField value={key} display={groupText(key, 4)} … />`
inside a `Disclosure`.

The location map is behind a path of its own as well, `@noix-dev/brix-react/location-map`, with
`leaflet` (`^1.9.4`) an optional peer dependency in the same way. It is loaded in an effect, so a
server render draws the loading state. The library's stylesheet comes in with the door: the map's
module imports it, so there is nothing to add to your CSS, and importing the path therefore needs
`leaflet` installed to build. Inside a shadow root that import does not reach the map, because it
goes to the document: add `@import 'leaflet/dist/leaflet.css';` to the file the root adopts. In a
`LocationField`'s `map` render prop, pass `value`, `update` as `onValueChange`, and `disabled`,
`readOnly`, `layout` and `label` on.

## Register a React field with a form library

`Input` and `Textarea` keep their text in the DOM while you give no `value`, as a native field
does. A form library that registers a field, keeps its `ref` and writes the text there works with
them as with a plain `<input>`: spread what it gives you and leave `value` out.

```tsx
<FormField label="Customer">
  {({ attrs }) => <Input {...attrs} {...register('customer')} />}
</FormField>
```

- `onValueChange` says what a person typed, never what the library wrote.
- A form's reset puts the first `defaultValue` back.
- Give a `value` from the start or never: one that arrives later takes the field over, and React
  says so in development.
- `SearchField` and `LimitedTextarea` read their own text (the clear button, the counter), so give
  them `value` and `onValueChange` through the library's controlled form instead.

In Vue bind the field with `v-model`. A text written into the DOM behind a field's back is replaced
by the model's the next time the field is drawn.

## Hand a route object to the router's link

A link door hands its component the destination in one prop, `prop` (`to` when left out). A
router whose link takes a route object spread over its props (`to`, `search`, `params`) needs the
object taken apart instead, and the door's `props` does that: what it returns for a destination is
what the component receives, in place of `{ [prop]: target }`.

```ts
// Vue: app.use(createLinkDoor({ … })). React: <LinkDoorProvider door={{ … }}>.
const door = {
  component: Link,
  props: (target) => (typeof target === 'string' ? { to: target } : target),
};
// <StatTile label="Open jobs" :value="23" :to="{ to: '/jobs', search: { status: ['open'] } }" />
// draws <Link to="/jobs" search={{ status: ['open'] }}>.
```

`props` is called only for a destination drawn with the door's component, so never for an address
outside the application, a link with a `target` other than `_self`, a download, a door with
`navigate` and no component (which draws a plain anchor at `href(to)`), a string a React family's
own `onNavigate` takes, or the `RouterLink` that a Vue application registered, where it gives no
door. What it returns lies under what the part hands the link, key by key, with nothing joined: of
a key both give, the part's wins, and an `aria-current` it returns is dropped, because the part's is
the only one the anchor keeps (below). A door without `props` hands `{ [prop]: target }`, as before.

Every part gives its link a class, so a class `props` returns never reaches the link, and neither
does a listener the part has one of its own for. To give every link a class or a listener, hand the
door a component of your own that draws the router's link and adds it there.

## The current page under a link door

Which link is the current page is brix's, never the router's. `NavSidebar`'s and `NavItem`'s
`current`, `TreeNav`'s `current`, the chosen link tab and a trail's last crumb say it, and the
anchor a door's link component draws keeps the `aria-current` the part gave it and no other. This
matters with a router whose link marks the active route itself: such a link writes
`aria-current="page"` after the props it is handed, usually by a prefix match, so without brix's
hold the root row, a section row, a back link and every crumb above the page would all be
announced as the current page. brix puts the part's value back once the anchor is in the
document, takes the attribute away from a link the part did not mark, and keeps doing so when the
router's link renders again on a route change of its own. In both packages, for every family that
draws a link through the door, with any link component.

What stays the router's: any other attribute its link writes (a `data-status`, an active class).
If your own stylesheet reads one of them, give the link the router's exact-match option (wrap it
in a component that passes it, and hand that to the door), or style the row by `aria-current`,
which is brix's. This holds with no door too: a Vue application's registered `RouterLink` is
drawn the same way, so its own exact-active `aria-current` gives way to the part's, and a part
that marks nothing (a card, a back link, a menu row) carries none. Under a server render the markup carries the router's attribute until the page
is mounted. The React door needs the component to pass the ref on to its anchor, as it already
must; a link that drops it keeps the router's attribute.

The object door matches `current` against the rows' `to` exactly by default. Give
`match="prefix"` to mark a section on the pages under it: `/settings` is current on
`/settings/users`, never on `/settingsx`. The longest row wins, the root (`/`) and a route object
match exactly only, and at most one destination is ever current (two rows with that same `to`
both are). Of two rows that differ only by their query, the one whose parameters the page's query
holds wins. Paths are compared as given: nothing is decoded or normalised, so pass `current` in
the form the rows are written in, and a hash router passes the path after its `#`. Core's `currentLink(targets, current,
match)` is the same rule for a menu of your own.

## Wording: a catalogue per family

Every word a component draws of its own has an English default, and an application replaces
them through `createUiLabels` or `provideUiLabels` (Vue) or `UiLabelsProvider` (React). A bundle
carries the English defaults only of the families it draws, with nothing to configure
([ADR 0035](decisions/0035-labels-per-family.md)).

The German, English, French, Dutch, Polish and Romanian catalogues come whole,
`@noix-dev/brix-core/catalogues/de.json` (`en.json`, `fr.json`, `nl.json`, `pl.json`, `ro.json`),
and in one slice per family, `@noix-dev/brix-core/catalogues/de/<family>.json` (`en/`, `fr/`,
`nl/`, `pl/`, `ro/`), named after the family in lowercase with dashes (`toast`, `data-table`, `date-picker`, …). The whole catalogue
still works, and it brings every family's wording into your bundle. To ship only what you draw,
import the slice of each family you use and spread them into the provider:

```ts
import { createUiLabels } from '@noix-dev/brix-vue';
import dataTable from '@noix-dev/brix-core/catalogues/de/data-table.json';
import toast from '@noix-dev/brix-core/catalogues/de/toast.json';

app.use(createUiLabels({ ...dataTable, ...toast }));
```

```tsx
<UiLabelsProvider labels={{ ...dataTable, ...toast }}>{children}</UiLabelsProvider>
```

A word several families share is in each of their slices, so the order of the spread does not
matter. A family that draws another family's component for you does not bring that family's
words: a component reads its own family's, so load the slice of each family on the page,
including one drawn inside another. A family whose slice is missing draws its English default.

### The families a family draws

These families draw components of other families inside them, and those components read their
own family's words. Load the listed slices with the family's own. The list follows every family
drawn on the way, so a row already includes what its drawn families draw in turn. A family that
draws no other family's words is not listed.

| Family                           | Also load the slices of                           |
| -------------------------------- | ------------------------------------------------- |
| `address-field`                  | `dialog`, `form-field`                            |
| `autofill` (no words of its own) | `dialog`                                          |
| `calendar-view`                  | `date-picker`, `empty-state`                      |
| `chart`                          | `empty-state`                                     |
| `comments`                       | `dialog`, `form-field`, `rich-editor`, `textarea` |
| `context-menu`                   | `row-actions`                                     |
| `cron-field`                     | `chip`, `dialog`, `form-field`, `select`          |
| `data-table`                     | `row-actions`, `table`                            |
| `date-range-picker`              | `date-picker`                                     |
| `date-time-picker`               | `date-picker`                                     |
| `description-list`               | `copy`                                            |
| `diff-view`                      | `callout`                                         |
| `filter-bar`                     | `chip`                                            |
| `image-crop-dialog`              | `dialog`                                          |
| `image-upload`                   | `dialog`, `file-upload`, `image-crop-dialog`      |
| `json-viewer`                    | `copy`                                            |
| `log-viewer`                     | `chip`, `copy`                                    |
| `message-list`                   | `empty-state`                                     |
| `morph-select`                   | `combobox`                                        |
| `multi-select`                   | `chip`                                            |
| `nav`                            | `dialog`                                          |
| `pagination`                     | `confirm-dialog`                                  |
| `rich-editor`                    | `dialog`, `form-field`                            |
| `session`                        | `dialog`                                          |
| `tag-input`                      | `chip`                                            |
| `time-zone-select`               | `search-select`                                   |
| `timeline`                       | `empty-state`                                     |

`confirm-dialog` is not listed beside `dialog`, nor the other way round. A dialog's discard
question passes its own title and both button labels to the confirm dialog it opens, and a
confirm dialog draws its dialog without the close button and without a discard question, so
neither shows a word of the other's family.

`useUiLabels()` returns every label in force. Calling it in your own code brings the whole table
of English defaults into your bundle, wherever it is called; the components never call it.

## Server rendering

Every family in the root barrel of `@noix-dev/brix-vue` renders under a server and hydrates
without a warning ([ADR 0034](decisions/0034-vue-server-rendering.md)). So do twelve doors:
`calendar-view`, `date-picker`, `date-range-picker`, `date-time-picker`, `location-map`,
`month-navigator`, `point-map`, `qr-code`, `recurrence-field`, `rich-editor`, `rule-builder` and `workflow-builder`. The
other doors are client-only: `chart`, `chat-composer`, `code-editor`, `comment-composer`,
`image-crop-dialog` and `image-upload`. The crop dialog and the image field cannot even be imported where there is no
`HTMLElement`, so import them on the client only, for example as an async component that is
rendered once the page has mounted:

```vue
<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue';

const mounted = ref(false);
onMounted(() => (mounted.value = true));
const ImageUpload = defineAsyncComponent(() =>
  import('@noix-dev/brix-vue/image-upload').then((module) => module.ImageUpload),
);
</script>

<template>
  <ImageUpload v-if="mounted" />
</template>
```

That is plain Vue, and no suite here runs it; a framework's own client-only wrapper does the
same.

- **Give the language.** The families that write dates, times, numbers, money or time zones
  read the document's `lang` only once they have mounted, so that the server's markup and the
  client's first render agree. Without a language the first paint is in each family's default
  and switches after mount. Give it once, and the server writes it too:

  ```ts
  import { createUiLanguage } from '@noix-dev/brix-vue';

  app.use(createUiLanguage('en-GB'));
  ```

  `provideUiLanguage(language)` sets it for a subtree and takes a ref or a getter. A family's
  own `locale` wins, and for the date families a date defaults provider's `locale` comes next.
  Where a family's default is the runtime's language (the cron field, the relative time, the
  timeline, the calendar view, the month navigator, the recurrence field, and the numbers of the segmented bar, the filter check menu and
  the text limit counter, which take the provided language but never the document's), a
  server and a browser with different defaults write different words unless you give it. The
  document's `lang` is read once, after mount: an application that switches language at runtime
  provides a ref through `provideUiLanguage`.

- **Give the time zone and the moment where a family takes them.** Neither is provided, and a
  server and a browser in different zones, or on different sides of midnight, a minute or (a
  running timer chip in seconds) a second, can write different markup, which hydration reports:
  the timer chip (the running chip's accessible name writes its start in the process's own zone,
  and it has no `timeZone` prop; its running time is read from the clock), the cron field's
  preview (`timeZone`, `now`), the timeline (`timeZone`, `now`), the relative time (`now`,
  `timeZone`), the calendar view (`timeZone`, `now`; its today and now line follow the clock) and
  the month navigator (`timeZone`, `now`; its today follows the clock).

- **A layout that follows the viewport switches after hydration.** A family that draws another
  structure on one side of a breakpoint draws what the server drew in the first client render of
  a hydrated page, and switches once the page has mounted. The data table's `cardsBelow` draws the
  table on the server, so a table that draws cards on a phone shows its table for that first
  paint; a page that must not can render it on the client only.
- **Raise toasts on the client.** Where there is no document, `toast()` and its siblings do
  nothing, with one warning per process in development, because the queue would be shared by
  every request. Raise a toast from an event handler or after mount.
- **Overlays appear after hydration.** An open `Dialog` or `PopoverPanel` writes none of its
  panel in the server's markup and appears once the page has hydrated; a `ToastHost` writes only
  its anchors. Under a server, give a portal target as a selector.
- **Start the session monitor and the update check on the client.** `start()` of
  `createSessionMonitor` and of `createUpdateCheck` reads `window` and `document`.
- **A timeline group open on the first render is the one known exception**: its list id comes
  from a counter, so two server renders differ (`docs/residuals.md`).
- **What was checked, and what was not.** Every covered example is rendered twice where there is
  no DOM and hydrated in jsdom, failing on any warning. One framework's server build is run: the
  tarball proof builds and serves a Nuxt application (the next section), and that application was
  hydrated in a browser by hand, in three checks on one day. Otherwise no real browser hydrated
  anything, nothing was streamed, and server and client always shared one time zone, one locale
  and one clock. A date and time field shows an instant in a zone: give it `time-zone` when the
  server's zone is not the reader's.

`@noix-dev/brix-react` makes no such promise: nothing in it is tested under a server.

## Use brix from Nuxt

Nuxt renders on the server by default, so everything under "Server rendering" holds there. The
application below is the one the tarball proof builds from the packed packages with Nuxt 4.7.1,
serves with its built server and with `nuxt dev`, and reads the server's markup from
(`scripts/tarball-proof.sh`, section 13). The proof has no browser, so what removal could test is
the build and the served markup: each setting that reaches them was removed once and kept only if
something failed without it, apart from `lang` and the link door, which are kept although nothing
fails without them. The plugin's client half (the `import.meta.client` block) and the boot script
cannot make the proof fail and were not tested by removal; they are kept on what was seen in a
browser by hand (`docs/residuals.md`, "What the Nuxt application does not check").

It was installed with pnpm. Its manifest names `nuxt`, the three Vue-side packages, `chart.js` and
`vue-chartjs`, and as development dependencies `tailwindcss` and `@tailwindcss/vite`. Two packages
are not in it: `typescript`, a required peer of `@noix-dev/brix-vue`, which pnpm installs as a
peer, and `@internationalized/date`, which comes with `reka-ui`. With another package manager, add
them if the install or the build asks for them; no other package manager was run.

**`nuxt.config.ts`.** The Tailwind Vite plugin goes in `vite.plugins`: without it the CSS was not
compiled and no component class was in it. `css` names one file. `app.head.htmlAttrs` holds the
document's language.

<!-- prettier-ignore -->
```ts
import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
    css: ['~/assets/app.css'],
    vite: { plugins: [tailwindcss()] },
    app: { head: { htmlAttrs: { lang: 'de' } } },
});
```

**Not needed, measured with Nuxt 4.7.1:** `build.transpile` for the packages, `vite.optimizeDeps`
and `ssr: true`. Each was removed once, and the build, the built server and `nuxt dev` all passed:
Nuxt compiles the packages' source, and its dev server pre-bundles the barrel on its own (the
proof asserts it) and the doors the page imports (measured once).

**One exception, reported from an application and not measured here: the location map in
`nuxt dev`.** Leaflet ships as a UMD file, and the map loads it with `import()`. A dev server that
does not pre-bundle it serves it unconverted, the module has no exports, and the map stays on "The
map library did not load as expected." This was seen with Nuxt 4.4.7 in an application that sets
`vite.optimizeDeps` itself (an `exclude` list of its own). If the map does that in `nuxt dev`, name
the library in the same setting: `vite: { optimizeDeps: { include: ['leaflet'] } }`. A production
build needs nothing, and an application that never renders a map needs nothing either.

**A second exception, reported from an application and not measured here: the rich editor in
`nuxt dev`.** The editor is served as source, so the dev server decides on its own which of the
editor library's packages to pre-bundle. It can pre-bundle `@tiptap/starter-kit` and
`@tiptap/vue-3` with the shared editing core inlined into them, and serve
`@tiptap/extension-link` and `@tiptap/suggestion` unbundled beside them. The page then holds two
copies of that core, the editor throws on a keyed plugin as it is built, and no editable area
appears. Name the packages it serves apart, and the two core entries they reach, in the same
setting: `vite: { optimizeDeps: { include: ['@tiptap/extension-link', '@tiptap/suggestion',
'@tiptap/pm/state', '@tiptap/pm/view'] } }`. A production build needs nothing, and an application
that never renders an editor or a composer needs nothing either.

**`assets/app.css`: one file, the fonts first.** Every import is in the one entry of `css`, for
the reason under "Use the stylesheet": three entries, one import each, built green and lost every
component class. The font shortcut comes first: as the last import the build warned that
`@import` rules must precede all other rules, and the built CSS held no `@import` at all, so the
fonts were silently gone. The second theme is there because the reader can choose.

<!-- prettier-ignore -->
```css
@import '@noix-dev/brix-tokens/fonts.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-vue/styles.css';
```

**`plugins/brix.ts`: labels, language, link door and the stored appearance.**

- `createUiLabels` with a catalogue, German here, and `createUiLanguage('de')`. Without the
  catalogue the date field's clear button was named "Clear"; without the language the calendar
  view's title read "December 2026".
- `createLinkDoor` with `NuxtLink`. Without the door brix draws the `RouterLink` Nuxt registers,
  and the served anchor is the same; the door is what makes brix draw `NuxtLink`. The proof cannot
  tell the two apart in markup.
- The boot script applies the stored theme and mode before the page paints, reading the cookies
  (`source: 'cookie'`). It is set here with `useHead`, not in `nuxt.config.ts`: imported there,
  `@noix-dev/brix-core` made `nuxt dev` warn under Node 24 ("Stripping types is currently
  unsupported for files under node_modules"), because the packages ship TypeScript source.
- The stored appearance lives in cookies, so the server can render it: the plugin reads the two
  cookies with `useCookie`, narrows them with `asThemeName` and `asThemePreference`, and gives
  `useHead` the theme and the dark class as reactive `htmlAttrs`. A stored `system` mode cannot be
  known on a server: the server writes no dark class, and the boot script sets it from the
  reader's scheme before the page paints.
- The client half, line by line. `setAppearanceStorage(cookieStorage())` makes the `apply*`
  helpers write the cookies the server reads. `initAppearance` applies the stored values and,
  under `system`, follows the reader's scheme. The first `mirror()` call copies what is on the
  document into the two refs, so the class a stored `system` mode got from the boot script is the
  head manager's value too, and a later render of the head does not take it away.
  `subscribeAppearance(mirror)` does the same after every change, so the head manager always
  writes the current choice.
- **One theme.** An application with one theme keeps the same plugin with one name in `THEMES`;
  nothing else changes. Do not write the theme as a constant in `app.head.htmlAttrs` instead: a
  constant there was seen in a browser to be written back over a stored theme on hydration, and
  that form is not exercised by the proof.
- **Caching.** The served HTML varies by the two cookies, so a shared cache (a CDN, `routeRules`
  with `swr` or `isr`) must vary by them or not cache the page. A prerendered page sees no cookie
  and carries the fallback until the boot script applies the stored values.

<!-- prettier-ignore -->
```ts
import {
    appearanceBootScript,
    asThemeName,
    asThemePreference,
    cookieStorage,
    initAppearance,
    setAppearanceStorage,
    subscribeAppearance,
} from '@noix-dev/brix-core';
import labels from '@noix-dev/brix-core/catalogues/de.json';
import { createLinkDoor, createUiLabels, createUiLanguage } from '@noix-dev/brix-vue';
import { NuxtLink } from '#components';

const PREFIX = 'workshop';
const THEMES = ['kingfisher', 'graphite'];
const FALLBACK_THEME = 'kingfisher';

/** A cookie's value as `cookieStorage` wrote it, or `null` when it cannot be decoded. */
function decode(value: string): string | null {
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.vueApp.use(createUiLabels(labels));
    nuxtApp.vueApp.use(createUiLanguage('de'));
    nuxtApp.vueApp.use(createLinkDoor({ component: NuxtLink, prop: 'to' }));

    // The stored appearance lives in cookies, so the server renders it: the theme, and the dark
    // class for a stored dark mode. A stored `system` cannot be known on a server, so the class
    // is left to the boot script then. The served HTML therefore varies by these two cookies: a
    // shared cache (a CDN, `routeRules` with `swr` or `isr`) must vary by them or not cache the
    // page, and a prerendered page sees no cookie and carries the fallback, which the boot script
    // replaces with the stored values before the page paints.
    const storedTheme = useCookie<string | null>(`${PREFIX}.theme`, { decode, readonly: true });
    const storedMode = useCookie<string | null>(`${PREFIX}.mode`, { decode, readonly: true });
    const theme = ref(asThemeName(storedTheme.value, THEMES, FALLBACK_THEME));
    const mode = asThemePreference(storedMode.value);
    const dark = ref<boolean | null>(mode === 'system' ? null : mode === 'dark');

    useHead({
        htmlAttrs: {
            'data-brix-theme': theme,
            class: computed(() => (dark.value === true ? 'dark' : undefined)),
        },
        script: [
            {
                innerHTML: appearanceBootScript({
                    prefix: PREFIX,
                    fallbackTheme: FALLBACK_THEME,
                    knownThemes: THEMES,
                    source: 'cookie',
                }),
            },
        ],
    });

    if (import.meta.client) {
        setAppearanceStorage(cookieStorage());
        // The head manager writes these two values on every render of the head, so they mirror
        // the document: once now, after the boot script and `initAppearance` have applied the
        // stored values (under `system`, the class the OS scheme gave), and after every change.
        const mirror = () => {
            const root = document.documentElement;
            theme.value = root.dataset.brixTheme ?? FALLBACK_THEME;
            dark.value = root.classList.contains('dark');
        };
        initAppearance(PREFIX, FALLBACK_THEME, THEMES);
        mirror();
        subscribeAppearance(mirror);
    }
});
```

**`pages/index.vue`.** The page draws barrel families and two of the twelve covered doors, the date
picker and the calendar view, and they render on the server; the other ten covered doors are
covered by the package's own server suites, not by this application. The chart is the one
client-only door the page draws: inside `<ClientOnly>`, here with a fallback text, and with its
optional peers installed, or the build fails although the server never draws it. The other
client-only doors are expected to take the same wrapper and were not run in Nuxt; the crop dialog
and the image field cannot be imported on a server at all, so import them on the client only
(above). A toast is raised on the client, from an event handler. The dialog and the date field's
calendar draw nothing on the server and appear after hydration.

<!-- prettier-ignore -->
```vue
<script setup lang="ts">
import { toast } from '@noix-dev/brix-core';
import {
    Badge,
    Breadcrumbs,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    DataTable,
    Dialog,
    ToastHost,
    type BreadcrumbItem,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { CalendarView, type CalendarEvent } from '@noix-dev/brix-vue/calendar-view';
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { BarChart } from '@noix-dev/brix-vue/chart';
import { ref } from 'vue';

const trail: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/customers' },
    { label: 'Job 1042' },
];
const columns: DataTableColumn[] = [
    { key: 'tag', label: 'Tag' },
    { key: 'job', label: 'Job' },
];
const rows = [
    { tag: 'W-1043', job: 'New chain' },
    { tag: 'W-1044', job: 'Tyre change' },
];
const visibleKeys = ref(['tag', 'job']);
const sort = ref<TableSort>(null);
const dropOff = ref('2026-12-10');
const open = ref(false);
const events: CalendarEvent[] = [{ id: 1, title: 'Wheel build', start: '2026-12-09T11:30:00+01:00' }];
</script>

<template>
    <main>
        <Breadcrumbs :items="trail" />
        <Card>
            <CardHeader>
                <CardTitle>Repair job 1042</CardTitle>
            </CardHeader>
            <CardContent>
                <Badge>In workshop</Badge>
                <Button @click="open = true">Show job</Button>
                <Button @click="toast.success('Job W-1043 is ready for pick-up')">Mark as ready</Button>
                <Dialog v-model:open="open" title="Repair job 1042">New rear tyre.</Dialog>
                <DatePicker v-model="dropOff" aria-label="Drop-off date" />
            </CardContent>
        </Card>
        <CalendarView
            :events="events"
            date="2026-12-09"
            time-zone="Europe/Berlin"
            now="2026-12-09T10:00:00+01:00"
        />
        <DataTable
            v-model:visible-keys="visibleKeys"
            v-model:sort="sort"
            :columns="columns"
            :rows="rows"
            :row-key="(row) => row.tag"
        >
            <template #cell:tag="{ row }">{{ row.tag }}</template>
            <template #cell:job="{ row }">{{ row.job }}</template>
        </DataTable>
        <ClientOnly>
            <template #fallback><p>The chart is drawn in the browser.</p></template>
            <BarChart :labels="['Mon', 'Tue', 'Wed']" :values="[4, 7, 5]" />
        </ClientOnly>
        <ToastHost />
    </main>
</template>
```

**What the proof asserts, and what it does not.** On the built server's answer: the markup of the
families named, a Button, a Badge, a Card, a DataTable with both rows, a Breadcrumbs with its
anchor, a DatePicker and a CalendarView (the Dialog and the ToastHost have no asserted markup);
German from the language and from the catalogue, the boot script, `<html>` with the stored theme
and dark class (the fallback without cookies, or for an unknown theme, and no dark class for a
stored `system` mode), no chart canvas, and in the built CSS the component classes, both themes
and the font import. `nuxt dev` serves the same page, the page module and the optimized barrel
with no error in its log. The proof has no browser and runs in the release and publish workflows
only, so hydration is not part of it; what was seen by hand, and by whom, is in
`docs/residuals.md`.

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

`checkTheme` does not walk a theme's accent sets: it reads the theme's three selectors. A
theme author who ships sets measures them as this repository does its own
(`packages/tokens/tests/accent-sets.test.ts`): lay each set's tokens over the theme's rule in
each mode, after resolving the theme's own references there, and hand the result to
`checkTheme` as a flat sheet under the theme's selectors. A set restates `--primary-on-wash`
in both modes, and in light every one of its two selector arrangements, in dark all four.

### An accent from one colour, at run time

When the colour is only known at run time (one a person picks, say),
`@noix-dev/brix-tokens/accent` derives the accent from it. Five functions:
`applyAccent` and `clearAccent` put it on an element and take it off,
`accentCss` gives the stylesheet text, `accentRoles` the roles and the report
for one mode, and `accentGrounds` the grounds of a shipped theme.

```ts
import {
  accentCss,
  accentGrounds,
  accentRoles,
  applyAccent,
  clearAccent,
} from '@noix-dev/brix-tokens/accent';

// On an element: one stylesheet on its root, both modes, the grounds of its theme.
const reports = applyAccent(section, '#3d6b8e');
clearAccent(section); // when the element goes away

// The stylesheet text, for a selector of your own (server-rendered, or a build step).
const grounds = accentGrounds('graphite')!; // undefined for a theme the package does not ship
const css = accentCss('#3d6b8e', { selector: '.workshop-section', grounds });

// The roles and the report for one mode, with nothing written anywhere.
const { roles, report } = accentRoles('#3d6b8e', { mode: 'light', ...grounds.light });
```

Twelve roles are derived:
`--primary`, `--primary-foreground`, `--primary-on-wash`, `--ring`,
`--sidebar-primary`, `--sidebar-primary-foreground`, `--accent-base`,
`--accent-tint`, `--brand`, `--brand-light`, `--brand-dark` and `--brand-deep`.

**The colour itself is never changed.** It is `--primary` in both modes.
`--primary-on-wash` and `--ring` are the colour made lighter or darker, hue
kept, until the ink reads 4.5:1 on a 10% wash of the colour and the ring 3:1
against the page and a card, and both clear every enforced contract entry that
draws them on a ground the theme gives (the active navigation row, for one). For
the ring that includes the entries that read a wash against it, with the ring as
their ground (a focused calendar block on its tone wash, a drop-marked row's
ring). A colour that still fails somewhere is applied as given and nothing throws. The report says where: each derived role's readings,
and every contract entry that reads a derived role, with its ratio, its floor,
whether the entry is enforced and whether it passes. `report.ok` is false when a
reading or an enforced entry fails. `applyAccent` returns a report for each mode.

**One colour serves both modes.** Since the colour is never moved, a colour
dark enough for light fails in dark wherever the colour itself is drawn:
`--primary` as a link's ink or a bar, and, where they are the colour,
`--accent-base` and an unbound `--info`. `#3d6b8e` fails 31 enforced entries in
graphite dark, 20 in kingfisher dark and 22 in noix dark, all of them of that kind;
the moved ink and ring fail none (the 10% `--warning` wash over a card reads 3.02
against the ring in kingfisher dark). That is the caller's decision: pass a lighter
colour for dark, for example on an element of its own, or accept the report.

**Apply it again when the theme changes.** The sheet is derived from the
theme's grounds when `applyAccent` runs. Both modes are in it, so a mode switch
needs nothing; a switch of the theme on or above the element leaves the ink,
the ring and the tint of the old theme until you call `applyAccent` again.

These keep the theme's hue: the info roles when the theme binds them (an
unbound info follows the accent through its fallback), `--chart-*`,
`--progress-high`, `--code-selection`, `--brand-alt`, `--brand-alt-light`,
`--brand-alt-dark`, `--brand-ink` and `--sidebar-ring`. A theme whose
`--sidebar-primary` is not its primary changes there: kingfisher's is a grey in
light and a blue in dark, and becomes the colour.

- **A named accent set on the same element loses.** The runtime accent's rules
  are more specific. The two are not meant to be combined.
- **A theme of your own needs `grounds`.** `applyAccent` reads the nearest
  `data-brix-theme` and knows the grounds of the three shipped themes. For any
  other theme pass `{ grounds: { light, dark } }`, each with `background`,
  `card` and `popover` (and in `roles` any other role a contract entry reads);
  without them it throws and writes nothing.
- **Inside a shadow root** the stylesheet is adopted by that root, and its dark
  rules see only what is inside it: put the `dark` class on the wrapper (next section).
- **`accentCss` takes one selector**, not a list; a list throws.
- **On a server nothing happens**: `applyAccent` returns `undefined` and
  `clearAccent` does nothing. `accentRoles` and `accentCss` are pure and work
  anywhere.
- **A tab bar's current marker follows it.** `Tabs` (either kind, either
  variant) draws the current tab's underline or pill edge in `--primary`, so an
  accent on the element round the bar recolours the marker, and the current
  tab's text, count tag and focus ring with it. The bar has no prop or variable
  of its own for this. The marker is the colour itself: read the report for
  its 3:1 against the page, in both modes.

ADR 0033 has the reasons. The functions are not in the generated functions
reference, which covers core and the component packages.

### A tone from any colour

`Badge`, `Chip` (static and removable) and the calendar view's events take a
colour as their `tone`, beside the semantic tones and a `{ wash, ink }` pair of
your own. Give the colour as hex, `rgb()`, `oklch()` or `oklab()`:

```vue
<Badge :tone="{ colour: '#f97316' }" dot>Brake service</Badge>
<Chip label="Rental" kind="removable" :tone="{ colour: '#fde68a' }" @remove="drop" />
```

```ts
const events: CalendarEvent[] = [
  {
    id: 'w-1042',
    title: 'Brake service, job #1042',
    start: '2026-12-14T11:30:00+01:00',
    end: '2026-12-14T12:15:00+01:00',
    tone: { colour: '#f97316' },
    status: 'Brake service',
  },
];
```

The wash is the colour at 10%, never moved. The ink is the colour moved in
OKLCH lightness, hue kept, until it reads 4.5:1 on that wash over each ground,
and the mark (a badge's dot, a calendar dot and start edge) until it reads 3:1;
chroma is given up only where a moved colour would leave sRGB. Each is derived
once per mode, so a colour that reads as given is drawn as given, and one that
does not (a pale yellow in light, a near-black in dark) gets an ink of its own
hue that does.

The grounds are the page, a card, a popover, `--muted` and `--sidebar` of the
three shipped themes, all at once, which `toneGrounds()` returns. For a theme of
your own, derive the tone ahead against its grounds and pass the result as the
tone; it is drawn as given:

```ts
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';

const rental = toneFromColour('#fde68a', {
  grounds: { light: ['#ffffff', '#f4f4f5'], dark: ['#18181b', '#27272a'] },
});
// <Badge :tone="rental">Rental</Badge>

// Hold the readings in your own test, as you add a pair to your own theme check.
expect(rental.readings.every((reading) => reading.ratio >= reading.min)).toBe(true);
```

`toneGrounds()` gives the shipped grounds if you want the readings for those.
A `DerivedTone` made for your own grounds was measured against those only;
under a shipped theme it is drawn unmeasured.

**What is refused, and what is said.** `toneFromColour` throws a
`ToneColourError` (with `reason` `'unreadable'` or `'translucent'`) for a colour
the maths cannot read (a named colour, `hsl()`, `var()`, `color-mix()`) and for
a translucent one. A component draws no tone instead (a badge) or the neutral
tone (a chip, an event), and in development says why, once per value:

```text
[brix] Badge: the tone colour "hsl(48 96% 77%)" was not used: the colour maths
reads hex, rgb(), oklch() and oklab(). The badge is drawn with no tone.
```

A colour outside sRGB is drawn mapped into it, hue and lightness kept, and said
once too (`[brix] The tone colour "oklch(0.72 0.3 145)" is outside sRGB; it is
drawn as #00c737 …`). A pair that is not two custom property names, and a tone
name that names no tone, are refused and said the same way. Nothing is said in
production.

**Two washes vanish in dark.** A near-black's or a saturated blue's 10% wash
reads 1.00 to 1.03 against a dark ground; such a bar is read there by its ink and
its start edge alone. **The colour is never announced**: put the category's word
in the text, or in an event's `status`, which is read as part of its name.

ADR 0041 has the reasons.

Density is a user preference and never part of a theme. Table density uses
`data-brix-table-density` and page density uses `data-brix-page-density`; both are set on the
root element, and the value `normal` sets no attribute at all. Table density has four steps,
roomiest first: `comfortable`, `normal`, `compact` and `dense`; page density has three, `normal`,
`compact` and `dense`.

A theme names a font family in `--font-sans`; delivering it stays the
application's choice. For the shortcut, `@import '@noix-dev/brix-tokens/fonts.css'`
fetches the family the shipped themes name — the main stylesheet never reaches
the network on its own. Make it the first import of the file: after the others the
build warns that `@import` rules must precede all other rules and drops it, so the
fonts are silently gone.

## Use the stylesheet inside a shadow root, or without Preflight

`@noix-dev/brix-tokens` imports all of Tailwind, Preflight with it, and adds two
page rules: an edge and outline colour on every element, and the body's ground,
ink and font. Two recipes cover a widget drawn where those rules do not fit
(ADR 0032):

- **Inside a shadow root**, for a widget with its own components: the ordinary
  entry, Preflight included, with `@noix-dev/brix-tokens/shadow.css` beside it.
- **In a document page someone else owns, without Preflight**, for utilities and
  tokens on that page: `@noix-dev/brix-tokens/wiring.css`, which is the role
  utilities, the variants, the density and control-size rules, the dark variant and
  the `color-scheme` of the mode, without Tailwind's entry and without the page rules.
  It sets nothing on the page but that scheme: `light` on the root, `dark` on a `dark`
  element. An unlayered rule of your own wins when it is more specific (`html.dark`) or as
  specific and later (`:root`, `.dark`), and so does any `!important` one; a plain one in a
  cascade layer or on a bare `html` does not. The components are not promised
  to look right there (below).

**Inside a shadow root.** One file, adopted by the root:

```css
/* element.css — adopted by the shadow root */
@import '@noix-dev/brix-tokens/shadow.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-vue/styles.css';
```

- Preflight is in it, and inside a shadow root it resets the root's own elements
  and nothing of the page: a shadow root's selectors match its own tree. It reaches
  outside the tree only through its `html, :host` rule, which gives the host element
  a line height and a font. The components rely on Preflight's resets: without
  them, measured in Chromium, a ghost button keeps the browser's grey fill and
  padding, a select trigger the browser's black ink, and a dialog's title its
  heading margin.
- `shadow.css` declares the initial values of Tailwind's registered custom
  properties, because a registration inside a shadow root is ignored and a ring or
  a shadow would draw wrong without them. It is for a shadow root only. It sits in
  `@layer properties`, the lowest layer, and states no layer order: Tailwind's entry
  does. Imported first or last, the entry compiles to the same order,
  `properties, theme, base, components, utilities` (measured by the tokens suite);
  this guide imports it first.
- The entry's `*` rule gives every element in the root the `--border` edge colour;
  its `body` rule matches nothing there.
- The component stylesheet tells Tailwind where the components are, which is why
  all four lines sit in this one file, as in "One file, not three imports" above.

**The wrapper.** A theme selector matches an element, and a shadow root's
stylesheet cannot reach the host element except through `:host`, which no theme
uses. So one element inside the root carries the appearance: `data-brix-theme`,
the `dark` class, and the density, `data-brix-control-size` and content-width
attributes. It takes its ground, ink and font from utilities:

```js
const root = host.attachShadow({ mode: 'open' });
const sheet = new CSSStyleSheet();
sheet.replaceSync(css); // the compiled element.css, e.g. imported with `?inline`
root.adoptedStyleSheets = [sheet];

const wrapper = document.createElement('div');
wrapper.setAttribute('data-brix-theme', 'graphite');
wrapper.className = 'bg-background text-foreground font-sans';
```

The appearance helpers in `@noix-dev/brix-core` write to the document root, so
they do not reach the wrapper. Your widget writes its wrapper's attributes itself.

**Overlays.** A dialog, a menu or a select list portalled to the document's body
leaves the shadow root and its stylesheet. Pass the portal target as an element
inside the wrapper, not a selector string (a selector is looked up in the
document and does not find it), or `null` to draw them in place (ADR 0030):

```js
const target = document.createElement('div');
const mount = document.createElement('div');
wrapper.append(target, mount);
root.append(wrapper);
createApp(App).use(createPortalTarget(target)).mount(mount);
```

**Fonts.** A theme names a family; the host document loads it. `fonts.css` is one
`@import url(…)`, and a constructed stylesheet's `replaceSync` drops `@import`
rules, so in the shadow-root entry it would load nothing. Import `fonts.css`, or
your own `@font-face` set, in the host page's stylesheet. This has not been checked
in a browser: the proof and the browser check used graphite, which names system
families.

**In a document page, without Preflight.** Write the layer statement yourself,
because only Tailwind's full entry declares it, then Tailwind's theme and
utilities in their layers, then the wiring, a theme and the component stylesheet:

```css
@layer theme, base, components, utilities;
@import 'tailwindcss/theme' layer(theme);
@import 'tailwindcss/utilities' layer(utilities);
@import '@noix-dev/brix-tokens/wiring.css';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-vue/styles.css';
```

- Put `data-brix-theme` and, for dark, the `dark` class on the element your
  widget draws into, or on any ancestor of it. The `dark` variant matches
  descendants of `.dark`, and every theme's dark rule has a `.dark [data-brix-theme=…]`
  prelude, so a host page's own `dark` class on an ancestor turns the widget dark.
- The page gets no `--border` edge colour on every element. That rule is yours to
  write, scoped to your widget.
- The components rely on Preflight, so they are not promised to look right here.
  Measured without it, in a shadow root and not on a document page: the dialog's
  ghost close button kept the browser's grey fill and padding, the select trigger
  the browser's black ink, and the dialog's title its heading margin (above). The
  document recipe has not been looked at with a component.
- Do not import `shadow.css` here: in a document Tailwind's own registrations
  count.

**Let the host page restyle the widget.** A host page may set four custom
properties on your element, and `@noix-dev/brix-tokens/host.css` maps them to the
theme's roles (ADR 0044):

| the host sets    | the roles inside                                            |
| ---------------- | ----------------------------------------------------------- |
| `--brix-radius`  | `--radius`, and so every radius                             |
| `--brix-font`    | `--font-sans`, `--font-heading`                             |
| `--brix-surface` | `--background`, `--card`, `--popover`                       |
| `--brix-text`    | `--foreground`, `--card-foreground`, `--popover-foreground` |

Put one more element inside the wrapper: it carries `data-brix-host`, takes the
ground, ink and font, and holds the portal target. The wrapper keeps
`data-brix-theme`, the `dark` class, the densities and the control size; a mode
class on the inner element turns nothing dark. Never put both attributes on one
element: there the host's properties do nothing.

```css
@import '@noix-dev/brix-tokens/shadow.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-tokens/host.css';
@import '@noix-dev/brix-vue/styles.css';
```

```js
const wrapper = document.createElement('div');
wrapper.setAttribute('data-brix-theme', 'graphite');
const hostBox = document.createElement('div');
hostBox.setAttribute('data-brix-host', '');
hostBox.className = 'bg-background text-foreground font-sans';
hostBox.append(target, mount);
wrapper.append(hostBox);
root.append(wrapper);
```

```css
/* the host page */
workshop-bench {
  --brix-radius: 0px;
  --brix-surface: #fffaf0;
  --brix-text: #1c1917;
}
```

A property the host leaves unset keeps the theme's value. One value serves both
modes, so set `--brix-surface` and `--brix-text` together or neither: a surface
alone in a dark widget puts the theme's dark ink, which is light, on the host's
colour. Give the radius a unit (`0px`, not `0`): the smaller radii subtract from it
in a `calc()`, where a bare `0` is invalid.

A fifth, `--brix-accent`, cannot be mapped in CSS, because an accent's ink, ring
and foreground are derived from it. Read it and hand it to `applyAccent`, which
derives them, writes its sheet into the root and returns what it measured. The
colour maths reads hex, `rgb()`, `oklch()` and `oklab()` only, for the accent and
for the surface and text it is measured on, and throws on anything else (a name
such as `white`, `hsl()`, a translucent value). Ask the host for one of those, and
catch the throw, so that a colour it cannot read leaves the theme's own accent and
your widget still mounts:

```js
import { accentGrounds, applyAccent } from '@noix-dev/brix-tokens/accent';

const read = (name) => getComputedStyle(host).getPropertyValue(name).trim();
const accent = read('--brix-accent');
if (accent) {
  // Measured on the host's surface and ink where it sets them, in both modes.
  const surface = read('--brix-surface');
  const text = read('--brix-text');
  const own = accentGrounds('graphite');
  const on = (mode) => ({
    ...mode,
    ...(surface ? { background: surface, card: surface, popover: surface } : {}),
    ...(text ? { roles: { ...mode.roles, '--foreground': text } } : {}),
  });
  try {
    applyAccent(wrapper, accent, { grounds: { light: on(own.light), dark: on(own.dark) } });
  } catch (error) {
    console.warn('the host accent was not applied', error);
  }
}
```

It costs about 17 KB gzipped: it carries the part of the contract it
measures against, the entries that name a role it derives. A colour
you know at build time can go through `accentCss` in your build instead, and ship
as a string. Nothing the host sets is measured by the theme check: a surface or a
text colour of the host's own makes pairings no entry measures, and the host
measures them, with `@noix-dev/brix-tokens/contrast`, or with `accentRoles` and its
own grounds for an accent.

**What crosses the root.** A selector of the host page matches nothing inside, and
a role the page sets (`--primary`) loses to the theme's on the wrapper. The page's
`dark` class does not reach in: the wrapper's class is the mode. Inherited
properties do reach in where nothing inside sets them: Preflight and the element
that takes `bg-background text-foreground font-sans` (the wrapper, or `hostBox`
with `host.css`) set the font, the line height and the ink, but `letter-spacing`, `text-transform`,
`text-align` and the like come from the page, so set them on the wrapper if they
matter. `rem` is the page's, so a page that sets the root font size scales the
widget. A rule of the page that matches your element itself (`*`, its tag name)
beats the stylesheet's `:host` rules, which hold Tailwind's theme variables
(`--spacing`, the text sizes and weights), and a property nothing inside declares,
such as the optional `--info` roles, inherits from the page. The four `--brix-*`
properties are the promised surface; the rest is reachable, not promised. A widget
without a language provider formats in the page's `<html lang>`.
A page that runs Tailwind registers its properties for the whole document, shadow
roots included; the tarball proof checks every registration its own host page's
build makes against what `shadow.css` declares, which is the set that page's
utilities need and not every property Tailwind can register.

**A modal dialog locks the page.** Drawn in the root, it still does what a modal
does to the page under it: the page's `body` gets `overflow: hidden`,
`pointer-events: none` and, with a scrollbar, a `padding-right`, and the body's
other children `aria-hidden`, all undone when it closes. Draw a popover panel where
the widget must not lock its host's page.

**Two widgets on one page.** Build each on its own. Each keeps its own theme,
wording and language, and nothing inside either gives its element a box, a
position or a stacking context, so their overlays stack against each other by the
layers. A host page that makes an element a stacking context (`isolation`, a
`transform`, `contain`) keeps its overlays under whatever the page puts above it.
Do not open two dialogs from two widgets at once: each widget's copy of the overlay
engine traps focus on its own, and in jsdom the two ended in a stack overflow (not
looked at in a browser).

**The size.** The tarball proof builds one widget (graphite, a button, a dialog and
a select) and holds it to two ceilings at every release: today 93,956 bytes of
JavaScript gzipped, not counting the chunk that holds the stylesheet string, and
the string itself 37,060 gzipped. The stylesheet compiles every family,
whichever you draw, and grows with the catalogue. A second widget with the accent
is 98,740 bytes of JavaScript.

**Not promised.** How any of it looks in a browser. Chromium drew the shadow-root
recipe above it (ADR 0032); nothing of ADR 0044 has been looked at in any browser:
not a host property reaching a role, not the accent sheet drawing, not two widgets
or a host page with its own Tailwind, not the host's `dark` class. The proof reads
the built stylesheets and runs the page in jsdom, which neither draws nor cascades.
The React package inside a shadow root, which has not been checked. Not checked
either: a closed shadow root, accent sets inside the wrapper, and the density and
control size set on the wrapper as above. `docs/residuals.md` lists what else was
not checked.

## Draw the overlays on a screen mounted in portrait

A kiosk screen mounted on its side turns the application with `transform: rotate(90deg)` on its
root. The anchored panels (the popover panel and the pickers on it, the select list, the menus,
the context menu, the tooltip) are placed by a library that does not model a turn, so they open
far from their controls unless the portal target says how far it is turned (ADR 0030's amendment
of 2026-12-20):

```ts
// Vue
app.use(createPortalTarget('#kiosk-frame', { rotation: 90 }));
```

```tsx
// React
<PortalTargetProvider target="#kiosk-frame" rotation={90}>
  {app}
</PortalTargetProvider>
```

Put the target inside the turned root, give it as a selector or an element, and give the turn the
root actually has, clockwise: `0`, `90`, `180` or `270`. Only that turn is mapped, with an even
scale and a translation on top of it; a skew, an uneven scale or a second turn between the target
and the root is not. The select list opens under its trigger there, whatever `position` says. The
combobox needs nothing: its list is drawn inside the component and turns with it. A page with no
framework calls `registerRotatedTarget(() => target, () => 90)` from `@noix-dev/brix-core`.

The positioning library is a dependency of `@noix-dev/brix-core` for this, and it must resolve to
the one copy the component packages' engines use, or the panels go back to being placed as though
nothing were turned, with no error. A package manager installs one copy when the ranges meet;
`pnpm why @floating-ui/dom` (or your manager's equivalent) shows how many your tree holds.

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

### The optional info roles

Three roles are optional: `--info`, `--info-foreground` and `--info-on-wash`.
The contract lists them under `optionalRoles`, each with the role it falls back
to: `--primary`, `--primary-foreground` and `--primary-on-wash`. Every part that
draws the info tone (a badge, a callout, a status dot, a timeline marker, a
calendar bar, a running timer chip, and the rest) names them with that fallback,
so a theme that binds none of them draws info in its primary family. The three
shipped themes bind none of them.

To give info a hue of its own, bind all three, in both modes:

```css
[data-brix-theme='harbor'] {
  /* ...every role... */
  --info: #5b21b6;
  --info-foreground: #ffffff;
  --info-on-wash: #4c1d95;
}

.dark [data-brix-theme='harbor'],
[data-brix-theme='harbor'].dark {
  /* ...every role... */
  --info: #818cf8;
  --info-foreground: #0b1220;
  --info-on-wash: #a5b4fc;
}
```

It is all three or none. A theme that binds one of them and leaves another out,
in either mode, fails the check below: a part would draw the bound one beside the
primary fallback of the other, and a role left out of the dark block keeps its
light value there.

Once a theme binds them, the check also holds info apart from success: the two
must be at least 0.09 apart in perceived colour (ΔEok) in normal vision and
under three simulated colour-vision deficiencies, deuteranopia, protanopia and
tritanopia. An ordinary blue beside a green success can fail it under
tritanopia: `#1d4ed8`, `#2563eb` and `#4338ca` read 0.054 to 0.085 beside the
shipped themes' green. The hue above leans to violet for that reason, and passes
beside each shipped theme's success at 0.13 or more. Raw CSS that names an info
role writes its fallback too: `var(--info, var(--primary))`.

Inside a `[data-brix-accent]` section an unbound info follows the section's
hue. A bound info keeps the theme's own hue there, because the accent sets do
not restate it. To have info follow the sections, leave the roles unbound.
Never bind `--info: var(--primary)`: that `var()` resolves on the theme element,
so the value stops following the sections.

Nothing changes for a theme that declares none of the three names. If yours
already sets `--info`, your info-tone components take that colour, and the
check fails until you bind all three in both modes. If you set `--info` outside
the theme selector, on `:root` for example, the components are drawn with it
and the check does not read it. If your own `@theme` defines `--color-info`, it
collides with the alias the package now declares.

### The solid destructive ink

A fourth optional role, `--destructive-foreground`, is the ink on a solid
`--destructive` fill: the `destructive-solid` button, the `destructive` button
under the pointer, the navigation's urgent counts, the task tray's failure
count, a busy presence badge and a danger block in the availability grid. It
falls back to `--background`, the ink those fills drew before the role had a
name, so a theme that leaves it unbound looks as it did. The shipped themes
leave it unbound. Use the utility on a solid fill of your own:

```html
<span class="bg-destructive text-destructive-foreground">Scrap</span>
```

Do not reach for white. It reads 2.87:1 on graphite's and kingfisher's dark
`--destructive` and 2.50 on noix's, under the 4.5 text needs, and a
`--destructive` that also reads as an ink on a dark card cannot be dark enough
for white. In dark the ink is dark, which `--background` is there.

The optional roles come in groups, and the all-or-nothing rule above is per
group: the three info roles are one, `--destructive-foreground` is another, and
`--sequential` (below) is a third. A
theme that binds `--destructive-foreground` binds it in light and both dark
selectors, and may leave the info roles unbound, or the other way round. Raw CSS
writes its fallback: `var(--destructive-foreground, var(--background))`.

The name is a common one, and a stylesheet written for another component set
may already declare it outside the theme selector, on `:root` or `.dark`. The
components then draw that value instead of the fallback, and the check does not
see it, because it reads only the theme's own selectors. Two cases:

- **A near-white value** (`#fafafa`, `oklch(0.985 0 0)`) is drawn as the ink on
  every solid destructive fill. In dark it reads 2.87:1 on graphite's and
  kingfisher's `--destructive` and 2.50 on noix's, and `theme:check` stays green.
- **A bare triplet** such as `0 0% 98%`, written for `hsl(var(--x))`, is not a
  colour. The property is still declared, so `var()` does not take its fallback,
  and `color: 0 0% 98%` is invalid when the value is computed. The property then
  falls back to its inherited value: the fill's ink is whatever colour the
  parent has.

If you cannot remove the old declaration, reset the name under the theme:

```css
:where([data-brix-theme]) {
  --destructive-foreground: initial;
}
```

`initial` makes a custom property unset, so `var()` takes its fallback again on
the theme element and everything inside it, which inherit the reset.
`:where()` has no specificity, so a theme that binds the role under its own
selector still wins. It also loses to a declaration on the same element with
any specificity: if the theme attribute sits on `<html>` and the old value is
on `:root` or `.dark`, the reset does not apply there; move the old value off
that element instead.

If your own `@theme` already defines `--color-destructive-foreground`, it
collides with the alias the package declares. The usual pattern is
`--color-destructive-foreground: hsl(var(--destructive-foreground))`, which
also needs the bare triplet above. Drop it and bind
`--destructive-foreground` to a whole colour in the theme, or leave it unbound.

### The sequential scale's colour

A fifth optional role, `--sequential`, is the colour of the charts' sequential
scale: the heatmaps' cells and their key, a treemap with `colourBy="value"`, and
the links a sankey lights for the node held. Zero is `--muted`, and the four
steps above it are `--sequential` at 30, 53, 77 and 100% over the card. It falls
back to `--primary`, so a theme that leaves it unbound draws the scale in its
primary, as it did before the role had a name. The shipped themes leave it
unbound.

The check holds each step at least 0.09 apart from the one below it in
perceived colour (ΔEok), in normal vision and under the three simulated
deficiencies. A primary is chosen as a brand colour, not for that, and some
cannot clear it by shade: a saturated violet such as `#7c3aed` over a white card
reads 0.071 under protanopia between the last two steps, and darkening it barely
moves the figure. So for a theme that leaves `--sequential` unbound the scale's
distances are reported and never fail the check. A theme that binds it chose the
scale's colour for the job, and the check enforces them. To keep a violet
primary for the buttons and draw the scale apart, bind the role in light and
both dark selectors:

```css
[data-brix-theme='harbor'] {
  /* ...every role... */
  --primary: #7c3aed;
  --sequential: #1e3a8a;
}

.dark [data-brix-theme='harbor'],
[data-brix-theme='harbor'].dark {
  /* ...every role... */
  --sequential: #93c5fd;
}
```

The 77% step is also held at 3:1 against the card, whoever binds the role. Raw
CSS writes the fallback: `var(--sequential, var(--primary))`, and the utilities
are `bg-sequential`, `fill-sequential` and the rest. As with info, an unbound
scale follows a `[data-brix-accent]` section's hue and a bound one keeps the
theme's. To keep the primary, leave the role unbound rather than binding
`--sequential: var(--primary)`: a bound `var()` is resolved on the theme element,
so the scale no longer follows an accent's `--primary`.

### Check your theme

The package exports the contract and the check that holds this repository's own
themes to it. Three subpaths:

- `@noix-dev/brix-tokens/contract.json` — the roles, and every pairing the
  contract measures.
- `@noix-dev/brix-tokens/themes/registry.json` — the themes that ship, by name.
- `@noix-dev/brix-tokens/theme-check` — `checkTheme(css, { theme })` and
  `formatThemeReport(report)`.

`checkTheme` takes your stylesheet's text and the theme's name, looks for the
light selector and both dark selectors, and measures every entry of the contract
in both modes. It returns a report; it does not throw on your stylesheet. A value
the colour maths cannot read (a `color-mix()`, a typo, a translucent colour with
no ground) is listed in the report with the reason. So is a role whose value
does not resolve: a `var()` that names a property the rule does not declare, a
`var()` that refers back to itself, and a `var(--x, fallback)`, which the check
refuses rather than guessing which branch applies. Declare the property instead.
Each of these makes `report.ok` false.

There is no command to run, on purpose: the check ships as TypeScript source, as
the rest of the package does, and Node does not run TypeScript from
`node_modules`. Call it from the test runner you already have. With Vitest:

```ts
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkTheme, formatThemeReport } from '@noix-dev/brix-tokens/theme-check';

it('binds the Brix contract, readably, in both modes', () => {
  const css = readFileSync('src/themes/harbor.css', 'utf8');
  const report = checkTheme(css, { theme: 'harbor' });
  expect(report.ok, formatThemeReport(report)).toBe(true);
});
```

Vitest needs no setting for this: it transpiles the `.ts` it finds in
`node_modules`. If your own `tsc` type-checks the test, the project needs
`"moduleResolution": "bundler"` (the package's exports map, its extensionless
relative imports and its JSON import all rely on it; `bundler` turns
`resolveJsonModule` on unless you set it to `false`). Under `node16`, `nodenext`
or `node10` the compiler rejects the package's source.

`report.ok` is true when no role is missing in either mode, all three selectors
exist, no enforced entry is under its floor and no enforced entry is unreadable.
It is false when the theme binds some of the roles of an optional group and not
all of them, in either mode (`report.partialOptionalRoles` lists them), when
a theme that binds the info roles reads under the info-success distance, and
when a theme that binds `--sequential` reads under the sequential scale's.
The report also holds the figure and the floor of every reading, so a failure
names the pairing, the mode, the selector and the number.

What the check does **not** cover:

- **Accent sets** (`data-brix-accent`) are not walked. A theme that ships them
  measures each one in both modes, by the recipe in "Use the stylesheet" above,
  beside the accent set example: lay each set over the theme's rule and check the
  result.
- **The recorded ranges** are not applied. The contract marks some entries as
  recorded rather than enforced, with the range they read in the three shipped
  palettes. Your theme gets their figures in the report, never a failure: those
  ranges describe other palettes. Two entries are the exception: the distance
  between info and success is recorded for a theme that binds no info role, and
  enforced for a theme that binds them, and the sequential scale's distances are
  recorded for a theme that leaves `--sequential` unbound, and enforced for a
  theme that binds it.
- **Pairings the contract does not list.** Passing means the contract's
  pairings are readable, not that your theme is accessible. A component can draw
  a combination of roles that no entry measures.

Still view every screen in both modes before you believe a theme. Copying
`graphite` and changing values, rather than starting from a blank file, remains
the quickest way to a complete one.
