<script setup lang="ts">
import { FrameCentred, FrameListDetail } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const jobs = ['W-1042 · Drivetrain overhaul', 'W-1043 · Wheel build'];
const chosen = ref<string | null>(null);
</script>

<template>
    <FrameCentred>
        <template #bar>Cycle Workshop</template>
        <p>Three repair jobs are open.</p>
        <template #footer>Open Monday to Saturday</template>
    </FrameCentred>
    <FrameListDetail
        :open="chosen !== null"
        list-label="Repair jobs"
        :detail-label="chosen ?? undefined"
        @back="chosen = null"
    >
        <template #list>
            <button v-for="job in jobs" :key="job" type="button" @click="chosen = job">
                {{ job }}
            </button>
        </template>
        <template #detail>
            <p>{{ chosen }} is on the bench.</p>
        </template>
    </FrameListDetail>
</template>
