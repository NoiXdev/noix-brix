# @noix-dev/brix-react

React components built on the Brix token contract. Shipped as source, with their Tailwind
source declaration.

It carries its helpers, the label provider, the toast hook and the component families listed
below, which are every family of `@noix-dev/brix-vue`.

## Install

```sh
pnpm add @noix-dev/brix-react @noix-dev/brix-tokens @noix-dev/brix-core
```

Requires React 19 and Tailwind CSS 4. Your TypeScript checks the shipped source; it may be 5.8 or
later, 6 or 7. Its headless primitive library, `radix-ui`, is a
dependency the package carries itself, so there is nothing more to install for it. All stylesheet imports must sit in ONE CSS file:
`styles.css` carries no Tailwind import of its own, and its `@source` binds to the Tailwind
root it is imported into. Imported from separate files or a bundler entry, the component styles
compile to nothing and the build stays green.

```css
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-react/styles.css';
```

### Families behind their own path

The image crop dialog needs a third-party cropper, and the image upload is built on the crop
dialog, so neither is in the root barrel. Each has a path of its own, and the library is an
optional peer dependency you install yourself:

```sh
pnpm add cropperjs
```

```tsx
import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';
import { ImageUpload } from '@noix-dev/brix-react/image-upload';
```

Nothing imported from `@noix-dev/brix-react` itself reaches those paths or the library, so an
application that never imports either installs and builds without them. `FileUpload`, the plain
dropzone, needs no library and is in the root barrel.

The two bar charts draw with a third-party charting library, so they have a path of their own as
well, and that library is an optional peer dependency in the same way:

```sh
pnpm add chart.js
```

```tsx
import { BarChart, StackedBarChart } from '@noix-dev/brix-react/chart';
```

An application that never imports that path installs and builds without the library.

The code editor edits with a third-party editor library, in five packages, so it has a path of
its own too, and those packages are optional peer dependencies in the same way:

```sh
pnpm add codemirror @codemirror/state @codemirror/view @codemirror/language @lezer/highlight
```

```tsx
import { CodeEditor } from '@noix-dev/brix-react/code-editor';
```

A language grammar is yours to add (`@codemirror/lang-html`, for example) and goes in through
`extensions`. An application that never imports the path installs and builds without the library.

If the editor library fails to load, the box stays empty and the failure is reported: through
`onLoadError` when you pass one, otherwise to `console.error`. What an `onLoadError` throws is logged with `console.error` too.
Nothing is retried.

The rich editor edits with a third-party editor library, in three packages, so it has a path of
its own as well, and those packages are optional peer dependencies in the same way:

```sh
pnpm add @tiptap/core @tiptap/starter-kit @tiptap/extension-link
```

```tsx
import { RichEditor } from '@noix-dev/brix-react/rich-editor';
```

An application that never imports the path installs and builds without the library.

Its four presets are opt-in, and three of them need packages of their own, which are optional
peers too. Install only those of the presets you give: `mentions` needs
`@tiptap/extension-mention`, `@tiptap/suggestion` and `@tiptap/pm`, with `@floating-ui/dom`, which
`@tiptap/suggestion` declares as a peer of its own; `tables` needs `@tiptap/extension-table`;
`upload` needs `@tiptap/extension-image` and `@tiptap/pm`, the first not when your `extensions`
bring a node named `image`, which then stands in for the editor's own picture. `mergeFields` needs nothing more for its
chips and its Field menu; its typed trigger (`{{`, on unless `trigger: false`) needs
`@tiptap/suggestion` and `@tiptap/pm`, with `@floating-ui/dom`, as `mentions` does. An editor given none of them loads none, and its
bundle carries none of the presets' code beyond a small bridge (the mention bridge, the presets'
types and helpers); the rest is a chunk reached by `import()` only. That holds under Vite (and
Rollup), which stands an absent optional peer in. A bundler that resolves every `import()`
specifier while it builds fails without them, even for an editor given no preset (esbuild's
bundling was tried: "Could not resolve"): there, install the five or mark them external.

A preset whose packages are missing leaves the editor without the presets, reports it with
`console.error` and calls `onPresetError`, once. The editor is then editable only when its value loses nothing
without the presets; a value that holds a mention, a table or a picture is shown read-only and
never reported back, so the next keystroke cannot save those away.

The two composers are built on the rich editor, so each has a path of its own for the same
reason and needs the same three packages. Neither brings a library of its own:

```tsx
import { ChatComposer } from '@noix-dev/brix-react/chat-composer';
import { CommentComposer } from '@noix-dev/brix-react/comment-composer';
```

The comment message, the thread and their helpers, and the conversation list, the chat stream and
a single chat message, draw no editor and are in the root barrel.

The date fields draw a calendar built on a third-party calendar library, in three packages, so
they have a path of their own too, and those packages are optional peer dependencies in the same
way:

```sh
pnpm add react-aria react-stately @internationalized/date
```

```tsx
import { DatePicker, UntilDatePicker } from '@noix-dev/brix-react/date-picker';
import { DateRangePicker } from '@noix-dev/brix-react/date-range-picker';
import { DateTimePicker } from '@noix-dev/brix-react/date-time-picker';
import { CalendarView } from '@noix-dev/brix-react/calendar-view';
import { GanttChart } from '@noix-dev/brix-react/gantt-chart';
import { MonthNavigator } from '@noix-dev/brix-react/month-navigator';
import { RecurrenceField } from '@noix-dev/brix-react/recurrence-field';
import { RuleBuilder } from '@noix-dev/brix-react/rule-builder';
import { WorkflowBuilder } from '@noix-dev/brix-react/workflow-builder';
```

An application that never imports the paths installs and builds without the library.

The QR code draws its code with a small generator, so it has a path of its own as well, and the
generator is an optional peer dependency in the same way:

```sh
pnpm add uqr
```

```tsx
import { QrCode } from '@noix-dev/brix-react/qr-code';
```

The generator is loaded in an effect when a code is first drawn, so a server render draws the
loading state. An application that never imports the path installs and builds without it.

The location map draws its tiles with a map library, behind a path of its own, and the library is
an optional peer dependency in the same way:

```sh
pnpm add leaflet
```

```tsx
import { LocationMap } from '@noix-dev/brix-react/location-map';
```

The library is loaded in an effect, so a server render draws the loading state. Its own stylesheet
is imported by the door, so there is nothing to add to your CSS. The tiles are always yours: `tileUrl`
and `attribution` are required, and brix asks no server for anything of its own.

The point map, a map of many places with a marker and a popup each, is behind its own path on the
same library and peer, and takes the same tiles:

```tsx
import { PointMap } from '@noix-dev/brix-react/point-map';
```

### Icons

The glyphs the components draw are behind `@noix-dev/brix-react/icons`, for your own markup, with
ten more for folders, drives and file types (`FolderIcon`, `DriveIcon`, `FileImageIcon` and the
rest); the root barrel does not export them. Each is a named export with no side effects, so your
bundler keeps only the glyphs you import.

```tsx
import { NavItem } from '@noix-dev/brix-react';
import { CalendarDaysIcon } from '@noix-dev/brix-react/icons';

<NavItem to="/bookings" icon={<CalendarDaysIcon />}>
  Bookings
</NavItem>;
```

Each glyph is an inline SVG on a 24 by 24 grid with a 2px `currentColor` stroke, round caps and
joins and no fill, except where its own docblock names a deviation (`BoldIcon`'s 2.4 stroke, the
filled dots of `ListIcon` and `MailDotIcon`); it is `aria-hidden` and `size-4` unless a `className`
says otherwise, and your props win. A navigation row draws the svg at 15px in an open column and
16px in the rail, and the phone tab bar at 20px, whatever `className` it carries, so an icon of your
own matches when it keeps the same grid, stroke, caps and joins. The component reference lists every
glyph under "Icons".

## What is exported today

- `cn`: joins class lists and lets the last utility of a kind win.
- `UiLabelsProvider` and `useUiLabels`: the label contract for a subtree, see "Wording" below.
- `UiLanguageProvider` and `useUiLanguage`: the language for a subtree, see "The language" below.
- `useToasts`: the live toasts from the core store.
- `LinkDoorProvider`, with the types `LinkDoor`, `LinkAddressProp` and `LinkTarget`: the link door,
  see "Links through your router" below.
- `PortalTargetProvider` and `usePortalTarget`, with the types `PortalTarget` and `PortalRotation`:
  where the overlays are drawn, see "Where overlays are drawn" below.
- `createUpdateCheck` and `UPDATE_POLL_MS`, with the types `UpdateCheck` and `UpdateCheckOptions`:
  the polling store behind `UpdateNotice`, see "Showing `UpdateNotice`" below.

## Component families

Prop types are not exported by name; take them with `ComponentProps<typeof Combobox>`.

<!-- The first code span of each bullet is a family, in PascalCase. `src/entry.test.ts` reads
     this list and requires it to equal the families of the reference application's facts. -->

- `Badge`, with `badgeVariants`, `toneClasses`, `stateToneClasses`, `stateToneDotClasses` and the
  types `BadgeVariants`, `Tone`, `StateTone`, `BadgeTone` and `CustomTone`: a small label. `tone`
  names a state (`neutral`, `info`, `success`, `warning`, `danger`: `neutral` is `--foreground` on
  `--muted`, the others 10% washes of their role; each a gated pair) or a consumer's own `{ wash, ink }` pair of custom property names; `dot` adds a 6px
  decorative dot; `hue` is one of eight hue tones for a label that is a category.
- `BuildStamp`: which build is on screen, as one small line for the foot of a navigation. `version`
  and `commit` come in as props; with no `version` the line says DEV, and the tooltip comes from
  the label contract.
- `StatusDot`, with the type `StatusDotTone`: a small dot in a semantic tone beside a `label`, for
  the state of something the application depends on. The words carry the state: every tone but
  `success` prints its word after the label ("Server down"), `success` gives it to a screen reader
  only, and `neutral` is a hollow ring. `state` replaces the word; `title` adds a tooltip and makes
  the item a tab stop. Nothing animates and nothing is announced.
- `Presence`, the family of `Avatar`, `PresenceChip` and `AvatarGroup`, with the types `Presence`
  and `AvatarGroupPerson`: a person's round face (`name`, `src`, `initials`, `size` `xs` to `lg`) with
  a badge for `presence` (`available`, `busy`, `meeting`, `away`, `do-not-disturb`, `unknown`;
  `hidden` draws no badge), cut out round the badge so it reads on any ground; a chip that says the
  state in words, with an optional `until` time, a pencil for `manual`, and a face and `name` before
  it; and a stack of faces with a counter of the rest, or with `summary` a printed sentence. The
  words carry the state: the face is named by the person and the state, the chip prints it, and a
  `title` makes the chip a tab stop with a tooltip.
- `Keycap`: a keyboard shortcut drawn as one key cap per key, with a plus between them.
- `QrCode`, from `@noix-dev/brix-react/qr-code` (see "Families behind their own path" above): a
  QR code of `value`, named by `label`, on a white plate of `size` (128, 160 or 200 pixels) at the
  error-correction `level` (`M` by default). The code is dark on white in every theme and both
  modes, with its quiet zone inside the plate. While the generator loads it draws a skeleton, and
  a value it cannot draw says so in words: too long for a code, or the code could not be drawn.
  `placeholder="themed"` draws those states on a dashed ground in the theme's colours instead of
  the plate.
- `Prose`: a container that draws stored text (rendered Markdown, a description kept as HTML)
  as the rich editor draws it, from `children` or `dangerouslySetInnerHTML` on `Prose` itself. It
  does not sanitise. In stored HTML each table scrolls in a box of its own; a table given as a
  child goes in a `ProseTable`, its box, because `Prose` moves no node React placed. A block that
  overflows is a named focus stop, and `headingOffset` moves every heading's level without
  replacing it.
- `Chip`: a small rounded label in three kinds. `static` and `removable` take one of the five
  semantic tones (`tone`); a removable chip has a remove button that asks through `onRemove` and
  hands focus on to its neighbour when it goes; `toggle` is a filter button with `pressed`,
  `defaultPressed` and `onPressedChange`. `locked` draws a lock, no remove button and a reason for
  assistive technology.
- `Copy`: `CopyButton`, `CopyField` and `CodeSnippet`, which copy a value and say so for two
  seconds. The button's name never changes; the tick, a polite announcement and (icon-only) a
  tooltip say "Copied". The field is read-only and monospace, and can be `masked` (a reveal toggle;
  the value stays out of the document until shown) or `once` (a warning strip). The snippet sits on
  the code surface. When the clipboard refuses, the field and snippet select their text and hint
  at the keys. The field's `display` draws the value another way, in groups for reading
  (`groupText(value, 4)` from `@noix-dev/brix-core`), while the button, and copying the whole drawn
  value, write the plain `value`.
- `ChangeDiff`: what a field was and what it is now, a real `dl` from `changes` of `ChangeEntry`
  (`field`, `before`, `after`, `list` of `kept`, `removed` and `added`, `key`). The old value is
  struck through and an arrow, hidden "from" and "to" words and the word "empty" carry the rest, so
  no colour is needed. An unchanged entry is not drawn, and nothing at all when none is left.
  `layout="inline"` is for a table cell, `limit` counts the drawn entries ("and 2 more"), a long
  value is cut to two lines with Show more, and `before` and `after` are render props.
- `DiffView`: two versions of a text line by line on the code surface, from `before` and `after`
  (the line diff is computed in core) or a prepared unified `diff`. Removed and added lines sit on a
  wash, the marker in the text carries a hidden "removed" or "added", and runs of unchanged lines
  fold to a row that opens them (`context`). `layout` (`unified` or `split`, with `onLayoutChange`
  and `defaultLayout`) falls back to unified under 40rem; `visibleLines` and `maxLines` bound what
  is drawn; `toolbar` and `lineNumbers` hide the switch and the gutters.
- `JsonViewer`: a parsed `value` on the code surface in the code editor's colours, with a fold on
  every non-empty object and array (`initiallyCollapsed`, paths or a depth) and per-line copy value
  and copy path buttons (`copyable`). `maskedPaths` (with `*` for any one key or index) and
  `isMasked` name values that are never drawn, and no line above a masked value offers Copy value.
  A path is written `labour["rate.eur"].0`; `lineNumbers` hides the gutter.
