<script setup lang="ts">
import type { AppearanceGroup, AppearanceOption } from '.';
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';

/**
 * One segmented control: a `radiogroup` whose options are `radio`s, drawn as a row of
 * buttons on a muted track with the selected one filled. Private to the appearance
 * picker, which owns the state; this file owns the semantics, the keyboard and the
 * `data-testid`s.
 */
const props = withDefaults(
    defineProps<{
        group: AppearanceGroup;
        full?: boolean;
        /**
         * Whether an option's glyph is drawn. The popover panel turns it off for the two
         * density rows: a `full` group splits its row evenly, so every option gets the
         * same width whatever its label needs, and a glyph plus its gap costs 18 of the
         * 73 pixels an option has there — which was enough to cut "Compact" to "Comp…" at
         * every window size. The density glyphs are also the least load-bearing of
         * the set (the same three lines with shrinking gaps, drawn twice in one panel),
         * so they are what gives way to the words. A theme's swatch is not a glyph and is
         * never dropped.
         */
        glyphs?: boolean;
        /**
         * Whether the selected theme option gets a check beside its name. The popover
         * panel turns it off for the same reason it turns the density glyphs off: an
         * even split leaves a theme option 97 pixels, and a check plus its gap costs 18
         * of them — enough to render "Kingfisher" as "Kingfi…".
         *
         * It is the cheapest of the three signals to lose. The selected segment is
         * already filled with `bg-primary text-primary-foreground`, which is how the
         * design says "selected" everywhere else in this control, and `aria-checked`
         * says it to assistive technology — so the check was a third telling of the same
         * thing. The rows layout keeps it: there an option is narrow next to its label,
         * and the room is not contested.
         */
        checks?: boolean;
        /**
         * How many columns the group is drawn in; one row when not given. The popover panel
         * passes 2 for the table density alone, whose four equal segments cut "Comfortable"
         * and "Compact" in its 258px group (61.5px an option, 43.5 of it for the label): two
         * rows of two leave each label 107px. It is an explicit setting rather than a rule of
         * "drawn `full` with four options", so that a picker offering four themes keeps its
         * theme group one row. The keys do not change: the arrows still walk the options in
         * order, wrapping, and ArrowDown from the first is the second, beside it.
         */
        columns?: 2;
        /**
         * The `segment` layout's look: the group alone at its container's full width, its
         * options sharing it at `px-1`. The picker's root is the `appearance` container, so the
         * two thresholds read the picker's own width: a glyph gives way below 14.25rem, and the
         * theme group stacks its options as full-width rows below 17.5rem, swatch and whole name
         * kept. Stacked, it is still one radiogroup with the same keys.
         */
        segment?: boolean;
        /** The id of a drawn heading that names the group, in place of its `aria-label`. */
        labelledBy?: string;
    }>(),
    { full: false, glyphs: true, checks: true, segment: false, labelledBy: undefined },
);

// The segment's glyph is a branch of its own in the template rather than a bound class: a bound
// class that is not given still writes an empty `class` attribute on an `svg`.

/** Whether the options stack below 17.5rem: the theme group of the `segment` layout only. */
const stacks = computed(() => props.segment && props.group.name === 'theme');

/** The `d` of the check that marks the selected theme, as in the approved design. */
const CHECK = 'm5 12 5 5 9-10';

/**
 * A radiogroup is one tab stop, not one per option: the checked option is the stop and
 * the arrow keys move from there. When the value in force is not on offer — a theme
 * applied to the document that this picker does not list — the first option is the stop,
 * so the group never drops out of the tab order entirely.
 */
const tabStop = computed(() => {
    const checked = props.group.options.findIndex(
        (option) => option.value === props.group.selected,
    );

    return checked === -1 ? 0 : checked;
});

const STEP: Record<string, number> = {
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowUp: -1,
};

