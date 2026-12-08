<script setup lang="ts">
import { Label, SearchSelect } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const part = ref<string | number | null>(null);
const parts = [
    { value: 'chain', label: 'Chain' },
    { value: 'tube', label: 'Inner tube' },
    { value: 'brake-pad', label: 'Brake pad' },
];
</script>

<template>
    <Label for="part">Part</Label>
    <SearchSelect id="part" v-model="part" :options="parts" />
</template>
