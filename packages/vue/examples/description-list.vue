<script setup lang="ts">
import { DescriptionList, type DescriptionItem } from '@noix-dev/brix-vue';

const facts: DescriptionItem[] = [
    { label: 'Customer', value: 'Mara Linden' },
    { label: 'Booked in', value: '2 December 2026' },
    { label: 'Frame number', value: 'WKS-54-7781-0429', copy: true },
    { label: 'Bike', value: 'Gravel 700c, size 54, with the long-reach brake calipers' },
    { label: 'Pick-up note', value: null },
    { label: 'Mechanic', value: 'Pavel Idris' },
];
</script>

<template>
    <DescriptionList :items="facts" :columns="3" />
</template>
