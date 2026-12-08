<script setup lang="ts">
import { parseBuild } from '@noix-dev/brix-core';
import { createUpdateCheck, UpdateNotice } from '@noix-dev/brix-vue';
import { onBeforeUnmount, onMounted } from 'vue';

const check = createUpdateCheck({
    build: { version: '1.4.2', commit: 'a3f9c21' },
    fetchVersion: async () => parseBuild(await (await fetch('/version.json')).json()),
});
const reload = () => window.location.reload();

onMounted(check.start);
onBeforeUnmount(check.stop);
</script>

<template>
    <UpdateNotice :available="check.available.value" @reload="reload" @dismiss="check.dismiss()" />
</template>
