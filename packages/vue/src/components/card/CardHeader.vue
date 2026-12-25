<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The top of a card, holding its title, description and action.
 *
 * @slot default - - The title, the description and the action.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div
        data-slot="card-header"
        :class="
            cn(
                'gap-1 rounded-t-xl group-data-flush/card:py-4 group-data-[size=sm]/card:group-data-flush/card:py-3 px-4 group-data-[size=sm]/card:px-3 [.border-b]:pb-4 group-data-[size=sm]/card:[.border-b]:pb-3 group/card-header @container/card-header grid auto-rows-min items-start has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
