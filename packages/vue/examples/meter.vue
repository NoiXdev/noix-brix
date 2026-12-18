<script setup lang="ts">
import { Meter } from '@noix-dev/brix-vue';
</script>

<template>
    <Meter label="Bench hours booked this week" :value="31" :max="40" unit="h" />
</template>
