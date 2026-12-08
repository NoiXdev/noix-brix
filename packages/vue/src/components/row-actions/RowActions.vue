<script setup lang="ts">
import { useUiLabels } from '../../labels';
import { computed, onBeforeUnmount, ref, useAttrs, useId, watch, withModifiers } from 'vue';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import { claimRowMenu, type RowAction } from './rowActions';

// The attributes are bound by hand: the row's own contextmenu handler goes behind a consumer's.
defineOptions({ inheritAttrs: false });

/**
 * One row of a listing, with its actions. Every listing row exposes them twice and from the
 * same `actions` array: a right-click anywhere on the row opens the menu at the cursor, and a
 * visible kebab at the row's end opens it under itself, for the pointer that does not
 * right-click and for the keyboard.
 *
 * **It composes the package's `menu/` family**, which the split button and the
 * pager already use, and builds no positioning of its own. The source drew a `position: fixed`
 * panel and did its own edge arithmetic; the open menu here is the family's `MenuRoot`,
 * controlled, with one difference between the two paths: a right-click hands the panel a
 * virtual reference (a zero-size rectangle at the cursor) through reka's `reference` prop, the
 * kebab path leaves the panel anchored to the kebab. Both then take the same floating-ui
 * collision logic, which flips a panel that would leave the window and shifts one that is too
 * wide. That covers *where* the panel goes and nothing about how tall it is: flip and shift
 * move a panel, and neither can make one shorter than its rows, so a menu with more actions
 * than the window has room for is capped by `menu/menuClasses.ts` and scrolls — not by this
 * file, but not by collision handling either. An earlier revision of this paragraph claimed
 * height was covered too, and that sentence is why a panel with no cap at all shipped.
 * (`ContextMenuRoot` would also open at a cursor, but it is a second root with a second set of
 * items; one root and one `actions` loop is what makes the two paths the same menu.)
 *
 * KEYBOARD. The kebab is a tab stop; ArrowDown, Enter or Space opens the menu with focus on
 * the first enabled action; the arrow keys move between actions and **stop at the ends** (the
 * source wrapped, but a menu is the listbox shape in CLAUDE.md's "Keyboard ends" and this
 * package's other menus clamp; wrapping is not kept by being asked for by nobody); Enter or
 * Space chooses; Escape closes and returns focus to the kebab. No action is a tab stop (every
 * row is `tabindex=-1`) and Tab is held inside the open menu, which is reka's modal menu, so
 * the arrow keys are the only way between rows. A disabled action stays on the page, for its
 * hint, and is never focused.
 *
 * THE HINT is drawn on the row, beside the label, and referenced by `aria-describedby`. It was
 * a `title` attribute, and a `title` on a row reka marks `aria-disabled` and skips in arrow
 * navigation is a reason only a pointer can read — on exactly the rows whose reason matters
 * most, since `rowActions.ts` documents the hint as saying *why* an action is disabled. That is
 * the same defect as the two unnamed pager arrows this family's slice found: information
 * present for one input modality only.
 *
 * KNOWN DEPARTURE: with a menu open, a right-click on another row only closes it (the modal
 * menu sets `pointer-events: none` on the body, so the row never sees the event); the source
 * switched in one gesture. Changing the `modal` setting is standing in the fix's way: see
 * `docs/design/README.md`, "Row actions".
 *
 * Opening one row's menu closes any other row's. Scrolling closes it: the panel is fixed to
 * the window and would stay where it opened while its row moved away under it. The one
 * exception is the panel's own scroll, which is how a capped long menu is read at all.
 *
 * COLOUR. The panel is `--popover`, the same as the other menus. `danger` is the destructive
 * ink (`menu/menuClasses.ts` holds the rest), where the source named a fixed red. A highlighted
 * danger row takes the ordinary highlighted ink, because the destructive one measures 4.495 on
 * the highlight wash in kingfisher light. The kebab is
 * `muted-foreground` at rest and carries the control-state recipe's focus ring.
 *
 * The kebab's glyph is the character the source drew. The package has no glyph of its own for
 * it and a character is faithful, but the site is a named slot, `kebab-icon`, so a consumer
 * can replace it. Its accessible name is `menuLabel`, falling back to the contract's
 * `moreActions`.
 *
 * The row itself carries `data-slot="row-actions"` and the kebab is its direct child button,
 * which are the hooks `density.css` reaches for inside a table cell.
 */
