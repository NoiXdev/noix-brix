<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import type { ElementPassThrough } from '../../lib/passThrough';
import { StarIcon } from '../icon';

// The attributes are bound by hand: the slider's own key handler goes behind a consumer's.
defineOptions({ inheritAttrs: false });

/**
 * A row of stars: one to `stars` given, or none yet. Editable it is a single tab stop, a
 * `role="slider"`; the arrow keys step it, Home and End jump to the ends, and the stars
 * inside are for the pointer only (`tabindex="-1"`). `readonly` swaps it for a static
 * `role="img"` with no tab stop and no key handler.
 *
 * Everything a screen reader hears comes from the root. The star buttons inside carry
 * `aria-hidden="true"`, because ARIA 1.2 marks `slider` *Children Presentational: True* and a
 * conforming reader prunes them anyway; the chosen star's wording reaches a listener through
 * the root's `aria-valuetext`, which `starLabel` supplies.
 *
 * A given star is `brand-alt` and a star not yet given is `muted-foreground`, and the two also
 * differ in shape (filled against outline), so the state does not rest on colour alone.
 * "None" is a real state: the value is `null` and the slider reports it as 0 of a 0-to-`stars`
 * range, with `aria-valuetext` "Not rated". It is reachable both ways. Keyboard: ArrowLeft or
 * ArrowDown at one star, Home, Backspace and Delete all clear it (Home is the slider's minimum).
 * Pointer: clicking the star that is already chosen clears it, the usual toggle idiom. Clearing
 * emits `null`.
 *
 * The glyph is the `icon` slot, drawn once per star and told `{ value, filled }`.
 */
const props = withDefaults(
    defineProps<
        {
            /** One to `stars`, or `null` for none given yet. */
            modelValue: number | null;
            /** How many stars the row has. */
            stars?: number;
            /** Shows the rating as a static image with no tab stop and no key handler. */
            readonly?: boolean;
            /** A static name for the group, in place of the computed one. */
            label?: string;
            /**
             * Overrides the group name; a static `label` still wins. By default the editable slider
             * is named just "Rating" (its score is in `aria-valuetext`) and the read-only image
             * "Rating {current} of {stars}". A name that includes the score makes a screen reader
             * say it twice on the slider.
             */
            groupLabel?: (current: number, stars: number) => string;
            /**
             * Overrides the slider's `aria-valuetext`: "Not rated", or "{current} of {stars}".
             * Wins over `starLabel`, which the chosen star's wording otherwise comes from.
             */
            valueText?: (current: number | null, stars: number) => string;
            /**
             * Overrides the "{value} of {stars}" wording of a star.
             *
             * It reaches a listener through the root's `aria-valuetext`, which is built from it
             * for the chosen star. The `aria-label` it also puts on each star button is a DOM
             * hook and nothing more: ARIA 1.2 marks `slider` "Children Presentational: True", so
             * a conforming screen reader prunes those buttons and never reads their names. The
             * pruning is what this component wants — one tab stop, one announced value — and
             * `aria-hidden="true"` on the buttons says so out loud rather than relying on it.
             */
            starLabel?: (value: number, stars: number) => string;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { stars: 10, readonly: false },
);
const emits = defineEmits<{
    /** Called with the new rating, or `null` when it is cleared. */
    (e: 'update:modelValue', value: number | null): void;
}>();

defineSlots<{
    /** The star glyph. Replaces the internal star, for a filled and for an empty star alike. */
    icon?: (props: { value: number; filled: boolean }) => unknown;
}>();

const attrs = useAttrs();
const current = computed(() => props.modelValue ?? 0);

const defaultGroupLabel = (value: number, stars: number): string =>
    props.readonly ? `Rating ${value} of ${stars}` : 'Rating';
const defaultValueText = (value: number | null, stars: number): string =>
    value === null || value === 0 ? 'Not rated' : `${value} of ${stars}`;

const defaultStarLabel = (value: number, stars: number): string => `${value} of ${stars}`;

function starAriaLabel(value: number): string {
    return (props.starLabel ?? defaultStarLabel)(value, props.stars);
}

/**
 * What a screen reader actually says, and the only place a star's wording reaches one: the
 * star buttons are pruned (see `starLabel`), so the chosen star's text is routed here. The
 * `valueText` prop still wins, and "none" keeps its own wording rather than asking
 * `starLabel` for a nought.
 */
const valueText = computed(() => {
    if (props.valueText) {
        return props.valueText(props.modelValue ?? null, props.stars);
    }
    return current.value === 0 ? defaultValueText(null, props.stars) : starAriaLabel(current.value);
});

const ariaLabel = computed(
    () => props.label ?? (props.groupLabel ?? defaultGroupLabel)(current.value, props.stars),
);

/** Choosing the star that is already chosen takes the rating back to none. */
function choose(value: number): void {
    if (props.readonly) {
        return;
    }
    const clamped = Math.min(Math.max(value, 1), props.stars);
    emits('update:modelValue', clamped === current.value ? null : clamped);
}

/**
 * Steps run from 0 (none) to `stars`. A key that would leave the value where it is says
 * nothing, so walking left on an unrated control stays unrated.
 */
function onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) {
        return;
    }
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
        next = current.value + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
        next = current.value - 1;
    } else if (event.key === 'Home' || event.key === 'Backspace' || event.key === 'Delete') {
        next = 0;
    } else if (event.key === 'End') {
        next = props.stars;
    }
    if (next === null) {
        return;
    }
    event.preventDefault();
    const target = Math.min(Math.max(next, 0), props.stars);
    if (target !== current.value) {
        emits('update:modelValue', target === 0 ? null : target);
    }
}
</script>

