<script setup lang="ts">
import { computed, onMounted, ref, type HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { RESULT_COUNT, RESULT_COUNT_SHOWN } from './filterBarClasses';
import { countParts } from './countParts';

/**
 * How many results a filter leaves, "12 of 137 jobs", as a polite status.
 *
 * The words are `resultCount` from the label contract ("{shown} of {total} {noun}"), with the
 * shown number in the body ink at weight 600; `label` replaces the sentence whole. The status
 * region is in the document before it has words (its first render is empty and the words arrive
 * once it is mounted), because a change inside a region that is already there is what a screen
 * reader announces reliably. Its text changes only when a number, the noun or the label does, so
 * typing in a search field announces nothing until the page's answer moves the count.
 *
 * `class` and every attribute land on the region.
 */
const props = defineProps<{
    /** How many results are shown. */
    shown: number;
    /** How many there are without the filters. */
    total: number;
    /** What is counted, "jobs". */
    noun?: string;
    /** The whole text in place of "{shown} of {total} {noun}". */
    label?: string;
    class?: HTMLAttributes['class'];
}>();

const labels = useUiLabels();
const mounted = ref(false);
onMounted(() => (mounted.value = true));

const parts = computed(() =>
    countParts(labels.value.resultCount, props.shown, props.total, props.noun),
);
</script>

<template>
    <span data-slot="result-count" role="status" :class="cn(RESULT_COUNT, props.class)">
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
