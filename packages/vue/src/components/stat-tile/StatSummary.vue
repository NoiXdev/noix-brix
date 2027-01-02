<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { cn } from '../../lib/cn';
import type { StatSummaryProps } from './props';

/**
 * A strip for tiles of the `summary` size: label and value cells divided by hairlines, with no
 * card of its own, for the head of a record or the foot of a table. The cells wrap onto a new
 * line when the strip is too narrow for them.
 *
 * A cell's hairline is drawn 1px before the cell, so the first cell of a wrapped line puts it on the
 * strip's own border, where the strip clips it. The clip is off while something in the strip has
 * keyboard focus, because a linked cell's ring reaches past the strip.
 *
 * The attributes you pass and `class` land on the strip.
 *
 * @slot default - - `StatTile`s of `size="summary"`.
 */
const props = defineProps<StatSummaryProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <div
        data-slot="stat-summary"
        :class="
            cn(
                'flex flex-wrap overflow-clip rounded-[10px] border border-border has-focus-visible:overflow-visible',
                props.class,
            )
        "
    >
        <slot />
    </div>
</template>
