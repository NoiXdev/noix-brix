<script setup lang="ts">
import { IconPicker } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const symbol = ref('');
</script>

<template>
    <IconPicker v-model="symbol" label="Job symbol" />
</template>
