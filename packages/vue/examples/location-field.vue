<script setup lang="ts">
import { FormField, LocationField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const pickUp = ref<{ lat: number; lng: number } | null>({ lat: 50.937531, lng: 6.960279 });
const refusal = ref<string | null>(null);
</script>

<template>
    <FormField v-slot="{ attrs }" label="Pick-up point" :error="refusal ?? undefined">
        <LocationField v-bind="attrs" v-model="pickUp" locate @refusal-change="refusal = $event" />
    </FormField>
</template>
