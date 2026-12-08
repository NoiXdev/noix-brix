<script setup lang="ts">
import { NavSidebar, type NavNode } from '@noix-dev/brix-vue';

const items: NavNode[] = [
    { label: 'Repair jobs', to: '/jobs' },
    { label: 'Parts', to: '/parts' },
];
</script>

<template>
    <NavSidebar aria-label="Workshop" :items="items" current="/jobs" />
</template>
