<script setup lang="ts">
import { pickFiles } from '@noix-dev/brix-core';
import type { DroppedFiles } from '@noix-dev/brix-core';
import { Button, DropArea, useUiLabels } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const labels = useUiLabels();
const documents = ref(['quote-job-1042.pdf', 'front-wheel.jpg']);

function add(dropped: DroppedFiles): void {
    documents.value.push(...dropped.files.map((entry) => entry.path));
}
</script>

<template>
    <DropArea target="Job #1042" accept="application/pdf,image/*" hint="PDF or images" @files="add">
        <ul>
            <li v-for="name in documents" :key="name">{{ name }}</li>
        </ul>
        <Button @click="pickFiles({ multiple: true }).then(add)">{{ labels.uploadFiles }}</Button>
        <Button @click="pickFiles({ folder: true }).then(add)">{{ labels.uploadFolder }}</Button>
    </DropArea>
</template>
