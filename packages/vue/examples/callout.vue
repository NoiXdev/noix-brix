<script setup lang="ts">
import { ref } from 'vue';
import { Button, Callout } from '@noix-dev/brix-vue';

const open = ref(true);
</script>

<template>
    <Callout
        v-if="open"
        tone="warning"
        title="Waiting for a part for 9 days"
        dismissible
        @dismiss="open = false"
    >
        The rear derailleur for job 1043 has not been delivered.
        <template #actions>
            <Button variant="outline" size="sm">Order elsewhere</Button>
        </template>
    </Callout>
</template>
