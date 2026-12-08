<script setup lang="ts">
import { Rating } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const satisfaction = ref<number | null>(4);
</script>

<template>
    <Rating v-model="satisfaction" label="Customer satisfaction" />
</template>
