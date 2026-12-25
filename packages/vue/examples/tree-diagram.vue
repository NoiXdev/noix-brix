<script setup lang="ts">
import { moveTreeRow } from '@noix-dev/brix-core';
import { TreeDiagram, type TreeDiagramMoveRequest, type TreeDiagramNode } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const people = ref<TreeDiagramNode[]>([
    { key: 'owner', label: 'Mara Lind', detail: 'Owner', face: { initials: 'ML' } },
    { key: 'bench', parentKey: 'owner', label: 'Repair bench', detail: 'Jonas Weber' },
    { key: 'jonas', parentKey: 'bench', label: 'Jonas Weber', detail: 'Mechanic' },
    { key: 'ada', parentKey: 'bench', label: 'Ada Novak', detail: 'Mechanic' },
    { key: 'shop', parentKey: 'owner', label: 'Shop floor', detail: 'Lea Brandt' },
]);
const selected = ref<string | null>(null);

function move(request: TreeDiagramMoveRequest) {
    people.value = moveTreeRow(people.value, request);
}
</script>

<template>
    <TreeDiagram v-model:selected="selected" label="Workshop people" :nodes="people" :move="move" />
    <p>Selected: {{ selected ?? 'nobody' }}</p>
</template>
