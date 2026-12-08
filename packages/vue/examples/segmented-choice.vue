<script setup lang="ts">
import { SegmentedChoice } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const size = ref('28');
const sizes = [
    { value: '26', label: '26 inch' },
    { value: '28', label: '28 inch' },
    { value: '29', label: '29 inch' },
];
</script>

<template>
    <SegmentedChoice v-model="size" :options="sizes" group-label="Wheel size" />
</template>