/** Arrow keys wrap around, Home and End jump to the ends; each move also selects. */
function move(event: KeyboardEvent): void {
    const options = props.group.options;
    if (options.length === 0 || props.group.disabled) return;

    const step = STEP[event.key];
    const to =
        step !== undefined
            ? (tabStop.value + step + options.length) % options.length
            : event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? options.length - 1
                : -1;
    if (to === -1) return;

    event.preventDefault();
    props.group.choose(options[to]!.value);
    // Focus follows the selection, which is what makes the group one tab stop: the next
    // Tab leaves the group rather than walking the rest of the options.
    if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
    }
}

/** The selected option is the filled one; the rest read as muted until hovered. */
function optionClass(option: AppearanceOption): string {
    return cn(
        option.value === props.group.selected ? 'font-semibold' : 'text-muted-foreground',
        // A full-width group shares the row evenly and takes the smaller type, which is
        // what lets three options fit the popover's panel.
        props.full && 'min-w-0 flex-1 px-2 text-xs',
        props.segment && 'min-w-0 flex-1 px-1 text-xs',
        stacks.value &&
            '@max-[17.5rem]/appearance:flex-none @max-[17.5rem]/appearance:justify-start @max-[17.5rem]/appearance:px-2',
    );
}
</script>

<template>
    <div
        role="radiogroup"
        :aria-label="labelledBy ? undefined : group.title"
        :aria-labelledby="labelledBy"
        :aria-describedby="group.describedBy"
        :data-testid="`appearance-${group.name}`"
        :class="
            cn(
                // `flex-wrap` costs nothing where there is room and is what keeps a group
                // that does not fit from pushing the page sideways instead: in the `rows`
                // layout the options are their natural width, and on a 375px screen three
                // theme names are wider than the card, so the settings page gained a
                // horizontal scrollbar. Wrapping is the honest answer there — the labels
                // stay whole.
                'border-border bg-muted flex flex-wrap gap-0.5 rounded-lg border p-0.5',
                !full && !segment && 'w-fit',
                // Wins over `flex` in `cn` (one display group); `gap-0.5` spaces both axes,
                // and an option's `flex-1` is inert in the grid's equal tracks.
                columns === 2 && 'grid grid-cols-2',
                stacks && '@max-[17.5rem]/appearance:flex-col',
            )
        "
        @keydown="move"
    >
        <Button
            v-for="(option, index) in group.options"
            :key="option.value"
            type="button"
            role="radio"
            :aria-checked="option.value === group.selected"
            :tabindex="index === tabStop ? 0 : -1"
            :disabled="group.disabled"
            :variant="option.value === group.selected ? 'default' : 'ghost'"
            :size="full || segment ? 'sm' : 'default'"
            :class="optionClass(option)"
            :data-testid="`appearance-${group.name}-${option.value}`"
            @click="group.choose(option.value)"
        >
            <!-- The swatch carries the theme it offers, so `var(--primary)` resolves to
                 that theme's own hue, in whatever mode is current. Nothing here knows a
                 palette. -->
            <span
                v-if="option.swatch"
                :data-brix-theme="option.value"
                aria-hidden="true"
                class="ring-foreground/25 group-aria-checked/button:ring-primary-foreground size-3.5 shrink-0 rounded-full bg-[var(--primary)] ring-1 group-aria-checked/button:ring-2"
            />
            <svg
                v-else-if="option.glyph && glyphs && segment"
                class="@max-[14.25rem]/appearance:hidden"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path v-for="d in option.glyph" :key="d" :d="d" />
            </svg>
            <svg
                v-else-if="option.glyph && glyphs"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path v-for="d in option.glyph" :key="d" :d="d" />
            </svg>
            <span class="truncate">{{ option.label }}</span>
            <svg
                v-if="option.swatch && checks"
                class="hidden size-3.5 group-aria-checked/button:block"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path :d="CHECK" />
            </svg>
        </Button>
    </div>
</template>
