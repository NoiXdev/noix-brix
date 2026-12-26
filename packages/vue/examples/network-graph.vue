<script setup lang="ts">
import { NetworkGraph, type GraphDocument, type GraphNode } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const parts: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes' },
        { key: 'gravel', label: 'Gravel bike', group: 'Bikes' },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'pads', label: 'Disc brake pads', group: 'Brakes' },
    ],
    edges: [
        { key: 'a', from: 'road', to: 'tube' },
        { key: 'b', from: 'gravel', to: 'tube' },
        { key: 'c', from: 'gravel', to: 'pads' },
    ],
};
const selected = ref<string[]>([]);
const pressed = ref('nothing');
const onPress = (node: GraphNode) => (pressed.value = node.label);
</script>

<template>
    <NetworkGraph
        v-model:selected="selected"
        label="Parts map"
        :model-value="parts"
        @node-press="onPress"
    />
    <p>Pressed: {{ pressed }}</p>
</template>
