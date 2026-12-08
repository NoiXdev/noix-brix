<script setup lang="ts">
import { Button, Dialog } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const open = ref(false);
</script>

<template>
    <Button @click="open = true">Show job</Button>
    <Dialog v-model:open="open" title="Repair job 1042">
        New rear tyre and a brake adjustment.
    </Dialog>
</template>
