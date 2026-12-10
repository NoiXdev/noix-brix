<script setup lang="ts">
import { Label, TimeZoneSelect } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const zone = ref<string | null>('Europe/Berlin');
</script>

<template>
    <Label for="workshop-zone">Workshop time zone</Label>
    <TimeZoneSelect id="workshop-zone" v-model="zone" />
</template>
