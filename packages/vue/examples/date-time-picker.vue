<script setup lang="ts">
import { DateTimePicker } from '@noix-dev/brix-vue/date-time-picker';
import { ref } from 'vue';

const pickup = ref<string | null>('2026-12-10T14:30:00Z');
</script>

<template>
    <DateTimePicker v-model="pickup" aria-label="Bike pickup date and time" />
</template>
