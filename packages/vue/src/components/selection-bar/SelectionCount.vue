<script setup lang="ts">
import Button from '../button/Button.vue';
import { XIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { SELECTION_COUNT, SELECTION_GROUP } from './selectionBarClasses';

/**
 * "Selected: 3 of 214" and the button that lets the selection go: the one part `SelectionBar` and
 * `DataTable`'s `selectionCount` both draw, so the two cannot drift apart. Private to the package.
 *
 * With `compact` given, the tooltip is there while Clear is worded too, shut, so a change of it
 * never mounts the button again and the focus on it stays.
 */
const props = withDefaults(
    defineProps<{
        /** The group's `data-slot`; the count's is it with `-count`. */
        slotName: string;
        /** The count's words, already worded. */
        words: string;
        /** The clear button's word, which is its name where only the glyph is drawn. */
        clearLabel: string;
        /** The clear button's size: the table's `xs`, the bar's `sm`, a docked bar's `lg`. */
        size?: 'xs' | 'sm' | 'lg';
        /** Whether Clear is a glyph with a tooltip. Left out, it is worded and has no tooltip. */
        compact?: boolean;
        clearTestid?: string;
    }>(),
    { size: 'sm', compact: undefined, clearTestid: undefined },
);
const emit = defineEmits<{ clear: [] }>();
</script>
<template>
    <span :data-slot="props.slotName" :class="SELECTION_GROUP"
        ><span :data-slot="`${props.slotName}-count`" :class="SELECTION_COUNT">{{
            props.words
        }}</span
        ><Button
            v-if="props.compact === undefined"
            variant="ghost"
            :size="props.size"
            :data-testid="props.clearTestid"
            @click="emit('clear')"
            ><XIcon />{{ props.clearLabel }}</Button
        ><Tooltip v-else as="label" :disabled="!props.compact">
            <template #trigger>
                <Button
                    variant="ghost"
                    :size="
                        props.compact ? (props.size === 'lg' ? 'icon-lg' : 'icon-sm') : props.size
                    "
                    :data-testid="props.clearTestid"
                    @click="emit('clear')"
                    ><XIcon />{{ props.compact ? '' : props.clearLabel }}</Button
                >
            </template>
            <template #content>{{ props.clearLabel }}</template>
        </Tooltip></span
    >
</template>
