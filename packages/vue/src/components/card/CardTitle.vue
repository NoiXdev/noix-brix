<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { CardTitleVariants } from '.';
import { cn } from '../../lib/cn';
import { cardTitleVariants } from '.';

/**
 * The heading of a card. Pass `as` to draw it as a heading element (`h1` to `h6`); the default is a `div`.
 *
 * @slot default - - The title text.
 */

const props = withDefaults(
    defineProps<{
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
    }>(),
    { size: 'auto', class: undefined, as: 'div' },
);
</script>

<template>
    <component
        :is="props.as"
        data-slot="card-title"
        :data-size="props.size"
        :class="cn(cardTitleVariants({ size: props.size }), props.class)"
    >
        <slot />
    </component>
</template>
