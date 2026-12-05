# Wave 3, slices L, M and N — the shell parts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the three shell families the consuming applications hand-roll — a user menu, a
notification list and a result window — each composed from parts this wave already published.

**Architecture:** Nothing here invents an overlay. The user menu and the notification list are the
published `menu/` and `popover-panel/` parts wearing an identity and a list; the result window is
the published `DialogSurface` with a field and grouped rows. Each family takes its data as props
and reports as events, so none of them knows a store, a route, an endpoint or a translation key.
A keycap is missing from the package and three of these want one, so it comes first and alone.

**Tech Stack:** Vue 3 SFCs, TypeScript, reka-ui 2.12, Tailwind 4, Vitest.

**Spec:** `docs/specs/2026-11-30-wave-3-addendum-shell-parts.md`, sections 6, 7, 8 and the "Common
to all three, and binding" section after them. Its parent is
`docs/specs/2026-11-30-wave-3-layout-and-navigation.md`.

## Where this sits

Slices A, H, I, J, E′ and K have shipped. These are the addendum's last three. The owner chose
them ahead of the parent wave's frames (B, C, D, E, F, G). I had argued that L and M belong inside
the top bar slice C builds and that their pages would therefore be built twice; the owner settled it
otherwise, and the settlement is better than the argument: **a shell part is a component in its own
right and keeps its own page**, which the top bar then uses in addition. So no page here is
scaffolding, and every one of these families stays visible in the playground and in the user
documentation for its own sake.

The owner approved the look of all three in the addendum mockup, sections 6, 7 and 8. No further
mockup gate applies.

## What recon established before this plan was written

Measured on this head, not read from the spec:

- **No keycap exists anywhere** in `packages/vue` or `apps/playground`. There is no `<kbd>` and no
  component by that name.
- **`RecordAvatar.vue:9` carries the comment the spec's section 6 refers to**, verbatim in
  substance: "Square and `rounded-xl`, not a circle: a circle reads as 'a person's account'". The
  user menu _is_ a person's account, so it is the exception that comment describes.
- **`popover-panel/index.ts` publishes exactly one name**, `PopoverPanel`.
- **`dialog/index.ts` publishes** `Dialog`, `DialogSurface`, `TOAST_HOST_ATTRIBUTE`, the size scale
  and the edge map.

## Non-goals

- **Nothing fetches.** No family here polls, subscribes, debounces a request or knows an endpoint.
- **No grouping in the notification list.** The spec corrects its own earlier draft on this: neither
  source groups, by day or otherwise, and with a read filter in the panel a day grouping splits a
  short list a second time along an axis the reader did not choose.
- **The result window does not search.** It takes sections and emits a selection; it does not rank,
  and it does not know what a record is. The name says so.
- **The shortcut reference sheet is not adopted.** It is a separate idea and gets a separate
  decision.
- **No top bar.** These three go on their own pages until slice C exists.

## Global Constraints

- English in the repository. Conventional Commits, commitlint-enforced; the header is at most 100
  characters **and so is every body line**. Commit when the task says to; **push nothing.**
- Work on `main`, no feature branch, no worktree.
- Every colour comes from a role. No fixed-palette class may enter.
- **No component without tests** (`components:check`). A suite counts when it is named after the
  component **or** imports `./<Name>.vue`. **A family without a playground page cannot leave the
  tree green**, and this plan creates **four** families, so that coupling binds four times.
- **Application state enters by props and leaves by events** (ADR 0017), which is the spec's binding
  rule for all three. Icons are slots (ADR 0013). The stacking scale is ADR 0018; nothing here adds
  a rung.
- The denylist (ADR 0007) binds every file: `pnpm scrub:check` walks the **filesystem**, not the git
  index, `.superpowers/` included. Read `scripts/scrub-check.mjs` for the rule rather than restating
  it. **If it blocks you, name the file and the line and the gate — never the token.**
- A figure that stands in more than one place is **re-derived from its source**. `pnpm facts` first,
  then `pnpm numbers:check`, then **sum the regenerated file yourself**. The total stands at 45,390
  over 49 families — read line 95 of the wave-2 catalogue spec to confirm before changing it. **Four
  new families move the family count too**, which `numbers:check` binds to three claims in that
  document. Any prettier pass can move the total as well, including one that only joins attributes.
