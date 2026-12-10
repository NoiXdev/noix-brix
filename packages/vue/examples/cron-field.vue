<script setup lang="ts">
import { CronField, FormField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const schedule = ref('30 7 * * 1-5');
</script>

<template>
    <FormField v-slot="{ attrs }" label="Send pick-up reminders">
        <CronField v-bind="attrs" v-model="schedule" />
    </FormField>
</template>
