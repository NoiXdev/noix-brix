<script setup lang="ts">
import { BarChart, LineChart, ScatterChart } from '@noix-dev/brix-vue/chart';

const hours = ['2026-12-09T09:00Z', '2026-12-09T10:00Z', '2026-12-09T11:00Z'];
const series = [{ id: 'bench', label: 'On the bench', values: [4, 7, 5] }];
const jobs = [
    {
        id: 'brakes',
        label: 'Brakes',
        points: [
            { x: 1.5, y: 120 },
            { x: 0.5, y: 45 },
        ],
    },
];
</script>

<template>
    <BarChart label="Hours booked this week" :labels="['Mon', 'Tue', 'Wed']" :values="[4, 7, 5]" />
    <LineChart label="Bikes on the bench" :timestamps="hours" :series="series" />
    <ScatterChart label="Bills against time" x-label="Hours" y-label="Bill" :series="jobs" />
</template>
