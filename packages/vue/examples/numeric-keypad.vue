<script setup lang="ts">
import { NumericKeypad, PinField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const pin = ref('');
const wrong = ref(false);

function signIn(value: string) {
    wrong.value = value !== '2468';
    pin.value = '';
}
</script>

<template>
    <PinField :model-value="pin" label="Mechanic PIN" :length="4" :interactive="false" />
    <p v-if="wrong" role="alert">Wrong PIN. Try again.</p>
    <NumericKeypad v-model="pin" :max-length="4" :min-length="4" @submit="signIn" />
</template>
