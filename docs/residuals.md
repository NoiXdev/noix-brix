# Open residuals

Things that are known, were left open on purpose, and are held by **no gate and no other
document**. Each entry names the anchor it lives at, why it was left, and what would close it.

Two rules keep this file worth reading. An entry whose anchor no longer matches is a defect in
this file, not a residual: every anchor below was verified against the tree on 2026-12-03. And a
residual already recorded elsewhere is not restated here — a design departure belongs in
`docs/design/README.md`, a measured reading in `packages/tokens/src/contract.json`; those appear
only as pointers under "Recorded elsewhere".

This file exists because the alternative was a per-task scratch ledger under `.superpowers/`,
which `.gitignore` excludes and which therefore lives in exactly one working tree. Removing that
tree removes the record.

## Components

### A counter carries its original host's spacing

`packages/vue/src/components/textarea/TextLimitCounter.vue:83` puts `mt-1` on its own root. That
is the gap it needs under a textarea, which is where it was written. Any `items-center` row that
composes it inherits the margin and sits the counter low.

**Repair:** `cn('mt-1 …', props.class)` on that component, so a host can cancel it. That is a new
public API in the `textarea` family plus regenerated figures for it, which is why the comment
family worked around it by grouping rather than by cancelling it.

### A title is drawn as a `div`, not a heading

`packages/vue/src/components/card/CardTitle.vue:22` and
`packages/vue/src/components/containers/SectionTitle.vue:11` both render a `div`. A page built from
cards and sections therefore has no heading outline, and a screen reader's heading navigation
finds nothing.

**Repair:** a level, as a prop with no default that a consumer must choose, or a rendered `h2`
with the consumer able to override the tag. Both change the rendered element of a shipped
component, so both want a mockup-gate pass for the type scale and a sweep of the pages that
compose them.

### Row selection leaves ten things open

`packages/vue/src/components/data-table/DataTable.vue` draws the box column when `selectedKeys` is
bound; the record is `docs/design/README.md` under `row-selection.html`. Left open on purpose:

- **A group header has no box.** A folded or open group is not picked as a whole; only its rows
  are, and a row under a folded group is not a page key. **Repair:** a header box with its own
  rule for a group whose rows are partly picked, which is a design pass first.
- **There is no range pick.** Shift and a second press do nothing special. **Repair:** an anchor
  key in the table and a rule for what a range spans under sort and under folded groups.
- **No React port.** `DataTable` has no React family yet, so `headSelection`, `withRowSelected` and
  `withPageSelected` are published for Vue only. **Repair:** port the family; the arithmetic in
  `selection.ts` is framework-free.
- **The chosen wash is a ground no `pairs` entry measures.** `--muted-foreground` on `bg-muted/50`
  over a card reads 4.53 / 6.36 / 5.37 / 6.70 / 5.33 / 7.07 (kingfisher, graphite, noix; light then
  dark), checked by hand and in the browser on 2026-12-06, and it is permanent, not transient.
  Kingfisher light clears 4.5 by 0.03. The entry would be an ordinary one: `pairs` already has the
  shape "ink on an N% wash of a role over a ground", and it was deliberately not added in this
  change. **Repair:** add it; it moves the pair count the guarded sentences in `CLAUDE.md` hold.
- **A row whose key is the string `all` gets the test id `data-table-select-all`**, the header
  box's own id. Only a consumer's tests can meet it. **Repair:** renaming the header id, which is a
  contract change with an owner.
- **The near-miss guard is one-sided.** `TableCell` and `TableHead` carry
  `[&:has([role=checkbox])]:pr-0`, so the selection cell has no inline-end padding: a press just
  past the box's end edge lands in the next cell and, on a `rowActivatable` table, activates the
  row. **Repair:** end padding on the selection cell, which widens the column, so a look decision.
- **At `dense` table density the box is taller than the row it sits in.** A cell's block padding
  and line are smaller than the 20px box, so a table with the box column has taller rows than the
  same table without. Not measured in a browser. **Repair:** measure it, then decide whether the
  box shrinks at that density or the rows grow.
- **A refused row that is already in the list stays chosen.** The table never adds or removes a key
  whose row `selectable` refuses, so such a key keeps its box disabled and checked and only the
  caller can drop it. That follows the rule that the list is the caller's. **Repair:** none in the
  table; a caller that wants it gone filters the list.
- **A chosen row and a hovered row draw the same wash**, so a chosen row shows no hover feedback and
  only the box tells the two apart. **Repair:** an owner's design decision on a second, stronger
  wash, which brings back the 4.34 above unless the ink moves too.
- **Every row box is named by the one label "Select row"**, with no row identity, so a screen-reader
  user hears the same name on each row. **Repair:** a label that takes the row's name, or
  `aria-labelledby` pointing at a cell of the row.

At phone width (375px) the playground's family pages overflow horizontally on the data-table page
and the table page alike. That predates row selection and is the playground's page grid, not the
component: the table scrolls inside its own container.

### The toast host resolves a component that may not exist

`packages/vue/src/components/toast/ToastHost.vue:68` calls `resolveComponent('RouterLink')`. In an
application with no router registered, Vue's resolver returns the name string and warns. The
component then works, but the console carries a warning that the consumer cannot act on.

The React host has the other half of the same gap. It knows no router, so a toast's link is a
plain `<a href>` to a string `to` (`packages/react/src/components/toast/ToastHost.tsx:284-287`, and
its docblock says so): following it is a full navigation, and a `to` that is not a string is drawn
with its label and no `href`, so it is not followed at all.

**Repair:** one change closes both: accept the link component through a prop, the way the
navigation family accepts its own, in both packages. Short of that, the Vue host can resolve the
router link only where a link is actually rendered.

### A docblock claims a focus behaviour the component does not have

`packages/vue/src/components/popover-panel/PopoverPanel.vue:60` says "and Tab then leaves it". The
panel wraps `PopoverContentImpl`, which installs a looped `FocusScope`: Tab cycles inside the
panel rather than leaving it. The sentence describes the intent of a different overlay.

**Repair:** correct the sentence, or add a case that pins whichever behaviour is wanted. The
sentence is the only thing wrong; nothing in the rendered panel depends on it.

### A dialog's name check arms a timer that a server never disarms

`packages/vue/src/components/dialog/Dialog.vue` arms a `NAME_GRACE_MS = 1500` timer from a watcher
declared `{ immediate: true }` (lines 152 and 179) and clears it in `onBeforeUnmount` (line 181).
On the client that pairs correctly. A server render never unmounts, so the hook never runs and
the timer is armed once per rendered dialog.

**Repair:** guard the arming on a client check, the way any other browser-only effect in this
package is guarded. The package ships no SSR entry today, which is why it has cost nothing yet.

### The centred frame's bar has an offset no consumer can set

`packages/vue/src/components/frames/FrameCentred.vue:80` wraps the `bar` slot in
`<div data-slot="frame-bar" class="sticky top-0 z-30">`. A consumer owns only the bar's content,
through the slot; the wrapper's offset is the frame's and no prop or class reaches it. An
application whose own header is `fixed`, and so still covers the top of the viewport while the
document scrolls, therefore cannot tell the bar to stick below it, short of reaching in from
outside through `data-slot="frame-bar"`, which is reaching into the component's internals and a
consumer defect. The playground did exactly that until `ade00e3`, which removed it by unsticking
the playground header on the frame routes instead. That answer is the playground's own and is not
available to an application whose header has to stay fixed. The two chromes also share rung 30,
because `docs/decisions/0018-stacking-order.md` gives application chrome one rung, so when an
application has its own chrome and a frame draws a bar, DOM order decides which paints over the
other. The ADR is sound while one chrome exists and says nothing about two.

**Repair:** an offset prop on `FrameCentred`, or a documented rule that an application with a fixed
header unsticks it on frame routes, as the playground does. The prop costs API surface, and the
frame would carry a number it cannot check against the header it sits under; it is the only
answer for a header that must stay fixed. The rule costs nothing in the package and is wrong for
exactly that header. The owner's decision, today, is neither: no prop is added until a real
consuming application needs one, so that the API does not grow ahead of a need.

## Tokens and themes

### Accent sets are measured by no gate

Only `kingfisher` ships accent sets; `graphite` and `noix` state in as many words that they ship
none, and `docs/specs/2026-11-30-wave-3-layout-and-navigation.md` records that an accented section
therefore renders identically to an unaccented one under those two. Nothing measures the sets that
do exist, so a kingfisher accent set could become unreadable without a gate noticing.

**Repair:** an entry kind in the contract for a `data-brix-accent` subtree, measured per set.

### Nothing holds the current and resting inks apart

