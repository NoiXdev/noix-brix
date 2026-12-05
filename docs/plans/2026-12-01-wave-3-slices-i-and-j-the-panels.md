# Wave 3, slices I and J — the panels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the dialog a named width scale and an unpadded surface a command window can
use, and ship the dropdown family the published menu parts were opened for.

**Architecture:** Two independent pieces of the addendum, planned together because neither
depends on the other and both are surface work on families that already ship. The dialog is
split the same way the menu was: the overlay composition — portal, scrim, content element,
escape and outside-press handling, focus return — becomes a published surface, and the
finished dialog composes it with nothing private in between. The width moves onto that
surface as a named step, because width belongs to the panel and not to the chrome. The
dropdown is the opposite move: not a split but a composition, built from exactly the parts
slice H published, which is what proves those exports sufficient.

**Tech Stack:** Vue 3 SFCs, TypeScript, reka-ui 2.12, Tailwind 4, Vitest.

**Spec:** `docs/specs/2026-11-30-wave-3-addendum-shell-parts.md`, sections 2, 3 and 5. Its
parent is `docs/specs/2026-11-30-wave-3-layout-and-navigation.md`.

## Where this sits in the addendum

Slices A and H have shipped. The slice table lives in
`docs/plans/2026-11-30-wave-3-slice-h-the-doors.md`; this plan covers **I** (the dropdown
family) and **J** (the unpadded surface and the size scale). J is the prerequisite for E′
and for N, which is why it is in this plan rather than later.

The owner approved the look of all three in the addendum mockup, sections 1, 3 and 5. No
further mockup gate applies to this plan.

## Non-goals, from the spec

- **No height prop.** The shipped component already carries a maximum height; the spec adds
  no second axis until something asks for one. A size step sets width and nothing else.
- **No new rung.** Nothing here moves on the stacking scale.
- **`RowActions` is not rebuilt on the dropdown.** The two share a field vocabulary on
  purpose, not an implementation; migrating it is not in this plan.

## Global Constraints

Copied from the spec and from `CLAUDE.md`; every task's requirements include these.

- English in the repository. Conventional Commits, commitlint-enforced; the header is at most
  100 characters **and so is every body line**. Commit when the task says to; **push nothing**.
- Work on `main`, no feature branch, no worktree.
- Every colour comes from a role. No fixed-palette class may enter. The one standing exception
  is the dialog's scrim, which is already `bg-black/40` and whose reasoning is in `Dialog.vue`.
- **No component without tests** (`components:check`). A suite counts when it is named after
  the component **or** imports `./<Name>.vue`, which is the form both directories touched here
  already use. A family without a playground page cannot leave the tree green.
- Application state enters a component by props, never by a bundler global (ADR 0013 for
  icons as slots; ADR 0017 for the props rule — read it rather than restating it, it is about
  bundler globals and not about events).
- The stacking scale is ADR 0018. Nothing in this plan introduces a new rung.
- The denylist (ADR 0007) binds every file: `pnpm scrub:check` walks the **filesystem**, not
  the git index. Read `scripts/scrub-check.mjs` for the rule rather than restating it from
  memory.
- A figure that stands in more than one place is **re-derived from its source**, never carried
  across. `pnpm numbers:check` enforces this; `scripts/derived-numbers-check.mjs` holds the
  claim list, and the claims that bind `families` and `lines` are the ones task 3 moves.
- All eleven gates before a task is done: `lint`, `typecheck`, `test`, `format:check`,
  `components:check`, `facts:check`, `numbers:check`, `scrub:check`, `theme:check`,
  `commits:check`, `proof`. Capture each exit code on its own line —
  `pnpm <gate> > log 2>&1; echo "exit=$?"` — because `${PIPESTATUS[0]}` is empty in this shell.

## Review Focus

The five things the spec implies that no task's own tests would otherwise exercise, most
likely to bite first.

1. **The grid's row template is positional, and the header row stops being unconditional.**
   `grid-rows-[auto_minmax(0,1fr)_auto]` assigns by position, not by role: with the header
   gone, the body becomes the first row and takes `auto`, so the scroll cap lands on the
   footer instead. A dialog with no title and no close control would then grow past its own
   `max-h-[90vh]`. _Covered by cases in task 1._
2. **A `sr-only` child still has to not cost a row.** The description and the label-route
   title are `position: absolute`, so they are out of flow and create no grid row — but only
   while they keep that class. Moving them out of the header row is what makes the row
   droppable at all. _Covered by a case in task 1._
