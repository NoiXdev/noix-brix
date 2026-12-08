<script setup lang="ts">
import { ColourPicker } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const frame = ref('#0f766e');
</script>

<template>
    <ColourPicker v-model="frame" label="Frame colour" />
</template>