The contract pairs an ink with its ground and measures that. It has no entry kind that holds two
**inks** distinct from each other, so a theme in which a navigation row's current ink and its
resting ink converge would pass every gate while the menu stopped showing where you are. The
arithmetic for a perceptual distance already exists in `packages/tokens/src/perceptual.ts`.

**Repair:** a third entry kind, ink-versus-ink with a floor, and a decision about what the floor is.

## Tooling and gates

### A red package suite hides the scripts suites entirely

The root `test` script is `pnpm -r --if-present run test && node --test "scripts/**/*.test.mjs"`.
The `&&` means that one failing package suite skips every suite under `scripts/`, so a real
failure there can sit unseen through many runs — it has already done so once.

**Repair:** run both legs and combine their statuses, so a red leg never hides the other.

### A peer dependency no module imports

`packages/vue/package.json` lists `codemirror` in `peerDependenciesMeta` beside
`@codemirror/language`, `@codemirror/state` and `@codemirror/view`. No module under
`packages/vue/src` imports the bare `codemirror` meta package; only the scoped ones are imported.
It may be there to pin resolution.

**Repair:** establish whether a consumer's resolution needs it. It is now frozen into
`packages/vue/src/entry.test.ts`'s exact set, so removing it is a two-place change rather than
silent drift.

### No gated claim anchors the number of subpath doors

The package's subpath exports are counted in prose, and the counts were made auditable by writing
their lists out beside them. Prose discipline is not a gate: a door added or removed without
touching the prose leaves the count wrong and everything green.

**Repair:** a derived claim computed from the exports map, checked the way the catalogue figures
are checked in `scripts/derived-numbers-check.mjs`.

### A playground measurement hangs against a hidden pane

`apps/playground/src/components/FamilyPage.vue` wraps its interactions in `withDeadline`
(line 544), but awaits `nextFrame()` outside it (lines 475, 499 and 536). A browser that is not
painting — a hidden pane, a backgrounded tab — never fires the frame, so the measurement waits
forever instead of failing with the deadline's message.

**Repair:** put `nextFrame()` inside the deadline, or race it against a timeout of its own.

### Two flaky suites, one diagnosed and one not

`apps/playground/src/routes.test.ts` is diagnosed and handled: its two cases walk every route —
one importing each component, the other mounting every view under the router and flushing it,
for which importing is only the first step. That walk took 2,902ms before the comment family's
page and 3,202ms after, against a default 5,000ms budget. Raising one case moved the failure to
its sibling at 5,009ms, because whichever runs first pays the shared import cost; but the budget
is tight because of the mounting, so a faster module graph alone would not settle it. Both cases
now carry explicit 30,000ms timeouts with that measurement as the stated reason.

The `CodeEditor` colour case is **not** fixed: its `flush` helper waits for the content element
rather than for a highlighted mark, so it can read colours before highlighting has run. A
`RichEditor` case has also been seen to fail and recover without being diagnosed at all.

**Repair:** for the first, wait on a highlighted mark. For the second, catch it under a repeated
run before guessing.

## The React slice

Left open by the first six React slices (`85b84ca..d83895e`, then `fdb300b..786022c`, the form
fields, and the fix wave after it, then the surfaces slice, `c1e29a6..52881c6`, then the
primitives slice of ADR 0023: the commits from `build(react): take radix-ui as the headless
primitive library` to `feat(react): add Menu`, the records commit `docs: record what the
primitives slice left open` and `test(react): pin the primitives nested in a dialog`, then the
composites slice: the commits from `feat(react): add ConfirmDialog` to `feat(react): add
MorphSelect` and the records commit `docs: record what the composites slice left open`, then the
popover slice: the commits from `feat(react): add ColourPicker` to `feat(react): add
AddressField` and the records commit `docs: record what the popover slice left open`). Every
anchor in this section was verified against the tree on 2026-12-07, after the popover slice;
the sections above keep their own date.

### Server rendering is not promised

The package is written and tested for the client: `packages/react/vitest.config.ts:11` sets the
test environment to `jsdom`, and no suite renders under a server. The package
ships no server entry.

**Repair:** a case that renders each family to a string under a server renderer, and a decision
whether the package promises it at all.

### The React reference is served with the Vue playground, and what that left open

Decided: one image serves both. `apps/playground/Dockerfile` builds the Vue playground with
`--base=/vue/` and the React reference with `--base=/react/`, and `apps/playground/Caddyfile`
serves them under those prefixes, a choice page at `/`, and a 302 from any other old address to
`/vue<path>`. Each top bar has a framework switch; the record is
`docs/design/framework-switch.html`. Left open:

- **The appearance is not carried between the two dev ports.** `5179` and `5180` are two origins
  and two storages; only the image, on one origin, shares a theme and mode. **Repair:** none
  planned; a shared origin in development would need a proxy in front of both servers.
- **The root page is drawn with Vue.** `landing.html` is a second entry of the Vue playground, so
  the React side has no page of its own at `/`. **Repair:** none needed while the image is the
  only place the root exists.
- **The image was probed by hand, not by a gate.** Routing, redirects, cache headers and the
  carried appearance were checked once against a built image; `pnpm proof` does not build it.
  **Repair:** a script that builds the image and asserts the routes.
- **`portedPaths.ts` restates `routes.ts`.** The Vue switch needs the list without JSX, so
  `apps/playground-react/src/portedPaths.ts` copies the routes in the same order, and
  `routes.test.ts` fails when the two differ. **Repair:** generate the list from `routes.ts`.
- **The switch draws a pairing the gate does not measure.** `--primary-on-wash` on
  `--accent-tint` is the selected segment in `apps/playground/src/components/FrameworkSwitch.vue`
  and `apps/playground-react/src/components/FrameworkSwitch.tsx`: two playground sites beside the
  three package sites CLAUDE.md counts. The figures are the same, and kingfisher dark is
  unmeasured. **Repair:** teach `parseColor` `color-mix()`, then add the entry.
- **Links to the old addresses take one extra hop.** The family links elsewhere that point at
  the old addresses now take one 302 through `/vue/`. **Repair:** point them at `/vue/`.
- **The switch link's hash is read at render.** A hash-only change does not re-render the
  switch, so its link keeps the previous hash until the next render. **Repair:** subscribe to
  `hashchange`, if anyone moves between anchors and then switches.

### Neither instrument drives a hover or a focus state

The open states are driven in both applications now (`apps/playground-react/src/lib/contrastWalk.ts`,
`apps/playground/src/components/FamilyPage.vue`), and a highlighted row is reached by pointer
events (`apps/playground/src/lib/pointerHighlightState.ts:21`). Two things are still not read.
A CSS `:hover` rule cannot be set by a dispatched event, which `pointerHighlight.ts:33` says for
the Vue side and which is just as true for React. And a `:focus-visible` ring needs a real
keyboard path, so no walk draws it. Both are figures taken by hand until a driver for them
exists. The React walk's driving is exercised by a test page
(`apps/playground-react/src/components/FamilyPage.test.tsx`) and by the real pages that declare
open states (`views/AddressFieldView.tsx:21`, `views/AppearanceView.tsx:67`,
`views/AutofillView.tsx:60`, `views/ColourPickerView.tsx:25`, `views/ComboboxView.tsx:67`,
`views/ConfirmDialogView.tsx:41`, `views/DialogView.tsx:105`, `views/DropdownView.tsx:73`,
`views/FileUploadView.tsx:31`, `views/FilterMenuView.tsx:133`, `views/IconPickerView.tsx:25`,
`views/MenuView.tsx:114`, `views/NotificationListView.tsx:61`, `views/PaginationView.tsx:89`,
`views/PopoverPanelView.tsx:14`, `views/ResultWindowView.tsx:137`, `views/RowActionsView.tsx:153`,
`views/SearchSelectView.tsx:105`, `views/SelectView.tsx:77`, `views/SessionView.tsx:103`,
`views/SplitButtonView.tsx:70`, `views/TimePickerView.tsx:21`, `views/ToastView.tsx:83`,
`views/UpdateNoticeView.tsx:19` and `views/UserMenuView.tsx:75`).

**Repair:** none planned for hover, which needs real pointer input. For focus, a walk step that
presses Tab in a document that has focus, which a hidden browser pane does not give.

### Families still to port

`pnpm parity:check` prints how many of the Vue families are ported and names the rest. Nothing
else records the list, on purpose.

### Smaller things the slice knowingly deferred

