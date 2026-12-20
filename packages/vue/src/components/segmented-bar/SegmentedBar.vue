<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    SEGMENTED_BAR_LABELS,
    createNumberFormat,
    formatLabel,
    formatShare,
    segmentShares,
} from '@noix-dev/brix-core';
import { computed } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { stateToneDotClasses } from '../badge';
import { STATUS_DOT_DOT_LG, STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import type { BarSegment } from './barSegment';
import {
    SEGMENTED_BAR_HATCH,
    SEGMENTED_BAR_HEAD,
    SEGMENTED_BAR_ITEM,
    SEGMENTED_BAR_LABEL,
    SEGMENTED_BAR_LEGEND,
    SEGMENTED_BAR_PART,
    SEGMENTED_BAR_SERIES,
    SEGMENTED_BAR_SHARE,
    SEGMENTED_BAR_SQUARE,
    SEGMENTED_BAR_STEPS,
    SEGMENTED_BAR_TOTAL,
    SEGMENTED_BAR_TRACK,
    SEGMENTED_BAR_TRACK_MD,
    SEGMENTED_BAR_VALUE,
} from './segmentedBarClasses';

/**
 * One horizontal bar split into ordered parts, drawn in HTML, with a legend that holds the values:
 * a breakdown of time, or a share of a whole.
 *
 * Each part grows by its share of the total, so the parts fill the track whatever their values add
 * up to (fractions of one, or millions); it is never narrower than 4px and is rounded only at the
 * bar's two outer ends; 2px gaps show the ground between parts. A negative value, or one that is not
 * a finite number, counts as 0: a part at 0 is not drawn and is listed in the legend with its 0, and
 * with every part at 0 the track is drawn empty. The shares add up to exactly 100 %: they are
 * tenths of a percent by the largest remainder (`segmentShares` in core), printed with at most one
 * decimal.
 *
 * `palette="series"` takes the five series roles in order, the stacked bar chart's colours, and
 * cycles past five. `palette="steps"` takes `--primary` at 100, 80, 65, 50 and 35 % over the card,
 * for an order that matters more than telling the parts apart: the three lightest steps are under
 * 3:1 against the card in some or all themes, and only the gaps keep neighbours apart, so the
 * legend carries every value. A segment's `step` (1 to 5) picks its step out of position, and is
 * ignored by the series palette. A segment's `tone` is a state, drawn from `StatusDot`'s classes: the
 * four filled tones fill the part and its legend square, and `neutral` hatches the part inside an
 * outline in the secondary ink and draws its swatch as `StatusDot`'s hollow ring, so a legend beside a
 * list of dots for the same states reads alike. A segment's `role` overrides all of them; it has to be
 * a custom property's name (`--warning`), and anything else is ignored for the palette's colour.
 *
 * With the legend, the bar is hidden from assistive technology and the legend is the content, each
 * item read as its label, value and share. Without it the bar is an image named by its parts,
 * prefixed by `label` when given. Nothing takes focus, no part has a tooltip, and nothing in the
 * family listens for a consumer's events: `class` and any other attribute land on the root.
 */
const props = withDefaults(
    defineProps<
        {
            /** The parts, in the order they are drawn. */
            segments: BarSegment[];
            /** The heading above the bar, the caller's own text. */
            label?: string;
            /** Text beside the heading, on the end side, such as a formatted sum. */
            total?: string;
            /** Written after every value, after a no-break space (`min`). */
            unit?: string;
            /** Turns a value into text; the number in `locale` when not given. `unit` still follows. */
            format?: (value: number) => string;
            /** Draws the legend. Without it the bar is an image named by its parts. */
            legend?: boolean;
            /** `series`, the five series roles; `steps`, one role at five strengths. */
            palette?: 'series' | 'steps';
            /** `sm` draws the bar 10px tall, `md` 14px. */
            size?: 'sm' | 'md';
            /**
             * The locale numbers and shares are written in; the provided language
             * (`createUiLanguage`) when not given, else the runtime's own, which a tag `Intl`
             * refuses (`en_US`) also falls back to.
             */
            locale?: string;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        label: undefined,
        total: undefined,
        unit: undefined,
        format: undefined,
        legend: true,
        palette: 'series',
        size: 'sm',
        locale: undefined,
        class: undefined,
    },
);

const labels = useFamilyLabels(SEGMENTED_BAR_LABELS);
const language = useUiLanguage();

const ROLE = /^--[\w-]+$/;
/** The steps a segment may pick by number. */
const STEP_NUMBERS: readonly unknown[] = [1, 2, 3, 4, 5];

const parts = computed(() => {
    const fills = props.palette === 'steps' ? SEGMENTED_BAR_STEPS : SEGMENTED_BAR_SERIES;
    const shares = segmentShares(props.segments.map((segment) => segment.value));
    const locale = props.locale ?? language.value;
    const number = createNumberFormat(locale);
    const counted = props.segments.map((segment) =>
        Number.isFinite(segment.value) && segment.value > 0 ? segment.value : 0,
    );
    const total = counted.reduce((sum, value) => sum + value, 0);
    return props.segments.map((segment, index) => {
        const value = counted[index]!;
        const role = segment.role !== undefined && ROLE.test(segment.role) ? segment.role : null;
        const tone =
            role === null &&
            segment.tone !== undefined &&
            Object.hasOwn(stateToneDotClasses, segment.tone)
                ? segment.tone
                : null;
        const fill = role
            ? undefined
            : tone === 'neutral'
              ? cn(STATUS_DOT_HOLLOW, SEGMENTED_BAR_HATCH)
              : tone
                ? stateToneDotClasses[tone]
                : fills === SEGMENTED_BAR_STEPS && STEP_NUMBERS.includes(segment.step)
                  ? SEGMENTED_BAR_STEPS[(segment.step as number) - 1]
                  : fills[index % fills.length];
        const written = props.format ? props.format(value) : number.format(value);
        const valueText = props.unit ? `${written}\u00a0${props.unit}` : written;
        const shareText = formatShare(shares[index]!, locale);
        return {
            segment,
            value,
            valueText,
            shareText,
            grow: total > 0 ? value / total : 0,
            fill,
            swatch:
                tone === 'neutral'
                    ? cn(STATUS_DOT_DOT_LG, STATUS_DOT_HOLLOW)
                    : cn(SEGMENTED_BAR_SQUARE, fill),
            style: role ? { backgroundColor: `var(${role})` } : undefined,
            spoken: formatLabel(labels.value.segmentedBarPart, {
                label: segment.label,
                value: valueText,
                share: shareText,
            }),
        };
    });
});

const drawn = computed(() => parts.value.filter((part) => part.value > 0));

const name = computed(() =>
    [...(props.label ? [props.label] : []), ...parts.value.map((part) => part.spoken)].join(', '),
);

const hasHead = computed(() => Boolean(props.label) || Boolean(props.total));
</script>

<template>
    <div data-slot="segmented-bar" :class="cn(props.class)">
        <div v-if="hasHead" data-slot="segmented-bar-head" :class="SEGMENTED_BAR_HEAD">
            <span :class="SEGMENTED_BAR_LABEL">{{ props.label }}</span>
            <span v-if="props.total" data-slot="segmented-bar-total" :class="SEGMENTED_BAR_TOTAL">
                {{ props.total }}
            </span>
        </div>
        <div
            data-slot="segmented-bar-track"
            :class="cn(SEGMENTED_BAR_TRACK, props.size === 'md' && SEGMENTED_BAR_TRACK_MD)"
            :aria-hidden="props.legend ? 'true' : undefined"
            :role="props.legend ? undefined : 'img'"
            :aria-label="props.legend ? undefined : name"
        >
            <span
                v-for="part in drawn"
                :key="part.segment.id"
                data-slot="segmented-bar-part"
                :data-segment="part.segment.id"
                :class="cn(SEGMENTED_BAR_PART, part.fill)"
                :style="{ flexGrow: part.grow, ...part.style }"
            />
        </div>
        <ul v-if="props.legend" data-slot="segmented-bar-legend" :class="SEGMENTED_BAR_LEGEND">
            <li
                v-for="part in parts"
                :key="part.segment.id"
                data-slot="segmented-bar-item"
                :data-segment="part.segment.id"
                :class="SEGMENTED_BAR_ITEM"
            >
                <span class="sr-only">{{ part.spoken }}</span>
                <span aria-hidden="true" :class="part.swatch" :style="part.style" />
                <span aria-hidden="true">{{ part.segment.label }}</span>
                <span
                    aria-hidden="true"
                    data-slot="segmented-bar-value"
                    :class="SEGMENTED_BAR_VALUE"
                    >{{ part.valueText
                    }}<span data-slot="segmented-bar-share" :class="SEGMENTED_BAR_SHARE">{{
                        part.shareText
                    }}</span></span
                >
            </li>
        </ul>
    </div>
</template>
