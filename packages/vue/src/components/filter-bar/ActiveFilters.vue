<script setup lang="ts">
import { FILTER_BAR_LABELS, formatLabel } from '@noix-dev/brix-core';
import {
    inject,
    nextTick,
    onBeforeUnmount,
    onBeforeUpdate,
    onUpdated,
    ref,
    watch,
    type HTMLAttributes,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Chip } from '../chip';
import { ACTIVE_FILTERS, ACTIVE_FILTERS_CHIP } from './filterBarClasses';
import { FILTER_BAR } from './filterBarContext';
import { focusFell, focusFirstIn } from './focusHandOff';
import type { ActiveFilter } from './types';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The filters that are on, one removable pill each, for a `FilterBar`'s `active` slot.
 *
 * Each pill is the shipped removable `Chip` in the neutral tone with a `--border` edge, cut at
 * 24ch; its remove button is named "Remove filter {label}" with the whole label. It never removes
 * itself: `remove` gives the filter's id and the page drops it. "Reset filters" is the bar's, so a
 * folded bar can keep it outside its region. When a pill goes, by its button or because the page
 * dropped it, while focus is on it, focus moves to the next pill, else the previous one (the
 * chip's own hand-on), and when no pill is left, to the bar (its "Reset filters", else its first
 * control left, else its own region). Outside a bar it goes to the root, which carries
 * `tabindex="-1"` for it. An empty list in a bar draws no "Reset filters" and no second row.
 *
 * The root draws nothing (`display: contents`), so the pills sit in the row around them.
 * `class` and every attribute land on it.
 */
const props = defineProps<
    {
        /** The filters that are on, in the order they are drawn. */
        filters: ActiveFilter[];
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    /** A pill's remove button was pressed: the filter's id. */
    (e: 'remove', id: string): void;
}>();

const labels = useFamilyLabels(FILTER_BAR_LABELS);
const bar = inject(FILTER_BAR, null);
const root = ref<HTMLElement | null>(null);

// The bar draws its Reset and its second row only while this draws a pill.
const key = Symbol('active-filters');
watch(
    () => props.filters.length,
    (count) => bar?.reportPills(key, count),
    { immediate: true },
);
onBeforeUnmount(() => bar?.reportPills(key, null));

// A pill goes while focus is in the row and no pill is left to take it: the chip's hand-on found
// no neighbour, so the focus fell to the body, and the bar (or, outside one, the root) takes it.
let heldFocus = false;
onBeforeUpdate(() => {
    heldFocus = root.value?.contains(document.activeElement) ?? false;
});
onUpdated(() => {
    if (!heldFocus) return;
    heldFocus = false;
    if (!focusFell()) return;
    if (bar) bar.handOff();
    else void nextTick(() => focusFell() && focusFirstIn(root.value));
});
</script>

<template>
    <div
        ref="root"
        data-slot="active-filters"
        tabindex="-1"
        :class="cn(ACTIVE_FILTERS, props.class)"
    >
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
