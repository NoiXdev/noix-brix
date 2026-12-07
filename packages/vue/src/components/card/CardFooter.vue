<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * A tinted strip along the bottom of a card, for actions or totals.
 *
 * @slot default - - The footer's content.
 */

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div
        data-slot="card-footer"
        :class="
            cn(
                'bg-muted/50 rounded-b-xl border-t p-4 group-data-[size=sm]/card:p-3 flex items-center',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
