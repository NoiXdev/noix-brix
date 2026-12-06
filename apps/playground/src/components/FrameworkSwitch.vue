<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
// The one thing taken from the React playground, and by path: the file holds no import of its
// own, so the list costs this build no JSX. See that file for how it is kept equal to its routes.
import { portedPages } from '../../../playground-react/src/portedPaths';
import { addressOf, isPorted, samePage } from '../lib/peer';

/**
 * Which framework this page is drawn with, and the way to the same page in the other one.
 *
 * It is not `SegmentedChoice`: that is a radio group that sets a value, and nothing here is
 * set. One segment marks where you are and the other is a link, so the group carries no
 * selection state and no arrow-key model. The classes are that family's, restated.
 *
 * The other segment is only a link where the React playground has the page; otherwise it is
 * drawn disabled and the hint says why, rather than linking to a not-found page.
 */
const route = useRoute();
// Read when the component renders, not at module load, so a test can set it per case.
const peer = computed(() =>
    addressOf('react', import.meta.env.VITE_PEER_URL, {
        protocol: location.protocol,
        hostname: location.hostname,
    }),
);
const href = computed(() => samePage(peer.value, route.path, route.hash));
const ported = computed(() => isPorted(route.path, portedPages));

const segment = 'rounded-md border border-transparent px-2.5 py-1 text-[11.5px] font-semibold';
</script>

<template>
    <div class="flex items-center gap-2">
        <div
            role="group"
            aria-label="Framework"
            data-testid="framework-switch"
            class="border-muted-foreground inline-flex shrink-0 gap-0.5 rounded-lg border p-0.5"
        >
            <span
                aria-current="true"
                data-testid="framework-vue"
                :class="[segment, 'border-primary bg-accent-tint text-primary-on-wash']"
                >Vue</span
            >
            <a
                v-if="ported"
                :href="href"
                data-testid="framework-react"
                :class="[
                    segment,
                    'text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                ]"
                >React</a
            >
            <span
                v-else
                role="link"
                aria-disabled="true"
                aria-describedby="framework-hint"
                data-testid="framework-react"
                :class="[segment, 'text-muted-foreground cursor-not-allowed opacity-50']"
                >React</span
            >
        </div>
        <!-- Visually hidden below `sm`, like the `playground` label beside it, but in reading order
             at every width: a `display: none` hint still feeds `aria-describedby` and is in
             nobody's reading order, so a screen reader would never meet it on its own. -->
        <span
            v-if="!ported"
            id="framework-hint"
            data-testid="framework-hint"
            class="text-muted-foreground sr-only text-xs whitespace-nowrap sm:not-sr-only"
            >Not ported yet</span
        >
    </div>
</template>
