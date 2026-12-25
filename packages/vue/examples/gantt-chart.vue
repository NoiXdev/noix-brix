<script setup lang="ts">
import { GanttChart, type GanttTask } from '@noix-dev/brix-vue/gantt-chart';
import { ref } from 'vue';

const tasks = ref<GanttTask[]>([
    { key: 'parts', label: 'Parts' },
    {
        key: 'order',
        parentKey: 'parts',
        label: 'Order the frame',
        start: '2026-12-01',
        end: '2026-12-04',
        progress: 1,
    },
    {
        key: 'fit',
        parentKey: 'parts',
        label: 'Fit the groupset',
        start: '2026-12-07',
        end: '2026-12-09',
        dependsOn: ['order'],
    },
    {
        key: 'ready',
        label: 'Ready for pickup',
        start: '2026-12-10',
        milestone: true,
        dependsOn: ['fit'],
    },
]);
</script>

<template>
    <GanttChart :tasks="tasks" label="Frame rebuild" today="2026-12-07" />
</template>
