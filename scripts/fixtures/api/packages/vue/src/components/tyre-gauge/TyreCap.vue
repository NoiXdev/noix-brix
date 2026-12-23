<script setup lang="ts" generic='U extends "bar" | "psi" = "bar"'>
import { ref } from 'vue';

/** The cap on a tyre's valve, read in the unit the caller names. */

defineProps<{ unit?: U }>();

/** The cap's last reading, in its unit. */
const reading = ref<number | undefined>(0);

/** Screws the cap back on. */
function close(force: number): boolean {
    return force > 0;
}

defineExpose({ reading, close });
</script>

<template>
    <span>{{ reading }}</span>
</template>
