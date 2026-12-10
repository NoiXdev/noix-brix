<script setup lang="ts">
import { Prose } from '@noix-dev/brix-vue';

// Stored HTML, cleaned by the application before it gets here: Prose does not sanitise.
const note = '<h1>Wheel truing stand</h1><p>Keep the gauge arms <b>clean and dry</b>.</p>';
</script>

<template>
    <Prose :heading-offset="1" v-html="note" />
    <Prose>
        <h2>Customer note</h2>
        <p>Collects on Friday after 16:00.</p>
    </Prose>
</template>
