# Wave 3, slice H — the doors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make this package's menu panel and popover shell reachable by a consumer, and add the sub-menu parts, so the three families of the addendum and wave 3's navigation cascade have something to build on.

**Architecture:** Two directories that exist and are composed by nine of this package's own families are absent from the barrel and from the subpath exports. Publishing them is not a new component but a change of surface — and because `scripts/family-facts.mjs` defines a family structurally as any `./components/<dir>` the barrel exports from, publishing them _creates_ two families, each of which then owes a catalogue entry, a playground page and the gates that follow. The sub-menu parts are genuinely new: the underlying library ships them and nothing in either repository has ever used them.

**Tech Stack:** Vue 3 SFCs, TypeScript, reka-ui 2.12, Tailwind 4, Vitest.

**Spec:** `docs/specs/2026-11-30-wave-3-addendum-shell-parts.md`, section 1. Its parent is `docs/specs/2026-11-30-wave-3-layout-and-navigation.md`.

## The addendum's slices

Slice A of wave 3 has shipped. These continue from H. Only H is planned here.

| Slice | What it is                                                                               | Depends on |
| ----- | ---------------------------------------------------------------------------------------- | ---------- |
| **H** | **The doors: the popover shell and the menu parts published, sub-menus added**           | —          |
| I     | The dropdown family, composed from exactly those parts                                   | H          |
| J     | The unpadded dialog surface, published, and the named size scale on it                   | —          |
| E′    | The off-canvas primitive (slice E of the parent grows to cover it) and the dialog's mode | J          |
| K     | The playground switch strip                                                              | —          |
| L     | The user menu                                                                            | H, K       |
| M     | The notification list                                                                    | H, K       |
| N     | The result window                                                                        | H, J, K    |

K before L, M and N on purpose: those three ship playground pages, and a strip that arrives afterwards would mean reworking them.

## Global Constraints

Copied from the spec and from `CLAUDE.md`; every task's requirements include these.

- English in the repository. Conventional Commits, commitlint-enforced; the header is at most 100 characters **and so is every body line**. Commit when the task says to; **push nothing**.
- Work on `main`, no feature branch, no worktree.
- Every colour comes from a role. No fixed-palette class may enter.
- **No component without tests** (`components:check`). A family without a playground page cannot leave the tree green — this slice creates two families, so that coupling binds twice.
- Application state enters by props and leaves by events (ADR 0017). Icons are slots; this package ships no icon set (ADR 0013).
- The denylist (ADR 0007) binds every file: `pnpm scrub:check` walks the **filesystem**, not the git index. Read `scripts/scrub-check.mjs` for the rule rather than restating it from memory.
- A figure that stands in more than one place is **re-derived from its source**, never carried across. `pnpm numbers:check` enforces this.
- All eleven gates before a task is done: `lint`, `typecheck`, `test`, `format:check`, `components:check`, `facts:check`, `numbers:check`, `scrub:check`, `theme:check`, `commits:check`, `proof`. Capture each exit code on its own line — `pnpm <gate> > log 2>&1; echo "exit=$?"` — because `${PIPESTATUS[0]}` is empty in this shell.

## Review Focus

The five things the spec implies that no task's own tests exercise, most likely to bite first.

1. **The family count moves from 46 to 48, and every derived figure moves with it.** `facts:check` regenerates, `numbers:check` compares against prose in at least `CLAUDE.md`, the wave-2 catalogue spec and the playground's own pages. A task that publishes a door and does not re-derive those counts leaves the tree red for the next task rather than for itself. _Covered by a step in tasks 1 and 2._
2. **The four families that import the menu root and trigger raw from reka-ui.** After task 2 there are two ways to do the same thing: the published wrapper and the raw import those families still use. Either they migrate or the package ships a duplicate surface. _Covered by a step in task 2._
3. **A popover shell positioned against a trigger it does not own.** Inside the five families that compose it, the trigger is a sibling the component controls. A consumer's trigger is not. _Covered by a case in task 1._
4. **A sub-menu opened and closed by keyboard**, including closing the parent while a sub-panel is open, which is where a cascade leaks focus. _Covered by cases in task 3._
5. **The published surface against `portability.test.ts` and `noBundlerGlobals.test.ts`.** Both assert properties of what this package exposes; two new families widen it. _Covered by a step in task 1._

## File Structure

