<script setup lang="ts">
import {
    ROW_ACTIONS_LABELS,
    claimRowMenu,
    focusBeforeRowMenu,
    holdFocusReturn,
    menuHref,
    pressSwitchesMenu,
    rowMenuOpenElsewhere,
    rowMenuAnchorPlace,
    scrollClosesRowMenu,
    type RowMenuAnchorPlace,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    computed,
    createCommentVNode,
    h,
    onBeforeUnmount,
    ref,
    useId,
    watch,
    type FunctionalComponent,
    type VNode,
} from 'vue';
import { useAnchorDoor, type DrawnLink } from '../../lib/routerLink';
import {
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import {
    isBusyAction,
    isLinkAction,
    isSubmenuAction,
    submenuRows,
    type RowAction,
    type RowLinkAction,
    type RowMenuAction,
} from './rowActions';

// It draws no element of its own: the kebab and the portalled panel are its whole output.
defineOptions({ inheritAttrs: false });

/**
 * The menu half of `RowActions`: the kebab and the panel, and no row. Private to the family.
 * `RowActions` composes it inside its own list row, and `DataTable` composes it in a table row's
 * trailing cell, which is why it draws no wrapper element: the element around it is the caller's.
 *
 * It carries everything the menu of `RowActions` does (see that component's docblock): the panel is
 * the `menu/` family's, anchored to the kebab while `point` is `null` and to a zero-size rectangle
 * at `point` otherwise; one menu at a time across every instance (`claimRowMenu`); a scroll that
 * moves its anchor closes it (`scrollClosesRowMenu`); focus goes to the first enabled action as it
 * opens; a hint is drawn on the row and referenced by `aria-describedby`, and the row is named by
 * its label alone (`aria-labelledby`); `danger` is the
 * destructive ink.
 *
 * `open` and `point` are models. A press on the kebab opens the menu with `point` written back to
 * `null`, because the kebab's menu has no cursor; a right-click is the owner's to turn into a point.
 *
 * LINK ROWS. A `RowLinkAction` is the same menu row drawn over an anchor (as-child), resolved by
 * `useAnchorDoor`: an in-app path goes to the application's link door, else its `RouterLink`, anything else (an absolute
 * address, a new tab, a download) is a plain anchor, so a modified or middle press is the browser's.
 * The breadcrumbs' folded rows are the same shape. A disabled row, and one with an empty `href`,
 * draws no `href`, because a browser follows a disabled anchor that has one, and so does one whose
 * `href` can run script (`javascript:`, `vbscript:`, `data:`; `@noix-dev/brix-core`'s `menuHref`).
 * Every other address is the application's and is drawn as given (`mailto:`, `tel:`, `blob:`).
 *
 * SUBMENUS. A `RowSubmenuAction` is a row that opens a sub-panel of its `children`, the menu
 * family's `MenuSub`: Enter, Space and the arrow into it in the reading direction (ArrowRight, or
 * ArrowLeft right to left) open it and move the focus in; the other arrow closes it and puts the
 * focus back on its row, and Escape closes the whole menu. Its rows are command rows like any
 * other, and choosing one closes the whole menu; a link row among them is not drawn
 * (`submenuRows`). A submenu with no rows is drawn disabled. The reading direction is `dir` where
 * the host gives one, else the computed direction of the element the menu belongs to (the kebab,
 * or `scrollAnchor`'s or `returnFocus`'s element), read as the menu opens, because the menu
 * engine reads only a direction provider of its own and would take a right-to-left page as left
 * to right.
 *
 * ICONS. An action's `icon` is drawn before its label at 14px (`size-3.5`), `aria-hidden`, with the
 * label beside it in one group so the row's `justify-between` still puts a hint at the end. A row
 * without one is drawn as it was.
 *
 * BUSY. A command with `busy` shows a spinner in its glyph's place, at full strength, and says
 * `aria-busy` and `aria-disabled`. It stays in the arrows' path; choosing it calls nothing and
 * leaves the menu open. A submenu's row shows the spinner while one of its rows is running, and
 * still opens.
 *
 * THE SECOND RIGHT-CLICK. A right press outside the open panel, aimed at another registered
 * target (a row of `RowActions`, a table row, a `ContextMenu` target), does not dismiss the menu:
 * the `contextmenu` that follows switches it there in one gesture (`@noix-dev/brix-core`'s
 * `claimRowMenu` and `registerMenuTarget`). Any other outside press dismisses it as before.
 *
 * FOCUS BACK. However the menu closes (Escape, a chosen row, a press outside, a switch to another
 * target and then a close), focus goes to the element `returnFocus` returns, else to the kebab,
 * else, when neither is in the document any more, to what held focus before the menu first
 * opened (`focusBeforeRowMenu`: for a menu opened while focus sat in another row menu, the place
 * that menu would have handed it back to); never to the body while one of them is there. The
 * one close that takes no focus is the one a switch causes, because the new menu holds it, and
 * none is taken from an element outside the panel that already holds it (a field a chosen row's
 * handler focused after removing its own row). A
 * command row holds the same element as the place a dialog its action opens returns to, ahead of
 * the menu row's own hold of the kebab (the first hold in a task wins, `focusReturn`).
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
         * The element the menu belongs to, whose scroll containers close it: `ContextMenu`'s
         * target, which may take no focus. Defaults to `returnFocus`'s element, else the kebab.
         */
        scrollAnchor?: () => Element | null;
        /**
         * Whether the kebab is drawn. Without it the menu opens only at a `point` and is named by
         * `menuLabel` itself; `ContextMenu` composes it so, with `returnFocus` always given.
         */
        kebab?: boolean;
        /**
         * Shows the kebab's name in a tooltip on hover and on keyboard focus. The tooltip names the
         * kebab (`Tooltip as="label"`) in place of its `aria-label`, so the name is read once.
         */
        kebabTooltip?: boolean;
        /**
         * Draws a disabled row's hint under its label rather than beside it: the reason, as the
         * selection bar's menu says it.
         */
        reasonBelow?: boolean;
        /**
         * The reading direction the menu's arrow keys follow, a submenu's included. Defaults to the
         * computed direction of the element the menu belongs to, read as it opens (SUBMENUS).
         */
        dir?: 'ltr' | 'rtl';
    }>(),
    {
        kebabTestid: 'kebab',
        menuLabel: undefined,
        returnFocus: undefined,
        scrollAnchor: undefined,
        kebab: true,
        kebabTooltip: false,
        reasonBelow: false,
        dir: undefined,
    },
);

