<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * The heading of a section. Pass `as` to draw it as a heading element (`h1` to `h6`); the default is a `div`.
 *
 * @slot default - - The title text.
 */

const props = withDefaults(
    defineProps<{
        class?: HTMLAttributes['class'];
        /**
         * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
         * that wants real headings picks the level its outline needs. The look does not depend on it.
         */
        as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    }>(),
    { class: undefined, as: 'div' },
);
</script>

<template>
    <component
        :is="props.as"
        data-slot="section-title"
        :class="cn('font-heading text-base leading-snug font-medium', props.class)"
    >
        <slot />
    </component>
</template>
