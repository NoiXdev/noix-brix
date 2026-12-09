<script setup lang="ts">
import { ChoiceCards, RadioGroup, type RadioOption } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const contact = ref('sms');
const contactOptions: RadioOption[] = [
    { value: 'sms', label: 'Text message' },
    { value: 'phone', label: 'Phone call' },
    {
        value: 'email',
        label: 'Email',
        disabled: true,
        reason: 'No email address on file for this customer.',
    },
];
const kind = ref('repair');
const kindOptions: RadioOption[] = [
    { value: 'repair', label: 'Repair', badge: 'Most common' },
    { value: 'service', label: 'Service' },
    { value: 'build', label: 'Custom build' },
];
</script>

<template>
    <RadioGroup
        v-model="contact"
        group-label="How should we tell the customer?"
        :options="contactOptions"
    />
    <ChoiceCards v-model="kind" group-label="What kind of job is this?" :options="kindOptions" />
</template>