3. **The size class and a consumer's own `max-w-*` are in the same `tailwind-merge` group.**
   A named step must not win over a class the caller passes, or the two shipped callers that
   move onto steps in task 2 would be the only ones who could ever set a width. _Covered by a
   case in task 2._
4. **Every shipped dialog must come out the same width it is today.** Eight files in this
   package mount `Dialog`. The default step is the test of that, and it is a silent failure:
   nothing goes red if the default is wrong, every dialog simply changes size. _Covered by a
   case in task 2._
5. **The family count moves and the prose that states it must be re-derived.** Task 3
   publishes a directory, which creates a family; `scripts/derived-numbers-check.mjs` binds
   `families` and `lines` to three sentences in the wave-2 catalogue spec. A task that adds
   the family and does not re-derive those leaves the tree red for the next one. _Covered by a
   step in task 3._

## File Structure

- `packages/vue/src/components/dialog/DialogSurface.vue` — new. The overlay composition and
  the panel, with no chrome and no padding.
- `packages/vue/src/components/dialog/dialogSizes.ts` — new in task 2. The named steps and
  their classes, so the surface, the page and the tests read one list.
- `packages/vue/src/components/dialog/Dialog.vue` — composes the surface; its header row
  becomes conditional and its row template follows.
- `packages/vue/src/components/dialog/index.ts` — gains the surface and, in task 2, the size
  type and its list. **No new family**: the barrel already exports from `./components/dialog`,
  so `scripts/family-facts.mjs` counts both files under the family that is already there, and
  the existing page covers them.
- `packages/vue/src/components/dialog/Dialog.test.ts` — extended, not joined by a sibling.
- `packages/vue/src/components/dropdown/` — new: `Dropdown.vue`, `dropdown.ts`, `index.ts`,
  `Dropdown.test.ts`. Publishing this directory **creates** a family, with everything that
  follows: a catalogue entry, a route, a page, and the re-derived counts.
- `packages/vue/src/index.ts` — the surface and its sizes in task 2's block, the dropdown in
  task 3's.
- `apps/playground/src/views/DialogView.vue` — gains the surface and the size scale.
- `apps/playground/src/views/DropdownView.vue` — new, with its suite beside it.
- `apps/playground/src/catalogue.ts`, `routes.ts` — one entry each, held in both directions by
  `catalogue.test.ts` and `routes.test.ts`.

---

### Task 1: The unpadded surface

The dialog's content element carries the overlay composition every other surface in this
package will want, and four things a command window cannot have: its own padding, its grid,
its gap, and a header row that renders whether or not anything is in it. This separates the
first from the second without moving a pixel of any dialog that ships today.

**Files:**

- Create: `packages/vue/src/components/dialog/DialogSurface.vue`
- Modify: `packages/vue/src/components/dialog/Dialog.vue`
- Modify: `packages/vue/src/components/dialog/index.ts`, `packages/vue/src/index.ts`
- Modify: `apps/playground/src/views/DialogView.vue`
- Test: `packages/vue/src/components/dialog/Dialog.test.ts` (extend),
  `apps/playground/src/views/DialogView.test.ts` (extend)

**Interfaces:**

- Consumes: nothing from a later task.
- Produces, and task 2 extends:

  ```ts
  // DialogSurface.vue
  defineOptions({ inheritAttrs: false });
  defineProps<{
    open: boolean;
    class?: HTMLAttributes['class'];
    /** Keeps the surface open on Escape and on a press outside. */
    persistent?: boolean;
    /**
     * Names a surface that draws no heading of its own, as a visually hidden title.
     * A surface whose slot renders its own `DialogTitle` needs none.
     */
    label?: string;
  }>();
  defineEmits<{
    (e: 'update:open', value: boolean): void;
    (e: 'openAutoFocus', event: Event): void;
    (e: 'closeAutoFocus', event: Event): void;
  }>();
  defineSlots<{ default?: () => unknown }>();
  ```

  The surface owns: `DialogRoot` / `DialogPortal` / `DialogOverlay` / `DialogContent`, the
  scrim, the `persistent` handling for Escape and outside presses **including the toast-host
  exception** (`TOAST_HOST_ATTRIBUTE`, which moves here with it), the `aria-describedby`
  clearing, the two focus events, fallthrough attributes onto the content element, and the
  content element's position, colour, ring, radius, shadow, `z-50`, `w-[95vw]`,
  `max-w-2xl` and `max-h-[90vh]`. Its `class` merges **last but one**, before `props.class`,
  through `cn`.

  The surface owns **no** padding, **no** grid, **no** gap, and no chrome at all.

