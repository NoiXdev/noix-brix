<script setup lang="ts">
/**
 * The build stamp's own line: the version and the commit, or the DEV mark. Private: `BuildStamp`
 * draws it on its own or inside its build part, so the markup is written once.
 */
defineProps<{
    version?: string;
    commit?: string | null;
}>();
</script>

<template>
    <span
        v-if="version === undefined"
        class="bg-warning/10 text-warning-on-wash rounded px-1.5 py-0.5 font-bold tracking-wider"
        >DEV</span
    >
    <template v-else
        >{{ version }}<span v-if="commit" class="font-mono"> · {{ commit }}</span></template
    >
</template>
