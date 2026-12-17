<script setup lang="ts">
import { Avatar, AvatarGroup, PresenceChip } from '@noix-dev/brix-vue';

const bench = [
    { name: 'Nadia Kraus' },
    { name: 'Finn Weber' },
    { name: 'Lea Brandt' },
    { name: 'Ole Jansen' },
    { name: 'Mira Holm' },
];
</script>

<template>
    <Avatar name="Nadia Kraus" presence="available" />
    <PresenceChip presence="busy" until="14:30" manual />
    <PresenceChip presence="away" name="Finn Weber" />
    <AvatarGroup :people="bench" summary />
</template>
