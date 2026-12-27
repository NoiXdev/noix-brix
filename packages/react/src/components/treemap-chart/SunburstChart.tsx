import {
    PIE_CHART_OTHER_INSET,
    PIE_CHART_RING_OFFSET,
    SUNBURST_SIZE,
    TREEMAP_CHART_LABELS,
    createNumberFormat,
    formatLabel,
    formatShare,
    pieSlicePath,
    shareTree,
    shareTreeShown,
    sunburstArcs,
    sunburstCentreFit,
} from '@noix-dev/brix-core';
import { useId, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { EmptyState } from '../empty-state';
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
import type { ShareNode } from './shareNode';
import type { ShareChartProps } from './TreemapChart';
import {
    SUNBURST_ARC,
    SUNBURST_CENTRE,
    SUNBURST_CENTRE_NAME,
    SUNBURST_CENTRE_VALUE,
    SUNBURST_CENTRE_NAME_SIZE,
    SUNBURST_CENTRE_VALUE_SIZE,
    SUNBURST_CHART_ARCS,
    SUNBURST_CHART_BODY,
    SUNBURST_CHART_LOADING_RING,
    SUNBURST_CHART_PLOT,
    SUNBURST_CHART_SVG,
    SUNBURST_LEGEND,
    SUNBURST_LEGEND_ITEM,
    SUNBURST_LEGEND_SHARE,
    SUNBURST_LEGEND_VALUE,
    SUNBURST_OTHER,
    SUNBURST_SWATCH,
    SUNBURST_SWATCH_OTHER,
    TREEMAP_CHART,
    TREEMAP_CHART_ERROR,
    TREEMAP_CHART_HEAD,
    TREEMAP_CHART_HOLDS,
    TREEMAP_CHART_NUMBER,
    TREEMAP_CHART_NUMBER_HEAD,
    TREEMAP_CHART_PRINT_HIDDEN,
    TREEMAP_CHART_RETRY,
    TREEMAP_CHART_TABLE_HIDDEN,
    TREEMAP_CHART_TABLE_PRINT,
    TREEMAP_HATCH_GROUND,
    TREEMAP_HATCH_STRIPE,
} from './treemapChartClasses';
import { useShareMarks } from './useShareMarks';
import type { ShareLevel } from './useShareMarks';

export type SunburstChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> &
    ShareChartProps & {
        /** An arc with no children was pressed, by Enter, Space or a click; "Other" hands back what it holds. */
        onArcPress?: (node: ShareNode | null, holds: ShareNode[]) => void;
    };

const HALF = SUNBURST_SIZE / 2;

/**
 * A sunburst: the shares of a hierarchy as two rings round a hole, the shown part's children on
 * the inner ring and theirs on the outer, clockwise from twelve in the caller's order with "Other"
 * last (core's `sunburstArcs`), each child inside its parent's angle.
 *
 * Each level keeps five colours at most, as the treemap's do: the smallest fold into one hatched
 * "Other". An arc is its top-level group's full series fill, 2px apart from its neighbours, and
 * carries no words: the hole names the shown part and its value at rest, and the held arc's name,
 * value and share. A legend beside the drawing lists the inner ring with each part's value and
 * share.
 *
 * An arc with children goes into them when pressed (`path`, `onPathChange` and `defaultPath`: the
 * ids below the root to the shown part); once drilled, the centre is a button that goes up a level.
 * The chart is one tab stop with a roving `tabIndex` on its arcs, the tree view pattern over the
 * drawn rings: ArrowUp and ArrowDown walk the arcs depth first (an inner arc, then its own) and
 * clamp, Home and End go to the first and the last, ArrowRight in the reading direction enters an
 * arc's first child on the outer ring or goes into an outer arc's children, ArrowLeft climbs to the
 * inner arc that holds it or goes up a level from the inner ring, focusing the arc it left, a
 * printable key is type-ahead over the names, and Enter or Space goes into a branch and presses a
 * leaf (`onArcPress`, where it is given). A held key never goes into or up a level. Escape lets the
 * held arc go and is hidden from a dialog around the chart. A polite status line says the arc the
 * keyboard reaches, and the focused arc takes a ring past a 1px gap.
 *
 * Behind the drawing a data table holds every drawn arc for a screen reader; `table="toggle"` adds
 * a Chart and Table choice, and `printTable` prints the table under the drawing. `loading`, `error`
 * and a part with nothing above 0 draw their own states. Right to left the arcs run anticlockwise.
 * Nothing moves.
 */
export function SunburstChart({
    root,
    label,
    path: pathProp,
    defaultPath = [],
    onPathChange,
    maxCategories = 6,
    formatValue,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onArcPress,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: SunburstChartProps) {
    const labels = useFamilyLabels(TREEMAP_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    const id = `sunburst-${useId().replace(/[^\w-]/g, '')}`;
    const hatchId = `${id}-hatch`;
    const summaryId = `${id}-summary`;
    const [view, setView] = useState<'chart' | 'table'>('chart');
    const [path, writePath] = useControllableState<string[]>({
        value: pathProp,
        defaultValue: defaultPath,
        onChange: onPathChange,
        // A parent that stops giving `path` leaves the level it last gave, as the Vue twin does.
        keepOnRelease: true,
    });

    const tree = useMemo(() => shareTree(root, maxCategories), [root, maxCategories]);
    const shown = useMemo(() => shareTreeShown(tree, path), [tree, path]);
    const shownNode = shown.chain.at(-1)!;
    const arcs = useMemo(() => sunburstArcs(shownNode), [shownNode]);

    const valueText = (value: number): string =>
        formatValue ? formatValue(value) : createNumberFormat(locale).format(value);
    const nameOf = (source: ShareNode | null): string => source?.label ?? labels.chartOther;

    const marks = arcs.map((arc, index) => {
        const node = arc.node;
        const other = node.source === null;
        const name = nameOf(node.source);
        const value = valueText(node.value);
        const share = formatShare(arc.share, locale);
        const branch = !other && node.children.length > 0;
        const holds = other ? node.holds.map((part) => part.label).join(', ') : '';
        const inside = branch
            ? formatLabel(labels.treemapHolds, { count: node.children.length })
            : '';
        const parent = arcs[arc.parent];
        const named = [
            formatLabel(labels.treemapTile, { label: name, value, share }),
            formatLabel(labels.chartMarkPosition, { index: index + 1, count: arcs.length }),
            ...(parent ? [nameOf(parent.node.source)] : []),
            ...(inside ? [inside] : []),
        ].join(', ');
        const said = other
            ? `. ${formatLabel(labels.treemapOtherIncludes, { labels: holds })}`
            : '';
        const shape = {
            cx: HALF,
            cy: HALF,
            radius: arc.outer,
            inner: arc.inner,
            start: arc.start,
            end: arc.end,
        };
        return {
            arc,
            key: node.key,
            label: name,
            value,
            share,
            other,
            branch,
            holds,
            group: parent ? nameOf(parent.node.source) : '',
            name: `${named}${said}`,
            parent: arc.parent,
            child: arc.child,
            fill: node.colour === null ? `url(#${hatchId})` : `var(${node.colour})`,
            path: pieSlicePath(shape) ?? '',
            ring: pieSlicePath(shape, PIE_CHART_RING_OFFSET),
            inset: other ? pieSlicePath(shape, -PIE_CHART_OTHER_INSET) : null,
        };
    });

    const canUp = shown.path.length > 0;

    const intoPath = (index: number): ShareLevel | null => {
        const mark = marks[index];
        if (!mark?.branch) return null;
        const parent = marks[mark.parent];
        const next = [...shown.path, ...(parent ? [parent.key] : []), mark.key];
        writePath(next);
        return { key: null, path: next };
    };

    const goUp = (): ShareLevel => {
        const left = shown.path.at(-1) ?? null;
        const next = shown.path.slice(0, -1);
        writePath(next);
        return { key: left, path: next };
    };

    const arcsEl = useRef<SVGGElement | null>(null);
    const keys = useShareMarks({
        marks,
        path: shown.path,
        group: arcsEl,
        canUp,
        pressListened: onArcPress !== undefined,
        into: intoPath,
        up: goUp,
        press: (index) => press(index),
        level: () => shownNode.source?.label ?? '',
        upWords: () => labels.treemapUp,
    });

    const press = (index: number): void => {
        const mark = marks[index];
        if (!mark) return;
        if (mark.branch) {
            // A press that drills (a click, or a screen reader's activation) takes the focus to
            // the new level when it was on the marks, which the old level's removal would drop.
            const inside = arcsEl.current?.contains(document.activeElement) ?? false;
            const level = intoPath(index);
            if (inside) keys.focusKey(level, 'level', true);
            return;
        }
        onArcPress?.(mark.arc.node.source, mark.arc.node.holds);
    };

    const onCentre = (): void => {
        const last = shown.path.length === 1;
        const level = goUp();
        // The centre stays a button while there is a level above, and keeps the focus, so the
        // status line says where it went; at the root it is gone, so the focus goes to the arc it
        // left.
        keys.focusKey(level, last ? 'up' : 'up-only', last);
    };

    const held = marks[keys.active] ?? null;
    const ringPath = marks[keys.ringIndex]?.ring ?? null;
    const firstRing = marks.filter((mark) => mark.arc.depth === 1);
    const aboveNode = shown.chain.at(-2);
    const above = aboveNode ? (aboveNode.source?.label ?? '') : '';

    const summaryText =
        summary ??
        formatLabel(labels.treemapSummary, {
            count: firstRing.length,
            total: valueText(shownNode.value),
        });

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="sunburst-chart-loading">
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <svg
                    viewBox={`0 0 ${SUNBURST_SIZE} ${SUNBURST_SIZE}`}
                    aria-hidden="true"
                    className={SUNBURST_CHART_LOADING_RING}
                >
                    <circle cx={HALF} cy={HALF} r="78" />
                </svg>
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="sunburst-chart-error" role="alert" className={TREEMAP_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={TREEMAP_CHART_RETRY} onClick={() => onRetry()}>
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
                <p id={summaryId} data-slot="sunburst-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="sunburst-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {keys.status}
                </span>
                {view === 'chart' ? (
                    <div data-slot="sunburst-chart-body" className={SUNBURST_CHART_BODY}>
                        <div data-slot="sunburst-chart-plot" className={SUNBURST_CHART_PLOT}>
                            <svg
                                viewBox={`0 0 ${SUNBURST_SIZE} ${SUNBURST_SIZE}`}
                                className={SUNBURST_CHART_SVG}
                            >
                                <defs>
                                    <pattern
                                        id={hatchId}
                                        width="6"
                                        height="6"
                                        patternUnits="userSpaceOnUse"
                                        patternTransform="rotate(45)"
                                    >
                                        <rect
                                            width="6"
                                            height="6"
                                            className={TREEMAP_HATCH_GROUND}
                                        />
                                        <rect
                                            width="2.4"
                                            height="6"
                                            fillOpacity="0.35"
                                            className={TREEMAP_HATCH_STRIPE}
                                        />
                                    </pattern>
                                </defs>
                                <g
                                    ref={arcsEl}
                                    data-slot="sunburst-chart-arcs"
                                    className={SUNBURST_CHART_ARCS}
                                    onKeyDown={keys.onKeyDown}
                                    onBlur={keys.onBlur}
                                    onPointerDown={keys.onPointerDown}
                                    onPointerLeave={keys.onPointerLeave}
                                >
                                    {marks.map((mark, index) => (
                                        <g key={mark.key}>
                                            <path
                                                ref={keys.attach(index)}
                                                data-slot="sunburst-chart-arc"
                                                data-depth={mark.arc.depth}
                                                data-other={mark.other ? '' : undefined}
                                                data-active={index === keys.active ? '' : undefined}
                                                role="img"
                                                aria-label={mark.name}
                                                tabIndex={keys.tabIndexOf(index)}
                                                d={mark.path}
                                                style={{ fill: mark.fill }}
                                                className={SUNBURST_ARC}
                                                onFocus={() => keys.onFocus(index)}
                                                onPointerEnter={() => keys.onPointerEnter(index)}
                                                onClick={() => press(index)}
                                            />
                                            {mark.inset ? (
                                                <path
                                                    data-slot="sunburst-chart-other-ring"
                                                    aria-hidden="true"
                                                    d={mark.inset}
                                                    className={SUNBURST_OTHER}
                                                />
                                            ) : null}
                                        </g>
                                    ))}
                                    {ringPath ? (
                                        <path
                                            data-slot="sunburst-chart-focus"
                                            aria-hidden="true"
                                            d={ringPath}
                                            className={cn(
                                                CHART_MARK_FOCUS,
                                                TREEMAP_CHART_PRINT_HIDDEN,
                                            )}
                                        />
                                    ) : null}
                                </g>
                                <g data-slot="sunburst-chart-centre-words" aria-hidden="true">
                                    <text
                                        x={HALF}
                                        y={HALF - 2}
                                        textAnchor="middle"
                                        className={SUNBURST_CENTRE_NAME}
                                    >
                                        {sunburstCentreFit(
                                            held ? held.label : nameOf(shownNode.source),
                                            SUNBURST_CENTRE_NAME_SIZE,
                                        )}
                                    </text>
                                    <text
                                        x={HALF}
                                        y={HALF + 14}
                                        textAnchor="middle"
                                        className={SUNBURST_CENTRE_VALUE}
                                    >
                                        {sunburstCentreFit(
                                            held
                                                ? `${held.value} · ${held.share}`
                                                : valueText(shownNode.value),
                                            SUNBURST_CENTRE_VALUE_SIZE,
                                        )}
                                    </text>
                                </g>
                            </svg>
                            {canUp ? (
                                <button
                                    type="button"
                                    data-slot="sunburst-chart-centre"
                                    aria-label={formatLabel(labels.sunburstCentreUp, {
                                        label: above,
                                    })}
                                    className={SUNBURST_CENTRE}
                                    onClick={onCentre}
                                />
                            ) : null}
                        </div>
                        <ul
                            data-slot="sunburst-chart-legend"
                            aria-hidden="true"
                            className={SUNBURST_LEGEND}
                        >
                            {firstRing.map((mark) => (
                                <li key={mark.key} className={SUNBURST_LEGEND_ITEM}>
                                    <span
                                        className={cn(
                                            SUNBURST_SWATCH,
                                            mark.other && SUNBURST_SWATCH_OTHER,
                                        )}
                                        style={mark.other ? undefined : { background: mark.fill }}
                                    />
                                    <span>
                                        {mark.label}
                                        {mark.other ? (
                                            <span
                                                data-slot="sunburst-chart-holds"
                                                className={TREEMAP_CHART_HOLDS}
                                            >
                                                {mark.holds}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span className={SUNBURST_LEGEND_VALUE}>
                                        {mark.value} ·{' '}
                                        <span className={SUNBURST_LEGEND_SHARE}>{mark.share}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && TREEMAP_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && TREEMAP_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.treemapPart}</TableHead>
                            <TableHead>{labels.treemapGroup}</TableHead>
                            <TableHead className={TREEMAP_CHART_NUMBER_HEAD}>
                                {labels.treemapValue}
                            </TableHead>
                            <TableHead className={TREEMAP_CHART_NUMBER_HEAD}>
                                {labels.treemapShare}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {marks.map((mark) => (
                            <TableRow key={mark.key}>
                                <TableCell>
                                    {mark.label}
                                    {mark.other ? (
                                        <span
                                            data-slot="sunburst-chart-holds"
                                            className={TREEMAP_CHART_HOLDS}
                                        >
                                            {mark.holds}
                                        </span>
                                    ) : null}
                                </TableCell>
                                <TableCell>{mark.group}</TableCell>
                                <TableCell className={TREEMAP_CHART_NUMBER}>{mark.value}</TableCell>
                                <TableCell className={TREEMAP_CHART_NUMBER}>{mark.share}</TableCell>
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
            data-slot="sunburst-chart"
            role="group"
            aria-label={label}
            aria-describedby={loading || error || marks.length === 0 ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(TREEMAP_CHART, className)}
        >
            {table === 'toggle' && !loading && !error && marks.length > 0 ? (
                <div data-slot="sunburst-chart-head" className={TREEMAP_CHART_HEAD}>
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