- **`Label`'s handler and ref are typed for a `label` element, and the `as="span"` it also draws
  is not.** `packages/react/src/components/label/Label.tsx:4-7` types the props as
  `ComponentPropsWithRef<'label'>` and the mouse handler on `MouseEvent<HTMLLabelElement>`, so a
  consumer who passes `as="span"` gets a ref and an event typed for an element it is not.
  **Repair:** a polymorphic prop type keyed on `as`, or drop `as` for a wrapper that names the tag.
- **`useControllableState` turns uncontrolled when `value` becomes `undefined`, unless the
  family opts in.** `packages/react/src/lib/useControllableState.ts:38`: without the `latch`
  option, `controlled` is `value !== undefined`, so a parent that passes `undefined` for one render
  (an unloaded record, say) switches the control to its own state, which is whatever it last kept
  of its own (its default, or a choice made while it was uncontrolled) and not what the parent
  last passed. `Select`, `MenuRadioGroup` and `MorphSelect` pass `latch: true`: once given a
  defined value they stay the caller's, and a later `undefined` clears the choice (pinned in
  `Select.test.tsx`, `Menu.test.tsx` and `MorphSelect.test.tsx`, where it reads as `null`). The
  popover slice's value fields pass it too: `ColourPicker`, `TimePicker`, `IconPicker`,
  `FilterCheckMenu` and `AddressField`, each pinned in its suite. Every other family that holds a
  value through the hook does not.
  **Repair:** per family, a decision whether `undefined` is a value of its own there; where it is,
  the family opts in.
- **The icon path data is pinned by nothing.** `packages/react/src/components/icon/*Icon.tsx`
  draws each glyph from literal path data, and `Icon.test.tsx` checks that each renders and
  carries the shared svg attributes, not what it draws. A path edited by accident changes a
  shipped glyph in no test. **Repair:** a snapshot of each `d` attribute, accepted once.
- **`form-field/` has no `types.ts`, unlike the Vue family.**
  `packages/react/src/components/form-field/index.ts:2` re-exports the label variant type from
  `FormField.tsx`, where `packages/vue/src/components/form-field/` keeps it in `types.ts` beside
  `index.ts`. The parity check does not look at file layout, so nothing notices the difference.
  **Repair:** move the type, when a second family needs the same shape for the sake of symmetry.
- **No gate checks that the barrel re-exports a family's types.**
  `packages/react/src/index.ts:20-21` re-exports `FormFieldLabelVariant` by hand, and
  `parity:check` compares exported names but reads value exports; a family whose type export is
  dropped from the barrel passes every gate and breaks a consumer's import. **Repair:** have the
  parity script, or an `entry.test.ts` case, list each family index's type exports and require
  the barrel to carry them.
- **An `open()` that outlives the state deadline can open late and be read under the next
  state's name.** `apps/playground-react/src/lib/contrastWalk.ts:529` races `state.open()`
  against `STATE_DEADLINE_MS` (`withDeadline`, line 231); when the deadline wins the state is
  reported as not opened and closed, but the abandoned `open()` is not cancelled, so a surface it opens afterwards is on the page while
  the next state is read, and is printed under that state's name. The Vue page shares the shape
  (`apps/playground/src/components/FamilyPage.vue:495`, the same loop). **Repair:** a state's
  `open()` takes an abort signal and must not open after it fires, or the walk closes every
  surface it did not see before moving on.
- **The Combobox open state presses ArrowDown before the pointer highlight, so the refusal
  cannot fire there.** `apps/playground-react/src/views/ComboboxView.tsx:70-76` and the Vue page
  (`apps/playground/src/views/ComboboxView.vue:88-90`) open the list with a key, and the key has
  already highlighted a row by the time `pointerHighlight` runs, so a pointer that failed to
  light a row would still read as one. The refusal exists for exactly that case.
  **Repair:** open with a click, or clear the highlight before the pointer moves, and add a
  case that the state refuses when the pointer lights nothing.
- **The limits of `parity:check` that remain.** It compares every utility a family writes in a
  class position, as written, but: per family and not per part (two swapped branches, or a `data-slot` dropped from one of two parts that share its value, passes); a `data-slot` read from a variable is unseen; a constant from another directory is not followed (`menuItemHintClass` from `../menu`, used by dropdown, split-button, row-actions, user-menu and keycap in both packages, and `buttonVariants(...)` from `../button`, used by filter-check-menu and `data-table/ColumnMenu.vue`, and by the React split button's arrow); the strings in the arguments of a call other than `cn`/`cx`/`clsx`/`twMerge`/`cva` are unseen (`pick(on, 'ring-2')`); `cva` `defaultVariants` and variant keys are not compared, so changing a default or renaming a variant passes; a `let` is read at its first initialiser only (`let c = 'a'; c = 'b'` reads `a`); a constant that holds words used as a condition (`on && lbl` with `lbl = on ? 'Open' : 'Close'`) adds those words on the side that writes the condition; a same-directory function or block body is read whole, so a string in any of its statements (an assignment such as `label = 'Open'`) is read on the side that writes it, though a literal in a type position (an annotation, `as`, `satisfies`, type arguments, a `type` or `interface`) never is; two constants of one name in a family directory read as the first declaration, so a class dropped from the second passes; the keys of an object a function returns are not read (`return { 'ring-2': on }` from a helper a class position calls adds nothing, while its values are); a second declarator in one `const` is not a symbol (`const A = 'p-1', B = 'ring-2'` reads `A` and never `B`); and, loud, a default in the parameter list of an arrow function that a class position calls is read as a class on the side that writes it (`const f = ({ x = 'ring-2' }) => 'p-1'` reads `ring-2` too, where a `function` declaration's does not); a property, a call result and `classList.add(...)` are unseen, and of a concatenation the literal halves are read but the joined class is not (`'p-' + n` yields `p-`); a `class:` or `className:` property in a `.vue` `<script>` is not a position, because only the template is read there, so `rich-editor/RichEditor.vue`'s `CONTENT_CLASS` (43 words, handed on as `{ class: cn(CONTENT_CLASS, …) }`) reads as nothing, which has to be closed before that family is ported; and a literal class attribute in a `.tsx` that holds a quote inside an arbitrary value (`className="[&_[data-slot='x']]:m-2 p-1"`, `content-['*']`) reads as nothing, the whole attribute, where the same string inside `cn(…)` is read. An `el.className = '...'` literal in a `.ts` or `.tsx` is seen; a ternary or a template assigned to it is not. They are written in CLAUDE.md's "For React contributors".
  The cross-directory limit is met on the React side now: the React `menuItemHintClass` is
  exported from `packages/react/src/components/menu/menuClasses.ts`, and the React dropdown,
  split button, row actions, user menu and keycap import it from `../menu`, as their Vue twins do,
  so the hint's utilities are compared in none of them. The React split button's arrow draws
  `buttonVariants()` from `../button` where the Vue arrow is a `Button`, and neither side's
  utilities for that part are read.
  **Repair:** key the signature by part, follow imports across family directories, compare `cva`
  defaults and variant keys, read a class
  property in a `.vue` `<script>` before `rich-editor` is ported, and let a literal class attribute
  hold a quote inside an arbitrary value.
- **`Label` has no `asChild`.** `packages/react/src/components/label/Label.tsx:9` takes `as`
  where the Vue twin's primitive also accepts `asChild`. A consumer that draws the label as its
  own element has to name the tag. **Repair:** accept `asChild` through `Slot` once a caller needs
  it; until then the difference is a prop the React page never sets.
- **`Slot` and Vue differ on which side wins a prop.** `packages/react/src/lib/Slot.tsx:67-97`
  lets the slot's value override the child's for every prop except `className`, `style`, handlers
  and `ref`. Whether that matches the Vue primitive for each of them is the owner's call and the
  slice did not touch it. **Repair:** the owner states the rule; a case per prop kind pins it.
- **Prop types are not exported.** The barrel (`packages/react/src/index.ts`) exports a family's
  component and its variant types, not `InputProps`, `ComboboxProps` and the rest, so a consumer
  writes `ComponentProps<typeof Combobox>`; the README says so. **Repair:** export them, which
  adds API surface the Vue package does not mirror one for one.
- **The React walk's driver lock resets on a hot reload.** `apps/playground-react/src/lib/contrastWalk.ts:257`
  is a module-level promise, so a reload of the module gives a new, resolved one and two walks
  can overlap for a moment. Development only: a built page loads the module once. **Repair:**
  none worth making; keep the lock on `globalThis` if it ever bites.
- **The React `SearchSelect` has no counterpart of the Vue term reset.**
  `packages/vue/src/components/search-select/SearchSelect.vue:414` watches `modelValue` and clears
  `term` when the list is closed. The React component has no such effect. Both controls already
  clear the term when the list opens (`SearchSelect.vue:209`, `SearchSelect.tsx:286`) and when it
  closes (`SearchSelect.vue:227`, `SearchSelect.tsx:297`), and the search field is drawn only
  while open, so no path was found that shows a stale term. **Repair:** confirm that by a case
  that changes `value` on a closed list, then either drop the Vue watch or port it.
