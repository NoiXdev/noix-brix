# 0014 — A second door for the families that carry a library

## Context

`@noix-dev/brix-vue` exports exactly `.`, `./styles.css` and `./package.json`, and the root barrel
re-exports every component. That was right while no component needed a third-party library.
Seven families coming in the next wave do: a rich-text editor, a code editor, an image
cropper, a charting library, and a date library behind the three date pickers. The intent is
that a consumer who never renders an editor never installs one, so each library is an
_optional_ peer dependency.

That cannot work behind a single barrel. A bundler resolves every import in `index.ts`
whether or not the consumer renders the component, so a consumer without the optional peer
installed would get a failed build for a component they never used. An optional peer would be
a build failure, not an absent component.

## Decision

A family that carries an optional peer, or statically imports a family that does, leaves the
root barrel and gets its own subpath, `@noix-dev/brix-vue/<family>`. Nine do (seven carry a peer; two,
`image-upload` and `comment-composer`, are behind a door for what they IMPORT). Re-derived from
`packages/vue/package.json`'s `exports` map rather than counted up from the number written here
before:

- `rich-editor`
- `code-editor`
- `image-crop-dialog`
- `image-upload`: it carries no library of its own, but it statically imports `image-crop-dialog`,
  so a consumer reaching it through the barrel would pull the optional peer in anyway (the
  rule at the end of the Consequence section; the owner's decision, 2026-11-27)
- `chart`
- `date-picker`
- `date-range-picker`
- `date-time-picker`
- `comment-composer`: the second of the import-only kind, and the same rule as `image-upload` one
  step further out — it carries no library, and it does not import a library-bearing family's
  library either. It statically imports `rich-editor`, whose own optional peers are three tiptap
  packages. Proven rather than argued: exporting it from `src/index.ts` on purpose reddens
  `pnpm proof` with "the root barrel reaches an editor family or one of the eight editor
  packages", naming the `rich-editor` module ids (measured 2026-12-02). Its two siblings,
  `CommentMessage` and `CommentThread`, reach no library and stay in the barrel — the
  `FileUpload` half of the same pattern.

The date library is three subpaths rather than one because it is reached through the
calendar panel, which the range and date-time pickers import from the single-date one. Making
it "optional" as a single family would mean a consumer could have no date field at all, which
is not a trade anyone is offering.

The 48 families that neither carry an optional peer nor import a family that does keep the
barrel (57 in the catalogue, less the nine doors — re-derived, not carried forward), so
`import { Button } from '@noix-dev/brix-vue'` is unchanged. The pattern is not new: `@noix-dev/brix-core`
ships `./appearance` beside `.`, and `@noix-dev/brix-tokens` ships `./contrast`.

Two alternatives were rejected:

- **`defineAsyncComponent` behind the barrel.** It moves the failure from build time to run
  time. A consumer would meet the missing library in front of a user rather than in CI.
- **Hard dependencies on all five libraries.** This is the "a dependency per component"
  anti-goal verbatim: someone installing the package for a checkbox must not thereby install
  a charting library, a cropper and two editors.

## Consequence

As each such family lands, the `exports` map grows by one entry, and "`src/index.ts`
is the only door" in `CLAUDE.md` invariant 9 stops being true for them. A
component's import path will then depend on whether it carries a library, which a consumer
has to know, so a family that carries one must ship that fact with it: its subpath named in
its own header comment and in the user-facing docs. A family that later gains an optional peer must move behind
a subpath, which changes its import path and is a breaking change for its consumers; so the
list is closed on purpose and grows only by amending this decision. Each subpath needs its
peer declared in `peerDependenciesMeta` as optional, and a component that statically imports a
subpath family lives behind a subpath itself, because the barrel is what forces the bundler to
resolve the peer (the owner's decision of 2026-11-27, which added `image-upload` on that ground).

## If this turns out wrong

If the split proves a nuisance for consumers, the barrel can re-export the nine families
again, but only by making their libraries hard dependencies or by accepting build failures,
since the barrel is exactly what forces the bundler to resolve them. What is cheap is the
subpaths themselves: they can be added one at a time and removed by pointing them at the
same files. What is not cheap is the import path. Every consumer who has written
`@noix-dev/brix-vue/chart` would have to change it, so treat the nine names as public API from the
first release that carries them. The cost of being wrong in the other direction, keeping one
door, is paid by every consumer at once: all five libraries installed, or a build that breaks
on a component they never rendered.

## Measured afterwards (2026-11-27)

A correction of fact, not a change of decision; the decision, its status and the list of seven
stood as written when this note was made, and the list became eight by an amendment the same day.

While writing the tarball proof for the three date families, both claims this decision argues
from were measured for them, and neither holds.

- **"A consumer who never renders a date field never installs the library."** `reka-ui`
  (2.11.0 as this repository resolves it) lists `@internationalized/date` as a direct
  dependency, and `@noix-dev/brix-vue` depends on `reka-ui`, so the library is in every consumer's
  tree either way.
- **"A barrel that reached the library would fail a consumer's build."** Measured by exporting
  `DatePicker` from the barrel on purpose and building an application that declares nothing but
  the three packages and `vue`: the package manager links the library beside `@noix-dev/brix-vue`
  (reka's copy satisfies the optional peer), so the build resolved and compiled
  `CalendarPanel.vue` with its import of the library (820 and 823 modules transformed in two runs) and failed only
  when the proof's own check, run at `buildEnd`, reported it. Tree-shaking made it worse: with
  the regression in place, an application that used only `Button` built green and its bundle
  held no trace of it.

What the split still buys for the three date families is smaller than the decision says: a
declared peer contract (a consumer who renders a date field is told to depend on the library
themselves, rather than relying on `reka-ui` carrying it), and an invariant a machine can hold,
which `scripts/tarball-proof.sh` now does by checking that no module of `@noix-dev/brix-vue` imports the
library, on the module graph, because neither the install, nor the build, nor the bundle can see
it.

- **"A barrel that reached the cropper would fail a consumer's build"** (measured 2026-11-27,
  the cropper slice). `image-crop-dialog` was exported from the barrel on purpose and the
  proof run: it did **not** fail at the install, which holds, because the optional peer is
  installed by nobody and was asserted absent from the bare application's tree. It failed only
  at the proof's module-graph check, which saw the family in the graph. So the second half
  of the original argument, that an absent optional peer is a build failure, is false for the
  cropper exactly as it was for the date library: the build resolves the missing import to a
  virtual optional-peer module and carries on.

For `rich-editor`, `code-editor` and `chart` the original argument is untouched, but that is
reasoning and not a measurement: the nine direct dependencies of `reka-ui` 2.11.0 were read
and none is an editor or chart library, but the libraries those families will use are not
chosen yet, so nothing could be built against them.

Whether the three date subpaths stay is open and the owner's call.

## Amendment (2026-12-08): the React package takes the same doors

The React package follows this decision under the same subpath names:
`@noix-dev/brix-react/<family>` for every family that carries an optional peer or statically
imports a family that does. It starts with the cropper pair. `ImageCropDialog` ships as
`@noix-dev/brix-react/image-crop-dialog` and carries `cropperjs` (`^2.3.1`), declared in
`devDependencies`, in `peerDependencies` and as optional in `peerDependenciesMeta`, the same
three places and the same range as in `packages/vue/package.json`. `ImageUpload` ships as
`@noix-dev/brix-react/image-upload` for the reason the Vue one does: it imports the dialog
relatively and no library of its own. Neither family, nor any name of theirs, is in the React
barrel, and `packages/react/src/entry.test.ts` pins both the barrel's keys and each door.

Which React families are doors is read from `packages/react/package.json`'s `exports` map,
never from a count written here. The other families behind a Vue door are not ported yet; each
takes its Vue door's name when it is, so a consumer who moves between the two packages changes
the package name and nothing else. The nine names above remain the Vue package's list.

The proof holds the invariant for both packages. The React application, with `cropperjs`
installed, renders both doors and asserts that the bundle carries each family and the library.
A bare React application, the same manifest without `cropperjs`, imports `Button` from the
barrel and proves two things separately, as the Vue one does: the install (no `cropperjs` and
no `@cropper/*` package present, and the build passes) and the module graph (neither cropper
family, nor the library, nor the stand-in Vite puts in place of an absent optional peer is in
it). The graph is the half that catches a regression. Measured by exporting `ImageCropDialog`
from the React barrel on purpose: the build with the graph check taken out still passed, its
bundle was byte for byte the clean one, and only the graph check failed, naming the family's
modules and the optional-peer stand-in. This is what the cropper measurement above found for
the Vue barrel.

`pnpm api` follows the doors: the React program is rooted at the barrel and at every
`.ts`/`.tsx` target of the exports map, so a door family's `react.importPath` names its subpath
and `react.peers` lists the optional peers its module graph reaches, through a sibling door as
well (`image-upload` lists `cropperjs`).

## Amendment (2026-12-08): the chart, editor and comment doors, with no wrapper packages

This supersedes one sentence of the amendment above, "The other families behind a Vue door are
not ported yet": after this one, only the three date doors are not ported, and the rest of that
amendment stands. The React package takes four more of the Vue doors under their Vue names.
`@noix-dev/brix-react/chart` exports `BarChart`, `StackedBarChart` and `SERIES_ROLES` and carries
`chart.js` (`^4.6.1`). `@noix-dev/brix-react/code-editor` exports `CodeEditor`, `SYNTAX_ROLES`,
`syntaxHighlighting` and the type `SyntaxRoleNames` and carries `codemirror`, `@codemirror/state`,
`@codemirror/view`, `@codemirror/language` and `@lezer/highlight`. `@noix-dev/brix-react/rich-editor`
exports `RichEditor` and carries `@tiptap/core`, `@tiptap/starter-kit` and
`@tiptap/extension-link` (each `^3.35.1`). `@noix-dev/brix-react/comment-composer` points at
`components/comments/composer.ts`, exports `CommentComposer` and carries nothing of its own: it is
the React package's second door for what it imports, as `image-upload` is, because it imports the
rich editor's family. `CommentMessage`, `CommentThread` and the comment helpers stay in the barrel,
as in Vue. Every library is declared in the same three places as the cropper. The list of React
doors is still read from the exports map, and the Vue package's list above is unchanged.

**Decision: each React family drives its library itself, with no wrapping package.** The Vue
charts render through `vue-chartjs` and the Vue rich editor through `@tiptap/vue-3`; the Vue code
editor already builds CodeMirror's view itself, as both crop dialogs drive `cropperjs`. The React
families take neither a React counterpart of the first nor `@tiptap/react`: each builds the
library's own instance, `chart.js`'s `Chart`, CodeMirror's `EditorView` and `@tiptap/core`'s
`Editor`, in an effect and destroys it in that effect's cleanup, through one private hook per
family (`useChartInstance.ts`, `useEditorView.ts`, `useEditorInstance.ts`), which no door
exports. The reasons are one pattern for every library family and fewer optional peers for a
consumer to install and keep in step.

What it costs:

- **The lifetime is this repository's code.** For the chart and the rich editor, the hook does
  what `vue-chartjs` and `@tiptap/vue-3` did for the Vue family: build the instance, apply a prop
  change to the running one, and destroy it, and the chart draws the canvas markup `vue-chartjs`
  draws, which was probed and restated by hand. StrictMode's double build is React's own cost on
  top of that. The code editor's hook is not a cost of this decision: the Vue code editor already
  builds CodeMirror's view itself, including the guard against a dynamic import that settles
  after the component has gone, and the React hook restates it.
- **The React and the Vue peers differ in two names.** `@tiptap/core` is declared where the Vue
  package declares `@tiptap/vue-3`, and nothing stands for `vue-chartjs`. The import path is the
  same in both packages; the install line is not.
- **The echo rules are restated, not shared.** The Vue code editor tells its own edit from an
  outside value by a flag cleared on the next microtask, which a React parent's answer can come
  after, so the React editor marks the edit and clears the mark in the commit that carries the
  answer. Where the two can still differ is in `docs/residuals.md`.

If this turns out wrong, a wrapper can be put inside a family's hook without changing its props or
its door, since the hook is private; what changes is the peer list, which is what a consumer
installs.

**Measured for these doors.** The original argument of this decision is that a barrel reaching an
absent optional peer fails a consumer's build. The measurement note above left it standing for the
editors and the chart on reasoning alone. For the React rich editor it was measured, and it holds:
exporting `RichEditor`, and then `CommentComposer`, from the React barrel on purpose failed the bare
build even with the module-graph check taken out, because the family imports the named binding
`Editor` from `@tiptap/core` and Rollup refuses a named import from the stand-in for an absent
optional peer. The graph check failed as well and named the modules. No such run was made for the
chart or the code editor, so for those two the argument is still reasoning; the graph check's
pattern names their families and libraries all the same.

## Amendment (2026-12-09): the date doors, and a React consumer has none of their libraries

This supersedes one sentence of the amendment above, "only the three date doors are not ported": the
React package now takes those three as well, under their Vue names, and every Vue door has its React
twin. `@noix-dev/brix-react/date-picker` exports `DatePicker`, `UntilDatePicker`,
`provideDateFieldGuard` and the type `DateFieldGuard`; `@noix-dev/brix-react/date-range-picker`
exports `DateRangePicker`; `@noix-dev/brix-react/date-time-picker` exports `DateTimePicker`. None of
those names is in the React barrel, and `packages/react/src/entry.test.ts` pins each door and the
barrel's keys. The list of React doors is still read from `packages/react/package.json`'s `exports`
map, and the Vue package's list above is unchanged.

**The three carry three libraries, not one.** The React calendar is built on React Aria's hooks (ADR
0026), so the doors carry `react-aria` (`^3.54.0`), `react-stately` (`^3.52.0`) and
`@internationalized/date` (`^3.12.4`, the Vue package's range), each declared in the same three
places as the cropper. Only `components/date-picker/CalendarPanel.tsx` imports them; the range and
the date-and-time pickers reach them only through `../date-picker`, which is why they are doors for
what they import as much as for a library, as the Vue two are. The React and the Vue peers therefore
differ in four names now, not the two the amendment above counts: `react-aria` and `react-stately`
have no Vue counterpart.

**A React consumer has none of them by default**, which is the opposite of the Vue half and the
reason the original argument of this decision holds here where the note "Measured afterwards" found
it false for Vue. `reka-ui` depends on the date library, so every Vue consumer has it installed;
`radix-ui` does not, and nothing else in a React consumer's tree brings any of the three. The
proof's bare React application asserts all three absent, with the whole `@internationalized` scope.

**Measured for these doors.** Exporting `DatePicker`, and then `DateRangePicker`, from the React
barrel on purpose failed the bare build on its own, as the rich editor's does and unlike the
cropper's: the calendar imports named bindings statically (`parseDate` first) and Rollup refuses a
named import from the stand-in for an absent optional peer. The module-graph check failed with it
and named the family's modules and four stand-ins (`@internationalized/date`,
`react-aria/I18nProvider`, `react-aria/useCalendar`, `react-stately/useCalendarState`);
`DateRangePicker` was caught through `../date-picker`. No such run was made for `DateTimePicker`,
which reaches the libraries the same way. The record of both runs is the header comment of
`scripts/tarball-proof.sh`.

## Amendment (2026-12-10): optional peers inside a door, loaded for a prop

The rich editor's three presets (mentions, tables, uploads) brought five more optional peers to its
door in both packages: `@tiptap/extension-mention`, `@tiptap/suggestion`, `@tiptap/extension-table`,
`@tiptap/extension-image` and `@tiptap/pm`, each declared in the same three places as the three
tiptap packages the editor always needs, at the same range. `@tiptap/suggestion` declares
`@floating-ui/dom` as a peer of its own; brix does not declare it, and the READMEs name it, because
a package manager that does not install peers leaves a consumer of `mentions` without it.

**A door's optional peers are now of two kinds.** The three the editor always needs are installed by
anyone who imports the door, as before. The five are installed only by a consumer who gives the
preset that needs them, and that is held three ways rather than declared:

- **The import shape.** The editor reaches the presets' module (`presetRuntime.ts`, which holds the
  libraries' loading, the mention list, the table menu and the upload block) only by `import()`,
  and that module reaches each library by `import()` for its own prop. No module the editor or the
  comment composer reaches statically imports a preset library, the mention list, the table menu
  or the upload module.
- **The type check.** The packages ship source, so a consumer's `tsc` or `vue-tsc` reads every
  module of the family, and it resolves every `import()` specifier it sees. Each such line of a
  preset library therefore carries a `@ts-ignore` (an expectation would fail in this repository,
  where the libraries are installed), and what it returns is read through the family's own
  structural types. Nothing the family imports names a type of a preset library.
- **The failure.** A preset whose library cannot be loaded leaves today's editor, writes one
  `console.error` naming the packages to install, and emits `preset-error` (Vue) or calls
  `onPresetError` (React), once. The editor never fails to appear for a preset, and never flattens
  the value: it is built read-only and made editable only when the value round-trips through the
  plain schema unchanged; a value holding a mention, a table or a picture stays read-only and
  nothing is reported for it.

**"Only for the preset they give" is a claim about Vite (and Rollup), not about every bundler.**
Vite stands an absent optional peer in with a virtual module, so the `import()` lines of
`presetRuntime.ts` build whether or not the five are installed. A bundler that resolves every
`import()` specifier while it builds does not: esbuild's bundling of a plain-editor application
without the five was probed and fails with "Could not resolve" on `@tiptap/pm/state`,
`@tiptap/pm/view` and the three extension packages, at `presetRuntime.ts`. A consumer on such a
bundler installs the five, or marks them external, even for an editor given no preset. webpack
was not tried. Nor does an editor given no preset carry none of their code: `presets.ts` (the
mention bridge, the public types and the pure helpers) is imported statically and stays in the
entry chunk; everything else is in the chunk `import()` reaches.

The proof holds the first two: an application per package that installs the doors without the five
(and without `@codemirror/lint`, the code editor's diagnostics library, which takes the same
`@ts-ignore` and structural type) type-checks strictly, builds, reaches each preset library and
stand-in by `import()` only, and has none of the presets' modules, the list, the table menu or the
menu family in the static closure of its entry chunk. `@tiptap/pm` and `@codemirror/lint` reach the
store through the tiptap packages and `codemirror` whatever the manifest says, so for those two the
install proves nothing and the chunk check is what speaks. Three regressions made it fail (a preset
type imported, a used static import of the run time, one of the list); the section's header in
`scripts/tarball-proof.sh` records what each one tripped.

**What it costs if it turns out wrong.** The `@ts-ignore` lines silence any other error on the same
line, so a mistyped specifier would surface only at run time, through the failure path above. The
specifiers are pinned by the load recorders in both `RichEditor` suites.

## Amendment (2026-12-10): a door family may import a barrel family's module, never the reverse

`Prose`, in the barrel, draws stored text with the rich editor's own content rules, so the two
families share one module of class strings. That module lives in the barrel family, as
`prose/contentRules.ts` in each package, and the rich editor, a door family, imports it from
there. The direction is the rule: **a door family may import a pure module of a barrel family;
a barrel family never imports anything of a door family's directory**, so a door directory
stays sealed and the proof's graph checks need no hole. An earlier layout put the module in
`rich-editor/` and let it through the proof and the React barrel suite by name; both exemptions
are gone, and the graph checks again fail on any module of the directory.

The module imports nothing at all (each editor suite reads its source for an import, an
`import()`, a `require(` and a re-export) and exports three strings: `RICH_CONTENT_RULES`, the
elements every editor writes, and `RICH_MENTION_RULES` and `RICH_IMAGE_RULES`, two of the nodes
the presets add. The spec named one export; the presets had landed first, and a viewer has to
draw what they store. The editor's table rules stay in the editor, because `Prose` draws the
approved design's table and not the editor's, and a string only one family uses is compared in
that family. `parity:check` compares the three strings in `prose`, where `Prose` draws them; the
editor's use of them is a constant from another directory, which the check does not follow, and
is held by the editor's pins of its content class instead.

**What it costs if it turns out wrong.** A later barrel family that wanted a door family's module
would have to move the module out first, as this one did. The rule says so before anyone adds
the exemption back.

## Amendment (2026-12-14): the QR code door, one more optional peer in each package

`@noix-dev/brix-vue/qr-code` and `@noix-dev/brix-react/qr-code` export `QrCode`, and neither
barrel names it. Its library, `uqr` (`^0.1.3`), is declared in the same three places as the
cropper, at the same range in both packages, and is the twentieth library of the React proof
application. One module of the family, `qr-code/loadGenerator.ts`, names it, and only with
`import()`, so an application that draws no code fetches no generator chunk. ADR 0036 records the
rest of the decision.

The proof holds it the two usual ways. Its first Vue application and its React application install
`uqr`, render the door, and find the family's witness and the library's in the bundle. The two bare
applications do not install it (asserted), and their module-graph checks fail on any module of
`qr-code/`, on `uqr`, or on its stand-in.

**Measured for this door.** I exported `QrCode` from the Vue barrel on purpose, and then from the
React barrel. Each time, every check before the bare build stayed green. The bare build then
failed on the graph check, which raised the build's first error. In Vue the check named the
family's index, `QrCode.vue` and its script block, `loadGenerator.ts`, and the stand-in
`__vite-optional-peer-dep:uqr:@noix-dev/brix-vue:false`. In React it named the family's five
modules and `__vite-optional-peer-dep:uqr:@noix-dev/brix-react:false`. No run was made with the
graph check taken out. Whether the build fails without it is not measured: the generator is
reached by `import()` of a namespace, not a named binding, so the cropper's case is the likely
one.

## Amendment (2026-12-17): the month navigator door, a door for what it imports

`@noix-dev/brix-vue/month-navigator` and `@noix-dev/brix-react/month-navigator` export
`MonthNavigator`, and neither barrel names it. It is a door for the calendar view's reason: it
takes the week-start rule from the date fields' calendar (`date-picker/CalendarPanel.vue`, and
`CalendarPanel.tsx` in React), which carries the date library, or the three date libraries in
React. It declares no peer of its own and names no library itself, which each package's entry
suite holds. Its grid, its keys and its marks are core's (`monthGrid`, `calendarGridKey`,
`calendarMarks`), so the only reach into the date family is that one rule. Moving the locale week
start into core would let both calendar families leave their doors; that is a separate decision
for both, and the stage 10 page left it so.

