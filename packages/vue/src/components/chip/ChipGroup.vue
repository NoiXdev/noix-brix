<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { CHIP_GROUP } from './chipClasses';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The row a set of chips sits in, named as one group: a `div` with `role="group"`, drawn as the
 * chip row (`flex flex-wrap items-center gap-2`). `class` goes through `cn`, so a gap of your own
 * replaces its gap.
 *
 * Name the group: `label` is written as `aria-label`, or give `aria-labelledby` pointing at a
 * visible heading, which wins over the label. A group with neither is unnamed. An empty or blank
 * `label` writes no `aria-label`. Your own `aria-label` wins over `label`, as on `Rating` and
 * `Combobox`.
 *
 * The chips are its DIRECT children: a removable chip that goes hands focus to a sibling chip,
 * and it finds its siblings among the elements beside it. The group holds no state and no
 * keyboard model of its own: each chip keeps its own tab stop, and a toggle chip's pressed state
 * stays with whoever owns it. Other attributes fall through to the root.
 *
 * @slot default - - The chips, as direct children.
 */
const props = defineProps<
    {
        /** The group's name, written as `aria-label`. */
        label?: string;
        /** Merged over the group's own classes, through `tailwind-merge`. */
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div
        role="group"
        data-slot="chip-group"
        :aria-label="props.label?.trim() || undefined"
        :class="cn(CHIP_GROUP, props.class)"
    >
        <slot />
    </div>
</template>
