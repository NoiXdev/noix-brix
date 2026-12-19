<script setup lang="ts">
import { FormField } from '@noix-dev/brix-vue';
import { RecurrenceField } from '@noix-dev/brix-vue/recurrence-field';
import { ref } from 'vue';

// The bench clean starts on Monday 18 January 2027 and repeats every week.
const rule = ref('FREQ=WEEKLY;BYDAY=MO');
</script>

<template>
    <FormField v-slot="{ attrs }" label="Clean the workbench">
        <RecurrenceField v-bind="attrs" v-model="rule" start="2027-01-18" />
    </FormField>
</template>
