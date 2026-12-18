<script setup lang="ts">
import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { FormField, RecipientField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const contacts: RecipientSuggestion[] = [
    { name: 'Mara Linden', address: 'mara.linden@example.test', avatar: { initials: 'ML' } },
    { name: 'Hannah Voss', address: 'hannah.voss@example.test', avatar: { initials: 'HV' } },
    { name: 'Tomás Oyelaran', address: 't.oyelaran@example.test', avatar: { initials: 'TO' } },
    { name: 'Workshop team', address: 'team@example.test', group: { count: 4 } },
];
const recipients = ref<Recipient[]>([contacts[0]!]);
const shown = ref<RecipientSuggestion[]>([]);
const refusal = ref<string | null>(null);

function search(term: string): void {
    const text = term.trim().toLowerCase();
    shown.value = contacts.filter(
        (c) => text && `${c.name} ${c.address}`.toLowerCase().includes(text),
    );
}
const isKnown = (r: Recipient) => contacts.some((c) => c.address === r.address.toLowerCase());
</script>

<template>
    <FormField v-slot="{ attrs }" label="To" :error="refusal ?? undefined">
        <RecipientField
            v-bind="attrs"
            v-model="recipients"
            :suggestions="shown"
            :is-known="isKnown"
            placeholder="Add recipients"
            @search="search"
            @refusal-change="refusal = $event"
        />
    </FormField>
</template>
