<script setup lang="ts">
import { FormField, KeyValueRows, type KeyValueRow } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const specs = ref<KeyValueRow[]>([
    { key: 'frame size', value: '56 cm' },
    { key: 'wheel', value: '28 in' },
]);
</script>

<template>
    <FormField label="Bike specs">
        <template #default="{ attrs }">
            <KeyValueRows v-model="specs" :aria-labelledby="attrs['aria-labelledby']" />
        </template>
    </FormField>
</template>
