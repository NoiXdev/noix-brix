<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    actionsThatFit,
    cardsQuery,
    collectionStop,
    dockedActions,
    formatLabel,
    holdFocusReturn,
    menuHref,
    selectAllWords,
    SELECTION_BAR_COMPACT,
    SELECTION_BAR_GAP,
    SELECTION_BAR_LABELS,
    SELECTION_BAR_REST_MS,
    setFocusSuccessor,
    tabBarInset,
} from '@noix-dev/brix-core';
import {
    computed,
    h,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    watch,
    type FunctionalComponent,
    type VNode,
} from 'vue';
import { cn } from '../../lib/cn';
import { takeListEscape } from '../../lib/escapeHold';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { useAnchorDoor } from '../../lib/routerLink';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import Button from '../button/Button.vue';
import { ChevronDownIcon, EllipsisIcon } from '../icon';
import {
    isBusyAction,
    isLinkAction,
    isSubmenuAction,
    submenuRows,
    type RowAction,
    type RowMenuAction,
} from '../row-actions/rowActions';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import type { SelectionBarProps } from './props';
import {
    SELECTION_BAR,
    SELECTION_BAR_ACTIONS,
    SELECTION_BAR_COVERED,
    SELECTION_BAR_DOCKED,
    SELECTION_BAR_LEAD,
    SELECTION_BAR_LINE,
    SELECTION_BAR_STATUS,
    SELECTION_BAR_TOOLBAR,
} from './selectionBarClasses';
import SelectionCount from './SelectionCount.vue';

/**
 * A bar for what is selected, in any view: the count, Clear, an optional "Select all" and the
 * caller's actions. Put the view's toolbar inside it: while something is selected the bar stands in
 * the toolbar's place.
 *
 * NOTHING MOVES. The toolbar and the bar share one place, which is always as high as the higher of
 * the two (44px at least). While covered the toolbar keeps its place and its state, is not drawn,
 * and is `inert`, so neither Tab nor a screen reader reaches it. Without a toolbar the place is
 * empty until something is selected.
 *
 * WHAT FITS. The actions are drawn as buttons at the far end, in the caller's order. What does not
 * fit is folded into "More actions", the last ones first; the bar measures its own buttons, so a
 * longer language folds sooner, and it never wraps. Narrower than 800px, Clear is a glyph and
 * "Select all" is the menu's first row. A server cannot measure, so its markup holds the count and
 * "More actions", and the buttons follow on the client. The fold stands still while a menu of the
 * bar is open.
 *
 * THE ACTIONS are `RowActions`' type. `danger` is the destructive button; a link action is a link,
 * a submenu action a button with a menu. A disabled action with a `hint` is disabled with a reason:
 * focusable, refusing its presses, the reason in a tooltip and, folded, the row's second line. A
 * `hint` on an enabled action is a tooltip. A `busy` action keeps its strength and its focus, shows
 * a spinner and refuses presses; folded, its row and "More actions" show the spinner, and the menu
 * still opens.
 *
 * ON A PHONE (`dockBelow`, `sm` unless set) the bar is one line at the foot of the window: the
 * count, Clear, the first two actions that have an `icon` as glyphs, and the rest with "Select all"
 * under one menu button. It stands on layer 30, above a `NavTabBar` where one is drawn, and clear
 * of the phone's home bar. The toolbar stays usable. **Leave room at the page's foot for it** (a
 * `padding-bottom` and a `scroll-padding-bottom` of about 4.5rem while something is selected), or
 * it covers the last rows. An ancestor with a `transform` would hold it, as it holds anything
 * `fixed`.
 *
 * FOCUS. The bar never takes the focus when it appears. When it leaves while it holds the focus
 * (Clear, Escape, an action that empties the selection, a dialog such an action opened), the focus
 * goes to the first stop inside `returnFocus`'s element. An action that folds while it holds the
 * focus hands it to "More actions", and a toolbar control the bar covers hands it to Clear.
 *
 * ESCAPE inside the bar clears the selection, after an open menu or tooltip has taken its own. A
 * dialog around it closes on the next press.
 *
 * WHAT IS SAID. The bar is a `group` named "Selection". The count is said in a status line that is
 * always there once it has rested for half a second, and only when the count or its wording
 * changes, never because the total did. After Clear nothing is said.
 *
 * `class` and every other attribute land on the root, which is always there.
 *
 * @slot default - - The resting toolbar, which the bar replaces at the same height.
 */
