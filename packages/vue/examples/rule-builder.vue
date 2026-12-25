<script setup lang="ts">
import {
    ruleWords,
    RULE_BUILDER_LABELS,
    type RuleField,
    type RuleGroup,
} from '@noix-dev/brix-core';
import { RuleBuilder } from '@noix-dev/brix-vue/rule-builder';
import { ref } from 'vue';

// Which repair jobs get a text when they are done.
const fields: RuleField[] = [
    { key: 'customer.wantsText', label: 'Wants a text', group: 'Customer', type: 'boolean' },
    { key: 'bill.paid', label: 'Paid', group: 'Bill', type: 'boolean' },
    { key: 'job.total', label: 'Total', group: 'Job', type: 'money', currency: 'EUR' },
    { key: 'job.readySince', label: 'Ready since', group: 'Job', type: 'date' },
];
const rules = ref<RuleGroup>({
    key: 'g1',
    match: 'all',
    rules: [
        { key: 'r1', field: 'customer.wantsText', operator: 'is', value: true },
        { key: 'r2', field: 'bill.paid', operator: 'is', value: true },
    ],
});
</script>

<template>
    <RuleBuilder v-model="rules" :fields="fields" label="Send a text when" />
    <p>{{ ruleWords(rules, fields, RULE_BUILDER_LABELS) }}</p>
</template>
