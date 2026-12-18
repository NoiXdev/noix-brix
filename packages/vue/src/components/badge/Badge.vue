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
             * exported theme check. A pair that is not two such names is also said once in
             * development.
             *
             * A colour, `{ colour: '#fde68a' }` (hex, `rgb()`, `oklch()` or `oklab()`), is drawn as
             * its 10% wash under an ink and a dot derived from it: the colour moved in OKLCH lightness,
             * hue kept, until the ink reads 4.5:1 on the wash and the dot 3:1 against the ground and
             * the wash, in light and in dark (`@noix-dev/brix-tokens/tone`). The colour is never
             * announced: the badge's text is its name. A colour the maths cannot read and a
             * translucent one are no tone, said once in development; one outside sRGB is mapped into
             * it, said once too. The derived ink and mark are measured against the shipped themes'
             * grounds; for a theme of your own pass a `DerivedTone` made with
             * `toneFromColour(colour, { grounds })`, and hold its `readings` in your own test. A
             * near-black or blue wash is invisible on a dark ground (1.00–1.03): the badge is read by
             * its ink there.
             *
             * When both `tone` and `hue` are given, `tone` wins. The hue names a badge took here
             * before `hue` existed still work in `tone`. `null` draws as with no `tone`, and so does a
             * name that is no tone, which is said once in development.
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
