<script setup lang="ts">
import { Badge, Button, PageHeader } from '@noix-dev/brix-vue';
</script>

<template>
    <PageHeader title="#1042 Brake service" back-to="/jobs" back-label="Jobs">
        <template #badges>
            <Badge tone="info">On the bench</Badge>
        </template>
        <template #actions>
            <Button>Mark ready</Button>
        </template>
    </PageHeader>
</template>
