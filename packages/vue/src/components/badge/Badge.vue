<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue';
import type { BadgeTone, Tone } from '.';
import { cn } from '../../lib/cn';
import { badgeVariants, BADGE_SHAPE, resolveBadgeTone } from '.';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A small rounded label for a status or a count. A `tone` says which state it names, on the
 * theme's roles; a `hue` colours a label that is a category rather than a state.
 *
 * @slot default - - The badge's text.
 */

const props = withDefaults(
    defineProps<
        {
            /**
             * The state the badge names: `neutral` (`--foreground` on `--muted`), or `info`, `success`,
             * `warning` and `danger`, each a 10% wash of a theme role under that role's on-wash ink, in
             * both modes, or a consumer's own pair, `{ wash: '--maintenance', ink: '--maintenance-on-wash' }`,
             * the names of two custom properties starting with `--`, drawn as a 10% wash. A pair that is not
             * two such names (a name without `--`, a value with a comma, a non-string) is ignored: the
             * badge then draws as with no `tone`, from `hue`, with no dot and no error. An explicit
             * `tone="neutral"` is this semantic neutral; the earlier neutral look is `hue="neutral"`.
             * The package's gate cannot measure a consumer's pair: add it to your own run of the
             * exported theme check. When both `tone` and `hue` are given, `tone` wins. The hue names a
             * badge took here before `hue` existed still work in `tone`. `null`, and a name that is no
             * tone, draw as with no `tone`.
             */
            tone?: BadgeTone | null;
            /** The hue of a badge that is a category, not a state; `neutral` when neither is given. */
            hue?: Tone;
            /** A 6px dot in the tone's role before the label. It is decoration and only drawn with a `tone`. */
            dot?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        tone: undefined,
        hue: 'neutral',
        dot: false,
    },
);

// The template has two branches (v-if/v-else on the root) so that a badge with no tone has no
// placeholder comment inside it, which keeps its output byte for byte what it was.
const resolved = computed(() => resolveBadgeTone(props.tone));
</script>

<template>
    <span
        v-if="!resolved"
        data-slot="badge"
        :data-tone="props.hue"
        :class="cn(badgeVariants({ tone: props.hue }), props.class)"
    >
        <slot />
    </span>
    <span
        v-else
        data-slot="badge"
        :data-tone="resolved.name"
        :style="resolved.style"
        :class="cn(BADGE_SHAPE, resolved.classes, props.class)"
    >
        <span
            v-if="props.dot && resolved.dot"
            data-slot="badge-dot"
            aria-hidden="true"
            :class="cn('size-1.5 shrink-0 rounded-full', resolved.dot)"
        />
        <slot />
    </span>
</template>