<template>
    <!-- Readonly: static stars, no interaction. -->
    <div
        v-if="readonly"
        role="img"
        :aria-label="ariaLabel"
        :class="cn('inline-flex items-center gap-0.5', props.class)"
        v-bind="attrs"
    >
        <span
            v-for="i in stars"
            :key="i"
            :data-star="i"
            :data-filled="i <= current ? 'true' : 'false'"
            class="inline-flex"
            :class="i <= current ? 'text-brand-alt' : 'text-muted-foreground'"
        >
            <slot name="icon" :value="i" :filled="i <= current">
                <StarIcon class="size-3.5" :fill="i <= current ? 'currentColor' : 'none'" />
            </slot>
        </span>
    </div>

    <!-- Editable: focusable slider + clickable star buttons. -->
    <div
        v-else
        role="slider"
        tabindex="0"
        :aria-valuenow="current"
        :aria-valuetext="valueText"
        aria-valuemin="0"
        :aria-valuemax="stars"
        :aria-label="ariaLabel"
        :class="
            cn(
                'inline-flex items-center rounded-md',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none',
                props.class,
            )
        "
        v-bind="consumerFirst(attrs, { onKeydown: onKeydown as Listener })"
    >
        <!-- Hidden on purpose, and not as a shortcut. ARIA 1.2 marks `slider` *Children
             Presentational: True*, so a conforming screen reader prunes these buttons and
             ignores their names whatever this component does; `aria-hidden` makes the pruning
             explicit instead of leaning on it, and the chosen star's wording reaches a
             listener through the root's `aria-valuetext`. `tabindex="-1"` keeps them out of
             the tab order, so nothing focusable is hidden. The `aria-label` stays as a DOM
             hook. -->
        <button
            v-for="i in stars"
            :key="i"
            type="button"
            :data-star="i"
            :data-filled="i <= current ? 'true' : 'false'"
            :aria-label="starAriaLabel(i)"
            aria-hidden="true"
            tabindex="-1"
            class="hover:text-brand-alt inline-flex cursor-pointer p-0.5 transition-colors"
            :class="i <= current ? 'text-brand-alt' : 'text-muted-foreground'"
            @click="choose(i)"
        >
            <slot name="icon" :value="i" :filled="i <= current">
                <StarIcon :fill="i <= current ? 'currentColor' : 'none'" />
            </slot>
        </button>
    </div>
</template>
