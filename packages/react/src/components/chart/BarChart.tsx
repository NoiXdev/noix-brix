import { chartFillFloor } from '@noix-dev/brix-core';
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js';
import { type ComponentProps, useId, useMemo } from 'react';
import { cn } from '../../lib/cn';
import { useAppearanceRevision } from './appearanceRevision';
import { CHART_FILL_BOX } from './chartClasses';
import { useChartInstance } from './useChartInstance';
import { readRoleColor } from './chartColor';

// Module scope: this runs once, when the module is first evaluated, and never per mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

export type BarChartProps = Omit<ComponentProps<'div'>, 'children' | 'color'> & {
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
     * A colour role per bar, in the order of `labels`, by the custom property's own name; a bar
     * whose entry is missing takes `color`. A role and never a value: an entry must be a colour
     * role the theme declares, and one it does not (a hex value included) throws while the chart
     * renders, as `color` does. Map data to roles through a fixed table.
     */
    colors?: (string | undefined)[];
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `className`, which lands on the root, is taken
     * instead, never under that floor.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `className` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px.
     */
    minHeight?: number;
};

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
 * A new `colors` array or `formatValue` function redraws the chart, as new `labels` do: pass the
 * same ones while they do not change.
 *
 * FILL. With `fill` the chart takes its parent's height, 160px at the least, in place of the
 * fixed 256px; the parent needs a definite height (a dashboard grid's widget gives one). A height
 * in `className`, which lands on the root, is taken instead, never under that floor.
 * `minHeight` sets another floor than the 160px.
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
    label,
    summary,
    formatValue,
    orientation = 'horizontal',
    colors,
    fill = false,
    minHeight,
    className,
    ...rest
}: BarChartProps) {
    /** The floors `minHeight` asks for; `null` keeps those of the classes. */
    const floor = fill ? chartFillFloor(minHeight) : null;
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
    // One colour for every bar, or with `colors` one per bar; each distinct role is read once.
    // Read before the grid and the ticks, so a missing bar role is the one a refusal names.
    const barFill = useMemo(() => {
        void revision;
        if (!hasDocument) return undefined;
        if (colors === undefined) return readRoleColor(color, ground);
        const read = new Map<string, string>();
        return labels.map((_, index) => {
            const role = colors[index] ?? color;
            let hex = read.get(role);
            if (hex === undefined) {
                hex = readRoleColor(role, ground);
                read.set(role, hex);
            }
            return hex;
        });
    }, [hasDocument, revision, color, colors, labels, ground]);

    const colours = useMemo(() => {
        void revision;
        if (!hasDocument) return null;
        return {
            grid: readRoleColor('--border', ground),
            tick: readRoleColor('--muted-foreground', ground),
        };
    }, [hasDocument, revision, ground]);
    const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);
    /** A value as the chart writes it, with the suffix; a missing value is a dash, with none. */
    const valueText = useMemo(
        () =>
            (value: number | null | undefined): string => {
                if (value === null || value === undefined || !Number.isFinite(value)) return '–';
                const text = formatValue ? formatValue(value) : numberFormatter.format(value);
                return text + (valueSuffix ?? '');
            },
        [formatValue, numberFormatter, valueSuffix],
    );

    const summaryId = useId();
    // A tooltip's value: without `formatValue` as it always was, `NaN` and `∞` included; with one,
    // as the description writes it.
    const tooltipText = useMemo(
        () =>
            (value: number): string =>
                formatValue
                    ? valueText(value)
                    : numberFormatter.format(value) + (valueSuffix ?? ''),
        [formatValue, numberFormatter, valueSuffix, valueText],
    );

    // The canvas's description: `summary`, or each bar and its value once the chart has a name.
    const description =
        summary ??
        (label === undefined
            ? undefined
            : labels
                  .map((category, index) => `${category}: ${valueText(values[index])}`)
                  .join(', '));

    const chartData = useMemo<ChartData<'bar'>>(
        () => ({
            // Copies: chart.js instruments the arrays it is given, and these are the consumer's.
            labels: [...labels],
            datasets: [
                {
                    data: [...values],
                    backgroundColor: barFill,
                    borderRadius: 5,
                    maxBarThickness: 28,
                },
            ],
        }),
        [labels, values, barFill],
    );

    const chartOptions = useMemo<ChartOptions<'bar'>>(() => {
        const upright = orientation === 'vertical';
        // A tick takes the caller's formatter and no suffix, as the line chart's do; with no
        // formatter there is no callback, and chart.js writes its own tick text.
        const valueTicks = formatValue
            ? {
                  color: colours?.tick,
                  callback: (value: number | string) => formatValue(Number(value)),
              }
            : { color: colours?.tick };
        const valueScale = upright
            ? { beginAtZero: true, grid: { color: colours?.grid }, ticks: valueTicks }
            : { grid: { color: colours?.grid }, ticks: valueTicks };
        const categoryScale = { grid: { display: false }, ticks: { color: colours?.tick } };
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
            scales: upright
                ? { x: categoryScale, y: valueScale }
                : { x: valueScale, y: categoryScale },
        };
    }, [orientation, formatValue, tooltipText, colours]);

    const canvasRef = useChartInstance(chartData, chartOptions);

    return (
        <div
            {...rest}
            className={cn('h-64 w-full', fill && CHART_FILL_BOX, className)}
            style={floor ? { ...floor.box, ...rest.style } : rest.style}
        >
            {/* The canvas the Vue wrapper renders (probed): an image role, named and described
                when the chart is given a label or a summary, and an empty fallback paragraph. */}
            {hasDocument ? (
                <canvas
                    ref={canvasRef}
                    role="img"
                    aria-label={label}
                    aria-describedby={description === undefined ? undefined : summaryId}
                >
                    <p />
                </canvas>
            ) : null}
            {description !== undefined ? (
                <span id={summaryId} className="sr-only">
                    {description}
                </span>
            ) : null}
        </div>
    );
}
