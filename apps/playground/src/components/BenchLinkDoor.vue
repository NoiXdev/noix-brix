<script setup lang="ts">
import { provideLinkDoor } from '@noix-dev/brix-vue';
import BenchLink from './BenchLink.vue';

/**
 * Gives everything below it a link door that carries `BenchLink` and its `href` prop, as an
 * application whose router has a link component of its own would. Private to the playground.
 */
provideLinkDoor({ component: BenchLink, prop: 'href' });
</script>

<template>
    <slot />
</template>