- **`Slot` throws on a child that is not an element.**
  `packages/react/src/lib/Slot.tsx:68` reads `children.props` without looking at what it holds,
  so a string or a number fails with a property error. **Repair:** guard `children` with
  `isValidElement`.
- **`useControllableState` writes its latest-value ref in an effect, and fires on a same-value
  request.** `packages/react/src/lib/useControllableState.ts:42-50`. A child effect in the same
  commit can read the previous callback, and `onChange` runs even when `next` equals the current
  value. **Repair:** `useLayoutEffect` for the first; a decision for the second.
- **The label provider keys its memo on `JSON.stringify` with a lint suppression.**
  `packages/react/src/labels.tsx:42-44`. It is stable for plain label objects and says so
  nowhere a consumer would read. **Repair:** a documented rule that labels are plain data, or a
  shallow comparison.
- **The component check reads any capitalised `.tsx` as a component.**
  `scripts/component-test-check.mjs:114` would demand a suite for `Foo.stories.tsx`. **Repair:**
  exclude story files by name when the first one appears.
- **The Vue page prints nothing for a finished walk with no text.**
  `apps/playground/src/components/FamilyPage.vue:1056` shows the "Measured" line only when
  `readCount > 0`, so a walk that read nothing leaves an empty panel, which reads as a pass. The
  React page says "No readings" (`data-slot="contrast-empty"`) and resets its canvas count when
  it gives up; the Vue page's `giveUp` (`FamilyPage.vue:752`) still leaves `canvasCount` standing.
  **Repair:** the same line and the same reset in the Vue page.
- **The Vue headline counts a refused state among the states it read, and re-reads a leftover
  surface.** `apps/playground/src/components/FamilyPage.vue:294` takes the scope from the number
  of driven states, so a state whose `open()` threw or opened nothing is still counted in "over the
  resting page and N declared states". `FamilyPage.vue:493` takes the elements already on the page and uses them only to refuse a state that
  added nothing; the reading itself (`readEach(opened, …)`) covers every element beside the page
  under the current state, including a surface a previous state's throwing `close()` left up, which
  is then printed under the wrong state's name. The React walk counts only the states it read
  ("K not read") and skips body-level elements that were present before the state opened.
  **Repair:** the same two rules in the Vue page.
- **The Vue page waits on a frame in a hidden pane.** `apps/playground/src/components/FamilyPage.vue:666`
  (`remeasure`) and `:565` (`nextFrame`) use `requestAnimationFrame`, which does not fire in a
  hidden pane, so arming the switch or changing the appearance there stays at "Measuring…". The
  React walk waits on timers. **Repair:** timers in the Vue page.
- **The React playground types every `.vue` import as opaque.**
  `apps/playground-react/src/vue-modules.d.ts:3`, because the shared fixtures import a type from
  the Vue barrel. **Repair:** move those types to a module that names no `.vue` file.
- **`BadgeProps` omits the span's `color` attribute without saying why.**
  `packages/react/src/components/badge/Badge.tsx:5`. **Repair:** one comment naming the reason.
- **`Button` with `asChild` ignores `as`, and `disabled` on a non-button element blocks
  nothing.** `packages/react/src/components/button/Button.tsx:29-43`. The Vue component blocks
  nothing on the second either: `packages/vue/src/components/button/Button.vue` hands every
  attribute to reka-ui's `Primitive`, which only adds `aria-disabled` on a plain non-form tag. **Repair:** state both in the docblock, or make `as` and `asChild` a
  union that cannot be passed together.
- **The Vue `useUiLabels` fallback is a fresh, unfrozen copy.**
  `packages/vue/src/labels.ts:44` calls `mergeUiLabels({})`, which spreads the defaults into a
  new object each time, where the fallback used to be the frozen `DEFAULT_UI_LABELS`. A consumer
  that mutates it changes nothing shared, but the type promises nothing about it. **Repair:**
  return the frozen defaults, or say in the docblock that the copy is the point.
- **Two cases in the Vue toasts suite prove less than they say.**
  `packages/vue/src/toasts.test.ts:23` asserts only that the read-only view is defined, and
  `:16` never reaches the seed path (`packages/vue/src/toasts.ts:14`), because the case before
  it has already subscribed the module. **Repair:** assert the write is refused, and reset the
  module (`vi.resetModules`) so the seed is read.
- **Core's framework-free test misses three import shapes.**
  `packages/core/src/exports.test.ts:35` matches only `from 'vue'` or `from 'react'`, so a bare
  side-effect import, a dynamic `import()` and `react-dom` pass. The proof's framework-free
  application would catch them, at release time only. **Repair:** match all three shapes in
  the suite.
- **`components:check` reads a `.tsx` file as one component.**
  `scripts/component-test-check.mjs:114`: several components in one file need one suite
  between them. **Repair:** `react/no-multi-comp` for `packages/react`.
- **The React proof application is plain `.jsx`.**
  `scripts/tarball-proof.sh:896` (the comment above the `main.jsx` it writes), on purpose, so the shipped `.tsx` is the only TypeScript in
  it; but nothing type-checks that `.tsx` under a consumer's tsconfig. **Repair:** a `.tsx` entry
  and a `tsc --noEmit` step in the proof application.
- **The framework-free proof application carries no `pnpm.overrides`.**
  The `package.json` it writes (`scripts/tarball-proof.sh:1151-1163`) has no `pnpm` block, where
  the other two applications pin core and tokens to the tarballs (`:209` and `:862`). Fine while
  core has no dependencies. **Repair:** add them the
  day it gains one.
- **The keycap page's test does not assert the family it names.**
  `apps/playground-react/src/views/KeycapView.test.tsx:8` only proves the family is one the
  facts file knows. **Repair:** assert the family name the page passes to `FamilyPage`.
- **`BuildStamp` reserves `title`, where Vue lets a fallthrough `title` win.**
  `packages/react/src/components/build-stamp/BuildStamp.tsx:6` omits `title` from the props and
  `:39-48` draws the tooltip it derives from the label contract; in
  `packages/vue/src/components/build-stamp/BuildStamp.vue:37-50` a `title` attribute on the
  component overrides the derived one, by accident of how Vue merges attributes. The ruling in
  this slice is that the tooltip is derived, localised output. **Repair:** the owner decides; if a
  consumer's `title` should win, accept it on the React side and say so in both docblocks, and if
  not, reserve it in the Vue component.
- **`FilePreview` draws no `data-slot`, in either package.**
  `packages/react/src/components/file-preview/FilePreview.tsx:53` and
  `packages/vue/src/components/file-preview/FilePreview.vue:51` are the root, with none, so no
  density rule or consumer selector can address the frame. The two match, which is why the parity
  check says nothing. **Repair:** add one value to both at once; parity then pins it.
