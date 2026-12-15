<script setup lang="ts">
import { FILTER_BAR_LABELS, formatLabel, type BreakpointName } from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUpdate,
    nextTick,
    onUpdated,
    provide,
    reactive,
    ref,
    useId,
    useSlots,
    type HTMLAttributes,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Button } from '../button';
import { FilterIcon } from '../icon';
import {
    FILTER_BAR_ACTIONS,
    FILTER_BAR_ACTIVE,
    FILTER_BAR_FOLD_COUNT,
    FILTER_BAR_LINE_IDLE,
    FILTER_BAR_REGION,
    FILTER_BAR_REGION_ACTIVE,
    FILTER_BAR_REGION_ROW,
    FILTER_BAR_RESET,
    FILTER_BAR_RESET_FOLDED,
    FILTER_BAR_ROW,
    FILTER_BAR_SEARCH,
    FILTER_BAR_SEARCH_FOLDED,
    FILTER_BAR_STATUS,
} from './filterBarClasses';
import FilterBarStatus from './FilterBarStatus.vue';
import { FILTER_BAR } from './filterBarContext';
import { focusFell, focusFirstIn } from './focusHandOff';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A row of filter parts above a table or a list: a search field, quick filters and menus, actions
 * at the end, and, only while anything is filtered, a second row of active filters, "Reset
 * filters" and a count.
 *
 * The bar is a `role="search"` landmark named by `label`. It owns no filter state: every part in
 * it reports to the page, which filters. The `search` slot holds the field (a `SearchField`), the
 * default slot the quick filters (toggle `Chip`s) and the filter menus, `actions` the page's own
 * buttons, pushed to the end, `active` the pills (`ActiveFilters`) and `count` the result count (a
 * `ResultCount`). While `active` renders something the bar draws "Reset filters" after it and
 * emits `reset` when it is pressed.
 *
 * The bar's own `role="status"` region is mounted with the bar, empty, and the `count` slot is
 * drawn into it, so a screen reader that registered the region at the start hears the count when
 * it arrives and each time it changes; a `ResultCount` there is the region's plain text. Typing in
 * the field says nothing until the page's answer moves the count.
 *
 * Below `foldBelow` (`md`) the bar folds: the first row keeps the search field and a "Filter"
 * disclosure button, with `activeCount` in a pill and in its name ("Filter, 2 active"); open, the
 * quick filters, the actions and the pills are drawn in the flow under it. The count and Reset are
 * never folded: a line under the first row (under the open region) draws them, the count first.
 * Only one of the two forms is in the document, so anything in the default slot is unmounted
 * while the fold is shut and on a resize across `foldBelow`: its state is the page's. Where
 * `matchMedia` does not exist (a server render, jsdom) the bar is the folded form.
 *
 * When the pills or Reset go while focus is on them and no pill is left to take it, focus moves to
 * the bar's first control left (the search field's input, where there is one), else to the bar's
 * region itself, which carries `tabindex="-1"` for it, so it never falls to the page's body. An
 * `ActiveFilters` kept mounted with an empty list counts as nothing: no Reset, no second row.
 *
 * `class` and every attribute land on the root.
 *
 * @slot search - - The search field, first in the first row.
 * @slot default - - The quick filters and the filter menus.
 * @slot actions - - The page's own buttons, at the end of the first row.
 * @slot active - - The pills of the filters that are on; Reset is drawn while it renders something.
 * @slot count - - The result count, drawn into the bar's own status region.
 */