The Vue door is in `DOORS_COVERED`: it renders under a server and hydrates without a warning,
as the calendar view does (ADR 0034).

The proof opens it the usual ways. Its first Vue application and its React application import it
from its subpath and render it. The React application asserts a family witness held to the
one-writer rule, the week column's `data-slot`, `month-navigator-week-col`, written in
`MonthNavigator.tsx` alone. The bare React application's date check now names the family's
directory beside the four date families. The bare Vue application needs no new line: a barrel that
reached the family would reach `CalendarPanel.vue`, a module of `@noix-dev/brix-vue` that imports
the date library, and that importer is what its graph check fails on.

**Not measured for this door.** No run exported `MonthNavigator` from either barrel on purpose, so
the claim that the graph checks catch it rests on the calendar view's and the date fields' runs,
which reach the libraries through the same file.

## Amendment (2026-12-18): the merge-field preset adds no optional peer

The rich editor's fourth preset, `mergeFields`, declares no new optional peer in either package.
Its chip is a node built from the editor's own library (`@tiptap/vue-3`, `@tiptap/core` in React),
which every editor already installs. Its typed trigger reuses two of the five preset libraries the
mention preset already declares, `@tiptap/suggestion` and `@tiptap/pm`, loaded with `import()` only
when the trigger is on; when they cannot be loaded, the chips, the typed and pasted rules and the
Field menu stay, and only the trigger is dropped.