- **`FileUpload`'s dragleave is stricter than Vue's, and one Vue quirk is kept.**
  `packages/react/src/components/file-upload/FileUpload.tsx:179-189` ignores a dragleave whose
  `relatedTarget` is a node inside the zone and ends the drag state otherwise (also when the
  target is null, which is Vue's behaviour); `packages/vue/src/components/file-upload/FileUpload.vue:135`
  ends it on every dragleave, so the highlight can drop while the pointer is still over a child.
  Both packages draw `pointer-events-none` while inactive (`FileUpload.tsx:233`, `FileUpload.vue:186`),
  so a real drop on a disabled or loading zone lands on whatever lies under it and the browser's
  own file handling can take it. **Repair:** the same `relatedTarget` check in the Vue zone; for the
  drop, `pointer-events-none` replaced by a handler that refuses the drop, in both packages.
- **A response that arrives after `stop()` or `dismiss()` can still raise the notice, in both
  packages.** `packages/react/src/lib/updateCheck.ts:97` awaits `fetchVersion()` and `:105-110` then
  update the state whatever happened meanwhile (`packages/vue/src/lib/updateCheck.ts:76` is the same);
  `stop()` (`:142`, Vue `:121`) clears the timer and listeners but not the call in flight, and
  `dismiss()` (`:113`) remembers only the key it dismissed, so a late answer naming a different
  build raises it. **Repair:** a stopped flag and a generation counter checked after the `await`,
  in both packages.
- **A node prop's fallback is judged on the elements, not on what they render.** Every icon prop
  with a default decides it in one place, `nodeOr` (`packages/react/src/lib/slotContent.ts:48`),
  which draws the default wherever `hasContent` says nothing was given: `null`, `undefined`,
  `true`, `false`, an empty or whitespace-only string and an empty fragment, as a Vue slot that
  renders nothing falls back to its default; `0` is content. Its sites are `Combobox.tsx:327`,
  `SearchSelect.tsx:495`, `:505` and `:518`, `UpdateNotice.tsx:113` and `FileUpload.tsx:254` and
  `:268`. The limit is `hasContent`'s, in the next entry: a component element that renders `null`
  counts as given, so the glyph's place is left empty. **Repair:** none without rendering.
- **`hasContent` counts an element whose render returns `null` as content.**
  `packages/react/src/lib/slotContent.ts:30-31` judges the elements a node holds before any
  component in them has rendered, so a frame given `<Bar />` that renders nothing still draws its
  region and its grid column. The Vue helper has the same limit. **Repair:** none without
  rendering; a caller decides before the element exists (`bar={hasBar ? <Bar /> : null}`).
- **The frame pages carry no instrument, in either playground.** `/frame-sidebar` and
  `/frame-centred` are family-less bleed pages (`apps/playground-react/src/routes.ts:93-94`,
  `apps/playground/src/routes.ts:376` and `:382`), so no `FamilyPage` mounts and no contrast walk
  reads them; `/frames` (`routes.ts:95`) is the page that does. The two playgrounds agree.
  **Repair:** a reading wrapper that walks a page without a family, or a family entry per frame
  page.
- **The React playground still draws one stand-in.** `NavSidebarStandIn`
  (`apps/playground-react/src/views/FrameSidebarView.tsx:90`) carries the Vue family's class
  strings, because NavSidebar is not ported. The sidebar's links go to `/jobs`, `/jobs/w-1042` and
  `/nav` (`FrameSidebarView.tsx:57`, `:58` and `:67`), which the React router does not have, so
  they lead nowhere. **Repair:** swap it for the family in its own commit when it is ported, which
  also gives the links their pages or removes them.
- **`data-testid` is written on both sides of the consumer's spread.** `RecordAvatar` writes it
  before `{...rest}` (`packages/react/src/components/record-avatar/RecordAvatar.tsx:56-57`), so a
  consumer's own `data-testid` wins, as the Vue fallthrough lets it win there
  (`packages/vue/src/components/record-avatar/RecordAvatar.vue:52`); `UpdateNotice` writes it after
  (`packages/react/src/components/update-notice/UpdateNotice.tsx:79` and `:81`), so it is pinned,
  as its Vue file's `inheritAttrs: false` binding pins it
  (`packages/vue/src/components/update-notice/UpdateNotice.vue:69` and `:71`). The composites
  slice added one of each: `IdleTimer` lets a consumer's `data-testid` win
  (`packages/react/src/components/session/IdleTimer.tsx:59`), as the Vue chip's fallthrough does,
  and `ToastHost` writes its own after the spread
  (`packages/react/src/components/toast/ToastHost.tsx:227-228`), as its Vue file's
  `inheritAttrs: false` binding does (`ToastHost.vue:210-211`). Each port follows its own Vue
  original, and the two originals disagree. **Repair:** one rule for both packages,
  that a hook the component's own tests and playground read is never the consumer's to replace
  (or always is), applied to both families in both packages.
- **Neither shell has an accent-set switch, so no page walks the accent sets.** The React shell's
  went with the `SwitchStrip` stand-in when `AppearancePicker` replaced it
  (`apps/playground-react/src/App.tsx:96`); the Vue shell never had one, and the contrast walk
  reads whatever the stored theme, mode and density give. A page can still put an accent on a
  subtree (`ContainersView.tsx:21`), but no accent set is measured under another. CLAUDE.md's
  `--accent-base` entry is the same hole seen from the gate. **Repair:** an accent control in both
  shells and a walk that repeats the page per set, which is a decision with the owner of the
  accent sets.

### What the primitives slice left open

ADR 0023 records how the seven families built on `radix-ui` behave differently from their Vue
twins and why each difference is kept. These are the ones with something still to decide or to
do.

- **Three Vue dialog cases have no React counterpart that fails the same way.**
  `packages/vue/src/components/dialog/Dialog.test.ts:927` (a surface that forgets `described`
  warns) and `:555` (a consumer's own `aria-describedby` costs reka's warning) assert a warning
  Radix never logs: it generates no description id and warns about nothing. The React suite
  restates both as "no link, nothing logged" (`packages/react/src/components/dialog/Dialog.test.tsx:1162`
  and `:588`). `Dialog.test.ts:1346` reads `Dialog.props` at run time, which a React component
  does not have; `Dialog.test.tsx:1517` holds the prop by its type, which `pnpm typecheck` reads
  and `pnpm test` does not. **Repair:** none for the third. For the first two, a description
  check of the family's own, as `Dialog` already has its own name check, if a missing
  description should be as loud in React as in Vue.
- **A `''`-valued select item carries the tick while nothing is chosen.**
  `packages/react/src/components/select/Select.tsx:83` hands the library `''` for an unset value,
  and Radix ticks the item whose value equals the root's, so that item is ticked while the trigger
  shows its placeholder. Pinned in `Select.test.tsx`, and the Vue family cannot have such an item
  at all. **Repair:** a decision: keep it, or tick nothing while the value is unset.
- **A form reset reports the value the select was first rendered with.** Same anchor: Radix's
  reset listener sets the value the root received on its first render and reports it through
  `onValueChange`, which is `''` for a select that started empty, even one whose value arrived
  later. Pinned in `Select.test.tsx`; the Vue family was not compared. **Repair:** a case in the
  Vue suite and one rule for both.
- **The React `Select` has no `multiple` and no `by`.** `Select.tsx:14` builds its props from
  Radix's root, which has neither; the Vue root takes both from reka. **Repair:** none until a
  caller needs a multiple choice; then a family of its own or a second library, which is a
  decision with an owner. `by` has nothing to do while values are strings.
- **`SelectValue` and `SelectItemText` take no `className` or `style`.**
  `select/SelectValue.tsx:6-9` and `select/SelectItemText.tsx:6-9`, because Radix drops both on
  those parts; the Vue parts let `class` fall through. **Repair:** a wrapper element that takes
  them, which draws a node the Vue part does not, so a parity question first.
- **A menu group with no label names nothing.** `menu/MenuGroup.tsx:38` always points
  `aria-labelledby` at the label id, so a group with no `MenuLabel` in it names an id nothing
  carries. reka does the same; not pinned. **Repair:** each label registers its presence and the
  group writes `aria-labelledby` only while one is there, in both packages.
- **A group's id reaches a label in a sub-panel, and id-less labels in one group share it.**
  `menu/MenuGroup.tsx:37` provides the id to everything below it, a sub-panel included; pinned in
  `menu/Menu.test.tsx:1047`, as reka does it. **Repair:** both panels reset the group context, and
  each label registers as above.
- **A sub-menu that never opened reports `onOpenChange(false)`.** `menu/MenuSub.tsx:30` and `:39`:
  Radix's sub-root calls its handler with `false` when the menu around it closes and when it
  unmounts, and `useControllableState` passes it on without comparing (the entry above on a
  same-value request). Read in source, not pinned, and whether reka does the same is unverified.
  **Repair:** a case in each suite, then either a comparison in `useControllableState` or a
  documented rule that `false` may come twice.
- **An uncontrolled `Tabs` whose items arrive after its first render selects nothing.**
  `packages/react/src/components/tabs/Tabs.tsx:115` seeds the value once, from `defaultValue` or
  the first item, and `useControllableState` keeps its first default; a bar first rendered with no
  items (a fetch) stays on `''`, so no tab is selected and no panel is drawn until one is pressed.
  Pinned in `Tabs.test.tsx`. The Vue `Tabs` is controlled only and has no such case.
  **Repair:** re-seed while the value is still `''` and an item has arrived, or document that the
  uncontrolled form needs its items on the first render.
- **A dialog opened from a menu row hands the focus to `body` when it closes, in both packages.**
  `packages/react/src/components/dialog/DialogSurface.tsx:160` records the focused element as the
  surface opens, which is the menu row the press came from; the menu then unmounts, and on close
  the surface focuses a row that is no longer in the document, so focus falls to `body`. Probed
  with a row whose `onSelect` opens a `Dialog`, then Escape: the React family ends on `body`, and
  the Vue family, driven the same way, ends on `body` too (its cause not traced). Neither suite
  pins it. A row that opens an edit dialog is an ordinary flow, and a keyboard user lands at the
  top of the document. The package now ships two such flows. `Pagination`'s own "Show all" prompt
  is a `ConfirmDialog` opened from a row of its size menu
  (`packages/react/src/components/pagination/Pagination.tsx:199-209`): Escape or Cancel there puts
  the focus on `body`, not on the size button. And a `RowActions` row whose handler opens a
  `ConfirmDialog`, the usual delete, ends on `body` after Cancel, not on the kebab. Both were
  probed in both packages; neither is pinned. **Repair:** fall back to the menu's trigger when the
  recorded element has left the document, in both packages, or document `onCloseAutoFocus` as the
  route. The fallback closes all three.
- **`MenuSubTrigger` has no `graceDuration`.** `menu/MenuSubTrigger.tsx:37-39`: Radix fixes the
  pointer's grace at the Vue row's 300ms and offers no prop. Nothing in the package sets another
  figure today. **Repair:** none in the library; a family that needs another figure brings its own
  pointer-grace logic.

### What the composites slice left open

The families of this slice compose the primitives slice's parts and import no `radix-ui`
(`packages/react/src/primitives.test.ts` holds that). What a consumer of one of them sees
differently from its Vue twin comes through those parts, and ADR 0023 records it under
"Inherited by the families that compose them". These are the entries with something still to
decide or to do.

Where an entry says **probed**, the claim comes from a scratch script run outside the
repository against the family as it stood when the entry was written. It is not re-derivable
from the repository's suites, and a reader who needs it should probe again before trusting it.

- **The session monitor exists twice.** `packages/vue/src/lib/sessionMonitor.ts` holds `phase`,
  `reason` and `remainingMs` in refs; `packages/react/src/sessionMonitor.ts` restates the same
  options, constants, format functions and methods as a store with `subscribe(listener)`, read
  through `useSessionMonitor` (`:472`), a name the Vue package does not have. Nothing compares the
  two, so a fix to one (the end heard from another tab, the clock that jumps on wake) is not a fix
  to the other, and they already differ in one place: a subscriber that throws is handed to
  `reportError` and the others still run (`sessionMonitor.ts:148-156`), where a Vue watcher's
  error goes to Vue's own handler. **Repair:** a framework-free monitor in `@noix-dev/brix-core`
  that both packages wrap, which is the owner's decision.
- **An input event on wake can revive a session whose deadline has passed, in both packages.**
  `onActivity` (`packages/react/src/sessionMonitor.ts:282`, Vue `lib/sessionMonitor.ts:221`) asks
  only whether the phase is still `active`. After a sleep, an input event that arrives before the
  first tick finds it so, touches the clock and pings, so the session is kept alive past its
  deadline and its end, if any, comes from the keep-alive's answer rather than from the idle rule
  (read in both sources; no case drives it). Only the tick path is pinned
  (`sessionMonitor.test.ts`, as in the Vue suite). **Repair:** compare the deadline in
  `onActivity` before touching the clock, in both packages.
- **A confirm pressed twice in one script is answered as the harness flushes.** `ConfirmDialog`
  keeps no pending flag in either package: it reports every press while enabled and nothing while
  `busy`, which is the caller's. The React suites drive with testing-library's `fireEvent`, which
  wraps each event in `act`, and `act` flushes the caller's `busy` (or `Pagination` closing its
  prompt) before the next press, so they see one report (`ConfirmDialog.test.tsx:395`,
  `Pagination.test.tsx:633`). No Vue suite drives a double press at all. The Vue families, probed
  with two bare `.click()` calls in one tick, report twice, because Vue re-renders on the next
  flush; two bare `.click()` calls in one script report twice in the React families as well
  (probed for both, not pinned). So the one report the React suites see is the harness's, not a
  difference between the packages. A browser delivers two real presses as two tasks, and both
  packages report once then. **Repair:** none for a real press. A pending guard in
  the dialog would make a synchronous double call report once in both, at the cost of the rule
  that `busy` is the caller's; that is the owner's call.
