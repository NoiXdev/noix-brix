import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { type ComponentProps, useMemo } from 'react';
import { cn } from '../../lib/cn';
import { useAppearanceRevision } from './appearanceRevision';
import { useChartInstance } from './useChartInstance';
import { readRoleColor } from './chartColor';

// Module scope: this runs once, when the module is first evaluated, and never per mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

type BarChartProps = Omit<ComponentProps<'div'>, 'children' | 'color'> & {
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
};

/**
 * A horizontal bar chart: one bar per label, in a colour role of the theme.
 *
 * Known limit: with no document the chart draws nothing, only its wrapper. A server-rendered page
 * will therefore log a hydration mismatch when the client adds the canvas. A consumer who minds
 * should wrap the chart in a client-only boundary. Server rendering is not otherwise supported.
 */
export function BarChart({
    labels,
    values,
    color = '--primary',
    ground = '--card',
    valueSuffix,
    locale,
    className,
    ...rest
}: BarChartProps) {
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
            bar: readRoleColor(color, ground),
            grid: readRoleColor('--border', ground),
            tick: readRoleColor('--muted-foreground', ground),
        };
    }, [hasDocument, revision, color, ground]);

    const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);

    const chartData = useMemo<ChartData<'bar'>>(
        () => ({
            // Copies: chart.js instruments the arrays it is given, and these are the consumer's.
            labels: [...labels],
            datasets: [
                {
                    data: [...values],
                    backgroundColor: colours?.bar,
                    borderRadius: 5,
                    maxBarThickness: 28,
                },
            ],
        }),
        [labels, values, colours],
    );

    const chartOptions = useMemo<ChartOptions<'bar'>>(
        () => ({
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx: TooltipItem<'bar'>) =>
                            numberFormatter.format(ctx.parsed.x ?? 0) + (valueSuffix ?? ''),
                    },
                },
            },
            scales: {
                x: {
                    grid: { color: colours?.grid },
                    ticks: { color: colours?.tick },
                },
                y: {
                    grid: { display: false },
                    ticks: { color: colours?.tick },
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
