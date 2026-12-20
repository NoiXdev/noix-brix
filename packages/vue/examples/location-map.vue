<script setup lang="ts">
import { FormField, LocationField } from '@noix-dev/brix-vue';
import { LocationMap } from '@noix-dev/brix-vue/location-map';
import { ref } from 'vue';

const pickUp = ref<{ lat: number; lng: number } | null>(null);
const tiles = 'https://tiles.example/{z}/{x}/{y}.png';
</script>

<template>
    <FormField v-slot="{ attrs }" label="Pick-up point">
        <LocationField v-bind="attrs" v-model="pickUp">
            <template #map="{ value, update, ...state }">
                <LocationMap
                    :model-value="value"
                    :tile-url="tiles"
                    attribution="Tiles © Example Maps"
                    :center="{ lat: 50.937531, lng: 6.960279 }"
                    v-bind="state"
                    @update:model-value="update"
                />
            </template>
        </LocationField>
    </FormField>
</template>
