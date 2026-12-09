<script setup lang="ts">
import { Breadcrumbs, type BreadcrumbItem } from '@noix-dev/brix-vue';

const trail: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/' },
    { label: 'Customers', to: '/customers' },
    { label: 'Mara Linden', to: '/customers/mara-linden' },
    { label: 'Jobs', to: '/customers/mara-linden/jobs' },
    { label: 'Job #1042' },
];
</script>

<template>
    <Breadcrumbs :items="trail" />
</template>
