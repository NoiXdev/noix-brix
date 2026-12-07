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
- **Only the seven families import it.** A family that composes one of them imports the brix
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
`NotificationList` on `PopoverPanel`, `AutoFillDialog` and `AddressField` on `Dialog`) import none
of the library: `src/primitives.test.ts` holds that, and its list of seven directories was not
extended. What a consumer of one of them sees differently from the Vue twin is what a part
underneath does, and these are the places it shows:

- **Every menu trigger among them opens on the pointer down**: `Dropdown`'s trigger,
  `SplitButton`'s arrow, `RowActions`' kebab, `UserMenu`'s avatar and `Pagination`'s size button.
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

One dependency carries the seven families, and every behaviour they share with the Vue
families comes from a library built to the same contract. The attribute table above is the
evidence that the class strings carry over unchanged. A Radix upgrade that renames an attribute
or a variable breaks the same strings silently, so an upgrade is re-checked against this table
the same way: render the part, print it, compare.

## If this turns out wrong

If Radix stops being maintained or drifts from reka on a contract the families rely on, the
cost is seven families' internals **and the library props they pass through**. The props the
brix translation names (`value`, `onValueChange`, `open`, the slots) are the Vue family's, but
several prop types are built on Radix's own: `PopoverPanel`'s and `DialogSurface`'s on its
content part (`collisionPadding`, `sticky`, `onPointerDownOutside`, `onFocusOutside`, …),
`Select`'s on its root, and every `Menu*` part's on the matching Radix part (`loop`,
`textValue`, …). The Vue families hand reka's props through `$attrs` the same way, so the
design is the same on both sides, but a swap would change or drop those pass-through props for
a consumer, not only the internals. The composing families import none of it, but one is shaped
by a gap in it: `RowActions` has two menu roots because the menu engine offers no virtual
anchor, so a library that offered one would fold it back into one. No consumer imports the library through brix. If the unified package turns out to pull more than the seven need into a consumer's
bundle, the per-primitive packages are a swap of import specifiers inside seven directories,
and `primitives.test.ts` is the one line that has to change with it.
