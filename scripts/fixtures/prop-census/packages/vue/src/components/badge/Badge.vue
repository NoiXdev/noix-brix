<script setup lang="ts">
withDefaults(
    defineProps<{
        size?: 'sm' | 'md' | 'lg';
        tone?: 'plain' | 'loud';
        bold?: boolean;
        round?: boolean;
        muted?: boolean;
        limit?: number;
        count?: number;
    }>(),
    { size: 'md', tone: 'plain', bold: false, count: 1, limit: 10 },
);
</script>

<template>
    <b><slot /></b>
</template>