Its run time (`mergeFieldRuntime`) and its Field menu (`RichEditorFieldMenu`) are reached through
`presetRuntime`, by `import()` only when `mergeFields` is given. A consumer's toolbar menu
(`RichEditorActionMenu`, drawn for an action with `items`) is loaded by `import()` the first time
such an action is given. Both menus draw the menu family, which must stay out of a plain editor's
entry chunk, so the proof's entry-chunk pattern names the three new modules beside
`presetRuntime`; a used static import of the action menu in the Vue `RichEditor.vue` failed that
check on 2026-12-18 and named the menu family's modules it pulled in.

The module of content rules (`prose/contentRules.ts`) now exports four strings, the fourth
`RICH_MERGE_FIELD_RULES`. It still imports nothing, and the editor still imports it from the barrel
family `prose`, as the amendment of 2026-12-10 allows. `Prose` draws a chip with core's
`createMergeFieldElement`, never with the editor's module.

## Amendment (2026-12-19): the recurrence field door, a door for what it imports

`@noix-dev/brix-vue/recurrence-field` and `@noix-dev/brix-react/recurrence-field` export
`RecurrenceField`, and neither barrel names it. It is a door for the month navigator's reason: the
builder's last date is a `DatePicker`, which carries the date library, or the three date libraries
in React, and the field takes the week-start rule from the date fields' calendar as well. It
declares no peer of its own and names no library itself, which each package's entry suite holds.
The rule is read, written and described in core (`recurrence.ts`), with no library.

