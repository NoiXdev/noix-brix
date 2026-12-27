import {
    WATERFALL_CHART_LABELS,
    createNumberFormat,
    minusSign,
    formatLabel,
    waterfallBars,
    waterfallChartLayout,
    waterfallGlyph,
    waterfallSign,
} from '@noix-dev/brix-core';
import type { WaterfallBar, WaterfallKind } from '@noix-dev/brix-core';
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
    WATERFALL_CHART,
    WATERFALL_CHART_ERROR,
    WATERFALL_CHART_GRID,
    WATERFALL_CHART_HEAD,
    WATERFALL_CHART_HIT,
    WATERFALL_CHART_LOADING,
    WATERFALL_CHART_LOADING_BAR,
    WATERFALL_CHART_NAME,
    WATERFALL_CHART_NUMBER,
    WATERFALL_CHART_NUMBER_HEAD,
    WATERFALL_CHART_PLOT,
    WATERFALL_CHART_PRINT_HIDDEN,
    WATERFALL_CHART_RETRY,
    WATERFALL_CHART_ROW,
    WATERFALL_CHART_ROW_LABEL,
    WATERFALL_CHART_SVG,
    WATERFALL_CHART_TABLE_HIDDEN,
    WATERFALL_CHART_TABLE_PRINT,
    WATERFALL_CHART_TICK,
    WATERFALL_FALL,
    WATERFALL_LEGEND,
    WATERFALL_LEGEND_ITEM,
    WATERFALL_LINK,
    WATERFALL_RISE,
    WATERFALL_SWATCH,
    WATERFALL_SWATCH_FALL,
    WATERFALL_SWATCH_RISE,
    WATERFALL_SWATCH_TOTAL,
    WATERFALL_TOTAL,
    WATERFALL_VALUE,
    WATERFALL_VALUE_TOTAL,
} from './waterfallClasses';

/** A step of a waterfall. */
export interface WaterfallStep {
    id: string;
    /** The step's name, under its bar, in its readout, its table row and its name. */
    label: string;
    /**
     * The change. A `total` step needs none: its value is not read, it draws the running total. A
     * change without one counts as 0.
     */
    value?: number;
    /** `change` by default; `total` draws the running total at that point from zero. */
    kind?: WaterfallKind;
}

