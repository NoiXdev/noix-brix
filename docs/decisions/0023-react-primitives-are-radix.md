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
  arrives through the tarball's own manifest (`scripts/tarball-proof.sh`, section 8).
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

### Three deliberate differences from the Vue families

1. **`PopoverPanel`'s trigger keeps its own state attributes.** In Vue a consumer's
   `aria-expanded`, `aria-controls` or `data-state` on the trigger wins over the engine's (the
   parked finding in `CLAUDE.md`). Radix's `asChild` merges the same way: in the probe, a child
   written `aria-expanded="false" data-state="x"` kept both while the panel stood open. So the
   React `PopoverPanel` removes `aria-expanded`, `aria-controls` and `data-state` from the
   trigger child before the library merges, and the trigger reports the true state. Task 5 pins
   it.
2. **An empty-string select option.** `reka-ui` 2.12 throws when a `SelectItem`'s value is
   `''` (read in reka's source, not probed). `radix-ui` 1.8.2 (`@radix-ui/react-select` 2.4.2) does not: it renders the option, and
   choosing it reports `''` to `onValueChange` and puts the trigger back on its placeholder,
   with `data-placeholder` set — `''` is the cleared value, as it is in reka (read in reka's source). And a value that
   matches no option differs too: reka's value shows the placeholder text while the trigger is
   not marked as a placeholder (read in reka's source, not probed), Radix's value is empty
   (probed). The React `Select` keeps Radix's acceptance of an empty-string item value; Task 7
   pins it with a test.
3. **The custom-property aliases above**, which are the mismatch rather than a behaviour, but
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

## Consequence

One dependency carries the seven families, and every behaviour they share with the Vue
families comes from a library built to the same contract. The attribute table above is the
evidence that the class strings carry over unchanged. A Radix upgrade that renames an attribute
or a variable breaks the same strings silently, so an upgrade is re-checked against this table
the same way: render the part, print it, compare.

## If this turns out wrong

If Radix stops being maintained or drifts from reka on a contract the families rely on, the
cost is seven families' internals, not their API: every family's props are the brix
translation of the Vue family's, never Radix's, and no consumer imports the library through
brix. If the unified package turns out to pull more than the seven need into a consumer's
bundle, the per-primitive packages are a swap of import specifiers inside seven directories,
and `primitives.test.ts` is the one line that has to change with it.
