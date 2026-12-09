<script setup lang="ts">
import { ChangeDiff, type ChangeEntry } from '@noix-dev/brix-vue';

const changes: ChangeEntry[] = [
    { field: 'Status', before: 'Waiting for part', after: 'Ready' },
    { field: 'Quote', before: '84.00', after: '96.50' },
    { field: 'Pick-up note', before: 'Call before noon', after: null },
    {
        field: 'Parts',
        list: {
            kept: ['Chain, 11-speed'],
            removed: ['Brake pads, front'],
            added: ['Brake pads, rear'],
        },
    },
];
</script>

<template>
    <ChangeDiff :changes="changes" />
</template>