- **A held Enter is driven in neither package.** jsdom turns no keydown on a button into a click,
  so a key held on the confirming button is only repeated keydowns there; the suites pin that the
  dialog and the pager add no key handler of their own (`ConfirmDialog.test.tsx:438`,
  `Pagination.test.tsx:648`), not what a browser's activation of the button does with the
  repeats. **Repair:** a browser-driven case, for which the repository has no runner.
- **A hint on a disabled `UserMenu` row reaches only a pointer, in both packages.**
  `packages/react/src/components/user-menu/UserMenu.tsx:162-166` (Vue `UserMenu.vue:138-140`): a
  row may be `disabled` and carry a `hint`, and the docblock styles exactly that case, but no
  `aria-describedby` names the hint. A disabled row is skipped by the arrow keys, so a keyboard or
  screen-reader user never meets the reason it gives. `RowActions` and `Dropdown` point the row's
  `aria-describedby` at its hint for exactly this reason (`RowActions.tsx:99-101`). The port follows
  its Vue original. **Repair:** give the `UserMenu` row the same `aria-describedby` in both
  packages.
- **`RowActions`' right-click path is a second menu root on a hidden anchor.**
  `packages/react/src/components/row-actions/RowActions.tsx:335-350`: the menu engine anchors a
  panel to its trigger and offers no virtual reference, so the cursor path has a `MenuRoot` of its
  own whose trigger is a zero-size, `aria-hidden`, `position: fixed` span portalled to `body`. That
  span carries the trigger attributes the engine writes (`type`, `aria-haspopup`,
  `aria-expanded`, `aria-controls`, the `id` the panel is labelled by) and the kebab's label, and
  the kebab's own `aria-expanded` stays `false` while the cursor menu is open (pinned), where the
  Vue kebab says `true` on both paths. The second root and its portal are rendered whether or not
  the cursor menu is open, so every instance pays for them: a table of five hundred rows puts five
  hundred empty spans, each with those attributes, and five hundred portals into `body`. They are
  harmless to behaviour (no size, no pointer events, `aria-hidden`), but the cost grows with the
  row count. **Repair:** a virtual anchor in the menu family, or a kebab that reports the open
  state of either root; both are a change to `menu/`. Short of that, render the second root only
  while a cursor point is held.
- **A React menu row roves its `tabindex`.** The focused row is `0` and the others `-1`
  (`SplitButton.test.tsx:371`, `RowActions.test.tsx:376`), where the Vue engine writes `-1` on
  every row (`SplitButton.test.ts:270`, `RowActions.test.ts:340`). Tab is held inside the panel in
  both, so no row becomes a way in, and only a selector on `tabindex` can see the difference.
  **Repair:** none in a family: it is the menu engine's roving focus.
- **`SplitButton`'s arrow is a plain `<button>`, not a `Button`.**
  `packages/react/src/components/split-button/SplitButton.tsx:115`: the React `Button` writes
  `data-slot="button"` after its props, so it cannot carry `split-button-trigger`, which the Vue
  arrow takes through a fallthrough. The arrow draws `buttonVariants()` instead, the same class
  string, so a later change to `Button`'s markup does not reach it. `parity:check` reads the
  arrow's own join classes on both sides, but not the base look it takes from `Button`'s string,
  on either side (the cross-directory limit above). **Repair:** a `Button`
  that lets a composing family name its slot, which goes against the rule that a family's
  `data-slot` is its own; an owner's decision.
- **Disabling `SplitButton` while its menu is open leaves the menu open, in both packages.** The
  arrow and its trigger take `disabled` (`packages/react/src/components/split-button/SplitButton.tsx:114`,
  Vue `SplitButton.vue:100`), which stops it opening, but neither menu engine closes a panel that
  is already open when its trigger is disabled. The panel stays drawn and the arrow reports
  `aria-expanded="true"` (pinned in the React suite, `SplitButton.test.tsx:258`), and choosing a
  row then still calls `onSelect` with its value, by a click or by Enter (probed in both
  packages; the Vue suite has no such case). The docblock's "the arrow opens nothing" stays true.
  **Repair:** whether an open menu should close when `disabled` arrives is the owner's call; if
  it should, the family holds the menu's open state and shuts it on that change, in both
  packages together.
- **Choosing the type that is already chosen does nothing in the React `MorphSelect`.** Its type
  select is the package's `Select`, and Radix's select reports no change for the chosen option
  (ADR 0023), so the family neither reports `null` nor searches again
  (`packages/react/src/components/morph-select/MorphSelect.tsx:75-77`); the Vue family does both
  (probed: one `null`, one more search). The React suite pins its side (`MorphSelect.test.tsx:463`).
  **Repair:** the owner decides which is right; if the Vue one, the React family needs a re-choose
  path the select does not give.
