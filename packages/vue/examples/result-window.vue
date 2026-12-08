<script setup lang="ts">
import { Button, ResultWindow, type ResultSection } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const open = ref(false);
const query = ref('');
const sections: ResultSection[] = [
    {
        key: 'jobs',
        heading: 'Repair jobs',
        rows: [{ id: 'w1043', label: 'W-1043 New chain', opens: '/jobs/1043' }],
    },
];
</script>

<template>
    <Button @click="open = true">Search</Button>
    <ResultWindow v-model:open="open" v-model:query="query" :sections="sections" />
</template>
