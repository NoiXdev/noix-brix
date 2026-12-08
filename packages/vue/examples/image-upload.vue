<script setup lang="ts">
import { ImageUpload } from '@noix-dev/brix-vue/image-upload';
import { ref } from 'vue';

const preview = ref<string | null>(null);
const original = ref<string | null>(null);

function keep(cropped: File, source?: File) {
    preview.value = URL.createObjectURL(cropped);
    if (source) original.value = URL.createObjectURL(source);
}

function clear() {
    preview.value = original.value = null;
}

const convertPdf = () => Promise.reject(new Error('Scan the page as an image instead'));
</script>

<template>
    <ImageUpload
        :has-file="preview !== null"
        :preview-url="preview"
        :recrop-url="original"
        :convert-pdf="convertPdf"
        @select="keep($event.cropped, $event.original)"
        @recrop="keep($event.cropped)"
        @remove="clear"
    />
</template>
