<script lang="ts">
import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Legend,
    LinearScale,
    Tooltip,
} from 'chart.js';

// A plain (non-setup) <script> block runs once when the module is first
// evaluated — true module scope. Registering inside <script setup> instead
// would compile into the per-instance setup() body and re-run on every mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
</script>

<script setup lang="ts">
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import { computed } from 'vue';
import { Bar } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAppearanceRevision } from './appearanceRevision';
import { readRoleColor, SERIES_ROLES } from './chartColor';

interface StackDataset {
    label: string;
    values: number[];
    /**
     * The colour role this series takes, as the custom property's own name. Left out, the
     * series takes the palette role at its own position: `--series-1` for the first, up to
     * `--series-5`. A role and never a value.
     */
    color?: string;
}

/**
 * A column chart of several series stacked on each other, one column per label, each series in
 * a colour role of the theme.
 *
 * Known limit: with no document the chart draws nothing, only its wrapper. A server-rendered page
 * will therefore log a hydration mismatch when the client adds the canvas. A consumer who minds
 * should wrap the chart in a client-only boundary. Server rendering is not otherwise supported.
 */
const props = withDefaults(
    defineProps<
        {
            /** The category of each column, in order. */
            labels: string[];
            /**
             * The series stacked in each column, bottom first: a `label`, one value per column and an
             * optional colour role.
             */
            datasets: StackDataset[];
            /** The opaque role the grid is composited over: name what the chart sits on. */
            ground?: string;
            /** Text appended to a value in the tooltip, such as a unit; nothing when not given. */
            valueSuffix?: string;
            /**
             * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
             * runtime's own locale, as in the other numeric families.
             */
            locale?: string;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { ground: '--card', valueSuffix: undefined, locale: undefined, class: undefined },
);

const numberFormatter = computed(() => new Intl.NumberFormat(props.locale));
function formatValue(value: number | null): string {
    return numberFormatter.value.format(value ?? 0);
}

/**
 * The role a series paints with. A series past the palette's last role has no default, and
 * wrapping round would give two series one colour in silence, so it must name its own.
 */
function seriesRole(dataset: StackDataset, index: number): string {
    const role = dataset.color ?? SERIES_ROLES[index];
    if (role === undefined) {
        throw new Error(
            `cannot paint a chart: series ${index + 1} names no colour and the palette has ` +
                `${SERIES_ROLES.length} roles (${SERIES_ROLES[0]} to ${SERIES_ROLES.at(-1)}); ` +
                'give it a role in its color',
        );
    }
    return role;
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
        series: props.datasets.map((dataset, index) =>
            readRoleColor(seriesRole(dataset, index), props.ground),
        ),
        grid: readRoleColor('--border', props.ground),
        tick: readRoleColor('--muted-foreground', props.ground),
    };
});

const chartData = computed<ChartData<'bar'>>(() => ({
    labels: props.labels,
    datasets: props.datasets.map((dataset, index) => ({
        label: dataset.label,
        data: dataset.values,
        backgroundColor: colours.value.series[index],
        borderRadius: 4,
        maxBarThickness: 26,
        stack: 'stack',
    })),
}));

const chartOptions = computed<ChartOptions<'bar'>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            display: true,
            position: 'bottom',
            labels: { color: colours.value.tick, boxWidth: 12, boxHeight: 12 },
        },
        tooltip: {
            callbacks: {
                label: (ctx: TooltipItem<'bar'>) =>
                    `${ctx.dataset.label}: ${formatValue(ctx.parsed.y)}${props.valueSuffix ?? ''}`,
            },
        },
    },
    scales: {
        x: {
            stacked: true,
            grid: { display: false },
            ticks: { color: colours.value.tick },
        },
        y: {
            stacked: true,
            beginAtZero: true,
            grid: { color: colours.value.grid },
            ticks: { color: colours.value.tick, precision: 0 },
        },
    },
}));
</script>

<template>
    <div :class="cn('h-64 w-full', props.class)">
        <Bar v-if="hasDocument" :data="chartData" :options="chartOptions" />
    </div>
</template>
