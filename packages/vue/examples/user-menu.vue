<script setup lang="ts">
import { UserMenu } from '@noix-dev/brix-vue';

const items = [
    { id: 'jobs', label: 'My repair jobs' },
    { id: 'settings', label: 'Settings' },
];
</script>

<template>
    <UserMenu name="Mara Quist" :items="items" />
</template>
