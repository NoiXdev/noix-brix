# 0023 — The React package's headless primitives are `radix-ui`

## Context

Seven Vue families draw on `reka-ui` for behaviour nobody should write twice: `Checkbox`,
`Switch`, `Tabs`, `PopoverPanel`, `Dialog`, `Select` and the `Menu` parts (focus trapping,
dismissal layers, typeahead, roving focus, collision-aware positioning). The React package has
to match those families class for class (`pnpm parity:check`), so its primitives have to write
the state attributes the Vue class strings read, on the same parts, with the same values. The
implementation spec chose Radix UI for everything but the calendar, because `reka-ui` is
modelled on it and the behaviour contracts match; this records the choice as made, after
checking it against the library as installed.

## Decision

- **`radix-ui` for every primitive the seven families need.** The calendar is not among them
  and is not decided here; it goes to a library built on `@internationalized/date`, which the
  date doors already carry.
- **A dependency, not a peer**, in `dependencies` of `packages/react`, as the Vue package holds
  `reka-ui`. A consumer installs nothing for it, and the proof's React application asserts it
  arrives through the tarball's own manifest (`scripts/tarball-proof.sh`, section 8), and that
  a `Checkbox`, a `Dialog` holding a `Select` and a menu bring it into the bundle. The
  framework-free core application asserts it is absent there (section 9).
- **The unified package, not the per-primitive ones.** `radix-ui` is one version line over
  `@radix-ui/react-checkbox`, `-switch`, `-tabs`, `-popover`, `-dialog`, `-select`,
  `-dropdown-menu` and their shared internals, and its documented import is by namespace
  (`import { Dialog as DialogPrimitive } from 'radix-ui'`). Seven separate packages would be
  seven ranges to keep in step, over internals (`react-primitive`, `react-popper`,
  `react-dismissable-layer`) that have to agree with one another; one range cannot drift.
  Pinned at `^1.8.2`, MIT, peers `react` and `react-dom` including `^19`.
- **Only the seven families import it**, and since the amendment at the end of this record an
  eighth, `nav`, in its flyout panel only. A family that composes one of them imports the brix
  family (`../dialog`), never the library, so a behaviour difference is handled in one place.
  No source imports an `@radix-ui/*` package directly, and `lib/Slot.tsx` stays the package's
  own. `src/primitives.test.ts` holds all three.
- **The DOM jsdom lacks is shimmed in one place**, `src/test/dom.ts` (`installDomShims()`), left
  out of the tarball and the barrel. Rendering all seven primitives under jsdom and opening each
  found exactly three gaps: `ResizeObserver` (a `Checkbox` or `Switch` inside a `<form>`
  measures itself for the hidden native input it renders beside it), `scrollIntoView` (`Select`
  scrolls the chosen or first option into view on opening) and `hasPointerCapture` (`Select`'s
  trigger, on pointerdown). Nothing else the seven touch is missing.

### The state attributes, side by side

Every selector in the seven Vue families' class strings that reads an attribute the library
writes, checked against the Radix part as rendered under jsdom (the DOM printed, not the
documentation). Tailwind's `data-open:`, `data-closed:`, `data-disabled:` and `data-checked:`
are this repository's own variants (`packages/tokens/src/variants.css`): `data-open` matches
`data-state="open"`, and `data-disabled` matches the attribute present with any value but
`false`.