const props = withDefaults(
    defineProps<{
        /**
         * The row's actions, in order: each a label and a handler, optionally with a hint, danger
         * ink or disabled. They fill both the kebab menu and the right-click menu.
         */
        actions: RowAction[];
        /** The kebab's `data-testid`. */
        kebabTestid?: string;
        /** Accessible name of the kebab, which has no text of its own. Defaults to the contract's `moreActions`. */
        menuLabel?: string;
    }>(),
    { kebabTestid: 'kebab', menuLabel: undefined },
);

defineSlots<{
    /** The row's own content, at the left of the kebab. */
    default?: () => unknown;
    /** The character on the kebab. Defaults to `⋮`. */
    'kebab-icon'?: () => unknown;
}>();

const labels = useUiLabels();

const open = ref(false);
/** Where a right-click happened; `null` when the menu belongs to the kebab. */
const point = ref<{ x: number; y: number } | null>(null);
/** This instance's prefix for hint ids, so two rows on a page never share one. */
const uid = useId();

// A zero-size rectangle at the cursor, which is all floating-ui asks of a reference.
const reference = computed(() => {
    const at = point.value;
    if (at === null) {
        return undefined;
    }
    return {
        getBoundingClientRect: () =>
            ({
                x: at.x,
                y: at.y,
                left: at.x,
                right: at.x,
                top: at.y,
                bottom: at.y,
                width: 0,
                height: 0,
                toJSON: () => ({}),
            }) as DOMRect,
    };
});

function openAtPointer(event: MouseEvent): void {
    point.value = { x: event.clientX, y: event.clientY };
    open.value = true;
}

const attrs = useAttrs();
// `.prevent` is the browser's own menu being kept away, and it is this part's, not a veto.
const ownContextmenu: Listener = withModifiers(
    (event: Event) => openAtPointer(event as MouseEvent),
    ['prevent'],
);

// Reka's own toggles (the kebab, Escape, an outside press, a chosen row) come through here,
// and none of them has a cursor.
function onUpdateOpen(next: boolean): void {
    if (next) {
        point.value = null;
    }
    open.value = next;
}

// Reka's default focuses the panel itself on a pointer open and the first row on a key open.
// The source put focus on the first action either way, and a right-click that leaves nothing
// focused is a menu a keyboard user has to find first.
function focusFirstAction(event: Event): void {
    event.preventDefault();
    const panel = event.target as HTMLElement | null;
    const first = panel?.querySelector<HTMLElement>('[role="menuitem"]:not([data-disabled])');
    (first ?? panel)?.focus({ preventScroll: true });
}

function closeMenu(): void {
    open.value = false;
}

/**
 * A scroll anywhere but inside the panel closes the menu, because the panel is fixed to the
 * window and its row would move away under it. The panel's **own** scroll is the exception and
 * not a nicety: a menu longer than the window caps its height and scrolls inside that cap
 * (`menu/menuClasses.ts`), and the capture listener below sees that scroll like any other — so
 * without this guard the first ArrowDown past the cap closes the menu, and the rows the cap
 * exists to reach are unreachable again by a second route. Measured in a browser: a 24-action
 * menu in a 520px window scrolls 842px of rows inside a 245px panel, and every scroll of it
 * dismissed the menu until this check was added.
 */
function onScrollAnywhere(event: Event): void {
    const target = event.target;
    if (target instanceof Element && target.closest('[data-slot="menu-content"]') !== null) {
        return;
    }
    closeMenu();
}

