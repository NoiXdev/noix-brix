<script setup lang="ts">
import { FormField, IpField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const network = ref('192.0.2.0/24');
</script>

<template>
    <FormField v-slot="{ attrs }" label="Bench network">
        <IpField v-bind="attrs" v-model="network" :kinds="['network']" />
    </FormField>
</template>