- [ ] **Step 1: Write the failing tests for the surface**

In `Dialog.test.ts`, a new `describe('DialogSurface')` with these cases. The helpers the file
already has for mounting and for the overlay stay in use.

```ts
it('draws the panel and the scrim, and nothing else', async () => {
  // mount DialogSurface open, with a DialogTitle in the slot
  // expect: [data-testid="dialog-overlay"] present
  // expect: the content element has no padding utility and no `grid` class
  // expect: the slot's content is a direct child of the content element
});

it('names itself from `label` as a visually hidden title', async () => {
  // mount open with label: 'Search'
  // expect: a [role="dialog"] whose accessible name is 'Search'
  // expect: that title element carries `sr-only`
});

it('keeps a surface open against Escape and an outside press when persistent', async () => {
  // the two cases Dialog.test.ts already drives for Dialog, against the surface
});

it('does not close when the press lands inside the toast host', async () => {
  // the case Dialog.test.ts already drives, against the surface
});

it('lets a caller class win over the surface width', async () => {
  // mount open with class: 'max-w-sm'
  // expect: the content element's class list holds max-w-sm and not max-w-2xl
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dialog.test.ts`
Expected: FAIL — `DialogSurface` cannot be resolved.

- [ ] **Step 3: Write `DialogSurface.vue`**

The interface above. Move the toast-host exception, the `persistent` handlers, the
`aria-describedby` clearing and the fallthrough-attribute spread out of `Dialog.vue` and into
it; `Dialog.vue` keeps none of them.

Its docblock carries, in its own words: why the panel is `--popover` and not `--background`;
why the scrim is the one fixed swatch left; that the portal takes no `to`, which is what puts
the surface in `document.body` where the contrast walk can see it; and that a caller must name
it, by `label` or by a title in the slot, or it is announced as "dialog" and nothing else.

- [ ] **Step 4: Run the surface's tests**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dialog.test.ts`
Expected: PASS for the new describe. `Dialog`'s own cases are still green, because nothing
has been taken from it yet.

- [ ] **Step 5: Write the failing tests for the dialog's conditional header**

```ts
it('draws no header row when it has neither a heading nor a close control', async () => {
  // mount open with aria-label only and hideClose
  // expect: the content element has exactly two element children in flow
  //   (the body and nothing else), and the row template is the two-row form
});

it('caps the body when the header is gone', async () => {
  // same mount; expect the body still carries min-h-0 and overflow-y-auto,
  // and the content element's grid-rows class names minmax(0,1fr) for the body's
  // position rather than for the first row
});

it('keeps the description and the label title out of flow', async () => {
  // mount open with description and aria-label, hideClose
  // expect: both are `sr-only`, and neither sits inside the header row
});
```

- [ ] **Step 6: Run them to verify they fail**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dialog.test.ts`
Expected: FAIL — the header row renders unconditionally and the row template is fixed.

- [ ] **Step 7: Rebuild `Dialog.vue` on the surface**

`Dialog` becomes `DialogSurface` plus its chrome. It passes `open`, `persistent`, its own
attributes and both focus events straight through, and contributes the grid, the gap and the
padding **through the surface's `class`**, so the rendered content element keeps exactly the
classes it has today. The sr-only description and the label-route title move out of the header
row to be children of the surface. The header row gets a `v-if` on having a visible heading or
a close control, and the row template follows what is rendered.

The accessible-name dev warning and the three name routes stay in `Dialog`: it is the
component that has all three. `Dialog` passes its resolved `aria-label` to the surface's
`label` only when it draws no visible heading.

- [ ] **Step 8: Run the whole dialog suite and the package's**

Run: `pnpm --filter @noix-dev/brix-vue test`
Expected: PASS, including every pre-existing `Dialog` case — the eight families that mount it
are the proof that nothing moved.

- [ ] **Step 9: Publish the surface and show it**

Export `DialogSurface` from `dialog/index.ts` and from `packages/vue/src/index.ts`. The comment
in `dialog/index.ts` says what the surface is for and that the dialog composes it.

Add a section to `DialogView.vue` showing a surface with no chrome at all — a bare panel with
one line of content and a close button of the page's own — and extend `DialogView.test.ts`
with a case for its heading and for the surface opening. The page's `openStates` gain the
surface so the contrast walk measures it.

- [ ] **Step 10: Run the eleven gates**

```bash
for g in lint typecheck test format:check components:check facts:check \
         numbers:check scrub:check theme:check commits:check proof; do
    pnpm "$g" > /tmp/gate.log 2>&1; echo "exit=$? gate=$g"
