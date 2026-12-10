<script setup lang="ts">
import { holdFocusReturn } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { computed, h, onBeforeUnmount, useId, watch, type FunctionalComponent } from 'vue';
import { useAnchorDoor, type LinkDoor } from '../../lib/routerLink';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import {
    claimRowMenu,
    isLinkAction,
    isSafeHref,
    pressSwitchesMenu,
    type RowMenuAction,
} from './rowActions';

// It draws no element of its own: the kebab and the portalled panel are its whole output.
defineOptions({ inheritAttrs: false });

/**
 * The menu half of `RowActions`: the kebab and the panel, and no row. Private to the family.
 * `RowActions` composes it inside its own list row, and `DataTable` composes it in a table row's
 * trailing cell, which is why it draws no wrapper element: the element around it is the caller's.
 *
 * It carries everything the menu of `RowActions` does (see that component's docblock): the panel
 * is the `menu/` family's, anchored to the kebab while `point` is `null` and to a zero-size
 * rectangle at `point` otherwise; one menu at a time across every instance (`claimRowMenu`); a
 * scroll anywhere but in the panel closes it; focus goes to the first enabled action as it opens;
 * a hint is drawn on the row and referenced by `aria-describedby`; `danger` is the destructive ink.
 *
 * `open` and `point` are models. A press on the kebab opens the menu with `point` written back to
 * `null`, because the kebab's menu has no cursor; a right-click is the owner's to turn into a point.
 *
 * LINK ROWS. A `RowLinkAction` is the same menu row drawn over an anchor (as-child), resolved by
 * `useAnchorDoor`: an in-app path goes to the application's `RouterLink`, anything else (an absolute
 * address, a new tab, a download) is a plain anchor, so a modified or middle press is the browser's.
 * The breadcrumbs' folded rows are the same shape. A disabled row, and one with an empty `href`,
 * draws no `href`, because a browser follows a disabled anchor that has one, and so does one whose
 * `href` is neither `http:`, `https:` nor relative (`isSafeHref`).
 *
 * ICONS. An action's `icon` is drawn before its label at 14px (`size-3.5`), `aria-hidden`, with the
 * label beside it in one group so the row's `justify-between` still puts a hint at the end. A row
 * without one is drawn as it was.
 *
 * THE SECOND RIGHT-CLICK. A right press outside the open panel, aimed at another registered
 * target (a row of `RowActions`, a table row, a `ContextMenu` target), does not dismiss the menu:
 * the `contextmenu` that follows switches it there in one gesture (`claimRowMenu`'s listener in
 * `rowActions.ts`). Any other outside press dismisses it as before.
 *
 * FOCUS BACK. Without `returnFocus` the menu hands focus back to the kebab when it closes, as the
 * menu family does. With it, and while it returns an element, focus goes to that element instead,
 * and a command row holds it as the place a dialog its action opens returns to, ahead of the menu
 * row's own hold of the kebab (the first hold in a task wins, `@noix-dev/brix-core`'s
 * `focusReturn`). A right press outside the open panel leaves focus where it put it, which is the
 * engine's own rule on the kebab path.
 */
const props = withDefaults(
    defineProps<{
        /** The row's actions, in order: commands and links. */
        actions: RowMenuAction[];
        /** The kebab's `data-testid`. */
        kebabTestid?: string;
        /** Accessible name of the kebab. Defaults to the contract's `moreActions`. */
        menuLabel?: string;
        /** Where focus goes when the menu closes, in place of the kebab; see FOCUS BACK. */
        returnFocus?: () => HTMLElement | null;
        /**
         * Whether the kebab is drawn. Without it the menu opens only at a `point` and is named by
         * `menuLabel` itself; `ContextMenu` composes it so, with `returnFocus` always given.
         */
        kebab?: boolean;
    }>(),
    { kebabTestid: 'kebab', menuLabel: undefined, returnFocus: undefined, kebab: true },
);

/** Whether the menu is open. */
const open = defineModel<boolean>('open', { default: false });
/** Where the menu opens: `null` under the kebab, a point at that point of the window. */
const point = defineModel<{ x: number; y: number } | null>('point', { default: null });

defineSlots<{
    /** The character on the kebab. Defaults to `⋮`. */
    'kebab-icon'?: () => unknown;
}>();

const labels = useUiLabels();
const anchorDoor = useAnchorDoor();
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

/** Set by a right press outside the open panel, so closing it does not take the focus. */
let pressedOutside = false;

function markPressedOutside(event: Event): void {
    const original = (event as CustomEvent<{ originalEvent: PointerEvent }>).detail?.originalEvent;
    if (original && (original.button === 2 || (original.button === 0 && original.ctrlKey))) {
        pressedOutside = true;
    }
    // Kept open for the `contextmenu` that switches it (THE SECOND RIGHT-CLICK).
    if (pressSwitchesMenu(event)) {
        event.preventDefault();
    }
}

