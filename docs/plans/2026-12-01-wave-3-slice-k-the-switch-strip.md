# Wave 3, slice K — the switch strip Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the playground one shared control for exposing a prop as an operable switch, and
derive — rather than assert — which props are not yet exercised anywhere.

**Architecture:** The playground's scaffolding is already shared: every page runs through one
family-page component with four named slots. The switches are not: pages hand-roll their own rows
of buttons, and no two are alike. This slice adds the strip and migrates the rows it replaces.

It does **not** close the prop gaps. The spec's section 9 counts them — "330 props across the 46
families, 246 already exercised, 84 never set to a non-default value, of which 26 are real gaps,
15 families already complete" — and **every one of those figures measures a tree that no longer
exists**: the repository is at 49 families, three of them added after that pass, one of them in
this same wave. A figure that stands in more than one place is re-derived from its source, and
this one has to be derived from a script rather than restated, or the next three families will
age it again. So the census comes first, as code, and the gap-closing becomes its own slice once
the census has produced a number.

**Tech Stack:** Vue 3 SFCs, TypeScript, Node (the scripts are plain `.mjs`), Vitest, `node --test`.

**Spec:** `docs/specs/2026-11-30-wave-3-addendum-shell-parts.md`, section 9.

## What recon established before this plan was written

Measured on this head, not taken from the spec:

- **The spec's census is stale by construction.** It counts 46 families; `facts.generated.json`
  holds 49.
- **"Ten pages hand-roll a button row" does not survive its obvious markers.** `aria-pressed`
  appears in four view files, one of those a test selector. The idiom a hand-rolled selected-state
  row actually uses — a `Button` whose `variant` is bound to a comparison — appears in **two**
  pages across **three** rows. Three markers, three different answers: the population needs
  defining in code, not grepping.
- **One of the spec's two extra findings is confirmed exactly.** `SelectItem.vue:5` imports
  `SelectItemText` **from `reka-ui`** and renders that at `:42`, while the package publishes its
  own `SelectItemText.vue` from `select/index.ts` and from the package barrel. The published
  wrapper is rendered by nothing: dead public API.
- **The other one is not identifiable by grep.** The spec says a family's size enumeration draws
  two of its eight declared steps. `Button` declares nine, and a coarse search over `size="…"`
  mixes several families' props together. Which family it is comes out of the census.

## Non-goals

- **The 26 gaps are not closed here.** They are not even counted here as a target; the census
  reports what it finds and the next slice decides what to do about it.
- **No new published component.** The strip lives in `apps/playground`, not in `packages/vue`.
- **No change to `FamilyPage`'s four slots.** The strip goes inside a section, not beside them.
- **The 23 families that declare named slots and fill none on their page** are out of scope and
  the spec says so; this slice must not quietly start on them.

## Global Constraints

- English in the repository. Conventional Commits, commitlint-enforced; the header is at most 100
  characters **and so is every body line**. Commit when the task says to; **push nothing.**
- Work on `main`, no feature branch, no worktree.
- Every colour comes from a role. No fixed-palette class may enter.
- **No component without tests** (`components:check`) — note the strip is a playground component,
  so it is covered by the playground's own suite rather than that gate.
- Icons are slots (ADR 0013); application state enters by props, never a bundler global (ADR 0017).
- The denylist (ADR 0007) binds every file: `pnpm scrub:check` walks the **filesystem**, not the
  git index, `.superpowers/` included. Read `scripts/scrub-check.mjs` for the rule rather than
  restating it. **If it blocks you, name the file and the line and the gate — never the token.**
- **A figure that stands in more than one place is re-derived from its source.** `pnpm facts`
  first, then `pnpm numbers:check`, then sum the regenerated file yourself. The total stands at
  45,374; do not add a delta. Any prettier pass can move it.
- **A test must be able to fail.** Name the production change that would redden each assertion, and
  for anything load-bearing **run** the mutation rather than naming it.
- Twelve things are worth running: `lint`, `typecheck`, `test`, `format:check`, `components:check`,
  `facts:check`, `numbers:check`, `scrub:check`, `theme:check`, `commits:check`, `proof`, and
  `pnpm build`. CI runs eight — `facts:check`, `proof` and `build` never run there. Capture each
  exit code on its own line **to its own log file**; a shared log has twice cost this project the
  output of the failure it needed.
- `proof` installs about twenty registry packages into a throwaway application. A red whose own log
  says "install failed" is most likely the network: the script keeps the application and names the
  path, so re-run the install there and report what you found rather than assuming.

## Further corrections to this plan, after the whole-branch review (2026-12-01)

Three more defects in this document, recorded rather than rewritten. With the three from the
earlier correction section, that is six.

4. **A Global Constraint pinned a figure that a task in this same plan had to move.** It says "The
   total stands at 45,374; do not add a delta", and task 3's required test necessarily moved the
   select family's line count and the total to 45,390. It was handled correctly — re-derived,
   `numbers:check` green, the one tracked place updated — but the constraint should have said
   "re-derive from `pnpm facts`" and named no figure. **This plan reproduced the exact defect it was
   written to end.**
