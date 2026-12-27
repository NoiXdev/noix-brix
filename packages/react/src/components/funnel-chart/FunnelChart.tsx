import {
    FUNNEL_CHART_LABELS,
    createNumberFormat,
    minusSign,
    formatLabel,
    formatShare,
    funnelChartLayout,
    funnelRows,
} from '@noix-dev/brix-core';
import { useId, useRef, useState } from 'react';
import type { CSSProperties, ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useChartListMarks } from '../../lib/useChartListMarks';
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
    FUNNEL_BAR,
    FUNNEL_CHART,
    FUNNEL_CHART_ERROR,
    FUNNEL_CHART_HEAD,
    FUNNEL_CHART_LOADING,
    FUNNEL_CHART_LOADING_BAR,
    FUNNEL_CHART_NUMBER,
    FUNNEL_CHART_NUMBER_HEAD,
    FUNNEL_CHART_PLOT,
    FUNNEL_CHART_PRINT_HIDDEN,
    FUNNEL_CHART_RETRY,
    FUNNEL_CHART_ROW,
    FUNNEL_CHART_ROW_LABEL,
    FUNNEL_CHART_STEPS,
    FUNNEL_CHART_TABLE_HIDDEN,
    FUNNEL_CHART_TABLE_PRINT,
    FUNNEL_DROP,
    FUNNEL_FIGURES,
    FUNNEL_LINE,
    FUNNEL_NAME,
    FUNNEL_READOUT_ABOVE,
    FUNNEL_READOUT_BELOW,
    FUNNEL_ROW,
    FUNNEL_SHARE,
    FUNNEL_SPACER,
    FUNNEL_TRACK,
    FUNNEL_VALUE,
} from './funnelClasses';

/** A step of a funnel. */
export interface FunnelStep {
    id: string;
    /** The step's name, in its row, its readout, its table row and its name. */
    label: string;
    /** How many reached the step; under 0, or not a finite number, it counts as 0. */
    value: number;
}

