<script setup lang="ts">
import { Button, ConfirmDialog } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const open = ref(false);
</script>

<template>
    <Button @click="open = true">Cancel job</Button>
    <ConfirmDialog v-model:open="open" title="Cancel repair job 1042?" @confirm="open = false" />
</template>
