<script setup lang="ts">
import { computed, inject, onMounted, ref, type HTMLAttributes } from 'vue';
import { FILTER_BAR_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { RESULT_COUNT, RESULT_COUNT_SHOWN } from './filterBarClasses';
import { countParts } from './countParts';
import { IN_BAR_STATUS } from './filterBarContext';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * How many results a filter leaves, "12 of 137 jobs", as a polite status.
 *
 * The words are `resultCount` from the label contract ("{shown} of {total} {noun}"), with the
 * shown number in the body ink at weight 600; `label` replaces the sentence whole. Its text
 * changes only when a number, the noun or the label does, so typing in a search field announces
 * nothing until the page's answer moves the count.
 *
 * In a `FilterBar`'s `count` slot it is the plain text of the bar's own status region, which is
 * mounted with the bar before any count exists: that is the place for it. On its own it is a
 * `role="status"` region whose first render is empty and whose words arrive once it is mounted,
 * which only helps if the page keeps it mounted: a region inserted with its first words, in one
 * task, is the case screen readers are known to drop.
 *
 * `class` and every attribute land on its root.
 */
const props = defineProps<
    {
        /** How many results are shown. */
        shown: number;
        /** How many there are without the filters. */
        total: number;
        /** What is counted, "jobs". */
        noun?: string;
        /** The whole text in place of "{shown} of {total} {noun}". */
        label?: string;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

const labels = useFamilyLabels(FILTER_BAR_LABELS);
// Inside the bar's status region the region is the bar's, and it is already there.
const inBarStatus = inject(IN_BAR_STATUS, false);
const mounted = ref(inBarStatus);
onMounted(() => (mounted.value = true));

const parts = computed(() =>
    countParts(labels.value.resultCount, props.shown, props.total, props.noun),
);
</script>

<template>
    <span
        data-slot="result-count"
        :role="inBarStatus ? undefined : 'status'"
        :class="cn(RESULT_COUNT, props.class)"
    >
        <template v-if="mounted">
            <template v-if="props.label !== undefined">{{ props.label }}</template>
            <template v-else
                >{{ parts.before
                }}<span
                    v-if="parts.shown !== ''"
                    data-slot="result-count-shown"
                    :class="RESULT_COUNT_SHOWN"
                    >{{ parts.shown }}</span
                >{{ parts.after }}</template
            >
        </template>
    </span>
</template>
