<script setup lang="ts">
import type { SelectContentProps, SelectRootProps } from 'reka-ui';
import { pressure } from './pressure';

/** Shows a tyre's pressure in bar. */

/** Rounds a reading to one decimal: a helper, whose comment is not the component's. */
const rounded = (value: number): number => Math.round(value * 10) / 10;

const { bar = 3 } = defineProps<
    Pick<SelectRootProps, 'open' | 'defaultOpen'> &
        Pick<SelectContentProps, 'avoidCollisions'> & { bar?: number }
>();

/** Whether the pump is running. */
const inflating = defineModel<boolean>('inflating', { default: false });
const deflating = defineModel<boolean>('deflating', { default: false });

/** The pressure the gauge reads, in bar. */
const pressure = defineModel<number>();
</script>

<template>
    <span :data-inflating="inflating" :data-deflating="deflating">{{ rounded(pressure(bar)) }}</span>
</template>
