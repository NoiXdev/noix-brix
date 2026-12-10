<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { onBeforeUpdate, onUpdated, ref, type HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Chip } from '../chip';
import { ACTIVE_FILTERS, ACTIVE_FILTERS_CHIP, ACTIVE_FILTERS_RESET } from './filterBarClasses';
import type { ActiveFilter } from './types';

/**
 * The filters that are on, one removable pill each, and a "Reset filters" button after them.
 *
 * Each pill is the shipped removable `Chip` in the neutral tone with a `--border` edge, cut at
 * 24ch; its remove button is named "Remove filter {label}" with the whole label. It never removes
 * itself: `remove` gives the filter's id and the page drops it, and `reset` asks for every filter
 * to go. When a pill goes while its remove button holds focus, focus moves to the next pill (the
 * chip's own hand-on), and when no pill is left to take it, to "Reset filters".
 *
 * The root draws nothing (`display: contents`), so the pills and the button sit in the row around
 * them, the filter bar's second row beside a `ResultCount`. `class` and every attribute land on it.
 */
const props = defineProps<{
    /** The filters that are on, in the order they are drawn. */
    filters: ActiveFilter[];
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{
    /** A pill's remove button was pressed: the filter's id. */
    (e: 'remove', id: string): void;
    /** "Reset filters" was pressed. */
    (e: 'reset'): void;
}>();

const labels = useUiLabels();
const root = ref<HTMLElement | null>(null);
const reset = ref<HTMLButtonElement | null>(null);

// A pill goes while focus is in the row and no pill is left to take it: the chip's hand-on found
// no neighbour, so the focus fell to the body, and it is put on "Reset filters" in its place.
let heldFocus = false;
onBeforeUpdate(() => {
    heldFocus = root.value?.contains(document.activeElement) ?? false;
});
onUpdated(() => {
    if (!heldFocus) return;
    heldFocus = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    reset.value?.focus();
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
        <button
            ref="reset"
            data-slot="active-filters-reset"
            type="button"
            :class="ACTIVE_FILTERS_RESET"
            @click="emit('reset')"
        >
            {{ labels.filterReset }}
        </button>
    </div>
</template>
