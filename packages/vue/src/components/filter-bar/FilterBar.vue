<script setup lang="ts">
import { formatLabel, type BreakpointName } from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUpdate,
    onUpdated,
    ref,
    useId,
    useSlots,
    type HTMLAttributes,
} from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Button } from '../button';
import { FilterIcon } from '../icon';
import {
    FILTER_BAR_ACTIONS,
    FILTER_BAR_ACTIVE,
    FILTER_BAR_FOLD_COUNT,
    FILTER_BAR_REGION,
    FILTER_BAR_REGION_ACTIVE,
    FILTER_BAR_REGION_ROW,
    FILTER_BAR_ROW,
    FILTER_BAR_SEARCH,
    FILTER_BAR_SEARCH_FOLDED,
} from './filterBarClasses';

/**
 * A row of filter parts above a table or a list: a search field, quick filters and menus, actions
 * at the end, and, only while anything is filtered, a second row of active filters and a count.
 *
 * The bar is a `role="search"` landmark named by `label`. It owns no filter state: every part in
 * it reports to the page, which filters. The `search` slot holds the field (a `SearchField`), the
 * default slot the quick filters (toggle `Chip`s) and the filter menus, `actions` the page's own
 * buttons, pushed to the end, and `active` the second row (`ActiveFilters` and a `ResultCount`),
 * drawn only while the slot renders something.
 *
 * Below `foldBelow` (`md`) the bar folds: the first row keeps the search field and a "Filter"
 * disclosure button, with `activeCount` in a pill and in its name ("Filter, 2 active"); open, the
 * quick filters, the actions and the second row are drawn in the flow under it. Only one of the
 * two forms is in the document. When the second row goes while focus is inside it, focus moves to
 * the first input in the `search` slot.
 *
 * `class` and every attribute land on the root.
 *
 * @slot search - - The search field, first in the first row.
 * @slot default - - The quick filters and the filter menus.
 * @slot actions - - The page's own buttons, at the end of the first row.
 * @slot active - - The second row, drawn only while it renders something.
 */
const props = withDefaults(
    defineProps<{
        /** The landmark's name, "Filter jobs". */
        label: string;
        /** Below this breakpoint the bar folds behind a "Filter" button. */
        foldBelow?: BreakpointName;
        /** How many filters are on, drawn on the folded bar's button. */
        activeCount?: number;
        class?: HTMLAttributes['class'];
    }>(),
    { foldBelow: 'md', activeCount: undefined, class: undefined },
);

const slots = useSlots();
const labels = useUiLabels();
const wide = useBreakpoint(() => props.foldBelow);
const open = ref(false);
const regionId = useId();
const searchEl = ref<HTMLElement | null>(null);
const activeEl = ref<HTMLElement | null>(null);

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
const hasActive = () => hasContent(slots.active);

// The second row goes while focus is inside it: the focus would fall to the body, so it is handed
// to the field the reader was filtering with.
let heldFocus = false;
onBeforeUpdate(() => {
    heldFocus = activeEl.value?.contains(document.activeElement) ?? false;
});
onUpdated(() => {
    if (!heldFocus) return;
    heldFocus = false;
    if (activeEl.value?.isConnected) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    searchEl.value?.querySelector('input')?.focus();
});
</script>

<template>
    <div data-slot="filter-bar" role="search" :aria-label="props.label" :class="cn(props.class)">
        <div data-slot="filter-bar-row" :class="FILTER_BAR_ROW">
            <div
                v-if="slots.search"
                ref="searchEl"
                data-slot="filter-bar-search"
                :class="wide ? FILTER_BAR_SEARCH : FILTER_BAR_SEARCH_FOLDED"
            >
                <slot name="search" />
            </div>
            <template v-if="wide">
                <slot />
                <div
                    v-if="slots.actions"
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
            v-if="!wide && open"
            :id="regionId"
            data-slot="filter-bar-region"
            :class="FILTER_BAR_REGION"
        >
            <div v-if="hasContent(slots.default)" :class="FILTER_BAR_REGION_ROW"><slot /></div>
            <div v-if="slots.actions" data-slot="filter-bar-actions" :class="FILTER_BAR_REGION_ROW">
                <slot name="actions" />
            </div>
            <div
                v-if="hasActive()"
                ref="activeEl"
                data-slot="filter-bar-active"
                :class="FILTER_BAR_REGION_ACTIVE"
            >
                <slot name="active" />
            </div>
        </div>
        <div
            v-if="wide && hasActive()"
            ref="activeEl"
            data-slot="filter-bar-active"
            :class="FILTER_BAR_ACTIVE"
        >
            <slot name="active" />
        </div>
    </div>
</template>
