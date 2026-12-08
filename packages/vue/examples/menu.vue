<script setup lang="ts">
import { Button, MenuContent, MenuItem, MenuRoot, MenuTrigger } from '@noix-dev/brix-vue';
</script>

<template>
    <MenuRoot>
        <MenuTrigger as-child>
            <Button>Job actions</Button>
        </MenuTrigger>
        <MenuContent>
            <MenuItem>Mark as ready</MenuItem>
            <MenuItem>Order a part</MenuItem>
        </MenuContent>
    </MenuRoot>
</template>
