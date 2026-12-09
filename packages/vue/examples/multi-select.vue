<script setup lang="ts">
import { FormField, MultiSelect } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const chosen = ref<string[]>(['mara', 'pavel']);
const mechanics = [
    { value: 'mara', label: 'Mara Linden' },
    { value: 'tomas', label: 'Tomás Oyelaran' },
    { value: 'pavel', label: 'Pavel Idris' },
];
</script>

<template>
    <FormField v-slot="{ attrs }" label="Mechanics on the job">
        <MultiSelect v-bind="attrs" v-model="chosen" :options="mechanics" />
    </FormField>
</template>
