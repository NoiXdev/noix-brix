<script setup lang="ts">
import { Input, SaveBar, SettingsCard, SettingsRow } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const name = ref('Spoke & Chain');
const state = ref<'clean' | 'dirty' | 'saving'>('clean');
</script>

<template>
    <form @submit.prevent="state = 'saving'">
        <SettingsCard title="Workshop">
            <SettingsRow v-slot="{ attrs }" label="Workshop name">
                <Input v-bind="attrs" v-model="name" @input="state = 'dirty'" />
            </SettingsRow>
            <template #footer>
                <SaveBar :state="state" @discard="state = 'clean'" />
            </template>
        </SettingsCard>
    </form>
</template>
