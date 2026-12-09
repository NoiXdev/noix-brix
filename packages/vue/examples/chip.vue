<script setup lang="ts">
import { Chip, ChipGroup } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const bikes = ref(['road bike']);
const repairs = ref(false);
</script>

<template>
    <Chip label="In workshop" tone="info" :count="12" />
    <Chip
        v-for="bike in bikes"
        :key="bike"
        :label="bike"
        kind="removable"
        @remove="bikes = bikes.filter((b) => b !== bike)"
    />
    <ChipGroup label="Job type">
        <Chip v-model:pressed="repairs" label="Repairs" kind="toggle" :count="41" />
    </ChipGroup>
</template>
