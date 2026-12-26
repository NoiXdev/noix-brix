<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SectionContentProps } from './props';

/**
 * The region under a section's header that the application fills.
 *
 * @slot default - - The section's content.
 */

const props = defineProps<SectionContentProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <div data-slot="section-content" :class="cn('px-4', props.class)">
        <slot />
    </div>
</template>
