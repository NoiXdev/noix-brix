# Open residuals

Things that are known, were left open on purpose, and are held by **no gate and no other
document**. Each entry names the anchor it lives at, why it was left, and what would close it.

Two rules keep this file worth reading. An entry whose anchor no longer matches is a defect in
this file, not a residual: every anchor below was verified against the tree on 2026-12-03, and
those the owner-decisions plan and the toast progress slice moved were re-derived on 2026-12-07.
And a
residual already recorded elsewhere is not restated here — a design departure belongs in
`docs/design/README.md`, a measured reading in `packages/tokens/src/contract.json`; those appear
only as pointers under "Recorded elsewhere".

This file exists because the alternative was a per-task scratch ledger under `.superpowers/`,
which `.gitignore` excludes and which therefore lives in exactly one working tree. Removing that
tree removes the record.

## Components

### A literal-union model on `RadioGroup`, `ChoiceCards`, `SelectField`/`Select` and `Tabs` fails a consumer's `strictVModel`

`strictVModel` is on in the repository (ADR 0037's amendment of 2026-12-16), and the package's own
`v-model`s pass it. A consumer's own model still meets these limits, none of which the repository
binds:

- **A union of literals on four families that emit `string`.** `RadioGroup`
  (`radio-group/RadioGroup.vue:47`, emit at `:98`), `ChoiceCards` (`radio-group/ChoiceCards.vue:47`,
  emit at `:95`), `SelectField` (`select/SelectField.vue:40`, emit at `:60`) and `Tabs`
  (`tabs/Tabs.vue:121`, emit at `:176`) emit a `string`, so a `ref<'front' | 'back'>` bound with
  `v-model` is an error; a `string` model passes. `Select` emits the engine's `AcceptableValue`
  (`defineEmits<SelectRootEmits>()`), so even a `string` model fails there. The React twins take a
  `string` handler, which a `useState` setter of a union does not fit: `RadioGroup.tsx:36`,
  `ChoiceCards.tsx:39`, `Tabs.tsx:50`, `SelectField.tsx:21` and `Select.tsx:32` under
  `packages/react/src/components/`. **Repair:** the generic `SegmentedChoice` took, a value type
  parameter shared by the model, the options and the emit, with `string` as its default; `Select`
  narrows the engine's emit to it.
- **The `.number` and `.trim` modifiers.** A component `v-model` with a modifier hands the component
  a `modelModifiers` prop, which none declares, so a strict template check rejects it as an unknown
  prop (a check that is not strict accepts it); at run time the object also falls through to the
  element as an attribute. **Repair:** declare `modelModifiers` on the fields, a runtime change that
  is the owner's to decide; until then, `Input` with `type="number"` gives a number.
- **`as const` options on `SegmentedChoice`.** `options` is `SegmentedOption<V>[]`, so a readonly
  array is refused (TS4104); `[...options]` or options typed `SegmentedOption<Union>[]` bind.
  **Repair:** `readonly SegmentedOption<V>[]`, a change to the public type.
- **`InstanceType<typeof X>` on the generic components** (`Input`, `SegmentedChoice`, `Slider`, and
  `Combobox`, `Pagination` and the other generic families before them): a generic component's type
  is a function, not a constructor, so the read is an error, with every config. **Repair:** none in
  the package; a consumer writes Vue's `ComponentInstance<typeof X>`, or `ComponentProps` and
  `ComponentExposed` from `vue-component-type-helpers`.

### What the strict check leaves of a component's passed-through attributes

Every component the barrel and the doors export types the attributes it passes through, or is
listed as dropping them (ADR 0037): `pnpm typecheck` reads `packages/vue/typecheck/PassThroughEvery.vue`
under `strictTemplates`, and `pnpm passthrough:check` holds that file to the exports. What that
leaves:

- **Three components take no attribute.** `DROPS_ATTRIBUTES` in `scripts/pass-through-fixture.mjs`
  names `Select`, `MenuRoot` and `MenuSub`, pure providers (each an engine root that draws no
  element an attribute could go to). Vue drops an attribute given to them, and always has, so a
  strict consumer's `id`, `title` or listener on them stays an unknown prop: a type would promise
  what is dropped. The React twins type only their library root's props (`Select`, `MenuRoot`) or
  their own (`MenuSub`). `SessionDialogs` left the list on 2026-12-20: it hands its attributes to
  the ended dialog and none to the warning (ADR 0037's amendment of that day), so a consumer has no
  way to put an attribute on the warning.
- **`NavItem` lost the button's four keys on 2026-12-20.** `disabled`, `name`, `value` and `form`
  landed on its `a` or `div` as attributes with no effect (measured in jsdom on 2026-12-16), so
  they left its type (ADR 0037's amendment of 2026-12-20). A strict consumer's template that wrote
  one now fails; a check that is not strict accepts it as an untyped attribute, which still lands
  on the row and still does nothing. Making `disabled` work was not taken, because a disabled row
  has no look to draw. Its `div` (no `to`, or a route object no link can be drawn for) still takes
  the link's keys and does nothing with them. The React row's props are the anchor's and never
  carried the four.
- **`StatTile` takes the link's type on every branch.** It draws a link, a `button` (a `press`
  listener and no `to`) or a `div`, and takes `LinkPassThrough`, because it reads `target` and
  `download` from its attributes to choose its link (`anchorOptionsOf`). The `div` takes the link's
  keys and does nothing with them, and so does the button, but for `type`: the attributes are
  spread after the button's own `type: 'button'` (`rootBind`), so a consumer's `type` wins there
  and `type="submit"` makes the tile a submit button. The button's other own keys (`disabled`,
  `name`, `value`, `form`) stay rejected on the button tile. A type per branch was tried on
  2026-12-20 and not kept: a union of the link's type with `to` and the element's with a button's
  `type` and no `to`, measured with the package's `vue-tsc`, still accepted `target` with no `to`,
  `type="submit"` and a `to` that may be `undefined` beside `target`, and rejected only `disabled`,
  which the link's type rejects already. With no `to` written, TypeScript checks the object
  against every member of the union, so a key either member has passes. The generated probe
  (`target` with no `to`) failed under it, which is all it changed. The React type would behave the
  same way (read from TypeScript's rule, not measured).
- **`PinField` takes `name` and `form` on both shapes.** They reach the one input with
  `variant="single"`, where a form submits the code under that `name`. With boxes (the default),
  and when the field is not interactive, they land on the group's `div`, where they do nothing: no
  box carries a `name`, so a form submits no code from the boxes.
- **`ColumnMenu` takes the element's type**, though its attributes reach a popover's content: the
  popover content's type reordered unions in unrelated API data.
- **A typed key a component writes after the spread left its type on 2026-12-16, by the owner's
  decision, but only where a script finds the write.** Each component whose own template binds a
  key after a consumer's attributes, in every branch, omits it (in both packages, where the React
  twin writes it after `{...rest}` too), and its suite pins the omission with an
  `@ts-expect-error`. Three kinds are left. A key the consumer's value still reaches in one branch
  stays typed: `role` and `id` on `PinField` (its single input), `role` and `tabindex` on
  `StatusDot` (its bare dot) and `role` on `Stepper` (its second shape). A key an engine part
  writes over its attributes is not read by the script; it was read by hand on 2026-12-20 (the
  next bullet). And several React components write a key after
  `{...rest}` where the script found no such write in the Vue twin's template (`role` on `Card`,
  `RadioGroup`, `SegmentedChoice` and others, `id` on `CardTitle`, `title` on `BuildStamp`): there
  the two packages may behave differently, which has not been probed, and which of them is right
  is the owner's call, so neither type changed. `type` on `UserMenu`'s trigger was on that list in
  error: the Vue trigger writes `type="button"` through `own-wins` (`TRIGGER_OWNS`), which the
  script does not read, so a consumer's `type` never landed in either package, and the Vue
  `UserMenu` omits it now as the React one did.
- **What an engine part writes over a consumer's attribute, read on 2026-12-20.** Measured in the
  Vue package in jsdom, each part mounted once in its default branch (a menu and a select open, a
  checkbox unchecked) with `role`, `tabindex`, `id`, `dir`, `type`, `title`, `lang`,
  `aria-expanded` and `data-state` given; the React parts were read from the lists of names each
  removes from a consumer's props (`*_STATE`), not probed. Written over in Vue: `MenuTrigger`'s
  `type`, `aria-expanded` and `data-state`; `MenuContent`'s `role`, `tabindex`, `dir` and
  `data-state`; `MenuSubTrigger`'s `aria-expanded` and `data-state`; `SelectTrigger`'s `role`,
  `dir`, `type`, `aria-expanded` and `data-state`; `SelectContent`'s `role`, `dir` and
  `data-state`; `SelectItem`'s `role`, `tabindex` and `data-state`; `Checkbox`'s `role`, `type`
  and `data-state`; `PopoverPanel`'s panel `role` and `data-state`; `Dialog`'s `title`, its own
  prop. Every other part kept all nine (the menu's label, group, row, separator, check and radio
  rows, the select's value, group, label and separator, `Switch`, `Label`, `Tabs`, `Tooltip`,
  `DialogSurface`, `Button`, `ContextMenu`). `Slider`'s root took no `tabindex`, which it hands to
  every thumb on purpose, in both packages. `MenuSubContent` was not reached (its panel did not
  open in jsdom), so it is unmeasured and its type is unchanged. What left the types, in both
  packages where the React part types the key: `role`, `tabindex` and `dir` on `MenuContent`,
  `role` on `PopoverPanel`, and, in Vue alone because the React types already left them out,
  `role` and `dir` on `SelectTrigger`, `role` on `SelectContent`, `role` and `tabindex` on
  `SelectItem`, and `role` and `type` on `Checkbox`. The React `MenuContent` and `PopoverPanel` also
  left out the other names each removes from a consumer's props: `id`, `aria-labelledby` and
  `aria-orientation` on the menu's panel, `id`, `tabIndex` and `aria-labelledby` on the popover's.
  Each is pinned with an `@ts-expect-error`. Two kinds stay typed in Vue though written over: `type`
  on `MenuTrigger` and `SelectTrigger`, which can be drawn as another element (`as`), where a
  consumer's `type` may land; and every `aria-*` and `data-*` key, which the package's global
  attribute types accept on any component, so no Vue component can leave one out. React has no
  such global types. **An open question for the owner:** a consumer's `id` lands on the menu's and
  the popover's panel in Vue (the reading above) and is dropped in React, where the part removes
  it so that the library's own `id`, which the trigger names, stands. Which package is right is not
  decided, and neither behaviour changed.
- **A component whose attributes never land on an anchor takes no link keys**
  (`PlainButtonPassThrough`, 2026-12-16): a button in every branch, but for `Chip`'s static or
  removable tag, a `span`. `Button`, `MenuTrigger` and `SelectTrigger` keep the link keys, because
  each can be drawn as another element (`as`). An untyped `as` handed to a component that passes its
  attributes to one of those three reaches that prop, read from the code and not probed, and could
  draw a link there; the types do not offer it.
- **The plain button type holds `type` to the button's three values, for every consumer.** An
  omitted key is an untyped attribute to a check that is not strict, but this `type` stays typed, so
  a `type` bound to a value typed `string` is rejected strict or not. Measured with the package's
  `vue-tsc` and `strictTemplates: false`: `:type="aString"` compiled at the round's base and is
  rejected on `MorphSelect`, `NotificationList`, `SearchSelect`, `SelectField`, `Switch` and
  `SwitchField`; `type="reset"` is accepted on each. `UserMenu` was on that list until it omitted
  `type`, and so was `Checkbox`, until it omitted `type` on 2026-12-20. Three commit bodies (the
  search field's, the multi select's and the tag input's `type` removals) say the key "had no
  effect": it did, through the text model, and that is fixed and recorded in ADR 0037's fourth
  decision.
- **A typed attribute rejects a value its element would reject, for every consumer.** A value
  is checked as Vue checks it on the element, with `null` beside it; `id` and `title` also take a
  number, and a listener any function or `null` (ADR 0037). Most components took any value before
  this round, so a template that bound another kind of value there now fails, strict or not.
  Measured on 2026-12-15 with the package's `vue-tsc` and `strictTemplates: false`, against the
  round's base and against the sources after it:
  - newly rejected: `<Card :hidden="'yes'" />`, `<Card :lang="3" />`, `<Callout :role="3" />` and
    `<Card :tabindex="true" />`;
  - accepted at both: `<Card :title="n" />` and `<Card :id="n" />` with a number `n`,
    `<Card v-bind="{ title: 5 }" />`, `<Card :on-click="on" />` with `on` a function or `null`,
    `<Card :dir="'sideways'" />`, a handler typed for another event, and `<Card v-bind="attrs" />`
    with `attrs: Record<string, unknown>`;
  - rejected at both, on components typed before this round: `<Input :inputmode="mode" />` and
    `<Button :referrerpolicy="policy" />` with a `string` variable, and `<Badge v-bind="row" />`
    with `row = { id: 1, title: 2, hidden: 'yes' }`, for its `hidden`.
- **Two components hand their attributes on only while their element is drawn.** `Stepper` binds
  them on the list it draws while it has steps, and `ToastHost` on its viewport while it shows a
  toast; with no step or no toast the attributes go nowhere, though the type accepts them.
- **Three components typed before this round are not on their element's whole type.**
  `ExpandCaret` (`data-table/`) and `ResultWindowTrigger` (`result-window/`) draw a `<button>` and
  take the element's type, so a button's own keys (`disabled`, `name`, `value`, `form`, `type`)
  stay rejected. `TimeZoneSelect` takes the element's type, though its attributes fall through to
  `SearchSelect`, which takes the button's type less `id` and `disabled`.
- **The gate probes a few keys per type**: `id`, `title`, `@click` and `@focus` on every
  component, and up to three keys only its type carries (`TYPE_PROBES` in
  `scripts/pass-through-fixture.mjs`). The rest of each type's keys, and the values each key
  takes, are held by `packages/vue/typecheck/PassThroughAccepts.vue` for the components it names
  (`Button`, `Input`, `Textarea`, `TableCell`, `Dialog`, `ConfirmDialog`, `PopoverPanel`,
  `NavItem`, `StatTile`, `PinField`, among others), and by nothing for the rest.

The paths are under `packages/vue/src/components/` where not given whole.

**Repair:** a decision on the React components that write a key the Vue twin leaves to the
consumer, on `StatTile`'s branches (typing each branch needs a typed `defineComponent` signature,
below in ADR 0037's amendment), and a reading of the engine parts in their other branches and of
`MenuSubContent`.

### A counter carries its original host's spacing

`packages/vue/src/components/textarea/TextLimitCounter.vue:83` puts `mt-1` on its own root. That
is the gap it needs under a textarea, which is where it was written. Any `items-center` row that
composes it inherits the margin and sits the counter low.

**Repair:** `cn('mt-1 …', props.class)` on that component, so a host can cancel it. That is a new
public API in the `textarea` family plus regenerated figures for it, which is why the comment
family worked around it by grouping rather than by cancelling it.

### The appearance picker's disabled reason is not shown on screen

`disabledReason` on `AppearancePicker` (`packages/vue/src/components/appearance-picker/AppearancePicker.vue`,
`packages/react/src/components/appearance-picker/AppearancePicker.tsx`) is announced only: an
`sr-only` element that every group's `aria-describedby` names. A sighted reader sees faded options
and no reason, and in the popover layout the trigger, which is the one control still focusable,
does not name it either. Where the reason is drawn is a mockup item that has not been drawn.

**Repair:** the approved mockup, then the reason drawn where it places it, named by the trigger as
well if the mockup puts it in the panel.

### The Vue appearance picker's default markup holds comment nodes it did not before

`packages/vue/src/components/appearance-picker/AppearancePicker.vue` defines its trigger and its
panel body once with `@vueuse/core`'s `createReusableTemplate`, so the in-place and the portalled
popover draw the same markup. A `DefineTrigger` and a `DefinePanel` render nothing, which Vue
mounts as an empty comment, and the absent reason is a `<!--v-if-->`: the popover root gains three
comment nodes before the trigger and the rows root one before its first row. Elements, their
order, classes, attributes, `data-slot`s and listeners are today's; a selector,
`firstElementChild` or `:first-child` sees no difference, an `innerHTML` snapshot or `firstChild`
does. React's default markup is unchanged. Moving the definitions does not remove the comments, it
only moves them, and the `v-if` comment has no alternative.

**Repair:** draw the trigger and the panel body from two private child components instead of the
reusable templates, which takes the two definition comments out; the `v-if` one stays.

### A title is a `div` unless the page asks for a heading

`CardTitle` and `SectionTitle`, in both packages, take `as` (`div`, or `h1` to `h6`). The default
stays `div` by the owner's decision, because a changed default alters the rendered element of
every existing application. A page that sets nothing therefore still has no heading outline, and
a screen reader's heading navigation finds nothing on it; each page has to choose its levels.

A card or a section with `region` is a landmark, and many of them make a reader's landmark list
long; the docblocks say to use it for the few a page is navigated by, and nothing enforces it. A
consumer `role` on a region card or section is overwritten by `region` in React (the family's state
attributes follow the consumer's props) and wins in Vue (a fallthrough attribute lands last);
recorded, not changed.

A region card or section is not a region in server-rendered HTML. The title claims the name once it is
mounted (Vue one tick after mount, React before paint), so the server render carries no `role`,
no `aria-labelledby` and no title `id`, and the first client render equals it, so nothing
mismatches at hydration. A landmark in the server's HTML needs a claim that does not wait for
mount (the root would have to find its title while it renders), which is a rebuild of the claim
and the owner's decision. Until then a page that is read before its script runs has no landmark
there.

Neither a card nor a section calls the framework's `useId` for its region any more, so they
leave the ids generated elsewhere where they were; the title's generated id is a counter of the package's own
(`lib/regionId.ts`), on `globalThis` so two copies never repeat one. Every card and section still
provides the region context, opted in or not, and in React the claim is state, so one that holds
a title renders once more after mount whether or not it is a region. A second title takes the name over
when the first is removed.

### A card as a link

`Card` with `to` or `href` (both packages) draws the stretched-link pattern: the title holds the
link, and its pseudo-element covers the card. The record of what is drawn is
`docs/design/README.md`, "Card as a link". Left open:

- **Text in a linked card cannot be selected with the pointer**: the cover takes the drag
  (controller's ruling O3). **Repair:** none planned; the pattern is what was asked for.
- **A control in the content or the footer is under the cover** unless the consumer gives it
  `relative`; only `CardAction` is lifted by the family. The docblocks say so.
- **The hover ground also shows while the pointer is over the lifted action**, since the action is
  inside the card's box.
- **A linked card inside a linked card rings the outer card** for the inner link's focus: the
  `has-[…]` selector reaches any descendant link. The docblock says not to nest them.
- **The focus indicator depends on `:has()`.** The link draws `outline-none` and the card's ring
  is its only replacement, so a browser without `:has()` shows keyboard focus nowhere at all
  (WCAG 2.4.7), though the link still takes focus and still works. Every current engine ships
  `:has()`. **Repair:** keep the link's own outline where `:has()` is not supported, which adds
  tokens to both packages and is the owner's call.
- **A card with `to` or `href` and no `CardTitle` draws no link but still takes the linked root
  classes** (the hover ground and `relative`), because the root decides from the destination, not
  from a mounted title, so that the server's HTML and the first client render agree. A hover
  ground with nothing to press is misleading; the docblock tells the consumer to give the title.
- **Nothing of this was seen in a browser** in the implementing lane: the press target over the
  whole card, the ring on the card's edge with its gap, and whether the header's
  `@container/card-header` (a size container) leaves the card, not the header, as the box the
  cover is positioned against (by the current containment rules a size container applies no layout
  containment, so it should). The built CSS was checked to carry the `:has(…:focus-visible)` rule,
  the `color-mix()` ground and the `after:` cover.
- **No `target`, no `download`, no new-tab wording** (controller's ruling O2). A later request adds
  a prop and a label.
- **The cues of stage 13 were not seen in a browser either** (`docs/design/README.md`, "Stage 13:
  card link cues"): the underline under the pointer and under keyboard focus, the arrow's size,
  gap, baseline and mirroring. The arrow's line was measured in Chromium on the playground's card
  page: with only the word joiner, a title box narrower than its last word and the arrow dropped
  the arrow alone onto its own line ("Stat tile" at 50-65px, "Containers" at 30-85px); with the
  arrow's wrapper `whitespace-nowrap` (`CARD_LINK_ARROW_WRAP`) it stayed on the word's line at every
  width from 30 to 140px. Safari and Firefox were not measured. The joiner and the glyph are in one `aria-hidden`
  span, so the link's computed name is the title's words alone (asserted in both packages); no
  screen reader was heard reading the link. The footer that kept its ground closed the item that said a linked card's footer read
  4.42 under the pointer in kingfisher light: it now reads on the enforced 50% `--muted` wash over
  a card entry, 4.53 at worst.
- **A Vue title written on its own line keeps a space before the arrow.** Vue's whitespace
  condensing turns `<CardTitle>` + newline + words + newline into " words " (checked with
  `compileTemplate`), so the arrow sits after a space and the joiner: the gap is a space plus
  0.3em, where React draws 0.3em, so the two packages draw a different gap for the same shape of
  source. JSX trims that whitespace. Whether the line can break at that space is not verified, and
  by UAX #14 it should not (LB11, no break before a word joiner, outranks LB18, a break after a
  space). It depends on how the caller writes the title, not on the package; the `arrow` docblock
  says to write the words on the `CardTitle` tag's line. **Repair:** that, or the family trims the
  slot's trailing whitespace, which is the owner's call.

### Row selection leaves eight things open

`packages/vue/src/components/data-table/DataTable.vue` draws the box column when `selectedKeys` is
bound; the record is `docs/design/README.md` under `row-selection.html`. Left open on purpose:

- **A group header has no box.** A folded or open group is not picked as a whole; only its rows
  are, and a row under a folded group is not a page key. **Repair:** a header box with its own
  rule for a group whose rows are partly picked, which is a design pass first.
- **A range is off unless it is asked for.** Without `selectOnPress` only a windowed table's boxes
  know Shift, and no row chooses by itself; with it, a range spans the drawn rows in their order,
  across groups, and passes over those under a folded one. A screen reader hears the choice from the
  row's box only: a flat table's `row` may carry no `aria-selected`. Nothing here was heard with one.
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
  user hears the same name on each row. **Closed for a caller who passes `rowLabel`**: the box then
  reads `tableSelectRowNamed` ("Select {row}"). A table without it, or a row whose name is empty,
  keeps the one label.

At phone width (375px) the playground's family pages overflow horizontally on the data-table page
and the table page alike. That predates row selection and is the playground's page grid, not the
component: the table scrolls inside its own container.

### The link door: what it leaves open

Both packages draw every `to` link through one door (ADR 0029): `createLinkDoor` and
`provideLinkDoor` in Vue (`packages/vue/src/linkDoor.ts`), `LinkDoorProvider` in React
(`packages/react/src/linkDoor.tsx`), planned by core's `planLink`
(`packages/core/src/shell/linkDoor.ts`). What it does not close:

- **Seen in jsdom only.** Every door case runs against a stand-in link component and a stand-in
  `navigate`; no real router's link component (vue-router's, a framework's) has been mounted
  under a door, and no browser has followed a door's link. The playground's breadcrumbs page draws
  one trail through a stand-in with prop `href` in both playgrounds; it was not looked at. That
  includes the hold on `aria-current` (`guardCurrent`, in each package's link door module): it was
  measured against a stand-in that writes `aria-current="page"` and `data-status="active"` after
  the props it is handed, by a prefix match, and renders again on a location store of its own;
  no real router whose link marks the active route itself has been mounted. Between the router's
  write and the hold there is one microtask (the `MutationObserver`), and a server's markup
  carries the router's attribute until the page is mounted. In React the hold needs the link to
  pass the ref on; one that drops it keeps the router's `aria-current`, with no warning.
  The hold also wraps a Vue application's registered `RouterLink` when there is no door, so a part
  that gives no `aria-current` (a stat tile, a card, a back link, a menu row, a calendar event
  link) no longer carries vue-router's exact-active one: brix is the authority there too, by
  decision. Not held in Vue: a link component that renders a fragment (no single root element to
  watch), and one whose inner root element is swapped for another on an update of its own that
  the part's vnode hooks do not see, where the observer stays on the old element. Not held in
  React: a link component that does not pass the ref on to its anchor.
- **A toast with a route object and no way to draw it keeps its link's clock.** With no door, or
  a door with no component and no `href` for that object, the toast draws no link
  (`ToastHost.vue`, `ToastHost.tsx`, `toastLink`), but it still carries a link for the default
  duration rule, so a success with such a `to` stays until closed. Drawing nothing was the owner's
  rule; whether the clock should follow is not decided.
- **A Vue application with no door keeps the registered `RouterLink` as an implicit door**
  (`lib/routerLink.ts`, `resolveDoor`), so a route object goes to it without a door, as the toast
  always did. What changed there is that an outside address, a `target` other than `_self` and a
  download are now plain anchors even where `RouterLink` is registered.
- **React's `onNavigate` is an override that keeps its own rule.** A family given `onNavigate`
  routes a string `to` through it exactly as before the door (no outside-address check of its
  own), and a route object beside it still goes to the door. Two ways to route stay in the React
  package until the owner retires one.
- **A door's component is trusted to forward.** The class, the attributes and the listeners a part
  gives it must reach its one anchor; a component that drops them draws an unstyled link, or one
  whose part handler (a menu's close, a navigation chain's close) never runs. Nothing can check
  that from here; the doc comments say so.

### What the toast progress slice changed and left open

The slice gave the queue a `task` kind, per-toast durations and `toast.promise`, gave both
`ToastHost`s a countdown and a task bar in three modes and a window pause, and gave both
`ConfirmDialog`s a progress line. Its departures from the approved record are in
`docs/design/README.md` under `toast-progress.html`, and its contrast entries are in
`contract.json`. What follows is what it changes for a consumer and what it leaves. **Pinned**
means a case in the named suite fails without the behaviour, **read** that it was checked in the
source only, and **probed** that it was run outside the repository.

**What a consumer sees change.**

- **A pause keeps the remainder; it used to restart the full term.** Before, the pointer or focus
  on a success cleared its timer, and leaving it armed a new one of the host's whole `duration`,
  in both packages. Now the clock is core's `startToastClock`
  (`packages/core/src/shell/toastClock.ts:83`), which holds and goes on with what was left (pinned,
  `toastClock.test.ts:77`, and in both host suites). A consumer who relied on the restart, for
  instance a reader who points at a toast to keep it six more seconds, now gets only what was
  left after the pointer leaves, and a toast hovered on and off no longer lives longer for it. A
  consumer suite that hovered, advanced the timers and expected the toast to stay a full term
  after leaving fails. **Repair:** none; the restart would draw as a bar jumping back to full,
  which is why the design note changed it.
- **A clock now waits while the window is away, by default.** `pauseOnWindowBlur` is `true`, so a
  success raised in a tab that is then hidden, or a window that loses focus, is still there when
  the reader comes back and runs out from there (pinned in both host suites). Before, it expired
  unseen. `pauseOnWindowBlur={false}` (`:pause-on-window-blur="false"`) restores the old timing.
  **Repair:** none needed; it is the design note's goal.
- **A duration that is not a finite number above 0 is no clock.** `toastClockLength`
  (`toastClock.ts:29-47`) reads `Infinity`, `NaN`, `0` and a negative, from the toast or from the
  host, as "stays until closed", and caps a finite one at `TOAST_CLOCK_MAX_MS`, 2^31-1 ms, the
  longest delay `setTimeout` takes (pinned, `toastClock.test.ts:37` and `:47`). Before, a host
  `duration` of `0` closed every success at once, and a value past the cap overflowed the timer
  and closed it at once too. A ruling of the plan's controller, confirmed by the owner on
  2026-12-07. **Repair:**
  none planned; a caller that wants an instant close calls `toast.dismiss`.
- **The queue can hold more than `TOAST_MAX`.** A push trims the queue to the limit, dropping
  the oldest entries that are not running tasks and never the one pushed
  (`packages/core/src/shell/toast.ts:82-103`). So three running tasks and a new plain toast are four
  entries, and while the tasks run every further plain toast replaces the previous plain one
  (pinned, `toast.test.ts:262`). A task that settles stays where it is, so once the tasks have
  settled the queue stays above the limit until the next push, which then trims it back in one
  go: four tasks and a plain toast, all four settled as errors, are five entries, and the next
  success leaves three, dropping three errors nobody closed (pinned, `toast.test.ts:284`). A
  consumer that read `getToasts().length <= TOAST_MAX` as a promise is wrong now; its docblock
  says so. **Repair:** none for the running tasks, which the design note forbids pushing out;
  for the settled ones, a trim when a task settles, which would drop entries without a push.
- **`ToastKind` has a third member and `ToastItem` two more fields.** `'task'`, `progress` and
  `duration` (`toast.ts:1-25`). A consumer that switches exhaustively on the kind, or builds
  `ToastItem` objects by hand (a test double), stops compiling. **Repair:** none; it is the new
  API.
- **Dismissing a task's toast cancels nothing.** The handle's `dismiss()` and the toast's close
  control only remove the notice; when the task settles, its outcome is pushed as a new toast,
  once (pinned, `toast.test.ts:232`). There is no way to cancel the work from the toast: the
  design note leaves that out. **Repair:** a cancel callback on `toast.task`, which is a new API
  and a new control on the toast, so a design pass first.
- **A `toast.promise` words function that throws is swallowed.** When the work resolved and
  `words.success` throws, the task still settles as a success, titled `words.loading`: the work
  did succeed, and an error toast would invite a retry of work already done (pinned,
  `toast.test.ts:399`). When the work rejected and `words.error` throws, it settles as an error
  titled `words.error` when that is a string, else `words.loading`, with the message read from
  the rejection reason when there is one (pinned, `:424`). The returned promise is the work's own
  either way (`toast.ts:212-257`). The throw itself is reported nowhere, so a broken success
  formatter shows as a success named by the loading words. A ruling of the plan's controller,
  confirmed by the owner on 2026-12-07.
  **Repair:** pass the thrown value on (to the console, or a callback), a decision.
- **A settled task's success takes a second line, and `toast.success` does not.** The handle's
  `success(title, link?, options?)` reads `options.message` (`ToastTaskSuccessOptions`), which
  the owner asked for on 2026-12-07 so that the record's "8 of 8 done" can be drawn; both hosts
  already drew a message on any kind, so nothing changed there. A plain `toast.success` has no
  such option: nobody asked for one. **Repair:** the same option on `toast.success`, a decision.
- **A task is announced when it appears and when it turns, not on every report.** A `status`
  region is atomic by default, so every `progress()` call would have read the whole toast again
  and a long import queued a reading per step. A task's toast now carries `aria-atomic="false"`,
  and its message line and percentage sit in an element with `aria-live="off"`
  (`ToastHost.vue:436`, `:485` and `:524`; `ToastHost.tsx:490`, `:543` and `:589`); a success and
  an error carry neither (pinned in both host suites, `ToastHost.test.ts:1167` and `:1187`,
  `ToastHost.test.tsx:1153` and `:1174`). This follows the ARIA definitions and **was not checked
  with a screen reader**. What remains: the bar's value changes are available on demand only, to
  a user who moves to the progressbar; nothing announces how far a task has come. **Repair:** a
  reading with screen readers; a coarse announcement (every quarter, say) if one is wanted.

**Rulings the owner confirmed on 2026-12-07.**

- **The countdown takes its toast's tone, which departs from the plan.** The plan named
  `--success` as the ink of every countdown; an error given a duration would then drain a green
  bar under a red edge. The plan's controller ruled that a countdown takes the toast's tone, so
  that error draws `--destructive` (`ToastHost.vue:541` and `:594`, `ToastHost.tsx:607-609` and
  `:671`; pinned in both host suites). **Confirmed by the owner on 2026-12-07**: red stays. Its
  cost is two more enforced `indicators` in `contract.json`, `--destructive` against `--popover`
  and against `--muted`, 4.50 at worst (kingfisher light, against the track), and the guarded
  counts in `CLAUDE.md` that moved with them.
- **`toastClock` lives in core.** The plan put the clock in the Vue family; the plan's controller
  moved it to core under the rule that a framework-free helper both packages need lives there, so
  `TOAST_CLOCK_MAX_MS`, `ToastHoldCause`, `toastClockLength`, `ToastClock` and `startToastClock`
  are public names of `@noix-dev/brix-core`. The three runtime names are pinned
  (`packages/core/src/exports.test.ts:50`); the two types are held by nothing. **Repair:** none.

**What no case or reading covers.**

- **The hidden tab is covered by unit tests only.** jsdom is told the document is hidden
  (`packages/vue/src/components/toast/ToastHost.test.ts:983`,
  `packages/react/src/components/toast/ToastHost.test.tsx:968`); no browser reading exists,
  because the pane cannot hide its tab. The design does not rest on one: on the way back the bar
  is mounted afresh from the clock. Also from reading, not from a reading: a resumed bar starts
  at the next style update after the clock resumed, about a frame late, and never by more,
  because every resume recomputes it. **Repair:** a reading in a real browser with a tab put in
  the background.
- **No declared state shows a running countdown.** The contrast walk waits for any finite
  animation to end (`apps/playground/src/lib/measureContrast.ts:287`), and a countdown runs until
  its toast closes, so the toast pages keep their clocks off while a state is open and declare
  only states without one. The countdown's colours are gated in `contract.json`; its drawn bar
  over the page has never been read by the instrument. **Repair:** a state that shows a held
  countdown (the bar is then still), which needs a way to hold a clock from the page.
- **The fraction is clamped in three places and nothing compares them.** Core's
  `progress()` (`toast.ts:153-158`) and the two `ConfirmDialog`s (`ConfirmDialog.vue:112-118`,
  `ConfirmDialog.tsx:140-143`) each clamp to 0..1 and read `NaN` as indeterminate; core keeps
  its clamp private. Today all three agree (read). **Repair:** export one helper from core and
  use it in both dialogs, which adds a public name.
- **Reduced motion is pinned as class strings.** Both host suites and both dialog suites assert
  `motion-reduce:hidden`, `motion-reduce:animate-none` and `motion-reduce:translate-x-full`
  (for example `ToastHost.test.ts:936`, `ConfirmDialog.test.ts:389`); jsdom evaluates no media
  query, so what a reader with the setting sees was not read anywhere. **Repair:** a browser
  reading under emulated reduced motion.
- **The React host uses `useLayoutEffect`.** Five of them (`ToastHost.tsx:203`, `:330`, `:346`, `:361`, `:372`), so that a toast is never painted without the bar its clock draws. Under
  server rendering React warns for each; the package does not promise server rendering (the
  React section below). **Repair:** part of that entry's repair.
- **React's hidden `<Activity>` would restart the clocks.** A host inside
  `<Activity mode="hidden">` runs the same clean-up as StrictMode's simulated unmount, so on
  being shown again every clock starts at its full term. No application mounts a host that way,
  and Vue has no counterpart (read). **Repair:** none until one does.
- **A right-to-left page was not looked at.** The indeterminate fill is placed with `left-0` and
  moved by a positive translation, so it sweeps left to right whatever the direction; the
  measured and countdown fills are block boxes and follow the direction (read). **Repair:** look
  at both bars in a right-to-left page and decide whether the sweep turns.
- **The Vue playground pages have no suite.** `apps/playground/src/views/ToastView.vue` and
  `ConfirmDialogView.vue` are covered by the browser walk only; their React twins have suites,
  which do not drive the pause switch or the two buttons that run `toast.promise` and the shelf
  sync. The older delete demo on the Vue confirm page starts a timer that leaving the page does
  not clear (`ConfirmDialogView.vue:22-29`, `confirmDelete`): leaving within 1.2 s sets refs on
  an unmounted page, which throws nothing. **Repair:** a suite beside each Vue page, and the timer
  added to the page's own set.
- **The unhandled-rejection check in core's suite is not proven to fire.** The cases listen for
  `unhandledRejection` on `process` (`packages/core/src/shell/toast.test.ts:376` and `:386`), and the
  test runner traps such rejections itself; the listener was never shown to catch one. What
  fails on the defects those cases name is their toast assertions. **Repair:** prove the listener
  against a deliberate leak, or drop it and say the toast assertions are the check.
- **A task's outcome switches the live region in the same change as its text.** A task that
  fails in place turns from `role="status"`, `aria-live="polite"` to `role="alert"`,
  `aria-live="assertive"` in the very update that writes its new title
  (`ToastHost.vue:434-435`, `ToastHost.tsx:488-489`), where a live region's attributes are
  expected to be in place before its content changes. Whether that outcome is read assertively,
  politely or as an alert depends on the browser and the screen reader; it is unverified.
  **Repair:** a reading with screen readers; if it is lost, settle a failing task as a new alert
  rather than in place, which changes where it sits in the stack.
- **The confirm dialog's progress is never announced.** The bar carries its values and the
  "12 of 38" label sits under it (`ConfirmDialog.vue:180-208`, `ConfirmDialog.tsx:233-263`), but
  neither is a live region and the focus is not moved to the bar, so a screen-reader user who
  pressed the confirming button hears nothing until the dialog closes. **Repair:** a polite live
  region for the label, announcing at a coarse step rather than at every change; or `aria-busy`
  on the dialog and the outcome announced at the end; a decision for the owner either way.
- **A task toast's close control says only "dismiss".** It is labelled `labels.dismiss`, like
  every toast's (`ToastHost.vue:559`, `ToastHost.tsx:632`), so nothing tells a screen-reader user
  that closing a task's toast does not cancel the work; only the playground's note says so.
  **Repair:** a label of its own in the label contract for a task's close control, which is a new
  key in both catalogues.

### What the Vue server suites do not check

`packages/vue/examples/server.test.ts` and `hydrate.test.ts` hold the promise of ADR 0034 over
the usage examples. `NOT_COVERED` and `OVERLAYS_NOT_COVERED` in `serverHarness.ts` are empty;
what the suites leave unchecked is this:

- **No real browser hydrated anything.** The hydration suite hydrates in jsdom.
- **The hydration suite's server phase is not a server.** The dependencies Vitest leaves external
  (`vue`, `@vueuse/core`, `reka-ui`) were evaluated once in jsdom and are not reset by
  `vi.resetModules()`, so a load-time constant of theirs (`@vueuse/core`'s `isClient`) still says
  "browser"; jsdom's other globals (`Element`, `Node`, `getComputedStyle`) stay, and the examples
  are compiled the client way. Only the node suite evaluates everything without a DOM and
  compiles with `ssrRender`.
- **One framework, outside these suites.** The suites compile no framework's server build. The
  tarball proof builds and serves a Nuxt application from the packed packages (the entry below);
  no other framework's server build has compiled the package.
- **No streaming.** Every render is `renderToString`.
- **One time zone, one locale, one clock.** Server and client always ran in one process, so a
  server in another zone or language than its reader (a date and time field's instant, a family
  whose default is the runtime's language), and the time between a server render and hydration,
  are not tested. The families a zone or the clock reaches are named in ADR 0034's consequences:
  the timer chip (the entry below), the cron field's preview, the timeline, the relative time and
  the calendar view.
- **The client-only doors** (`DOORS_CLIENT_ONLY`): `chart` hydrates into a stack overflow in
  chart.js's animator, probably the harness's doing (chart.js fixes its frame helper when it first
  loads, in the server phase with `window` hidden), so whether it hydrates in a real browser is
  not known; `code-editor` gives a hydration node mismatch; `image-crop-dialog` and `image-upload`
  do not import without `HTMLElement`; `comment-composer` has no example and is not measured.
- **Exceptions inside the barrel, each read from the code and not covered by a case:** the
  timeline group's list id (the entry below); `start()` of `createSessionMonitor` and
  `createUpdateCheck` reads `window` and `document`, so it throws on a server and is the client's
  to call; `Tabs` draws its menu mode on the client only, by design (the server draws the bar, a
  narrow client switches after mount).
- **The toast guard's reach.** `toast()` in core does nothing where there is no document, for
  React applications too, and so also in a web worker and in a consumer's node-environment unit
  test; a runtime without `process` gets no warning. The hydration suite sets the one expected
  warning aside by hand (`serverHarness.ts`, the toast overlay's `prepare`); a second expected
  warning would want an allow-list.
- **The document's language is read once, after mount**, so a family no longer follows a later
  change of `<html lang>`; `provideUiLanguage` with a ref is the way to switch.

**Repair:** a real browser hydrating the examples; each door moves into `DOORS_COVERED` once
shown clean.

### What the Nuxt application does not check

Section 13 of `scripts/tarball-proof.sh` builds a Nuxt 4.7.1 application from the tarballs and
reads what its built server and `nuxt dev` answer; `docs/usage.md` ("Use brix from Nuxt") is that
application file by file. The proof has no browser, and it runs in the release and publish
workflows only, not in `ci.yml`. So no gate hydrates the page: a hydration mismatch, the dialog
opening and the chart drawing are not established by it. Nor can it fail on the plugin's client
half (`setAppearanceStorage`, `initAppearance`, the mirror and `subscribeAppearance`) or on the
boot script, which were not tested by removal: they are kept on the checks below.

**Looked at by hand on 2026-12-12, in three checks, by the slice's controller**, in the desktop
application's built-in Chromium pane at about 800px wide, on the kept copy of the application,
served by the built server and by `nuxt dev`. No gate repeats them.

- The first check saw a defect: with a constant `data-brix-theme` in `app.head.htmlAttrs`, the boot
  script applied a stored theme and Nuxt's head manager wrote the constant back over it on
  hydration. That is why the application keeps the appearance in cookies and gives the head
  manager refs that mirror the document.
- The second check came after the cookie repair. The third ran on the final plugin, the one that
  calls the mirror once after `initAppearance`, and saw:
  - No cookie: the fallback theme and no dark class.
  - A stored second theme and dark mode: served and hydrated with both, on the built server and
    under `nuxt dev`; one chart canvas.
  - A stored `system` mode: served without a dark class; under an emulated dark scheme the class
    was `dark` after hydration and stayed after a toast and an opened dialog; under a light scheme
    it was absent.
  - An unknown theme name in the cookie: the fallback theme.
  - The toast showed; the dialog opened and Escape closed it.
  - The `nuxt dev` console, with the cookies: no hydration warning and no error. The built
    server's console: no error. A production build prints no hydration details, so "no hydration
    warning" is a statement about `nuxt dev` only.

**Seen only by the task's implementer, once, in scratch**, and not by the controller: a title
change under a stored `system` mode keeping the dark class, and a prerendered page, which sees no
cookie, behind a proxy that stripped the cookies (after hydration and a later title change
`<html>` held the stored theme and class).

**Not looked at:** Safari and Firefox; a phone width; a live change of the system scheme while
the page is open under `system`; a navigation between two pages; streaming; whether anything
flashes before paint on a slow connection (only the served attributes were read).

**Recorded, not yet run:**

- The proof's new sections (5b and 13) have run on macOS with Node 24 only, never on the Linux
  runners of the release and publish workflows or on Node 22. They rest on process groups from
  job control, on `lsof` and on `ps -o pgid=`.
- The release and publish jobs that run the proof have a 15-minute timeout, and the proof now also
  installs a Nuxt tree and waits for three servers.
- Nuxt is pinned to 4.7.1, but its dependency tree and the `^` ranges of the other packages float.
- The measurements that dropped `build.transpile`, `vite.optimizeDeps` and `ssr: true` hold for
  Nuxt 4.7.1; another version may need them.

**Repair:** a browser in the proof, or a gate that hydrates the Nuxt page; until then the checks
above are repeated by hand when the application or Nuxt changes. A run of the proof on the Linux
runners, and its time against the timeout, settle the second list.

### An open timeline group's list id counts across server renders

`packages/vue/src/components/timeline/TimelineEntry.vue:6` keeps `groupIds`, a module-level
counter, and `:224` takes a group's list id from it the first time the group draws its list
(`brix-timeline-group-N`). A group drawn open on the first render (`defaultOpen` or `open`) takes
its id during a server render, so a long-lived server hands out a higher number on every request
and the client, counting from its own start, draws another: two server renders would differ and
the hydration would mismatch on `id` and `aria-controls` (read from the code, not measured). The
usage example opens no group, so neither server suite reaches it
(`packages/vue/examples/server.test.ts`, `hydrate.test.ts`).

**Repair:** `useId()` in place of the counter, which the comment at `:219` rejects because it would
move every generated id after it in an entry that is not a group: a change to the client's markup,
and so the owner's. A case first: a timeline with a group open, rendered twice on a server.

### A running timer chip's name writes its start in the process's zone

`packages/vue/src/components/timer-chip/TimerChip.vue:229-241` (`startedTime`) formats the hour
and minute a running span began with `Intl.DateTimeFormat` and no `timeZone`, so in the zone of
whatever runs it, and writes it into the running chip's accessible name (`timerChipRunning`). On
a server that is the server's zone: a server and a browser in different zones write different
names, and the hydration reports a mismatch on `aria-label` (read from the code, not measured).
The family has no `timeZone` prop, so a caller cannot give it one. Its running time, read from
`Date.now()` in setup, differs too once a second (or a minute, at `precision="minutes"`) passes
between the render and hydration. The usage example's chip runs, and both server suites pass on
it only because the server and the client share one process and so one zone, and the hydration
suite fakes the clock for both phases.

**Repair:** a `timeZone` prop (a new prop, so the owner's), or the start written only after
mount. A case first: a running chip rendered with `TZ` set apart from the hydrating process's.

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

### What the self-labelled controls inside a `FormField` left open

The four controls that draw their own label (`TimePicker`, `ColourPicker`, `IconPicker`,
`PinField`) take a surrounding `FormField`'s wiring and draw no label, hint, marker or error of
their own there; alone each is pinned to the markup it drew before (`<Name>.field.test.*`).

- **Alone, a focused invalid box still draws the error's halo over the focus ring.** The box's
  halo is `has-[…[aria-invalid=true]]:ring-3`, which outranks `focus-within:ring-2` by
  specificity, so a keyboard user on an invalid picker sees the halo and the destructive edge and
  no focus ring. Inside a field the box carries `aria-invalid` and one class string more, which
  puts the ring back (`fieldBoxCascade.test.*`); alone it is unchanged, because the picker drawn
  alone is pinned byte for byte. Closing it alone takes a different class string, not the same one:
  the field's string keys on the box's own `aria-invalid`, which the box carries only inside a
  field. Alone the box would take `has-[input[aria-invalid=true]]:focus-within:ring-2` with the
  ring's colour and gap under the same variant (`has-[button[…]]` on `ColourPicker` and
  `IconPicker`) and its `dark:` twin, which outranks the halo's `has-[…]` at (0,3,1) over (0,2,1).
  It is class-only: no attribute and no element changes, only the class attribute in the alone
  pins. `PinField` alone has no error state, so it has nothing to close. The owner's call.
- **The native `required` is not set inside a field.** `FormField`'s `attrs` leave it out so that
  the browser's own validation is opt-in; the picker inside a field follows them and carries
  `aria-required` only. Alone, `required` still sets both.
- **A consumer `id` gives way to the field's inside a field**, because the field's label points at
  the field's id. The id is not warned about.
- **A trigger-shaped picker binds no `aria-labelledby`.** `ColourPicker` and `IconPicker` name
  their trigger by its own `aria-label` ("Choose a colour, " and the field's label), because the
  panel is named through the trigger and a name computed through a reference ignores the
  trigger's own `aria-labelledby`. The field's label still points at the trigger by `for`, and
  the field's label text reaches the trigger through the field's private context.
- **`PinField` hides the field from its descendants, and no test proves it.** It has no slot, so
  there is nothing to put a probe in; the hiding is the same one line as the pickers' (an empty
  provide in Vue, a `null` context in React), and the pickers' probes cover that line.
- **With boxes, only the first box takes the field's id and description.** The field's label
  points at one control, so it focuses the first box; the group is named by the field's label and
  each box keeps its own "Digit n of m". Every box a person types into carries `aria-invalid` and
  the invalid edge. Not interactive, the group is named and described by the field and nothing
  takes the id, so the field's `<label for>` points at no element, and the readout draws no
  invalid edge. Alone the PIN field has no error state, so none of this applies there.
- **`optional` is in the visible label and not in the trigger pickers' names** (owner). The
  field's private context carries the bare `label`, so with `optional` the time input, named by
  `aria-labelledby`, reads "Frame colour (optional)" while the colour and icon triggers and the
  clock button read "Choose a colour, Frame colour". The visible label's words are in the name,
  so WCAG 2.5.3 holds; `FormField`'s sentence that the word is part of every control's name is
  not true of those three. Either the context carries the drawn text or the docblock says so.
- **One self-labelled control per field** (owner). The wiring reaches the first of these controls
  at any depth below the field, and every one of them: a field that names a group with two time
  pickers in it gives both inputs the field's id and the field's name, and their own labels are
  ignored (a development warning only). A docblock rule or a development warning when a second
  control claims the same field would answer it.
- **`MoneyField` and `DurationField` show typed text the parent did not accept.** Unchanged from
  before the fix that forgets a field's last write: a parent that ignores the emit leaves the typed
  text over an older value, a parent that clamps twice to the same value answers only the first
  time, and with two commits in flight the first late echo drops the text being typed. If the
  controlled value is to be the truth, the field has to re-read the model after its emit.

### `PinField` in a form: what no test here can show

`PinField` passes a consumer's `data-*` attributes to the repeat row of `confirm`, has a focus
handle (`focus()` exposed in Vue, `focusRef` in React) and takes `required` and `pattern`
(`pin-field/PinField.form.test.*` in both packages). Everything there runs in jsdom.

- **Whether a password manager honours a `data-*` opt-out on the repeat row is not verified.**
  The attributes land on every repeat input, which the suites pin; what a given password manager
  then does with them is its own behaviour and needs a real browser with one installed.
- **The browser's own validation bubble on the boxes is not seen.** `form.checkValidity()` and
  `validity` are pinned; where a browser draws its message, and which of six required boxes it
  points at, is not. The bubble's wording is the browser's, not the label contract's.
- **The pattern and the lengths come only with `required`.** S2.4 would put them on the one input
  of `variant="single"` always, but the markup that input drew is pinned byte for byte
  (`PinField.base.test.*`, `PinField.field.test.*`), so they arrive with `required` alone. A
  consumer's `pattern` lands on the one input with or without `required`. **Repair:** an owner's
  decision to re-pin that markup, then the pattern and `minlength` without `required`.
- **Inside a `FormField` the PIN field's own `required` sets the native attribute**, unlike the
  pickers above, which follow the field's opt-in `attrs`: it is the PIN field's own prop, and the
  field's `aria-required` is drawn as before beside it.

### `PinField` with letters: what no test here can show

`charset="alphanumeric"` and `uppercase` are pinned in jsdom (`PinField.charset.test.*` in both
packages). What a phone, a browser and a screen reader then do with them is not.

- **A phone keyboard's composition into a one-character box is pinned in jsdom only.** While an
  input method composes, the field takes nothing and writes nothing, and it takes the composed
  text once on `compositionend` (`PinField.composition.test.*`, decision 8 in
  `docs/design/README.md`). The tests dispatch the two event orders browsers are documented to
  fire; neither an Android keyboard, iOS nor an East Asian input method has been seen doing it.
  The two packages also part on Safari's plain `input` after `compositionend`: Vue skips the one
  that repeats the value the composition left, and React takes it, on the reading that the end's
  render is on the page before that event arrives (a discrete event's update is flushed first),
  so it repeats a value the field already holds. That render order is verified in jsdom only.
- **A refused character is not announced.** A screen-reader user who types `é` or a space hears
  nothing, and the box stays as it was. It was so for digits already; a text keyboard makes it
  more reachable, because it offers those characters. **Repair:** a polite live message, which is
  a wording and a look decision, and the owner's.
- **A paste with words around the code is filtered character by character.** With letters the
  words are kept with the code: `Code: K7RX2M4Q` pasted into eight boxes fills them with
  `CodeK7RX`, and `complete` fires with that wrong code (with digits, the words were dropped and
  the code came through). There is no rule for it (controller's ruling, the owner may change it);
  the `charset` docblock in both packages says so. **Repair:** a rule such as "a paste longer than
  `length` keeps its last run of `length` characters", which is a behaviour decision.
- **`PIN_FIELD_LABELS` has no signature in the reference.** The API generator prints `null` for a
  signature over 160 characters, and with two more keys this constant's went over; it joins 68
  others, most of them label constants (`docs/api/reference/functions.json`). **Repair:** raise or
  drop the cap for label constants in the generator, in a commit of its own.
- **Whether a phone honours `autocapitalize="characters"` and `inputmode="text"` on a password
  input** (a masked field) is not verified.
- **How a screen reader speaks an unmasked readout such as `K7RX2M4Q`**, as a word or letter by
  letter, is not verified.
- **Three labels still say "PIN" on a code that is not one** (`pinFieldRepeat`, `pinFieldMatch`
  and `pinFieldMismatch`; `pinFieldGroup`, "Security code", reads well for any code) unless the
  caller overrides them through `labels`. **Repair:** charset-neutral twins, more keys and a
  wording decision, which is the owner's (O1 in `docs/design/README.md`, "PinField: letters as
  well as digits").

### A settings list item with actions and a menu reads in another order below `sm`

`SettingsListItem` (`packages/vue/src/components/settings/SettingsListItem.vue`,
`packages/react/src/components/settings/SettingsListItem.tsx`) draws its parts in the DOM as icon,
text, actions, menu, which is the focus order. Below `sm` the actions take a line of their own
under the text, and when a `menu` is given too they carry `max-sm:order-last`, so the menu stays at
the end of the first line and the actions are drawn after it. There, and only there, the visual
order (menu, then actions) differs from the focus order (actions, then menu). It is the cost of
keeping a lone kebab at the end of its line while the buttons wrap under the text.

**Repair:** none in layout alone: any layout that keeps the menu on the first line and the actions
under it draws them out of their DOM order. Drawing the menu first in the DOM moves the difference
to `sm` and wider; which of the two is right is the owner's call.

### A settings list item: what its class strings assume

`SettingsListItem` and `SettingsList` (`settings/settingsClasses.ts` in both packages) take three
things for granted that no test holds.

- **The glyph container is always `aria-hidden="true"`.** The glyph is decoration and the title
  carries the meaning, as the approved page draws it; a caller who puts a meaningful image there
  loses it for a screen reader, and the docblock is the only thing that says so.
- **The actions' indent below `sm` assumes `box-sizing: border-box`.** `max-sm:basis-full` with
  `max-sm:ps-11` (or `max-sm:ps-[26px]`) fills the line only when the padding is inside the basis,
  which Preflight gives every element; a page without Preflight draws the actions 44px (or 26px)
  wider than the line.
- **The first item's rule is untested where it matters.** The list takes the first item's rule off
  only when the list is its parent's first child (`[&:first-child>li:first-child]:border-t-0`), so a
  list after a row keeps it; no case in either suite draws a list after a row or as a card's first
  child.

**Repair:** the cases for the first-item rule; the other two are the owner's to keep or change.

### A settings tray's actions are the caller's ink on an unmeasured ground

`variant="tray"` draws its items on a 40% `--muted` wash over the card. The family's own inks on
that ground are contract entries (the timer chip's, 4.57 at worst). The buttons and the kebab a
caller puts in `actions` and `menu` are the caller's, and an outline button's edge, a ghost button's
ink and a hover fill have never been read on that wash: the walk read the playground's tray with
outline buttons and found nothing below 4.5 for their labels, which is one caller's choice and not
a promise. **Repair:** entries for the button inks the family recommends on the tray, if the owner
wants the recommendation to be one.

### The copy field's grouped value: what the suites do not reach

- **The copy event is a stand-in.** jsdom has neither `ClipboardEvent` nor `DataTransfer`, so both
  suites dispatch a plain `Event('copy')` with a `clipboardData` stub that the listener reads. A
  real browser's event is not exercised.
- **The text of a real selection is not checked.** The rule, core's `selectsWholeText`, which
  both packages' listeners ask, compares the selection's text,
  trimmed, with the `code`'s `textContent`, trimmed, and takes a selection that lies inside the
  `code` or contains it at least in part (`containsNode(code, true)`), so a range that ends just
  past the value, at the start of the next node, counts. That is the shape a triple-click is said
  to leave in Chromium; no browser was used to see how a real triple-click, or a drag, forms its
  range, and over a value the field truncates a browser's `Selection.toString()` has not been read
  either, so whether a whole-value selection matches there is not known.
- **jsdom answers `containsNode(node, true)` with `true` for a range wholly before or after the
  node** (measured: a range over a paragraph after the field; read from its source for one before),
  so in the suites a selection elsewhere whose text equals the value's would pass the location half
  of the rule. The DOM standard asks for a range that intersects the node, so a browser that follows
  it answers `false` there and the gap is the suites' alone; no browser was used to check it. The
  case is not pinned anywhere, and the text half still refuses every other selection elsewhere.

A collapsed selection, and a `display` with no text, are left to the browser (pinned in both
packages): an empty `display=""` no longer writes `value` on a copy.

Select All on a page whose only text is the field forms a selection whose text is the field's
`display`, so it copies the plain `value`, as a triple-click does. That is accepted: the page then
holds nothing else to copy.

**Repair:** a browser test of the copy event, by triple-click and by drag, over a whole and over a
truncated value.

### The QR code: what the record and the suites do not reach

`QrCode` (`qr-code/` in both packages, ADR 0036).

- **At 1.5x a module edge can fall between device pixels.** The module is a whole number of CSS
  pixels, which is a whole device pixel at 1x and 2x only; `shape-rendering="crispEdges"` snaps the
  edge, so a module can be drawn a device pixel wider or narrower than its neighbour. No phone
  was pointed at a code at 1.5x.
- **No code was scanned with a phone**, at any size, in either mode, in either playground. The
  suites compare the drawing with `uqr`'s own matrix, so a generator that returned a wrong matrix
  would pass them.

### The stage 6 pages were seen in one browser

The settings, empty state, copy, data table and QR code pages were walked with `?dev` in the
browser pane, which is Chromium, in three themes and both modes (`docs/design/README.md`, "Stage
6"). They were not looked at in Safari or Firefox, and the data table's declared open states were
not driven. **Repair:** the same walk in the other two engines.

### A layer's claimed Escape still reaches the layer round it, cancelled (Vue)

Since issue 178, the Vue `PopoverPanel` and `DateField` claim an Escape pressed inside their open
layer (`preventDefault()` on the layer's own element) and close the layer themselves, so a
container that closes on a `document` keydown and skips a cancelled key stays open. Since issue
188 `DialogSurface` does the same, and with it `Dialog` and every family drawn on it. The key is not
stopped. The engine's own listener is on the `window`, after the document, and by the time it runs
in a browser the closed layer has left the engine's stack, so an outer layer of the engine's (a
`Dialog` round the picker, or round a dialog opened from inside it) is the topmost one and emits its
`escape-key-down` with a key that is already cancelled. The dialog does not close, because the
engine dismisses only a key nobody cancelled; but a consumer whose `escape-key-down` does something
of its own (asks whether to discard changes) does it when someone only closed a picker or an inner
dialog in the dialog. `Dialog`'s own `confirmDiscard` asks on the close the surface reports, not on
the key, and is not affected. The DateField input's Escape did the same before. jsdom runs no
microtasks between the listeners and does not show it.
**Not taken:** stopping the key at the layer as well (`stopPropagation()`, as `AppearancePicker` and
`takeListEscape` do), which no listener above it would then hear at all; the React shell, whose
engine cancels the key from the document's capture phase, stops nothing, and a document listener
that ignores `defaultPrevented` would then read the two packages differently. **Decision for the
owner.**

Which layer is topmost is read from the page, not from the engine's stack, which the engine does
not export (`lib/layerEscape.ts`): the claim is made only while the layer is the last open
`[data-dismissable-layer]` in document order. Since Vue 3.5 a `Teleport` inserts its anchors when
it mounts, so a teleported layer's place follows mount order, not open order, and the two orders
agree only for the layers drawn from inside the panel (a tooltip on a control in it, a layer drawn
in place, a dialog opened from a control in a dialog, the discard question). Elsewhere the rule
falls back to the behaviour from before issue 178: a later-placed layer that is lower in the stack,
or one that carries the attribute without being in the engine's stack (the rich editor's mention
list, a consumer's own `data-dismissable-layer`, an `Editable` root), makes the layer stand down,
and the engine closes it with the key unclaimed. That case is likelier with dialogs than with
panels: two sibling dialogs opened against the order they are declared in (a session dialog
mounted beside the application's own, opened first) leave the Escape in the one on top unclaimed,
so a container under both closes with it (`Dialog.escape.test.ts` holds the fallback). **Repair:**
the engine's own stack, if it ever exports one.

### A key pressed in the user menu's slot reaches no document listener (Vue)

The Vue `UserMenu` stops every keydown but Escape pressed inside its `content` slot with the DOM's
own `stopPropagation()` (`stopAtSlot`, `user-menu/UserMenu.vue`), so the menu engine's panel
handler does not move the focus to a row on an arrow, Home, End or a typed letter. The engine
listens on the panel element itself and reads nothing a slot could set short of
`preventDefault()`, which would also cancel typing and Space in the slot's controls. So a
listener on the document (an application's own shortcut keys) does not hear a key typed in the
slot. The React family ends only React's dispatch there and the native key goes on, so the two
packages differ. **Repair:** an engine option to leave the keys of a region inside its panel
alone, if the engine ever offers one.

### A row menu reads its anchor's scroll from the tree, not the layout

A row menu (`ContextMenu`, `RowActions`, a data table's row menu, the tree navigation's) closes
on a scroll of the window, the document or an element that holds its anchor, and on no other
(core's `scrollClosesRowMenu`, #191). It listens on the window in the capture phase. Three
cases fall outside that. A scroll **inside** a shadow root never reaches the window listener,
because `scroll` is not composed, so a scroll container inside a widget's root (ADR 0044)
leaves the menu open as its row moves; this was so before the rule as well. A scroll beside
the anchor that reflows the page and moves it (content that grows as it scrolls) leaves the
menu open. And a sticky or fixed anchor, which a page scroll does not move, still closes the
menu on one. **Repair:** for the first, a listener on each shadow root between the anchor and
the document; for the other two, compare the anchor's box at the open with its box at the
scroll, in a browser test, since jsdom lays nothing out.

### Label wording the catalogues leave open

The label catalogues (`packages/core/src/catalogues/`, ADR 0035 and its amendments of 2026-12-17,
2026-12-20 and 2026-12-22) leave eight things as they are.

- **`variants` takes one form for every number.** `FilterCheckMenu` joins a group's child count
  and the noun itself (`${count} ${children}`, the toggle's `aria-label`), so one value has to
  read after every number. It reads wrong for 1 in English and German ("1 variants",
  "1 Varianten"), for 1 in French ("1 variantes") and in Dutch ("1 varianten"), for 1 and 5 to 21
  in Polish ("warianty" is the form for 2 to 4 and 22 to 24), and for 1 and from 20 in Romanian
  ("1 variante", and "20 variante" where Romanian wants "20 de variante"). No catalogue value
  closes it. **Repair:** a component
  change that hands the count to the label (`Variants: {count}`, as the other count labels read),
  with a new key or a changed one.
- **The Polish catalogue is model-written and no native speaker has read it.** A reviewer who
  reads Polish well but is not a native speaker read it once, and the corrections of that read are
  in. **Repair:** a native speaker's read of `pl.json`, in the components where each value is
  drawn.
- **The French catalogue is model-written and no native speaker has read it.** **Repair:** a
  native speaker's read of `fr.json`, in the components where each value is drawn.
- **The Dutch catalogue is model-written and no native speaker has read it.** **Repair:** a
  native speaker's read of `nl.json`, in the components where each value is drawn.
- **The Romanian catalogue is model-written and no native speaker has read it.** **Repair:** a
  native speaker's read of `ro.json`, in the components where each value is drawn.
- **The duration field's shown unit is not one it reads.** `parseDuration`
  (`packages/core/src/calendar/duration.ts`) reads `h` for hours and `m` or `min` for minutes, and nothing
  else, while the German, the Polish and the Dutch catalogue show hours as "Std.", "godz." and "u"
  (`durationFieldUnitShort`, `durationFieldReading`, `durationFieldAtMost`, `durationFieldAtLeast`).
  A person who types the unit the field shows ("1,5 u", "1,5 Std.") gets the unreadable message.
  The message's own examples (`1:30, 1,5 … 90m`) all parse. **Repair:** a parser that also reads
  the language's shown unit, as a change of its own.
- **German "weitere" after a count of one does not agree.** `codeEditorProblemsMore` and
  `changeRest` ("und {count} weitere") read "und 1 weitere" where one problem or one change wants
  "weiteres", and `calendarViewMoreName` ("{count} weitere am {day}") reads "1 weitere am …"
  where one event wants "weiterer". The elliptic plural is accepted, as in "+{count} weitere", and
  left as it is.
- **The German cron frequency ends in an abbreviation's full stop.** `cronEveryMinutes` is
  "alle {count} Min.", so a description that ends with it ("Alle 15 Min.") ends in that full stop.
  A caller who closes the description with a full stop of its own draws two.

## Tokens and themes

### Accent sets are walked by the repository's suite, and `checkTheme` does not walk them

Closed on 2026-12-25 for this repository: `tests/accent-sets.test.ts`, part of `theme:check`,
holds every kingfisher set to every entry (ADR 0021's amendment). The exported `checkTheme` still
reads a theme's three selectors only, by the owner's ruling, so a consumer's own sets are measured
by nothing unless they take the same steps (`docs/usage.md`).

- **The info-success distance under a set is recorded per set.** No shipped theme binds the info
  roles, so under amber and indigo the info tone is the set's primary, which sits further from
  success than the theme's teal (amber light 0.203 under normal vision, indigo dark 0.215); the
  suite records those readings for each set rather than widening the theme-level range.

### Nothing holds the current and resting inks apart

The contract pairs an ink with its ground and measures that. It has no entry kind that holds two
**inks** distinct from each other, so a theme in which a navigation row's current ink and its
resting ink converge would pass every gate while the menu stopped showing where you are. The
arithmetic for a perceptual distance already exists in `packages/tokens/src/perceptual.ts`.

**Repair:** a third entry kind, ink-versus-ink with a floor, and a decision about what the floor is.

### The page and shell parts: two marks under 3:1, recorded

The ground for the page and shell parts (stage 3, page C) added three `indicators` entries that
read under their floor and are recorded with `enforced: false`, not bent. Two remain; the third,
the command palette's ring, was closed by the owner's palette decision of 2026-12-25. In house order
(kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix dark), the
gate's indicator path:

- the bottom sheet's handle, `--border` against `--popover`: 1.26 1.32 1.28 1.33 1.26 1.43.
  Decoration, `aria-hidden`; the close button, Escape and the scrim close the sheet.
- the neutral navigation count's fill, `--muted` against `--sidebar`: 1.04 1.18 1.03 1.16 1.04
  1.16. A faint ground by design; the number's ink is the gated `--foreground` on `--muted`.
- **Closed on 2026-12-25.** The command palette's chosen-row ring, `--ring` against `--accent`,
  read 2.90 in noix light. noix light's `--ring` is `#008a9e` since the owner's palette decision
  (`docs/design/palette-decisions.html`, decision 1), and the entry is enforced: 8.56 10.22 8.44
  5.14 3.61 5.92.

The tightest enforced figure the same ground added is a pair: `--muted-foreground` on a 50%
`--muted` wash, 4.53 over the page and over a card in kingfisher light, 0.03 over the floor, until
that theme's light ink moved on 2026-12-25 (5.28 now).

**Repair:** the handle needs none: the owner's palette decision of 2026-12-25 accepted it as it is,
with the other resting edges. The count's fill is a fill, not a resting edge, and no decision names
it; it stays recorded, for the palette decision that owns it. No family changes its look for them.

### The four table density steps: half a pixel, and two cut labels

The table density took a fourth step, `comfortable`, and compact moved lower (2026-12-13). The row
heights in `density.css` (39.75, 31.75, 26 and 17.375px on a text-only row; 63, 55, 30 and 22px with
a row menu) are computed from the rules and pinned by `tests/density-css.test.ts`; jsdom computes no
layout. On 2026-12-13 the controller looked in a browser (the figures are in
`docs/design/README.md`, "Table density: four ordered steps"), and three things remain:

- **A row with a row menu is half a pixel lower in the playground than computed**, at every step:
  62.5, 54.5, 29.5 and 21.5px against 63, 55, 30 and 22px, in the Vue playground's table and
  row-actions pages at 1280px. Text-only rows match the computed figures exactly (39.75, 31.75,
  26 and 17.38px), and the mockup page at 1440px matches in both columns. The cause is not
  established.
- **A stored `compact` draws rows 9px lower than before**: 26px where it drew 35px on a text-only
  row, 30px where it drew 39px with a row menu. The stored value keeps its name, so nothing tells
  a person who chose it that it changed.
- **The popover panel cut two of the four table labels, and now draws them as two rows of two.**
  Seen in the Vue playground on 2026-12-13: four equal options, each 62px wide in a 258px group,
  drew "Comfortable" and "Compact" as "Comf…" and "Comp…". The owner approved the fix that day
  (`docs/design/appearance-picker-density-grid.html`): in the panel only, the table density group
  is `grid grid-cols-2`, asked for by the private segment's `columns` setting, which only the table
  axis passes; computed from the classes, each label then has 107px and the panel grows by 30px.
  The rows layout is unchanged: it wraps a group that does not fit (`flex-wrap`), so it never
  overflows; four table segments need about 430px there, and on a phone the group takes two lines.
  Two things are open. The two rows are **not seen in a browser** by the commit that drew them:
  the suites hold the classes, and jsdom computes no layout. And the German axis label "Tabellen"
  needs 44px in its 40px column, so it runs 4px into the gap beside it (measured on the mockup page
  by the controller); it is left as it is, because the label is centred across both rows and the
  gap is 8px.

**Repair:** for the half pixel, find its cause first (the row menu's box at a fractional height
is a guess, not a finding); for the panel, look at the two rows in a browser in both packages,
and decide whether "Tabellen" wants a wider axis column.

## Tooling and gates

### A red package suite hides the scripts suites entirely

The root `test` script is `pnpm -r --if-present run test && node --test "scripts/**/*.test.mjs"`.
The `&&` means that one failing package suite skips every suite under `scripts/`, so a real
failure there can sit unseen through many runs — it has already done so once.

**Repair:** run both legs and combine their statuses, so a red leg never hides the other.

### The bare `codemirror` peer was recorded as imported by nothing

`packages/vue/package.json` lists `codemirror` in `peerDependenciesMeta` beside
`@codemirror/language`, `@codemirror/state` and `@codemirror/view`. An earlier revision of this
entry said no module under `packages/vue/src` imports the bare package; that was false.
`components/code-editor/CodeEditor.vue:148` imports it inside the mount, for `basicSetup` and
`EditorView`, as a dynamic `import()`, which a search for static imports does not see; the React
editor does the same (`packages/react/src/components/code-editor/useEditorView.ts:89`). The
declaration is needed, and it is frozen into `packages/vue/src/entry.test.ts`'s exact set.

**Repair:** none; the entry is kept so that the earlier claim is not found and repeated.

### The code editor reports a failed load and nothing else that goes wrong after it

Both packages catch the rejection of the dynamic import of the editor library and report it
(Vue's `loadError`, React's `onLoadError`; with no listener, `console.error`). Two edges of that
are left as they are:

- An error thrown while BUILDING the editor, after the import succeeded (a throwing extension in
  the consumer's `extensions`, say), is not caught in either package. It surfaces as Vue's unhandled
  error in the mounted hook and as an unhandled rejection in React. The item was the failed load,
  and the controller ruled this out of scope.
- A listener that itself throws. In React the throw is caught and logged with `console.error`, once
  (a listener that returns a rejected promise is not caught: that is still an unhandled rejection)
  (the load error itself went to the listener and is not logged; pinned in the suite). In Vue,
  probed: `emit` runs the listener through the application's error handler, so a throw reaches
  `app.config.errorHandler` once with the thrown value, and is neither an unhandled rejection nor
  a `console.error` of the component's own (pinned in the suite).

**Repair:** none; wrap the build in the same report if it is ever wanted.

### No gated claim anchors the number of subpath doors

The Vue package's subpath exports are counted in prose, and the counts were made auditable by
writing their lists out beside them. Prose discipline is not a gate: a door added or removed
without touching the prose leaves the count wrong and everything green. The React package's doors
are named in prose and deliberately counted nowhere (ADR 0014's first amendment of 2026-12-08 reads them
from `packages/react/package.json`), so the same hole there leaves a list short rather than a
figure wrong; `packages/react/src/entry.test.ts` pins each door it knows by name, which does not
notice a new one.

**Repair:** a derived claim computed from the exports map, checked the way the catalogue figures
are checked in `scripts/derived-numbers-check.mjs`.

### The tarball proof's own minors

Eight small faults in `scripts/tarball-proof.sh`, none of which makes a passing run wrong today:

- **`assert_tarball_pins` leaves `pkg` global.** Its `local` line (`:199`) names `dir`, `used`,
  `entry` and `found`, and the loop variable `pkg` (`:203`) is not among them, so the function
  overwrites any `pkg` of its caller.
- **The version check needs the root `packageManager` to be exactly `pnpm@x.y.z`.** It compares
  `pnpm@` and the output of `pnpm --version` with that value as a string (`:201-202`), so a
  value with a hash suffix (`pnpm@10.34.3+sha512...`) fails every application with a message that
  blames the machine's pnpm rather than the manifest's spelling.
- **The tokens-only and the core-only applications get no pnpm version check.** Both name the
  pinned `packageManager`, but `assert_tarball_pins` runs only after the four installs that carry
  overrides (`:508`, `:809`, `:1191`, `:1600`), so a pnpm that ignored the field there goes
  unnoticed.
- **The React barrel regression was measured with `ImageCropDialog`, `RichEditor`,
  `CommentComposer`, `DatePicker` and `DateRangePicker` only.** Exporting `ImageUpload`,
  `BarChart`, `StackedBarChart`, `CodeEditor` or `DateTimePicker` from the barrel, or re-exporting
  a library's name directly, was not tried; the graph check's patterns name every door family and
  library (`:1554-1572` describes them, `:1664-1666` and `:1677-1679` are the two patterns that
  hold the chart, editor and date doors), so each should fail the same way, which is reasoning and
  not a measurement. The code editor is the one worth running: it imports its library inside an
  effect, and the claim that a dynamically imported module is in the graph like any other
  (`:1662-1663`) is the comment's, not a measured failure.
- **A renamed `<cropper-shade>` would fail with a message naming the wrong cause.** The library
  witness is an element name in `cropperjs`'s default template (`:1369`); if a release renamed it,
  the bundle check (`:1386-1387`) would report that the library did not reach the bundle through
  its door. The twelve chart, editor and date witnesses (`:1450-1463`) share the shape.
- **`react-stately`'s witness is a shape the minifier writes, not a string the library writes.**
  The calendar state writes no string of its own, so the witness is `selectFocusedDate(){`
  (`:1461`), the method shorthand a minified definition takes where `react-aria` only calls it
  (`:1445-1449` say why). A minifier that spelled a definition otherwise would fail the line with
  "the react bundle has no react-stately", which is the wrong cause, as above.
- **`DatePicker`'s family witness is the shared field's.** `date-field-sheet` (`:1416`) is the
  sheet's `data-testid` in `components/date-picker/DateField.tsx`, which all three date families
  draw. `DatePicker.tsx`'s own name for itself, its `data-slot` `date-picker`, would not do: it is
  written in nine shipped files (`:1408-1409`). With the range or the date-and-time picker
  rendered, the witness is in the bundle whether or not `DatePicker` is. A door that lost
  `DatePicker` would still fail, at the application's import.
- **Nothing proves the React bundle's Vue line can fire.** It now reads names only a Vue runtime
  writes (`:1485-1493`), and the script never runs the same expression over the Vue application's
  own bundle, where it must match; a runtime release that renamed all four would leave the line
  green against any bundle.

**Repair:** `local pkg`; compare against the version with any `+` suffix cut off; call the version
half of the check after the two plain installs; one regression run per door and one with a
direct re-export; a witness check that names the template when it fails; the Vue-runtime
expression asserted to match the Vue application's bundle before it is trusted on the React one;
a witness for `react-stately` taken from the library's text if a release ever gives it one.

### A playground measurement hangs against a hidden pane

`apps/playground/src/components/FamilyPage.vue` wraps its interactions in `withDeadline`
(line 544), but awaits `nextFrame()` outside it (lines 475, 499 and 536). A browser that is not
painting — a hidden pane, a backgrounded tab — never fires the frame, so the measurement waits
forever instead of failing with the deadline's message.

**Repair:** put `nextFrame()` inside the deadline, or race it against a timeout of its own.

### Flaky suites, one diagnosed and the rest not

`apps/playground/src/routes.test.ts` is diagnosed and handled: its two cases walk every route —
one importing each component, the other mounting every view under the router and flushing it,
for which importing is only the first step. That walk took 2,902ms before the comment family's
page and 3,202ms after, against a default 5,000ms budget. Raising one case moved the failure to
its sibling at 5,009ms, because whichever runs first pays the shared import cost; but the budget
is tight because of the mounting, so a faster module graph alone would not settle it. Both cases
now carry explicit 30,000ms timeouts with that measurement as the stated reason.

The `CodeEditor` colour case in both packages is diagnosed and fixed. The cause was the library's,
not the component's: it parses a document in slices, the first with a 20 ms budget, and what that
slice does not reach is parsed on a later timer, with the marks drawn when the tree changes. On a
loaded machine the content element and its text exist before any mark does, which `flush` (it
waits for the content element) could not see. The two suites now wait on the marks themselves
with a bounded poll (`parsed`), and a case with a clock that jumps past the first slice
reproduces the early state on every run (`draws its marks after the content element when the first
parse slice runs out`, in both suites). Not reproduced under 16 busy loops beside the files, 15
runs of each, before or after, which is why that case exists. A `RichEditor` case has also been
seen to fail and recover without being diagnosed at all.

The Vue `CodeEditor` suite's first case, "hands the mark its role rather than a resolved colour",
failed again with "the editor never rendered its content element", and that one is diagnosed and
fixed too. `flush` polls 50 zero-delay ticks, enough for a library already loaded and not for the
first, cold dynamic import of it: reproduced on 2026-12-10 by running the Vue and the React suites
at once, where it failed after 141 ms. Both suites now load the modules the component imports in a
`beforeAll`, so the first case's import resolves from the module cache. In the same run the Vue
`JsonViewer` case "says when it stopped at the result limit" failed in the same run (11.6 s) and
fails alone under the default 5 s too: jsdom finds a node's place among its siblings by walking
them, so drawing and removing a thousand sibling lines is quadratic there (3.5 s and 2.7 s
unloaded; the removal ran in `afterEach`, under a hook's 10 s, which `--testTimeout` does not
lift). The case now starts the document folded, unmounts its own wrapper and carries an explicit
60 s timeout with that measurement: with both playgrounds' suites running beside it as well it took
over 30 s. The React twin takes 1.4 s unloaded and timed out at 5 s in that run, so it carries the
same timeout. Neither is fast under load: the cost is a thousand drawn lines, which only a
windowed result list (see "JsonViewer" below) would take away.

Under the load of a full `pnpm test`, the owner-decisions plan saw these fail once each and pass
on the next run, with no cause established for any of them: the React `IconPicker` suite; in
`packages/react/src/components/address-field/AddressField.test.tsx`, "Escape and a press outside
return the focus to the edit button"; in
`apps/playground-react/src/views/NotificationListView.test.tsx`, "declares the three open states
by name, and drives each open and shut", and the case of the same name in
`ColourPickerView.test.tsx` beside it; the React playground's `IconPickerView.test.tsx`; and the
Vue `CodeEditor` suite again (the colour case, fixed above). In a later full run under load,
`apps/playground-react`'s `src/catalogue.test.ts` ("counts the same families as the catalogue
does") timed out once at 5,112 ms and passed on the rerun; diagnosed on 2026-12-10, it loaded the
real route table, which imports every view, inside the case (3.8 s unloaded), and now stands in
`routes.test.ts`, which loads that table at the top of the file. The Vue playground's catalogue
suite was named as flaky too; it takes 0.3 s, imports no view, and no cause was found. The suites named by file only were not recorded case by case. Treat
a single red among them as a known hazard and rerun, and record the case if one recurs.

**Repair:** for the cases above, catch each under a repeated run before guessing.

### What the component API data leaves open

`scripts/component-api.mjs` writes `docs/api/<family>.json`, `pnpm api:check` holds those files
to the source, and the component reference at docs.noix.dev renders copies of them. Everything
below was re-read against the tree on 2026-12-07; the generator's own header comment says the
same things about its reading rules, and this entry is for what that reading cannot do.

**The engine-default lookup.** The data records an engine prop's default by reading the engine's
compiled components in its `dist` (`engineDefault` and `chainDefault`).

- **The walk descends by prop name, not by what the parent passes on.** `chainDefault` goes into
  every component the current one imports that declares a prop of the same name, and the nearest
  declared default wins; it cannot tell a child the parent forwards the prop to from one it does
  not. Two entries show how that plays out, read in `reka-ui`'s compiled `dist`.
  `SelectContent.loop` is `false` in the data and is wrong in kind: the engine's
  `SelectContentImpl` declares `loop` with no default, uses it only for the typeahead wrap and
  omits it from what it passes on, and the `false` is the default of the focus scope it imports,
  an unrelated prop (the runtime value is `undefined`, which is falsy too). `MenuContent.loop` is
  also `false`, but there the value is read from where it really comes from: `MenuContentImpl`
  hands its own `loop` to its roving-focus child, whose default is `false`, and its focus scope
  gets none. So the data is right for both today, and for Select by coincidence. If an engine
  release gave the focus scope a different default, `SelectContent.loop` would change with no
  warning and be wrong. **Repair:** descend only into a child the parent passes the prop to, and
  a prop that is not passed on records `null`; that keeps Menu's value and nulls Select's. Do not
  stop the walk at a component that declares the prop without a default: that would null Menu's
  correct value as well. Pin it with a suite case in which an unforwarded child's default is
  `true`. Worth doing before the next upgrade of `reka-ui`.
- **A React engine prop never gets an engine default.** `engineDefault` is reached only for a
  Vue prop that is not brix's own; the React reader takes a default from the destructuring
  default of the component's own parameter and from nothing else. Every React prop whose
  `source` is `radix-ui` therefore has a default only where brix's own parameter writes one
  (today only on `MenuContent` and `SelectContent`); the rest are `null`, which means "not
  recorded", not "none".
- **Vue engine prop types are the checker's printed type**, not the declared one (a union
  expanded, a library alias resolved), because the engine's declaration is not brix's source.
  A React engine prop keeps its declared text when that is one line, at most 80 characters,
  free of the bivariance wrapper and of indexed access.
- **An engine prop has no description, on purpose.** Its library's wording is not this package's
  to print, and an empty description of a non-brix prop is not counted as missing.
- **The reference names the engines' packages as a prop's or event's `source`, by decision.** The
  owner decided on 2026-12-07 that `reka-ui` and `radix-ui` stay in the data and on the docs site,
  so a reader can see which props come from the engine and which are brix's own. In practice
  nothing is removed or renamed in the data, and an engine release can change what the reference
  shows without a brix change.

**The events.**

- **Any bare package import counts as an engine for an emits type.** `importedPackage` returns
  the package of a `defineEmits<X>()` type argument whenever `X` is imported from anything that
  is not a relative path. An emits type imported from one of this workspace's own packages
  (`@noix-dev/brix-core`) would mark that component's events as an engine's and blank their
  descriptions, and the empty-description report would stop counting them. Nothing does that
  today and no suite case covers it. **Repair:** an allowlist of the engine packages that
  already set a prop's `source`, or a refusal of the workspace scope.

**`domTarget` is dropped by decision.** The owner decided on 2026-12-07 that the reference does
not say which element takes the attributes a consumer passes. The generator still reads a
`@domTarget <element>` tag, and no component carries it, so `domTarget` stays in the data as
`null` and nothing renders it; the docs' line about it is gone. Adding the tag to a component
would bring nothing, because nothing uses the value.

**Exported functions have a reference now.** `scripts/reference-api.mjs` is called by
`scripts/component-api.mjs`: `pnpm api` also writes `docs/api/reference/functions.json`, and
`pnpm api:check` fails on a stale file, on an entry with no description, and on a runtime export
of a barrel or a subpath door that neither the family files nor the functions file documents.
The file covers the label provider and its hook, `useToasts`, the update check, the session
monitor, `cn` and the value exports of the families (recipes, constants, helper functions) of
both component packages, and every runtime export of the core package. What is still open there:

- **Core's barrel is walked itself now, and only in one shape.** Each `export * from './module'`
  line of `packages/core/src/index.ts` is one group under `core`, so `rowPanelId`, which neither
  data table index re-exports, has an entry. A name a component package re-exports from core is
  listed under that package as well. Core's `./appearance` door opens a module the barrel already
  re-exports whole, so its names are listed once, under the barrel. A barrel line of any other
  form, or a door onto any other module, stops `pnpm api` with an error instead of being read.
- **Six exported names that read like internals stay public, by the owner's decision of
  2026-12-08.** `TOAST_HOST_ATTRIBUTE`, `edgeTakesWidth`, `DIALOG_EDGES`, `textLimitFieldClass`,
  `DIALOG_SIZES` and `DEFAULT_DIALOG_SIZE` keep their export and their entry in the functions
  data. Taking one out of a barrel later is a breaking change.
- **Limits of the reading, parked.** A helper that shared a recorded component's name would be
  skipped. A name exported by both the barrel and a door is listed in each group it lands in, or refused
  when both land in one group, which has one import path. A `class` export
  would be classed a constant. A signature longer than 160 characters is recorded as `null`. A
  description is the first paragraph of the docblock as written, which is several sentences long
  in some entries.
- **The docs-gap check was re-read and is right.** `docsGaps` walks the catalogue's syntax tree
  already and counts only the shipped entries of the component groups; nothing was changed.

**The Vue handler order is one rule now** (ADR 0025). On one element a consumer's handler runs
first and the part's own after it, as in the React package. A part brix draws binds its own
listener through `lib/consumerFirst.ts`; `Input` and `Textarea` take their model from
`lib/textFieldModel.ts` instead of the `v-model` directive; an engine part whose listeners the
engine sets is drawn `as-child` over `lib/EngineChild.vue`. `packages/vue/src/handlerOrder.test.ts`
pins a row per part and event, and three exception lists by name: `ANCESTOR` (exception A, the
consumer's listener on an ancestor of the element that acts, sixteen families), `KEEPS_ACTING`
(exception B, `checkbox` and `switch`, which toggle after a veto) and `ENGINE_INTERNAL` (exception
C, `dialog`, `popover-panel`, `menu`, `select` and `nav`), with a fourth, `NO_OWN_HANDLER`; a
family in none of them fails the suite. A Vue veto reaches only where the engine reads
`defaultPrevented`, so a menu row's choice on a click or Enter, the popover trigger's click and the
select list's keys run their own after a consumer's `preventDefault()`, where the React parts
stop. No prop was removed and the API data
did not move. Parked:

- **Every order is read in jsdom with synthetic events, not in a real browser.** The pinning
  suite and the family suites run there; no order was measured in a browser.
- **Exception C holds three parts beyond the two the spec knew.** The spec named the contents'
  capture-phase `pointerdown` and `SelectContent`. The dismissable layer's capture-phase `focus`
  and `blur` listeners are the same kind of flag setter and stay the engine's too. And the menu
  panel keeps the engine's route: its keydown starts with the focus scope's handler, which in a
  modal menu calls `preventDefault()` on a Tab that would leave the panel (the focus on the panel
  itself, or on the last tabbable element inside it) before a consumer's handler runs, so the
  consumer reads `defaultPrevented` as `true`. The menu's own handler would prevent the same
  default. If that counts, `MenuContent` takes the `EngineChild` mechanism and its `as` and
  `as-child` move with it. Pinned in `Menu.test.ts`, with a sub-panel, whose scope never traps.
  And a `NavItem` with `to`, alone or in `NavSidebar`'s slot, hands a consumer's listeners to the
  application's `RouterLink`, whose own click handler starts the navigation first (measured against vue-router 4.6.5; a consumer's
  `preventDefault()` there stops nothing, where the React row's `onNavigate` stands down).
  Bringing it under the rule means drawing the anchor through the router's `custom` slot and
  restating the active classes it writes. Pinned in `handlerOrder.test.ts` with a stand-in drawn
  as the router draws its link, since the package does not depend on the router.
- **Several rows find an engine listener by the engine's build file.** The menu rows' press mark
  (`MenuItem.js`), the menu triggers' open request (`DropdownMenuRoot.js`) and the contents' Tab
  loop (`FocusScope.js`) are recognised by the file the call comes from in `reka-ui`'s `dist`. A
  release that moves one of those files fails the rows loudly; it does not let them pass.
- **`dismiss` and `placed` are named by hand.** `splitForContent` keeps a consumer's listener for
  an emit of the content's inner layers on the engine's route. The focus scope's emits are read
  from its export; the dismissable layer and the popper layer under a popover are not exported, so
  their one emit each, `dismiss` and `placed`, is written into the code. A rename in the engine
  fails the content cases that pin them (three for `dismiss`, one for `placed`).
- **A consumer's `@dismiss` on a `Dialog` runs twice per Escape**, as it did before this change;
  the popover's runs once. Restored as it was, not fixed. A once-per-event guard like the select
  list's would close it.
- **A consumer's `stopImmediatePropagation()` skips the own handler, wherever the helper
  composes.** On `Input` and `Textarea`, stopping `compositionend` or `change` that way leaves the
  composition open, so the model ignores input until the next `compositionend` or `change`. On a
  dialog or popover content, stopping a keydown that way skips the focus scope's Tab loop.
- **No prop was removed.** Every part drawn over `EngineChild` keeps its public `as` and
  `as-child`, which `EngineChild` honours through the engine's `Primitive`.
- **A dialog given both `label` and `as-child` puts its content on the hidden title.** The
  panel's classes, the dismissable layer and a consumer's listeners land on the visually hidden
  heading instead of the consumer's child, so a capture listener on that child never runs and a
  press inside the child closes the dialog. Measured the same before this slice, so it is not a
  result of it. Closing it means drawing the title inside the child or refusing `as-child` with
  `label`, which is the owner's to decide.
- **An intermediate commit of the series may fail `numbers:check` or `facts:check`.** A later
  fix folded into an earlier commit moved a line total that the next family commit corrects; the
  head of the series is green. Only a bisect over those two gates notices.

**Usage examples exist for every family, and the gate holds it.** Each family has a minimal
example in `packages/vue/examples/<family>.vue` and, where it is ported, in
`packages/react/examples/<family>.tsx`, outside `src` so that no tarball carries them. `pnpm api`
copies the text into `docs/api/<family>.json` (`vue.example`, `react.example`), and `pnpm api:check`
fails on a family with no example in a package it is ported to and on one over 40 lines. Each
package's `examples/examples.test.*` mounts every example and fails on a console error or warning,
so an example that stops rendering fails `pnpm test`. `TYPECHECK_ONLY` in both suites is empty and
pinned by name. The Vue suite's `examples/setup.ts` holds the stand-ins a jsdom mount needs: a
plain-anchor `RouterLink`, given only to the `toast` mount because `ToastHost` resolves it from the
application, and for the charts the theme colour roles on the document root, a no-op canvas 2D
context and a `ResizeObserver`. The React suite's `examples/setup.ts` holds the chart's three and
nothing else, since the React package needs no router link. Parked:

- **The `RouterLink` stand-in and the chart's colour roles are not things jsdom lacks.** An
  application supplies both, so they go beyond what the spec allowed the setup file to hold. It is
  a deviation, kept because the examples cannot mount without them.
- **The mount check counts console errors and warnings during the mount only.** A warning raised
  by a later update is not caught, and neither is one raised while unmounting, because the count is
  taken before the unmount.
- **The Vue examples are type-checked with vue-tsc's defaults, which let an unknown prop and an
  unknown listener through.** A renamed optional prop or event leaves an example green; only a
  misspelt required prop fails. Switching on `checkUnknownProps` and `checkUnknownEvents` in an
  examples-only config was tried with the installed vue-tsc 3.3.14 and cannot be used: the events
  check does nothing without the props check, the props check also reports the fallthrough
  `@click` on `Button` and `aria-label` and `id` on components that bind `$attrs` (the first has no
  option that allows it), and the options apply to every component the examples import, so the
  package source reports about four hundred errors of its own.
- **`address-field`'s examples import the `PostalAddress` type from `@noix-dev/brix-core`**,
  because neither barrel exports it and a React consumer needs it for the state's `null`.
  Re-exporting it from both barrels would remove that.
- **Two requirements are shown nowhere.** `ToastHost` warns in an application that registered no
  `RouterLink`, and `BarChart` throws when the page declares no colour roles and has no label
  prop. The examples cannot show either. The docs repository's toast page already says the Vue
  package needs a registered router link; the warning itself and the chart's colour-role
  requirement are still unsaid there.
- **Some examples show less than the family does.** `frames` shows `FrameCentred` only.
  `image-upload`'s example, in both packages now, rejects PDFs in its required `convertPdf` and
  does not revoke its object URLs. `autofill`, `notification-list` and `menu` show no result handler.
- **The docs site draws the heading "Example" as an `h2` with the look of an `h3`**, so that the
  heading order holds.

**The sync into the docs repository is a manual step, by decision.** `npm run brix:sync` in
noix-docs copies the files, and `npm run brix:sync -- --check` says whether the copy is current.
The owner decided on 2026-12-07 that the docs are checked against this repository by hand: no CI
job, and no token for a cross-repository read. `pnpm api:check` here compares the data with the
source, not with the docs repository; what it holds on that side is the shape the sync accepts,
since it fails on a family with no summary or no page in a component group of the playground
catalogue, the two states the sync refuses before copying anything. A change to a component's API
that regenerates `docs/api/` therefore leaves the published reference behind until someone runs
the sync there, and the rule in `CLAUDE.md`, "House rules", puts that step in the same slice.

**Going live depends on the docs being there first, by decision.** Each family page of both
playgrounds links to `https://docs.noix.dev/brix/components/<family>/` (unless `VITE_DOCS_URL`
names another address) as soon as the family has a file in `docs/api/`, and nothing checks that
the page at that address exists. The owner decided on 2026-12-07 that the docs go live before a
playground image that carries the links: released before the docs repository has been synced,
merged and deployed, every link it carries answers 404, and the same holds one family at a time
for a new family. The cost of this order is that docs deployed ahead of a release describe props
that no published package has yet.

### TypeScript 7: the Vue package is not admitted, and 7 is checked only for `.ts` and `.tsx`

`@noix-dev/brix-vue`'s `typescript` peer stops at `^6.0.0` while `@noix-dev/brix-react`'s admits
`^7.0.0` (ADR 0045). TypeScript 7's `typescript` package carries a native binary and no JavaScript
compiler API, and `vue-tsc` patches the JavaScript `tsc`: on 7.1.2 it stops with
`Failed to replace: /supportedTSExtensions = .*(?=;)/`. So no `.vue` file is checked under 7, by
this repository or by a consumer, and the CI leg for 7 skips the two `vue-tsc` workspaces and the
Vue consumer's check by name. A Vue application on 7 installs the package only with a 6 under the
name `typescript` (`@typescript/typescript6`, which `vue-tsc` recognises). Widening the Vue peer
waits for a `vue-tsc` that runs on 7.

Two smaller gaps travel with it. The repository's toolchain stays on 5.8 (its scripts need the
JavaScript compiler API, and `typescript-eslint` declares `typescript <6.1.0`), so lint and the
generators never run under 6 or 7. And the CI legs pin 6.0.3 and 7.1.2: a later minor of either
major is admitted by the peer and checked by nothing until the pin moves. The same holds below 6:
`^5.8.3` admits 5.9, and the matrix checks 5.8.3 only. And the `@typescript/typescript6` alias a
Vue application on 7 keeps should resolve to a 6 the range admits, but the alias package's version
has not been measured.

## The React slice

Left open by the first six React slices (`85b84ca..d83895e`, then `fdb300b..786022c`, the form
fields, and the fix wave after it, then the surfaces slice, `c1e29a6..52881c6`, then the
primitives slice of ADR 0023: the commits from `build(react): take radix-ui as the headless
primitive library` to `feat(react): add Menu`, the records commit `docs: record what the
primitives slice left open` and `test(react): pin the primitives nested in a dialog`, then the
composites slice: the commits from `feat(react): add ConfirmDialog` to `feat(react): add
MorphSelect` and the records commit `docs: record what the composites slice left open`, then the
popover slice: the commits from `feat(react): add ColourPicker` to `feat(react): add
AddressField` and the records commit `docs: record what the popover slice left open`), then the
owner-decisions plan that settled sixteen of those entries: the commits from `refactor(core):
hold panelFocus once for both packages` to `feat: export AutoFillDialogHandle from both
packages`, and the records commit `docs: record the owner's decisions on the composite and
popover slices`, then the navigation and data table slice: `docs(decisions): record the engine
part of the React nav flyout`, `feat(react): add Nav`, `feat(react): add DataTable` and the
records commit `docs: record what the nav and data table slice left open`, then the cropper
doors slice: `build(api): resolve a React subpath door and its optional peers`, `feat(react): add
ImageCropDialog`, `feat(react): add ImageUpload`, the two `test(proof)` commits that open the
React doors in the proof and pin its applications to the repository's package manager, and the
records commit `docs: record the React package's first subpath doors`, then the chart, editor and
comment doors slice: `build(parity): read a class property in a vue script`, `feat(react): add
BarChart and StackedBarChart`, `feat(react): add CodeEditor`, `feat(react): add RichEditor`,
`feat(react): add the comments family`, `test(proof): open the React package's chart, editor and
comment doors`, `docs(vue): show isBlankBody in the comments example` and the records commit
`docs: record the React package's chart, editor and comment doors`, then the date doors slice:
`feat(react): add DatePicker`, `feat(react): add DateRangePicker`, `fix(react): close the date
field once on Escape`, `fix(react): drop the range picker's second copy of its pending start`,
`fix(playground): pick a day the range calendar shows`, `feat(react): add DateTimePicker`,
`test(proof): open the React package's date doors` and the records commit `docs: record the React
package's date doors`.
Every anchor in this section was verified against the tree on 2026-12-07 after the
owner-decisions plan, and every one into a file the navigation and data table slice changed was
verified again after that slice. On 2026-12-08, after the cropper doors slice, every anchor was
checked against the line it named in the commit that wrote it, and those the usage examples, the
Vue handler order and this slice had moved were moved with the code. After the chart, editor and
comment doors slice, every anchor into a file it changed was re-read: those into
`scripts/tarball-proof.sh` and `apps/playground-react/src/routes.ts` were moved with the code, and
those into `packages/react/src/index.ts` still held; the sections above keep their own date.
After the date doors slice, on 2026-12-09, every anchor into a file it changed was re-read: those
into `scripts/tarball-proof.sh` and `apps/playground-react/src/routes.ts`, in this section and in
"The tarball proof's own minors" above, were moved with the code, and an entry of the latter whose
fault had already been repaired was removed.

### Server rendering is not promised

The React package is written and tested for the client: `packages/react/vitest.config.ts:11`
sets the test environment to `jsdom`, and no suite renders under a server. The package ships no
server entry. The Vue package's promise is ADR 0034's, and its limits are under "Components".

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
`views/ConfirmDialogView.tsx:52`, `views/DataTableView.tsx:267`, `views/DialogView.tsx:105`,
`views/DatePickerView.tsx:23`, `views/DateRangePickerView.tsx:43`,
`views/DateTimePickerView.tsx:31`, `views/DropdownView.tsx:73`,
`views/FileUploadView.tsx:31`, `views/FilterMenuView.tsx:99`,
`views/IconPickerView.tsx:25`, `views/MenuView.tsx:114`, `views/NavView.tsx:150`,
`views/NotificationListView.tsx:61`, `views/PaginationView.tsx:89`,
`views/PopoverPanelView.tsx:14`, `views/ResultWindowView.tsx:137`, `views/RowActionsView.tsx:153`,
`views/SearchSelectView.tsx:105`, `views/SelectView.tsx:77`, `views/SessionView.tsx:103`,
`views/SplitButtonView.tsx:70`, `views/TimePickerView.tsx:21`, `views/ToastView.tsx:130`,
`views/UpdateNoticeView.tsx:19` and `views/UserMenuView.tsx:75`).

**Repair:** none planned for hover, which needs real pointer input. For focus, a walk step that
presses Tab in a document that has focus, which a hidden browser pane does not give.

### Smaller things the slice knowingly deferred

- **`Label`'s handler and ref are typed for a `label` element, and the `as="span"` it also draws
  is not.** `packages/react/src/components/label/Label.tsx:4-7` types the props as
  `ComponentPropsWithRef<'label'>` and the mouse handler on `MouseEvent<HTMLLabelElement>`, so a
  consumer who passes `as="span"` gets a ref and an event typed for an element it is not.
  **Repair:** a polymorphic prop type keyed on `as`, or drop `as` for a wrapper that names the tag.
- **`useControllableState` turns uncontrolled when `value` becomes `undefined`, unless the
  family opts in.** `packages/react/src/lib/useControllableState.ts:47`: without the `latch`
  option, `controlled` is `value !== undefined`, so a parent that passes `undefined` for one render
  (an unloaded record, say) switches the control to its own state, which is whatever it last kept
  of its own (its default, or a choice made while it was uncontrolled) and not what the parent
  last passed. `Select`, `MenuRadioGroup` and `MorphSelect` pass `latch: true`: once given a
  defined value they stay the caller's, and a later `undefined` clears the choice (pinned in
  `Select.test.tsx`, `Menu.test.tsx` and `MorphSelect.test.tsx`, where it reads as `null`). The
  popover slice's value fields pass it too: `ColourPicker`, `TimePicker`, `IconPicker`,
  `FilterCheckMenu` and `AddressField`, each pinned in its suite. `CodeEditor` and
  `CommentComposer`'s body pass `keepOnRelease: true` instead: the hook's own copy follows the
  parent's value, so a later `undefined` hands over the text last given (pinned in both suites).
  Every other family that holds a value through the hook passes neither.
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
  (`apps/playground/src/components/FamilyPage.vue:496`, the same loop). **Repair:** a state's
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
  class position, as written, but: per family and not per part (two swapped branches, or a `data-slot` dropped from one of two parts that share its value, passes); a `data-slot` read from a variable is unseen; a constant from another directory is not followed (`menuItemHintClass` from `../menu`, used by dropdown, split-button, row-actions, user-menu and keycap in both packages, and `buttonVariants(...)` from `../button`, used by filter-check-menu and the data table's `ColumnMenu`, in both packages, and by the React split button's arrow; and `menuLabelClass` from `../menu`, used by dropdown and the data table's sort head in both packages); the strings in the arguments of a call other than `cn`/`cx`/`clsx`/`twMerge`/`cva` are unseen (`pick(on, 'ring-2')`); `cva` `defaultVariants` and variant keys are not compared, so changing a default or renaming a variant passes; a `let` is read at its first initialiser only (`let c = 'a'; c = 'b'` reads `a`); a constant that holds words used as a condition (`on && lbl` with `lbl = on ? 'Open' : 'Close'`) adds those words on the side that writes the condition; a same-directory function or block body is read whole, so a string in any of its statements (an assignment such as `label = 'Open'`) is read on the side that writes it, though a literal in a type position (an annotation, `as`, `satisfies`, type arguments, a `type` or `interface`) never is; two constants of one name in a family directory read as the first declaration, so a class dropped from the second passes; the keys of an object a function returns are not read (`return { 'ring-2': on }` from a helper a class position calls adds nothing, while its values are); a second declarator in one `const` is not a symbol (`const A = 'p-1', B = 'ring-2'` reads `A` and never `B`); and, loud, a default in the parameter list of an arrow function that a class position calls is read as a class on the side that writes it (`const f = ({ x = 'ring-2' }) => 'p-1'` reads `ring-2` too, where a `function` declaration's does not); a property, a call result and `classList.add(...)` are unseen, and of a concatenation the literal halves are read but the joined class is not (`'p-' + n` yields `p-`); a `.vue` `<script>` is read for an object property in key position (`class:`, `className:`, `…Class:`) and for no attribute form, though the matcher is textual: a `class:` inside a string literal or a type member in the script is read too, as in a `.ts`; so `rich-editor/RichEditor.vue`'s `CONTENT_CLASS` (43 words, handed on as `{ class: cn(CONTENT_CLASS, …) }`) is counted, while a `class=` or `className=` written in a script, and `attrs.class`, are unseen; and a literal class attribute in a `.tsx` that holds a quote inside an arbitrary value (`className="[&_[data-slot='x']]:m-2 p-1"`, `content-['*']`) reads as nothing, the whole attribute, where the same string inside `cn(…)` is read. An `el.className = '...'` literal in a `.ts` or `.tsx` is seen; a ternary or a template assigned to it is not. They are written in CLAUDE.md's "For React contributors".
  The cross-directory limit is met on the React side now: the React `menuItemHintClass` is
  exported from `packages/react/src/components/menu/menuClasses.ts`, and the React dropdown,
  split button, row actions, user menu and keycap import it from `../menu`, as their Vue twins do,
  so the hint's utilities are compared in none of them. The React split button's arrow draws
  `buttonVariants()` from `../button` where the Vue arrow is a `Button`, and neither side's
  utilities for that part are read.
  The tokenizer (`scripts/class-tokens.mjs`) also follows a Vue `computed` named in a class
  position into the symbols it reads: in `CopyField.vue` it followed one through to a
  `defineModel` call and counted the model's name as a class token, so that file writes the
  wrapping flag with `toRef` and a getter instead. The script is unchanged.
  **Repair:** key the signature by part, follow imports across family directories, compare `cva`
  defaults and variant keys, and let a literal class attribute hold a quote inside an arbitrary
  value.
- **`Label` has no `asChild`.** `packages/react/src/components/label/Label.tsx:10` takes `as`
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
  `packages/vue/src/components/search-select/SearchSelect.vue:427` watches `modelValue` and clears
  `term` when the list is closed. The React component has no such effect. Both controls already
  clear the term when the list opens (`SearchSelect.vue:222`, `SearchSelect.tsx:293`) and when it
  closes (`SearchSelect.vue:240`, `SearchSelect.tsx:304`), and the search field is drawn only
  while open, so no path was found that shows a stale term. **Repair:** confirm that by a case
  that changes `value` on a closed list, then either drop the Vue watch or port it.
- **`Slot` throws on a child that is not an element.**
  `packages/react/src/lib/Slot.tsx:68` reads `children.props` without looking at what it holds,
  so a string or a number fails with a property error. **Repair:** guard `children` with
  `isValidElement`.
- **`useControllableState` writes its latest-value ref in an effect, and fires on a same-value
  request.** `packages/react/src/lib/useControllableState.ts:50-59`. A child effect in the same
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
  `apps/playground/src/components/FamilyPage.vue:1068` shows the "Measured" line only when
  `readCount > 0`, so a walk that read nothing leaves an empty panel, which reads as a pass. The
  React page says "No readings" (`data-slot="contrast-empty"`) and resets its canvas count when
  it gives up; the Vue page's `giveUp` (`FamilyPage.vue:753`) still leaves `canvasCount` standing.
  **Repair:** the same line and the same reset in the Vue page.
- **The Vue headline counts a refused state among the states it read, and re-reads a leftover
  surface.** `apps/playground/src/components/FamilyPage.vue:295` takes the scope from the number
  of driven states, so a state whose `open()` threw or opened nothing is still counted in "over the
  resting page and N declared states". `FamilyPage.vue:494` takes the elements already on the page and uses them only to refuse a state that
  added nothing; the reading itself (`readEach(opened, …)`) covers every element beside the page
  under the current state, including a surface a previous state's throwing `close()` left up, which
  is then printed under the wrong state's name. The React walk counts only the states it read
  ("K not read") and skips body-level elements that were present before the state opened.
  **Repair:** the same two rules in the Vue page.
- **The Vue page waits on a frame in a hidden pane.** `apps/playground/src/components/FamilyPage.vue:667`
  (`remeasure`) and `:566` (`nextFrame`) use `requestAnimationFrame`, which does not fire in a
  hidden pane, so arming the switch or changing the appearance there stays at "Measuring…". The
  React walk waits on timers. **Repair:** timers in the Vue page.
- **The React playground types every `.vue` import as opaque.**
  `apps/playground-react/src/vue-modules.d.ts:3`, because the shared fixtures import a type from
  the Vue barrel. **Repair:** move those types to a module that names no `.vue` file.
- **`BadgeProps` omits the span's `color` attribute without saying why.**
  `packages/react/src/components/badge/Badge.tsx:5`. **Repair:** one comment naming the reason.
- **`Button` with `asChild` ignores `as`, and `disabled` on a non-button element blocks
  nothing.** `packages/react/src/components/button/Button.tsx:38-52`. The Vue component blocks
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
  `:16` never reaches the seed path (`packages/vue/src/toasts.ts:20`), because the case before
  it has already subscribed the module. **Repair:** assert the write is refused, and reset the
  module (`vi.resetModules`) so the seed is read.
- **Core's framework-free test misses three import shapes.**
  `packages/core/src/exports.test.ts:66` matches only `from 'vue'` or `from 'react'`, so a bare
  side-effect import, a dynamic `import()` and `react-dom` pass. The proof's framework-free
  application would catch them, at release time only. **Repair:** match all three shapes in
  the suite.
- **`components:check` reads a `.tsx` file as one component.**
  `scripts/component-test-check.mjs:114`: several components in one file need one suite
  between them. **Repair:** `react/no-multi-comp` for `packages/react`.
- **The React proof application is plain `.jsx`.**
  `scripts/tarball-proof.sh:1031` (the comment above the `main.jsx` it writes), on purpose, so the shipped `.tsx` is the only TypeScript in
  it; but nothing type-checks that `.tsx` under a consumer's tsconfig. **Repair:** a `.tsx` entry
  and a `tsc --noEmit` step in the proof application.
- **The framework-free proof application carries no `pnpm.overrides`.**
  The `package.json` it writes (`scripts/tarball-proof.sh:1506-1520`) has no `pnpm` block, where
  the Vue and the React application pin core and tokens to the tarballs (`:314` and `:984`), and
  their bare copies keep those pins. Those four also assert, after the install, that the pinned
  pnpm ran and that core and tokens came from the tarballs (`assert_tarball_pins`, `:198`); this
  one is not asserted, having no pins to check. Fine while core has no dependencies.
  **Repair:** add the pins and the assertion the day it gains one.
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
  `packages/react/src/components/file-preview/FilePreview.tsx:56` and
  `packages/vue/src/components/file-preview/FilePreview.vue:54` are the root, with none, so no
  density rule or consumer selector can address the frame. The two match, which is why the parity
  check says nothing. **Repair:** add one value to both at once; parity then pins it.
- **`FileUpload`'s dragleave is stricter than Vue's, and one Vue quirk is kept.**
  `packages/react/src/components/file-upload/FileUpload.tsx:182-192` ignores a dragleave whose
  `relatedTarget` is a node inside the zone and ends the drag state otherwise (also when the
  target is null, which is Vue's behaviour); `packages/vue/src/components/file-upload/FileUpload.vue:144`
  ends it on every dragleave, so the highlight can drop while the pointer is still over a child.
  Both packages draw `pointer-events-none` while inactive (`FileUpload.tsx:236`, `FileUpload.vue:195`),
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
  renders nothing falls back to its default; `0` is content. Its sites are `Combobox.tsx:335`,
  `SearchSelect.tsx:502`, `:512` and `:525`, `UpdateNotice.tsx:113` and `FileUpload.tsx:257` and
  `:271`. The limit is `hasContent`'s, in the next entry: a component element that renders `null`
  counts as given, so the glyph's place is left empty. **Repair:** none without rendering.
- **`hasContent` counts an element whose render returns `null` as content.**
  `packages/react/src/lib/slotContent.ts:30-31` judges the elements a node holds before any
  component in them has rendered, so a frame given `<Bar />` that renders nothing still draws its
  region and its grid column. The Vue helper has the same limit. **Repair:** none without
  rendering; a caller decides before the element exists (`bar={hasBar ? <Bar /> : null}`).
- **The frame pages carry no instrument, in either playground.** `/frame-sidebar` and
  `/frame-centred` are family-less bleed pages (`apps/playground-react/src/routes.ts:111-112`,
  `apps/playground/src/routes.ts:376` and `:382`), so no `FamilyPage` mounts and no contrast walk
  reads them; `/frames` (`routes.ts:113`) is the page that does. The two playgrounds agree.
  **Repair:** a reading wrapper that walks a page without a family, or a family entry per frame
  page.
- **Two rows of the React frame sidebar lead to the start page.** The stand-in is gone: the page
  draws the ported `NavSidebar` and routes through `onNavigate`. Its `Jobs table` and `Job record`
  rows go to `/jobs` and `/jobs/w-1042` (`apps/playground-react/src/views/FrameSidebarView.tsx:51`
  and `:52`), which the React router does not have, so they land on the start page
  (`apps/playground-react/src/routes.ts:76`); the Vue playground has both pages
  (`apps/playground/src/routes.ts:394` and `:400`). The rows of the navigation page go to
  addresses neither playground has (`/overview` and the rest, `views/NavView.tsx:82`), and both
  send those to the start page (`apps/playground/src/routes.ts:418-420`). **Repair:** port the two
  job pages, or drop the two rows from the React page.
- **`data-testid` is written on both sides of the consumer's spread.** `RecordAvatar` writes it
  before `{...rest}` (`packages/react/src/components/record-avatar/RecordAvatar.tsx:57-58`), so a
  consumer's own `data-testid` wins, as the Vue fallthrough lets it win there
  (`packages/vue/src/components/record-avatar/RecordAvatar.vue:53`); `UpdateNotice` writes it after
  (`packages/react/src/components/update-notice/UpdateNotice.tsx:79` and `:81`), so it is pinned,
  as its Vue file's `inheritAttrs: false` binding pins it
  (`packages/vue/src/components/update-notice/UpdateNotice.vue:71` and `:73`). The composites
  slice added one of each: `IdleTimer` lets a consumer's `data-testid` win
  (`packages/react/src/components/session/IdleTimer.tsx:61`), as the Vue chip's fallthrough does,
  and `ToastHost` writes its own after the spread
  (`packages/react/src/components/toast/ToastHost.tsx:467-469`), as its Vue file's
  `inheritAttrs: false` binding does (`ToastHost.vue:432-433`). Each port follows its own Vue
  original, and the two originals disagree. The data table slice added the one port that does
  not: `DataTable` writes its own after the spread
  (`packages/react/src/components/data-table/DataTable.tsx:605-607`, pinned at
  `DataTable.test.tsx:1647`), where the Vue root binds a consumer's attributes after its own
  (`packages/vue/src/components/data-table/DataTable.vue:605-607`, under `inheritAttrs: false`),
  so a consumer's `data-testid` wins there (read from the template, not probed). **Repair:** one rule for both packages,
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
  `packages/vue/src/components/dialog/Dialog.test.ts:934` (a surface that forgets `described`
  warns) and `:562` (a consumer's own `aria-describedby` costs reka's warning) assert a warning
  Radix never logs: it generates no description id and warns about nothing. The React suite
  restates both as "no link, nothing logged" (`packages/react/src/components/dialog/Dialog.test.tsx:1175`
  and `:601`). `Dialog.test.ts:1353` reads `Dialog.props` at run time, which a React component
  does not have; `Dialog.test.tsx:1530` holds the prop by its type, which `pnpm typecheck` reads
  and `pnpm test` does not. **Repair:** none for the third. For the first two, a description
  check of the family's own, as `Dialog` already has its own name check, if a missing
  description should be as loud in React as in Vue.
- **A `''`-valued select item carries the tick while nothing is chosen.**
  `packages/react/src/components/select/Select.tsx:85` hands the library `''` for an unset value,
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
- **A group's id reaches a label in a sub-panel, and id-less labels in one group share it.**
  `menu/MenuGroup.tsx:37` provides the id to everything below it, a sub-panel included; pinned in
  `menu/Menu.test.tsx:1048`, as reka does it. **Repair:** both panels reset the group context, and
  each label registers as above.
- **A sub-menu that never opened reports `onOpenChange(false)`.** `menu/MenuSub.tsx:31` and `:40`:
  Radix's sub-root calls its handler with `false` when the menu around it closes and when it
  unmounts, and `useControllableState` passes it on without comparing (the entry above on a
  same-value request). Read in source, not pinned, and whether reka does the same is unverified.
  **Repair:** a case in each suite, then either a comparison in `useControllableState` or a
  documented rule that `false` may come twice.
- **An uncontrolled `Tabs` whose items arrive after its first render selects nothing.**
  `packages/react/src/components/tabs/Tabs.tsx:117` seeds the value once, from `defaultValue` or
  the first item, and `useControllableState` keeps its first default; a bar first rendered with no
  items (a fetch) stays on `''`, so no tab is selected and no panel is drawn until one is pressed.
  Pinned in `Tabs.test.tsx`. The Vue `Tabs` is controlled only and has no such case.
  **Repair:** re-seed while the value is still `''` and an item has arrived, or document that the
  uncontrolled form needs its items on the first render.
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
  through `useSessionMonitor` (`:477`), a name the Vue package does not have. Nothing compares the
  two, so a fix to one (the end heard from another tab, the clock that jumps on wake) is not a fix
  to the other, and they already differ in one place: a subscriber that throws is handed to
  `reportError` and the others still run (`sessionMonitor.ts:153-161`), where a Vue watcher's
  error goes to Vue's own handler. **Repair:** a framework-free monitor in `@noix-dev/brix-core`
  that both packages wrap, which is the owner's decision.
- **An input event on wake can revive a session whose deadline has passed, in both packages.**
  `onActivity` (`packages/react/src/sessionMonitor.ts:287`, Vue `lib/sessionMonitor.ts:226`) asks
  only whether the phase is still `active`. After a sleep, an input event that arrives before the
  first tick finds it so, touches the clock and pings, so the session is kept alive past its
  deadline and its end, if any, comes from the keep-alive's answer rather than from the idle rule
  (read in both sources; no case drives it). Only the tick path is pinned
  (`sessionMonitor.test.ts`, as in the Vue suite). **Repair:** compare the deadline in
  `onActivity` before touching the clock, in both packages.
- **A held Enter is driven in neither package.** jsdom turns no keydown on a button into a click,
  so a key held on the confirming button is only repeated keydowns there; the suites pin that the
  dialog and the pager add no key handler of their own (`ConfirmDialog.test.tsx:537`,
  `Pagination.test.tsx:685`), not what a browser's activation of the button does with the
  repeats. **Repair:** a browser-driven case, for which the repository has no runner.
- **`RowActions`' cursor path still differs from the Vue kebab in two attributes.** The menu
  engine anchors a panel to its trigger and offers no virtual reference, so the right-click path
  is a second `MenuRoot` on a zero-size, `aria-hidden` anchor portalled to `body`
  (`packages/react/src/components/row-actions/RowActions.tsx:421-444`). It is mounted only while a
  cursor point is held, and the kebab reports `aria-expanded="true"`, with `aria-controls` naming
  the cursor panel, on both paths, as the Vue kebab does (pinned in `RowActions.test.tsx`). What is
  left:
  - the kebab's `data-state` is its own root's, `closed` on the cursor path, where the Vue kebab's
    says `open` (pinned, `RowActions.test.tsx:1027`). The kebab's class string has no
    `data-[state=…]` variant, so nothing is drawn differently; only a consumer selector sees it;
  - the cursor panel's `aria-labelledby` names the anchor, which carries the kebab's label, where
    the Vue panel is labelled by the kebab. The name is the same ("names a right-click panel by the
    kebab label" passes on the anchor's `aria-label`);
  - the two attributes the kebab does report are written onto its DOM node after each commit, by
    a layout effect (`RowActions.tsx:264-288`), because `menu/MenuTrigger.tsx` takes them off a
    consumer's props. They are written only when they differ, so a render that changes nothing
    leaves the kebab alone (pinned with a `MutationObserver`). The DOM therefore disagrees with
    the props React holds for the kebab, whose own value stays `false`: it holds only because React
    writes an attribute when its prop changes and the kebab root's props are constant on the
    cursor path (probed: no other value is observable before paint);
  - the guard in `openAtPointer` (`RowActions.tsx:200`) that acts only on a target inside the
    row's own DOM is unreachable from the panel now that the panel ends React's dispatch at
    itself (ADR 0024). It is kept as a second line.

  **Repair:** an unexported context in `menu/`, set by a family and never by a consumer prop,
  that `MenuTrigger` reads to pass `aria-expanded`, `aria-controls` and `data-state` through (the
  engine spreads its props after its own, `@radix-ui/react-dropdown-menu`, read in source) and
  that `MenuContent` reads to name the kebab as the cursor panel's label. That closes the first
  three together and leaves `MenuTrigger`'s rule for consumers as it is. `radix-ui` also exports a
  `ContextMenu` whose root anchors to a point through a virtual reference
  (`@radix-ui/react-context-menu`, read in source); it would remove the hidden anchor but is a
  second root all the same, so it does not close the kebab's state by itself.

- **A React menu row roves its `tabindex`.** The focused row is `0` and the others `-1`
  (`SplitButton.test.tsx:410`, `RowActions.test.tsx:376`), where the Vue engine writes `-1` on
  every row (`SplitButton.test.ts:309`, `RowActions.test.ts:340`). Tab is held inside the panel in
  both, so no row becomes a way in, and only a selector on `tabindex` can see the difference.
  **Repair:** none in a family: it is the menu engine's roving focus.
- **`SplitButton`'s arrow is a plain `<button>`, not a `Button`.**
  `packages/react/src/components/split-button/SplitButton.tsx:129`: the React `Button` writes
  `data-slot="button"` after its props, so it cannot carry `split-button-trigger`, which the Vue
  arrow takes through a fallthrough. The arrow draws `buttonVariants()` instead, the same class
  string, so a later change to `Button`'s markup does not reach it. `parity:check` reads the
  arrow's own join classes on both sides, but not the base look it takes from `Button`'s string,
  on either side (the cross-directory limit above). **Repair:** a `Button`
  that lets a composing family name its slot, which goes against the rule that a family's
  `data-slot` is its own; an owner's decision.
- **`ResultWindow` mounted open announces its count as a change.**
  `packages/react/src/components/result-window/ResultWindow.tsx:263` starts the live region empty
  and the effect after it fills the text once the first render is on the page, so a screen reader
  hears the count arrive. The Vue window's `immediate` watcher (`ResultWindow.vue:241-259`) has the
  text in place when it is inserted, which its own docblock says is announced unreliably.
  **Repair:** seed the text in the initial state if the Vue behaviour is
  the one wanted; the owner decides which.
- **Two `Dropdown` rows given one `testid` log an error in React and a warning in Vue.** Both key
  a row on its `testid` (`dropdown/DropdownItems.tsx:25`, Vue `DropdownItems.vue:89`), and
  `dropdown/dropdownItem.ts` says so, so a duplicate is a duplicate key on both sides: React
  reports it through `console.error`, Vue through `console.warn`. A consumer suite that fails on
  any console error fails on the React one only. **Repair:** none in the family.
- **The toast suites pin the recipe, not the browser.**
  `packages/react/src/components/toast/ToastHost.test.tsx:1445` ("is reachable under a modal
  dialog") asserts the viewport's `pointer-events-none`, the item's `pointer-events-auto` and a
  `fireEvent.click`, which ignores CSS `pointer-events`, so it does not prove a press lands under
  the dialog's `pointer-events: none` on `body`. And only a press on a toast is driven against an
  open dialog, not focus moving into one, which the dialog's same `closest` check covers. The Vue
  suite stops at the same two places. **Repair:** a browser-driven case for the first, a
  focus-outside case in both suites for the second.
- **Two Vue cases have no React counterpart that fails the same way.** `UserMenu`'s "warns about
  nothing" (`packages/vue/src/components/user-menu/UserMenu.test.ts:82`) asserts the absence of
  Vue's warning about attributes on a component with more than one root, which React has no
  counterpart of; the React suite pins where the attributes land. `Dropdown`'s count of rendered
  `DropdownItems` instances (`packages/vue/src/components/dropdown/Dropdown.test.ts:606`) is
  restated as the rendered heading over its sub-trigger. With the held Enter above, those are the
  slice's Vue cases a task could not express as written. **Repair:** none.

### What the popover slice left open

The families of this slice hang a panel on `PopoverPanel` (`ColourPicker`, `TimePicker`,
`IconPicker`, `FilterCheckMenu`, `NotificationList`) or a form on `Dialog` (`AutoFillDialog`,
`AddressField`), and import no `radix-ui` (`packages/react/src/primitives.test.ts`). What a
consumer of one of them sees differently from its Vue twin through those parts is in ADR 0023,
"Inherited by the families that compose them". These are the entries with something still to
decide or to do. **Probed** means what it means in the subsection above.

- **A consumer's `type` and `data-slot` win on the Vue bell and not on the React one.**
  `NotificationList`'s bell writes `type="button"` and `data-slot="notification-list-trigger"`
  before `v-bind="triggerAttrs()"`
  (`packages/vue/src/components/notification-list/NotificationList.vue:224-226`), so a consumer's
  own wins there; the React bell spreads the consumer's props first
  (`NotificationList.tsx:238-240`) and pins that neither changes
  (`NotificationList.test.tsx:134`). The three state attributes no longer differ: both
  `PopoverPanel`s take them off the trigger. **Repair:** the owner decides whether a consumer's
  `type` and `data-slot` on the bell should win, in both packages together.
- **The keyboard inside a panel follows each Vue family, and only one closes on Tab.** The plan
  assumed Tab and Shift+Tab close every panel and return focus to the trigger. Probed on the Vue
  families: `FilterCheckMenu` does (`FilterCheckMenu.test.tsx:1095`, `:1104`, and inside a dialog
  `:1706`); `ColourPicker` loops Tab and Shift+Tab inside the open panel
  (`ColourPicker.test.tsx:882`); `IconPicker` loops between its two stops (`IconPicker.test.tsx:1082`);
  `NotificationList` wraps at both ends and stays open (`NotificationList.test.tsx:914`, `:928`);
  and `TimePicker`'s one stop keeps Tab and Shift+Tab, cancelled, with the panel open
  (`TimePicker.test.tsx:811`). The React families pin each. The loops come from both engines'
  focus scope (`loop` in reka's and Radix's popover content), and jsdom moves no focus on Tab, so
  a loop between two inner stops is not seen moving in any suite or browser here; the close on
  Tab was checked by hand once on `/filter-menu` in a browser. The Vue docblocks of `TimePicker`,
  `FilterCheckMenu`, `IconPicker` and `PopoverPanel` now say what their panels do. **Repair:** none
  in a port; one rule for both packages is the owner's call.
- **The Vue cases the slice could not express as written.** `ColourPicker.test.ts:420` asserts
  that the hex field blurs as Escape dismisses the panel; under React the field leaves with the
  panel before focus moves, so no blur arrives in jsdom, and `ColourPicker.test.tsx:602` keeps the
  rest of the case (nothing reported, panel gone, focus on the trigger) without it. The family has
  no blur handler. `IconPicker.test.ts:12` and `NotificationList.test.ts:10` mock `vue` so a
  stale `useAttrs()` read shows; React caches no attributes, so the rebind cases
  (`IconPicker.test.tsx:122`, `NotificationList.test.tsx:123`) are plain rerenders that cannot
  fail the same way. `FilterCheckMenu.test.ts:694` presses outside with a pointer down only; its
  React twin (`FilterCheckMenu.test.tsx:951`) needs the click as well, the outside dismissal in
  ADR 0023. **Repair:** none.
- **`TimePicker` reports the short form again on blur, in both packages, and once on mount.** A
  value carrying seconds is reported shortened on mount and whenever the model turns long again
  (`TimePicker.tsx:275-285`, Vue's immediate watch at `TimePicker.vue:194-202`): long, settled
  short, then long again is two reports in both (pinned at `TimePicker.test.tsx:234`). With a
  parent that keeps the long prop, each blur reports it again, because the blur compares the time
  with the prop (`TimePicker.test.tsx:245`, probed in Vue). The mount report is once under
  React's `StrictMode` too, as in Vue: a ref holds the pair just reported and a run that reports
  nothing clears it, so only the second effect run of one mount is skipped (pinned at
  `TimePicker.test.tsx:223`). **Repair:** a decision whether a correction is reported once per
  value.
- **`FilterCheckMenu`: an entry with empty `values` in both packages, and two keys that can
  collide in Vue.** An entry that stands for no value reads unchecked, and a press reports the
  selection unchanged (`FilterCheckMenu.test.tsx:1443`; the Vue `toggle`, `FilterCheckMenu.vue:326`,
  emits the same). A child whose `key` equals a top-level key, or another group's child's, gives
  a duplicate key in Vue (`:key="row.key"`, `FilterCheckMenu.vue:468`). React keys a top-level
  row by `t` and its key, and a child row by `i`, its group's key and its own
  (`FilterCheckMenu.tsx:538`), so it cannot, and pins that no duplicate-key error is logged
  (`FilterCheckMenu.test.tsx:741`). And with no `value`, two
  presses in one task build on the same render, so the second replaces the first (probed;
  React-only, as the Vue family has no uncontrolled form, and out of reach of human input, where
  each press is its own task). **Repair:** a decision whether an entry with no values should
  report at all; the same keys in the Vue family; a functional update for the uncontrolled
  case.
- **`AutoFillDialog`'s `children`, `headerAction` and `hint` given empty.** `children` and
  `headerAction` of `null`, `''` or whitespace count as not given (`hasContent`,
  `AutoFillDialog.tsx:277`, `:314`, `:326`), where Vue counts any passed slot
  (`AutoFillDialog.vue:210`, `:220`, `:225`), so `headerAction=""` draws no header row in React
  and an empty one in Vue. `hint=""` hands the dialog no description (`AutoFillDialog.tsx:285`);
  Vue passes the empty string (`:202`). **Repair:** none needed; the owner decides if one should
  move.
- **`AddressField` keeps its own address without `value`, and returns focus itself.** With no
  `value` the React field holds its own state from `defaultValue` (`AddressField.tsx:171-177`,
  pinned at `AddressField.test.tsx:325`), the fixed translation; the Vue field defaults
  `modelValue` to `null` and keeps nothing (`AddressField.vue:119`). On close, `returnFocus`
  (`AddressField.tsx:288-291`) focuses the edit button and prevents the surface's own return,
  where the Vue family relies on reka cancelling its own (`AddressField.vue:279`). When `disabled`
  arrives while the dialog is open (`AddressField.tsx:235`), that button is disabled, so focus
  falls to `body`, in both packages (probed in Vue; pinned at `AddressField.test.tsx:776`).
  **Repair:** for the last, focus the field's label or the next focusable element when the button
  is disabled, in both packages.
- **Not checked in a browser.** No playground page puts a popover family inside a `Dialog`, so
  the panel above the dialog, a press inside it and Escape's order are pinned in the suites
  (each family's dialog block) and seen on no real page. Nor is wheel-scrolling a long panel
  inside an open `Dialog`, where the dialog's scroll lock may take the wheel from a portalled
  panel outside its content. **Repair:** a page with each popover family in a dialog, checked by
  hand.
- **The filter menu's first open state timed out once.** In the browser sweep,
  `views/FilterMenuView.tsx:101` ("the filter menu open, tail revealed, a group expanded") was
  reported not opened once, in noix light, `open()` not finishing within `STATE_DEADLINE_MS`
  (`apps/playground/src/lib/measureContrast.ts:258`, 2000ms), and three reruns were clean. The
  state opens the panel, then waits on two expansions in turn. Its waits are the Vue page's
  (`apps/playground/src/lib/dataDrive.ts`, `filterMenuState`): the same steps, the same `until`
  and its 1000ms per step (`apps/playground/src/lib/mediaDrive.ts`), the same deadline, so the
  React drive is no less patient. **Repair:** give a state that steps several times more time,
  in both playgrounds, if it recurs.

### What the owner-decisions plan left open

The plan carried out the owner's answers on the entries above: the shells stop events at their
portal (ADR 0024), a dialog opened from a menu row returns the focus to the menu's trigger, a
confirming press reports once, `ResultWindow` clamps, a `SplitButton` that turns disabled closes
its menu, a `UserMenu` row names its hint, `MorphSelect` drops a stale answer and ignores a
repeated type, `NotificationList` and the Vue `IconPicker` keep their ids apart, the Vue
`PopoverPanel` reserves its trigger's state, `panelFocus` lives in core, `RowActions` renders its
cursor menu on demand, `AutoFillDialogHandle` is exported from both packages, and the docblocks
and the pagination pages say what the code does. These are what it left. **Probed** means what it
means in the subsections above.

- **The portal boundary has three limits.** `packages/react/src/lib/portalBoundary.ts` ends
  React's dispatch at the outermost element each shell portals (ADR 0024 has where it sits).
  - **Enter and leave still cross.** `onMouseEnter`, `onMouseLeave`, `onPointerEnter` and
    `onPointerLeave` are computed from the component tree and cannot be stopped by a handler: a
    pointer moving from the page into a panel enters every component above the family, and one
    moving from the trigger into the panel does not leave them, where a Vue ancestor sees the DOM
    (pinned, `portalBoundary.test.tsx`, "cannot stop enter and leave"). A hover-revealed toolbar
    that hides on `onMouseLeave` stays shown, in React only, while the pointer is in a menu it
    opened. **Repair:** none at the boundary. A family that needs a hover-out across its own
    portal listens natively on its element; none does today.
  - **Focus and blur from a menu's sub-panel reach the menu panel.** `MenuSubContent` lets
    `onFocus` and `onBlur` cross (`packages/react/src/components/menu/MenuSubContent.tsx:15`,
    `:57`), because the engine clears the menu's typeahead on a sub-row's blur that reaches the
    menu content along the component tree (`@radix-ui/react-menu` 2.2.2, read in source). So a
    handler given to the menu panel, and an element inside it that wraps the `MenuSub`, hear them,
    where the Vue sub-panel is teleported away from both (pinned, `Menu.test.tsx`, "from a
    sub-panel stop at it, but for focus and blur, which stop at the menu panel"). **Repair:** the
    full boundary on the sub-panel once the engine reads that blur some other way; the typeahead
    round trip in `Menu.test.tsx` and `Dialog.test.tsx` is what fails if it is given too early.
  - **It rests on a React internal.** The boundary sets `isPropagationStopped` on the synthetic
    event (`portalBoundary.ts:132-134`), the method React's own `stopPropagation()` sets and
    react-dom 19.3.1 reads before each handler along the tree. A native stop is not an option: it
    left every dismissable layer reading the next outside press as inside (probed, ADR 0024). If a
    later React stops consulting the method per listener, every shell goes back to the bubble
    silently, and only the shell suites and `portalBoundary.test.tsx` would say so. **Repair:**
    none while React keeps it; re-run those suites on every React upgrade, which CI does.
- **A consumer `preventDefault()` on `DialogSurface`'s `onKeyDown` does not stop the Tab loop.**
  Probed on 2026-12-07, in a render outside the repository: a `DialogSurface` given
  `onKeyDown={(e) => e.preventDefault()}` around two buttons, the focus on the second and a Tab
  keydown dispatched there, ends with the focus on the first. The loop is the engine's focus
  scope, whose key handler is merged onto the panel without a look at `defaultPrevented` (read in
  source); no suite drives it. ADR 0023 and CLAUDE.md say a consumer's
  `preventDefault()` vetoes the part's own handler in six of the seven families; both now name
  this as the exception.
  **Repair:** wrap the focus scope's key handling in `DialogSurface` so it stands down on a
  prevented event, and pin it; or keep the exception, which the owner decides.
- **A `Select` inside a `PopoverPanel` inside a `Dialog` takes two presses to let the popover
  close.** Probed on 2026-12-07: open the popover, open the `Select` from its trigger, press on the
  popover's panel: the `Select` closes, the popover stays and `body` keeps
  `pointer-events: none`; the first press on a button in the dialog leaves the popover open, the
  second closes it, and the dialog is never asked to close. The same with and without the portal
  boundary (probed). A related observation from the same probe, not reproduced in a suite: after a `Select`
  inside a `Dialog` is closed by a press elsewhere in the dialog, a press on the dialog's scrim
  did not close the dialog. **Repair:** trace which layer keeps `body`'s `pointer-events` after the
  `Select` closes (the layer stack of `@radix-ui/react-dismissable-layer` is the first place to
  look), then a case in `Dialog.test.tsx`'s nested block.
- **The focus return a menu hands a dialog is held for one task.**
  `holdFocusReturn` (`packages/core/src/dom/focusReturn.ts:44-54`) drops a hold nobody took on a
  `setTimeout(0)`. What happens to a row whose handler opens its dialog later:
  - after an `await` that settles in a microtask, the dialog opens in the same task and takes the
    hold, so the fallback works;
  - after an `await` that spans a task (a request), the hold has gone. By then the menu has closed
    and returned the focus to its trigger, so the dialog records the trigger as its opener and
    returns there (probed in both packages with a 50 ms delay). If the action has also removed the
    trigger (its own row) before the dialog opens, the dialog records nothing: the React surface
    then focuses `body` on close, and the Vue surface has nothing to fall back to and the focus
    falls to `body` (read in `DialogSurface.tsx:221-232` and `DialogSurface.vue:175-202`, not
    probed).

  Three more things rest on the same module. The hold is module state, one per copy of
  `@noix-dev/brix-core`, so a hold made from a second copy is ignored and the dialog ends on `body`
  (the same shape as invariant 7). Under fake timers a hold nobody took lives until the timers
  advance and shuts out the next menu's hold (the module's docblock says both). And the two
  surfaces differ in two corners, written in both docblocks and in ADR 0023: the Vue surface keeps
  reka's rule that a focus the user has already moved out of the closing dialog stays put, which
  the React surface does not have; and the React surface also falls back when the opener is still
  in the document but cannot take the focus. **Repair:** for the async case, a caller that awaits
  before opening calls `holdFocusReturn` (public in core) with the element it wants just before it
  opens the dialog, which a docblock could say; for the differences, one rule for both surfaces,
  which the owner decides.

- **The confirm guard is a fixed 500 ms window.** The owner decided that after a
  confirming press reports, further presses are ignored until the dialog closes or is opened
  again. A guard cleared by the next redraw behaved differently in the two packages and could leave
  a dead button, so the plan ruled a fixed window, which the owner then confirmed:
  `CONFIRM_GUARD_MS = 500` in `packages/vue/src/lib/confirmGuard.ts:5` and
  `packages/react/src/lib/confirmGuard.ts:5`, ended early by a close or a reopen, read on a
  monotonic clock. It covers a double click in `ConfirmDialog`, `AutoFillDialog` and
  `AddressField`, and Cancel in the first two. A refusal shown within half a second cannot be
  retried faster, and a press after the window reports again: a lock longer than a double click
  is the caller's `busy`. This **replaces** what the plan asked of a parent that refuses to close,
  that it can press again once it re-renders `open`: the retry comes after the window, not after
  a redraw, which the owner confirmed with the window. One window covers both buttons in
  `ConfirmDialog` and in `AutoFillDialog`, so a Cancel pressed within 500 ms after a Confirm that
  reported does nothing, while Escape and a press outside still close (probed in both packages:
  Cancel 20 ms after a reporting Confirm left the dialog open, Cancel after 600 ms closed it).
  The module exists once per package, the two copies identical, and nothing compares them, as
  with the session monitor. **Repair:** a window per control, or a Cancel let through after a Confirm, closes the
  shared-window case; the module moves to `@noix-dev/brix-core` beside `panelFocus` and
  `focusReturn`, which adds one export to core's barrel.
- **A `SplitButton` that turns disabled leaves the focus on `body`.** The menu closes at once,
  and the engine hands the focus back to the arrow, which is disabled by then and cannot take
  it, so the focus falls to `body` in both packages (pinned: `SplitButton.test.ts:176`, and the
  React case "closes an open menu at once when it turns disabled, and emits nothing on the
  change"; both docblocks say so). A keyboard user on a row of the menu lands at the top of the
  document. **Repair:** focus the main part, which is disabled as well, or the next focusable
  element after the button, in both packages; a decision first.
- **The Vue `MorphSelect`'s unmount guard has no test.** `onBeforeUnmount` advances the request
  counter (`packages/vue/src/components/morph-select/MorphSelect.vue:87-89`), so an answer that
  arrives after unmount is dropped. After unmount a write to the component's refs is observable
  in no way a suite can read (no warning, no emit), so no case can fail without the guard; the
  React twin pins its own ("writes no state and opens no list when an answer arrives after
  unmount", `MorphSelect.test.tsx:533`). **Repair:** none in a suite; keep the guard.
- **A `PopoverPanel` disabled while open reopens on its own when it is enabled again, in both
  packages.** The shell binds the engine's open state as `open && !disabled`
  (`packages/vue/src/components/popover-panel/PopoverPanel.vue:176`,
  `packages/react/src/components/popover-panel/PopoverPanel.tsx:183`), so `disabled` hides an
  open panel but keeps its own open state, and turning `disabled` off draws the panel again with
  no press (probed in both packages; it predates the plan). That is the opposite of what the
  owner decided for `SplitButton`, whose menu closes when `disabled` arrives. **Repair:** close
  the panel when `disabled` turns on, in both packages together, which every popover family
  inherits.
- **The mark-one-read button's published test id changed.** In both packages it was
  `notification-read-<id>` and is now `notification-read-item-<id>`
  (`NotificationList.vue:328`, `NotificationList.tsx:341`), so a row whose id is `all` can no
  longer take the mark-all button's `notification-read-all`. `notification-open-<id>` and
  `notification-read-all` are unchanged. A consumer suite that selected the old id breaks.
  **Repair:** none; say so in the release notes of the version that ships it.
- **`AutoFillDialogHandle` is held by name only.** Both packages export it (Vue
  `packages/vue/src/components/autofill/handle.ts`, typing `defineExpose`; React
  `AutoFillDialog.tsx:16`), and `parity:check` compares the names a family index exports, types
  included, not their members. Today both declare `setTicked(labels: string[])`; a member added on
  one side passes every gate. Exporting the type from both packages was a ruling of the
  plan, made because `parity:check` compares type exports and a React-only export failed it, and
  the owner confirmed it; its cost is one more public Vue type.
  **Repair:** an `entry.test.ts`-style case per package that pins the handle's members, or a
  parity rule that compares exported type shapes.

### What the navigation and data table slice left open

The slice ported `nav` and `data-table`. `nav` imports `radix-ui` in its private flyout panel
only, and the amendment at the end of ADR 0023 records the part, what it undoes and what a
consumer sees differently from the Vue engine's hover card. `data-table` composes `Checkbox`,
`Table`, `Menu` and `PopoverPanel` and imports no library of its own. These are the entries with
something still to decide or to do. **Probed** means what it means in the subsections above.

- **`onNavigate` is a React-only prop, kept beside the link door as an override.** Both packages
  draw a row through the application's link door (ADR 0029); with no door, the Vue `NavItem`
  resolves the application's globally registered router link and falls back to a plain anchor,
  and the React row is a plain anchor. `NavSidebar` and a lone `NavItem` also take
  `onNavigate(to, event)`, which wins over the door for a string `to`, typed
  `(to: string, event: MouseEvent<HTMLAnchorElement>) => void`
  (`packages/react/src/components/nav/navRegistry.ts:40`), delivered by context to every row the
  column draws, in the drawer and in every flyout panel (`navRegistry.ts:43`). It is called for a
  primary press without modifier keys on a row with `to`, after the consumer's own `onClick` and
  not when that prevented the default (`NavItem.tsx:238`, through `lib/linkDoor.ts:63-78`), and
  only when the row's `target` is absent, empty or `_self` in any case (`lib/linkPress.ts:19`), as vue-router's link leaves any
  other target to the browser. Pinned at `NavItem.test.tsx:433` and in `NavFlyout.test.tsx`,
  "following a link". A followed link in a panel closes the whole chain whether or not the event
  was cancelled. A row's `href` is its `to` as written, so a consumer served under a base path
  puts the base in `to` and `current` and takes it off in `onNavigate`; the React playground does
  that with `hrefFor`, `basedNodes` and `followRow` (`apps/playground-react/src/lib/navigation.tsx:98`,
  `:103` and `:118`), and the README says so. **Repair:** the link door is the row that renders a
  consumer's link component; retiring `onNavigate` in favour of it is a decision with the owner.
- **The Vue chain follows a mouse press on a link of an outer panel while an inner one is open,
  as the React chain does (closed).** The cause was that reka's layer reads a press in an earlier
  layer as outside and dismisses on the pointer down, so the link left the document before its
  click. The Vue `ownsTrigger` (`packages/vue/src/components/nav/NavFlyout.vue`) now also counts a
  link inside this link's own panel as the chain's own, and then asks the parent, which is the
  React rule (`packages/react/src/components/nav/NavFlyout.tsx`). The link's click then closes
  the whole chain. Four Vue cases pin it: the press is followed and the chain closes, a modified
  or middle press keeps the chain, a press on the outer panel's title still dismisses it, and a
  press outside every panel dismisses it.
- **The navigation family's public shapes differ from the Vue family's in four places.**
  `NavNode.icon` is a node (`packages/react/src/components/nav/navNode.ts:13`), where the Vue node
  carries a component to render; `NavSection.title` is one node prop (`NavSection.tsx:16`) that
  stands for the Vue `title` prop and `#title` slot together, so "the slot wins over the prop" has
  no React form; `top` is a render function of `{ collapsed, toggle }` and `children` may be one
  of `{ collapsed }` (`NavSidebar.tsx:38` and `:40`), the scoped slots' fixed translation; and
  `onNavigate`, above. Three smaller differences come with them: the rail's missing-name warning
  says "children" and "prop" where the Vue one says "default slot" and "attribute"
  (`NavItem.tsx:173`); a row registers with its group in a layout effect, so the group's
  "holds" label is there before the first paint, where the Vue row's is a tick later
  (`NavItem.tsx:142-145`); and a row whose label or `current` changes withdraws and registers
  again, which moves it to the end of the group's registration order (only the first current row
  is read, as in Vue). **Repair:** none needed; each is the translation's or React's shape.
- **The Vue cases the slice could not express as written.**
  - `packages/vue/src/components/nav/NavItem.test.ts:33` renders the consumer's router link; the
    React package has none, and the `onNavigate` cases cover the press instead.
  - `NavItem.test.ts:378` ("schedules nothing during a server render") and
    `NavSidebar.test.ts:393` (a labelled drawer rendered on the server) need a server render,
    which is not promised (the entry above); `NavItem.test.tsx` pins that the warning timer is
    cleared on unmount.
  - `NavSection.test.ts:132` is half-expressed: `NavSection.test.tsx:138` takes a node as the
    title, and "wins over the prop" has nothing to win over.
  - `NavFlyout.test.ts:282` reads the side, the alignment and the offsets off the engine's props;
    the React cases (`NavFlyout.test.tsx:297`, `:305` and `:311`) read the drawn transform under a
    viewport and a row rect they supply, because jsdom computes no layout.
  - `packages/vue/src/components/data-table/DataTable.test.ts:223` has the head's instance emit
    its choice; `DataTable.test.tsx:283` opens the head's menu and presses the entry.
  - `DataTable.test.ts:1055` listens for the stopped Escape on the table's parent element;
    `DataTable.test.tsx:1255` listens on `document.body`, the first node a stopped key does not
    reach under React's root listener.

  The Vue `KeepAlive` case (`NavItem.test.ts:457`) is expressed, with React's `<Activity>`
  (`NavItem.test.tsx:214`); `Activity` is in the workspace's React 19.3.1, and the family itself
  does not use it. **Repair:** none.

- **The data table's pure modules are held once, in core; `pinned.ts` is the exception.** `types`,
  `columns`, `rowActivation`, `selection` and `sort`, and the four suites of them, were byte
  copies in the Vue and the React package. They now live in `packages/core/src/dataTable/` and
  both packages import them from `@noix-dev/brix-core`, re-exporting the same names from
  `./components/data-table`, so no consumer import changed. `pinned.ts` stays in each package
  because it holds class strings, which do not leave a component package, so it is the one of the data table's six pure modules that still exists twice.
- **The data table's per-row test ids repeat across key types and tables, in both packages.** The
  expanded panels have ids of their own: `rowPanelId`
  (`packages/core/src/dataTable/panelId.ts`) builds each from the table instance's own id, a tag
  for a number key or a string key, and the escaped key, so rows keyed `1` and `'1'`, and two
  tables on one page, no longer share one. The id's old literal form, `data-table-panel-<key>`, is
  gone, so a consumer test that selected a panel by it has to change. The caret's `data-testid` (`data-table-expand-1`) is
  built from the key as a string and still repeats the same way. Vue's `useId` counts per application, so two separately mounted Vue applications on one page
  still share panel ids unless each sets `app.config.idPrefix`. The React
  table draws such rows as two rows on purpose and its suite pins that. **Repair:** a test id
  scoped to the table or tagged with the key's type; it changes what a consumer's test can select,
  so the owner decides.
- **A press that ends a text selection does not activate a row, in both packages.**
  `isRowActivationTarget` (`packages/core/src/dataTable/rowActivation.ts`) is false while the
  document holds a selection that is not collapsed and reaches into the row, so selecting text in
  a plain cell and letting go reports no `onRowActivate`. The row is the event's `currentTarget`;
  the React table reads the native event, whose `currentTarget` is React's root container, so it
  passes the row as the second argument. A selection that starts inside a row and ends outside it
  counts as inside, and a selection held by a control the page draws elsewhere does not matter. A
  selection inside a shadow root or an iframe is not considered.
- **A `rowActivatable` row's keys are proven in jsdom, its ring was seen in one browser, and a few
  edges are not probed.** The row is focusable (one tab stop, the arrows, Home, End, Enter;
  `rowKeyAction` in `packages/core/src/dataTable/rowKeys.ts`) and draws the recipe's inset ring on
  the `tr` itself. The ring was seen to paint on the React playground's `tr` in Chromium (an inset
  2px box-shadow in the ring colour, `:focus-visible` true, with Tab, the arrows, End and Enter).
  **Not verified:** the ring in Safari and Firefox; the `--ring` ink over the washes a hovered or
  chosen row has (`bg-muted/50`, the row's hover wash), which has not been measured; and whether
  the opaque pinned actions cell of a `flush` table (`sticky right-0` with a card fill) hides the
  ring's end, since a row's inset shadow is painted under its cells (reasoned from the CSS, not
  seen). **Repair:** look at the ring in Safari and Firefox in the three themes and both modes,
  with and without `flush`; if it does not paint on a row there, draw the same ink another way and
  record how.
  The stop is kept by the key of the row that last took focus, so a row that leaves the data and
  later returns does not take it back, and a focus that goes to a control inside a row makes that
  row the stop (pinned in both packages). A table with no drawn body row, empty or with every
  group folded, has no row stop: headings are not focusable, and nothing throws. A key inside a
  control belongs to the control and never reaches the row's rule (a plain button in the actions
  cell is pinned). A key held with Alt, Control, Meta or Shift is ignored by the row, and so is an
  Enter that is an auto-repeat (`event.repeat`): holding Enter opens the row once, where holding an
  arrow keeps moving.
  **Screen readers.** No screen reader was listened to. The row is a `tr` with a `tabindex` and
  nothing else: no role, no `aria-*`, no description, so nothing tells a non-sighted user that Enter
  opens it (the only cues are the pointer cursor and the ring). In the browse mode of a Windows
  screen reader the arrow keys usually go to the virtual cursor and not to a focused element with
  no widget role, so the row's arrows, Home and End may never fire there (general knowledge of
  those readers, not measured here). No role or `aria-*` was added because the spec rules out a
  grid role; whether the row gets a hint is with the owner. **Repair:** listen with a screen
  reader; then decide on a description, or document "put a link in the primary cell as well".
  **Focus when the focused row leaves.** If a body row held focus, the row itself, an element in
  it, or a menu opened from it (a trigger with `aria-haspopup` and `aria-expanded="true"` in the
  row) when it leaves the drawn rows (removed from the data, filtered, paged away, or folded with
  its group), focus moves to the row now at the same position, else the last drawn row, and that
  row holds the stop. A table that did not hold focus never takes it. When no body row is left,
  focus is left alone and falls to the document. The menu case matters because a menu entry that
  removes its row at once leaves focus in the menu's panel, and the menu then hands focus back to a
  trigger that has left the document, after the rows have changed: the table tries the move at
  once, on the next task and 50 ms later, taking focus only while it is on the document. Pinned in
  both packages with a link, with a real `RowActions` kebab focused, and with a real open
  `RowActions` menu whose entry removes the row. **Not tested:** a confirm dialog between the menu
  and the removal. That flow was not built as a case (it needs a dialog, a menu and a removal in
  one small harness), so where focus lands there is unknown.
  A row `rowActivatable` refuses (flat tables only, where it is no stop) is followed the same way
  when it leaves the drawn rows with focus or an open menu in it: focus goes to the stop now at its
  position, else the last stop, and with no stop in the table it is left alone. A row that stays
  drawn and stops opening moves focus on only if focus was in the row itself when the change was
  seen. With its menu open nothing moves, and the menu gives focus back to the kebab when the
  kebab is still there, whether the menu opened from the kebab or from the row (a right-click,
  Shift+F10). If the change took the kebab away, focus goes to the stop. A change that
  arrives after the menu has closed (an item that changes the row after an awaited request) finds
  focus in the row, so it goes to the stop. All pinned in both packages, in jsdom only.
  A change that only takes a row's kebab away (no row leaves and none stops opening) while that
  kebab or its open menu holds focus hands focus to the row when it is a stop, else to the stop at
  its position, else the last stop, taking it only from the document; with no stop in the table it
  is left alone, and focus elsewhere is never moved. That covers an item that turns its row off and,
  after an awaited request, takes its actions away. Pinned in both packages, in jsdom only.
  **Not followed:** a focused
  row that moves to ANOTHER group is remounted under a different section and focus falls to the
  document with the stop still on its key; and focus inside an expanded panel whose row leaves
  does not count as the row holding focus, so it falls to the document too (the table rightly does
  not take focus it did not hold).
  **Reorder.** A row that only moves (a sort) keeps focus in both packages: React's commit keeps
  the element focused, and in Vue the keyed diff re-inserts the `tr`, which drops focus, so the
  watcher puts it back (on the element that held it if that is still in the row, else the row).
  `rowKeyAction` is not re-exported from the two family doors, unlike `isRowActivationTarget`: a
  hand-built table can use the press rule alone, but the key rule is only useful together with the
  table's own roving stop, which a hand-built table does not have. It stays in core, which both
  packages import.
- **The React data table cancels Escape from a listener on `window` while rows are expanded.**
  Not a difference from the Vue family, which keeps a `Dialog` open on the first Escape too, but a
  mechanism a consumer should know of. The React `Dialog` answers Escape from a capture-phase
  listener on the document, before the table's React handler, so the table adds a capture-phase
  `keydown` listener on `window` while `expanded` is given and a row is expanded, and cancels an
  Escape whose target is inside its root (`packages/react/src/components/data-table/DataTable.tsx:435-449`).
  The dialog's layer then leaves it alone and the table's own handler collapses the rows; the
  next Escape is not cancelled and closes the dialog. An Escape in a panel the table portals out
  (the column menu, a sort menu, a row's actions menu) is not inside the root and is left to that
  panel. Pinned in `DataTable.test.tsx`, "inside a Dialog" (`:1295`). THE COST, stated in the
  docblock (`DataTable.tsx:268-272`) and the README: while rows are expanded every handler inside
  the table, a consumer's `onKeyDown` included, sees that Escape already cancelled, and a handler
  that gives up on a cancelled key gives up on it. **Repair:** none planned; if a control inside
  a table needs an uncancelled Escape, the guard moves to the dialog, which is a decision with the
  owner.
- **"Left to that panel" holds for the package's own shells, not for a consumer's portal.** The
  shells end React's dispatch at their portal (ADR 0024). A node a consumer portals out of a cell
  or an expanded panel with its own `createPortal`, and no shell, still bubbles to the table,
  because React events follow the component tree. Probed: a press there calls `onRowActivate` on
  a `rowActivatable` row (`DataTable.tsx:582-586` and `:748`), and an Escape there, in a
  table with a row expanded inside a `Dialog`, closes the dialog and collapses the rows with one
  key (the window guard leaves it alone, its target being outside the root, and the root's
  `onKeyDown` at `DataTable.tsx:452-457` still runs). The Vue table hears neither, since a
  teleported node is outside its root element. The docblock says so (`DataTable.tsx:263-266`).
  **Repair:** none planned; a test that the event's target is inside the root, in
  `onRootKeyDown` and in the row's press handler, would close it, and is a decision with the
  owner.
- **What the browser walks found, and what they did not reach.** Walked on 2026-12-07 in the
  React reference with a focused document, open states armed, in all six theme and mode pairs:
  - `/nav`: 423 to 427 readings and 2 declared states per pair, none below 4.5. By hand, the
    chain behaved as ADR 0023's amendment now says under "Confirmed in a browser, and what is
    left", and the drawer opened at the start edge, was named, closed on Escape and returned the
    focus to its opener. Not checked: the panel flipping at the viewport edge, and flicker on fast
    pointer travel.
  - `/frame-sidebar`: the family drawn in all six pairs, with no console error. It is a pattern
    page and carries no instrument (the frame pages' entry above).
  - `/data-table`: 1187 readings and 3 declared states per pair. The one finding is the column
    menu's `off` tag, read at 4.35 in kingfisher light, the parked `neutral` pairing CLAUDE.md
    lists (it gives 4.34, computed with `contrast.ts`; the second decimal was not traced), which
    the Vue page prints too. By hand: the column menu (search, ArrowDown, Escape with the focus
    back on its trigger), select all with refused rows left unselected, a group fold, a sort by
    press and by Enter, and Escape collapsing an expanded row. Not checked: Escape with a row
    expanded inside a `Dialog`, which only the jsdom cases above drive.

  **Repair:** the flip and the flicker by hand; a page with a data table inside a dialog,
  checked by hand.

- **The two playgrounds declare the data table's sort menu state under different names.** The
  React page's state is the Vue page's name plus "the first row highlighted"
  (`apps/playground-react/src/views/DataTableView.tsx:188`): it drives a pointer highlight on the
  first entry and refuses the reading when it does not light, where the Vue state leaves the
  keyboard open as it lands. Nothing keys on the name across the pages. Under jsdom the first
  entry is lit by the keyboard open's focus before the pointer moves, so the view's case does not
  show that the pointer is what lights it; the browser walk above, with a focused document, read
  the state. The navigation page's drawer state differs in mechanics only: the React page presses
  the page's own button and closes the drawer with Escape (`views/NavView.tsx:183`), where the
  Vue page sets its ref. **Repair:** the same highlight in the Vue state, which would make the
  names one.
- **The React stage options restate the Vue fixture.** `apps/playground-react/src/fixtures/stageFilter.ts`
  restates `apps/playground/src/fixtures/stageFilter.ts`, because the Vue fixture's option type is
  the Vue package's, and the filter menu page and the data table page both take it from there.
  Nothing compares the two, so a change to the Vue fixture leaves both React pages behind it.
  **Repair:** the option type from a module that names no framework, then one fixture for both
  playgrounds (the same move as the opaque `.vue` imports above).

### What the cropper doors slice left open

The slice put `ImageCropDialog` and `ImageUpload` behind the React package's first subpath doors
(ADR 0014's first amendment of 2026-12-08). **No Vue test case was dropped from either suite.** Every
case is restated: an `emitted()` assertion becomes one on a callback, `setProps` a rerender, the
strip's props a spy that wraps the real component, and the Vue canvas rule an assertion on the
canvas's inline style. A Vue behaviour marked "probed" below was settled by mounting the Vue
family outside the repository and is pinned in the React suite; one read from the code says so.

**Four differences are deliberate**, each with what would close it:

- **An export that finishes after the dialog was closed, or given another `src`, reports nothing
  in React and still emits `apply` in Vue** (probed). The React press compares the run it started
  with the current one before reporting
  (`packages/react/src/components/image-crop-dialog/ImageCropDialog.tsx:1110` and `:1126`, pinned at
  `ImageCropDialog.test.tsx:2179` and `:2195`); the Vue press emits whatever the dialog's state
  (`packages/vue/src/components/image-crop-dialog/ImageCropDialog.vue:1294` and `:1310`). An
  unmount during the export reports nothing in both. **Repair:** the same run check in the Vue
  family, which changes what a Vue caller receives and is the owner's call.
- **An export that rejects is logged with `console.error` in React and surfaces as an unhandled
  error in Vue** (probed: Vue warns of an unhandled error and the promise rejects). A React
  application has nothing that catches a rejection from an event handler, so the dialog catches
  it, reports nothing and logs it (`ImageCropDialog.tsx:1131`, pinned at `:2253` of its suite).
  **Repair:** one rule for both, which is either a Vue catch or an error callback in both
  packages; the second is new API.
- **The React props type leaves out five of the dialog's switches**: `description`, `persistent`,
  `hideClose`, `edge` and `deferPointerDownOutside` (`ImageCropDialog.tsx:75-90`), and restates
  each as `undefined` after the consumer's spread so that a value passed anyway cannot take a way
  to `onCancel` away (`:1485-1489`, pinned at `ImageCropDialog.test.tsx:1106`). It keeps the rest
  of the dialog's props, the outside, auto-focus and Escape handlers among them, as
  `AutoFillDialog` and `ConfirmDialog` do. The Vue family declares none of the five and hands
  whatever a caller passes to its `Dialog` as fallthrough attributes (`ImageCropDialog.vue:1322`,
  no `inheritAttrs: false`; read from the code, not probed). **Repair:** none planned; the React
  shape follows the package's two other dialog composites.
- **A conversion that settles after `ImageUpload` unmounted creates an object URL in Vue that is
  never revoked; React creates none** (probed). Both report nothing then. The React pick checks
  that it is still mounted and still the newest before it creates the URL
  (`packages/react/src/components/image-upload/ImageUpload.tsx:298-326`, pinned at
  `ImageUpload.test.tsx:1060`); the Vue pick creates it unconditionally once `convertPdf` resolves
  (`packages/vue/src/components/image-upload/ImageUpload.vue:259-273`). **Repair:** the same check
  in the Vue family; the leak is one URL per unmount during a conversion.

**Behaviours a probe settled and both packages share**, pinned as they are rather than fixed,
because each is what a Vue caller already gets:

- Two presses on Apply in one task, before the processing state is drawn, export and report
  twice; a press after it finds the button disabled (`ImageCropDialog.test.tsx:2120` and `:2143`).
- Cancel stays enabled while exporting, so `onCancel` is reported at once and the `onApply` that
  finishes after it on a dialog that stays open is reported too (`:2164`).
- A selection with no width or no height is exported at one pixel on that axis rather than
  refused (`:2222`), and a canvas that yields no blob reports nothing (`:2243`).
- In `ImageUpload`, `disabled` arriving while a conversion runs does not stop the dialog opening
  afterwards, and Remove pressed while the crop dialog is open is reported while the dialog stays
  open (`ImageUpload.test.tsx`, "still opens the dialog when disabled arrives while a conversion
  runs" and the Remove case after it). A file whose type `accept` does not name no longer opens the
  dialog: the dropzone refuses it since `FileUpload` checks `accept` (2026-12-18).

**Nothing in either suite proves the real cropper.** Both React suites replace `cropperjs`
module-wide, because the library drives DOM and canvas work jsdom cannot do
(`ImageCropDialog.test.tsx:23`, `ImageUpload.test.tsx:23`), as the Vue suites do. The only reading
of the real library is a browser pass taken by hand on each React page, in three themes and both
modes (probed): no reading below 4.5 on either page, the dialog's class multiset, text and canvas
rectangle equal to the Vue page's in three states, and a real pick, crop and apply, and a text
file, behaving as on the Vue page. **Repair:** a browser runner for the two families' suites, or
a proof step that mounts a door and drives one crop.

**The canvas is sized inline, where the Vue family uses a scoped rule.** The Vue file sizes the
library's canvas with `.crop-stage :deep(cropper-canvas)` (`ImageCropDialog.vue:1555-1559`); the
React dialog sets the same three declarations in `style` after every construction
(`ImageCropDialog.tsx:426-428`), because a class with an arbitrary variant would add React-only
tokens and fail `parity:check`, and a rule in `styles.css` would ship to every consumer.
`parity:check` reads neither form, so nothing holds the two equal; the React suite pins the inline
values after a reset, a new source and a reopen (`ImageCropDialog.test.tsx:615`). **Repair:** none
planned while the rule is three declarations; a parity check of scoped rules if more appear.

Smaller things the slice knowingly deferred:

- **Two prop changes are handled after paint in React and before it in Vue.** A new `variants`
  or `aspectRatio` reaches the cropper from a passive effect (`ImageCropDialog.tsx:1390-1399`),
  where the Vue family's two watchers run before the render; a frame with the previous framing
  may show. **Repair:** layout effects, if the frame is ever seen.
- **A double press on Apply with a variant set is not pinned.** The single-crop double press is;
  with variants the second export can lay the first variant's box onto the open one, the same code
  as the Vue family's. **Repair:** a case, and a guard in both packages if the owner wants one.
- **Reopening during a pending export shows the processing wording** until that export settles,
  as in Vue. It heals itself. **Repair:** reset the state on open, in both packages.
- **`ImageUpload`'s run counter guards a case nothing reaches.** A running conversion blocks every
  pick, so a newer pick cannot start, and the counter (`ImageUpload.tsx:257` and `:298-299`) only
  matters if that block is lifted, when the older run's `finally` would skip clearing the
  converting state. **Repair:** drop the counter, or clear the state whenever the component is
  still mounted.
- **No case picks a file while `busy` is set.** `disabled` is covered (`ImageUpload.test.tsx:373`).
  **Repair:** the same case for `busy`.
- **Two after-unmount cases spy on `console.error` to no effect.** React 19 does not warn about a
  state update after unmount, so the spies at `ImageUpload.test.tsx:1064` and `:1091` would stay
  silent either way. In the first case the assertion that no object URL was created is what proves
  it; the second, a rejection after unmount, rests on `onError` not being called and on nothing
  else. **Repair:** drop the spies, or assert on the state setter.
- **The two React pages carry no "Usage" block.** The Vue pages wrap their demo in one, and so
  does `apps/playground-react/src/views/FileUploadView.tsx:204`; `ImageCropDialogView.tsx` and
  `ImageUploadView.tsx` do not. **Repair:** the same wrapper.

### What stage 3's file changes left open

- **A rectangle carries the turn and the mirror, and the consumer applies them.** With
  `output="rect"` the crop is in the grid of the picture as the browser decodes it, which is the
  file with its EXIF orientation already applied (the `<img>`'s natural size follows it), not the
  grid as stored: a portrait photograph a camera stored sideways is a portrait grid. A stored or
  pressed turn and mirror come back in `rotate` and `flip`. A server applies the file's own
  orientation first (auto-orient), cuts the rectangle, then turns it clockwise and mirrors it. A
  decoder that does not auto-orient cuts the wrong region. Each edge is rounded on its own, so a
  locked ratio can be a pixel off (500 x 501): a server should not check the ratio exactly.
- **`output="rect"` turns the library's twist off and lifts it for the dialog's own turns.** A
  two-finger pinch is then read as a scale alone (or as nothing with `zoomable` false), so no
  gesture turns the picture off its axes; `movePicture` sets `rotatable` for the length of one of
  the dialog's moves, as it does `scalable`. A file output keeps the library's gestures as they
  were. Read from the library's code (`$rotate` and the action handler), proved on a double; not
  seen in a browser.
- **`zoomable` false lifts `scalable` for the dialog's own moves.** The library's `$scale` does
  nothing while the picture is not scalable, and the mirror is a scale, so `movePicture` sets it
  for the length of one move and puts it back. Read from the library's code (`$scale`, `$zoom` and
  the action handler), proved on a double; not seen in a browser.
- **The gesture flags are written when the cropper is built.** A change of `zoomable` or `output`
  while the dialog is open changes the buttons and the output at once, and the library's wheel,
  pinch and twist at the next build (a new picture, Reset). The prop docblocks say so.
- **The uploading announcement was not tried in a screen reader.** The status region is rendered
  from the start and filled when `uploading` turns on, which is the pattern that is announced
  reliably; that it is, and once, is reasoned rather than heard.
- **The local preview's object URL was not watched in a browser.** Revocation on a new file, on
  `null` and on unmount, and one URL under React's StrictMode, are pinned on stubs of
  `URL.createObjectURL` and `URL.revokeObjectURL`.
- **A picked image is decoded at full size for its thumbnail.** The local preview draws the
  file itself from an object URL, so a large photograph is decoded whole for a 120px frame until
  the stored picture replaces it. Nothing scales it down first.

### What the chart, editor and comment doors slice left open

The slice put `BarChart` and `StackedBarChart`, `CodeEditor`, `RichEditor` and `CommentComposer`
behind the React package's chart, code-editor, rich-editor and comment-composer doors, and
`CommentMessage`, `CommentThread` and the comment helpers into the barrel (ADR 0014's second
amendment of 2026-12-08, which also records the decision to drive each library without a wrapping
package). A Vue behaviour marked "probed" was settled by mounting the Vue family outside the
repository; one read from the code says so.

**Deliberate differences from the Vue families**, each read from the code and, where a case pins
it, from the suite:

- **`value` is optional on both editors and on the composer, where the Vue `modelValue` is
  required.** That is the fixed prop translation: give `value` and the parent owns the text, leave
  it out and the component keeps its own from `defaultValue`
  (`packages/react/src/components/code-editor/CodeEditor.tsx:115-120`,
  `rich-editor/useEditorInstance.ts:81`, `comments/CommentComposer.tsx:141-146`; pinned at
  `CodeEditor.test.tsx:315`, `RichEditor.test.tsx:277` and `CommentComposer.test.tsx:851`).
- **A parent that stops giving `value` leaves the text as it is, on both editors and the composer.**
  The Vue `modelValue` is required (`string`) on all three, so the case does not arise under its
  types; given `undefined` anyway, the Vue code editor empties its document (`value ?? ''`,
  `packages/vue/src/components/code-editor/CodeEditor.vue:321-322`; read from the code, not probed).
  Here the rich editor stops re-seeding (`rich-editor/useEditorInstance.ts:111-114`, pinned at
  `RichEditor.test.tsx:462`), and the code editor and the composer pass `keepOnRelease` to
  `lib/useControllableState.ts`, whose own copy follows the parent's value while it is given
  (`useControllableState.ts:39-42`; `CodeEditor.tsx:115-120`, `CommentComposer.tsx:141-146`). At the
  withdrawing commit the value is the one last given, so nothing is re-seeded or reported; an edit
  after it is the component's own and is reported once, and a later string is a value from outside
  again (pinned at `CodeEditor.test.tsx:451`, `:471`, `:490` and `:507`, and at
  `CommentComposer.test.tsx:914`, `:930`, `:947` and `:958`). The option is off for every other
  caller of the hook, whose suite pins the default.
- **The two editors tell their own edit from an outside value differently, each as its Vue twin
  does.** The code editor reports an outside value it applies, and a parent's changed answer to
  an edit (a trim) does not re-seed the document (`useEditorView.ts:200-205` and `:272-284`,
  pinned at `CodeEditor.test.tsx:341`, `:379`, `:405` and `:423`). The rich editor reports neither,
  and a changed answer does re-seed the document, the Vue family's deliberate choice
  (`useEditorInstance.ts:107-116`, pinned at `RichEditor.test.tsx:319` and `:339`). The code
  editor's mark is what differs from Vue: the Vue flag is cleared on the next microtask, which a
  React parent's answer can come after, so the React editor marks the edit and the commit that
  carries the answer clears the mark.
- **The rich editor's `ref` reaches `{ editor, insertText }`; `editor` is a getter whose value is
  `@tiptap/core`'s `Editor` or `null`** (`rich-editor/RichEditor.tsx:24-31` and `:183-191`). The Vue family exposes
  a ref holding `@tiptap/vue-3`'s `Editor`, a subclass of the same class, or `undefined` before
  the mount (`packages/vue/src/components/rich-editor/RichEditor.vue:119` and `:276`). The type is
  importable only from `@tiptap/core`, a declared optional peer; the door re-exports it no more than
  the Vue door does.
- **The comments family keeps its own state where the Vue family is controlled only.** The
  thread's filter (`comments/CommentThread.tsx:106-110`, pinned at `CommentThread.test.tsx:336`)
  and the composer's draft and level (`CommentComposer.tsx:141-154`, pinned at
  `CommentComposer.test.tsx:851` and `:345`) are held when the parent gives none, from
  `defaultFilterLevel`, `defaultValue` and `defaultLevel`.
- **`CommentMessage`'s body slot is the node prop `bodySlot`**, because `body` is already the HTML
  prop (`comments/CommentMessage.tsx:56`, docblock at `:138-141`); `children` is the same place
  and `bodySlot` wins over it (pinned at `CommentMessage.test.tsx:233` and `:372`).
- **A thread render prop that returns nothing for a comment counts as not given.** `meta`, `bodySlot`
  and `actions` are called with `{ comment, answer }` and handed on only when given
  (`CommentThread.tsx:199-201`), and the message judges what it receives with `hasContent`
  (`CommentMessage.tsx:174`), so such a comment keeps its rendered body or draws no actions row,
  where the thread's docblock says a Vue scoped slot that renders nothing still draws an empty
  row (`CommentThread.tsx:78-82`; read from the code, no case pins it, and not probed). **Repair:**
  a case, and the same sentence in the README.
- **The composer sends nothing while `busy` is true, and the latch is a ref that compares the
  body.** The send path returns first on `busy === true`, in both packages, and a refused press
  latches nothing, so the press after `busy` falls goes out once (pinned at
  `CommentComposer.test.tsx:124`). The latch closes when `onSubmit` goes out and opens when the
  draft changes to a body other than the one sent or `busy` falls (`CommentComposer.tsx:234-259`,
  pinned at `CommentComposer.test.tsx:144`, `:160`, `:172` and `:187`). The comparison is React's
  alone: an effect still pending from a parent's late write-back would otherwise open the latch
  for a second press (pinned at `:207`). The docblock's claim that the Vue `watch` has no such
  window (`CommentComposer.tsx:231-232`) is not probed. As in Vue (probed), the composer clears
  nothing and moves no focus after a send (pinned at `:787`).
- **The composer's writing area is named by `contentAttributes`, not by the library.** Both
  composers pass `role="textbox"`, `aria-multiline="true"` and `aria-label` (`bodyLabel`, else the
  contract's `commentsBody`) to `RichEditor`, so the name does not depend on what the editor
  library writes on its editable element. Probed (`@tiptap/core` 3.35.1, a `RichEditor` given no
  `contentAttributes`): the library writes `role="textbox"` and `contenteditable` itself, and no
  `aria-multiline` and no name. The explicit `role` is therefore redundant and harmless;
  `aria-multiline` and `aria-label` are what the composer adds. Pinned in both composer suites
  under "the writing area".
- **The rich editor's link button is disabled where the link mark cannot go, and that reading is
  the mark's only.** Probed in the Vue package: with the selection inside a code block or inside
  inline code, `chain().setLink({ href }).run()` returns false for a target the extension accepts
  (and `can().setMark('link')` is false there), so the dialog would have said the target is not
  allowed for every target and only Cancel left it. Both toolbars therefore read
  `can().setMark('link')` with the active states, after every transaction, and disable the
  button (the Button's own `disabled` treatment) while it is false; the button is also disabled
  until the editor exists. While the editor exists and cannot set a link, the button carries a
  `title` with the `editorLinkUnavailable` label, which is the button's accessible description for
  assistive technology and nothing more: a pointer user sees no hint, because the Button class
  string carries `disabled:pointer-events-none` (`packages/vue/src/components/button/index.ts:27`,
  `packages/react/src/components/button/index.ts:26`) and a disabled button takes no pointer events.
  Its `aria-label` stays `editorLink`; it has no title before the editor is built and none when it
  is enabled. **Repair for a visible hint:** a wrapper element that takes the pointer, which was
  ruled out. A selection that spans a code block
  and a paragraph was probed in both packages: `can().setMark('link')` is true there, and
  `setLink` with a good target returns true and links the words in the paragraph, leaving the code
  block's text bare. The button's state and the outcome of a good target therefore agree, and both
  suites pin it. `setLink` still returns false for both reasons, so a caller that reaches it another
  way gets the dialog's message. **Repair:** a message of its own for the second reason, if a caller
  needs one.
- **The chart draws the canvas `vue-chartjs` draws**, an image role and an empty fallback
  paragraph (probed; `chart/BarChart.tsx:202-209`, pinned at `BarChart.test.tsx:248`). It has no
  name unless the chart is given `label` or `summary`: then the canvas carries `aria-label` and
  `aria-describedby`, naming a visually hidden description beside it (`BarChart.tsx:211-215`,
  pinned at `BarChart.test.tsx:372`), as `vue-chartjs` writes its own two props on its canvas.
  **A role no theme declares throws from the render** (`BarChart.tsx:99-122`, pinned at
  `BarChart.test.tsx:202`). In an application that is not the same failure: without an error
  boundary React 19 unmounts the whole root, where a Vue production build logs the error and
  carries on (read from the two runtimes, not probed). The README's `Chart` bullet and the docs
  page's Notes say so and advise an error boundary around a chart.

**Open items:**

- **A `CodeEditor` outside value that lands in the same commit as an edit's answer is skipped.**
  The commit that clears the edit's mark records whatever `value` it carries as applied and leaves
  the document alone (`useEditorView.ts:278-280`), so a parent that batches its answer with a
  different value of its own (a reset in the same handler) leaves the editor and the parent apart.
  **Repair:** none known. Comparing the value with the text the edit reported and re-seeding when
  they differ would also re-seed a parent's changed answer to the edit (a trim, an upper-casing),
  which must not happen (pinned at `CodeEditor.test.tsx:341`): within one commit the two arrive as
  one value and cannot be told apart. They can only when the parent's own value lands in a later
  commit.
- **An uncontrolled `RichEditor` is rebuilt from `defaultValue` when its build effect runs
  again.** The effect has no dependencies, reads `value`, `defaultValue` and `attributes` from the
  latest inputs and seeds `value ?? defaultValue ?? ''` (`rich-editor/useEditorInstance.ts:76-81`,
  the effect closing at `:105`); its cleanup destroys the editor and keeps nothing of the document
  (`:100-104`). So when React runs the effect again on a live mount, an editor that keeps its own
  document (or one whose `value` was withdrawn) is rebuilt with `defaultValue`, and the text typed
  into it is gone: after an `<Activity>` is hidden and shown again, or a Fast Refresh. StrictMode's
  double run happens at the mount, before anything is typed, so it loses nothing. `CodeEditor`
  does not have this, because its own text is React state that the next build seeds from. Read
  from the code; no case pins it, and not probed. **Repair:** keep `built.getHTML()` in a ref in
  the cleanup and seed from `value ?? kept ?? defaultValue`.
- **`commentBody.ts` is a framework-free helper held in both packages rather than in core.**
  `isBlankBody` and the tables it reads name no framework and no class string, and
  `packages/react/src/components/comments/commentBody.ts` is byte-identical to
  `packages/vue/src/components/comments/commentBody.ts`. The rule in `CLAUDE.md` ("A
  framework-free helper both packages need lives in core") puts such a helper in core, as
  `panelFocus`, `toastClock` and the data table modules are, so that a fix reaches both; here a
  fix has to be made twice, and nothing compares the two copies (each has its own suite,
  `commentBody.test.ts` beside it). **Repair:** move it to
  `packages/core/src/`, export it from core's barrel, and re-export `isBlankBody` unchanged from
  both comments families.
- **A chart redraws for fresh arrays and functions, and nothing enforces the copies.** A chart's
  data and options are memoised on what it is given: `labels`, `values` and `colors` in
  `BarChart.tsx:99-159`, with `formatValue` in its options (`:193`), `labels`, `datasets` and
  `formatValue` in `StackedBarChart.tsx:169-288` (a fresh `tooltip` string redraws nothing, since
  the readout is the family's and not chart.js's), and the line chart's `series`, its `area` flags
  included, in `LineChart.tsx:265-282`. So a parent that writes fresh literals, or a
  fresh formatter, on every render redraws the chart on every render. The README's `Chart` bullet and the docs page's Notes
  advise stable arrays (`useMemo`); nothing in the code prevents the redraw. The lifetime hook
  takes copies on trust, from its docblock only (`chart/useChartInstance.ts:18-20`).
  **Repair:** a copy inside the hook if a second caller appears.
- **The computed description of a bar chart grows with the data and has no cap.** A bar chart
  with `label` and no `summary` describes every bar, and a stacked chart every column with every
  series and its total, so a chart of many categories hands a screen reader one long sentence.
  `summary` is the way out, and both docblocks say what the description holds. **Repair:** a cap,
  or a summary computed from the extremes, if a caller asks.
- **A stacked chart's description counts every series, a hidden legend entry's too.** It is
  computed from the data, not from what is drawn, so a series switched off in the legend still
  appears in each column and its total. Pinned in both suites, by a dataset marked hidden on the
  chart's data and a render after it.
- **A Vue bar chart's markup gains a comment node.** The description element is drawn with
  `v-if`, which leaves Vue's `<!--v-if-->` anchor after the canvas when there is no description
  (`chart/BarChart.vue`, `chart/StackedBarChart.vue`). A chart given none of the new props
  therefore renders one more node than before: no element, nothing a reader or a style can reach,
  but a consumer's DOM snapshot of a page with a chart changes on upgrade. The React charts render
  no such node. Both Vue suites pin the markup with that one comment taken out. **Repair:** none
  planned; a release note says it.
- **The stacked chart's column readout and the line chart's area were not seen in a browser.** The
  readout's place beside a column, the casing's knock-out where two lines cross, the dashed sixth
  series in its casing, a series casing cutting a threshold label, and the plates' fit with the
  page's font were checked through the options handed to chart.js and the calls the plugins make,
  in both suites; no screen in any theme, mode or density was looked at by the work that added
  them (`docs/design/README.md`, "Stage 13: chart column readout and area fill, as built").
- **The tap-outside listener is the stacked chart's alone.** A tapped readout hides on a press
  outside the plot through a capture-phase `pointerdown` listener on the document
  (`chart/StackedBarChart.vue`, `.tsx`); `LineChart` has no tap handling of its own and was left as
  shipped (the controller's ruling on O4). **Repair:** the same listener in
  the line chart, if its look is approved for touch.
- **A stacked chart's status line speaks again after a legend click.** While the keys drive the
  column readout, a series switched off in the legend changes the readout's total, and the polite
  status line, which is computed from the readout, announces the column again, as `LineChart`'s
  does. Pinned in neither suite as wanted or unwanted. **Repair:** announce only on a key, if a
  caller finds it noisy.
- **A stacked chart reads visibility one render early after its `datasets` change.** The readout's
  rows and total ask chart.js `isDatasetVisible` while rendering (`chart/StackedBarChart.vue`,
  `.tsx`), and on a `datasets` change that render runs before chart.js has the new data, so for one
  render a readout that is open shows the visibility of the series as they were. The next redraw
  corrects it. Pinned in neither suite. **Repair:** read the visibility from chart.js after its
  update (a bump of the same revision the legend click makes), if a caller sees it.
- **`BarChart`'s readout is left out.** The approved page names a one-row readout for `BarChart`
  and draws none, so `BarChart` keeps chart.js's own tooltip box, and the family shows two tooltip
  looks: the stacked chart's readout panel and the bar chart's library box. **Repair:** a mockup of
  the bar chart's readout, its content and its place beside a sideways bar, then the build.
- **Upright toned bars were not seen in a browser.** `orientation="vertical"` and `colors` were
  checked through the options and data handed to chart.js, in both suites, and the playground
  blocks were built and rendered in jsdom only; no screen in any theme, mode or density was looked
  at by the work that added them.

- **The rich editor's page suite patches `Range` for good.** It gives `Range.prototype` the two
  rectangle methods at module scope and never takes them off
  (`apps/playground-react/src/views/RichEditorView.test.tsx:34-37`), where the comments page suite
  installs the one it needs before its cases and removes it after (`CommentsView.test.tsx:33-42`).
  Harmless
  while each file runs in its own environment. **Repair:** the comments suite's form.
- **Three waits sleep a fixed time.** The latch case above (`CommentComposer.test.tsx:207`), the
  React rich editor suite's `settle` (`RichEditor.test.tsx:58`, 15 ms, for the link dialog's focus
  return) and the rich editor page's wait for the same return (`RichEditorView.test.tsx:107`,
  50 ms) wait on a real timer rather than on a condition, which a loaded run can outlast. The Vue
  rich editor suite's case that the disabled link button opens no dialog waits one frame and a
  timer (`aFrame`), as its neighbours do, and no longer sleeps a fixed 15 ms there; its `settle`
  remains for the cases that read no focus. **Repair:** poll for the condition, as the code editor
  suites' `flush` and `parsed` do (`CodeEditor.test.tsx:69` and `:97`).

### What the date doors slice left open

The slice put `DatePicker`, `UntilDatePicker`, `provideDateFieldGuard`, `DateRangePicker` and
`DateTimePicker` behind the React package's three date doors (ADR 0014's amendment of 2026-12-09),
on a calendar built on React Aria's hooks (ADR 0026, which also holds the rulings that settled the
hooks' keys, the Gregorian calendar, Monday first, the range state and the neighbouring days, and
the package set's install and bundle weight). With it every Vue family is ported: `pnpm
parity:check` prints `ported 57 of 57`. A Vue behaviour marked "probed" was settled by mounting the
Vue family outside the repository; one read from the code says so.

**Deliberate differences from the Vue families**, each read from the code and, where a case pins it,
from the suite:

- **`provideDateFieldGuard` is a hook under its Vue name, and the guard carries a `Provider`.** It
  holds the guard in `useState` and returns the same guard and the same `Provider` on every render
  (`packages/react/src/components/date-picker/dateFieldGuard.tsx:63-66`, pinned at
  `dateFieldGuard.test.tsx:254`); the host renders `Provider` around its fields
  (`dateFieldGuard.tsx:82`), because a React context needs a provider in the tree where Vue's
  `provide` needs none. The hooks lint rule does not see a name without `use`: it does not flag a
  conditional call (probed by linting a component that calls it inside an `if`, where the same call
  to a `use…` function was flagged), and the one `eslint-disable` on `:64` is what lets the function
  call `useState`. The README asks for an unconditional call. **Repair:** none while parity holds
  the export names; a `use…` alias would be a name the Vue package does not have.
- **Four keyboard differences come from the hooks and are kept** (ADR 0026), each pinned by a case
  named `DIFFERENCE`: an arrow that would cross `min` or `max` lands on the bound, where the Vue
  panel stays put (`CalendarPanel.test.tsx:536`); a stored value outside the bounds opens on the
  nearest allowed month, where the Vue panel shows the stored month (`:547`), and the paging buttons
  and the selects cannot show a month wholly outside the bounds either (read from the state, which
  keeps its focused date inside them; no case of its own); ArrowLeft and ArrowRight follow the
  direction of the document language, where the Vue panel is left-to-right unless configured
  (`:274`); and in the two-month view (the range picker's, from 768px wide), a key that takes focus
  out of the months on show moves the view by two months, where the Vue panel moves it by one
  (`:561`). The fourth was probed in both packages: ArrowLeft on 1 November and PageUp on 10
  November show September and October in React, October and November in Vue; ArrowRight on 31
  December shows January and February in React, December and January in Vue; focus lands on the
  same day in both. It is the state's own correction, which aligns the new range to the focused
  day's far end. **Repair:** intercepting the arrows and page keys in the panel's capture handler,
  which would take over the part of the keyboard the library is taken for.
- **The library announces on its own, in its own wording.** Probed in jsdom, both in the panel's
  language (German under an empty `<html lang>`, whatever the label catalogue says), and neither
  with a label key. The month or months on show are announced assertively whenever they change
  while focus is outside the grid: after the family's month buttons or selects, and after a typed
  commit or a parent's value moves the view to another month ("Februar 2027"; two months joined by
  the library's word for "to", "Dezember 2026 bis Januar 2027"). The selected date is announced
  politely whenever the panel's selection changes while it is open: on every day pick in
  `DateTimePicker`, whose panel stays open for a time ("Ausgewähltes Datum: Dienstag, 10. November
  2026"; "Selected Date: Tuesday, November 10, 2026" under `en`); on a day pick in `DatePicker`,
  seen in jsdom although that pick closes the panel; and on a typed commit or a parent's value with
  the panel open, which also announces the month when the view moves (a typed `05.02.2027` with the
  panel on November announced "Februar 2027" and "Ausgewähltes Datum: Freitag, 5. Februar 2027"
  while the user was in the field). The range picker's state holds no selection, and its picks
  announced nothing. The Vue panel announces neither (probed). There is no option to turn either
  off. The panel's docblock states both as probed
  (`packages/react/src/components/date-picker/CalendarPanel.tsx:185-192`). **Repair:** none in the
  hooks; a label key for the selected date would take the wording only if the family wrote the
  announcement itself.
- **The announcer element stays in `document.body`.** `div[data-live-announcer]`, holding an
  assertive and a polite `role="log"`, is added on the first announcement and is still there after
  the last calendar unmounts (probed; the messages were cleared, the element was not). The Vue panel
  leaves the body as it found it. **Repair:** none offered by the library.
- **Importing a date door patches `HTMLElement.prototype.focus`.** `react-aria`'s focus-visible
  tracking sets itself up when its module loads (`react-aria` 3.54.0,
  `dist/private/interactions/useFocusVisible.mjs`, reached through `useCalendarCell`): it wraps
  `focus` on the prototype and adds capture-phase `keydown`, `keyup`, `click`, `invalid` and pointer
  listeners to the document and `focus` and `blur` listeners to the window, and takes them down only
  on `beforeunload`. So it is there from the door's import, whether or not a calendar renders
  (probed: `HTMLElement.prototype.focus` is the original before the import and the library's wrapper
  after it). The wrapper calls the original, and nothing was seen to break. The barrel does not load
  it. **Repair:** none offered by the library.
- **An `<html lang>` that `Intl` refuses gives German names, where the Vue calendar stays closed.**
  The panel tests the document language once (`Intl.getCanonicalLocales`) and falls back to `'de'`
  when it is empty or refused, such as the underscore form `en_US`
  (`packages/react/src/components/date-picker/CalendarPanel.tsx:113`), pinned at
  `CalendarPanel.test.tsx:211` and, with the rest of the page still mounted, at
  `DatePicker.test.tsx:442`. Without it the panel's first formatter threw while it rendered, and the
  error unmounted the whole application (probed). The Vue panel throws at the same place with that
  attribute: the calendar stays closed with an unhandled error and the rest of the page stays
  (probed). **Repair:** the same test in the Vue panel, if the owner wants the fallback in both.
- **The roles are the library's.** The calendar is an `application` and each month a `grid` named by
  the hook ("Calendar, November 2026"), where reka names its root and draws each month as an
  unnamed `application` table (probed in both, the React side before the family wrote the root's
  name; the family now names the root in reka's wording, `CalendarPanel.tsx:364`). What a user
  hears as a day's or the calendar's name is the family's.
- **A time waiting for a day is dropped when the parent sets another value, and when the guard's
  `reset()` runs.** `DateTimePicker`'s render-time re-seed and its `seed()` both clear the waiting
  time (`packages/react/src/components/date-time-picker/DateTimePicker.tsx:154` and `:141`); the Vue
  `seed()` leaves it (probed for a parent's value: Vue keeps 14:15 pressed and the next day click
  commits it and closes, where React marks the new value's time and stays open, pinned at
  `DateTimePicker.test.tsx:713`). The `reset()` half is pinned at `DateTimePicker.test.tsx:740`
  (the waiting 14:15 is no longer pressed, and the next day takes 09:00 and stays open); the Vue
  half of it is read from the Vue `seed()`, not probed. **Repair:** keep the waiting time in both,
  or drop it in the Vue family too; either is the owner's call.

**Open items:**

- **`DateField` asks its owner to change the open state only when that state changes.** It remembers
  the state it last asked for (`packages/react/src/components/date-picker/DateField.tsx:190`) and
  skips a request that repeats it (`:195-199`), because one Escape in the input reaches the layer's
  document listener and then the field's keydown with no render between them (pinned by "DateField
  closes once", `DateField.test.tsx:527`). An owner that refused a close and did not re-render would
  leave the remembered state stale, so its next identical request would be swallowed. Not reachable
  today: the field is private, and all three owners hold `open` in state and apply every request.
  **Repair:** re-read the remembered state from `open` when an owner declines, if a fourth owner
  ever does.
- **Under a language whose default calendar is not the Gregorian one, the names follow that
  calendar.** The month select, the two-month titles, the calendar's name and a day's name are
  formatted without a `calendar` option (`CalendarPanel.tsx:128-142`), so a runtime that resolves
  the document language to another calendar names Gregorian dates by that calendar's months, while
  the grid is Gregorian by ruling. Which runtimes do that for `ar-SA` was not checked; the Node the
  suites run on resolves it to `gregory`, so the suite's `ar-SA` case cannot see it. The Vue panel's
  own formatters pass no `calendar` either
  (`packages/vue/src/components/date-picker/CalendarPanel.vue:109`, `:116` and `:131`). Read from
  the code; not probed in a browser. **Repair:** `calendar: 'gregory'` on those formatters, in both
  packages.
- **`react-stately` can be installed twice.** `react-aria` 3.54.0 pins `react-stately` at exactly
  3.52.0, while the package declares the peer as `^3.52.0`, so a `react-stately` release that
  `react-aria` has not yet pinned gives a consumer two copies. Whether two copies break the calendar
  was not measured. The proof asserts one copy of it and of `@internationalized/date`
  (`scripts/tarball-proof.sh:1205-1222`), so an outside release that parts from the pin reddens
  `pnpm proof` with no change in this repository, on purpose. **Repair:** an exact peer range, or
  the owner's acceptance of the split.
- **The date-range page's second declared state is run in another month by the React page suite
  only.** It used to click a fixed day, and threw in both playgrounds once the month on show was not
  that day's; both pages now click any enabled day of the month on show
  (`apps/playground/src/views/DateRangePickerView.vue:57`,
  `apps/playground-react/src/views/DateRangePickerView.tsx:59`). The React suite drives the state on
  today's clock and with the clock in two months no fixture date is in
  (`apps/playground-react/src/views/DateRangePickerView.test.tsx:90`); the Vue page has no suite,
  and its repair rests on a probe and a browser walk of the page. **Repair:** a Vue page suite.
- **The dimmed days of the calendar read under 4.5:1, in both packages.** The browser walk of the
  three React date pages with `?dev`, in all six theme and mode pairs (2026-12-09), found nothing
  under 4.5 but those days, and the Vue date and date-and-time pages, walked in kingfisher light,
  show the same findings with the same counts. Computed with `packages/tokens/src/contrast.ts` over
  `--popover`: a day of a neighbouring month, `text-muted-foreground/60`, reads 2.30 (kingfisher
  light, the lowest) to 3.58 (noix dark); a day outside `min` or `max`, `text-muted-foreground/50`
  with a line through it, 1.96 to 2.92. The second is a disabled control. The first is not: a
  pointer can pick it (ADR 0026). Both are the Vue family's pairings, copied with its strings, and
  they are not among the six pairings `CLAUDE.md` lists under invariant 3. **Repair:** a palette or
  a string decision for both packages, with the owner, beside those six.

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
  "Inherited by the families that compose them". The navigation flyout's are in the amendment at
  the end of that record, "Visible differences from the Vue engine's hover card".
- The React reference's select and menu pages measure nothing in an unfocused browser pane; the
  trap and the recipe that held are in `CLAUDE.md`, "Measuring this system in a browser".
- What the React shells' portal boundary stops, where it sits and why it ends React's dispatch
  only is decided in `docs/decisions/0024-react-portals-stop-events.md`; its limits with a repair
  are under "What the owner-decisions plan left open" above.
- The places the shipped toast and confirm dialog depart from the toast progress record, and the
  browser walk of both pages, are in `docs/design/README.md` under `toast-progress.html`.
- The global attribute names that were unnamespaced, now `data-brix-`-prefixed, are decided in
  `docs/decisions/0019-namespaced-dom-attributes.md`, with the full old-to-new table.

## Badge semantic tones: grounds nothing measures

- **A semantic badge on a `--muted` or `--sidebar` ground.** The gate measures the tones over the
  page, a card and a popover (`neutral` is opaque and needs one entry). A badge in a hovered or
  selected data table row (`bg-muted/50` over the page), on a sidebar, or on any tinted surface
  reads over a ground no entry names; the 10% washes are light, so the shift is small, but no
  figure is recorded. `neutral` on `--muted` itself is invisible by design.
- **A consumer's tone** is outside the package's gate by construction. The documentation tells the
  consumer to add the pair to their own run of the exported theme check.
- **The playground's `?dev` instrument was not run** on the new "Semantic tones" sections of the
  two badge pages, because the work was done without a browser.
- **An explicit `tone="neutral"` changed meaning** when `tone` became the state prop (see
  `docs/design/README.md`, "Badge semantic tones"); a consumer who wanted the old look writes
  `hue="neutral"`.
- **The 40% edge of a tone is measured nowhere.** `stateToneEdgeClasses` gives a part with an
  edge (a callout, a chip) the mockup's edge, and no `indicators` entry names it: it is decoration
  beside an ink the gate does hold. Read by hand with `contrast.ts` against the page, a card and a
  popover, the four 40% edges are 1.79 to 2.92 in the three themes and both modes, under 3:1
  everywhere; `neutral`'s is `--border`, whose figures are in the contract. A family that makes its edge the only cue for a state owes it an
  entry of its own.

## Tooltip: what the work did not see

- **The playground's `?dev` instrument was not run** on the two tooltip pages, because the work
  was done without a browser. The page holds four tooltips open through `open` so the instrument
  has a state to read; that state has not been driven.
- **Where it lands is not measured.** The suites run under jsdom, where every rectangle is zero, so
  flipping at a viewport edge, shifting along it and the 240px wrap are the engine's behaviour
  and not something this repository has seen. The page has the trigger near an edge and a
  scrolling box for the person who looks.
- **A press on the tooltip itself reaches the dialog's outside-press check.** The tooltip is a
  separate layer and not a branch of the dialog that holds its trigger, so a press on the
  tooltip (it stays open under the pointer) is an outside press to that dialog. The engine's own
  rule, not probed in a browser.
- **A trigger that becomes natively `disabled` while its tooltip is open** keeps the tooltip
  until focus or the pointer leaves; the `disabled` prop of the family closes it at once. A
  browser fires no pointer or focus events on a disabled control, so it cannot open one.
- **The skip window is shared by every tooltip in the page**, including ones in different
  dialogs. A tooltip that opens within 300 ms of any other closing skips its wait.
- **`onlyWhenTruncated` reads the trigger's own box only.** A trigger cut by an ancestor's clip
  (an `overflow: hidden` parent, a scroller) and not by its own overflow is measured as fitting,
  so its tooltip stays shut. The measurement was seen in jsdom with stubbed sizes, not in a
  browser.
- **A text that becomes cut while nobody points at it gets no tab stop until something
  measures it.** The cut state is measured after a render, on a resize of the trigger's box, when
  the pointer enters, when focus arrives, as the tooltip is about to open and once the page's
  fonts finish loading. A text a component inside the trigger changes, or a `line-clamp` whose box
  stays the same height, is caught at the next of those; until then a span that has become cut
  is not a tab stop (and one that now fits still is). Nothing short of a mutation observer would
  close it, and none is set.
- **The height test on a one-line `truncate` was not seen in a browser.** The shell reads a cut
  in height too (`scrollHeight > clientHeight`), which a `line-clamp` needs. On a single line with
  a tight line height (`leading-none`, `leading-tight`) a font whose content area is taller than
  the line box may report a scroll height above the client height while nothing is cut, which
  would give a fitting text a tooltip and a tab stop. `DescriptionList` and `Breadcrumbs` read the
  width only. Check it once in a browser; if it shows, ignore a height difference on an element
  whose `white-space` is `nowrap`.
- **A tooltip has no portal container yet.** Inside a native modal `<dialog>` (the browser's top
  layer) a tooltip portalled to the body draws under the dialog; a per-instance target waits for
  the package-wide portal target.

## Tooltips in the kit's own components (issue 7)

- **`Button` and the row-actions kebab take one, opt-in; `RecordAvatar` and `Badge` take none.**
  `tooltip` on an icon-only `Button`, and `kebab-tooltip` (`kebabTooltip`) on `RowActions`, shows
  the control's own name and names it through `Tooltip as="label"`, so the name is read once and
  is not also a description; without the prop the markup is unchanged (pinned before the change).
  A default would have changed every icon button's name source in every consumer's tree, which is
  why it is opt-in. An avatar and a badge are not controls: the trigger has to be reachable by
  keyboard for a tooltip to be more than a pointer-only extra, and a built-in one would make a
  presentational element a tab stop. Both already pass their attributes and their element
  through, so a caller who wants one wraps them in `Tooltip`, which works today.
- **A `Button` with `tooltip` and no `aria-label` draws no tooltip.** The name is read from the
  `aria-label` only; a glyph button named by `aria-labelledby` or by hidden text is left as it is.
- **The tooltip of a kebab may open again when its menu closes.** Closing the menu returns focus
  to the kebab, and keyboard focus opens a tooltip with no delay. Not seen in a browser; the
  suites pin the name and the opening of the menu only. The data table's own row kebab takes no
  tooltip yet: `kebabTooltip` is a prop of `RowActions` and its private menu half only.
- **Not seen in a browser.** The names were read in jsdom; the hover and focus paint were not
  looked at, and the `?dev` instrument was not run on the button and row-actions pages.
- **The portal container still waits** (the tooltip item above): a kit tooltip inside a native
  modal `<dialog>` draws under it, as any other tooltip does.

## The search trigger's compact form (issue 275)

- **Not seen in a browser.** Which form a width draws, the hover, the touch size and the dropped
  keycaps are resolved from the compiled class strings (`resultWindowTriggerCascade.test`), in both
  rule orders but for the keycaps, which are hidden by a utility as heavy as their own `inline-flex`
  and so hang on Tailwind's order; where the tooltip lands under the square, how the full form
  gives way in a real header, and right to left were not looked at.
- **A keycap's edge on the tooltip is no contract entry**: `--border` against `--foreground` reads
  15.71 1.00 13.95 10.59 13.82 10.18 in house order, so in kingfisher dark the edge is not there.
  It is decoration: the cap's `--muted` face reads 12.18 at worst against that panel and carries it.
- **The tooltip opens when a closing window hands the focus back to the square, except for a finger**
  (`(hover: none) and (pointer: coarse)`), by the owner's decision of 2026-12-29. There a press on the
  square keeps every later opening shut until Tab leaves the square, because a focus does not say
  whether a window or a reader gave it; so a mouse joined to a tablet shows no hover tooltip on a
  square that was pressed. A window opened without a press on the square is not told apart. Tested in
  jsdom, not on a phone.
- **In Vue the root of a trigger given `compact` or `compact-below` is not the button**, because the
  tooltip draws a fragment: `v-show` does nothing (Vue warns), a template ref's `$el` is a text node
  and a parent's scoped style does not reach the button. A `Button` inside its own tooltip has the
  same shape. The docblock names it and what to use instead; the bare trigger is not affected.
- **A touch size set on a subtree does not reach the tooltip's keycaps**: the tooltip is portalled,
  so only the attribute on the document root drops them there. A finger's own media query drops
  them wherever the attribute is.
- **A trigger that goes from neither prop to either draws the button anew**, `compact` from unset to
  a boolean and `compactBelow` from unset to a name alike, and it loses the focus: the bare button has
  no tooltip round it. `compact` as a boolean from the start keeps the one button, which both suites
  pin.
- **An open tooltip asks again on the window's `resize` only.** A form that changes under it for
  another reason (a stylesheet arriving, a font size changed by script) leaves it open until the
  focus or the pointer moves on.

## Relative time: what the work did not see

- **The exact time is a description, and a description is only there while the tooltip is
  open.** A reader who never focuses or hovers the element is not given it, and an instance that
  is not focusable (a cell in a table) is reached by the pointer alone. The visible text is
  always there; only the fuller time is behind the tooltip.
- **The clock keeps ticking in a hidden tab.** The shared timer is armed for the earliest moment
  any subscriber's text changes (its steady cadence, cut to the next change of its text) whether
  or not the page is visible; a tab that becomes visible again re-reads at once, so it never shows
  stale text, but nothing pauses the timer while it is hidden.
- **A machine that sleeps.** A visible tab gets no `visibilitychange` when the machine wakes, so a
  text can be stale until the armed wait runs out (an hour at most, for a moment a day or more
  away). Not tried on a real machine.
- **The wording is the runtime's, so it differs between engines and versions.** The suites pin the
  English and German words of the Node runtime they run on ("5 min. ago", "1 mo. ago",
  "vorgestern"); another engine may word a unit differently, and no figure here says how.
- **Owner item: calendar days, decided in the fix wave.** The final review found that days counted
  as elapsed time and worded with `numeric: 'auto'` said "yesterday" for a moment two calendar
  days back (26 hours across two midnights), "vorgestern" for three, and "last yr." for two
  calendar years. The mockup prints a calendar word, so the controller's ruling was taken: from a
  full day on the count is of calendar days in `timeZone`, and months and years are always numbers
  ("1 mo. ago", "1 yr. ago"). Under a day the hours stay ("17 hr. ago" for the mockup's 17-hour
  "yesterday" row). The owner may prefer the other ruling the review offered, elapsed days worded
  as numbers from the day unit up ("1 day ago", never a calendar word), which needs no time zone.
  The text now depends on `timeZone` (or the runtime's) from a day on, as the exact time already
  did. The refresh is cut to the next midnight there, read from the zone's wall clock; across a
  daylight-saving change before midnight the cut is up to an hour off and the hourly tick after it
  corrects it.
- **A subscriber with no `waitMs` is re-phased by every join and leave.** The shared clock re-arms
  for the full `everyMs` when a subscriber joins or leaves, so a plain subscriber of the public
  `subscribeRelativeTimeClock` under steady churn faster than its period is never called. The
  components pass `waitMs`, which is an absolute target, so they are not affected; a listener that
  throws is reported and no longer stops the others or the clock. Owner note, no code.
- **Server rendering.** The Vue family subscribes in setup through an immediate watcher; under
  server rendering Vue 3.5 runs it once and stops it, which runs the cleanup. The Vue server
  suites render the family's example under a server without a warning or an armed timer (ADR
  0034); the React family is not rendered under one. Owner note.
- **The `?dev` instrument was not run** on the two pages, and nothing was seen in a browser: the
  suites run under jsdom.

## Callout: grounds nothing measures

- **The dismiss glyph on its hover tint.** The control draws `currentColor` on a 10% tint of itself
  over the callout's wash. It is a graphic, held to 3:1 rather than 4.5; re-derived with the colour maths over page and card in three themes and both modes, the
  glyph's ink over a wash with 10% of that ink laid on it reads 3.90 at worst (kingfisher light,
  danger) and 9.03 at best (kingfisher dark, success), so every tone clears 3:1. It is not a
  `contract.json` entry, because the glyph is decoration beside a control that carries a name.
- **The outline button's dark fill over a toned wash.** An action is the caller's outline `Button`,
  whose dark fill is `dark:bg-input/30`; over a wash of a state role that ground is not one the
  contract holds, and neither is the button's label on it.
- **The 40% edge** (`border-<role>/40`) is decoration: the wash and the ink carry the state, and a
  glyph and a title carry the tone. Re-derived over the page and a card for the four washed tones, an
  edge reads 1.79 to 2.92 against the ground it rings, under 3:1 everywhere; none is held.
- **Focus after a dismissal.** The dismiss control holds the focus when it is pressed; when the
  caller stops rendering the callout, focus falls to the document and a keyboard reader loses their
  place. Hiding is the caller's (decision 6), so moving the focus is too; the family does not.
- **Announcement.** A callout inserted already filled is announced unreliably, with or without a
  role. The pages keep a `role="status"` region mounted first and put the callout into it; no
  screen reader was tried.
- **The `?dev` instrument was not run** on the two pages, and nothing was seen in a browser: the
  suites run under jsdom.

## Empty state: grounds nothing measures, and what the family does not do

- **The resting tile's glyph.** `--muted-foreground` on `--muted`, a graphic held to 3:1 and not
  a `contract.json` entry. Re-derived with the colour maths in three themes and both modes it
  read 4.34 at worst (kingfisher light; the mockup wrote 4.35; 5.05 since that theme's ink moved on
  2026-12-25), 5.83 kingfisher dark, 5.13 and
  6.21 graphite, 5.09 and 6.56 noix. It is the pairing of the badge's parked `neutral` tone, drawn
  here as a graphic only. The description's ink is `--muted-foreground` on `--card` and on
  `--background`, both enforced entries.
- **The skeleton against the page.** The contract records `--muted` against `--card` only. Against
  `--background` it reads 1.09 to 1.31 (1.09 in every light mode, 1.26 to 1.31 in dark), the same
  faint tint by design; a skeleton on the page is not held to a figure.
- **The loading line was moved out of the busy region and not tried in a screen reader.** The
  status line is a sibling of the `aria-busy` element that holds the skeletons, because a line
  inside a busy subtree may never be spoken. That it is spoken once, politely, when the group
  mounts is reasoned from the ARIA model and from jsdom, not heard in any screen reader.
- **The end of loading is not announced.** The group announces its label once, politely, when it
  mounts; the caller replaces the group with what arrived and nothing says so. Not tried in a
  screen reader.
- **Focus is not moved to a page-size title.** When a state replaces a page the title is the
  heading to land on, and the family does not put focus there: the page owns navigation.
- **A Vue listener that comes late.** The built-in reset and retry buttons are drawn from the
  listener on the component's own vnode; a listener that arrives or goes without any other change
  to the props is seen at the next render.
- **`1lh` needs a recent engine.** A skeleton line is `h-[1lh]`, which Safari 16.4, Firefox 120
  and Chrome 109 read; an older engine drops the declaration, the line is the bare 10px bar, and
  the promise that a row does not shift when its text arrives does not hold there. Owner note.
- **The group's root is `display: contents`.** That is what lets the caller's `class` place the
  group; a `role` a caller puts on the root is not promised to survive it in every engine, and the
  family puts none there.
- **The `?dev` instrument was not run** on the two pages, and nothing was seen in a browser: the
  suites run under jsdom.

## Disclosure: a badge on a hovered row, and a ring at the edge

- **A toned badge in `end` on the hovered row's `--muted`.** The row's hover fill is `--muted`,
  and a `warning`, `success`, `danger` or `info` badge drawn there sits on a ground no pair
  measures for any tone (the contract measures each tone over the page, a card and a popover).
  The neutral badge is `--muted` itself, so on the hovered row it loses its own ground and reads
  as text on the row. Re-derived with the colour maths in the fix wave, each tone's on-wash ink
  on a 10% wash of its role over `--muted`, in the order kingfisher light, kingfisher dark,
  graphite light, graphite dark, noix light, noix dark: info 7.26 8.03 7.55 4.71 4.64 5.41,
  success 6.13 8.21 6.16 7.78 6.13 7.91, warning 6.40 7.40 6.40 7.05 6.41 7.27, and danger
  **4.26** 4.60 5.13 **4.39** **4.48** 5.08, so a danger badge on a hovered row is under 4.5 in
  three of the six. They were not added to the contract; decision 6 of the mockup leaves it, and
  a page that puts a toned badge in a row accepts it. **Closed on 2026-12-25** by the owner's
  palette decision on the danger wash ink: the danger figures read 4.99 4.60 5.13 5.33 5.39 5.08.
- **A disabled trigger and a panel closed around the focus.** When the panel closes while the
  focus is inside it and the row is `disabled`, the focus cannot go to the row and falls to the
  document. Owner note, no code.
- **Owner item: who owns `open` with no listener.** Vue's `open` with no `update:open` listener is
  a starting value (a press still toggles); React's `open` without `onOpenChange` holds the panel,
  as the Vue `Tooltip` does. Both are pinned and documented; making the Vue family hold too is a
  change of its contract.
- **The outset focus ring is clipped by a host with `overflow: hidden`** when the row is flush
  with that host's edge. `Card` is such a host: the ring and its 2px gap need 4px on every side,
  and a disclosure that is the first or last child of a card with no padding loses the part of the
  ring outside the card. The family keeps the outset recipe; the page gives the card padding, as
  the playground's does (`py-1`).
- **A closed panel is not searchable.** Find-in-page does not reach it, because it is not in the
  document (decision 1).
- **The `?dev` instrument was not run** on the two pages, and nothing was seen in a browser: the
  suites run under jsdom.

## Breadcrumbs: what the work did not see

- **The playground's `?dev` instrument and the layout were not run** on the two breadcrumbs pages,
  because the work was done without a browser. The suites run under jsdom, where every rectangle is
  zero, so the width fold and the cut measurement are driven with mocked `clientWidth`,
  `scrollWidth` and `ResizeObserver`; how the real flex layout shrinks the levels, and whether the
  natural width the fold remembers equals what the browser needs, is not seen.
- **The current page's cut text has no tooltip.** It is not focusable, so a tooltip would be
  reachable by a pointer only; its full text stays in the DOM for assistive technology.
- **Folding by width is not measured without `ResizeObserver`** (a server, an old engine): nothing
  folds by width there, and only `maxItems` folds.
- **A `RouterLink`'s own active class is not looked at.** The Vue crumb is the application's
  `RouterLink` and may add `router-link-active` beside this family's classes, as it does on
  `NavItem`; the current page is marked by the last entry, never by the router.
- **The React menu trigger opens on the pointer down**, as every composing family's does (ADR 0023).
- **The folded rows carry `role="menuitem"` on links.** They reuse the shipped menu parts, so the
  engine writes the role. The navigation chain's rule says links in a disclosure take no menu
  role; the two disagree and the owner decides which holds for links in a menu.
- **`trailWidth` is unit-tested with stubbed rectangles and computed styles**; the value a real
  browser reports for the `16ch` max-width and for the flex gaps is not seen.
- **The width fold takes its room from a `nav` that is as wide as its box, reasoned and tested
  with stubbed widths, not yet seen in a browser.** The `nav` carries `w-full`, so in a flex row
  beside a badge or a button it is handed the room its siblings leave and reports that room
  growing back; a content-sized `nav` there would shrink-wrap the folded trail and never unfold.
  A pixel a level of rounding still counts as a fit, because each part's width is a rounded
  figure. Both rules are pinned in the suites with stubbed `clientWidth` and `scrollWidth` and a
  model of the flex row, not with a layout. A caller's own wrapper that is content-sized (a
  `w-fit` box, an inline-flex item of its own) brings the old fault back, and the docblock says so.
- **A routed press on a cut crumb may leave its tooltip open** in React: `onNavigate` cancels the
  press, and the library's close on a press skips a cancelled event. Read from the code, not
  probed. The trail changes with the route, which takes the tooltip with it; nothing else closes it.

## Stepper: what the work did not see

- **The playground's `?dev` instrument and the layout were not run** on the two stepper pages,
  because the work was done without a browser. The suites run under jsdom, where every rectangle is
  zero, so the compact switch is driven with a mocked `ResizeObserver` and `clientWidth`; how the
  connector lines up with the marks at the real row heights, and how a horizontal row of long
  labels wraps, is not seen.
- **The compact switch does not exist without `ResizeObserver`** (a server, an old engine):
  `compactBelow` does nothing there and the caller's `layout` stands. The first paint of a narrow
  host is the full form, and the switch follows in the same task as the mount.
- **The upcoming mark's edge is unmeasured decoration.** `--muted-foreground` as a 1px edge on a
  card reads 4.73 or more, but no `indicators` entry holds it: the number inside it is the cue, and
  the number's ink is the muted-foreground pair already in the contract.
- **The compact switch measures the stepper's own width**, so it holds only for a stepper that is
  a block taking its container's width. In a content-sized box (a flex item, `w-fit`) the compact
  group is narrower than the list it replaced, and it stays compact when the box grows. The
  docblock says so; nothing in the family detects it.
- **Vue reads the `step-select` listener at render**, through the package's `lib/listened.ts`, the
  one helper the stepper, the stat tile and the timer chip share. A listener that appears or goes
  away with no other prop changing shows at the next render, as Vue does not render a component
  again for its listeners alone. React reads its props directly.
- **Nothing is announced when the current step changes.** The caller moves focus to the new step's
  heading, as the mockup proposed.
- **A second `current` step is drawn like the first and not marked**, so a caller that passes two
  is not told; the compact form names the first.

## Sparkline: what the work did not see

- **A role other than the series, `--warning` and `--destructive` is unmeasured.** A caller can name
  any custom property; the gate holds the five series roles and those two against a card, and
  nothing else, nor any ground other than a card. The default line over the page reads 3:1 or more
  in the mockup's own figures and has no entry of its own.
- **There is no hover readout.** Not proposed: a sparkline with a tooltip is a small chart.
- **The playground's `?dev` instrument and the layout were not run** on the two sparkline pages,
  because the work was done without a browser: the stretch of the box under
  `preserveAspectRatio="none"`, the dot's roundness at a 96 by 20 cell and the 1.5px stroke at
  other sizes are read from the markup, not seen.
- **The number format falls back to German when `<html lang>` is empty or a tag `Intl` refuses**,
  as the date components do, while the words of the summary stay English unless the label
  contract is replaced. With no `lang` and the default English catalogue a line reads
  "1.234,5 to 2.000". Whether the package's fallback for a number should be the browser's locale
  instead (the date components' `de` is a calendar default) is the owner's to decide.
- **React takes no `aria-label` on the svg**: the type leaves it out and the name comes from `label`
  and the summary. The Vue twin lets a fallthrough `aria-label` win, as its attributes do.

## Filter bar: what the work did not see

- **Seen in no browser.** The fold at `md`, the region in the flow, the pill's cut at 24ch and the
  second row's wrapping are read from the class strings and the suites (with `matchMedia` stubbed),
  not looked at; nor was a screen reader heard announcing the count.
- **The folded bar follows the page, not spec C33.3**: the count and Reset are drawn outside the
  fold (the design record says why); the owner has not confirmed it.
- **The count is announced only from the bar's own status region**, which is mounted with the bar.
  A `ResultCount` on its own still inserts its region with the page that draws it; no screen
  reader was heard either way.
- **Focus when the bar folds** with focus in the default slot falls to the body: the default slot
  is unmounted with the fold, and nothing hands the focus on.
- **A cut pill shows no way to read its whole label**: the remove button's name keeps it, a sighted
  user gets no `title`.
- **The pills are not a list and their row has no name**, so nothing says how many filters are on
  (the fold's count is drawn only when folded). A later list belongs on a real box, not on the
  `contents` root, whose role some browsers drop.
- **The numbers are not localised**: "1370 of 1370", not "1,370"; a caller that wants grouping
  passes `label`.
- **A held key on a pill's remove button** is the chip's: it is not filtered here.
- **A repeated equal count is not announced again**: a new query whose answer is again 12 leaves
  the status text as it was, so nothing changes and a screen reader says nothing.
- **Escape while an input method composes** is not the field's: a Vue layer then closes and a
  React one stays open, which is the two layer engines, not this family (a plain input does the
  same).
- **The bar's region takes focus as a last resort** (`tabindex="-1"`), when no control is left in
  it; the root of `ActiveFilters` outside a bar does the same, and it is `display: contents`,
  which no browser was seen to focus (jsdom only). The browser's own focus outline is all it draws.

## Search field: what the work did not see

- **Seen in no browser.** The work was done without one: the focus ring behind `focus-within:`, the
  dark fill, the hidden native cancel glyph and the clear button's size are read from the class
  strings and the suites, not looked at. The cascade of an invalid box under focus is compiled
  (`searchFieldCascade.test`), not seen: the edge and the ring win in both rule orders. `Input` and
  `Combobox` still lose their focus ring to the halo there, which is a missing focus indicator, not
  an ordering detail.
- **The React field takes the Escape that clears before every handler** (a capture-phase listener
  on `window`, `lib/useEscapeGuard.ts`, the one the search select, the multi select and the tag
  input use), so a consumer's `onKeyDown` sees it cancelled and after the clear. The merge folded
  the field's own copy into that helper, which took its event argument, its held key and its
  input-method check for every family that uses it.
- **A field with no `label`, no `FormField` and no placeholder has no name**, and nothing warns.
- **`debounce={0}` is still asynchronous** (a zero timeout): the search follows the key, not with it.
- **Enter is not stopped.** In a form, Enter in the field searches at once and the browser still
  submits the form, as it does from any text field; a caller that does not want the submit
  prevents it in its own `keydown` handler, which runs first.
- **A held Escape is one press**: the field cancels the repeats of the Escape that cleared it until
  the key goes up, so holding it in a dialog clears the field and leaves the dialog open. A held
  Escape that starts on an empty field is the layer's.
- **The React field searches a composed text on `compositionend`**, the Vue one on the `input` its
  text model dispatches after it; both were driven with synthetic events only.

## Spinner: what the work did not see

- **Three families still draw a spinning glyph of their own** (the toast, the file preview and the
  table's empty row, through the icon door's `LoaderCircleIcon` or their own markup). They were not
  moved onto `Spinner`, which arrived after them; moving them changes their drawing and is its own
  change.
- **The turning and its stop under reduced motion were not seen**: the work was done without a
  browser, so `animate-[spin_0.8s_linear_infinite]` and `motion-reduce:animate-none` are read from
  the class strings and the suites, not watched. Nor was a screen reader heard announcing a status
  line; the `status` role is asserted, the announcement reasoned from it.
- **React `Spinner` with words spreads its `svg` props onto the wrapping `span`** by a cast, so a
  `ref` typed for an `SVGSVGElement` receives an `HTMLSpanElement` there.
- **Four spinning looks ship**: `Spinner`'s arc at 0.8s, the toast's `LoaderCircleIcon` at 1s, the
  table's empty-row ring and the file preview's ring, both at 1s; the playground's loading-row demo
  draws `Spinner` where `Table`'s own loading row draws its ring.

## Button loading: what the work did not see

- **A busy button still answers the pointer**: the recipe's 1px press nudge and every variant's
  `hover:` fill apply while busy (a busy destructive button hovered turns solid, since stage 18,
  4.90 at worst), and the busy split button's faded arrow keeps the default cursor where
  the page draws `not-allowed`.
- **A press on a busy button does not reach a bubble-phase listener on the document**, so a
  dismissable layer listening there does not see it. Where a press focuses a button (Chromium), an
  open non-modal panel elsewhere is closed by the focus moving onto it; where a press does not
  focus a button (Safari, and Firefox on macOS) nothing moves the focus, so that panel stays open
  on a press on a busy button (reasoned, not probed in a browser).
- **The widths, the icon square and the hidden glyph were not measured in a browser**: they are
  asserted as classes and DOM shape (jsdom computes no layout), and the 20px is arithmetic. Nor is
  a tooltip over a busy button pinned: it opens on hover and focus because the guard touches
  neither, which is read from the code. Focus on a press is kept because the refused pointer down
  keeps its default, which jsdom asserts; that a browser then focuses was not seen.

## Stat tile: what the work did not see

- **The hover ground is measured by hand, not by the gate.** An interactive tile hovers to
  `color-mix(in oklab, var(--muted) 50%, var(--card))`, which the gate cannot read. The ink does not
  change but the ground does, so the pairings are new ones. Over the oklab midpoint of the two roles,
  in house order (kingfisher light and dark, graphite light and dark, noix light and dark): the muted
  text 4.53 6.43 5.35 6.72 5.30 7.13 (4.73 6.91 5.60 7.20 5.54 7.61 on a card, kingfisher light with
  0.03 of headroom), the value 18.96 15.97 17.02 13.18 16.61 13.68, `--destructive` 4.70 5.81 6.29
  5.45 5.44 6.43, and the 10% washes of the tones under their inks: info 7.59 9.02 7.85 5.09 4.80
  5.94, success 6.40 9.08 6.40 8.39 6.40 8.62, warning 6.66 8.19 6.64 7.68 6.63 7.89, danger 4.43
  5.07 5.32 4.72 4.68 5.50. **The danger badge in kingfisher light, 4.43, was under 4.5.** It is the
  destructive wash a step darker than on a card. **Closed on 2026-12-25** by the owner's palette
  decision on the danger wash ink (`--destructive-on-wash`): 5.19 5.07 5.32 5.73 5.63 5.50 by hand.
  The summary size sits on the page but takes the same mix with `--card`; the two are one colour
  in light and not in dark, and the dark figure over the page was not taken.
- **Loading ends silently, and loading is announced from a line that exists before its text.** The
  hidden `role="status"` line is a sibling of the busy block, filled after mount and named for its
  subject ("Loading Bench time"). Nothing is said when the value arrives, nor when a value changes
  while the tile is on screen (the mockup's "Not shown"). A caller that needs one owns a live
  region. How assistive technology treats a line that is filled in the tick after it is inserted is
  not seen: it is the usual way to make a live region speak, and was not run against a screen reader.
- **A control's name is an `aria-label`, and the name a browser computes was not seen.** The
  string is built from the parts in one order and pinned in both suites, so it no longer depends on
  which spans are block-level. A consumer's own `aria-label` replaces it. The name, the value and
  the unit are separated by ", " and a space in the text; whether a screen reader reads "31.5 h" as
  "31.5 hours" is up to it.
- **An error is announced on a static tile only.** The error line is `role="alert"` there. In a
  link or a button the children are not announced, so the error text is part of the control's name
  and a change in it speaks only when the name is read again.
- **The chart slot is hidden from assistive technology by default.** `chartDecorative={false}` (Vue
  prop `chart-decorative`) lets a meaningful chart be read, and in a link or a button tile it is
  then inside the control, where the control's `aria-label` replaces it anyway.
- **Vue reads `press` and `retry` from the vnode's props at render.** `defineEmits` cannot say
  whether a listener was given, and Vue does not re-render a component for a change in its
  listeners alone: a listener that appears or goes away with no other prop changing (for instance
  `@press="ready ? go : undefined"`) shows at the tile's next render, so the tag (`div` or `button`)
  follows then. React reads its props directly and has no such delay.
- **A caller's trend and state tones are measured on a card only.** The semantic tones are entries
  on a page, a card and a popover; a tile in a callout or on a tinted ground is the caller's to
  measure. A custom tone pair is theirs as for `Badge`.
- **A focused link or button tile that goes `loading` drops keyboard focus.** `loading` draws the
  root as a `div`, so the focused `a` or `button` is replaced and focus falls to the page body;
  nothing restores it when the value arrives. Keeping the control while loading was weighed and not
  taken: a control that is busy and not actionable would have to swallow its own press (an anchor
  still follows its `href`), and the status line that announces the loading would sit inside a
  control, whose children are not announced. Advice for a caller: do not set `loading` on a tile
  that refreshes in place; keep the old figure until the new one arrives. If tiles are meant to be
  refreshed under the keyboard, this becomes a decision for the owner.
- **Each loading tile announces.** Six tiles loading on one page are six polite announcements
  ("Loading Open jobs", ...) at load. The behaviour is per tile; a status for the whole strip, in
  `StatSummary` or on the page, is the owner's to decide.
- **A summary-size tile's retry link sits on the page, and no entry holds it there.** The summary
  cell draws no card, so `text-primary-on-wash` is read on `--background`; the entry is plain on
  `--card`. Measured with the gate's own maths over the page, in house order: 9.34 13.38 9.65 7.00
  5.79 8.21, every one over 4.5 (taken by adding the entry for one run and removing it again, so the
  pair count stays as it is). Its other inks on the page (`--muted-foreground`, `--foreground`,
  `--destructive`) are entries already.
- **The Vue link and button forms are read from the markup in a real router and a real browser
  only through the playground, not seen.** The suites mount a stand-in `RouterLink`; the registered
  one starts the navigation before a consumer's `click` handler (see `handlerOrder.test.ts`), and
  a `preventDefault()` there stops nothing.
- **The `?dev` instrument and the layout were not run** on the two stat tile pages, because the
  work was done without a browser: the row of four at the grid's breakpoints, the equal heights of
  tiles with and without a chart, the focus ring around a link tile and the summary strip's wrap
  are read from the markup, not seen.
- **A node detail is not in an interactive tile's name.** The name is built from strings, so a
  `detail` slot (Vue) or a non-string `detail` (React) is left out of it and the age of a value is
  not heard unless the caller gives the tile its own `aria-label`; nothing checks that one was
  given.
- **React `detail` widened from `string` to `ReactNode`.** A type-only break for code that reads
  the prop's type back (`ComponentProps<typeof StatTile>['detail']` assigned to a `string`); every
  existing call still compiles. It belongs in the changelog of the release that carries it.
- **An empty string as `value` draws an empty value.** `value=""` is neither `null` nor
  `undefined`, so it draws neither the dash nor `noValueLabel`, and `NaN` prints `NaN`. Only `0`
  is pinned (it draws `0`). As before this work; recorded, not changed.

## Timer chip: what the work did not see

- **The chip over `--sidebar` is measured since issue #272**: the running ink on its 10% `--info`
  wash and the paused time on its 40% `--muted` wash are entries there, 4.78 and 13.34 at worst.
- **The 20px controls are under the 24px a pointer target should have** (the mockup's decision 5).
  The chip's own 26px height is the spacing between two of them. The alternative, a 30px chip, no
  longer matches the idle chip beside it. At the touch size they are 48 x 46.
- **A cut label's target is its line of text.** The label opens its tooltip, or follows its link,
  on a tap, and it is 16px high, 24px at the touch size, where the chip round it is 48px. The
  approved page draws it so. A 48px label would need padding that moves the chip's text.
- **A chip taken off the page after a stop says nothing.** Its status region goes with it, and the
  chip cannot tell a stop from a page left meanwhile, so it does not guess. Both docblocks tell the
  caller to keep it mounted with `state="idle"`, where it says "Timer stopped" and draws nothing
  visible without a start listener. With no start button there is also no control left for the focus
  that was on stop, so the caller places it.
- **Under reduced motion a stopping chip needs about 200 to 230px**, by language, where the label
  has given way whole: the word "Stopping…" does not wrap, and a narrower container is overflowed by
  the chip. Measured in headless Chromium on the built component's own CSS with the fallback font.
- **After a touch the browser cancels, the tooltip engines still count the pointer as down** until
  the next release anywhere, so a keyboard focus on that same trigger before then opens nothing. The
  shell ends its own press on `pointercancel`; the engines listen for `pointerup` alone (read).
- **On touch nothing shows the stop hint**, because a tap on stop stops. The page proposes no way
  round it; the hint is still stop's description, and the prop's docs send a consequence that has
  to be seen first to a confirm dialog.
- **The tooltips, the still spinner under reduced motion and the touch size are tested in jsdom and
  on the stylesheet's text, not seen in a browser**, and no screen reader has read the hint.
- **The time of day in the name follows `<html lang>`, not the label contract.** An application
  that changes its language without changing the attribute gets the old format in the name. When
  the attribute is empty or a tag `Intl` refuses, the time is German, the same rule as the
  sparkline's number format and the date components'; it used to be the browser's locale. Whether
  the package's fallback should be the browser's locale instead is the owner's to decide, for both
  families at once (see the sparkline's entry).
- **The running name says "since" the current span's start.** `startedAt` is when the last
  running span began, so after a resume the name reads "since 10:40" beside a figure that holds
  the earlier spans too. The wording is the mockup's; changing it is the owner's call.
- **The paused chip's time of day is not in the name.** Only the running chip names its start;
  a paused one says it is paused and what on, because its start has passed into `elapsed`.
- **The ticking, the visibility stop and the announcements are tested in jsdom with fake timers,
  not seen.** The `?dev` instrument and the layout were not run on the two timer chip pages
  (another agent held the browser pane): the top-bar frame, the 16ch cut, the focus ring around a
  20px control inside the 26px chip and the pulse are read from the markup, not seen. The
  infinite dot pulse does not hold the instrument's walk.
- **A running chip rerenders every second.** The interval sets state once a second, so the chip
  and nothing above it re-render; a host that wraps it in a heavy tree pays for what it wraps.
- **The controls' hover tint is a wash over a wash, which the gate cannot spell.** A control is an
  icon, so 3:1 applies. By hand, `hover:bg-foreground/10` on the running ground (a 10% `--info`
  wash under `--info-on-wash`) reads 6.36 8.49 6.74 4.57 4.14 5.42 over the page in house order,
  6.36 7.19 6.74 4.16 4.14 4.83 over a card and 6.15 7.19 6.30 4.16 3.91 4.83 over a sidebar; on
  the paused ground (a 40% `--muted` wash under `--muted-foreground`) 4.29 5.39 4.41 5.46 4.38 5.92
  over the page, 4.29 4.87 4.41 5.16 4.38 5.50 over a card and 4.17 4.87 4.27 5.16 4.24 5.50 over a
  sidebar. The worst is 3.91, noix light, running over a sidebar. No contract entry.
- **A faded pause or resume glyph is under every floor**, as a faded control is: at half strength
  while a stop is under way it reads 2.46 3.84 2.44 2.57 2.09 2.81 on the running ground and 2.05
  2.69 2.06 2.84 2.05 2.91 on the paused one. No contract entry; its focus ring stays whole.
- **The outset focus ring of a 20px control exceeds the 26px chip.** The chip has no `overflow`,
  so nothing clips it (a box-shadow is not clipped by its own box), but the recipe's 2px ring and
  2px gap reach 4px from a control that sits 3px inside the chip: 1px past the chip's edge at top,
  bottom and end, and the rings of the two neighbouring controls overlap across their 1px gap.
  A host that clips (a top bar with `overflow: hidden`) cuts it. Not seen in a browser.
- **Focus is handed on, not held.** When a change of `state` removes the control the keyboard
  rested on, the chip moves focus to a successor in a layout effect (React) or after the render
  (Vue), only while focus is on the page body: stop to start or the toggle, start to the toggle or
  stop, and the toggle (a `pause` given without `resume`, or the reverse) to stop or start. A
  control that stays through a change made elsewhere (another tab pauses) is still tracked. With
  no successor drawn (the toggle goes and no stop is given) focus falls to the page body. A parent
  that unmounts the whole chip loses focus as any unmount does. Whether `:focus-visible` shows
  after the handoff is a browser's decision and was not seen.

## Chip: what the work did not see

- **The playground's `?dev` instrument was not run** on the two chip pages, and neither page was
  looked at in a browser. The figures for the three new pairs are the contract gate's.
- **The focus hand-on is proved under jsdom** with real focus on an attached tree, in both
  packages. It has not been seen in Safari, where a press does not focus a button, so a pointer
  removal there moves no focus at all (nothing held it).
- **The React hand-on relies on the layout-effect cleanup running before the host node leaves
  the document.** That is how React orders a deletion today; an engine change would show as the
  hand-on suite failing, not as a wrong figure.
- **A cut static chip shows no full text**, and a locked chip's reason is for assistive
  technology only; there is no tooltip for either (see the design record).
- **The remove button is a 16px target** (mockup decision 3, kept).
- **A toggle chip in a popover has no pair.** The contract measures its `--foreground` label on
  the page, on a card and on its `--accent` hover fill, and not on `--popover`; a chip row put in a
  menu or a panel is read on a ground nothing measures. Owner note.
- **`pressed` latches in both packages.** Once a value has been given, the parent owns it and a
  later `undefined` is not pressed, as the React package's other latched families hold it. A
  parent that gives `pressed` without a listener holds the chip, in both packages.

## Copy

- **The labelled copy button's visible text and its name differ for two seconds.** It reads
  "Copied" while `aria-label` stays the label, as the issue asks. A speech-input user who says the
  visible word finds no control by that name during the window.
- **There is no `execCommand` fallback.** Where the Clipboard API is absent (an insecure context)
  or refuses, the field and the snippet select their text and show the keys; the button alone says
  that copying did not work, names no keys (it has selected nothing) and does nothing more.
- **The copy pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The figures for the new entries are the contract gate's. The refusal switch on the page
  stands in for the clipboard in jsdom only; in a real browser it replaces `writeText` on the
  clipboard object and has not been seen to.
- **The selection a failed copy makes is proved under jsdom.** Whether a real browser keeps it
  when the hint appears and focus has moved to the button is not.
- **The tooltip holds "Copied" open by driving `open`**, so a pointer leaving the button during
  the two seconds does not close it; it closes when the window ends.
- **The icon-only button's name during the copied window is the suites' helper's reading.** The
  tooltip's hidden copy holds `Copied` as an `aria-hidden` child beside the label; whether an
  engine leaves that child out of a name computed from a `hidden` `aria-labelledby` target is not
  settled. If one includes it, the name reads "Copied Copy job link" for two seconds beside the
  live region saying "Copied". Not heard in any screen reader.
- **Key names are not localised.** `copyShortcutKeys` in core returns `Ctrl` and `⌘` whatever the
  language (a German keyboard says "Strg"), and the announcement joins them with `+` (`⌘+C`), which
  not every reader speaks. Only the field and the snippet name keys at all. Owner note.
- **The copy field's tick and glyphs sit on the field's 40% `--muted` ground**, which an indicator
  cannot express (an indicator's `against` is a bare role): the tick's `--success` is measured
  against the page and a card, the `--muted-foreground` glyphs not at all on that ground.
- **Vue `CopyField` does not hold a `revealed` given without a listener.** `defineModel` lets the
  toggle flip a local value when the parent passes `revealed` and no `update:revealed`; the React
  field holds it, as `Tooltip` does in both. Owner note.

- **Fix round 1 decisions.** Only a non-empty string is written; anything else is a failure with
  the failure's announcement. A failure of a lone `CopyButton` also opens its tooltip with the
  failure text for the two-second window (a labelled one shows it in place of its label), so a
  sighted user sees it; the field and the snippet keep their persistent hint. A status equal to
  the last one takes or loses a zero-width mark so it is announced again; the toast host has no
  such mechanism. `CodeSnippet`'s `pre` is a tab stop and a named region only while it overflows,
  read by a resize observer, which jsdom cannot drive: the suites call the observer's callback.
  Not measured: the field's value pair on `--popover`. The tick there is covered by the toast's
  `--success` against `--popover` entry.

## DescriptionList

- **At `compact` page density the shipped rule draws the term at 10.5px** in `--muted-foreground`,
  which the gate holds at 4.73 at worst (kingfisher light, the pair on a card). Small text on a
  figure that is only just above 4.5.
- **A cut value given through the `value` slot is not measured.** The slot is drawn as given:
  no measuring, no tooltip and no tab stop, so a caller who puts long text there makes it
  reachable themselves.
- **The cut check reads `scrollWidth` and `clientWidth`**, which jsdom does not lay out: both
  suites stub them and the observer. A real browser's rounding at a width where the text fits to
  the pixel is not exercised.
- **The description list pages were not looked at in a browser, and the `?dev` instrument was not
  run on them.** The figures are the contract gate's.
- **A cut value is named through `aria-labelledby` on a span with no role.** Naming is prohibited
  on the generic role; axe reports it for review rather than as a violation, because the span has
  text. The whole text is in the document either way (the ellipsis is paint), so the tooltip
  serves sighted users. Keeping `as="description"` instead would have a reader say the value twice
  on focus. Owner note.
- **A value that is not text is drawn as empty.** A string is drawn as it is and a number, bigint
  or boolean through `String()`; an object, a `Date`, a function or a symbol prints the empty mark
  rather than its string form, so loosely typed data never throws and never prints `[object
Object]`. A caller formats such a value first.
- **At the normal size a one-line wrapped value sits about 2px under its copy button's centre.**
  The wrapped row sets its items at its top, and the 24px button is pulled 4px into the line on
  each side, so its centre is 8px down where a line of 13.5px text centres at about 10px (with the
  inherited 1.5 line height); without `wrap` the two are centred together. The touch size, where
  the same shape put the line about 10px above the 48px button's centre, restates the value's
  block padding in `control-size.css` and is held by the tokens suite; the normal size is left as
  it is. Not looked at in a browser at either size.

## ChangeDiff

- **The struck-through old value is `--muted-foreground`, at 4.73 at worst** (kingfisher light, the
  pair on a card). A line through the text costs legibility a contrast ratio does not show.
- **The cut check reads `scrollHeight` and `clientHeight`**, which jsdom does not lay out: both
  suites stub them and the observer. A real browser's rounding at a height where the text fits to
  the pixel is not exercised, nor is the line clamp itself (`line-clamp-2`).
- **A row whose cut was lifted is not measured again.** If the container later grows so that the
  value would fit, the Show less button stays until the value is cut back and measured.
- **A value given through a slot is clamped like the text** and measured as a whole: a node taller
  than two lines is cut, and a node that is not text may be cut mid-element.
- **"Show more" has no field in its name.** Each button is described by its row's `dt`, so a
  reader that speaks descriptions tells several apart; one that lists buttons by name alone still
  lists several "Show more".
- **The change diff pages were not looked at in a browser, and the `?dev` instrument was not run
  on them.** The figures are the contract gate's.

## RadioGroup and ChoiceCards

- **The keyboard arithmetic exists twice per package.** `radioKeys.ts` restates `SegmentedChoice`'s
  `enabledFrom` rather than sharing it, because the spec rules out a library importer and the two
  families' option types differ. A fix to one is a fix to the other by hand, in both packages.
- **A group with no name warns in development, once per mount.** `groupLabel` is optional so that
  a group bound to a `FormField`'s `attrs` is named by the field's label alone; with no
  `groupLabel`, `aria-label` or `aria-labelledby`, `RadioGroup` and `ChoiceCards` log a
  `console.warn` in a non-production build, as `Tabs` and `Dialog` do. A production build is
  silent.
- **Space is chosen on keydown and its keyup is cancelled.** A native button would also click on
  the keyup; both packages stop that, which jsdom does not model, so the single choice per press is
  not exercised against a real browser's click.
- **Horizontal arrows are not mirrored in a right-to-left page.** ArrowRight always moves to the
  next option, as in `SegmentedChoice`.
- **The invalid edge, the halo and the focus ring are proved on compiled CSS, not on pixels.**
  `radioCascade.test.ts` compiles the rendered class strings with the workspace's Tailwind and
  resolves each state with a small cascade of its own (specificity, then order, in both orders);
  no browser has painted them. A focused invalid option shows no halo by design.
- **The pure modules are written twice.** `radioKeys.ts`, `radioOption.ts`, `changeEntry.ts` and
  the description list's `valueText` are byte-identical in both packages, against the rule that a
  framework-free helper both packages need lives in core; the measured-overflow logic is written
  three times per package (`CodeSnippet`, `DescriptionList`, `ChangeDiff`). Not moved in this
  stream. Owner note: a move to core and a private overflow helper can follow the merge.
- **The radio group pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The figures are the contract gate's.

## FormField: required, invalid, hint and attrs

- **The label always carries an `id` now.** `attrs`' `aria-labelledby` has to name something that
  exists, and the field cannot know whether the control binds `attrs`, so `id="<id>-label"` is on
  every drawn label, for every consumer, opted in or not. The field's id therefore reserves the
  suffixes `-label`, `-hint`, `-note` and `-error`: a page that gives a field `id="x"` and has an
  element of its own with `id="x-label"` now has a duplicate id. Stored DOM snapshots gain the
  attribute. It wants a changelog line; whether to keep it is the owner's.
- **`attrs` outranks a control's own `aria-label`.** `aria-labelledby` wins over `aria-label` in
  the name, where `<label for>` loses to it, so a control that binds `attrs` whole and names itself
  more precisely is named by the field's label instead. The docblocks say to leave the key out
  there. Where a family's fallthrough lands `attrs` on a role-less wrapper rather than the control,
  the key sits on a generic element; not checked per family.

## Tabs: link bar, activation mode and the change's source

- **The Vue engine reads `activationMode` once.** reka's `TabsRoot` puts the prop into its context
  as it mounts, so changing it on a mounted bar changes nothing in Vue, where Radix reads it on
  every render. **Repair:** key the bar on the mode, or ask the engine for a reactive context.
- **The source is a flag, not the event that changed the value.** A key press on the list marks
  the change that follows; that change, the next `pointerdown` or `mousedown` on the list, or focus
  leaving the list clears it. Radix moves focus on a timer after an arrow, inside the list, so the
  flag cannot end with the task. One way to a stale flag is known: a key on the list that selects
  nothing (an arrow in manual mode, Enter on the selected tab, a bare modifier), then, with focus
  still in the list, a change that starts with no press on it, such as a consumer's `.focus()` on
  another tab in automatic mode; it reads `keyboard`. The cost is a replaced history entry where a
  pushed one was meant. Measured in jsdom only.
- **The count's name is read in jsdom by its parts.** The suites take a tab's name from the parts
  not hidden from assistive technology (`Alerts`, `3 open`); the space between them comes from the
  browser laying each child of the `inline-flex` trigger out as a block, as today's `Alerts 3`
  does. No browser has read the computed name; Chromium and Safari want one look.

## Frames: document scroll, the scroll reset and the content width

- **The bar height is 0px without `ResizeObserver`.** In document mode the navigation region
  sticks at `--brix-frame-bar-height`, which only the observer writes; where there is none the
  classes' fallback, 0px, puts the column under the bar. **Repair:** read the bar's height once
  on mount as well.
- **The custom property is not a contract role, and nothing checks its spelling.** The classes
  name `var(--brix-frame-bar-height,0px)` with a fallback; `portability.test.ts` collects only
  `var(--x)` without one, so the name is outside the role check by its shape, not by an
  exemption. A typo in one of the three places it is written would fall back to 0px silently.
- **Moving between `full` and a box remounts the content.** `full` draws no box, so the region's
  children change parents and lose their state; between `page` and `boxed` they stay mounted.
- **The sticky bar can cover a focused control or a fragment's target in document mode.** The
  window scrolls, so the browser brings a focused element or an anchor's target to the top edge,
  under the bar (WCAG 2.4.11); the frame writes the bar's height on its own root, where the
  document's `scroll-padding-top` cannot read it. The docblock tells the consumer to set it.
  `FrameCentred`'s sticky bar has the same exposure. **Repair:** none in the frame without
  writing to the document; a consumer sets the padding.
- **With a navigation column the footer is always below the fold in document mode.** The column
  is `h-[calc(100svh-bar)]` in the body row, so bar and body are at least one viewport and the
  page scrolls even over three lines of content. Whether that is the wanted layout is a look
  question for the owner, after a browser has drawn it. `svh` also leaves a strip under the column
  where a phone's address bar retracts.
- **Document mode is measured in jsdom only.** The sticky bar, the sticky column at the measured
  height and the footer in the flow are class assertions; no browser has drawn them.

## Navigation footer and drawer closing (stage 3)

- **`closeAbove` answers the change only.** A drawer opened on a viewport already past the
  breakpoint stays open, as the spec's "reaching" reads; nothing in a browser has driven it.
- **Focus after `closeAbove` closes the drawer is the opener's, or nobody's.** When focus was
  inside the drawer it goes to the element the drawer opened from, if that is in the document and
  shown. The usual opener is a menu button hidden at that very breakpoint (`md:hidden`); a hidden
  element cannot take focus, so focus ends on `body` and the consumer places it. Focus that was
  outside the drawer is not moved. Only jsdom has seen this; no browser has.
- **A router row in a drawer always closes it.** The router cancels the press it follows before
  any consumer handler runs, so in Vue `defaultPrevented` cannot say a consumer vetoed it; the
  "not prevented" condition is read for a plain anchor only.
- **A Vue consumer who routes a plain anchor by hand keeps the drawer open.** Its
  `@click.prevent` is the veto the "not prevented" condition reads, so the drawer cannot tell it
  from a press the consumer meant to stop; the consumer sets `open` to false itself. The React
  drawer closes after `onNavigate` cancels, because that cancel is the family's own door. Reading
  it otherwise would be a special case in ADR 0025's order rule.
- **The footer is pinned only where the column's height is bounded**: by the consumer's box in
  the page, by the dialog body's row in a drawer (`h-full`, derived from the grid, not seen).
- **The footer was not looked at in a browser, and the `?dev` instrument was not run on it.**
  See `docs/design/README.md` for what is unread.

## User menu link and radio rows (stage 3)

- **A Vue `to` row draws the application's `RouterLink` as the engine's as-child.** Measured in
  jsdom with a stand-in router link only; not with vue-router and not in a browser.
- **In React `onNavigate` runs before `onSelect`**: the anchor's own click is composed ahead of the
  library's select, and a row `onNavigate` cancelled is selected and closed by the family after it
  (the library skips its own select on a cancelled click). Nothing depends on the order today.
- **The new rows were not looked at in a browser, and the `?dev` instrument was not run on them.**
  The radio rows are `Dropdown`'s and the link rows are the action row's classes on an anchor.

## Notification list unread count (stage 3)

- **`unreadCount` feeds the trigger's badge, its `cap` and its name, and nothing else.** The
  mark-all button stays ungated by a count, as it was (its docblock says why), and the unread
  chip's own `count` is still the consumer's.
- **The development warning for a count that is not a finite number (`NaN`, either infinity)
  fires once per arrival of the value**, not once per instance; a value that stays so does not
  warn again. `null` is read as no count given, with no warning.
- **The phone presentation is not built** (provisional decision).

## Session timings, optional requests and the confirmation at zero (stage 3)

- **The monitor exists twice** (`packages/vue/src/lib/sessionMonitor.ts`,
  `packages/react/src/sessionMonitor.ts`), so every option was added to both, with one suite each.
- **An `alive` answer restarts the clock in the asking tab only.** It writes no activity to
  storage, because the tab saw none; another tab that reached zero asks for itself.
- **A failed confirmation is asked again on the first tick 10 seconds later**, not on a timer of
  its own, so the retry is late by up to one tick.
- **While the confirmation is out the warning stays open at zero**, and "stay signed in" still
  works; an answer that arrives after the clock was restarted is dropped.
- **`SESSION_WARNING_MS` and the other constants keep their values and names**; a consumer who
  passes `warningMs` to the monitor passes it to `SessionDialogs` too, or the bar measures the
  default window. Nothing joins the two.
- **The ended dialog's body slot and its "signed in again" state are built** (stage 3c); this
  bullet said they were not.
- **A confirmation that never settles counts as failed after `confirmTimeoutMs`** (10 s by
  default), read on the one-second tick, so it ends up to a second late; its late answer is
  dropped, even an `expired` one, and the next question 10 seconds later decides.
- **Whether "Sign out now" stays usable while the check is out is the owner's** (rest review F6):
  today both buttons are disabled until the answer, its failure or the timeout.
- **The failed-check line and the two status regions were not heard with a screen reader**; the
  announcement rests on a polite region mounted empty before its words, in jsdom only.
- **The contrast walk's new open state (the ended dialog while signing in) was not run in a
  browser**; the failed-check line has no declared state (it needs a check that ends unanswered).
- **Nothing was looked at in a browser.**

## Rich editor: what the stage 3 opt-ins left open

- **A consumer extension's content is unstyled.** The content styles cover the kit's nodes only;
  what an extension passed through `extensions` renders (a mention, a table, an image) is the
  consumer's to style. Presets for those, and an upload with progress, are not built.
- **`features` and `extensions` are read once.** The schema of a running editor cannot change, so a
  later change of either does nothing; a consumer remounts with a `key`. `features` is read at
  setup (Vue) and at the first render (React), so the toolbar a server renders is the one the
  editor is built with; `extensions` is read when the editor is built.
- **A consumer action cannot be pressed before the editor exists in either suite.** Vue's `mount`
  runs `onMounted` before it returns and React's `render` flushes the build effect, so the guard is
  measured after the editor is destroyed (Vue: a press on the detached button after unmount; React:
  a press after `editor.destroy()`), not before it is built.
- **The new toolbar buttons were not looked at in a browser, and the `?dev` instrument was not run
  on the page.** Their ink and grounds are the six buttons' own.
- **Owner item: the unrestricted editor still keeps a pasted link's own `rel`, `target` and
  `class`.** With no `features` the schema is the kit's, whose link parses `target`, `rel`, `class`
  and `title` from the HTML it is given, and the configured `rel="noreferrer noopener"` and
  `target="_blank"` are only their defaults: `<a target="_blank" rel="opener">` arrives without
  `noopener`, so whatever renders the saved HTML is open to reverse tabnabbing unless it sets the
  pair itself. A list's `start` and `type` and a code block's language class ride through too. The
  restricted editor keeps none of them (a link only its `href`, with the fixed pair). Pinning the
  pair in the default editor changes what it emits for a pasted link, so it waits for the owner.
- **A server allowlist always has to take `p` and `br`.** Paragraphs and hard breaks are the
  schema's spine and no list switches them off; a list's `li` holds a `p`.
- **`features` bounds the kit, not what a consumer adds.** `extensions` can add back a node the
  list left out, and the exposed `editor` can run any command; the docblocks say so.
- **Owner item: "Remove formatting" also removes links.** It is the library's `unsetAllMarks`, so
  every mark goes, the link included, as the spec says; a word processor usually keeps a link.
- **A throwing `isActive` or `isDisabled` breaks the render.** Both are read in render after every
  transaction (Vue: inside the toolbar's computed, so the component; React: the toolbar), and
  neither is caught. Parked: catch and read it as `false`, or say so in `RichEditorAction`.
- **The kit's version is pinned by the schema cases, not by the range.** The peer range is
  `^3.35.1`; each suite asserts the exact nodes, marks and attributes for an empty list, every
  single feature, the full list and no list, so a kit release that widens the schema fails them.
  An attribute a later kit adds is dropped in restricted mode, because restricted mode keeps
  attributes by name.

## Code editor: what the stage 3 opt-ins left open

- **Tab is the browser's unless the consumer binds it.** The family takes no Tab key: a consumer
  who wants Tab to indent passes `keymap.of([indentWithTab])` from `@codemirror/commands` through
  `extensions`, and then owes their users the way out (Escape, then Tab, is the library's own).
  `tabHint="focus"` draws the line that says so, which the caller turns on with the binding.
  `@codemirror/commands` is not a peer.
- **Diagnostics have a prop now.** `diagnostics` (with `diagnosticsList`) draws the marks, the
  underline and the problem list, loading `@codemirror/lint` the first time it is given; a
  consumer's own lint package still goes in through `extensions` or `view`.
- **The text fallback is not drawn on either playground.** A page cannot make a real import fail,
  so the section shows the call; the package suites draw the fallback with a rejected import. Its
  look was not seen in a browser, and the `?dev` instrument did not read it.
- **The playground has one grammar**, so "Switch the grammar" swaps HTML for none rather than for
  a second language. The swap keeping the undo history is measured in the suites with the
  library's own keymap.
- **The new sections were not looked at in a browser, and the `?dev` instrument was not run on
  the page.** The placeholder's ink is the gutter's, which the gate holds; the fallback's grounds
  are gated pairs.
- **Owner item: the text fallback's look ships unseen.** It is a plain field on the page, not the
  code surface; the spec lists the on-surface variant under "Needs a mockup". Someone should look
  once before a consumer does.
- **A fixed or capped box may clip 2px of the editor (not seen in a browser).** The box is
  border-box with a 1px edge and `overflow-hidden`, and the host and the editor take its `height`
  and `max-height` by `inherit`, so they would be 2px taller than its content area and the bottom
  2px of the scroller (and of a horizontal scrollbar) cut. `calc()` cannot go through `inherit`;
  the fix is a flex column on the box, for whoever looks. Parked.
- **`revealLine` on the fallback does not scroll the text area.** The caret moves, but Chromium
  does not scroll a text area to a caret set by `setSelectionRange`, so on a long document the line
  can stay off screen. Parked: a `scrollTop` from the line index and the 1.6 × 13px line height.
- **The least height yields to a `height` or a `maxHeight`.** The box's `min-height` is the
  smallest of `minHeight`, `height` and `maxHeight` given, written as a CSS `min()`; with neither
  of the two it is `minHeight` alone, as before. jsdom folds a `min()` of one unit into a `calc()`,
  so the suites read it with mixed units; no layout was measured. Only lengths go into the
  `min()`: an empty value, `null`, or a keyword such as `height="auto"` or `maxHeight="none"` is
  left out, because one of them made the declaration invalid and the box lost its 320px minimum.
  The keyword test is textual (a bare word is no length), so a value such as `var(--x)` that
  resolves to a keyword still breaks the `min()`. A lone `minHeight="auto"` is dropped too: the
  default 320px minimum applies where it used to be written as `auto` (the initial value, drawn
  the same, but without the 320px).
- **`height="100%"` in a parent of indefinite height ends content-tall.** The percentage is a
  length, so the minimum becomes `min(320px, 100%)`, and in a parent with no definite height both
  the `100%` height and the `100%` inside the `min()` resolve to nothing: the box loses its
  minimum and is as tall as its document. Recorded, not fixed; a parent with a definite height
  (or a flex or grid cell that stretches) gives the percentage something to resolve against.

## Comments: what the stage 3 attachments slot left open

- **Event rows and attachment boxes are drawn by the family since the stage 3 additions**
  (`CommentEventRow`, `CommentAttachments`, `CommentAttachment`; `docs/design/README.md`,
  "Comments: events in the thread and attachment boxes"). An upload's progress inside an
  attachment box is still the consumer's, and nothing measures what a consumer draws in the
  `attachments` slot.
- **The playground's attachments are sample pictures.** The parts quote is the page's transparent
  sticker under the quote's name; the row was not looked at in a browser, and the `?dev`
  instrument was not run on the page.
- **"Draws nothing" is judged on what the slot returns, before anything in it renders.** A thread
  hands its `attachments` slot to every message, and a message draws the row only when the slot
  (Vue, walked by `hasContent`) or the render prop's node (React) holds content, so a comment with
  no files gets no row. A component inside it whose own render is empty still counts as content
  and draws an empty row, in both packages; a consumer decides before the element exists.

## SearchSelect: what the descriptions, groups and tree options leave open

- **A path that does not end with its label breaks label-in-name** (WCAG 2.5.3): the path is the
  row's accessible name, so a voice user who says the visible label is not matched. The docblock
  says a path should end with the label; nothing checks it.
- **No mark before a label and no "unavailable" marker** (M1, M2 in the stage 3 stream E spec) are
  drawn; they need a mockup.
- **The heading of a group is read twice by some screen readers**: it is the group's name through
  `aria-labelledby` and also text inside the group. `ResultWindow` draws the same shape. No screen
  reader was tried.
- **The pages were not looked at in a browser and the `?dev` instrument was not run on them.** The
  two new pairs' figures are the contract gate's, and the instrument cannot drive a CSS hover. A
  chosen row's, and a hovered row's that is not the active one, `--foreground` on `--muted` is the
  neutral tone's entry. **The row under the pointer is no entry**: the pointer makes it the active
  row and `hover:bg-muted` outranks `bg-accent`, so it draws `--accent-foreground` on `--muted`,
  12.18 at worst by hand (graphite dark). A third pair for it is the owner's.
- **No screen reader was tried on the second line or the hint.** A row with either is named by its
  label alone and described by them (`aria-describedby`), as the spec words it. The row never has
  focus: it is reached through the search field's `aria-activedescendant`, and screen readers
  announce the description of an active-descendant option unevenly. Where it is not announced,
  two rows with the same label told apart only by their hint (two parts named alike, by part
  number) sound alike. A screen-reader pass, or the parts in the name, is the owner's.

## SearchSelect: what the type-ahead on the trigger leaves open

- **The list opening and the number of matches are not announced.** The control has no status
  region in either package, so nothing says that the list opened, or how many rows a term left.
  A screen reader is expected to read the search field as it takes the focus, with its name and
  the typed key as its value, and the active row only once the arrows reach one. The gap is older
  than the type-ahead (opening the list by a press or the arrows is as silent, and so is typing
  in the field), but a key that now opens the list and filters it at once makes it more visible.
  A polite status line ("3 results") is the owner's, and it would want a new key in core's
  search select labels and in every catalogue.
- **No screen reader was tried on the type-ahead**, nor a real AltGr or Option keyboard: the
  suites set the modifier state on a synthetic event. A CJK input method's first key arrives as
  `Process` and seeds nothing, which the docblock says; no input method was tried either.

## Combobox: what string ids leave open

- **A generic component's own type names no props for `findComponent`.** `Combobox` (and with it
  `MorphSelect`'s inner field) is generic over its id type in both packages. A Vue test that wrote
  `wrapper.findComponent(Combobox).props('options')` now fails to type-check, because the type of
  a generic SFC gives test-utils nothing to name; `MorphSelect.test.ts` casts the wrapper for the
  props it reads. Run time is unchanged, and a template or JSX call site infers the id type.
- **A generic Vue SFC is no longer a constructor either**, so a consumer's
  `InstanceType<typeof Combobox>` (or `typeof MorphSelect`) stops type-checking, as
  `findComponent` does above. Read from the type, not tried in a consumer; neither family exposes
  anything a template ref would need.
- **The row's DOM id changed form** (from the option's id to its place in the list). It was
  never documented, but a consumer's test that matched it breaks.

## SearchSelect: what the line that says more match leaves open

- **Neither seen in a browser nor heard** (#334): the line under a flipped panel, a line that wraps
  to two rows, the actions pinned under it, and the live region's sentence in VoiceOver or NVDA.
- **The options are drawn anew when the line comes or goes**, because the listbox changes from the
  scrolling list to the box round it. The highlight keeps its option and is scrolled back into
  view; a list the pointer had scrolled with nothing highlighted starts at its top again.
- **The number of options is said only with `moreText`.** A list without it still says nothing
  about how many matched.

## ConfirmDialog: what `pending` leaves open

- **Neither seen in a browser nor heard** (#335): the placeholder giving way to a warning of one or
  of three lines (the panel changes height; two lines is the placeholder's own), and the polite
  region's sentence in VoiceOver or NVDA inside an alert dialog.
- **An answer without a warning is silent.** The placeholder goes and the held button turns live; a
  screen reader hears nothing until the reader moves to the button.
- **The warning is in the page twice once it has landed**: in its band and in the hidden region that
  said it. A screen reader browsing the dialog can meet both.
- **Escape on the held button closes its reason's tooltip first**, and the dialog on the next press,
  in both packages (probed in jsdom), as for any button with a tooltip in a dialog.
- **The families that draw a confirm dialog do not hand `pending` on**; a caller whose question
  needs a lookup draws its own `ConfirmDialog`.

## MorphSelect: what string entry ids leave open

- **`ComponentProps<typeof MorphSelect>` (and of `Combobox`) reads the id type at its constraint**,
  `string | number`, not at the default `number`: TypeScript instantiates a generic function's
  parameter with its constraint there. A React caller who typed a helper that way now sees the
  wider id; `MorphSelectProps` (and `ComboboxProps` from the module) still default to `number`.
- **An inline literal id infers its literal.** `search={async () => [{ id: 7, label }]}` with no
  other source of the id type gives `T = 7`; a search declared apart, or a typed `value`, widens
  it to `number` as before. Nothing breaks, but a callback's parameter is narrower than a reader
  expects.
- **Vue's inner combobox reports its own constraint**, so `MorphSelect.vue` narrows the chosen id
  back to `T` with a cast; the ids it can report are only the ones `search` answered with.

## SelectField: what the one-tag select leaves open

- **A value the options do not hold is mirrored in the React field.** The React engine shows
  nothing for it, so `SelectField` keeps its own copy of the value to know when no option holds
  it and hands the placeholder's words to `SelectValue` as its content. Both packages pin the
  same reading; the plain React composition still shows nothing.
- **The documented test path is exercised with the test library's `fireEvent`, not
  `userEvent`.** Neither package depends on `@testing-library/user-event`, and adding it was out
  of scope. The suites send the pointer down (React) and focus with Enter (Vue), which is what
  `userEvent.click` sends to the engine; a caller with `userEvent` follows the same steps.

## PinField: the single input and autocomplete, what the work did not see

- **No password manager was seen to offer a fill.** The single input is one real `<input>` with
  `autocomplete`, `maxlength`, `inputmode="numeric"` and a password type when masked, named by its
  label, and the suites pin that DOM contract in both packages. Whether a given manager offers to
  fill it, and whether one skips an input drawn at `opacity-0`, was not checked in any browser.
  The same holds for the platform's one-time-code suggestion on the first box of the boxes mode.
- **The focus ring on the current box was not seen.** It is drawn through `peer-focus-visible:`
  variants on the box after the input, which jsdom does not resolve; the suites pin the classes on
  the current box only. The playground page was not looked at in a browser, and the `?dev`
  instrument was not run on it. The boxes use the interactive box's classes, so their grounds and
  edges are the ones already measured for it.
- **The caret is put back at the end on focus, a press, a released key, a selection and after
  each input**, so a digit typed after a press or an arrow appends. The cost is that a middle digit
  cannot be edited in place, and a select-all collapses at once, so a whole code is cleared with
  Backspace, one digit at a time, or replaced by a paste of at least `length` digits (a shorter
  paste appends, and into a full field does nothing). Between an arrow's keydown and its keyup the caret can stand
  mid-code: a digit typed while an arrow is held lands there. The suites drive the events in
  jsdom; no browser was used.
- **The single input's paste, its `w-fit` row and its 16px font were not seen in a browser.** A
  paste is cancelled and its digits appended, so the browser's `maxlength` cut never sees the
  separators; whether iOS Safari still zooms on the `opacity-0` input at `text-base` was not
  checked on a device.
- **Boxes mode with `autocomplete`: a second digit typed into the filled first box spreads.** The
  first box has no `maxlength` then, so a collapsed caret in it and a typed `7` give `47`, which is
  read as a paste and replaces the second box's digit, where with `maxlength="1"` the key did
  nothing. Only with `autocomplete` other than `off`, which is opt-in; parked from the review.
- **An `id` with nothing pointing at it leaves the single input unnamed.** An `id` stands the
  contract's name down, because a `FormField`'s `<label for>` points at it and the family cannot
  see whether such a label exists; a consumer who passes `id` owes the label. Recorded, not built.
- **React `name` is a prop of its own.** The React props are typed for the group `div`, which has
  no `name`, so `PinFieldProps` declares `name` and draws it on the single input only; in Vue a
  `name` attribute falls through, onto the group in the boxes mode.

## ColourPicker: the consumer's palette, what the review parked

- **Arrow keys in a short palette move by ten and clamp.** In a palette of eight, ArrowDown from the
  first swatch lands on the last, because the grid keeps its ten columns. Parked from the review.
- **A palette entry that is not a hex is dropped without a word.** A named colour or an 8-digit
  value is not drawn and nothing warns in development, so a palette that draws seven of eight gives
  no hint why. Parked from the review.

## AddressField: the extra line and the default country, what the review parked

- **Clearing the country of an address that holds only the default country emits nothing.** Both
  the draft and the stored value read as no address, so the stored country stays. Whether that
  edit should emit `null` is the owner's.
- **Clearing a prefilled default country over a stored empty one emits an equal address.** The
  draft is compared with the stored parts as the dialog showed them, so a form is made dirty with
  a value equal to the one it holds. Parked with the item above.
- **The dialog's inputs carry no autofill tokens** (`street-address`, `address-line2`,
  `postal-code`, `country-name`), at the base and on the extra line alike, so a browser's address
  autofill does not reach the dialog. Not requested by the issue; the owner's.

## IconPicker: group ids, what the review parked

- **`remapIconGroups` takes an empty target id.** A mapping value `''` is used (only `undefined`
  falls back), which makes a group with an empty id and an empty heading.
- **The mapping is typed by the built-in group ids.** A consumer who passes their own `icons` with
  ids of their own cannot remap those without a cast, although the function handles them.

## Date fields: typed format, week start and zone

- **Typed ISO is read by default** (owner decision O3, provisional). `DatePicker` and
  `UntilDatePicker` read `2026-03-05` in every format, text that was refused before. It is one
  constant in each package's `DatePicker` (`READ_TYPED_ISO`); `false` there refuses it again.
  `DateRangePicker` reads ISO at either end behind its own `READ_TYPED_ISO`, passed to
  `parseRangeInput` as `iso`; `DateTimePicker` has its own `READ_TYPED_ISO` and `TimePicker` its
  `READ_TYPED_TIMES`, so each family is reverted in one line.
- **The range field reads its own text back for any label.** The words around `{date}` match with
  the template's own spacing: white space where the template writes some, none needed where it
  writes none (`'{date}から'`, `'≥{date}'`), so a catalogue that writes no space beside the date
  gets its shown text read back.
- **ISO typed character by character into a day-first or month-first field is rewritten by the
  mask** at the fourth digit, as any four-digit run is. Pasted ISO reaches the parser intact in
  every format: the mask leaves text alone that holds anything but digits and the format's own
  separator, and in a format that does not start with the year (`DD-MM-YYYY`, `MM-DD-YYYY`, and
  `format="locale"` under a hyphen locale such as `nl-NL`) also text that starts with four digits
  and a hyphen, which the mask itself never writes. Not changed for typing. The same rule leaves
  a day and a month typed together and then a hyphen (`0503-2026` in `DD-MM-YYYY` or
  `MM-DD-YYYY`) as typed, and the parser refuses it; pinned in core's suite.
- **A year-first field does not close a year that starts with a zero.** The mask closes a leading
  year after four digits only when its first digit is not `0`, so `050326` stays as typed and is
  refused, where it read as the year 503. A year below 1000 written out with its separators
  (`0503-02-06`) is still read, as in every format.
- **`format="locale"` follows the runtime's own locale data** (`dateFormatFor` reads
  `Intl.DateTimeFormat#formatToParts`). The suite's figures are Node 24's; a browser with other
  data can give another order for the same tag. A tag the runtime has no data for gives
  `DD.MM.YYYY`, not the order of the machine's own locale, which `Intl` would fall back to.
- **No application-wide default yet** (O5 not taken). The fields read their defaults through the
  private `useDateDefaults()`, which returns the built-in values (`DD.MM.YYYY`, Monday, the
  document's language); no provider sets them.
- **Without its own `locale` a field reads `<html lang>` twice**: the picker as it renders, for
  `format="locale"` and `weekStart="locale"`, and the panel as it mounts, for the names. A language
  set between the two reads gives a format of one language and names of the other.

- **The date-time field does not show its zone** (mockup item M6, not built). A field with
  `time-zone` shows the wall time of that zone with nothing beside it to say which zone it is; the
  application labels it if the zone is not the reader's.
- **A wall time in the spring gap is moved forward**, and the field shows the moved time only after
  the commit: `29.03.2026 02:30` in `Europe/Berlin` emits 03:30 local and the text then reads 03:30.
  An autumn wall time shown twice takes the earlier instant. Both follow `Temporal`'s
  `'compatible'` rule, which is what `Date` does in the runtime's own zone.
- **An unknown zone warns once per field**, in development only, and the field then uses the
  browser's own zone, as it did before it took one. A zone given with `model="wall"` warns and is
  ignored the same way. Neither is an error.
- **`min` and `max` are now the date-time field's own props.** Before, a `min` or `max` attribute
  fell through to the inner text input, where it meant nothing; now it is read in the model's form,
  or as a date alone: `min="2026-01-01"` (the date picker's form) is the start of that day and
  `max` the end of its day (23:59), as wall time in the field's zone, in both models. A bound the
  field cannot read is no bound, with no warning (owner item: a development warning).
- **A year from 1 to 99 is that year in a zone too.** `05.03.0026 14:30` with a `time-zone` emits
  an instant in the year 26, as it did without one; the zone maths no longer goes through
  `Date.UTC`, which reads such a year as 19xx. The plain date field reads the year as given, as it
  always did, so the date and time field keeps it rather than refusing it.
- **A disabled time row draws no hover tint.** The row's tint is `enabled:hover:bg-primary/10`
  in both packages, so a row outside the bounds stays as it is under the pointer.

## Time field: typed forms on Enter and on blur

- **Leaving the field reads what Enter reads** (issue #179, the owner's decision, which settles
  spec decision 42.9): the whole forms, the dotted and comma forms with two minute digits (`14.45`,
  `14,45`), a bare hour (`8`, 08:00) and a one-digit minute (`9:5`, 09:05). The cost, accepted: a
  short form is also what is left of a whole time after a deleted character, so `14:3` of `14:30`
  left behind by a Tab, a click elsewhere or a press on the clock button commits 14:03. Text that
  is no time at all still puts the old time back. `READ_TYPED_TIMES = false` in each package's
  `TimePicker` reads only whole times on Enter and on blur.
- **Enter confirms the field and does not submit its form** when the text would change the time or
  is no time at all (its default is prevented). When the text already stands for the time in force
  (empty for no time, or a whole time equal to it, which typing has committed), Enter is left to
  the browser, so a form whose time field holds its committed value still submits on Enter. The
  date and time field reads its text on Enter by its own path and still lets that Enter submit.

## Data table: row links, columns, the footer and the row menu

- **The footer's ground is measured by hand, not by the gate.** The footer is the shipped
  `TableFooter`, `bg-muted/50`, which the contract has no entry for. Read with
  `packages/tokens/src/contrast.ts` (`wash` of `--muted` at 50% over the ground, in sRGB as the
  browser composites), in the order kingfisher light, kingfisher dark, graphite light, graphite
  dark, noix light, noix dark: the pager's range text, `--muted-foreground`, reads **4.53 6.85
  5.37 7.03 5.33 7.52** over the page and **4.53 6.36 5.37 6.70 5.33 7.07** over a card, so
  kingfisher light keeps 0.03 over 4.5. The pager's outline buttons draw their own fill (the page
  in light, `--input` at 30% over the footer in dark), and their `--foreground` ink reads **19.79
  15.24 17.80 12.48 17.39 12.73** over the page and **19.79 13.93 17.80 12.00 17.39 12.00** over a
  card. Not seen in a browser.
- **The pager's show-all limit hint reads under 4.5 over the footer.** The hint draws its own
  `bg-muted/40` wash under `--muted-foreground`, and in the footer that wash lies on the footer's
  `bg-muted/50`. Read with `contrast.ts` the same way (the 40% wash over the 50% wash over the
  ground), in the same order: **4.46 6.43 5.27 6.70 5.23 7.13** over the page and **4.46 6.14
  5.27 6.53 5.23 6.89** over a card, so kingfisher light is **under 4.5** on both grounds. Nothing
  the family already draws clears it there without changing the footer's look: the remedy is the
  spec's ground B of owner decision 2 (the row without the wash), which puts the range text on the
  gated page and card pairs (4.73 at worst) and the hint back on its ordinary wash (**4.57 7.04
  5.41 7.20 5.34 7.69** over the page, **4.57 6.50 5.41 6.80 5.34 7.21** over a card). The ground
  is the owner's decision, so the figure is recorded and the footer is unchanged.
- **A row that is gone when a dialog closes is not followed.** An action that opens a dialog hands
  it the row (or the kebab) to return to; when that row has left the table by the time the dialog
  closes, focus falls to the document. **Repair:** the table's "where focus goes" rule for a row
  that leaves, extended to a hold that outlives its menu.
- **The keyboard-raised menu is seen only in jsdom.** The row menu does not rest on any one
  thing a platform sends. The keydown of the `ContextMenu` key or Shift+F10 on a focused row opens
  the menu at the row, cancels the key, and holds the next `contextmenu` (`holdKeyContextmenu` in
  core): the one the platform raises for the same press, on the keydown or on the keyup and
  wherever focus has gone meanwhile, is cancelled in the capture phase and opens nothing a second
  time. The hold ends at the first of: that event, the next `pointerdown`, 250 ms after the first
  keyup that follows the key, or 5 s after the key; the clock is one-shot, so a later keyup never
  extends it. A document keeps one, and a table that unmounts meanwhile leaves it to end so.
  **What it can still cancel elsewhere on the page**, in this exact sequence: (1) on a focused row
  of a `rowActivatable` table with `rowActions`, the ContextMenu key or Shift+F10 opens the menu
  and arms the hold; (2) the platform raises no `contextmenu` for that press (the cancelled keydown
  suppresses it, or the platform has none for the key, as on macOS); (3) no pointer press follows;
  (4) a `contextmenu` that no `pointerdown` precedes arrives anywhere in the document within
  250 ms of the first keyup, or within 5 s of the key when no keyup reached the document (focus
  left the window mid-press). That event is cancelled and stopped at the document, whatever it was
  for: a text field's native menu, another component's own context menu, another table's row menu.
  Such events exist: the ContextMenu key or Shift+F10 on another element, a script's dispatched
  `contextmenu`, a chorded right press while another button is down (which sends `pointermove`,
  not `pointerdown`). Unmounting the table does not change it. A pointer right-click is never
  cancelled, since its own `pointerdown` ends the hold first. A `contextmenu` whose point lies
  outside the row's box is taken as raised from the
  keyboard and opens at the row (`rowMenuPoint`); one inside it opens at the pointer; a row with
  no box keeps the point. A table without row actions cancels neither the key nor the browser's
  menu. Each case is pinned in both suites with synthetic events. **No real browser and no
  Windows Menu key was tried**: which events a platform raises, in what order and at what point,
  is read from no machine. A keyboard `contextmenu` that arrives more than 250 ms after the
  keyup would show the browser's menu over the row's; one raised at a point inside the row with
  no keydown before it (a key on a cut cell's text, which is a tab stop of its own) opens at that
  point.
- **Touch.** Where a long press raises `contextmenu`, it raises no secondary-button
  `pointerdown` first, so the selection rule (which reads the selection at that press) does not
  apply and the row's menu opens even over a word the press selected. The kebab is the other touch
  path to the row menu. Not tried on a touch device.
- **Truncation's layout was not seen in a browser.** `truncate` is pinned with stubbed widths:
  the cut cell's tab stop, its outset focus ring, its tooltip and the hidden name. The `max-w-0`
  cell, the `width: 100%` head and the ellipsis were not looked at, in either table mode or at
  phone width; the controller looks at it at the merge. Unknown until then: whether a `width`
  under the header's own minimum is ignored, what two truncated columns without a `width` do to
  each other, what `width: 100%` does to the `w-px` columns, and whether `minWidth` on a `th`
  holds in Safari. The React family keeps one observer per cut cell, as its description list
  does, built once for the cell's element and not on a re-render (pinned); the Vue family keeps
  one per table.
- **Every cut cell is a tab stop.** Spec 40.3.4 makes a cut cell's text a tab stop while it is
  cut, so a long table with a truncated column adds one stop per cut row beside
  `rowActivatable`'s one stop for the table. Kept as the spec decided; whether a long table should
  have them is the owner's.
- **The row menu is not a declared open state of the data-table page.** Its panel is the
  `MenuContent` the row-actions page opens and measures; the data-table page's `?dev` walk does not
  open it.
- **No built-in "Open in new tab" or "Copy link" row actions for a table with `rowHref`.** Issue
  40 asks for them as an option ("Optionally, ..."), after the link kind, which shipped
  (`RowLinkAction`, and `Dropdown`'s `link` item). They are left out: a row link is a real anchor,
  so the browser's own menu already opens it in a new tab and copies it, and a caller who wants the
  two rows in the kebab builds them today from `rowHref` (a `RowLinkAction` with `target: '_blank'`
  and a command that calls the clipboard). Built in, they would add two strings to the label
  contract in both catalogues and a clipboard path with a failure to say, for a convenience.
  Owner note: build them as an opt-in prop (off by default, markup unchanged) if a consumer asks
  for more than the issue does.

## LineChart: what the work did not see

- **Not seen in a browser.** The work was done without one: the canvas drawing (the gap, the ringed
  point, the dashes, the threshold band and label, a threshold's dotted and solid styles, the
  crosshair and its points), the readout's position and the legend's swatches are read from the code
  and the suites' stand-ins, which record what chart.js is handed and what the plugins ask a fake
  context to draw.
- **The pointer path is not tested.** `pointermove` asks chart.js's x scale for the value under the
  pointer and snaps to `nearestIndex`; the suites drive the crosshair by keys only.
- **Inside a `Card` the plot's outset focus ring is clipped** by the card's `overflow-hidden`
  (invariant 10's ancestor); the playground passes `overflow-visible` on the card.
- **A warning or danger threshold label with no band** sits on the bare card, which no pair measures
  (a muted label is `--muted-foreground` plain on a card, which is an entry). For a label on its own
  band the washed pairs are the worst case, because the wash lowers the ground's contrast with the
  ink in both modes; that stops holding once close thresholds move a label (below), which can then
  sit on another threshold's band, or on two or more bands laid over one another, and no contract
  entry measures a label on another tone's wash or on a double wash.
- **A threshold is in neither the legend nor the chart's description**, so a label that close
  thresholds leave no room for is said nowhere. The plugin places every label before it writes one,
  a danger label before a warning one, a warning label before a muted one, and then in the given
  order: the first label of the lowest rank keeps its place, and every later one, a second danger
  label included, tries the other side of its line and then moves along the axis past the labels it
  meets. A label that fits nowhere inside the plot is not written, though its line and band are. Two
  11px labels fit a plot of ordinary height, so leaving one out takes a plot only a few labels high.
  A lone label whose line leaves it room on neither side is pulled inside the plot, where it was
  written across the plot's edge before, and in a plot lower than one label it is not written.
- **A moved label can sit far from its line, and in the reverse order of the lines.** Moving along
  the axis takes a label past every label it meets, so it can land below other thresholds' lines
  with nothing tying it to its own but its ink, which two thresholds of one tone share. Three
  warning thresholds at 80, 85 and 90 on a 0 to 100 axis in a 120px plot, each with its band
  above, write the 80 label beside its line and the 85 and 90 labels below the 80 line, the 90
  one about 27px from its own: read from the top, the labels say 80, 85, 90 where the lines are
  90, 85, 80. The label carries the threshold's words, so the order is readable, but nothing on
  the plot joins a label to its line. Read from the plugin's output in a probe, not seen in a
  browser.
- **The series roles against the page in dark are not measured** (owner decision O11): the `series`
  entry has one ground, `--card`. A chart with `ground="--background"` in dark is unmeasured.
- **A role a caller names** for a series is theirs to measure, as the sparkline's.
- **Week ticks start on a Monday** (ISO 8601), whatever the locale; the date fields' week start is
  not read, because that lives behind the date door.
- **Touch size**: the legend buttons are about 24px tall at the normal size, the mockup's size; at
  the touch size they are at least 48px (stage 4, "Touch size: the parts it does not reach").
- **Closed on 2026-12-25: the hidden legend button under hover** (`--muted-foreground` on
  `--muted`, `LEGEND_BUTTON`) read 4.34 in kingfisher light, the badge's parked `neutral` pairing.
  The owner's palette decision darkened that theme's light ink, and it reads 5.05 at worst.
- **The plot is `role="img"` with arrow keys**, which a screen reader in browse mode keeps for itself;
  nothing says the keys are there. An owner item (spec C8), not changed in the fix wave.
- **The eleventh series is the sixth again**: five colours, solid then dashed, then the same ten over.
- **Summer time's last night**: hourly ticks read 00, 01, 02, 03 over five hours, and the two 02:30s
  read alike in the readout and the status line.
- **No step above a year**, and `autoSkip` is off: a 30-year window prints 30 tick labels.
- **An unknown `timeZone` throws** a `RangeError` from the render, as `Intl.DateTimeFormat` does.
- **Unsorted timestamps are not sorted**: the docblock asks for ascending ones; out of order gives a
  reversed window with no ticks.
- **The readout is placed on a crosshair move only**: after a resize it is stale until the next move.
- **A range band over a threshold's band, and two range bands that overlap, are measured by
  nothing** (stage 19, T3): each is a wash over a wash, which an indicator's bare `against` cannot
  spell. By hand on the approved page, a 14% band over an 8% warning band reads 1.27-1.75 against
  the card, a little above the band alone, so neither hides the other; two bands overlapping are
  drawn and not measured. The lines and labels drawn over them keep the card by their casing and
  plates, which is what the `series` entry and the label pairs measure.
- **A range band was not seen in a browser.** Its shape (along the high, back along the low, a gap
  in either ending it, a low above its high drawn between the two) is read from the plugin's calls
  to a fake context in the suites, not from a canvas.
- **A timestamp alone between gaps takes no band**, as the approved page's drawing does: a band
  needs two places in a row with both a low and a high. Its value still draws its point, and the
  readout writes its range there when the series draws a band elsewhere; a range with no two such
  places in a row is not drawn at all, and the readout, the status line, the summary, the legend
  and the casing take no notice of it.
- **A range in a caller's `role`** is theirs to measure, as the area's is; past the fifth series a
  range is drawn only with one.

## SegmentedBar: what the work did not see

- **The steps are not gated.** `palette="steps"` draws `--primary` mixed with `--card` in oklab,
  which `src/contrast.ts` refuses (a `color-mix()`), so the figures were taken by hand with the
  gate's own maths over the oklab mix, against the card, in house order (kingfisher light,
  kingfisher dark, graphite light, graphite dark, noix light, noix dark):

  ```
  100%  9.34 12.12 9.65 6.46 5.79 7.51
   80%  5.55  7.72 5.75 4.49 3.82 5.08
   65%  3.83  5.30 3.89 3.33 2.87 3.68   (noix light under 3:1)
   50%  2.69  3.52 2.73 2.48 2.19 2.66   (under 3:1 in five of six)
   35%  1.94  2.27 1.96 1.82 1.71 1.90   (under 3:1 everywhere)
  ```

  Neighbouring steps are 1.28 to 1.68 apart, so only the 2px gaps keep them apart. The mockup's
  figures (65%: 3.68 5.71 3.67 3.52 2.92 3.89) are the same steps mixed in sRGB, the gate's `wash`;
  the shipped class mixes in oklab, which is what a browser paints, and differs by up to 0.4. The
  docblock says the legend carries every value.

- **The series roles against the page in dark are not measured** (owner decision O11): the `series`
  entry has one ground, `--card`. A bar on the page in dark is unmeasured.
- **A role a caller names** for a segment is theirs to measure.
- **Not seen in a browser.** The 4px minimum, the rounded ends, the gaps and the legend grid are read
  from the class strings and the suites; no browser has painted them, and the `?dev` instrument was
  not run on the pages.
- **The series entry names no family.** The plan asked for this family in the series entry's site,
  and the `series` entry has no `site` field; the schema was not changed for it.
- **Equal parts can read unequal shares**, a tenth apart (`[1, 1, 1]` is 33.4, 33.3, 33.3): the
  largest remainder's result, kept. The floor of a tenth for a drawn part is a fix-wave ruling.
- **Many parts overflow the track**: each keeps its 4px and its 2px gap and cannot shrink.
- **The playground pages pass `locale="en"`** so their suites read "0.6%" on any runner; that suite
  could not fail on an English runner before the change.
- **A neutral part's stripes are not measured.** The hatch is a `repeating-linear-gradient` of
  `--muted-foreground` at 35%, which the gate cannot read, so neither the stripes against the ground
  nor the ring's inner side against its own stripes has a figure. The enforced ring against the
  ground (`--muted-foreground` against the page, a card and a popover, 4.74 at worst) carries the
  part; the stripes only say it is not a filled share.
- **A toned part's use of the status dot's classes is not compared by `parity:check`**, which does
  not follow a constant from another directory; each package's suite pins the fills, the hatch, the
  ring and the swatch.
- **The toned parts were not seen in a browser** either: the suites compile their classes, and no
  browser has painted the hatch or the ring on a rounded end.

## Pointer drag engine: what jsdom cannot show

`createPointerDrag` in core (ADR 0028) is held by `pointerDrag.test.ts` with synthetic pointer
events, injected rects and scrollers and fake timers. jsdom has no layout, no pointer capture, no
scrolling and no compositor, so none of the following has been seen, and the first family that
wires the engine owes a look in a real browser:

- **The guard on a real finger.** That the root `guard()`'s cancelled `touchmove` stops the page
  scrolling under a dragging finger in Safari on iOS and Chrome on Android, and that a finger
  moved before 250 ms scrolls the list (the browser's `pointercancel` is faked in the suite).
- **The capture.** That a mouse drag keeps reporting after the pointer leaves the window; that a
  capture taken at the drag's begin, after a finger's implicit capture on a child of the handle,
  reports a lost capture at that child only (ignored); and that a click on a link or a button
  inside a handle pressed and not dragged reaches it (no capture is taken before the drag).
- **The click after a release.** That the one click a release fires is the one swallowed in every
  browser, wherever it is dispatched; the engine swallows the next click in the capture phase, or
  none after a zero-delay timer.
- **The long press.** Whether the guard's `contextmenu` cancel is enough to keep the callout off a
  handle on iOS, or a family also needs `[-webkit-touch-callout:none]`.
- **Auto-scroll's feel.** The speed (960 px/s at the edge, linear over 40px) is the default, not
  a measured choice.
- **Right-to-left.** The index for a horizontal flow is reversed when the container's direction is
  `rtl`; that it matches what a reader sees has not been looked at.
- **A slot that pushes items.** Rects are measured when the drag starts and on a scroll or a
  resize, so a board's slot that moves the cards after it puts the measured rects off the drawn
  ones until the next re-measure.

Parked from the branch review, one line each:

- **A tap's click on touch.** The click swallower lasts one task, a mouse's timing; whether a held
  press lifted unmoved fires a click after `touchend` that lands (a drop, then a lift) wants a device.
- **Nested scrollers.** Auto-scroll drives one scroller per axis; a panel inside a scrolling page
  does not hand over to the page when the pointer is at the viewport's edge and not the panel's.
- **Virtualised lists.** `index` and a `null` `before` are of the rendered items; not served.
- **The guard's cost.** Its non-passive `touchmove` makes every touch in the root ask the main
  thread before it scrolls, dragging or not.
- **The touch hold's travel.** Travel under 4px during the 250 ms hold is discarded, so the copy's
  `translate` jumps by up to 4px on the first move; cosmetic.
- **ADR number.** Another stream took 0027 as well; this engine's record is 0028.

No playground page demonstrates the engine: the playgrounds' "Patterns" area holds whole
application pages, not foundations, so a demonstration is a page of its own in both playgrounds
rather than a small change, and the first family that wires the engine is its demonstration.

## DiffView

- **The gutter on the two washes is not a contract entry** (owner decision O7). An indicator's
  ground is a bare role, and the line numbers are 55% of the code ink on a 10% wash of
  `--destructive` or `--success` over the code surface. Measured with `wash` and `contrastRatio`
  from `packages/tokens/src/contrast.ts`, the ground being `wash(role, --code-surface, 0.1)` and the
  ink `wash(--code-foreground, ground, 0.55)`, read from each theme with `rawDeclarations` and
  `resolveDeclaration` (`css.ts`), in the order kingfisher light, kingfisher dark, graphite light,
  graphite dark, noix light, noix dark: **5.76 5.50 5.05 4.80 5.14 4.87** on the danger wash and
  **5.67 5.35 4.93 4.63 5.03 4.74** on the success wash, all over 4.5, graphite dark the thinnest
  (4.63). A theme that deepens either role, or a wash share over 10%, would take it under 4.5 with
  no gate to say so (at 15% the success figure is 4.32 in graphite dark). Closing it is an
  indicator ground with a wash of its own, a schema change in the tokens package.
- **An approximate diff is correct but not shortest.** Past the distance bound (`maxLines`), past the
  work bound (twenty-five million search steps), or when the lines one side cannot match already
  pass the distance, the region between the common start and end is one removal and one addition,
  and a note above the surface says the comparison was simplified. A new, deleted or fully replaced
  file (no changed line has a counterpart) is never simplified: its two blocks are the shortest
  script, so no search runs. Where the work bound bites, measured in Node on 50 000 lines a side
  with every nth line changed: at the earlier five million steps the fallback started between
  2 942 and 3 126 changed lines (every 34th line against every 32nd), where the exact search took
  0.08 to 0.47 s here (the scoped re-review: 158 ms at every 30th); at twenty-five million it starts
  between 6 668 and 7 144 (every 15th against every 14th, pinned in the core suite), where the exact
  search took 0.2 to 0.6 s, at a load average of 75 to 120. A search that spends the whole budget
  gives up after 0.2 to 0.3 s on the three costliest texts the review timed (every fifth line
  changed, five repeating lines, one text reversed), against 0.06 to 0.12 s at five million. The
  figure is an owner item. A phone is slower; nothing is asynchronous, so that time is a stall of
  the tab on mount and on every new text.
- **No word-level highlight** inside a changed line (not proposed; needs a mockup).
- **The split fallback is measured, not a container query.** It reads the root's width from a
  `ResizeObserver` after mount and draws unified below 40rem of the document's font size; before
  the first report, and with no observer, it draws the reader's choice.
- **The split panes scroll as one.** Both halves are in one scroller and one grid row, so they move
  together sideways; a very long line on one side widens both halves.
- **A prepared diff's malformed header** is drawn as the hunk's header text and the lines under it
  as context without numbers. `parseUnifiedDiff` reports the line in `errors`; the component does
  not show the error.
- **The diff view pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The figures are the contract gate's and the hand measurement above. The 48 000-line demo
  was not timed in a browser. The core suite holds a 140 000-line new file and a 70 000-line
  replacement (past the argument cap a spread hit) and the three costly texts, with no wall-clock
  assertion.
- **The fold row's hover ground is not an entry**: a 14% band of the code ink under the code ink
  (`DIFF_FOLD`), 9.50 at worst by hand (graphite). The band at 8% is the gated pair.
- **In light themes the two washes are not told apart by fill**: 1.04 to 1.09 off the surface and
  1.03 to 1.05 from each other. The marker and its hidden word carry the change; the fill is no cue
  there, not a weak one (owner item 5 of the review).
- **A prepared diff that is not a diff draws "No changes"** (`'not a diff'`, `''`, "Binary files
  differ"), and the file headers of a multi-file diff are skipped, so hunks of different files
  follow each other with nothing between them and line numbers restart without a reason on screen.
- **Line endings are normalised**: a CRLF file against its LF copy, and a lost final newline, are
  "No changes" (`git diff` shows them), and a lone `\r` inside a prepared diff's line cuts it in two.
- **The narrow fallback's first frame is split**: `wide` starts `true`, so on a narrow root the first
  frame (and any server render) is split until the observer reports; the flip swaps the body, so a
  focused fold row loses focus to `body` and `scrollTop` is kept against a body of another height.
  Not seen in a browser.
- **No direction on the surface**: nothing sets `dir`, so in an RTL document the grid mirrors and
  code punctuation is reordered, as in the shipped code families.
- **Copy from the surface was not checked in a browser**: hunk headers and fold labels land in a
  copied range, a split selection interleaves old and new lines, and whether an empty line survives
  as a blank line is not known.
- **React's handler order for the diff view has no suite**; only the Vue `handlerOrder.test.ts` row.

## LogViewer

- **A caller-drawn line taller than one line breaks the window.** The arithmetic takes a line as
  20px and a heading as 36px (its `h-7` and its margins); a `line` slot or render prop that wraps
  or grows puts every row after it at the wrong offset above 2 000 lines. Nothing measures it.
- **A windowed log is read only in its window.** Above 2 000 lines a screen reader reads the rows
  that are mounted; search, copy all and download read the data.
- **Headings do not fold** (not in this slice).
- **React draws every row again when `line` changes identity.** The rows are memoised on their
  props, and the render prop is one of them; a caller that passes an inline function each render
  loses the append-only saving. The Vue rows are memoised on what they show and do not re-render
  for a new slot function.
- **The follow and scroll logic was tested on stubbed geometry**, in jsdom, which lays nothing out:
  the 4px tail tolerance, the scroll event a programmatic scroll fires, and `scrollIntoView` on the
  current hit were not exercised in a browser. The log viewer pages were not looked at in a
  browser, and the `?dev` instrument was not run on them.
- **Every append is a pass over the whole array**: the heights, the prefix sums and the time column
  are rebuilt for each new length (the texts only while a query is in the field). Incremental sums
  are not built, the family holds no cap on lines, and the suites exercise 3 000 (the playground
  20 000).
- **`live="polite"` reads out the window and the search**: above 2 000 lines the rows the window
  mounts as the reader scrolls are announced, and a query rewrites every hit line in the region.
  Opt-in and documented; not turned off while windowed.
- **A Vue `line` slot is drawn again only for its line**: the rows are `v-memo`'d on the line, its
  hits and the display props, so a slot that reads caller state keeps its first drawing.
- **Following is decided from the position, 4px from the tail and 1px from where the family last
  put the view**, read at every scroll event and, at an append, before its lines are drawn (Vue in
  a pre-flush watcher, React during the render, ahead of the commit): a reader's scroll of a pixel
  or less is not seen as leaving, a reader up to 4px off the tail is put back on it, and a view the
  browser clamped when the viewport grew keeps following.
- **Smooth scrolling pauses following**, in both packages: with `scroll-behavior: smooth` on the
  scroller (a consumer's rule) the family's own scroll to the tail is still in flight at the next
  scroll event or append, so it reads as the reader leaving (probed by the scoped re-review; the
  code before the fix wave had the same weakness). Not tried in a browser, and not fixed.
- **A controlled `follow` the parent does not update keeps following**: the family asks for
  `false` at a reader's scroll or at an append, and keeps to the tail until the prop changes.
- **The revoke delay of a download is 40 s**; whether Safari and Firefox keep a download of a large
  blob that long was not checked in a browser.
- **A tone ink on a hit is never drawn**: inside a hit the text takes the code ink, so a warning
  line's hit loses its tone for the length of the hit (`--syntax-comment` would read 3.19 on the
  band).

## JsonViewer

- **A document unfolded in full is not windowed.** A folded subtree is not mounted, and nothing
  else is held back: unfolding the playground's 2 000-part stock list mounts about 10 000 lines.
  The first frame was not timed in a browser, so the line count at which it passes 100 ms is not
  known; the page starts that document folded at depth 1.
- **The controls are 20px**, under the 24px of WCAG 2.2's target size (2.5.8); whether its spacing
  exception holds between the fold button and the two copy buttons was not measured.
- **A folded subtree is walked for the mask check.** So that no line above a masked value offers
  Copy value, `jsonLines` walks a folded node's children and calls `isMasked` on them, without
  drawing them; on a large folded document that is a walk of the whole value on every render.
- **Copy value of a large node is computed on the press**, through the copy family's `getValue`;
  `jsonText` writes a `bigint` as its digits, which `JSON.parse` reads back as a number.
- **Values `JSON.stringify` unwraps are drawn as objects**: `new Number(5)` draws `{}`,
  `new String('ab')` draws `{"0": "a", "1": "b"}`; and a number past the safe range shows the digits
  `JSON.parse` kept, not the ones the text had.
- **Two tooltips and two live regions per line**: each copy button is a `Tooltip`, a `Button` and a
  `role="status"` span, so the large page unfolded mounts about 20 000 of each; untimed. Counted by
  the scoped re-review: a 5 001-line document (1 249 objects of two keys) unfolded has **8 751 tab
  stops** (the region, 1 251 folds and 7 499 copy buttons) and **7 499 status regions**; folded at
  depth 1 it has 8 tab stops. Its mount took 23.6 s in jsdom on a loaded machine. The visible copy
  buttons are an owner item.
- **A shared, non-cyclic subtree is walked once per reference**, also when folded: `[d, d]` nested
  22 times walks four million nodes per render (`JSON.stringify` has the same shape). A `WeakMap` of
  visited nodes would close it.
- **A key named `*` cannot be masked alone**: `formatJsonPath` writes it `["*"]`, which
  `parseJsonPath` reads as the wildcard, so the mask covers its siblings too (towards hiding).
- **The JSON viewer pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The colours are entries already; the figures are the contract gate's.

## MultiSelect: what the first cut leaves open

- **The pages were not looked at in a browser and the `?dev` instrument was not run on them.** The
  three new indicators are the contract gate's figures; the page declares one open state (the list
  open, a described row highlighted by pointer) and it was driven in jsdom only.
- **No screen reader was tried.** The chips are a `display: contents` list named by a hidden line;
  some engines drop a list's role with `display: contents`. The announcements (added, removed, the
  limit) go to a polite live region inside the root and were read from the DOM, not heard.
- **The fold is by count only** (`maxVisible`); the fold by measured width (OD12) is not built.
- **The positioning code is a third copy** of `SearchSelect`'s, per package (a fourth with the tag
  input), about 40 lines with the measured shift under a transformed ancestor. It holds no class
  string, so the parity reason for keeping row strings out of `lib/` does not bind it. **Repair:**
  a shared position hook in each package's `lib/`.
- **The option box on a row under the pointer is read against nothing.** `hover:bg-muted` outranks
  `bg-accent`, so there the box sits on `--muted`. By the gate's maths, in house order: the empty
  box 4.34 5.83 5.13 6.21 5.09 6.56, the ticked box 8.56 10.22 8.84 5.58 5.32 6.47 (the review's
  figures, not re-derived here); all clear 3:1. **Repair:** the ticked box joins the `--primary`
  against `--muted` entry's site, and the empty box joins the `--muted-foreground` against
  `--muted` entry's, which the command palette's icon tile brought to `main` before this family
  was merged.
- **Many options cost a render of every row per highlight move.** The ticked check is a `Set` now;
  in jsdom, 2 000 grouped options with 300 chosen opened in 1 822 ms against `SearchSelect`'s
  246 ms on the same options (the review's probe, before the `Set`). Not measured in a browser.
- **`name` and native `required` land on the query input** (the docblock says so): `name` posts
  the query, never the chosen values, and `required` checks the query. Whether the field draws a
  hidden input per value, and what native `required` should mean for it, is the owner's.
- **The fold toggle's changing name and the `display: contents` chip list** are the runner's
  rulings and were not tried with a screen reader.
- **The `--muted-foreground` against `--popover` indicator was already `main`'s** (the dialog's
  field edge) when this family was merged, so the merge added this family's site to that entry
  rather than a second entry; the stage 3 spec lists it for the sortable list too, which adds a site
  to the same entry, not an entry.
- **The React `SearchSelect`, `MultiSelect` and `TagInput` hold a window listener while the list is
  open** (`lib/useEscapeGuard.ts`, capture phase): an Escape aimed inside the root is cancelled and
  closes the list, so the `Dialog` around it stays; propagation is not stopped (a document listener
  still hears the key, cancelled), an Escape outside the root and every other key pass untouched,
  and with the list shut the listener takes no fresh Escape, only the repeats of one it took while
  the key is held (the search field's fold, at its merge). The cost: a consumer's `onKeyDown` sees
  it cancelled.

## TagInput: what the first cut leaves open

- **The pages were not looked at in a browser and the `?dev` instrument was not run on them.**
  The new indicator's figures are the gate's; the page's one open state (the suggestions open, a
  row highlighted by pointer) was driven in jsdom only.
- **No screen reader was tried**, on the announcements, the status line or the locked chip's
  reason, and the paste path was tested with a synthetic clipboard only.
- **The duplicate's ring is drawn on the chip through a class**, so a later change to the chip's
  own ring would meet it; nothing but the suite pins the two together.
- **The panel's positioning is a fourth copy** of `SearchSelect`'s, per package.
- **An input method's composition** is held in both packages by `isComposing`, `keyCode` 229 and
  the task of the `compositionend`, and pinned with synthetic composition events only; no real
  input method was tried, in any browser.
- **`name` posts the uncommitted text, never the tags**: every attribute lands on the input. The
  docblock says so; whether the field draws a hidden input per tag is the owner's.
- **The duplicate check folds case with `toLowerCase()` only**: `ß` and `SS`, a Turkish dotted
  `İ` and `i`, and a precomposed `é` against `e` with a combining accent are different tags.
  `normalise` is where a caller folds further; whether the family compares NFC forms is the
  owner's.
- **The foot line under a highlighted suggestion** still says Enter adds the text as typed, while
  Enter picks the suggestion, as the page draws it; it is outside the listbox and tied to nothing,
  so a screen reader never hears it. Leave, reword or hide it then: the owner's.
- **The duplicate's ring is not drawn under reduced motion**, as specified; the status line is then
  the only cue for which chip is meant. The owner may want the ring regardless.
- **A paste ignores the caret and the selection**: it is appended to the text, never spliced in.
- **A chip is keyed by its tag**, so a value the caller hands in with a repeat draws duplicate keys.
- **Text after a refused part is dropped on the input path** (a separator inserted mid-text).
- **The arrows between the chips' buttons follow DOM order**, so in a right-to-left page ArrowLeft
  moves to the right.
- **The read-only input while a commit waits was tried in jsdom only.** That it keeps an input
  method's composition, a dragged-in text and a paste from the context menu out of the text was not
  seen in a browser.
- **Ctrl or Meta with Enter while a commit waits submits the surrounding form.** Only a plain Enter
  is cancelled while the field is busy, so a form around it is sent with the change still waiting;
  whether the field holds that key too is the owner's.

## Timeline

- **The busy "Load older activity" has no spinner.** `loadingMore` sets `disabled` and
  `aria-busy="true"`; a spinner waits for `Button`'s `loading` (issue 50), which is not decided.
- **The focus is kept by the family, because `disabled` drops it.** The button remembers whether it
  held the focus when it was pressed; when the entries grow and the focus is on the button, on the
  body or on the root, it is put back on the button, or, with the last page, on the first new
  entry's first focusable part, else on the root. Measured in jsdom only, not in a browser.
- **The composite with the comment thread is not drawn.** `TimelineEntry` renders one entry as a
  `div` for a thread's event slot; the base had no such slot, so neither playground shows the pair,
  and the rhythm of a compact row between two messages needs a mockup.
- **After the merge the timeline takes `Button` `loading`**, which keeps the focus, and the focus
  hand-over above (`buttonHeldFocus`, the `dropped` branch, whose main path no test reaches) goes.
- **"Today" is the moment the timeline was set up** when `now` is not given: a page left open past
  midnight keeps "Today" over yesterday's entries, and an entry arriving after midnight opens a
  group headed with the long date above it. Only a new `now` prop moves it; a re-render does not.
  The times themselves tick on the relative time's shared clock. The owner's decision.
- **The comfortable line wraps as two blocks**, the actor and then the whole action, where the
  page fills the first line with the action's words; parked until a narrow column is looked at.
- **The no-glyph marker's 6px dot sits on its own tone's wash and is not measured.** It is
  decoration and hidden from assistive technology; no entry records it.
- **The playground draws its glyphs as path data of its own.** The package's icons are internal, so
  the example and the pages pass inline SVG through `icon`.
- **The timeline pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The figures are the contract gate's and the measuring script's.

## StatusDot

- **`--primary` against the sidebar reads 5.51 at worst** (noix light), enforced at 3:1. The plan
  expected no figure for it; the gate measures it now. Under an accent set `--primary` is rebound
  and nothing measures those bindings against the column (the same hole as `--accent-base`).
- **The fine state's word is not on screen.** A sighted reader tells fine from unknown by the
  filled dot against the ring and by the missing word, which is a shape and an absence, not a word.
- **No change is announced.** A caller who wants "Server down" spoken raises a toast or a live
  region of its own.
- **Only the page, a card and the sidebar are measured.** A host may put the dot on a popover in
  dark, a hovered table row, `--sidebar-accent` or the code surface, where nothing measures it
  (graphite light reads `--destructive` 2.55 and `--primary` 1.74 on the code surface).
- **Every item is a `Tooltip`, titled or not**, so an untitled item carries the engine's trigger
  attributes and mounts far slower than a plain span (jsdom: 500 in 2.5 s against 31 ms). Parked
  until a table column of dots exists; a private item wrapped only when titled is the fix.
- **The tooltip describes an item that is not a control.** With `title` the item takes
  `tabindex="0"` so the detail is reachable by keyboard; a screen reader meets a focusable span.
- **The status dot pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The figures are the contract gate's.
- **A colour tone's dot is measured by its derivation alone** (2026-12-22). Its mark is held to 3:1
  against the five grounds of the shipped themes when it is derived, and the readings are the
  consumer's; no entry and no playground walk measures it, and the legend on the status dot pages
  was not looked at in a browser. Over a host the five grounds do not name (a hovered row, the code
  surface) nothing measures it, as for the semantic dots.
- **A Vue colour dot with no label is said, not refused** (2026-12-22). The React type requires
  `label` beside a colour tone except on `decorative`; the Vue props cannot type that union, so the
  dot is drawn with no name and a development warning says so, once per dot and only once it is
  mounted, so a server render says nothing.
- **React's `StatusDotProps` is a wider union** (2026-12-22). A caller who builds the props as
  `Partial<StatusDotProps>` and spreads them needs a cast now, because the colour arm's `tone` is
  required; the family's own suite took one. Code that writes the props out is unchanged.

## Stage 4: what the closing round left open (2026-12-12)

None of this stage's changes was looked at in a browser: the result window's search, the sheet
without its handle, the file upload's new props and larger rows, the React language provider and
every touch size (that last one is under "Touch size: the parts it does not reach" below).

- **The result window's `search` has three known gaps**, the same in both packages. (1) The window
  remembers the last query it saw to tell when the field becomes empty, and refreshes that memory
  from outside only when the outside value differs from the last one it emitted: a caller that
  first sets the query from outside and then restores exactly the last typed query leaves the
  memory on the outside value, so clearing the field next emits no `search('')`. (2) A late echo of
  an older typed value (a parent that writes back an earlier `query` after the person typed on)
  counts as a change from outside and drops the newer search that was waiting. A change typed
  during an IME composition schedules a search like any other; nothing tests that case. (3) While
  the first long enough query waits for the debounce over no rows, the window says "No results"
  until the caller sets `pending` (250 ms by default), though no search has run yet. Neither
  package's usage example binds `search`, because the React one would pass 40 lines.
- **The range picker's summary still says "two months"** (the docblock's first sentence, and so
  `docs/api/date-range-picker.json`'s `summary`), where at the touch size and in the phone sheet it
  draws one. The touch paragraph of the same docblock says so.
- **The data table's Vue docblock says a right-click on another row only closes an open menu**
  ("with a menu open, a right-click on another row only closes it"), where the second right-click
  opens that row's menu at the point (`registerMenuTarget`, "Row actions: the second right-click
  and the browser's menu" below). The docblock is the stale half; fixing it regenerates the API
  data, so it waits for the next change to that family.
- **Parked from the reviews, not pinned:** a sheet with `sheetHandle` false together with
  `fullscreenBelow`; the file upload's `required` turned on and off after mount, the absence of a
  words id and an `aria-labelledby` when no host label is given, `required` together with
  `uploading` or `disabled`, and a `md` or `lg` row with the `actions` slot or a long name; and the
  React language provider's cases for the families that format in the runtime's own language
  without one (the segmented bar, the filter check menu and the text limit counter): their
  provided-language cases use `en-US`, which can also be the runtime's own grouping, so on such a
  runtime only the nested case (`de` over `fr`) shows that the provider is read.

## Touch size: the parts it does not reach

`packages/tokens/src/control-size.css` (ADR 0027) reaches a part by its `data-slot`, or by a
structural step from a slot, and the families' class strings were not edited for it. The fix wave
after the branch review gave a slot to the parts of the families no other stream was editing
(`checkbox`, `checkbox-indicator`, `switch`, `switch-thumb`, `segmented-choice`,
`segmented-choice-option`, `combobox`, `combobox-field`, `combobox-option`, `combobox-clear`) and
sized them, and reached the copy family, the split button's arrow, the choice cards, the colour
and icon pickers' trigger and a field's hint through slots they already had. Stage 4 (2026-12-12)
reached the five targets `UNREACHED` in `tokens/tests/control-size-targets.test.ts` held (the
calendar day, the time picker's rows and clock button, the until picker's toggle and the row
kebab), the search select's clear button, and the parts stage 4's approved page draws
(`docs/design/README.md`, "Stage 4: closing the open issues"), under the owner's condition that
each holds beside the table and the page density at compact and dense. `UNREACHED` is empty.
Each family below says what it takes and what is left; what keeps its normal size is named, and
the bullets marked **Owner** are still not built:

- **`date-picker`**: reached since the closing round. The calendar's days (`calendar-day`) and
  month buttons (`calendar-nav`) are 48 x 48, its selects (`calendar-select`) and footer buttons
  (`calendar-footer-button`) 48px high, all with 18px type, while the attribute is on the document
  root. In the popover the panel (`calendar-panel`) grows to hold seven days, 352px. The range
  picker draws **one month** at the touch size, read as its calendar opens (`readControlSize`), so
  its popover is the presets' column (about 174px) beside that month and fits a 768px screen, below
  which (`BREAKPOINTS.md`) it opens its sheet. What is left: in the sheet (below 640px for a date
  picker, 768px for a range picker) the panel keeps the screen's width and a day takes its seventh,
  **46.7px wide on a 375px screen**, 48 from 384px (7 x 48, the grid's 8 x 2px spacing and the
  sheet's 2 x 16px padding); and a range picker whose calendar is open when the root takes the
  touch size keeps its two months, 718px, until it is opened again. The
  until picker's toggle and open-end label are 48px with the join square. The date fields' box and
  buttons are reached by structural steps today (`date-field-box`, `date-field-clear`,
  `date-field-open` would retire them), and so is the until picker's date box
  (`> [data-slot='date-picker'] > div`).
- **`time-picker`**: reached since the closing round. The hour and minute rows
  (`time-picker-option`) are 48px high with 18px type while the attribute is on the document root,
  and the clock button (`time-picker-trigger`) is 48 wide; the field's text starts 16px in and ends
  clear of the clock. What is left: the clock is drawn over the box's end, so it is **48 x 46**, the
  box's height less its 1px edges; it keeps its `rounded-r-lg` corners inside the box's 12px radius;
  and the footer's Clear and Done (with `footer`) carry no slot and keep their normal size.
- **`search-select`**: the clear button (`search-select-clear`) reached since stage 4, as its
  approved page draws it: it sits over the trigger's end, 42px in from it, **48 x 46** (48 wide and
  the trigger's height less its 1px edges), square, with a 20px glyph, and the value keeps 54px at
  its end for it; the chevron is 20px. Beside a page density its height stays the trigger's inside,
  by a twin. A trailing hint or an unavailable tag that is the last thing before the chevron takes
  the same 54px after itself (`margin-inline-end`) in place of its 24px, so the clear button covers
  none of it; the page does not draw that case. What is left: the trail's own type (11px) and the
  marks keep their size (below); `search-select-trigger` and `search-select-option` would retire
  the structural steps. Computed, not seen in a browser.
- **`row-actions`** and **`data-table`**: reached since stage 4, as its approved page draws them.
  The kebab (`row-actions-trigger`) is 48 x 48 with a 12px radius and its glyph unchanged, in a
  row-actions list and in a data table's actions cell, which drops its block padding so the row is
  the kebab's 48px. The sort head's button (`data-table-sort`) is at least 48px high with its
  capitals' type unchanged, so a table's header row with a sortable column is 48px. Beside a table
  density the cell's padding and the kebab's glyph are restated by rules that outrank density's.
  What is left: a header row with no sortable column keeps density's head height (the page draws
  every head 48, but only a sort head is a target); a row-actions list row is **68px** under touch,
  because its own 10px block padding stays around the 48px kebab. The page draws no list, so that
  is left for the owner. Computed, not seen in a browser.
- **`multi-select`** and **`tag-input`**: reached since the closing round. The box
  (`multi-select-box`, `tag-input-box`) is 48px with 18px type and the 12px radius, and the rows
  (`multi-select-option`, `tag-input-suggestion`) are 48px with 18px type and the search select's
  row padding, as they are drawn from its row strings. Both lists are drawn in place under the
  field, so a subtree's attribute reaches them too.
- the rest of **`tabs`** and **`dialog`**: no slot name was proposed by the review; the stream
  that owns each names its parts. Tabs' triggers and the dialog's close button are reached today.
- **`pin-field`**: reached by `> [role='group'] >`, from the field for the first row and from
  `pin-field-repeat` for the second (`confirm`), whose boxes take the first row's 64 x 48 and 28px
  digit; `pin-field-box` would retire the step.
- **`search-field`** and **`filter-bar`**: reached since the closing round. The field's box
  (`search-field`) is 48px with 18px type and the 12px radius, its clear button
  (`search-field-clear`) **48 x 46**, and the folded bar's Filter button (`filter-bar-fold`) 48px
  high with 18px type, the button's padding and radius. The box's `h-8` is a height, so the 48px
  minimum makes it 48 with 46 inside its 1px edges, and the clear button is exactly that inside's
  height, so it overhangs nothing (computed, not seen in a browser). Reset
  (`filter-bar-reset`, a text link) is reached since stage 4, as its approved page draws it: a
  48px-high box with 18px type and 4px of inline padding, the count beside it (`filter-bar-status`)
  at 15px. The pills' remove buttons are the `Chip`'s, already reached.
- **`line-chart`**'s legend buttons (`line-chart-series`): reached since stage 4, at least 48px
  high with 18px type, 12px of inline padding, a 10px gap and a 12px radius, the line glyph 18 x
  12, as its approved page draws them. The chart's own canvas, its tooltip and the readout are
  not controls the axis reaches.
- **`date-range-picker`**'s presets (`date-range-picker-preset`): reached since stage 4, with the
  time picker option's look, 48px high with 18px type, in the popover's column and as the chips
  above the month in the phone sheet, which the page does not draw (computed, not seen in a
  browser).
- **`calendar-view`**: the events reached since stage 4, as its approved page draws them, and kept
  **under 48 on purpose**. A month's event row and all-day bar, a "+n more" button and the rows of
  its panel (portalled, so from the document root) are **32px** with 15px type; a month's day cell
  keeps its 24px number row and its three event slots grow from 20 to 34px, so a week is at least
  134px. A week's hour block keeps the height its time computes, with a **32px** floor; a short
  block that grows overlaps what follows it in its column, as a long one already does. The week's
  all-day bars are **32px** with 15px type too: the component writes every length its lanes decide
  (the lanes, the row's height, the hour column's head and the run-on titles' tops) through
  `--brix-calendar-lane`, 20px when unset, which the touch size sets to 34px on the week; a run-on
  title takes the bar's type and drops to its middle (`calendar-view-run-on`). The toolbar is
  reached: its Today and arrow buttons are `Button`s and its view switch a `SegmentedChoice`, which
  take the touch size as everywhere. What is left: the agenda's rows, which the page does not
  draw, keep theirs, **about 32px** (`py-1.5` around a 13px line). Computed, not seen in a
  browser.
- **`nav` and `user-menu`**: reached since stage 4, as its approved page draws them. A row
  (`nav-item`) and a group's row (`nav-group-trigger`) are 48px with 18px type, 20px glyphs
  (`nav-icon`, `nav-group-chevron`) and the current row's bar 10px clear of the row's edges, in the
  column, a drawer and a flyout panel (portalled, so from the document root); a row among a group's
  children (`nav-group-kids`) is **44px**, a step below its parent. The rail (`data-rail`, on the
  element that is the column) is 60px wide and its cells 48 x 48. The section's header and title
  take the page's 14px and 12px. The user menu's two triggers carry `data-trigger="row" | "avatar"`:
  the row at least 48px high, the avatar trigger 48 x 48 around the unchanged 32px avatar; its
  panel's rows are `menu-item`s. What is left: the column stays 216px, so at 18px a long label
  truncates sooner; the count pill (16px) is read, not pressed, and keeps its size; the flyout
  panel's title keeps its 9.5px; and the menu dot on the larger touch button is unseen. The menu
  button and the drawer's close button are `Button`s, already reached. Computed, not seen in a
  browser.
- **`tabs` and `notification-list`'s stage-3 additions** (merged after the axis): the tabs' menu
  button is a `Button` and its rows `menu-item`s, which are reached. The other parts are read, not
  pressed, so they are not targets and keep their normal size under `touch`, left as recorded: a
  tab's toned count tag, **16px** high with 10px type (`leading-4`), and the notification list's
  foot line, 12.5px type in **about 38px** (`py-2.5`). The see-all link in that line is the
  caller's own slot content, sized by the caller.
- **`search-select`'s marks, `date-time-picker`'s zone and the new `time-zone-select`** (stage 3,
  merged after the axis): the trigger (48px) and the option rows are the search select's, already
  reached, and the zone select is a search select, so its trigger and rows take the touch size too.
  Not targets, read beside a press rather than pressed, and left at their normal size under
  `touch` as recorded: the colour dot (**10px**) and the mark glyph (**16px**,
  `search-select-mark`), which centre on a 20px line and sit about 3px high in an 18px-type row;
  the trigger's hint (`search-select-trigger-hint`, **11px** type) and the unavailable tag
  (`search-select-unavailable`), which take only the room after themselves that the clear button
  needs; and the date-time picker's zone (`date-time-zone`, **12.5px** type in a 48px box). The
  colour picker's mix well is reached (the next entry).
- **`colour-picker`**'s mix well (`colour-picker-well`, with `mixable`): reached since stage 4, as
  its approved page draws it: 48 x 48, the system picker filling it with its 8px overhang, in a
  56px custom row with 3px of padding at the well's side and 12px at the other, a 12px radius and
  gap, a 24px divider and 18px type in the hex field. The panel is portalled and reached from the
  document root. What is left: the row without a well (no `mixable`) keeps its size; the panel
  keeps its width, where the page's stand-in panel grows from 320 to 360px and its "Custom" title
  from 12 to 15px, which the picker draws as a disclosure button with no slot, **about 32px** high
  (`py-1.5` around a 20px `text-sm` line); and the swatches
  and "No colour" keep their size, which the page does not draw. Computed, not seen in a browser.
- **The select's and the menu's panels** are reached through their rows' own slots, so only
  while the attribute is on an ancestor of the portal target (the document root); set on a
  subtree, a portalled panel keeps its normal rows. That is the axis's shape, not a slot gap.

**Repair:** a `data-slot` on each part, in both packages, in the family's own commit, then a rule,
a case in each package's `controlSize.test`, and the entry moved out of `UNREACHED` in
`tokens/tests/control-size-targets.test.ts`, which fails until it is moved.

**Targets under 48 by the picture's own scale**, every one in that test with its figure:

- a chip's remove button, 32 x 32 inside the 48px chip (the approved figure);
- a date field's two icon buttons, the combobox's clear button, the time picker's clock and the
  search field's clear button, 48 x 46 (the box's height less its 1px edges);
- a calendar day in the phone sheet, the sheet's seventh: **46.7** wide on a 375px screen, 48 from
  384px (7 x 48, the grid's 8 x 2px spacing and the sheet's 2 x 16px padding), where the popover's
  day is 48 x 48;
- the checkbox, 28 x 28, and a bare switch, 56 x 32: their 48px hit target is a label row the
  consumer draws, which no rule can reach;
- a segmented choice's option, 44 high in a track of 50;
- a nested navigation row, 44 high (stage 4's page: a step below its parent's 48, nearly twice
  WCAG 2.5.8's 24px);
- a calendar view's event row, all-day bar in a month and in the week, "+n more" and hour block,
  32 high (stage 4's page: three 48px events would need a 170px week and a month would no longer
  fit a screen);
- a search select's clear button, 48 x 46 (stage 4's page: over the trigger's end, its height
  the trigger's inside).

**Parked from the review.** The page's switch row is 64px with 14px 16px padding where the build
draws 48px with none; option rows keep their own 6 to 8px inline padding where the page draws
14px; the select's chevron and the date field's glyphs stay 14 to 16px beside 20px button glyphs.
Every figure is in rem, so an application whose root is under 16px (the `62.5%` habit) gets
targets under 48px, which the static test (16px assumed) cannot show. The 12px radius is a literal,
as the page drew it, and ignores the theme's `--radius` (graphite's 8px, kingfisher's 10px), so in
graphite a touch button is rounder than the card it sits on. A resting toggle chip at touch size
in a popover or on a sidebar has no contract entry for its `--muted-foreground` edge, as before.

**What the hit-target test cannot show.** `tokens/tests/control-size-targets.test.ts` reads the
declared sizes, because jsdom lays nothing out. A browser alone can show the width of a text
button or a chip (its label and padding make it), that each unlayered rule really beats the
utility beside it in an application's compiled cascade (a compiled-cascade probe outside the
repository resolved it for the Vue markup in one theme, at 1024px and 600px, and a browser has
not), that a stretched button fills a box whose `height` a density set under the touch
`min-height`, and that the reached element is the one a press lands on.
The reach suites (`controlSize.test` in each component package) are the same kind of proof: they
render the parts in jsdom and assert which rules' selectors match each element, which shows that a
rule reaches a part and not what the part computes once the whole cascade, a density beside it
included, has run. The density condition the owner set at stage 4 is held the same way, by
selector and by specificity (`tokens/tests/control-size-css.test.ts`), not by a layout. **No touch
size has been looked at in a browser**, the stage 4 parts included: the rail's 5.5px gutters, the
week's all-day lane, the search select's clear button over a trail, the calendar's 352px and
718px panels and the 1px overhang of the search field's clear button are all computed.

### Release notes

- **The boot script's text changed.** `appearanceBootScript` reads the control size, so a page
  that allows it by hash in its content security policy has to recompute the hash on upgrade. With
  the old hash the browser blocks the script without a word, and the appearance arrives late, from
  `initAppearance`, with a flash of the default look. Core's README says so beside the function.
- **A stored `normal` removes a hand-written size.** `initControlSize` honours a stored `normal`,
  so one `applyControlSize('normal')` (or the playgrounds' `?touch=off`, or a `?dev` sweep there) on
  a kiosk takes its hand-written `data-brix-control-size="touch"` away on every later load of that
  browser, until the key is cleared. Kept: it is what the user's choice of normal means (ADR 0027).

## Data table: what the tree rows leave open

- **The treegrid's role and name are written imperatively.** `role="treegrid"` and the table's
  `aria-label` / `aria-labelledby` are written on the `table` element by the family after each
  render, because `Table` lands every attribute on its scrolling box. A server render carries
  neither: the Vue family's example hydrates without a warning (ADR 0034), and the role and the
  name arrive after mount.
- **The reading direction is read from the row** on every side-arrow press: the computed
  `direction` decides, and the nearest `dir` attribute is read only when that is empty, so it never
  overrules a computed `ltr`. A page that flips direction while a row holds focus is followed on
  the next key. jsdom answers an empty `direction`, so its suites pin the computed half with a
  stubbed `getComputedStyle` (`rtl`, `ltr` under an `rtl` ancestor, empty); no browser has run it.
- **Without `rowLabel` every caret is named plain "Expand" or "Collapse"**, so a reader who lists
  the buttons hears the same name on every branch and tells them apart only by the row around
  each, as with the selection box's plain "Select row".
- **Selection does not roll up (owner item).** A parent's box picks the parent alone, and the
  header box works on the drawn rows, so the children of a closed parent are neither added nor
  removed by it: with two children selected under a closed parent the header box reads unchecked,
  "select all" emits the drawn rows plus the hidden selected two, and "deselect all" leaves the
  hidden two selected, so a bulk bar counts rows nobody can see. It matches the folded-group rule;
  whether a tree should differ, and what "select all" means with hidden selected children, is the
  owner's.
- **A caret press moves focus to its row**, and the caret's pointer down is cancelled so the
  caret never holds focus; whether a browser then shows the row's ring after a pointer press is the
  browser's focus-visible rule. Seen in jsdom only. The caret is a named button out of the tab
  order, a departure from spec 3.6 that the owner may reverse (`docs/design/README.md`).
- **Orphans under pagination announce a wrong level and set (owner item).** The alternative is a
  caller-supplied true level for a row whose parent is not in `rows`.
- **`parentKey` and `rowKey` must answer one type.** `'1'` names no row keyed `1`; such a row's
  children are drawn at level 1 and nothing warns. A key given twice keeps its first row in a tree,
  where the flat table draws both.
- **Pagination over a tree is the caller's.** A row whose parent is on another page is drawn at
  level 1, as an orphan. A caller who pages by top-level rows keeps each branch whole.
- **An expansion panel and a tree in one table** both work, each with its own caret and its own
  keys (`expandedKeys`, `openKeys`), and were not designed together: the panel row is drawn under
  its row and before that row's children.
- **A tree row that also has a panel draws two carets with one name (owner item).** The panel's
  caret in the leading column and the tree's caret in the first cell both take their words from
  the row's caret name, so with `rowLabel` both read "Expand {row}" (or "Collapse {row}" while
  their own part is open). Only `aria-expanded` tells them apart, with the panel caret's
  `aria-controls` while its panel is open and the tree caret's place out of the tab order: the
  panel caret opens the panel, the tree caret the row's children. Before the panel caret took the
  row's name it read the plain "Expand" or "Collapse", which at least told the two apart by ear;
  without `rowLabel` both read the plain words, as before. The suites pin what both read. Whether
  the panel caret should say what it opens, with words of its own, is the owner's.
- **Not seen in a browser.** The stream ran without a browser pane; the tree's indent, the caret's
  turn and the focus moves are read from jsdom and the class strings.

## Pagination: what the page buttons leave open

- **The fold measures the whole pager, and needs a parent that gives it width (owner item).**
  30rem of the pager's own width was chosen for a range, a size switch and the buttons; a pager
  without the switch folds up to about 480px although it fits from about 350px, one with long
  labels or four-digit pages can overflow just above it (the row does not wrap), and as a flex
  item beside other content the size container shrinks to nothing and stays folded. A `min-w-0
flex-1` container round the `nav` alone, at about 19rem, would answer all three; not seen in a
  browser.
- **The current page's edge in dark is measured by hand, not by the gate.** Against the outline
  button's `bg-input/30` fill it reads 12.34 / 6.24 / 7.13 over the page and 10.75 / 5.81 / 6.56
  over a card (`docs/design/README.md`); no contract entry reads that side.
- **Variant B's edge in forced colours (owner item).** The inset ring is a box shadow and is
  dropped; only the border (in the system colour), the weight and `aria-current` remain.
- **A press is held for one task.** A parent that changes the page later than the next task
  (after a fetch) keeps the focus on the pressed number only because the row keeps its buttons; if
  the focus fell to the document meanwhile, it is not put back.
- **One more comment node in the Vue pager without the prop**: `<!--v-if-->` between the arrows,
  for the page buttons' branch. Not an element and no layout effect; a consumer test that reads
  `childNodes` would see it. Accepted.
- **A pager past the cap ("Show all") draws its row from the pages it is given.** Shown all at
  once the list has one page and the row is `1` alone; past the cap the arrows and the row walk
  the remaining pages, as the arrows did.

## SortableList

- **The pointer drag was built and measured in jsdom only; no browser was used.** jsdom lays
  nothing out, so the suites stub every rect, and fire `pointerdown` with `isPrimary: true`, which
  jsdom does not default. Not shown there and so not verified: the pointer capture (jsdom has none),
  the grab cursor and the document's `user-select: none` as painted, a finger's 250 ms hold against
  a real scroll, the page not scrolling under a dragging finger, a held finger's callout and
  context menu, auto-scroll near a scroller's edge, the copy following the pointer at the frame
  rate, the drop line's place against real row heights, the click a real release fires being the
  one swallowed, and a right-to-left page (the list is vertical, so the engine reads no direction
  from it, but nothing was drawn).
- **The copy is placed inside the list, not on the body.** It is an absolute `li`, `aria-hidden`
  and `inert`, in a list made `relative` for the drag, at the row's rect from the press moved by
  the pointer's travel. An ancestor that clips (`overflow`, a `Card`, a scrolling popover panel)
  cuts it at its edge, and a list inside a scroller drags a copy that scrolls with the list. It
  takes no layer of its own beyond the row's `z-10`. Not seen in a browser.
- **The dragged row's DOM node is never moved during a drag** (the rows stay in the caller's
  order and only a line moves), as ADR 0028's recipe asks; a parent that reorders the items under
  a drag does move it, which may drop the pointer capture in a browser. Not seen in a browser.
- **A place under the pointer is announced once the pointer has rested on it for 300 ms**, in the
  keys' words ("Position N of M."); the pick-up, the drop and a cancel are said at once, so a
  quick drag across many rows says its pick-up and its last place, not one line per row. A
  keyboard carry still says every step. Not heard with a real screen reader.
- **An Escape while a press is held but not yet a drag is consumed** by the engine: the press
  ends, nothing was picked up, nothing is said, the release clicks nothing, and the key's held
  repeats are hidden until its keyup, so a held Escape does not close a dialog around the list.
  Pinned in a real `Dialog` in both packages; not tried in a browser.
- **The copy under the pointer is a picture, not a second render** (core's `dragCopyOf`): a copy
  of the row's content built element by element once when the drag begins, not cloned, with
  every id, name and id reference left off and the typed values and choices set from the source,
  so the slot is mounted once. `data-slot` is kept, because the control-size and density rules
  are keyed on it, so a slot value is in the document twice while the copy is drawn (the copy is
  `inert` and `aria-hidden`; no suite counts slot values in the document, and the proof's witness
  rule reads source files, not the DOM). Nothing in the copy loads or runs: every inline `on…`
  handler is left off, a `script` is left out, an `iframe`, `object` or `embed` is an empty `div`
  of its class and size, a `video` or `audio` keeps its poster and loses its `src`, `srcset`,
  `autoplay`, `source` and `track`, and a custom element is a plain `div` of its class, size and
  light-DOM text, so its constructor and `connectedCallback` do not run again. An `img` keeps its
  `src` (a cached image is drawn again from the cache; one the source had not loaded yet loads).
  Not carried: a canvas's picture, a shadow root, a custom element's own rendering, and a
  control's state that lives outside its DOM (a combobox's open list), drawn as its DOM was at the
  drag's start. `accesskey`, `popover`, `popovertarget` and `usemap` are kept, harmless on an
  inert copy; an SVG's `url(#…)` and `href="#…"` still resolve to the row's own `<defs>`, which
  stays in the document under the ghost. Seen in jsdom only.
- **The pick-up line could be lost to the first move's line in the same tick** (review F10):
  with the rest above, the move is said 300 ms later and the pick-up line survives; parked as
  the review asked, since nothing was heard with a real screen reader.
- **The focus is put back after every move.** A keyed re-render moves the row's DOM node, which
  drops the focus in a browser; the list focuses the handle (or the move button) again after the
  render. A screen reader may therefore read the handle's name again beside the live region. Not
  heard with a real screen reader.
- **A carry ends when the focus leaves the handle by anything but Tab**, checked on a zero-delay
  timer after the blur (later than the refocus after a move). A focus that leaves to nothing (a
  press on the page's background) also cancels, which a person who wanted to keep carrying would
  not expect. Measured in jsdom only.
- **The Escape guard is a capture listener on `window`** while an item is carried, as the data
  table's, because the React dialog's and panel's layers listen on the document in the capture
  phase. It cancels the default of an Escape aimed inside the list only.
- **The same announcement twice is made different by a trailing no-break space**, so a clamped
  move at an end is read again. Not heard with a real screen reader.
- **The sortable list pages were not looked at in a browser, and the `?dev` instrument was not run
  on them.** The figures are the contract gate's.
- **The dropped line is said on the drop, not on the caller's acceptance**: a caller that refuses
  the new order leaves the rows where they were under a line that says otherwise.
- **A fixed row reads its name twice**: the hidden "Job, fixed in place" is followed by the content.
- **A move button can be left focused and disabled** by a caller that applies the order later (a
  server round trip); `aria-disabled` on the move buttons would end it.
- **The lifted row's outset `ring-2` is 2px outside the row and the list pays no room for it**:
  inside a `Card` or a scroller the first and last row's edge may be cut, and so may the dragged
  copy's. Not seen in a browser.
- **Tab keeps a move where every other way of leaving the handle cancels**, as built and as the
  page says; whether it should is with the owner.
- **A carried item that the caller removes is announced as cancelled "back at" its last place**,
  which is no longer a place in the list.

## Board

- **Four of the board's grounds are not contract entries**, because the gate has no shape for
  them (OD21); the fourth, the drop slot's edge, is the next item. The over-limit count, `--warning-on-wash` on a 10% warning wash laid over the 40%
  tray, is a wash over a wash: 6.72 9.12 6.72 8.25 6.69 8.65 on the page. The tray's over-limit
  edge, `--warning` against the tray, and a card's 10% ring against the tray need an indicator
  whose `against` is a wash: 4.85 9.80 4.85 8.98 4.84 9.30 and 1.24 1.31 1.23 1.32 1.22 1.30 (the
  ring is decoration, as every card's ring is). All three are the page's figures, not the gate's.
- **The drop slot's dashed `--primary` edge is not a contract entry**: it is read against the
  tray, which an indicator's bare `against` cannot name. Computed with `contrast.ts` over the 40%
  tray on the page (house order): 9.03 12.34 9.32 6.46 5.58 7.59, over 3:1 in all six.
- **The pointer drag was built and measured in jsdom only; no browser was used.** The suites stub
  every rect and fire `pointerdown` with `isPrimary: true`. Not shown there and so not verified:
  the pointer capture, the grab cursor and `user-select: none` as painted, a finger's 250 ms hold
  against a real scroll, the board not scrolling under a dragging finger, auto-scroll near the
  board's edge (it is the nearest scroller of a column's section, so the column's own overflow
  is not what scrolls), the copy following the pointer at the frame rate, the slot's place against
  real card heights, the copy's `-1.2deg` turn under the pointer, and a right-to-left board (the
  engine chooses a column by its rect, which needs no direction, but nothing was drawn).
- **The copy is placed inside the board, not on the body**: an absolute `div`, `aria-hidden` and
  `inert`, in the board made `relative` for the drag, so the board's own `overflow-x-auto` clips
  it at its edge, the columns' foot included. Not seen in a browser.
- **The slot moves the cards under it, so the engine measures them again after every move of
  it.** A slot that would shift a card under a resting pointer could pick a new place on the next
  move; with the slot inserted at the pointer this was not seen in jsdom's fixed layout, and no
  real layout was tried.
- **A card is dragged by any part of it**, as the page draws it (`cursor-grab` and
  `touch-manipulation` on the card): a press anywhere but on a caller's control starts the drag,
  the grip included, and a press that does not move still opens the card. Per ADR 0028 a finger
  that travels before the 250 ms hold scrolls the board and a held one drags; jsdom shows the
  engine's half only, not a real scroll under a finger, and not the iOS text callout on a held
  card (the grip takes `[-webkit-touch-callout:none]`, the card does not). A place is said after
  a 300 ms rest and an Escape on a held press is consumed with its repeats, as in the sortable list.
- **While a pointer drags a card over a column, its count, line and edge read as with the card
  there**, as the keyboard's preview does: the source column counts one less than the page's,
  which draws "Waiting" at 3 with the ghost in it; which is right is an owner item. Out of every
  column's reach they read as at rest.
- **Text in a card cannot be selected by a mouse while the card is the handle**: a press on it
  that travels drags the card. An owner item, with the whole card as the handle (review F3).
- **The controls that start no drag are one list** (`CONTROLS` in each package's board): a
  native control, a `label`, an `audio` or a `video`, a `summary`, an editable region, anything
  with a `tabindex` and anything with a widget role, focusable or not. A caller's control outside
  it (a custom element with no role and no `tabindex`, a `div` with only a click listener) drags
  the card, and a still press on it opens the card.
- **The copy is a picture of the card** (core's `dragCopyOf`), as in the sortable list: no second
  render of the `card` slot, and nothing in it loads or runs; what it leaves out is listed there.
- **A control inside a card keeps its own keys and presses**, and the card acts only on a key or
  press aimed at itself or its grip; how a card that holds a link should look and read still needs
  a mockup.
- **The board at phone width is the desktop board**, scrolling sideways; one column at a time
  needs a mockup.
- **A carry ends when the focus leaves the card by anything but Tab**, on a zero-delay timer after
  the blur, as in the sortable list. Measured in jsdom only.
- **While the caller has not answered a drop, the board shows the card where it was dropped and
  ignores the keys on its cards.** A caller whose answer never settles leaves the board in that
  state.
- **The board pages were not looked at in a browser, and the `?dev` instrument was not run on
  them.** The figures are the contract gate's.
- **Two more readings on the tray are in no entry**, computed with `contrast.ts` over the 40% tray
  (house order): a card's focus ring, `--ring` against the tray, 9.03 12.34 9.32 6.46 3.94 7.59, so
  noix light clears 3:1 by 0.94 (3.16 before its ring was darkened on 2026-12-25); and the card's fill against the tray, 1.03 1.02 1.03 1.00 1.04
  1.01, so in graphite dark a card is told from the tray by its 1.32 ring alone. The two pairs on
  the tray were measured over the page only, not with the tray over a card or a popover.
- **A focus move re-renders the whole board** and the tab stop is worked out per card; not measured
  at hundreds of cards per column.
- **The strip reads "collapsed" twice** (its name and `aria-expanded`), and the open column's
  button carries no `aria-expanded`; both are the page's wording.
- **The strip is as tall as the tallest column and keeps the neutral count past its limit**, where
  the page draws it content-high; a folded column over its limit shows no warning.
- **Announcements**: the over-limit sentence is said on every step inside a full column; a key
  that cannot move repeats the same line; both regions keep their last line; without `onMove` a
  card is announced dropped before it snaps back.
- **A column added, removed or reordered while a drop is pending** is not followed: the pending
  columns are a copy taken at the drop. A carry ends when its column goes or folds.
- **A press opens a card and a drag moves it, both from the whole card** (the page's reading), and
  where the collapse button sits in the DOM (after the cards, or in the header as the page's
  markup has it), are with the owner.

## RepeatableRows and KeyValueRows

- **The pointer drag was built and measured in jsdom only; no browser was used.** The suites stub
  every rect and fire `pointerdown` with `isPrimary: true`. Not shown there and so not verified:
  the pointer capture, the grab cursor and `user-select: none` as painted, a finger's 250 ms hold
  against a real scroll, auto-scroll, the copy following the pointer, the line's place in the 8px
  gap against real rows (a row with a field message is taller, and the line is placed by the
  row's edge, not measured), and a right-to-left page.
- **The copy is a picture of the row** (core's `dragCopyOf`), taken once when the drag begins: no
  second render, every id, name and id reference left off, `data-slot` kept (so a field in it takes
  the touch size), typed values and choices carried, and nothing in it loads or runs, as the
  sortable list's item lists. It is placed inside the group, made `relative` for
  the drag, on `bg-card`, which is not the ground of every field it is put on.
- **`disabled` turned on during a carry or a drag cancels it**, said as a cancel, with no value
  change. A place under the pointer is said after a 300 ms rest, as in the sortable list.
- **A disabled handle starts no drag**; the Button's own `disabled:pointer-events-none` already
  keeps a browser's pointer off it, and the family checks `disabled` as well, for jsdom.
- **The view switch cannot sit beside the field's label**, so it sits at the top of the family's
  box. A `FormField` slot for a control beside its label would move it there.
- **A row at phone width is the desktop row**; the key above the value needs a mockup.
- **A value with rows added or removed is matched by content, and an empty row goes with it**
  (core's `reconcileDrafts`): two rows with the same content swap keys if the caller swaps them in
  the same change that adds or removes one, and the empty row on screen is dropped. An echo of the
  field's own value, copied or not, keeps every key and the empty row.
- **The value is the truth, in both packages, so a late echo resets what was typed since**: a
  caller that answers a change after the next render (a timer, a request) shows its own value
  until then, as any controlled field does. A value equal to what the rows draw changes nothing.
- **`min` counts the rows on screen, empty ones included**, so with one real row and one empty one
  under `min: 1` the real row can be removed and the value is `[]` (review F11).
- **`min`, `max` and `validate` do not apply to what the text view parses to**, and a paste can
  pass `max` (review F10). The text is written again when the caller changes the rows while it
  is shown, and only while it parses.
- **`KeyValueRows`: a name that holds `=` does not survive the text view** (`a=b` and `c` is
  written `a=b=c` and read back as `a` and `b=c`; review F10).
- **The rows page draws no instruction line for the handle**, so the handle's `aria-describedby`
  names a hidden one of its own, the sortable list's wording (review F5).
- **"Dropped at position N" is said before the caller answers**, as in the sortable list.
- **The view switch's place beside the label is the owner's** (review F9): a `FormField` slot at
  the label's end. A controlled `view` exists since #281, but the family still draws its own
  switch beside a caller's.
- **`defaultText` is read once, as the field first draws** (#281). A field with no text view then
  never reads it, also when a text view appears later. One the caller hands over beside
  `defaultView="rows"` or `view="rows"` is not mentioned on the rows view: the person meets it, with
  its message, on opening the text view.
- **A refused text is not reported** (#281): `parse` sees it, and `onViewChange` says the text view
  is shown, but `KeyValueRows` has its own `parse`, so its caller cannot read a text that is not
  `name=value` lines while the person types it.
- **`itemLabel` reaches the announcements and a row's default name only** (#301): the remove, move
  and reorder buttons and the fields still say "row 2". The French, Polish and Romanian lines put
  the word after a colon ("Dodano: Część 2"), because a word of the caller's has a gender and a case
  the template cannot know, so a named row reads with two colons.
- **`maskValues` keeps a value off the screen and out of every name and announcement, not out of the
  document** (#278). The field holds it, React writes a controlled field's value to its `value`
  attribute, and Vue's server writes that attribute into the page it sends, as each does for any
  password field, so a script or a saved page can read it. That no browser offers to keep a value is
  asked for by `autocomplete="new-password"` and was not checked in a browser; one may offer to
  make up a password there. There is no control that reveals a value.
- **`rowLabel` is given an empty value while the values are masked** (#278), so a label written as
  "name=value" reads "name=". A message of `validate` or a reason of `canRemove` that quotes a value
  is the caller's, and is drawn as given.
- **A stacked row trusts the caller's element count** (#302): a `renderRow` that draws two elements
  for a column puts every later control under the wrong label, and nothing warns. Pressing a stacked
  label does not focus its field, because it is a picture of the column's heading and not a `label`.
- **A stacked row's details come after its buttons for a keyboard and a screen reader** (#302),
  while they are drawn above them.
- **The dragged copy of a stacked row draws no messages**, so below a refused field its controls sit
  higher than in the row it pictures.
- **The repeatable rows pages were not looked at in a browser, and the `?dev` instrument was not
  run on them.**
- **The pointer copy of a row with a details line keeps the row's full height**, so while such a
  row is dragged the copy shows an empty band under its cells: the copy is a picture of the cells
  only.
- **Server messages (`errors`) are not announced**, as `validate`'s are not: they are drawn, named
  and described; a form's own error summary is the caller's.
- **A message for a key that is not a column is still undrawn without the `details` slot**, from
  `validate` or `errors` alike: it marks its control invalid and its `aria-describedby` names an id
  nothing draws (owner decision, kept as it was).
- **`errors` takes a new snapshot whenever its object changes by identity**, so a caller that
  builds it as an object literal on every render shows every message again on every render, even
  after the person has changed the row. The prop's docblock says to hold it in state; nothing
  enforces it.
- **The details line and its messages were not looked at in a browser, and the `?dev` instrument
  was not run on the new playground block.** Where the grid puts the details line under a row
  with field messages was measured in jsdom only, which does no layout.
- **`rowErrorsFromPaths` reads no list at the top level, and refuses a path with a trailing dot**
  (review M2): with `path` `''` a key must still start with `.` or `[`, so a server's `0.qty` gives
  nothing, and `parts.` matches no key, both silently.
- **An edit and its revert in one update keep the server message** (review M3): the snapshot is
  pruned against the rows as they stand when it runs, so a row changed and changed back by two
  `update` calls in one handler is equal to its snapshot and keeps the message. Both packages do
  the same.
- **The matching and the merge exist once per package** (review M5): the snapshot's index or
  `rowKey` match and `validate`'s merge over the server's are restated in `RepeatableRows.vue` and
  `RepeatableRows.tsx`, and the whole-number pattern a third time in core. They are pure functions
  over plain data and belong in core beside `rowDrafts`; moving them is a later refactor.
- **The playground's supplier switch shows the row in its visible label** ("Order from the
  supplier, row 2"), the name `field` gives, so each row's switch is named apart.
- **Two things the fix wave's suites do not prove** (scoped re-review). The server-render case
  passes with and without the wave's change to the server path, so it pins the markup and not the
  fix. And no case holds that `class`, `style` and `id` given to the Vue `KeyValueRows` land on
  its root element.
- **The touch tracks and the move pair were not seen in a browser, and the `?dev` instrument was
  not run on them** (stage 13, 2026-12-19). That the 48px handle, move and remove buttons now
  stand in their tracks under the touch size is read from `control-size.css` and the inline
  template, and pinned in jsdom, which does no layout.
- **The move pair's focus ring and right-to-left were not verified**: whether the outset ring of
  one chevron overlaps its twin 2px away, and how the pair and its arrows read mirrored, are drawn
  from the CSS rules only.
- **A held Enter on a move button moves the row one place per repeat**: the buttons are plain
  buttons with no guard on a held key, as the sortable list's pair is.
- **After a carry, the cancel's line is replaced by the move's**: a press on a move button during a
  keyboard carry ends the carry and moves the row, and both lines are written to the one live
  region, so only "Position N of M." is likely to be heard.
- **At the touch size the chrome takes about 226px of a 375px phone with the handle**, which
  leaves about 117px for the fields; no phone-width row is planned.
- **`KeyValueRows` refuses `moveButtons`**: the built-in pair draws no move buttons, in Vue at run
  time and in React in the type only, so a React caller who casts past the type gets the pair.
- **The text view removes a row `canRemove` keeps** (#280): text names no row, so the family cannot
  tell a deleted row from a renamed one. The value the caller is given lacks the row; it puts the
  row back, or its `parse` refuses the text. `KeyValueRows` has its own `parse`, so there only the
  first way is open.

## File upload: the stored file and uploading (stage 3d)

- **The readout's thumbnail is decorative**, at every `previewSize`. The `FilePreview` in a stored
  file's row is `aria-hidden` with `alt=""`, its pending frame included; the name beside it
  carries the file.
  A caller whose thumbnail says more than the name has no way to name it.
- **"Uploaded" is said only when the stored file arrives with the end of the upload or before
  it.** The status says `uploadDone` when a stored file the field did not hold appears while
  `uploading` is set, or in the same update that clears it. A caller that clears `uploading` in
  one update and hands over the file in a later one gets no announcement.
- **A stored file is told apart by its name and its `url`.** A removal counts as carried out once
  no stored file has the removed one's name and address; a caller that swaps a file for another of
  the same name and address in one update gets neither the focus move nor the announcement.
- **Not seen in a browser.** The readout, the slim dropzone and the busy dropzone were checked in
  jsdom only: the focus move after a removal, the `progress` cursor and the spinner under reduced
  motion were not looked at in a real browser.
- **The spinner's arc has no contract entry.** Its ground is washed twice (10% `--primary` over
  the 50% `--muted` dropzone), which an indicator's bare-role ground cannot spell; its hand figures
  (7.59 9.67 7.87 5.35 4.83 6.27 against 3:1) are in `docs/design/README.md`. Beside the
  calendar's today ring: both close when an indicator's ground can carry a share and a backdrop.
- **The local preview of a picked image (issue 60) is matched by name only.** The field keeps
  the image files of the last pick and hands each to the thumbnail of the stored row of the same
  name, whose `FilePreview` makes and revokes the object URL; a caller that stores the file under
  another name gets the pending frame, and a stored file that keeps a picked file's name while
  being another file shows the pick until its `previewUrl` arrives. The revoke on a new pick, on
  a removal, on the row leaving and on unmount is pinned on stubs of `URL.createObjectURL` and
  `URL.revokeObjectURL`, not watched in a browser. Nothing is drawn for a pick with no stored row:
  a caller that hands the row only after the upload sees the picture from then, because a pending
  row handed while `uploading` is set is announced as uploaded (the "Uploaded" item above).
- **The readout's thumbnail has one size.** Issue 60 asks for `sm`, `md` and `lg` in the readout;
  `FilePreview` draws all three, but a 120 by 160 or 180 by 240 frame in the card row is a row
  shape the approved readout (variant A, `sm` only) does not have, so the size waits for a mockup.
- **One removal at a time.** With `multiple`, Remove on one file and then on another before the
  caller drops the first forgets the first: only the last press is announced and moves focus.
- **Two arrivals in one upload say "Uploaded" once.** With `multiple`, a second stored file that
  arrives in a later update while `uploading` stays set leaves the status unchanged, so nothing
  is said again. A press in the field clears the status; nothing else does.
- **A declined removal is forgotten only at the next change.** A caller that keeps a file after a
  press, and changes nothing, leaves the press pending until the stored files or `uploading` next
  change; it is then dropped without a word.
- **Only direction controls are dropped from a shown name.** Other look-alike characters (a
  zero-width space, a homoglyph) are drawn as they are; the accessible names keep the name as given.
- **The `sm` type word is held to four letters by reckoning, not measurement.** A five-letter word
  at 12px semibold was judged about as wide as the 40px frame; no browser measured a four-letter
  word (`DOCX`, `HEIC`) inside it.
- **Download opens a new tab for a cross-origin address** the browser will not save (no
  attachment disposition): the form is kept, and the file opens beside it instead of saving.

## Time picker footer (stage 3d)

- **Not seen in a browser.** The footer's hover, focus landing in the input after Clear and
  Done, and the tab order were checked in jsdom only.
- **Firefox may stop on the scrolling columns.** Both lists are `overflow-auto`; Firefox puts a
  scrollable box in the tab sequence, so with `footer` Tab from the column's stop may land on the
  minute list's scroller (no ring is drawn on it) before Clear. Read from the code, not probed;
  `tabindex="-1"` on the two lists would close it, at the cost of the no-footer markup.
- **Focus into the input after Clear and Done rests on the engine's `close-auto-focus`** (React
  `onCloseAutoFocus`), which `PopoverPanel` lists only as what the engine offers; a third
  in-house caller now leans on it.
- **The Vue time picker page has no suite.** The playground's footer block is driven by the
  React page's case only.

## Crop dialog: Use as is (stage 3d)

- **`ImageUpload` offers Use as is on a fresh pick only** (#330). A re-crop opens on `recropUrl`, an
  address of the caller's, so there is no `File` to answer with; a person who wants the stored
  original whole again has to remove it and pick it again.
- **Use as is has no in-flight state of its own.** A caller that keeps the dialog open more than
  half a second after `apply-original` (awaiting an upload) can be handed a second one, or an
  `apply` after it; Apply in rect mode has the same shape.
- **An unreadable `aspectRatio` counts as free** (spec 7.1): a typo in a forced ratio together
  with `allowOriginal` offers the whole picture.
- **The shown hint was not seen in a browser.** Where the muted line falls in a narrow dialog's
  wrapping footer was read from the classes only.
- **`initialCoverage` is not read with `variants`**, whose crops place themselves, and a value that is
  not over 0 and at most 1 is 0.85 (issue #341).

## MoneyField: what the fix wave left open

- **Not seen in a browser.** The focus ring over an invalid box, the hidden input and the custom
  validity are read in jsdom and in the compiled cascade, not in Chrome, Safari or Firefox; neither
  field was looked at in light, dark or at phone width.
- **`Intl` outside Node was not run.** The ISO 4217 table makes the digits the same everywhere;
  the locale tie-break reads the runtime's own marks, so two engines with different CLDR data may
  read one `1,234` differently, and the round trip was run over Node 24's 4653 locales only.
- **The prefix mark at the start edge** and **the read-only look** (dashed) are not built
  (`docs/design/README.md`, "MoneyField").
- **Three locales refuse their own text from 1,000 up**: `nqo` (U+060C), `ff-Adlm` (U+2E41) and
  `tok` (`1 23 45,67`) group with a mark or a shape the parser does not read; refused, not misread.
  The suite's round trip pools two-letter languages and ten longer tags, so it never meets them.
- **Mixed grouping marks read**: `1.234 567` and `1,234 567` are 1234567; no magnitude changes.
- **An unknown tag** (`lang="zz"`) formats in the runtime's default locale; the tie-break refuses
  in it, since the runtime has no data for it.
- **The two messages in the formal address** (`moneyFieldUnreadable`, `durationFieldUnreadable`,
  "Geben Sie … ein") are the spec's wording, left for the owner.
- **A fund or metal code** (XAU, XDR) has no minor unit in ISO 4217 and is read with 2, as every
  code outside the table; such a field takes `fractionDigits`.

## DurationField: what the fix wave left open

- **The live region was not heard.** Its text and timing are pinned in jsdom; no screen reader
  was run, so whether a polite region inside the field's box is announced while the input holds
  focus is unverified, and the 700 ms pause is a choice, not a measurement.
- **German unit words are not read**: the field shows `Std.` and refuses `1,5 Std.`, `1std` and
  `90 mins`; refused, never misread. Left for the owner with the forms the field teaches.
- **A rounding line outlives a parent's new value** until the next edit.
- Not seen in a browser, in light, dark or at phone width.

## SwitchField and FormField: what the stream left open

- **Neither family was seen in a browser**, in light, dark or at phone width; the faded switch's
  thumb over a half track and the bare row in a card header are read from the classes only.
- **A faded thumb is not the page's group fade**: the thumb at half over a track at half is
  slightly tinted by the track, where `opacity: .5` on the whole switch fades both to the page.
  Not measured.
- **The accessible name "Frame number (optional)"** was read in jsdom only, not by a screen
  reader.
- **The leading row's cursor** stays the label's only (`side="start"` renders its base row byte
  for byte); the page draws a pointer on the whole row there too.
- **The split button's arrow while loading** fades the whole button and so its focus ring, the
  shape this stream fixed on the switch (CLAUDE.md, "Disabled").
- **The caps label's marker is `font-semibold`** inside a `font-extrabold` label, the lightest
  glyph in it; the page draws no caps variant. For the owner's eye.
- **The hint is `text-xs` (12px)** where the page's `.hn` is 12.5px, now beside a 14px error.
- **The React form field's context value is a new object every render**, so a reader re-renders
  with the field; no reader exists yet.
- **The form field's context reaches every descendant**, so a group of self-labelled controls
  inside one field would share its `id`; for the stream that adds the readers.
- **The spec's FF.5 and OD2 and the plan's "no case sets both"** still say the hint is replaced
  by an error; both files are outside this branch and are the controller's to correct.

## Content width: what the content-width appearance axis leaves open

- **No control offers it.** `AppearancePicker` draws no group for the content width: where it goes
  and its words need a mockup (the page-and-shell spec, "Needs a mockup"). An application writes it
  with `applyContentWidth` from a control of its own; both playgrounds show it on the sidebar
  frame's page and take `?width=boxed` or `?width=full` in their boot.
- **Only `FrameSidebar` follows it.** `FrameCentred` and `FrameSplit` keep their own widths and do
  not read the axis; the spec names the sidebar frame alone.
- **A change in another tab is not followed**, as for every axis: nothing listens to storage. The
  frame follows the root attribute in CSS, so whatever writes it, by hand included, is followed.
- **Only `contentWidth="preference"` follows the reader**, and it always draws the box
  (`frame-content-box`), uncapped until the root says `boxed`, so a flip remounts nothing. A frame
  without the prop draws what it drew at its own release (no box), so following the preference is
  opt-in per frame, where the spec has every frame without the prop follow it. The owner's.
- **The `preference` box's height is not seen in a browser.** It is `grid min-h-full grid-cols-1`,
  so that an `h-full` slot root fills the region by the grid rules; jsdom resolves no layout.
- **The axis has no `page`.** The prop takes `full`, `page`, `boxed` and `preference`, the
  preference `full` and `boxed`; a stored `page` reads as `full`. Whether the axis takes the third is the owner's.
- **Not seen in a browser.** The frame's box under the preference is pinned in jsdom by class
  name and by compiling the class (`:where([data-brix-content-width="boxed"]) …`); the widths
  themselves are the shipped `boxed` box, measured when it shipped.

## Blocking screen: what the page form, the overlay and the store leave open

- **The hold is not seen in a browser.** `inert`, the focus moving in and back, Escape taken
  before a dialog's own listener, and the events that stop at the layer are pinned in jsdom, which
  implements no `inert`: that a press, the keyboard and a screen reader really cannot reach the
  page under the overlay, and that an open dialog's focus trap does not pull the focus back, is
  read from the specification and not measured. Not checked in Safari or Firefox.
- **No scroll lock.** The page under the overlay can still be scrolled: `inert` stops focus and
  presses, not the wheel, so a wheel or a touch drag on the fixed layer chains to the viewport,
  and Space or PageDown with the panel focused scrolls it too. Under the 3px blur the movement is
  visible. The overlay is fixed, so it stays over the viewport.
- **"Reconnecting…" under the overlay may not be heard.** The live region sits outside the
  `aria-modal` panel on purpose, so that it outlives it, and some screen readers ignore a live
  region outside an `aria-modal` dialog. "Connected", after the overlay lifts, is safe; the one
  during the hold is not verified in any screen reader.
- **The pointer over a modal layer is pinned by class only.** The overlay's root carries
  `pointer-events-auto` against the `pointer-events: none` reka and Radix write on the body while
  a modal dialog, menu or select is open; that a press really reaches "Try now" is not seen in a
  browser.
- **`busy` is the caller's to pair with `loading`.** The component cannot give a slotted control
  its busy state: an action that is not a `Button` with `loading` stays pressable while a check
  runs.
- **The panel's edge over the scrim** (`ring-foreground/10` composited over a 55% black over the
  page) is not one of the `--foreground/10` rows in `CLAUDE.md` and has no figure.
- **Two overlays at once stack**, in core's `blockDocument`: the later hold is on top, the earlier
  one's layer is inert under it, and the page is given back only when the last is released, in
  either order. Pinned in jsdom; two blocking screens on one page were not seen in a browser.
- **The React overlay draws nothing on the server.** The portal's container is made in state on
  the first client render, which portals into it at once; it is put into the body in a layout
  effect, so the overlay is in the document before the first paint.
- **The store does not watch a working connection.** `createReachability` probes only after
  `lost()`; listening to the browser's `offline` and `online` events, or to failed requests, is
  the application's. A failed `retry()` doubles the wait as a scheduled probe does.
- **No jitter in the backoff.** Every client that lost the server at the same moment probes at
  3, 6, 12, 24, 30 s together, which is the maintenance case; the store's docblock tells a caller
  that serves many readers to spread its probe. A `jitter` option is not built.
- **A probe's limit is a race, not a cancellation the store can force.** At `probeTimeoutMs` the
  store aborts the signal it handed the probe and counts the attempt as failed; a probe that does
  not pass the signal on (to `fetch`) keeps its request running, and its late answer is ignored;
  the store may call the next probe while that request still runs. No timer of the store's
  outlives `stop()`, that probe's limit included.
- **The countdown is the caller's**, on a timer of its own (the playgrounds tick every 250 ms);
  the store gives `retryAt` and no clock.
- **The rich editor's content rules and `Prose`** (Tasks 19 and 20 of the stage plan) are not part
  of this work: another stream holds the rich editor.

## RichEditor: the toolbar as one tab stop

- **A disabled tool shows no name.** A natively disabled button takes no pointer, so its tooltip never
  opens: every tool while the editor is read-only, and an action whose `isDisabled` says so. **Repair:**
  a reason for an action (`disabledReason`), which the button already draws.
- **The link button where no link goes is `aria-disabled`, no longer `disabled`**, and its reason is a
  description rather than a `title`. A consumer's test that read either has to follow.
- **Before its editor runs, a server's markup has a tab stop per button.** The one stop is set in the
  browser, and the buttons are disabled until then.
- **The shortcuts are the library's own**, held by a case that presses each one. An extension of the
  consumer's that takes one of them over is not known to the tooltip.
- **Not heard with a screen reader**: `aria-keyshortcuts`, which readers support unevenly.

## The composers' send and its promise (issue #359)

- **An `async` handler that resolves before its request is done opens the latch early.** One that
  starts a request without awaiting it, and gives no `busy`, can then be pressed again after the half
  second that drops the second press of a double click. **Repair:** the
  caller returns the request's own promise, or keeps `busy`.
- **In React a rejection returned to the composer is reported as unhandled**, as from any handler, so
  a caller that returns a request's promise handles its error first. In Vue it goes to the
  application's `errorHandler`, as before.
- **In Vue a `@submit.once` listener's promise is not heard**, and `busy` or an edit releases the latch.

## RichEditor: what mentions, tables and uploads leave open

- **The size grid has no two-dimensional arrows.** Its 36 cells are menu items, and the menu
  engine walks them in reading order with ArrowDown and ArrowUp; ArrowLeft and ArrowRight are the
  menu's own (leave and enter a sub-panel). Each cell is named "3 by 2", and the default size has
  a row of its own, so a keyboard user never needs the grid.
- **A bare trigger whose answer is empty draws nothing.** "No one found" is said of a typed query
  only: an application that searches from the first letter on answers `@` with nothing, and that is
  no search that failed. A rejected query shuts the panel too, and nothing says why; the caller
  reports its own failure.
- **Links: a rule that refuses more than it did leaves the document alone.** `isAllowedLink` is not
  asked about the value, an upload's answer or a command run on the `editor`, so a stored link it
  would refuse stays until a person edits or removes it. A link cut and pasted inside the editor is
  pasted HTML and is asked about; one dragged inside it is moved and is not.
- **No playground page draws a node of the consumer's own** (`richEditorNodeView`): the playgrounds
  depend on no package of the editor library, and a node needs its `Node`. The suites draw one.
- **A new `mentions.items` closes an open list** (issue #358), and the same `@` does not open it again:
  the reader types another. A function written anew on every render therefore closes the list whenever
  the parent renders while it stands open, and one that also renders the parent each time it is asked
  never answers, with one warning in development. A query still running is asked again of the new
  function, and until it answers the older rows stay drawn, busy: none of them can be chosen. A
  function that keeps its identity while the people behind it change is not seen to change; the
  caller then closes the list with the handle's `closeSuggestions()`.
- **The mention list's count is a number, not the names.** The polite region says "Suggestions:
  3" once as the list opens and again when the count changes; the names are read through
  `aria-activedescendant` as the arrows move.
- **A consumer's own extension can add back what the presets hold out.** The presets' nodes keep
  only the attributes `presetRuntime.ts` names, with or without `features`, but `extensions` is
  outside that allowlist as it is outside the `features` one.
- **A file dragged over an editor that takes none still shows the browser's own cursor** (issue #348).
  The drop is cancelled, but the drop effect is not set to `none`: an element round the editor that
  takes the file itself would then get no drop.
- **A node named `image` of the consumer's takes the place of the upload's own picture** (issue
  #347), so its rules are the consumer's: which `<img>` of a pasted HTML it reads, and whether a
  `src` it has is held to the link's schemes. The paste still leaves out a picture whose source this
  editor does not know, and keeps one that names none.
- **The preset libraries' `import()` lines carry `@ts-ignore`**, so a consumer's type check
  without them passes (the proof's plain editor applications run `tsc` and `vue-tsc`); the
  comment silences any other error on those lines too, and their results are read through the
  family's own shapes, which a library release could leave behind without a type error.
- **No upload renders an object URL.** A picture is drawn only from the `src` the callback
  answers, held to the link's schemes, so no `blob:` URL is ever created or allowed; a picture
  shows only once it has arrived. A disallowed or missing answer fails the block and warns in
  development.
- **A paste that carries HTML and no `<img>` uploads none of its files** (a spreadsheet's
  picture of its cells); a file the HTML does not reference (a word processor's embedded picture
  beside text) is therefore lost on such a paste, and arrives by a drop or `insertFiles` instead.
  A paste whose HTML holds an `<img>` and that carries a picture file (a browser's Copy image)
  uploads its picture files and pastes the rest of the HTML without any of its pictures, so a
  paste of a page range that also put one file on the clipboard keeps only that one picture.
- **A pasted picture keeps only a source known to this mount, or one `allowImageSrc` takes**:
  known is every source the document has held since the mount and every one its upload
  answered, and the set only grows, so a picture deleted from the text stays pasteable until
  the editor is remounted. A picture copied from another editor on the same page is dropped. Its
  `alt` goes with it.
- **A preset that fails over a value the plain schema would flatten leaves a read-only editor**
  until the component is remounted; nothing on the box says so beyond the disabled toolbar, and
  the consumer learns it from `preset-error` / `onPresetError`. A value the editor did not write
  (`Hello` without a `<p>`) does not round-trip either, so it is held read-only on that path too.
- **A held Escape is cancelled after the list closes until the key is let go**, from a
  capture-phase listener on `window` while the editor has mentions; a repeat that reaches the
  editor's own handlers in that time arrives cancelled.
- **The family checks neither type nor size, and does not debounce** (the Minors' F13): every
  pasted, dropped or inserted file goes to the callback, which rejects what it will not take, and
  `items` is called on every keystroke of a query. A paste of several files says "Uploading …"
  once per file into one region.
- **Tab walks a table's cells and leaves it at the end**: in the last cell Tab, and in the first
  Shift+Tab, are left to the browser, which moves the focus out of the editor, where the library
  would add a row. A row is added from the table menu only.
- **Pairings a table draws that nothing measures** (kingfisher light, dark, graphite light, dark,
  noix light, dark, by hand with the gate's maths): the mention atom in a selected cell 6.71 9.00
  7.00 5.09 **4.39** 5.93; a quote's `--muted-foreground` in a selected cell **4.00** 6.47 4.76
  6.72 4.81 7.18; the atom in a header cell 7.59 9.67 7.87 5.35 4.83 6.27; a link's `--primary`
  in a header cell 8.95 12.00 9.25 6.32 5.57 7.42. The two under 4.5 are on a transient selection.
- **The Table button sits after every built-in group**, behind its own separator, where the
  approved page draws it in the list group before Link (`docs/design/README.md` has the ruling).
- **`insertFiles` uploads into an editor set non-editable** (`setEditable(false)`), where a paste
  and a drop do not.
- **Over a modal `Dialog` the Vue list counts as inside the dialog through the overlay engine's
  `data-dismissable-layer` attribute**, which it reads and does not document as a contract; the
  React list is inside through the component tree. Both are pinned with a press inside a dialog.
- **The React Escape that closes the list is cancelled before the editor hears it**, from a
  capture-phase listener on `window` while the list is open, so a consumer's own key handler in
  the editor sees it already cancelled; the list is closed through the suggestion plugin's own
  exit, which Escape takes too.
- **A wide table scrolls sideways in a box of its own**, drawn by a node view in the editing view
  only. Whether the owner wants the cells to wrap instead is open; the approved page draws
  neither.
- **The mention list and the upload block were not looked at in a browser** and the `?dev`
  instrument was not run on them. The list is placed by the suggestion library at the caret's
  rectangle, which jsdom does not lay out; the table menu is a declared open state, the list is
  not (it needs typing).

## CodeEditor: what the diagnostics and the Tab hint leave open

- **The Tab hint is off by default.** The editor does not bind Tab (the indent-with-Tab change of
  the plan's C7 is not built), so a hint saying Tab indents would be false on a default editor.
  A consumer who passes Tab indentation through `extensions` turns it on with `tabHint="focus"`.
- **The tooltip is the library's.** Its wording and positioning are CodeMirror's; only its colours
  are restyled. The problem list is the accessible route to every message.
- **A diagnostic that names a column past the end of its line** is clamped to the line's end,
  and one with neither a range nor a line is dropped without a warning.
- **Not checked in a real browser**: the wavy underline and the column's look were read from the
  class strings and in jsdom only; so were the problem list's cap and scroll, the Tab hint's room
  (pinned as a rule of the view's theme that matches the content element, not as a painted
  padding) and the hint's place above the list. With `maxHeight` alone the box's height is
  indefinite, so whether the editor scrolls under a shown list rather than running under it is
  unseen.
- **The library's own lint panel is reachable.** `basicSetup` binds Ctrl/Cmd+Shift+M to it; with
  diagnostics it opens a second, unthemed problem list inside the view, whose chosen entry paints
  `.cm-lintRange-active` (`#86714a80`) under the text, a ground the gate does not measure.
- **The lint tooltip is `position: fixed` at `z-index: 500`**, the library's base theme, outside
  ADR 0018's scale and above every shell while it is open (the gutter's 200 is the same kind).
- **The tooltip names no severity**: its edge is removed, so two problems on one span read as two
  lines of text. The messages are text nodes in the tooltip and the list, never HTML.
- **The hint and the list differ from the page in small measures**: the hint is `right-3` against
  the page's 8px, a 4px gap against 6px, 11px against 11.5px, and its chip has no weight 600 and
  no least width; the tooltip's padding is 4 by 8 against 6 by 10, with no shadow; `text-left` and
  `right-3` are physical where the neighbours use logical utilities.
- **The 26px under the last line stays while `tabHint` is `'focus'`**, focused or not (the page
  says while focused): a padding that came and went with the focus would resize an editor that
  follows its document at the moment a press lands below it.
- **"Without `@codemirror/lint`" is proven for the type check and the entry chunk only.** The
  library reaches every install through `codemirror` and pnpm links it to the package's optional
  peer, so the proof's plain applications cannot show a build in which it is truly absent; they
  show that the family's `import()` of it type-checks without its types being read and that its
  gutter is in no chunk the entry loads statically (`scripts/tarball-proof.sh`, section 11).

## Comments: what events and attachment boxes leave open

- **A size's unit is not localised.** `formatBytes` writes the number in the page's language and
  `kB`, `MB`, `GB` and `TB` in every one, also where a language has its own (French "Mo").
- **An attachment address is checked by scheme only.** `http:`, `https:` and relative links are
  drawn; a preview also takes `blob:` and `data:image/`. Where a link points is the consumer's
  business.
- **The family exports no file glyphs per type.** Every file without a picture draws the same
  document glyph.
- **Events are not part of `examples/comments.*`**, which still show a message and a thread.
- **A picture that fails to load leaves a muted 28px square**; nothing falls back to the glyph.
- **A name cut short has no `title`**: the full name is in the link's accessible name only.
- **`href=""` passes the rule** and draws a link to the page itself.
- **`CommentNode` carries `kind?: 'comment'`**: a consumer's own record with a `kind: string`
  field no longer type-checks against it, and one whose `kind` is `'event'` is drawn as an event.
- **The scheme rule counts `//host/path`, `\\host` and `/\host` as relative**, which leave the
  origin (no worse than the `https:` it allows), and lets an address with credentials through.

## The root `test` script stops at the first failing workspace

`pnpm test` is `pnpm -r --if-present run test && node --test "scripts/**/*.test.mjs"`, so a red
workspace suite hides the scripts suite, which is how two commits of the editors stream went in
with `component-api.test.mjs` failing. The script is left as it is; a gate run is therefore made
per package (`pnpm -r --no-bail test`, then the scripts suite on its own), and a red workspace is
never read as saying anything about the scripts.

## Section nav: what the work did not see

- **The marker moving was not seen.** The work was done without a browser: the observer, the scroll
  and `scrollend` checks and the page-end rule are driven by a stand-in observer, stubbed element
  tops and a stubbed `scrollTo` in both suites and in core's. Smooth scrolling and its stop under
  reduced motion are asserted as the options passed to `scrollTo`, not watched.
- **An inner scroller is followed only when it is named.** The nav watches the window unless it is
  given `scroller`; given one, the observer's root, the scroll listeners, the page-end rule and the
  follow are that element's. A page that does not scroll at all is never at its end, so it marks
  by the line alone and does not mark the last section for good.
- **The observer is built once per id list and scroller** (`offset`'s value, a frame bar measured
  later, and a section whose element mounts after the nav do not rebuild it); the scroll check
  reads fresh values, so the answer is right at the next scroll. A custom property is read with
  `parseFloat`, so a value not in pixels misreads (`3rem` is 3).
- **The marker during and after a follow** walks every section a smooth scroll passes, and a
  section followed near the page's end can settle under the page-end rule on the last one, focus
  on the followed heading (owner item: hold the followed id until the next user scroll).
- **Two sections whose tops are under 4px apart** mark as one: following the first lands it on the
  line, where the second is inside the 4px slack too, so the second is marked.
- **A `scroll-margin-top` more than 4px over `offset`** marks the previous section after the
  browser's own jump to `#<id>` (a load, a link opened in a new tab): 64 against 56 marks the one
  before, 60 the right one. A follow from the nav lands on the line and is not affected.
- **React's `followsHere` restates `lib/linkPress.ts`'s `followsInPlace`** plus the prevented test.
- **A page with more sections than fit beside the content** (the nav's own scroller inside its
  sticky box, with the ring room) is not drawn; the page lists it under "Needs a mockup".

## Detail layout: what the work did not see

- **The sticky column was not seen sticking.** No browser: the class is asserted, not watched, and
  a column taller than the viewport (a long nav) scrolls away with the page instead of scrolling on
  its own, which the page lists under "Needs a mockup".

## Page header: what the work did not see

- **The density rules were not watched taking the header.** The DOM shape the selectors in
  `density.css` name is asserted in both suites; the compact and dense paddings were not seen in a
  browser.
- **The back link goes through the link door in both packages**; without one it is the Vue
  `RouterLink` where one is registered, and in React a plain anchor that `onNavigate` routes.

- **The density rules for the header are Task 20's.** `density.css` names the identity's `h1`; the
  family's own classes give any `titleAs` and the tabs' padding the same compact and dense values,
  which is a second place those figures live until the rules name them. With no back link the
  heading's line is the identity's first child and takes the 11px meant for the back link, so plain
  text in `badges` shrinks there (a `Badge` sizes itself).
- **Dense density puts the back link, the title and the description on one baseline row.** Nobody
  has seen it (owner item).
- **Right to left: the back caret is not mirrored**, as no family's caret is, and a title that
  starts with a neutral character takes the line's direction inside its `bdi` (`dir="auto"` on the
  heading is the later cure).

## Settings: what the work did not see

- **The stacking below `sm` was not seen.** The classes are asserted; the 375px layout was not
  looked at in a browser.
- **A row hands no `required` or `disabled`.** `attrs` has the form field's shape, but the row has
  neither prop, so those keys never appear; a disabled setting is the control's own `disabled`.
- **A card's title line with an action is a containment box.** Its container query needs a size
  container, which also makes the line the containing block of an absolutely or fixed positioned
  descendant and a stacking context: a menu or a popover drawn in place as the action is placed
  against the line, not the page. The line takes no width from its content, so in a card that
  shrinks to fit the title can collapse. The docblock says both; neither was seen in a browser.

## Save bar: what the work did not see

- **The bar was not seen sticking.** Its `sticky bottom-0` is asserted; that it sticks to the
  viewport's foot inside a `SettingsCard` (which is `overflow-visible` for it) and nowhere else was
  not watched in a browser, and an ancestor that clips stops it, as it stops any sticky part.
- **What a screen reader says was not heard.** The status line is always mounted and changes in
  place; whether "Saved" and the error are announced in each reader was not checked.
- **The React timer restarts when `savedFor` changes** while the bar says "Saved"; the Vue one keeps
  the time it started with.
- **The focus moving to the bar was not seen in a browser.** When the focused button leaves (Saved
  draws none), the root takes the focus (`tabindex="-1"`) and is named "Saved" while it says so;
  after a failed "Save and close" the focus goes to Try again. When Saved then expires the focus
  stays on the now empty, unnamed root. Whether Saved should keep a focus target, or the focus return to the form,
  is an owner item. React tracks the focus with its focus events, and a blur whose target has left
  the document does not count as leaving.
- **The reasonless error is cut from the label with a pattern**: "Could not save: {error}" with the
  reason and its colon removed. A catalogue whose wording does not end in the reason breaks it; an
  eleventh key for the reasonless error is the owner's.
- **A consumer `class` stays on the root while `clean`**, where nothing is drawn.
- **A bar outside a `<form>` does nothing on Save**, and only the docblock says so (owner item: a
  `save` event for a page with no form).
- **The 375px wrap of the German buttons was not seen**; the classes are asserted.

## Callout, stat tile and appearance picker: the stage 3 fix wave's parked items

- **Callout: only `p + p` is spaced.** A paragraph beside a list, or a list between two
  paragraphs, gets no gap from the body; whether those joints want one is the owner's.
- **Callout: a development warning fires at mount only.** A callout switched to `display` with
  actions, or to a sized banner, after mount says nothing, in both packages (the house pattern).
- **Stat tile: `valueTone` inks the no-value dash too.** With a state and `value: null`, the dash
  takes the tone's ink (a red dash under `danger`); not in the mockup, untested, the owner's.
- **Appearance picker: the React note takes the focus when a reason arrives while open.** Its
  effect follows `open` and the note's id; the Vue picker watches `open` only. Read from the code.
- **Appearance picker: the readable pin covers four cases.** `groups: []`, one group and a reason
  without `disabled` were compared by hand at the review only; nothing holds them afterwards.

## CalendarView: what the work did not see

- **Not seen in a browser.** The grid, the joined bar pieces, the sticky heads, the now line and the
  "+n more" panel are read from the class strings and the suites; no browser has painted them, and
  the `?dev` instrument was not run on the pages.
- **A bar's start edge is not measured.** It is the tone's role as a 3px start border beside the bar's own
  10% wash of that role (for the info tone `--info`, written `var(--info, var(--primary))` in
  `EDGE_ROLE`, on a 10% `--info` wash), and an indicator's ground is a bare role, so the contract
  has no spelling for it. The title ink on the wash is the badge tones' entries.
- **Closed on 2026-12-25: the focus ring on a tone wash.** `--ring` on a bar's or a block's 10%
  tone wash over a card read 2.85 / 2.86 / 2.87 / 2.81 (info, success, warning, danger) in noix
  light. With noix light's `--ring` at `#008a9e` (the owner's palette decision) the four entries
  read 3.55 / 3.57 / 3.58 / 3.50 there and are enforced. `--ring` against the card reads 4.09,
  against the neutral bar's `--muted` 3.76 and against a hovered row's 50% `--muted` wash 3.94, all
  noix light at worst; the card and `--muted` are entries now.
- **`--ring` on the bare card and on a hovered row, by hand** (gate maths, house order): against
  `--card` 9.34 12.11 9.65 6.46 4.09 7.51; against the 50% `--muted` wash over it 8.95 11.14 9.25
  6.02 3.94 6.97 (noix light re-derived after its `--ring` moved to `#008a9e` on 2026-12-25).
- **All-day events given as UTC midnights cover two days** in every zone but UTC (Los Angeles the
  8th and 9th, Berlin, Tokyo and Kiritimati the 9th and 10th); both docblocks say to pass
  date-only strings for all-day events.
- **A month row is 18px tall** at the normal size, under the 24px target. The touch size takes it,
  "+n more" and the bars to 32px since stage 4 ("Touch size: the parts it does not reach"). Every
  event in a crowded day is still reachable from "+n more", which is the only way to the rest of
  that day in the month, unless `showAllEvents` lists them in the cell.
- **The compact presentation was not seen in a browser** (stage 12, 2026-12-18). The strip, its
  dots, the filled chosen number, the inset `--primary-foreground` ring on a chosen today's fill, the day list
  and their touch sizes are read from the class strings, `control-size.css` and the suites; no
  browser has painted them and the `?dev` instrument was not run on the "On a phone" blocks. Under
  `layout="auto"` a Vue page draws one full frame before a phone turns compact (a React client
  render reads the viewport at once; a hydrated page draws full until it has hydrated); that frame
  has not been watched either.
- **Closed on 2026-12-25: a caller's danger status badge on a hovered compact row** read 4.43 in
  kingfisher light (4.43 5.02 5.33 4.70 4.68 5.45 in house order): the badge's 10% `--destructive`
  wash over the row's 50% `--muted` wash over a card, a wash over a wash with no spelling. The
  owner's palette decision on the danger wash ink deepened it: 5.19 5.02 5.33 5.71 5.63 5.45 by
  hand. Info, success and warning clear.
- **The rule under the compact strip is a row rule**, `--border` against a card, recorded at 1.26
  1.32 1.28 1.33 1.26 1.43 and not enforced, as every row rule is; the pressed day carries the
  choice.
- **The weekday on a hovered strip day clears by 0.03 in kingfisher light**: `--muted-foreground`
  on the 50% `--muted` wash over a card, 4.53 6.36 5.37 6.70 5.33 7.07, the table row's entry.
- **Today's ring on a hovered strip day reads 2.91 in kingfisher light**, under 3:1: `--brand-alt`
  against the 50% `--muted` wash over a card (2.91 7.28 5.45 7.26 5.84 6.76 in house order, by hand
  with `contrast.ts`), for an unchosen today's inset ring; a chosen today's ring is drawn on its
  fill and is not read against the wash. The day's name and `aria-current` carry today, so it travels with the rung decisions beside the
  date fields' ring.
- **The agenda and the week order a timed job over several days differently.** The agenda places
  it among the day's timed rows by the minute its part starts; the week draws it in its all-day
  lane, above the hour blocks. Owner item if the two should agree.
- **No swipe between weeks** in the compact presentation: Previous, Next and PageUp and PageDown
  turn the week, and a horizontal swipe on the strip does nothing.
- **The React compact rows are drawn inline, not memoised**: every row is drawn again whenever the
  calendar is, where the other presentations' events are memoised.
- **The week does not scroll to an hour on open**, so a range that starts at midnight opens with
  the working hours and the now line below the fold.
- **`en-US` hour labels are "12:00 AM" in the 52px hour column at 10.5px**; not seen in a browser.
- **The week start is read as the date fields read it** since the fix wave (`weekStart`, else the
  date defaults', else Monday), reversing the stream's ruling; `'locale'` gives the language's
  week. An owner item if the language's week should be every date family's default.
- **A timed event across midnight shorter than 24 hours is two blocks in the week**, split at
  midnight and each named with its real start and end, and one item on its first day in the
  month, reversing the stream's ruling (a bar). 24 hours and longer is a bar. The agenda and the
  compact list list it on every day it touches since stage 12: the first day from its start until
  24:00, the last from 00:00 until its end, a day in the middle "All day".
- **A bar's title runs on over its pieces** (the lead piece's label takes the inline size of the
  pieces it joins; the later pieces are `static`, so the positioned lead paints its title over
  their washes). The size is computed from the cell's padding and border, not measured, and has
  not been seen in a browser; at a week row's end it is cut where the row ends.
- **Forty events in one hour are forty slivers** in the week: blocks share the width in equal
  columns with no cap and no "+n" (about 3px each on a desktop column). Parked.
- **Clocks going back: two events at the same wall time an hour apart** (25 October, 02:30 CEST
  and 02:30 CET) share column 0 of 1 and are drawn on top of each other. Parked.
- **`day-open` has no pointer path**: Enter on a day calls it, a press on a day calls nothing, as
  the spec has it.
- **The agenda's status slot is inside the row's button**, so what it draws is not read (the name
  carries `status`) and nothing interactive belongs in it; the docblocks of both packages say so.
- **`calendarLocale('de_DE')` gives the runtime's language**, where the date fields fall back to
  `de` for a refused tag (`docs/usage.md`): two fallbacks on one page for one bad tag. Both
  packages read the language once per render and do not follow a later `lang` change.
- **Core's public API took ten calendar names beyond the spec's list** (`addDays`, `zonedMinutes`,
  `calendarRange`, `calendarStep`, `calendarLocale`, `calendarText`, `calendarIsAllDay`,
  `calendarEventTime`, `calendarEventName`, and the fix wave's `calendarDate`), shared by both
  packages. `addDays` is a general name for a barrel. Owner item: amend the spec's list or keep
  them off the barrel.
- **Today's agenda badge is neutral** (spec V9) where the mockup draws info. Owner item.
- **Event links and the extra rows were not seen in a browser** (2026-12-18). An event drawn as an
  anchor or as the door's component, and a month day with `showAllEvents`, are read from the class
  strings and the suites in jsdom; the bars' pieces lining up across a day that grew, and the
  touch size's 2.125rem implicit rows, are unseen.
- **Space on a linked event scrolls the page** (or the week's hours), as it does on any link; it
  does not follow it, Enter does. A linked event's Space was a press while it was a button.
- **What `event-content` draws is not read.** The name stays the one the calendar builds, unless
  `eventLabel` extends it; a caller who shows words in the slot and does not give them to
  `eventLabel` fails WCAG 2.5.3, and nothing can check it.
- **A slot that draws more than one line is cut** to the title's one line with an ellipsis. Since
  stage 13 an event's `detail` takes a second line with `eventLines` 2 (and as many whole lines as
  a week block's height leaves); separate place and note fields are not built.
- **With `showAllEvents` a busy week makes the month taller**, with no cap, by design: every event
  of a day is in its cell, so a month of crowded days can be taller than a screen.
- **An empty `event-content` differs between the packages.** A Vue slot that renders nothing draws
  an empty title; a React `eventContent` that returns `null` or `undefined` draws the title.
- **The Vue `event-content` is handed on as one function for the calendar's life**, so a change to
  one event draws no other again. The cases where the slot's function is replaced while an event is
  unchanged (two `#event-content` templates switched with `v-if` / `v-else`, a render function or
  JSX caller whose slot closes over a value read in its own render, a slot that reads a `v-for`
  item or an outer scoped slot's value when that object is replaced) would keep the old content on
  every unchanged month row, bar piece and week block; the calendar notes the slot's function in
  `onBeforeUpdate` and draws every event's content again when it changed (a case in the Vue
  suite). What stays: a plain, non-reactive value the slot reads, changed in place with no new
  slot function and no reactive change, shows only where an event is drawn again. A slot that is
  not compiled stable (a render function's, the mounting library's) is a new function on every
  render of its parent, so there every event's content, not its button, is drawn again each time.
- **An inline React `eventContent` draws every event again** on each render of the calendar,
  function or element alike, because it is a new prop for every memoised event; `useCallback`,
  `useMemo` or a module value keeps them. Both the prop's docblock and the family's render suite
  say so.
- **`eventHref` writes the address as given** (inherited from the link door, ADR 0029): an address
  with an unsafe scheme is not refused. React 19 blocks a `javascript:` address itself and Vue
  does not; refusing them belongs in the door, for every link family at once.
- **Under a real `RouterLink` the anchor's classes are the button's plus the router's**
  (`router-link-active`, `router-link-exact-active`, and `aria-current="page"` on the current
  route), as on every link family's rows.
- **The React door is regression-proven** (fix wave, 2026-12-10): with `CalendarView` exported
  from the React barrel only, a whole `pnpm proof` run passed every Vue step, the React application
  and the core-only build, and failed at the React bare application's graph check, which named
  `calendar-view/index.ts`, `CalendarView.tsx`, `date-picker/CalendarPanel.tsx` and
  `dateDefaults.ts`. Reverted with `git checkout` of the barrel.
- **Editing was not seen in a browser** (stage 13, 2026-12-19). Moving, resizing and marking by
  pointer, the keyboard carry, the lifted copy over its ghost, the grip, the mark and the hint bar
  are read from the class strings and the suites, which mock every box the engine measures; no
  browser has painted them and no finger has dragged one. The page's "Not verified" items stand:
  the copy over neighbours in a narrow work-week column, the grip zone's hit-testing below the
  block, and auto-scroll at the box's edges with a finger.
- **The grip's `pointer-coarse:` half was seen only in jsdom**, which matches no pointer media
  query, so the suites read the class strings and the touch size's rules
  (`tokens/src/control-size.css`) rather than a coarse pointer's cascade.
- **The lifted copy's time line is rewritten** while it moves: the page draws the copy as a clone
  of the block, and the clone's time is written over with the proposed range on every move, so a
  caller's `event-content` (`eventContent`) in the clone keeps its own words while the time beside
  it changes.
- **No undo, and no pending look after a drop** (decision 5A): the block snaps back to where
  `events` says it is until the caller's new array arrives, and a caller who refuses the change
  simply does not replace `events`. A slow caller shows the old place in between.
- **Month and all-day dragging is not offered**, nor moving across ranges, crossing midnight,
  events of 24 hours or more, or resizing the start; only a timed single-day block of the day, days,
  work week and week views moves.
- **The lift ring is hidden under focus** (decision 20): one element shows one ring, so a block
  carried by keyboard shows its inset focus ring and keeps the lift's shadow; the `--primary` ring
  is drawn only while the block is lifted without focus (a pointer drag). The cascade suites pin it.
- **The day header's description is read only after mount**: `aria-describedby` names the header's
  box once the box is drawn, so a server render and the first frame carry no description.
- **The lift ring over a caller's colour or custom tone has no spelling**: the contract's lift
  entries name the four state tones' washes; a colour tone's wash is derived at run time, so the
  ring on it is measured by hand only, as the inset ring's is ("Colour tones: what no entry can hold, and what is the owner's").
- **The keyboard carry may lose the focus on a Tab drop across days**: the drop replaces the block's
  node when its day changes, and the browser moves the focus from the node it left, which the suites
  cannot reproduce in jsdom.
- **A span of days reads no `from` and `to`** (issue 161, the owner's ruling of 2026-12-22): the
  `days` view shows 1 to 14 days from `date`, which covers both cases the issue named. A range
  with its own end is not built.
- **The days view's week number is its first day's week**, so a span that crosses a Monday is
  named by the earlier week; the week's own number reads its middle day.
- **Three lines are not seen in a browser**: a row's three lanes, a block's clipped lines and the
  touch size's 13px lines are read from the class strings and the suites. A caller's third line that
  draws something taller than a line is cut by the row's lanes and the block's height, not measured.
- **The month's subgrid is not seen in a browser** (stage 22, H): the week row's tracks, the cells
  as a subgrid of them, the 4px the edge tracks keep in place of the cell's padding, the week
  number's span and the measured column head are read from the class strings, the compiled
  utilities and jsdom, which lays nothing out; no browser painted a header that wraps.
- **A month cell's day press is not seen in a browser**: `calendarCellGround` decides from the press's
  target in jsdom, where a press on the cell's border, on the 1px rule between cells or on a
  touch's drag that ends elsewhere was not tried.
- **The wall was seen in a browser once, and its fix is not seen yet** (stage 22, W): at 18px in a
  710px pane the seven columns were 101px and "Wednesday", the Today badge, notes and titles ran
  past them, under the 42rem stacking first built. The fix (9em of the wall a day, by the count of
  days, and long words breaking) is read from the class strings, the compiled utilities and the
  suites; that a container query's em is the query container's font size was checked in Chromium
  156 on a probe, not on the wall. Between 9em a day and the widest column a long word wraps
  mid-word, which is the fallback, not the look; the `?dev` instrument was not run on the scenes.
- **The wall's threshold counts days, not words**: 9em a day whatever the language, so a weekday
  longer than its column above the threshold still breaks mid-word, and a seven-day wall at 18px
  stacks under 1134px of its own width.
- **The wall's tone edge is measured against its card only.** The edge is the tone's role on the
  entry's bare card (the sparkline's, the radio circle's, the success, warning and info entries
  against `--card`), so a caller's colour tone or `{ wash, ink }` tone draws its own edge colour,
  which no entry holds; its title keeps `--foreground`, so nothing is read on the colour.
- **A server marks no day of the wall as today unless `now` is given**: the clock is read once
  mounted, so the first frame of a server-drawn wall has no bar, no "Now" badge and no muted ended
  title, and they appear after hydration. A wall that is never hydrated never marks today.
- **The wall's ended and running marks follow the minute tick**, so an event that ends is muted up
  to a minute late; an all-day part is neither ended nor running.
- **The wall's badges keep their padding in rem.** "Today" and "Now" take an em font size, but the
  badge's own padding and radius are its rem utilities, so at a large font size they read a little
  tight; the badge family's string is left as it is.
- **An ended event says so only by its muted title.** The muted ink carries it for a reader who
  looks; the hidden words name the state (tentative, cancelled) and `status`, and say nothing of
  ended, as the running event's "Now" badge is read aloud.
- **The usage example does not show the wall**: `layout` is an optional prop, which the example
  rules keep out of the example; the playgrounds' "On a wall" scene is where it is drawn.
- **A wall is not a live region.** Nothing announces a new day or a new entry; a screen across a
  room is read by looking at it, and the status line is not drawn.

## Dialog on phones: what the work did not see

- **The phone forms were not looked at on a phone.** `fullscreenBelow` and `sheet` are pinned by
  their class sets in jsdom with `matchMedia` stubbed; `100dvh` under an on-screen keyboard, the
  safe area under a home indicator and the sheet's slide-in are unseen.
- **One Escape closes two layers in a React dialog on this branch**: the overlay engine's dialog
  listens for Escape on the document in the capture phase, so the React `SearchSelect`'s own
  handler (bubble phase) runs after the dialog has closed. The fix is `main`'s `useEscapeGuard`,
  not a listener of this branch; the case that shows it (`DialogPhone.test.tsx`, "closes the
  picker first: SearchSelect") was a todo until the merge and is a case now, run and passing on
  merged `main`. The React
  `AppearancePicker` and `DataTable` handle Escape with the same bubble-phase shape and were not
  checked inside a `Dialog`; the Vue engine's listener is a bubble one and the Vue cases pass.
- **The on-screen keyboard can cover a full-screen form's footer.** `100dvh` follows the browser's
  bars only: Safari on iOS never resizes the layout viewport for the keyboard, and Chrome on Android
  has not since version 108 unless the page opts in (`interactive-widget`). A form that keeps its
  footer above the keyboard (a `visualViewport` reading) is an owner decision.
- **The full-screen form clears the top and the bottom safe area, not the sides**: a phone held
  sideways with `viewport-fit=cover` can put the notch over the panel's start or end padding.
- **An editor in a dialog's body is not its first field yet**: the editors build their editable
  region after the dialog has placed the focus (the Vue rich editor and comment composer, and the
  code editor in both packages, which imports its library in its effect), so `first-field` passes
  on to the next field. The React rich editor and comment composer are in time.
- Parked from the branch review: the React dialog reads `matchMedia` itself beside
  `lib/useMediaQuery.ts`, a second reader, so that a dialog without `fullscreenBelow` asks nothing.
- Parked: the Vue `ResultWindow` and the Vue composites pass `sheet`, `fullscreen-below` and
  `initial-focus` through to the surface as attributes, where the React prop types refuse them.
- Parked: a caller's `class="max-w-sm"` still wins over `max-w-none` in the full-screen form.
- Parked: a consumer `p-4` on a full-screen `Dialog` replaces the top safe-area padding
  (`pt-[max(1.5rem,env(safe-area-inset-top))]`), so the header can sit under a notch.
- Parked: a result-window row's class attribute holds the shipped tokens in another order
  (`text-sm flex-col` where it read `flex-col rounded-md`); the render is the same.

## Navigation counts: what the work did not see

- **A markup drawer cannot feed the menu button while it is shut**, which is when the button is
  seen: it mounts no rows. It says nothing while shut (never a 0 or a stale figure), reports once its
  rows are in when it opens, and only a changed total. A markup consumer passes the button's
  `waiting` themselves (`navCountTotal` over their data, or their own sum); the object door sums
  its data from mount. Owner item (nav review F1): a hidden collector that mounts the rows of a
  shut drawer was not built.
- **A rail group holds its rows' sum while they move into its flyout** (Vue: the panel arrives a
  few ticks after the rows leave the column); a hold whose rows never return ends after 1 s.
- **Whether a shut group shows that something waits inside it** is the owner's (nav review): today
  neither a shut column group nor a rail group trigger does, and the mockup draws no group.
- **No `bdi` around the row trigger's name and e-mail** (an LTR address in an RTL page truncates at
  the wrong end); the shipped identity block has the same.
- **`countCap` of 0 or a fraction reads `0+` or `99.5+`**; nothing validates the cap.
- **The contract `site` strings were not checked for the user menu's row trigger.**
- **A user-menu link row's `href` goes through core's `safeHref`** (folded at the merge, both
  packages): http, https and a relative path are drawn; `javascript:`, `data:text/html` and every
  other scheme, `mailto:` and `tel:` included, draw the row with no `href`. Whether `mailto:` and
  `tel:` should pass is the owner's (nav review, item 3); the helper's rule is shared with the file
  upload and the comment attachment, so widening it widens theirs.
- **The mockup's drawer close button is `--muted-foreground`**; the built one keeps the ghost
  button's own ink (recorded in `docs/design/README.md`).
- **Not seen in a browser.** The pill's 18px minimum, the rail's 15px number and 8px dot on their
  2px rings, the drawer's 288px panel and its header rule are read from the class strings and the
  suites; no browser has painted them and the `?dev` instrument was not run on either page.

## Tabs and the notification list: parked from the whole-branch review

- **The tabs menu is not walked.** It draws only below `md` and the contrast walk runs at the pane's
  width, so no open state is declared for it on either page; its rows' hints and tick are unread.
- **A fourth `--primary-on-wash` on `--accent-tint` site.** The untoned count inside the tabs menu
  button (underline variant) is that pairing on the outline button's fill; CLAUDE.md names it
  with the other three, and the gate still cannot measure kingfisher dark's tint.
- **The wrapped strip's underline at each row's foot** is true by construction and seen in no
  browser; "wraps instead of scrolling" asserts class names only, and pill + menu has no case.
- **Vue draws the bar for the first client frame** of an `overflow="menu"` Tabs on a phone (the
  breakpoint's `initial`); the panels are not remounted, the strip flashes once.
- **The menu button's name does not say what it switches** ("Alerts, 3", not the list's label).
- **The notification foot's "latest"** is the page's claim: it assumes `items` is the latest-first
  window of the unread, which a narrowing filter chip makes false.
- **`seeAll` goes with the foot sentence** (owner item): with no unread row listed the sentence is
  not drawn, and the link to every notification with it, in both packages.

## SearchSelect: the mark, the unavailable value and the tree additions

- **A held Escape closes one layer, by a hold that ends on `keyup`.** The press that closes the
  list arms a window capture listener that cancels and stops every Escape repeat until the key's
  `keyup` or the window's `blur`; a fresh press ends the hold too. Escape is therefore a dead key
  for the repeats of that one press, on purpose, whatever has focus. A system that sends no
  `keyup` after a hold (focus leaving for another window keeps the `blur`) is not known; jsdom
  dispatches the events, no browser was used. `SearchSelect`, `MultiSelect` and the tag input,
  in both packages, take the rule from one helper each.
- **The new trigger parts do not take the touch size.** Main's `control-size.css` sets option rows
  to 18px type and 11px block padding; the dot's `mt-[5px]` and the glyph's `mt-0.5` centre on a
  20px line, so both sit about 3px high there, and the trigger's 11px hint and the unavailable tag
  keep their size in a 48px trigger. Recorded under "Touch size: the parts it does not reach";
  the rule belongs beside the reach suite.
- **The clear button's room is logical on the new parts only** (`me-6`); the label's `pr-6`, the
  clear button's `right-8` and the label's `text-left` are BASE's and stay physical.
- **A glyph from the slot is the caller's to colour.** In a row it takes the description's inks; a
  glyph that names its own colour is not measured against the row's washes.
- **The colour dot is decoration** (`ring-foreground/15`, the swatch's recorded edge). A caller's
  `colour` is not measured; the label carries the meaning.
- **`update:open` / `onOpenChange` reports, does not control**: there is no `open` prop, a Vue
  `v-model:open` follows the list without opening it (and writes no attribute), and an unmount
  while open sends no `false`. Whether the event stays as public API is the owner's.
- **Not looked at in a browser**, and the `?dev` instrument was not run on the new demos.

## ColourPicker: mixing a colour

- **The system picker was not opened in any browser.** jsdom has no picker: the suites dispatch the
  native `input` and `change` events. What keeps the panel open is the engines' rule, by reading:
  both dismiss on a pointer press outside and on a `focusin` outside, and a window losing its focus
  to a system dialog sends neither. The suites pin that rule (a `focusout` to nothing and a window
  `blur` leave the panel open, a `focusin` outside closes it), not a browser. A system that sends
  `change` while its picker is still open (it differs from one system to the next) closes the
  panel at the first movement, because `change` goes through `pick`.
- **`#000001` is the one colour that cannot be mixed from an empty field**, the near-black the well
  holds then; it is not one a person picks by eye.
- **The well takes the touch size since stage 4**: 48 x 48 in a 56px row (`colour-picker-well`).
  The panel's width and its "Custom" disclosure do not; recorded under "Touch size: the parts it
  does not reach".
- **The React well listens for the native `change` itself**, because React's `onChange` fires on
  every `input`. A picker that reports no `change` (some systems close without one) emits nothing.
- **The hex field now ignores an Enter an input method composes with**, with or without `mixable`.

## TimeZoneSelect

- **The device's zone is the runtime's.** There is no server-safe answer: a page rendered on a
  server reads the server's zone. The Vue family's example renders and hydrates without a
  warning (ADR 0034), but server and client ran in one zone there, so a difference was not
  tested.
- **The offsets are read when the list opens** (or for `now`). The closed trigger's offset is read
  at mount or at the last opening and never refreshes on its own, and a list left open across a
  change of summer time shows the old offsets until it is opened again. An offset is kept per zone
  and quarter hour, and only for a quarter that reads the same at both ends, so a change at a half
  or a quarter hour (St John's, Lord Howe) is read on the instant's side of it.
- **The first opening builds every row**: about two formatters per zone (one per zone, one per zone
  and language), several hundred in all; later openings in the same quarter hour and language build
  none. Measured in Node 24 (ICU 79.1, RSS with a forced collection): the first full list costs
  about 36 MB. Unbounded, each further language added about 15 MB, never released (483 MB after 30).
  The caches now keep two languages (their formatters and up to four lists each, the least recently
  used language going whole), 1024 zones and 10,000 offsets: 105-115 MB after 10, 20 and 30
  languages, 186-338 MB over three more rounds of 30, which is the allocator not handing memory back
  rather than growth (the cache sizes are pinned). A third language costs about 40 ms to build again.
- **The language is resolved by the date families' rule, written out.** The day a date defaults
  provider carries a locale, `dateDefaults` has to move out of the date-picker door directory so the
  zone select can read it (spec 9.2); until then nothing public sets one and the two agree.
- **Two spellings of one zone** are matched by the runtime's canonical id and a map of eight pairs;
  an alias outside the map on an engine that keeps the spelling it is given (`US/Eastern`) is shown
  unavailable. Parked: localised city names (a German reader's "Moskau" finds nothing), `Etc/GMT±n`
  labelled against its own POSIX sign, `UTC` shown with both its name and "UTC+00:00", a search
  for "5:30" without a sign. **Closed: generic names matched only with their diacritics.**
  `matchTimeZone` folds both sides with core's `foldSearch`, so `mitteleuropaische` finds a name
  written with its umlaut, and an accented query finds a plain city.
- **Generic names are the runtime's** (`longGeneric`), so two browsers can name a zone differently;
  where `Intl` has none the row has no description.
- **Every zone the runtime knows is several hundred rows**; nothing virtualises the list.
- **Not looked at in a browser**, and the `?dev` instrument was not run on the new pages.

## DateTimePicker: the zone in the box

- **"The reader's zone" is the runtime's, compared by zone**, through core's `sameTimeZone`: two
  spellings of one zone are the reader's own. An alias outside core's map, on an engine that keeps
  the spelling it is given, still reads as foreign.
- **`DateField` takes an `adornment`** (a Vue slot, a React prop) for it; the date family's own
  pickers pass none. The shared directory is touched by that one addition.
- **The city is the zone id's last segment**, in English; there is no translated city name.
- **The container threshold was not looked at in a browser**, nor was the `?dev` instrument run on
  the new demo. The fix wave moved the container off the field (a shrink-to-fit field with
  inline-size containment sizes to nothing) onto a part inside the zone; the zone takes at most 30%
  of the box and shrinks to its city, with a 5.4rem floor (the city's threshold), so `UTC` takes
  5.4rem. That painted result is unseen too (jsdom pins the classes only), and so are a field in a
  table cell and one in a `w-fit` popover panel, where the zone adds its city's
  width (a percentage cap does not bind while the box sizes itself).

## Prose: what the container leaves open

- **A bare child table does not scroll in its own box.** Prose moves no node a framework placed,
  so a table given as a child is boxed only when the consumer writes `ProseTable` around it; a bare
  one is drawn as a plain table and, when wide, overflows the container. Whether the children door
  takes that shape (the part) or a raw `data-slot` wrapper is the owner's.
- **Tables read differently in the editor and in Prose**: bordered cells on a 50% `--muted` head
  in the editor, the mockup's frame and row rules in Prose. Which look both should take is the
  owner's; the mockup's stands in Prose for now, except that its cells wrap as the editor's do
  (issue #361). A table of short values keeps its words whole and scrolls once they no longer fit;
  a consumer who wants one line per row writes `whitespace-nowrap` on the cells.
- **The editor itself is not right-to-left safe**: its list indent and quote rule are physical, and
  pinned so; Prose restates those three logically.
- **h5 and h6 have no margins of their own** (the editor and the mockup draw none); an offset level
  of 5 or 6 takes the `h4` look.
- **A caption is drawn as the browser draws it**, centred, in the body ink.
- **The ring room is the host's.** A stop's ring is drawn outside its box, which clips only its own
  content; a host that clips the container with no padding cuts the ring.
- **Not seen in a browser**: the scroll boxes, the stop and its ring, the density rhythm and RTL
  were measured in jsdom and in the compiled CSS only, not painted.
- **The offset look wins a tie by emission order** (parked): `[&_[data-level='2']]:mt-5` and
  `[&>:first-child]:mt-0` weigh the same, and Tailwind emits the second later today, so an offset
  `h1` that opens the content is flush. Nothing pins the order: a cascade test in both orders, or
  a deeper selector, would.
- **A stop overwrites what the content brought** (parked): a `tabindex`, `role` or `aria-label`
  on an overflowing `pre` is overwritten, and deleted once it fits; with an offset, the content's
  own `aria-level` is overwritten and then removed. Only offset 0 leaves the content's own alone.
- **Every change re-reads the whole content** (parked): each pass runs three `querySelectorAll`
  over the subtree (two without the HTML door) and reads `scrollWidth` of every block, and text
  changes are observed. Fine for stored text, poor for content streamed into the container; a
  pass coalesced to one frame would close it.
- **Contract sites** (parked, for the ground stream): the two `--primary` link pairs name
  `prose/`; the body and heading inks, `--foreground` on `--muted`, the quote and marker ink
  and the mention's wash pairs do not; the code block's text pair does since issue #360. The design record lists them.
- **The parity limit**: the editor's use of the three shared rules is another directory's
  constant and is not compared in the `rich-editor` family; the strings are compared in `prose`,
  where `Prose` draws them, and the editor's pins hold its use. Its table rules are its own and
  compared in `rich-editor`.

## Row actions: the second right-click and the browser's menu

- **Not seen in a browser.** The switch rests on what jsdom cannot show: that a modal menu's
  inert page delivers the second right-click to the root element, and what the browser's hit test
  finds at the point once the top layer is lifted. jsdom has no `elementsFromPoint`, so the suites
  either stub it with what a browser would find (a toolbar or a sticky header over a row, the
  upper of two overlapping targets, a link in the target, the lift and its restore) or run the box
  test it falls back to; the gesture itself was not tried in Chrome, Safari or Firefox.
- **A synchronous lift, not geometry alone.** The engines write `pointer-events: none` on the
  body and on every layer under the menu. Core's `rowMenu.ts` picks the topmost layer that holds
  a target (a **layer** is the nearest ancestor with an inline `pointer-events`, so a caller's own
  inline `pointer-events` on an ancestor counts as one too), writes `pointer-events: auto` inline
  on the body and on that layer and its ancestors, calls `elementsFromPoint`, and puts every value
  and priority back in a `finally`, in the same task: nothing is painted and no event runs in
  between, so what the engines wrote is what remains. The first element found must lie in a
  registered target of that layer, or the right-click only dismisses the menu and the browser's
  own menu is left alone. A lower layer keeps its `none` and is not found; a page row behind a
  dialog stays inert. Where there is no `elementsFromPoint` the target is found by its box, held
  to the box of every ancestor that clips it, and a target **covered** by something unclipped (a
  sticky header) is then still found. A target with no box of its own (`display: contents`) is
  found only through an element inside it that the hit test returns, and never by the fallback.
- **The switch listener runs before a consumer's `contextmenu` handler on the target**, and only
  while a menu is open: it is a capture listener on the document, so a consumer's handler on the
  second target sees the event already prevented. On one element the order is unchanged (the
  consumer's first). `handlerOrder.test.ts` names the document listeners in `DOCUMENT_LEVEL`, and
  the React row-actions suite pins the same order.
- **The selection is read at the secondary press.** The browser's own menu stays over selected
  text only when a non-collapsed selection existed at the secondary-button `pointerdown` (capture
  phase, while any target is registered) and the press is inside it. A `contextmenu` with no such
  press before it (the menu key, Shift+F10, a long press) opens the part's menu. What a platform
  raises around a right press is read from no machine: **Chrome and Safari on macOS** (where a
  right press may select the word under it before `contextmenu`, and Ctrl+left is the secondary
  press) **and Android's long press were not seen**. Outside macOS and iOS, Ctrl+left is an
  ordinary click and neither opens nor switches a menu.
- **A right press aimed at a registered target holds the open menu** until the `contextmenu` that
  follows it. A platform that raises none for that press (a right press dragged away and released
  elsewhere, where the platform raises it on the release) leaves the first menu open, as a press
  that never happened would.
- **A long press on a touch screen** opens the target's menu where the platform raises a
  `contextmenu` for it (Chrome on Android); iOS Safari raises none, so there the kebab is the way
  in. Not tried on a device.
- **Focus after any close** returns to the target the open menu belongs to (the kebab for row
  actions, the row for a focusable table row, the target for a focusable `ContextMenu` target),
  after Escape, a choice, a press outside, a move to a new point and a switch followed by a close.
  When that target cannot take focus or has left the page, focus goes to what held it before the
  first open; never to the body while that element is still in the page. The hand-back runs after
  the panel has gone, and stands down when an element outside every menu panel already holds focus:
  a handler that removed its own row and then focused something (in a microtask, on a timer) keeps
  that focus, as at the base. A handler that focuses later than the hand-back (after a fetch) has
  focus moved once by the menu and then by itself.
- **Link rows refuse only script addresses.** Core's `menuHref` drops `javascript:`, `data:` and
  `vbscript:` (any case, with tabs, newlines and leading control characters taken out first, as
  the browser does) and leaves every other `href` live: `mailto:`, `tel:`, `blob:`, relative and
  `http(s)` addresses, as at the base. **Owner item:** whether `mailto:` and `tel:` should stay
  allowed on a menu row.
- **Owner item: `aria-haspopup="menu"` on a focusable row.** A table row that takes focus and has
  a menu says so with `aria-haspopup="menu"`, which stays; the review recommends naming the popup
  on the kebab only, which is the owner's decision.
- **Owner item: the mockup's separators between rows** (`x-sep`) are not drawn: the action model
  has no separator. **From the pointer nothing is highlighted until the pointer moves**, the mockup
  says; the shipped menu focuses the first action on either path, and that is kept.

## Data table: the wrapping actions cell

- **The width of a wrapping actions column has not been seen in a browser** (`actionsWrap`, #323).
  Its head carries `w-px` and the 12rem floor (`min-w-48`), and the body cell breaks anywhere, so the
  column should settle at the floor, pinned under `flush` or not; the suites pin the class strings.

## Data table: the focus ring of a row in Safari

- **Not seen in Safari** (#365): WebKit paints no `box-shadow` on a `tr`, so an activatable row's ring
  is an `outline` now (`ROW_FOCUS_RING`). It was seen in Chromium with the keyboard; the report came
  from Safari and the fix has not been looked at there.

## Data table: columns pinned to the start

- **Not seen in a browser** (`pinned: 'start'`, #333): the insets core's `watchStartPins` measures,
  the layers (a pinned body cell 10, a stuck head 20, its corner 30, all inside the box's own
  stacking context), the release in a box the pins would take two thirds of, and the scroll margin
  that keeps a control reached backwards beside the pins. The suites pin the strings and the numbers
  with a stubbed `ResizeObserver`.
- **The start pins cover the start of an activatable row's focus ring**, as the actions cell covers
  its end: the ring is the row's own outline, and an opaque cell is painted over it. What is left is
  the ring over the columns that scroll. **Repair:** draw the ring's top, bottom and start edges on
  the pinned cells while the row shows its focus, for both pins at once.
- **Only a `flush` table pins.** The fills are opaque mixes over `--card`; a table on the page would
  need the same mixes over `--background`, which no contract entry measures as opaque fills.
- **A group's band is not pinned.** Its words scroll away with the columns, as they did.
- **Right to left the start pin is right and the actions cell is not**: `PINNED_CELL` is still
  `right-0` (below, "the expanded panel at the visible width").

## Data table: the target row

- **A flush table's pinned actions cell takes the held wash** only while the row's menu is open:
  the class `[tr[data-menu-open]>&]:bg-[…]`, the mix of `pinned.ts`'s hover wash, is written on
  the cell then and never at rest, so the resting markup is unchanged. It was not looked at in a
  browser, and `has-aria-expanded` (the kebab's own open state) still lights the row and not the
  cell.
- **`rowActions(row)` is asked once per row per render** in both packages (at the base, twice):
  for 2 000 rows, 4 000 calls at the base, 8 000 at the review's tip, 2 000 now. The React table
  registers each row from a ref callback kept per row key, so a commit that leaves a row in place
  registers nothing, and no commit queries every row. The Vue table asks inside the render that
  draws the rows (the slot of `TableBody`) and keeps nothing past it: a first fix held the answers
  across the table's own renders, and state read inside the caller's function (a `disabled`, an
  emptied list, a label from a ref) then never reached an open menu, because only the child that
  draws the slot re-rendered. Both packages pin those three cases.
- **`aria-haspopup="menu"` is new on a focusable row with a menu**, so a table that already
  passed `rowActions` and `rowActivatable` (or tree rows) renders that one attribute more; the
  shipped pins in `DataTable.tree.test.*` were updated for it and for nothing else.
- **The held wash was not looked at in a browser**, in any theme; its secondary line is the
  contract's `--muted-foreground` on a 50% `--muted` wash entry.

## Data table: the expanded panel at the visible width

- **The sticky panel wrapper was seen in Chromium only.** That it holds the start edge of a table
  wider than its scroll box, a `sticky` element inside a table cell, was not checked in Safari or
  Firefox.
- **A flush table's pinned actions cell sticks to a physical end edge** (`PINNED_CELL`,
  `sticky right-0`, in `pinned.ts`), where the panel's wrapper is logical (`start-0`), so in a
  right-to-left table the actions cell sticks to the wrong side. It is older than the panel and is
  left for the owner.

## Context menu

- **Not seen in a browser.** The family was built and tested in jsdom only, in both packages:
  the held wash on a card, where the panel lands at the pointer and at the target's corner, and
  the second right-click between two cards have not been looked at in any theme.
- **iOS Safari raises no `contextmenu` on a long press**, so a target there has no way in unless
  the caller gives it one; Chrome on Android opens the menu from a long press. The family changes
  nothing on the target but `data-menu-open`: a target is focusable (the ContextMenu key and
  Shift+F10 then open the menu), or its actions are reachable elsewhere too, which the caller says
  with `actionsElsewhere`; without either, development warns once. **Owner item:** whether the
  family should make a target focusable itself.
- **A `preventDefault()` in the caller's `contextmenu` listener is not a veto**: the menu opens
  anyway, in both packages, as on row actions. A caller that wants the browser's menu on part of a
  target has only the built-in link, image, field and selection rule.
- **More than one child warns and registers nothing in React** (the children are drawn as
  given); in Vue the first element is the target, as reka's `as-child` takes it.
- **The Vue target is found through the slot component's `$el`**, read again after every render,
  so a slot that swaps its element follows it; a child component whose root is a fragment gives no
  target, and nothing opens.

## Portal target: what the work did not see

ADR 0030 records the decision; these are what it leaves open.

- **Not seen in a browser** beyond the playground's popover panel page: no dialog, menu, select,
  tooltip, toast, flyout, blocking screen or mention list drawn into a target or in place has been
  looked at in any theme. Everything else is jsdom, in both packages
  (`lib/portalTarget.pin.test.*`, `portalTarget.test.*`).
- **A transformed container: translation and uniform scale place correctly, rotation does not.**
  Measured on 2026-12-10 in Chromium only, on the popover panel only, on both playgrounds'
  popover panel page ("Drawn into a frame, or in place"), with `transform` set on the frame
  (`#repair-bench-frame`) and on the section that holds both triggers and the frame. Vue and React
  gave the same picture:
  - `translate(40px, 20px)` on the frame: the panel 4px under its trigger, aligned.
  - `scale(0.75)` and `scale(1.5)` on the frame, `scale(0.8)` on the section: the panel under its
    trigger and aligned; the 4px gap scales with the container (3px at 0.75 and 0.8, 6-7px at 1.5).
  - `rotate(180deg)` on the frame alone (the trigger not rotated): the panel about 500px to the
    side of its trigger. On the section (trigger and panel both rotated): 400-590px away from its
    trigger, for the target's panel and for the in-place (`null`) panel alike.
  - `rotate(90deg)` on the frame alone: the panel far off screen, about 3700px above. On the
    section: drawn 26-144px past the trigger along the screen's vertical axis, instead of beside
    it where the rotated "below" is, for both panels.

  **Why:** both engines place with Floating UI (`@floating-ui/dom` under reka and Radix), which
  reads `getBoundingClientRect()` and models a transformed offset parent as a translation and an
  axis-aligned scale only (`getScale` divides the bounding box by the CSS size). Under rotation
  the bounding box is the rotated element's axis-aligned hull, so the scale and the origin are
  wrong and the offsets it writes are applied in the rotated frame. **Since ADR 0030's amendment of
  2026-12-20 a target can say its quarter turn** (`rotation` on the provider), and core wraps
  Floating UI's shared platform for panels inside such a target (`registerRotatedTarget`). What is
  left open there is listed under "Turned portal targets" below. Without `rotation` the figures
  above still hold. **Not measured:** any other shell (dialog, menus, select list,
  tooltip, toast, date field's calendar, navigation flyout, blocking screen), the mention list's
  absolute position, the React row actions' fixed cursor anchor, a skew or a non-uniform scale,
  and any browser other than Chromium. The playground's popover panel page now carries a section
  that draws a dialog, a menu, a select list and a tooltip into a framed target and in place
  (`#portal-bench-target`, `#portal-bench-in-place`), to measure them on.

- **Turned portal targets (ADR 0030's amendment of 2026-12-20).** What the mapping does not do,
  or has not been shown to do:
  - **One browser look, at one shell, in one package.** The controller opened the Vue playground's
    "A kiosk turned on its side" in Chromium: the select list opens on the turned frame's "below"
    side, 4px off the trigger, at 90deg (list x 275..359 left of trigger x 363) and at 270deg (list
    x 249..333 right of trigger x 245). Not seen in a browser: the React page, and every other
    shell (the popover panel, the date and time pickers, the dropdown, the context menu, the
    tooltip) in both packages; Safari and Firefox not at all. Everything else is jsdom with stated
    boxes (`lib/portalTarget.rotation.test.*` in both packages, `rotatedTarget.test.ts` in core),
    whose anchor boxes are produced with the same maths the wrapper inverts, so a mirrored
    convention would pass the shell suites; `turnedFrame.test.ts`'s hand-written figures pin the
    convention (CSS `rotate()` is clockwise with the y axis down).
  - **The open-at-mount case does not fail without the eager wrap in jsdom.** The providers wrap
    the platform while rendering so that a panel open from the start does not take an unwrapped
    copy; in jsdom the engines placed the panel again after mount, and the suite passed with the
    eager wrap taken out. The ordering is reasoned from Floating UI's `computePosition`, not seen.
  - **Two copies of `@floating-ui/dom` undo it silently.** The engines then place with a platform
    the wrapper never saw. The tarball proof asserts one copy in its Vue, React and Nuxt
    applications; that assertion has not been run yet (it installs from the registry).
  - **Only a quarter turn of the target's frame is mapped.** A skew, an uneven scale, another
    angle, and a second turn between the target and the offset parent the engine picks (the
    nearest transformed ancestor of the panel) are placed as before. The mapping reads the offset
    parent's box and its CSS size; an offset parent with a different turn from the target's is
    mapped wrongly.
  - **In place and on the body take no turn.** No element names the turned frame then, so
    `rotation` beside a `null` target does nothing.
  - **The select list is forced to `popper`** under a turned provided target, so it opens under its
    trigger and takes its width instead of opening over it with the chosen option on it, a look
    no mockup covered.
  - **The select decides by the provider, the mapping by the page.** The wrapper maps a panel
    inside any registered turned target, found by walking up from the panel. The select's switch to
    `popper` reads only the nearest provider's `rotation` with no target of the list's own. So a
    nested provider without `rotation` whose target sits inside the turned root, or a list given
    its own `portalTarget` there, is still mapped, but opens `item-aligned`, measured on the
    screen's axes, away from its trigger. Give the nested provider the same `rotation`, and the
    list no target of its own, until the switch asks the page.
  - **A turned clipping ancestor with a border or a scrollbar** is measured by Floating UI's
    `getClippingRect` on the screen's axes, so its inset lands on the swapped axis, off by about
    the border's or the scrollbar's width times the scale. The target's own clipping is right only
    where it has neither.
  - **Not covered by a suite:** the tooltip, the navigation flyout, the sub-menus and the hover
    card are placed through the same wrapper and are expected to follow, but no case opens them in
    a turned target. The rich editor's mention list positions itself and is not mapped.
- **A target inside a lower stacking context ranks every overlay in it by that context**, which
  ADR 0018's amendment states; whether a host's frame is one is the host's to know, and no gate
  can see it.
- **In place, a modal dialog's hiding of the page outside it** (reka's and Radix's
  `aria-hidden` on everything else) reaches an in-place toast stack or an in-place overlay beside
  the dialog; whether an error toast drawn in place is still announced over a modal dialog has
  not been checked with a screen reader.
- **React: with a target, a React handler above the overlay is not reached even where the target
  sits inside that handler's element in the page**, since a portalled overlay still ends React's
  dispatch at itself (ADR 0024); a native listener on the target or above it in the page is
  reached. A Vue listener there is reached too, so the two packages differ on that one case.
- **A Vue element target given as a template ref is `null` before mount, and `null` means in
  place.** The doc comments say to pass `() => frame.value ?? undefined` or a selector; nothing
  warns when a ref is passed raw. React has the same shape with an element held in state
  (`frame ?? undefined`).
- **A selector that matches nothing draws nothing.** Vue warns (its own `Teleport` warning) and
  React warns in development; neither falls back to the body, so a typo hides every overlay.
- **The blocking screen in place**: its hold makes every sibling of the screen and of its
  ancestors `inert` (core's `blockDocument` with a layer), which was checked in jsdom only.

## The info tone: which sites moved onto the info roles

The semantic info tone names `--info`, `--info-foreground` and `--info-on-wash`, optional roles
that read as the primary family in a theme that binds none of them (all three shipped themes).
Every site below was sorted before it was changed. Lines are the Vue file's, then the React
twin's.

**Moved.** Through the shared maps in `badge/index.ts`: `stateToneClasses.info` (118 / 117),
`stateToneDotClasses.info` (133 / 132) and `stateToneEdgeClasses.info` (147 / 146). They are
drawn by the badge's `tone="info"` (`badge/index.ts` 227-228 / 226-227), the callout's info tone,
its default (`Callout.vue:148` / `Callout.tsx:151`), the chip (`Chip.vue:180` / `Chip.tsx:212`),
the blocking screen's default tile (`BlockingScreen.vue:151` / `BlockingScreen.tsx:59`), the
comment event row's marker (`CommentEventRow.vue:40` / `CommentEventRow.tsx:39`), a tab's count
with `countTone` `info` (`Tabs.vue:291` / `Tabs.tsx:294`), a choice card's badge
(`ChoiceCards.vue:193` / `ChoiceCards.tsx:196`), the stat tile's state and trend badges, the
timeline's marker and compact dot (`timelineItem.ts:109`, both), the calendar view's info bar wash
and event dots (`calendarClasses.ts:264-265`, both), the status dot's info state, "active"
(`StatusDot.vue:99` / `StatusDot.tsx:100`) and the timer chip's running ground, ink and edge
(`TimerChip.vue:384` / `TimerChip.tsx:388`). Sites of their own: the stat tile's info value
(`StatTile.vue:269` / `StatTile.tsx:76`), the calendar's `EDGE_ROLE.info`, now
`var(--info, var(--primary))` (`calendarClasses.ts:215`, both), the timer chip's running dot
(`TimerChip.vue:288` / `TimerChip.tsx:83`), the mention atom of `RICH_MENTION_RULES`
(`prose/contentRules.ts:49`, both, drawn by the rich editor) and its restatement on a sent message
(`CommentMessage.vue:143` / `CommentMessage.tsx:82`). The board, the search select and the empty
state import the shared maps but draw no info tone.

**Stays on primary, because it is the primary action.** Links: the stat tile's retry
(`StatTile.vue:289` / `StatTile.tsx:96`), the calendar's "+n more" (`calendarClasses.ts:153`,
both), the timeline's links and group toggles (`timelineClasses.ts:60,111,115`, both), prose links
(`contentRules.ts:41`, both), the toast's link (`ToastHost.vue:583` / `ToastHost.tsx:657`).
Selection and the current place: the active tab and the untoned count (`Tabs.vue:307,316` /
`Tabs.tsx:272,278`, owner decision O13), the chosen segment (`SegmentedChoice.vue:134` /
`SegmentedChoice.tsx:151`), the active navigation row (`navClasses.ts:53`, both), a pressed filter
chip (`FilterCheckMenu.vue:415` / `FilterCheckMenu.tsx:467`), a day in a range
(`CalendarPanel.vue:277` / `CalendarPanel.tsx:712`), a selected table cell (`RichEditor.vue:216` /
`RichEditor.tsx:187`) and the quick-create row (`optionRowClasses.ts:110`, both). Progress: the
stepper's current step (`Stepper.vue:127` / `Stepper.tsx:34`) and the confirm dialog's bar
(`ConfirmDialog.vue:198,202` / `ConfirmDialog.tsx:252,255`). And the badge's `teal` hue
(`badge/index.ts:87` / `:86`), which is a hue and not the semantic tone.

**Unclear, stays on primary, for the owner.**

- The toast's task kind: its 4px edge (`ToastHost.vue:471` / `ToastHost.tsx:529`), its glyph badge
  (`ToastHost.vue:486` / `ToastHost.tsx:544`) and its bars (`ToastHost.vue:542,546,609,613` /
  `ToastHost.tsx:609,614,691,696`). The toast has no info kind: its kinds are success, error and
  task, and these are the task's.
- The calendar's now line and its dot (`calendarClasses.ts:194-195`, both).
- A comment's unread dot (`CommentMessage.vue:196` / `CommentMessage.tsx:226`) and the notification
  list's unread dot (`NotificationList.vue:376` / `NotificationList.tsx:384`), one shape.
- The session dialog's ended tile (`SessionDialogs.vue:375` / `SessionDialogs.tsx:398`), drawn by
  hand in the look of the blocking screen's info tile.
- The file upload's icon tile (`FileUpload.vue:569` / `FileUpload.tsx:640`).
- The status dot's "active" state moved, because its API is `tone="info"` and it draws through the
  shared dot map. If "active" is an activity state rather than the info tone, it needs a class of
  its own.

**The `info-success` distance is recorded, not enforced, for the shipped themes.** None of them
binds an info role, so `--info` reads as each theme's `--primary`, and four of the six theme/mode
pairs read under the 0.09 floor in at least one vision: noix light in all four, kingfisher dark and
noix dark under tritanopia, graphite dark under deuteranopia. The range is 0.012 to 0.16 (0.013 in
noix light under tritanopia, where the two are practically one colour). A theme that binds the info
roles is held to the floor. Closing it for the shipped themes is a palette decision: binding info
to a hue of its own in each, which changes how six families look and needs a mockup first.

**The calendar bar's inline edge was checked in Chromium, on the Vue playground only.**
`EDGE_ROLE.info` is written into a `style` attribute, as
`--brix-tone-edge: var(--info, var(--primary))`, so no built stylesheet carries it. On the Vue
playground's calendar view, in kingfisher light: unbound, the edge draws the primary; with `--info`
set on the root, it follows; removed again, it returns to the primary. Other browsers and the React
reference were not checked.

**For the changelog: what the optional roles cost a theme that already uses the names.** Nothing
changes for an application that declares none of `--info`, `--info-foreground` and
`--info-on-wash`. An application whose theme already sets `--info` sees its info-tone components
take that colour, and `theme:check` fails until it binds all three in both modes. One that sets
`--info` outside the theme selector (on `:root`) has its components drawn with it, while the check
does not read it. One that defines `--color-info` in its own `@theme` collides with the new alias.

**For the changelog: two type changes in the theme check.** `ThemeReport` gains a required
`partialOptionalRoles`, and `ReadingKind` gains `'set'`. Both are type-only, and either breaks an
exhaustive `switch` over `ReadingKind` or a report built by hand.

## The solid destructive ink: what the optional role costs and leaves open

Stage 22, D (ADR 0031's amendment of 2026-12-24). `--destructive-foreground` is an optional role
in a group of its own, falling back to `--background`; the eight solid destructive class strings
of each package name it, and the shipped themes bind none, so nothing is drawn differently.

- **For the changelog: a theme that already uses the name.** The name is a common one in
  stylesheets written for other component sets, often on `:root` or `.dark`, outside the theme
  selector, where the check does not read it. Declared inside the theme selector in light only,
  `theme:check` names the two dark selectors. Outside it, two cases, neither caught:
  - **A near-white value.** Every solid destructive fill draws it: 2.87 on graphite's and
    kingfisher's dark `--destructive` and 2.50 on noix's, under 4.5 in every dark mode, with
    `theme:check` green.
  - **The bare triplet** those sets write for `hsl(var(--x))`, `0 0% 98%`. The property is
    declared, so the `var()` fallback does not apply, and the value is invalid as a colour when it
    is computed, so `color` falls back to the inherited value: the ink is the parent's colour.
  - **The remedy `docs/usage.md` gives**, `:where([data-brix-theme]) { --destructive-foreground:
initial; }`, makes the property unset on the theme element and inside it, so the fallback
    applies again, and its zero specificity lets a theme's own binding win. It loses to a
    declaration on the same element, so where the theme attribute is on `<html>` and the old value
    on `:root` or `.dark` it does not apply; the old value has to move. Shipping the reset in
    `base.css` is the owner's call and is not done.
  - **The `@theme` collision.** One that defines `--color-destructive-foreground` in its own
    `@theme`, typically `hsl(var(--destructive-foreground))`, collides with the new alias.
- **The point map's pin glyph does not move.** A danger point's body is `--destructive`, and its
  glyph is drawn in `--background` (`POINT_MAP_PIN_GLYPH`, `stroke-background`, and
  `POINT_MAP_PIN_GLYPH_DOT`, `fill-background`, in `point-map/pointMapClasses.ts`, both packages).
  The glyph is shared by every tone's body, so it cannot name the destructive ink alone, and a
  theme that binds `--destructive-foreground` leaves the danger pin's glyph on `--background`.
  Moving it means a per-tone glyph string; it is left for the owner.
- **For the changelog: the contract's shape.** Each `optionalRoles` entry gains a `group`
  (`info`, `destructive`), and `partialOptionalRoles` is now held per group, so a theme that binds
  the info roles no longer has to bind any other optional role. The two respelled pairs' reading
  labels change: `--background on --destructive` is now `--destructive-foreground on
--destructive`, and the hover's likewise; a test that looked a reading up by its label moves
  with it.
- **Not measured: a bound ink under the faded reason.** `destructive-solid`'s disabled-with-reason
  look halves the fill and the ink (`/50`), as every variant's does, and no entry reads it, bound
  or not.

## Tokens without Preflight and inside a shadow root

ADR 0032 records the decision; these are what it leaves open.

**Checked by hand in Chromium (2026-12-11), and nowhere else. The first pass** was on the
tarball proof's custom-element build in the form it then had (section 12 of
`scripts/tarball-proof.sh`: graphite, Vue, no Preflight in the root), served as it is, inside a
host page with its own `h1`, paragraph and button, in one open shadow root with the stylesheet
adopted. Seen:

- The host page untouched at rest: the `h1` at 21.44px margin, weight 700, 32px; the host
  button with its native 2px outset border and `rgb(239, 239, 239)` fill; the body's 8px margin
  and the paragraph's 16px.
- The wrapper in light: ground `rgb(255, 255, 255)`, ink `rgb(22, 24, 26)`. With `dark` on the
  wrapper: ground `rgb(20, 22, 24)`, ink `rgb(233, 236, 238)`, and the button's fill follows
  (`rgb(55, 71, 79)` to `rgb(144, 164, 174)`).
- The adopted sheet's layers in rule order: `properties, theme, base, components, utilities`.
- The select opens inside the root, not in the document, with its panel styled and its ring and
  shadow drawn; the arrow keys and Enter choose, and the focus returns to the trigger.
- The dialog is drawn inside the root, its panel and scrim styled (the scrim
  `oklab(0 0 0 / 0.4)`); Tab stays in the panel, the close button's focus ring draws (a 2px gap
  and a 4px ring), and Escape closes it, the focus back on the opening button with its ring.
- The registration case seen to fail once: with the `@layer properties` rule deleted from the
  adopted sheet the dialog panel's computed `box-shadow` is `none`, and with it the ring and the
  shadow are there. Restored afterwards.

**The second pass, after the final review, and the owner's decision.** In a dark wrapper with no
reset at all, the dialog's ghost close button kept the browser's fill `rgb(239, 239, 239)`, Arial
and padding `1px 6px`; the select trigger's ink was `rgb(0, 0, 0)` on the dark fill; the dialog's
`h2` kept a 14.94px margin. With Tailwind's Preflight adopted inside the root as a second sheet,
in `base`, the close button was transparent with no padding, the trigger's ink
`rgb(233, 236, 238)`, the `h2`'s margin 0, and all three took the wrapper's font. The host page's
`h1`, `button` and `body` read the same before and after. So the owner gave the shadow root
Preflight: its recipe is now the ordinary entry with `shadow.css` beside it, and `shadow.css` lost
its layer statement and its base rule. The section-12 build was changed to that recipe after this
pass.

**The third pass, on the shipped recipe.** The section-12 build in its new form (`shadow.css` and
the ordinary entry, one adopted sheet, graphite), in the same kind of host page. Seen:

- The host page unchanged: the `h1` at 21.44px margin, weight 700, 32px; the host button
  `rgb(239, 239, 239)` with its outset border, in Arial; the body's 8px margin and `normal` line
  height; the paragraph's 16px margin. The host element itself took a 24px line height and
  Preflight's default font family.
- The adopted sheet's layers in rule order: `properties, theme, base, components, utilities`.
- The wrapper in light: ground `rgb(255, 255, 255)`, ink `rgb(22, 24, 26)`; with `dark` on it,
  `rgb(20, 22, 24)` and `rgb(233, 236, 238)`.
- Dark, the dialog open: the close button transparent, padding 0, in the wrapper's font, ink
  `rgb(163, 171, 178)`; the title's margin 0; the select trigger's ink `rgb(233, 236, 238)`; the
  panel's edge colour `rgb(47, 52, 57)`. With the `@layer properties` rule deleted from the
  adopted sheet the dialog's computed `box-shadow` is `none`; restored afterwards.
- Dark, the select open inside the root: panel `rgb(27, 30, 33)`, ink `rgb(233, 236, 238)`, the
  rows in the wrapper's font. Escape closes both overlays.
- `document.html`, the document recipe: it loads its one stylesheet, the wrapper draws, and the
  body's margin stays 8px. Nothing else was looked at there; the page holds no component.

**Preflight's `html, :host` rule reaches the host element.** In the second and third passes the
host element took a 24px line height and the default font family from it. The host element is the widget's
own, and a host page that wants another line height or font on it sets them from outside, where
its rules win over `:host` by the cascade (not checked in a browser); nothing else of the page
is reached.

**For the owner: a modal dialog in a shadow root reaches the host page.** While it is open, the
engine writes `pointer-events: none; overflow: hidden` inline on the host's `body` and
`aria-hidden="true"` on the host's other children of `body`. After it closes, `body` is left with
an empty `style` attribute. ADR 0044 records it as the modal's purpose rather than a leak (the
proof's jsdom run reads the same writes, a `padding-right` and the page's `--scrollbar-width`
with them, and the body as it was after Escape), and a widget that must not lock its host's page
draws a popover panel. Whether the dialog should get a non-modal form is still the owner's.

**The components on the document recipe are not promised.** A page someone else owns takes the
wiring without Preflight, and the components rely on Preflight's element resets. Measured
without it, in a shadow root (the second pass): the dialog's ghost close button kept the
browser's fill and padding, the select trigger the browser's ink, and the dialog's title its
margin. Fields were not measured.
That recipe is for utilities and tokens; the edge colour on every element is the consumer's own
rule. Nothing measured the components on a document page.

**Fonts inside a shadow root are not checked.** `fonts.css` is one `@import url(…)`, and a
constructed stylesheet's `replaceSync` drops `@import` rules, so the docs say the host document
loads the font. The proof and all three browser passes used graphite, which names system families; a
theme that names Figtree (kingfisher, noix) inside a shadow root was not looked at.

**Not checked:** any browser but Chromium; the React package inside a shadow root (the user
docs' React snippet for the portal target says so beside it); a closed shadow root; accent
sets inside the wrapper; the density and `data-brix-control-size` attributes on the wrapper. A
focus ring read on the frame it changes reads the transition's start: the first reading straight
after Tab showed the ring still transparent (the trap in CLAUDE.md, "Measuring this system in a
browser").

## Widgets in a shadow root (ADR 0044)

The tarball proof's section 12a reads two elements and a host page with its own Tailwind 4 on
their built text and in jsdom. What that leaves open:

- **For the owner: the size against a widget budget.** One element with the tokens, a button, a
  dialog and a select is 93,956 bytes of JavaScript gzipped, beside 37,325 for the chunk that
  holds its stylesheet; the stylesheet string alone is 37,060, and `styles.css` compiles it for
  every family. The host's accent through `applyAccent` adds 16,847, most of it the `site` text
  of the contract entries it reports (it was 35,723 while it carried the whole contract). The
  ceilings hold the figures, not a budget; a per-family `@source` the package declares itself is
  the lever on the stylesheet, and it is a decision (ADR 0044, "If this turns out wrong").
- **For the owner: the ceilings gate a release only**, by the owner's decision: `pnpm proof` is
  not in `ci.yml`. The stylesheet's ceiling has about 13% of headroom and the stylesheet grew about
  10.5 KB gzipped in the nine days before it was set, so it may trip at a release within a few
  slices. What to do then is in the section's comment.
- **The accent's slice is held by a suite, not regenerated by one.** A change to `contract.json`
  fails `theme:check` until `pnpm accent:entries` is run; the slice keeps every entry that names a
  derived role, a superset of what any one theme's grounds select, and the accent filters it again
  at run time as before.
- **Two modals open at once from two builds may fight over focus.** Each copy of the engine keeps
  its own focus scope stack; in jsdom the run ended in a stack overflow when the second element's
  dialog opened while the first's was open, which is why the proof does not run it. A person
  cannot reach the second trigger under the first scrim; a widget that opens its dialog by itself
  can. Not looked at in a browser; the crossed release of the two copies' body locks was not
  reached.
- **Needs a browser (nothing of ADR 0044 has been looked at in one):** that each host property
  reaches its roles and draws (jsdom does not
  cascade, so the proof reads the rules, not their effect); `applyAccent`'s sheet drawing inside
  the root; the host page's inherited text properties (`letter-spacing`, `text-transform` and the
  like), its `rem`, and a rule of its own on the element (`--spacing`, 70 Tailwind theme variables
  the stylesheet declares only on `:host`, counted on the built text) inside the element; the
  optional info roles inheriting from the page; focus and the ring inside a dialog in a root; two elements' overlays
  stacked against the page; the host page's `dark` class leaving the elements light; a host font
  family given by `--brix-font` loading.
- **Not checked at all:** a host page on another Tailwind release, whose registrations could
  disagree with `shadow.css` (the proof compares the registrations its own host page's build
  makes, with the one release it installs); the React package.
- **Some of the proof's checks hold its own fixture, not brix:** the host page's stylesheet holding
  nothing of brix (its build never sees a brix stylesheet), the host properties element sitting
  inside the theme element (the fixture builds it so), and the document listing no adopted sheet
  (jsdom has no such list, so only an assignment would fail it). The summary names them so.

**`pnpm proof` has no browser.** Section 12 installs and builds and then reads the two
stylesheets' text; whether an overlay opens, positions and dismisses inside a real shadow root is
the hand check above and nothing more.

**The proof's bare-selector check judges the first compound only**, and now reads the document
stylesheet, where Preflight is not. A selector whose first compound is a type selector, with no
class or attribute outside parentheses, fails it. A type selector inside `:where(h1)` or
`:is(h1, h2)`, after a combinator (`*>h1`, `[data-brix-theme] h1`) or after `:host` (`:host h1`)
is not seen; the section's comment names the same list. Widening it means deciding what a
widget's stylesheet may write on a type.

**The layer order is held by first appearance.** The minifier may drop a layer statement, so the
proof reads the order the five names first appear in. A minifier that reordered the blocks would
change it. The tokens suite compiled the shadow-root entry with `shadow.css` first and last, and
both read `properties, theme, base, components, utilities`; no other position was measured.

**`shadow-css.test.ts` cannot see a property built from a template that only an arbitrary class
registers.** The suite takes its names from two sources: the double-quoted literals in Tailwind's
`dist/lib.mjs`, and the compile over `getClassList()` with `EXTRA_CLASSES`. A name built in a
template literal (`--tw-translate-${…}`, the `--tw-mask-${…}` family) is seen only by the compile,
so a future Tailwind property of that shape that no listed class registers would be missed by
both. In Tailwind 4.3.5 every name those templates build is registered by a listed class.

**Two prose readers still name `index.css` as the home of the `@theme inline` aliases**, which
now live in `wiring.css`: the DORMANT note in `packages/tokens/src/themes/kingfisher.css:312`
(and its byte-identical copy `docs/design/tokens/kingfisher.css:312`, which `records:check` holds
equal), and `docs/decisions/0015-series-roles-for-categorical-charts.md:57`. Neither is edited:
the theme files are frozen and the copy must stay identical, and an ADR is not rewritten to
match what the code later became. What each says about the aliases is still true; only the file
it names no longer holds them.

## Runtime accent

ADR 0033 records the decision; these are what it leaves open.

**What is known, without a browser.** The tokens suites (`accent.test.ts`, `accent-entries.test.ts`,
`accent-search.test.ts`, `accent-css.test.ts`, `accent-dom.test.ts`, `accentGrounds.test.ts`) hold
the derivation, the search over the enforced entries, the report, the stylesheet's two rules and
both dark preludes, the selector refusal, the grounds against the theme files, and, in jsdom, the
`<style>` path and the specificity over a theme and a named accent set as jsdom's cascade resolves
them. The constructed-sheet path is exercised in the suites against a stand-in for
`adoptedStyleSheets`, because jsdom has none. `pnpm proof` (section 6) imports the subpath from the
tarball, finds the module in the bundle, and derives twelve roles in both modes and a two-rule
stylesheet over graphite's grounds in Node.

**One colour for both modes fails in dark, where the colour itself is drawn.** `#3d6b8e`, the
playground's default, passes everything in light over all three themes. In dark it fails 31
enforced entries in graphite, 20 in kingfisher and 22 in noix (re-derived after the search held the
ring where it is the ground a wash is read against). Every one is of one kind: the colour itself,
read on a ground or a wash, or as the ground a wash or a fill is read against. As an ink or a
shape, `--primary` fails as a link on the page and on a card, as the footers' ink on a popover and
on their 10% `--primary` hover wash, and against the `--muted` track, the highlighted row's
`--accent` and a filled navigation row (3:1 or 4.5:1 as the entry asks); graphite adds `--primary`
against a card, a popover and the column, `--accent-base` against the column, and `--info`, unbound
and so the colour, against a card, a popover and the column, and all three themes `--info` against
`--muted`. As a ground, the colour is what a 2px `--primary` edge or a lift ring is, and the washes
read against it fail: its own 10% and 20% washes, the 10% tone washes over a card, the 40% and 50%
`--muted` washes and the field box's 30% `--input` wash (3:1). No entry of the moved ink or ring
fails. That is the owner's ruling (a failing colour is returned and reported); a second colour for
dark is not in this slice.

**The search can move the ink further than the washes need.** `--primary-on-wash` and `--ring`
also clear every enforced entry that draws them on a ground the theme gives (the navigation
column and its active row for a shipped theme). For `#3d6b8e` in dark the ink went from `#6190b5`, `#5d8cb0` and `#608fb4`
(graphite, kingfisher, noix: the colour moved for the washes alone, which read 4.24, 4.21 and 4.29
on the active row) to `#6695ba`, `#6392b7` and `#6493b8`, so it is a little lighter than the colour picked. Over the suite's sweep (360 colours written, the
ones in sRGB kept, the three themes, both modes) no enforced entry of either ink fails, so no case
was found where the entries cannot all be cleared; the fallback to the role's own grounds is
exercised by no shipped theme.

**The sheet is derived at apply time.** After a theme switch on or above the element the moved
roles and the tint are the old theme's until `applyAccent` runs again. The playground's tryout
applies again on every appearance change; a consumer has to do the same, and nothing warns.

**Roles that keep the theme's hue although a theme binds them to a copy of a brand rung**, as a
value rather than a `var()`, so they do not follow an accent: `--sidebar-ring` (graphite light,
noix both modes; no component names it), `--progress-high` (noix and kingfisher), `--chart-1`
(noix, both modes), `--chart-2` (noix light; its dark value is not a rung), and `--code-selection`
(all three, a rung at 40% alpha).

**The React reference playground has no token page**, so the tryout is in the Vue playground only.

**Checked by hand in Chromium (2026-12-11), by the controller, before the search covered the
entries.** The Vue playground's overview page, colour `#e8732a` through the tryout's input, a fresh
load per combination: kingfisher light, kingfisher dark, graphite dark and noix light. Graphite
light and noix dark were not looked at. The dark on-wash values below were read before the wider
search and may now differ; one combination was read again afterwards (below). Seen in all four:

- the preview box carries `data-brix-accent-runtime="<random>-1"` and no `style` attribute, and
  `document.adoptedStyleSheets` holds one sheet of two rules: the constructed-sheet path, in a real
  browser;
- `--primary` on the box computes to `#e8732a` while the document root keeps the theme's own
  (`#0d4f4f`, `#5eead4`, `#90a4ae`, `#00707f`): the accent stays on the element;
- `--primary-foreground` `#000000` and `--brand-light` `#ffcbb0`; in light `--primary-on-wash`
  `#b75100` (adjusted) and `--ring` `#e8732a`; in dark both `#e8732a` (not adjusted);
- the link draws `rgb(232, 115, 42)`, and the info badge the on-wash ink on a 10% wash of the
  colour;
- the button and the ticked checkbox draw `rgb(232, 115, 42)` with ink `rgb(0, 0, 0)` once their
  150ms transition has run (read in noix light after five seconds; in a background tab the
  transition does not tick and the old fill is read, which is the instrument, not the component);
- Clear removes the attribute and the adopted sheet.

The report's rows, read from the page: 6.92 for black on the colour; in light 4.52 on each wash and
3.04 for the ring; kingfisher dark 5.89, 5.21 and 5.21 on the washes and 6.52 and 5.90 for the
ring; graphite dark 5.30, 4.81 and 4.81, and 5.97 and 5.51. Recomputed by hand: 6.92 and 3.04
agree.

**Read again after the search was widened**, by the controller: Chromium, the Vue playground's
overview page, kingfisher dark, colour `#3d6b8e`, a fresh load. `--primary` `#3d6b8e`,
`--primary-on-wash` `#6392b7` (adjusted), `--ring` `#3d6b8e` (not adjusted), one adopted sheet. The
page's line reads "Dark mode: a reading or an enforced entry fails", and the entries table shows six
enforced entries failing. The on-wash row lists readings on the sidebar grounds too, 4.56 on
`--sidebar-accent`. Clear removes the attribute and the sheet. Graphite dark and noix dark were not
looked at again after the change. The whole `pnpm proof` was also run once more on the final state
and passed.

What that check did not exercise. The theme sits on the document root and the accent on the box,
so the rules met on different elements: the same-element specificity, and a named accent set
beside the runtime one, were not seen in a browser. Plan step 5 asked for the navigation's active
row to follow the accent; it could not be looked at, because the tryout applies the accent to its
preview box only and the box holds no navigation.

**Not checked yet:**

- the same-element specificity over a theme and a named accent set, in a browser;
- a focus ring drawn under the accent, and a navigation row;
- the `<style>` fallback, and a shadow root, in a browser;
- Safari and Firefox at all;
- the React playground (nothing to check: no page);
- a consumer's own theme with its own `grounds`.

## Toast: the action

- **A command that fails is not reported.** The toast takes the rejection of a promise `onPress`
  returns, so it reaches no `unhandledrejection` listener. **Repair:** none; the docblock says that the
  command says itself what failed.
- **`F8` is some editors' key as well** (the next problem in the code editor). The control that has the
  focus and takes the key keeps it, so from there it does not go to the toast.
- **Inside a shadow root a dialog takes the focus back.** The focus events are stopped at `body`, and
  a layer in a shadow root listens below it. **Repair:** stop them at the root of the toasts.
- **Not heard with a screen reader**: the sentence after the words ("Undo: press F8."), and whether a
  reader says the button's label a second time with the toast.
- **The button's dark hover has no contrast entry**, as on every outline button.

## Toast: the warning and the neutral kind

Shipped in both packages (`toast/ToastHost.vue`, `toast/ToastHost.tsx`, core's `toast.ts` and
`toastClock.ts`) and held by the suites in jsdom only. **Nothing of it was seen in a browser**: not
the two tones, not the two glyphs at `size-3` and a stroke of 2.6, not the countdown's animation in
`--warning` or `--muted-foreground`, in no theme and no mode. The figures are the gate's
(`contract.json`), not a reading of a page. Both toast pages now raise each kind from a button, but
neither declares an open state for them, so the contrast walk does not read them.
**Repair:** a walk of both pages in the three themes and both modes, raising each kind by hand.

**A warning closes after ten seconds even under a host whose `duration` is `null`.** The host's
`null` holds every success and neutral toast open, and the clock rule gives a warning
`TOAST_WARNING_MS` whatever the host says, so a page that holds its toasts (the playground does,
while a state is open) still loses its warnings. Only the warning's own `duration: null` keeps it.
Whether the host's `null` should win is the owner's call.

## Button: disabled with a reason

Shipped in both packages (`button/Button.vue`, `button/Button.tsx`, `button/busy.ts`) and held by
the suites in jsdom only. **Nothing of it was seen in a browser**: not the halved fill, edge and
ink of the seven variants (the brand gradient's mixed stops least of all), not the whole ring on a
faded button under keyboard focus, not the tooltip opening on hover and on keyboard focus, in no
theme and no mode. That the reason is read once, as a description, after the consumer's own ids, is
read from the attributes, not heard: there is no screen reader here. The reason's element is
`hidden` inside the button, so it is no part of the name; that a screen reader reads a description
from a hidden element is the specification's rule and was not heard either. The tooltip is anchored
to the button from inside it, not wrapped around it, so the button stays mounted and focused when a
reason arrives or leaves (fix round 1): in Vue a renderless trigger hands the engine the element it
sits in and binds the engine's listeners there, and in React a renderless trigger does the same with
the library's handlers, called with native events. Both lean on what the engines do with a trigger
today (reka's `TooltipTrigger` reads `$el`, Radix's composes a ref and six handlers); an engine that
reads more of its trigger would need this looked at again. Where the tooltip sits against the
button was not seen. With `asChild` the reason still wraps the child and a reason that arrives or
leaves mounts it again: its content is the caller's, so nothing can be put inside it.
A glyph a caller inks with a colour class of its own is not halved. **Repair:** a reason on the
playground's button page, then a walk in the three themes and both modes, by keyboard and by pointer.

The split button with a reason (`split-button/SplitButton.vue`, `split-button/SplitButton.tsx`)
gives the arrow no tooltip of its own: it is the menu engine's trigger, a tooltip around it would be
a second engine on one element, and the main part's tooltip already shows the reason. A pointer
resting on the arrow therefore shows nothing; the arrow is described by a hidden copy of the
reason, read from the attributes only. **Repair:** if the owner wants the arrow to show it too, a
tooltip around the trigger, checked by pointer and by keyboard in a browser.

**A button disabled with a reason swallows the pointer going down**, as a busy one does: its
capture-phase guard stops `pointerdown` from going further, in both packages. A non-modal overlay
that closes on a press outside (a popover panel, a non-modal menu) listens for that event on the
document, so a press on such a button does not reach it and the overlay stays open. Read from the
code (`button/busy.ts`), not probed. Whether the guard should let `pointerdown` travel on, and
refuse only the default, is for the owner.

## Rich editor: placeholder and read-only

Shipped in both packages (`rich-editor/RichEditor.vue`, `rich-editor/RichEditor.tsx`,
`rich-editor/useEditorInstance.ts`) and held by the suites in jsdom only (`RichEditor.states.test.*`).
**Nothing of it was seen in a browser.** jsdom lays out no contenteditable and paints no
pseudo-element, so the suites read the `data-placeholder` and `data-empty` attributes and the rule's
class tokens, never the drawn line: that the floated, zero-height `::before` sits on the first line
with the caret at its start, at the area's own size, in a heading or a list as the first block, and
in a right-to-left document (`float-start`), is unproven. So is a read-only area's selection: that
text can be selected and copied by pointer and by keyboard while `contenteditable` is `false`, in
each engine. An empty editor's placeholder is not announced as its name (it is not one), and what a
screen reader makes of the pseudo-element's text is not heard here. **Repair:** a placeholder and a
read-only switch on both playgrounds' editor pages, then a look in the three themes and both modes,
by pointer and by keyboard.

## Rich editor: Escape and submit

**The two packages order Escape differently against a surrounding dialog, and the React editor
reports nothing there.** Both editors report only an Escape nobody has cancelled. The Vue dialog
(reka) listens on the document in the bubble phase, so the editor emits `escape` first and the dialog
closes after it, and a handler that cancels the key keeps the dialog open. The React dialog (Radix)
listens on the document in the capture phase and cancels the key as it closes, or as it stays when
`persistent`, so `onEscape` is never called inside a `Dialog`. Both orders are measured in
`RichEditor.states.test.*` (jsdom). **Repair:** if the owner wants the two alike, the React editor
would have to hear a key the dialog already cancelled, which also hears the Escape that closes the
mention list in the window's capture phase; that is a decision, not a fix. Aligning them would take
a window capture-phase listener in the React editor, which runs before the dialog's own on the
document, so the editor reports the Escape first and the dialog closes after it, as in Vue.

Composition is held off by the event's `isComposing` and the library's own `composing` flag, both
read in jsdom from a synthetic event only: no input method was driven, so an Enter that confirms
the composed text, and Safari's keydown after `compositionend`, are unproven against a real one.
Ctrl+Enter and Cmd+Enter are accepted on every platform alike.

## Comment composer: the keyboard send and the locked editor

Ctrl+Enter or Cmd+Enter in the composer's editor sends through the Send button's guard, and a
`disabled` composer makes its editor read-only. **That second half changes what a consumer sees:**
before it, a disabled composer still took typing in its editor and only its send button and level
choice were disabled. It is named in the commit body, which is the release note. Held by
`CommentComposer.keys.test.*` in jsdom only; not seen in a browser.

## Notification list: mark as unread and dismiss

Shipped in both packages (`notification-list/NotificationList.vue`, `NotificationList.tsx`) and held
by `NotificationList.actions.test.*` in jsdom only. **Nothing of it was seen in a browser**: not the
two buttons, not the envelope glyph at `size-3.5`, in no theme and no mode. Unverified beyond jsdom:

- the focus move when the focused row leaves `items`. The Vue family reads the focused row before the
  re-render and the React family remembers the row as focus enters it and forgets it as focus moves
  out of the rows (a blur whose next target lies outside them); both act only once the focused
  button is gone. What a real browser reports as a removed button loses focus was not checked;
- that a screen reader announces the one mark button's new name after a press flips the row;
- the touch size: no rule in `control-size.css` reached the row or its actions when this shipped.
  **Since the panel additions (below) the rules exist** and the row and its actions take them; what
  is still unverified about them is listed there.

**Repair:** a dismissible and unreadable list on both playgrounds' notification pages, then a look
in the three themes and both modes, by pointer and by keyboard.

**The two new buttons have no per-instance label.** `readOneLabel` names the mark-read button of
one list; mark as unread and dismiss take only the label contract's words, so a list that renames
its mark-read button cannot rename the other two beside it. An `unreadOneLabel` and a
`dismissOneLabel` would close it, in both packages.

## Notification list: the panel additions

Shipped in both packages (`notification-list/NotificationList.vue`, `NotificationList.tsx`): the
error line with "Try again" (`error`, `retry`), rows that open in place (`expandable`, the model
`expanded`, `details`, `chevron`), the section after the list (`after`, `afterLabel`), the head's
own action (`head-action`, `hideReadAll`), and the touch size for the whole family. Held by
`NotificationList.panel.test.*`, the two reach suites (`controlSize.test.*`) and the two token
suites, in jsdom and on the stylesheet's text only. **Nothing of it was seen in a browser**, in no
theme and no mode. Unverified beyond that:

- **the touch sizes are the stylesheet's**: the reach suites prove which rules match which element,
  and `control-size-targets.test.ts` the declared floors. That an unlayered rule beats the
  utilities beside it on these parts, that the head wraps where the page draws it wrapping, and the
  width of a chip, the mark-all button and "Try again" (their label's) were not measured;
- **the head and the mark-all button are reached by test id.** Neither has a slot, and their markup
  is pinned as it was, so `control-size.css` names them from the panel by
  `data-testid='notification-status'` and `data-testid='notification-read-all'`
  (`tests/control-size-css.test.ts` holds that these two are the only ones). A slot of their own
  would be the cleaner reach, and costs the pinned markup;
- **"Try again" sits inside the `role="status"` line**, as the page draws it, so a screen reader
  that reads the line's change may read the button's text with it. Not heard;
- **the region under an open row is a named `region`** (`aria-labelledby` its row's button), as the
  page draws it, and the button's `aria-controls` names it only while it is drawn, so the reference
  is never to an element that does not exist. How a screen reader reports a disclosure whose
  controlled element appears with the press was not heard;
- the after section's heading is an `h3`, the page's level; the family cannot know the levels
  around the panel;
- the React focus rule now forgets the focused row when focus leaves the rows for the page (a blur
  with no next target while the element is still drawn), so a row that leaves later moves no
  focus; a blur from the window losing focus forgets nothing, because the element keeps focus.
  Held in jsdom in both packages; what a real browser reports on a blur caused by removing the
  focused button (no next target, element no longer drawn) is assumed, not checked.

**Repair:** the error, an expandable row, an after section and a head action on both playgrounds'
notification pages, then a look in the three themes and both modes, at both control sizes, by
pointer and by keyboard.

## Notification list: the marker on the bell

Shipped in both packages (`marker`) and held by `NotificationList.panel.test.*`, the reach suites
and the token suites, in jsdom and on the stylesheet's text only. **Not seen in a browser**, in no
theme and no mode, at neither size.

- **On any ground other than the page or a card the marker is the caller's to measure.** The dot is
  `--primary`, an existing indicator against `--background` and against `--card` (5.79 at worst,
  noix light, on both), whose sites name it. A bell in a sidebar, a coloured top bar or any other
  surface is measured by nobody here.
- **Its ring is always the page's colour** (`ring-background`): the family cannot know the ground
  the bell sits on. On a card that is the same colour in light mode in all three themes, and
  1.08-1.10 apart in dark, the focus ring gap's known deviation; on any other ground the ring shows
  as a page-coloured halo.
- **Neither corner mirrors in right-to-left.** The count's badge is placed with a physical
  `-right-1`, and the marker with a physical `left-0.75` (and `left` at the touch size) to match, so
  the two stay diagonally opposite in either direction, the count always at the top right. Making
  both logical changes the count's existing markup and is left for the owner.
- The marker's text joins the trigger's name after a comma written by the family (`, `), not by the
  label contract; a language that joins differently has no way to say so.

**Repair:** a bell with a marker on both playgrounds' notification pages, on the page, a card and
a sidebar, then a look in the three themes and both modes, at both sizes, and in right-to-left.

## Slider

Shipped in both packages and held by `Slider.test.*`, `sliderCascade.test.*`, core's
`slider.test.ts`, the reach suites and the token suites, in jsdom and on the stylesheet's text.
**Seen in one browser, in one theme and one mode**: in Chromium, on the Vue playground's slider
page, in the noix theme in light mode, every variant on the page draws, the arrows step the value,
the focus ring shows, a range's two thumbs are named From and To, and a caption held at the
track's start is flush with it. **Not seen**: dark mode, the other two themes, the touch size,
right-to-left, the React playground, Safari and Firefox.

- **Where the thumb lands is the engine's, and where the marker and the ticks land is the
  family's.** Both use the same formula, a thumb's centre running from half a thumb in from the
  start to half a thumb in from the end (`sliderLeft`, the engines' thumb kept inside its bounds),
  but the engines measure the thumb's size at run time and the family writes it from
  `--brix-slider-thumb`. Whether a thumb set on the marker's value covers the tick exactly, at both
  sizes and in both packages, has not been looked at.
- **The covered end label is measured, not computed.** The family compares the caption's box with
  the two end labels' boxes after the first layout and whenever the bounds row is resized
  (`ResizeObserver`). A web font that loads later and widens the caption without resizing the row
  is not seen until the next resize; nothing is measured on a server, where every label is drawn
  and the caption is centred under its marker until the first layout holds it to an end. Where the
  caption lands is asserted only on mocked boxes in jsdom: that it sits flush with the track's
  edge was seen at the start only, in the one browser above, and not at the end or right-to-left.
  The caption is held logically; the marker, the ticks and the end labels still use physical
  sides.
- **Focus after the family overrides the engine.** Where the engine moves focus to the other thumb
  (a range's thumb pushed onto the other, or Home and End), the family focuses the held thumb back
  with `focus()`. Whether the browser keeps `:focus-visible` on it after a keyboard press is not
  known; jsdom has no such state.
- **A consumer's `tabindex` on the thumbs is held in jsdom only.** It goes to every thumb, and to
  none while disabled; the Vue thumb is drawn through the engine's `as-child` so that its child's
  `tabindex` wins over the engine's, which is written over the thumb's own attributes. That Tab
  passes a slider given `-1` and that a pointer still focuses its thumb was not tried in a browser.
- **The value at the end of a field's label line takes no page density.** `density.css` shrinks a
  field's label under `compact` and `dense`, and nothing names `form-field-label-end`, so on a dense
  form the value keeps the label's normal size beside a smaller label.
- **A Vue slider in a `FormField` draws no value on a server.** The slider gives the field its text
  in its own setup, after the field has rendered, so the server's markup draws the label alone,
  with no label line and no value, and the line with the value is drawn on mount. The hydration
  suites pass, because the field draws no label line until the slider has given it text.
- **The hover and drag washes are recorded, not enforced** (`contract.json`, 1.24 to 1.62): they
  are decoration round the thumb, whose edge carries it.
- **The marker's tick over the filled part is recorded, not enforced** (`contract.json`,
  `--muted-foreground` against `--primary`, 1.01 to 1.97): once the value passes the marker the
  tick lies on the fill, and only its ends past the track read against the page or the card.

**Repair:** both playgrounds' slider pages in the three themes and both modes, at both control
sizes, right-to-left and in Safari and Firefox, by pointer and by keyboard: a thumb on the marker,
a marker near each end with a long caption, two thumbs met and dragged apart in each direction,
and Home and End on each thumb of a range.

## Presence: what the contract cannot spell

The presence family's badge and chip read on grounds no `contract.json` entry can name. Each was
measured nowhere, and each is named here so that a later schema change knows what to reach for.

- **The badge's gap against the face.** The face is cut out round the badge (the approved P1 B), so
  the gap shows whatever the avatar sits on: the badge is read against that ground, which is an
  entry on the page, a card, the column, a hovered row and a popover. What the gap itself parts the
  badge from is the face's gradient, whose far stop is a `color-mix()` the gate refuses (invariant
  3's second limit), or a picture, which is content and no role. Neither can be measured.
- **The badge on any other ground a host puts the avatar on**: a selected table row's wash, a chat
  bubble, a code surface. An indicator's `against` is a bare role, so a washed ground has no
  spelling, and a ground the family cannot know is the host's to measure.
- **The chip's dot, its pencil and the hidden state's crossed eye on the chip's 40% `--muted`
  wash.** The words on that wash are entries over the page, a card and a popover; the dot and the
  two glyphs, read against the wash, are not, because an indicator's ground is a bare role. The timer chip's dot is in the same place.
- **The chip over a navigation column.** `--muted-foreground` on that wash over `--sidebar` is the
  recorded idle-chip entry at 4.46, under 4.5, and `--foreground` on it has no entry.
- **The initials on the face** are `RecordAvatar`'s ink on its gradient, held at 4.5:1 by hand in
  that component's docblock and by no entry, for the same `color-mix()` reason.

**Repair:** a ground spelled as a wash for an indicator (the ground read as `wash(against,
againstOver, againstMix)`, which the calendar's today ring wants too), and `parseColor` reading
`color-mix(in oklab, <colour> <share>, <colour>)`, which is a change to the shipped colour maths.

## Presence: what was decided without a browser

- **A picture with transparent areas shows the initials through it.** `AvatarFace` keeps the
  initials under a loaded picture, so that a picture that fails leaves them without a second
  render. A cut-out logo or a picture with a transparent background therefore has the letters
  behind it. Hiding the initials while a picture has loaded would cost a render on load and a
  server markup that differs from the client's; it was left as it is.
- **The mask's prefix depends on the consumer's build.** The class strings write the unprefixed
  `mask` only. A production build through `@tailwindcss/vite` (the playground's, and the proof's
  applications use the same plugin) emits `-webkit-mask` beside `mask`, measured on 2026-12-17 in
  `apps/playground/dist`: both the badge cut and the stack's `rtl:` cuts carry both. Tailwind's
  development output carries the unprefixed form only, so a browser that needs the prefix (Chrome
  before 120, Safari before 15.4) draws no cut in development, and in production only where the
  consumer's build prefixes. Nothing here can change that short of writing the prefixed property
  too, which `parity:check` would hold in both packages.
- **Seen in one browser, in two theme and mode pairs.** The controller looked at the Vue page in
  Chromium, noix light, and at the React page in Chromium, kingfisher dark: the badges, the
  cut-outs on a hovered navigation row, the chips, the stack and the fold in a dense table drew as
  the approved page does. Nothing was looked at in graphite, in Safari or Firefox, where a mask's
  antialiasing at the half-pixel edge is the part most likely to differ, in a right-to-left page,
  where the `rtl:` twins are checked only as class strings (ADR 0038), or over a photograph. The
  playground's contrast walk was not run over either presence page.
- **A picture under the cut-out.** The mask clips the picture with the face, so a picture loses the
  same crescent the initials do. Whether a face in a picture reads well with a bite out of its
  bottom end at 22px was not looked at in a browser.
- **`StatusDot`'s tabindex.** The status dot writes its own `tabindex` (`0` with a title, none
  without) and its pass-through type still offers the key, so a consumer's value is overwritten
  without a type error. The presence chip, which has the same shape, omits it. Out of the presence
  slice's scope; the fix is the same `Omit` and an `@ts-expect-error` pin.

## Month navigator: what the contract cannot spell

The month navigator's grounds are entries wherever the gate can name them (CLAUDE.md, invariant 3).
Three are not, and one size depends on the host:

- **A mark's dot on a hovered day.** A day under the pointer takes the 10% `--primary` wash, and
  the dot under its number is read against that wash. An indicator's ground is a bare role, so the
  wash has no spelling; the dot's figures against the card, the popover, the column and the band
  are entries.
- **Today's ring and the focus ring on a hovered day**, for the same reason; against the unwashed
  grounds both are entries. Today's ring in light is recorded under 3:1 in kingfisher against the
  column (2.91) and the band (2.78), with the date fields' panel's ring, which it is.
- **A day of another month** is the panel's `text-muted-foreground/60`, and an unavailable day its
  `/50` with a strike: halved inks, which no entry measures, as in the panel.
- **The touch size's width.** A day is 48px high under the touch control size and the root is at
  most 352px (394px with week numbers), so seven days are 48 wide only where the host gives the
  root that room. In a narrower column a day takes its seventh and falls under 48 wide, as the
  phone sheet's do on a narrow screen. `control-size-targets.test.ts` holds the height only. A
  pressable week number is 48 high in its 40px column (`UNDER`).

**Repair:** the ground spelled as a wash for an indicator, which the presence family and the
calendar's today ring want too.

## Data table cards: what the contract cannot spell, and what no browser has seen

The card list's grounds are entries wherever the gate can name them (CLAUDE.md, invariant 3, "the
data table's cards"). These are not, and the family was built without a browser:

- **A status on a card's wash.** A hovered, chosen or menu-open card is the opaque 50% `--muted`
  mix over `--card`, and a badge in the status slot is its own 10% tone wash over that mix: a wash
  over a wash, which no entry can spell. The badge's tones are entries over a card.
- **The card's wash is measured through a stand-in.** A hovered, chosen or menu-open card is
  `color-mix(in oklab, var(--muted) 50%, var(--card))`, and the gate reads no `color-mix()`. The
  entries that name it (the flush card's inset ring, the field labels and the empty dash on the 50%
  `--muted` wash over a card) composite the same share in gamma sRGB, which is the table row's
  `bg-muted/50`. By hand on the oklab mix the ring reads 3.91 at worst (noix light) against the
  entry's 3.94, and the labels 5.28 (kingfisher light) on both (3.14, 3.15 and 4.53 before the
  palette decisions of 2026-12-25), so the stand-in is 0.03 generous
  in one theme and mode and both clear their floors; a theme moved on the entry alone is not proved
  on the card.
- **A non-flush card's outset ring over the page.** The ring is `--ring` against the page and
  against a card, both entries; a card that a caller sets on another surface is that caller's.
- **The table's column menu trigger under the touch size.** The trigger carries
  `data-slot="column-menu-trigger"` only while the table draws cards (`compact`), so in the table
  layout no touch rule reaches it, as none did before. Naming it there as well would move every
  pinned table snapshot that draws the column menu.
- **A tree's cards.** The indent, the 48px of it a phone gives up, the line the path takes above a
  title and what a screen reader says of a `row` with a level and one `gridcell` are held by jsdom
  suites and by no browser or reader. At the touch size the hit areas of the tree's caret and a
  panel's caret beside it overlap by 10px, and a caret's and the box's by 8px, as on a flat card;
  no glyph and no drawn box is covered. A tree's cards
  take no drag and no drop, as a flat list's take none: a row action is the way there. A tree
  without `rowPath` draws nothing for a level past the last step, and only its `aria-level` says it.
- **No browser has drawn the cards.** The swap, the focus across it, the touch targets and the
  density steps are held by jsdom suites and by the stylesheet's own tests; the wrap of a long title
  beside a status and a kebab, the ring's room inside a scrolling ancestor and a right-click from a
  pen are not measured.

**Repair:** the ground spelled as a wash for an indicator and for a pair, which the presence family,
the month navigator and the calendar's today ring want too; and a sweep of the card section in the
playground, in all three themes, both modes and the four table densities.

## List-detail frame: what the contract cannot spell

The list rows a `FrameListDetail`'s approved page draws are the table's body rows, and their
grounds are entries wherever the gate can name them (CLAUDE.md, invariant 3, "the list-detail
frame"). This one is not:

- **A status on a hovered row.** A hovered row is the 50% `--muted` wash over the page
  (`hover:bg-muted/50`), and a badge on it is its own 10% tone wash over that wash: a wash over a
  wash, which no entry can spell. The badge's tones over a chosen row's opaque `--muted` are entries
  (the danger tone enforced since 2026-12-25, 4.60 at worst; it was recorded at 4.26-5.13), and the
  stat tile's hovered danger badge, a near but different ground, reads 5.07 at worst by hand.

**Repair:** the ground spelled as a wash for a pair, the repair the card list and the presence
family name too.

## List-detail frame: what no browser has seen

`FrameListDetail` and `FrameSidebar`'s `fill` were built without a browser: every suite runs in
jsdom, which lays nothing out and evaluates no container query. What follows is held by class
names and by the logic's suites, and has not been looked at:

- **The container query.** That a frame narrower than `stackBelow` stacks, that the hidden pane
  is `invisible` and out of the flow, that the back control and the stacked head appear and the
  separator and the skip link go: class strings, not a reading. So is a frame in a narrow column
  on a wide window.
- **The separator by pointer and by touch.** The drag runs through core's engine with synthetic
  pointer events; a real drag that leaves the window, the capture, the `col-resize` cursor, a
  touch's 250ms hold and a pen are unseen. No control-size rule was added for the separator: the
  page draws none, so its reach is the 9px of the rule and its `before` element at the touch size
  too. Whether a touch needs a wider reach is the owner's.
- **Focus in a real browser.** The moves are tested in jsdom, where a hidden element keeps focus;
  a browser blurs an element that turns `invisible`. Both packages read whether focus is the
  frame's after the update that opens or closes the item (a layout effect, a `post` watcher), and
  count focus that fell to the page as the frame's, so a blur in between still moves it; a
  focused control outside the frame that the same update removed counts as nowhere in both. The
  narrowing path reads focus in a resize observer's callback and takes focus on the page as the
  frame's only when the last element to take focus on the page was in that frame (a document
  `focusin` listener remembers it), for a browser that blurs the row before the callback runs;
  focus the reader left on the page, or that another frame held last, stays where it is. A move a
  width change makes passes `preventScroll`. None of it has been seen in a browser.
- **The hidden pane's `inert`** is set once the frame has measured itself after mount, so the
  server's markup and the first client render carry none; until that first measure, only
  `invisible` hides the pane. A caller's child made `visible` inside the inert pane is still
  painted, above the shown pane, since the hidden pane is positioned: not drawing one is the
  caller's.
- **The separator's reach over the list's scrollbar.** The separator's `before` reach is 4px on
  each side and sits above the panes (`z-10`), so with always-on scrollbars it covers the inner
  4px of the list body's scrollbar at the list's end edge, where a press starts a resize rather
  than a scroll. Moving the reach to the detail side alone is the owner's.
- **No ring room in the list body.** The list body pays no 4px for an outset focus ring (the
  rows take the inset one, as the page draws them), so a control with the ordinary recipe at the
  body's edge has its ring cut: insetting it is the caller's, as the docblock says.
- **The back caret does not mirror in a right-to-left page**, as `PageHeader`'s back link does
  not: a pattern this frame inherits rather than introduces.
- **The grip's ring, the hovered rule and the skip link** are drawn from the page's figures and
  entries (CLAUDE.md, invariant 3), and were not measured on a rendered page in any theme.
- **Server render and hydration** of the Vue frame are held by the example suites (the family's
  example draws it); the React package makes no server promise.

## Recipient field: what no browser has seen

`RecipientField` was built in both packages without a browser: every suite runs in jsdom, which
lays nothing out and has no `:focus-visible` of its own. What follows is held by class names and
by the suites, and has not been looked at:

- **The address tooltip opened by keyboard focus.** A remove button opens its chip's tooltip when
  it matches `:focus-visible`; the suites stub that match. Whether Safari and Firefox report it for
  a Tab onto the button and not for a press, and whether the tooltip then closes as focus moves on
  through the chips, is unseen.
- **The touch size in a real browser.** The chip's 48px, its 20rem cap, the 28px face beside 18px
  type, a group's 18px glyph, the 32px remove button and the suggestion row's 34px face are read
  from declared properties, not measured. The touch rules for a chip's face and a row's face step
  through the field's own slot, so they outrank density's `record-avatar` rules inside a page shape
  by specificity (`tokens/tests/control-size-css.test.ts`); neither file is an export, so no
  application imports them in another order. A compact or dense page density alone still reaches a
  chip's face and a row's face inside `[data-brix-page-shape]`, where nothing asked it to, as it
  reaches every `RecordAvatar`; scoping density's avatar rules is the owner's.
- **The panel's place** against the box, its flip above the box near the window's foot and its
  tracking on scroll are guarded on a real measurement and were never measured.

## Recipient field: what the contract cannot spell, and what is the owner's

- **The faces' initials** are `--primary-foreground` on `RecordAvatar`'s gradient, held at 4.5:1 by
  that component's docblock and by no entry, as the presence family's are (invariant 3's first
  table, item 1): the gate refuses the `color-mix()` the gradient is.
- **The highlighted suggestion row's ring** is the option row's, `--ring` against `--accent`,
  enforced since the owner's palette decision of 2026-12-25 (3.61 at worst, noix light; it was
  recorded at 2.90). The create row's is the quick-create row's.
- **A drop target takes no wash**, so no chip is read on one; the drop bar's two indicators are
  entries (CLAUDE.md, invariant 3).
- **The duplicate's ring on a chip's own fill** is the tag input's `--warning` ring against the
  page and a card; against the chip's opaque `--muted` it is not an entry.

## Recipient field: the group and the members, what is open

- **No browser has seen the drag.** The suites lay the chips out with a stubbed
  `getBoundingClientRect`; the copy's place under the pointer, the bar's place in a wrapped line,
  the target edge and the ghost, a touch drag (the engine's long press, with the chip's
  `select-none` and no callout) and a drag in a right-to-left page have not been looked at. Neither has the members panel's place beside a chip.
- **A single-pointer way to move a chip** (WCAG 2.5.7) is the keys only: Alt+ArrowUp and
  Alt+ArrowDown on the remove button. A "Move to…" menu on the chip was not built.
- **No reordering within a field**, by the pointer or the keys.
- **A move is two writes**, the target's then the source's. While the target's `commit` waits, both
  fields hold the recipient and no other move starts in the group; a source whose `commit` refuses
  the removal leaves the recipient in both, which the source field says.
- **A source that leaves while its removal after a move waits** (it is unmounted while its own
  commit is pending) keeps nothing queued, so the recipient stays in both fields and nothing says
  so. Acceptable for a field taken away in the middle of a commit, and not handled.
- **An address two fields are given at the same time.** A field asks the others for what they hold
  now, not for what their `commit` is still deciding, so an address typed in Cc while To waits for
  its own commit of the same address lands in both. A value the caller gives is not judged either.
- **The members panel lists members as given**, with no limit and no scroller of its own beyond the
  panel's; a large group draws every row.

## Recipient field: known limits left as they are

- **A given value that holds one address twice** (`A@x.test` and `a@x.test`, say from a saved
  draft) draws two chips under one key: Vue and React warn about the duplicate key, and the two
  chips share their tooltip, their duplicate mark and their removal spinner, which are keyed by the
  compared address. The field never adds such a pair itself.
- **Inherited from the tag input and `Chip`, and changed in neither family alone:** a separator key
  judges whether the text is open on the text before the caret but commits the whole text; a held
  Delete or Backspace on a remove button removes every chip in turn, because focus moves on to the
  next button and the key repeats (R7's "once per press" is stated for Backspace in the input
  only); and a paste is added after the whole text, ignoring the caret and a selection.
- **The kind of a chip is worked out several times per render** (its class, its glyph, its name,
  its count and the standing refusal), and with it the caller's `validate`, so a `validate` that
  does real work runs that many times per chip. It is meant to be cheap and pure.

## Tree navigation: what the contract cannot spell

The tree's drop mark and the grounds it shares with the navigation are entries (CLAUDE.md,
invariant 3). The gate measured every ground the approved page names; none of the drop wash's
grounds is left without a spelling. One reading the page made is not an entry:

- **The navigation group's chevron on a shut group that holds the current page.** `NavGroup` draws
  its chevron in the row's ink at `opacity-50`. On the column it clears 3:1 (3.30 at worst, 3.23
  on a hovered row), but on a current row, half of `--primary-on-wash` over `--sidebar-accent`,
  it reads 2.53 3.63 2.43 2.48 2.10 2.68 in house order, under 3:1 in five pairs of six. It is
  decoration beside `aria-expanded` there, and no entry records it. It is a
  finding about the shipped column, measured by the tree's design record; the tree's own chevron
  is `--muted-foreground` at full strength, an existing entry.

## Tree navigation: what no browser has seen

`TreeNav` and `TreeNavSection` were built in both packages without a browser: every suite runs in
jsdom, which lays nothing out, has no `:focus-visible` of its own and drives drag and drop with
synthetic events. What follows is held by class names and by the suites, and has not been looked at:

- **Native drag and drop in a real browser.** `dragenter`, `dragover`, `dragleave` and `drop` are
  dispatched by hand in the suites. The tree tells a move between its rows from leaving it by a
  depth count, one up for each `dragenter` the root hears and one down for each `dragleave`, and
  reads no `relatedTarget`. The model fires the enter on the new element before the leave on the
  old one, and the suites drive that order with a `relatedTarget` of `null`; they also drive the
  other order, which a deferred end at depth 0 covers. Whether every engine fires an enter and a
  leave for each element, so the count returns to 0 on the way out (an element removed under the
  pointer sends no leave, and then only `dragend` or a drop ends the drag), and whether a drop on a
  link row is the tree's and not the anchor's, is unseen. So is a drag started on one of the
  tree's own link rows, which the tree ignores from its `dragstart` to its `dragend`. Auto-scroll of the column
  while dragging is the browser's and untried.
- **The drop mark's paint.** The dashed edge is an `outline` with a negative offset inside the
  row; whether the column's scroll clip cuts it at the first or the last row is unseen.
- **The kebab where there is no hover**, drawn on the current row by `[@media(hover:none)]:grid`,
  and the long press that opens the row menu where the platform raises `contextmenu`. iOS raises
  none for a long press, so there the drawn kebab on the current row is the only way to a menu.
- **`:focus-visible` after an arrow key.** The kebab and the count read their focused state from
  `group-focus-visible/tree-nav-row`; whether every browser reports `:focus-visible` on a row the
  arrows focused by script is unseen.
- **A cut-short name's tooltip.** The cut is measured on hover and focus (`scrollWidth` against
  `clientWidth`); jsdom has neither, so the suites stub them.
- **The touch size's kebab**, whose look under `data-brix-control-size="touch"` is not drawn by
  the approved page.

## Tree navigation: left for later, and what the owner holds

- **Closed on 2026-12-25: the drop-marked row's focus ring** read 2.71 against the drop wash in
  noix light. The owner's palette decision moved noix light's `--ring` to `#008a9e`, and the entry
  is enforced at 3.38 at worst.
- **A drag-out from the message list.** The stage-12 drag and drop approval settled it: the
  message list's drag-out is native and mouse-only, its pointer-engine sketch is withdrawn, and a
  touch user moves through its selection bar's "Move to…" (ADR 0039). The tree hears a native drag,
  so nothing is left here for the tree; the drag-out itself is the message list's slice.
- **No touch drop.** The drawer takes none, and native drag and drop has none on most touch
  screens.
- **The drag's presence is the family's own.** The depth count, its deferred end at 0 and the
  `dragstart` watch that ignores the tree's own rows live in each package's `TreeNav`, private to
  the family. A presence tracker for native drags is being built in core on another branch; when it
  lands, both `TreeNav`s take it and these two pieces go.
- **A lost `dragend` of the tree's own drag.** A row removed while it is dragged hears its
  `dragend` detached, so the document never does, and the tree keeps ignoring drags. A drag that
  carries files clears that; a later drag of text or a link from elsewhere is still ignored until
  the next `dragend` the document hears.
- **React holds the focused row from its focus events; Vue reads the page.** Vue asks
  `document.activeElement`, just before the rows are drawn anew, whether a row of the tree has the
  focus. React cannot read the page before its commit, so it keeps the row from the tree's `focus`
  and `blur`: a blur to an element outside ends the hold at once, and a blur to nothing ends it a
  task later unless the row is still the page's focus (the window lost it). Within that one task
  the two differ: React still counts the tree as holding the focus and may hand it to a row, where
  Vue, reading the page, does not.
- **Rename stays the caller's dialog.** Moving rows (`movable`) landed as the second slice.
- **The chevron's own labels** the page drew for a pointer ("Open", "Shut") are not added: the
  chevron is `aria-hidden`, and the row's `aria-expanded` says the state.
- **A repeated letter does not cycle** through the names that start with it: core's
  `treeNavTypeAhead` reads "ss" as a two-letter prefix, so a second press of the same letter looks
  for that prefix.
- **A React consumer's `onDrop` is the family's event.** `TreeNav` takes `onDrop` as its drop
  payload, so a consumer who wants the element's own drop listener puts it on the element through
  the ref. `onDragEnter`, `onDragOver` and `onDragLeave` run before the tree's own.

## Tree navigation: moving rows, what is left

- **No way for a caller to refuse a place before the drop.** Every place a row can take is offered,
  by pointer and by keyboard, except the row's own sub-tree. Since issue 165 a caller refuses after
  the drop, with `onMove`'s answer (the row goes back and the reason is said), but a place it will
  refuse is still drawn as one it takes. A `canMoveTo(row, parentKey)` hook would need the page's
  refusal look for a line, which the page does not draw.
- **A movable link row is no native drag source.** The pointer engine cancels `dragstart` on the
  row it presses, so a movable row's link cannot be dragged into another tab or window. A tree that
  wants both keeps `movable` off.
- **The long press on touch.** The engine holds a touch press for its own drag and guards the
  `contextmenu` that follows it, so on Android a long press on a movable row most likely starts a
  drag instead of opening the row menu. Not seen on a device; the drawn kebab of the current row
  still opens the menu.
- **The pointer's x is not read**, so the depth of a place follows the row under the pointer and
  not how far in the pointer is; the keyboard's ArrowLeft and ArrowRight are the way to a level the
  pointer does not offer at that height.
- **The playground's contrast walk does not drive a carry.** The lifted row, the drop line and the
  hint bar are on the page only while something carries a row, and `treeNavDrive.ts` declares no
  state for them; the contract entries measure them, the walk does not.
- **Not seen in a browser**: the copy's position while the column scrolls (the engine re-measures,
  and the tree aims again on every scroll), and the drop line at the first and the last row against
  the column's clip.

## Tree navigation: the answered move and the row's end, what is left

- **The refusal is said, never drawn.** `Board` draws its reason at the foot of the refusing column
  for 6 seconds; the tree puts the row back and says the reason in a `role="alert"` region only, so
  a sighted pointer user sees the row return with no reason on the screen. A line for it needs an
  approved look; until then the caller shows the reason (a toast).
- **No busy look while an answer waits.** The row is drawn where it was dropped and no row lifts,
  as on the board, but nothing says on the screen that the move is not yet kept.
- **A handler that returns by accident refuses, and the Vue `move` is a prop now.** As on `Board`,
  the Vue tree takes `onMove` as a prop written `@move`, so `wrapper.emitted('move')` stays empty
  and a test passes `onMove` to see the move. An inline `@move="last = $event.key"` compiles to an
  arrow that returns the key, a string, so the move is refused with the key as its reason; vue-tsc
  does not see it, because it types an inline statement as a block. A `@move="save($event)"` whose
  call resolves to a string or `false`, or rejects, puts the row back (after a rejection, even if the
  caller already wrote it). React's `(move) => (last = move.key)` does the same. Every shipped caller
  returns nothing; a handler written as a block or a function that returns nothing keeps every move.
- **An answer that settles after the tree is gone** writes to state nobody reads; nothing cancels.
- **A pointer drop into a shut folder vanishes while it waits.** The row is drawn where it was
  dropped, which is inside the shut folder, so it is out of sight until the answer comes, and comes
  back on a refusal. A plain answer is taken at once and shows nothing; a slow one shows the blink.
  A focused row that leaves the drawn rows hands the focus to a neighbour meanwhile; a refusal of a
  pointer drop gives it back to the row in its old place, and a kept move leaves it where it went.
- **"Move" says nothing while an answer waits.** The menu's row is offered and lifts nothing, as the
  board starts no drag then; no line says why.
- **The row's end in a browser.** That the label truncates and the kebab stays is held by the
  classes in jsdom only; a wide badge in a narrow column, the touch size and a right-to-left page are
  not looked at. The slot's content joins the row's name; whether a reader says it well is unheard.

## Meter: what no screen reader and no browser has seen

- **`role="meter"` with `aria-valuetext` has not been heard in VoiceOver or NVDA.** The approval
  made the semantics conditional on that. If a reader says nothing useful, the fallback is the
  segmented bar's legend model (the readout read as text, the track hidden), with no visual change.
  The same pass should listen to an empty range: with a maximum of 0 (a `Meter` with `max` 0, or a
  `MeterList` with nothing counted, the playground's "Pick-up slot next week") the track writes
  `aria-valuemax="1"` and `aria-valuenow="0"`, never a range of 0 to 0, which a reader that works a
  percent out of the range would divide by. `readMeter` gives it as `rangeMax`.
- **Not seen in a browser at all, and not in Safari or Firefox:** the inline layout's subgrid
  columns lining up across rows, the container-query fallback under 26rem (checked at 360px on the
  playground page only in jsdom, where no layout runs), a long label wrapping without pushing the
  bar, and the leading badge's baseline beside the label (`align-[1px]`).

## Meter: what the contract cannot spell, and what is the caller's

- **The series roles under 3:1 against the `--muted` track**, reachable only through `role`, as the
  approval decided (no `series` prop, no contract entries). Re-derived with
  `packages/tokens/src/contrast.ts`, indicator path, the lower of the two dark preludes, in house
  order (kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix dark):
  `--series-1` 15.18 3.05 15.17 2.92 15.19 2.99, under in graphite and noix dark; `--series-5` 2.77
  12.91 2.77 12.35 2.77 12.64, under in every light mode. `--series-2` (4.58 at worst), `--series-3`
  (5.93) and `--series-4` (3.84) clear it. The readout writes every value, so the fill is never the
  only cue; the meter's docblock prints the two figures.
- **A fill in any other role a caller names is not measured**, as the sparkline's `color` is not.
- **A meter list on a chosen row's opaque `--muted` loses its track**: the track is `--muted` too.
  The family does not draw that ground; it is noted because the progress bar's page measured the
  same shape.

## Meter: a `computed` over `useAttrs()` that tracks nothing

The Vue meter's root attributes were a `computed` that spread `useAttrs()`. A spread reads no key,
and the attributes object tracks a read only through a key, so a meter first mounted with no
fallthrough attribute at all kept that empty object when attributes arrived later (probed: the
meter's suites now hold that a `data-x` added after mounting reaches the root, and failed before the
fix). The meter now builds the object in a function the render calls. Other Vue families compute
from `useAttrs()` the same way and were not probed or changed here: a `computed(` with `...attrs`
in the four lines after it is in `empty-state/SkeletonGroup.vue`, `presence/Avatar.vue`,
`presence/AvatarGroup.vue`, `presence/PresenceChip.vue`, `relative-time/RelativeTime.vue` and
`status-dot/StatusDot.vue`, and the meter's review named `SearchSelect`, `Chip`, `Table`, `Button`
and `StatTile` as sharing the shape. Whether each one loses a late attribute depends on whether it
also reads a key of `attrs` in that computed, so each needs its own probe.

## Drag payload and dropped files: what no browser has seen, and what is left

The review of the drag payload's first slice (core's `dragItems.ts`) named eight minor points.
M1, M2, M3, M4 and M6's cost are fixed and pinned (`docs/design/README.md`, the file families'
list), and M7's test now models the case it names. What is left:

- **`pickFiles` may never settle in an engine without the input's `cancel` event** (M5), and the
  hidden input then stays in `body` for the life of the page, one more on every press. A
  window `focus` fallback, or removing a pending input on the next call, would close it; neither
  is built, because no engine the packages target has been seen without `cancel`.
- **A picked folder lists no empty sub-folder** (M6): `folders` comes from the files' paths,
  because a picker hands on files only, where `readDroppedFiles` lists empty folders. The
  docblock says so.
- **Clearing the in-page record on `pointermove` is an engine assumption** (M8, ADR 0040's last
  consequence). If an engine delivers a queued `pointermove` just after `dragstart`, the record
  clears at once, and `readDragItems` and `dragItemCount` give `null` for the whole hover; the
  type check (`dragHasItems`) still holds. It belongs on the browser checklist of the drop area
  and the data table's drag (Chrome, Firefox, Safari); if it shows, ignore `pointermove` for the
  first 50 ms after the write, or clear only on one whose `buttons` is 0.
- **The hover's refusal and the drop's verdict can disagree.** `dragRefusesAll` reads the
  reported types only, because a hover cannot read names, while `matchesAccept` decides the drop
  and also accepts by a common extension. So a `.csv` reported as `application/vnd.ms-excel` under
  `accept="text/csv"` is shown refused while it hovers and is then taken on the drop. The hover's
  verdict is a hint: a caller never blocks a drop on it. `dragItems.test.ts` pins the pair, so a
  change to either side shows.
- **Not seen in a browser at all**: `readEntries` batching (100 per call in one engine), the
  `File.type` an engine reports for CSV, DOCX and HEIC on each desktop system (the extension
  table in `matchesAccept` stands in where it is empty or made up), Safari's `click()` on a
  hidden file input, and whether a repeated identical refusal line is announced again (its key
  is `${index}:${message}`, so the node is reused; an older pattern shared with the size refusal).

## Numeric keypad: what no test here can show

`NumericKeypad` was built in both packages without a browser or a touch screen: every suite runs in
jsdom, which lays nothing out, has no touch, and dispatches keyboard events by hand. What follows is
held by class names, by the cascade suites that compile the class strings, and by the key suites, and
has not been seen:

- **The pressed look and `touch-manipulation` on a real touch screen**: that two quick taps on one
  key give two digits with no double-tap zoom in between, and that the inverted key shows around the
  finger that hides it.
- **A USB number pad in a real browser**, with Num Lock on (digits, which the pad takes) and off
  (`End`, `ArrowDown` and the like, which it leaves alone). Both are read from `event.key`; only
  the key values were dispatched.
- **The 120ms flash under reduced motion.** The 2% settle is `motion-safe:` and drops; the colour
  change stays. Whether 120ms is long enough to be seen on a slow panel is unseen.
- **Right-to-left.** The grid is drawn left to right in every reading direction (`dir="ltr"` on the
  group) and the arrows mean what they draw. Whether a reader of a right-to-left locale expects it
  mirrored is the page's open question and the owner's.
- **The dark hover's 50% `--input` wash** under a key's digit, which every outline button draws, is
  no contract entry: 11.51 at worst on the page's figures (noix dark), by hand, not by the gate.
- **A screen reader exploring the keys by touch** hears each key's digit as its name. The pad's own
  live region says only the count; it cannot stop a reader from voicing the key under the finger.
- **A modal that marks neither `aria-modal` nor `aria-hidden`/`inert`** on what it covers (a
  third-party one) leaves the pad taking keys behind it. So does a brix `Dialog` opened before the
  pad is put on the page beside it: the dialog hides what was there as it opened, writes no
  `aria-modal`, and does not hide what arrives later. The suites pin the pad mounted first.
- **A React pad kept alive off-screen holds its claim.** React has no equivalent of the Vue
  `KeepAlive`'s `onDeactivated`, where the Vue pad gives the keys back, so a React pad kept mounted
  while hidden relies on the out-of-sight rule only (`isOutOfSight` in core's `keypadKeys.ts`): it
  passes the keys on, but keeps its place among the claims.

## Progress bar: what no screen reader and no browser has seen

- **Not heard in VoiceOver or NVDA**: value changes of a `progressbar` the person is not on, an
  indeterminate bar (no `aria-valuenow`, the readout as `aria-valuetext`), and the opt-in
  announcement through its status line. Decision 4 was approved "after the bar is heard".
- **Not seen in Safari or Firefox**, nor in a browser at all: the sweep and its reduced form (the
  third standing in the middle), the end row with a long readout, and the second line's ellipsis.
- **The track vanishes on a chosen row's opaque `--muted`** (1.00) and nearly under a hovered row's
  50% wash (1.04 to 1.17): recorded on the approved page, not entered in the contract. The fill and
  the readout still read; only the empty part is lost.
- **The 150ms width transition the page mentions is not built**, and was not decided.

## Task list: what no screen reader and no browser has seen, and what is left

- **Outcomes not heard in VoiceOver or NVDA**: the list's status line, the tray's own status line
  while its panel is shut, and a row's state word and value text.
- **Not seen in a browser**: the tray's panel above a status bar at a 360px width (the panel's
  height is capped by the shell's available height at the small breakpoint), the touch-size rows
  and actions, the sticky group headings while the region scrolls, and the self-clearing hold under
  a real pointer. Nothing was seen in Safari or Firefox.
- **The summary bar's track vanishes on the hovered or open trigger's `--accent`** (1.00 to 1.09):
  recorded on the approved page, not entered in the contract. The fill, enforced against `--accent`,
  and the text still read; only the empty part is lost.
- **A hovered and focused action draws its ring on `--accent`**, the `--ring` entry, enforced
  since the owner's palette decision of 2026-12-25 (3.61 at worst, noix light; it read 2.90).
- **The sticky group heading is opaque `--popover`**, which assumes the list sits on `--popover`: a
  caller that docks a grouped list on a card sees a popover-coloured band under each heading (the
  shipped themes bind the two to one value today).
- **No virtualisation**: a very long list draws every row of an expanded group.
- **The task list's root binds its own pointer and focus observers** without `lib/consumerFirst.ts`
  and is filed under `NO_OWN_HANDLER` in `handlerOrder.test.ts`: a consumer's listeners run first by
  attribute order, and the observers only hold the clearing timers, which no consumer vetoes.
- **The tray's arrow keys skip a link** a caller puts in the panel's head (`panelFocusables` reaches
  buttons and inputs), and leave the arrows to a text field, a select or an editable there.

## Colour tones: what no entry can hold, and what is the owner's

A colour tone (`{ colour }`, or a `DerivedTone`) on `Badge`, `Chip` and the calendar view's events
is derived at run time by `@noix-dev/brix-tokens/tone`, against the page, a card, a popover,
`--muted` and `--sidebar` of the three shipped themes, and returns its readings. No contract entry
can hold it, because the colour is the consumer's and in no theme. Every figure below was
re-derived with `packages/tokens/src/contrast.ts` over the six colours of the approved page
(`stage-12-custom-tones.html`).

- **Two washes are invisible in dark.** The near-black's and the saturated blue's 10% washes read
  1.00 to 1.03 against every dark ground (the page, a card, a popover, `--muted` and the column),
  in all three themes. A bar or a
  block of such a colour is read there by its ink and its start edge alone; the event's name and
  `status` carry the category.
- **The calendar's inset ring on a colour's wash over a card** read under 3:1 in noix light (2.68
  to 2.99) until the owner's palette decision of 2026-12-25 moved noix light's `--ring` to
  `#008a9e`. Re-derived by hand: 3.34 (the blue, the near-black), 3.66 (the grey), 3.70 (the
  orange), 3.73 (the green), 4.02 (the pale yellow) in noix light; 4.98 at worst in every other
  theme and mode. Measured by no entry, because the colour is the consumer's; another colour is
  the caller's to measure.
- **Measured by no entry and not by hand**: a colour badge on a hovered table row's 50% `--muted`
  wash, and a chip on a field box's dark 30% `--input` wash. The hovered calendar row's dot, the
  derived mark on its 50% `--muted` wash over a card, was measured by hand: 3.22 at worst (the pale
  yellow, kingfisher and graphite light), over 3:1.
- **A `DerivedTone` made for a theme of the consumer's own is drawn as given under a shipped
  theme**, unmeasured there: it was measured only against the grounds it was derived for. Whether a
  component should measure it again is the owner's.
- **No browser has shown the `dark:` halves** (`dark:text-(color:--brix-tone-ink-dark)`,
  `dark:bg-(color:--brix-tone-mark-dark)`, `dark:border-s-(color:--brix-tone-edge-dark)`) in Safari
  or Firefox. Each compiles with the tokens' dark variant in the suites, in jsdom only.
- **The playground's `?dev` walk of the new sections** (the badge, chip and calendar pages' "Colour
  tones") has not been run; it needs a browser, which the slice had none of.
- **`parity:check` does not see the tone classes.** `colourToneClasses` and `customToneClasses` are
  maps read by property, which it does not read; with one of the five utilities dropped from the
  React map it stayed green (measured). Both packages' suites pin the strings instead.

## Message list: what the density and the clock leave as they are

- **The skeleton keeps its `lines` at `dense`.** A first load draws as many bars per skeleton row
  as the list's `lines` asks for, three by default, while a loaded row at `dense` always draws two.
  The skeleton row is a stand-in; matching it to the density would need a rule per bar, and the
  rows that replace it settle the height as they arrive.
- **Without `now`, a list drawn near midnight can differ between the server and the client.** The
  family reads the clock once in setup, which on the server and in the browser are two moments; a
  row dated on the day that ends in between prints a time on one side and a date on the other,
  and the client's text replaces the server's after hydration with a mismatch warning. Pass `now`
  where the page is rendered on a server.

## Message list: what no screen reader and no browser has seen

- **`aria-setsize` with a large `total` is unheard.** A folder of 1,240 with 50 rows loaded gives
  every row `aria-setsize="1240"` and its position; no screen reader has read that here, nor the
  `-1` an unknown total writes.
- **Row heights are not measured in a browser.** The density steps and the touch size were read
  from `density.css` and `control-size.css` and in jsdom only; PageUp and PageDown move by the rows
  that fit, which depends on those heights.
- **The group focus variant is seen in Chromium only.** The active row's ring is drawn by
  `group-focus-visible/message-listbox:data-active:`; Safari's and Firefox's paint of it has not
  been checked.
- **Without `now`, the list does not cross midnight.** The clock is read at mount and when the rows'
  keys change and never ticks, so a list left open past midnight keeps printing yesterday's
  messages as times until its rows change. A caller that needs the day to turn passes `now`.
- **The hover state is not walked.** The playground's contrast walk cannot rest a pointer on a
  row, so a hovered row's inks are measured by their contract entries (the row wash) and not by
  the page.

## Windowed data table: what no browser has seen, and what is left

`DataTable`'s `virtual` (ADR 0042) was built in both packages with every suite in jsdom, which lays
nothing out: the box's height, the rows' and the head's boxes are stubbed in
`DataTable.virtual.test.*`. Nothing below was run in a browser or heard with a screen reader.

- **The sticky header** in Chromium, Safari and Firefox, and the actions head sticky on both axes
  where the two meet; whether the inset rule shadow (`STICKY_HEAD_RULE`) shows under the rows that
  scroll past; and whether `top-0` sits inside the box's 4px ring room, so the header box's focus
  ring is not clipped at the top (measure the halo as `Table`'s docblock did).
- **A bordered box.** The window's offset subtracts the box's `clientTop`, so a border a consumer
  gives the box is not read as rows above the first. jsdom reports a `clientTop` of 0, so the
  subtraction is reasoned, not measured: check it with a border on the box, beside the sticky
  `top-0` item above.
- **Drift.** The window is placed by the first drawn row's height. A row taller than it (a cell
  that wraps) pushes the rows below out of place. Fractional heights accumulated over 20,000 rows
  are unmeasured: compare the box's scroll height with `count * rowHeight` at each table density
  and at the touch size.
- **The height cap.** Browsers cap an element's height at some millions of pixels, so a list above
  it cannot be scrolled to its end. Where the cap lies in each engine is unmeasured.
- **Frozen widths** after a window resize, a column toggle and a density change: held, measured
  again, and whether a freeze ever asks for a second (one change is meant to ask for one).
- **A keyboard-raised click.** Whether Shift+Space on a row's box carries `shiftKey` in each
  browser, and so sets a range, is unseen.
- **What a screen reader says.** "Row N of M" from `aria-rowindex` and `aria-rowcount`, and the
  loading-more row's status, are reasoned, not heard. The reload bar's row carries no
  `aria-rowindex`.
- **`overflow-anchor: none`** with rows appended while the reader is scrolled near the end: the
  spacer below the window grows, and nothing should move under the reader.
- **The playground's "Many rows" section** has not been walked with `?dev`, so its sticky head
  cells on their wash were not read by the contrast instrument. The five contract entries that name
  the head as a site are read by `theme:check`, the oklab wash standing in as the sRGB one.
- **Shift ranges, Ctrl/Cmd+A and `PageUp`/`PageDown` exist only under `virtual`**, by the plan's
  recommendation. Whether every table should take them is the owner's.
- **The React lists are kept over `rows`, `rowKey`, `rowActivatable` and `selectable`.** The
  stops, the drawn keys, the page keys and the key-to-index map of a windowed table are computed
  again only when one of those changes. A caller that writes `rowKey` or a predicate inline hands
  a new function each render, so the lists are rebuilt each render of the caller; their cost on a
  long list is unmeasured.
- **A failed load on a short list has no retry.** `endReached` is asked again when `loadingMore`
  or `loading` ends, so a list too short to scroll still asks after each append. A load that fails
  and appends nothing leaves the rows as they were, so nothing arms the question again: on a list
  that cannot scroll there is no scroll to re-arm it either, and the table draws no retry control.
  The caller has to offer one.
- **A held key after the row menu closes.** The row whose menu is open counts as holding focus
  while focus is in the portalled menu. When that menu closes and gives focus to the document
  rather than to the row's kebab (its kebab left with the change), the row is still noted as held
  until focus next enters or leaves a row, so it stays drawn for that long. Harmless, but unseen.
- **The unbounded-height warning** fires when, once measured, the box does not scroll and the rows
  would be taller than the window; a box bounded by a layout rather than by `virtualHeight` and
  shorter than its rows is not warned about.

## Data table long lists: what no browser has seen, and what is left

The stage 13 parts of `DataTable` (`stickySurface`, `selectionCount`, `backToTop`, `reserveRows`
and the cards' loading line) were built in both packages with every suite in jsdom, which lays
nothing out. Nothing below was run in a browser or heard with a screen reader.

- **The windowed card list (L6) is not built**, in either package, and neither is
  `virtualCardWindow` in core: each card measured by key against the page's scroll, the stop and an
  open menu kept drawn, keys moving to cards not drawn, and `aria-setsize` and `aria-posinset`.
  `virtual` stays ignored while the cards are drawn.
- **`backToTop` does nothing in the cards** until L6 is built. The approved page draws the cards'
  pill at `sticky bottom-3` against the page's scroll; it is not drawn, and the prop's docblock
  says so.
- **The count can be larger than the total.** The count is `selectedKeys.length` and the total
  `rows.length`, as approved, so a caller that chooses keys whose rows are not loaded prints, say,
  "Selected: 20,000 of 1,000". Whether the total should be the larger of the two is the owner's.
- **A placeholder row's height** is the window's row height, set as its style, so the scroll
  height holds whatever a loaded row holds. Seen in jsdom only: that a `tr` with that height draws
  exactly as tall as a loaded row (its rule included) at each density and at the touch size is
  unmeasured.
- **The stuck head's lift and its 4px cover**, the pill at the box's foot and its touch size, and
  the count group's wrap in a narrow toolbar are unseen.
- **What a screen reader says** when the status line takes the loading words and the count is
  reasoned, not heard. A selection given at mount is not announced.
- **The last focus fallback draws the browser's outline**, not the recipe's ring: when Clear
  selection or Back to top finds no header box that can take focus and no sort head, focus goes
  to the table's box (or the card list), given `tabindex="-1"`, which has no `focus-visible` ring
  of its own. Whether it gets the recipe's ring is the owner's.

## Dashboard grid: what no browser has seen

- **Nothing of the family has been seen in a browser**, only in jsdom: the container-query
  collapse below `collapseBelow`, the touch size's 48px strip and 44px handles, the strip at a
  1024px wide grid with narrow tiles, and right-to-left (the mirrored resize glyph, the arrows in
  the reading direction, and the corner arithmetic of a pointer drag). Nothing was seen in Safari
  or Firefox.
- **The resize cursor does not mirror in right-to-left**: the engine reads its cursor once, at
  construction, as `nwse-resize`, and a drag shows it whatever the direction; the handle's own
  `rtl:cursor-nesw-resize` is right at rest only.
- **No announcement has been heard** in VoiceOver or NVDA: the handles' names and instructions,
  the pick-up, each step with its pushed-down count, the limits' words, the drop, a cancel and a
  removal, nor whether a click with `detail === 0` from a virtual cursor arrives as the suites
  send it.
- **Tab drops, and the widgets are re-sorted in the document before the browser's Tab moves
  on.** The drop is committed in the keydown, so the carried widget's element can move in the
  document order before the default action runs; which control the Tab then reaches has not been
  seen in any browser. The suites assert the drop and that the Tab is not prevented, and jsdom
  moves no focus on Tab, so neither suite can say where it lands.
- **A modified Space or Enter is left to the browser, and the click its button makes is
  ignored for a second**: the suites send the keydown and a `detail: 0` click; which browsers
  send that click at all, and on which key's up or down, has not been seen.

## Dashboard grid: left for later, and what the owner holds

- **A resize that raises its own widget leaves the pointer** (`compact="vertical"`, #331): made
  narrower than what held it, the widget rises, and its height is still measured from the row it
  began in, so its corner is no longer under the pointer. Measured from the new row it would
  change size without the pointer moving.
- **Widgets that rise are not announced** (`compact="vertical"`): the step says where the carried
  widget ends and how many went down. A count of the risen ones would need a label of its own.
- **Whether the touch handles should be 48px** rather than the 44px the page draws: the page's
  open question, not decided. The strip is 48px tall at the touch size, its controls 44 by 44.
- **A pushed widget moves without a tween**, and the ghost at 40% can overlap a pushed widget at
  the ghost's old place while a pointer drags.
- **A widget whose content needs more than its edit-mode height clips**: the strip takes 36px of
  the widget's cells, and the content is `overflow-hidden` rather than spilling.
- **noix light's `--ring` against a guide reads 3.94**, enforced (3.16 before the owner's palette
  decision of 2026-12-25 moved that `--ring` to `#008a9e`).
- **`narrow` is `false` on a server and until the grid has been measured**, so a widget that
  draws differently when narrow renders once wide (the approval's decision 6, and its cost); the
  collapse itself is CSS only and is right from the first paint.
- **A strip laid over a widget (`strip="over"`, issue #342) covers the widget's first 32px**: a widget
  with no heading, a picture say, has its top covered while it is arranged. At the touch size the
  strip stays 32px and its 44px controls reach 6px past it, into the gap above and over the widget.

## Rich editor merge fields: what no browser and no screen reader has seen, and what is left

- **No person has seen the chips, the field list or the two menus in a browser.** The suites run in
  jsdom, and the playground's `?dev` walk of the new sections (the rich editor's "Merge fields" to
  "A toolbar menu of the workshop's own", and the prose page's "Merge fields") has not been run.
- **The hidden ", field" inside a `contenteditable`** has been read by no screen reader. The chip
  draws its label `aria-hidden="true"` and its whole name (`mergeFieldName`) in an `sr-only`
  element; whether each reader speaks that name inside an editable region, and once, is the page's
  own open question.
- **Copying from `Prose` copies both words of a chip**: the visible label and the hidden name
  ("Total" and "Total, field"). Copying from the editor writes `{{total}}`, because the editor's
  serializer writes a chip as its token.
- **The highlighted field row's tile** (`--background` on the `--accent` row) is decoration and no
  entry; its glyph is measured as `--foreground` on `--background`.
- **The list under the caret has no touch rows**, for the field list as for the mention's: the
  missing slot and touch rule are left to the owner for both lists together.
- **The highlighted row's inset ring** in the Field menu, a consumer's toolbar menu and the field
  list is `--ring` against `--accent`, enforced since the owner's palette decision of 2026-12-25
  (3.61 at worst, noix light; it read 2.90).
- **Not measured**: a chip inside a table header's 50% `--muted` wash and inside a selected cell's
  10% `--primary` wash (the label is still `--foreground` on the chip's opaque `--muted`; the fill is
  not read against those grounds), and the browser's own selection over a chip.
- **A bundler that resolves every `import()` specifier** while it builds needs `@tiptap/suggestion`
  and `@tiptap/pm` for the typed trigger, as it does for mentions, even for an editor that turns the
  trigger off.
- **The chip is written as `{{token}}` by a serializer wrap.** ProseMirror's `renderSpec` reads a
  string as a tag name, so the node cannot render its token as text through `renderHTML`; the node
  wraps the schema's cached DOM serializer instead (`mergeFieldRuntime`, `writeAsText`). A library
  release that changes how that cache is built would bring back the `<span data-type="merge-field">`
  fallback in `getHTML()` and on the clipboard, which the copy and seed cases would catch.
- **A focus that a toolbar menu row's `run` moves** is noted on `focusin` while `run` runs and given
  back as the menu closes, because the open menu holds the focus inside itself. A `run` that moves
  the focus later, after a `setTimeout` say, sees the text focused first.
- **The arrows' reading direction was read in jsdom only**, from a `dir` attribute, since jsdom
  computes no `direction`. A browser's computed `direction` under a right-to-left page has not
  been seen to swap them.
- **One React playground case timed out once under a full parallel run**, the code editor page's
  "lists the job card's three problems under its editor" (5.7s); it passed when run alone.
  Nothing in this slice touches that page.

## Connected sortable lists: what no browser and no screen reader has seen

- **Nothing of the group has been seen in a browser**, only in jsdom, and the playground's `?dev`
  walk of the two new sections ("Connected lists" and "Sections") has not been run: the copy drawn
  in the group's root over two cards, the target bar, the dashed slot, the 56px touch rows and
  right-to-left.
- **The drop line paints over the copy by tree order alone.** The copy and the line share `z-10`,
  and the line wins because it comes later. A consumer wrapper between them with `isolation`, a
  `transform`, a `filter` or an opacity under 1 makes a stacking context and traps the line under
  the copy. The ghost row's `opacity-40` is one, and no line is drawn on it. Not seen in a browser.
- **No announcement has been heard** in VoiceOver or NVDA: the pick-up, each step with its list's
  name, the 300 ms rest of a pointer drag, the drop, a cancel, the assertive refusal and a removal.
  They are asserted in jsdom only.
- **The outer list targets by row midpoints**, so over a tall section a pointer drag of a section
  lands before or after it by the section's middle, which can be far from the pointer.
- **A list whose entry end is fixed blocks ArrowUp and ArrowDown** from the neighbouring list; the
  keys stay, and ArrowLeft and ArrowRight are the way past it. The exit side clamps the same way: a
  list whose last item is fixed cannot be left by ArrowDown, nor one whose first item is fixed by
  ArrowUp, and ArrowLeft and ArrowRight are the way out of it.
- **A grouped list with no `@move` or `onMove` keeps nothing.** A crossing it drops goes back where
  it was and is said with the cancelled line, naming the home list, not with the refusal line the
  fix wave asked for: a refusal line carries the caller's reason, and with no handler there is no
  reason to say and no label for a sentence without one.
- **Item ids are unique across a group, and nothing checks it**: two lists holding the same id find
  the first one.
- **The test of a move between lists mid-carry does not catch the deferred removal check**: the
  caller's move updates both lists in one synchronous batch, so the Vue test passes with the watch
  back on `flush: 'pre'` (measured); only React's, with the check made synchronous, goes red.
- **React's guard against a removal check after the whole group has left is not caught by its
  test**: React 19 drops a state update on an unmounted component silently, so the test passes with
  the guard removed. The Vue group needs no guard: its watch stops with the group (probed).
- **The group's hint bar is the group root's last child**, so a consumer that makes the group root
  itself a grid puts the bar in a cell of it; the docblock asks for an element of the caller's own
  inside the group.

## Drag and drop: what no browser has seen, and what is left

- **The engines' drag picture.** The chip a dragged row hands to `setDragImage` is pictured by the
  engine, which applies its own opacity, fade and clipping (a shadow past the chip's box may be
  cut); none of it has been seen in a browser. Nor has which item types an engine exposes while a
  drag hovers (`dataTransfer.types` and `items[].type`), which the drop area's hover refusal reads.
- **The 1000 ms watchdog** (`DRAG_WATCHDOG_MS`) ends a drag the engine lost when no `dragover`
  arrives; that every engine sends `dragover` more often than that while the pointer rests has not
  been checked in each engine.
- **A picture dragged inside the page** may carry `Files` in some engines, and a drop area would
  then react to it as to a desktop file; unmeasured.
- **A drop outside every target opens the file in the tab**, as the browser does: the area prevents
  the drop only over itself.
- **No touch drag**, by design: a drag that follows a touch press is cancelled, so a finger scrolls
  the table; the keyboard and touch way is the caller's "Move to…".
- **A caller's own `text-muted-foreground` in a marked row** reads 4.00 on the drop wash in
  kingfisher light until the caller switches it while `data-drop-target` is on the row (the
  docblock says so); every ink the table draws itself turns `--foreground`.
- **`pickFiles` may not settle** in an engine that raises no `cancel` event on the file input when
  the picker is dismissed.
- **The in-page record is cleared on the first `pointermove`**, which assumes engines suppress
  pointer events in the source document during a native drag. That is unmeasured. Failing it is
  graceful: a target then reads `null` mid-drag and falls back on the type check (`dragHasItems`),
  which a caller's `canDrop` already handles.
- **The tree keeps its own presence.** `TreeNav` counts its drag's entries and leaves itself and
  reads no `relatedTarget` (the plan supposed it did), so core's `trackDragPresence` is not needed
  there to stop a flicker; it would only replace the tree's own copy. The tree does not call
  `claimDrop` yet, so a `DropArea` round a navigation column does not stand back over a folder row
  that takes files.
- **A consumer's `preventDefault()` on the table's or the trail's root turns its marking off.**
  The table and the trail stand back for any drag something inside them answered, so that the
  innermost target wins, and a consumer's own `dragover` on their root runs before theirs (by
  ADR 0025) and reads the same as an inner target's answer. An application that prevents every
  `dragover` on a table to keep the browser from opening a file has to do it on an ancestor
  instead. Only the claim (`claimDrop`) would tell the two apart, and an inner target that answers
  without it is real (a native drop zone in a cell), so the rule reads both.
- **The pinned actions cell's drop wash names the row's attribute twice**
  (`[tr[data-drop-target][data-drop-target]>&]`). With it named once it tied in specificity with
  the hover, chosen and menu-open washes, which Tailwind emits later, so a chosen or menu-open row
  that was drop-marked kept its muted wash in that one cell, a seam at the row's end (and an
  earlier revision of this line said the order had not been seen to matter). `pinnedCascade.test`
  in each package compiles the cell's strings and resolves its background for a drop-marked row
  that is also chosen, has its menu open or is under the pointer, in both rule orders. Whether an
  engine reports `:hover` on a row during a native drag is still unmeasured; the drop wash wins
  either way.
- **A draggable row cancels some native drags.** A drag of a link or a picture inside a row that
  `rowDraggable` refuses, or one that follows a touch press, is cancelled with `preventDefault`
  rather than handed to the engine, so a caller cannot drag that link out of the table either. A
  mouse cannot select text in a draggable row's cells, because a press there starts the drag. In
  Firefox a click or a selection inside a field in a draggable row may be taken by the drag; not
  measured. All three are in the data table's docblock.
- **An in-place change to `rows` is not seen** by the drag in either package: the key index and
  the fade read the array when it changes, so an item edited in the same array keeps its old key
  until the caller hands a new array. The table's other features read `rows` the same way.
- **A drop while one is read is refused, not queued.** A drag of files over a `DropArea` that is
  still walking a dropped folder keeps the reading panel, with a drop effect of `none`, and a
  second drop then is prevented and taken by nobody: no `files`, no `reject`. The panel's
  "Reading folders…" is the only reason given, so no new word was added; a caller who wants the
  second drop queued has nothing to hook.
- **A nested `DropArea` claims the drag** with its `target`, else its `label`, so an outer area
  stands back and names it; an inner area with neither claims with an empty name, and an outer
  area draws nothing over that. A disabled inner area claims too, so its region never uploads to
  the area round it.
- **Vue skips a listener attached in the same millisecond** as an event's first listener ran (its
  `_vts` check), so a suite that mounts two areas, or a table in an area, and fires a synthetic
  drag at once can see the outer listener skipped. The suites wait a real 2 ms first. A real drag
  is never that quick after a mount.
- **Vue's server markup without the new props** carries one more empty comment, the anchor of the
  drag chip's `v-if`; no pin holds the table's server markup byte for byte.
- **One Vue data table case timed out once under a full parallel run**, the menu suite's "moves
  focus to the stop when the actions go after an item turned the row off"; it passed when run alone.

## Recurrence field: what is left, and what the owner holds

- **A yearly rule from 29 February gets no note.** It skips the years without that day, as a
  monthly rule on day 29 to 31 skips the short months, but the only note the family has for that,
  `recurrenceSkipsShort`, says months. A note for the years needs a label key of its own, which
  the approved page does not have.
- **A start on day 22 to 28 that is also in its month's last seven days keeps a `BYDAY=4MO` rule**
  (decision 5 of the approved page): the field offers the fourth and the last place for such a
  start and reads a rule written for either, but a calendar that wrote the fourth for a start the
  field would call the last still reads back as the fourth.

- **A yearly rule's place no longer keeps the choice limit** (stage 21, R-2 A). A calendar that
  wrote `BYMONTH=3;BYDAY=4SA` reads back as an editable rule, in any month, as a monthly place
  does; only the builder's first values are the start's own.
- **A day of the month other than the start's is still kept** (R-6): `BYMONTHDAY=12` with a start
  on the 26th reads back as kept, as before.

## Recurrence field: the list of dates, and the limits (issue 162)

- **No browser has drawn the list, and no screen reader has read it.** The rows, the strike, the
  badge at the row's end and the wrapping of a long date beside a badge are read from the class
  strings in jsdom. How a reader voices the group, its description (the count) and a checkbox named
  by a `<label for>` is not heard.
- **The list starts at the start, not at today.** A series that began long ago lists its old dates
  first, up to 100; `expandRecurrence` takes a `horizon` but no first day, and the field reads no
  clock, so a server and a browser list the same dates.
- **Five rows is fixed.** No prop changes it, and "Show more" shows the rest at once rather than in
  steps; neither is reset when the rule changes.
- **A wall time the zone skips keeps its written time in the row.** On the day the clocks go forward
  an 02:30 date is listed as 02:30 while its instant is 03:30 local; the row says what the rule says,
  not what the clock will show. Listing the clock's time is the owner's call (the design record's
  last decision for the field).
- **No server or hydration suite draws the list.** The usage example has no `preview`, so the
  server and hydration suites never render it. The rows read no clock, and for a day or a wall start
  no zone; but an instant start with no `timeZone` words its rows in the runtime's zone, so a server
  in UTC and a browser in Berlin would list different times, as the trigger's sentence already
  does. Give `timeZone` with an instant start.
- **"Show more" is never put back for the field's own list.** Once the rest is shown it stays shown
  when the rule, the start or the excluded dates change; a new `occurrences` array from a caller
  shows the first five again (issue 219).
- **A stale exclusion can come back to life.** An entry left in `exdates` after the rule or the start
  moved names no listed date; if the start moves back, it names one again and that date is listed
  excluded. A later option to prune entries that name no listed date would close it.
- **Excluded dates are never pruned.** When the rule changes, or a moved start rewrites it, an
  entry that no longer names any date stays in `exdates` and is handed back on the next change;
  the field takes out only the entries that name the date being ticked again.
- **A disabled list fades its checkboxes, not its dates.** The date labels keep their ink, as a
  `FormField`'s hint does, but nothing says the dates themselves are unavailable.
- **Limited to one frequency, the builder's focus goes where the dialog puts it**, since there is no
  checked frequency to start on; that has been read from the code, not tried with a keyboard in a
  browser.

## Recurrence field: the free place and the caller's dates (issue 219)

- **No browser has drawn the place's selects.** The wrap under the option at 360px, the sheet
  below `md` and right to left are read from the class strings in jsdom, not seen.
- **The month's "of" is a word between two selects and `aria-hidden`.** The group's name carries the
  sentence, so a reader hears it once; a language whose sentence puts the month before the place
  still draws the selects in the English order.
- **The caller's list is not capped.** The field shows the first five and the rest on "Show more",
  whatever the length; the 100-date cap is the field's own expansion's, and a caller that stops
  earlier says so with `occurrencesLimited`.
- **The caller's dates are not checked against the rule.** A list for an older rule is drawn as
  given until the caller sends a new one or sets `occurrencesPending`; the field never compares
  them.
- **Neither the waiting words nor the error line is live**, as the page decides: the caller's own
  status says the change. A reader who is not in the group hears nothing when the list fails.

## Location field: what no browser has seen, and what is held

- **No browser has drawn it.** The family was built and tested in jsdom only: the container query
  that stacks the two boxes under 22rem of the field's own width, the map dialog as a bottom sheet
  below `sm` with its two footer buttons sharing the width, the touch size's 48px box, and the
  status lines' wrapping are read from the class strings and `control-size.css`, not seen.
- **Geolocation has been driven by a stand-in only.** The suites replace `navigator.geolocation`
  and `window.isSecureContext`; a real permission prompt, a real timeout and a fix's accuracy in a
  secure context have not been tried, in either package.
- **No screen reader has read it.** Each input is named by its full word and the unit through
  `aria-labelledby` while the short name and the degree sign are hidden; how a reader voices the
  pair, the group's name from the `FormField`, and the polite live regions (the field's and the
  map dialog's) is not heard. A sentence said twice in a row changes the region's text by a
  trailing no-break space; that a reader then reads it again is the intent, not a measurement.
- **`LocationMap` has landed** (below), behind its own door. The `map` slot (React: `map`) still
  takes any content a caller brings, and the sentence about an empty map is now the map's own, drawn
  by `LocationMap` above its box in the dialog.
- **The React field reads geolocation through `useSyncExternalStore`** with no subscription, so
  "Use my location" is drawn after hydration as the Vue field draws it after mount; a browser that
  gains or loses geolocation while the page is open is not followed, in either package.

## Location map: what no browser has seen

Everything here was settled in jsdom, with a stand-in for the map library and with the library
itself; jsdom lays nothing out and loads no image, so a tile's `load` is fired by hand and every
size is given.

- **No browser has drawn a tile.** The library's own stylesheet, imported by the door, lays out the
  tiles; that they sit edge to edge, move with a drag, swap on a zoom and stay hidden until loaded
  is read from the library and not seen, and the test runner loads no stylesheet at all. The sheet
  is unlayered and outranks every utility on a property both set; the clashes on the elements the
  family styles were found by reading the sheet against the class strings, not in a browser: its
  `.leaflet-container` grey ground (cleared with `bg-transparent!` on the canvas) and its grab hand
  (overridden on an interactive map from the box). A later release that paints anything else on
  its element would show through with no error.
- **The pin's place is computed, not seen.** The marker is the family's own element, set from the
  library's container point on every move, zoom and resize; its 30 by 40 drawing, its lift of 8px
  while dragged, the shadow and the cross are read from the class strings.
- **The library's own z-index ceiling is not measured.** Its panes write `z-index` values of their
  own; the box and the canvas are both `isolate`, so whatever they are stays inside the map, and
  the jsdom suite pins `isolate` on both.
- **No real touch.** A finger lifts the marker after a 400 ms rest and drops the press if it moves
  more than 8px first; a finger that moves on the map is the library's pan. Both are fired as
  pointer events in jsdom; on a phone the browser's own touch handling, `touch-action`, and whether
  a long press opens a menu over the map have not been tried. The library's stylesheet takes a
  finger's scrolling and pinching from the page only while its drag and pinch handlers are on, so a
  disabled map lets a finger scroll the page through it and a read-only one still pans. The interactive marker is `touch-none` and outside the
  library's element, so a finger that starts on it and moves before it has rested pans nothing.
- **The wheel's step** is a hundred pixels of `deltaY` per zoom level (`deltaMode` 1 counts a line
  as 40); a trackpad's small deltas and a mouse's notches have not been felt. The count is never
  reset by time, so a part of a step left over from one gesture counts towards the next, and a
  Ctrl-pinch on a trackpad (deltas of about 1 to 10) takes many events per step.
- **A press or a drop within 48px of an edge pans the map.** Every point set while nothing is
  dragged is brought into view with 48px of room, the point a press or a drop sets included, so a
  press near the box's edge moves the map under the pointer by up to 48px. Kept on purpose: the
  marker is then never set where the zoom plate or the attribution covers it.
- **The world repeats sideways.** Every longitude a press, a drag, Enter or an arrow sets is
  wrapped into -180 to 180 (181 is -179), and a point is drawn and brought into view on the copy of
  the world nearest the middle of the view. Where one view holds more than a whole turn (zoom 0 or
  1 in a wide box), that is the copy in the middle, which may not be the one a person pressed.
- **The mode is read from core's appearance notices.** The map takes the dark tiles while a `.dark`
  ancestor is there, read when it is built and again on each notice `subscribeAppearance` sends; a
  `.dark` class a caller's own code toggles, or one put on a preview subtree after mount, is not
  followed until the next notice.
- **Browse mode.** The box is a `group` with a tab stop that takes the arrows; NVDA and JAWS do not
  switch to focus mode on a group, so in browse mode a reader's arrows read the page and never reach
  the map. The role was chosen by the approved page; not tried with a reader.
- **An interactive map pans under the crosshair.** The box keeps its crosshair over the library's
  grab and grabbing hands while a press can set the point, so a drag that pans the map shows the
  crosshair too; a read-only map shows the hands.
- **Importing the door needs the library to build.** The door's module imports the library's
  stylesheet statically, so an application that imports the path without `leaflet` installed fails
  to build. The bare proof applications never import the path; not run since the stylesheet moved.
- **Inside a shadow root the map has no stylesheet of the library's.** A stylesheet a module
  imports goes to the document, which a shadow root's tree does not read, so its panes and tiles
  would lie unplaced; the consumer imports `leaflet/dist/leaflet.css` into the root's own sheet.
  Not tried.
- **No screen reader has read it.** A group with `aria-roledescription="map"`, named by the field's
  label and described by the hint (or, read-only, by "Marker at …"); the polite region that says
  the place 700 ms after the keys rest. How a reader voices the role description is not heard.
- **The wheel zooms only in the dialog.** Inline it needs Ctrl or Meta, so a page scrolled past a
  form is not caught; a reader of the page who expects the wheel to zoom an inline map is told
  nothing of the modifier.
- **The tiles are the caller's**, and so is a content security policy: the map fetches every tile
  from `tileUrl`, which has to be allowed in `img-src`. Nothing in brix is fetched from a server of
  its own. Whether a tile host's `crossorigin` needs are met is the host's.
- **A failure is the first tiles' only.** The map says it failed when the library cannot be loaded,
  or when the first round of tiles ends with none drawn and at least one error; a tile that fails
  later is left blank, as the library leaves it. Other tiles (`tileUrl`, `tileUrlDark`, or the mode
  between them) are a first round again, so a map whose tiles failed loads and tries them. A new
  `attribution` does not: it fetches nothing, and a map returned to loading by it would wait for
  tiles that never come. A map whose library failed to load stays failed until it is mounted again.
- **The zoom plate's outline against tiles** is not measured (no tile is a role), nor a hovered zoom
  button's dark fill, the outline button's unmeasured hover.
- **The React wheel** is the element's own non-passive listener, because React's is passive; a
  consumer's `onWheel` runs from React's and so after the map's own on the same event.

## Point map: what no browser has seen, and what is left

The point map (stage 19, T4) was settled in jsdom, with the location map's stand-in for the map
library and with the library itself in the handler-order suite; everything the location map's
section above says of tiles, the library's stylesheet, touch and the wheel holds for it too.

- **No clustering.** Markers are not grouped (choice T4-6): the library groups only through a
  plugin, which would be a second optional peer behind the door. A map of a few hundred points draws
  them all, a button each, and how a page of that many reads, scrolls and paints is not measured.
- **The popup's place is computed, not seen.** It is drawn above its marker and kept 8px inside the
  box by panning the map once it has its size; jsdom gives it none, so the suites never pan for it.
  A popup taller than the box, or a box narrower than the popup's 14rem, is not handled.
- **A colour tone is measured at run time only.** A marker in a colour tone takes the derived mark
  core measures against the page; no contract entry holds it, as for the badge's colour tones, and a
  refused colour draws the pin with no tone (the location map's primary pin) after one warning.
- **Points across the date line are fitted the long way round.** The frame is the plain minimum and
  maximum of the longitudes, so points at 179 and -179 fit the whole world rather than the 2 degrees
  between them.
- **The markers keep the pin's 30 by 40 at the touch size.** The zoom plate's buttons grow to 48 by
  48 under `data-brix-control-size='touch'`; a marker does not, because a larger pin hides more of the
  map. Its focus ring is drawn round the pin's head only.
- **Points that arrive late are not fitted.** The view fits the points it has when the map is
  built, and never by itself afterwards (choice T4-5, taken literally). A map built before its
  points arrive opens at `center` and zoom 3 and stays there until `fit()` or Show all; both
  docblocks tell the caller to call `fit()` once the points are in.
- **A touch pan that starts on a marker does nothing.** The markers carry `touch-none select-none`,
  as the location map's does, so a finger that lands on one and moves neither pans the map nor
  scrolls the page; it has to start between the markers.
- **Removing the focused marker's point drops the focus to the body.** The roving stop moves to the
  first marker, but the focus itself is not handed on, as the tree navigation's `treeNavRefocus`
  does.
- **The marker arrows do not follow the reading direction.** ArrowDown and ArrowRight always go to
  the next point in the caller's order, as the approved page says, in a right-to-left page too.

## Message reader: what no browser has seen

Every item here was settled in jsdom only, which loads no `srcdoc`, lays nothing out and runs no
frame; the suites exercise the wiring against a jsdom frame's own blank document.

- **Space and PageDown from a link in the frame.** A frame sized to its content cannot scroll, so a
  key that scrolls inside it may do nothing rather than scroll the page; not seen in any engine.
- **The inline scroll of a wide mail.** A mail wider than its host scrolls sideways inside the
  frame; how a keyboard user reaches that scroll in a mail with no link has not been tried.
- **The policy and referrer `<meta>` in a `srcdoc` document** are assumed to be honoured in all
  three engines; not checked. Nor is how the page's own policy and referrer combine with them.
- **A mail whose root is in `vh` units** while the frame's height is set: the loop guard is held by
  core's suite only, with three growths in a row of any size (`100vh` plus a step, `110vh`,
  `calc(100vh + 10%)`) that each come within 250ms of the last growth; no real mail has been seen
  to stop, and the 250ms that tells an echo of the frame's own resize from a picture that loaded is
  a judgement, not a measurement. Pictures that load from a cache in quick succession may be taken
  for echoes, and the frame then scrolls on its own. A mail whose echoes come later than 250ms (a
  delayed transition, a slow stepped animation) is stopped only by the ceiling,
  `MESSAGE_FRAME_MAX_HEIGHT` (20,000px), after which the frame scrolls on its own. The guard is a
  reading of B5, which said "by the same step", for the owner to confirm (`docs/design/README.md`).
- **A classic scrollbar on a stopped frame.** The guard takes the width from the frame element on
  the page's side and the root carries `scrollbar-gutter: stable`, so the scrollbar a stopped frame
  lets in no longer reads as a new width; held by core's suite with a stubbed width, not seen on a
  system that shows scrollbars always.
- **The measurement.** The frame takes the tallest of the root's box, the body's box and the body's
  `scrollHeight`, so a mail with `html, body { height: 100% }` is drawn at its content's height and
  not at 0; the root's own `scrollHeight` is left out, because it never reads less than the window
  and the frame could then never shrink. Content outside the body's overflow (an element placed
  against the window) is not measured, and a mail whose body is tied to the window cannot shrink
  either. Seen with stubbed boxes only.
- **The shown-pictures rule is no boundary.** It judges a picture's address as written: absolute
  `https:` and not of the page's origin (a trailing dot on a host is read as the same host). Three
  ways still reach the page's server, none of which the pass can close, so the owner should know
  them and a reader application should serve nothing that changes state on a GET:
  - a picture of another host that answers with a redirect (a 302) back to the page's origin: the
    policy's `img-src https:` allows every hop, and the last one carries the reader's cookies;
  - a same-site host of another name (`api.example.com` beside a reader on `mail.example.com`),
    which receives the page's `Domain=` cookies, `Lax` and `Strict` ones included, because the
    request is same-site;
  - another alias of the page's host (an address by IP, another name for the same server), which
    the same server answers.

  **A structural option, for the owner.** A frame sandboxed without `allow-same-origin` has an
  opaque origin, so every request it makes is cross-site and `Lax` and `Strict` cookies stay home
  (a `SameSite=None` cookie would still travel). The page could then no longer reach into the frame:
  measuring it and catching its links would have to move into a script of the reader's own inside
  the frame, talking to the page by `postMessage`. B5 fixes the sandbox value, so this is the
  owner's decision, not a fix.

- **The check after load runs late.** It runs on `load`, which waits for pictures, so anything the
  frame's parse fetched has been fetched by then, and it does not judge picture origins again. A
  follow-up for the owner, not built: write a skeleton `srcdoc` (the policy, the referrer rule and
  the base style) and import the treated nodes into it on load, so the mail is never parsed a
  second time.
- **CSS that fails closed loses more than the address.** A style attribute or a `<style>` that still
  names anything that may fetch after the pass (an unknown function such as `src()`, a `url(`
  inside a string) is dropped whole, so one such mention takes a whole sheet with it.
- **A `url(#…)` outside a paint or a reference fetches the page.** The reader's Chromium check on
  2026-12-19 drew `<div style="background:url(#frag6)">` and saw a `css` request for the frame's
  base address with the fragment, which is the reader's own page; it was refused there only
  because the dev page was plain http and the policy allows `https:` alone, and on an https
  deployment it would be a same-origin GET with the page's cookies while pictures are shown. So a
  `url(#…)` is kept only in `fill`, `stroke`, `filter`, `mask`, `clip-path` and `marker…`, as a
  property or an SVG attribute (or an animation's value for one of those), and becomes `none`,
  counted, everywhere else: a background, a border image, a list marker, a cursor, `content`.
  Whether a kept one in `mask` or `filter` on an HTML element ever requests the page was not
  checked; the check drew only the background.
- **SVG references other than a picture's** are taken out when they name anything but a part of the
  mail: a `use` or an `mpath` is removed, and a gradient, a pattern, a filter or a text path loses
  an outside reference, so it draws as if it had none. No engine has been asked which of these it
  would have fetched.
- **B6 is rendered once.** The header's actions sit after the recipients in the reading order at
  every width and are moved beside the subject by layout on a wide header, so there they are read,
  and reached by Tab, after the recipients' toggle; an action that folds into "More" as the header
  narrows cannot keep its focus. The move and the kept focus are held by the suites, not seen.
- **A `ResizeObserver` from the page on the frame's root** is seen in no engine; Safari and Firefox
  in particular.
- **The light rule's fallback.** With no light rule readable (a cross-origin stylesheet, a tree with
  no `data-brix-theme`, a theme of another shape) a coloured mail on paper in dark mode takes fixed
  light values (`MESSAGE_PAPER_ROLES`): a white ground, `#1a1a1a` ink, a `#0b57d0` link and ring
  and `#595959` muted text, measured against white at 17.40, 6.39 and 7.00. They are not the
  theme's, so such a paper looks plainer than one drawn from the theme's light rule; it is never
  the page's dark ground.
- **Nested documents are removed, not shown.** The pass takes out every `<iframe>`, `<frame>`,
  `<frameset>`, `<object>`, `<embed>`, `<applet>` and `<portal>` and counts none of them, so the
  banner says nothing of them and "Show them" brings none back. Whether a declarative refresh inside
  one would have run under the sandbox was never checked; there is no such document any more.
- **A closed shadow root is out of the link catcher's reach.** The catcher reads the press's
  composed path, which a listener outside a closed shadow tree cannot see into. The pass removes
  every `<template>`, so no declarative shadow root is written, and the loaded document is checked
  for an open one; a closed one that a parser made anyway would only be caught as a navigation,
  after the fact.
- **The check after load sees what the frame's parser made**, in jsdom by documents filled by hand.
  Whether any engine parses the written document into something the pass removed (the mutation
  seam the check exists for) has not been seen; the check has never fired outside the suites.
- **A "More" row unavailable with a reason** carries `data-disabled-reason` and is described by its
  reason, but is not `aria-disabled`, because the menu part owns that attribute; how a screen
  reader announces such a row has not been heard.
- **Accent sets are not read** into the frame: a role an accent set rebinds keeps the theme's value
  in the mail.
- **"Open in new tab" from the context menu** on a link in the frame is the browser's, and no
  handler sees it; whether the sandbox lets it through differs by engine and has not been checked.
- **Row heights at the touch size**, the toggle's 48px hit height included, are read from
  `control-size.css` and not measured.
- **Focus after "Show them"** moves to the body's wrapper, as B7 asks, and the wrapper has no ring
  of its own (`outline-none`), so a keyboard user loses the visible cue there; not seen with a
  screen reader. Kept as the spec says, for the owner: an outset ring on the wrapper would fit.

## Availability grid: what no browser has seen, and what is left

Every item here was settled in jsdom only, which lays nothing out; the suites stub the timelines'
boxes.

- **Nothing of the family has been seen in a browser**: the drag of the band, the handles and the
  edges, the click that places the range, the 28px touch thumbs, the sticky name column over the
  edge layer while the timeline scrolls, the hatch of a tentative block, and whether the arbitrary
  classes (`[scroll-padding-inline:…]`, `size-(--brix-slider-thumb)`, the `--brix-availability-hour`
  lines) compile as written. The playground's instrument has not walked the page.
- **A draft off the shown hours or days draws no handles**, so it cannot be moved by keyboard until
  the day buttons bring it back or "Use this time" replaces it; the summary still counts it.
- **A grid with no `timeZone` draws times in the runtime's zone**, which on the server is the
  server's: a server-rendered page shows the server's hours until it hydrates, and the zone's name
  is left out of the caption until then.
- **A consumer's tone on a block** (`{ wash, ink }`, or a colour) is drawn as the badge draws it and
  is measured by no entry, as everywhere else (invariant 3).
- **The touch size's handles are 28px**, under the 48px the control-size targets ask; the row is no
  48px target either. The page approved the 28px thumb; a larger hit area is the owner's.
- **`pnpm api` reorders the events** in five data files it did not otherwise change (calendar view,
  notification list, result window, stat tile, task list). The order comes from the component
  reader and was stable across runs here; the files were committed as written.
- **The docs site is behind**: `npm run brix:sync` in the docs repository has not been run for this
  family, so its "Docs" link answers 404 until it is.
- **A day the clocks change on is drawn as long as it really is** (stage 21, T-2). A day shown
  from 0 to 24 that falls back is 25 real hours wide, its hour from 02:00 labelled at both of its
  starts with the zone's short name, and a day that springs forward is 23, with no 02:00. Every
  later day moves by the difference, and a place, a range, a key and a drag work on that one
  continuous axis, so nothing is cut or left empty any more. A day whose shown hours miss the
  change (07:00 to 19:00 in Europe) is drawn as before. None of it has been seen in a browser.
- **After a change of half an hour the hour lines drift from the labels.** The lines are a
  gradient every 60 real minutes from the axis's start, so after Lord Howe Island's 30-minute change
  they fall half an hour from the wall hours, where the labels stand (`availabilityHourMarks`
  places them at the wall hours, and finds no hour twice there). The timeline rows draw the same
  lines over several days. A change of an hour, the only kind in most zones, keeps them on the
  hours.
- **A draft given without a change listener behaves differently in the two packages.** Vue's
  `defineModel` holds it and the grid moves it (`v-model:draft` with no `update:draft` listener),
  while React's controlled `draft` with no `onDraftChange` stays where it is given, as every
  controlled React prop does (`defaultDraft` is React's way to let the grid hold it). It is a
  cross-package difference the docs page notes, beside the other `## Notes` of the family.

- **Create on a press, closures, overlaps and the day columns (2026-12-22) are settled in jsdom
  only.** Not seen in a browser: the hatch of a closure under a block and the range, whether the
  overlap ring and its 1px card gap stand clear of a neighbouring block (two blocks a few minutes
  apart put one ring over the other) or are cut by anything that clips, the day columns' 36px cells
  and their scrolling under the sticky names, and the inset focus ring on a day.
- **The hours have no keyboard way to create.** A press on empty time calls `onSlotPress`, but the
  hours have no tab stop per slot, so a keyboard user creates through the caller's own control (a
  "New booking" button beside the grid). The day columns have a tab stop per day and call it on
  Enter. A slot grid inside the hours is the owner's to decide.
- **A closure over time outside working hours** lays its translucent hatch over `--muted`, which
  no entry measures; the recorded hatch entry reads it over the card only. No text is drawn there.
- **A closure is carried by its words alone**: its band has no edge at full strength, unlike a
  tentative block, so a reader who cannot see the hatch learns of it from the tooltip and the row's
  cell.
- **A phone's bars draw no overlap ring**, because the bar clips (`overflow-hidden`); the summary's
  words and the polite line carry the overlap there.
- **A day's working window is per day and per row**: a row with working hours on some days only
  draws its other days as having none. A caller who gives no working hours at all gets the shown
  hours on every day, weekends included.
- **A neighbouring block can cover an overlap ring.** A block later in the row paints over the
  outset ring of a conflicting block less than 3px before it, and blocks that overlap each other
  are common. Lifting the ringed block needs a layer off ADR 0018's scale, a DOM reorder or
  `isolation`; none was taken. The summary's words carry the overlap whatever is painted.
- **Space on a day acts on keydown**, as Enter does, where a native button acts on Space's keyup. A
  held key acts once (`event.repeat` is ignored), which is the case that would have hurt.
- **`availabilityDayColumns` falls back to today in the runtime's zone** when its date does not
  read, unlike `availabilityAxis`, which takes the grid's zone. The grid always passes a valid date,
  so only a direct caller of the function meets it.
- **A tentative block is no overlap**, by a decision in code: the summary counts it as tentative.
  The owner's decision named "an item"; whether a tentative block should ring too is the owner's to
  confirm.
- **The four additions ship as one commit**, which the brief allowed; a split per addition was not
  made.
- **Pressing a block (2026-12-24) is settled in jsdom only.** Four things are left:
  - **The range's layer is drawn over a focused block's ring.** The edges, the suggestion's outline
    and the now line lie in a layer after the table, so they cross the ring where they meet it. The
    focused block is lifted to layer 10 inside its isolated cell, which keeps a neighbouring block
    off the ring, but the layer is outside the cell and is not lifted over.
  - **The focus ring covers an overlapped block's overlap ring** while the block holds focus: both
    are box shadows, and the ring and its gap reach 4px, past the overlap ring's 3px. The block's
    name and the summary still say the overlap.
  - **The phone's bars and the day columns draw no block buttons.** Closed by stage 26
    (2026-12-25): a phone's bars are buttons and a day draws its blocks as entries (below).
  - **A short block is under the 24px target size.** A block is 32px tall, but its width is its
    length: 15 minutes is 14px at one day's 56px an hour and 10px at several days' 40px. Nothing
    enlarges its target, and a keyboard reaches it all the same.
- **Block press in the day columns and on a phone's bars (stage 26, 2026-12-25) is settled in
  jsdom only.** Not seen in a browser: the plate and its outline under a closure's hatch and the hour
  lines, a day's entries and "+n" in a 36px cell, the pressed ring on a real touch, and the slop
  against a real finger. What is left:
  - **A day's entry is 28 by 14px**, under the 24px target size, as a short block in the hours is;
    the slop is the phone's alone and the day columns have none. A keyboard reaches every entry.
  - **A day with no free working time is an `aria-disabled` gridcell holding pressable entries.**
    The entries are not disabled, but a screen reader may carry the cell's state onto them.
  - **A day that draws entries no longer draws its share bar.** How much of the day is taken is in
    the cell's words alone, and a day of three or more shows only its first block; the rest are in
    the "+n" panel.
  - **A closed day's entries sit on its hatch.** The entry's fill is read against the card, not the
    35% hatch under it, which no entry spells (the hatch is a gradient the gate cannot read).
  - **A phone's bar still draws no overlap ring.** The bar is no longer clipped while its blocks
    are buttons (its off hours and closures sit in a clipped layer of their own), but the ring was
    not added; the block's name and the summary carry the overlap. The range's edges, the
    suggestion and the now line are outside that layer and are not clipped at the bar's corners.
  - **The pressed ring follows the press, not the finger.** It is the block the tap would take at
    the pointer's down, and it lets go on up, cancel or leave; a finger that slides along the bar
    keeps the first block ringed until it lifts.
  - **"+n" opens in a disabled grid.** Its panel's rows are `aria-disabled` and press nothing, as
    the entries do; the list stays readable.
- **`initialScroll` is read again when other days are shown or
  when rows come back after there were none, never when it changes alone**, so a
  caller who wants to jump within the days shown has no way to (issue #344). Seen in Chromium in
  both packages, and right to left in React; the stacked phone layout was not looked at.
- **A proposed meeting still says whether a `pressable: false` row is free during it**: the words are
  the draft's, not the press's (issue #345).

## Tabs: where the active tab is placed, and where it is not

The bar scrolls its active tab into view as it mounts, as it replaces the menu button, when the
value changes and when `variant` or `overflow` changes (core's `scrollActiveTab`). The list is
observed with a `ResizeObserver` for as long as the bar is drawn as a scrolling bar, and the active
tab is placed again, with a jump, only when its width goes from nothing to something: a hidden
parent, an inactive `forceMount` panel or a shut disclosure shown, at mount or after the bar was
placed, because the engine drops a hidden box's scroll position. No other resize moves anything,
so a position a person chose stays. Without `ResizeObserver` a hidden bar waits for the next
change. Not followed: a later resize that clips the active tab, tabs added after mount, and a font
that loads after the value last changed. A CSS transform on an ancestor (a scale animation) makes
the move fall short by that scale, because the rects are in transformed pixels and `scrollLeft` is
not. Measured only in jsdom with stubbed layout, never in a browser.

## Chat: what no browser has seen

Every item here was settled in jsdom only, which lays nothing out and scrolls nothing; the suites
stub the scroller's sizes.

- **Following at the bottom, the jump pill and the place kept across a prepend** are held with
  stubbed `scrollTop`, `scrollHeight` and `clientHeight`. A 24px threshold with pictures that load
  after the message is drawn, which grow the stream under the reader, has not been seen.
- **A silent log whose articles move by roving focus** (`role="log"`, `aria-live="off"`, and one
  polite status the family writes) has not been heard in any screen reader; the page asked for two.
- **Seen** is read from the last message whose bottom is inside the scroller, at most once a
  second and only while the document is visible; with stubbed boxes only.
- **The composer's Enter during an input method's composition** is held by the rich editor's suites
  with `isComposing` and key code 229; no real input method has been used.
- **The detail pane's padding.** `FrameListDetail`'s detail body is `overflow-y-auto px-5 py-4`, so
  a stream inside it has two scrollers unless the caller's column takes `h-full` and cancels the
  padding, as the playground does. A frame option that drops the padding is for the owner.
- **Heights.** Every height the page gives (the 64px row at the touch size, the 36px chips, the
  composer's 48px controls and 18px text) is read from `control-size.css` and the class strings, not
  measured.
- **The narrow composer** is a container query under 480px of its own width; not seen in Safari.
- **A switch through an empty list** is read by the stream from `loading`: an empty list drawn
  while not loading is a conversation of its own, and its first message an arrival. A caller that
  switches by giving `[]` with `loading` false and then the new page has that page announced as
  arrivals. Both docblocks say a switch goes through `loading` or replaces the array in one step;
  no prop says it otherwise (the review's ruling).
- **The toolbar held while its panel closes** (`data-held`) is let go at the next focus anywhere,
  or after a second. In jsdom the focus comes back to More; in a browser the engine's exit
  animation decides when, and whether a second is always enough has not been seen.
- **The later slice** (decision 9): long press for a message's actions on a touch screen, the
  conversation row's menu, dropping files on the composer and upload progress are not built, so a
  touch user reaches a message's actions through its toolbar while it holds the focus only.
- **The Vue components' emits.** The stream and the message declare more emits than Vue's typed
  overloads carry, so a caller's handler for one of them is typed loosely (`any`) in a template.

## Tree navigation's loading folders: what no browser has seen, and what is left

The folders that load their children (stage 15) were built in both packages without a browser, in
jsdom, as the rest of the tree was.

- **The failed row's accessible name.** Its two lines are two elements inside one grid, so a
  browser that treats grid items as blocks puts a space between them, and the name is "Could not be
  loaded Try again". jsdom reads them as one run of text; whether every screen reader hears the
  break is unseen.
- **The spinner under reduced motion and at the touch size.** `Spinner` stands still under
  `prefers-reduced-motion` and fills the toggle's box (`size-full`), 15px, 20px at the touch size;
  neither is looked at.
- **The status region's timing.** "Loading {name}…" is said after one second and the result at
  once, in one polite region that is mounted with the tree; whether a reader hears "expanded" before
  the result, as the approved page expects, depends on the reader and is unheard.
- **A pointer carry over a failed row.** The failed row is not one of the caller's rows, so the
  pointer carry does not list its rect: a pointer over it reads as a place before the next drawn row.
  It takes no row, so the carry still lands in a place the arrows could reach.
- **A request in flight when the tree goes.** The tree asks again after a remount, and after a
  loading folder is shut and opened (once per opening), as the approved page says; the caller drops
  the second request. Nothing in the tree cancels.
- **The playground's contrast walk does not read the new surfaces.** The spinner, the failed row
  and the failed row under the pointer are on a page only after a folder is opened and the stand-in
  stock list has answered, and the spinner turns without end, which the walk skips. The page declares
  no open state for them, so the instrument has never measured them; the gate's entries are what
  measures them (CLAUDE.md, invariant 3, the loading folders' paragraph), and a silence from the
  instrument there is not a pass.
- **One lint suppression in the React `TreeNav`.** The load effect sets the status words inside its
  body (`react-hooks/set-state-in-effect`, disabled on that line with its reason), because the words
  answer a change of the rows that only an effect sees. Five other React families do the same.
- **The effects running again.** StrictMode in development, and an `<Activity>` hidden and shown in
  production, destroy and re-create the React tree's effects with its state and refs kept. The load
  effect then re-arms the clock of every folder still loading and keeps a set of the folders already
  said, so the ask is not repeated and "Loading {name}…" is said once per wait. Pinned under
  StrictMode in the React suite; `<Activity>` itself is not driven in a test.

## Save bar: the box check, what no browser has seen

- **The check is proven against stubs only.** `SaveBar` focuses its root, or Try again, only when
  the root and that element each have a client rect and a height above zero
  (`getClientRects().length > 0` and `getBoundingClientRect().height > 0`), and otherwise emits
  `focus-lost` (`onFocusLost` in React). jsdom draws no box, so both suites stub the two methods on
  `Element.prototype`; no browser, Safari and Firefox included, has run a collapsed root
  (`h-0 overflow-hidden`) through it.
- **What counts as a box is a height, not what can be seen.** A root with a height whose ancestor
  clips it, scrolls it away or hides it with `visibility: hidden` or `opacity: 0` passes the check
  and takes the focus as before.
- **The idle root keeps a box.** While the bar draws nothing (`clean`, or once Saved has left) its
  root holds only the empty `inline-flex` status line, whose line box keeps the root about one line
  high: 24px measured in headless Chromium, and in no other engine. So Discard and an expired Saved
  still focus the root as before, and only a root the consumer collapses takes the `focus-lost`
  path.
- **A focused root that loses its box keeps the focus.** The bar reports it once and leaves the
  focus where it is, on the boxless root, so a consumer that does not listen keeps the issue's
  symptom on this path. The bar looks only when it renders: a box lost with no render of the bar
  (an ancestor collapsing, a class changed outside it) is not reported.
- **jsdom reads every root as boxless.** This is an effect of the test environment, not of a
  browser: a consumer's own jsdom suite that presses Discard or drives a save into the saved state
  sees the focus left on the page and `focus-lost` emitted, where it saw the root focused before,
  unless it stubs a box as these suites do.

## Inspector frame: what is left, and what no browser has seen

`FrameInspector` was built without a browser: its suites run in jsdom with a stubbed width and a
stubbed `ResizeObserver`, so the container query, the sheet's slide and the focus moves on a
resize are pinned by the code and not by a paint.

- **The sheet is anchored to the viewport, not to the frame.** It is `DialogSurface` with
  `edge="end"`: `fixed` at the viewport's end edge, over a full-viewport scrim. On a phone that is
  the intended shape; a frame that does not reach the viewport's end edge (a raised `sheetBelow`
  beside a trailing column, the playground's 600px box on a desktop page) opens its sheet away
  from the frame. A sheet anchored to the frame would need a surface the dialog family does not
  have. The docblocks say so.
- **The title is always an `h2`.** That is right under a page's `h1`; a frame inside a section
  that already uses `h2` gets a sibling level where a child level would be correct. No prop sets
  the level, and `FrameListDetail`, which names its panes with `aria-label` and draws no heading,
  sets no precedent. Left for when a caller needs it.

## Timeline rows: what no browser has seen, and what is left

- **Nothing of the family has been seen in a browser.** The lanes, the closed time, the handles,
  the copy a drag draws and the hint bar are read from the class strings and the suites, and the
  pointer paths are driven in jsdom with a mocked layout. A touch drag's hold and a scroll that
  starts on a block are the pointer engine's and are not exercised here.
- **Closed on 2026-12-25: the focus ring on a tone's wash** read 2.81 to 2.87 in noix light. The
  calendar's entries are enforced since the owner's palette decision, 3.50 to 3.58 there.
- **A colour tone is measured by hand only.** For the playground's violet (`#7c3aed`) its ink
  reads 4.91 at worst on its 10% wash over the card (light, every theme) and the inset ring 3.52 in
  noix light (2.83 before the owner's palette decision of 2026-12-25); the lift ring reads 4.99 there. Another colour is the caller's to measure,
  as "Colour tones: what no entry can hold, and what is the owner's" says.
- **A block's 3px tone edge on its own wash has no spelling**, as the calendar's bar edge has
  none: an indicator's ground is a bare role.
- **A carried block keeps the focus, so its inset focus ring paints over the lift ring** while it
  is carried, as the calendar's block does; the lift ring shows again once the focus moves on.
- **A lift ring at the axis's ends may be clipped.** The 2px `--primary` ring is outset, and the
  box scrolls sideways (`overflow-x-auto`), which clips: a block lifted at the first or the last
  minute of the axis may lose the ring's outer pixels on that side. The window's edge sits on the
  axis there only when a window reaches the axis's end; not seen in a browser.
- **The hint bar names its keys in English glyphs** (`←`, `→`, `↑`, `↓`, `Shift`, `Esc`), as the
  sortable list's does; only the word for Space comes from the label contract.
- **Space on a block while an answer is pending does nothing and says nothing.** The block is
  `aria-busy` and no block can be lifted until the answer settles, but no sentence says why the
  key did nothing. The tree navigation behaves the same; a word for it would be a new label.
- **A locked block, and every block under `readonly`, carries no instructions.** Its
  `aria-describedby` is left off because it cannot be lifted, so "Enter opens" is never said for it
  either; Enter and a double click still open it.
- **The family's names sit close to the timeline's.** Its exported types are `TimelineRow` and
  `TimelineBlock`, beside the `Timeline` family's `TimelineEntry` and `TimelineItem`, and core's
  `timelineSpan`, `timelineClock` and `timelineStep` share the `timeline` prefix with
  `timelineDays` and `timelineDayKey`. Nothing collides today and the family's name is the owner's;
  `TimelineRowsRow` and `TimelineRowsBlock` would read apart if a collision ever arrives.
- **Over several days, the plate is what keeps the grid's lines off a block's ink, and no entry
  measures the alternative.** A block's wash is translucent, so without its opaque `--card` plate
  (`TIMELINE_ROWS_PLATE`) an hour line or the day rule would run through it: the danger ink would
  read 3.69 (kingfisher light) and the info ink 4.03 (noix light) where a line crosses, by hand on
  the approved page and by no entry. A block in the slot keeps the plate, but whatever a caller
  draws over it is the caller's.
- **The instant form has not been seen in a browser either.** The sticky name column, the head
  at 56px with a day's name over its hours, the 40px hours, the gradient hour lines, the day rule
  and the plate are read from the class strings and the suites. The pointer paths over several
  days are the same maths on the run's minutes and are not driven separately.
- **A server draws the server's zone** unless `timeZone` is given, as the grid does: the hours a
  server-rendered page shows are then the server's until it hydrates, and the zone line is drawn
  only once mounted.
- **The zone's short name follows the locale.** In `en-GB` the hour that comes twice in Berlin is
  labelled "02:00 CEST" and "02:00 CET", where the approved page, in a locale with no short name
  for the zone, reads "GMT+2" and "GMT+1"; both are `Intl`'s `timeZoneName: 'short'`.
- **A mixed form does not read.** The form is the first time given (the axis, else the first row's
  window, else the first block); a row or a block in the other form is a time that does not read,
  so such a row opens over the whole run (or the whole day) and the block is not drawn. In
  development the rows warn of it once (`console.warn`); a production build says nothing.
- **The short day name is the language's own short form** ("Sat 23 Oct"), shown below 184px of room by
  a container query, and is cut with an ellipsis where even that does not fit (issue #343).

## Timeline rows' press and hit area: what no browser has seen (issue 225)

- **The hit area has not been seen in a browser.** Its width (`max(44px, the block)`, 48px under
  the touch control size, never wider than its stretch) and its clamped start are CSS (`min()`,
  `max()`, `clamp()` over custom properties), which jsdom does not lay out: the suites hold the
  class string, the four custom properties each hit area is given and the order of the elements,
  not a box on a screen. That a press beside a 14px block lands on its hit area, and that a drawn
  neighbour still takes its own press, is read from the paint order (every hit area is drawn
  before every block of its row) and has not been pressed on a phone.
- **A hit area is only as wide as its row's window allows.** A window under 44px of the axis
  gives its block a hit area that wide and no wider, and two blocks in a lane closer than 44px
  share the gap halfway, so a narrow block between close neighbours can still take less than
  44px. The block itself is never moved for it.
- **The hit area widens a block's press only across the axis.** A lane is 40px high and a block
  36px, under the 48px a touch target asks for; the touch control size changes the width alone.
- **A hit area is not in the touch target test's targets.** `control-size-targets.test.ts` reads
  declared sizes, and the hit area's width is an inline computation, so the touch rule
  (`--brix-timeline-hit: 3rem` on the root) is classified as not a target there and held by the
  family's suites instead.
- **A slow tap under `open-on="press"` lifts rather than opens.** The pointer engine makes a touch
  press held still past its hold time a drag, so a tap held that long on a movable block picks it
  up and does not open it; a quick tap opens. Not tried on a phone.
- **An assistive technology's click is taken as a press**, with no press count (`detail` 0), as
  jsdom's `click()` is; the click a browser makes of Enter or Space is told apart by being a click
  with no count on the block whose key went down, remembered until that click, the keyup, a
  focus leaving or a pointer press. An assistive technology's click that lands on a block between
  its own Enter keydown and that click would be taken for the key's; not checked with a screen
  reader.
- **A press on an edge handle that did not drag opens the block** under `open-on="press"`,
  because the pointer engine swallows the release click of every press that did drag. A handle
  press that moved less than the engine's drag threshold therefore opens rather than resizes; not
  tried on a phone.
- **A double tap under `open-on="press"` opens once**, on its first tap: the second click
  (`detail` 2) and the `dblclick` are left out. A browser that does not count taps sends `detail`
  1 twice and opens twice; not seen.

## Select field's empty entry: what the React engine still holds

- **Inside a form, the React engine's own hidden select holds the sentinel.** With `emptyLabel`,
  the engine is handed a private item value (`__brix-select-empty-entry__`) for the empty row,
  because Radix refuses an item value of `''`. Radix draws a hidden native select of its own
  whenever the trigger sits inside a form, whether or not it is given a `name`
  (`isFormControl = !!form || !!trigger.closest('form')` in `@radix-ui/react-select` 2.4.2), and
  copies every item's value into an `<option>` of it. No prop turns that select off or changes
  what it copies, so it carries the sentinel as its value while the field is empty, and it is
  listed in `form.elements`. What is left is what a consumer can still read there: the field
  passes it no `name`, so it is never in the form data, and the `change` and `input` events it
  fires are stopped at a `display: contents` wrapper around the engine in their bubble phase, so a
  form's bubbling listener (a native one, or React's `onChange`) hears only the field's own select,
  which holds `''`. A capture-phase listener runs before the event reaches the wrapper, so a
  form's or a document's capturing listener, React's `onChangeCapture` included, still hears the
  engine's select on every choice, with no `name` and the sentinel as its value. Before the trigger mounts, Radix takes the field
  to be in a form, so the very first render draws that select outside a form too, and the next
  render removes it. The Vue engine draws its hidden select only for a `name`, which the field
  withholds, so the Vue field has no such select.
- **A form reset leaves the field's value where it was.** With `emptyLabel` and `name`, the
  field's own native select is put back on the field's value after a reset (on a timer, because a
  person's press on a reset button runs the reset event's microtasks before the browser resets the
  controls), in both packages. Neither field resets its value to the one it started on, and without
  `emptyLabel` the engines' own hidden selects follow the engines, which do not listen for a reset.

## Phone tab bar: what no browser has seen, and what is left

- **Seen in jsdom only.** The bar's height, the 3px bar's place at the cell's top edge, the count
  pill at the glyph's top end, the sheet's grab handle on `--sidebar` and the safe area under the
  cells were read from the class strings and the approved page, and the playground walk has not
  been taken over the new scenes in a browser. The touch rules' win over the utilities beside them
  is the stylesheet's promise, as for every touch rule.
- **A sheet left open while the viewport widens stays open.** The bar is hidden from `md` up by a
  class, and nothing closes its sheet when the bar is hidden: a sheet opened on a phone and kept
  open across a rotation into a wider layout stays over the page until it is dismissed.
- **Closed on 2026-12-25: the accent sets against the bar.** The theme gate walks every accent set
  since the owner's palette decision (`tests/accent-sets.test.ts`), and the bar is the column's
  `--accent-base` against `--sidebar` entry: kingfisher's amber binds `#d4621f` in light now and
  reads 3.61 there, where `#e8732a` read 2.91. The current entry's 3px bar inherits it.
- **Three to five entries is not enforced.** More entries share the width and their labels are cut
  sooner; a `section` or a group in `items` is not drawn.

## Sortable tree: what no browser has seen, and what is left

- **Nothing of the family has been seen in a browser.** The rows, the selection, the "into" mark,
  the drop line, the copy a drag draws, the busy row and the refusal line are read from the class
  strings and the suites, and the pointer paths are driven in jsdom with a mocked layout. A touch
  drag by the handle, and a finger that moves on the label to scroll the page, are the pointer
  engine's and `touch-action: manipulation`'s, and are not exercised here.
- **A screen reader on a touch screen has no way to a row's menu.** The row's buttons and the kebab
  are `aria-hidden` pointer targets with no tab stop, mirrored in the row's menu, which Shift+F10
  and the ContextMenu key open; a touch screen reader has neither key. The tree navigation has the
  same gap. A way to it would be a visible control in the row's accessible tree, which the ARIA
  tree pattern does not recommend inside a treeitem.
- **A name cut short has no tooltip.** The label is truncated (`SORTABLE_TREE_LABEL`), and its full
  text is the row's accessible name, but a sighted person sees no tooltip of it, where the tree
  navigation draws one. A long name is the caller's to keep short, or to repeat in `row-end`.
- **Closed on 2026-12-25: the focus ring on a row under the "into" mark** read 2.85 in noix light,
  the data table's drop-mark entries. Since the owner's palette decision they are enforced, at 3.55
  there. It is drawn only while a pointer drags over the row that holds the focus.
- **The hint bar names its keys in English glyphs** (`←`, `→`, `↑`, `↓`, `Esc`), as the sortable
  list's does; only the word for Space comes from the label contract.
- **Space on a row while an answer is pending does nothing and says nothing**, as on the tree
  navigation and the timeline rows; a word for it would be a new label.
- **A disabled row fades whole, its focus ring with it.** `SORTABLE_TREE_ROW_DISABLED` is
  `opacity-50` on the row, which halves the inset ring the row draws while it holds the focus, as
  the tree navigation's disabled row does. The recipe's rule for a focusable control disabled with
  a reason (fade the parts, never the ring) would need the fade put on the row's children instead.
- **The touch size keeps the row at 44px and its buttons at 36 x 36, under the 48px the other
  touch targets declare.** That is the approved page's decision S1-11, and the hit-target test lists
  the three under its exceptions with that reason; whether they should be 48 is the owner's, as for
  the dashboard grid's 44px strip.
- **A busy row's menu still offers "Move".** While a promise waits no row can be lifted, but the
  row's menu still lists "Move" first, and choosing it does nothing and says nothing.
- **A keyboard carry into a leaf opens it through the caller's `open` model**, so a caller that
  ignores the model's update draws the carried row nowhere until the drop; a cancel or a refusal
  shuts it again. Core's keys take a carried row into a leaf for the tree navigation too, which
  opens only a shut folder on the way (`step.open`); whether its carried row stays drawn under a
  leaf has not been checked here.

## The palette decisions of 2026-12-25: what closed, and what stays

The owner approved every recommendation of `docs/design/palette-decisions.html`. ADR 0006's
amendment of that date records them; this section keeps the residuals they close and the ones
they leave. Figures are the gate's own maths, in house order where six are given.

- **Closed: the ring bundle** (decision 1). Every entry above that named it is closed in place.
- **Closed: the four kingfisher pairings** (decision 2). The badge's `orange` hue reads 4.99 in
  kingfisher light (`--brand-alt-dark` is `#a84f18`, it read 3.40); the badge's `neutral` hue and
  the column menu's `off` tag 5.05 (light `--muted-foreground` is `oklch(0.52 0 0)`, it read
  4.34); the demo's table head on an accent tint 4.72 to 4.89 (it read 4.05 to 4.20); and the dark
  `--brand-ink` 9.10 on the page and 8.24 on a card (`#a3b3b3`, it read 3.54 and 3.21). The
  idle-timer chip's resting ink over a sidebar is enforced at 5.19 (it was recorded at 4.46). The
  dormant `--accent-head-ink` is retired. These move the look kingfisher carries over, which the
  owner accepted; `tests/fixtures/kingfisher-frozen.json` holds the new values.
- **Closed: the danger wash ink** (decision 4). `--destructive-on-wash` is `#c00012` in kingfisher
  light, `#f58b7f` in graphite dark and `#ad2619` in noix light; the other three pairs alias
  `--destructive` as before. A danger badge on a chosen row's `--muted` is enforced, 4.60 at worst
  (kingfisher dark); on a hovered tile and on a hovered compact row it reads 5.02 at worst by hand.
- **Recorded: the syntax inks over the selection band** (decision 5). The band is kept; the eight
  syntax inks over it read 1.67 to 5.10 and are recorded pairs, and the code ink over it is enforced
  (5.87 at worst). Selected code under the comment ink stays under 3:1 in every theme, by the owner's
  choice of a band that can be seen.
- **Accepted: the resting edges under 3:1** (decision 6, option A). `--input`, `--border`, the
  split button's divider and the panels' `ring-foreground/10` stay as they are and recorded; no new
  role. The light `border-input` edges the record had no row for (the date picker's open-end label
  and toggle, the PIN field's readout) are recorded now: 1.26 1.28 1.26 against the page and a card,
  as `--border` reads, since every theme binds the two to one value in light. An optional 3:1 edge
  role is ready on the page if a family is found whose edge is the only cue.
- **Accepted: the appearance swatch's ring** (decision 7, option A). Against the fill it circles it
  reads 4.81 4.59 5.18 2.65 3.13 3.08, graphite dark under 3:1, and off the diagonal graphite's
  swatch is under 3:1 in every dark mode (2.65 to 2.76). The fill reads 5.32 or more against the
  group, and the theme's name carries the choice.

## Rule builder: what no browser has seen, and what is left

- **No browser has drawn it.** The families' suites and both playground pages' suites run in jsdom;
  the page's figures, the 520px container query that stacks a rule's parts, the touch size and
  the right-to-left scene have not been looked at, and the playground's contrast walk has not been
  run over the page.
- **A value the builder cannot draw for its field is shown, not edited.** A `{ "$data": … }`
  reference on a text field (W-18 A), or any value its field's type cannot draw (core's
  `ruleValueFits`), is drawn in a read-only input as it is, JSON for an object, as a field the
  builder does not know draws its value, until the caller draws it through the `value` slot
  (`renderValue`); the rule keeps it.
- **Two rules that share a key are edited and removed together.** The builder never makes one
  (`ruleKey` takes a free key), so they come only from loaded data. Both are drawn, keyed by their
  place, and under `invalid` both mark their field with "This rule is listed twice"; but every
  write finds a rule by its key, so an edit or a remove reaches both, and their message ids are
  one id. Telling them apart needs a key of their own, which is the caller's data to fix.
- **A rule's name reads a date as written** (`2027-01-18`) and a caller's reference as JSON unless
  the caller gives `formatValue`.
- **The money amount is read as "EUR 120.00" in every language** unless the caller gives
  `formatValue`, so the rule's name does not follow the reader's number format by itself.
- **A React consumer installs the date libraries even with no date field**, the cost R-4 A names.
- **The proof was not run** for the door; its lists name it.
- **The touch size grows the fields but not the builder's own buttons.** Under
  `data-brix-control-size='touch'` the search select, the selects and the inputs take the touch
  height from `control-size.css`, while the remove button (32px high) and "Add a rule" and "Add a
  group" (32px at least) keep their size: no rule there names them. Whether they join the touch
  rules is the owner's.

## Tree diagram: what no browser has seen, and what is left

- **No browser has rendered the family.** What keeps the rings at 2px is read from inline styles in
  jsdom only: a node's content scaled from its padding edge, the connectors' SVG at the zoom's size
  with a `viewBox` at zoom 1 and `non-scaling-stroke`, the "+n" count, the spinner and the drop
  line placed at the zoom, and the box written `dir="ltr"` round a mirrored canvas. None of it has
  been looked at, in any engine.
- **Most of the pointer drag is not driven by a suite.** The suites drive the pan (off the
  scrollbars, held only past 3px, never from a node or the "+n" count) and a pointer lift under a
  filter; the drag past the lift, with its "into" mark, the drop line, the copy and the refusal
  under the pointer, is read from core's figures, the class strings and the code; jsdom lays
  nothing out, so `virtual` draws against a 1200×800 view there and on a server.
- **A pinch and Safari's `gesturechange` are unverified on a device.** Two touch pointers are
  driven in the suites, with synthetic coordinates, and a `touchmove` with two touches is held
  from the browser (`preventDefault()`, a listener that is not passive) so its own two-finger pan
  does not cancel the pointers; no phone, tablet or trackpad has pinched it.
- **The focus ring on a node under the "into" mark** is drawn on the drop wash, the data table's
  entry over a card, enforced since the palette decisions of 2026-12-25 (3.55 at worst, noix
  light).
- **The hint bar names its keys in glyphs** (`←`, `→`, `↑`, `↓`, `Esc`), as the sortable tree's
  does.
- **A node's corner radius and its 4px start edge do not follow the zoom**, so at 25% a card is a
  50×16 box with 12px corners: what keeps the rings at 2px keeps these at their size too.

## Network graph: what no browser has seen, and what is left

- **No browser has rendered the family.** The pills, the links' layer at the zoom with a `viewBox`
  at zoom 1 and `non-scaling-stroke`, the arrowheads drawn at 1/zoom, the badges, the plates, the
  submenu and the box written `dir="ltr"` round a mirrored canvas are read from inline styles in
  jsdom only.
- **The arrows walk the drawn centres**, which jsdom does not lay out: the suites pin the walk on
  stored positions, and a force layout's walk is core's figures only. The force layout's spread is
  pinned in core (the thirteen-node parts map fits a 1200 by 800 box at 76%, a 500-node tree at 26%,
  over the 25% floor, with no two pills touching, and a new node beside the far stored node it
  hangs off, within one and a half links), not seen.
- **A link's label plate is sized from its character count** (6.2px a character), not measured, so
  a server draws it the same; a wide or a narrow font overflows it or leaves room.
- **The pan, the wheel and the minimap** are driven in no suite; a pinch is not handled at all, by
  the owner's acceptance.
- **Editing is built and seen in jsdom only** (stage 25h, `editable`, both packages): the move,
  the link, the rename, the add, the remove, the pin and the history each write a `GraphChange`,
  and the drags of a node and of a link from its end dot, the double press that adds and the name
  dialog are driven in the suites, never in a browser. What it leaves, as built
  (`docs/design/README.md`, "Stage 25, N: the network graph, editing (25h), as built"): no "Lay
  out again", because the head's layout choice never writes the document; a touch does not drag a
  node, so a phone moves one with Move in its menu; and a keyboard carry keeps no node where it is
  drawn, so a node carried past the top or the inline start draws the rest further in.
- **The focus ring keeps the recipe's 2px gap**, not X-8's 1px, by the owner's acceptance.
- **Escape does not clear a drawn path**, by the owner's acceptance: it cancels a pick, and the
  menu's Clear the path clears a path.
- **The legend's dots sit on the page**, and no entry reads them there: the `series` entry
  measures the five roles against `--card` only, which is the pill's ground for a node's dot.
- **A hidden group's legend toggle under the pointer** draws `--muted-foreground` on `--muted`,
  the badge hue `neutral`'s pairing, which no entry measures (5.05 at worst, kingfisher light),
  as the line chart's legend does.
- **The phone layout** follows `useBreakpoint('md')`, which a server and jsdom answer as wide, so a
  phone's first paint after hydration draws the canvas until the breakpoint is read.
- **`Dropdown`'s submenus follow the menu engine's left to right.** `RowActionsMenu` reads the
  page's direction as it opens (or takes `dir`), so a row menu's submenu opens with ArrowLeft on a
  right-to-left page; `Dropdown` passes no direction to its `MenuRoot`, so its submenu still opens
  with ArrowRight there unless the application provides one to the engine. Left as it is.
- **A submenu draws command rows only.** A `RowLinkAction` given among a `RowSubmenuAction`'s
  `children`, which the type does not allow, is left out rather than drawn.

## Gantt chart: what no browser has seen, and what is left

- **Nothing of the family has been seen in a browser.** The rows, the bars, the connectors, the
  carries and the pointer drags are read from the class strings and the suites, and the pointer
  paths are driven in jsdom with a mocked layout. A touch drag after a held press, and the pinch,
  are the pointer engine's and the chart's own two-pointer arithmetic, and neither is exercised on
  a touch screen.
- **What the approved page draws and the family does not** is in `docs/design/README.md`
  ("Stage 23, G: the Gantt chart, as built"): a drag across an unplanned row that plans it. An
  unplanned task is planned from its row's menu.
- **Print is cut at the page's edge.** The print rules hide the controls, repeat the head, keep
  rows whole, keep the colours and open every phase; a plan wider than the page is not scaled to
  it, and no page break is chosen by phase. Nothing of it has been printed.
- **What the contract cannot spell.** A bar's 3px tone edge against its own wash, and a connector,
  the dates preview or the baseline across the closed days' hatch, a gradient the gate cannot read,
  as the page says.
- **The focus ring on a row under the "into" mark** reads 3.55 at worst (noix light), the data
  table's drop-mark entries, enforced since the palette decisions of 2026-12-25; it read 2.85 before.
- **The hint bar names its keys in English glyphs**, as the sortable tree's does.
- **The proof has not been run for the door**, and no run exported `GanttChart` from the barrel on
  purpose (ADR 0014's amendment of 2026-12-25).
- **The React twin's two engine differences are seen in jsdom only.** A consumer's `onWheel` runs
  after the chart's own Ctrl and wheel step, because the step is a native listener (React's wheel
  listener is passive); and a carry that loses the focus to the page's body looks a second time a
  task later before it puts the task back, because the menu library returns the focus to the row
  only after its menu closes. Neither the order nor the second look is measured in a browser.

## Workflow builder: what no browser has seen, and what is left

- **No browser has drawn it.** The families' suites and both playground pages' suites run in jsdom;
  the canvas's layout at a zoom, the connectors, the wheel, the pointer drag in the outline, the
  canvas's keyboard carry, its slot and the carried block's lift, the "+"'s 24px hit area, the add menu's search, the template field's chips and its
  caret, the phone's sheet, the right-to-left scene and the touch size have not been looked at, and
  the playground's contrast walk has not been run over the page.
- **The canvas's carry has no pointer drag into the structure**: a pointer drag only places a
  block. The keyboard carry, and the outline's pointer drag, move it in the structure.
- **The canvas's hint bar and refusal line sit in a foot the page does not draw**, held at the
  canvas's start and bottom edge as it scrolls (`WORKFLOW_CANVAS_FOOT`), with the outline's
  strings; no one has seen it over a scrolled canvas.
- **No hand bend can be made.** Stored bends are drawn and kept, and stray ones reported; the page's
  bend handles were not built.
- **The add menu claims no "one menu at a time"**, as the row menu does (`claimRowMenu`), and is
  not closed by a scroll that moves its opener; it opens from a row menu that has already closed,
  so it has no trigger of its own. That is accepted: `MenuRoot` is modal, so while it is open
  nothing behind it scrolls and no second menu opens.
- **The add menu's search field and its "no match" line are inside `role="menu"`.** The engine
  writes the role on the panel itself, in both packages (the React menu parts take a consumer's
  `role` off before the library sees it), so the two cannot be put outside it without a panel of
  the family's own. A screen reader meets a search box and a status line among menu items, which
  the menu pattern does not list. ArrowUp on the first row goes back to the field.
- **A data field's chosen option is relabelled "Step: Field" in the list too**, not only in the
  trigger: `SearchSelect` draws `selectedLabel` only for a value no option holds, so passing it for
  a held value changes nothing. The list's row reads the step's name beside its own heading.
  Changing which wins is a change to the search select, and is left to the owner.
- **A template field's chips are a list under the text box, not chips inside it**: the box stays a
  plain `Textarea` (the owner's option A), so the text shows the raw `{{path}}`. A token naming a
  field its step does not give is `notOutput`, not `outOfScope`, as a data field's reference is.
- **A move makes no room on the canvas**, so a moved branch can land over another block until
  "Tidy up" is pressed.
- **The React builder, outline and canvas build handlers while rendering that read refs**, which
  React's lint rules name: one `react-hooks/refs` disable in `WorkflowBuilder.tsx` (the add menu's
  built-in kinds), two in `WorkflowOutline.tsx` (the rows and the row menu), three in
  `WorkflowCanvas.tsx` (the block menu's "Add a step after" and Move, and a branch label's "Add a
  step"), and one `exhaustive-deps` each in `WorkflowOutline.tsx` and `WorkflowCanvas.tsx` (a
  carried step that leaves), each with its reason, as the tree diagram does.
- **An edit session ends on blur or after a second**: typing that pauses longer is two undo steps.
- **The proof was not run** for the door; its lists name it.

## Pie chart: what no browser has seen, and what is left

- **No browser has drawn it.** The families' suites and both playground pages' suites run in jsdom;
  the right-to-left mirror (`rtl:-scale-x-100` round the view box), the print rules, the lift and
  the ring's paint, and the readout's place beside a slice have not been looked at, and the
  playground's contrast walk has not been run over the page.
- **The hatch is measured by nothing.** "Other" is a pattern the gate cannot read, as the segmented
  bar's neutral part is a gradient; the 1.5px `--muted-foreground` ring inside it is the cue, read
  against the hatch by no entry.
- **The focus ring is drawn across a 1px gap of the card's own stroke, not the recipe's 2px
  `--background` gap,** as the page decided (X-8 A): `--ring` against `--card`, 4.09 at worst in noix
  light. A slice on another ground is the caller's to measure.
- **A caller's `role` is theirs to measure,** against the card and against its neighbours, as the
  sparkline's is.
- **The status line and a slice's name join the slice and its place with a comma** written by the
  family, not a label; a language that wants another join cannot change it.
- **The server and hydrate suites cover the usage example only**, a donut at rest; a held slice is
  client state.
- **A slice under about 1 % can vanish under its own stroke.** Every slice draws a 2px stroke of the
  card's colour for the gap between neighbours, and at the pie's 92px radius a slice of 0.35 % is
  2px wide at the rim, so the stroke covers it and nothing of its colour shows; a donut's narrower
  slices lose more of it. The slice keeps its name, its tab stop, its ring and its table row, so it
  is still read; it is not given a minimum drawn span, because that would draw a share the data
  does not have.
- **The runtime accent does not see `ramps`.** `pnpm accent:entries` writes the accent's slice of
  the contract from `pairs` and `indicators` only, so an accent set that rebinds `--primary` is not
  measured on the sequential scale's step distances at run time (an unbound `--sequential` follows
  the set's `--primary`); the repository's `theme:check` walks the shipped sets over the ramp, and
  a consumer's own accent is theirs to measure.
- **The ring's bevel and a near-whole slice's closed ring are measured in core only.** The suite
  holds every point and every arc's centre within the radius plus the offset at 0.1 %, 1 %, 50 %,
  99 % and 99.9 %, and, sampling each arc, holds that no ring point lies inside its slice, that
  the ring crosses itself nowhere and that no arc swells past the ring's radius at 85 %, 90 %, 95 %,
  99 %, 99.27 %, 99.3 % and 99.32 %, for a pie and a donut; a gap whose chord is under half a pixel
  is drawn closed, because the path's two decimals would move the large arc's centre. It does not
  hold the ring's distance from the slice: near the whole circle that gap thins (1.6px at 98.5 % in
  a donut, by the review's probe), and the closed ring at 99.9 % comes within 0.7px. Their paint has
  not been looked at.

## Heatmaps: what no browser has seen, and what is left

- **No browser has drawn them.** The families' suites and both playground pages' suites run in
  jsdom; the right-to-left mirror of the cells, the HTML plates and names over the drawing, the
  print rules, the ring's paint, the readout's place beside a cell, the scroll to the newest week
  and the touch size have not been looked at, and the playground's contrast walk has not been run
  over the page.
- **The hatch is measured as a stripe, not as a pattern.** The hundred-and-thirtieth of
  `indicators`, `--muted-foreground` at 35% over the card against the card, recorded at 1.57-2.06,
  names the heatmap's no-data cells as a site; the stripes' 45° pattern and their spacing are not
  read. No-data cells carry no ring of their own; their name and their table row say it.
- **The ramp is held in the gate, not in the browser.** `ramps` measures the five steps' distances
  over `--card`; the family draws them only on its own card box, and a caller who puts the chart's
  box on another ground is not measured.
- **The scale is `--sequential`, which the approved page names `--primary`.** The steps moved onto
  the optional role (#255, ADR 0031's amendment of 2026-12-27), which reads as `--primary` in every
  shipped theme, so nothing drawn moved; `docs/design/stage-25-charts-and-graphs.html` keeps the
  page's own spelling. For a theme that leaves the role unbound the ramp's distances are recorded,
  not enforced, so a consumer's primary that brings two steps within 0.09 is reported and drawn.
- **The status line and a cell's name join with a colon and a comma written by the labels**
  (`heatmapDay`, `heatmapCell`); the date and the number are the locale's, through
  `Intl.DateTimeFormat` and the number format, in UTC.
- **The server and hydrate suites cover the usage example only**, the two charts at rest; a held
  cell is client state, and the readout's place is measured in the browser only.
- **A matrix's column names are thinned to every k-th** where they would collide (core's
  `matrixHeatmapLabelEvery`, from the longest name's estimated width); the estimate is not a
  measurement of the font.
- **The focus ring's geometry at the touch size is CSS** (`x`, `y`, `width`, `height` and `rx` in
  the ring's `style`, over the attributes that draw it at scale 1), so its edge stays 2px past a
  1px gap on the screen at every `--brix-heatmap-scale`, and its stroke keeps 2px by
  `vector-effect: non-scaling-stroke`. jsdom keeps only the width and the height of that style, so
  the suites pin those; a browser without the SVG geometry properties draws the ring at the scale
  of the drawing, 4px past 2px at the calendar's touch size.
- **The readout follows its cell on a scroll and a resize, and hides while the cell is out of the
  scroller's view**; it is placed from the screen's rects after the focus has moved, and the suites
  read that order from rects they set by hand. No browser has scrolled a wide year under it.
- **A wide plate is cut, not grown.** With `showValues`, a value wider than its 34px cell (four
  digits and more, or a long `formatValue`) is cut with an ellipsis on its plate; the readout and
  the table carry it whole. Zero has no plate.

## Treemap and sunburst: what no browser has seen, and what is left

- **No browser has drawn them.** The families' suites and both playground pages' suites run in
  jsdom; the right-to-left mirror and the words laid out left to right inside it, the ring's
  paint, the readout's place beside a tile, the measured width and the print rules have not been
  looked at, and the playground's contrast walk has not been run over the page. Neither playground
  draws a right-to-left pane for them.
- **`depth` is not a prop.** The page names it ("`depth` 1; 2 draws ..."), but draws no picture of
  depth 2, children inside a 20px head, so the treemap draws one level at a time and has no
  `depth`. A reader of the page who looks for the prop finds it here.
- **A tile you can drill into is `role="img"`**, as the pie's slices are (X-7 A), although going in
  is its main action: "Inside: n" in its name is the only word that says it acts. A button role, or
  `aria-expanded`, is the owner's call.
- **The words' fit is an estimate**, from the characters at 0.6 of the font size (core's
  `treemapTileWords` and `sunburstCentreFit`), never a measurement of the font, so a server and a
  client agree; a wide face can still run a name to the tile's edge.
- **"Other" may be drawn larger than its value** when it would be under 6px on a side (up to a
  tenth of the level); the drawing then overstates it, which its share, its value and the table
  do not.
- **A focus request waits for the caller.** Under a controlled `path` the new level's focus and its
  words arrive only when the caller writes the path back, and are dropped on the user's next key or
  press, a move of the focus out of the chart, or another path; a caller that writes later than
  that gets the level drawn and the focus left where it is.

## Box plot, histogram, funnel and waterfall: what no browser has seen, and what is left

- **No browser has drawn them.** The families' suites and both playground pages' suites run in
  jsdom. The right-to-left keys are proven there through `readsRightToLeft`'s `closest('[dir]')`
  fallback, because jsdom does not inherit `direction`; the computed path a browser takes has not
  been looked at. Nor have the funnel's container query, its subgrid rows, its band's `clip-path`
  from a custom property and its percentage starts and widths (each compiles to a rule, checked
  with the workspace's Tailwind), the rings' paint, the readouts' places, the print rules, and the
  playground's contrast walk over the three pages.
- **A phone redraws the box plot and the waterfall after hydration.** Both measure their width in
  script (`useChartFrame`), so a server and the first render lay them out at 640px: the box plot
  with no `orientation` draws columns and the waterfall its wide bars, and on a phone both redraw
  as rows once mounted. The funnel does not: its phone rows are a container query. A caller who
  knows the device can pass `orientation="horizontal"` to the box plot; the waterfall has no such
  prop.
- **A long name on a phone row is cut by an estimate, not a measurement** (the owner's decision
  of 2026-12-27): core's `fitLabel` takes a character at 0.6 of the 11px size and an East Asian
  wide glyph or an emoji at the whole size, so a Latin name of wide letters (W, M) can still reach
  past its column by a few pixels and one of narrow letters is cut a little early. It cuts between
  user-perceived characters only where `Intl.Segmenter` exists, and by code point elsewhere. A cut
  right-to-left name is isolated (U+2067 to U+2069) so its ellipsis sits at its reading end in the
  left-to-right drawing. The column itself is still sized by `labelWidth`, which takes every
  character at 0.6, so a wide-glyph name's column is narrower than it needs and its cut is earlier.
  No browser has drawn any of this.
- **The marks of the three drawn kinds stay `role="img"`** and press nothing; the funnel's rows are
  `button`s where `step-press` is listened for and `img`s otherwise, because they are HTML, as the
  network graph's nodes are.

## Scatter chart: what no browser has seen, and what is left

- **No browser has drawn it.** The component suites run in jsdom with chart.js replaced, so what
  is asserted is what the component hands chart.js and what its plugin is given to paint; the
  plugin's own suite drives its drawing against a recording context and a stubbed `Path2D` (the
  clip, the casings, the cross's two strokes, the bubbles' order, tint and edge, the ring's radius
  and place), which proves the calls and not the pixels. The paint itself, the readout's place
  beside a real point and the print rules have not been looked at, and the playground's contrast
  walk cannot read a canvas.
- **A bubble's edge over another bubble's tint is not measured.** Bubbles overlap by design and the
  largest is drawn first, so a smaller bubble's edge sits on a larger one's opaque tint, a ground
  no entry names: the bubble edge entries read an edge only against its own tint over a card.
- **`--series-5`'s edge against its own tint is recorded, not enforced** (2.74 in every light
  mode), as the page records it; the tint is not what carries a bubble.
- **The pointer reaches the nearest point however far it is**: the plot has no hit radius, so a
  pointer anywhere over the plot holds a point, as the line chart's crosshair holds a time.
- **The filled table view has no tab stop of its own** (`fill` with `table="toggle"`, #271): its box
  scrolls down inside the chart, and a browser that does not make a scroller focusable leaves the
  lower rows to the pointer and to a screen reader's cursor. Not tried in Safari.
- **A low `minHeight` has not been looked at in a browser** (`fill`, #321). The suites pin the inline
  floors; that a legend row and a plot of 28px stand inside a 100px box is worked out from the class
  strings. What does not fit such a box: the default empty state (about 170px tall), the scatter's
  head with `table="toggle"` beside a legend, and a legend at the touch size once it wraps.
- **Decimation costs nothing here**: chart.js's `scatter` type never supports it
  (`supportsDecimation` is `false` on every controller but the line's), so drawing the points in the
  plugin gave nothing up.
- **A held point that moves costs one redraw, measured in Node only.** With 5,001 points in three
  series, on chart.js 4.6 with a context that does nothing and a stubbed `Path2D`, a change of the
  held point cost 18.4 to 22.1 ms when it rebuilt the options and called `chart.update()` (the
  first build, the marks inside the plugin's options and so inside chart.js's option resolver), and
  1.3 to 1.5 ms since it repaints with `chart.draw()` from state kept outside the options. The
  figures leave out a browser's path parsing and painting, vue-chartjs's deep watch of the options
  the first build also paid, and React's and Vue's own render; no browser has timed either way.
- **The pointer still walks every mark** for the nearest one, on each `pointermove` that reaches the
  plot, with no index; at thousands of points that is the remaining cost of a move.
- **The readout's place is not recomputed when the box is resized**: it follows the held point, the
  marks and the appearance, so after a resize a held point's readout keeps its old pixels until the
  hold moves.
- **A held point prints its ring**: the canvas is not told about paper, so a point held while the
  page is printed keeps its ring there, where X-11 A hides focus cues.
- **`nearestMark`, `markPixel`, `paintOrder` and `mixOver` are restated in both packages** in the
  plugin file, which is byte for byte the same in each, rather than kept in core beside the walk.

## Radar chart: the focus cue and the pointer

- **The pointer is ignored while an axis holds the focus**, because a second lit spoke would leave
  the keyboard user two lit spokes and a readout that disagrees with the status line. Since
  2026-12-27 the focused axis's name also takes a focus ring (`RADAR_CHART_LABEL_FOCUS`), so the
  spoke is no longer the only cue; a weaker hover spoke, or the pointer moving the roving focus,
  would let the pointer read while the focus is inside, and both are still the owner's.
- **No browser has drawn the name's ring.** Its outline, its 2px offset round an 11px name at the
  drawing's edge and its `print:outline-none` are checked as classes in jsdom only.

## Stage 25 chart kinds: no `empty` slot (resolved 2026-12-27)

- **Resolved by the owner's decision of 2026-12-27.** Every stage-25 kind takes the line chart's
  `empty` slot (a Vue `empty` slot, a React `empty` node prop); `docs/design/README.md`, "Stage 25:
  the owner's decisions of 2026-12-27", records it. Nothing is left open here.

## Selection bar: what no browser has seen, and what is left

- **No browser has drawn it.** The fold is measured from element widths that a suite stands in for,
  and the docked bar over a `NavTabBar` and a phone's home bar is checked as styles only.
- **A docked bar covers the page's last lines** unless the page leaves room at its foot, about 4.5rem.
  The bar cannot know which element scrolls, so the room is the caller's, as with `SaveBar`.
- **An action that leaves `actions` while it holds the focus** drops the focus to the body. One that
  only folds hands it to "More actions".

## Tile grid: what no browser has seen, and what is left

- **No browser has drawn it**: the dragged picture, the window while scrolling fast, the 48px plate
  over a real photo at the touch size, and the order in which three screen readers say a tile.
- **A windowed grid that changes its number of columns keeps its scroll offset**, so a wider or a
  narrower window shows other tiles at the same offset. The table has one tile's width and does not
  meet the question.
- **The hover ground is an oklab mix the gate cannot read**; the 50% `--muted` wash stands in for it,
  as for the data table's cards.
- **A tile's edge against a photo is measured by nothing**, and none is drawn there: the picture is
  set in by 8px and the box stands on an opaque plate.
- **Choosing by drawing a box with the pointer is not built**, and a finger drags nothing.
- **Ctrl or Cmd with a press, and Space, choose a tile and not a table row.** The issue asks for them
  here; giving the table the same is its own decision.

## Panel stack: what no browser has seen, and what is left

- **Seen in Chromium on 2026-12-31, in both packages:** folding, the "+N" menu, enlarging and
  shrinking by pointer and by key with the text and the scroll kept, F6 both ways, and a page
  scrolled clear by `--brix-panel-stack-height`; closing an enlarged panel through a question and the
  phone form in Vue only; dark, right to left and the touch size in React only. Not seen by anyone:
  a screen keyboard up, the stack drawn in place, an input method composing while a panel is folded,
  print, and Safari and Firefox at all.
- **Without `Element.moveBefore` a tooltip opens on the button that enlarged a panel**, because the
  focus is given back by script there and both tooltips take that for the keyboard's. The first Escape
  then closes the tooltip and the second one shrinks the panel. Measured with the method taken away.
  Under React's StrictMode, in development, the focus also went to the first field there.
- **A control size changed on a running page is read at the stack's next change**, since nothing
  resizes: until then the touch size can push the oldest bar past the page's edge.
- **Undo in plain text fields ends with a move**, by the owner's decision (ADR 0046).
- **An embedded page in a panel loads again** on a move in a browser without `Element.moveBefore`.
- **A rich editor's drawn selection in React** after a scripted focus failed one check of the trial,
  with the move and without it. Whether that is the editor or the check is not known.
- **One stack to a page.** Two write one `--brix-panel-stack-height`, and F6 goes to the first that
  holds something.
- **A field's edge against its own dark fill in a popover or a dialog has no entry**, as before this
  part. By hand it reads 5.51 6.14 5.60 6.46 5.54 6.65 in house order (the approved page).
- **A dialog of the caller's shares layer 50 with an enlarged panel**, so of the two the later in the
  document lies on top. In Vue it is declared after the stack.
- **A panel width changed on a running page is read at the stack's next change** or the window's next
  size, as the control size is. `--brix-panel-stack-panel-width` takes any length but a percentage;
  `--brix-panel-stack-bar-min` and `-more` are still read as pixels.
- **`--brix-panel-stack-enlarged-height` set on the stack itself does nothing**, because the dialog is
  drawn beside it. It is set on the page or on the portal target.
- **What a caller draws on a bar is not measured for contrast**, and its secondary ink does not
  switch on a highlighted "+N" row by itself.

## Elements in a question, and a file field's refusals

- **An element `warning` of `ConfirmDialog` is drawn up to three times** (the band, the hidden
  description, the live region), so an id, a ref or a control in it exists more than once.
- **`FileUpload` clears its number and total refusals whenever it holds fewer stored files**, without
  judging the refused file again: one that still would not fit is refused again at the next pick. A
  removal and an arrival in one update clear nothing.

## IP field and web address field

- **A refused text empties the value**, by the approved pages, where `MoneyField` and
  `DurationField` keep the last one. A caller who wants the last good value keeps it on its own.
- **Both fields draw their refusal themselves**, as the cron field does. A `FormField` handed the
  same sentence as its `error` shows it twice.
- **The web address field counts subdomains only under `within` or `registrable`.** Without either,
  `shop.co.uk` cannot be told from a subdomain: that takes the public list of endings, which brix does
  not ship.
- **A subdomain with letters beyond ASCII is named in its technical form** in the line under the
  field, as the stored value is; the text above it keeps the letters as typed until another value
  arrives, and a value that arrives as `xn--…` is shown so, because a browser has no way back.
- **A web address written as a literal in a Vue template can fail a consumer's type check**
  (`model-value="https://example.com"` beside `v-bind`, with "Cannot find name"): `vue-tsc` takes the
  `//` for a comment in the code it generates. A constant or a `v-model` is not touched by it.
- **A pasted text is not cleaned while it is pasted.** It is read whole on leaving, so that a letter
  dropped from its middle never joins two numbers.
- **`ipScope` knows the blocks a person meets** (private, this device, link-local, multicast,
  documentation and the reserved ones), not the whole registry of special addresses.
- **The size and the scheme button are as high as the box at the touch size and keep their own
  width**, which for a size of one digit is under 48px.
- **The French, Dutch, Polish and Romanian wording** was not read by a native speaker.
