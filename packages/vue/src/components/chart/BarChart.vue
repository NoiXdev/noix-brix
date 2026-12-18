<script lang="ts">
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';

// A plain (non-setup) <script> block runs once when the module is first
// evaluated — true module scope. Registering inside <script setup> instead
// would compile into the per-instance setup() body and re-run on every mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
</script>

<script setup lang="ts">
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import { computed, useId } from 'vue';
import { Bar } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAppearanceRevision } from './appearanceRevision';
import { readRoleColor } from './chartColor';

/**
 * A bar chart: one bar per label, in a colour role of the theme.
 *
 * `label` names the canvas and `summary` describes it, through a visually hidden element the
 * canvas points at. Left out, the description is computed from the data once the chart has a
 * `label`: each bar and its value, `"Anna: 12 h, Ben: 7.5 h"`. With neither, the canvas is an image
 * with no name, as it always was. An `aria-label` given as an attribute lands on the root.
 *
 * The bars run sideways by default; `orientation="vertical"` stands them upright, with the value
 * axis on the left and the stacked chart's column look: a value grid, no grid on the categories.
 *
 * Known limit: with no document the chart draws nothing, only its wrapper. A server-rendered page
 * will therefore log a hydration mismatch when the client adds the canvas. A consumer who minds
 * should wrap the chart in a client-only boundary. Server rendering is not otherwise supported.
 */
const props = withDefaults(
    defineProps<
        {
            /** The category of each bar, in order. */
            labels: string[];
            /** The value of each bar, in the order of `labels`. */
            values: number[];
            /**
             * The colour role the bars take, as the custom property's own name (`--primary`). A
             * role and never a value, so the bars follow the theme; a consumer's theme may declare
             * roles brix does not.
             */
            color?: string;
            /**
             * The opaque role the grid is composited over, since a translucent grid colour has
             * nothing to blend with on a canvas. Name what the chart sits on.
             */
            ground?: string;
            /**
             * Text appended to a value in the tooltip and in the computed description, such as a
             * unit; never on a tick. Nothing when not given.
             */
            valueSuffix?: string;
            /**
             * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
             * runtime's own locale — deliberately, and not `'en-US'` or `'de-DE'`: a consumer who
             * supplies a catalogue in their language should not get American digit grouping
             * beside it. A caller who wants a fixed grouping names it here.
             */
            locale?: string;
            /** The chart's name, written on the canvas. */
            label?: string;
            /** Replaces the computed description, which lists each bar and its value. */
            summary?: string;
            /**
             * Writes a value, for the value axis' ticks, the tooltip and the description. It is
             * called while the chart renders, so it must return a string and must not throw: a throw
             * takes the chart down with it. Without it, a value that is not a finite number is written
             * in the tooltip as `Intl.NumberFormat` writes it, as before; with it, as a dash.
             */
            formatValue?: (value: number) => string;
            /** Which way the bars run: `horizontal` (the default) or upright, `vertical`. */
            orientation?: 'horizontal' | 'vertical';
            /**
             * A colour role per bar, in the order of `labels`, by the custom property's own name;
             * a bar whose entry is missing takes `color`. A role and never a value: an entry must be
             * a colour role the theme declares, and one it does not (a hex value included) throws
             * while the chart renders, as `color` does. Map data to roles through a fixed table.
             */
            colors?: (string | undefined)[];
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        color: '--primary',
        ground: '--card',
        valueSuffix: undefined,
        locale: undefined,
        label: undefined,
        summary: undefined,
        formatValue: undefined,
        orientation: 'horizontal',
        colors: undefined,
        class: undefined,
    },
);

const numberFormatter = computed(() => new Intl.NumberFormat(props.locale));
/** A value as the chart writes it, with the suffix; a missing value is a dash, with none. */
function valueText(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value)) return '–';
    const text = props.formatValue ? props.formatValue(value) : numberFormatter.value.format(value);
    return text + (props.valueSuffix ?? '');
}

/**
 * A tooltip's value. Without `formatValue` it is written as it always was, `NaN` and `∞` included;
 * with one, as the description writes it.
 */
function tooltipText(value: number): string {
    if (props.formatValue) return valueText(value);
    return numberFormatter.value.format(value) + (props.valueSuffix ?? '');
}

const summaryId = useId();
/** The canvas's description: `summary`, or each bar and its value once the chart has a name. */
const description = computed(() => {
    if (props.summary !== undefined) return props.summary;
    if (props.label === undefined) return undefined;
    return props.labels
        .map((category, index) => `${category}: ${valueText(props.values[index])}`)
        .join(', ');
});

/*
 * Chart.js paints a <canvas>, so it can't pick up a role from CSS the way the rest of the
 * package does: each role is read out of the stylesheet and resolved to a hex, and read
 * again whenever the appearance changes. A role that is not declared throws, uncaught.
 */
// Without a document there is no canvas to paint and nothing to read a role from, so the chart
// draws nothing; reading roles is left to the client. This is a different condition from a role
// that no theme declares, which `readRoleColor` still refuses on the client.
const hasDocument = typeof document !== 'undefined';
const revision = useAppearanceRevision();
const colours = computed(() => {
    void revision.value;
    return {
        bar: barFill(),
        grid: readRoleColor('--border', props.ground),
        tick: readRoleColor('--muted-foreground', props.ground),
    };
});

/** One colour for every bar, or with `colors` one per bar; each distinct role is read once. */
function barFill(): string | string[] {
    if (props.colors === undefined) return readRoleColor(props.color, props.ground);
    const read = new Map<string, string>();
    return props.labels.map((_, index) => {
        const role = props.colors?.[index] ?? props.color;
        let hex = read.get(role);
        if (hex === undefined) {
            hex = readRoleColor(role, props.ground);
            read.set(role, hex);
        }
        return hex;
    });
}

const chartData = computed<ChartData<'bar'>>(() => ({
    labels: props.labels,
    datasets: [
        {
            data: props.values,
            backgroundColor: colours.value.bar,
            borderRadius: 5,
            maxBarThickness: 28,
        },
    ],
}));

const chartOptions = computed<ChartOptions<'bar'>>(() => {
    const upright = props.orientation === 'vertical';
    const format = props.formatValue;
    // A tick takes the caller's formatter and no suffix, as the line chart's do; with no
    // formatter there is no callback, and chart.js writes its own tick text.
    const valueTicks = format
        ? {
              color: colours.value.tick,
              callback: (value: number | string) => format(Number(value)),
          }
        : { color: colours.value.tick };
    const valueScale = upright
        ? { beginAtZero: true, grid: { color: colours.value.grid }, ticks: valueTicks }
        : { grid: { color: colours.value.grid }, ticks: valueTicks };
    const categoryScale = { grid: { display: false }, ticks: { color: colours.value.tick } };
    return {
        indexAxis: upright ? 'x' : 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    // A missing value is still written 0 here, as it always was.
                    label: (ctx: TooltipItem<'bar'>) =>
                        tooltipText((upright ? ctx.parsed.y : ctx.parsed.x) ?? 0),
                },
            },
        },
        scales: upright ? { x: categoryScale, y: valueScale } : { x: valueScale, y: categoryScale },
    };
});
</script>

<template>
    <div :class="cn('h-64 w-full', props.class)">
        <Bar
            v-if="hasDocument"
            :data="chartData"
            :options="chartOptions"
            :aria-label="props.label"
            :aria-describedby="description === undefined ? undefined : summaryId"
        />
        <span v-if="description !== undefined" :id="summaryId" class="sr-only">{{
            description
        }}</span>
    </div>
</template>