function onCloseAutoFocus(event: Event): void {
    const target = props.returnFocus?.() ?? null;
    const outside = pressedOutside;
    pressedOutside = false;
    if (target === null) {
        return;
    }
    // Reka's own handler stands down on a prevented event and focuses nothing.
    event.preventDefault();
    if (!outside) {
        target.focus({ preventScroll: true });
    }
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
watch(
    open,
    (isOpen) => {
        release?.();
        release = undefined;
        if (isOpen) {
            release = claimRowMenu(closeMenu);
            // Capture: a scroll inside any box (a table's own) does not bubble.
            window.addEventListener('scroll', onScrollAnywhere, true);
        } else {
            window.removeEventListener('scroll', onScrollAnywhere, true);
        }
    },
    { immediate: true },
);

onBeforeUnmount(() => {
    release?.();
    window.removeEventListener('scroll', onScrollAnywhere, true);
});

/** A command row chosen: the place a dialog it opens returns to, then the handler. */
function choose(handler: () => void): void {
    holdFocusReturn(props.returnFocus?.());
    handler();
}

/** Whether a link row can be followed: enabled, and with somewhere to go. */
function linkLive(action: RowMenuAction): boolean {
    return (
        isLinkAction(action) &&
        action.disabled !== true &&
        action.href !== '' &&
        isSafeHref(action.href)
    );
}

/** What a link row is drawn with; a row that cannot be followed is an anchor with no `href`. */
function linkDoor(action: RowMenuAction): LinkDoor {
    if (!isLinkAction(action) || !linkLive(action)) {
        return { is: 'a', bind: {} };
    }
    return anchorDoor(action.href, { target: action.target, download: action.download });
}

function itemClass(action: RowMenuAction): string | undefined {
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
function hintClass(action: RowMenuAction): string {
    return action.disabled === true ? 'text-[11px]' : menuItemHintClass;
}

/**
 * A row's label, with the action's glyph before it in one group when it has one (ICONS): the
 * glyph at 14px, a little quieter than the label's ink, and glyph and label 10px apart, so a
 * hint still goes to the row's end. Without a glyph it is the plain label it always was.
 */
const ActionLabel: FunctionalComponent<{ action: RowMenuAction }> = ({ action }) =>
    action.icon === undefined
        ? h('span', action.label)
        : h('span', { class: 'flex items-center gap-2.5' }, [
              h(action.icon, { class: 'size-3.5 shrink-0 opacity-80', 'aria-hidden': 'true' }),
              h('span', action.label),
          ]);
ActionLabel.props = ['action'];

/** A hint's own id, so the row can point `aria-describedby` at it. */
function hintId(index: number): string {
    return `${uid}-hint-${index}`;
}
</script>

<template>
    <MenuRoot :open="open" @update:open="onUpdateOpen">
        <MenuTrigger v-if="props.kebab" as-child>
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
            v-bind="
                props.kebab
                    ? {}
                    : {
                          'aria-label': props.menuLabel ?? labels.moreActions,
                          'aria-labelledby': undefined,
                      }
            "
            class="min-w-36"
            @open-auto-focus="focusFirstAction"
            @close-auto-focus="onCloseAutoFocus"
            @interact-outside="markPressedOutside"
        >
            <template v-for="(action, index) in props.actions" :key="action.testid ?? index">
                <MenuItem
                    v-if="isLinkAction(action)"
                    as-child
                    :data-testid="action.testid"
                    :disabled="!linkLive(action)"
                    :aria-describedby="action.hint === undefined ? undefined : hintId(index)"
                    :class="itemClass(action)"
                >
                    <component :is="linkDoor(action).is" v-bind="linkDoor(action).bind">
                        <ActionLabel :action="action" />
                        <span
                            v-if="action.hint !== undefined"
                            :id="hintId(index)"
                            :class="hintClass(action)"
                            >{{ action.hint }}</span
                        >
                    </component>
                </MenuItem>
                <MenuItem
                    v-else
                    :data-testid="action.testid"
                    :disabled="action.disabled === true"
                    :aria-describedby="action.hint === undefined ? undefined : hintId(index)"
                    :class="itemClass(action)"
                    @select="choose(action.handler)"
                >
                    <ActionLabel :action="action" />
                    <span
                        v-if="action.hint !== undefined"
                        :id="hintId(index)"
                        :class="hintClass(action)"
                        >{{ action.hint }}</span
                    >
                </MenuItem>
            </template>
        </MenuContent>
    </MenuRoot>
</template>
