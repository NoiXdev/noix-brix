<script setup lang="ts">
import { ContextMenu } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const name = ref('Front wheel');
const actions = [
    { label: 'Rename', handler: () => (name.value = 'Front wheel, trued') },
    { label: 'Duplicate', handler: () => (name.value = 'Front wheel (copy)') },
    { label: 'Remove', danger: true, handler: () => (name.value = 'Removed') },
];
</script>

<template>
    <ContextMenu :actions="actions" label="Part actions">
        <div tabindex="0">{{ name }}</div>
    </ContextMenu>
</template>
