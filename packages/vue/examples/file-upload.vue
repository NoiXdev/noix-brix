<script setup lang="ts">
import { FileUpload } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const received = ref('no photo yet');
</script>

<template>
    <FileUpload @select="received = $event.name" />
    <p>Received: {{ received }}</p>
</template>
