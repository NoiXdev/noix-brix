<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * A strip for tiles of the `summary` size: label and value cells divided by hairlines, with no
 * card of its own, for the head of a record or the foot of a table. The cells wrap onto a new
 * line when the strip is too narrow for them.
 *
 * The attributes you pass and `class` land on the strip.
 *
 * @slot default - - `StatTile`s of `size="summary"`.
 */
const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div
        data-slot="stat-summary"
        :class="cn('flex flex-wrap rounded-[10px] border border-border', props.class)"
    >
        <slot />
    </div>
</template>
