import {
    DISTRIBUTION_CHART_LABELS,
    createNumberFormat,
    minusSign,
    formatLabel,
    formatShare,
    histogramBins,
    histogramLayout,
} from '@noix-dev/brix-core';
import { useId, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { CHART_MARK_FOCUS, READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useFamilyLabels } from '../../lib/familyLabels';
import { chartReadoutAt, useChartFrame, useChartListMarks } from '../../lib/useChartListMarks';
import { EmptyState, Skeleton } from '../empty-state';
import { SegmentedChoice } from '../segmented-choice';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import {
    DISTRIBUTION_CHART,
    DISTRIBUTION_CHART_ERROR,
    DISTRIBUTION_CHART_GRID,
    DISTRIBUTION_CHART_HEAD,
    DISTRIBUTION_CHART_HIT,
    DISTRIBUTION_CHART_LOADING,
    DISTRIBUTION_CHART_LOADING_BAR,
    DISTRIBUTION_CHART_NAME,
    DISTRIBUTION_CHART_NUMBER,
    DISTRIBUTION_CHART_NUMBER_HEAD,
    DISTRIBUTION_CHART_PLOT,
    DISTRIBUTION_CHART_PRINT_HIDDEN,
    DISTRIBUTION_CHART_RETRY,
    DISTRIBUTION_CHART_ROW,
    DISTRIBUTION_CHART_ROW_LABEL,
    DISTRIBUTION_CHART_SVG,
    DISTRIBUTION_CHART_TABLE_HIDDEN,
    DISTRIBUTION_CHART_TABLE_PRINT,
    DISTRIBUTION_CHART_TICK,
    HISTOGRAM_BAND,
    HISTOGRAM_BAR,
} from './distributionClasses';

export type HistogramProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The values the bins count. */
    values: number[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** A count of equal bins, or their edges; a round width by default (core's `histogramBins`). */
    bins?: number | number[];
    /** Turns a bin's edge into text; `formatValue` when not given. */
    formatBin?: (value: number) => string;
    /** Turns a value into text; the number in `locale`, then `unit`, when not given. */
    formatValue?: (value: number) => string;
    /** The unit written after a value the chart formats itself (`h`, `EUR`). */
    unit?: string;
    /** `toggle` adds the Chart and Table choice; the table is always behind the drawing. */
    table?: 'hidden' | 'toggle';
    /** Prints the data table under the drawing. */
    printTable?: boolean;
    /** Draws the loading look; the chart is busy. */
    loading?: boolean;
    /** Draws the chart's error in its place, the caller's words. */
    error?: string;
    /** The summary a screen reader hears, in place of the one the chart computes. */
    summary?: string;
    /**
     * The locale numbers and shares are written in; the provided language (`UiLanguageProvider`)
     * when not given, else the runtime's own.
     */
    locale?: string;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

/**
 * A histogram: how many values fall in each bin, a `--primary` bar per bin, 1px apart, from the
 * count axis up its inline start. The bins are of a round width by default (core's `histogramBins`,
 * Freedman and Diaconis's rule rounded to 1, 2, 2.5 or 5 times a power of ten), or `bins` of equal
 * width for a count, or between the edges a list gives. Each bin's share of the values counted adds
 * up to exactly 100 %.
 *
 * The bins are one tab stop with a roving `tabIndex`: ArrowLeft and ArrowRight go to the bin before
 * or after in the reading direction and clamp at the ends, Home and End go to the first and the
 * last. Escape lets the held bin go and is hidden from a dialog or a panel round the chart (core's
 * `carryEscapeGuard`). A polite status line says the bin the keyboard reaches; the held bin takes a
 * band of `--muted` behind it the plot's full height and its readout opens beside it with its range,
 * count and share; the focused bin takes a ring 2px past its bar, drawn only once a key has moved
 * the focus. A pointer over another bin reads that one and leaves the ring.
 *
 * Behind the drawing a data table holds the same bins; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a chart with no
 * value have their own looks; `onRetry` adds "Try again". The drawing is laid out at 640px on a
 * server and again at its box's width once mounted. Right to left the bins run from the inline
 * start, the axis beside them. Nothing moves.
 */
export function Histogram({
    values,
    label,
    bins: binsProp,
    formatBin,
    formatValue,
    unit,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: HistogramProps) {
    const labels = useFamilyLabels(DISTRIBUTION_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    const summaryId = `${useId()}-summary`;
    const group = useRef<SVGGElement | null>(null);
    const [view, setView] = useState<'chart' | 'table'>('chart');
    const { width: frameWidth, rtl: frameRtl, attach: attachFrame } = useChartFrame();

    const valueText = (value: number): string => {
        if (formatValue) return formatValue(value);
        const number = minusSign(createNumberFormat(locale).format(value));
        return unit ? `${number} ${unit}` : number;
    };
    const edgeText = (value: number): string => (formatBin ? formatBin(value) : valueText(value));
    const countText = (value: number): string => createNumberFormat(locale).format(value);

    const bins = useMemo(() => histogramBins(values, binsProp), [values, binsProp]);
    const layout = histogramLayout(bins, {
        width: frameWidth,
        rtl: frameRtl,
        formatTick: countText,
        formatEdge: edgeText,
    });
    const marks = bins.map((bin, index) => {
        const range = formatLabel(labels.histogramBin, {
            from: edgeText(bin.from),
            to: edgeText(bin.to),
        });
        const count = countText(bin.count);
        const share = formatShare(bin.share, locale);
        const named = formatLabel(labels.histogramBinName, { range, count, share });
        const position = formatLabel(labels.chartMarkPosition, {
            index: index + 1,
            count: bins.length,
        });
        return {
            key: `${bin.from}`,
            range,
            count,
            share,
            shape: layout.marks[index]!,
            name: `${named}, ${position}`,
        };
    });

    const list = useChartListMarks({
        count: marks.length,
        axis: 'inline',
        rtl: frameRtl,
        nameOf: (index) => marks[index]?.name ?? '',
        press: undefined,
        group,
    });
    const held = marks[list.active] ?? null;
    const ringMark = marks[list.ring] ?? null;
    const summaryText =
        summary !== undefined
            ? summary
            : formatLabel(labels.histogramSummary, {
                  count: countText(bins.reduce((sum, bin) => sum + bin.count, 0)),
                  bins: bins.length,
              });
    const quiet = loading || Boolean(error) || marks.length === 0;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="histogram-loading" className={DISTRIBUTION_CHART_LOADING}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <Skeleton shape="block" className={cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[45%]')} />
                <Skeleton shape="block" className={cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[70%]')} />
                <Skeleton shape="block" className={cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[55%]')} />
                <Skeleton shape="block" className={cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[85%]')} />
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="histogram-error" role="alert" className={DISTRIBUTION_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button
                        type="button"
                        className={DISTRIBUTION_CHART_RETRY}
                        onClick={() => onRetry()}
                    >
                        {labels.statTileRetry}
                    </button>
                ) : null}
            </div>
        );
    } else if (marks.length === 0) {
        body = nodeOr(emptyNode, <EmptyState title={labels.chartEmptyTitle} />);
    } else {
        body = (
            <>
                <p id={summaryId} data-slot="histogram-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="histogram-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {list.status}
                </span>
                {view === 'chart' ? (
                    <div
                        ref={attachFrame}
                        data-slot="histogram-plot"
                        className={DISTRIBUTION_CHART_PLOT}
                    >
                        <svg
                            viewBox={`0 0 ${layout.width} ${layout.height}`}
                            direction="ltr"
                            className={DISTRIBUTION_CHART_SVG}
                        >
                            {held ? (
                                <rect
                                    data-slot="histogram-band"
                                    aria-hidden="true"
                                    x={held.shape.hit.x}
                                    y={held.shape.hit.y}
                                    width={held.shape.hit.width}
                                    height={held.shape.hit.height}
                                    className={cn(HISTOGRAM_BAND, DISTRIBUTION_CHART_PRINT_HIDDEN)}
                                />
                            ) : null}
                            <g aria-hidden="true">
                                {layout.ticks.map((tick) => (
                                    <g key={tick.value}>
                                        <line
                                            x1={tick.line.x1}
                                            y1={tick.line.y1}
                                            x2={tick.line.x2}
                                            y2={tick.line.y2}
                                            className={DISTRIBUTION_CHART_GRID}
                                        />
                                        <text
                                            x={tick.x}
                                            y={tick.y}
                                            textAnchor={tick.anchor}
                                            className={DISTRIBUTION_CHART_TICK}
                                        >
                                            {countText(tick.value)}
                                        </text>
                                    </g>
                                ))}
                                {layout.edges.map((edge) => (
                                    <text
                                        key={`edge-${edge.value}`}
                                        x={edge.x}
                                        y={edge.y}
                                        textAnchor={edge.anchor}
                                        className={DISTRIBUTION_CHART_NAME}
                                    >
                                        {edgeText(edge.value)}
                                    </text>
                                ))}
                            </g>
                            <g
                                ref={group}
                                data-slot="histogram-bins"
                                onKeyDown={list.onKeyDown}
                                onBlur={list.onBlur}
                                onPointerDown={list.onPointerDown}
                                onPointerLeave={list.onPointerLeave}
                            >
                                {marks.map((mark, index) => (
                                    <g key={mark.key}>
                                        <rect
                                            data-slot="histogram-bar"
                                            aria-hidden="true"
                                            x={mark.shape.bar.x}
                                            y={mark.shape.bar.y}
                                            width={mark.shape.bar.width}
                                            height={mark.shape.bar.height}
                                            className={HISTOGRAM_BAR}
                                        />
                                        <rect
                                            ref={list.markRef(index)}
                                            data-slot="histogram-bin"
                                            data-active={index === list.active ? '' : undefined}
                                            role="img"
                                            aria-label={mark.name}
                                            tabIndex={index === list.stop ? 0 : -1}
                                            x={mark.shape.hit.x}
                                            y={mark.shape.hit.y}
                                            width={mark.shape.hit.width}
                                            height={mark.shape.hit.height}
                                            className={DISTRIBUTION_CHART_HIT}
                                            onFocus={() => list.onFocus(index)}
                                            onPointerEnter={() => list.onPointerEnter(index)}
                                        />
                                    </g>
                                ))}
                                {ringMark ? (
                                    <rect
                                        data-slot="histogram-focus"
                                        aria-hidden="true"
                                        x={ringMark.shape.ring.x}
                                        y={ringMark.shape.ring.y}
                                        width={ringMark.shape.ring.width}
                                        height={ringMark.shape.ring.height}
                                        rx={ringMark.shape.ring.radius}
                                        className={cn(
                                            CHART_MARK_FOCUS,
                                            DISTRIBUTION_CHART_PRINT_HIDDEN,
                                        )}
                                    />
                                ) : null}
                            </g>
                        </svg>
                        {held ? (
                            <div
                                data-slot="histogram-readout"
                                aria-hidden="true"
                                className={cn(READOUT, DISTRIBUTION_CHART_PRINT_HIDDEN)}
                                style={chartReadoutAt(held.shape.hit, layout.width, layout.height)}
                            >
                                <span dir="ltr" className={READOUT_HEADING}>
                                    {held.range}
                                </span>
                                <span className={DISTRIBUTION_CHART_ROW}>
                                    <span className={DISTRIBUTION_CHART_ROW_LABEL}>
                                        {labels.histogramCount}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.count}
                                    </span>
                                </span>
                                <span className={DISTRIBUTION_CHART_ROW}>
                                    <span className={DISTRIBUTION_CHART_ROW_LABEL}>
                                        {labels.histogramShare}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.share}
                                    </span>
                                </span>
                            </div>
                        ) : null}
                    </div>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && DISTRIBUTION_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && DISTRIBUTION_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.histogramBinHead}</TableHead>
                            <TableHead className={DISTRIBUTION_CHART_NUMBER_HEAD}>
                                {labels.histogramCount}
                            </TableHead>
                            <TableHead className={DISTRIBUTION_CHART_NUMBER_HEAD}>
                                {labels.histogramShare}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {marks.map((mark) => (
                            <TableRow key={mark.key}>
                                <TableCell>{mark.range}</TableCell>
                                <TableCell className={DISTRIBUTION_CHART_NUMBER}>
                                    {mark.count}
                                </TableCell>
                                <TableCell className={DISTRIBUTION_CHART_NUMBER}>
                                    {mark.share}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </>
        );
    }

    return (
        <div
            {...rest}
            data-slot="histogram"
            role="group"
            aria-label={label}
            aria-describedby={quiet ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(DISTRIBUTION_CHART, className)}
        >
            {table === 'toggle' && !quiet ? (
                <div data-slot="histogram-head" className={DISTRIBUTION_CHART_HEAD}>
                    <SegmentedChoice
                        value={view}
                        onValueChange={setView}
                        groupLabel={labels.chartViewLabel}
                        options={[
                            { value: 'chart', label: labels.chartShowChart },
                            { value: 'table', label: labels.chartShowTable },
                        ]}
                    />
                </div>
            ) : null}
            {body}
        </div>
    );
}
