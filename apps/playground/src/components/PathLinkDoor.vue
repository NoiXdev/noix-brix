<script setup lang="ts">
import { provideLinkDoor } from '@noix-dev/brix-vue';

/**
 * Gives everything below it a link door with no link component: a plain anchor at the string
 * itself, whose plain press is handed to `navigate`, which here only writes the path the page
 * keeps. It stands in for an application whose router has no link component, so a page can show
 * a link bar over paths that exist nowhere. Private to the playground.
 */
const path = defineModel<string>({ required: true });

provideLinkDoor({
    navigate: (to, event) => {
        event.preventDefault();
        if (typeof to === 'string') path.value = to;
    },
});
</script>

<template>
    <slot />
</template>
