<script setup lang="ts">
import { FormField, TagInput } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const tags = ref<string[]>(['booked-online', 'warranty']);
const refusal = ref<string | null>(null);

function validate(tag: string): string | undefined {
    return /^[a-z0-9-]+$/.test(tag) ? undefined : 'Tags take lowercase letters, digits and dashes.';
}
</script>

<template>
    <FormField v-slot="{ attrs }" label="Job tags" :error="refusal ?? undefined">
        <TagInput
            v-bind="attrs"
            v-model="tags"
            :validate="validate"
            :is-locked="(tag) => tag === 'booked-online'"
            @refusal-change="refusal = $event"
        />
    </FormField>
</template>
