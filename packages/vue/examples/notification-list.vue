<script setup lang="ts">
import { NotificationList } from '@noix-dev/brix-vue';

const items = [
    { id: 'W-1043', readAt: null },
    { id: 'W-1044', readAt: '2026-12-07T09:00:00Z' },
];
const filters = [{ key: 'all', label: 'All' }];
</script>

<template>
    <NotificationList :items="items" :filters="filters" active-filter="all">
        <template #row="{ item }">Job {{ item.id }} is ready</template>
    </NotificationList>
</template>
