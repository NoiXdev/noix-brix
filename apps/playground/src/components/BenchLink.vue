<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

/**
 * A stand-in for an application's own link component whose address prop is `href`, the shape a
 * link door carries in place of the registered `RouterLink`. It does what a door's component has
 * to: it passes the class, the attributes and the listeners a part gives it on to its one anchor
 * (`v-bind="$attrs"`, so the part's own handler runs before this one), and it routes a plain
 * primary press that nothing cancelled. Private to the playground.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<{ href: string }>();
// A suite that mounts a page without a router still draws the anchor, unrouted.
const router = useRouter() as ReturnType<typeof useRouter> | undefined;
const resolved = computed(() => router?.resolve(props.href).href ?? props.href);

function follow(event: MouseEvent): void {
    if (router === undefined || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void router.push(props.href);
}
</script>

<template>
    <a v-bind="$attrs" :href="resolved" data-bench-link="" @click="follow"><slot /></a>
</template>
