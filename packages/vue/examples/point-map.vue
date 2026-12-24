<script setup lang="ts">
import { PointMap, type PointMapPoint } from '@noix-dev/brix-vue/point-map';
import { ref } from 'vue';

const vans: PointMapPoint[] = [
    { id: 'van-1', label: 'Van 1', lat: 50.9413, lng: 6.9583, tone: 'success', status: 'On a job' },
    { id: 'van-2', label: 'Van 2', lat: 50.9301, lng: 6.9502, tone: 'danger', status: 'Flat tyre' },
    { id: 'depot', label: 'Depot', lat: 50.9375, lng: 6.9603, tone: 'neutral', status: 'Closed' },
];
const chosen = ref<string | null>(null);
</script>

<template>
    <PointMap
        label="Vans on the road"
        tile-url="https://tiles.example/{z}/{x}/{y}.png"
        attribution="Tiles © Example Maps"
        :points="vans"
        @select="chosen = $event"
    >
        <template #popup="{ point }">
            <a :href="`/vans/${point.id}`">Open the jobs of {{ point.label }}</a>
        </template>
    </PointMap>
    <p>Chosen: {{ chosen ?? 'none' }}</p>
</template>
