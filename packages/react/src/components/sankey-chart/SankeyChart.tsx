import {
    SANKEY_CHART_HEIGHT,
    SANKEY_CHART_LABELS,
    SANKEY_CHART_WIDTH,
    SANKEY_NODE_WIDTH,
    SANKEY_RING_OFFSET,
    carryEscapeGuard,
    createNumberFormat,
    formatLabel,
    sankeyKeyAction,
    sankeyLayout,
    sankeyNamed,
    onNextKeydown,
} from '@noix-dev/brix-core';
import type { CarryEscapeGuard } from '@noix-dev/brix-core';
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
    ComponentPropsWithRef,
    CSSProperties,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import {
    CHART_MARK_FOCUS,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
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
import {
    SANKEY_CHART,
    SANKEY_CHART_ERROR,
    SANKEY_CHART_HEAD,
    SANKEY_CHART_LOADING,
    SANKEY_CHART_MARKS,
    SANKEY_CHART_NUMBER,
    SANKEY_CHART_NUMBER_HEAD,
    SANKEY_CHART_PLOT,
    SANKEY_CHART_PRINT_HIDDEN,
    SANKEY_CHART_RETRY,
    SANKEY_CHART_SVG,
    SANKEY_CHART_TABLE_HIDDEN,
    SANKEY_CHART_TABLE_PRINT,
    SANKEY_HATCH_GROUND,
    SANKEY_HIT,
    SANKEY_HATCH_STRIPE,
    SANKEY_LABEL,
    SANKEY_LABEL_END,
    SANKEY_LINK,
    SANKEY_LINK_LIT,
    SANKEY_NAME,
    SANKEY_NODE,
    SANKEY_OTHER,
    SANKEY_VALUE,
} from './sankeyChartClasses';
import type { SankeyGroup, SankeyLink, SankeyNode } from './sankeyTypes';

export type SankeyChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The nodes; their order is where each column starts from. */
    nodes: SankeyNode[];
    /** The flows between them. */
    links: SankeyLink[];
    /** The groups in the order they take a colour; the nodes that name no group share one colour. */
    groups?: SankeyGroup[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** The height of the drawing in pixels; 280 when not given. */
    height?: number;
    /** The most colours, "Other" counted; between 2 and 6, and 6 when not given. */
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
     * The locale numbers are written in; the provided language (`UiLanguageProvider`) when not
     * given, else the runtime's own.
     */
    locale?: string;
    /** A node was pressed, by Enter, Space or a click. */
    onNodePress?: (node: SankeyNode) => void;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

const ROLE = /^--[\w-]+$/;
/** Under this width the values beside the bars move into the readout. */
const NARROW = 480;
/** Under this width the table is the chart. */
const TABLE_ONLY = 360;
/** The room between a bar and its name. */
const NAME_GAP = 6;
/** How tall a name stands, with its value under it and without: the room it keeps from the next. */
const NAME_SPACE = 31;
const NAME_SPACE_NARROW = 17;
const NO_GROUPS: SankeyGroup[] = [];

/** The loading look's bars: three columns, as a sankey stands. */
const LOADING_BARS = [
    [0, 0, 120],
    [0, 130, 60],
    [0, 200, 80],
    [1, 0, 190],
    [1, 200, 80],
    [2, 0, 150],
    [2, 160, 50],
    [2, 220, 60],
] as const;

/**
 * A sankey: where a flow goes, as nodes in columns joined by bands as wide as their flow, with each
 * node's name and value beside its bar and a data table of the links behind it.
 *
 * Core's `sankeyLayout` puts a node in the column of its longest path from a source and makes it
 * as tall as the larger of its flows in and out; it orders each column by barycentres where that
 * crosses fewer links, and keeps the caller's order otherwise. A link that would close a loop is
 * left out and said in the summary; a link whose value is 0 or under, or not a number, or that
 * names a node not given, is left out, and so is a node no drawn link touches. A bar takes its
 * group's colour: at most five groups keep a series colour and the rest are one hatched "Other"
 * inside a 1.5px ring of the secondary ink (`maxCategories`), whose nodes are named "Other:" with
 * their label; nodes that name no group share the first series colour. A link rests as a 20% wash
 * of the secondary ink over the card; the links of the node held light in a 30% wash of
 * `--sequential`, the sequential scale's first step (a theme's `--primary`, unless it binds that).
 * A crowded column narrows its gaps, and makes the drawing taller where even that cannot hold it,
 * and draws only the names that do not collide, the largest first. Under each bar a transparent
 * hit area takes the pointer, 24px each way where it has room, and a press on it focuses the bar.
 *
 * The chart is one tab stop with a roving `tabIndex` on its nodes, clamping on both axes: ArrowUp
 * and ArrowDown move within a column, ArrowLeft and ArrowRight in the reading direction move to the
 * nearest node of the column before or after, Home and End go to the column's first and last node,
 * and Enter or Space calls `onNodePress` where it is given (and is otherwise left to the page).
 * Escape lets the held node go and is hidden from a dialog or a panel around the chart (core's
 * `carryEscapeGuard`); the next Escape is theirs. A polite status line says the node the keyboard
 * reaches with its flows in and out, each link by name; the held node's readout opens beside it,
 * and the focused node takes a ring past a 1px gap, drawn over everything. A pointer over a node
 * holds it and leaves the ring where the focus is; the keys act on the focused node.
 *
 * The chart is laid out at 640 wide on a server and at its measured width once mounted, so a name
 * is never scaled. Narrower than 480 it drops the values beside the bars into the readout, and
 * narrower than 360 the table is the chart. Behind the drawing a data table of the links holds the
 * same flows for a screen reader; `table="toggle"` adds a Chart and Table choice that draws the
 * table in the chart's place, and `printTable` prints the table under the drawing. On paper the
 * chart keeps its colours and leaves off the readout, the focus ring and the choice. `loading`,
 * `error` and a chart with no link to draw draw their own states; `onRetry` adds "Try again" to the
 * error. Right to left the columns run from the right. Nothing moves. The chart belongs on a card,
 * whose colour its links and its hatch are mixed with.
 */
export function SankeyChart({
    nodes,
    links,
    groups = NO_GROUPS,
    label,
    height = SANKEY_CHART_HEIGHT,
    maxCategories = 6,
    formatValue,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onNodePress,
    onRetry,
    empty: emptyNode,
    className,
    ref: forwardedRef,
    ...rest
}: SankeyChartProps) {
    const labels = useFamilyLabels(SANKEY_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    // A url(#…) reference reads the id as a fragment, so the characters React writes round it go.
    const id = `sankey-${useId().replace(/[^\w-]/g, '')}`;
    const hatchId = `${id}-hatch`;
    const summaryId = `${id}-summary`;

    const root = useRef<HTMLDivElement | null>(null);
    // The root is measured, and the caller's ref is given the same element.
    const setRoot = (element: HTMLDivElement | null): void => {
        root.current = element;
        if (typeof forwardedRef === 'function') forwardedRef(element);
        else if (forwardedRef) forwardedRef.current = element;
    };
    const [width, setWidth] = useState(SANKEY_CHART_WIDTH);
    const [view, setView] = useState<'chart' | 'table'>('chart');
    // The node the keyboard or the pointer holds, read out and its links lit, and the node that
    // holds the focus, which takes the ring; `-1` for none. After Escape the pointer leaving puts
    // nothing back.
    const [active, setActive] = useState(-1);
    const [focused, setFocused] = useState(-1);
    const [released, setReleased] = useState(false);
    const [rover, setRover] = useState(-1);
    const [focusInside, setFocusInside] = useState(false);
    const [byPointer, setByPointer] = useState(false);
    const disarmKey = useRef<() => void>(() => {});
    useEffect(() => () => disarmKey.current(), []);
    // A pointer going down hides the ring until the next key, a Tab back in included.
    const onPointerDown = (): void => {
        setByPointer(true);
        disarmKey.current();
        disarmKey.current = onNextKeydown(() => setByPointer(false));
    };
    const [status, setStatus] = useState('');
    const nodeEls = useRef<Array<SVGRectElement | null>>([]);
    const marksEl = useRef<SVGGElement | null>(null);

    useEffect(() => {
        const element = root.current;
        if (!element) return;
        const measure = (): void => {
            const measured = Math.round(element.getBoundingClientRect().width);
            if (measured > 0) setWidth(measured);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const layout = useMemo(
        () =>
            sankeyLayout(nodes, links, {
                width: Math.max(width, SANKEY_NODE_WIDTH * 4),
                height,
                groups,
                maxCategories,
            }),
        [nodes, links, width, height, groups, maxCategories],
    );
    const narrow = width < NARROW;
    const tableOnly = width < TABLE_ONLY;

    const valueText = (value: number): string =>
        formatValue ? formatValue(value) : createNumberFormat(locale).format(value);

    const last = layout.columns.length - 1;
    // A node folded into "Other" says so wherever it is named.
    const nameOf = (laid: (typeof layout.nodes)[number]): string =>
        laid.colour === 'other'
            ? formatLabel(labels.sankeyOtherNode, {
                  label: laid.node.label,
                  other: labels.chartOther,
              })
            : laid.node.label;
    const named = sankeyNamed(layout, narrow ? NAME_SPACE_NARROW : NAME_SPACE);
    const marks = layout.nodes.map((laid, index) => {
        const group = groups.find((entry) => entry.id === laid.colourKey);
        const role = group?.role !== undefined && ROLE.test(group.role) ? group.role : null;
        const other = laid.colour === 'other';
        const fill = other
            ? `url(#${hatchId})`
            : `var(${role ?? `--series-${(laid.colour as { series: number }).series}`})`;
        const name = nameOf(laid);
        const flows = (side: 'in' | 'out'): string =>
            (side === 'in' ? laid.incoming : laid.outgoing)
                .map((at) => {
                    const link = layout.links[at]!;
                    const far = layout.nodes[side === 'in' ? link.source : link.target]!;
                    return formatLabel(labels.sankeyFlowLink, {
                        label: nameOf(far),
                        value: valueText(link.value),
                    });
                })
                .join(', ');
        const said: string[] = [];
        if (laid.in > 0) {
            said.push(
                formatLabel(labels.sankeyFlowIn, { value: valueText(laid.in), links: flows('in') }),
            );
        }
        if (laid.out > 0) {
            said.push(
                formatLabel(labels.sankeyFlowOut, {
                    value: valueText(laid.out),
                    links: flows('out'),
                }),
            );
        }
        const rows = [
            ...laid.incoming.map((at) => ({
                key: `in-${at}`,
                name: formatLabel(labels.sankeyFrom, {
                    label: nameOf(layout.nodes[layout.links[at]!.source]!),
                }),
                value: valueText(layout.links[at]!.value),
            })),
            ...laid.outgoing.map((at) => ({
                key: `out-${at}`,
                name: formatLabel(labels.sankeyTo, {
                    label: nameOf(layout.nodes[layout.links[at]!.target]!),
                }),
                value: valueText(layout.links[at]!.value),
            })),
        ];
        const nodeTemplate =
            laid.in > 0 && laid.out > 0
                ? labels.sankeyNode
                : laid.in > 0
                  ? labels.sankeyNodeIn
                  : laid.out > 0
                    ? labels.sankeyNodeOut
                    : null;
        const start = laid.column === last && last > 0;
        const middle = ((laid.y + laid.height / 2) / layout.height) * 100;
        const along: CSSProperties = start
            ? { insetInlineEnd: `${((layout.width - laid.x + NAME_GAP) / layout.width) * 100}%` }
            : {
                  insetInlineStart: `${((laid.x + SANKEY_NODE_WIDTH + NAME_GAP) / layout.width) * 100}%`,
              };
        return {
            laid,
            key: laid.node.id,
            label: name,
            other,
            fill,
            value: valueText(laid.value),
            // A source names no flow in, a sink none out.
            name:
                nodeTemplate === null
                    ? name
                    : formatLabel(nodeTemplate, {
                          label: name,
                          in: valueText(laid.in),
                          out: valueText(laid.out),
                      }),
            status: formatLabel(labels.sankeyStatus, { label: name, flows: said.join('; ') }),
            rows,
            start,
            named: named[index]!,
            place: { ...along, top: `${middle}%` } as CSSProperties,
        };
    });

    // The links, those of the held node last, so their lit wash is drawn over the rest.
    const allBands = layout.links.map((link, index) => ({
        key: index,
        path: link.path,
        lit: active >= 0 && (link.source === active || link.target === active),
    }));
    const bands = [...allBands.filter((band) => !band.lit), ...allBands.filter((band) => band.lit)];

    let summaryText = summary;
    if (summaryText === undefined) {
        const said = [
            formatLabel(labels.sankeySummary, {
                nodes: layout.nodes.length,
                links: layout.links.length,
            }),
        ];
        if (layout.loops.length > 0) said.push(labels.sankeyLoop);
        summaryText = said.join('. ');
    }

    const held = marks[active] ?? null;
    const focusedNode = focusInside && !byPointer ? (layout.nodes[focused] ?? null) : null;
    const first = layout.columns[0]?.[0] ?? 0;
    const stop = rover >= 0 && rover < marks.length ? rover : first;

    const release = (): void => {
        setActive(-1);
        setReleased(true);
        setStatus('');
    };
    // While the focused node is held, an Escape lets it go and is hidden from a dialog or a panel
    // around the chart; with nothing held the Escape is theirs. The release names only state
    // setters, which React keeps the same, so the guard made once calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => marksEl.current,
            () => {
                setActive(-1);
                setReleased(true);
                setStatus('');
            },
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const holding = focusInside && active >= 0;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    const hold = (index: number): void => {
        setActive(index);
        setRover(index);
    };

    // A press on a hit area focuses its bar as a press on the bar does, at the same moment (the
    // pointer going down), so the focus never passes through the page and no ring is drawn for it.
    const focusFromHit = (event: MouseEvent<SVGRectElement>, index: number): void => {
        event.preventDefault();
        nodeEls.current[index]?.focus();
    };

    const press = (index: number): void => {
        const mark = marks[index];
        if (!mark || !onNodePress) return;
        onNodePress(mark.laid.node);
    };

    const onKeyDown = (event: KeyboardEvent<SVGGElement>): void => {
        const from = focused >= 0 ? focused : active;
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const action = sankeyKeyAction(event, from, layout, rtl);
        if (action === null) return;
        if (action.kind === 'release') {
            if (active < 0) return;
            event.preventDefault();
            release();
            return;
        }
        // Enter and Space press nothing where `onNodePress` is not given: they stay the page's.
        if ((action.kind === 'press' || action.kind === 'held') && !onNodePress) return;
        event.preventDefault();
        setByPointer(false);
        if (action.kind === 'move') {
            setReleased(false);
            hold(action.index);
            setStatus(marks[action.index]!.status);
            nodeEls.current[action.index]?.focus();
        } else if (action.kind === 'press') {
            press(from);
        }
    };

    const onBlur = (event: FocusEvent<SVGGElement>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && event.currentTarget.contains(next)) return;
        setFocusInside(false);
        setFocused(-1);
        setByPointer(false);
        setActive(-1);
    };

    // Beside the held node, on the side its name is on.
    const readoutStyle: CSSProperties | undefined = held
        ? {
              ...(held.start
                  ? {
                        insetInlineEnd: `${((layout.width - held.laid.x + 8) / layout.width) * 100}%`,
                    }
                  : {
                        insetInlineStart: `${((held.laid.x + SANKEY_NODE_WIDTH + 8) / layout.width) * 100}%`,
                    }),
              top: held.place.top,
              transform: 'translateY(-50%)',
          }
        : undefined;

    const chartDrawn = view === 'chart' && !tableOnly;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="sankey-chart-loading">
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <svg
                    viewBox={`0 0 ${SANKEY_CHART_WIDTH} ${SANKEY_CHART_HEIGHT}`}
                    aria-hidden="true"
                    className={SANKEY_CHART_LOADING}
                >
                    {LOADING_BARS.map((bar, index) => (
                        <rect
                            key={index}
                            x={(bar[0] * (SANKEY_CHART_WIDTH - SANKEY_NODE_WIDTH)) / 2}
                            y={bar[1]}
                            width={SANKEY_NODE_WIDTH}
                            height={bar[2]}
                            rx="2"
                        />
                    ))}
                </svg>
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="sankey-chart-error" role="alert" className={SANKEY_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={SANKEY_CHART_RETRY} onClick={() => onRetry()}>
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
                <p id={summaryId} data-slot="sankey-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="sankey-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {status}
                </span>
                {chartDrawn ? (
                    <div data-slot="sankey-chart-plot" className={SANKEY_CHART_PLOT}>
                        <svg
                            viewBox={`0 0 ${layout.width} ${layout.height}`}
                            className={SANKEY_CHART_SVG}
                        >
                            <defs>
                                <pattern
                                    id={hatchId}
                                    width="6"
                                    height="6"
                                    patternUnits="userSpaceOnUse"
                                    patternTransform="rotate(45)"
                                >
                                    <rect width="6" height="6" className={SANKEY_HATCH_GROUND} />
                                    <rect
                                        width="2.4"
                                        height="6"
                                        fillOpacity="0.35"
                                        className={SANKEY_HATCH_STRIPE}
                                    />
                                </pattern>
                            </defs>
                            <g
                                ref={marksEl}
                                data-slot="sankey-chart-marks"
                                className={SANKEY_CHART_MARKS}
                                onKeyDown={onKeyDown}
                                onBlur={onBlur}
                                onPointerDown={onPointerDown}
                                onPointerLeave={() =>
                                    setActive(focusInside && !released ? focused : -1)
                                }
                            >
                                <g data-slot="sankey-chart-links" aria-hidden="true">
                                    {bands.map((band) => (
                                        <path
                                            key={band.key}
                                            data-slot="sankey-chart-link"
                                            data-lit={band.lit ? '' : undefined}
                                            d={band.path}
                                            className={band.lit ? SANKEY_LINK_LIT : SANKEY_LINK}
                                        />
                                    ))}
                                </g>
                                {marks.map((mark, index) => (
                                    <rect
                                        key={`hit-${mark.key}`}
                                        data-slot="sankey-chart-hit"
                                        aria-hidden="true"
                                        x={mark.laid.hit.x}
                                        y={mark.laid.hit.y}
                                        width={mark.laid.hit.width}
                                        height={mark.laid.hit.height}
                                        className={SANKEY_HIT}
                                        onPointerEnter={() => setActive(index)}
                                        onMouseDown={(event) => focusFromHit(event, index)}
                                        onClick={() => press(index)}
                                    />
                                ))}
                                {marks.map((mark, index) => (
                                    <Fragment key={mark.key}>
                                        <rect
                                            ref={(element) => {
                                                nodeEls.current[index] = element;
                                            }}
                                            data-slot="sankey-chart-node"
                                            data-other={mark.other ? '' : undefined}
                                            data-active={index === active ? '' : undefined}
                                            role="img"
                                            aria-label={mark.name}
                                            tabIndex={index === stop ? 0 : -1}
                                            x={mark.laid.x}
                                            y={mark.laid.y}
                                            width={SANKEY_NODE_WIDTH}
                                            height={mark.laid.height}
                                            style={{ fill: mark.fill }}
                                            className={SANKEY_NODE}
                                            onFocus={() => {
                                                setFocusInside(true);
                                                setFocused(index);
                                                setReleased(false);
                                                hold(index);
                                            }}
                                            onPointerEnter={() => setActive(index)}
                                            onClick={() => press(index)}
                                        />
                                        {mark.other ? (
                                            <rect
                                                data-slot="sankey-chart-other-ring"
                                                aria-hidden="true"
                                                x={mark.laid.x + 0.75}
                                                y={mark.laid.y + 0.75}
                                                width={SANKEY_NODE_WIDTH - 1.5}
                                                height={Math.max(0, mark.laid.height - 1.5)}
                                                rx="1.25"
                                                className={SANKEY_OTHER}
                                            />
                                        ) : null}
                                    </Fragment>
                                ))}
                                {focusedNode ? (
                                    <rect
                                        data-slot="sankey-chart-focus"
                                        aria-hidden="true"
                                        x={focusedNode.x - SANKEY_RING_OFFSET}
                                        y={focusedNode.y - SANKEY_RING_OFFSET}
                                        width={SANKEY_NODE_WIDTH + SANKEY_RING_OFFSET * 2}
                                        height={focusedNode.height + SANKEY_RING_OFFSET * 2}
                                        rx="4"
                                        className={cn(CHART_MARK_FOCUS, SANKEY_CHART_PRINT_HIDDEN)}
                                    />
                                ) : null}
                            </g>
                        </svg>
                        <div data-slot="sankey-chart-names" aria-hidden="true">
                            {marks.map((mark) =>
                                mark.named ? (
                                    <span
                                        key={mark.key}
                                        data-slot="sankey-chart-name"
                                        className={cn(SANKEY_LABEL, mark.start && SANKEY_LABEL_END)}
                                        style={mark.place}
                                    >
                                        <span className={SANKEY_NAME}>{mark.label}</span>
                                        {narrow ? null : (
                                            <span className={SANKEY_VALUE}>{mark.value}</span>
                                        )}
                                    </span>
                                ) : null,
                            )}
                        </div>
                        {held ? (
                            <div
                                data-slot="sankey-chart-readout"
                                aria-hidden="true"
                                className={cn(READOUT, SANKEY_CHART_PRINT_HIDDEN)}
                                style={readoutStyle}
                            >
                                <span className={READOUT_HEADING}>
                                    {held.label} · {held.value}
                                </span>
                                {held.rows.map((row) => (
                                    <span key={row.key} className={READOUT_ROW}>
                                        <span />
                                        <span>{row.name}</span>
                                        <span className={READOUT_VALUE}>{row.value}</span>
                                    </span>
                                ))}
                            </div>
                        ) : null}
                    </div>
                ) : null}
                <Table
                    containerClass={cn(
                        chartDrawn && SANKEY_CHART_TABLE_HIDDEN,
                        chartDrawn && printTable && SANKEY_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.sankeyLinkFrom}</TableHead>
                            <TableHead>{labels.sankeyLinkTo}</TableHead>
                            <TableHead className={SANKEY_CHART_NUMBER_HEAD}>
                                {labels.sankeyLinkValue}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {layout.links.map((link, index) => (
                            <TableRow key={index}>
                                <TableCell>{marks[link.source]!.label}</TableCell>
                                <TableCell>{marks[link.target]!.label}</TableCell>
                                <TableCell className={SANKEY_CHART_NUMBER}>
                                    {valueText(link.value)}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </>
        );
    }

    const drawn = !loading && !error && marks.length > 0;
    return (
        <div
            {...rest}
            ref={setRoot}
            data-slot="sankey-chart"
            role="group"
            aria-label={label}
            aria-describedby={drawn ? summaryId : undefined}
            aria-busy={loading ? 'true' : undefined}
            className={cn(SANKEY_CHART, className)}
        >
            {table === 'toggle' && !tableOnly && drawn ? (
                <div data-slot="sankey-chart-head" className={SANKEY_CHART_HEAD}>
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
