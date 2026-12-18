<script setup lang="ts">
import type { DashboardItem } from '@noix-dev/brix-core';
import { Button, DashboardGrid, StatTile, SwitchField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

type Widget = DashboardItem & { value: number };

const editing = ref(false);
const layout = ref<Widget[]>([
    { id: 'bench', label: 'On the bench', value: 12, x: 0, y: 0, w: 4, h: 2 },
    { id: 'ready', label: 'Ready for pick-up', value: 5, x: 4, y: 0, w: 4, h: 2 },
    { id: 'turnaround', label: 'Average turnaround', value: 3, x: 8, y: 0, w: 4, h: 2 },
]);

function remove(id: string) {
    layout.value = layout.value.filter((widget) => widget.id !== id);
}
</script>

<template>
    <SwitchField v-model="editing" label="Arrange widgets" />
    <DashboardGrid v-model="layout" :editing="editing" label="Workshop overview">
        <template #item="{ item }">
            <StatTile :label="item.label" :value="item.value" />
        </template>
        <template #chrome="{ item }">
            <Button
                variant="ghost"
                size="icon-xs"
                :aria-label="`Remove ${item.label}`"
                @click="remove(item.id)"
            >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="2" />
                </svg>
            </Button>
        </template>
    </DashboardGrid>
</template>
