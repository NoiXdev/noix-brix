<script setup lang="ts">
import { ref } from 'vue';
import { TimerChip, type TimerChipState } from '@noix-dev/brix-vue';

const state = ref<TimerChipState>('running');
const startedAt = ref(Date.now() - 60 * 60 * 1000);
const elapsed = ref(0);

function pause() {
    elapsed.value += Date.now() - startedAt.value;
    state.value = 'paused';
}
function resume() {
    startedAt.value = Date.now();
    state.value = 'running';
}
function stop() {
    elapsed.value = 0;
    state.value = 'idle';
}
</script>

<template>
    <TimerChip
        :state="state"
        :started-at="startedAt"
        :elapsed="elapsed"
        label="Job #1042"
        @start="resume"
        @pause="pause"
        @resume="resume"
        @stop="stop"
    />
</template>