- `packages/vue/src/components/popover-panel/index.ts` — gains nothing, but its comment declaring the directory internal becomes false and must go.
- `packages/vue/src/components/menu/index.ts` — gains the root, the trigger, the radio group and the sub-menu parts.
- `packages/vue/src/components/menu/MenuRoot.vue`, `MenuTrigger.vue`, `MenuSub.vue`, `MenuSubTrigger.vue`, `MenuSubContent.vue`, `MenuCheckboxItem.vue` — new.
- `packages/vue/src/index.ts` — two new export blocks.
- `apps/playground/src/catalogue.ts`, `routes.ts` — two entries each, held by `catalogue.test.ts` and `routes.test.ts` in both directions.
- `apps/playground/src/views/PopoverPanelView.vue`, `MenuView.vue` — new pages.
- `packages/vue/src/components/menu/Menu.test.ts` — **extended, not joined by siblings.**
  `components:check` counts a suite that imports `./<Name>.vue` exactly as it counts one
  named after the component, and this directory already uses that form for its four
  existing parts. New components get cases in that suite.
- `packages/vue/src/components/popover-panel/PopoverPanel.test.ts` — extended.
- The two views' own suites, beside the views.

---

### Task 1: The popover shell becomes a family

The highest-value export in the addendum: five of this package's families compose it, and it answers six of the ten hand-rolls measured in the consuming applications on its own.

**Files:**

- Modify: `packages/vue/src/components/popover-panel/index.ts` (the internality comment)
- Modify: `packages/vue/src/index.ts`
- Modify: `apps/playground/src/catalogue.ts`, `apps/playground/src/routes.ts`
- Create: `apps/playground/src/views/PopoverPanelView.vue`
- Test: `packages/vue/src/components/popover-panel/PopoverPanel.test.ts` (extend), `apps/playground/src/views/PopoverPanelView.test.ts`

**Interfaces:**

- Consumes: nothing.
- Produces: `PopoverPanel` importable from the package barrel. Tasks I, L, M and N compose it.

- [ ] **Step 1: Write the failing case for a consumer's own trigger**

  Review focus 3. The case mounts the panel with a trigger the test owns rather than one a family supplies, and asserts the panel is positioned relative to it. Name the production change that would make it red before you write it: binding the panel to an internal ref instead of the trigger it is given.

- [ ] **Step 2: Run it and watch it fail for that reason**

- [ ] **Step 3: Publish the family**

  Export from `packages/vue/src/index.ts`. Delete the comment in the family's `index.ts` that declares the directory internal — it is the sentence that is now false, and leaving it is how the next reader learns the wrong thing. Keep whatever of it is still true about what the panel is for.

- [ ] **Step 4: Add the catalogue entry and the route**

  Both files, and read `catalogue.test.ts` and `routes.test.ts` first: they hold the two in agreement in both directions, so an entry in one alone goes red.

- [ ] **Step 5: Write the playground page**

  Follow `FamilyPage.vue`'s four named slots. It throws when `form` is missing or the family's facts are absent, so a page that renders at all is already most of the way to correct.

- [ ] **Step 6: Re-derive every count the new family moves**

  `pnpm facts:check` then `pnpm numbers:check`. Derive the family count from the file rather than adding one to 46, and move every prose figure that disagrees — in `CLAUDE.md`, in `docs/specs/2026-11-25-wave-2-component-catalogue.md`, and anywhere else the gate names. Never adjust a number by arithmetic from another number.

- [ ] **Step 7: Check the two surface tests**

  Run `packages/vue/src/portability.test.ts` and `noBundlerGlobals.test.ts`. If either fails, it is telling you something true about the wider surface; fix the cause, not the test.

- [ ] **Step 8: All eleven gates, then commit**

```bash
git add packages/vue/src/components/popover-panel packages/vue/src/index.ts apps/playground/src
git commit -m "feat(ui): publish the popover shell five families already compose"
```

---

### Task 2: The menu parts become a family, root and trigger included

**Files:**

- Create: `packages/vue/src/components/menu/MenuRoot.vue`, `MenuTrigger.vue` and their tests
- Modify: `packages/vue/src/components/menu/index.ts`, `packages/vue/src/index.ts`
- Modify: the four families that import the root and trigger raw — `row-actions/RowActions.vue`, `split-button/SplitButton.vue`, `pagination/Pagination.vue`, `data-table/SortableHead.vue`
- Modify: `apps/playground/src/catalogue.ts`, `routes.ts`
- Create: `apps/playground/src/views/MenuView.vue` and its test

**Interfaces:**

- Consumes: nothing from task 1.
- Produces: `MenuRoot`, `MenuTrigger`, `MenuContent`, `MenuItem`, `MenuRadioItem`, `MenuRadioGroup`, `MenuSeparator` and `menuItemHintClass` from the barrel. Task 3 adds the sub-menu parts to the same family; task I composes all of it.

**The decision this task carries, so you do not have to weigh it:** the root and the trigger are **wrapped, thinly, not re-exported from the underlying library.** A consumer importing a third-party component out of this package's barrel is reading that library's documentation rather than this one's, and the package stops owning its own surface the moment it does that. The cost is two components that add no styling and no behaviour, and that cost is accepted. The upstream's habit of re-exporting bare primitives is a workaround it was forced into by exactly the closed door this slice opens — it is the evidence, not the model.