The Vue door is in `DOORS_COVERED`: its example renders under a server and hydrates without a
warning (ADR 0034).

The proof opens it the usual ways. Its first Vue application and its React application import it
from its subpath and render it. The React application asserts a family witness held to the
one-writer rule, the builder's `data-slot`, `recurrence-field-builder`, written in
`RecurrenceField.tsx` alone. The bare React application's date check now names the family's
directory beside the month navigator. The bare Vue application needs no new line, for the month
navigator's reason: a barrel that reached the family would reach `CalendarPanel.vue`.

**Not measured for this door.** No run exported `RecurrenceField` from either barrel on purpose, so
the claim that the graph checks catch it rests on the date fields' runs, which reach the libraries
through the same file.

## Amendment (2026-12-19): the chat composer door, a door for what it imports

`@noix-dev/brix-vue/chat-composer` exports `ChatComposer`, and the barrel does not name it. It is
`comment-composer`'s kind: it carries no library and declares no peer, and it renders
`RichEditor`, whose tiptap packages are optional peers. Its door module is one module of the
barrel family `chat` (`chat/composer.ts`), as the comment composer's is of `comments`:
`ConversationList`, `ChatStream` and `ChatMessage` reach no library and stay in the barrel, and the
types the composer takes are exported from there. Stage 13's approved page decided it (decision
1); a composer on a plain text area in the barrel was weighed there and not chosen, because the
page draws mentions in the box.

