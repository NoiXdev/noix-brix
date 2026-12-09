<script setup lang="ts">
import { DurationField, FormField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const minutes = ref<number | null>(90);
const refusal = ref<string | null>(null);
</script>

<template>
    <FormField v-slot="{ attrs }" label="Labour time" :error="refusal ?? undefined">
        <DurationField
            v-bind="attrs"
            v-model="minutes"
            :max="720"
            @refusal-change="refusal = $event"
        />
    </FormField>
</template>
