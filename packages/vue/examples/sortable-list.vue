<script setup lang="ts">
import { SortableList, type SortableItem } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const steps = ref<SortableItem[]>([
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
]);
</script>

<template>
    <SortableList
        :items="steps"
        label="Repair checklist"
        move-buttons
        @reorder="(next) => (steps = next)"
    />
</template>
