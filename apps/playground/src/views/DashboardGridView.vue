<script setup lang="ts">
import type { DashboardItem } from '@noix-dev/brix-core';
import { DashboardGrid, StatTile } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const layout = ref<DashboardItem[]>([
    { id: 'bench', label: 'On the bench', x: 0, y: 0, w: 4, h: 2 },
    { id: 'ready', label: 'Ready for pick-up', x: 4, y: 0, w: 4, h: 2 },
    { id: 'turnaround', label: 'Average turnaround', x: 8, y: 0, w: 4, h: 2 },
]);
</script>

<template>
    <FamilyPage
        family="dashboard-grid"
        crumb="Data · Dashboard grid"
        title="Dashboard grid"
        lead="Widgets placed on a column grid with a fixed row height."
    >
        <template #variants>
            <DemoBlock
                title="The workshop overview"
                note="The plain view draws nothing of its own."
            >
                <DashboardGrid v-model="layout" label="Workshop overview">
                    <template #item="{ item }">
                        <StatTile :label="item.label" :value="3" />
                    </template>
                </DashboardGrid>
            </DemoBlock>
        </template>
        <template #form>
            <DemoBlock title="In a form" note="Edit mode beside the switch that turns it on.">
                <DashboardGrid v-model="layout" editing label="Workshop overview" />
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