- `LogViewer`: a log on the code surface from `lines` of `LogLine` (a string, `{ text, tone,
timestamp }` or `{ kind: 'heading', text, timestamp }`), append-only. It follows the newest line
  (`follow`, `onFollowChange`, `defaultFollow`) until the reader scrolls up, and a Jump to latest
  pill counts what arrived since. A tone draws the line in a syntax role; the level word is the
  line's text. Search walks the hits with Enter, copy all and download write the plain text, `ansi`
  decodes colour codes, and above 2 000 lines only the rows in view are mounted. `line` draws a
  line's text and must stay one line high.
- `DescriptionList`: label and value facts as a real `dl`, from `items` of `DescriptionItem`
  (`label`, `value`, `copy`, `copyValue`, `key`). `layout="stacked"` (the default, with `columns` 1 to
  3 by container width) takes the page density rules; `layout="columns"` puts the label left and
  falls back to stacked under 22rem. An empty value reads "Not set"; a value that is cut is a tab
  stop with its full text in a tooltip; `value` is a render prop that replaces the drawn value.
- `Tooltip`: a short hint for a control that takes focus. It opens after 500 ms of hover (`delay`) and
  at once on keyboard focus, with no wait for a neighbour within 300 ms of the last one closing, and
  closes on Escape without closing the dialog that holds the trigger. It describes the trigger by
  default (`as="description"`), or names it (`as="label"`). It is drawn in `body`, inverted, above
  every other layer, and never holds an action.
- `Callout`: a notice in the five state tones (`neutral`, `info`, `success`, `warning`, `danger`)
  in two shapes, a rounded `inline` box and a full-width `banner` strip. Glyph, `title`, body,
  `actions` and a `dismissible` control are each optional; the family has no role of its own and
  holds no dismissed state, so a live region and `onDismiss` are the caller's.
- `Disclosure`: a row that opens a panel below it. A `button` with `aria-expanded` and a panel
  drawn only while open, a caret that leads the row, an `end` for a count or a badge, `titleAs` to
  wrap the button in a heading, and `open`, `defaultOpen` and `onOpenChange`. When the panel closes
  around the focus, the focus goes to the row.
- `EmptyState`, `Skeleton`, `SkeletonGroup`: the block for "there is nothing to show here" in five
  variants (`empty`, `no-results`, `error`, `no-access`, `not-found`) and two sizes (`block`,
  `page`), with the glyph, the words and the tone of each; "Reset filters" and "Try again" are
  drawn when `onReset` or `onRetry` is given. Loading is a `Skeleton` (a line, a block or a circle,
  hidden from assistive technology) and one `SkeletonGroup` announces it once.
- `RelativeTime`: a moment worded against the clock in a `<time>` element ("5 min. ago",
  "yesterday", "in 2 hr."), kept current on one timer shared by every instance. The wording is the
  browser's (`Intl`), the exact time is in a tooltip and is the element's description, and
  `absoluteAfter` switches to a date past a distance. `now` stops the clock; `focusable={false}`
  drops the tab stop. Its helpers `formatRelativeTime`, `relativeTimeCadenceMs`,
  `relativeTimeRefreshMs` and `subscribeRelativeTimeClock` are in `@noix-dev/brix-core`.
- `Breadcrumbs`, with the type `BreadcrumbItem`: the trail to the page you are on, a `nav` named
  "Breadcrumb" over an ordered list. The last entry is the current page and no link. A crumb with
  `to` goes through the link door, else is a plain anchor; `onNavigate(to, event)` is called for a
  primary press without modifier keys, and the application cancels the event and routes. `maxItems` and the width fold the middle
  into a "…" button that opens a menu of links.
- `Stepper`, with the types `StepperStep` and `StepperState`: an ordered list of steps and where you
  are in it, drawn vertical, horizontal or compact (a count and a bar, also below `compactBelow`
  pixels). The caller sets each step's state: done, current, upcoming or error. With `onStepSelect`
  the label of a done or error step is a button; without it nothing takes focus.
- `SegmentedBar`, with the type `BarSegment`: one bar split into ordered parts, drawn in HTML, with
  a legend that holds each part's value and share. Each part grows by its `value` with a 4px
  minimum; a part at 0 is left out of the bar and kept in the legend. The shares add up to exactly
  100 % and print with at most one decimal. `palette` is `series` (the five series roles) or
  `steps` (`--primary` at five strengths), and a segment's `role` overrides either. `label` and
  `total` draw a head, `unit` and `format` write the values, `size` is `sm` (10px) or `md` (14px).
  With `legend={false}` the bar is an image named by its parts. It does not use the chart library.
- `PieChart`, with the types `PieSlice` and `PieCentre`: a pie, or a donut with `hole`, drawn in
  SVG, with a legend and a data table behind the drawing. At most five parts take a series colour;
  past `maxCategories` marks (6, "Other" counted) the rest fold into a hatched "Other", and a part
  at 0 or under is left out and said in the summary. One tab stop: the arrows move between the
  slices and clamp, Home and End reach the ends, Escape lets go, and Enter or a click calls
  `onSlicePress` where it is given. `table="toggle"` adds a Chart and Table choice, `printTable`
  prints the table, `loading`, `error` and `onRetry` draw the states, and `centre` replaces the
  hole's words. It does not use the chart library.
- `TreemapChart` and `SunburstChart`, with the type `ShareNode`: the shares of a `root` tree, one
  level at a time, drawn in SVG with a data table behind the drawing. The treemap draws the shown
  level's tiles largest first, each in its group's 10% tint with a start edge, its name and value
  where they fit; `colourBy="value"` draws them on the sequential scale with no words. The sunburst
  draws two rings round a hole that names the shown part, with a legend of the inner ring. Past
  `maxCategories` marks (6) a level folds into a hatched "Other". A part with children goes into
  them when pressed (`path`, `onPathChange`, `defaultPath`); the treemap's trail and the drilled
  sunburst's centre go back up. One tab stop, the tree view's keys: ArrowUp and ArrowDown walk the
  marks and clamp, ArrowRight goes in, ArrowLeft goes up, type-ahead finds a name, and Enter on a
  leaf calls `onTilePress` or `onArcPress` where it is given. It does not use the chart library.
- `CalendarHeatmap` and `MatrixHeatmap`, with the types `CalendarHeatmapDays` and
  `HeatmapCategory`: a number per day from `start` to `end`, as weeks of weekdays, or per row and
  column, drawn in SVG on a card box in the four steps of the sequential scale above a muted zero,
  `null` hatched as no data, with a key and a data table behind the drawing. `thresholds` sets the
  steps, and `showValues` prints a matrix's values on card plates. One tab stop: the arrows move a
  cell and clamp, Escape lets go, and Enter or a click calls `onDayPress` or `onCellPress` where it
  is given. `table="toggle"`, `printTable`, `loading`, `error` and `onRetry` as on the pie chart.
- `SankeyChart`, with the types `SankeyNode`, `SankeyLink` and `SankeyGroup`: where a flow goes, as
  nodes in columns joined by bands as wide as their flow, drawn in SVG with a data table of the
  links behind the drawing. A node stands in the column of its longest path from a source; a link
  that would close a loop is left out and said in the summary. At most five groups take a series
  colour and the rest fold into a hatched "Other"; a group's `role` names its own. One tab stop: the
  arrows move within a column and to the nearest node of the next, and clamp, Home and End reach a
  column's ends, Escape lets go, and Enter or a click calls `onNodePress` where it is given.
  `table="toggle"`, `printTable`, `loading`, `error` and `onRetry` as on the pie chart.
- `RadarChart`, with the types `RadarAxis` and `RadarSeries`: series of values over three or more
  axes, drawn in SVG, each a 2px closed line in a casing of the card over its 10% tint, with a
  point of the series' shape at every axis. At most five series are drawn, on one scale from 0 to
  the largest `max`, and the readout reads a value against its axis's own top. One tab stop: the
  arrows move between the axes and clamp, Home and End reach the ends, and Escape lets go. The
  legend's toggles hide a series (`hiddenSeries`, `onHiddenSeriesChange`, `defaultHiddenSeries`).
  `table="toggle"`, `printTable`, `loading`, `error` and `onRetry` as on `PieChart`. It does not
  use the chart library.
- `BoxPlot` and `Histogram`, with the type `BoxPlotGroup`: how the values of each group spread, a
  box from the first to the third quartile with its median, whiskers within 1.5 times the box and
  hollow outliers, from `values` or the caller's `summary`, a column per group or a row with
  `orientation="horizontal"`; and how many values fall in each bin, of a round width by default, a
  count or given edges with `bins`. Drawn in SVG at the box's width. One tab stop: the arrows move
  along the marks in the reading direction and clamp, Home and End reach the ends, and Escape lets
  go. `table="toggle"`, `printTable`, `loading`, `error` and `onRetry` as on the pie chart.
- `FunnelChart`, with the type `FunnelStep`: how many reach each step of a sequence, a row per
  step with its name, a bar centred as wide as its share of the largest step, a band down from the
  bar before, and its value with its share of the step before. Under 480px the words stand above a
  bar from the inline start. One tab stop: ArrowUp and ArrowDown move along the steps and clamp,
  Home and End reach the ends, Escape lets go, and Enter or a click calls `onStepPress` where it is
  given. `table="toggle"`, `printTable`, `loading`, `error` and `onRetry` as on the pie chart.
- `WaterfallChart`, with the type `WaterfallStep`: how a total is built up step by step. A change
  floats from the running total, a rise in the success colour and a fall in the destructive one,
  each with its sign and a ▲ or ▼, and a `total` step stands from zero in the foreground colour,
  with a legend naming the three. Under 480px the steps are rows. One tab stop: ArrowLeft and
  ArrowRight move in the reading direction and clamp, Home and End reach the ends, Escape lets go;
  the readout gives the change and the running total. `table="toggle"`, `printTable`, `loading`,
  `error` and `onRetry` as on the pie chart.
- `Meter` and `MeterList`, with the type `MeterItem`: one horizontal bar for a value out of a
  `max` (100 by default), with a `label` and a readout of the value and its share, drawn in HTML,
  and the same bar option by option for results counted per option. The track is `role="meter"`,
  named by the label (or by `aria-label`), with the value and the share as its value text whatever
  `readout` shows (`both`, `value`, `share`, `none`). Above the maximum the bar is full and the true
  value is written. The fill is `--primary`, a state `tone`, or a custom property `role` such as
  `--series-2`; `size` is `md` (8px) or `sm` (4px). A list's shares are of the sum (adding up to
  exactly 100 %) or of `outOf`, its `layout` is `stacked` or `inline` (aligned columns, stacked
  again in a narrow container), and `markLeading` marks the options with the highest count.
- `ProgressBar`: a bar for work that is under way, determinate (`value` out of `max`) or
  indeterminate (no value, a sweep that stands still under reduced motion). The track is
  `role="progressbar"`, named by `label` (or by `aria-label` or `aria-labelledby`), with the whole
  percent as `aria-valuenow` and the caller's `readout` and `share` as its value text. The readout
  sits after the label, after the bar (`readoutPosition="end"`) or nowhere; `detail` is a second
  line, `tone` a state fill, `size` is `md` or `sm`, and `announce` speaks each quarter and the end.
- `TaskList` and `TaskTray`, with the type `TaskItem`: the background work an application runs.
  The list draws a row per task with its name, its state word and the caller's `readout`, a
  `ProgressBar` and the current item or its error. A row's actions follow its state (Cancel, Pause,
  Resume, Try again, Open, Remove) and are drawn only for their callback; the head offers Cancel all
  and Clear finished the same way. `grouped` draws the rows by state, failed first, each group
  capped at `groupLimit` with a Show all button (`expanded`); the status line says outcomes only,
  and `clearDoneAfter` removes a done task. The tray is the status-bar summary of the same work, a
  button that opens a `TaskList` above it and takes all its props: it reads the caller's `summary`
  or "{count} running", draws a small bar (`summaryValue`, 0 to 1, else indeterminate, and full in
  the outcome's tone when nothing is left) and the failure count as a solid badge; `persistent`
  keeps it drawn with no tasks, `open`, `defaultOpen` and `onOpenChange` hold the panel, and while
  the panel is shut it speaks the outcomes.
- `SaveBar`: the docked bar at a form's foot, by `state` (`dirty`, `saving`, `saved` for `savedFor` ms,
  `error` with its reason): Discard (`onDiscard`), and Save, Save and close and Try again as submits
  named `intent`. The polite status line is always mounted.
- `SelectionBar`: what is selected in any view, in the place of the view's toolbar (`children`), which
  keeps its height and its state and cannot be reached meanwhile. It draws the `count` (of `total`),
  Clear (`onClear`), "Select all" where `onSelectAll` is given, and `actions`, the row actions' type;
  what does not fit is folded into "More actions", and an action that is `busy` keeps its focus. Below
  `dockBelow` (`sm`) it is one line at the foot of the window. `returnFocus` is the collection the
  focus goes to when the bar leaves with it.
- `TileGrid`: a collection as tiles, a picture (`renderPreview`) and two lines (`tileTitle`,
  `tileSecondary`) each, with the data table's prop names. A press opens (`rowHref`,
  `onRowActivate`), the box, Ctrl or Cmd, Shift and Space choose (`selectedKeys`), `groupKey` heads
  runs of tiles, `rowDraggable` and `canDrop` carry and take drags, and `virtual` draws only the
  lines in view. What is chosen is said by a `SelectionBar` beside it, which the caller composes.
- `SectionNav`, with the type `SectionNavEntry`: links to the sections of one long page, marking
  the section in view with `aria-current="location"`. The sections are data (`{ id, label, badge?
}`); following a link scrolls there, focuses the section's heading and replaces the hash.
  `current`, `defaultCurrent` and `onCurrentChange` follow the section in view; below `narrowBelow`
  (`lg`) it is one button that opens a menu of the sections.
- `DetailLayout`: a record page's two columns, a 200px `nav` column (a `SectionNav`, or facts) that
  sticks under the frame's bar beside the main column (`children`). Below `stackBelow` (`lg`) the
  two stack, the column first; give the section nav the same breakpoint.