- **A test must be able to fail.** Name the production change that would redden each assertion, and
  **run** the mutation for anything load-bearing rather than only naming it. `toContain` over a
  rendered class string is this repository's recurring trap; token equality over a split list is the
  safe shape.
- Twelve things are worth running: `lint`, `typecheck`, `test`, `format:check`, `components:check`,
  `facts:check`, `numbers:check`, `scrub:check`, `theme:check`, `commits:check`, `proof`, and
  `pnpm build`. CI runs eight — `facts:check`, `proof` and `build` never run there. Capture each exit
  code **to its own log file**; a shared log has twice cost this project the output it needed.
- `proof` packs the three packages and builds a throwaway application against them, installing about
  twenty registry packages. A red whose own log says "install failed" is most likely the network: the
  script keeps the application and names its path, so re-run the install there and say what you found
  rather than assuming either way. It is also the gate most likely to notice a new export.

## Review Focus

The five things the spec implies that no task's own tests would otherwise exercise.

1. **A trigger that steals focus.** The user menu's model returns focus to its trigger
   unconditionally on close, so a click elsewhere on the page yanks focus back from whatever the
   person actually clicked. The published menu parts do this correctly; the defect enters only if
   someone adds a close helper. _Covered by a case in task 2._
2. **Marking read is a consequence of opening, so one gesture reports two things.** A row that is
   already read must not be re-marked, and the open must not wait for the mark. Getting this wrong
   is invisible until a consumer counts its own writes. _Covered by cases in task 3._
3. **A filter chip's pressed state is the family's and the filtering is not.** The family owns the
   row, the pressed state and which key is active; the consumer owns what a filter means. A family
   that also filters the array it was given will disagree with a consumer that refetches. _Covered
   by cases in task 3._
4. **Enter during a pending query must not open the previous answer's row.** This is the one place
   ADR 0017 genuinely bites: the component holds Enter while `pending` is true and emits once it
   clears. A fast typist is the test. _Covered by cases in task 4._
5. **A live region, or nothing is announced.** The result window's primary control is a filter bound
   to a key: without a live region nothing announces how many results arrived, nothing announces a
   scope change driven by a key, and a failure is an unannounced paragraph. _Covered by cases in
   task 4._

## File Structure

- `packages/vue/src/components/keycap/` — new family: `Keycap.vue`, `index.ts`, `Keycap.test.ts`.
- `packages/vue/src/components/user-menu/` — new family: `UserMenu.vue`, `index.ts`, `UserMenu.test.ts`.
- `packages/vue/src/components/notification-list/` — new family: `NotificationList.vue`,
  `notifications.ts` (the item and filter shapes), `index.ts`, `NotificationList.test.ts`.
- `packages/vue/src/components/result-window/` — new family: `ResultWindow.vue`, `results.ts`,
  `index.ts`, `ResultWindow.test.ts`.
- `packages/vue/src/index.ts` — four export blocks.
- `apps/playground/src/catalogue.ts`, `routes.ts` — four entries each, held in both directions by
  `catalogue.test.ts` and `routes.test.ts`.
- `apps/playground/src/views/KeycapView.vue`, `UserMenuView.vue`, `NotificationListView.vue`,
  `ResultWindowView.vue` — each with the required `form` slot and its own suite.
- `docs/design/README.md` — one entry per family.

---

### Task 1: The keycap

Smallest, and first because the result window needs it. It also absorbs the four-family ripple's
mechanics once, cheaply, before the bigger families arrive.

**Files:**

- Create: `packages/vue/src/components/keycap/{Keycap.vue,index.ts,Keycap.test.ts}`,
  `apps/playground/src/views/KeycapView.vue` and its suite
- Modify: `packages/vue/src/index.ts`, `apps/playground/src/catalogue.ts`, `routes.ts`,
  `docs/design/README.md`

**Interfaces:**

- Produces:

  ```ts
  defineProps<{ keys: string[] }>(); // ['Ctrl', 'K'] renders two caps with a separator
  ```

  Renders a `<kbd>` per key. No slot for the glyph: a key's text _is_ its name, and a named slot
  would invite an icon where a character belongs.

- [ ] **Step 1: Write the failing test** — one cap per key; the separator between but not after;
      the element is `<kbd>`; a single key draws no separator.
