<script setup lang="ts">
import { AddressField } from '@noix-dev/brix-vue';
import type { PostalAddress } from '@noix-dev/brix-core';
import { ref } from 'vue';

const shop = ref<PostalAddress | null>({
    street: 'Chain Lane',
    houseNumber: '12',
    postalCode: '20095',
    city: 'Hamburg',
    country: 'Germany',
});
</script>

<template>
    <AddressField v-model="shop" label="Workshop address" />
</template>
