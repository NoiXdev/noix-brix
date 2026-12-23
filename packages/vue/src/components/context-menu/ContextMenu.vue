<script setup lang="ts">
import {
    CONTEXT_MENU_LABELS,
    holdKeyContextmenu,
    keepsBrowserMenu,
    registerMenuTarget,
    rowMenuPoint,
} from '@noix-dev/brix-core';
import { Primitive } from 'reka-ui';
import {
    computed,
    Comment,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    shallowRef,
    watch,
    type VNode,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import { isLinkAction, type RowMenuAction } from '../row-actions/rowActions';
import type { ElementPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

// The attributes are the target's: they go onto the one element of the default slot.
defineOptions({ inheritAttrs: false });

/**
 * The row menu, on any element: a card in a grid, an item in a list. It draws no element of its
 * own and changes nothing on the target but `data-menu-open`. The one element of its default slot
 * is the target, and the caller's attributes and listeners land on it (`Primitive` as-child); a
 * slot that swaps its element (a `v-if`, a new key) moves the menu to the new one.
 *
 * THE TARGET MUST BE REACHABLE. A right-click is a pointer's way in. A keyboard reaches the menu
 * only through a target that takes focus (a `tabindex="0"`, a button, a link), with the
 * ContextMenu key or Shift+F10, and iOS raises no `contextmenu` for a long press at all. So a
 * target is focusable, or its actions are reachable elsewhere too (a button, the record's page);
 * say so with `actionsElsewhere`. Without either, development warns once. A right-click on the target opens the row actions'
 * menu at the pointer, with that family's panel, rows, flip and shift, close on a scroll that
 * moves the target (the page's, or a box that holds it; a scroll beside it leaves the menu open)
 * and one menu at a time; there is no kebab.
 *
 * OPENING. A right-click on the target opens the menu at the pointer, except on a link, an image,
 * a field or a selection inside it, where the browser's own menu stays and nothing is prevented
 * (`keepsBrowserMenu`, the row actions' rule). The ContextMenu key and Shift+F10, while the target
 * itself holds focus, open it at the target's start corner (the right edge in a right-to-left
 * page); a key held down opens it once. A `contextmenu` whose point lies outside the target was
 * raised from the keyboard and opens at that corner too. With a menu open anywhere, a right-click
 * on another target switches to its menu in one gesture, and on this target moves the menu to the
 * new point (the row actions' target registry). A long press on a touch screen is the browser's
 * `contextmenu` where the platform raises one (Chrome on Android), so it opens the same menu;
 * iOS Safari raises none, and a target that must be reached there needs a visible way in too. An
 * empty `actions` opens nothing and prevents nothing.
 *
 * ORDER. The part's own `contextmenu` and `keydown` listeners are bound on the element after the
 * caller's, natively, so a listener given to `ContextMenu` or written on the slot's element runs
 * first. A caller's `preventDefault()` does not stop the menu: it is this part's, not a veto.
 *
 * FOCUS. The menu puts focus on its first enabled action. When it closes, focus goes back to the
 * target if the target is focusable (`tabIndex` 0 or more), else to the element that held focus
 * before the menu opened. Escape closes the menu and nothing under it: inside a dialog the dialog
 * stays open, because the menu is the top layer.
 *
 * TARGET STATE. While its menu is open the target carries `data-menu-open`. The held wash is the
 * caller's class: on a card, `data-[menu-open]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]`,
 * the interactive stat tile's hover; on the page, `data-[menu-open]:bg-muted/50`.
 *
 * NAMES. The panel is named by `label`, the contract's `tableActions` by default.
 */
const props = defineProps<
    {
        /** The menu's actions, in order: commands and links, as on row actions. */
        actions: RowMenuAction[];
        /** The menu's accessible name. Defaults to the contract's `tableActions`. */
        label?: string;
        /**
         * The actions are reachable elsewhere too, so a target that cannot take focus is not a dead
         * end for a keyboard or for iOS. Silences the development warning, and changes nothing else.
         */
        actionsElsewhere?: boolean;
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    /** A command row was chosen, after its handler: its `testid`, or its label without one. */
    select: [id: string];
}>();

const slots = defineSlots<{
    /** The target: ONE element. */
    default?: () => VNode[];
}>();

const labels = useFamilyLabels(CONTEXT_MENU_LABELS);
const open = ref(false);
const point = ref<{ x: number; y: number } | null>(null);
const targetRef = ref<{ $el?: unknown } | null>(null);
/**
 * The slot's element, read after every render: a computed over the ref would keep the first
 * element when the slot swaps it, because the ref object itself does not change.
 */
const target = shallowRef<HTMLElement | null>(null);
function readTarget(): void {
    const el = targetRef.value?.$el;
    target.value = el instanceof HTMLElement ? el : null;
}
onMounted(readTarget);
onUpdated(readTarget);

/** The actions, each command reporting its choice after its own handler. */
const menuActions = computed<RowMenuAction[]>(() =>
    props.actions.map((action) =>
        isLinkAction(action)
            ? action
            : {
                  ...action,
                  handler: () => {
                      action.handler();
                      emit('select', action.testid ?? action.label);
                  },
              },
    ),
);

function openAt(at: { x: number; y: number }): void {
    point.value = at;
    open.value = true;
}

/** The target's start corner: the left edge, or the right one in a right-to-left page. */
function startOf(el: HTMLElement): { x: number; y: number } {
    const box = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === 'rtl';
    return { x: rtl ? box.right : box.left, y: box.top };
}

function onContextmenu(event: MouseEvent): void {
    const el = target.value;
    if (el === null || props.actions.length === 0 || keepsBrowserMenu(event, el)) {
        return;
    }
    event.preventDefault();
    openAt(rowMenuPoint(event, el) ?? startOf(el));
}

function onKeydown(event: KeyboardEvent): void {
    const el = target.value;
    const menuKey =
        event.key === 'ContextMenu' ||
        (event.key === 'F10' &&
            event.shiftKey &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey);
    if (el === null || !menuKey || event.target !== el || props.actions.length === 0) {
        return;
    }
    // A key held down opens the menu once, and its repeats are not the browser's either.
    event.preventDefault();
    if (event.repeat) {
        return;
    }
    holdKeyContextmenu(el.ownerDocument);
    openAt(startOf(el));
}

// A target that cannot take focus gives none, and the menu hands focus back to what held it
// before it first opened (the row actions' FOCUS BACK).
function returnFocus(): HTMLElement | null {
    const el = target.value;
    return el !== null && el.isConnected && el.tabIndex >= 0 ? el : null;
}

/** The target, whose scroll containers close the menu (a scroll beside it leaves it open). */
function scrollAnchor(): HTMLElement | null {
    return target.value;
}

let warnedFocus = false;
/** Development only: a target nothing can focus, with no word that its actions are elsewhere. */
function warnUnreachable(el: HTMLElement): void {
    if (process.env.NODE_ENV === 'production' || warnedFocus || props.actionsElsewhere) return;
    if (el.tabIndex < 0) {
        warnedFocus = true;
        console.warn(
            'ContextMenu: the target cannot take focus, so a keyboard and iOS cannot reach its menu. ' +
                'Make it focusable, or reach the actions elsewhere too and pass `actionsElsewhere`.',
        );
    }
}

// Bound natively after the element's own listeners, so the caller's run first (ORDER).
let unbind: (() => void) | undefined;
watch(
    target,
    (el) => {
        unbind?.();
        unbind = undefined;
        if (el === null) return;
        warnUnreachable(el);
        el.addEventListener('contextmenu', onContextmenu);
        el.addEventListener('keydown', onKeydown);
        const unregister = registerMenuTarget(el, (at) => {
            if (props.actions.length === 0) return false;
            openAt(at);
        });
        unbind = () => {
            el.removeEventListener('contextmenu', onContextmenu);
            el.removeEventListener('keydown', onKeydown);
            unregister();
        };
    },
    { flush: 'post' },
);
onBeforeUnmount(() => unbind?.());

/** Development only: the target is ONE element, and a second one would go unregistered. */
function warnUnlessOne(): boolean {
    if (process.env.NODE_ENV === 'production') return false;
    const nodes = (slots.default?.() ?? []).filter((node) => node.type !== Comment);
    if (nodes.length !== 1) {
        console.warn(
            `ContextMenu: the default slot should hold one element, the target; it holds ${nodes.length}.`,
        );
    }
    return false;
}
</script>

<template>
    <template v-if="warnUnlessOne()" />
    <Primitive ref="targetRef" as-child v-bind="$attrs" :data-menu-open="open ? '' : undefined">
        <slot />
    </Primitive>
    <RowActionsMenu
        v-model:open="open"
        v-model:point="point"
        :kebab="false"
        :actions="menuActions"
        :menu-label="props.label ?? labels.tableActions"
        :return-focus="returnFocus"
        :scroll-anchor="scrollAnchor"
    />
</template>
