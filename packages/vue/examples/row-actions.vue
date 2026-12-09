<script setup lang="ts">
import { RowActions } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const status = ref('In workshop');
const actions = [
    { label: 'Mark as ready', handler: () => (status.value = 'Ready') },
    { label: 'Order a part', handler: () => (status.value = 'Waiting for a part') },
    { label: 'Open job card', href: '/jobs/1042' },
];
</script>

<template>
    <RowActions :actions="actions">Job 1042: {{ status }}</RowActions>
</template>