const props = withDefaults(
    defineProps<SelectionBarProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        total: undefined,
        actions: () => [],
        returnFocus: undefined,
        dockBelow: 'sm',
    },
);

const emit = defineEmits<{
    /** Clear selection was pressed, or Escape inside the bar: let the selection go. */
    clear: [];
    /**
     * "Select all {total}" was pressed. The button is drawn only when this is listened for and
     * `count` is under `total`; knowing every key, loaded or not, is the caller's.
     */
    'select-all': [];
}>();

const slots = defineSlots<{ default?: () => unknown }>();
const listened = useListened();
const labels = useFamilyLabels(SELECTION_BAR_LABELS);
const language = useLanguageOrRuntime(() => undefined);
const number = computed(() => new Intl.NumberFormat(language.value));
const below = useBreakpoint(() => cardsQuery(props.dockBelow === false ? 'sm' : props.dockBelow));
const docked = computed(() => props.dockBelow !== false && below.value);
const shown = computed(() => props.count > 0);
const covered = computed(() => shown.value && !docked.value);

const shortWords = computed(() =>
    formatLabel(labels.value.selectionBarCount, { count: number.value.format(props.count) }),
);
const fullWords = computed(() =>
    props.total === undefined
        ? shortWords.value
        : formatLabel(labels.value.tableSelectedCount, {
              count: number.value.format(props.count),
              total: number.value.format(props.total),
          }),
);
const words = computed(() => (docked.value ? shortWords.value : fullWords.value));

// Said when the count or its wording changes, never because the total did.
const said = ref('');
let rest: ReturnType<typeof setTimeout> | undefined;
watch(
    () =>
        shown.value
            ? [
                  props.count,
                  labels.value.tableSelectedCount,
                  labels.value.selectionBarCount,
                  language.value,
              ].join('|')
            : '',
    () => {
        clearTimeout(rest);
        rest = setTimeout(() => {
            said.value = shown.value ? fullWords.value : '';
        }, SELECTION_BAR_REST_MS);
    },
);

const barEl = ref<HTMLDivElement | null>(null);
const leadEl = ref<HTMLDivElement | null>(null);
const toolbarEl = ref<HTMLDivElement | null>(null);
/** The menu that is open: "More actions" or a submenu action's own. */
const openMenu = ref<string | null>(null);
/** The bar's own width once laid out; 0 before, on a server and where nothing is laid out. */
const width = ref(0);
/** The fonts that have finished loading so far, which change a label's width. */
const fonts = ref(0);
/** How many actions are drawn as buttons; `null` for the pass that draws all, to measure. */
const fit = ref<number | null>(0);
/** What the fold was measured for. */
let measured: string | null = null;

const compact = computed(
    () => docked.value || (width.value > 0 && width.value < SELECTION_BAR_COMPACT),
);

/** "Select all" as an action, or `null` while it is not offered. Read at render (`useListened`). */
function selectAll(): RowAction | null {
    if (!listened('onSelectAll') || (props.total !== undefined && props.count >= props.total)) {
        return null;
    }
    return {
        label: selectAllWords(
            labels.value.selectionBarSelectAll,
            props.total === undefined ? null : number.value.format(props.total),
        ),
        handler: () => emit('select-all'),
        testid: 'selection-bar-select-all',
    };
}

