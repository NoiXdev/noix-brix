<script setup lang="ts">
import { DiffView } from '@noix-dev/brix-vue';

const before = [
    'Check the tyre pressure',
    'Clean and oil the chain',
    'Check both brakes',
    'Test ride',
].join('\n');

const after = [
    'Check the tyre pressure',
    'Clean the chain; measure wear with the gauge',
    'Check both brakes',
    'Test ride, at least 2 km',
].join('\n');
</script>

<template>
    <DiffView :before="before" :after="after" label="Changes to the service checklist" />
</template>