| family         | part                                                              | selector in the Vue class                                                                 | Radix writes on that part                                                                                                                                                           | match |
| -------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `Checkbox`     | root                                                              | `data-[state=checked]:`, `data-[state=indeterminate]:`                                    | `data-state` `checked`, `unchecked`, `indeterminate`; `aria-checked` `mixed`                                                                                                        | yes   |
| `Switch`       | root                                                              | `data-[state=checked]:`; the docblock names `aria-checked`, `data-state`, `data-disabled` | `aria-checked` `true` / `false`, `data-state` `checked` / `unchecked`, `data-disabled=""` when disabled                                                                             | yes   |
| `Switch`       | thumb                                                             | `data-[state=checked]:`                                                                   | `data-state` `checked` / `unchecked`                                                                                                                                                | yes   |
| `Tabs`         | trigger                                                           | `data-[state=active]:`                                                                    | `data-state` `active` / `inactive`                                                                                                                                                  | yes   |
| `PopoverPanel` | trigger                                                           | (none in a class; the docblock names `aria-expanded`, `aria-controls`, `data-state`)      | `aria-expanded`, `data-state` `open` / `closed`, `aria-controls` only while open                                                                                                    | yes   |
| `Dialog`       | overlay, content                                                  | (none)                                                                                    | `data-state` `open` / `closed`                                                                                                                                                      | —     |
| `Select`       | trigger                                                           | `data-placeholder:`                                                                       | `data-placeholder=""` while the value is `''` or unset                                                                                                                              | yes   |
| `Select`       | content                                                           | `data-open:`, `data-closed:`                                                              | `data-state` `open` (probed); on close, `data-state` `closed` while `Presence` keeps the content mounted for an exit animation, then unmounted (read in Radix's source, not probed) | yes   |
| `Select`       | content (popper)                                                  | `data-[side=top/right/bottom/left]:`                                                      | `data-side`, `data-align`                                                                                                                                                           | yes   |
| `Select`       | content                                                           | `data-[side=inline-start/inline-end]:`                                                    | never written: Radix's sides are `top`, `right`, `bottom`, `left`                                                                                                                   | yes   |
| `Select`       | item                                                              | `focus:`, `data-[disabled]:`                                                              | real focus on pointermove and arrow keys; `data-disabled=""`                                                                                                                        | yes   |
| `Menu`         | `MenuItem`, `MenuSubTrigger`, `MenuRadioItem`, `MenuCheckboxItem` | `data-highlighted:`, `group-data-highlighted/item:`, `data-disabled:`                     | `data-highlighted=""` on the focused row, `data-disabled=""`                                                                                                                        | yes   |

The brix-written attributes in those strings (`data-size` on the select trigger,
`data-[slot=select-value]` read by the trigger's `*:` utilities on its value,
`data-align-trigger` on its content, `data-position` on its viewport, `data-variant` on the tab
list) are not the library's and move with the class strings. `aria-invalid:` on the select
trigger is the consumer's attribute, which Radix passes through.

**The one mismatch is the custom properties.** Both libraries publish the floating panel's
available size and the trigger's size as CSS variables on the content element, under their own
prefix, and seven utilities in four Vue class strings read the `reka` names (the popover panel's,
the menu panel's, and the select content's and viewport's):

| family         | utility in the Vue class                                     | Radix's name for it                              |
| -------------- | ------------------------------------------------------------ | ------------------------------------------------ |
| `PopoverPanel` | `max-h-(--reka-popover-content-available-height)`            | `--radix-popover-content-available-height`       |
| `PopoverPanel` | `max-w-(--reka-popover-content-available-width)`             | `--radix-popover-content-available-width`        |
| `Menu` panels  | `max-h-(--reka-dropdown-menu-content-available-height)`      | `--radix-dropdown-menu-content-available-height` |
| `Select`       | `max-h-(--reka-select-content-available-height)`             | `--radix-select-content-available-height`        |
| `Select`       | `origin-(--reka-select-content-transform-origin)`            | `--radix-select-content-transform-origin`        |
| `Select`       | `data-[position=popper]:h-(--reka-select-trigger-height)`    | `--radix-select-trigger-height`                  |
| `Select`       | `data-[position=popper]:min-w-(--reka-select-trigger-width)` | `--radix-select-trigger-width`                   |

Left alone this fails quietly in the way the repository most fears: the utility compiles, names
a variable nothing declares, and the height cap on a long menu disappears. Rewriting the
utility to the `radix` name fails `pnpm parity:check`, whose `EXCEPTIONS` stay empty.

**Decided for Tasks 5, 7 and 8:** the class string is copied unchanged, and the React part sets
each `--reka-…` name it reads on the content element itself, through that element's `style`,
to `var()` of the Radix name — `'--reka-select-content-available-height':
'var(--radix-select-content-available-height)'`. Radix declares its own variables on that same
element (verified for all three panels; a `Select` publishes them in `popper` position only, and
in its default `item-aligned` one declares none), so the alias is substituted where both are declared
and inherits to the select's viewport like the original. A consumer's `style` is merged in, and
a suite pins the alias on the rendered element. `menuClasses.ts`'s note that names
`--reka-popper-available-height` is copied with the string and gains one line saying which
variable the React panel aliases.

### Two deliberate differences from the Vue families

1. **An empty-string select option.** `reka-ui` 2.12 throws when a `SelectItem`'s value is
   `''` (read in reka's source, not probed). `radix-ui` 1.8.2 (`@radix-ui/react-select` 2.4.2) does not: it renders the option, and
   choosing it reports `''` to `onValueChange` and puts the trigger back on its placeholder,
   with `data-placeholder` set — `''` is the cleared value, as it is in reka (read in reka's source). And a value that
   matches no option differs too: reka's value shows the placeholder text while the trigger is
   not marked as a placeholder (read in reka's source, not probed), Radix's value is empty
   (probed). The React `Select` keeps Radix's acceptance of an empty-string item value; Task 7
   pins it with a test.
2. **The custom-property aliases above**, which are the mismatch rather than a behaviour, but
   the React panels carry a `style` the Vue ones do not.

### Smaller things the owning tasks should know

- `Checkbox` pressed while indeterminate goes to `true` (read in Radix's source: `isIndeterminate(prev) ? true : !prev`), which is what the Vue family emits. Task 2 pins it on the rendered component.
- A `Checkbox` or `Switch` inside a `<form>` renders a hidden `<input type="checkbox">` as the
  button's next sibling.
- Radix's `Dialog` writes `aria-describedby` only when a `Description` is rendered and logs no
  warning when there is none, where reka generates an id and warns (as the Vue `DialogSurface` docblock records; not probed here). The Vue surface's clearing
  of reka's id has nothing to clear in React. Task 6.
- An item-aligned `Select` opened by pointer highlights its first option at once; a popper one
  waits for the pointer to move. A menu opened by `Enter` highlights its first row.

### Found while porting the seven families

Two rules hold for every one of the seven, and `CLAUDE.md` ("For React contributors") states
them for contributors:

- **The library's state attributes are the part's.** Radix spreads a consumer's props over its
  own `role`, `type`, `aria-*` state and `data-state`, and with `asChild` the child's win. So
  every part removes those names (and `data-disabled`, `data-highlighted`, `dir` and the dialog
  panel's `tabIndex` where Radix writes them) from the consumer's props and from an `asChild` child before the Radix part sees them,
  and each suite pins a hostile value that changes nothing. A consumer's `role="alertdialog"` on
  `Dialog` and `DialogSurface` is the named exception, as in the Vue family.
- **A consumer's `preventDefault()` vetoes the part's own handler, in six of the seven; `Tabs`
  is the exception.** Radix composes a consumer's handler before its own and skips its own when
  the default was prevented. That is kept, and each of the six suites pins both the order and
  the veto. The dialog's focus loop is outside it: the focus scope's key handler is merged onto
  the panel without that check, so a `preventDefault()` in an `onKeyDown` given to
  `DialogSurface` leaves Tab cycling (probed; `docs/residuals.md`). `Tabs` takes a consumer's
  handlers on its root only, where they run after a tab's own and cannot veto.

How the behaviour differs from the Vue families, each kept, and how each was established:

- **Outside dismissal.** Radix's popover and dialog wait for the `click` that completes an outside
  primary press (`deferPointerDownOutside`, read in `@radix-ui/react-dismissable-layer` 1.2.2);
  reka dismisses on the pointer down and waits for the click only on touch. Both suites drive a
  pointer down and a click. The menu passes no such option, so it closes on the pointer down
  outside, as reka does (pinned in `Menu.test.tsx`).
- **The menu trigger opens on the pointer down** of a primary press with no ctrl key (pinned);
  reka 2.12 opens it on the click (read in its `DropdownMenuTrigger`).
- **A modal dialog leaves live regions alone in both.** reka hides the rest of the page through
  `aria-hidden` 1.2.6, and Radix through its own copy in `@radix-ui/primitive` 1.2.1; both add
  every `[aria-live]` element to the targets they keep visible (read in both sources). The toast
  items carry `aria-live`, so a toast on screen when the dialog opens stays reachable.
- **Focus goes back to the opener because the surface does it.** Radix's dialog content returns
  focus to its own trigger part only, and the brix dialog has none. `DialogSurface` records the
  focused element in a layout effect as it opens and focuses it again in its own
  `onCloseAutoFocus`, after a consumer's handler and only if that did not prevent the default.
  When that element has left the document (a menu row that opened the dialog), it falls back to
  the menu's trigger, which the menu holds as the row is chosen (`@noix-dev/brix-core`'s
  `focusReturn`). The Vue surface falls back the same way over reka's own return, with two
  differences: it leaves a focus the user already moved out of the closing dialog where it is
  (reka's rule), where this surface always moves it; and it falls back only when the opener has
  left the document, where this one also does when the opener is there but cannot take the focus.
- **A drawn description beside a consumer's `aria-describedby`.** Radix joins the two ids; the
  Vue dialog lets the consumer's replace the link. `Dialog` draws its description as a plain
  `p` whenever `aria-describedby` has a value, so the attribute is the consumer's alone, as in
  Vue.
- **`aria-selected` on a select option.** reka 2.12 writes `aria-selected` as whether the option
  is the chosen one (`SelectItem.js`); Radix writes it as chosen **and** focused
  (`isSelected && isFocused`, `@radix-ui/react-select` 2.4.2), where focus is the option's own,
  set on its `focus` event and cleared on its `blur`. So once focus moves off the chosen option,
  no option in the open list reports itself selected; `data-state="checked"` stays on the chosen
  one. Radix focuses the chosen option on opening, so the first announcement is the same in both.
  Kept, and pinned in `Select.test.tsx`.
- **A `Select` or `MenuRadioGroup` once given a `value` stays controlled.** The package's
  `useControllableState` hands the state back to the part when `value` becomes `undefined`;
  these two pass its `latch` option, so a later `undefined` clears the choice (the placeholder
  shows, no radio is checked), as a Vue `modelValue` of `undefined` does. A root never given a
  defined `value` keeps its own (pinned in both suites).
- **`Select` offers no `multiple` and no `by`**, which the Vue root takes from reka; Radix's select
  has neither. Choosing the option that is already chosen reports nothing (pinned).
  `SelectValue` and `SelectItemText` take no `className` or `style`, because Radix drops them;
  the Vue parts let `class` fall through.
- **`Select`'s empty and reset values**, read in `@radix-ui/react-select` 2.4.2 and pinned in
  `Select.test.tsx`: an item is drawn ticked when its value equals the root's, and the brix root
  hands `''` for an unset value, so an item whose value is `''` carries the tick whenever nothing
  is chosen, while the trigger shows its placeholder. A form `reset` puts the select back on the
  value the root was first rendered with and reports it through `onValueChange`, which is `''`
  for a select that started empty, even one whose value arrived later. reka was not compared on
  either.
- **`PopoverPanel`'s panel is named by its trigger, through an id the shell writes.** The shell
  writes the trigger's id on the trigger itself (the child's own `id` when it has one, a
  generated one when it has none) and points the panel's `aria-labelledby` at it; a consumer's
  `role`, `id`, `data-state` or `aria-labelledby` on the panel is dropped (pinned). A trigger
  that is not a single element (a string, a fragment, nothing) is rendered as given and wired to
  nothing, so the panel then opens only through `open` and carries no `aria-labelledby`
  (pinned).
- **`Menu` rebuilds two references reka keeps and Radix does not** (`menu/menuContext.ts`): a
  trigger's own `id` names its panel, and a group is named by the label inside it. It rebuilds
  them as reka has them, flaws included: a group's generated id reaches an id-less label inside a
  sub-panel, and two id-less labels in one group share one id (both pinned), and a group with no
  label points `aria-labelledby` at an id nothing carries (read in the code, not pinned). A
  consumer `id` on a panel is dropped (pinned), where reka keeps it.
- **`MenuSubTrigger` has no `graceDuration`.** Radix fixes the pointer's grace at 300ms, the Vue
  row's figure, and offers no prop.
- **A sub-menu given `defaultOpen` inside a menu that opens is shut at once** and reports
  `onOpenChange(false)`: the opening menu takes the focus, and both engines close a sub-menu when
  focus leaves it (pinned; reka read in source).
- **A sub-menu that never opened reports `onOpenChange(false)`** when the menu around it closes
  or it unmounts: Radix's sub-root calls its handler on both, and `useControllableState` does not
  compare values (read in `@radix-ui/react-menu` 2.2.2, not pinned; reka not compared).
- **Radix's sub-panel writes its own `onOpenAutoFocus` and `onCloseAutoFocus`** after the
  consumer's props, and its prop type leaves both out, so `MenuSubContent` does not offer them
  (read in `@radix-ui/react-menu` 2.2.2).
- **`MenuCheckboxItem`, `MenuRadioItem` and `MenuSubTrigger` take no `asChild`.** Each draws two
  children of its own, a glyph and the label, so there is no single child to merge into.
- **`Tabs` hands every panel to Radix force-mounted** and hides the inactive ones itself, drawing a
  panel's content only while it is selected or `forceMount` is set; left alone Radix removes an
  inactive panel, and every trigger's `aria-controls` would name nothing. With no `value` and no
  `defaultValue` the bar starts on the first item of its first render, so a bar whose items
  arrive later selects nothing (`docs/residuals.md`).

### Inherited by the families that compose them

The composites slice's families (`ConfirmDialog`, the session dialogs, `ToastHost`, `ResultWindow`,
`Dropdown`, `SplitButton`, `RowActions`, `UserMenu`, `Pagination` and `MorphSelect`) and the
popover slice's (`ColourPicker`, `TimePicker`, `IconPicker`, `FilterCheckMenu` and
`NotificationList` on `PopoverPanel`, `AutoFillDialog` and `AddressField` on `Dialog`), and
`DataTable` (its `ColumnMenu` on `PopoverPanel`, its sort head's menu on `Menu`), import none
of the library: `src/primitives.test.ts` holds that, and its list of seven directories was not
extended for them (it has eight since the amendment below, for `nav`'s own flyout). What a
consumer of one of them sees differently from the Vue twin is what a part underneath does, and
these are the places it shows:

- **Every menu trigger among them opens on the pointer down**: `Dropdown`'s trigger,
  `SplitButton`'s arrow, `RowActions`' kebab, `UserMenu`'s avatar, `Pagination`'s size button
  and a `DataTable` head with `sortChoices` (probed; its suite does not pin the bare click).
- **A consumer handler a family hands on to a part meets the part's veto.** A `preventDefault()`
  in an `onPointerDown` given to `Dropdown` lands on its `MenuTrigger` and keeps the menu shut
  (probed, not pinned). One in an `onClick` given to `FilterCheckMenu` or `NotificationList` lands
  on the `PopoverPanel` trigger and keeps the panel shut (pinned in both suites); reka's
  `PopoverTrigger` toggles on the click whatever the consumer's handler did (read in its source,
  not probed).
- **A popover family's trigger keeps the shell's state attributes, in both packages.** Both
  engines merge a child's props over their own under `as-child` (in the Radix probe, a child
  written `aria-expanded="false" data-state="x"` kept both while the panel stood open), so each
  `PopoverPanel` takes `aria-expanded`, `aria-controls` and `data-state` off the trigger child
  before the engine merges it. A consumer's value for one of them given to `ColourPicker`,
  `IconPicker`, `FilterCheckMenu` or `NotificationList` never reaches the trigger (pinned in
  each suite of both packages). `TimePicker` hands its attributes to its input in both
  packages, so they never reach its clock button either.
- **A popover panel and the two form dialogs close on the click that completes an outside
  press**, the outside dismissal above; the suites of `ColourPicker`, `FilterCheckMenu`,
  `NotificationList` and the two dialogs drive a pointer down and a click. The `TimePicker` and
  `IconPicker` suites drive no outside press.
- **Enter and leave still follow the component tree across a portal, and so do focus and blur
  from a menu's sub-panel.** Every other event from inside a portalled panel, dialog, list, menu
  or toast stops at the portal (ADR 0024), so a wrapper's handler, or a handler given to
  `AddressField` (which lands on its outer element), hears no press or key from inside, as with a
  Vue family's teleported content (pinned in the `AddressField` and `FilterCheckMenu` suites).
  What remains: a pointer moving from the page into a panel enters the components above the
  family, and one moving from the trigger into the panel does not leave them, where a Vue
  ancestor sees the DOM (`portalBoundary.test.tsx`); and a sub-panel's focus and blur reach the
  menu panel around it, because the engine's typeahead reset reads them (`Menu.test.tsx`).
- **A menu row's `tabindex` roves**: the focused row is `0` and the others `-1`, where reka
  writes `-1` on every row (pinned in the `SplitButton` and `RowActions` suites). Tab is held
  inside the panel in both.
- **The menu engine has no virtual anchor**, so `RowActions`' right-click path is a second
  `MenuRoot` whose trigger is a hidden span at the cursor, mounted only while that menu is held.
  The family restates the kebab's `aria-expanded` (and `aria-controls`) for that menu, so the
  kebab reports it open as the Vue kebab does; its `data-state` stays `closed` meanwhile, and the
  cursor panel is labelled by the anchor, which carries the kebab's label. `radix-ui`'s own
  `ContextMenu` anchors to a point, but as a second root all the same.
- **`MorphSelect`'s type select reports nothing when the chosen type is chosen again**, the
  `Select` rule above; the Vue family ignores it too, so neither package reports `null` or
  searches again.

What is left open from this list, with what would close each, is in `docs/residuals.md`.

## Consequence

One dependency carries the seven families and `nav`'s flyout, and every behaviour they share
with the Vue families comes from a library built to the same contract. The attribute table above
is the evidence that the class strings carry over unchanged. A Radix upgrade that renames an
attribute or a variable breaks the same strings silently, so an upgrade is re-checked against
this table the same way: render the part, print it, compare.

## If this turns out wrong

If Radix stops being maintained or drifts from reka on a contract the families rely on, the cost
is seven families' internals, `nav`'s flyout panel, **and the library props they pass through**.
The props the brix translation names (`value`, `onValueChange`, `open`, the slots) are the Vue
family's, but several prop types are built on Radix's own: `PopoverPanel`'s and
`DialogSurface`'s on its content part (`collisionPadding`, `sticky`, `onPointerDownOutside`,
`onFocusOutside`, …), `Select`'s on its root, and every `Menu*` part's on the matching Radix
part (`loop`, `textValue`, …). The Vue families hand reka's props through `$attrs` the same way,
so the design is the same on both sides, but a swap would change or drop those pass-through
props for a consumer, not only the internals. The composing families import none of it, but one
is shaped by a gap in it: `RowActions` has two menu roots because the menu engine offers no
virtual anchor, so a library that offered one would fold it back into one. No consumer imports
the library through brix. If the unified package turns out to pull more than the eight need into
a consumer's bundle, the per-primitive packages are a swap of import specifiers inside eight
directories, and `primitives.test.ts` is the one line that has to change with it.

## Amendment (2026-12-07): the eighth family, the nav flyout

`nav` is the eighth family allowed to import `radix-ui`, and only for its private flyout panel
(`NavFlyout`, the panel a group in the rail, or in another panel, opens beside its row). The
list in `src/primitives.test.ts` names the directory, so the rule cannot see which file in it
imports the library; that the import stays in the flyout is the family's own rule. The Vue
family builds the panel on reka's hover card, and `NavFlyout.vue` and `navChain.ts` say why and
what that part is made to undo. Radix offers the same two parts to choose from, and both were
built as a two-link chain (a panel holding a row that opens a second panel) and measured under
jsdom (probed). The decision was made without a browser; the family was then walked in one, and
"Confirmed in a browser, and what is left" at the end of this amendment says what that walk
confirmed and what still rests on jsdom and the library source only.

### The part: `Popover`, with a virtual anchor

`Popover.Root`, `Popover.Anchor`, `Popover.Portal` and `Popover.Content`; never
`Popover.Trigger`, `Popover.Close`, `Popover.Title` or the hover card.

Both parts met the seven criteria the decision was made against (no role of the engine's, rows
left in the tab order and Tab not looped, no focus moved on a pointer open, one dismissal path
that can tell a press on the chain's own trigger rows from an outside one, the position below,
nested panels as portalled siblings, and a controlled `open` that ignores the engine's own
requests with no warning). They differ in what it costs to get there:

- **The hover card has no anchor but its trigger.** `HoverCard` exports `Root`, `Trigger`,
  `Portal`, `Content` and `Arrow`, and its positioner is anchored only by `Trigger`. So the
  group's row would have to be the engine's `Trigger` (`asChild`) for as long as the row exists,
  in the column as well as in the rail, since a wrapper that comes and goes remounts the row and
  drops its focus. The trigger then writes `data-state`, `data-radix-popper-side` and
  `data-radix-popper-align` on the row (each removable by passing it as `undefined`, probed),
  and binds its own pointer-enter, pointer-leave, focus and blur handlers to the row, whose
  timers ask `onOpenChange` to open and close the panel; those requests share the channel with
  the dismissals, so `onOpenChange` could not be used at all. It also binds a `touchstart`
  handler that calls `preventDefault()` on the row (read in `@radix-ui/react-hover-card` 1.2.2).
- **The hover card writes `tabindex="-1"` on every tabbable node of its content after every
  render of the content part**, in an effect with no dependencies (read in the same source).
  The Vue engine does it once, on mount, and the Vue family takes it off once; here a press in
  the panel re-renders the part (its selection guard is state) and the attribute is back
  (probed), so the rows would need an observer for as long as the panel is open.
- **The popover's costs are props and one listener**, set out below, and its anchor writes
  nothing on the row: `Popover.Anchor` with `virtualRef` renders no element.

The hover card's costs undo the engine on every render and shape the row; the popover's are
documented props, a key the slot drops, and one listener. That is fewer workarounds, so the tie
rule (the hover card, as the Vue twin's part) does not apply.

### How the panel is built

- **Mounted only while open**, as the Vue `NavFlyout` is: the group renders the flyout while its
  link of the chain is open, and the flyout renders `Popover.Root` with `open` always `true`.
  The row stays the group's own element and the engine writes nothing on it.
- **Anchored to the row by `<Popover.Anchor virtualRef={rowRef} />`**, where `rowRef` holds the
  group's row element itself (an element is a valid measurable). The positioner reads the ref in
  an effect on each render of the anchor, so a row element that is replaced while the panel is
  open is picked up at the anchor's next render (read in `@radix-ui/react-popper` 1.4.1).
- **Position**: `side="right"`, `align="start"`, `sideOffset={4}`, `collisionPadding={8}` on
  `Popover.Content`, the Vue values. The engine keeps `avoidCollisions` (shift and flip) on by
  default and positions with `strategy: 'fixed'` under `autoUpdate`, which listens to scroll on
  every scrolling ancestor of the anchor. Probed under jsdom with a row measured at 10/50, 56 by
  38 in a 1024 by 768 viewport: the panel took `data-side="right"` and `data-align="start"` and
  its wrapper `translate(70px, 50px)`, and after the row moved to 20 and its column fired
  `scroll`, `translate(70px, 20px)`. jsdom reports a zero-wide viewport unless one is given, and
  then the panel flips left, so a suite that asserts the drawn side has to give one. `side`
  stays physical, the Vue family's known limit.
- **Role and name**: `role="group"`, `id` and `aria-labelledby` (the title's id) are passed on
  `Popover.Content`. The engine writes `role="dialog"` and its own `id` before the content's
  props are spread, so the passed values win, and no warning is logged (probed: both panels of
  the chain carried `role="group"`, the passed `id` and an `aria-labelledby` naming their title,
  under both engines). Nothing is
  rendered through `Popover.Title`, so the engine writes no `aria-labelledby` of its own. The
  flyout is private and takes no consumer props at all, so there is nothing to remove before the
  part, where every exported Radix part here removes a consumer's `role`, `id` and
  `aria-labelledby`; the family's values are the only ones passed.
- **The panel's own `tabIndex`**: the focus scope writes `tabIndex={-1}` on the content element.
  Passing `tabIndex: undefined` on `Popover.Content` removes it (the slot merge lets the child's
  key win, probed), so the panel, like the Vue one, is not a focus target itself.
- **Rows stay in the tab order**: the popover writes no `tabindex` on the rows (probed). Its
  focus scope is mounted with `loop` (and `trapped` only when modal), and with `loop` it catches
  Tab on the last tabbable row, cancels it and focuses the first (Shift+Tab the reverse; probed).
  The scope's handler is merged onto the content's `onKeyDown` after the family's and does not
  check `defaultPrevented`, so it cannot be vetoed there. The flyout instead adds a native
  `keydown` listener on the panel element that calls `stopPropagation()` for Tab: React's root
  listener on the portal container never sees that Tab, so the scope's handler does not run,
  and the browser's own Tab is untouched because nothing cancels it (probed: not cancelled, focus
  not moved; jsdom moves no focus on Tab, so the movement itself rests on the browser walk in
  the closing section, which confirmed forward Tab between the rows only). The cost is
  that no React `onKeyDown` handler inside the panel hears Tab, a consumer's included (React
  capture handlers still do), and neither does a native bubble-phase `keydown` listener on
  `body` or the document, such as an application's own shortcut layer.
- **Focus on opening and closing**: `onOpenAutoFocus` calls `preventDefault()`. Without it the
  scope focuses the first tabbable that is not a link as the panel mounts, which on a pointer
  open took focus to the nested group's row (probed). `ArrowRight` asks the flyout to take focus
  itself: the content element arrives one commit after the flyout mounts (the portal mounts in
  a layout effect), so the flyout holds the element in state through a callback ref and focuses
  the first row when it arrives (probed: the second panel's first row). `onCloseAutoFocus` needs
  nothing: the non-modal content always cancels the scope's restoring focus and focuses only a
  `Popover.Trigger`, which is not used (read in `@radix-ui/react-popover` 1.3.2; probed: a field
  outside kept its focus).
- **Focus leaving the panel**: `onFocusOutside` calls `preventDefault()`. The non-modal popover
  dismisses when focus moves outside its layer; without the call, focus returning to the rail
  row closed both panels (probed). The hover card does this itself.
- **The engine's requests**: with no `Trigger` and no `Close`, `onOpenChange(false)` reaches the
  root only from the dismissal layer (Escape, an outside press, focus outside), so it is the
  chain's dismissal signal and calls the chain's `closeAll`, as reka's `update:open` does in the
  Vue file. The controlled `open` never changes in answer to it, and no warning is logged
  (probed).
- **The panel's boundary**: the content element is the outermost element the flyout renders in
  its portal, so it spreads `portalBoundaryProps()` (ADR 0024) after the props it sets itself,
  and composes the two handlers the panel needs, `onKeyDown` and `onClick`, with the boundary's,
  its own running first. It is called with no argument, because no consumer handler reaches the
  panel.

### Dismissal

- **Escape** is answered by the innermost open panel only: the layer listens on the document in
  the capture phase and only while it is the highest layer. One `onOpenChange(false)` per press
  (probed), and the chain's `closeAll` shuts every link from the root down.
- **An outside press** reaches each open link's layer through its own document listener. The
  first to answer closes the chain synchronously and the inner layers' listeners are gone before
  they run, so one handler ran per press (probed).
- **A press on a trigger row of the same chain** is told apart in `onPointerDownOutside`: the
  handler asks the chain whether `event.detail.originalEvent.target` lies in a row that opened
  any link of it (the Vue `ownsTrigger`) and calls `preventDefault()` if so, which stops that
  layer's dismissal. For a primary press with the popover, the layer waits for the `click`, and
  by then the row's own click has toggled the chain and the layers are unmounted, so the
  question is not reached (probed). The handler is still needed: a press with another button is
  not deferred and is asked at the pointer down (read in `@radix-ui/react-dismissable-layer`
  1.2.2), and the deferral is the engine's to change.
- **A press inside an outer panel is outside every inner panel's layer.** The second panel is a
  React descendant of the first, so a press or focus in the second is inside the first's layer
  (its capture handlers see it through the React tree; probed for a press and for focus), but
  not the reverse: a press on a link of the first panel while the second is open is an outside
  press for the second, in both engines. With the hover card that dismissed the whole chain on
  the pointer down, before the link's click could reach it; with the popover it dismissed it on
  the click (both probed). A handler that also counts a press inside any panel above as the
  chain's own kept both panels and the link connected through its click (probed). The React
  family follows such a link by two mechanisms. For a primary press it is the engine's deferral
  that does it: the inner layer dismisses on the click, after the link's own click has been
  followed, with or without anything in the family. For a press with another button, which the
  engine answers at the pointer down, `ownsTrigger` (`NavFlyout.tsx`) counts a press on a link
  inside any panel of the chain as the chain's own, so the chain is kept and the link stays in
  the document (pinned in `NavFlyout.test.tsx`, "following a link": the non-primary case is the
  one that fails without that rule; a press elsewhere in an outer panel still dismisses).
  The Vue chain does not (probed, mounting the Vue family): reka's layer also reads a press in a
  layer earlier in the document as outside (`isLayerExist`, read in `reka-ui` 2.12.0), and a
  mouse press on a link of the outer panel with an inner one open dismissed the whole chain on
  the pointer down, so the link left the document before its click and was not followed, whether
  the chain was opened by keyboard or by pointer. A touch press was deferred to the click and the
  link stayed. That is recorded as a Vue defect for the owner to decide (`docs/residuals.md`),
  not fixed here.

### Visible differences from the Vue engine's hover card

- **An outside press dismisses on the `click`, not on the pointer down**, for a primary button;
  other buttons dismiss on the pointer down. The popover passes `deferPointerDownOutside`
  (read in `@radix-ui/react-popover` 1.3.2), as `PopoverPanel` already does.
- **Two focus guards** (`span[data-radix-focus-guard]`, `tabindex="0"`) are at the start and
  end of `body` while a panel is open (probed), as with every other Radix popover in this
  package.
- **The panel's focus scope joins Radix's scope stack**: while a panel is open, a focus scope
  that was active before it is paused (read in `@radix-ui/react-focus-scope` 1.3.2).
- **Tab inside a panel is invisible to React `onKeyDown` handlers and to native bubble-phase
  listeners above the panel**, the listener above.
- **No `user-select` toggling on a press in the panel**: that is the hover card's selection
  guard, which reka's hover card has and Radix's popover does not (read in `reka-ui` 2.12.0 and
  in both Radix sources).
- **A mouse press on a link of an outer panel, with an inner panel open, follows the link**,
  where the Vue chain dismisses on the pointer down and the link is not followed; the paragraph
  on dismissal above has why, and the Vue side is a defect to decide.
- **The grace area and the open and close delays** are the family's own in both packages
  (`navChain.ts`'s 200 and 300 ms); neither engine supplies them here.

### Confirmed in a browser, and what is left

Everything above marked "probed" was measured under jsdom, and the rest was read in the
installed library source. The family was then walked by hand in the React reference on
2026-12-07, with a focused document (`/nav`, and `/frame-sidebar` for the column alone). That
walk confirmed:

- the drawn position: a rail row's panel opens to its right, aligned to the row's start, and a
  nested panel opens beside its own row (the 4px offset was not measured);
- real Tab movement, forward: Tab moves between a panel's rows and is neither trapped nor looped
  there, so the native listener leaves the browser's own Tab intact between the rows;
- the keyboard chain: `ArrowRight` enters a panel, `ArrowDown` clamps at its last row,
  `ArrowLeft` closes one link, and Escape closes the whole chain and returns focus to the rail
  row;
- real pointer input: a hover opens the chain two links deep and takes no focus, and a press on
  a link of the outer panel with the inner one open is followed.

Not checked in a browser, and still resting on jsdom and the source:

- the flip and shift 8px inside the viewport's edge (the figures above come from a mocked rect
  and viewport). An attempt to force the flip in the preview pane failed: the pane's viewport
  emulation scales the page instead of narrowing it, so the row never neared the edge;
- Shift+Tab inside a panel, and Tab or Shift+Tab leaving a panel past its last or first row,
  which is where the focus guards on `body` would catch or hold a keyboard user;
- that the panel follows its row when the column scrolls, in a real scroll;
- no flicker while the engine's requests are ignored, including on fast pointer travel between
  panels (criterion 7 was read as "no panel removed" in the DOM, not watched on screen);
- an outside press and a press on a trigger row with real pointer events, and a press with a
  button other than the primary on a link (`isTrusted` changes when the deferred dismissal runs,
  read in `@radix-ui/react-dismissable-layer` 1.2.2).

## Amendment (2026-12-09): the ninth family, the date field

`date-picker` is the ninth family allowed to import `radix-ui`, and only in
`components/date-picker/DateField.tsx`, the private field all three date families draw: it takes the
library's `Popover` parts for the calendar's layer and, below the picker's breakpoint, its `Dialog`
parts for a bottom sheet. The list in `src/primitives.test.ts` names the directory, so, as for
`nav`, the rule cannot see which file in it imports the library; a case there does name
`date-range-picker/DateRangePicker.tsx` importing it as a finding, and the range and the
date-and-time picker directories' own door cases in `src/entry.test.ts` hold that they name neither
`radix-ui` nor an `@radix-ui/*` package. The calendar itself is not Radix's, which has none: it is
decided in ADR 0026.

**Why not `PopoverPanel` or `Dialog`.** The Vue field imports its engine's popover and dialog
directly rather than composing the brix families, and the React field does the same, for the reason
the Vue one does. `PopoverPanel` makes one element both the anchor and the trigger and brings its
own panel string (`max-h`, `overflow-y-auto`, another shadow, `data-slot="popover-panel"`), while
the field anchors the popover on its whole box, triggers it from the calendar button alone and draws
its own panel; composing it would render utilities the Vue field does not have (a constant from
another directory is one `pnpm parity:check` does not follow, so the check would not even see them).
So the field holds `Popover.Root`, `Anchor`, `Trigger`, `Portal` and `Content`, and `Dialog.Root`,
`Portal`, `Overlay`, `Content` and `Title`, and each layer's outermost element in the portal spreads
`portalBoundaryProps` (ADR 0024).

**No consumer prop reaches a library part.** The field is private, and what a picker hands it lands
on the inner text input: everything but `className` and `style`, spread before the field's own
attributes. A consumer's `onChange`, `onKeyDown` and `onBlur` run first and nothing they do vetoes
the field's own work, so the library's veto contract that the seven primitive families keep has
nothing to act on here, as in `nav`'s flyout. Two things the field does with the library are its
own: it asks its owner to change the open state only when that state changes, because one Escape in
the input reaches the layer's document listener and then the field's keydown with no render between
them (a range picker would otherwise commit a waiting start twice); and it does not read
`defaultPrevented` for that, which would let a consumer's handler veto the field's close.

## Amendment (2026-12-09): the tenth family, the tooltip

`tooltip` is the tenth family allowed to import `radix-ui`, in `components/tooltip/Tooltip.tsx`: it
takes the library's `Tooltip` parts (`Provider`, `Root`, `Trigger`, `Portal`, `Content`, `Arrow`)
for what nobody should write twice: the hover and focus rules, the hoverable content, Escape as the
topmost layer, and collision-aware positioning. The list in `src/primitives.test.ts` names the
directory.

**Each tooltip wraps its own `Provider`**, so that a consumer never has to place one, and the
family keeps the skip window itself (`tooltip/skipWindow.ts`, a store read with
`useSyncExternalStore`): the library's provider holds that window per provider, which would make it
one window per tooltip, that is none. The Vue family keeps the same window in a module-level ref
for the same reason.

**The consumer's handlers on the trigger follow the library's contract**, as the seven primitive
families' do: the consumer's `onFocus` or `onPointerMove` runs first, and a `preventDefault()` in
it keeps the tooltip shut. The Vue trigger runs the consumer's handler first and does not veto
(`packages/vue/src/handlerOrder.test.ts`), the same split the other overlay triggers have.

**The library writes `aria-describedby` on the trigger and a child cannot take it away** (its merge
adds the content's id to whatever the child says), so with `as="label"` the shell removes the
attribute after each commit, because a label is read once and the open tooltip is then not also a
description.

## Amendment (2026-12-15): the eleventh family, the slider

`slider` is the eleventh family allowed to import `radix-ui`, in `components/slider/Slider.tsx`: it
takes the library's `Slider` parts (`Root`, `Track`, `Range`, `Thumb`) for the WAI-ARIA slider keys,
the pointer press and drag with its pointer capture, and a thumb kept inside its track. The Vue
family takes the same parts from `reka-ui`. The list in `src/primitives.test.ts` names the
directory.

**No consumer prop reaches a library part.** A consumer's props land on the family's own root, a
`div` around the library's `Root`; the names and the state a thumb needs (`id`, `aria-label`,
`aria-labelledby`, `aria-describedby`, `aria-invalid`) are taken out of them and handed to the thumb
by the family. A consumer's `onKeyDown` or `onPointerDown` therefore runs after the thumb's and the
row's own, as a listener on an ancestor does, and vetoes nothing; the library's veto contract has
nothing to act on here, as in `nav`'s flyout. The Vue family is the same shape
(`packages/vue/src/handlerOrder.test.ts` lists it among the ancestors).

**The family keeps a range's two thumbs apart itself, and does not use `preserveThumbOrder`.** The
library sorts a range and, with that prop, clamps the moving thumb at its neighbour, which is half
of the rule. The other half it does not have, and neither does `reka-ui`: a press on two thumbs
that have met moves the first of them, so a drag to the right goes nowhere, and Home and End go to
the first and the last thumb whichever has focus, and send nothing where that thumb is already at
the end. So the family reads which thumb the engine moved from the sorted pair it asks for
(core's `sliderRangeRequest`), holds that thumb for the rest of the gesture, stops it at the other
(`placeRangeThumb`) and puts the focus back on it where the engine moved it; on two met thumbs the
move goes to the one the pointer travels toward; and a range's Home and End move the focused thumb
in the family's own capture-phase key handler. Both packages draw it from the same core functions.

**The commit is the family's.** The library calls `onValueCommit` for a key press before the move
reaches `onValueChange`, so the family reports `onCommit` a microtask later, from the value it last
reported, and only if that value differs from the one the gesture started with.

**The form value is the family's too.** The library renders a hidden native input per thumb inside
a form, named from its `name`; the family passes it no `name`, so those inputs submit nothing, and
writes its own hidden inputs (`name`, or `name[]` per end of a range, none while disabled), which
the Vue family writes the same way.
