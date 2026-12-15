<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A control placed at the end of a section's header, beside the title.
 *
 * @slot default - - The control, such as a button or a menu.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div
        data-slot="section-action"
        :class="cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', props.class)"
    >
        <slot />
    </div>
</template>