The Vue door is client-only (ADR 0034): the `chat` example imports the barrel, so no suite renders
the composer under a server. The proof's first Vue application imports it from its subpath and
renders it, with a family witness written in `ChatComposer.vue` alone, its footer's `data-slot`,
`chat-composer-foot`. The bare application needs no new line: a barrel that reached the composer
would reach the editor's directory, which its graph check already names.

The React door is the same, under the same name: `@noix-dev/brix-react/chat-composer` points at
`components/chat/composer.ts` and exports `ChatComposer`, and `components/chat/index.ts` does not
name it. The proof's React application imports and renders it, with the witness
`chat-composer-foot` written in `ChatComposer.tsx` alone, and the bare React application's graph
check names the chat directory's two composer modules, beside the comment composer's two and the
editor's directory. `src/entry.test.ts` holds the door's one key, its `exports`
entry and the barrel walk that must not reach either module.

**Not measured for this door.** No run exported `ChatComposer` from either barrel on purpose; the
claim that the graph checks catch it rests on the comment composer's runs (Vue on 2026-12-02,
React with the slice that ported it), which reached the editor through the same import.

## Amendment (2026-12-20): the location map door, and a library whose stylesheet is not shipped

`@noix-dev/brix-vue/location-map` and `@noix-dev/brix-react/location-map` export `LocationMap`, and
neither barrel names it. Its library, `leaflet` (`^1.9.4`), is declared in the same three places as
the cropper, at the same range in both packages, and is the twenty-first library of the React proof
application. One module of the family, `location-map/loadMap.ts`, names it, and only with
`import()`, so a server draws the map's loading state and an application that draws no map fetches
no library chunk. The library ships no types, so the module describes the few parts of its API the
family calls, and adds no types package. The React family drives the library with no wrapper
package: one private hook, `useLeafletMap`, builds the map in an effect and removes it in the
effect's cleanup, with the cancel flag belonging to the run, so StrictMode leaves exactly one.

