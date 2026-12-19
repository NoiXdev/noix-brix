<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, onUpdated, ref, useAttrs, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import type { CardTitleVariants } from '.';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { cardTitleVariants } from '.';
import { ArrowRightIcon } from '../icon';
import {
    CARD_LINK,
    CARD_LINK_ARROW,
    CARD_LINK_ARROW_WRAP,
    CARD_LINK_JOINER,
    cardLinkArrowKey,
    cardLinkKey,
} from './cardLink';
import { cardRegionKey } from './cardRegion';

/**
 * The heading of a card. Pass `as` to draw it as a heading element (`h1` to `h6`); the default is a `div`.
 *
 * The first title in a card names it when the card is a `region`: it renders its own `id`, or a
 * generated one when you give none, and the card points `aria-labelledby` at it. A second title
 * in the same card names nothing until the first is removed, and then names it. A real heading
 * level suits a title that names a region.
 *
 * IN A LINKED CARD. The title holds the card's link around everything inside it, keeping its own
 * element, `id` and slot, so put no control in a linked card's title: it would be drawn inside the
 * link. A control in the card's description needs `relative` of its own, or the link's cover lies
 * over it. A second title draws none while the first is mounted, and takes the link when the first
 * is removed. In a server render and the first client render every title of a linked card draws it,
 * as no title has claimed yet. The title that draws the link also draws the card's `arrow`, after
 * your words and a word joiner, inside the link.
 *
 * @slot default - - The title text.
 */

const props = withDefaults(
    defineProps<
        {
            // `auto` is how the title has always been drawn.

            /**
             * `auto` (the default) lets the card decide. Any explicit value takes the decision away
             * from it — see `cardTitleVariants` for why that cannot be done from the outside with a
             * class.
             */
            size?: CardTitleVariants['size'];
            class?: HTMLAttributes['class'];
            /**
             * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
             * that wants real headings picks the level its outline needs. The look does not depend on it.
             */
            as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { size: 'auto', class: undefined, as: 'div' },
);

const attrs = useAttrs();
const region = inject(cardRegionKey, null);
const link = inject(cardLinkKey, null);
const arrow = inject(cardLinkArrowKey, null);
const withArrow = computed(() => arrow?.value === true);
/** The consumer's own id, if any. */
const ownId = (): string | undefined =>
    typeof attrs.id === 'string' && attrs.id !== '' ? attrs.id : undefined;

// The first title to mount in a card claims its name, with the id it renders.
const holds = ref(false);
let claimedWith: string | undefined;
let release: (() => void) | null = null;
function claim(): void {
    if (!region) return;
    claimedWith = ownId() ?? region.id;
    release = region.claim(claimedWith);
    holds.value = release !== null;
}
// Claimed once mounted, so that the card, rendered already, updates to point at it.
onMounted(claim);
onUpdated(() => {
    // A title that holds the claim and changes its id claims again with the new one.
    if (!holds.value || (ownId() ?? region!.id) === claimedWith) return;
    release?.();
    claim();
});
// A title that found the name taken claims it once the holder lets go, so a card whose first
// title is removed is named by the next one.
let mounted = false;
onMounted(() => (mounted = true));
watch(
    () => region?.claimed.value,
    (now) => {
        if (mounted && now === null && !holds.value) claim();
    },
);
onBeforeUnmount(() => {
    mounted = false;
    release?.();
    release = null;
});
/** The card's link when this title draws it: it holds the card's claim, or nobody does yet. */
const drawn = computed(() =>
    link?.value && (holds.value || region?.claimed.value === null) ? link.value : null,
);
</script>

<template>
    <component
        :is="props.as"
        :id="ownId() ?? (holds && region!.active.value ? region!.id : undefined)"
        data-slot="card-title"
        :data-size="props.size"
        :class="cn(cardTitleVariants({ size: props.size }), props.class)"
    >
        <component
            :is="drawn.is"
            v-if="drawn"
            v-bind="{ ...drawn.bind, ...drawn.on }"
            data-slot="card-link"
            :class="CARD_LINK"
            ><slot /><span v-if="withArrow" aria-hidden="true" :class="CARD_LINK_ARROW_WRAP"
                >{{ CARD_LINK_JOINER
                }}<ArrowRightIcon data-slot="card-link-arrow" :class="CARD_LINK_ARROW" /></span
        ></component>
        <slot v-else />
    </component>
</template>