export type FunnelChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The steps, in order, the first the widest. */
    steps: FunnelStep[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** What the value counts, in the readout and the table's head ("Jobs"); "Value" when not given. */
    valueLabel?: string;
    /** Turns a value into text; the number in `locale`, then `unit`, when not given. */
    formatValue?: (value: number) => string;
    /** The unit written after a value the chart formats itself. */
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
    /** A step was pressed, by Enter, Space or a click; without it they are the page's. */
    onStepPress?: (step: FunnelStep) => void;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

/**
 * A funnel: how many reach each step of a sequence, a row per step in the caller's order (F-1 A).
 * Each row holds the step's name in a column at the inline start, a `--primary` bar centred in the
 * middle as wide as its share of the largest step (the first, in a funnel that narrows), the 10%
 * `--primary` band from the bar before down to it, and its value with its share of the step before
 * at the inline end (core's `funnelRows`). No text is drawn on a bar. A step larger than the one
 * before is drawn as it is and said in the summary. The rows are HTML laid out by CSS, so nothing is
 * measured: under 480px of the chart's own box (a container query, F-3 A) each step's name and
 * value stand above a bar that starts at the inline start and spans the width at the largest step,
 * and at the touch size a wide row is 44px, a rule of `control-size.css` on the row.
 *
 * The steps are one tab stop with a roving `tabIndex`: ArrowUp and ArrowDown go to the step before
 * or after and clamp at the ends, Home and End go to the first and the last, and Enter or Space
 * calls `onStepPress` where it is given (and is otherwise left to the page), as a click does; a
 * step is then a `button`, and otherwise an `img`.
 * Escape lets the held step go and is hidden from a dialog or a panel round the chart (core's
 * `carryEscapeGuard`). A polite status line says the step the keyboard reaches; the held step's
 * readout opens under its bar (over it, for a step in the second half) with its value, its share of
 * the step before and of the first; the focused row takes the recipe's outset focus ring.
 *
 * Behind the drawing a data table holds the same figures; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a funnel with
 * no step have their own looks; `onRetry` adds "Try again". A server and a client draw the same
 * rows. Right to left the names stand on the right and the values on the left, by the rows' logical
 * properties. Nothing moves.
 */
export function FunnelChart({
    steps,
    label,
    valueLabel,
    formatValue,
    unit,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onStepPress,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: FunnelChartProps) {
    const labels = useFamilyLabels(FUNNEL_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    const summaryId = `${useId()}-summary`;
    const group = useRef<HTMLDivElement | null>(null);
    const [view, setView] = useState<'chart' | 'table'>('chart');

    const valueText = (value: number): string => {
        if (formatValue) return formatValue(value);
        const number = minusSign(createNumberFormat(locale).format(value));
        return unit ? `${number} ${unit}` : number;
    };
    // The row prints a whole percent (the page's 92%), rounded once by core; the readout and the
    // table keep the tenth.
    const whole = (share: number) => formatShare(share, locale);

    const rows = funnelRows(steps);
    const texts = rows.map((row) => ({
        value: valueText(row.value),
        rowShare:
            row.ofPreviousWhole === null
                ? null
                : formatLabel(labels.funnelRowShare, { share: whole(row.ofPreviousWhole) }),
    }));
    const layout = funnelChartLayout(rows);
    const marks = steps.map((step, index) => {
        const row = rows[index]!;
        const { value, rowShare } = texts[index]!;
        const named = formatLabel(labels.funnelStepName, { label: step.label, value });
        const position = formatLabel(labels.chartMarkPosition, {
            index: index + 1,
            count: steps.length,
        });
        return {
            key: step.id,
            step,
            shape: layout[index]!,
            // The row's geometry, percents of its track that the class strings read.
            style: {
                '--funnel-start': `${layout[index]!.start}%`,
                '--funnel-width': `${layout[index]!.width}%`,
                ...(layout[index]!.drop ? { '--funnel-drop': layout[index]!.drop } : {}),
            } as CSSProperties,
            value,
            rowShare,
            // A phone prints the value and the share on one line, above the bar.
            line: row.ofPreviousWhole === null ? value : `${value} · ${whole(row.ofPreviousWhole)}`,
            ofPrevious: row.ofPrevious === null ? '—' : formatShare(row.ofPrevious, locale),
            ofFirst: row.ofFirst === null ? '—' : formatShare(row.ofFirst, locale),
            name: [named, rowShare, position].filter(Boolean).join(', '),
        };
    });

    const list = useChartListMarks({
        count: marks.length,
        axis: 'block',
        rtl: false,
        nameOf: (index) => marks[index]?.name ?? '',
        press: onStepPress
            ? (index) => {
                  const mark = marks[index];
                  if (mark) onStepPress(mark.step);
              }
            : undefined,
        group,
    });
    const held = marks[list.active] ?? null;
    const valueHead = valueLabel ?? labels.funnelValue;
    const counted = formatLabel(labels.funnelSummary, { count: marks.length });
    const summaryText =
        summary !== undefined
            ? summary
            : rows.some((row) => row.larger)
              ? `${counted} ${labels.funnelLarger}`
              : counted;
    const quiet = loading || Boolean(error) || marks.length === 0;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="funnel-chart-loading" className={FUNNEL_CHART_LOADING}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <Skeleton shape="block" className={cn(FUNNEL_CHART_LOADING_BAR, 'w-[90%]')} />
                <Skeleton shape="block" className={cn(FUNNEL_CHART_LOADING_BAR, 'w-[70%]')} />
                <Skeleton shape="block" className={cn(FUNNEL_CHART_LOADING_BAR, 'w-[55%]')} />
                <Skeleton shape="block" className={cn(FUNNEL_CHART_LOADING_BAR, 'w-[45%]')} />
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="funnel-chart-error" role="alert" className={FUNNEL_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={FUNNEL_CHART_RETRY} onClick={() => onRetry()}>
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
                <p id={summaryId} data-slot="funnel-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="funnel-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {list.status}
                </span>
                {view === 'chart' ? (
                    <div data-slot="funnel-chart-plot" className={FUNNEL_CHART_PLOT}>
                        <div
                            ref={group}
                            data-slot="funnel-chart-steps"
                            className={FUNNEL_CHART_STEPS}
                            onKeyDown={list.onKeyDown}
                            onBlur={list.onBlur}
                            onPointerDown={list.onPointerDown}
                            onPointerLeave={list.onPointerLeave}
                        >
                            {marks.map((mark, index) => (
                                <div
                                    key={mark.key}
                                    ref={list.markRef(index)}
                                    data-slot="funnel-chart-step"
                                    data-active={index === list.active ? '' : undefined}
                                    role={onStepPress ? 'button' : 'img'}
                                    aria-label={mark.name}
                                    tabIndex={index === list.stop ? 0 : -1}
                                    className={FUNNEL_ROW}
                                    style={mark.style}
                                    onFocus={() => list.onFocus(index)}
                                    onPointerEnter={() => list.onPointerEnter(index)}
                                    onClick={() => list.onClick(index)}
                                >
                                    <span
                                        data-slot="funnel-chart-name"
                                        aria-hidden="true"
                                        className={FUNNEL_NAME}
                                    >
                                        {mark.step.label}
                                    </span>
                                    <span aria-hidden="true" className={FUNNEL_TRACK}>
                                        {mark.shape.drop ? (
                                            <span
                                                data-slot="funnel-chart-drop"
                                                className={FUNNEL_DROP}
                                            />
                                        ) : (
                                            <span className={FUNNEL_SPACER} />
                                        )}
                                        <span data-slot="funnel-chart-bar" className={FUNNEL_BAR} />
                                        {held === mark ? (
                                            <span
                                                data-slot="funnel-chart-readout"
                                                className={cn(
                                                    READOUT,
                                                    index * 2 >= marks.length
                                                        ? FUNNEL_READOUT_ABOVE
                                                        : FUNNEL_READOUT_BELOW,
                                                    FUNNEL_CHART_PRINT_HIDDEN,
                                                )}
                                            >
                                                <span className={READOUT_HEADING}>
                                                    {mark.step.label}
                                                </span>
                                                <span className={FUNNEL_CHART_ROW}>
                                                    <span className={FUNNEL_CHART_ROW_LABEL}>
                                                        {valueHead}
                                                    </span>
                                                    <span dir="ltr" className={READOUT_VALUE}>
                                                        {mark.value}
                                                    </span>
                                                </span>
                                                <span className={FUNNEL_CHART_ROW}>
                                                    <span className={FUNNEL_CHART_ROW_LABEL}>
                                                        {labels.funnelOfPrevious}
                                                    </span>
                                                    <span dir="ltr" className={READOUT_VALUE}>
                                                        {mark.ofPrevious}
                                                    </span>
                                                </span>
                                                <span className={FUNNEL_CHART_ROW}>
                                                    <span className={FUNNEL_CHART_ROW_LABEL}>
                                                        {labels.funnelOfFirst}
                                                    </span>
                                                    <span dir="ltr" className={READOUT_VALUE}>
                                                        {mark.ofFirst}
                                                    </span>
                                                </span>
                                            </span>
                                        ) : null}
                                    </span>
                                    <span aria-hidden="true" className={FUNNEL_FIGURES}>
                                        <span
                                            data-slot="funnel-chart-value"
                                            dir="ltr"
                                            className={FUNNEL_VALUE}
                                        >
                                            {mark.value}
                                        </span>
                                        {mark.rowShare ? (
                                            <span
                                                data-slot="funnel-chart-share"
                                                className={FUNNEL_SHARE}
                                            >
                                                {mark.rowShare}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span
                                        data-slot="funnel-chart-line"
                                        aria-hidden="true"
                                        className={FUNNEL_LINE}
                                    >
                                        {mark.line}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && FUNNEL_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && FUNNEL_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.funnelStepHead}</TableHead>
                            <TableHead className={FUNNEL_CHART_NUMBER_HEAD}>{valueHead}</TableHead>
                            <TableHead className={FUNNEL_CHART_NUMBER_HEAD}>
                                {labels.funnelOfPrevious}
                            </TableHead>
                            <TableHead className={FUNNEL_CHART_NUMBER_HEAD}>
                                {labels.funnelOfFirst}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {marks.map((mark) => (
                            <TableRow key={mark.key}>
                                <TableCell>{mark.step.label}</TableCell>
                                <TableCell className={FUNNEL_CHART_NUMBER}>{mark.value}</TableCell>
                                <TableCell className={FUNNEL_CHART_NUMBER}>
                                    {mark.ofPrevious}
                                </TableCell>
                                <TableCell className={FUNNEL_CHART_NUMBER}>
                                    {mark.ofFirst}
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
            data-slot="funnel-chart"
            role="group"
            aria-label={label}
            aria-describedby={quiet ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(FUNNEL_CHART, className)}
        >
            {table === 'toggle' && !quiet ? (
                <div data-slot="funnel-chart-head" className={FUNNEL_CHART_HEAD}>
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
