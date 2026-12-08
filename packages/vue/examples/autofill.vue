<script setup lang="ts">
import { AutoFillDialog, Button } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const open = ref(false);
const entries = [
    { value: 'chain', label: 'New chain' },
    { value: 'tyre', label: 'Tyre change' },
];
</script>

<template>
    <Button @click="open = true">Add a task</Button>
    <AutoFillDialog
        v-model:open="open"
        title="Add a task"
        :entries="entries"
        search-placeholder="Search tasks"
        cancel-label="Cancel"
        :confirm-label="(count) => `Add ${count} tasks`"
        already-label="On the job"
        empty-label="No task found"
    />
</template>