let release: (() => void) | undefined;
watch(open, (isOpen) => {
    release?.();
    release = undefined;
    if (isOpen) {
        release = claimRowMenu(closeMenu);
        // Capture: a scroll inside any box (a table's own) does not bubble.
        window.addEventListener('scroll', onScrollAnywhere, true);
    } else {
        window.removeEventListener('scroll', onScrollAnywhere, true);
    }
});

onBeforeUnmount(() => {
    release?.();
    window.removeEventListener('scroll', onScrollAnywhere, true);
});

function itemClass(action: RowAction): string | undefined {
    if (action.disabled === true) {
        // Nothing. A disabled row is the shared recipe's `opacity-50` over
        // `--popover-foreground` and no more: an earlier revision added `text-muted-foreground`
        // on top of that opacity, which halved the label against the panel — 1.96-2.92 where the
        // shared form reads 3.33-5.12, in the six theme/mode pairs. Both are WCAG-exempt, so no
        // gate saw it, and `portability.test.ts` cannot: it checks the opacity token, not an ink
        // change. A disabled row in one menu reading as a different kind of unavailable from a
        // disabled row in the next is exactly what the recipe exists to prevent.
        //
        // `cursor-not-allowed` and `data-disabled:pointer-events-auto` went with it: both were
        // there so a `title` tooltip could be hovered, and the reason is now on the row itself.
        return undefined;
    }
    // The destructive ink is the row's resting ink only. Highlighted, the row takes the shared
    // `accent-foreground` (12.80 to 16.42): `--destructive` on the `--accent` wash is **4.495**
    // in kingfisher light, under the 4.5 a 12.5px label needs (it is 4.64 to 5.76 in the other
    // five pairs, and 4.90 to 6.86 on the popover at rest).
    return action.danger === true ? 'text-destructive' : undefined;
}

/**
 * The quiet text beside a label, for an action that carries a hint. On an enabled row it is the
 * package's hint ink. On a **disabled** row it is the row's own ink at the row's own fade and
 * nothing more, for the reason the disabled row above takes no ink of its own: the row is
 * already at `opacity-50`, and the quiet ink underneath that fade measures 1.96-2.92 against the
 * panel where the row's own reads 3.33-5.12. The reason an action is unavailable is the last
 * thing to dim twice.
 */
function hintClass(action: RowAction): string {
    return action.disabled === true ? 'text-[11px]' : menuItemHintClass;
}

/** A hint's own id, so the row can point `aria-describedby` at it. */
function hintId(index: number): string {
    return `${uid}-hint-${index}`;
}
</script>

<template>
    <div
        data-slot="row-actions"
        class="border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0"
        v-bind="consumerFirst(attrs, { onContextmenu: ownContextmenu })"
    >
        <slot />
        <MenuRoot :open="open" @update:open="onUpdateOpen">
            <MenuTrigger as-child>
                <button
                    type="button"
                    :data-testid="props.kebabTestid"
                    :aria-label="props.menuLabel ?? labels.moreActions"
                    class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                >
                    <slot name="kebab-icon">⋮</slot>
                </button>
            </MenuTrigger>
            <MenuContent
                :reference="reference"
                :align="reference === undefined ? 'end' : 'start'"
                class="min-w-36"
                @open-auto-focus="focusFirstAction"
            >
                <MenuItem
                    v-for="(action, index) in props.actions"
                    :key="action.testid ?? index"
                    :data-testid="action.testid"
                    :disabled="action.disabled === true"
                    :aria-describedby="action.hint === undefined ? undefined : hintId(index)"
                    :class="itemClass(action)"
                    @select="action.handler()"
                >
                    <span>{{ action.label }}</span>
                    <span
                        v-if="action.hint !== undefined"
                        :id="hintId(index)"
                        :class="hintClass(action)"
                        >{{ action.hint }}</span
                    >
                </MenuItem>
            </MenuContent>
        </MenuRoot>
    </div>
</template>
