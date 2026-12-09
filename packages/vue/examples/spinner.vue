<script setup lang="ts">
import { Button, Spinner } from '@noix-dev/brix-vue';
</script>

<template>
    <form>
        <Button type="submit">Save job</Button>
        <Button type="button" variant="outline">Cancel</Button>
        <Spinner>Saving…</Spinner>
    </form>
</template>
