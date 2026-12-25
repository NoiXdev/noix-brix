<script setup lang="ts">
import { PieChart, type PieSlice } from '@noix-dev/brix-vue';

const jobs: PieSlice[] = [
    { id: 'tune-up', label: 'Tune-up', value: 42 },
    { id: 'brakes', label: 'Brakes', value: 28 },
    { id: 'wheels', label: 'Wheels and tyres', value: 23 },
    { id: 'drivetrain', label: 'Drivetrain', value: 17 },
    { id: 'e-bike', label: 'E-bike service', value: 11 },
    { id: 'bells', label: 'Bells', value: 5 },
    { id: 'lights', label: 'Lights', value: 4 },
];
</script>

<template>
    <PieChart :slices="jobs" label="Jobs by type this month" hole />
</template>
