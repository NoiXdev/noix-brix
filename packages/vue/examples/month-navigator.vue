<script setup lang="ts">
import { calendarMarks } from '@noix-dev/brix-core';
import { MonthNavigator } from '@noix-dev/brix-vue/month-navigator';
import { ref } from 'vue';

const date = ref('2026-12-09');
const jobs = [
    { id: 1, start: '2026-12-08T09:00:00+01:00', tone: 'success' as const },
    { id: 2, start: '2026-12-09T11:30:00+01:00' },
    { id: 3, start: '2026-12-09T14:00:00+01:00', tone: 'warning' as const },
    { id: 4, start: '2026-12-15T16:30:00+01:00' },
];
const marks = calendarMarks(jobs, 'Europe/Berlin');
</script>

<template>
    <MonthNavigator v-model:date="date" :marks="marks" />
</template>