/** An action's own key: its test id where it has one, else its place, as the menu keys its rows. */
function keyOf(action: RowMenuAction): string {
    return `action-${action.testid ?? props.actions.indexOf(action)}`;
}

// Everything a drawn width depends on.
const signature = computed(() => {
    const all = selectAll();
    return [
        docked.value,
        width.value,
        fonts.value,
        words.value,
        compact.value ? '' : all?.label,
        compact.value && all !== null,
        labels.value.moreActions,
        props.actions.some(isBusyAction),
        ...props.actions.map((action) =>
            [
                action.label,
                action.icon !== undefined,
                isBusyAction(action),
                isSubmenuAction(action),
            ].join(),
        ),
    ].join('\n');
});

const buttons = computed(() =>
    docked.value
        ? dockedActions(props.actions).shown
        : props.actions.slice(0, fit.value ?? props.actions.length),
);
const folded = computed(() => {
    if (docked.value) return dockedActions(props.actions).folded;
    return fit.value === null ? props.actions : props.actions.slice(fit.value);
});
function rows(): RowMenuAction[] {
    const all = compact.value ? selectAll() : null;
    return all === null ? folded.value : [all, ...folded.value];
}
const moreBusy = computed(() => folded.value.some(isBusyAction));

/** The drawn button of an action, or "More actions" (`more`). */
function buttonOf(id: string): HTMLElement | null {
    return (
        [...(barEl.value?.querySelectorAll<HTMLElement>('[data-bar-action]') ?? [])].find(
            (button) => button.dataset.barAction === id,
        ) ?? null
    );
}
function moreButton(): HTMLElement | null {
    return barEl.value?.querySelector<HTMLElement>('[data-testid="selection-bar-more"]') ?? null;
}

/** The collection's first stop, where the focus goes when the bar leaves with it. */
function collection(): HTMLElement | null {
    const given = typeof props.returnFocus === 'function' ? props.returnFocus() : props.returnFocus;
    if (!given) return null;
    return collectionStop('$el' in given ? (given.$el as Element | null) : given);
}
function holdsFocus(element: Element | null): boolean {
    return element !== null && element.contains(document.activeElement);
}

/** Folds what does not fit. Every pass runs before the browser paints. */
function settle(): void {
    const bar = barEl.value;
    if (bar === null || docked.value || openMenu.value !== null) return;
    if (bar.clientWidth !== width.value) {
        width.value = bar.clientWidth;
        return;
    }
    if (fit.value !== null) {
        if (measured !== signature.value) fit.value = null;
        return;
    }
    measured = signature.value;
    const drawn = [...bar.querySelectorAll<HTMLElement>('[data-bar-action]')];
    const more = moreButton();
    // Nothing is laid out (hidden, or no layout at all): every action is drawn.
    const next =
        width.value === 0
            ? props.actions.length
            : actionsThatFit(
                  drawn.map((button) => button.getBoundingClientRect().width),
                  width.value - (leadEl.value?.offsetWidth ?? 0) - SELECTION_BAR_GAP,
                  {
                      more: more?.getBoundingClientRect().width ?? 0,
                      always: compact.value && selectAll() !== null,
                  },
              );
    if (drawn.slice(next).some((button) => button === document.activeElement)) more?.focus();
    fit.value = next;
}

// The bar holds the focus as it is about to leave; the focus moves once the collection has its
// new content.
let orphaned = false;
watch(
    shown,
    (now) => {
        if (!now) orphaned = holdsFocus(barEl.value);
    },
    { flush: 'pre' },
);

let observer: ResizeObserver | undefined;
let live = false;
function readInset(): void {
    inset.value = docked.value && shown.value ? tabBarInset(document) : 0;
}
/** What a docked bar stands above: a drawn tab bar, which keeps the home bar clear itself. */
const inset = ref(0);

