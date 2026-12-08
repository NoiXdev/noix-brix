<script setup lang="ts">
import { Checkbox, Label } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const testRide = ref(false);
</script>

<template>
    <Checkbox id="test-ride" v-model="testRide" />
    <Label for="test-ride">Test ride after repair</Label>
</template>
