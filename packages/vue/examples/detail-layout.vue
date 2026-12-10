<script setup lang="ts">
import { DetailLayout, SectionNav } from '@noix-dev/brix-vue';

const sections = [
    { id: 'contact', label: 'Contact' },
    { id: 'bikes', label: 'Bikes' },
];
</script>

<template>
    <DetailLayout>
        <template #nav>
            <SectionNav :sections="sections" />
        </template>
        <section id="contact"><h2>Contact</h2></section>
        <section id="bikes"><h2>Bikes</h2></section>
    </DetailLayout>
</template>
