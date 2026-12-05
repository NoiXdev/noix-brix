<script setup lang="ts">
import { useForwardProps } from 'somewhere';
import type { SliderProps } from '../../lib/forwardable';

const props = defineProps<SliderProps & { class?: string }>();
const forwarded = useForwardProps(props);
</script>

<template>
    <input type="range" v-bind="forwarded" />
</template>
