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
</script>

<template>
    <span>{{ rounded(pressure(bar)) }}</span>
</template>