/** Whether the menu is open. */
const open = defineModel<boolean>('open', { default: false });
/** Where the menu opens: `null` under the kebab, a point at that point of the window. */
const point = defineModel<{ x: number; y: number } | null>('point', { default: null });

const slots = defineSlots<{
    /** The character on the kebab. Defaults to `⋮`. */
    'kebab-icon'?: () => unknown;
    /**
     * One element drawn as the menu's trigger in place of the kebab: the selection bar's
     * "More actions" button. It carries its own name; give `returnFocus` with it.
     */
    trigger?: () => unknown;
}>();

const labels = useFamilyLabels(ROW_ACTIONS_LABELS);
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

const kebabEl = ref<HTMLButtonElement | null>(null);
/** What held focus as the menu opened, for when neither `returnFocus` nor the kebab can take it. */
let before: HTMLElement | null = null;

/**
 * `returnFocus` as the menu opened. A caller may stop giving one once its state has moved on to
 * another menu (the data table holds one open row menu, and a switch moves it), while this menu
 * is still closing; what it gave at the open is still where this menu's focus belongs.
 */
let openedReturn: (() => HTMLElement | null) | undefined;
/** Set while the instance is being unmounted with its row, when the row is still in the page. */
let unmounting = false;

/** Where focus goes when the menu closes (FOCUS BACK). */
function returnTarget(): HTMLElement | null {
    const given = (props.returnFocus ?? openedReturn)?.() ?? null;
    if (given?.isConnected) return given;
    const kebab = kebabEl.value;
    if (kebab?.isConnected) return kebab;
    return before?.isConnected ? before : null;
}

// Kept open for the `contextmenu` that switches it (THE SECOND RIGHT-CLICK).
function holdForSwitch(event: Event): void {
    if (pressSwitchesMenu(event)) {
        event.preventDefault();
    }
}

/**
 * Whether something already holds focus that is not the menu's: an element in the document
 * outside every menu panel, which a chosen row's handler put there (a field of the page, once the
 * list it removed its own row from has redrawn). The hand-back then stands down; it acts only when
 * focus is on the body, on an element that has left the document, or still in a panel.
 */
