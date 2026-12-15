<script setup lang="ts">
import type { SvgPassThrough } from '../../lib/passThrough';
import type { HTMLAttributes } from 'vue';
import { computed } from 'vue';
import {
    SPARKLINE_LABELS,
    formatLabel,
    sparklineGeometry,
    sparklineRange,
    SPARKLINE_VIEWBOX,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';

/**
 * A word-sized trend line with no axes, drawn as plain SVG. It takes its size from its box (a
 * class such as `h-5 w-24` on it) and draws a list of numbers on a `0 0 100 24` box that
 * stretches to fit, with a stroke that stays 1.5px at any size. A `null`, `NaN` or infinite value
 * is a gap and nothing is drawn across it; a value alone between two gaps is a dot. With fewer
 * than two finite values nothing is drawn, and the box is kept so the neighbours line up.
 *
 * The domain is the smallest and largest value, padded so the line never touches the edge. Pass
 * `domain` to fix it (`[0, 100]` for a percentage); a value outside it sits on the edge.
 *
 * COLOUR. `color` names a custom property, by default `--series-1`, a role the contract holds at
 * 3:1 against a card. Any other name works and is yours to measure: `--warning` and
 * `--destructive` against a card are held, the rest are not. A value that is not a custom
 * property name (`--` and word characters) is ignored and the default applies.
 *
 * NAME. Unless `decorative`, the svg is a `role="img"` named by `label`, then a summary, joined
 * with ", ". The summary is `summary` when given (an empty one with no `label` gives way to the
 * computed one, so the img is never unnamed), otherwise computed from the values in the
 * page's language: the provided one (`createUiLanguage`), else `<html lang>` once mounted
 * (German when it is empty or a tag `Intl` refuses, the package's one rule for a number or a time
 * format): "1 to 5", "3 throughout" or "no data". Inside a tile whose
 * value already says it, pass `decorative`: the svg is then `aria-hidden` with no role and no
 * name. There is no hover readout; a chart is the place for that.
 *
 * The attributes you pass and `class` land on the svg.
 */
const props = withDefaults(
    defineProps<
        {
            /** The values, in order. `null` (and `NaN`, `±Infinity`) is a gap. */
            values: (number | null)[];
            /** A fixed `[low, high]` instead of the smallest and largest value. */
            domain?: [number, number];
            /** A custom property name for the line's colour. Default `--series-1`. */
            color?: string;
            /** What the line measures; the summary follows it in the accessible name. */
            label?: string;
            /** Replaces the computed summary ("1 to 5"). */
            summary?: string;
            /** Hide it from assistive technology: no role, no name. */
            decorative?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ SvgPassThrough
    >(),
    { color: '--series-1', decorative: false },
);

const labels = useFamilyLabels(SPARKLINE_LABELS);

const ink = computed(() => (/^--[\w-]+$/.test(props.color) ? props.color : '--series-1'));
const geometry = computed(() => sparklineGeometry(props.values, props.domain));

// The provided language, else the document's once the sparkline has mounted.
const pageLanguage = usePageLanguage();

/** The number format of the page's language, at most two decimals; German when none is set. */
function formatter(): Intl.NumberFormat {
    const lang = pageLanguage.value || 'de';
    try {
        return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
    } catch {
        return new Intl.NumberFormat('de', { maximumFractionDigits: 2 });
    }
}

const computedSummary = computed(() => {
    const range = sparklineRange(props.values);
    const l = labels.value;
    if (range === null || range.count < 2) return l.sparklineEmpty;
    const format = formatter();
    if (range.min === range.max) {
        return formatLabel(l.sparklineFlatText, { value: format.format(range.min) });
    }
    return formatLabel(l.sparklineRangeText, {
        min: format.format(range.min),
        max: format.format(range.max),
    });
});

// An empty summary with no label would leave the img unnamed, so the computed one stands in.
const name = computed(
    () =>
        [props.label, props.summary ?? computedSummary.value].filter(Boolean).join(', ') ||
        computedSummary.value,
);

const SIZE = 'block h-7 w-full overflow-visible text-(color:--brix-spark-ink)';
</script>

<template>
    <svg
        data-slot="sparkline"
        :viewBox="SPARKLINE_VIEWBOX"
        preserveAspectRatio="none"
        :role="props.decorative ? undefined : 'img'"
        :aria-label="props.decorative ? undefined : name"
        :aria-hidden="props.decorative ? 'true' : undefined"
        :style="{ '--brix-spark-ink': `var(${ink})` }"
        :class="cn(SIZE, props.class)"
    >
        <polyline
            v-for="(points, index) in geometry.lines"
            :key="`line-${index}`"
            data-slot="sparkline-line"
            :points="points"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
        />
        <path
            v-for="(path, index) in geometry.dots"
            :key="`dot-${index}`"
            data-slot="sparkline-dot"
            :d="path"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
        />
    </svg>
</template>
