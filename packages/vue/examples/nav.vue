<script setup lang="ts">
import { NavSidebar, NavTabBar, type NavNode } from '@noix-dev/brix-vue';

const items: NavNode[] = [
    { label: 'Repair jobs', to: '/jobs' },
    { label: 'Parts', to: '/parts' },
    { label: 'Customers', to: '/customers' },
];
</script>

<template>
    <NavSidebar aria-label="Workshop" :items="items" current="/jobs" />
    <NavTabBar label="Workshop" :items="items" current="/jobs" />
</template>
