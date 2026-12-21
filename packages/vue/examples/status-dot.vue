<script setup lang="ts">
import { StatusDot } from '@noix-dev/brix-vue';
</script>

<template>
    <StatusDot label="Server" tone="success" />
    <StatusDot label="Live updates" tone="danger" />
    <StatusDot label="Brake service" :tone="{ colour: '#f97316' }" />
</template>
