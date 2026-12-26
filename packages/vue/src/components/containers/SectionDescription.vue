<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SectionDescriptionProps } from './props';

/**
 * A line of muted text under a section's title.
 *
 * @slot default - - The description text.
 */

const props = defineProps<SectionDescriptionProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <div data-slot="section-description" :class="cn('text-muted-foreground text-sm', props.class)">
        <slot />
    </div>
</template>
