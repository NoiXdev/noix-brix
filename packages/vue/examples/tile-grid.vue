<script setup lang="ts">
import { TileGrid } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const photos = [
    { id: 1, name: 'Rear derailleur', taken: 'Monday', src: '/photos/derailleur.jpg' },
    { id: 2, name: 'Brake lever', taken: 'Monday', src: '/photos/lever.jpg' },
    { id: 3, name: 'Front wheel', taken: 'Tuesday', src: '/photos/wheel.jpg' },
];
const chosen = ref<(string | number)[]>([]);
const open = ref<number | null>(null);
</script>

<template>
    <TileGrid
        v-model:selected-keys="chosen"
        aria-label="Photos of the repair"
        :rows="photos"
        :row-key="(photo) => photo.id"
        :row-label="(photo) => photo.name"
        :current-key="open"
        @row-activate="open = $event.id"
    >
        <template #preview="{ row }"><img :src="row.src" alt="" /></template>
        <template #secondary="{ row }">{{ row.taken }}</template>
    </TileGrid>
</template>
