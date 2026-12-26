<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { keepsBrowserMenu, registerMenuTarget } from '@noix-dev/brix-core';
import { onBeforeUnmount, onMounted, ref, useAttrs } from 'vue';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import RowActionsMenu from './RowActionsMenu.vue';
import type { RowMenuAction } from './rowActions';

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
 * present for one input modality only. A hinted row is named by its label alone
 * (`aria-labelledby`), so the hint is its description and is not read a second time in its name.
 *
 * THE SECOND RIGHT-CLICK. With a menu open, a right-click on another row switches to that row's
 * menu in one gesture, at the new point, and a right-click on the same row moves its menu there.
 * The modal menu sets `pointer-events: none` on the body, so the row never hears that press; the
 * row is registered as a menu target instead (`@noix-dev/brix-core`'s `registerMenuTarget`), and a
 * capture listener on the document, there only while a menu is open, finds the target under the
 * pointer among the targets of the topmost layer (a dialog's, when the menu was opened in one), so
 * a row behind a dialog's scrim stays inert: it asks the browser what it draws at the point, with
 * that layer live for the one call, so a toolbar, a sticky header or a row scrolled out of view is
 * never mistaken for the row behind it. The menu keeps its modal lock. That
 * listener runs ahead of a consumer's `contextmenu` handler and ignores its prevented default.
 *
 * THE BROWSER'S MENU. A right-click on a link, an image or a field inside the row, or one whose
 * press went down inside a text selection that was there before it, keeps the browser's own menu
 * ("Open link in new tab", "Copy") and opens nothing (`keepsBrowserMenu`); everywhere else in
 * the row, a word a right-click selects on its own included, it opens the row's menu. A long press on a
 * touch screen is the browser's `contextmenu` where the platform raises one, so it opens the same
 * menu; where it raises none (iOS Safari), the kebab is the way in.
 *
 * Opening one row's menu closes any other row's. A scroll that moves the row closes it, the
 * page's or a box that holds the row: the panel is fixed to the window and would stay where it
 * opened while its row moved away under it. Any other scroll leaves it open: the panel's own,
 * which is how a capped long menu is read at all, and a box beside the row, such as a focused
 * field that resets its own scroll as the right-click takes its focus (`scrollClosesRowMenu`).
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
 * `moreActions`. `kebab-tooltip` shows that name in a tooltip on hover and on keyboard focus;
 * the tooltip then names the kebab (`Tooltip as="label"`) in place of its `aria-label`, so the
 * name is read once. Without it the row is drawn as it was.
 *
 * The row itself carries `data-slot="row-actions"` and the kebab is its direct child button,
 * which are the hooks `density.css` reaches for inside a table cell.
 *
 * LINK ACTIONS. An action with an `href` (`RowLinkAction`) is a link row: the same menu row over
 * a real anchor, routed through the application's link door (`createLinkDoor`), else its
 * registered `RouterLink`, for an in-app path and left to the browser otherwise (a new tab, a download, another site, a modified press).
 *
 * The kebab and the panel are `RowActionsMenu.vue`, the family's private menu half, which a data
 * table composes in its own rows; this component is that menu inside a list row.
 */
const props = withDefaults(
    defineProps<
        {
            /**
             * The row's actions, in order: each a label and a handler, or a label and an `href` (a
             * `RowLinkAction`), optionally with a hint, danger ink or disabled. They fill both the
             * kebab menu and the right-click menu.
             */
            actions: RowMenuAction[];
            /** The kebab's `data-testid`. */
            kebabTestid?: string;
            /** Accessible name of the kebab, which has no text of its own. Defaults to the contract's `moreActions`. */
            menuLabel?: string;
            /** Shows the kebab's name in a tooltip on hover and on keyboard focus, as its name. */
            kebabTooltip?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { kebabTestid: 'kebab', menuLabel: undefined, kebabTooltip: false },
);

defineSlots<{
    /** The row's own content, at the left of the kebab. */
    default?: () => unknown;
    /** The character on the kebab. Defaults to `⋮`. */
    'kebab-icon'?: () => unknown;
}>();

const open = ref(false);
/** Where a right-click happened; `null` when the menu belongs to the kebab. */
const point = ref<{ x: number; y: number } | null>(null);

function openAt(at: { x: number; y: number }): void {
    point.value = at;
    open.value = true;
}

const attrs = useAttrs();
const rowEl = ref<HTMLElement | null>(null);
/** The row, whose scroll containers close its menu (a scroll inside or beside it does not). */
function scrollAnchor(): HTMLElement | null {
    return rowEl.value;
}

// Keeping the browser's own menu away is this part's, not a veto: a consumer's prevented
// default does not stop it. Where the browser's menu belongs, the row opens nothing.
const ownContextmenu: Listener = (event: Event) => {
    const mouse = event as MouseEvent;
    const row = event.currentTarget;
    if (row instanceof Element && keepsBrowserMenu(mouse, row)) {
        return;
    }
    event.preventDefault();
    openAt({ x: mouse.clientX, y: mouse.clientY });
};

let unregister: (() => void) | undefined;
onMounted(() => {
    if (rowEl.value !== null) {
        unregister = registerMenuTarget(rowEl.value, openAt);
    }
});
onBeforeUnmount(() => unregister?.());
</script>

<template>
    <div
        ref="rowEl"
        data-slot="row-actions"
        class="border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0"
        v-bind="consumerFirst(attrs, { onContextmenu: ownContextmenu })"
    >
        <slot />
        <RowActionsMenu
            v-model:open="open"
            v-model:point="point"
            :actions="props.actions"
            :kebab-testid="props.kebabTestid"
            :menu-label="props.menuLabel"
            :kebab-tooltip="props.kebabTooltip"
            :scroll-anchor="scrollAnchor"
        >
            <template v-if="$slots['kebab-icon']" #kebab-icon><slot name="kebab-icon" /></template>
        </RowActionsMenu>
    </div>
</template>
