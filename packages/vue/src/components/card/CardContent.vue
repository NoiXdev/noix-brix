<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { CardContentProps } from './props';

/**
 * The main body of a card.
 *
 * @slot default - - The card's content.
 */

const props = defineProps<CardContentProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <div
        data-slot="card-content"
        :class="
            cn(
                'px-4 group-data-[size=sm]/card:px-3 group-data-flush/card:pb-4 group-data-flush/card:first:pt-4 group-data-[size=sm]/card:group-data-flush/card:pb-3 group-data-[size=sm]/card:group-data-flush/card:first:pt-3',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
