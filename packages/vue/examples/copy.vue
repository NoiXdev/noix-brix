<script setup lang="ts">
import { CodeSnippet, CopyField } from '@noix-dev/brix-vue';

const commands = 'workshop-labels pair "bench-2"\nworkshop-labels print --job 1042';
</script>

<template>
    <CopyField value="https://workshop.example.test/jobs/1042" label="Copy job link" />
    <CodeSnippet :code="commands" />
</template>
