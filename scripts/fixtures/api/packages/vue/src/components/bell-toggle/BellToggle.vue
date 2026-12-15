<script setup lang="ts">
import type { PrimitiveProps } from 'reka-ui';
import type { ButtonHTMLAttributes, HTMLAttributes } from 'vue';
import type { FixturePassThrough } from '../../lib/passThrough';
import BellClapper from './BellClapper.vue';

/**
 * A bell on the workshop bench that rings when a repair job is done. It stays quiet while
 * the job is open.
 *
 * A second paragraph that the description leaves out.
 *
 * @domTarget <button>
 */
const props = withDefaults(
    defineProps<
        PrimitiveProps & {
        /** Whether the bell is on. */
        modelValue: boolean;
        // The metal the bell is cast in.
        tone?: 'brass' | 'steel';
        label: string;
        muted?: boolean;
        open?: boolean;
        // eslint-disable-next-line vue/require-default-prop
        weight?: number;
        // TODO: name the units.
        size?: number;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ Pick<ButtonHTMLAttributes, 'type' | 'onClick'> &
        /* @vue-ignore */ FixturePassThrough
    >(),
    { tone: 'brass', open: undefined },
);
const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void;
    /** Rung once per press, with the count so far. */
    (e: 'ring', count: number): void;
}>();
defineSlots<{
    /** What the bell shows beside its label. */
    default(props: { ringing: boolean }): unknown;
}>();

/** Rings the bell once, as a press would. */
function ring(): void {
    emit('ring', 1);
}

defineExpose({ ring });
</script>

<template>
    <button :class="props.class" @click="emit('ring', 1)">
        <BellClapper />{{ label }}{{ tone }}<slot :ringing="modelValue" />
    </button>
</template>
