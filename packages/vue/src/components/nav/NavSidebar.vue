<script setup lang="ts">
import { createReusableTemplate } from '@vueuse/core';
import { NAV_LABELS, navCountTotal, type LinkMatch, type LinkTarget } from '@noix-dev/brix-core';
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes, Ref, StyleValue } from 'vue';
import {
    computed,
    effectScope,
    inject,
    onMounted,
    provide,
    reactive,
    ref,
    shallowRef,
    useAttrs,
    useSlots,
    watch,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { XIcon } from '../icon';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { currentFocus, focusInDrawer, isShown } from './closeFocus';
import { Dialog } from '../dialog';
import {
    navColumnHeadClass,
    navColumnHeadRailClass,
    navDrawerBrandPanelClass,
    navDrawerCloseClass,
    navDrawerHeadClass,
    navDrawerPanelClass,
    navSidebarClass,
    navSidebarDrawerClass,
    navSidebarDrawerFooteredClass,
    navSidebarFooterClass,
    navSidebarFooteredClass,
    navSidebarRailClass,
    navSidebarRailRowsClass,
    navSidebarRowsClass,
} from './navClasses';
import type { NavNode } from './navNode';
import { NavNodes, matchedCurrent } from './NavNodes';
import { NAV_COLLAPSED, NAV_COUNTS, NAV_COUNT_CAP, NAV_DRAWER, NAV_FOLLOWED } from './navRegistry';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The navigation column, in three widths: 216px in the page, the 56px rail, and a drawer over
 * the page. It is written in one of two ways that draw the same menu: as markup (`NavSection`,
 * `NavGroup` and `NavItem` in the default slot) or as an object (`items`, walked into those same
 * three components). With `items` the default slot is not drawn.
 *
 * `collapsed` (the rail) and `open` (the drawer) belong to the consumer (ADR 0017); the column
 * only asks for a change. Nothing inside it toggles the rail, so `update:collapsed` is asked
 * for through the `toggle` the `#top` slot is given, for a consumer who wants the button there.
 * The `#top` slot is handed `{ collapsed, toggle }` so a search field can shrink with the rail.
 *
 * THE DEFAULT SLOT IS HANDED `{ collapsed }`, AND FOR THE REASON THE COMPONENT DOOR EXISTS. The
 * three components in it read the rail through `NAV_COLLAPSED`, which is not exported from the
 * package barrel and is not meant to be — but the spec's own argument for preferring markup over
 * an object is that an object door "breaks at the first row that is not a menu item: a separator
 * carrying a count, a live status line", and those are exactly the rows that have to shrink when
 * the column does. Without the scope a consumer's own row could not learn it was in a rail, so
 * the door preferred for arbitrary content was the one that could not shape it. It is the same
 * value the `#top` slot is given: `collapsed` is the RAIL, false in a drawer, which is always
 * the expanded column.
 *
 * THE ONE ASYMMETRY BETWEEN THE DOORS. They draw the same rows, but not the same behaviour: a markup
 * group's `open` is the consumer's (`:open` / `v-model:open`, ADR 0017), while an object group's is
 * kept inside the column, because a `NavNode` carries no open state to own and the plan leaves how
 * it is keyed to the builder. It opens by default when it holds the current page, and a press
 * overrides that until the column unmounts. A consumer who must drive open state writes markup.
 *
 * THE WIDTHS. `w-54` is 216px and `w-14` is 56px: `--spacing` is 0.25rem and Tailwind 4 spaces
 * are dynamic, so 54 steps are 13.5rem. A class name is not a drawn width, so what is drawn is
 * read in the browser, not here.
 *
 * THE DRAWER is the shipped edge `Dialog` (`edge="start"`), which owns the scrim, the focus
 * trap and dismissal; Escape and a press on the scrim arrive here as `update:open`. The panel
 * takes `w-54 max-w-[85vw]` through the dialog's `class`, which merges after its edge map's
 * `w-[95vw]`, and `p-0 gap-0` so the column, not the dialog's padding, is what fills it. The
 * record draws no drawer, so it takes the menu's own width and invents no look. A drawer is
 * always the expanded column; `collapsed` is ignored there. Without `#brand` it has no close
 * button of its own (`hide-close`): the scrim and Escape dismiss it.
 *
 * THE LANDMARK. The column is a `<nav>`. Several navigation landmarks on a page each need their
 * own accessible name, so pass `aria-label` (or `aria-labelledby`): attributes land on the
 * `<nav>`. In a drawer they also name the dialog, which has no heading: an `aria-label` is used
 * as it stands, and an `aria-labelledby` is resolved to the text of the element it points at
 * when the drawer is drawn (the `Dialog` itself reads only `aria-label`).
 *
 * A ROW IN THE RAIL NEEDS AN ICON (see `NavItem`): the rail prints no labels.
 *
 * THE FOOTER. A `#footer` slot is pinned below the rows and never scrolls: the column becomes a
 * wrapper that stops scrolling, the `<nav>` inside it holds the `#top` slot and the rows and
 * scrolls, and the footer follows the `<nav>` in `data-slot="nav-sidebar-footer"` (see "the column
 * around the `<nav>`" below).
 * It is handed `{ collapsed }`, like the default slot, so it can shrink with the rail, and it is
 * drawn in a drawer as well, below the rows. It draws no edge or ground of its own. Without it the
 * column is drawn as it always was, the `<nav>` its own scroller (see `navSidebarFooteredClass`).
 * Pinning needs a bounded height: in the page the column is as tall as the box the consumer puts
 * it in (a column in an unbounded box grows and nothing scrolls), and in a drawer it takes the
 * dialog body's height (`navSidebarDrawerFooteredClass`).
 *
 * CLOSING THE DRAWER ON NAVIGATION. With `closeOnNavigate`, a drawer asks for `update:open(false)`
 * when one of its rows is followed in place: the primary button, no modifier, no `target` other
 * than `_self`, and, for a plain anchor, not prevented by the consumer's own click handler. It is
 * asked for after the row's own handlers. A router link is followed before any consumer handler
 * runs (`handlerOrder.test.ts`), so a press on one always closes the drawer it is in. A consumer
 * who routes a plain anchor by hand (`@click.prevent`, then its own navigation) has prevented the
 * press, so the drawer stays open: that consumer closes it too, by setting `open` to false.
 *
 * CLOSING THE DRAWER ABOVE A BREAKPOINT. With `closeAbove` (a name of core's `BREAKPOINTS`), an
 * open drawer asks for `update:open(false)` when the viewport reaches that breakpoint, so a drawer
 * left open while the window widens past it gives the page back. It answers the change only: a
 * drawer opened on a viewport that is already wider stays open. Without `closeAbove`, or outside a
 * drawer, no media query is asked. A new `closeAbove` while the drawer is open starts from its own
 * answer: one that already matches closes nothing. When it closes the drawer and the focus was
 * inside it, the focus goes to the element the drawer opened from, if that is in the document and
 * shown; otherwise nothing is moved and the browser leaves the focus on the page, which is the
 * consumer's to place when the opener is hidden at that breakpoint. Focus that was outside the
 * drawer is never moved.
 *
 * COUNTS. A row's `count` is drawn at its end (see `NavItem`); `countCap` caps the visible text of
 * every count in the column (`99+`), and the screen reader still hears the full number. The
 * column reports what waits in it as `update:waiting`, on mount and whenever the sum CHANGES, and
 * never a sum it cannot see whole. The object door sums its nodes with core's `navCountTotal`, from
 * the data, so it reports from mount whether a drawer is open or shut. The markup door sums the
 * counts its mounted rows give, and a shut markup drawer mounts no rows: A MARKUP DRAWER CANNOT
 * FEED THE MENU BUTTON WHILE IT IS SHUT, which is when the button is seen. It says nothing while
 * shut (never a 0, and never a figure older than the rows), reports once its rows are all in when
 * it opens, and only if the total differs from what it said last. So a consumer of the markup door
 * passes the total to `NavMenuButton` themselves (core's `navCountTotal` over their own data, or
 * their own sum), or passes `items`. A rail group's rows moving into its flyout change nothing.
 * `NavMenuButton` draws the total as a dot on the top bar's menu button.
 *
 * THE COMPLETE DRAWER. A `#brand` slot in a drawer draws a header row above the rows: the brand
 * and a ghost close button ("Close menu", from the label contract), which takes the focus when
 * the drawer opens, whatever the brand holds, and asks for `update:open(false)`. The panel is then
 * `min(85vw, 288px)` wide instead of the column's 216px. Outside a drawer `#brand` is not drawn,
 * unless `columnBrand` asks for it (below). Without it the drawer is today's.
 *
 * THE BRAND AT THE HEAD OF THE COLUMN. With `columnBrand`, outside a drawer, `#brand` is drawn
 * as a head row at the top of the column, above the rows and outside their scroller, in
 * `data-slot="nav-sidebar-head"`: the drawer head's look without its close button, at least as
 * tall as the frame's bar (`--brix-frame-bar-height`, 46px where no frame writes it), so that the
 * head's rule meets the bar's when `FrameSidebar` puts its bar over the content column only. The
 * column is then the wrapper described below. `#brand` is handed `{ collapsed }`: in the rail the
 * head is centred in the rail's width and shows what the slot draws for it, such as the mark
 * alone. In a drawer `columnBrand` changes nothing: the brand is the complete drawer's header.
 *
 * A SIGN-OUT ROW in the footer is the consumer's, and the spec's recipe for it is a destructive
 * `NavItem`: `class` `text-destructive hover:text-sidebar-accent-foreground`, which draws
 * `--destructive` on `--sidebar` and the hover ink on the hover fill, both measured pairs. Neither
 * door draws it, because it is an action and not a page.
 *
 * THE COLUMN AROUND THE `<nav>`. With a footer, a complete drawer's header or the column's head, the
 * column is a
 * wrapper (`data-slot="nav-sidebar-column"`) that carries the column's classes, `class` and
 * `style`, so those two always land on the element that is the column; the `<nav>` inside it holds
 * the `#top` slot and the rows and scrolls, and the footer follows the `<nav>`, because a user
 * menu or a sign-out row is not navigation. Every other attribute still lands on the `<nav>`.
 * Without either, the `<nav>` is the column, as it always was. Select the column by the wrapper's
 * slot where it exists.
 *
 * `v-bind="$attrs"` comes before `data-slot` so a consumer attribute cannot overwrite the
 * selector anchor.
 *
 * @slot top { collapsed: boolean; toggle: () => void } - Above the rows, such as a search field;
 * handed whether the column is a rail and a `toggle` that asks for the other width.
 * @slot default { collapsed: boolean } - The column's `NavSection`, `NavGroup` and `NavItem` rows,
 * handed whether it is a rail. Not drawn when `items` is given.
 * @slot footer { collapsed: boolean } - Pinned below the rows, outside their scroller and after the
 * `<nav>`, such as a sign-out row; handed whether the column is a rail.
 * @slot brand { collapsed: boolean } - In a drawer, the brand drawn in the header row beside the
 * close button; with `columnBrand`, the brand at the head of the column. Handed whether the column
 * is a rail.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        // ADR 0017.

        /** Whether the column is folded to its narrow rail. The consumer owns it. */
        collapsed?: boolean;
        /** The drawer. Absent means the column is in the page, not over it. */
        drawer?: boolean;
        /** Whether the drawer is open. The consumer owns it. */
        open?: boolean;
        /** The object door. Absent means the markup door. */
        items?: NavNode[];
        /** The object door's current page, matched against a node's `to` (a route object by content). */
        current?: LinkTarget;
        /**
         * How the object door matches `current` against the rows' `to`: `exact` (the default), the
         * same destination; `prefix`, also a page under a row's path at a segment boundary
         * (`/settings` is current on `/settings/users`, never on `/settingsx`). The longest row wins
         * and the root (`/`) and a route object match exactly only, so at most one destination is
         * current (two rows with that same `to` both are).
         */
        match?: LinkMatch;
        /**
         * In a drawer, ask for `update:open(false)` when a row is followed in place. Absent, the
         * drawer stays open until it is dismissed.
         */
        closeOnNavigate?: boolean;
        /**
         * In a drawer, ask for `update:open(false)` when the viewport reaches this breakpoint while
         * the drawer is open. Absent, a widening window leaves the drawer as it is.
         */
        closeAbove?: BreakpointName;
        /** How high a row's visible count may read: above it the count reads `cap+`. */
        countCap?: number;
        /**
         * Outside a drawer, draw `#brand` as a head row at the top of the column, at the height of the
         * frame's bar. Absent, `#brand` is drawn in a drawer only.
         */
        columnBrand?: boolean;
        /**
         * The other half of `v-model:waiting`: the column reads nothing from it and writes it nowhere
         * (it reports through `update:waiting`). Declared so that the binding is not an attribute.
         */
        waiting?: number;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
const emit = defineEmits<{
    /**
     * Asked for through the `toggle` the `#top` slot is handed; nothing inside the column toggles
     * the rail.
     */
    'update:collapsed': [boolean];
    /**
     * Asked for when the drawer is dismissed (Escape, a press on the scrim), and with
     * `closeOnNavigate` when a row in it is followed, and with `closeAbove` when the viewport
     * reaches that breakpoint.
     */
    'update:open': [boolean];
    /**
     * The sum of the counts in the column, on mount and whenever it changes; a shut markup drawer
     * reports nothing (see COUNTS).
     */
    'update:waiting': [number];
}>();

const attrs = useAttrs();
// With a wrapper around the `<nav>`, `style` goes to the wrapper with `class`, so the two always
// land on the element that is the column; every other attribute stays on the `<nav>`. A function
// called on render, because attrs are not reactive.
function navAttrs(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'style'));
}

// A function, called on every render: attrs are not reactive, and the element an
// `aria-labelledby` points at is read from the document when the drawer is drawn.
function dialogName(): string | undefined {
    const label = attrs['aria-label'];
    if (typeof label === 'string' && label.trim()) return label;
    const ids = attrs['aria-labelledby'];
    // No document in a server render: there is nothing to read the name from.
    if (typeof ids !== 'string' || typeof document === 'undefined') return undefined;
    const text = ids
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
        .filter(Boolean)
        .join(' ');
    return text || undefined;
}
// The object door's groups' open state, keyed by node path (see NavNodes).
const openState = reactive<Record<string, boolean>>({});
const rail = computed(() => !props.drawer && !!props.collapsed);
provide(NAV_COLLAPSED, rail);
provide(
    NAV_DRAWER,
    computed(() => !!props.drawer),
);
// A column that is not a drawer closing on navigation passes on what encloses it: the sheet of
// a tab bar's More entry holds a column and closes when one of its rows is followed.
const enclosing = inject(NAV_FOLLOWED, ref(null));
provide(
    NAV_FOLLOWED,
    computed(() =>
        props.drawer && props.open && props.closeOnNavigate
            ? () => emit('update:open', false)
            : enclosing.value,
    ),
);
// The focus the drawer opened from, and whether focus was inside it when `closeAbove` closed it.
// The Dialog's own return is not used for that close: it moves focus even when it was on the page
// and does not ask whether the opener can take it.
let openedFrom: HTMLElement | null = null;
let closing: { focusInside: boolean } | null = null;
watch(
    () => props.open,
    (open) => {
        if (open) {
            openedFrom = currentFocus();
            closing = null;
        }
    },
    { immediate: true, flush: 'sync' },
);
// A complete drawer opens on its close button, named, rather than on whatever the brand holds
// first; a drawer without a brand keeps the dialog's own choice.
const closeEl = shallowRef<{ $el: HTMLElement } | null>(null);
function onOpenAutoFocus(event: Event): void {
    const close = closeEl.value?.$el;
    if (!branded.value || !(close instanceof HTMLElement)) return;
    event.preventDefault();
    close.focus();
}
function onCloseAutoFocus(event: Event): void {
    const request = closing;
    closing = null;
    if (request === null) return;
    event.preventDefault();
    if (request.focusInside && openedFrom !== null && isShown(openedFrom)) openedFrom.focus();
}

// Asked only of a drawer given `closeAbove`, in a scope of its own that a new target or a
// column leaving the drawer stops, so a column that does not opt in asks no media query.
watch(
    () => (props.drawer ? props.closeAbove : undefined),
    (target, _previous, onCleanup) => {
        if (target === undefined) return;
        const scope = effectScope();
        scope.run(() => {
            const wide = useBreakpoint(target);
            watch(wide, (now) => {
                if (!now || !props.drawer || !props.open) return;
                closing = { focusInside: focusInDrawer('nav-sidebar') };
                emit('update:open', false);
            });
        });
        onCleanup(() => scope.stop());
    },
    { immediate: true },
);
const slots = useSlots();
const labels = useFamilyLabels(NAV_LABELS);

// What waits in the column: the markup door's mounted rows tell it, the object door is summed.
provide(
    NAV_COUNT_CAP,
    computed(() => props.countCap),
);
const rowCounts = shallowRef<Readonly<Ref<number>>[]>([]);
provide(NAV_COUNTS, {
    register(count) {
        rowCounts.value = [...rowCounts.value, count];
        return () => {
            rowCounts.value = rowCounts.value.filter((entry) => entry !== count);
        };
    },
});
const waiting = computed(() =>
    props.items
        ? navCountTotal(props.items)
        : rowCounts.value.reduce((sum, count) => sum + count.value, 0),
);
// The `<nav>` while it is in the document: a markup drawer's rows are mounted exactly then. A
// function ref, so that knowing it adds nothing to the markup.
const navEl = shallowRef<Element | null>(null);
function markNav(element: unknown): void {
    navEl.value = element instanceof Element ? element : null;
}
// What was last reported, so that only a change is: a reopen that finds the same total says
// nothing. A markup door reads its rows only while the `<nav>` is in the document, and a post
// flush reads them once they have all registered, so neither a 0 nor a partial sum is said.
let reported: number | null = null;
function report(total: number): void {
    if (total === reported) return;
    reported = total;
    emit('update:waiting', total);
}
function reportIfSeen(): void {
    if (props.items || navEl.value !== null) report(waiting.value);
}
onMounted(() => {
    reportIfSeen();
    watch([waiting, navEl, () => !!props.items], reportIfSeen, { flush: 'post' });
});
const branded = computed(() => !!props.drawer && !!slots.brand);
// The brand at the head of a column in the page.
// One `v-if` chain with the drawer's header, so a column with a footer and neither keeps the one
// placeholder it always rendered.
const headed = computed(() => !props.drawer && !!props.columnBrand && !!slots.brand);
// A wrapper around the `<nav>` where something that is not navigation sits beside it.
const framed = computed(() => !!slots.footer || branded.value || headed.value);
// Without the wrapper the `<nav>` is the column as it always was. Its `<template v-if="false" />`
// stands where the footer's placeholder stood, so that column renders byte for byte the markup it
// rendered before the wrapper existed.

const [DefineColumn, ReuseColumn] = createReusableTemplate();
const [DefineRows, ReuseRows] = createReusableTemplate();
</script>

<template>
    <DefineRows>
        <slot name="top" :collapsed="rail" :toggle="() => emit('update:collapsed', !rail)" />
        <NavNodes
            v-if="items"
            :nodes="items"
            :current="matchedCurrent(items, current, match)"
            :state="openState"
        />
        <slot v-else :collapsed="rail" />
    </DefineRows>
    <DefineColumn>
        <div
            v-if="framed"
            data-slot="nav-sidebar-column"
            :data-rail="rail ? '' : undefined"
            :style="$attrs.style as StyleValue"
            :class="
                cn(
                    navSidebarClass,
                    navSidebarFooteredClass,
                    rail && navSidebarRailClass,
                    drawer && navSidebarDrawerClass,
                    drawer && navSidebarDrawerFooteredClass,
                    props.class,
                )
            "
        >
            <div
                v-if="headed"
                data-slot="nav-sidebar-head"
                :class="cn(navColumnHeadClass, rail && navColumnHeadRailClass)"
            >
                <slot name="brand" :collapsed="rail" />
            </div>
            <div v-else-if="branded" data-slot="nav-sidebar-head" :class="navDrawerHeadClass">
                <slot name="brand" :collapsed="rail" />
                <Button
                    ref="closeEl"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    :class="navDrawerCloseClass"
                    :aria-label="labels.navCloseMenu"
                    @click="emit('update:open', false)"
                >
                    <XIcon />
                </Button>
            </div>
            <nav
                :ref="markNav"
                v-bind="navAttrs()"
                data-slot="nav-sidebar"
                :class="cn(navSidebarRowsClass, rail && navSidebarRailRowsClass)"
            >
                <ReuseRows />
            </nav>
            <div v-if="$slots.footer" data-slot="nav-sidebar-footer" :class="navSidebarFooterClass">
                <slot name="footer" :collapsed="rail" />
            </div>
        </div>
        <nav
            v-else
            :ref="markNav"
            v-bind="$attrs"
            data-slot="nav-sidebar"
            :data-rail="rail ? '' : undefined"
            :class="
                cn(
                    navSidebarClass,
                    rail && navSidebarRailClass,
                    drawer && navSidebarDrawerClass,
                    props.class,
                )
            "
        >
            <ReuseRows />
            <template v-if="false" />
        </nav>
    </DefineColumn>
    <Dialog
        v-if="drawer"
        :open="!!open"
        edge="start"
        hide-close
        :aria-label="dialogName()"
        :class="cn(navDrawerPanelClass, branded && navDrawerBrandPanelClass)"
        @update:open="(value: boolean) => emit('update:open', value)"
        @open-auto-focus="onOpenAutoFocus"
        @close-auto-focus="onCloseAutoFocus"
    >
        <ReuseColumn />
    </Dialog>
    <ReuseColumn v-else />
</template>
