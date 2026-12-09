<script setup lang="ts">
import { SegmentedBar, type BarSegment } from '@noix-dev/brix-vue';

const phases: BarSegment[] = [
    { id: 'diagnosis', label: 'Diagnosis', value: 25 },
    { id: 'strip-down', label: 'Strip-down', value: 40 },
    { id: 'repair', label: 'Repair', value: 110 },
    { id: 'test-ride', label: 'Test ride', value: 15 },
    { id: 'clean-up', label: 'Clean-up', value: 20 },
];
</script>

<template>
    <SegmentedBar :segments="phases" unit="min" />
</template>
