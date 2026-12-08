<script setup lang="ts">
import { Combobox } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const customer = ref<number | null>(null);
const customers = [
    { id: 1, label: 'Ines Carvalho' },
    { id: 2, label: 'Tomas Weber' },
];
</script>

<template>
    <Combobox v-model="customer" :options="customers" label="Customer" />
</template>
