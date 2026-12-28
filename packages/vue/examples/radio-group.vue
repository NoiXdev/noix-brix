<script setup lang="ts">
import { ChoiceCards, Radio, RadioGroup, SortableList } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const contact = ref('sms');
const contactOptions = [
    { value: 'sms', label: 'Text message' },
    { value: 'email', label: 'Email', disabled: true, reason: 'No email address on file.' },
];
const kindOptions = [
    { value: 'repair', label: 'Repair', badge: 'Most common' },
    { value: 'service', label: 'Service' },
];
const views = ref([
    { id: 'bench', label: 'Bench overview' },
    { id: 'parts', label: 'Waiting for parts' },
]);
const startView = ref('bench');
</script>

<template>
    <RadioGroup
        v-model="contact"
        group-label="How should we tell the customer?"
        :options="contactOptions"
    />
    <ChoiceCards group-label="What kind of job is this?" :options="kindOptions" />
    <RadioGroup v-model="startView" group-label="Start view">
        <SortableList :items="views" label="Saved views" @reorder="views = $event">
            <template #item="{ item }">
                <Radio :value="item.id" :label="item.label" />
            </template>
        </SortableList>
    </RadioGroup>
</template>
