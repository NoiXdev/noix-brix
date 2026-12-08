<script setup lang="ts">
import { Button, PopoverPanel } from '@noix-dev/brix-vue';
</script>

<template>
    <PopoverPanel>
        <template #trigger>
            <Button>Wheel sizes</Button>
        </template>
        <template #panel>
            <p>26, 28 and 29 inch wheels are in stock.</p>
        </template>
    </PopoverPanel>
</template>
