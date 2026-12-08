<script setup lang="ts">
import { RichEditor } from '@noix-dev/brix-vue/rich-editor';
import { ref } from 'vue';

const note = ref('<p>New rear tyre, 28 inch.</p>');
</script>

<template>
    <RichEditor v-model="note" :content-attributes="{ 'aria-label': 'Job notes' }" />
</template>
