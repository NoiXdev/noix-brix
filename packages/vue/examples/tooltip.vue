<script setup lang="ts">
import { Button, Tooltip } from '@noix-dev/brix-vue';
</script>

<template>
    <Tooltip>
        <template #trigger>
            <Button>Delete</Button>
        </template>
        <template #content>Removes repair job 1042 from the bench</template>
    </Tooltip>
</template>
