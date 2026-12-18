<script setup lang="ts">
import { ref } from 'vue';
import { TaskList, type TaskItem } from '@noix-dev/brix-vue';

const tasks = ref<TaskItem[]>([
    {
        id: 'photos',
        name: 'Uploading photos for job 1042',
        state: 'running',
        value: 9.6,
        max: 31,
        readout: '9.6 MB of 31 MB',
        pausable: true,
    },
    { id: 'catalogue', name: 'Importing the parts catalogue', state: 'running' },
    {
        id: 'invoices',
        name: 'Exporting the March invoices',
        state: 'failed',
        error: 'The archive refused the file.',
    },
]);

const set = (id: string, state: TaskItem['state']) =>
    (tasks.value = tasks.value.map((task) => (task.id === id ? { ...task, state } : task)));
</script>

<template>
    <TaskList
        :items="tasks"
        @cancel="(id) => set(id, 'cancelled')"
        @pause="(id) => set(id, 'paused')"
        @resume="(id) => set(id, 'running')"
        @retry="(id) => set(id, 'queued')"
        @remove="(id) => (tasks = tasks.filter((task) => task.id !== id))"
    />
</template>
