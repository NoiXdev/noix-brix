<script setup lang="ts">
import { FormField, Input } from '@noix-dev/brix-vue';
</script>

<template>
    <FormField v-slot="{ attrs }" label="Frame size" required hint="As printed on the frame">
        <Input v-bind="attrs" />
    </FormField>
</template>