function arrive(): void {
    observer?.disconnect();
    if (barEl.value === null) {
        // The next bar is measured afresh.
        fit.value = 0;
        measured = null;
        openMenu.value = null;
        if (orphaned) collection()?.focus();
        orphaned = false;
        return;
    }
    observer?.observe(barEl.value);
}
watch(barEl, arrive, { flush: 'post' });
// The toolbar held the focus as the bar covered it. Before anything is measured, because a browser
// takes the focus off an inert element at its next layout.
watch(
    covered,
    (now) => {
        if (now && holdsFocus(toolbarEl.value)) {
            barEl.value
                ?.querySelector<HTMLElement>('[data-slot="selection-bar-selection"] button')
                ?.focus();
        }
    },
    { flush: 'post' },
);
watch([barEl, signature, fit, openMenu], settle, { flush: 'post' });
watch([docked, shown], readInset, { flush: 'post' });

// A dialog opened from one of the buttons outlives the bar when it empties the selection: its
// return goes to the collection then.
function nameSuccessors(): void {
    for (const button of barEl.value?.querySelectorAll('button, a') ?? []) {
        setFocusSuccessor(button, collection);
    }
}
onMounted(() => {
    live = true;
    if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => {
            if (barEl.value !== null) width.value = barEl.value.clientWidth;
        });
    }
    arrive();
    settle();
    readInset();
    nameSuccessors();
    window.addEventListener('resize', readInset);
    void document.fonts?.ready.then(() => {
        if (live) fonts.value += 1;
    });
});
onUpdated(nameSuccessors);
onBeforeUnmount(() => {
    live = false;
    clearTimeout(rest);
    observer?.disconnect();
    window.removeEventListener('resize', readInset);
});

function clear(): void {
    // First the collection, then the bar leaves.
    if (holdsFocus(barEl.value)) collection()?.focus();
    emit('clear');
}
function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    // An open tooltip is the topmost layer: its Escape comes before the bar's.
    if (document.querySelector('[data-slot="tooltip"]') !== null) return;
    if (takeListEscape(event)) clear();
}

function setMenu(id: string, open: boolean): void {
    if (open) openMenu.value = id;
    else if (openMenu.value === id) openMenu.value = null;
}

const anchorDoor = useAnchorDoor();

