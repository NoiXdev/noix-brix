<script setup lang="ts">
import {
    formatLabel,
    isNavCount,
    linkKey,
    NAV_LABELS,
    navCountTone,
    navCountTotal,
    type LinkMatch,
    type LinkTarget,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, provide, ref, useId, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useLinkDoor, type DrawnLink } from '../../lib/routerLink';
import { useTabBarInFrame } from '../../lib/tabBarPlace';
import { Dialog } from '../dialog';
import { EllipsisIcon } from '../icon';
import {
    NAV_TAB,
    NAV_TAB_BAR,
    NAV_TAB_BAR_FIXED,
    NAV_TAB_BAR_HIDE,
    NAV_TAB_COUNT,
    NAV_TAB_CURRENT,
    NAV_TAB_ITEM,
    NAV_TAB_LABEL,
    NAV_TAB_LIST,
    NAV_TAB_MORE_DOT,
    NAV_TAB_PILL,
    NAV_TAB_PILL_CURRENT,
    NAV_TAB_PILL_REST,
    NAV_TAB_SHEET,
    NAV_TAB_SHEET_COLUMN,
    navCountClass,
    navCountToneClass,
    navRailDotToneClass,
    navSidebarDrawerFooteredClass,
} from './navClasses';
import type { NavCountTone, NavNode } from './navNode';
import { matchedCurrent } from './NavNodes';
import NavSidebar from './NavSidebar.vue';
import { NAV_FOLLOWED } from './navRegistry';

/**
 * A tab bar for phones (stage 19's approved page, T2): three to five destinations at the foot of
 * the screen, beside the navigation column a phone keeps in a drawer. It reads the same `NavNode`
 * rows as `NavSidebar`'s object door (`label`, `to`, `icon`, `count`, `countTone`, `countLabel`),
 * draws them through the same link door, and takes the column's ground, `--sidebar`, so every
 * pairing it draws is one the column already holds (see `NAV_TAB_BAR`).
 *
 * `items` are the bar's entries: rows, three to five of them; a `section` node or a node with
 * `children` is not drawn in the bar, and nothing enforces the count. A row with a `to` is a link;
 * a row without one, or with a route object no link can be drawn for, is a button that emits
 * `select` with its node. `more` is the rest of the navigation, sections and groups included: a
 * last "More" entry (`navTabBarMore`) opens it in the dialog family's bottom sheet, drawn by a
 * `NavSidebar` column on `--sidebar` whose rows are at least 44px high (48px at the touch size).
 * Without `more`, or with an empty one, no More entry is drawn.
 *
 * THE CURRENT ENTRY is the one whose `to` matches `current`, by core's `currentLink` over the bar's
 * rows and the sheet's together (`match`, as in the column), so at most one destination is
 * current. It carries `aria-current="page"` and draws the ink, the weight, the `--sidebar-accent`
 * pill behind its glyph and the column's 3px `--accent-base` bar at the cell's top edge. A current
 * row inside the sheet marks More with the same look, and the sheet's row carries the
 * `aria-current`.
 *
 * COUNTS are the column's count pill at the glyph's top end, `neutral` or `danger`, both as a
 * number, capped by `countCap` (`99+`), on a 2px ring of the bar. The pill is `aria-hidden` and
 * the entry's name takes the count through a visually hidden span, `countLabel` or the full
 * number, as `NavItem` does. More draws the rail's 8px dot while its sheet holds a count, in the
 * danger tone when any count there is (core's `navCountTone`), and is described by the waiting
 * words (`navMenuWaiting`, the menu button's) with the sheet's total (`navCountTotal`).
 *
 * KEYBOARD. The bar is a `<nav>` named by `label`, holding a list of links and buttons. It takes no
 * tab role: its entries go to pages, so each is a tab stop and Tab moves through them; there are no
 * arrow keys. More is a button with `aria-haspopup="dialog"` and `aria-expanded`. The sheet is
 * named "More" too; Escape and a press on the scrim close it, a followed row closes it, and the
 * focus returns to More. The focus ring is the navigation row's inset ring, on the entry's cell.
 *
 * WHERE IT SITS. In `FrameSidebar`'s `tab-bar` slot the bar is in the frame's flow. Anywhere
 * else it is `fixed` at the foot of the viewport on layer 30, and the content leaves the bar's
 * height, `--brix-nav-tab-bar-height`, and the bottom safe area below itself. The bar is
 * hidden from `md` up (`hideFrom`, or `lg`); `null` writes no hidden class, for a caller who draws
 * the bar by its own rule. The bar is `--brix-nav-tab-bar-height` high (3.5rem, 4rem at the touch
 * size), and the bottom safe area is padding under the cells, never part of a target.
 *
 * Attributes land on the `<nav>`; `v-bind="$attrs"` comes before the bar's own `aria-label` and
 * `data-slot`, so those stay the bar's.
 *
 * @slot sheet-footer - - Pinned below the sheet's rows, outside their scroller, such as a user
 * menu's row; the sheet keeps the bottom safe area under it.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The bar's accessible name, as a navigation landmark's. */
            label: string;
            /** The bar's entries: three to five rows. A section or a group is not drawn. */
            items: NavNode[];
            /** The rest of the navigation, opened in a sheet by a last "More" entry. */
            more?: NavNode[];
            /** The current page, matched against the rows' `to` (a route object by content). */
            current?: LinkTarget;
            /** How `current` is matched: `exact` (the default) or `prefix`, as in `NavSidebar`. */
            match?: LinkMatch;
            /** How high a visible count may read: above it the count reads `cap+`. */
            countCap?: number;
            /** The breakpoint from which the bar is hidden; `null` hides it at none. */
            hideFrom?: 'md' | 'lg' | null;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'aria-label'>
    >(),
    {
        more: undefined,
        current: undefined,
        match: undefined,
        countCap: undefined,
        hideFrom: 'md',
        class: undefined,
    },
);
const emit = defineEmits<{
    /** A bar entry without a link was pressed. */
    select: [node: NavNode];
}>();

