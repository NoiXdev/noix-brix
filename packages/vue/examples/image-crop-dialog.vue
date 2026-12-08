<script setup lang="ts">
import { Button } from '@noix-dev/brix-vue';
import { ImageCropDialog } from '@noix-dev/brix-vue/image-crop-dialog';
import { ref } from 'vue';

const open = ref(false);
</script>

<template>
    <Button @click="open = true">Crop the bike photo</Button>
    <ImageCropDialog
        :open="open"
        src="/photos/city-bike.jpg"
        @apply="open = false"
        @cancel="open = false"
    />
</template>
