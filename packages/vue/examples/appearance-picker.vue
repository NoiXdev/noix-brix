<script setup lang="ts">
import { AppearancePicker } from '@noix-dev/brix-vue';
</script>

<template>
    <AppearancePicker :themes="['kingfisher', 'graphite']" storage-prefix="workshop" />
</template>
