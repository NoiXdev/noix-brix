<script setup lang="ts">
import { moveTreeRow } from '@noix-dev/brix-core';
import {
    SortableTree,
    type SortableTreeMoveRequest,
    type SortableTreeNode,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';

const rows = ref<SortableTreeNode[]>([
    { key: 'drivetrain', label: 'Drivetrain', meta: '48 parts' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains', meta: '12' },
    { key: 'cassettes', parentKey: 'drivetrain', label: 'Cassettes', meta: '9' },
    { key: 'brakes', label: 'Brakes', meta: '28 parts' },
    { key: 'pads', parentKey: 'brakes', label: 'Pads', meta: '22' },
]);
const open = ref(['drivetrain']);
const selected = ref<string | null>(null);

function move(request: SortableTreeMoveRequest) {
    rows.value = moveTreeRow(rows.value, request);
}
</script>

<template>
    <SortableTree
        v-model:open="open"
        v-model:selected="selected"
        label="Part categories"
        :rows="rows"
        @move="move"
    />
</template>