const slots = useSlots();
const labels = useFamilyLabels(NAV_LABELS);
const inFrame = useTabBarInFrame();
const linkDoor = useLinkDoor();
const waitingId = useId();

type Row = Extract<NavNode, { label: string }>;
const isRow = (node: NavNode): node is Row => !('section' in node) && !node.children?.length;

const sheetNodes = computed(() => props.more ?? []);
const hasMore = computed(() => sheetNodes.value.length > 0);
const matched = computed(() =>
    matchedCurrent([...props.items, ...sheetNodes.value], props.current, props.match),
);
const same = (to: LinkTarget | undefined): boolean =>
    to !== undefined && matched.value !== undefined && linkKey(to) === linkKey(matched.value);
// The destination is one of the sheet's rows: More is marked, and the sheet's row is current.
const inSheet = computed(
    () =>
        matched.value !== undefined &&
        matchedCurrent(sheetNodes.value, matched.value, undefined) !== undefined,
);
const waiting = computed(() => navCountTotal(sheetNodes.value));
const moreTone = computed(() => navCountTone(sheetNodes.value));

interface Entry {
    key: string;
    node: Row;
    link: DrawnLink | null;
    current: boolean;
    tone: NavCountTone;
    visible?: string;
    spoken?: string;
}
// A function called on every render, because the link door is read per render, as `NavItem` does.
function entries(): Entry[] {
    return props.items.filter(isRow).map((node, index) => {
        const shown = isNavCount(node.count);
        const cap = props.countCap;
        return {
            key: `${index}:${node.to === undefined ? node.label : linkKey(node.to)}`,
            node,
            link: linkDoor(node.to),
            current: same(node.to),
            tone: node.countTone ?? 'neutral',
            visible: shown
                ? cap !== undefined && node.count! > cap
                    ? `${cap}+`
                    : String(node.count)
                : undefined,
            spoken: shown ? (node.countLabel ?? String(node.count)) : undefined,
        };
    });
}
function press(entry: Entry, event: Event): void {
    if (entry.link === null) emit('select', entry.node);
    else entry.link.on.onClick?.(event);
}

