<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useUiLabels } from '../../labels';

/**
 * The one announcement for a set of skeletons. The skeletons are hidden from assistive
 * technology, so the group holds a visually hidden `role="status"` line and marks itself
 * `aria-busy`. The line is EMPTY at mount and takes its words one tick later: a live region that
 * is already on the page when its text arrives is announced, politely and once, where one
 * inserted already filled is announced unreliably. Not tried in a screen reader.
 *
 * `label` names what is loading ("Loading jobs"); unset it is the label contract's
 * `skeletonLoading`. The group draws no look of its own: its root is a plain `div` that takes
 * the caller's `class`. The end of loading is not announced: the caller replaces the group with
 * what arrived.
 *
 * @slot default - - The skeletons.
 */
defineOptions({ inheritAttrs: true });
const labels = useUiLabels();
defineProps<{
    /** What is loading, as words. Unset, the label contract's `skeletonLoading`. */
    label?: string;
}>();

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
    <div data-slot="skeleton-group" aria-busy="true">
        <slot />
        <span role="status" data-slot="skeleton-group-status" class="sr-only">{{
            announced ? (label ?? labels.skeletonLoading) : ''
        }}</span>
    </div>
</template>