5. **The strip's Interfaces block invented a second vocabulary for a published type.** It specifies
   `options: { id: string; label: string }[]` while the package already publishes
   `SegmentedOption { value, label, disabled? }` from both barrels. The cost is a computed that
   exists only to rename `id` to `value`, a second shape every call site builds, a per-option
   `disabled` unreachable through the strip, and the plain `string` id that forces four `as` casts
   at the call sites — in the same plan whose Review Focus pushed toward `SegmentedChoice`. The
   implementer followed the plan faithfully; the shape was mine.
6. **Three tasks share no file, and that was the wrong test for whether they belong together.** The
   pre-flight scan asked whether any pair shares a file and found none, so the slice proceeded as
   three independents. They share something a file-overlap scan cannot see: **a measurement and a
   figure**. Two costs followed — the false Global Constraint above, and a task that moved page
   markup into a directory the previous task's instrument does not read. What bundled them was spec
   section 9, and the plan inherited that bundling without saying so.

## Review Focus

1. **A census that counts the wrong population is worse than none**, because it will be quoted.
   Whatever the script counts, its definition must be readable from its own output: which files it
   walked, what it treated as a prop, and what it treated as "exercised". _Covered by steps in
   task 1._
2. **`defineProps` is not one shape.** This repository uses a type literal, `withDefaults` around
   one, and imported prop types from the underlying library (`useForwardProps`). A script that
   reads only the first silently undercounts the families that forward. _Covered by a case in
   task 1._
3. **A prop set only in a test is not exercised on a page**, and a prop set only to its own default
   is not exercised either. Both are easy to count wrongly in the generous direction. _Covered by
   cases in task 1._
4. **The strip replaces rows that differ in behaviour, not only in looks.** One of the three known
   rows opens a dialog per step; another switches an open panel's position without closing it.
   A strip that only models "pick one of n" cannot express the first. _Covered by a step in task 2._
5. **A page is the component reference.** Five `aria-pressed` buttons for a one-of-five choice,
   beside a package that ships `SegmentedChoice`, teaches the wrong pattern — and "two mechanisms
   for one job" is this wave's own anti-goal. The strip's own markup is the answer to that, and it
   is why the dialog page's switch was parked for this slice. _Covered by a step in task 2._

## File Structure

- `scripts/prop-census.mjs` — new. Walks the published families and the playground's views and
  reports, per family, the props it declares and which of them a page sets to a non-default value.
- `scripts/prop-census.test.mjs` — new, beside it, in the shape `scripts/family-facts.test.mjs`
  uses: fixtures for the shapes, plus an assertion over the real tree.
- `package.json` — a `census` script, reporting only. **Not** a gate: it is an instrument, and
  making it a gate before anyone has read its output would freeze whatever it counts today.
- `apps/playground/src/components/SwitchStrip.vue` — new, with its suite beside it.
- `apps/playground/src/views/DialogView.vue`, `JobsView.vue` — the hand-rolled rows the recon found,
  migrated.
- `docs/design/README.md` — the strip's entry, in that file's existing shape.

---

### Task 1: The census, as code

**Files:**

- Create: `scripts/prop-census.mjs`, `scripts/prop-census.test.mjs`
- Modify: `package.json`

**Interfaces:**

- Produces:

  ```js
  /** @returns {Record<string, {declared: string[], exercised: string[], unexercised: string[]}>} */
  export function propCensus(root);
  ```

  Keyed by family, as `family-facts.mjs` keys its own output, so the two can be read side by side.
  The module prints a summary when run directly and exits 0 either way — it reports, it does not
  judge.

- [ ] **Step 1: Write the failing tests**

In `scripts/prop-census.test.mjs`, against fixtures under `scripts/fixtures/`:

```js
// a plain type-literal defineProps
// a withDefaults(defineProps<…>()) wrapper
// a family that forwards an imported prop type through useForwardProps
// a prop set on a page, counted as exercised
// a prop set only in a test file, NOT counted
// a prop set to the same value as its own default, NOT counted
// a family with no page, reported rather than skipped
```