function focusPlacedElsewhere(): boolean {
    const focused = typeof document === 'undefined' ? null : document.activeElement;
    return (
        focused instanceof HTMLElement &&
        focused !== document.body &&
        focused.isConnected &&
        focused.closest('[data-slot="menu-content"], [data-slot="menu-sub-content"]') === null
    );
}

function giveFocusBack(): void {
    if (!focusPlacedElsewhere()) {
        returnTarget()?.focus({ preventScroll: true });
    }
}

function onCloseAutoFocus(event: Event): void {
    // Reka's own handler stands down on a prevented event and focuses nothing.
    event.preventDefault();
    if (rowMenuOpenElsewhere(closeMenu)) {
        return;
    }
    if (unmounting) {
        // Closed because it is leaving with its row: the row is still in the page now, and is
        // not where focus can stay, so the target is read once the row has gone.
        setTimeout(giveFocusBack, 0);
        return;
    }
    giveFocusBack();
}

function closeMenu(): void {
    open.value = false;
}

/**
 * The element the menu belongs to: `scrollAnchor`, else `returnFocus`'s, else the kebab.
 */
function anchorElement(): Element | null {
    const given = props.scrollAnchor?.() ?? (props.returnFocus ?? openedReturn)?.() ?? null;
    if (given?.isConnected) return given;
    const kebab = kebabEl.value;
    return kebab?.isConnected ? kebab : null;
}

/** Where the anchor was as the menu opened, for `scrollClosesRowMenu`. */
let openedAt: RowMenuAnchorPlace | null = null;

/**
 * A scroll that moves the menu's anchor closes it, because the panel is fixed to the window and
 * its row would move away under it: the page's, or a box that holds the anchor (a table's own).
 * One that has not moved the anchor since the menu opened, and any other scroll, leaves it open
 * (`scrollClosesRowMenu`). The panel's **own** scroll is one, and
 * not a nicety: a menu longer than the window caps its height and scrolls inside that cap
 * (`menu/menuClasses.ts`), and the capture listener below sees that scroll like any other — so
 * without that rule the first ArrowDown past the cap closes the menu, and the rows the cap exists
 * to reach are unreachable again by a second route. Measured in a browser: a 24-action menu in a
 * 520px window scrolls 842px of rows inside a 245px panel, and every scroll of it dismissed the
 * menu until the panel was left out. A box beside the anchor is another: a focused field whose
 * text is wider than it resets its scroll a frame after the right-click that took its focus, and
 * closed the menu that click had just opened.
 */
function onScrollAnywhere(event: Event): void {
    if (scrollClosesRowMenu(event.target, anchorElement(), openedAt)) {
        closeMenu();
    }
}

/** The direction read from the page as the menu opened (SUBMENUS). */
const readDir = ref<'ltr' | 'rtl'>('ltr');
function directionOf(el: Element | null): 'ltr' | 'rtl' {
    if (el === null) return 'ltr';
    const read = getComputedStyle(el).direction || el.closest('[dir]')?.getAttribute('dir');
    return read === 'rtl' ? 'rtl' : 'ltr';
}
const menuDir = computed(() => props.dir ?? readDir.value);

let release: (() => void) | undefined;
watch(
    open,
    (isOpen) => {
        release?.();
        release = undefined;
        // A server has no window to listen on and no focus to hold: the menu claims nothing there.
        if (typeof window === 'undefined') return;
        if (isOpen) {
            // Read before the claim: in a switch, focus still sits in the menu being replaced.
            before = typeof document === 'undefined' ? null : focusBeforeRowMenu(document);
            openedReturn = props.returnFocus;
            if (props.dir === undefined) readDir.value = directionOf(anchorElement());
            openedAt = rowMenuAnchorPlace(anchorElement());
            release = claimRowMenu(closeMenu, returnTarget);
            // Capture: a scroll inside any box (a table's own) does not bubble.
            window.addEventListener('scroll', onScrollAnywhere, true);
        } else {
            window.removeEventListener('scroll', onScrollAnywhere, true);
        }
    },
    { immediate: true },
);

onBeforeUnmount(() => {
    unmounting = true;
    release?.();
    window.removeEventListener('scroll', onScrollAnywhere, true);
});

