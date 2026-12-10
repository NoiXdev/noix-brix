<script setup lang="ts">
import { Input, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const saturdays = ref(true);
</script>

<template>
    <SettingsCard title="Opening hours">
        <SettingsRow v-slot="{ attrs }" label="Workshop name">
            <Input v-bind="attrs" model-value="Spoke & Chain" />
        </SettingsRow>
        <SettingsRow v-slot="{ id, labelId }" label="Open on Saturdays" align="end">
            <Switch :id="id" v-model="saturdays" :aria-labelledby="labelId" />
        </SettingsRow>
    </SettingsCard>
</template>