**The library's stylesheet is not shipped, and not imported.** Importing it from the family would
put a global stylesheet into every consumer's bundle by a side effect of a component file, outside
the one Tailwind root invariant 8 asks for, and its `z-index` values (up to 1000 on its controls)
outside the layer scale of ADR 0018. Asking the consumer to import it would add a fourth stylesheet
line for one family. Instead the family draws only the library's tile layer and turns off every
part the stylesheet exists to style (its controls, its attribution, its markers and pop-ups, its
zoom animation), and states the few rules the tile layer needs as utilities on its canvas element:
panes, layers and tiles placed absolutely at the top left, a tile's size kept against Preflight, an
unloaded tile hidden. They compile through the package's own `@source` like every other class, reach
that element alone, and set no layer; the box and the canvas are both `isolate`, so whatever stacking
the library writes stays inside them. What this costs if it is wrong: a library release that needs
a further rule for its tiles shows broken or mispositioned tiles with no error, which no test here
can see, because the test document lays nothing out. The jsdom suites pin what they can (the
library's element holds no tab stop, no control and no marker; an arrow key on it moves nothing),
and the rest is in `docs/residuals.md`.

The proof's lists name the door and the library as they name the QR code's: the first Vue
application and the React application install `leaflet` and render the door, the two bare ones do
not install it (asserted), and both graph checks fail on a module of `location-map/`, on `leaflet`
or on its stand-in. The family's witness is the attribution's `data-slot`, written in one shipped
file of each package, and the library's is `_leaflet_id`, the property it stamps on every object it
tracks, written in no file of either package's `src`.

**Not run for this door.** This amendment arrived with the door and the proof was not run with it:
no regression run exported `LocationMap` from either barrel, the library witness was chosen from
the library's source rather than measured in a bundle, and whether the bare build fails without
the graph check is not known.

## Amendment (2026-12-20, later): the location map's stylesheet ships through its door

The owner reversed the paragraph above on the library's stylesheet, as the approved page's decision
7 had it: "the library's stylesheet is imported by the door, not by `styles.css`". In each package
the family module the door exports (`LocationMap.vue`, `LocationMap.tsx`) imports
`leaflet/dist/leaflet.css`; no other file names it, and `styles.css` and the barrel never reach it,
which `entry.test.ts` pins in both packages. Not the door's `index.ts`: it only re-exports, and
the packages' `sideEffects` names only `.css` files, so a bundler may skip that module and the
import with it, where the component module, whose export is used, is always kept. The
canvas utilities that only restated the sheet (positions, a tile's size and visibility, its blend,
the zoom origin, the touch actions, Safari's tile level and the tap highlight) are gone; the family
keeps `isolate` on the box and the canvas, which hold the sheet's pane `z-index` values (up to 1000)
inside the map and under the layer scale of ADR 0018.

The sheet is unlayered and Tailwind's utilities are in `@layer utilities`, so a rule of the sheet
outranks a utility on the same property whatever their specificity. Read against every element the
family styles, two of its rules reach one: `.leaflet-container`'s `background: #ddd`, which would
stand in for the box's `--muted` while tiles load, cleared on the canvas with `bg-transparent!`;
and `.leaflet-grab`'s grab hand, which the interactive box overrides with
`[&_.leaflet-grab]:cursor-[inherit]!` from the box, because the canvas's class is never rewritten
(the library keeps classes of its own on it). An important utility is the one weight that outranks
an unlayered rule. The family's marker, zoom plate, attribution and states are outside the
library's element and carry none of its classes, so no other rule of the sheet reaches them.

What this costs: importing the door now needs `leaflet` installed to build, because the stylesheet
import is static; the sheet is a global stylesheet outside the application's one Tailwind root,
whose rules reach only the library's own class names; and a map drawn inside a shadow root does
not get it, because a stylesheet a module imports goes to the document, so that consumer imports
the sheet into the root's own stylesheet (`docs/usage.md`), where the restated utilities reached
the root with the rest of the package's classes. The proof's graph checks already fail on any
module path under `leaflet`, the sheet's included; the first applications' built CSS is asserted to
carry it. Not run.

## Amendment (2026-12-25): the rule builder door, a door for what it imports

`@noix-dev/brix-vue/rule-builder` and `@noix-dev/brix-react/rule-builder` export `RuleBuilder`
(and the type `RuleBuilderValueSlotProps`), and neither barrel names it. It is a door for the
recurrence field's reason, as stage 24's approved page decided (R-4 A): a rule on a `date` field
draws a `DatePicker` for its value, which carries the date library, or the three date libraries in
React. It declares no peer of its own and names no library itself, which each package's entry
suite holds. The model, its operators, its words and its edits are core's (`ruleBuilder.ts`), with
no library, so a caller that only reads or writes rules needs no door at all.

The Vue door is in `DOORS_COVERED`: its example renders under a server and hydrates without a
warning (ADR 0034).

The proof names it the usual ways. Its first Vue application and its React application import it
from its subpath and render it. The React application asserts a family witness held to the
one-writer rule, the Add a group button's `data-slot`, `rule-builder-add-group`, written in
`RuleBuilder.tsx` alone, and the bare React application's date check names the family's directory
beside the recurrence field. The bare Vue application needs no new line, for the month navigator's
reason: a barrel that reached the family would reach `CalendarPanel.vue`.

**Not measured for this door.** The proof was not run for this amendment, and no run exported
`RuleBuilder` from either barrel on purpose, so the claim that the graph checks catch it rests on
the date fields' runs, which reach the libraries through the same file.

## Amendment (2026-12-25): the Gantt chart door, a door for what it imports

`@noix-dev/brix-vue/gantt-chart` exports `GanttChart`, and the barrel does not name it (stage 23's
approved page, G-13 A). It is a door for the calendar view's reason: the week scale's marks take
the week start from the date fields' calendar (`resolveWeekStart` in
`date-picker/CalendarPanel.vue`), which carries the date library. It declares no peer of its own
and names no library itself, which the entry suite holds. The schedule is worked out in core
(`ganttChart.ts`), with no library: calendar dates counted in UTC days, working days, the push,
the critical path and the connectors' routes.

The Vue door is in `DOORS_COVERED`: its example renders under a server and hydrates without a
warning (ADR 0034), because it is given `today` and reads the document only once mounted.

The proof's lists name the door beside the month navigator: its first Vue application imports it
from its subpath and renders it. The bare Vue application needs no new line, for the month
navigator's reason: a barrel that reached the family would reach `CalendarPanel.vue`.

The React twin takes the same door under the same name, `@noix-dev/brix-react/gantt-chart`, for
the same reason: it takes `resolveWeekStart` from `date-picker/CalendarPanel.tsx`, the one React
file that imports the three date libraries, and names none of them itself. The proof's React
application imports it from its subpath and renders it, with a bundle witness for the family (its
separator's `data-slot`, written in `GanttChart.tsx` alone), and the React date graph check reaches
`gantt-chart/` beside the month navigator and the recurrence field.

**Not run.** The proof was not run for either door, and no run exported `GanttChart` from either
barrel on purpose, so the claim that the graph checks catch it rests on the date fields' runs.

## Amendment (2026-12-25): the workflow builder door, a door for what it imports

`@noix-dev/brix-vue/workflow-builder` and `@noix-dev/brix-react/workflow-builder` export
`WorkflowBuilder` (and the types of its slot or render-prop arguments), and neither barrel names it.
It is a door for the rule builder's reason, as stage 24's approved page decided (W-17 A): a branch's
condition and a `rules` setting are drawn by `RuleBuilder`, imported from `../rule-builder`, whose
date rule draws a `DatePicker`. It declares no peer of its own and names no library itself, which
each package's entry suite holds. The model, the catalogue, the layout, the problems and every edit
are core's (`workflow.ts`), with no library, so a caller that only reads, checks or writes the saved
object needs no door at all.

The Vue door is in `DOORS_COVERED`: its example renders under a server and hydrates without a
warning (ADR 0034).

The proof names it the usual ways. Its first Vue application and its React application import it
from its subpath and render it with an empty object. The React application asserts a family
witness held to the one-writer rule, the Tidy button's `data-testid`, `workflow-tidy`, written in
`WorkflowBuilder.tsx` alone, and the bare React application's date check names the family's
directory beside the rule builder. The bare Vue application needs no new line, for the month
navigator's reason.

**Not measured for this door.** The proof was not run for this amendment, and no run exported
`WorkflowBuilder` from either barrel on purpose, so the claim that the graph checks catch it rests
on the date fields' runs, which reach the libraries through the same file.

## Amendment (2026-12-31): a consumer's own node, drawn from the editor's tree

`extensions` has always taken a consumer's own node, but drawn by that node's `renderHTML` alone. The
wrapping packages of the editor library draw a node with a framework component, and neither helps
here: the React one draws nothing unless its own `EditorContent` mounts the editor, and adding it
would be a peer for one function; the Vue one renders each component as a root of its own and copies
the application's context onto it.

Both rich-editor doors therefore export one function beside the editor, `richEditorNodeView`, which
a node takes as its `addNodeView`. Its node view owns one element in the text and puts it, with the
component and what the component reads, on a list kept per editor (`rich-editor/nodeViews.ts`, held
twice). `RichEditor` draws the list from its own tree: a portal per node in React, a `Teleport` per
node in Vue. A component is then a child of the editor, with the contexts, plugins and injections
around it, and no peer is added.

- **One prop.** The component gets `node` (`attrs`, `selected`, `editable`, `updateAttributes`,
  `deleteNode`). In Vue several props would land as attributes on the root of a component that
  declares only some of them. The library's own node object is not handed over.
- **Leaves only.** A node with `content` throws as the editor is built. Its text would have to live in
  an element inside the component's markup, which exists only after the framework has drawn, while
  the library asks for it at once. A leaf covers the case it was asked for: an attachment named by its
  id.
- **The list is found by the editor**, in a `WeakMap`, because the library makes its node views while
  the editor is still being constructed, before the family holds it.
- An attribute is changed step by step (`setNodeAttribute`), not by replacing the node, so a selected
  node stays selected.

The cost if it turns out wrong: the function is one more public name, and a node drawn with it shows
an empty element in an editor that is not `RichEditor`.