- [ ] **Step 2: Run it, watch it fail** — `pnpm --filter @noix-dev/brix-vue exec vitest run src/components/keycap`
- [ ] **Step 3: Write `Keycap.vue`** — a quiet key face from role tokens only. Its docblock records
      why the keys are a prop rather than a slot, and that the menu's hint class is quiet text rather
      than a key, which is why this exists beside it.
- [ ] **Step 4: Run the test** — expect PASS.
- [ ] **Step 5: Publish it and build its page** — barrel, catalogue entry in the group the other
      small elements sit in, route, and a page with the **required** `form` slot.
- [ ] **Step 6: Re-derive every figure the new family moves** — `pnpm facts`, then `pnpm numbers:check`,
      then fix each sentence it names by **reading the regenerated figure**. The family count moves
      from 49 to 50.
- [ ] **Step 7: The twelve, each to its own log; then commit**

```bash
git add packages/vue/src/components/keycap packages/vue/src/index.ts \
        apps/playground/src/catalogue.ts apps/playground/src/routes.ts \
        apps/playground/src/views/KeycapView.vue apps/playground/src/views/KeycapView.test.ts \
        apps/playground/src/facts.generated.json docs/design/README.md \
        docs/specs/2026-11-25-wave-2-component-catalogue.md
git commit -m "feat(ui): add the keycap this package had nowhere to draw a key"
```

---

### Task 2: The user menu

**Files:** as the File Structure lists for `user-menu`, plus the barrel, catalogue, routes, page and
design record.

**Interfaces:**

- Consumes: `MenuRoot`, `MenuTrigger`, `MenuContent`, `MenuItem`, `MenuSeparator` from `../menu`;
  `RecordAvatar` from `../record-avatar`.
- Produces:

  ```ts
  defineProps<{
    name: string;
    /** The quiet line under the name: a role, an address, a tenant. */
    secondary?: string;
    /** An image for the identity; initials are drawn from `name` when absent. */
    image?: string;
    items: { id: string; label: string; hint?: string; disabled?: boolean }[];
    /** The row for leaving, drawn apart and in the destructive ink. */
    leave?: { id: string; label: string };
  }>();
  defineEmits<{ (e: 'select', id: string): void; (e: 'update:open', open: boolean): void }>();
  ```

  The panel and rows are the published parts, not new ones.

- [ ] **Step 1: Write the failing suite** — the identity renders name, secondary line and either the
      image or initials; the rows render and report their id; the leaving row is drawn apart and in
      the destructive ink; a disabled row reports nothing; **focus is not pulled back to the trigger
      when the person clicks elsewhere on the page** (Review Focus 1); and the keyboard contract the
      menu parts supply — arrow keys, Home, End, focus moved on open — is reachable through this
      family rather than only through the parts.
- [ ] **Step 2: Run it, watch it fail.**
- [ ] **Step 3: Write `UserMenu.vue`** — composing `../menu` and `../record-avatar`, with nothing
      private between. **The avatar is round here, and the docblock names why**: `RecordAvatar.vue:9`
      argues a circle reads as a person's account, and this is a person's account, so it is the one
      case that comment describes. Name the exception; do not restate the comment.
- [ ] **Step 4: Run the suite** — expect PASS.
- [ ] **Step 5: Publish it and build its page** — including the `form` slot and the `openStates` the
      contrast walk drives.
- [ ] **Step 6: Re-derive the figures** — family count 50 to 51.
- [ ] **Step 7: The twelve, each to its own log; then commit.**

---

### Task 3: The notification list

**Files:** as the File Structure lists for `notification-list`, plus the barrel, catalogue, routes,
page and design record.

**Interfaces:**

- Consumes: `PopoverPanel` from `../popover-panel`; `Badge` for the unread count.
- Produces:

  ```ts
  // notifications.ts
  export interface Notification {
    id: string;
    /** Null means unread. One nullable field, never a flag beside a timestamp. */
    readAt: string | null;
  }
  export interface NotificationFilter {
    key: string;
    label: string;
    count?: number;
  }
  ```

  ```ts
  // NotificationList.vue
  defineProps<{
    items: Notification[];
    /** The chips. The family owns the row and the pressed state; the consumer owns the meaning. */
    filters: NotificationFilter[];
    activeFilter: string;
    /** How high the trigger's count may read before it caps: the two sources chose differently. */
    cap?: number;
    loading?: boolean;
  }>();
  defineEmits<{
    (e: 'open', id: string): void;
    (e: 'read', id: string): void;
    (e: 'read-all'): void;
    (e: 'filter', key: string): void;
    (e: 'update:open', open: boolean): void;
  }>();
  defineSlots<{ row?: (props: { item: Notification }) => unknown }>();
  ```

  The row is a slot because the two sources show different things in it. The panel **is** the
  published popover shell.

