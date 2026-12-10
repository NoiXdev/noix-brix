<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import Card from '../card/Card.vue';

/**
 * A card of settings: a heading (`h2` by default, `titleAs` for another level), a description
 * line, its `SettingsRow`s, and a footer, which is where a `SaveBar` goes.
 *
 * It is the shipped `Card` with its gap and its block padding taken off, so the rows draw their
 * own rules edge to edge. It is `overflow-visible`, where a card clips: a `SaveBar` in the footer
 * sticks to the viewport's bottom edge while the card runs past it, and a clipping card would hold
 * it in place. The bar rounds its own lower corners for that reason.
 *
 * The attributes you pass and `class` land on the card.
 *
 * @slot default - - The rows.
 * @slot footer - - Under the rows: a `SaveBar`.
 */
const props = withDefaults(
    defineProps<{
        /** The card's heading. */
        title: string;
        /** The heading's element. */
        titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        /** A line under the heading. */
        description?: string;
        class?: HTMLAttributes['class'];
    }>(),
    { titleAs: 'h2', description: undefined },
);

const CARD = 'gap-0 py-0 overflow-visible';
const TITLE = 'px-[18px] pt-3.5 text-[15px] font-semibold';
const DESCRIPTION = 'text-muted-foreground px-[18px] pt-0.5 text-[12.5px]';
const ROWS = 'mt-2';
</script>

<template>
    <Card :class="cn(CARD, props.class)">
        <component :is="titleAs" data-slot="settings-card-title" :class="TITLE">{{
            title
        }}</component>
        <p v-if="description" :class="DESCRIPTION">{{ description }}</p>
        <div :class="ROWS"><slot /></div>
        <slot name="footer" />
    </Card>
</template>
