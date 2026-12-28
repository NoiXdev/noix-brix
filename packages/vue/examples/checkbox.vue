<script setup lang="ts">
import { Checkbox, CheckboxField, Label } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const testRide = ref(false);
const notify = ref(true);
</script>

<template>
    <Checkbox id="test-ride" v-model="testRide" />
    <Label for="test-ride">Test ride after repair</Label>
    <CheckboxField
        v-model="notify"
        label="Notify the customer"
        description="Sends an email when the job is done."
    />
</template>
