<script setup lang="ts">
import { Slider } from '@noix-dev/brix-vue';
</script>

<template>
    <FamilyPage family="slider" title="Slider">
        <Slider :min="0" step="5" />
    </FamilyPage>
</template>
