<script setup lang="ts">
import { PresenceChip, UserMenu } from '@noix-dev/brix-vue';

const items = [
    { id: 'jobs', label: 'My repair jobs' },
    { id: 'status', label: 'Change status…' },
    { id: 'settings', label: 'Settings' },
];
</script>

<template>
    <UserMenu name="Mara Quist" :items="items">
        <template #status>
            <PresenceChip presence="available" />
        </template>
    </UserMenu>
</template>
