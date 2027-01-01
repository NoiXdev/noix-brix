<script setup lang="ts">
import { FormField, WebAddressField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const page = ref('https://example.com');
</script>

<template>
    <FormField v-slot="{ attrs }" label="Page of the workshop">
        <WebAddressField v-bind="attrs" v-model="page" />
    </FormField>
</template>
