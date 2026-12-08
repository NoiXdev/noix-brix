<script setup lang="ts">
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { ref } from 'vue';

const dropOff = ref('2026-12-10');
</script>

<template>
    <DatePicker v-model="dropOff" aria-label="Bike drop-off date" />
</template>
