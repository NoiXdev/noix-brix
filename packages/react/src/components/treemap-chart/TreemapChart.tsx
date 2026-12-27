import {
    TREEMAP_CHART_HEIGHT,
    TREEMAP_CHART_LABELS,
    TREEMAP_CHART_WIDTH,
    TREEMAP_RING_OFFSET,
    TREEMAP_WORDS_INSET,
    createNumberFormat,
    formatLabel,
    formatShare,
    heatmapStep,
    heatmapSteps,
    shareTree,
    shareTreeShown,
    treemapTileWords,
    treemapTiles,
} from '@noix-dev/brix-core';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { CHART_MARK_FOCUS, READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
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
import type { ShareNode } from './shareNode';
import {
    TREEMAP_CHART,
    TREEMAP_CHART_ERROR,
    TREEMAP_CHART_HEAD,
    TREEMAP_CHART_HOLDS,
    TREEMAP_CHART_LOADING,
    TREEMAP_CHART_LOADING_TILE,
    TREEMAP_CHART_NUMBER,
    TREEMAP_CHART_NUMBER_HEAD,
    TREEMAP_CHART_PLOT,
    TREEMAP_CHART_PRINT_HIDDEN,
    TREEMAP_CHART_RETRY,
    TREEMAP_CHART_SVG,
    TREEMAP_CHART_TABLE_HIDDEN,
    TREEMAP_CHART_TABLE_PRINT,
    TREEMAP_CHART_TILES,
    TREEMAP_EDGE,
    TREEMAP_HATCH_GROUND,
    TREEMAP_HATCH_STRIPE,
    TREEMAP_NAME,
    TREEMAP_OTHER,
    TREEMAP_STEP_FILL,
    TREEMAP_TILE,
    TREEMAP_TRAIL,
    TREEMAP_TRAIL_CURRENT,
    TREEMAP_TRAIL_ITEM,
    TREEMAP_TRAIL_LINK,
    TREEMAP_TRAIL_LIST,
    TREEMAP_TRAIL_SEPARATOR,
    TREEMAP_VALUE,
    TREEMAP_WORDS,
} from './treemapChartClasses';
import { useShareMarks } from './useShareMarks';

/** What the treemap and the sunburst share. */
export interface ShareChartProps {
    /** The whole: its children are the first level drawn. */
    root: ShareNode;
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /**
     * The ids from below the root to the shown part; `[]`, the root, when not given. It is followed
     * as far as it names parts with children.
     */
    path?: string[];
    /** The shown part's ids at first, where `path` is not given. */
    defaultPath?: string[];
    /** The shown level changed: the ids below the root to the shown part. */
    onPathChange?: (path: string[]) => void;
    /** The most marks drawn at each level, "Other" counted; between 2 and 6, and 6 when not given. */
    maxCategories?: number;
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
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
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
}

export type TreemapChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> &
    ShareChartProps & {
        /**
         * `group` (the default) draws each tile in its group's tint with a start edge and its
         * words; `value` draws it on the sequential scale by its value, with no words.
         */
        colourBy?: 'group' | 'value';
        /** The drawing's width before the box is measured, and on a server; 640 when not given. */
        width?: number;
        /** The drawing's height; 360 when not given. */
        height?: number;
        /** A tile with no children was pressed, by Enter, Space or a click; "Other" hands back what it holds. */
        onTilePress?: (node: ShareNode | null, holds: ShareNode[]) => void;
    };

/**
 * A treemap: the shares of a hierarchy as tiles, one level at a time, largest first from the
 * inline start, "Other" last, each tile's area its share of the level (core's squarified
 * `treemapTiles`).
 *
 * Each level keeps five colours at most: past `maxCategories` marks (six by default, "Other"
 * counted) the smallest fold into one "Other", drawn hatched inside a 1.5px ring of the secondary
 * ink, and a tile that would be drawn under 6px on a side is folded into it too. A tile takes its
 * top-level group's 10% tint over the card with a 3px start edge in the group's series role, and
 * its name and value in the foreground ink; a tile under 56 by 34, or one whose words would not fit
 * by core's estimate, draws no words. `colourBy="value"` draws the tiles on the sequential scale
 * instead, with no words and no edge.
 *
 * A tile with children goes into them when pressed (`path`, `onPathChange` and `defaultPath`: the
 * ids below the root to the shown part); a trail above the drawing leads back up. The chart is one
 * tab stop with a roving `tabIndex` on its tiles, the tree view pattern over the shown level:
 * ArrowUp and ArrowDown walk the tiles in size order and clamp, Home and End go to the first and
 * the last, ArrowRight in the reading direction goes into a tile with children and focuses its
 * first child, ArrowLeft goes up a level and focuses the tile it left, a printable key is
 * type-ahead over the names, and Enter or Space goes into a branch and presses a leaf
 * (`onTilePress`, where it is given). A held key never goes into or up a level. Escape lets the held
 * tile go and is hidden from a dialog around the chart; the next Escape is theirs. A polite status
 * line says the tile the keyboard reaches; the focused tile takes a ring past a 1px gap and the held
 * one a readout beside it.
 *
 * Behind the drawing a data table holds the shown level for a screen reader; `table="toggle"` adds
 * a Chart and Table choice, and `printTable` prints the table under the drawing. On paper the chart
 * keeps its colours and leaves off the readout, the ring and the choice. `loading`, `error` and a
 * level with nothing above 0 draw their own states. The drawing is laid out at `width` until its
 * box is measured, then at the box's width; right to left the tiles start on the right. Nothing
 * moves: a new level is drawn at once.
 */
export function TreemapChart({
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
    colourBy = 'group',
    width = TREEMAP_CHART_WIDTH,
    height = TREEMAP_CHART_HEIGHT,
    onTilePress,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: TreemapChartProps) {
    const labels = useFamilyLabels(TREEMAP_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    // A url(#…) reference reads the id as a fragment, so the characters React writes round it go.
    const id = `treemap-${useId().replace(/[^\w-]/g, '')}`;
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
    // The plot is drawn only once there is something to draw, and again after Table, so the box
    // is held as state and watched wherever it is drawn.
    const [plotBox, setPlotBox] = useState<HTMLDivElement | null>(null);
    const [measured, setMeasured] = useState(0);
    useEffect(() => {
        const box = plotBox;
        if (typeof ResizeObserver === 'undefined' || !box) return;
        const observer = new ResizeObserver(() => {
            const next = Math.round(box.clientWidth);
            if (next > 0) setMeasured(next);
        });
        observer.observe(box);
        return () => observer.disconnect();
    }, [plotBox]);

    const tree = useMemo(() => shareTree(root, maxCategories), [root, maxCategories]);
    const shown = useMemo(() => shareTreeShown(tree, path), [tree, path]);
    const shownNode = shown.chain.at(-1)!;
    const W = measured > 0 ? measured : width;
    const H = height;

    const valueText = (value: number): string =>
        formatValue ? formatValue(value) : createNumberFormat(locale).format(value);

    const tiles = treemapTiles(shownNode, W, H);
    const scale = heatmapSteps(tiles.map((tile) => tile.node.value));
    const byValue = colourBy === 'value';
    const marks = tiles.map((tile, index) => {
        const node = tile.node;
        const other = node.source === null;
        const name = node.source?.label ?? labels.chartOther;
        const value = valueText(node.value);
        const share = formatShare(tile.share, locale);
        const branch = !other && node.children.length > 0;
        const holds = other ? node.holds.map((part) => part.label).join(', ') : '';
        const inside = branch
            ? formatLabel(labels.treemapHolds, { count: node.children.length })
            : '';
        const named = [
            formatLabel(labels.treemapTile, { label: name, value, share }),
            formatLabel(labels.chartMarkPosition, { index: index + 1, count: tiles.length }),
            ...(inside ? [inside] : []),
        ].join(', ');
        const said = other
            ? `. ${formatLabel(labels.treemapOtherIncludes, { labels: holds })}`
            : '';
        return {
            tile,
            key: node.key,
            label: name,
            value,
            share,
            other,
            branch,
            holds,
            inside,
            name: `${named}${said}`,
            parent: -1,
            child: -1,
            fill: other
                ? `url(#${hatchId})`
                : byValue
                  ? undefined
                  : `color-mix(in srgb, var(${node.colour}) 10%, var(--card))`,
            step: other || !byValue ? null : TREEMAP_STEP_FILL[heatmapStep(node.value, scale)],
            edge: other || byValue ? null : `var(${node.colour})`,
            words:
                !byValue && treemapTileWords(tile.width, tile.height, name, value)
                    ? { x: tile.x + TREEMAP_WORDS_INSET, name: tile.y + 18, value: tile.y + 33 }
                    : null,
        };
    });

    const tilesEl = useRef<SVGGElement | null>(null);
    const keys = useShareMarks({
        marks,
        path: shown.path,
        group: tilesEl,
        canUp: shown.path.length > 0,
        pressListened: onTilePress !== undefined,
        into: (index) => {
            const mark = marks[index];
            if (!mark?.branch) return null;
            const path = [...shown.path, mark.key];
            writePath(path);
            return { key: null, path };
        },
        up: () => {
            const left = shown.path.at(-1) ?? null;
            const path = shown.path.slice(0, -1);
            writePath(path);
            return { key: left, path };
        },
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
            const inside = tilesEl.current?.contains(document.activeElement) ?? false;
            const path = [...shown.path, mark.key];
            writePath(path);
            if (inside) keys.focusKey({ key: null, path }, 'level', true);
            return;
        }
        onTilePress?.(mark.tile.node.source, mark.tile.node.holds);
    };

    const crumb = (depth: number): void => {
        const left = shown.path[depth] ?? null;
        const path = shown.path.slice(0, depth);
        writePath(path);
        keys.focusKey({ key: left, path }, null, true);
    };
    const crumbs = shown.chain.map((node) => node.source?.label ?? labels.chartOther);

    const held = marks[keys.active] ?? null;
    const ringTile = marks[keys.ringIndex]?.tile ?? null;
    const o = TREEMAP_RING_OFFSET;

    let readoutStyle: CSSProperties | undefined;
    if (held) {
        const { x, y, width: tileWidth } = held.tile;
        const room = W - (x + tileWidth);
        readoutStyle = {
            ...(room >= 180 || room >= x
                ? { insetInlineStart: `${((x + tileWidth) / W) * 100}%`, marginInlineStart: '8px' }
                : { insetInlineEnd: `${((W - x) / W) * 100}%`, marginInlineEnd: '8px' }),
            top: `${(Math.min(y, H * 0.6) / H) * 100}%`,
        };
    }

    const summaryText =
        summary ??
        formatLabel(labels.treemapSummary, {
            count: tiles.length,
            total: valueText(shownNode.value),
        });

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="treemap-chart-loading" className={TREEMAP_CHART_LOADING}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <Skeleton shape="block" className={cn(TREEMAP_CHART_LOADING_TILE, 'row-span-2')} />
                <Skeleton shape="block" className={TREEMAP_CHART_LOADING_TILE} />
                <Skeleton shape="block" className={TREEMAP_CHART_LOADING_TILE} />
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="treemap-chart-error" role="alert" className={TREEMAP_CHART_ERROR}>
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
                <p id={summaryId} data-slot="treemap-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="treemap-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {keys.status}
                </span>
                {crumbs.length > 1 ? (
                    <nav
                        data-slot="treemap-chart-trail"
                        aria-label={labels.treemapPath}
                        className={TREEMAP_TRAIL}
                    >
                        <ol className={TREEMAP_TRAIL_LIST}>
                            {crumbs.map((name, depth) => (
                                <li
                                    key={depth}
                                    data-slot="treemap-chart-crumb"
                                    className={TREEMAP_TRAIL_ITEM}
                                >
                                    {depth < crumbs.length - 1 ? (
                                        <>
                                            <button
                                                type="button"
                                                className={TREEMAP_TRAIL_LINK}
                                                onClick={() => crumb(depth)}
                                            >
                                                {name}
                                            </button>
                                            <span
                                                aria-hidden="true"
                                                className={TREEMAP_TRAIL_SEPARATOR}
                                            >
                                                <CaretGlyph
                                                    direction="right"
                                                    className="size-[13px]"
                                                />
                                            </span>
                                        </>
                                    ) : (
                                        <span
                                            aria-current="location"
                                            className={TREEMAP_TRAIL_CURRENT}
                                        >
                                            {name}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ol>
                    </nav>
                ) : null}
                {view === 'chart' ? (
                    <div
                        ref={setPlotBox}
                        data-slot="treemap-chart-plot"
                        className={TREEMAP_CHART_PLOT}
                    >
                        <svg viewBox={`0 0 ${W} ${H}`} className={TREEMAP_CHART_SVG}>
                            <defs>
                                <pattern
                                    id={hatchId}
                                    width="6"
                                    height="6"
                                    patternUnits="userSpaceOnUse"
                                    patternTransform="rotate(45)"
                                >
                                    <rect width="6" height="6" className={TREEMAP_HATCH_GROUND} />
                                    <rect
                                        width="2.4"
                                        height="6"
                                        fillOpacity="0.35"
                                        className={TREEMAP_HATCH_STRIPE}
                                    />
                                </pattern>
                            </defs>
                            <g
                                ref={tilesEl}
                                data-slot="treemap-chart-tiles"
                                className={TREEMAP_CHART_TILES}
                                onKeyDown={keys.onKeyDown}
                                onBlur={keys.onBlur}
                                onPointerDown={keys.onPointerDown}
                                onPointerLeave={keys.onPointerLeave}
                            >
                                {marks.map((mark, index) => (
                                    <g key={mark.key}>
                                        <rect
                                            ref={keys.attach(index)}
                                            data-slot="treemap-chart-tile"
                                            data-other={mark.other ? '' : undefined}
                                            data-branch={mark.branch ? '' : undefined}
                                            data-active={index === keys.active ? '' : undefined}
                                            role="img"
                                            aria-label={mark.name}
                                            tabIndex={keys.tabIndexOf(index)}
                                            x={mark.tile.x}
                                            y={mark.tile.y}
                                            width={mark.tile.width}
                                            height={mark.tile.height}
                                            style={mark.fill ? { fill: mark.fill } : undefined}
                                            className={cn(TREEMAP_TILE, mark.step)}
                                            onFocus={() => keys.onFocus(index)}
                                            onPointerEnter={() => keys.onPointerEnter(index)}
                                            onClick={() => press(index)}
                                        />
                                        {mark.edge ? (
                                            <rect
                                                data-slot="treemap-chart-edge"
                                                aria-hidden="true"
                                                x={mark.tile.x}
                                                y={mark.tile.y}
                                                width="3"
                                                height={mark.tile.height}
                                                style={{ fill: mark.edge }}
                                                className={TREEMAP_EDGE}
                                            />
                                        ) : null}
                                        {mark.other &&
                                        mark.tile.width > 3 &&
                                        mark.tile.height > 3 ? (
                                            <rect
                                                data-slot="treemap-chart-other-ring"
                                                aria-hidden="true"
                                                x={mark.tile.x + 0.75}
                                                y={mark.tile.y + 0.75}
                                                width={mark.tile.width - 1.5}
                                                height={mark.tile.height - 1.5}
                                                className={TREEMAP_OTHER}
                                            />
                                        ) : null}
                                        {mark.words ? (
                                            <>
                                                <text
                                                    data-slot="treemap-chart-name"
                                                    aria-hidden="true"
                                                    x={mark.words.x}
                                                    y={mark.words.name}
                                                    className={cn(TREEMAP_NAME, TREEMAP_WORDS)}
                                                >
                                                    {mark.label}
                                                </text>
                                                <text
                                                    data-slot="treemap-chart-value"
                                                    aria-hidden="true"
                                                    x={mark.words.x}
                                                    y={mark.words.value}
                                                    className={cn(TREEMAP_VALUE, TREEMAP_WORDS)}
                                                >
                                                    {mark.value}
                                                </text>
                                            </>
                                        ) : null}
                                    </g>
                                ))}
                                {ringTile ? (
                                    <rect
                                        data-slot="treemap-chart-focus"
                                        aria-hidden="true"
                                        x={ringTile.x - o}
                                        y={ringTile.y - o}
                                        width={ringTile.width + o * 2}
                                        height={ringTile.height + o * 2}
                                        rx={3 + o}
                                        className={cn(CHART_MARK_FOCUS, TREEMAP_CHART_PRINT_HIDDEN)}
                                    />
                                ) : null}
                            </g>
                        </svg>
                        {held ? (
                            <div
                                data-slot="treemap-chart-readout"
                                aria-hidden="true"
                                className={cn(READOUT, TREEMAP_CHART_PRINT_HIDDEN)}
                                style={readoutStyle}
                            >
                                <span className={READOUT_HEADING}>{held.label}</span>
                                <span className={READOUT_VALUE}>
                                    {held.value} · {held.share}
                                </span>
                                {held.other || held.branch ? (
                                    <span
                                        data-slot="treemap-chart-holds"
                                        className={TREEMAP_CHART_HOLDS}
                                    >
                                        {held.other ? held.holds : held.inside}
                                    </span>
                                ) : null}
                            </div>
                        ) : null}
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
                                    {mark.other || mark.branch ? (
                                        <span
                                            data-slot="treemap-chart-holds"
                                            className={TREEMAP_CHART_HOLDS}
                                        >
                                            {mark.other ? mark.holds : mark.inside}
                                        </span>
                                    ) : null}
                                </TableCell>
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
            data-slot="treemap-chart"
            role="group"
            aria-label={label}
            aria-describedby={loading || error || marks.length === 0 ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(TREEMAP_CHART, className)}
        >
            {table === 'toggle' && !loading && !error && marks.length > 0 ? (
                <div data-slot="treemap-chart-head" className={TREEMAP_CHART_HEAD}>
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
