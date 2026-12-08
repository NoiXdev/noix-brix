<script setup lang="ts">
import { FilterCheckMenu, type FilterCheckOption } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const stages = ref<string[]>([]);
const options: FilterCheckOption[] = [
    { key: 'intake', label: 'Taken in', values: ['intake'] },
    { key: 'ready', label: 'Ready for collection', values: ['ready'] },
];
</script>

<template>
    <FilterCheckMenu v-model="stages" label="Stage" :options="options" />
</template>
