<script setup lang="ts">
import { PinField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const code = ref('');
</script>

<template>
    <PinField v-model="code" label="Bike locker code" />
</template>
