<script setup lang="ts">
import { ref } from 'vue';
import { Stepper, type StepperStep } from '@noix-dev/brix-vue';

const steps: StepperStep[] = [
    { label: 'Customer', description: 'Mara Linden', state: 'done' },
    { label: 'Bike', description: 'Gravel 700c, size 54', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', state: 'current' },
    { label: 'Confirm', state: 'upcoming' },
];
const chosen = ref<string>('none');
</script>

<template>
    <Stepper :steps="steps" @step-select="(_index, step) => (chosen = step.label)" />
    <p>Chosen: {{ chosen }}</p>
</template>
