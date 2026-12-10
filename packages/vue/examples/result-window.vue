<script setup lang="ts">
import { ResultWindow, ResultWindowTrigger, type ResultSection } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const open = ref(false);
const query = ref('');
const sections: ResultSection[] = [
    {
        key: 'customers',
        heading: 'Customers',
        rows: [
            {
                id: 'c1',
                label: 'Linden, Mara',
                secondary: 'mara@example.org',
                leading: { kind: 'avatar', initials: 'ML' },
                opens: '/customers/1',
            },
        ],
    },
];
</script>

<template>
    <ResultWindowTrigger label="Search" :keys="['Ctrl', 'K']" @click="open = true" />
    <ResultWindow v-model:open="open" v-model:query="query" :sections="sections" />
</template>