/** One action as a button, a link or a button with a menu. */
const BarAction: FunctionalComponent<{ action: RowMenuAction; id: string; glyph: boolean }> = ({
    action,
    id,
    glyph,
}) => {
    const icon =
        action.icon === undefined
            ? null
            : h(action.icon, { 'data-icon': 'inline-start', 'aria-hidden': 'true' });
    const shared = {
        variant: 'outline' as const,
        size: glyph ? ('icon-lg' as const) : ('sm' as const),
        'data-testid': action.testid,
        'data-bar-action': id,
        'aria-label': glyph ? action.label : undefined,
    };
    if (isSubmenuAction(action)) {
        const children = submenuRows(action);
        return h(
            RowActionsMenu,
            {
                open: openMenu.value === id,
                'onUpdate:open': (open: boolean) => setMenu(id, open),
                actions: children,
                menuLabel: action.label,
                reasonBelow: true,
                returnFocus: () => buttonOf(id) ?? collection(),
            },
            {
                trigger: () =>
                    h(
                        Button,
                        {
                            ...shared,
                            disabled: action.disabled === true || children.length === 0,
                        },
                        () => [
                            isBusyAction(action) ? h(Spinner, { size: 'sm' }) : icon,
                            glyph ? null : action.label,
                            glyph ? null : h(ChevronDownIcon),
                        ],
                    ),
            },
        );
    }
    const off = action.disabled === true;
    const hint = action.hint;
    const look = {
        ...shared,
        variant: action.danger === true ? ('destructive' as const) : shared.variant,
        // The glyph's name in a tooltip, unless the hint is what a tooltip says.
        tooltip: glyph && (hint === undefined || off),
    };
    const content = () => [icon, glyph ? null : action.label];
    const noted = (button: () => VNode): VNode =>
        hint === undefined ? button() : h(Tooltip, null, { trigger: button, content: () => hint });
    if (isLinkAction(action)) {
        const href = off ? null : menuHref(action.href);
        if (href !== null) {
            const link = anchorDoor(href, { target: action.target, download: action.download });
            return noted(() =>
                h(Button, { ...look, as: link.is, ...link.bind, ...link.on }, content),
            );
        }
        return h(Button, { ...look, disabled: true, disabledReason: hint }, content);
    }
    if (off) return h(Button, { ...look, disabled: true, disabledReason: hint }, content);
    return noted(() =>
        h(
            Button,
            {
                ...look,
                loading: isBusyAction(action),
                onClick: (event: MouseEvent) => {
                    // Where a dialog the action opens hands the focus back.
                    holdFocusReturn(event.currentTarget as HTMLElement);
                    action.handler();
                },
            },
            content,
        ),
    );
};
BarAction.props = ['action', 'id', 'glyph'];
</script>
<template>
    <div data-slot="selection-bar" :class="cn(SELECTION_BAR, props.class)">
        <div
            v-if="slots.default"
            ref="toolbarEl"
            data-slot="selection-bar-toolbar"
            :inert="covered || undefined"
            :class="cn(SELECTION_BAR_TOOLBAR, covered && SELECTION_BAR_COVERED)"
        >
            <slot />
        </div>
        <div
            v-if="shown"
            ref="barEl"
            role="group"
            :aria-label="labels.selectionBarLabel"
            data-slot="selection-bar-group"
            :data-docked="docked ? '' : undefined"
            :class="docked ? SELECTION_BAR_DOCKED : SELECTION_BAR_LINE"
            :style="
                docked && inset > 0 ? { bottom: `${inset}px`, paddingBottom: '0.75rem' } : undefined
            "
            @keydown="onKeydown"
        >
            <div ref="leadEl" data-slot="selection-bar-lead" :class="SELECTION_BAR_LEAD">
                <SelectionCount
                    slot-name="selection-bar-selection"
                    :words="words"
                    :clear-label="labels.tableClearSelection"
                    :size="docked ? 'lg' : 'sm'"
                    :compact="compact"
                    clear-testid="selection-bar-clear"
                    @clear="clear"
                />
                <Button
                    v-if="!compact && selectAll() !== null"
                    variant="ghost"
                    size="sm"
                    data-testid="selection-bar-select-all"
                    @click="emit('select-all')"
                    >{{ selectAll()?.label }}</Button
                >
            </div>
            <div
                v-if="buttons.length > 0 || rows().length > 0"
                data-slot="selection-bar-actions"
                :class="SELECTION_BAR_ACTIONS"
            >
                <template v-for="action in buttons" :key="keyOf(action)">
                    <BarAction :id="keyOf(action)" :action="action" :glyph="docked" />
                </template>
                <RowActionsMenu
                    v-if="rows().length > 0"
                    key="more"
                    :open="openMenu === 'more'"
                    :actions="rows()"
                    :menu-label="labels.moreActions"
                    :return-focus="() => moreButton() ?? collection()"
                    reason-below
                    @update:open="setMenu('more', $event)"
                >
                    <template #trigger>
                        <Button
                            variant="outline"
                            :size="docked ? 'icon-lg' : 'sm'"
                            data-testid="selection-bar-more"
                            :aria-label="docked ? labels.moreActions : undefined"
                        >
                            <Spinner v-if="moreBusy" size="sm" />
                            <EllipsisIcon v-else-if="docked" />
                            <template v-if="!docked"
                                >{{ labels.moreActions }}<ChevronDownIcon
                            /></template>
                        </Button>
                    </template>
                </RowActionsMenu>
            </div>
        </div>
        <span role="status" data-slot="selection-bar-status" :class="SELECTION_BAR_STATUS">{{
            said
        }}</span>
    </div>
</template>
