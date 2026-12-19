<script setup lang="ts">
import { AvailabilityGrid, type AvailabilityDraft, type AvailabilityRow } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const date = ref('2026-12-10');
const draft = ref<AvailabilityDraft | null>({
    start: '2026-12-10T15:00:00+01:00',
    end: '2026-12-10T16:00:00+01:00',
});
const rows: AvailabilityRow[] = [
    {
        id: 'jonas',
        name: 'Jonas Weber',
        secondary: 'Mechanic',
        presence: 'meeting',
        blocks: [{ start: '2026-12-10T09:00:00+01:00', end: '2026-12-10T10:30:00+01:00' }],
        workingHours: [{ start: '2026-12-10T09:00:00+01:00', end: '2026-12-10T17:00:00+01:00' }],
    },
    {
        id: 'booth',
        name: 'Paint booth',
        kind: 'resource',
        blocks: [
            {
                start: '2026-12-10T15:30:00+01:00',
                end: '2026-12-10T16:30:00+01:00',
                kind: 'tentative',
                title: 'Frame respray',
            },
        ],
    },
];
</script>

<template>
    <AvailabilityGrid v-model:date="date" v-model:draft="draft" :rows="rows" />
</template>