Then one assertion over the real tree: every key the census reports is a key `facts.generated.json`
also holds, so the two instruments agree about what a family is.

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test scripts/prop-census.test.mjs`
Expected: FAIL — the module does not exist.

- [ ] **Step 3: Write `scripts/prop-census.mjs`**

The interface above. Its docblock states, in its own words, the three definitions a reader needs:
what it treats as a declared prop and which `defineProps` shapes it understands; what counts as
exercised and why a test does not; and what it does with a family whose page it cannot find.

Where a shape defeats it, it reports that family as **unknown** rather than as zero — a census that
cannot read a family must say so, not count it as complete.

- [ ] **Step 4: Run the tests**

Run: `node --test scripts/prop-census.test.mjs` — Expected: PASS.

- [ ] **Step 5: Run it over the tree and record what it found**

Run `pnpm census` and put its summary in the task report: the family count it walked, the totals,
and the families it could not read. **Those are the numbers the next slice is scoped from**, so
they belong in the report rather than in prose anywhere else.

Then answer the spec's second extra finding from the output rather than by searching: which family
declares a size enumeration whose steps a page mostly does not draw.

- [ ] **Step 6: The twelve, each to its own log; then commit**

```bash
git add scripts/prop-census.mjs scripts/prop-census.test.mjs package.json
git commit -m "build: derive the playground's prop census instead of asserting it"
```

---

### Task 2: The strip

**Files:**

- Create: `apps/playground/src/components/SwitchStrip.vue`, `SwitchStrip.test.ts`
- Modify: `apps/playground/src/views/DialogView.vue`, `apps/playground/src/views/JobsView.vue`
- Modify: `docs/design/README.md`

**Interfaces:**

- Consumes: nothing from task 1 — the census reports, it does not gate.
- Produces:

  ```ts
  defineProps<{
    /** The prop this strip operates, for the label and the test ids. */
    name: string;
    /** One entry per value; `label` is what a reader sees. */
    options: { id: string; label: string }[];
    /** The chosen entry's id, when the strip picks one of n. */
    modelValue?: string;
    /** A strip whose entries each do something instead of selecting: no pressed state. */
    action?: boolean;
  }>();
  defineEmits<{ (e: 'update:modelValue', id: string): void; (e: 'pick', id: string): void }>();
  ```

  `action` is what Review Focus 4 demands: the dialog page's size row opens a dialog per step and
  selects nothing, so a strip that only models selection cannot replace it.

- [ ] **Step 1: Write the failing tests**

Cases: a selecting strip marks exactly one entry pressed and emits the chosen id; an `action` strip
marks none pressed and emits `pick`; the test ids are derived from `name` so two strips on a page
cannot collide; and the keyboard reaches every entry.

Decide, and say in the report which you chose and why: whether a selecting strip is a group of
`aria-pressed` buttons or a `radiogroup`. Review Focus 5 is the reason this is not a free choice —
a one-of-n choice is not a set of independent toggles, and the package ships `SegmentedChoice` for
exactly this shape. If you use `SegmentedChoice`, say what it cost; if you do not, say why it does
not fit.

- [ ] **Step 2: Run them to verify they fail** — Expected: FAIL, no component.

- [ ] **Step 3: Write `SwitchStrip.vue`** — the interface above, following the playground's own
      component conventions.

- [ ] **Step 4: Run the tests** — Expected: PASS.

- [ ] **Step 5: Migrate the three rows the recon found**

`DialogView.vue`'s size row (an `action` strip) and its edge switch (a selecting one), and
`JobsView.vue`'s two rows. Each page's existing suite runs **unedited first**; only a case that
goes red _because_ it asserted on the old markup may then be rewritten, and the report says which.

- [ ] **Step 6: Record it** — `docs/design/README.md` gains the strip's entry.

- [ ] **Step 7: The twelve, each to its own log; then commit**

```bash
git add apps/playground/src/components/SwitchStrip.vue \
        apps/playground/src/components/SwitchStrip.test.ts \
        apps/playground/src/views/DialogView.vue apps/playground/src/views/JobsView.vue \
        apps/playground/src/views/DialogView.test.ts docs/design/README.md \
        apps/playground/src/facts.generated.json
git commit -m "feat(playground): one switch strip for a prop a page wants operable"
```

---

### Task 3: The dead wrapper

Small, independent, and verified in recon rather than taken from the spec.

**Files:**

- Modify: `packages/vue/src/components/select/SelectItem.vue` **or**
  `packages/vue/src/components/select/index.ts` and `packages/vue/src/index.ts` — whichever the ruling
  below resolves to.
- Test: `packages/vue/src/components/select/Select.test.ts`

- [ ] **Step 1: Establish which way round it goes**

`SelectItem.vue:5` imports `SelectItemText` from `reka-ui` and renders it at `:42`; the package
publishes its own `SelectItemText.vue` from both barrels. Either the wrapper is rendered and the
raw import goes, or the wrapper is withdrawn from the public surface. **Read the wrapper first**:
if it adds anything — a class, a slot, a data attribute — it is meant to be rendered and the import
is the defect. If it adds nothing over the library's, it is dead and goes.

Say which you found and implement that one. Do not do both.

- [ ] **Step 2: Write the failing test** — a case that reddens if the chosen direction regresses:
      either that a rendered item carries what the wrapper adds, or that the barrel no longer
      exports a component nothing renders.

- [ ] **Step 3: Run it, implement, run it again.**

- [ ] **Step 4: The twelve, each to its own log; then commit**

```bash
git add packages/vue/src/components/select packages/vue/src/index.ts \
        apps/playground/src/facts.generated.json \
        docs/specs/2026-11-25-wave-2-component-catalogue.md
git commit -m "fix(ui): render the select's own item-text wrapper, or withdraw it"
```