const sheetOpen = ref(false);
// A row followed in the sheet closes it; its column passes this on to its rows.
provide(
    NAV_FOLLOWED,
    computed(() => (sheetOpen.value ? () => (sheetOpen.value = false) : null)),
);
</script>

<template>
    <nav
        v-bind="$attrs"
        :aria-label="label"
        data-slot="nav-tab-bar"
        :class="
            cn(
                NAV_TAB_BAR,
                hideFrom !== null && NAV_TAB_BAR_HIDE[hideFrom],
                !inFrame && NAV_TAB_BAR_FIXED,
                props.class,
            )
        "
    >
        <ul :class="NAV_TAB_LIST">
            <li v-for="entry in entries()" :key="entry.key" :class="NAV_TAB_ITEM">
                <component
                    :is="entry.link?.is ?? 'button'"
                    v-bind="entry.link ? entry.link.bind : { type: 'button' }"
                    data-slot="nav-tab"
                    :aria-current="entry.current ? 'page' : undefined"
                    :class="cn(NAV_TAB, entry.current && NAV_TAB_CURRENT)"
                    @click="press(entry, $event)"
                >
                    <span
                        data-slot="nav-tab-pill"
                        :class="
                            cn(
                                NAV_TAB_PILL,
                                entry.current ? NAV_TAB_PILL_CURRENT : NAV_TAB_PILL_REST,
                            )
                        "
                    >
                        <component :is="entry.node.icon" v-if="entry.node.icon" />
                        <span
                            v-if="entry.visible !== undefined"
                            aria-hidden="true"
                            data-slot="nav-tab-count"
                            :class="cn(navCountClass, navCountToneClass[entry.tone], NAV_TAB_COUNT)"
                            >{{ entry.visible }}</span
                        >
                    </span>
                    <span :class="NAV_TAB_LABEL">{{ entry.node.label }}</span>
                    <span v-if="entry.spoken !== undefined" class="sr-only">{{
                        entry.spoken
                    }}</span>
                </component>
            </li>
            <li v-if="hasMore" :class="NAV_TAB_ITEM">
                <button
                    type="button"
                    data-slot="nav-tab-more"
                    aria-haspopup="dialog"
                    :aria-expanded="sheetOpen ? 'true' : 'false'"
                    :aria-describedby="isNavCount(waiting) ? waitingId : undefined"
                    :data-current="inSheet ? '' : undefined"
                    :class="cn(NAV_TAB, inSheet && NAV_TAB_CURRENT)"
                    @click="sheetOpen = true"
                >
                    <span
                        data-slot="nav-tab-pill"
                        :class="
                            cn(NAV_TAB_PILL, inSheet ? NAV_TAB_PILL_CURRENT : NAV_TAB_PILL_REST)
                        "
                    >
                        <EllipsisIcon />
                        <span
                            v-if="moreTone !== undefined"
                            aria-hidden="true"
                            data-slot="nav-tab-more-dot"
                            :class="cn(NAV_TAB_MORE_DOT, navRailDotToneClass[moreTone])"
                        />
                    </span>
                    <span :class="NAV_TAB_LABEL">{{ labels.navTabBarMore }}</span>
                    <span v-if="isNavCount(waiting)" :id="waitingId" hidden>{{
                        formatLabel(labels.navMenuWaiting, { count: waiting })
                    }}</span>
                </button>
            </li>
        </ul>
        <Dialog
            v-if="hasMore"
            :open="sheetOpen"
            sheet
            hide-close
            :aria-label="labels.navTabBarMore"
            data-slot="nav-tab-sheet"
            :class="NAV_TAB_SHEET"
            @update:open="(value: boolean) => (sheetOpen = value)"
        >
            <NavSidebar
                :items="sheetNodes"
                :current="inSheet ? matched : undefined"
                :count-cap="countCap"
                :aria-label="labels.navTabBarMore"
                :class="
                    cn(NAV_TAB_SHEET_COLUMN, slots['sheet-footer'] && navSidebarDrawerFooteredClass)
                "
            >
                <template v-if="slots['sheet-footer']" #footer>
                    <slot name="sheet-footer" />
                </template>
            </NavSidebar>
        </Dialog>
    </nav>
</template>
