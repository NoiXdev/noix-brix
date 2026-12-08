<script setup lang="ts">
import { MorphSelect } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const related = ref<{ type: string; id: number } | null>(null);
const types = [
    { value: 'customer', label: 'Customer' },
    { value: 'job', label: 'Repair job' },
];

async function search(type: string, q: string) {
    return [{ id: 1, label: `${type} ${q}` }];
}
</script>

<template>
    <MorphSelect v-model="related" aria-label="Related record" :types="types" :search="search" />
</template>