done
```

Expected: eleven `exit=0`.

- [ ] **Step 11: Commit**

```bash
git add packages/vue/src/components/dialog packages/vue/src/index.ts \
        apps/playground/src/views/DialogView.vue apps/playground/src/views/DialogView.test.ts
git commit -m "feat(ui): publish the dialog's surface, with no padding and no header row"
```

---

### Task 2: The named size scale

The two shipped callers that set a width do it by overriding a class, which works only because

**Corrected after counting, 2026-12-01.** "The two shipped callers" is wrong, here and in the
spec's section 3, and the spec's own derivation in the same paragraph contradicts it (it counts
`max-w-md` five times). The tree holds **seven** `<Dialog>` mounts that set a width:
`address-field/AddressField.vue:309`, `autofill/AutoFillDialog.vue:149`,
`rich-editor/RichEditorLinkDialog.vue:92`, `session/SessionDialogs.vue:99` and `:157`, plus the
two this task names. So five more move onto steps, each one attribute, each family's own suite
the equivalence proof — the same ruling this task made for the first two. The original sentence
stands above because the correction is the record, not a rewrite of it; and the earlier claim in
this slice to have verified "the two" came from a grep scoped to the two directories the spec
named, which could only confirm what it was checking.
`tailwind-merge` drops the one it conflicts with. A named step says what a width is for.

**Files:**

- Create: `packages/vue/src/components/dialog/dialogSizes.ts`
- Modify: `packages/vue/src/components/dialog/DialogSurface.vue`, `Dialog.vue`, `index.ts`
- Modify: `packages/vue/src/index.ts`
- Modify: `packages/vue/src/components/confirm-dialog/ConfirmDialog.vue`,
  `packages/vue/src/components/image-crop-dialog/ImageCropDialog.vue`
- Modify: `apps/playground/src/views/DialogView.vue`
- Test: `packages/vue/src/components/dialog/Dialog.test.ts` (extend),
  `apps/playground/src/views/DialogView.test.ts` (extend)

**Interfaces:**

- Consumes: `DialogSurface` from task 1.
- Produces:

  ```ts
  // dialogSizes.ts
  export type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';
  export const DIALOG_SIZES: Record<DialogSize, string>;
  export const DEFAULT_DIALOG_SIZE: DialogSize; // 'lg'
  ```

  The five steps, and these are the exact class strings:

  | step   | class                      | why this one                                       |
  | ------ | -------------------------- | -------------------------------------------------- |
  | `sm`   | `max-w-sm`                 | a width this repository already draws              |
  | `md`   | `max-w-md`                 | the confirm dialog's width today                   |
  | `lg`   | `max-w-2xl`                | **the dialog's width today, so it is the default** |
  | `xl`   | `max-w-5xl`                | the crop dialog's width today                      |
  | `full` | `max-w-[calc(100vw-2rem)]` | the repository's own constrained full width        |

  `DialogSurface` and `Dialog` both gain `size?: DialogSize`. `Dialog` passes it through and
  adds nothing of its own.

- [ ] **Step 1: Write the failing tests**

```ts
it('draws the dialog at its documented width when no size is given', async () => {
  // mount Dialog open with no size
  // expect: the content element carries DIALOG_SIZES[DEFAULT_DIALOG_SIZE]
  //   and DEFAULT_DIALOG_SIZE is the step whose class is the width Dialog shipped with
});

it.each(Object.keys(DIALOG_SIZES))('draws the %s step', async (size) => {
  // mount open with that size; expect its class and none of the other four
});

it('lets a caller class win over a named step', async () => {
  // mount open with size: 'sm' and class: 'max-w-3xl'
  // expect: max-w-3xl present, max-w-sm absent
});