- `PageHeader`: the head of a record or settings page, a real `h1` (`titleAs`) with `badges` beside
  it but outside it, a `description`, `actions` and `tabs`, and a back link to `backTo` with the words
  `backLabel`, which the link door or `onNavigate(to, event)` routes. It keeps the page-density hooks.
- `SettingsRow` and `SettingsCard`: a setting's label and hint beside its control and an error under
  it, `children(field)` taking the wiring (`attrs`, and `labelId` for a switch); a card of rows under
  a heading, unclipped so that a `SaveBar` in its `footer` can stick.
- `Sparkline`: a word-sized trend line with no axes, drawn as plain SVG from a list of numbers in
  which `null` is a gap. Its size is its box (`className="h-5 w-24"`), `color` names a custom
  property (default `--series-1`), and it is named by `label` plus a summary it computes, or hidden
  with `decorative`. It does not use the chart library.
- `BlockingScreen`: the screen that stops the reader when the application cannot go on. As a page
  (`mode="page"`, the default) it replaces the page with a `main` and an `h1`; as an overlay
  (`mode="overlay"`) it covers a page that is still there on the top layer, an `alertdialog` with
  no Escape that holds everything under it inert and the focus inside. A tile in `tone` or a
  `logo`, `title`, `message`, a `status` line that is never live, an `action` the spinner replaces
  while `busy`, and `announce`, said through a polite status that outlives the overlay (`open`).
  `createReachability` in `@noix-dev/brix-core` is the store it is wired to.
- `Spinner`: a small turning arc in the surrounding ink, always hidden from a screen reader, in two
  sizes (`sm` and `default`). Given `children` ("Saving…") the arc and the words are a `status`
  line; `children` that render nothing draw the region alone, so the words can arrive in it.
- `StatTile` and `StatSummary`, with the types `StatTileTrend` and `StatTileState`: a number with its
  label as one fact, an optional unit, trend badge, state badge and detail line, and a `chart` node
  (a decorative `Sparkline`) in the tile size. `onPress` makes the tile a button, `to` a link (through
  the link door, or `onNavigate`); loading and error are states of their own, and `onRetry` draws a retry
  button on a tile that is not itself a control. `StatSummary` is the card-less strip for the
  `summary` size.
- `TimerChip`, with the type `TimerChipState`: a chip with a running clock for a piece of work, with
  pause and stop. The caller owns `state` (`idle`, `running`, `paused`), `startedAt` and `elapsed`;
  the shown time is derived from the clock, never from counted ticks, and the one-second interval
  stops in a hidden tab. A control is drawn only when its callback (`onStart`, `onPause`, `onResume`,
  `onStop`) is given; `to` makes the label a link, through the link door or `onNavigate`. `stopping` draws
  a stop that takes time (a spinner that refuses a second press) and `stopHint` says what stopping does, in
  stop's tooltip and its description. `timerElapsedMs` and
  `formatTimerElapsed` are in `@noix-dev/brix-core`.
- `Timeline` and `TimelineEntry`: what happened to a record, from `items` of `TimelineItem`
  (`id`, `at`, `actor`, `text`, `tone`, `avatar`, `transition`, `body`), in the caller's order and
  never sorted, grouped by day under a heading each ("Today", "Yesterday", the long date). The
  marker is a glyph from the `icon` render prop on the tone's wash, an avatar or a dot; `action`
  and `body` replace the plain text. `density="compact"` draws one line per entry with a dot.
  `hasMore`, `loadingMore` and `onLoadMore` page older entries, `loading` draws skeletons and
  `empty` replaces the empty state. `TimelineEntry` draws one entry as a `div` anywhere else.
  `timelineDays` and `timelineDayHeading` are in `@noix-dev/brix-core`.
- `Card`, with `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent` and
  `CardFooter`, and `cardTitleVariants` with the type `CardTitleVariants`: a surface of seven
  parts that compose, in two sizes.
  `CardTitle` is a `div` unless `as` names a heading (`h1` to `h6`); choose the level your page's
  outline needs.
- `Button`, with `buttonVariants` and the type `ButtonVariants`: seven variants and nine sizes.
  `loading` makes it busy: a leading spinner (on an icon size, in the glyph's place), presses and
  the keys a trigger opens on ignored, so a busy trigger opens nothing, focus and full strength
  kept.
  `asChild` draws the single child element as the button, and `as` names another element.
- `FormField`, with the type `FormFieldLabelVariant`: a label and its control as one unit.
  `children` is a function that receives `{ id, describedBy }`, and the control must set both
  `id` and `aria-describedby`. `note` is a hint announced with the control, `error` an alert,
  and `labelVariant="caps"` the small uppercase label.
- `Input`: a text field in two geometries, `default` and `lg`. `value`, `defaultValue` and
  `onValueChange` hold its text; every other `input` prop passes through.
- `Label`: the text that names a control, a real `label` element. `htmlFor` points it at the
  control, `as` draws another element, and a double click on it does not select its text.
- `Textarea`, with `LimitedTextarea`, `TextLimitCounter`, `textLength`, `textLimitFieldClass`,
  `textLimitState` and the type `TextLimitState`: a multi-line field that holds its text through
  `value`, `defaultValue` and `onValueChange`, and a limited one that shows how far a text is
  from its limit without cutting it. The counter is wired to the field as its description.
- `SegmentedChoice`, with the type `SegmentedOption`: one of a few options, all of them visible,
  as a radio group. `value`, `defaultValue` and `onValueChange` hold the choice. Tab lands on the
  chosen option once, the arrow keys move and choose, wrapping at the ends, and Home and End jump.
- `RadioGroup` and `ChoiceCards`, with the type `RadioOption` (`value`, `label`, `description`,
  `disabled`, `reason`, and `badge` for the cards): one of a few options as a list of filled
  circles, or as cards with a title, a sentence, an info badge and a glyph (`icon`). `value`,
  `defaultValue` and `onValueChange` hold the choice; `groupLabel` names the group, `required`
  and `aria-invalid` mark it, and `name` writes the value into a hidden input for a native form.
  Tab lands on the chosen option once, the arrow keys move and choose and wrap, Home and End jump,
  Space chooses and Enter does nothing. A disabled option is skipped and its `reason` is read with it.
- `SortableList`, with the type `SortableItem` (`id`, `label`, `fixed`, `note`): a list a person
  puts in order. `items` in, the new order out through `onReorder`; `renderItem` draws a row's
  content. On a handle Space or Enter picks an item up, the arrow keys, Home and End move it,
  Space or Enter drops it and Escape puts it back without closing a dialog or panel around it.
  `moveButtons` adds a move-up and a move-down button per row. A pointer drags a row by its handle.
- `SortableTree`, with the types `SortableTreeNode`, `SortableTreeAction`, `SortableTreeMoveRequest`,
  `SortableTreeMoveAnswer` and `SortableTreeRowEndProps`: a tree on a page or in a card whose rows
  a person reorders and moves under any other row, a row with no children yet included. `rows`
  are given flat, each naming its parent by `parentKey`; `open` and `selected` follow the prop
  translation (`onOpenChange`, `defaultOpen`, `onSelectedChange`, `defaultSelected`). Space on a
  row lifts it, the arrow keys carry it through the places and into the row above, Space or Enter
  drops it and Escape puts it back; a pointer drags it by its handle, the middle half of a row
  taking it in. Every drop that moves asks `onMove`, whose answer keeps (`true` or nothing), puts
  back (`false`), refuses with a reason drawn under the tree (a string) or is waited for (a
  promise). `actions(row)` draws a row's buttons and its menu; `empty` and `rowEnd` replace the
  empty line and add to a row's end. It is in the barrel.
- `TreeDiagram`, with the types `TreeDiagramNode`, `TreeDiagramTone`, `TreeDiagramAction`,
  `TreeDiagramMoveRequest`, `TreeDiagramMoveAnswer` and `TreeDiagramNodeSlotProps`: a tree drawn as
  a diagram, an organisation chart or a breakdown. `nodes` are given flat, each naming its parent
  by `parentKey`, and laid out by core's tidy tree (`orientation`: `down`, `up`, `across`,
  `across-reverse`) as cards or pills (`template`), joined by connectors. `open`, `selected`,
  `root`, `query` and `zoom` follow the prop translation. The tree view's keys walk it, Space
  selects, Enter calls `onNodeOpen`; the filter hides what it does not find; `onLoad` loads an
  `unloaded` branch; `onMove` answers a move as `SortableTree`'s does. Below `compactBelow` it is
  an indented outline. It is in the barrel.
- `NetworkGraph`, with the types `GraphDocument`, `GraphNode`, `GraphEdge`, `GraphPosition`,
  `GraphView`, `GraphChange` and `GraphLoadReport`: a network of free nodes and links, read. `value`
  is the document, never written; a node with a stored position is drawn there and core's seeded
  `force` or `layered` layout places the rest. `selected`, `path` and `query` follow the prop
  translation. One tab stop: an arrow goes to the nearest node within 45 degrees, Enter or Space
  selects and calls `onNodePress`, and the menu draws a path or shows a node's neighbours;
  `onLoadReport` names what is drawn nowhere, and a visually hidden table holds the graph. It is in
  the barrel.
- `Board`, with the types `BoardColumn`, `BoardCard`, `BoardMove` and `BoardMoveAnswer`: columns of
  cards a person moves. `columns` and `cards` in; every drop that changes a card's place asks
  `onMove`, which moves the card in the caller's data or returns a reason that refuses it.
  `renderCard` draws a card's content, `onCardOpen` is Enter or a press on a card, `collapsible`
  folds a column to a strip (`collapsed`, `defaultCollapsed`, `onCollapsedChange`). Space picks a
  card up, the arrow keys carry it, Space or Enter drops it and Escape puts it back. A pointer
  drags a card by any part of it but a control inside it.
- `DashboardGrid`: widgets a person arranges on a column grid with a fixed row height, each
  placed in cells (core's `DashboardItem`: `id`, `label`, `x`, `y`, `w`, `h` and optional size
  limits). `value`, `defaultValue` and `onValueChange` hold the layout; `item` draws a widget's
  content, `chrome` the caller's controls in a widget's edit strip and `empty` an empty grid.
  `editing` draws the guides, the strips and a move and a resize handle per widget. On a handle
  Space or Enter picks up, the arrow keys move a cell or change the size, pushing down what is in
  the way, Space or Enter drops and Escape puts everything back; a pointer drags either handle the same
  way. `onMove` and `onResize` follow `onValueChange`. Below `collapseBelow` of its own width the grid is one column, and the handles
  are not drawn. `strip="over"` lays a widget's edit strip over its first 32px, with the widget's
  label in it, for widgets one row high. `compact="vertical"` closes the gaps between the widgets, at rest, while one is
  carried and after a drop.
- `RepeatableRows` and `KeyValueRows`, with the types `RepeatableRowsColumn`, `RepeatableRowsField`,
  `RepeatableRowsParse`, `RowErrors` and `KeyValueRow`: rows a person adds and removes.
  `RepeatableRows` draws the caller's controls through `renderRow(row, { index, update, field })`,
  where `field(key)` gives a control its id, its name and its error wiring; `KeyValueRows` is the
  built-in name and value pair, with a `textView` of `name=value` lines. `min`, `max`, `validate`,
  `keepEmpty` and `reorder` are shared; the value is `value`, `defaultValue` and `onValueChange`.
- `Rating`: a row of stars, one to `stars` given or none yet. `value`, `defaultValue` and
  `onValueChange` hold the score, and `null` is none. Editable it is one tab stop, a slider the
  arrow keys, Home, End, Backspace and Delete step; `readonly` makes it a static image. `icon`
  draws your own glyph.
- `Slider`: a number in a range on a track, one thumb for a `number` and two for a
  `[number, number]`, which meet and never pass. `value`, `defaultValue` and `onValueChange` hold
  it, in the shape given; `onCommit` reports it when a drag or a key press ends. `min`, `max` and
  `step` bound it, `format` writes it with its unit, `marker` draws a value of note with a caption,
  and `ticks` a tick per step. Inside a `FormField` the value is drawn at the end of the label's
  line; `hideValue` and `hideBounds` leave out the value and the end labels.
- `Checkbox`: one box for a yes-or-no answer. `value` (`true`, `false` or `'indeterminate'`),
  `defaultValue` and `onValueChange` hold it; a press always reports a plain boolean, also from
  the half-ticked state, which is display only. `check` and `indeterminate` draw your own glyphs.
- `Switch`: an on-or-off setting for one boolean. `value`, `defaultValue` and `onValueChange` hold
  it; `size` is `default` or `sm`. A wrapping `<label>` or a `<label for>` toggles it.
  `SwitchField` puts it in a row with its `label` and an optional `description`, both of which
  toggle it; `className` and `style` land on the row and every other prop on the switch.
- `Tabs`: a tab bar with one panel per tab. `items` lists the tabs (`value`, `label`, optional
  `count` and `tag`); `value`, `defaultValue` and `onValueChange` hold the active one, and `panels`
  maps each item's `value` to its content. `variant` is `underline` or `pill`, `listLabel` names
  the bar, and `forceMount` keeps every panel in the page. The arrow keys wrap at the ends and
  select; Home and End jump.
- `PopoverPanel`: the shell a dropdown hangs on. `trigger` takes ONE element, which is the anchor
  and the trigger at once, and `panel` takes the content; `open`, `defaultOpen` and `onOpenChange`
  hold the state, `disabled` keeps it shut, and `side`, `align` and `sideOffset` place it. The
  panel is non-modal, named by its trigger, closes on Escape or a press outside and hands focus
  back. The trigger's `aria-expanded`, `aria-controls` and `data-state` are the shell's: a child
  cannot overwrite them.