export type WaterfallChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The steps, in order. */
    steps: WaterfallStep[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** The opening level the first change floats from; 0 by default. */
    start?: number;
    /** Turns a value into text; the number in `locale`, then `unit`, when not given. */
    formatValue?: (value: number) => string;
    /** The unit written after a value the chart formats itself (`EUR`). */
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
     * The locale numbers are written in; the provided language (`UiLanguageProvider`) when not
     * given, else the runtime's own.
     */
    locale?: string;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

const FILL = { rise: WATERFALL_RISE, fall: WATERFALL_FALL, total: WATERFALL_TOTAL } as const;

/**
 * A waterfall: how a total is built up step by step (V-1 A). Each change floats from the running
 * total, a rise in `--success` and a fall in `--destructive`, and a `total` step (a subtotal or the
 * end) draws the running total at that point from zero in `--foreground` (core's `waterfallBars`);
 * a dashed line runs from each bar's level to the next. Hue is not enough, so every change prints
 * its sign and a ▲ or ▼ above its bar, and a legend under the drawing names the three colours.
 * Under 480px the steps are rows, their bars running in the reading direction.
 *
 * The steps are one tab stop with a roving `tabIndex`: ArrowLeft and ArrowRight go to the step
 * before or after in the reading direction (ArrowUp and ArrowDown on a phone's rows, the box
 * plot's rows' keys) and clamp at the ends; Home and End go to the first and the last. Escape lets the held step go and is hidden from a dialog or a
 * panel round the chart (core's `carryEscapeGuard`). A polite status line says the step the
 * keyboard reaches; the held step's readout opens beside its bar with its change and the running
 * total; the focused step takes a ring 3px past its bar, drawn only once a key has moved the focus.
 * No step takes a press: Enter and Space stay the page's.
 *
 * Behind the drawing a data table holds the same figures; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a waterfall
 * with no step have their own looks; `onRetry` adds "Try again". The drawing is laid out at 640px
 * on a server and again at its box's width once mounted. Right to left the axis stands on the right
 * and the steps run from there. Nothing moves.
 */
export function WaterfallChart({
    steps,
    label,
    start = 0,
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
}: WaterfallChartProps) {
    const labels = useFamilyLabels(WATERFALL_CHART_LABELS);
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
    /** A change as the readout and the table write it: its sign, a space, its size ("− EUR 30"). */
    const changeText = (bar: WaterfallBar) =>
        `${waterfallSign(bar)} ${valueText(Math.abs(bar.change ?? 0))}`;

    const bars = waterfallBars(steps, start);
    const drawnValues = bars.map((bar) =>
        bar.kind === 'total'
            ? valueText(bar.total)
            : `${waterfallGlyph(bar)} ${waterfallSign(bar)}${valueText(Math.abs(bar.change ?? 0))}`,
    );
    const layout = waterfallChartLayout(bars, {
        width: frameWidth,
        rtl: frameRtl,
        start,
        names: steps.map((step) => step.label),
        values: drawnValues,
        formatTick: valueText,
    });
    const marks = steps.map((step, index) => {
        const bar = bars[index]!;
        const total = valueText(bar.total);
        const change = bar.kind === 'total' ? null : changeText(bar);
        const named =
            change === null
                ? formatLabel(labels.waterfallTotalName, { label: step.label, total })
                : formatLabel(labels.waterfallStepName, { label: step.label, change, total });
        const position = formatLabel(labels.chartMarkPosition, {
            index: index + 1,
            count: steps.length,
        });
        return {
            key: step.id,
            step,
            bar,
            shape: layout.marks[index]!,
            fill: FILL[bar.kind],
            drawn: drawnValues[index]!,
            change,
            total,
            name: `${named}, ${position}`,
        };
    });

    const list = useChartListMarks({
        count: marks.length,
        axis: layout.narrow ? 'block' : 'inline',
        rtl: frameRtl,
        nameOf: (index) => marks[index]?.name ?? '',
        press: undefined,
        group,
    });
    // Rows open the readout under the held row, or over it in the lower half.
    const rowsAt = (index: number) => ({ rtl: frameRtl, above: index * 2 >= marks.length });
    const held = marks[list.active] ?? null;
    const ringMark = marks[list.ring] ?? null;
    const last = bars.at(-1);
    const summaryText =
        summary !== undefined
            ? summary
            : formatLabel(labels.waterfallSummary, {
                  count: marks.length,
                  total: valueText(last ? last.total : start),
              });
    const quiet = loading || Boolean(error) || marks.length === 0;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="waterfall-chart-loading" className={WATERFALL_CHART_LOADING}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <Skeleton shape="block" className={cn(WATERFALL_CHART_LOADING_BAR, 'h-[60%]')} />
                <Skeleton shape="block" className={cn(WATERFALL_CHART_LOADING_BAR, 'h-[35%]')} />
                <Skeleton shape="block" className={cn(WATERFALL_CHART_LOADING_BAR, 'h-[20%]')} />
                <Skeleton shape="block" className={cn(WATERFALL_CHART_LOADING_BAR, 'h-[80%]')} />
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="waterfall-chart-error" role="alert" className={WATERFALL_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button
                        type="button"
                        className={WATERFALL_CHART_RETRY}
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
                <p id={summaryId} data-slot="waterfall-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="waterfall-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {list.status}
                </span>
                {view === 'chart' ? (
                    <div
                        ref={attachFrame}
                        data-slot="waterfall-chart-plot"
                        className={WATERFALL_CHART_PLOT}
                    >
                        <svg
                            viewBox={`0 0 ${layout.width} ${layout.height}`}
                            direction="ltr"
                            className={WATERFALL_CHART_SVG}
                        >
                            <g aria-hidden="true">
                                {layout.ticks.map((tick) => (
                                    <g key={tick.value}>
                                        <line
                                            x1={tick.line.x1}
                                            y1={tick.line.y1}
                                            x2={tick.line.x2}
                                            y2={tick.line.y2}
                                            className={WATERFALL_CHART_GRID}
                                        />
                                        <text
                                            x={tick.x}
                                            y={tick.y}
                                            textAnchor={tick.anchor}
                                            className={WATERFALL_CHART_TICK}
                                        >
                                            {valueText(tick.value)}
                                        </text>
                                    </g>
                                ))}
                            </g>
                            <g
                                ref={group}
                                data-slot="waterfall-chart-steps"
                                onKeyDown={list.onKeyDown}
                                onBlur={list.onBlur}
                                onPointerDown={list.onPointerDown}
                                onPointerLeave={list.onPointerLeave}
                            >
                                {marks.map((mark, index) => (
                                    <g key={mark.key}>
                                        <g aria-hidden="true">
                                            {mark.shape.link ? (
                                                <line
                                                    data-slot="waterfall-chart-link"
                                                    x1={mark.shape.link.x1}
                                                    y1={mark.shape.link.y1}
                                                    x2={mark.shape.link.x2}
                                                    y2={mark.shape.link.y2}
                                                    className={WATERFALL_LINK}
                                                />
                                            ) : null}
                                            <rect
                                                data-slot="waterfall-chart-bar"
                                                data-kind={mark.bar.kind}
                                                x={mark.shape.bar.x}
                                                y={mark.shape.bar.y}
                                                width={mark.shape.bar.width}
                                                height={mark.shape.bar.height}
                                                rx="2"
                                                className={mark.fill}
                                            />
                                            <text
                                                data-slot="waterfall-chart-value"
                                                x={mark.shape.value.x}
                                                y={mark.shape.value.y}
                                                textAnchor={mark.shape.value.anchor}
                                                className={cn(
                                                    WATERFALL_VALUE,
                                                    mark.bar.kind === 'total' &&
                                                        WATERFALL_VALUE_TOTAL,
                                                )}
                                            >
                                                {mark.drawn}
                                            </text>
                                            {mark.shape.name.lines.map((line, at) => (
                                                <text
                                                    key={`name-${at}`}
                                                    x={mark.shape.name.x}
                                                    y={mark.shape.name.y + at * 13}
                                                    textAnchor={mark.shape.name.anchor}
                                                    className={WATERFALL_CHART_NAME}
                                                >
                                                    {line}
                                                </text>
                                            ))}
                                        </g>
                                        <rect
                                            ref={list.markRef(index)}
                                            data-slot="waterfall-chart-step"
                                            data-active={index === list.active ? '' : undefined}
                                            role="img"
                                            aria-label={mark.name}
                                            tabIndex={index === list.stop ? 0 : -1}
                                            x={mark.shape.hit.x}
                                            y={mark.shape.hit.y}
                                            width={mark.shape.hit.width}
                                            height={mark.shape.hit.height}
                                            className={WATERFALL_CHART_HIT}
                                            onFocus={() => list.onFocus(index)}
                                            onPointerEnter={() => list.onPointerEnter(index)}
                                        />
                                    </g>
                                ))}
                                {ringMark ? (
                                    <rect
                                        data-slot="waterfall-chart-focus"
                                        aria-hidden="true"
                                        x={ringMark.shape.ring.x}
                                        y={ringMark.shape.ring.y}
                                        width={ringMark.shape.ring.width}
                                        height={ringMark.shape.ring.height}
                                        rx={ringMark.shape.ring.radius}
                                        className={cn(
                                            CHART_MARK_FOCUS,
                                            WATERFALL_CHART_PRINT_HIDDEN,
                                        )}
                                    />
                                ) : null}
                            </g>
                        </svg>
                        {held ? (
                            <div
                                data-slot="waterfall-chart-readout"
                                aria-hidden="true"
                                className={cn(READOUT, WATERFALL_CHART_PRINT_HIDDEN)}
                                style={chartReadoutAt(
                                    held.shape.ring,
                                    layout.width,
                                    layout.height,
                                    layout.narrow ? rowsAt(list.active) : undefined,
                                )}
                            >
                                <span className={READOUT_HEADING}>{held.step.label}</span>
                                {held.change !== null ? (
                                    <span className={WATERFALL_CHART_ROW}>
                                        <span className={WATERFALL_CHART_ROW_LABEL}>
                                            {labels.waterfallChange}
                                        </span>
                                        <span dir="ltr" className={READOUT_VALUE}>
                                            {held.change}
                                        </span>
                                    </span>
                                ) : null}
                                <span className={WATERFALL_CHART_ROW}>
                                    <span className={WATERFALL_CHART_ROW_LABEL}>
                                        {labels.waterfallRunningTotal}
                                    </span>
                                    <span dir="ltr" className={READOUT_VALUE}>
                                        {held.total}
                                    </span>
                                </span>
                            </div>
                        ) : null}
                    </div>
                ) : null}
                {view === 'chart' ? (
                    <ul
                        data-slot="waterfall-chart-legend"
                        aria-hidden="true"
                        className={WATERFALL_LEGEND}
                    >
                        <li className={WATERFALL_LEGEND_ITEM}>
                            <span className={cn(WATERFALL_SWATCH, WATERFALL_SWATCH_RISE)} />
                            <span>{labels.waterfallRise}</span>
                        </li>
                        <li className={WATERFALL_LEGEND_ITEM}>
                            <span className={cn(WATERFALL_SWATCH, WATERFALL_SWATCH_FALL)} />
                            <span>{labels.waterfallFall}</span>
                        </li>
                        <li className={WATERFALL_LEGEND_ITEM}>
                            <span className={cn(WATERFALL_SWATCH, WATERFALL_SWATCH_TOTAL)} />
                            <span>{labels.waterfallTotal}</span>
                        </li>
                    </ul>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && WATERFALL_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && WATERFALL_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.waterfallStepHead}</TableHead>
                            <TableHead className={WATERFALL_CHART_NUMBER_HEAD}>
                                {labels.waterfallChange}
                            </TableHead>
                            <TableHead className={WATERFALL_CHART_NUMBER_HEAD}>
                                {labels.waterfallRunningTotal}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {marks.map((mark) => (
                            <TableRow key={mark.key}>
                                <TableCell>{mark.step.label}</TableCell>
                                <TableCell className={WATERFALL_CHART_NUMBER}>
                                    {mark.change ?? labels.waterfallTotal}
                                </TableCell>
                                <TableCell className={WATERFALL_CHART_NUMBER}>
                                    {mark.total}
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
            data-slot="waterfall-chart"
            role="group"
            aria-label={label}
            aria-describedby={quiet ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(WATERFALL_CHART, className)}
        >
            {table === 'toggle' && !quiet ? (
                <div data-slot="waterfall-chart-head" className={WATERFALL_CHART_HEAD}>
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
