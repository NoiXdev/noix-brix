<script setup lang="ts">
import { FormField, Slider } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const tubes = ref(6);
</script>

<template>
    <FormField v-slot="{ attrs }" label="Spare tubes to keep">
        <Slider v-bind="attrs" v-model="tubes" :max="20" />
    </FormField>
</template>
