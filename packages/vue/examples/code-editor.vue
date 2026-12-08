<script setup lang="ts">
import { CodeEditor } from '@noix-dev/brix-vue/code-editor';
import { ref } from 'vue';

const code = ref('const wheel = 28;');
</script>

<template>
    <CodeEditor v-model="code" :content-attributes="{ 'aria-label': 'Job script' }" />
</template>
