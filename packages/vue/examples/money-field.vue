<script setup lang="ts">
import { FormField, MoneyField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const cents = ref<number | null>(2990);
const refusal = ref<string | null>(null);
</script>

<template>
    <FormField v-slot="{ attrs }" label="Brake pads, per pair" :error="refusal ?? undefined">
        <MoneyField
            v-bind="attrs"
            v-model="cents"
            currency="EUR"
            @refusal-change="refusal = $event"
        />
    </FormField>
</template>
