<script setup lang="ts">
import { FormField, Input } from '@noix-dev/brix-vue';
</script>

<template>
    <FormField v-slot="{ id, describedBy }" label="Customer name">
        <Input :id="id" :aria-describedby="describedBy" />
    </FormField>
</template>
