<script setup lang="ts">
import { Tabs } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const tab = ref('jobs');
const items = [
    { value: 'jobs', label: 'Repair jobs' },
    { value: 'parts', label: 'Parts' },
];
</script>

<template>
    <Tabs v-model="tab" :items="items" list-label="Workshop">
        <template #jobs>Three bikes are on the bench.</template>
        <template #parts>Chains and tyres are on the shelf.</template>
    </Tabs>
</template>