const props = withDefaults(
    defineProps<
        {
            /** The landmark's name, "Filter jobs". */
            label: string;
            /** Below this breakpoint the bar folds behind a "Filter" button. */
            foldBelow?: BreakpointName;
            /** How many filters are on, drawn on the folded bar's button. */
            activeCount?: number;
            /** The width of the search slot on a wide bar, any CSS length; never wider than the row. */
            searchWidth?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { foldBelow: 'md', activeCount: undefined, searchWidth: '260px', class: undefined },
);

const emit = defineEmits<{
    /** "Reset filters" was pressed. */
    (e: 'reset'): void;
}>();

const slots = useSlots();
const labels = useFamilyLabels(FILTER_BAR_LABELS);
const wide = useBreakpoint(() => props.foldBelow);
const open = ref(false);
const regionId = useId();
const lineEl = ref<HTMLElement | null>(null);
const pillsEl = ref<HTMLElement | null>(null);
const resetEl = ref<HTMLButtonElement | null>(null);

const rootEl = ref<HTMLElement | null>(null);
// The pills each `ActiveFilters` in the bar draws: a list kept mounted while empty is no content.
const pillLists = reactive(new Map<symbol, number>());
const pillsEmpty = computed(
    () => pillLists.size > 0 && [...pillLists.values()].every((n) => n === 0),
);

/** Once the update is done, a focus that fell goes to Reset, the first control, or the bar. */
function handOff(): void {
    void nextTick(() => {
        if (!focusFell()) return;
        if (resetEl.value) resetEl.value.focus();
        else focusFirstIn(rootEl.value);
    });
}

provide(FILTER_BAR, {
    handOff,
    reportPills(key, n) {
        if (n === null) pillLists.delete(key);
        else pillLists.set(key, n);
    },
});

const count = computed(() =>
    Number.isFinite(props.activeCount) && (props.activeCount as number) > 0
        ? (props.activeCount as number)
        : undefined,
);
const foldName = computed(() =>
    count.value === undefined
        ? undefined
        : formatLabel(labels.value.filterBarFoldCount, { count: count.value }),
);
const hasActiveSlot = () => hasContent(slots.active);
const hasActive = () => hasActiveSlot() && !pillsEmpty.value;
// The second row (the folded bar's line) takes room only while it holds more than the region.
const hasLine = () => hasActive() || hasContent(slots.count);

// The pills or Reset go while focus is on them: the focus would fall to the body, so it is handed
// to the bar's first control left (the field, where there is one), else to the bar itself.
let heldFocus = false;
onBeforeUpdate(() => {
    const focused = document.activeElement;
    heldFocus = [lineEl.value, pillsEl.value].some((el) => el?.contains(focused) ?? false);
});
onUpdated(() => {
    if (!heldFocus) return;
    heldFocus = false;
    handOff();
});
</script>

<template>
    <div
        ref="rootEl"
        data-slot="filter-bar"
        role="search"
        tabindex="-1"
        :aria-label="props.label"
        :class="cn(props.class)"
    >
        <div data-slot="filter-bar-row" :class="FILTER_BAR_ROW">
            <div
                v-if="hasContent(slots.search)"
                data-slot="filter-bar-search"
                :class="wide ? FILTER_BAR_SEARCH : FILTER_BAR_SEARCH_FOLDED"
                :style="wide ? { width: props.searchWidth } : undefined"
            >
                <slot name="search" />
            </div>
            <template v-if="wide">
                <slot />
                <div
                    v-if="hasContent(slots.actions)"
                    data-slot="filter-bar-actions"
                    :class="FILTER_BAR_ACTIONS"
                >
                    <slot name="actions" />
                </div>
            </template>
            <Button
                v-else
                data-slot="filter-bar-fold"
                type="button"
                variant="outline"
                size="sm"
                :aria-expanded="open"
                :aria-controls="open ? regionId : undefined"
                :aria-label="foldName"
                @click="open = !open"
            >
                <FilterIcon />{{ labels.filterBarFold
                }}<span
                    v-if="count !== undefined"
                    data-slot="filter-bar-fold-count"
                    aria-hidden="true"
                    :class="FILTER_BAR_FOLD_COUNT"
                    >{{ count }}</span
                >
            </Button>
        </div>
        <div
            v-if="wide"
            ref="lineEl"
            data-slot="filter-bar-active"
            :class="hasLine() ? FILTER_BAR_ACTIVE : FILTER_BAR_LINE_IDLE"
        >
            <slot v-if="hasActiveSlot()" name="active" />
            <button
                v-if="hasActive()"
                ref="resetEl"
                data-slot="filter-bar-reset"
                type="button"
                :class="FILTER_BAR_RESET"
                @click="emit('reset')"
            >
                {{ labels.filterReset }}
            </button>
            <FilterBarStatus :class="FILTER_BAR_STATUS"><slot name="count" /></FilterBarStatus>
        </div>
        <template v-else>
            <div
                v-if="open"
                :id="regionId"
                data-slot="filter-bar-region"
                :class="FILTER_BAR_REGION"
            >
                <div v-if="hasContent(slots.default)" :class="FILTER_BAR_REGION_ROW"><slot /></div>
                <div
                    v-if="hasContent(slots.actions)"
                    data-slot="filter-bar-actions"
                    :class="FILTER_BAR_REGION_ROW"
                >
                    <slot name="actions" />
                </div>
                <div
                    v-if="hasActiveSlot()"
                    ref="pillsEl"
                    :hidden="!hasActive() || undefined"
                    data-slot="filter-bar-active"
                    :class="FILTER_BAR_REGION_ACTIVE"
                >
                    <slot name="active" />
                </div>
            </div>
            <div
                ref="lineEl"
                data-slot="filter-bar-summary"
                :class="hasLine() ? FILTER_BAR_ACTIVE : FILTER_BAR_LINE_IDLE"
            >
                <FilterBarStatus><slot name="count" /></FilterBarStatus>
                <button
                    v-if="hasActive()"
                    ref="resetEl"
                    data-slot="filter-bar-reset"
                    type="button"
                    :class="cn(FILTER_BAR_RESET, FILTER_BAR_RESET_FOLDED)"
                    @click="emit('reset')"
                >
                    {{ labels.filterReset }}
                </button>
            </div>
        </template>
    </div>
</template>