- **Neither `MorphSelect` guards a stale search answer.** `MorphSelect.tsx:134` and `:152`, Vue
  `MorphSelect.vue:78`: the list is whichever answer arrives last, so a type changed while an
  earlier search is pending can show the earlier type's entries under the new one (pinned in the
  React suite, `MorphSelect.test.tsx:482`). **Repair:** a request counter checked after the
  `await`, in both packages.
- **`ResultWindow` mounted open announces its count as a change.**
  `packages/react/src/components/result-window/ResultWindow.tsx:260` starts the live region empty
  and the effect after it fills the text once the first render is on the page, so a screen reader
  hears the count arrive. The Vue window's `immediate` watcher (`ResultWindow.vue:227-245`) has the
  text in place when it is inserted, which its own docblock says is announced unreliably.
  **Repair:** seed the text in the initial state if the Vue behaviour is
  the one wanted; the owner decides which.
- **Two `Dropdown` rows given one `testid` log an error in React and a warning in Vue.** Both key
  a row on its `testid` (`dropdown/DropdownItems.tsx:25`, Vue `DropdownItems.vue:89`), and
  `dropdown/dropdownItem.ts` says so, so a duplicate is a duplicate key on both sides: React
  reports it through `console.error`, Vue through `console.warn`. A consumer suite that fails on
  any console error fails on the React one only. **Repair:** none in the family.
