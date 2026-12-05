<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { CardTitleVariants } from '.';
import { cn } from '../../lib/cn';
import { cardTitleVariants } from '.';

const props = withDefaults(
    defineProps<{
        /**
         * `auto` (the default) lets the card decide, as it always has. Any explicit value
         * takes the decision away from it — see `cardTitleVariants` for why that cannot
         * be done from the outside with a class.
         */
        size?: CardTitleVariants['size'];
        class?: HTMLAttributes['class'];
    }>(),
    { size: 'auto', class: undefined },
);
</script>

<template>
    <div
        data-slot="card-title"
        :data-size="props.size"
        :class="cn(cardTitleVariants({ size: props.size }), props.class)"
    >
        <slot />
    </div>
</template>