it('is the widest step at full', () => {
  // a unit assertion over DIALOG_SIZES: the full step is the only one whose class is
  // not a named Tailwind width, and it is the constrained form, not `max-w-full`
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dialog.test.ts`
Expected: FAIL — `dialogSizes` does not exist.

- [ ] **Step 3: Write `dialogSizes.ts` and take the prop**

The interface above. The surface composes `cn(position, panel, DIALOG_SIZES[size], props.class)`
— the step before `props.class`, so a caller still wins. The surface's `max-w-2xl` stops being
a literal and becomes the default step.

The file's docblock says where the scale comes from (the widths this repository draws, named in
the spec's section 3), that the default step is today's width and why that is not negotiable,
and that the drawn width is the smaller of `w-[95vw]` and the step.

**Corrected after measurement, 2026-12-01.** This step originally added "— which is what keeps
the full step off the viewport edge on a wide screen", and that is false. `0.95V` and `V - 32px`
cross at a viewport of 640px: **above** 640px `w-[95vw]` is the smaller bound and the `full`
step does nothing at all, so what keeps a wide dialog off the edge is the 95vw width and not the
step; **below** 640px the step is the tighter bound and draws the panel narrower than 95vw
(343px against 356px at a 375px viewport). The constrained form is still the right class — on a
phone it gives a 16px gutter each side where 95vw would give 9.4px — but for that reason, not
the one the spec's section 3 and this plan both stated. The docblock states the measured
behaviour, with the crossover and its unit.

- [ ] **Step 4: Run the tests**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dialog.test.ts`
Expected: PASS.

- [ ] **Step 5: Move the two callers onto steps**

`ConfirmDialog.vue` drops `class="max-w-md"` for `size="md"`. `ImageCropDialog.vue` drops
`class="max-w-5xl"` for `size="xl"`. Both families' suites must stay green without being
edited: if one asserts on the class, that assertion is the evidence the step is equivalent and
it may be rewritten to name the step — say so in the report either way.

- [ ] **Step 6: Run the package's suite**

Run: `pnpm --filter @noix-dev/brix-vue test`
Expected: PASS.

- [ ] **Step 7: Show the scale**

`DialogView.vue` gains a row of five openers, one per step, each labelled with the step's name,
and the page's `openStates` cover at least the default and the full step. Extend
`DialogView.test.ts` for the row and for one step opening at its own width.

Export `DialogSize`, `DIALOG_SIZES` and `DEFAULT_DIALOG_SIZE` from `dialog/index.ts` and the
package barrel.

- [ ] **Step 8: Run the eleven gates**

As in task 1, step 10. Expected: eleven `exit=0`.

- [ ] **Step 9: Commit**

```bash
git add packages/vue/src/components/dialog packages/vue/src/components/confirm-dialog \
        packages/vue/src/components/image-crop-dialog packages/vue/src/index.ts \
        apps/playground/src/views/DialogView.vue apps/playground/src/views/DialogView.test.ts
git commit -m "feat(ui): give the dialog a named size scale, defaulting to today's width"
```

---

### Task 3: The dropdown family

The convenient case, and the proof slice H's exports are sufficient: a menu written as data,
composed from the published parts with nothing private in between.

**Files:**

- Create: `packages/vue/src/components/dropdown/dropdown.ts`, `Dropdown.vue`, `index.ts`,
  `Dropdown.test.ts`
- Modify: `packages/vue/src/index.ts`
- Modify: `apps/playground/src/catalogue.ts`, `apps/playground/src/routes.ts`
- Create: `apps/playground/src/views/DropdownView.vue`,
  `apps/playground/src/views/DropdownView.test.ts`
- Modify: `docs/specs/2026-11-25-wave-2-component-catalogue.md` (the three claims that move)

**Interfaces:**

- Consumes: nothing from tasks 1 and 2.
- Produces:

  ```ts
  // dropdown.ts
  export type DropdownItem =
    | {
        kind: 'action';
        label: string;
        handler: () => void;
        hint?: string;
        danger?: boolean;
        disabled?: boolean;
        testid?: string;
      }
    | { kind: 'separator' }
    | { kind: 'heading'; label: string; items: DropdownItem[] }
    | {
        kind: 'radio';
        value: string;
        options: { value: string; label: string; disabled?: boolean }[];
        onSelect: (value: string) => void;
      }
    | {
        kind: 'check';
        label: string;
        checked: boolean;
        onChange: (checked: boolean) => void;
        disabled?: boolean;
        testid?: string;
      }
    | { kind: 'sub'; label: string; items: DropdownItem[]; disabled?: boolean };
  ```

  A callback inside the item, rather than one event per kind, is the shape
  `row-actions/rowActions.ts` already ships in this package — the same `label` / `handler` /
  `hint` / `danger` / `disabled` / `testid` field names, deliberately, so a reader who knows
  one knows the other. ADR 0017 is about bundler globals and does not bear on it.

  A `heading` carries its own `items` because a heading names a group: `MenuLabel` takes its id
  from the `MenuGroup` it sits in, so a heading that is a sibling of its rows names nothing.

  ```ts
  // Dropdown.vue
  defineProps<{
    items: DropdownItem[];
    /** Accessible name of a trigger with no text of its own. */
    label?: string;
    /** Where the panel sits against the trigger. Forwarded to the panel. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    /** Controlled when given; otherwise the component holds its own open state. */
    open?: boolean;
    class?: HTMLAttributes['class'];
  }>();
  defineEmits<{ (e: 'update:open', value: boolean): void }>();
  defineSlots<{
    /** The trigger's content. A plain `Button` when absent. */
    trigger?: (props: { open: boolean }) => unknown;
  }>();
  ```

  It imports **only** from `../menu` — `MenuRoot`, `MenuTrigger`, `MenuContent`, `MenuGroup`,
  `MenuLabel`, `MenuItem`, `MenuSeparator`, `MenuRadioGroup`, `MenuRadioItem`,
  `MenuCheckboxItem`, `MenuSub`, `MenuSubTrigger`, `MenuSubContent`, `menuItemHintClass`,
  `menuLabelClass` — and from `../button` for the default trigger. If something it needs is not
  there, that is a finding about slice H's exports and belongs in the report, not a reach into
  a private file.

- [ ] **Step 1: Write the failing suite**

`Dropdown.test.ts`, one suite, covering: each of the six kinds rendering its part; a hint drawn
with `menuItemHintClass`; a heading naming its group; a radio row reporting the chosen value
once and not the others; a checkbox row reporting the flipped value; a sub-menu opening and its
rows reachable; a disabled action never invoking its handler; the controlled and uncontrolled
open paths; and that two actions with the same label do not collide (the `testid` key, which is
why `RowAction` has that field).

Panels are portalled, so the suite reads `document.body`, as `Menu.test.ts` does.

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dropdown.test.ts`
Expected: FAIL — the component does not exist.

- [ ] **Step 3: Write `dropdown.ts`, `Dropdown.vue` and the barrel**

The interfaces above. Recursion for `sub` and `heading` is the component rendering itself for a
nested list; keep that one concern in a small child component in the same directory if the
template reads better for it — `Dropdown.test.ts` covers the directory either way.

The docblock says what the family is for (a menu written as data), that it composes `../menu`
and nothing private, and names the one thing an items array cannot express that composing the
parts by hand can — a row whose content is not a string — and that such a menu uses the parts
directly.

- [ ] **Step 4: Run the suite**

Run: `pnpm --filter @noix-dev/brix-vue test -- Dropdown.test.ts`
Expected: PASS.

- [ ] **Step 5: Publish it and build the page**

Export from `packages/vue/src/index.ts`. Add `shipped('Dropdown', 'dropdown')` to the
`Structure & overlays` group of `catalogue.ts`, after `Menu`, and the matching route in
`routes.ts` with `meta: { nav: 'Dropdown' }`.

`DropdownView.vue` follows the family-page shape: every section the spec's section 2 names —
a trigger, a panel, rows, separators, headings, radio rows, checkable rows, sub-menus, a hint
column — plus the **required** `form` slot (`FamilyPage.vue` throws without it) and a `Usage`
section. Its `openStates` drive the panel for the contrast walk. `DropdownView.test.ts` sits
beside it, in the shape `MenuView.test.ts` uses.

- [ ] **Step 6: Re-derive every figure the new family moves**

```bash
pnpm facts                  # regenerates apps/playground/src/facts.generated.json
pnpm facts:check            # the gate: the same script with --check, which must agree
pnpm numbers:check          # names each prose sentence that now disagrees
```

Then fix each sentence `numbers:check` names **by reading the regenerated figure**, not by
adding one to what the sentence says. `scripts/derived-numbers-check.mjs` binds `families` and
`lines` to three claims in `docs/specs/2026-11-25-wave-2-component-catalogue.md`; the script's
own closing comment names three further family counts in that document that are about the
upstream library and **must not** be touched.

- [ ] **Step 7: Run the eleven gates**

As in task 1, step 10. Expected: eleven `exit=0`.

- [ ] **Step 8: Commit**

```bash
git add packages/vue/src/components/dropdown packages/vue/src/index.ts \
        apps/playground/src/catalogue.ts apps/playground/src/routes.ts \
        apps/playground/src/views/DropdownView.vue \
        apps/playground/src/views/DropdownView.test.ts \
        apps/playground/src/facts.generated.json \
        docs/specs/2026-11-25-wave-2-component-catalogue.md
git commit -m "feat(ui): add the dropdown family, composed from the published menu parts"
```
