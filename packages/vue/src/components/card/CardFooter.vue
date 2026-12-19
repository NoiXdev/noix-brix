<script setup lang="ts">
import { computed, inject } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { CARD_FOOTER_LINKED, cardLinkKey } from './cardLink';

/**
 * A tinted strip along the bottom of a card, for actions or totals.
 *
 * In a linked card the footer keeps its rest ground under the pointer: its tint is drawn as one
 * opaque colour, the same colour it draws at rest, so the card's hover ground stops at its rule.
 * A background you give it still wins.
 *
 * @slot default - - The footer's content.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
const link = inject(cardLinkKey, null);
const linked = computed(() => !!link?.value);
</script>

<template>
    <div
        data-slot="card-footer"
        :class="
            cn(
                'bg-muted/50 rounded-b-xl border-t p-4 group-data-[size=sm]/card:p-3 flex items-center',
                linked && CARD_FOOTER_LINKED,
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
