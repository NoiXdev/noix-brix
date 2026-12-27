import {
    BOX_PLOT_OUTLIER_RADIUS,
    DISTRIBUTION_CHART_LABELS,
    boxPlotLayout,
    boxSummary,
    orderedSummary,
    createNumberFormat,
    minusSign,
    formatLabel,
} from '@noix-dev/brix-core';
import type { BoxSummary } from '@noix-dev/brix-core';
import { useId, useRef, useState } from 'react';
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
    BOX_BODY,
    BOX_MEDIAN,
    BOX_OUTLIER,
    BOX_WHISKER,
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
} from './distributionClasses';

/** A group of a box plot: its values, or the five figures the caller worked out. */
export interface BoxPlotGroup {
    id: string;
    /** The group's name, under its box, in its readout, its table row and its name. */
    label: string;
    /** The values the box is worked out from (core's `boxSummary`). */
    values?: number[];
    /**
     * The figures, where the caller has them; they win over `values`. Five figures out of order
     * are sorted (core's `orderedSummary`).
     */
    summary?: BoxSummary;
    /** A role the box is drawn in (`--series-2`); `--series-1` when not given. */
    role?: string;
}

export type BoxPlotProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The groups, in the order they are drawn. */
    groups: BoxPlotGroup[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /**
     * `vertical`, a column per group, or `horizontal`, a row per group. Not given, a box narrower
     * than 480px (a phone) draws rows and a wider one columns.
     */
    orientation?: 'vertical' | 'horizontal';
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

const ROLE = /^--[\w-]+$/;

/**
 * A box plot: how the values of each group spread, a box from the first to the third quartile with
 * the median across it, whiskers to the furthest values within 1.5 times the box, and the values
 * past them as hollow circles (core's `boxSummary`, the inclusive quartiles). A group is drawn from
 * its `values` or from the `summary` the caller worked out, in `--series-1` or its own `role`; a
 * column per group, or with `orientation="horizontal"` a row per group; with no `orientation` a box
 * narrower than 480px (a phone) draws rows by itself.
 *
 * The groups are one tab stop with a roving `tabIndex`: ArrowLeft and ArrowRight go to the group
 * before or after in the reading direction (ArrowUp and ArrowDown while it draws rows) and clamp at the
 * ends, Home and End go to the first and the last. Escape lets the held group go and is hidden from
 * a dialog or a panel round the chart (core's `carryEscapeGuard`). A polite status line says the
 * group the keyboard reaches; the held group's readout opens beside it with its median, middle half,
 * whiskers and outliers; the focused group takes a ring 6px past its box and whiskers, drawn only
 * once a key has moved the focus. A pointer over another group reads that one and leaves the ring.
 *
 * Behind the drawing a data table holds the same figures; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a chart with no
 * group to draw have their own looks; `onRetry` adds "Try again". The drawing is laid out at 640px
 * on a server and again at its box's width once mounted. Right to left the axis stands at the inline
 * start and the groups run from there. Nothing moves.
 */
export function BoxPlot({
    groups,
    label,
    orientation,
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
}: BoxPlotProps) {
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
    const range = (low: number, high: number) =>
        formatLabel(labels.boxPlotRange, { low: valueText(low), high: valueText(high) });

    const summaries: (BoxSummary | null)[] = groups.map((item) =>
        item.summary ? orderedSummary(item.summary) : boxSummary(item.values ?? []),
    );
    const layout = boxPlotLayout(summaries, {
        width: frameWidth,
        rtl: frameRtl,
        orientation,
        names: groups.map((item) => item.label),
        formatTick: valueText,
    });
    const drawn = groups.flatMap((item, index) => {
        const figures = summaries[index];
        const shape = layout.marks[index];
        return figures && shape ? [{ item, figures, shape }] : [];
    });
    const marks = drawn.map(({ item, figures, shape }, index) => {
        const role = item.role !== undefined && ROLE.test(item.role) ? item.role : '--series-1';
        const median = valueText(figures.median);
        const named = formatLabel(labels.boxPlotGroup, {
            label: item.label,
            median,
            low: valueText(figures.q1),
            high: valueText(figures.q3),
        });
        const position = formatLabel(labels.chartMarkPosition, {
            index: index + 1,
            count: drawn.length,
        });
        return {
            key: item.id,
            label: item.label,
            shape,
            stroke: `var(${role})`,
            wash: `color-mix(in srgb, var(${role}) 10%, var(--card))`,
            name: `${named}, ${position}`,
            median,
            middle: range(figures.q1, figures.q3),
            whiskers: range(figures.low, figures.high),
            outliers:
                figures.outliers.length > 0
                    ? figures.outliers.map(valueText).join(', ')
                    : labels.boxPlotNone,
        };
    });

    const list = useChartListMarks({
        count: marks.length,
        axis: layout.horizontal ? 'block' : 'inline',
        rtl: frameRtl,
        nameOf: (index) => marks[index]?.name ?? '',
        press: undefined,
        group,
    });
    // Rows open the readout under the held row, or over it in the lower half.
    const rowsAt = (index: number) => ({ rtl: frameRtl, above: index * 2 >= marks.length });
    const held = marks[list.active] ?? null;
    const ringMark = marks[list.ring] ?? null;
    const summaryText =
        summary !== undefined
            ? summary
            : formatLabel(labels.boxPlotSummary, { count: marks.length });
    const quiet = loading || Boolean(error) || marks.length === 0;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="box-plot-loading" className={DISTRIBUTION_CHART_LOADING}>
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
            <div data-slot="box-plot-error" role="alert" className={DISTRIBUTION_CHART_ERROR}>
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
                <p id={summaryId} data-slot="box-plot-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="box-plot-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {list.status}
                </span>
                {view === 'chart' ? (
                    <div
                        ref={attachFrame}
                        data-slot="box-plot-plot"
                        className={DISTRIBUTION_CHART_PLOT}
                    >
                        <svg
                            viewBox={`0 0 ${layout.width} ${layout.height}`}
                            direction="ltr"
                            className={DISTRIBUTION_CHART_SVG}
                        >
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
                                            {valueText(tick.value)}
                                        </text>
                                    </g>
                                ))}
                            </g>
                            <g
                                ref={group}
                                data-slot="box-plot-groups"
                                onKeyDown={list.onKeyDown}
                                onBlur={list.onBlur}
                                onPointerDown={list.onPointerDown}
                                onPointerLeave={list.onPointerLeave}
                            >
                                {marks.map((mark, index) => (
                                    <g key={mark.key}>
                                        <g aria-hidden="true">
                                            <path
                                                d={mark.shape.whiskers}
                                                style={{ stroke: mark.stroke }}
                                                className={BOX_WHISKER}
                                            />
                                            <rect
                                                data-slot="box-plot-box"
                                                x={mark.shape.box.x}
                                                y={mark.shape.box.y}
                                                width={mark.shape.box.width}
                                                height={mark.shape.box.height}
                                                rx="2"
                                                style={{ fill: mark.wash, stroke: mark.stroke }}
                                                className={BOX_BODY}
                                            />
                                            <line
                                                data-slot="box-plot-median"
                                                x1={mark.shape.median.x1}
                                                y1={mark.shape.median.y1}
                                                x2={mark.shape.median.x2}
                                                y2={mark.shape.median.y2}
                                                className={BOX_MEDIAN}
                                            />
                                            {mark.shape.outliers.map((dot, at) => (
                                                <circle
                                                    key={at}
                                                    data-slot="box-plot-outlier"
                                                    cx={dot.cx}
                                                    cy={dot.cy}
                                                    r={BOX_PLOT_OUTLIER_RADIUS}
                                                    style={{ stroke: mark.stroke }}
                                                    className={BOX_OUTLIER}
                                                />
                                            ))}
                                            {mark.shape.label.lines.map((line, at) => (
                                                <text
                                                    key={`name-${at}`}
                                                    x={mark.shape.label.x}
                                                    y={mark.shape.label.y + at * 13}
                                                    textAnchor={mark.shape.label.anchor}
                                                    className={DISTRIBUTION_CHART_NAME}
                                                >
                                                    {line}
                                                </text>
                                            ))}
                                        </g>
                                        <rect
                                            ref={list.markRef(index)}
                                            data-slot="box-plot-group"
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
                                        data-slot="box-plot-focus"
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
                                data-slot="box-plot-readout"
                                aria-hidden="true"
                                className={cn(READOUT, DISTRIBUTION_CHART_PRINT_HIDDEN)}
                                style={chartReadoutAt(
                                    held.shape.ring,
                                    layout.width,
                                    layout.height,
                                    layout.horizontal ? rowsAt(list.active) : undefined,
                                )}
                            >
                                <span className={READOUT_HEADING}>{held.label}</span>
                                <span className={DISTRIBUTION_CHART_ROW}>
                                    <span className={DISTRIBUTION_CHART_ROW_LABEL}>
                                        {labels.boxPlotMedian}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.median}
                                    </span>
                                </span>
                                <span className={DISTRIBUTION_CHART_ROW}>
                                    <span className={DISTRIBUTION_CHART_ROW_LABEL}>
                                        {labels.boxPlotMiddle}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.middle}
                                    </span>
                                </span>
                                <span className={DISTRIBUTION_CHART_ROW}>
                                    <span className={DISTRIBUTION_CHART_ROW_LABEL}>
                                        {labels.boxPlotWhiskers}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.whiskers}
                                    </span>
                                </span>
                                <span className={DISTRIBUTION_CHART_ROW}>
                                    <span className={DISTRIBUTION_CHART_ROW_LABEL}>
                                        {labels.boxPlotOutliers}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.outliers}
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
                            <TableHead>{labels.boxPlotGroupHead}</TableHead>
                            <TableHead className={DISTRIBUTION_CHART_NUMBER_HEAD}>
                                {labels.boxPlotMedian}
                            </TableHead>
                            <TableHead className={DISTRIBUTION_CHART_NUMBER_HEAD}>
                                {labels.boxPlotMiddle}
                            </TableHead>
                            <TableHead className={DISTRIBUTION_CHART_NUMBER_HEAD}>
                                {labels.boxPlotWhiskers}
                            </TableHead>
                            <TableHead className={DISTRIBUTION_CHART_NUMBER_HEAD}>
                                {labels.boxPlotOutliers}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {marks.map((mark) => (
                            <TableRow key={mark.key}>
                                <TableCell>{mark.label}</TableCell>
                                <TableCell className={DISTRIBUTION_CHART_NUMBER}>
                                    {mark.median}
                                </TableCell>
                                <TableCell className={DISTRIBUTION_CHART_NUMBER}>
                                    {mark.middle}
                                </TableCell>
                                <TableCell className={DISTRIBUTION_CHART_NUMBER}>
                                    {mark.whiskers}
                                </TableCell>
                                <TableCell className={DISTRIBUTION_CHART_NUMBER}>
                                    {mark.outliers}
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
            data-slot="box-plot"
            role="group"
            aria-label={label}
            aria-describedby={quiet ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(DISTRIBUTION_CHART, className)}
        >
            {table === 'toggle' && !quiet ? (
                <div data-slot="box-plot-head" className={DISTRIBUTION_CHART_HEAD}>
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
