import { CHART_LABELS } from '@noix-dev/brix-core';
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
import { type ComponentProps, useId, useMemo } from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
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
    /**
     * Text appended to a value in the tooltip and in the computed description, such as a
     * unit; never on a tick. Nothing when not given.
     */
    valueSuffix?: string;
    /**
     * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
     * runtime's own locale, as in the other numeric families.
     */
    locale?: string;
    /** The chart's name, written on the canvas. */
    label?: string;
    /** Replaces the computed description, which lists each column's series and total. */
    summary?: string;
    /**
     * Writes a value, for the value axis' ticks, the tooltip and the description. It is
     * called while the chart renders, so it must return a string and must not throw: a throw
     * takes the chart down with it. Without it, a value that is not a finite number is written
     * in the tooltip as `Intl.NumberFormat` writes it, as before; with it, as a dash.
     */
    formatValue?: (value: number) => string;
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
 * `label` names the canvas and `summary` describes it, through a visually hidden element the
 * canvas points at. Left out, the description is computed from the data once the chart has a
 * `label`: each column with every series and its total, `"Week 1: Brakes 3, Tyres 5, Total 8"`,
 * the columns joined by semicolons. It describes the data, so it names every series, also one
 * whose legend entry is switched off. With neither, the canvas is an image with no name, as it
 * always was. An `aria-label` given as an attribute lands on the root.
 *
 * A new `formatValue` function redraws the chart, as new `labels` do: pass the same one while it
 * does not change.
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
    label,
    summary,
    formatValue,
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

    const words = useFamilyLabels(CHART_LABELS);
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

    // The canvas's description: `summary`, or once the chart has a name each column with every
    // series and the column's total, which adds the finite values.
    const description =
        summary ??
        (label === undefined
            ? undefined
            : labels
                  .map((column, index) => {
                      let total = 0;
                      const values = datasets.map((dataset) => {
                          const value = dataset.values[index];
                          if (value !== undefined && Number.isFinite(value)) total += value;
                          return `${dataset.label} ${valueText(value)}`;
                      });
                      values.push(`${words.stackedBarChartTotal} ${valueText(total)}`);
                      return `${column}: ${values.join(', ')}`;
                  })
                  .join('; '));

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
                        // A missing value is still written 0 here, as it always was.
                        label: (ctx: TooltipItem<'bar'>) =>
                            `${ctx.dataset.label}: ${tooltipText(ctx.parsed.y ?? 0)}`,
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
                    // A tick takes the caller's formatter and no suffix, as the line chart's do;
                    // with no formatter there is no callback, and chart.js writes its own text.
                    ticks: formatValue
                        ? {
                              color: colours?.tick,
                              precision: 0,
                              callback: (value: number | string) => formatValue(Number(value)),
                          }
                        : { color: colours?.tick, precision: 0 },
                },
            },
        }),
        [formatValue, tooltipText, colours],
    );

    const canvasRef = useChartInstance(chartData, chartOptions);

    return (
        <div {...rest} className={cn('h-64 w-full', className)}>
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