/** A command row chosen: the place a dialog it opens returns to, then the handler. */
function choose(handler: () => void): void {
    holdFocusReturn(returnTarget());
    handler();
}

/** Whether a link row can be followed: enabled, and with somewhere to go. */
function linkLive(action: RowMenuAction): boolean {
    return isLinkAction(action) && action.disabled !== true && menuHref(action.href) !== null;
}

/** What a link row is drawn with; a row that cannot be followed is an anchor with no `href`. */
function linkDoor(action: RowMenuAction): DrawnLink {
    if (!isLinkAction(action) || !linkLive(action)) {
        return { is: 'a', bind: {}, on: {}, router: false };
    }
    return anchorDoor(action.href, { target: action.target, download: action.download });
}

// A danger row is `MenuItem`'s destructive tone, which is its resting ink only and is not drawn
// on a disabled row: that row is the shared recipe's `opacity-50` over `--popover-foreground` and
// no more, because an ink under that fade halves the label against the panel (1.96-2.92 where the
// shared form reads 3.33-5.12, in the six theme/mode pairs). Highlighted, the row takes the shared
// `accent-foreground`: `--destructive` on the `--accent` wash is **4.495** in kingfisher light,
// under the 4.5 a 12.5px label needs (`menu/menuClasses.ts` has the figures).
function toneOf(action: RowAction | RowLinkAction): 'destructive' | undefined {
    return action.danger === true ? 'destructive' : undefined;
}

/**
 * The quiet text beside a label, for an action that carries a hint. On an enabled row it is the
 * package's hint ink. On a **disabled** row it is the row's own ink at the row's own fade and
 * nothing more, for the reason the disabled row above takes no ink of its own: the row is
 * already at `opacity-50`, and the quiet ink underneath that fade measures 1.96-2.92 against the
 * panel where the row's own reads 3.33-5.12. The reason an action is unavailable is the last
 * thing to dim twice.
 */
function hintClass(action: RowAction | RowLinkAction): string {
    return action.disabled === true ? 'text-[11px]' : menuItemHintClass;
}

/**
 * A row's label, with the action's glyph before it in one group when it has one (ICONS): the
 * glyph at 14px, a little quieter than the label's ink, and glyph and label 10px apart, so a
 * hint still goes to the row's end. Without a glyph it is the plain label it always was.
 */
const ActionLabel: FunctionalComponent<{ action: RowMenuAction; id?: string }> = ({
    action,
    id,
}) => {
    const busy = isBusyAction(action);
    if (action.icon === undefined && !busy) return h('span', { id }, action.label);
    return h('span', { id, class: 'flex items-center gap-2.5' }, [
        busy || action.icon === undefined
            ? h(Spinner, { size: 'sm' })
            : h(action.icon, { class: 'size-3.5 shrink-0 opacity-80', 'aria-hidden': 'true' }),
        h('span', action.label),
    ]);
};
ActionLabel.props = ['action', 'id'];

/** A hint's own id, so the row can point `aria-describedby` at it. */
function hintId(index: number | string): string {
    return `${uid}-hint-${index}`;
}

/**
 * A hinted row's label id. The row is named by its label alone (`aria-labelledby`), so the hint,
 * which it draws beside the label, is its description and not also part of its name.
 */
function labelId(index: number | string): string {
    return `${uid}-label-${index}`;
}

/** A row's label and its hint: beside each other, or a disabled row's reason under its label. */
const RowWords: FunctionalComponent<{
    action: RowAction | RowLinkAction;
    where: number | string;
}> = ({ action, where }) => {
    // The empty place a hint would take, which the row's markup has always had.
    if (action.hint === undefined) {
        return [h(ActionLabel, { action }), createCommentVNode('v-if')];
    }
    const words = [
        h(ActionLabel, { action, id: labelId(where) }),
        h('span', { id: hintId(where), class: hintClass(action) }, action.hint),
    ];
    return props.reasonBelow && action.disabled === true
        ? h('span', { class: 'flex flex-col' }, words)
        : words;
};
RowWords.props = ['action', 'where'];

/**
 * What a running row says to assistive technology (BUSY). The engine writes `aria-disabled` from
 * its own `disabled`, which would fade the row and take it out of the arrows' path, and its value
 * wins over a caller's, `undefined` included, so it is written on the element once it is there.
 */
