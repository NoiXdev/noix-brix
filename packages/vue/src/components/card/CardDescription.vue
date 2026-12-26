<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { CardDescriptionProps } from './props';

/**
 * A line of muted text under a card's title.
 *
 * @slot default - - The description text.
 */

const props = defineProps<CardDescriptionProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <div data-slot="card-description" :class="cn('text-muted-foreground text-sm', props.class)">
        <slot />
    </div>
</template>
