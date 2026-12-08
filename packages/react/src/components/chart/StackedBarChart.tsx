import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Legend,
    LinearScale,
    Tooltip,
} from 'chart.js';
import { type ComponentProps, useMemo } from 'react';
import { cn } from '../../lib/cn';
import { useAppearanceRevision } from './appearanceRevision';
import { useChartInstance } from './useChartInstance';
import { readRoleColor, SERIES_ROLES } from './chartColor';

// Module scope: this runs once, when the module is first evaluated, and never per mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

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

type StackedBarChartProps = Omit<ComponentProps<'div'>, 'children'> & {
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
};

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

/**
 * A column chart of several series stacked on each other, one column per label, each series in
 * a colour role of the theme.
 *
 * Known limit: with no document the chart draws nothing, only its wrapper. A server-rendered page
 * will therefore log a hydration mismatch when the client adds the canvas. A consumer who minds
 * should wrap the chart in a client-only boundary. Server rendering is not otherwise supported.
 */
export function StackedBarChart({
    labels,
    datasets,
    ground = '--card',
    valueSuffix,
    locale,
    className,
    ...rest
}: StackedBarChartProps) {
    /*
     * Chart.js paints a <canvas>, so it can't pick up a role from CSS the way the rest of the
     * package does: each role is read out of the stylesheet and resolved to a hex, and read
     * again whenever the appearance changes. A role that is not declared throws, uncaught.
     */
    // Without a document there is no canvas to paint and nothing to read a role from, so the
    // chart draws nothing; reading roles is left to the client. This is a different condition
    // from a role that no theme declares, which `readRoleColor` still refuses on the client.
    // The roles are read while rendering, so a refusal reaches the caller from the render, as
    // the Vue family's does from its computed.
    const hasDocument = typeof document !== 'undefined';
    const revision = useAppearanceRevision();
    const colours = useMemo(() => {
        void revision;
        if (!hasDocument) return null;
        return {
            series: datasets.map((dataset, index) =>
                readRoleColor(seriesRole(dataset, index), ground),
            ),
            grid: readRoleColor('--border', ground),
            tick: readRoleColor('--muted-foreground', ground),
        };
    }, [hasDocument, revision, datasets, ground]);

    const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);

    const chartData = useMemo<ChartData<'bar'>>(
        () => ({
            // Copies: chart.js instruments the arrays it is given, and these are the consumer's.
            labels: [...labels],
            datasets: datasets.map((dataset, index) => ({
                label: dataset.label,
                data: [...dataset.values],
                backgroundColor: colours?.series[index],
                borderRadius: 4,
                maxBarThickness: 26,
                stack: 'stack',
            })),
        }),
        [labels, datasets, colours],
    );

    const chartOptions = useMemo<ChartOptions<'bar'>>(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom',
                    labels: { color: colours?.tick, boxWidth: 12, boxHeight: 12 },
                },
                tooltip: {
                    callbacks: {
                        label: (ctx: TooltipItem<'bar'>) =>
                            `${ctx.dataset.label}: ${numberFormatter.format(ctx.parsed.y ?? 0)}${valueSuffix ?? ''}`,
                    },
                },
            },
            scales: {
                x: {
                    stacked: true,
                    grid: { display: false },
                    ticks: { color: colours?.tick },
                },
                y: {
                    stacked: true,
                    beginAtZero: true,
                    grid: { color: colours?.grid },
                    ticks: { color: colours?.tick, precision: 0 },
                },
            },
        }),
        [numberFormatter, valueSuffix, colours],
    );

    const canvasRef = useChartInstance(chartData, chartOptions);

    return (
        <div {...rest} className={cn('h-64 w-full', className)}>
            {/* The canvas the Vue wrapper renders (probed): an image role with no name, and an
                empty fallback paragraph. */}
            {hasDocument ? (
                <canvas ref={canvasRef} role="img">
                    <p />
                </canvas>
            ) : null}
        </div>
    );
}
