<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useAttrs } from 'vue';
import { useUiLabels } from '../../labels';
import { type ClassValue, cn } from '../../lib/cn';

/**
 * The one announcement for a set of skeletons. The skeletons are hidden from assistive
 * technology, so the group holds a visually hidden `role="status"` line, and marks the element
 * that holds the skeletons `aria-busy`. The line is a SIBLING of that element, never inside it:
 * assistive technology may withhold changes inside a busy subtree, so a line inside one could
 * never be spoken. The line is EMPTY at mount and takes its words one tick later: a live region
 * that is already on the page when its text arrives is announced, politely and once, where one
 * inserted already filled is announced unreliably. Not tried in a screen reader.
 *
 * Two elements follow the root: the status line (`data-slot="skeleton-group-status"`) and the
 * busy element (`data-slot="skeleton-group-busy"`, `aria-busy="true"`, which a caller cannot
 * change), which holds the skeletons. The caller's `class` and `style` land on the BUSY element,
 * because that is the one whose children are the skeletons: `class="grid gap-2"` lays them out.
 * Every other attribute lands on the root. The group draws no look of its own.
 *
 * `label` names what is loading ("Loading jobs"); unset, empty or whitespace it is the label
 * contract's `skeletonLoading`. The end of loading is not announced: the caller replaces the
 * group with what arrived.
 *
 * @slot default - - The skeletons.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const labels = useUiLabels();
const props = defineProps<{
    /** What is loading, as words. Unset or empty, the label contract's `skeletonLoading`. */
    label?: string;
}>();

// The layout belongs to the busy element; `aria-busy` is the family's, so it is dropped.
const rootAttrs = computed(() => {
    const rest = { ...attrs };
    delete rest.class;
    delete rest.style;
    delete rest['aria-busy'];
    return rest;
});
const text = computed(() => (props.label?.trim() ? props.label : labels.value.skeletonLoading));

const announced = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
    timer = setTimeout(() => {
        announced.value = true;
    }, 0);
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <div v-bind="rootAttrs" data-slot="skeleton-group">
        <span role="status" data-slot="skeleton-group-status" class="sr-only">{{
            announced ? text : ''
        }}</span>
        <div
            data-slot="skeleton-group-busy"
            aria-busy="true"
            :class="cn(attrs.class as ClassValue) || undefined"
            :style="attrs.style as any"
        >
            <slot />
        </div>
    </div>
</template>
