<script setup lang="ts">
import { LogViewer, type LogLine } from '@noix-dev/brix-vue';

const lines: LogLine[] = [
    { kind: 'heading', text: 'Stock count import' },
    'info  Read 412 rows from the shelf scan',
    'info  Matched 398 parts by their number',
    { text: 'warn  Chain, 11-speed: counted twice', tone: 'warning' },
    'info  Brake pads, front: 24 on hand',
    { text: 'ok    Import finished', tone: 'success' },
];
</script>

<template>
    <LogViewer :lines="lines" label="Stock count import" />
</template>
