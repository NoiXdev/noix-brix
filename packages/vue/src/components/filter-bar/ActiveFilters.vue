<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { inject, onBeforeUpdate, onUpdated, ref, type HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Chip } from '../chip';
import { ACTIVE_FILTERS, ACTIVE_FILTERS_CHIP } from './filterBarClasses';
import { FILTER_BAR } from './filterBarContext';
import type { ActiveFilter } from './types';

/**
 * The filters that are on, one removable pill each, for a `FilterBar`'s `active` slot.
 *
 * Each pill is the shipped removable `Chip` in the neutral tone with a `--border` edge, cut at
 * 24ch; its remove button is named "Remove filter {label}" with the whole label. It never removes
 * itself: `remove` gives the filter's id and the page drops it. "Reset filters" is the bar's, so a
 * folded bar can keep it outside its region. When a pill goes, by its button or because the page
 * dropped it, while focus is on it, focus moves to the next pill, else the previous one (the
 * chip's own hand-on), and when no pill is left, to the bar's "Reset filters".
 *
 * The root draws nothing (`display: contents`), so the pills sit in the row around them.
 * `class` and every attribute land on it.
 */
const props = defineProps<{
    /** The filters that are on, in the order they are drawn. */
    filters: ActiveFilter[];
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{
    /** A pill's remove button was pressed: the filter's id. */
    (e: 'remove', id: string): void;
}>();

const labels = useUiLabels();
const bar = inject(FILTER_BAR, null);
const root = ref<HTMLElement | null>(null);

// A pill goes while focus is in the row and no pill is left to take it: the chip's hand-on found
// no neighbour, so the focus fell to the body, and it is put on the bar's "Reset filters".
let heldFocus = false;
onBeforeUpdate(() => {
    heldFocus = root.value?.contains(document.activeElement) ?? false;
});
onUpdated(() => {
    if (!heldFocus) return;
    heldFocus = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    bar?.focusReset();
});
</script>

<template>
    <div ref="root" data-slot="active-filters" :class="cn(ACTIVE_FILTERS, props.class)">
        <Chip
            v-for="filter in props.filters"
            :key="filter.id"
            kind="removable"
            tone="neutral"
            :label="filter.label"
            :remove-label="formatLabel(labels.filterRemove, { label: filter.label })"
            :class="ACTIVE_FILTERS_CHIP"
            @remove="emit('remove', filter.id)"
        />
    </div>
</template>
