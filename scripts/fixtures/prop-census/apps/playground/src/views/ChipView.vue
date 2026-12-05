<script setup lang="ts">
import { Chip } from '@noix-dev/brix-vue';
</script>

<template>
    <FamilyPage family="chip" title="Chip">
        <Chip label="First" tone="warm" dense />
        <Chip :label="dynamicLabel" aria-label="not a prop" />
    </FamilyPage>
</template>