- `Dialog`, with `DialogSurface`, `TOAST_HOST_ATTRIBUTE`, `DIALOG_SIZES`, `DEFAULT_DIALOG_SIZE`,
  `DIALOG_EDGES`, `DEFAULT_DIALOG_EDGE`, `edgeTakesWidth` and the types `DialogSize` and
  `DialogEdge`: a modal panel over a scrim. `open`, `defaultOpen` and `onOpenChange` hold the
  state; `title`, `description`, `footer` and `closeIcon` take a string or a node, the body is
  `children`. `persistent` holds it open against Escape and a press outside, `hideClose` drops
  the cross, `size` names the width and `edge` draws it from a side, the top or the bottom.
  Focus goes back to whatever held it when it opened, or to a menu's trigger when that was a row
  of the menu and has left the page, and a press inside a toast host does not close it. While
  a picker inside it holds its list or panel open, a press on the scrim closes the picker alone.
  `DialogSurface` is the same panel with no chrome, named by `label`. On a phone, `sheet` draws it
  as a bottom sheet with a handle above the header, and `sheetHandle={false}` leaves the handle
  out.
- `ConfirmDialog`: the one question asked before something that is hard to take back. `open`,
  `defaultOpen` and `onOpenChange` hold the state; `title` is the question, `subject`,
  `description` and `warning` say what is acted on and what follows, `tone="danger"` makes it an
  alert dialog with a destructive button, and `confirmLabel` and `cancelLabel` replace the
  contract's wording. The confirming button calls `onConfirm` once per press, drops a second
  press within half a second of one that reported (a double click reports once), and does not
  close the dialog: the caller does, and `error` shows a refusal in place. While `busy` both
  buttons are locked and Escape and a press outside do nothing, and `progress` draws a line
  under the text: a fraction from 0 to 1 is a measured bar (clamped), `null` or `NaN` an
  indeterminate one, `undefined` no line, and `progressLabel` ("12 of 38") goes under it. While
  `pending`, what confirming affects is still being looked up: the confirm button is held and says
  why (`pendingLabel` words it) and a placeholder stands in the warning's place. Focus starts on
  Cancel.
