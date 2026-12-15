<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The top of a section, holding its title, description and action above a divider. It must be a
 * direct child of `Section` for the accent bar to draw.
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
        data-slot="section-header"
        :class="
            cn(
                'border-border gap-1 border-b p-4 relative grid auto-rows-min items-start has-data-[slot=section-action]:grid-cols-[1fr_auto] has-data-[slot=section-description]:grid-rows-[auto_auto] [[data-slot=section][data-brix-accent]>&]:before:bg-accent-base [[data-slot=section][data-brix-accent]>&]:before:absolute [[data-slot=section][data-brix-accent]>&]:before:inset-y-0 [[data-slot=section][data-brix-accent]>&]:before:left-0 [[data-slot=section][data-brix-accent]>&]:before:w-[3px]',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
