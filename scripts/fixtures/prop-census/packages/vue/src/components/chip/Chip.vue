<script setup lang="ts">
defineProps<{
    label: string;
    tone?: 'neutral' | 'warm' | 'cool';
    dense?: boolean;
    hint?: string;
}>();
</script>

<template>
    <span>{{ label }}</span>
</template>
