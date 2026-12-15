<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * A figure inside a settings row's hint, drawn in monospace tabular numerals so a count that
 * changes does not move the words around it.
 *
 * It steps the hint's ink up to `--foreground`, because the figure is what the line is about:
 * `<SettingsFigure>3</SettingsFigure> of <SettingsFigure>10</SettingsFigure> left.` in a row's
 * `hint` slot. The attributes you pass and `class` land on the span.
 *
 * @slot default - - The figure.
 */
const props = defineProps<
    { class?: HTMLAttributes['class'] } & /* @vue-ignore */ ElementPassThrough
>();

const FIGURE = 'font-mono text-[11.5px] font-semibold tabular-nums text-foreground';
</script>

<template>
    <span data-slot="settings-figure" :class="cn(FIGURE, props.class)"><slot /></span>
</template>
