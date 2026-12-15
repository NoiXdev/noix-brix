<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { SearchIcon } from '../icon';
import { Keycap } from '../keycap';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The button a result window opens from: drawn like the outline button, in the placeholder ink,
 * with a search glyph, its `label` and the keycaps of the caller's shortcut. Its name is its
 * label; the glyph and the keycaps are hidden from assistive technology.
 *
 * It opens nothing itself and binds no key: the caller sets the window's `open` from its own
 * `click` listener, which lands on the native button, and wires the shortcut it shows (the
 * window's docblock has a recipe for Ctrl/Cmd+K).
 */
const props = defineProps<
    {
        /** The button's text and its accessible name ("Search"). */
        label: string;
        /** The shortcut to show, one cap per key (`['⌘', 'K']`). None by default. */
        keys?: string[];
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <button
        type="button"
        :class="
            cn(
                'bg-background border-border text-muted-foreground inline-flex h-8 w-60 items-center gap-2 rounded-lg border ps-2.5 pe-1.5 text-[13px]',
                'focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                props.class,
            )
        "
    >
        <SearchIcon aria-hidden="true" class="size-4 shrink-0" />
        <span class="truncate">{{ label }}</span>
        <Keycap
            v-for="(key, index) in props.keys ?? []"
            :key="index"
            :keys="[key]"
            aria-hidden="true"
            :class="index === 0 ? 'ms-auto' : 'ms-0.5'"
        />
    </button>
</template>