- [ ] **Step 1: Write the failing case for composing from outside**

  A test that composes a menu the way a consumer would — root, trigger, content, item — importing only from the package barrel. It fails today because the barrel has none of them. Name the production change that makes it red once it passes: removing any one export.

- [ ] **Step 2: Run it and watch it fail with an import error, not a render error**

  A render error here would mean the test is reaching inside the package rather than through its door.

- [ ] **Step 3: Write the two wrappers**

  `MenuRoot.vue` and `MenuTrigger.vue` over the library's root and trigger. Renderless and structural: no styling, no behaviour, a docblock each saying what it is and why it exists as a wrapper. Follow `MenuContent.vue` for shape.

- [ ] **Step 4: Export the family**

  From the family's `index.ts` and from the barrel. Include the radio group — `MenuRadioItem` is uncomposable without it.

- [ ] **Step 5: Migrate the four raw importers**

  Review focus 2. Each currently imports the root and trigger straight from the library; they now use the wrappers. This changes no behaviour, so **run each family's own suite before and after and report both** — an unchanged suite is the evidence, and a changed one is a finding.

- [ ] **Step 6: Catalogue entry, route and the playground page**

  As task 1's steps 4 and 5. The page shows the parts separately, because that is what publishing them claims.

- [ ] **Step 7: Re-derive the counts, as task 1's step 6**

- [ ] **Step 8: All eleven gates, then commit**

  Two commits if the migration is cleaner apart: the publication, then the migration.

---

### Task 3: Sub-menus

New parts, needed twice — by task I's dropdown and by the parent spec's three-level navigation cascade, which the owner approved.

**Files:**

- Create: `packages/vue/src/components/menu/MenuSub.vue`, `MenuSubTrigger.vue`, `MenuSubContent.vue`, `MenuCheckboxItem.vue` and their tests
- Modify: `packages/vue/src/components/menu/index.ts`, `packages/vue/src/index.ts`
- Modify: `apps/playground/src/views/MenuView.vue` and its test

**Interfaces:**

- Consumes: the menu family from task 2.
- Produces: the cascade the navigation slice composes rather than hand-rolls.

- [ ] **Step 1: Write the failing keyboard cases**

  Review focus 4, and these are the task's substance rather than its garnish:
  - A sub-panel opens from its trigger by keyboard and the focus lands in it.
  - Closing it returns focus to its trigger, not to the root.
  - **Closing the parent while a sub-panel is open closes both**, and the focus goes to whatever opened the root.

  For each, name the production change that makes it red before writing it.

- [ ] **Step 2: Run them and watch each fail for its own reason**

  Three cases, three distinct failures. A single shared failure means they are testing one thing.

- [ ] **Step 3: Write the four components**

  Over the library's sub-menu parts, which exist and which nothing in either repository has used — so there is no in-house precedent to copy and the library's own behaviour is the reference. Follow `MenuContent.vue` and `MenuItem.vue` for this package's conventions.

- [ ] **Step 4: Run the cases and watch them pass**

- [ ] **Step 5: Add the cascade to the playground page**

  Three levels, because that is the depth the parent spec approved and the depth the indent clamp is written for.

- [ ] **Step 6: All eleven gates, then commit**

---

## Self-review

Run against the spec with fresh eyes before dispatching anything.

**Spec coverage.** Section 1 of the addendum asks for the panel, the row, the separator, the radio row _and its group_, the root, the trigger, the popover shell and the sub-menu parts, each reachable by a consumer, each a family with a catalogue entry and a page. Task 1 covers the shell. Task 2 covers the panel, row, separator, radio row, group, root and trigger. Task 3 covers the sub-menu parts and the checkable row. Nothing in section 1 is unassigned.

**Steps.** Each step leaves exactly one reasonable thing to write. No step says "handle edge cases"; the three keyboard behaviours in task 3 are named individually rather than as "keyboard support", because "keyboard support" is the line that decides nothing.

**Type consistency.** The names in task 2's Interfaces block are the names task 3 extends and task I imports: `MenuRoot`, `MenuTrigger`, `MenuContent`, `MenuItem`, `MenuRadioItem`, `MenuRadioGroup`, `MenuSeparator`, then `MenuSub`, `MenuSubTrigger`, `MenuSubContent`, `MenuCheckboxItem`. One prefix, no synonyms.

**Review Focus.** Five items, each assigned to a task that owns the code: 1 → tasks 1 and 2 step 6; 2 → task 2 step 5; 3 → task 1 step 1; 4 → task 3 step 1; 5 → task 1 step 7.

**Proportion.** The spec's section 1 is some twenty lines; this plan is longer, which is right here because the decisions it carries — wrap rather than re-export, migrate the four raw importers, re-derive rather than increment — are not in the spec and cannot be reconstructed from it. There is no component body in this document.
