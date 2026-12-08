<script setup lang="ts">
import { SplitButton } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const chosen = ref('nothing yet');
</script>

<template>
    <SplitButton
        testid="job-action"
        :primary="{ value: 'ready', label: 'Mark as ready' }"
        :items="[{ value: 'part', label: 'Order a part' }]"
        @select="chosen = $event"
    />
    <p>Chosen: {{ chosen }}</p>
</template>
