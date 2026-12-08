<script setup lang="ts">
import { DateRangePicker } from '@noix-dev/brix-vue/date-range-picker';
import { ref } from 'vue';

const from = ref('2026-12-10');
const to = ref('2026-12-14');
</script>

<template>
    <DateRangePicker v-model:from="from" v-model:to="to" aria-label="Workshop booking period" />
</template>
