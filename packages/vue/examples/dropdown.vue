<script setup lang="ts">
import { Dropdown, type DropdownItem } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const status = ref('In workshop');
const items: DropdownItem[] = [
    { kind: 'action', label: 'Mark as ready', handler: () => (status.value = 'Ready') },
    { kind: 'action', label: 'Order a part', handler: () => (status.value = 'Waiting for a part') },
];
</script>

<template>
    <Dropdown label="Job actions" :items="items" />
    <p>{{ status }}</p>
</template>
