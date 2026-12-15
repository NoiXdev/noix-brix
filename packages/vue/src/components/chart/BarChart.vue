<script lang="ts">
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';

// A plain (non-setup) <script> block runs once when the module is first
// evaluated — true module scope. Registering inside <script setup> instead
// would compile into the per-instance setup() body and re-run on every mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
</script>

<script setup lang="ts">
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import { computed } from 'vue';
import { Bar } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAppearanceRevision } from './appearanceRevision';
import { readRoleColor } from './chartColor';

/**
 * A horizontal bar chart: one bar per label, in a colour role of the theme.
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
            /** Text appended to a value in the tooltip, such as a unit; nothing when not given. */
            valueSuffix?: string;
            /**
             * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
             * runtime's own locale — deliberately, and not `'en-US'` or `'de-DE'`: a consumer who
             * supplies a catalogue in their language should not get American digit grouping
             * beside it. A caller who wants a fixed grouping names it here.
             */
            locale?: string;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        color: '--primary',
        ground: '--card',
        valueSuffix: undefined,
        locale: undefined,
        class: undefined,
    },
);

const numberFormatter = computed(() => new Intl.NumberFormat(props.locale));
function formatValue(value: number | null): string {
    return numberFormatter.value.format(value ?? 0);
}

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
        bar: readRoleColor(props.color, props.ground),
        grid: readRoleColor('--border', props.ground),
        tick: readRoleColor('--muted-foreground', props.ground),
    };
});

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

const chartOptions = computed<ChartOptions<'bar'>>(() => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: { display: false },
        tooltip: {
            callbacks: {
                label: (ctx: TooltipItem<'bar'>) =>
                    formatValue(ctx.parsed.x) + (props.valueSuffix ?? ''),
            },
        },
    },
    scales: {
        x: {
            grid: { color: colours.value.grid },
            ticks: { color: colours.value.tick },
        },
        y: {
            grid: { display: false },
            ticks: { color: colours.value.tick },
        },
    },
}));
</script>

<template>
    <div :class="cn('h-64 w-full', props.class)">
        <Bar v-if="hasDocument" :data="chartData" :options="chartOptions" />
    </div>
</template>
