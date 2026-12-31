import { chartFillFloor, CHART_LABELS } from '@noix-dev/brix-core';
import type { ChartData, ChartOptions, LegendElement, LegendOptions } from 'chart.js';
import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Legend,
    LinearScale,
    Tooltip,
} from 'chart.js';
import {
    type ComponentProps,
    type KeyboardEvent,
    type PointerEvent,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useAppearanceRevision } from './appearanceRevision';
import { useChartInstance } from './useChartInstance';
import { barAt, readoutPlace, type BarHit } from './barReadout';
import { BAR_PLOT, CHART_FILL_BOX } from './chartClasses';
import {
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
    READOUT_TOTAL,
    READOUT_TOTAL_VALUE,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { readRoleColor, SERIES_ROLES } from './chartColor';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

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

export type StackedBarChartProps = Omit<ComponentProps<'div'>, 'children'> & {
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
     * Text appended to a value in the readout and in the computed description, such as a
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
     * Writes a value, for the value axis' ticks, the readout and the description. It is
     * called while the chart renders, so it must return a string and must not throw: a throw
     * takes the chart down with it. A value that is not a finite number is written as a
     * dash and never reaches it.
     */
    formatValue?: (value: number) => string;
    /**
     * What the readout shows: the segment under the pointer (the default), or the whole
     * `column`, every shown series in series order and their total. With `column` and a
     * `label` the plot is one tab stop: ArrowLeft and ArrowRight step a column, Home and End
     * go to the ends, Escape hides the readout, and a polite status line says it.
     */
    tooltip?: 'segment' | 'column';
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
 * THE READOUT. Pointing at a segment shows it in a panel beside its column, the line chart's
 * readout drawn in place: the column's label, a row with the series' swatch, name and value. With
 * `tooltip="column"` the pointer anywhere in a column reads the whole column, a row per shown
 * series in series order (bottom first) and their total under a rule. A series the legend hides
 * leaves the rows and the total. A tap shows the readout and a press outside the plot hides it. A
 * value that is not a finite number is written as a dash.
 *
 * KEYBOARD. With `tooltip="column"` and a `label`, the box round the canvas is one tab stop,
 * `role="img"`, named by `label` and described as the canvas was: ArrowLeft and ArrowRight step
 * a column, Home and End go to the ends, Escape hides the readout, and while keys drive it the
 * readout's text is said through a polite status line. The pointer says nothing. Without a
 * `label` the plot is not a tab stop, and a development warning says so once.
 *
 * A new `formatValue` function redraws the chart, as new `labels` do: pass the same one while it
 * does not change.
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
export function StackedBarChart({
    labels,
    datasets,
    ground = '--card',
    valueSuffix,
    locale,
    label,
    summary,
    formatValue,
    tooltip = 'segment',
    fill = false,
    minHeight,
    className,
    ...rest
}: StackedBarChartProps) {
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
    // The canvas's description: `summary`, or once the chart has a name each column with every
    // series and the column's total, which adds the finite values.
    /** The total of a column's series that `shown` takes: the sum of their finite values. */
    const columnTotal = (index: number, shown: (series: number) => boolean): number => {
        let total = 0;
        datasets.forEach((dataset, series) => {
            const value = dataset.values[index];
            if (shown(series) && value !== undefined && Number.isFinite(value)) total += value;
        });
        return total;
    };
    /**
     * One column as words: `"{column}: {series} {value}, …, {Total} {sum}"`, over the series
     * `shown` takes. The description takes every series; the status line the shown ones.
     */
    const columnClause = (index: number, shown: (series: number) => boolean): string => {
        const values = datasets
            .filter((_, series) => shown(series))
            .map((dataset) => `${dataset.label} ${valueText(dataset.values[index])}`);
        values.push(`${words.stackedBarChartTotal} ${valueText(columnTotal(index, shown))}`);
        return `${labels[index]}: ${values.join(', ')}`;
    };
    const description =
        summary ??
        (label === undefined
            ? undefined
            : labels.map((_, index) => columnClause(index, () => true)).join('; '));

    // Raised when the legend shows or hides a series, which chart.js keeps to itself.
    const [shownRevision, setShownRevision] = useState(0);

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
                    // chart.js's own toggle, then a refresh, so an open readout drops or regains
                    // the series at once.
                    onClick(this: LegendElement<'bar'>, event, item, legend) {
                        (Legend.defaults as LegendOptions<'bar'>).onClick.call(
                            this,
                            event,
                            item,
                            legend,
                        );
                        setShownRevision((value) => value + 1);
                    },
                },
                // The readout is the component's own panel; chart.js draws no box.
                tooltip: { enabled: false },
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
        [formatValue, colours],
    );

    // The live chart, kept as state so the readout can ask it during render.
    const [chart, setChart] = useState<Chart<'bar'> | null>(null);
    const canvasRef = useChartInstance(chartData, chartOptions, { onChart: setChart });
    const plotRef = useRef<HTMLDivElement>(null);
    // What the readout reads, or `null` while it is hidden; whether the keys drive it, so the
    // status line says it; and whether a tap showed it, so a press outside the plot hides it.
    const [hit, setHit] = useState<BarHit | null>(null);
    const [keyed, setKeyed] = useState(false);
    const [tapped, setTapped] = useState(false);

    // The plot is a tab stop only for a column readout that has a name to say.
    const tabStop = tooltip === 'column' && label !== undefined;

    void shownRevision;
    const shown = (series: number) => (chart ? chart.isDatasetVisible(series) : true);

    // The readout's content: the column's label, its rows and, for a column, the total.
    const readout = (() => {
        if (hit === null || hit.index >= labels.length) return null;
        const series =
            hit.dataset === null
                ? datasets.map((_, index) => index).filter(shown)
                : shown(hit.dataset) && hit.dataset < datasets.length
                  ? [hit.dataset]
                  : [];
        if (series.length === 0 && hit.dataset !== null) return null;
        return {
            heading: labels[hit.index]!,
            rows: series.map((index) => {
                const dataset = datasets[index]!;
                return {
                    key: index,
                    role: seriesRole(dataset, index),
                    label: dataset.label,
                    text: valueText(dataset.values[hit.index]),
                };
            }),
            total: hit.dataset === null ? valueText(columnTotal(hit.index, shown)) : null,
        };
    })();
    const status =
        tabStop && keyed && readout !== null && hit !== null ? columnClause(hit.index, shown) : '';
    // Where the readout sits: beside the column, on the side with more room. Read again on the
    // appearance revision, as the colours are.
    void revision;
    const place = chart && hit !== null ? readoutPlace(chart, hit) : { left: '0px', top: '0px' };

    const hide = () => {
        setHit(null);
        setKeyed(false);
        setTapped(false);
    };

    // A tap's readout stays until a press outside the plot, heard on the document while it shows.
    useEffect(() => {
        if (!tapped) return;
        const onOutside = (event: globalThis.PointerEvent) => {
            if (plotRef.current?.contains(event.target as Node)) return;
            setHit(null);
            setKeyed(false);
            setTapped(false);
        };
        document.addEventListener('pointerdown', onOutside, true);
        return () => document.removeEventListener('pointerdown', onOutside, true);
    }, [tapped]);

    // Once per mount, never in render: StrictMode's second run keeps the ref, so it warns once.
    const warned = useRef(false);
    useEffect(() => {
        if (warned.current || process.env.NODE_ENV === 'production') return;
        if (tooltip === 'column' && label === undefined) {
            warned.current = true;
            console.warn(
                'StackedBarChart: tooltip="column" needs a label; without one the plot is not a ' +
                    'tab stop and the column readout is read by pointer only.',
            );
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mount, as the Vue family's onMounted
    }, []);

    const read = (event: PointerEvent<HTMLDivElement>): BarHit | null => {
        if (!chart) return null;
        const box = chart.canvas.getBoundingClientRect();
        return barAt(chart, event.clientX - box.left, event.clientY - box.top, tooltip);
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'mouse') return;
        setHit(read(event));
        setKeyed(false);
        // The mouse takes the readout over, so a tapped one gives up its outside-press listener.
        setTapped(false);
    };
    const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'mouse' || keyed) return;
        setHit(null);
        setTapped(false);
    };
    // A press that is not a mouse's reads where it lands, and stays until a press outside.
    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'mouse') return;
        const next = read(event);
        setHit(next);
        setKeyed(false);
        setTapped(next !== null);
    };
    const move = (next: number) => {
        if (labels.length === 0) return;
        setHit({ index: Math.max(0, Math.min(labels.length - 1, next)), dataset: null });
        setKeyed(true);
        setTapped(false);
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!tabStop || event.altKey || event.ctrlKey || event.metaKey) return;
        const last = labels.length - 1;
        const index = hit === null ? -1 : hit.index;
        if (event.key === 'ArrowRight') move(index === -1 ? 0 : index + 1);
        else if (event.key === 'ArrowLeft') move(index === -1 ? last : index - 1);
        else if (event.key === 'Home') move(0);
        else if (event.key === 'End') move(last);
        else if (event.key === 'Escape' && hit !== null) hide();
        else return;
        event.preventDefault();
    };
    // A readout the keys set goes with the focus, so it does not stay over the plot.
    const onBlur = () => {
        if (keyed) hide();
    };

    return (
        <div
            {...rest}
            className={cn('h-64 w-full', fill && CHART_FILL_BOX, className)}
            style={floor ? { ...floor.box, ...rest.style } : rest.style}
        >
            <div
                ref={plotRef}
                data-slot="stacked-bar-chart-plot"
                className={cn(BAR_PLOT, fill && CHART_FILL_BOX)}
                style={floor?.box}
                role={tabStop ? 'img' : undefined}
                tabIndex={tabStop ? 0 : undefined}
                aria-label={tabStop ? label : undefined}
                aria-describedby={tabStop && description !== undefined ? summaryId : undefined}
                onKeyDown={onKeyDown}
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                onPointerDown={onPointerDown}
                onBlur={onBlur}
            >
                {/* The canvas the Vue wrapper renders (probed): an image role, named and
                    described when the chart is given a label or a summary and the plot is not
                    the tab stop, and an empty fallback paragraph. */}
                {hasDocument ? (
                    <canvas
                        ref={canvasRef}
                        role="img"
                        aria-label={tabStop ? undefined : label}
                        aria-describedby={
                            tabStop || description === undefined ? undefined : summaryId
                        }
                    >
                        <p />
                    </canvas>
                ) : null}
                {readout ? (
                    <div
                        data-slot="stacked-bar-chart-readout"
                        aria-hidden="true"
                        className={READOUT}
                        style={place}
                    >
                        <span className={READOUT_HEADING}>{readout.heading}</span>
                        {readout.rows.map((row) => (
                            <span key={row.key} className={READOUT_ROW}>
                                <span
                                    className={READOUT_SWATCH}
                                    style={{ background: `var(${row.role})` }}
                                />
                                <span>{row.label}</span>
                                <span className={READOUT_VALUE}>{row.text}</span>
                            </span>
                        ))}
                        {readout.total !== null ? (
                            <span className={cn(READOUT_ROW, READOUT_TOTAL)}>
                                <span />
                                <span>{words.stackedBarChartTotal}</span>
                                <span className={READOUT_TOTAL_VALUE}>{readout.total}</span>
                            </span>
                        ) : null}
                    </div>
                ) : null}
            </div>
            {description !== undefined ? (
                <span id={summaryId} className="sr-only">
                    {description}
                </span>
            ) : null}
            {tabStop ? (
                <span
                    data-slot="stacked-bar-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {status}
                </span>
            ) : null}
        </div>
    );
}