- `ImageCropDialog`, from `@noix-dev/brix-react/image-crop-dialog` (see "Families behind their
  own path" above), with the types `ImageCropDialogLabels`, `CropRatio`, `CropRect`,
  `CropResult`, `CropSelection`, `CropVariant` and `Quarter`: crops one image in a dialog.
  `open` and `src` show it; `aspectRatio` fixes the frame, and `variants` crops several named
  shapes from the one picture, with `CropSelection`s to start from. Apply calls
  `onApply(file, crops)` with the encoded `File` (`outputType`, JPEG by default) and, with
  variants, one `CropResult` per variant; Cancel, Escape and the close button call `onCancel`.
  Neither closes the dialog: the caller does. `labels` replaces the contract's wording, and
  eight node props replace the glyphs.
- `ImageUpload`, from `@noix-dev/brix-react/image-upload` (see "Families behind their own
  path" above), with the type `ImageUploadLabels`: pick an image or a PDF, crop it, and hand both
  the crop and the original on. It is controlled: `hasFile`, `previewUrl` and `recropUrl` say
  what is stored. A picked file calls `onSelect({ cropped, original, crops })`, a re-crop of the
  stored picture `onRecrop({ cropped, crops })`, and the remove button `onRemove`; `crops` is
  there only with `variants`. `allowOriginal` offers Use as is on a fresh pick, which answers with
  the picked file itself as both `cropped` and `original`. `initialCoverage` says how much of the
  picture the crop box opens on, 0.85 by default and 1 for all of it. `convertPdf` turns a PDF into an image first, and its failure
  calls `onError(message)`. `round` draws the dropzone and the thumbnail circular without
  touching the crop, and `labels` replaces the wording of the whole chain.
- `Chart`: `BarChart` and `StackedBarChart`, from `@noix-dev/brix-react/chart` (see "Families
  behind their own path" above), with `SERIES_ROLES`, the five series role names in order. A bar
  chart takes `labels` and `values`; a stacked chart takes `labels` and `datasets` (a `label`,
  one value per column and an optional `color`), and each series without a `color` takes the
  series role at its own position, so a sixth needs a role of its own and one without is
  refused. Every colour is a role named as the custom property (`color`, `--primary` by default),
  read from the stylesheet as the chart renders and again whenever the appearance changes through
  `@noix-dev/brix-core`; a role no theme declares throws from the render, naming it, and without an
  error boundary around the chart React removes the whole tree. `ground` (`--card` by default) is
  what the grid is composited over, `valueSuffix` follows a value in the tooltip and `locale`
  groups the numbers; `formatValue` writes a value instead, on the value axis, in the tooltip and
  in the description. `label` names the canvas and `summary` describes it (with `label` alone the
  description is computed from the data); a bar chart takes `orientation` (`horizontal` by
  default, or `vertical`) and `colors`, one role per bar. A new `labels`, `values`, `datasets` or
  `colors` array, or a new `formatValue` function, redraws the chart even when it holds the same
  entries, so pass the same ones from one render to the next (`useMemo`, a module constant). The
  chart is built in an effect and destroyed with it, and with no document only the wrapper is
  drawn. Attributes and `className` land on the wrapper. `LineChart`, from the same path, with the
  types `LineSeries` and `LineThreshold`: a time series over shared `timestamps` (epoch ms, ISO
  strings or dates) with one line per `series` entry, ticks on wall-clock boundaries of `timeZone`
  and no date library. `null` is a gap; a value alone is a point. The plot is one tab stop named by
  `label`: the arrow keys, Home and End move a crosshair and its readout, and a legend of toggle
  buttons hides series by id (`hiddenSeries`, `onHiddenSeriesChange`, `defaultHiddenSeries`).
  `thresholds` draw dashed levels with an optional 8% band, `empty` replaces the empty state, and
  `className` lands on the plot (default `h-64`).
  `ScatterChart`, from the same path, with the types `ScatterSeries` and `ScatterPoint`: points
  over two value axes (`xLabel`, `yLabel`), each series in its role and its own shape; a point with
  a `size` makes it a bubble chart with a size key (`sizeLabel`, `formatSize`). The plot is one tab
  stop whose arrows walk the points, with a hidden data table behind it (`table="toggle"`,
  `printTable`), the same `hiddenSeries` props, and `loading`, `error` and `onRetry`.
- `CodeEditor`, from `@noix-dev/brix-react/code-editor` (see "Families behind their own path"
  above), with `SYNTAX_ROLES`, the eight syntax role names in order, `syntaxHighlighting`, the
  highlight extension built from them (it takes eight names of your own), and the type
  `SyntaxRoleNames`. `value`, `defaultValue` and `onValueChange` carry the whole text;
  `onValueChange` says the document changed, so a new `value` from outside is applied and echoed
  back, and a value equal to the document changes nothing. A parent that stops giving `value`
  leaves the document as it is. `extensions` (a grammar, a keymap) is
  read once, when the editor is built; remount with a `key` to change it. `readonly` and
  `contentAttributes` (the `id`, `aria-label` and `aria-describedby` of the content element a
  field has to name) are live, and `minHeight` (`'320px'`) is the least room the box takes. Also
  live: `language` (a grammar, swapped without losing the document), `height`, `maxHeight`,
  `placeholder`, `maxLength` and `invalid`; `autoFocus` is read once, and `textFallback` draws a
  plain text area when the library cannot be loaded. The `ref` reaches `view` (the running
  `EditorView`), `focus()`, `revealLine(line)` and `insertAtCursor(text)`, which do nothing until
  the editor is built a few ticks after mount. Every colour is a role the cascade resolves, so a theme or mode change repaints it
  with nothing told. The editor is built in an effect and destroyed with it, and with no document
  only the box is drawn. Attributes and `className` land on the box.
- `RichEditor`, from `@noix-dev/brix-react/rich-editor` (see "Families behind their own path"
  above): six actions on a toolbar (bold, italic, underline, both lists and a link) over an
  editable area. `value`, `defaultValue` and `onValueChange` carry the document as HTML;
  `onValueChange` reports the editor's own edits only, so a new `value` from outside re-seeds the
  document without being reported back, and a value equal to the document changes nothing. A
  parent that stops giving `value` leaves the document as it is. `contentAttributes` (the `id`,
  `aria-label` and `aria-describedby` of the editable area a field has to name, and a `class`
  merged into the content styles) is live. The glyphs are node props (`boldIcon`, `italicIcon`,
  `underlineIcon`, `bulletListIcon`, `orderedListIcon`, `linkIcon`). The link button opens a
  small dialog for the URL; the link is set when it is confirmed, on the words that were
  selected. A target the editor refuses (a script URL, say) keeps the dialog open with the field
  marked invalid and the `editorLinkInvalid` label under it. The button is disabled while the
  selection is where a link cannot go (a code block, or inline code) and follows the selection;
  there its `title` carries the `editorLinkUnavailable` label as an accessible description for
  assistive technology (a pointer user sees no hint, because a disabled button takes no pointer
  events). A `onLoadError` that returns a rejected promise is still an unhandled rejection.
  The `ref` reaches the running `editor` (the library's `Editor`, `null` until it is built in
  the effect after the mount), for a command the toolbar does not carry. With no document only
  the box, the toolbar and an empty host are drawn. Attributes and `className` land on the
  box. Opt in to more: `features` (an allowlist of marks, nodes and buttons, read once),
  `preserve` (marks and nodes the schema keeps beside `features` for reading only, with no
  button, shortcut or typed rule, so a stored value's formatting survives its first edit, read
  once), `extensions` (your own, read once), `toolbarActions` (your own buttons, typed
  `RichEditorAction`), `invalid`, and `insertText(text)` on the `ref`.
- `DatePicker`, with `UntilDatePicker`, `provideDateFieldGuard` and the type `DateFieldGuard`, from
  `@noix-dev/brix-react/date-picker` (see "Families behind their own path" above): a date field
  typed day first, `DD.MM.YYYY` (`3.4.25` reads as 3 April 2025, and the dots are put in while
  digits are typed), with a calendar button that opens a month grid, and below 640px a bottom
  sheet. `value`, `defaultValue` and `onValueChange` carry the ISO date, `''` for none; a typed
  date is committed on blur or Enter, and text that is not a date, or lies outside `min` and
  `max`, stays as typed with an error under the field, blocks its form natively and is never
  reported. A parent that stops giving `value` leaves the field as it is. Month and weekday names
  follow `locale`, else `<html lang>`, and German (`de`) when it is empty or a tag the browser
  refuses, such as `en_US`. `format` takes another typed order (`MM/DD/YYYY`, `YYYY-MM-DD`, or
  `'locale'`) and `weekStart` the calendar's first column (Monday by default, or `'locale'`); typed
  ISO (`2026-03-05`) is read in every format. `UntilDatePicker` adds an open-end
  button (`openEnd`, `defaultOpenEnd` and `onOpenEndChange`, `openEndLabel`): pressed, the date
  is emptied and the field shows the `dateToday` label. `provideDateFieldGuard()` is a hook that
  makes a guard for a form: call it at the top of the component that holds the form, as
  `const dateFields = provideDateFieldGuard();`, unconditionally like any hook (the hooks lint
  rule does not know the name, so it will not warn), and render the fields inside
  `dateFields.Provider`; the guard and its `Provider` stay the same across renders. `ensureValid()` is `false`, with the first invalid field focused, while any field
  below it shows an error, and `reset()` puts each field's value back. Attributes and the `ref`
  land on the input, `className` and `style` on the outer element.
- `DateRangePicker`, from `@noix-dev/brix-react/date-range-picker` (see "Families behind their own
  path" above): a from/to field for list filters, typed as `01.10.2026 – 31.10.2026`, or a start
  or an end alone (`from …`, `until …`, or the words of the `dateRangeFrom` and `dateRangeTo`
  labels); `locale`, `format` and `weekStart` work as on `DatePicker`, and "This week" counts
  from the week start, with a calendar of two months and seven presets beside
  it, and below 768px a bottom sheet of one month. `from` and `to` carry the two ISO dates, `''`
  for an open side, with `onFromChange`, `onToChange`, `defaultFrom` and `defaultTo`; the first
  click in the calendar only starts a range, the second, a preset or "Clear" commits and closes,
  and closing after the first click commits the start alone. A commit calls `onRangeChange` once
  with both ends, then `onFromChange` and `onToChange`; one equal to the current range calls
  none. A parent that stops giving `from` or `to` leaves the field as it is. It joins a
  `provideDateFieldGuard` guard like the other date fields. Attributes and the `ref` land on the
  input, `className` and `style` on the outer element.
- `DateTimePicker`, from `@noix-dev/brix-react/date-time-picker` (see "Families behind their own
  path" above): a date and a time of day in one field, typed `DD.MM.YYYY HH:MM` (any minute; a
  date alone means 09:00), with a calendar and a list of times in quarter hours beside it, and
  below 640px a bottom sheet. `value`, `defaultValue` and `onValueChange` carry an ISO 8601
  instant, `null` for none, and the field shows and takes local time, or the time in `timeZone`;
  `model="wall"` carries a wall time with no zone, `min` and `max` bound it, `defaultTime` and
  `emptyValue` set the day's time and the cleared value, and `locale`, `format` and `weekStart`
  work as on `DatePicker`. Picking a day commits it
  and keeps the calendar open for a time; picking a time commits and closes; a time picked before
  any day waits for the day. A parent that stops giving `value` leaves the field as it is. It
  joins a `provideDateFieldGuard` guard like the other date fields. Attributes, `disabled` and
  the `ref` land on the input, `className` and `style` on the outer element.
- `CalendarView`, from `@noix-dev/brix-react/calendar-view` (see "Families behind their own
  path" above), with the types `CalendarEvent`, `CalendarViewName` and `CalendarRange`: a
  month grid, week, work week, day or span of `days` days of hours, or agenda (a week, or a month
  with `agendaRange="month"`) of the caller's `events` (`start`, `end`, `title`, `allDay`, `tone`,
  `status`, `detail`, `state`); `views` picks the switch's options and `workDays` the work week's
  days. `CalendarViewName` gained `'workweek'` and `'day'`, and later `'days'`, so a caller's
  exhaustive `switch` over it sees new members. With `editable` the reader moves a
  timed block of the hours views and changes its end, by pointer and by keyboard, snapped to
  `step`, and `onEventChange` says where; with `selectable` a drag or a press on empty time marks a
  range for `onRangeSelect`. The caller accepts either by replacing `events`. `view` and `date` follow the prop translation (`onViewChange`,
  `onDateChange`, `defaultView`, `defaultDate`), `onRangeChange` gets the first and last day on
  mount and on every change, and `onEventOpen` and `onDayOpen` (Enter on a day, or a press on a month cell's empty area, only
  when given)
  report the reader's choice; `eventStatus` fills the end of an agenda row. Days are decided in
  `timeZone`, words follow `locale` (else the document's `lang`) and the week starts where that
  language starts it unless `weekStart` says otherwise; `weekNumbers`, `hours` and `now` adjust
  the grid. A crowded month day draws two rows and "+n more", which opens the day's list. `layout="wall"`
  draws the view's days as read-only columns for a screen across a room (nothing to press, sizes
  in em of the inherited font size, following today without `date`), and `onRangeChange` reports
  it as `layout: 'wall'`.
- `AvailabilityGrid`, with the types `AvailabilityRow`, `AvailabilityBlock`, `AvailabilityDraft`,
  `AvailabilitySuggestion`, `AvailabilityRowScope` and `AvailabilityTone`: free and busy time of
  people and resources side by side, with a proposed meeting to move. `rows` give each person or
  resource its blocks (`busy`, `tentative`, `out-of-office`, `working-hours`, with a state or
  colour `tone`), its working hours, a presence and an `access` (`no-permission`, `loading`,
  `error`, with `onRetry`). `draft` (two instants) and `date` follow the prop translation
  (`onDraftChange`, `defaultDraft`, `onDateChange`, `defaultDate`); with no draft the grid is
  read-only. Two `role="slider"` handles move the whole range and its end, a pointer drags them,
  the band or either edge, and a press on a row places the range, all snapped to `snap` minutes;
  `onDraftChange` is called once per key, button or drag. A `suggestion` is drawn dashed with "Use
  this time" (`onSuggestionUse`). `initialScroll` (`'now'`, a day or an instant) says where the grid
  opens, and where it opens again on other days; a row with `pressable: false` takes no press on its
  empty time and is not said to be free. `days`, `hours`, `timeZone`, `locale`, `now`, `disabled` and
  `invalid` adjust it; below `compactBelow` (or with `layout="compact"`) one bar per row and four
  buttons stand in for the timeline. `row` and `empty` replace the name lines and the empty state.
  It imports no date library and is in the barrel.
- `TimelineRows`, with the types `TimelineRow`, `TimelineBlock`, `TimelineRowsChange`,
  `TimelineRowsAnswer`, `TimelineBlockScope` and `TimelineRowsTone`: rows of one day's time, each
  open in a window of its own (`'HH:MM'`), with blocks to move and resize. Overlapping blocks stack
  into lanes and the row grows. A pointer drags a block, or a selected block's edges, snapped to
  `step` minutes and clamped to the row's window; the keyboard carries a block as the calendar
  does (Space, the arrows, Shift with Left or Right for the end, Escape). Every drop that moves
  calls `onChange`, whose answer keeps (`true` or nothing), puts back (`false`), refuses with a
  reason (a string) or is waited for (a promise). `selected` follows the prop translation
  (`onSelectedChange`, `defaultSelected`), `onOpen` reports Enter or a double click, `readonly`
  and a block's `locked` hold it still, and `block` replaces a block's content. Over several
  days the times are instants instead (ISO strings with an offset, or epoch ms; `TimelineBlock<T>`
  and `TimelineRow<T>` take the form, `string` by default), drawn on the availability grid's axis:
  a run shorter than the box fills it, an hour is 40px at least or `hourWidth`, and a day too narrow
  for its whole name shows the short one; a day the clocks change on keeps its real length, and a time in the hour that comes twice carries
  the zone's short name. `timeZone` (the runtime's when unset; give it when the rows are drawn on a
  server) and `locale` read them, an optional `axis` sets the run, and a change is written back as
  an instant in the form given. It is in the barrel.
- `GanttChart`, from `@noix-dev/brix-react/gantt-chart` (see "Families behind their own path"
  above): tasks in phases as bars over calendar days at four scales, with progress, milestones,
  dependencies, today's line, weekends and closed days, the critical path and a baseline, beside a
  task column read as a tree. `open`, `selected`, `scale`, `critical`, `baseline` and
  `columnWidth` follow the prop translation; `onTaskOpen` reports Enter or a double click and
  `onRangeChange` the days drawn. With `editable` a task's dates, ends, progress, links and place in
  the plan are carried by keyboard and dragged by pointer, and every change goes to an answer,
  `onChange`, `onMove`, `onLink` or `onAdd`, which keeps it, refuses it (`false`), refuses it with a
  reason (a string) or is waited for (a promise). `task` replaces a row's label and `empty` the line
  of an empty chart.
- `MonthNavigator`, from `@noix-dev/brix-react/month-navigator` (see "Families behind their own
  path" above): a small month of six weeks that moves a larger view. `date` ('YYYY-MM-DD') and
  `month` ('YYYY-MM') follow the prop translation (`onDateChange`, `onMonthChange`, `defaultDate`,
  `defaultMonth`), and the month follows the date. `marks` (`{ day, tone?, count? }`, which
  `calendarMarks` from `@noix-dev/brix-core` makes from the calendar view's events) draw one dot a
  day in the most urgent tone; `visible` draws the range a larger view shows as a band. `min`,
  `max`, `weekStart`, `weekNumbers` (pressable with `onWeekSelect`), `large`, `locale`,
  `timeZone`, `now`, `prevIcon` and `nextIcon` work as on the date fields' calendar. The grid is
  one tab stop; the arrows, Home, End and the page keys move it, and stop at `min` and `max`.
- `RecurrenceField`, from `@noix-dev/brix-react/recurrence-field` (see "Families behind their
  own path" above): a field for the rule an event repeats by, a subset of the iCalendar repeat
  rule held as its text (`value`, `onValueChange`, `defaultValue`; `''` is no repeat). Its select
  lists the presets that follow from `start` (`presets={false}` leaves them out), the current rule
  and "Custom…", which opens a builder: the frequency, the interval, the weekdays, the monthly
  choices that follow from the start, and how it ends, with a last date no earlier than the start.
  A rule it cannot edit is shown as written and kept, and a moved `start` rewrites the parts that
  came from it. `timeZone`, `locale`, `weekStart` and `disabled` work as on the date fields.
  Core's `parseRecurrence`, `formatRecurrence` and `describeRecurrence` do the same work outside
  the field.
- `RuleBuilder`, from `@noix-dev/brix-react/rule-builder` (see "Families behind their own path"
  above): groups of field, operator and value rules joined by "All of these" or "Any of these",
  nesting to `maxDepth` (2 by default, up to 3). The model is core's `RuleGroup` (`value`,
  `onValueChange`, `defaultValue`); `fields` lists what a rule can test, each with a `type`
  (`choice`, `boolean`, `number`, `money`, `text`, `set`, `date`) that picks its operators and
  its value control, and `renderValue` draws a rule's value yourself (return `undefined` to keep
  the builder's). `invalid` shows "Choose a value" under a rule with none; `readonly` draws
  every rule as its words; `formatValue` words a value your way. A rule the fields do not know is kept. Core's `ruleWords`, `ruleProblems` and the
  editing functions (`addRule`, `removeRule`, `updateRule`) do the same work outside it.
- `WorkflowBuilder`, from `@noix-dev/brix-react/workflow-builder` (see "Families behind their own
  path" above; it draws the rule builder): a trigger and its steps, with conditions, loops, waits,
  parallel paths and an end, edited in an outline and on a canvas over one serialisable object,
  core's `WorkflowDocument`, that holds the positions too (`value`, `onValueChange`,
  `defaultValue`). A load calls nothing back, and the object keeps every key it does not know;
  `onValueChange` gets the next object and the change. `catalogue` (core's
  `defineWorkflowCatalogue`) supplies the triggers, actions, events, kinds and rule fields;
  `onProblems` reports what stops it from running, `onLoadReport` what a load found, and `run`
  draws a run read from your own engine. `readonly`, `history` (undo and redo, 50 back),
  `storeView` (with `false`, `view` and `collapsed` are props of their own), `accepts`, and the
  render props `settings`, `step` and `empty`. Core's `applyWorkflowChange`, `workflowProblems`
  and `workflowRows` do the same work outside it.
- `Comments`: `CommentMessage`, `CommentThread`, `isBlankBody`, `levelByKey`, `levelOptions`,
  `levelTone`, `narrowestLevel` and `toneInk`, with the types `CommentNode` and `CommentLevel`,
  and `CommentComposer` from `@noix-dev/brix-react/comment-composer` (see "Families behind their
  own path" above). A message draws one comment: `author`, `body` as HTML that you sanitise (it
  is drawn as given), `timestamp` with `datetime`, `density` (`card` or `row`), `answer`,
  `unread`, a `role` pill and a `level` marker. `children` or `bodySlot` replace the drawn body,
  and `meta`, `attachments` (a row between the body and the actions), `actions` and `answers`
  are node props. A thread draws `comments` with one level of
  answers and, above two `levels`, a filter: `filterLevel`, `defaultFilterLevel` and
  `onFilterLevelChange`, where `''` is every level; the render props `meta`, `bodySlot`, `attachments` and
  `actions` are called per comment with `{ comment, answer }`. The composer carries the draft as HTML in
  `value`, `defaultValue` and `onValueChange`, and the level in `level`, `defaultLevel` and
  `onLevelChange`, the narrowest by default; an answer (`parentLevel`) cannot reach further than
  its parent. `onSubmit({ body, level })` is called once per press, never for a blank body, and
  not again until the body changes or `busy` falls, and never while `busy` is true. The writing area
  is a textbox named by `bodyLabel`, else the label contract's `commentsBody`. It clears nothing itself: set `value` to `''`
  after a post, or remount a composer that keeps its own draft with a new `key`. A parent that
  stops giving `value` leaves the draft as it is.
- `Chat`: `ConversationList`, `ChatStream` and `ChatMessage`, with the types `ChatMessageItem`,
  `ChatConversationItem`, `ChatQuote`, `ChatAttachment` and their parts, and `ChatComposer` from
  `@noix-dev/brix-react/chat-composer` (see "Families behind their own path" above). The list is a
  listbox of conversations with one active row (`active`, `defaultActive`, `onActiveChange`),
  `onOpen` on Enter or a press, pinned rows grouped first and, with `query`, a search field as its
  combobox. The stream draws one conversation's messages as rows, the face and the name once per
  group, with day and new dividers; it follows new messages only at the bottom, keeps its place
  when older ones load (`hasOlder`, `onLoadOlder`), says what arrived in a polite status of its
  own and calls `onSeen` at most once a second. The composer sends on Enter (`enterSends`), takes
  a reply (`replyTo`) or an edit (`editing`) and calls `onSubmit({ body, replyTo, editing })`.
- `Session`: `IdleTimer`, `SessionDialogs`, `createSessionMonitor`, `useSessionMonitor`,
  `formatRemaining`, `formatIdleRemaining`, the constants `SESSION_WARNING_MS`,
  `SESSION_MARGIN_MS`, `SESSION_KEEPALIVE_MS` and `IDLE_TIMER_ORANGE_MS`, and the types
  `SessionMonitor`, `SessionMonitorOptions`, `SessionPhase`, `SessionEndReason`, `SessionState`
  and `KeepAliveResult`: ends an idle session on the client before the server does. The monitor
  is a store: `phase`, `reason` and `remainingMs` are plain getters and `subscribe(listener)`
  tells you when one changed, so `useSessionMonitor(monitor)` reads all three. Start it in an
  effect and stop it in the effect's cleanup. `IdleTimer` draws `remainingMs` as a chip that
  turns to the warning tone from five minutes; `SessionDialogs` takes `phase`, `remainingMs`,
  `reason` and `busy`, opens the warning two minutes before the end and the notice once it has
  ended, and calls `onStay`, `onLogout` and `onSignIn`. `error` draws the application's sentence for a
  failed sign-out under the warning's countdown, as an alert. Neither dialog closes on Escape or a
  press outside, and the warning's focus starts on staying signed in.
- `Toast`: `ToastHost`, the one toast stack of an app, top-right, newest on top, drawn in `body` above an
  open dialog. Mount it once; the queue is `toast` from `@noix-dev/brix-core`. A plain success
  closes after `duration` milliseconds (`null` keeps it); an error, and a success that carries a
  link, stay until closed unless that toast names its own `duration`; a task toast stays until it
  turns into a success or an error in place, and its close control only hides the notice: the task
  goes on, and its outcome then arrives as a new toast. A clock keeps its remainder while the pointer or
  focus is on its toast and, unless `pauseOnWindowBlur` is `false`, while the window has lost focus
  or the page is hidden. `progress` draws the countdown and a task's progress along the lower edge
  (`'edge'`, the default), on a line under the message (`'inline'`) or not at all (`'none'`).
  `successIcon`, `errorIcon`, `taskIcon` and `closeIcon` replace the glyphs and `className` moves
  the viewport. A toast's link goes through the link door; without one it is a plain anchor to a
  string `to`, which `onNavigate` routes, and a route object draws no link. A press on a toast does not close a dialog.
- `ResultWindow`, with the types `ResultRow` and `ResultSection`: the window a product opens to
  search and jump, a field over grouped rows with the match marked in both lines. It does not
  search: `sections` is the answer, and `onSelect` is called with what the chosen row `opens`,
  after which it asks to close. `open`, `defaultOpen` and `onOpenChange`, and `query`,
  `defaultQuery` and `onQueryChange`, hold its state. While `pending` Enter is held and the row is
  opened once the answer lands; `failed` shows the failure. The arrow keys stop at both ends, and
  `magnifier` replaces the glyph in front of the field. `onSelect` takes the chosen row as its
  second argument. `onSearch` is the query to run: the trimmed query `debounce` ms (250) after the
  last typed change, once it is `minQuery` long, `''` at once when the field is emptied, and at
  once on Enter while a search waits; a caller whose requests can overtake one another aborts the
  previous one.
- `Dropdown`, with the type `DropdownItem`: a dropdown menu written as data. `items` is the
  panel: actions with an optional `hint` and `danger` ink, separators, headings that wrap their
  rows, radio lists, tickable rows and nested sub-menus, each carrying its own callback. A
  disabled item emits nothing, and an empty list opens an empty panel. The trigger is an outline
  button named by `label`, or draws `trigger` (a node, or a function of `{ open }`), and opens on
  the press of the pointer. `open`, `defaultOpen` and `onOpenChange` hold the state, `side` and
  `align` place the panel and `panelClass` styles it. A tickable row keeps the panel open unless
  it sets `closeOnSelect`.
- `SplitButton`, with the type `SplitButtonItem`: a filled primary button with an arrow joined to
  it. The main part reports `primary`, the arrow opens a menu of `items` (a label, an optional
  `hint`), and `onSelect` is called with the value of what was chosen. `disabled` disables both
  parts, so nothing is emitted and nothing opens, and a menu open when it arrives closes; `loading`
  busies the main part and fades the arrow, which opens nothing; with no
  items there is only the main part. The
  arrow opens on the press of the pointer, is named by `menuLabel` (default: the contract's
  `moreActions`) and draws `triggerIcon` in place of the chevron.
- `RowActions`, with the type `RowAction`: one row of a listing with its actions. `actions` (a
  `label`, a `handler`, and optionally `danger`, `disabled`, a `hint` drawn on the row and a
  `testid`) open as one menu from a right-click anywhere on the row, at the cursor, and from a
  kebab at the row's end. A disabled action runs nothing and stays on the page; an empty list
  opens an empty panel. `children` is the row's content, `kebabIcon` replaces the `⋮`, and the
  kebab is named by `menuLabel` (default: the contract's `moreActions`) and opens on the press of
  the pointer. Opening one row's menu closes any other's, and a scroll outside the panel closes it.
- `ContextMenu`: the row actions' menu on any element. Its one child is the target, kept as
  written (handlers, `ref`, `className`); a right-click on it opens the `actions` at the pointer,
  and the ContextMenu key or Shift+F10 on the focused target opens them at its start corner. The
  browser's own menu stays on links, images, fields and selected text inside it. While open the
  target carries `data-menu-open`; `label` names the panel (default: the contract's
  `tableActions`), `onSelect` is called with a chosen command's `testid` or label, and
  `onNavigate` routes a link row. Focus returns to the target if it is focusable, else to where it
  was.
- `UserMenu`: the person's account at the edge of the shell. A round avatar opens a panel with the
  identity (`name`, a quiet `secondary` line, an `image`, or initials drawn from the name), the
  `items` (an `id`, a `label`, an optional `hint` and `disabled`) and, set apart behind a
  separator, the `leave` row in the destructive ink. `onSelect` is called with the id of the row
  chosen; a disabled row reports nothing, and with no items the panel is the identity and the
  leaving row. `onOpenChange` reports opening and closing. The avatar opens on the press of the
  pointer, the menu is not modal, and `className` and attributes land on the avatar's button.
- `MorphSelect`: one value that points at different kinds of record. A type select and, beside
  it, a search field for the entries of that type. `value` is `{ type, id }` or `null`, with
  `onValueChange` and `defaultValue` (once a `value` has been given it stays the caller's, and
  `undefined` reads as `null`). `types` lists the kinds and `search(type, q)` answers with the
  entries. Choosing a type reports `null` and loads that type's list, and choosing the type
  that is already chosen does neither; a `null` coming back in empties the entry and keeps the
  type. `initialOption` labels the current value before any
  search has run, `placeholder`, `entityPlaceholder` and `entityLabel` replace the wording, and
  `clearIcon` replaces the glyph on the clear button. `id`, `aria-describedby` and the other
  attributes land on the type trigger, `aria-invalid` on both halves, `className` and `style` on
  the outer box.
- `PanelStack`: panels side by side at the foot of the page, which stays in use beside them. `panels`
  (`{ id, title }`) says which there are, `renderPanel` draws one's content, and `onClose` reports a
  cross; the order, the folding, the bars, the "+N" menu and the focus are the stack's. Which are bars
  is `minimised` and which one is drawn large in the dialog is `enlarged`, controlled or not; below
  640px the open panel fills the screen. `--brix-panel-stack-start` and `--brix-panel-stack-bottom` keep
  room beside and under it.
- `Pagination`: the strip under a list. It shows the range on screen and the page position from
  `currentPage`, `lastPage`, `total` and `perPage`, and calls `onPageChange` with the page an
  arrow asks for. A page past the last is shown as the last, and asked for once when the inputs
  change and agree with each other and the result is not empty; an empty result reads as page 1
  of 1 and asks for nothing. `pageSizeSwitch` adds a menu of page sizes that calls
  `onPerPageChange`, and "show all" asks first. `pageLabel` replaces the position text,
  `showAll` marks the list as showing everything, and
  `previousIcon`, `nextIcon` and `triggerIcon` replace the glyphs. The size button opens on the
  press of the pointer and the menu is not modal.
- `Select`, with `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectItemText`,
  `SelectGroup`, `SelectLabel`, `SelectSeparator`, `SelectScrollUpButton` and
  `SelectScrollDownButton`: pick one option from a list that opens under the field. `value`,
  `defaultValue` and `onValueChange` hold the choice as a string (once a `value` has been
  given it stays the caller's, and `undefined` clears the choice), `open`, `defaultOpen` and
  `onOpenChange` the list, and `name`, `required` and `disabled` reach a hidden native select in
  a form. `children` may be a function of `{ value, open }`. The trigger takes `size` and `icon`,
  an item `indicatorIcon`, and the list `position`, `scrollUpIcon` and `scrollDownIcon`. An item
  whose value is `''` is the cleared one and shows the placeholder again. `SelectField` (with the
  type `SelectFieldOption`) is the same select in one tag, from an `options` array of
  `{ value, label, disabled? }`, at full width: `value`, `defaultValue`, `onValueChange`,
  `placeholder` (the label contract's `selectPlaceholder` by default), `disabled`, `name`,
  `required` and `size`, and every other prop, `className` included, lands on the trigger. In a
  test, open it with a pointer press or focus and Enter and press the option by its role and
  name; `selectOption()` does not apply.
- `Menu`: the parts of a dropdown menu, each yours to place: `MenuRoot`, `MenuTrigger`,
  `MenuContent`, `MenuItem`, `MenuGroup`, `MenuLabel`, `MenuSeparator`, `MenuCheckboxItem`,
  `MenuRadioGroup`, `MenuRadioItem`, `MenuSub`, `MenuSubTrigger`, `MenuSubContent`, and the
  classes `menuItemHintClass` and `menuLabelClass`. `open`, `defaultOpen` and `onOpenChange` hold the root's
  state and a sub-menu's, and both take `children` as a function of `{ open }`. A row reports
  `onSelect` and closes the menu unless the handler prevents the event's default. A tickable row
  holds `value` (`true`, `false` or `'indeterminate'`) with `defaultValue` and `onValueChange`, a
  radio group holds `value` as a string (once given, `undefined` clears it), and the tick and
  the sub-menu's chevron are `indicatorIcon`. The trigger opens on a press, Enter, Space or ArrowDown; the arrows stop at the
  ends, ArrowRight and ArrowLeft step into and out of a sub-panel, and Escape closes the menu and
  returns to the trigger. The trigger's `aria-expanded`, `aria-controls`, `aria-haspopup` and
  `data-state` are the menu's: a child cannot overwrite them.
- `PinField`: a code field, one box per digit. `value`, `defaultValue` and `onValueChange` hold
  the digits as a string, and `onComplete` fires when a person finishes a code, by typing or by
  a paste. Typing, a paste across the boxes, Backspace and the arrow keys work as you expect;
  `interactive={false}` draws the same boxes as a readout, and `masked` hides the digits.
- `NumericKeypad`: an on-screen number pad, ten digits, backspace and OK. `value`, `defaultValue`
  and `onValueChange` hold the digits as a string; `maxLength` refuses a longer value, and OK
  calls `onSubmit` once the value reaches `minLength`. `action` puts your own control in OK's
  cell. `busy` refuses every press and keeps the keys at full strength; `disabled` fades them.
  While the pad is mounted it also takes digits, Backspace, Delete and Enter from a hardware
  keyboard, unless `hardwareKeys={false}`. The pad is one tab stop, and the arrows move on it.
- `DurationField`: a text field for hours and minutes. `value` is whole minutes or `null`, with
  `defaultValue` and `onValueChange`. It reads `1:30`, `1,5`, `1.5`, `90m` and `1h 30m` and writes
  `h:mm` on blur and on Enter; `min`, `max` and `step` are minutes, and a rounding by `step` is
  said under the box. Text it cannot read, and a value out of range, stays as typed and is reported
  through `onRefusalChange`, for a `FormField`'s `error`. Core's `parseDuration` and
  `formatDuration` read and write the same forms.
- `LocationField`: a place's latitude and longitude as two typed boxes, usable with no map.
  `value` is `{ lat, lng }` in decimal degrees or `null`, with `defaultValue` and `onValueChange`.
  A comma reads as a decimal mark and a pasted pair fills both boxes; the point is written on blur
  and on Enter, rounded to `precision` (6), once both boxes read and are in range. A refusal is
  reported through `onRefusalChange`. `locate` draws "Use my location" where the browser offers
  geolocation, with `onLocateError`; Clear empties both boxes. `map` is a node or a render prop for
  a map you bring, drawn in a dialog or, with `mapLayout="inline"`, under the boxes. `name` posts
  `name[lat]` and `name[lng]`. `LocationMap` fills `map` as it is.
- `LocationMap`, from `@noix-dev/brix-react/location-map` (see "Families behind their own path"
  above): a map that sets a place by a press, a drag of its marker or the arrow keys, over your
  own tiles (`tileUrl`, `attribution`, and `tileUrlDark` for dark mode). `value`, `defaultValue`
  and `onValueChange` as `LocationField` has them. It is one tab stop: the arrows move the marker,
  plus and minus zoom, Enter puts a marker in the middle when there is none. `layout` says where it
  is drawn (in a dialog the wheel zooms; inline it needs Ctrl or Meta), `readOnly` shows the marker
  and sets nothing, and `disabled` also stops panning and zooming. `onLoadError` is called when the
  library or the first tiles cannot be loaded.
- `PointMap`, from `@noix-dev/brix-react/point-map`: a map of many places over your own tiles, the
  location map's `tileUrl`, `tileUrlDark` and `attribution`. `points` is a list of
  `{ id, lat, lng, label, tone?, status? }`; each is a marker in its tone with a glyph, and a press
  or Enter opens its popup (the label, the status and what `popup` draws) and calls `onSelect` with
  the id. The markers are one tab stop in the order of `points`. The view fits the points once, and
  again on `fit()` through `ref` and on the zoom plate's Show all button.
- `CronField`: a text field for a cron expression, five fields or a shorthand such as `@daily`.
  `value` is the text as typed, with `defaultValue` and `onValueChange`; it is never rewritten,
  except by the builder's Apply. It validates while typing, draws an error line naming the field
  and the reason, and reports `{ valid, error?, normalized? }` through `onValidity`. `describe`
  adds the schedule in plain words, `preview` the next runs in `timeZone` (from `now`), and
  `builder` a dialog of presets and per-field rows. `allowAny` reads a `?` in the two day fields as
  `*` and keeps it as written. Core's `parseCron`, `describeCron` and `nextCronRuns` do the same
  work outside the field.
- `MoneyField`: a text field for an amount of money. `value` is an integer of the currency's minor
  units or `null`, with `defaultValue` and `onValueChange`; `currency` (ISO 4217) is required, and
  `locale` falls back to the document's `lang`. It takes either decimal separator, drops grouping
  and never rounds; on blur it writes the locale's form with the currency's mark on its side. A
  negative needs `allowNegative`; `min` and `max` are minor units. A refusal stays as typed and is
  reported through `onRefusalChange`. Core's `parseMoney` and `formatMoney` read and write the same.
- `IpField`: a text field for an IP address, a network or a range. `kinds` says which of the three it
  takes and `versions` which protocol versions. `value` is one clean text (`192.0.2.0/24`), `''`
  while there is none, with `defaultValue` and `onValueChange`; it is read on blur and on Enter. A
  mask is read as its prefix, and an address inside a network becomes the network unless `hostPart`
  says `refuse` or `keep`. The size at the end opens a list (`prefixMenu`), `preview` puts a line
  or a table under the value, and `within`, `exclude`, `minPrefix` and `maxPrefix` limit it. A
  refusal is drawn under the field and reported through `onRefusalChange`. Core's `readIp`,
  `ipContains`, `ipOverlaps` and `ipRangeToNetworks` do the same work outside the field.
- `WebAddressField`: a text field for a domain (`kind="domain"`) or a whole web address. `value` is
  one clean text, `''` while there is none. `schemes` (`https` alone by default) stands in front of
  the text, as a button where both are taken. `within` is a domain of yours that the value must lie
  under, `maxLevels` limits the levels in front of it and `suffix` has only the front part typed;
  `registrable` takes your own lookup of registered domains. `wildcard`, `allowIp`, `allowShort`,
  `path` and `port` widen or narrow it. Core's `readWebAddress` does the same work outside the field.
- `Combobox`: a text field that searches a list and picks one entry from it. `value` is the chosen
  id or `null`, with `defaultValue` and `onValueChange`; `onSearch` reports what was typed after a
  quarter of a second, and `options` is whatever you answer with. The arrow keys, Home, End,
  Enter and Escape are written out, the arrows stop at the ends of the list, and `clearIcon`
  draws your own glyph on the clear button.
- `SearchSelect`: a button that opens a searchable list and picks one entry from it. `value` is the
  chosen option's value or `null`, with `defaultValue` and `onValueChange`; matching is local, or
  with `serverFilter` the control reports `onSearch` after a quarter of a second and `options` is
  whatever you answer with. With `creatable`, a term that matches nothing offers a quick-create row
  and `onCreate` receives it. `moreText` says under the list that more match than are listed. The
  arrows stop at the ends of the list, and `chevronIcon`, `searchIcon` and `clearIcon` draw your own
  glyphs.
- `TimeZoneSelect`: the search select for a time zone. `value` is the zone id (`'Europe/Berlin'`) or
  `null`, with `defaultValue` and `onValueChange`. Zones are grouped by region and named by city,
  with their generic name and their offset now; the device's zone comes first. Search finds a
  city, an id, a name or an offset (`+2`, `UTC−05:00`). `zones`, `locale` and `now` replace the
  runtime's zones, the document's language and the moment the list opens; an unknown stored zone
  is shown, marked unavailable.
- `MultiSelect`: the search select for several values. `value` is an array of string ids in the
  order they were chosen, with `defaultValue` and `onValueChange`, and the chips in the box show
  that order. The input after the chips is the combobox a `FormField` wires; a chosen option stays
  in the list, ticked. `max` shuts the picker by itself, `pickerDisabled` shuts it with
  `pickerDisabledReason`, and the chips stay removable. `maxVisible` folds the rest behind a
  "+N more" chip, and `missingLabel` labels a value no option holds.
- `TagInput`: a field whose value is a list of free-text tags, with `value`, `defaultValue` and
  `onValueChange`. Enter and each of `separators` commit the trimmed text, and a paste is split on
  them and on newlines. `validate` refuses with a message that `onRefusalChange` reports, for a
  `FormField`'s `error`; a duplicate is marked, not refused. `isLocked` and `lockedReason` lock a
  tag, `max` makes the input read only at the limit, and `suggestions` offer tags in
  `SearchSelect`'s option model.
- `RecipientField`: a field for a list of recipients, with `value`, `defaultValue` and
  `onValueChange`. Each chip shows a name and keeps its address, which is in the chip's name and
  a tooltip; a chip is known, unknown (`isKnown` says no), invalid (`validate`) or a group. Typed
  and pasted text is read as `Name <address>` or a bare address, `resolve` lays a contact over it,
  and a refusal or an invalid recipient's message is drawn under the box, described to the input
  and reported by `onRefusalChange`; do not hand it to a `FormField`'s `error` as well.
  `suggestions`, fetched from `onSearch`, sit under People and Groups headings.
- `FilterBar`, `ActiveFilters` and `ResultCount`, with the type `ActiveFilter`: the parts of a
  table's toolbar. `FilterBar` is a `role="search"` row named by `label`, with `search`, the quick
  filters and menus as `children`, `actions` at the end, and a second row while `active` holds
  something: the pills, a "Reset filters" button (`onReset`) and `count` in the bar's own polite
  status, which is there from the start. Below `foldBelow` (`md`) it folds behind a "Filter"
  button that carries `activeCount`; the count and Reset stay outside the fold.
  `ActiveFilters` draws each filter as a removable neutral chip (`onRemove(id)`); `ResultCount` is
  "12 of 137 jobs", which changes only when a number does.
- `MessageList` and `MessageListHead`, with the type `MessageListItem`: a dense listbox of
  messages, each row the sender, the subject, a preview and a date, with markers for unread,
  flagged, attachments, answered or forwarded and a thread count. One row is `active`
  (`onActiveChange`, `defaultActive`), the one a reader beside it shows, and several are
  `selected` (`onSelectedChange`, `defaultSelected`) with Space, Shift and Ctrl or Cmd; Enter or a
  double press calls `onOpen`. `MessageListHead` holds a box that checks every loaded row and the
  caller's `head`, which a bar with `selectionActions` (a node or `({ selected, narrow }) => node`)
  replaces while rows are checked. The end counts what is shown and calls `onLoadMore`, by its
  button or with `autoLoad`; `loading`, `error` (with `onRetry`) and `empty` draw the other states.
  With `externalHead` the list draws no head and the caller places `MessageListHead` itself.
  Escape on the list clears a selection: the key is cancelled but not stopped, so your
  `onKeyDown` on the list still hears it, already cancelled (the Vue family stops it). The guard
  is the listbox's alone, so Escape on the head's box or the clear button clears nothing.
- `MessageHeader` and `MessageBody`, with the types `MessageAction`, `MessageAddress` and
  `MessageScheme`: one received message in two parts, composed by the caller with no wrapper.
  `MessageHeader` draws the `subject` as a heading (`headingLevel`), the sender (`from`, `face`),
  the `date`, the `to`, `cc` and `bcc` lists folded after `collapseAfter` names with one toggle
  (`expanded`, `onExpandedChange`, `defaultExpanded`), an `attachments` count with `meta`, and
  `actions` as data that fold into "More" and call `onAction` with their key. `MessageBody` draws
  the `html` (never cleaned by the family: clean it first) or the `text` in a frame sandboxed to
  `allow-same-origin` alone, with remote pictures taken out until `remoteContent`, a banner that
  calls `onShowRemote`, links reported through `onLink` and opened by the page, `onBlocked`, a
  `scheme` for dark mode, `loading`, and a height that follows the content.
- `SearchField`: a search input in the field box, with a clear button while there is text. `value`
  with `defaultValue` and `onValueChange`; `onSearch` gets the query a quarter of a second after
  the last key (`debounce`), at once on Enter, and `''` at once when the text is cleared, by the
  button or by Escape, which keeps a dialog around the field open. Escape on an empty or read-only
  field is left to whatever holds it, and `icon` draws your own glyph in place of the magnifier.
- `ColourPicker`: a colour field. A round swatch and the hex beside it open a panel of fifty
  swatches, a row for typing a hex of your own and an entry for no colour. `value` is `#RRGGBB` or
  `''` for none, with `defaultValue` and `onValueChange`; a colour the palette does not hold is
  shown as chosen through the custom row, and a typed hex commits on Enter only. The grid is one
  tab stop: arrows move one swatch or row and stop at the ends, Enter or Space picks, Escape
  closes. `label`, `required`, `disabled`, `error` and `hint` shape the field, `labels` replaces
  the wording, and `chevronIcon`, `expandIcon`, `collapseIcon` and `clearIcon` draw your own
  glyphs. Attributes land on the trigger button, `className` and `style` on the outer element, and
  a consumer `aria-expanded`, `aria-controls` or `data-state` never reaches the trigger.
- `TimePicker`: a time-of-day field. A text input takes `hh:mm` (`9:30` and `0930` are read as
  `09:30`), and the clock button opens a panel of two columns, hours and minutes. `value` is
  `HH:MM` or `''` for none, with `defaultValue` and `onValueChange`; `HH:MM:SS` is shortened, and
  text that is not a time is never reported. A whole time commits as it is typed, three digits
  wait for Enter or blur, Enter and blur also read `14.45`, `14,45`, `19:7` and a bare hour, and
  leaving the field with half a time puts the last one back. Enter confirms a typed time and does
  not submit the form round the field; once the text stands for the time in force, Enter submits
  as usual. A minute
  the `minuteStep` raster does not hold is kept in its column as chosen. The columns are one tab
  stop: arrows, PageUp, PageDown, Home and End move, Left and Right cross, a click or Enter picks,
  Escape closes. `label`, `required`, `disabled`, `error`, `hint` and `placeholder` shape the
  field, `labels` replaces the wording and `clockIcon` draws your own glyph. Attributes land on
  the input, `className` and `style` on the outer element, and a consumer `aria-expanded`,
  `aria-controls` or `data-state` never reaches the clock button.
- `IconPicker`: a symbol field. The chosen symbol opens a panel with a search field above the
  symbols, laid out in groups under their own headings, and an entry for no symbol. `value` is the
  symbol itself or `''` for none, with `defaultValue` and `onValueChange`; a symbol the set does
  not hold is kept and shown in a group of its own on top, and a query that matches nothing says
  so. Focus stays in the search field: Left and Right move one symbol (only where the caret has
  nowhere left to go), Up and Down move six, Enter picks, Escape closes. `icons`, `groupOrder` and
  `searchNames` replace the symbols, their order and add search words. `label`, `required`,
  `disabled`, `error` and `hint` shape the field, `labels` replaces the wording, and
  `chevronIcon`, `searchIcon` and `clearIcon` draw your own glyphs. Attributes land on the trigger
  button, `className` and `style` on the outer element, and a consumer `aria-expanded`,
  `aria-controls` or `data-state` never reaches the trigger.
- `FilterCheckMenu`: a filter dropdown of checkboxes. A trigger with the selection's count opens a
  panel with one level of groups, an optional count beside each entry, an optional search field
  (`searchable`), an optional tail behind a reveal (`collapseAfter`, `collapseLabel`) and a reset.
  `value` is the flat list of selected values, with `defaultValue` and `onValueChange`; an empty
  list means unfiltered, and values no entry stands for are kept through every press. A group's
  box is indeterminate while some of its children are chosen. ArrowDown and ArrowUp move through
  the panel and wrap, Tab and Shift+Tab close it with focus back on the trigger, Escape closes it.
  `revealLabel`, `hideLabel`, `childrenLabel`, `searchPlaceholder`, `emptyLabel` and `resetLabel`
  replace the contract's wording one by one, `locale` groups the counts, and
  `chevronIcon`, `expandIcon` and `collapseIcon` draw your own glyphs. Attributes and `className`
  land on the trigger button, and a consumer `aria-expanded`, `aria-controls` or `data-state` never
  reaches it.
- `NotificationList`, with the types `Notification` and `NotificationFilter`: the bell with its unread
  count and the panel it opens: filter chips, one row per item, a status line, a button that marks
  one row read and one that marks all. `items`, `filters` and `activeFilter` are props; `row` is a
  render function that draws a row's content from `{ item }`, because a notification carries only
  `id` and `readAt` (`null` means unread). `onOpen(id)` is a row being opened and is followed by
  `onRead(id)` when the row was unread; `onReadAll` and `onFilter(key)` report the other two. The
  panel's own state is `open`, `defaultOpen` and `onOpenChange`. The family draws the chips and
  never filters. With `cap`, an unread count above it reads as `cap+` (there is no cap by
  default); `loading` shows the loading line, and `label`, `readAllLabel`, `readOneLabel`,
  `emptyLabel` and `loadingLabel` replace the contract's wording.
  `bell` and `check` draw your own glyphs. Tab inside the panel loops and Escape closes it with
  focus back on the bell. Attributes and `className` land on the bell button, except `type`,
  `data-slot` and `aria-label`, which are the family's, and a consumer `aria-expanded`,
  `aria-controls` or `data-state` never reaches it.
- `AutoFillDialog`: a searchable list of entries in a dialog, behind every "take over" button.
  `entries` are `{ value, label }`; every string (`title`, `hint`, `searchPlaceholder`,
  `cancelLabel`, `alreadyLabel`, `emptyLabel`, `closeLabel`) and `confirmLabel(count)` enter by
  prop. Without `multiple`, a click calls `onPick(label)` and asks `onOpenChange(false)`. With
  `multiple`, ticks stay until the confirming button calls `onConfirm(labels)` in the list's order;
  the caller closes the dialog, so a refusal in `error` can keep it open. `disabledLabels` (trimmed,
  case-insensitive) show as taken, `limitLeft` caps the ticks, `busy` locks the buttons and refuses
  Escape, a press outside and the X, and `confirmDisabled` is the caller's own reason to wait.
  Opening empties the search and the ticks. `ref` reaches `setTicked(labels)`; type it with the
  exported `AutoFillDialogHandle`, which the Vue package exports under the same name.
  `children` replace the list and the buttons, `headerAction` sits beside the hint, `extra`
  between the search and the list, and `entry` is a render function of `{ label, value }` drawn
  beside each ticked entry.
  `onCloseAutoFocus` is handed to the dialog. Attributes and `className` land on its panel.
- `AddressField`: a postal address read as lines in a summary box, with one button that opens its
  five parts in a dialog. `value` is a `PostalAddress` or `null`, with `defaultValue` and
  `onValueChange`; with no `value` the field keeps its own address, and a parent that hands in
  `undefined` after a value has cleared it. Save reports one address, every part trimmed, or
  `null` when nothing is left, and reports nothing when the address came out as it went in.
  Cancel, Escape and a press outside discard the draft. `summary` is the address as you rendered
  it and wins until a person saves. `fieldErrors` (keyed by part) show beside the inputs and
  `error` above them, and both under the field while the dialog is shut. `label`, `labels`
  (member by member) and `disabled` shape it, and `editIcon` draws your own glyph. Attributes and
  `className` land on the outer element.
- `Nav`: the navigation column, `NavSidebar`, with `NavSection`, `NavGroup`, `NavItem` and the
  type `NavNode`. It is written as markup (the three parts as children) or as an object
  (`items`, with `current` naming the current page); both draw the same menu. `collapsed` is the
  56px rail and `open` the drawer over the page (`drawer`), each with its `on…Change`, and the
  column holds neither. `top` is a render function of `{ collapsed, toggle }`, and `children` may
  be one of `{ collapsed }`. In the rail a group opens its children in a panel beside the row, and
  a group inside that panel opens another: rest the pointer or press the row, `ArrowRight` steps
  in, `ArrowLeft` steps back one link, Escape closes them all. A markup `NavGroup` takes `open`
  and `onOpenChange` in the column; in the rail its panel is its own. A `NavItem` with `to` goes
  through the link door, else is a plain anchor; or give `onNavigate(to, event)` to `NavSidebar`
  (or to one row), which overrides the door, and it is called for a primary press without modifier keys on a row with no
  `target` other than `_self`: cancel the event and route. A row's `href` is its `to` as written,
  so under a base path put the base in `to` and `current`, and take it off again in `onNavigate`.
  Following a link in a panel closes the whole chain. `icon` draws a row's or a group's glyph,
  and a row in the rail needs one and a `label` when its children are not plain text. Attributes
  and `className` land on the `<nav>`, the band, the group and the row.
- `TreeNav` and `TreeNavSection`: a folder tree for the navigation column, rows given flat (`rows`,
  each naming its parent by `parentKey`), with `open`, `onOpenChange` and `defaultOpen` for the
  open folders and `current` for the current row, whose folders open once. Counts are the
  column's pills, and a shut folder draws the sum below it. One tab stop, the tree view's keys and
  type-ahead; `actions` gives a row its menu (a kebab, a right-click, Shift+F10); `canDrop` and
  `onDrop` take something dragged from elsewhere with native drag and drop. A row without `to`
  calls `onSelect`, and `onNavigate` routes a row with one, as on `NavSidebar`. `TreeNavSection`
  puts a tree under its heading, which `collapsible` turns into a button (`shut`, `onShutChange`).
- `RecordAvatar`: the square that opens a record's page, with its picture or its initials on a
  gradient of the theme's two accents. `src` of null or empty means no picture, `alt` names the
  picture, and `shape="round"` draws the circle for a person's account.
- `FilePreview`: the thumbnail of an uploaded file. It renders nothing without `hasFile`, shows a
  pending frame (words from `label`) while `previewUrl` is null or the picture fails to load, and
  tries again when `previewUrl` changes. `round` draws the circular form.
- `DropArea`: a region that takes files and folders dropped from the desktop. While files are over
  it, a dashed edge and a message panel ("Drop files to upload them", with `target` "… to
  {target}", and `hint`); an inner target that claims the drag (a folder row) wins, and the panel
  names it. A dropped folder is walked; `accept`, `maxBytes`, `maxFiles` and `folders` sort the
  files, `onFiles` gets what was taken and `onReject` what was refused, said under the area until
  the next drop or `clearRefusals()` on the `ref`. `disabledReason` says why nothing is taken;
  `message` replaces the panel's contents. Your own buttons upload by click with core's
  `pickFiles`.
- `FileUpload`: a dropzone: click it, press Enter or Space on it, or drop files onto it. It calls
  `onSelect` once per accepted file, never with a list, and names under itself each file refused
  for being over `maxBytes`. `label` and `hint` replace the contract's wording, `multiple` lets one
  pick deliver several files, and `icon` and `warningIcon` draw your own glyphs. `file` (or, with
  `multiple`, `files`) is what the field already holds, a row each above the dropzone:
  `onRemove` asks for a removal, `removable={false}` draws no remove button, and `previewSize`
  (`sm`, `md` or `lg`) sets the thumbnail. `required` adds the contract's `uploadRequired` to the
  dropzone's description; spread a `FormField`'s `attrs` on it and the field's label is joined in
  front of the dropzone's own words.
- `Containers`: `Box` and `Section` with its parts (`SectionHeader`, `SectionTitle`,
  `SectionDescription`, `SectionAction`, `SectionContent`), two surfaces beside `Card`. A `Section`
  is a header over a content region; `accent` names an accent set for its subtree and draws a bar
  on the header, which must be a direct child. `SectionTitle` is a `div` unless `as` names a
  heading (`h1` to `h6`). A `Box` is a border, a radius, padding and the page
  surface, with no head.
- `UpdateNotice`: tells the reader a newer build is deployed. It takes `available` and calls
  `onReload` and `onDismiss`; it never reloads the page itself. `closeIcon` draws your own glyph.
  Pair it with `createUpdateCheck`, which returns a store: `available` is a plain getter and
  `subscribe(listener)` tells you when it changes, so read it with `useSyncExternalStore`. The
  section "Showing `UpdateNotice`" below wires the two together.
- `Frames`: four page layouts, `FrameSplit`, `FrameSidebar`, `FrameCentred` and
  `FrameListDetail`, whose regions are props that take a node. `FrameSplit` is a `brand` region
  beside a `form` region, 55 to 45, and stacks below 640px of its own width; `FrameSidebar` is a
  `bar` over a `nav` column beside a scrolling `children` region, with a `footer`, and with `fill`
  it hands that region to a pane frame (no padding, no scroll, the whole height); `FrameCentred` is
  a sticky `bar`, one column of `children` at a `width` of `narrow`, `default` or `wide`, and a
  `footer`. `FrameListDetail` is a list pane beside a detail pane, each a named region with a head,
  a scrolling body and a foot (`listHead`, `list`, `listFoot`, `detailHead`, `detail`,
  `detailFoot`): the list at a `listSize` of 280, 340 or 400px, or, with `resizable`, at a width
  the separator sets (`listWidth`, `onListWidthChange`, `defaultListWidth`; storing it is yours),
  an empty detail while nothing is `open`, and below `stackBelow` of its own width one pane at a
  time, the detail with a back control to `backTo` (or `onBack`). A region given nothing
  to draw (`null`, `undefined`, `false`, an empty or whitespace-only string, an empty fragment)
  leaves no element behind. A component that renders nothing still counts as content.
- `Table`: nine parts that draw an ordinary table: `Table` (in its scrolling container;
  `containerClass` styles the container, `loading` sets `aria-busy`), `TableCaption`,
  `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell` and
  `TableEmpty`, the one row a table draws when it has nothing to show (`colspan`, `loading`,
  `loadingText`). Each carries one `data-slot` hook, which is what the table density setting
  addresses. Sorting, selection and paging are yours. `Table` sends `className` to the `<table>`
  and every other attribute to its scrolling container, as the Vue family does, so an
  `aria-label` passed to `Table` names the container, not the table.
- `DataTable`, with `SortableHead`, `ExpandCaret`, `ColumnMenu`, `TableLoadingRow`,
  `TableProgressRow`, `nextSort`, `defaultVisibleKeys`, `isRowActivationTarget` (pass it the row as
  the second argument when you hand it the native event, or any text selection on the page blocks
  the press), `headSelection`,
  `withPageSelected`, `withRowSelected`, the four `PINNED_CELL…` class strings and the types
  `DataTableColumn`, `DataTableSortChoice`, `TableSort` and `SelectionKey`: a listing with a
  column menu, sortable heads, groups, a panel under a row, a box per row and a trailing actions
  cell that stays pinned while a `flush` table scrolls sideways. It is controlled only and holds
  none of what it shows: `visibleKeys`, `sort`, `expandedKeys`, `collapsedGroups` and
  `selectedKeys` each come with their `on…Change`, and `onRowActivate` reports a press on a plain
  cell of a `rowActivatable` row (never one on a control, the box cell or the actions cell) and
  of an `Enter` on the row itself. A `rowActivatable` table has one tab stop, a row, and the
  arrow keys, `Home` and `End` move between the body rows. Passing `selectedKeys` at all, `[]` included, draws the box
  column; `selectable` refuses a row its box. `cells` holds one render function of `{ row }` per
  column key; `actions` and `expanded` are render functions of `{ row }` whose presence draws
  their column, `group` is one of `{ groupKey, rows, collapsed }`, and `toolbar` is one of
  `{ columnMenu }` where you place the menu you are handed. `expandIcon`, `columnsIcon`,
  `chevronIcon` and `searchIcon` draw your own glyphs. `cardsBelow` (a breakpoint name or a media
  query) draws the rows as a list of cards while the viewport is narrower: a title
  (`cardTitleColumn`, carrying the row link), a status (`cardStatusColumn`), a labelled field per
  drawn column unless the column says `card: false`, one sort button in the toolbar (`sortIcon`
  draws its glyph) and the select-all box with its words; `cells` is told the `layout` it draws
  for. A tree draws its rows as cards too, each level 16px further in, three steps at the most, and
  a deeper card prints its `rowPath` above its title; the carets and the keys are the tree's. Set
  the touch control size on a phone for 48px targets. On the server
  and in the first render of a hydrated page the table is drawn. Escape collapses the expanded rows and
  stops there: inside a `Dialog` one Escape collapses them and leaves the dialog open, and the
  next one closes it. To do that the table cancels an Escape aimed inside it, from a listener on
  `window`, for as long as any row is expanded, so a handler of yours inside the table sees that
  key already cancelled then. An Escape in a panel the table opens, such as `ColumnMenu`'s, is
  left to the panel. `ColumnMenu` reports through `onVisibleKeysChange` and asks for your
  defaults through `onReset`. The parts build a table of another shape by hand; attributes and
  `className` land on the outer element.
- `AppearancePicker`, with the types `AppearanceLayout` and `AppearanceAlign`: lets a person pick
  the theme, the colour mode and the table and page densities. It takes `themes` and
  `storagePrefix` and has no value or callback: a pick is applied to the document root and stored
  by `@noix-dev/brix-core`, and the picker follows every change made anywhere else, another picker
  or an `apply*` call, because it reads the state through `subscribeAppearance`. `layout` is
  `rows` (a settings card) or `popover` (one trigger and a panel, `align` picks the edge). The
  panel is not teleported, so an ancestor with `overflow: hidden` clips it.

## Wording

Every word a component draws of its own comes from one label contract, English by default, and a
bundle carries the English defaults only of the families it draws. Give your wording once, at the
root. The whole catalogue works and brings every family's wording; to ship only yours, import the
slice named after each family you use and spread them together:

```tsx
import { UiLabelsProvider } from '@noix-dev/brix-react';
import dataTable from '@noix-dev/brix-core/catalogues/de/data-table.json';
import toast from '@noix-dev/brix-core/catalogues/de/toast.json';

const labels = { ...dataTable, ...toast };

<UiLabelsProvider labels={labels}>{app}</UiLabelsProvider>;
```

Only the keys you give are replaced. A nested provider replaces an outer one's wording for its
subtree, so restate every key the subtree needs. A word several families share is in each of
their slices. Load the slice of every family on the page, including one another family draws for
you (the families each family draws are listed in the repository's `docs/usage.md`, under "The
families a family draws"): a component reads its own family's words, and a family without its
slice draws the English default. The whole catalogue is `@noix-dev/brix-core/catalogues/de.json`.

`useUiLabels()` returns every label in force. Called in your own code, it brings the whole table
of English defaults into your bundle; the components never call it. It is not the Vue package's
provider: a Vue `createUiLabels` does not reach a React tree.

## Links through your router

Every family that draws a `to` link draws it through one link door. Give it once, at the root:

```tsx
import { LinkDoorProvider, type LinkDoor } from '@noix-dev/brix-react';

const door: LinkDoor = { component: Link, prop: 'href' };

<LinkDoorProvider door={door}>{app}</LinkDoorProvider>;
```

`component` is your router's link and `prop` the prop it takes the address in (`to`, the
default, or `href`). It must pass `className`, the other props and the handlers it is given on to
its anchor. A router with no link component gives `navigate(to, event)` instead, and `href(to)`
for a route object; a plain press is then cancelled and handed to `navigate`. `to` may be a route
object, which only such a door can draw. An outside address, `mailto:`, `tel:`, a `target` other
than `_self` and a download are always a plain anchor. A family's own `onNavigate` overrides the
door for a string `to`. Keep the `door` object stable.

Which link is the current page stays brix's: the anchor keeps the `aria-current` the part gave
it, also under a router whose link marks the active route itself (`docs/usage.md`, "The current
page under a link door").

## Where overlays are drawn

Every overlay (the dialog, the menus, the select list, the popover panel and the pickers on it,
the tooltip, the toast stack, the date field's calendar, the navigation flyout, the blocking
screen) is drawn at the end of the page's body. Name a portal target to draw them elsewhere:

```tsx
import { PortalTargetProvider } from '@noix-dev/brix-react';

<PortalTargetProvider target="#app-frame">{app}</PortalTargetProvider>;
```

A target is a selector, an element, or `null`, which draws each overlay where it is declared. A
provider further down sets one for a subtree. The shells you place (`Dialog`, `DialogSurface`,
`PopoverPanel`, `MenuContent`, `MenuSubContent`, `SelectContent`, `Tooltip`, `ToastHost`) take a
`portalTarget` prop that wins over it. A selector is looked up once the page is drawn; one that
matches nothing draws nothing. An element held in state is `null` until its ref fires, and `null`
means in place, so pass `frame ?? undefined`. Inside a target the overlays stack by their layers;
in place, an ancestor with `overflow: hidden` clips them, and their events reach the handlers
above them.

`usePortalTarget()` gives the target the nearest provider names, for a layer of your own that has to
go where brix's overlays go: a selector, an element, `null` for in place, or `undefined` where none
is named.

A target inside a container turned by a quarter turn (a screen mounted in portrait, turned with
`transform: rotate(90deg)`) says so, and the panels anchored in it (the popover panel and the
pickers on it, the select list, the menus, the context menu, the tooltip) open beside their
anchors as the container sees them:

```tsx
<PortalTargetProvider target="#kiosk-frame" rotation={90}>
  {app}
</PortalTargetProvider>
```

`rotation` is `0`, `90`, `180` or `270`, clockwise. It is read with a selector or an element only.
The select list then opens under its trigger, whatever `position` says. A provider further down
without `rotation` says no turn for its own target. Only the turn is mapped: a skew or an uneven
scale is not.

## The language

The families that write dates, times, numbers, money or time zones take a `locale` prop. Say the
language once for a tree instead:

```tsx
import { UiLanguageProvider } from '@noix-dev/brix-react';

<UiLanguageProvider language="en-GB">{app}</UiLanguageProvider>;
```

A family's own `locale` wins. A provider further down sets one for a subtree and wins over an
outer one. Without a provider a family reads `<html lang>` where it read it before, and the
segmented bar, the filter check menu and the text limit counter keep the runtime's own language.
It is not the Vue package's provider: a Vue `createUiLanguage` does not reach a React tree.

## Showing `UpdateNotice`

`UpdateNotice` draws nothing until `available` is true, and nothing in the package sets it for
you. Create the store once, outside render, with the running build and a function that reads
the deployed one; start it in an effect, read `available` with `useSyncExternalStore`, and hand
the notice what to do on a reload and a dismissal:

```tsx
import { useEffect, useSyncExternalStore } from 'react';
import { parseBuild } from '@noix-dev/brix-core';
import { createUpdateCheck, UpdateNotice } from '@noix-dev/brix-react';

const check = createUpdateCheck({
  // The running build; `null` (a dev server, a test) means never check.
  build: { version: '1.4.0', commit: '9c7faf4' },
  // The deployed build, or null when it cannot be read. Required, with no default.
  fetchVersion: async () => {
    const response = await fetch('/version.json', { cache: 'no-store' });
    return response.ok ? parseBuild(await response.json()) : null;
  },
  // Optional: `intervalMs` (default `UPDATE_POLL_MS`, five minutes) and `reloadEventName`, the
  // chunk-load event your bundler fires on `window` when a script of the old build is gone.
});

export function UpdateBanner() {
  useEffect(() => {
    check.start();
    return () => check.stop();
  }, []);
  const available = useSyncExternalStore(check.subscribe, () => check.available);

  return (
    <UpdateNotice
      available={available}
      onReload={() => window.location.reload()}
      onDismiss={check.dismiss}
    />
  );
}
```

`start()` polls every `intervalMs` and checks again when the tab becomes visible; `check()` asks
once, now. `dismiss()` hides the notice until a different build is deployed. The notice never
reloads the page itself: a reload throws away unsaved input, so `onReload` is your call.
