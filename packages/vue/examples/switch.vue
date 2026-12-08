<script setup lang="ts">
import { Label, Switch } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const express = ref(false);
</script>

<template>
    <Switch id="express" v-model="express" />
    <Label for="express">Express repair</Label>
</template>
