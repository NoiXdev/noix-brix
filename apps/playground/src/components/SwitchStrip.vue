<script setup lang="ts">
import { Button, SegmentedChoice } from '@noix-dev/brix-vue';
import { computed } from 'vue';

/**
 * One row of switches for a prop a page wants the reader to operate. Pages used to hand-roll
 * these rows from buttons, and no two were alike; this is the one shape.
 *
 * Two shapes, told apart by `action`:
 *
 * - **Picking one of n** (the default). The package's own `SegmentedChoice`: a radiogroup, one
 *   tab stop, arrow keys that choose. A one-of-n choice is not a set of independent toggles, so
 *   it is not drawn as a group of `aria-pressed` buttons. Bind it with `v-model`.
 * - **`action`**. Each entry *does* something when pressed — the dialog page's size row opens a
 *   dialog at that step — and none is ever chosen, so there is no pressed or checked state to
 *   draw. A radiogroup would be wrong here (nothing is selected) and so would `aria-pressed`
 *   (nothing is toggled). Listen to `pick`.
 *
 * Test ids are `<name>-<id>` in both shapes, so two strips on one page cannot collide as long as
 * their names differ.
 */
const props = defineProps<{
    /** The prop this strip operates, for the label and the test ids. */
    name: string;
    /** One entry per value; `label` is what a reader sees. */
    options: { id: string; label: string }[];
    /** The chosen entry's id, when the strip picks one of n. */
    modelValue?: string;
    /** A strip whose entries each do something instead of selecting: no pressed state. */
    action?: boolean;
    /** What a screen reader calls the row; `name` when the prop's own name will do. */
    label?: string;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', id: string): void;
    (e: 'pick', id: string): void;
}>();

const groupLabel = computed(() => props.label ?? props.name);
const choices = computed(() => props.options.map((o) => ({ value: o.id, label: o.label })));
</script>

<template>
    <div v-if="props.action" role="group" :aria-label="groupLabel" class="flex flex-wrap gap-3">
        <Button
            v-for="option in props.options"
            :key="option.id"
            variant="outline"
            :data-testid="`${props.name}-${option.id}`"
            @click="emit('pick', option.id)"
        >
            {{ option.label }}
        </Button>
    </div>
    <SegmentedChoice
        v-else
        :model-value="props.modelValue ?? ''"
        :options="choices"
        :group-label="groupLabel"
        :testid-prefix="props.name"
        @update:model-value="emit('update:modelValue', $event)"
    />
</template>
