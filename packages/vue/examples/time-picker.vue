<script setup lang="ts">
import { TimePicker } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const pickup = ref('16:30');
</script>

<template>
    <TimePicker v-model="pickup" label="Bike ready for pickup" />
</template>
