<script setup lang="ts">
import { Pagination } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const page = ref(1);
</script>

<template>
    <Pagination
        :current-page="page"
        :last-page="3"
        :total="42"
        :per-page="20"
        @update:page="page = $event"
    />
</template>
