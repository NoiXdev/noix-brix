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

### The toast host resolves a component that may not exist

`packages/vue/src/components/toast/ToastHost.vue:66` calls `resolveComponent('RouterLink')`. In an
application with no router registered, Vue's resolver returns the name string and warns. The
component then works, but the console carries a warning that the consumer cannot act on.

**Repair:** resolve it only where a link is actually rendered, or accept the link component
through a prop the way the navigation family accepts its own.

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

Left open by the first two React slices (`074579e..3b0030b`, then `ab4b34b..4e13206`, the form
fields, and the fix wave after it). Every anchor in this section was verified against the tree on 2026-12-06; the sections
above keep their own date.

### Server rendering is not promised

The package is written and tested for the client: `packages/react/vitest.config.ts:11` sets the
test environment to `jsdom`, and no suite renders under a server. The package
ships no server entry.

**Repair:** a case that renders each family to a string under a server renderer, and a decision
whether the package promises it at all.

### Where the React reference is served is undecided

`apps/playground-react` has a dev and preview server on port 5180 (`vite.config.ts:20`) and
nothing else: no `Dockerfile`, no `Caddyfile`, no deploy. `apps/playground` has both.

**Repair:** the owner decides whether the reference is deployed or only run locally; if deployed,
the Vue app's `Dockerfile` and `Caddyfile` are the pattern.

### Neither instrument drives a hover or a focus state

The open states are driven in both applications now (`apps/playground-react/src/lib/contrastWalk.ts`,
`apps/playground/src/components/FamilyPage.vue`), and a highlighted row is reached by pointer
events (`apps/playground/src/lib/pointerHighlightState.ts:21`). Two things are still not read.
A CSS `:hover` rule cannot be set by a dispatched event, which `pointerHighlight.ts:33` says for
the Vue side and which is just as true for React. And a `:focus-visible` ring needs a real
keyboard path, so no walk draws it. Both are figures taken by hand until a driver for them
exists. The React walk's driving is exercised by a test page
(`apps/playground-react/src/components/FamilyPage.test.tsx`) and by two real pages that declare
open states (`views/ComboboxView.tsx:67`, `views/SearchSelectView.tsx:105`).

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
- **`useControllableState` turns uncontrolled when `value` becomes `undefined`.**
  `packages/react/src/lib/useControllableState.ts:25`: `controlled` is `value !== undefined`, so
  a parent that passes `undefined` for one render (an unloaded record, say) switches the control
  to its own state, which is the default value and not what the parent last passed. **Repair:** latch the mode on the first render and warn on a switch, or document
  `null` as the way to say "no value yet".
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
  class position, as written, but: per family and not per part (two swapped branches, or a `data-slot` dropped from one of two parts that share its value, passes); a `data-slot` read from a variable is unseen; a constant from another directory is not followed (`menuItemHintClass` from `../menu`, used by split-button and row-actions, and `buttonVariants(...)` from `../button`, used by filter-check-menu and `data-table/ColumnMenu.vue`); the strings in the arguments of a call other than `cn`/`cx`/`clsx`/`twMerge`/`cva` are unseen (`pick(on, 'ring-2')`); `cva` `defaultVariants` and variant keys are not compared, so changing a default or renaming a variant passes; a `let` is read at its first initialiser only (`let c = 'a'; c = 'b'` reads `a`); a constant that holds words used as a condition (`on && lbl` with `lbl = on ? 'Open' : 'Close'`) adds those words on the side that writes the condition; a same-directory function or block body is read whole, so a string in any of its statements (an assignment such as `label = 'Open'`) is read on the side that writes it, though a literal in a type position (an annotation, `as`, `satisfies`, type arguments, a `type` or `interface`) never is; two constants of one name in a family directory read as the first declaration, so a class dropped from the second passes; a property, a call result, concatenation and `classList.add(...)` are unseen. An `el.className = '...'` literal in a `.ts` or `.tsx` is seen; a ternary or a template assigned to it is not. They are written in CLAUDE.md's "For React contributors".
  **Repair:** key the signature by part, follow imports across family directories when `menu` and
  the other internal directories are ported, and compare `cva` defaults and variant keys.
- **`Label` has no `asChild`.** `packages/react/src/components/label/Label.tsx:9` takes `as`
  where the Vue twin's primitive also accepts `asChild`. A consumer that draws the label as its
  own element has to name the tag. **Repair:** accept `asChild` through `Slot` once a caller needs
  it; until then the difference is a prop the React page never sets.
- **`Slot` and Vue differ on which side wins a prop.** `packages/react/src/lib/Slot.tsx:67-96`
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
  clear the term when the list opens (`SearchSelect.vue:209`, `SearchSelect.tsx:273`) and when it
  closes (`SearchSelect.vue:227`, `SearchSelect.tsx:284`), and the search field is drawn only
  while open, so no path was found that shows a stale term. **Repair:** confirm that by a case
  that changes `value` on a closed list, then either drop the Vue watch or port it.
- **`Slot` throws on a child that is not an element.**
  `packages/react/src/lib/Slot.tsx:68` reads `children.props` without looking at what it holds,
  so a string or a number fails with a property error. **Repair:** guard `children` with
  `isValidElement`.
- **`useControllableState` writes its latest-value ref in an effect, and fires on a same-value
  request.** `packages/react/src/lib/useControllableState.ts:29-37`. A child effect in the same
  commit can read the previous callback, and `onChange` runs even when `next` equals the current
  value. **Repair:** `useLayoutEffect` for the first; a decision for the second.
- **The label provider keys its memo on `JSON.stringify` with a lint suppression.**
  `packages/react/src/labels.tsx:42-44`. It is stable for plain label objects and says so
  nowhere a consumer would read. **Repair:** a documented rule that labels are plain data, or a
  shallow comparison.
- **The component check reads any capitalised `.tsx` as a component.**
  `scripts/component-test-check.mjs:108` would demand a suite for `Foo.stories.tsx`. **Repair:**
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
  `scripts/component-test-check.mjs:108`: several components in one file need one suite
  between them. **Repair:** `react/no-multi-comp` for `packages/react`.
- **The React proof application is plain `.jsx`.**
  `scripts/tarball-proof.sh:762`, on purpose, so the shipped `.tsx` is the only TypeScript in
  it; but nothing type-checks that `.tsx` under a consumer's tsconfig. **Repair:** a `.tsx` entry
  and a `tsc --noEmit` step in the proof application.
- **The framework-free proof application carries no `pnpm.overrides`.**
  `scripts/tarball-proof.sh:846`, where the other two applications pin core and tokens to the
  tarballs (lines 193 and 735). Fine while core has no dependencies. **Repair:** add them the
  day it gains one.
- **The keycap page's test does not assert the family it names.**
  `apps/playground-react/src/views/KeycapView.test.tsx:8` only proves the family is one the
  facts file knows. **Repair:** assert the family name the page passes to `FamilyPage`.

## Recorded elsewhere

Listed only so this file is not read as the whole picture.

- Departures of shipped components from an approved design record, including the chevron's
  rendered size and the row radius that holds only under one theme, are in `docs/design/README.md`
  under the heading of the record they depart from.
- The focus ring's reading on a filled sidebar row, which falls below the 3:1 floor in one theme
  and mode, is in `packages/tokens/src/contract.json` as a recorded, deliberately unenforced
  indicator, with its range.
- The global attribute names that were unnamespaced, now `data-brix-`-prefixed, are decided in
  `docs/decisions/0019-namespaced-dom-attributes.md`, with the full old-to-new table.