function markBusy(node: VNode, action: RowAction): void {
    const row = node.el;
    if (!(row instanceof Element) || action.disabled === true) return;
    if (isBusyAction(action)) row.setAttribute('aria-disabled', 'true');
    else row.removeAttribute('aria-disabled');
}

/** Choosing a command: a running one keeps the menu open and calls nothing. */
function select(event: Event, action: RowAction): void {
    if (isBusyAction(action)) event.preventDefault();
    else choose(action.handler);
}

/** The kebab's name, the contract's word unless the caller gives one. */
const kebabName = computed(() => props.menuLabel ?? labels.value.moreActions);

/**
 * What the kebab is wrapped in: its tooltip with `kebab-tooltip`, which then names it, and
 * nothing otherwise, so a kebab without one draws exactly what it drew.
 */
const KebabTip: FunctionalComponent = (_own, { slots }) =>
    h(
        Tooltip,
        { as: 'label' },
        { trigger: () => slots.default?.(), content: () => kebabName.value },
    );
const Bare: FunctionalComponent = (_own, { slots }) => slots.default?.();
</script>

<template>
    <MenuRoot :open="open" :dir="menuDir" @update:open="onUpdateOpen">
        <MenuTrigger v-if="slots.trigger" as-child><slot name="trigger" /></MenuTrigger>
        <component :is="props.kebabTooltip ? KebabTip : Bare" v-else-if="props.kebab">
            <MenuTrigger as-child>
                <button
                    ref="kebabEl"
                    type="button"
                    data-slot="row-actions-trigger"
                    :data-testid="props.kebabTestid"
                    :aria-label="props.kebabTooltip ? undefined : kebabName"
                    class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                >
                    <slot name="kebab-icon">⋮</slot>
                </button>
            </MenuTrigger>
        </component>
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
            @interact-outside="holdForSwitch"
        >
            <template v-for="(action, index) in props.actions" :key="action.testid ?? index">
                <MenuSub v-if="isSubmenuAction(action)">
                    <MenuSubTrigger
                        :data-testid="action.testid"
                        :disabled="action.disabled === true || submenuRows(action).length === 0"
                    >
                        <ActionLabel :action="action" />
                    </MenuSubTrigger>
                    <MenuSubContent class="min-w-36">
                        <MenuItem
                            v-for="(child, at) in submenuRows(action)"
                            :key="child.testid ?? at"
                            :data-testid="child.testid"
                            :disabled="child.disabled === true"
                            :aria-labelledby="
                                child.hint === undefined ? undefined : labelId(`${index}-${at}`)
                            "
                            :aria-describedby="
                                child.hint === undefined ? undefined : hintId(`${index}-${at}`)
                            "
                            :tone="toneOf(child)"
                            :aria-busy="isBusyAction(child) ? 'true' : undefined"
                            @vue:mounted="markBusy($event, child)"
                            @vue:updated="markBusy($event, child)"
                            @select="select($event, child)"
                        >
                            <RowWords :action="child" :where="`${index}-${at}`" />
                        </MenuItem>
                    </MenuSubContent>
                </MenuSub>
                <MenuItem
                    v-else-if="isLinkAction(action)"
                    as-child
                    :data-testid="action.testid"
                    :disabled="!linkLive(action)"
                    :aria-labelledby="action.hint === undefined ? undefined : labelId(index)"
                    :aria-describedby="action.hint === undefined ? undefined : hintId(index)"
                    :tone="toneOf(action)"
                >
                    <component
                        :is="linkDoor(action).is"
                        v-bind="{ ...linkDoor(action).bind, ...linkDoor(action).on }"
                    >
                        <RowWords :action="action" :where="index" />
                    </component>
                </MenuItem>
                <MenuItem
                    v-else
                    :data-testid="action.testid"
                    :disabled="action.disabled === true"
                    :aria-labelledby="action.hint === undefined ? undefined : labelId(index)"
                    :aria-describedby="action.hint === undefined ? undefined : hintId(index)"
                    :tone="toneOf(action)"
                    :aria-busy="isBusyAction(action) ? 'true' : undefined"
                    @vue:mounted="markBusy($event, action)"
                    @vue:updated="markBusy($event, action)"
                    @select="select($event, action)"
                >
                    <RowWords :action="action" :where="index" />
                </MenuItem>
            </template>
        </MenuContent>
    </MenuRoot>
</template>
