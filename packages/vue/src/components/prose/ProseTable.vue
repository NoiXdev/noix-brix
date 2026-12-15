<script setup lang="ts">
import { enhanceProseTable, PROSE_LABELS, type ProseTableEnhancement } from '@noix-dev/brix-core';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The scroll box for a table written as a child of `Prose`, so that a wide table scrolls inside
 * its own box rather than widening the page. `Prose` draws the box (a 1px `--border` ring, 8px
 * radius) and its table; this part is only the box, and it moves nothing: the table is the slot,
 * where Vue put it.
 *
 * While the table is wider than the box, the box is a focus stop (`tabindex="0"`,
 * `role="region"`) named by the table's caption, else the label contract's `proseTable`
 * ("Table"), so a keyboard can scroll it with the arrows; once it fits it is no stop. That is
 * core's `enhanceProseTable`, run after mount, which also reads the box again when the table grows
 * with no change to the box (a picture in a cell loads). A bare child table, outside this part, is drawn
 * as a plain table and left alone. Attributes and a class fall through to the box.
 */
defineProps</* @vue-ignore */ ElementPassThrough>();

defineSlots<{
    /** The table. */
    default?(): unknown;
}>();

const labels = useFamilyLabels(PROSE_LABELS);
const root = ref<HTMLElement>();
let stop: ProseTableEnhancement | undefined;

onMounted(() => {
    if (root.value) stop = enhanceProseTable(root.value, { tableLabel: labels.value.proseTable });
});
watch(
    () => labels.value.proseTable,
    (tableLabel) => stop?.update({ tableLabel }),
);
onBeforeUnmount(() => {
    stop?.destroy();
    stop = undefined;
});
</script>

<template>
    <div ref="root" data-slot="prose-table">
        <slot />
    </div>
</template>
