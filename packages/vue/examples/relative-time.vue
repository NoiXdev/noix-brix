<script setup lang="ts">
import { RelativeTime } from '@noix-dev/brix-vue';

// Repair job 1042 was ready five minutes ago.
const readySince = Date.now() - 5 * 60_000;
</script>

<template>
    <p>
        Repair job 1042, ready since
        <RelativeTime :datetime="readySince" />
    </p>
</template>
