<script setup lang="ts">
import { toast } from '@noix-dev/brix-core';
import { Button, ToastHost } from '@noix-dev/brix-vue';
</script>

<template>
    <Button @click="toast.success('Job W-1043 is ready')">Mark as ready</Button>
    <ToastHost />
</template>