- [ ] **Step 1: Write the failing suite** — one gesture on an unread row emits **both** `open` and
      `read`, in that order, and does not wait for the mark; a row that is already read emits `open`
      and **not** `read` (Review Focus 2); the chips carry a pressed state and exactly one is active,
      and choosing one emits `filter` while **the component does not filter `items` itself** (Review
      Focus 3); the trigger's count caps at `cap`; the empty state and the loading state each render;
      and `read-all` is reachable and emits once.
- [ ] **Step 2: Run it, watch it fail.**
- [ ] **Step 3: Write `notifications.ts` and `NotificationList.vue`** — composing `../popover-panel`.
      The docblock records: that unread is one nullable field and why; that marking read is a
      consequence of opening, so one click reports two things; that the family owns the chips and not
      the filtering; **and that there is no grouping, with the spec's reason** — neither source groups
      and a day grouping splits a short list along an axis the reader did not choose.
      It also adds the loading affordance **neither source has**, one of which has a test pinning its
      absence.
- [ ] **Step 4: Run the suite** — expect PASS.
- [ ] **Step 5: Publish it and build its page** — the `form` slot, the `openStates`, and a
      demonstration that shows the unread filter with its count.
- [ ] **Step 6: Re-derive the figures** — family count 51 to 52.
- [ ] **Step 7: The twelve, each to its own log; then commit.**

---

### Task 4: The result window

Named for what it is. The product knowledge that produces a result list is 565 lines across three
files in the model; the window that displays it is 367. This family is the second number.

**Files:** as the File Structure lists for `result-window`, plus the barrel, catalogue, routes, page
and design record.

**Interfaces:**

- Consumes: `DialogSurface` from `../dialog`; `Keycap` from task 1; `Input` for the field.
- Produces:

  ```ts
  // results.ts
  export interface ResultRow {
    id: string;
    label: string;
    secondary?: string;
    opens: string;
  }
  export interface ResultSection {
    key: string;
    heading: string;
    rows: ResultRow[];
  }
  ```

  ```ts
  // ResultWindow.vue
  defineProps<{
    open: boolean;
    sections: ResultSection[];
    query: string;
    /** While true, Enter is held: it must not open a row from the previous answer. */
    pending?: boolean;
    failed?: boolean;
  }>();
  defineEmits<{
    (e: 'update:open', open: boolean): void;
    (e: 'update:query', query: string): void;
    (e: 'select', opens: string): void;
  }>();
  ```

  `opens` rather than an index is what the selection is remembered by — see step 1.

- [ ] **Step 1: Write the failing suite** — a section with no rows renders **no heading**; the
      selection survives a change of `sections` by remembering **what the selected row opens**, not
      its index, falling back to the first row when that target is gone; the match is highlighted from
      `query` with the **longest terms first**; **a row that matches only on its secondary line is
      highlighted there too** — the model matches on both and highlights only the label, and this
      package fixes that rather than copying it; **Enter while `pending` opens nothing, and emits the
      selection once `pending` clears** (Review Focus 4); roving selection moves with the arrow keys;
      the empty and failure states render; and **a live region announces the result count, a scope
      change and the failure** (Review Focus 5).
- [ ] **Step 2: Run it, watch it fail.**
- [ ] **Step 3: Write `results.ts` and `ResultWindow.vue`** — on `DialogSurface`, with `described`
      set as that surface requires and `Keycap` for the keyboard hints. The docblock records why the
      family is called a result window rather than a search, with both line counts; why `pending`
      exists and why a callback prop returning a promise was rejected (it is the component reaching
      into the application's transport through a side door); and that the expanded state is derived
      rather than hardcoded, which the model got wrong.
- [ ] **Step 4: Run the suite** — expect PASS.
- [ ] **Step 5: Publish it and build its page** — the `form` slot, the `openStates`, and a
      demonstration with at least one empty section so the no-heading rule is visible.
- [ ] **Step 6: Re-derive the figures** — family count 52 to 53.
- [ ] **Step 7: The twelve, each to its own log; then commit.**
