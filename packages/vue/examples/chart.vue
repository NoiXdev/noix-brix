<script setup lang="ts">
import { BarChart } from '@noix-dev/brix-vue/chart';
</script>

<template>
    <BarChart :labels="['Mon', 'Tue', 'Wed']" :values="[4, 7, 5]" />
</template>
