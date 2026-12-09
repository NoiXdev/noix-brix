<script setup lang="ts">
import { SearchField } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const query = ref('');
const searched = ref('');
</script>

<template>
    <SearchField v-model="query" label="Search parts" @search="searched = $event" />
    <p>Searching for: {{ searched }}</p>
</template>