- **The toast suites pin the recipe, not the browser.**
  `packages/react/src/components/toast/ToastHost.test.tsx:735` ("is reachable under a modal
  dialog") asserts the viewport's `pointer-events-none`, the item's `pointer-events-auto` and a
  `fireEvent.click`, which ignores CSS `pointer-events`, so it does not prove a press lands under
  the dialog's `pointer-events: none` on `body`. And only a press on a toast is driven against an
  open dialog, not focus moving into one, which the dialog's same `closest` check covers. The Vue
  suite stops at the same two places. **Repair:** a browser-driven case for the first, a
  focus-outside case in both suites for the second.
- **The pagination pages contradict their own code.**
  `apps/playground/src/views/PaginationView.vue:242-247` and
  `apps/playground-react/src/views/PaginationView.tsx:239-244`: the note under "Under a list that a
  filter narrows" says the demo ignores the pager's request on purpose so the empty table stays
  visible, and the code applies it (`PaginationView.vue:275`, `PaginationView.tsx:283`). The React
  page copies the Vue one, note and code alike. **Repair:** the owner decides which is meant, and
  the note or the binding changes on both pages together.
- **Two Vue cases have no React counterpart that fails the same way.** `UserMenu`'s "warns about
  nothing" (`packages/vue/src/components/user-menu/UserMenu.test.ts:82`) asserts the absence of
  Vue's warning about attributes on a component with more than one root, which React has no
  counterpart of; the React suite pins where the attributes land. `Dropdown`'s count of rendered
  `DropdownItems` instances (`packages/vue/src/components/dropdown/Dropdown.test.ts:535`) is
  restated as the rendered heading over its sub-trigger. With the held Enter above, those are the
  slice's Vue cases a task could not express as written. **Repair:** none.

### What the popover slice left open

The families of this slice hang a panel on `PopoverPanel` (`ColourPicker`, `TimePicker`,
`IconPicker`, `FilterCheckMenu`, `NotificationList`) or a form on `Dialog` (`AutoFillDialog`,
`AddressField`), and import no `radix-ui` (`packages/react/src/primitives.test.ts`). What a
consumer of one of them sees differently from its Vue twin through those parts is in ADR 0023,
"Inherited by the families that compose them". These are the entries with something still to
decide or to do. **Probed** means what it means in the subsection above.

- **`panelFocus` exists twice.** `packages/react/src/lib/panelFocus.ts` restates
  `packages/vue/src/lib/panelFocus.ts`: the same `panelFocusables` and `movePanelFocus`, code for
  code, with its own suite (`panelFocus.test.ts`). The React package cannot import the Vue one,
  and nothing compares the two, so a fix to one is not a fix to the other. Its callers are
  `FilterCheckMenu` in both packages and the Vue `data-table/ColumnMenu.vue`, whose React port
  will be the second caller. **Repair:** a framework-free module in `@noix-dev/brix-core` that
  both packages import, the owner's decision, like the session monitor's.
- **A consumer can overwrite a popover trigger's state attributes in Vue and cannot in React.**
  Per family, a consumer's `aria-expanded`, `aria-controls` or `data-state`:
  - `ColourPicker`: wins on the Vue trigger (`ColourPicker.vue:291`, `v-bind="triggerAttrs"`),
    never reaches the React one (pinned, `ColourPicker.test.tsx:206`);
  - `IconPicker`: the same (`IconPicker.vue:428`; `IconPicker.test.tsx:216`), probed in Vue;
  - `FilterCheckMenu`: the same (`FilterCheckMenu.vue:403`; `FilterCheckMenu.test.tsx:293`);
  - `NotificationList`: the same (`NotificationList.vue:200`; `NotificationList.test.tsx:176`),
    probed in Vue. On this bell a consumer's `type` and `data-slot` win in Vue as well, because
    the bind comes after them (`NotificationList.vue:198-200`), and are ignored in React
    (`NotificationList.tsx:227-229`, pinned at `NotificationList.test.tsx:134`);
  - `TimePicker`: no difference. Both packages hand its attributes to the input, so the three
    never reach the clock button in either (`TimePicker.vue:406`; `TimePicker.test.tsx:415`).

  **Repair:** reserve the three names in the Vue `PopoverPanel`, the parked finding in
  `CLAUDE.md`, which is a Vue slice of its own; then the packages agree. Whether a consumer's
  `type` and `data-slot` on the bell should win is the owner's call, in both packages together.

- **The keyboard inside a panel follows each Vue family, and only one closes on Tab.** The plan
  assumed Tab and Shift+Tab close every panel and return focus to the trigger. Probed on the Vue
  families: `FilterCheckMenu` does (`FilterCheckMenu.test.tsx:1094`, `:1103`, and inside a dialog
  `:1705`); `ColourPicker` loops Tab and Shift+Tab inside the open panel
  (`ColourPicker.test.tsx:882`); `IconPicker` loops between its two stops (`IconPicker.test.tsx:1078`);
  `NotificationList` wraps at both ends and stays open (`NotificationList.test.tsx:885`, `:899`);
  and `TimePicker`'s one stop keeps Tab and Shift+Tab, cancelled, with the panel open
  (`TimePicker.test.tsx:811`). The React families pin each. The loops come from both engines'
  focus scope (`loop` in reka's and Radix's popover content), and jsdom moves no focus on Tab, so
  a loop between two inner stops is not seen moving in any suite or browser here; the close on
  Tab was checked by hand once on `/filter-menu` in a browser. **Repair:** none in a port; one
  rule for both packages is the owner's call.
- **Two Vue docblock sentences are untrue of the Vue code.** `TimePicker.vue:51` says the one
  tab stop means "Tab leaves the panel"; probed, it does not (the item above).
  `FilterCheckMenu.vue:350-351` says first focus is "never the reset button"; probed, a panel with
  no search field and no entry focuses the reset, which the React docblock says
  (`FilterCheckMenu.tsx:156`). **Repair:** correct both Vue docblocks, a Vue-side edit for the
  owner.
- **The Vue cases the slice could not express as written.** `ColourPicker.test.ts:406` asserts
  that the hex field blurs as Escape dismisses the panel; under React the field leaves with the
  panel before focus moves, so no blur arrives in jsdom, and `ColourPicker.test.tsx:602` keeps the
  rest of the case (nothing reported, panel gone, focus on the trigger) without it. The family has
  no blur handler. `IconPicker.test.ts:12` and `NotificationList.test.ts:10` mock `vue` so a
  stale `useAttrs()` read shows; React caches no attributes, so the rebind cases
  (`IconPicker.test.tsx:122`, `NotificationList.test.tsx:123`) are plain rerenders that cannot
  fail the same way. `FilterCheckMenu.test.ts:676` presses outside with a pointer down only; its
  React twin (`FilterCheckMenu.test.tsx:950`) needs the click as well, the outside dismissal in
  ADR 0023. **Repair:** none.
- **`TimePicker` reports the short form again on blur, in both packages, and once on mount.** A
  value carrying seconds is reported shortened on mount and whenever the model turns long again
  (`TimePicker.tsx:273-283`, Vue's immediate watch at `TimePicker.vue:182-190`): long, settled
  short, then long again is two reports in both (pinned at `TimePicker.test.tsx:234`). With a
  parent that keeps the long prop, each blur reports it again, because the blur compares the time
  with the prop (`TimePicker.test.tsx:245`, probed in Vue). The mount report is once under
  React's `StrictMode` too, as in Vue: a ref holds the pair just reported and a run that reports
  nothing clears it, so only the second effect run of one mount is skipped (pinned at
  `TimePicker.test.tsx:223`). **Repair:** a decision whether a correction is reported once per
  value.
- **A Vue `IconPicker` group can give a broken group name; the React one cannot.** Vue names a
  heading by its group (`IconPicker.vue:303`, `${listId}-group-${key}`) and keys the held
  symbol's group `current` (`:282`). A group whose name holds a space makes `aria-labelledby`
  (`:507`) name two ids nothing carries, so assistive technology hears an unnamed group, and a
  consumer group named `current` duplicates the held group's id and key. React names headings by
  place (`IconPicker.tsx:337`) and prefixes keys (`held`, `g:`, `i:`); the space case is pinned
  (`IconPicker.test.tsx:460`), and consumer groups named `held` and `current` beside the held
  symbol's group at `:466`. **Repair:** the same ids and keys in
  the Vue family, a Vue-side change for the owner.
- **`FilterCheckMenu`: an entry with empty `values` in both packages, and two keys that can
  collide in Vue.** An entry that stands for no value reads unchecked, and a press reports the
  selection unchanged (`FilterCheckMenu.test.tsx:1442`; the Vue `toggle`, `FilterCheckMenu.vue:322`,
  emits the same). A child whose `key` equals a top-level key, or another group's child's, gives
  a duplicate key in Vue (`:key="row.key"`, `FilterCheckMenu.vue:464`). React keys a top-level
  row by `t` and its key, and a child row by `i`, its group's key and its own
  (`FilterCheckMenu.tsx:534`), so it cannot, and pins that no duplicate-key error is logged
  (`FilterCheckMenu.test.tsx:740`). And with no `value`, two
  presses in one task build on the same render, so the second replaces the first (probed;
  React-only, as the Vue family has no uncontrolled form, and out of reach of human input, where
  each press is its own task). **Repair:** a decision whether an entry with no values should
  report at all; the same keys in the Vue family; a functional update for the uncontrolled
  case.
- **`NotificationList` ids, in both packages.** An item whose id is `all` gives its mark-read
  button the `data-testid` of the mark-all button, `notification-read-all`
  (`NotificationList.tsx:279` and `:330`, Vue `:250` and `:302`). An item id holding whitespace
  splits the mark button's `aria-describedby` (`NotificationList.tsx:193` and `:332`, Vue `:169`
  and `:304`): items `1` and `1 ` make the second row's button described by the first row's
  (probed). Neither is pinned. **Repair:** an id-safe suffix for both, in both packages.
- **`AutoFillDialog`'s handle type cannot be named from the package.** The `ref` reaches
  `setTicked` through `AutoFillDialogHandle` (`AutoFillDialog.tsx:12`), which only the component
  file exports: `parity:check` holds the barrel (`packages/react/src/index.ts:73`) to the Vue
  index's names, and Vue's `defineExpose` exports no type. The README tells a consumer to type the
  ref by hand, as the playground does (`apps/playground-react/src/views/AutofillView.tsx:95`).
  **Repair:** a parity rule for React-only type exports, the owner's decision.
- **`AutoFillDialog`'s `children`, `headerAction` and `hint` given empty.** `children` and
  `headerAction` of `null`, `''` or whitespace count as not given (`hasContent`,
  `AutoFillDialog.tsx:239`, `:276`, `:288`), where Vue counts any passed slot
  (`AutoFillDialog.vue:155`, `:165`, `:170`), so `headerAction=""` draws no header row in React
  and an empty one in Vue. `hint=""` hands the dialog no description (`AutoFillDialog.tsx:247`);
  Vue passes the empty string (`:147`). **Repair:** none needed; the owner decides if one should
  move.
- **`AddressField` keeps its own address without `value`, and returns focus itself.** With no
  `value` the React field holds its own state from `defaultValue` (`AddressField.tsx:165-171`,
  pinned at `AddressField.test.tsx:325`), the fixed translation; the Vue field defaults
  `modelValue` to `null` and keeps nothing (`AddressField.vue:107`). On close, `returnFocus`
  (`AddressField.tsx:274-277`) focuses the edit button and prevents the surface's own return,
  where the Vue family relies on reka cancelling its own (`AddressField.vue:255`). When `disabled`
  arrives while the dialog is open (`AddressField.tsx:229`), that button is disabled, so focus
  falls to `body`, in both packages (probed in Vue; pinned at `AddressField.test.tsx:754`).
  **Repair:** for the last, focus the field's label or the next focusable element when the button
  is disabled, in both packages.
- **A press or a key inside a portalled panel or dialog reaches the family's React ancestors.**
  React events follow the component tree, not the DOM, so a click or a key inside a panel or
  dialog the family portals to the end of `body` runs the React handlers of every component
  above the family, and of the element the family hands a consumer's handlers to, although none
  of them contains it in the DOM. A Vue family's teleported panel or dialog
  is outside those elements for native listeners too, so none of this happens there. Two shapes,
  each pinned once. `AddressField` hands its attributes to its outer element, which is a React
  ancestor of its dialog: an `onClick` or `onKeyDown` given to the field hears presses and keys
  inside the dialog, and Enter in a part saves and then reaches the field's `onKeyDown` as well
  (`AddressField.test.tsx:838`). A wrapper around a popover family hears the panel: a
  `<div onClick>` around a `FilterCheckMenu` runs on a checkbox press in the open panel
  (`FilterCheckMenu.test.tsx:716`). Every family that portals through `PopoverPanel`, a dialog
  surface or a menu shares it, the earlier slices' included; no part stops propagation at the
  portal. **Repair:** the owner's decision whether the shells should stop React propagation at
  the portal, which would also cut a consumer off from events it may rely on.
- **A double press reports twice in `AutoFillDialog` and `AddressField`, in both packages.** Two
  bare `.click()` calls in one tick on a single-mode entry, on confirm or on Save report twice
  (pinned in `AutoFillDialog.test.tsx:771`, `:782` and `AddressField.test.tsx:615`, `:632`,
  `:657`; probed in Vue). Neither keeps a pending flag. **Repair:** as for `ConfirmDialog` above:
  none for a real press, and a guard is the owner's call.
- **Not checked in a browser.** No playground page puts a popover family inside a `Dialog`, so
  the panel above the dialog, a press inside it and Escape's order are pinned in the suites
  (each family's dialog block) and seen on no real page. Nor is wheel-scrolling a long panel
  inside an open `Dialog`, where the dialog's scroll lock may take the wheel from a portalled
  panel outside its content. **Repair:** a page with each popover family in a dialog, checked by
  hand.
- **The filter menu's first open state timed out once.** In the browser sweep,
  `views/FilterMenuView.tsx:135` ("the filter menu open, tail revealed, a group expanded") was
  reported not opened once, in noix light, `open()` not finishing within `STATE_DEADLINE_MS`
  (`apps/playground/src/lib/measureContrast.ts:258`, 2000ms), and three reruns were clean. The
  state opens the panel, then waits on two expansions in turn. Its waits are the Vue page's
  (`apps/playground/src/lib/dataDrive.ts`, `filterMenuState`): the same steps, the same `until`
  and its 1000ms per step (`apps/playground/src/lib/mediaDrive.ts`), the same deadline, so the
  React drive is no less patient. **Repair:** give a state that steps several times more time,
  in both playgrounds, if it recurs.

## Recorded elsewhere

Listed only so this file is not read as the whole picture.

- Departures of shipped components from an approved design record, including the chevron's
  rendered size and the row radius that holds only under one theme, are in `docs/design/README.md`
  under the heading of the record they depart from.
- The focus ring's reading on a filled sidebar row, which falls below the 3:1 floor in one theme
  and mode, is in `packages/tokens/src/contract.json` as a recorded, deliberately unenforced
  indicator, with its range.
- The behaviour differences between the seven families that wrap `radix-ui` and their Vue twins
  that are kept on purpose (outside dismissal on the click, the menu trigger opening on the
  pointer down, the opener's focus restored by the surface, the rows that take no `asChild`, and
  the rest) are in `docs/decisions/0023-react-primitives-are-radix.md`, "Found while porting the
  seven families", and what the families that compose them inherit is in the same record under
  "Inherited by the families that compose them".
- The React reference's select and menu pages measure nothing in an unfocused browser pane; the
  trap and the recipe that held are in `CLAUDE.md`, "Measuring this system in a browser".
- The global attribute names that were unnamespaced, now `data-brix-`-prefixed, are decided in
  `docs/decisions/0019-namespaced-dom-attributes.md`, with the full old-to-new table.
