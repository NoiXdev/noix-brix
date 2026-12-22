<script setup lang="ts">
import {
    TimelineRows,
    type TimelineBlock,
    type TimelineRow,
    type TimelineRowsChange,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';

const rows: TimelineRow[] = [
    { id: 'bench-1', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
    { id: 'bench-2', label: 'Bench 2', window: { start: '13:00', end: '17:00' } },
];
const blocks = ref<TimelineBlock[]>([
    { id: 'truing', rowId: 'bench-1', start: '09:00', end: '10:30', title: 'Wheel truing' },
    { id: 'brakes', rowId: 'bench-1', start: '10:00', end: '11:00', title: 'Brake bleed' },
    { id: 'fork', rowId: 'bench-2', start: '14:00', end: '15:30', title: 'Fork service' },
]);

function change(moved: TimelineRowsChange): void {
    blocks.value = blocks.value.map((block) =>
        block.id === moved.id
            ? { ...block, rowId: moved.rowId, start: moved.start, end: moved.end }
            : block,
    );
}
</script>

<template>
    <TimelineRows :rows="rows" :blocks="blocks" @change="change" />
</template>
