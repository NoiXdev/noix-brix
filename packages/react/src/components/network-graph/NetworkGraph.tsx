import {
    GRAPH_GROUP_ROLES,
    NETWORK_GRAPH_LABELS,
    TREE_DIAGRAM_MARGIN,
    TREE_DIAGRAM_VIRTUAL_ABOVE,
    TREE_DIAGRAM_ZOOM_MAX,
    TREE_DIAGRAM_ZOOM_MIN,
    TREE_DIAGRAM_ZOOM_STEP,
    applyGraphEdit,
    carryEscapeGuard,
    emptyGraphHistory,
    formatLabel,
    graphAdjacency,
    graphArrowDirection,
    graphArrowPath,
    graphCarryStep,
    graphCentres,
    graphDraw,
    graphDrawn,
    graphFilter,
    graphFit,
    graphFreeKey,
    graphGroupRole,
    graphGroups,
    graphHistoryRecord,
    graphLinked,
    graphLoadReport,
    graphNearest,
    graphPath,
    graphReadingOrder,
    graphRedo,
    graphReportEmpty,
    graphStoredPoint,
    graphUndo,
    isHeldCarryKey,
    treeDiagramClampZoom,
    treeDiagramMarks,
    treeDiagramReveal,
    treeDiagramZoomAt,
    type CarryEscapeGuard,
    type GraphChange,
    type GraphDocument,
    type GraphEdit,
    type GraphHistory,
    type GraphLayoutName,
    type GraphLinkDrawing,
    type GraphLoadReport,
    type GraphNode,
    type GraphPlace,
    type GraphPoint,
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
    CSSProperties,
    FocusEvent as ReactFocusEvent,
    HTMLAttributes,
    KeyboardEvent as ReactKeyboardEvent,
    MouseEvent as ReactMouseEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
} from 'react';
import { LEGEND_BUTTON } from '../../lib/chartReadout';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button/Button';
import { Checkbox } from '../checkbox/Checkbox';
import { Dialog } from '../dialog/Dialog';
import { EmptyState } from '../empty-state/EmptyState';
import { Skeleton } from '../empty-state/Skeleton';
import { FormField } from '../form-field/FormField';
import { LocateIcon, MinusIcon, PinIcon, PlusIcon, Undo2Icon } from '../icon';
import { Input } from '../input/Input';
import { Keycap } from '../keycap/Keycap';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import { SearchField } from '../search-field/SearchField';
import { SegmentedChoice } from '../segmented-choice/SegmentedChoice';
import { STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import * as T from '../tree-diagram/treeDiagramClasses';
import * as C from './networkGraphClasses';
import { hasContent } from '../../lib/slotContent';

type Selection = 'single' | 'multiple' | 'none';
type PathEnds = [string, string] | null;

export type NetworkGraphProps = Omit<
    HTMLAttributes<HTMLDivElement>,
    'children' | 'defaultValue'
> & {
    /**
     * The graph: its nodes, its edges and their stored positions. Read only, unless `editable`:
     * then every edit calls `onValueChange` with a new document, its `GraphChange` second. Give it
     * to own the document.
     */
    value?: GraphDocument;
    /** The document to start from, while `value` is not given. */
    defaultValue?: GraphDocument;
    /** Called with the new document and what changed, on every edit. */
    onValueChange?: (value: GraphDocument, change: GraphChange) => void;
    /**
     * Called with what an edit changed, after `onValueChange`. Named `onEdit`, not `onChange`, so
     * the root's `onChange` still hears the head's filter and checkbox.
     */
    onEdit?: (change: GraphChange) => void;
    /**
     * Edit the graph (N-9): add, rename and remove nodes, link and unlink them, move and pin them,
     * by the head, the menus, a drag and the keyboard. Off.
     */
    editable?: boolean;
    /** Undo and redo, 50 changes back, while `editable`; `false` leaves them to the application. */
    history?: boolean;
    /** The graph's name, as a screen reader hears it. */
    label: string;
    /**
     * The layout, the head's choice: `free` (the default) keeps every stored position, `force` and
     * `layered` lay the graph out again, the pinned nodes kept. Give it to own the choice.
     */
    layout?: GraphLayoutName;
    /** Called with the head's new layout. */
    onLayoutChange?: (value: GraphLayoutName) => void;
    /** The layout to start from, while `layout` is not given. */
    defaultLayout?: GraphLayoutName;
    /** The layered layout's direction: `down` (the default) or `across`. */
    orientation?: 'down' | 'across';
    /** The force layout's seed: 1. */
    seed?: number;
    /** The selected nodes. Give it to own the selection. */
    selected?: string[];
    /** Called with the new selection. */
    onSelectedChange?: (value: string[]) => void;
    /** The selection to start from, while `selected` is not given. */
    defaultSelected?: string[];
    /** `single` (the default), `multiple` or `none`. */
    selection?: Selection;
    /** The drawn path's two ends, or `null`. Give it to own the path. */
    path?: PathEnds;
    /** Called with the new path's ends, or `null`. */
    onPathChange?: (value: PathEnds) => void;
    /** The path to start from, while `path` is not given. */
    defaultPath?: PathEnds;
    /** The path drawn: the fewest `links` (the default) or the lightest by `weight`. */
    pathBy?: 'links' | 'weight';
    /** The filter's text. Give it to own the filter. */
    query?: string;
    /** Called with the filter's new text. */
    onQueryChange?: (value: string) => void;
    /** The filter's text to start from, while `query` is not given. */
    defaultQuery?: string;
    /** Draw the minimap in the box's bottom end corner. */
    minimap?: boolean;
    /** Draw the head (the filter and the legend) and the zoom plate. */
    toolbar?: boolean;
    /**
     * `hidden` (the default) keeps the table of the nodes and their links behind the canvas for a
     * screen reader; `toggle` adds the Chart and Table choice that draws it in the canvas's place.
     */
    table?: 'hidden' | 'toggle';
    /** Fit the graph into the box when it is first drawn: on. */
    fit?: boolean;
    /** The ground the graph sits on: on `card`, the plate, the minimap and the label plates take it. */
    surface?: 'page' | 'card';
    /** Draw the skeleton in the box's place, `aria-busy`. */
    loading?: boolean;
    /** Draw this line in the box's place, with Try again while `onRetry` is given. */
    error?: string | null;
    /** Enter or Space on a node, or a press on it (while `editable`, Space lifts the node instead). */
    onNodePress?: (node: GraphNode) => void;
    /** The document holds what is drawn nowhere: a missing end or a duplicate key. */
    onLoadReport?: (report: GraphLoadReport) => void;
    /** Try again on the error line. */
    onRetry?: () => void;
    /** What a graph with no nodes draws. */
    empty?: ReactNode;
};

const WHEEL_RATE = 0.002;
const PAN_SKIP = '[data-graph-key], [data-graph-link], button, a, input, [tabindex]';
const EMPTY_DOC: GraphDocument = { version: 1, nodes: [], edges: [] };
/** A refusal stays under the graph for six seconds. */
const REFUSAL_MS = 6000;
/** A press that moves this far is a drag. */
const DRAG_SLOP = 4;
/** How long a drag Escape cancelled waits for its release before the next click counts again. */
const CANCELLED_RELEASE_MS = 10000;
/** How long "Move" waits for the closing menu to hand its node the focus before it lifts nothing. */
const LIFT_ON_FOCUS_MS = 500;

type Carry = { key: string; from: GraphPoint; at: GraphPoint; by: 'key' | 'pointer' };
type NameRequest = { mode: 'add'; at: GraphPoint } | { mode: 'rename'; key: string };

function inTextField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable || target.tagName === 'TEXTAREA') return true;
    if (target.tagName !== 'INPUT') return false;
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range'].includes(type);
}
const PAN_SLOP = 3;
const TYPEAHEAD_MS = 500;

function plateWidth(text: string): number {
    // Core's estimate of a line's width in characters, never a measurement, so a server agrees.
    return Math.ceil(text.length * 6.2) + 10;
}

/**
 * A network of free nodes and links, read: a parts map, who works with whom, what feeds what. The
 * Vue family's port, from the same class strings and core's same layouts, so a node stands in the
 * same place in both packages and on a server.
 *
 * THE MODELS follow the prop translation: `value` is the document (read, and written only while
 * `editable`, with `onValueChange(next, change)`, `onEdit(change)` and `defaultValue`), and
 * `selected`, `path` and `query` each come with `on…Change` and `default…`. The events are
 * `onNodePress` and `onLoadReport`, the latter called after the graph mounts, never in render;
 * `onRetry` draws Try again on the error line. `empty` is what a graph with no nodes draws.
 *
 * ROLES, THE KEYBOARD, PATHS, THE FILTER AND THE VIEW are the Vue family's: one tab stop of node
 * buttons that the arrows walk to the nearest node within 45 degrees, clamping; Home, End and
 * type-ahead; Enter or Space selects and presses once however long it is held; the menu (Shift+F10)
 * goes to a neighbour (a submenu), draws a path from the node or shows its neighbours by key; the
 * head chooses the layout; a table holds the graph, drawn in the canvas's place with
 * `table="toggle"` and first on a phone. Ctrl with the wheel zooms through a native listener,
 * because React's wheel listener is passive.
 *
 * EDITING (`editable`) is the Vue family's: the head's "Add a node" and a double press on the
 * canvas ask for a name in a dialog, as "Rename" does; Space or "Move" lifts a node, the arrows
 * move it 16px (4px with Shift), Space or Enter drops and pins it, Tab drops it, Escape puts it
 * back; a drag moves it; "Link to…" walks the nodes not linked yet and Enter links, and a drag
 * from the selected node's end dot draws a link; a link's own menu and the node's "Remove the
 * link" unlink; "Pin", "Unpin" and "Remove". With `history` (on), Ctrl or Meta with Z undoes and
 * with Shift redoes, 50 changes back, and a document the graph did not write clears the history.
 */
export function NetworkGraph({
    value,
    defaultValue,
    onValueChange,
    onEdit,
    editable = false,
    history = true,
    label,
    layout: layoutProp,
    onLayoutChange,
    defaultLayout = 'free',
    orientation = 'down',
    seed = 1,
    selected: selectedProp,
    onSelectedChange,
    defaultSelected = [],
    selection = 'single',
    path: pathProp,
    onPathChange,
    defaultPath = null,
    pathBy = 'links',
    query: queryProp,
    onQueryChange,
    defaultQuery = '',
    minimap = false,
    toolbar = true,
    table = 'hidden',
    fit = true,
    surface = 'page',
    loading = false,
    error = null,
    onNodePress,
    onLoadReport,
    onRetry,
    empty,
    className,
    onKeyDown,
    onFocus,
    onBlur,
    onContextMenu,
    ...rest
}: NetworkGraphProps) {
    const labels = useFamilyLabels(NETWORK_GRAPH_LABELS);
    const id = useId();

    // ---- The models ------------------------------------------------------------------------------

    /** The document drawn: the one given, or the last one an edit wrote while the caller keeps none. */
    const [current, setCurrent] = useState<GraphDocument>(() => value ?? defaultValue ?? EMPTY_DOC);
    const currentRef = useRef(current);
    const emitted = useRef<GraphDocument | null>(null);
    const given = useRef(value);
    const [historyState, setHistoryState] = useState<GraphHistory>(emptyGraphHistory);
    const historyRef = useRef(historyState);
    const setDoc = (doc: GraphDocument) => {
        currentRef.current = doc;
        setCurrent(doc);
    };
    const setHistory = (next: GraphHistory) => {
        historyRef.current = next;
        setHistoryState(next);
    };
    // A document the graph did not write: a load. The history is cleared, nothing is written.
    useLayoutEffect(() => {
        if (value === given.current) return;
        given.current = value;
        if (value === undefined || value === emitted.current || value === currentRef.current)
            return;
        setDoc(value);
        setHistory(emptyGraphHistory());
        emitted.current = null;
    }, [value]);
    /** A node carried by the keyboard or a pointer: where it started and where it is drawn now. */
    const [carry, setCarryState] = useState<Carry | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };

    const [selectedKeys, writeSelected] = useControllableState<string[]>({
        value: selectedProp,
        defaultValue: defaultSelected,
        onChange: onSelectedChange,
    });
    const [pathEnds, writePath] = useControllableState<PathEnds>({
        value: pathProp,
        defaultValue: defaultPath,
        onChange: onPathChange,
    });
    const [query, setQuery] = useControllableState<string>({
        value: queryProp,
        defaultValue: defaultQuery,
        onChange: onQueryChange,
    });
    const [layoutName, setLayoutName] = useControllableState<GraphLayoutName>({
        value: layoutProp,
        defaultValue: defaultLayout,
        onChange: onLayoutChange,
    });
    const [neighbours, setNeighbours] = useState(true);
    const [hiddenGroups, setHiddenGroups] = useState<string[]>([]);
    /** The node "Show its neighbours" shows with its neighbours, by its key, or `null`. */
    const [aroundChosen, setAround] = useState<string | null>(null);
    const writeQuery = (next: string) => {
        setAround(null);
        setQuery(next);
    };
    // A new query from the caller ends the "Show its neighbours" view too.
    const [seenQuery, setSeenQuery] = useState(query);
    if (seenQuery !== query) {
        setSeenQuery(query);
        if (aroundChosen !== null) setAround(null);
    }

    /** A phone draws the table, and the canvas behind the Chart and Table choice (N-12). */
    const wide = useBreakpoint('md', { initial: true });
    const [chosenView, setChosenView] = useState<'chart' | 'table' | null>(null);
    const view = chosenView ?? (wide ? 'chart' : 'table');
    const viewChoice = table === 'toggle' || !wide;

    // ---- The drawing -----------------------------------------------------------------------------

    const drawn = useMemo(() => graphDrawn(current), [current]);
    const byKey = useMemo(() => new Map(drawn.nodes.map((node) => [node.key, node])), [drawn]);
    /** The chosen node, while the document still holds it: a document without it shows every node. */
    const around = aroundChosen !== null && byKey.has(aroundChosen) ? aroundChosen : null;
    const edgeLabel = useMemo(
        () => new Map(drawn.edges.map((edge) => [edge.key, edge.label ?? ''])),
        [drawn],
    );
    const groups = useMemo(() => graphGroups(drawn.nodes), [drawn]);
    /** The legend: the first five groups, then "Other" for every group past them. */
    const otherGroups = useMemo(() => groups.slice(GRAPH_GROUP_ROLES), [groups]);
    const adjacency = useMemo(() => graphAdjacency(drawn.edges), [drawn]);
    const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
    // The layout runs once per document and choice; the reading direction only mirrors its result.
    const centresOf = useMemo(
        () =>
            graphCentres(drawn.nodes, drawn.edges, {
                positions: current.positions,
                layout: layoutName,
                orientation,
                seed,
            }),
        [drawn, current.positions, layoutName, orientation, seed],
    );
    /** The centres drawn: the layout's, with a carried node where the carry has it. */
    const drawnCentres = useMemo(
        () => (carry === null ? centresOf : { ...centresOf, [carry.key]: carry.at }),
        [centresOf, carry],
    );
    /**
     * While a pointer drags a node, another node the drawing keeps where it was, so the dragged
     * node stays under the pointer past the drawing's top or inline start (where the drawing would
     * otherwise start at it and move the rest).
     */
    const [anchor, setAnchorState] = useState<{ key: string; x: number; y: number } | null>(null);
    const anchorRef = useRef<typeof anchor>(null);
    const setAnchor = (next: typeof anchor) => {
        anchorRef.current = next;
        setAnchorState(next);
    };
    const pointerCarry = carry?.by === 'pointer';
    const layoutResult = useMemo(
        () =>
            graphDraw(drawn.nodes, drawn.edges, drawnCentres, {
                dir,
                anchor: pointerCarry ? (anchor ?? undefined) : undefined,
            }),
        [drawn, drawnCentres, dir, pointerCarry, anchor],
    );
    const filter = useMemo(
        () => graphFilter(drawn.nodes, drawn.edges, query, { neighbours, hiddenGroups, around }),
        [drawn, query, neighbours, hiddenGroups, around],
    );
    const filtering = around === null && query.trim() !== '';
    const shownPlaces = useMemo(
        () => layoutResult.places.filter((place) => filter.shown.has(place.key)),
        [layoutResult, filter],
    );
    const shownLinks = layoutResult.links.filter(
        (link) => filter.shown.has(link.from) && filter.shown.has(link.to),
    );
    const placeOf = useMemo(
        () => new Map(layoutResult.places.map((place) => [place.key, place])),
        [layoutResult],
    );
    const centres = useMemo(
        () =>
            shownPlaces.map((place) => ({
                key: place.key,
                x: dir === 'rtl' ? layoutResult.width - place.cx : place.cx,
                y: place.cy,
            })),
        [shownPlaces, dir, layoutResult.width],
    );
    const readingOrder = useMemo(() => graphReadingOrder(centres), [centres]);

    const pathResult = useMemo(() => {
        if (pathEnds === null || !byKey.has(pathEnds[0]) || !byKey.has(pathEnds[1])) return null;
        return graphPath(drawn.edges, pathEnds[0], pathEnds[1], pathBy);
    }, [pathEnds, byKey, drawn.edges, pathBy]);
    const pathNodes = new Set(pathResult?.nodes ?? []);
    const pathEdges = new Set(pathResult?.edges ?? []);

    const labelOf = (key: string) => byKey.get(key)?.label ?? key;
    const neighboursOf = (key: string) => adjacency.get(key) ?? [];
    /** A node's name: its links counted as its neighbours are, loops and parallel links left out. */
    const nameOf = (node: GraphNode) => {
        const links = neighboursOf(node.key).length;
        const base =
            node.group === undefined || node.group === ''
                ? formatLabel(labels.networkNodeNoGroup, { label: node.label, count: links })
                : formatLabel(labels.networkNode, {
                      label: node.label,
                      group: node.group,
                      count: links,
                  });
        const near = neighboursOf(node.key).map(labelOf);
        const named =
            near.length === 0
                ? base
                : formatLabel(labels.networkNodeLinks, { node: base, labels: near.join(', ') });
        return editable && current.positions?.[node.key]?.pinned === true
            ? formatLabel(labels.networkNodePinned, { node: named })
            : named;
    };
    const names = useMemo(
        () => new Map(drawn.nodes.map((node) => [node.key, nameOf(node)])),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- nameOf reads only these
        [drawn, adjacency, byKey, labels, editable, current.positions],
    );
    const tableRows = useMemo(
        () =>
            drawn.nodes.map((node) => ({
                key: node.key,
                label: node.label,
                group: node.group ?? '',
                links: (adjacency.get(node.key) ?? [])
                    .map((key) => byKey.get(key)?.label ?? key)
                    .join(', '),
            })),
        [drawn, adjacency, byKey],
    );
    const summary = formatLabel(labels.networkSummary, {
        nodes: drawn.nodes.length,
        links: drawn.edges.length,
    });
    /** A group's dot: its series role as the fill, or Other's hollow ring past five groups. */
    const groupDotStyle = (group: string | undefined): CSSProperties | undefined => {
        const role = graphGroupRole(groups, group);
        return role === null ? undefined : { backgroundColor: `var(${role})` };
    };
    const groupDotClass = (group: string | undefined) =>
        cn(C.NETWORK_NODE_DOT, graphGroupRole(groups, group) === null && STATUS_DOT_HOLLOW);
    const marks = (text: string) => treeDiagramMarks(text, filtering ? query : '');

    // ---- The load report -------------------------------------------------------------------------

    const reportTo = useRef(onLoadReport);
    useLayoutEffect(() => {
        reportTo.current = onLoadReport;
    });
    /** The document last reported, so StrictMode's second effect run reports nothing more. */
    const reported = useRef<GraphDocument | null>(null);
    useEffect(() => {
        if (reported.current === current || current === emitted.current) return;
        reported.current = current;
        const found = graphLoadReport(current);
        if (!graphReportEmpty(found)) reportTo.current?.(found);
    }, [current]);

    // ---- The status line -------------------------------------------------------------------------

    const [announcement, setAnnouncement] = useState('');
    const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** Clears the line in this tick and writes it in the next, so a repeated line is said again. */
    const say = (text: string) => {
        setAnnouncement('');
        clearTimeout(sayTimer.current);
        sayTimer.current = setTimeout(() => setAnnouncement(text), 0);
    };
    const hitsLine = filtering
        ? formatLabel(labels.networkFilterHits, { count: filter.hits.length })
        : '';

    // ---- The view --------------------------------------------------------------------------------

    const root = useRef<HTMLDivElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const [zoom, setZoomState] = useState(1);
    const zoomValue = treeDiagramClampZoom(zoom);
    const zoomRef = useRef(zoomValue);
    useLayoutEffect(() => {
        zoomRef.current = zoomValue;
    });
    const [scroll, setScroll] = useState({ x: 0, y: 0, width: 1200, height: 800 });
    const pendingScroll = useRef<{ x: number; y: number } | null>(null);
    /** Cancels the frame (or, without frames, the timer) that reads the box next, while one waits. */
    const scrollFrame = useRef<(() => void) | null>(null);
    /** A scroll event reads the box once per frame, however many the browser sends. */
    const onScroll = () => {
        if (scrollFrame.current !== null) return;
        const done = () => {
            scrollFrame.current = null;
            readScroll();
        };
        if (typeof requestAnimationFrame === 'function') {
            const frame = requestAnimationFrame(done);
            scrollFrame.current = () => cancelAnimationFrame(frame);
        } else {
            const timer = setTimeout(done, 16);
            scrollFrame.current = () => clearTimeout(timer);
        }
    };
    /** The box's scroll as last read, which outlives the box while the table takes its place. */
    const scrollNow = useRef({ x: 0, y: 0 });
    const readScroll = () => {
        const el = box.current;
        if (el === null) return;
        scrollNow.current = { x: el.scrollLeft, y: el.scrollTop };
        setScroll({
            x: el.scrollLeft,
            y: el.scrollTop,
            width: el.clientWidth || 1200,
            height: el.clientHeight || 800,
        });
    };
    const scrollTo = (to: { x: number; y: number }) => {
        const el = box.current;
        if (el === null) return;
        el.scrollLeft = to.x;
        el.scrollTop = to.y;
        readScroll();
    };
    // A scroll asked for with a new zoom waits for the canvas drawn at that zoom.
    useLayoutEffect(() => {
        const to = pendingScroll.current;
        if (to === null) return;
        pendingScroll.current = null;
        scrollTo(to);
    });
    const setZoom = (to: number, at?: { x: number; y: number }) => {
        const from = zoomRef.current;
        const next = treeDiagramClampZoom(to);
        if (next === from) return;
        const el = box.current;
        const point = at ?? { x: (el?.clientWidth ?? 0) / 2, y: (el?.clientHeight ?? 0) / 2 };
        pendingScroll.current = treeDiagramZoomAt(
            { x: el?.scrollLeft ?? 0, y: el?.scrollTop ?? 0 },
            point,
            from,
            next,
        );
        zoomRef.current = next;
        setZoomState(next);
    };
    const zoomStep = (by: 1 | -1) => {
        const next = treeDiagramClampZoom(zoomRef.current + by * TREE_DIAGRAM_ZOOM_STEP);
        if (next === zoomRef.current) return;
        setZoom(next);
        say(formatLabel(labels.treeDiagramZoom, { percent: Math.round(next * 100) }));
    };
    const fitTo = (keys?: string[], width?: number) => {
        const el = box.current;
        if (el === null) return;
        const view = graphFit(
            shownPlaces,
            { width: width ?? el.clientWidth, height: width === undefined ? el.clientHeight : 1e6 },
            keys,
        );
        // At the zoom it already has the canvas is drawn, and no render would come to scroll it.
        if (view.zoom === zoomRef.current) {
            scrollTo({ x: view.x, y: view.y });
            return;
        }
        pendingScroll.current = { x: view.x, y: view.y };
        zoomRef.current = view.zoom;
        setZoomState(view.zoom);
    };
    const reveal = (key: string) => {
        const place = placeOf.get(key);
        const el = box.current;
        if (place === undefined || el === null) return;
        const to = treeDiagramReveal(
            place,
            { x: el.scrollLeft, y: el.scrollTop },
            { width: el.clientWidth, height: el.clientHeight },
            zoomRef.current,
            TREE_DIAGRAM_MARGIN,
        );
        if (to.x !== el.scrollLeft || to.y !== el.scrollTop) scrollTo(to);
    };

    // ---- Focus and selection ---------------------------------------------------------------------

    const nodeEls = useRef(new Map<string, HTMLElement>());
    const [lastFocused, setLastFocused] = useState<string>();
    const pendingFocus = useRef<string | null>(null);
    const entry = [lastFocused, ...selectedKeys, readingOrder[0]].find(
        (key) => key !== undefined && filter.shown.has(key),
    );
    useLayoutEffect(() => {
        const key = pendingFocus.current;
        if (key === null) return;
        pendingFocus.current = null;
        reveal(key);
        nodeEls.current.get(key)?.focus();
    });
    const focusNode = (key: string) => {
        pendingFocus.current = key;
        setLastFocused(key);
    };
    const keyAt = (target: EventTarget | null): string | undefined => {
        if (!(target instanceof Element)) return undefined;
        return target.closest<HTMLElement>('[data-graph-key]')?.dataset.graphKey;
    };

    /** Above 200 shown nodes only those in view, the tab stop and the focused one are drawn. */
    const drawnPlaces: GraphPlace[] = (() => {
        if (shownPlaces.length <= TREE_DIAGRAM_VIRTUAL_ABOVE) return shownPlaces;
        const m = TREE_DIAGRAM_MARGIN * 4;
        const left = scroll.x / zoomValue - m;
        const top = scroll.y / zoomValue - m;
        const right = (scroll.x + scroll.width) / zoomValue + m;
        const bottom = (scroll.y + scroll.height) / zoomValue + m;
        return shownPlaces.filter(
            (p) =>
                p.key === entry ||
                (p.x < right && p.x + p.width > left && p.y < bottom && p.y + p.height > top),
        );
    })();

    const select = (key: string, toggle: boolean) => {
        if (selection === 'none') return;
        if (selection === 'single') {
            writeSelected([key]);
            return;
        }
        if (toggle)
            writeSelected(
                selectedKeys.includes(key)
                    ? selectedKeys.filter((k) => k !== key)
                    : [...selectedKeys, key],
            );
        else writeSelected([key]);
    };

    // ---- Paths -----------------------------------------------------------------------------------

    /** The node a path starts from while it waits for its other end. */
    const [picking, setPicking] = useState<string | null>(null);
    const startPath = (key: string) => {
        setPicking(key);
        say(labels.networkPathHint);
    };
    const choosePathEnd = (key: string) => {
        const from = picking;
        setPicking(null);
        if (from === null || from === key) return;
        writePath([from, key]);
        focusNode(key);
    };
    const mountedRef = useRef(false);
    const spokenPath = useRef<string | null>(null);
    useEffect(() => {
        if (pathEnds === null) {
            spokenPath.current = null;
            return;
        }
        const words = { from: labelOf(pathEnds[0]), to: labelOf(pathEnds[1]) };
        const text =
            pathResult === null
                ? formatLabel(labels.networkPathNone, words)
                : formatLabel(labels.networkPathSteps, {
                      ...words,
                      count: pathResult.edges.length,
                  });
        if (spokenPath.current === text) return;
        spokenPath.current = text;
        // A first path given at mount is drawn, not said.
        if (!mountedRef.current) return;
        say(text);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- said once per path, when it changes
    }, [pathResult, pathEnds]);

    const press = (key: string, toggle: boolean) => {
        const node = byKey.get(key);
        if (node === undefined) return;
        if (picking !== null) {
            choosePathEnd(key);
            return;
        }
        if (linkingRef.current !== null) {
            chooseLinkEnd(key);
            return;
        }
        select(key, toggle);
        onNodePress?.(node);
    };

    // ---- The keyboard ----------------------------------------------------------------------------

    const typed = useRef('');
    const typeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const moveTo = (key: string) => {
        focusNode(key);
        if (picking !== null) say(formatLabel(labels.networkPathTo, { label: labelOf(key) }));
    };
    const typeAhead = (char: string, from: string) => {
        clearTimeout(typeTimer.current);
        typed.current += char.toLocaleLowerCase();
        typeTimer.current = setTimeout(() => (typed.current = ''), TYPEAHEAD_MS);
        const order = walkedOrder;
        const start = order.indexOf(from);
        // A first letter looks past the focused node; a longer prefix may stay on it.
        const offset = typed.current.length === 1 ? 1 : 0;
        for (let i = 0; i < order.length; i += 1) {
            const key = order[(start + offset + i) % order.length]!;
            if (labelOf(key).toLocaleLowerCase().startsWith(typed.current)) {
                moveTo(key);
                return;
            }
        }
    };

    // ---- The menu --------------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string>();
    /** The link a press on it opened the menu for, while the menu is a link's. */
    const [menuLink, setMenuLink] = useState<string>();
    /** Where the menu hands the focus back, when a row moved it on. */
    const returnTo = useRef<string | undefined>(undefined);
    const openMenu = (key: string, at: RowMenuPoint) => {
        returnTo.current = undefined;
        returnToAdd.current = false;
        liftOnFocus.current = null;
        setMenuLink(undefined);
        setMenuKey(key);
        setMenuPoint(at);
        setMenuOpen(true);
    };
    const shownNeighbours = (key: string) => neighboursOf(key).filter((k) => filter.shown.has(k));
    /** A link's two ends, by its key. */
    const endsOf = (edgeKey: string) => {
        const edge = drawn.edges.find((e) => e.key === edgeKey);
        return edge === undefined ? undefined : { from: edge.from, to: edge.to };
    };
    const menuActions = (): RowMenuAction[] => {
        if (menuLink !== undefined) {
            const edgeKey = menuLink;
            if (endsOf(edgeKey) === undefined) return [];
            return [
                {
                    label: labels.networkRemoveLink,
                    testid: 'network-graph-unlink',
                    danger: true,
                    handler: () => unlink(edgeKey),
                },
            ];
        }
        const node = menuKey === undefined ? undefined : byKey.get(menuKey);
        if (node === undefined) return [];
        const rows: RowMenuAction[] = [];
        if (shownNeighbours(node.key).length > 0) {
            rows.push({
                label: labels.networkGoToNeighbour,
                testid: 'network-graph-go-to-neighbour',
                children: shownNeighbours(node.key).map((near) => ({
                    label: labelOf(near),
                    testid: `network-graph-go-${near}`,
                    // The menu hands the focus back as it shuts: to the neighbour, not to the node.
                    handler: () => {
                        returnTo.current = near;
                        focusNode(near);
                    },
                })),
            });
        }
        rows.push({
            label: labels.networkPathFrom,
            testid: 'network-graph-path-from',
            handler: () => startPath(node.key),
        });
        if (pathEnds !== null) {
            rows.push({
                label: labels.networkPathClear,
                testid: 'network-graph-path-clear',
                handler: () => writePath(null),
            });
        }
        rows.push(
            around === node.key
                ? {
                      label: labels.networkAroundClear,
                      testid: 'network-graph-show-all',
                      handler: () => setAround(null),
                  }
                : {
                      label: labels.networkShowNeighbours,
                      testid: 'network-graph-show-neighbours',
                      handler: () => setAround(node.key),
                  },
        );
        if (editable) rows.push(...editRows(node));
        return rows;
    };
    const menuLabel = (() => {
        const ends = menuLink === undefined ? undefined : endsOf(menuLink);
        if (ends !== undefined) {
            return formatLabel(labels.networkLinkMenu, {
                from: labelOf(ends.from),
                to: labelOf(ends.to),
            });
        }
        return formatLabel(labels.networkMenu, {
            label: menuKey === undefined ? '' : labelOf(menuKey),
        });
    })();
    /** The head's "Add a node", where the focus goes once the last node is removed. */
    const addButton = () =>
        root.current?.querySelector<HTMLElement>('[data-testid="network-graph-add"]') ?? null;
    /** The last node was removed: the menu hands the focus to "Add a node". */
    const returnToAdd = useRef(false);
    const returnFocus = () => {
        if (returnToAdd.current) return addButton();
        const to = returnTo.current ?? menuKey;
        const el = to === undefined ? undefined : nodeEls.current.get(to);
        return el !== undefined && el.isConnected ? el : null;
    };

    const onRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event);
        if (historyKeydown(event)) return;
        const key = keyAt(event.target);
        if (key === undefined || nodeEls.current.get(key) !== event.target) return;
        if (carryRef.current !== null) {
            carryKeydown(event, key);
            return;
        }
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
            event.preventDefault();
            const rect = nodeEls.current.get(key)?.getBoundingClientRect();
            openMenu(key, {
                x: rect === undefined ? 0 : dir === 'rtl' ? rect.right : rect.left,
                y: rect?.bottom ?? 0,
            });
            return;
        }
        const direction = graphArrowDirection(event.key, dir);
        if (direction !== null) {
            if (modified) return;
            event.preventDefault();
            const next = graphNearest(walked, key, direction);
            if (next !== undefined) moveTo(next);
            return;
        }
        if (event.key === 'Home' || event.key === 'End') {
            if (modified) return;
            event.preventDefault();
            const next =
                event.key === 'Home' ? walkedOrder[0] : walkedOrder[walkedOrder.length - 1];
            if (next !== undefined && next !== key) moveTo(next);
            return;
        }
        // Space lifts a node while editable, except while "Path from here…" waits for its other
        // end: then Space chooses that end, as Enter does.
        if (
            event.key === ' ' &&
            typed.current === '' &&
            editable &&
            linkingRef.current === null &&
            picking === null
        ) {
            event.preventDefault();
            if (event.repeat) return;
            lift(key);
            return;
        }
        if (event.key === 'Enter' || (event.key === ' ' && typed.current === '')) {
            event.preventDefault();
            if (event.repeat) return;
            press(key, selection === 'multiple');
            return;
        }
        if (event.key === 'Escape' && picking !== null) {
            event.preventDefault();
            setPicking(null);
            return;
        }
        if (modified) return;
        // The zoom keys zoom only while no type-ahead runs: inside a prefix they are letters ("E-bike").
        if (typed.current === '' && (event.key === '+' || event.key === '=')) {
            event.preventDefault();
            zoomStep(1);
            return;
        }
        if (typed.current === '' && event.key === '-') {
            event.preventDefault();
            zoomStep(-1);
            return;
        }
        if (event.key.length === 1 && (event.key.trim() !== '' || typed.current !== '')) {
            event.preventDefault();
            typeAhead(event.key, key);
        }
    };
    const onRootFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
        onFocus?.(event);
        const key = keyAt(event.target);
        if (key !== undefined) setLastFocused(key);
        if (key !== undefined && liftOnFocus.current === key) {
            liftOnFocus.current = null;
            lift(key);
        } else if (key !== undefined) liftOnFocus.current = null;
    };
    const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** Leaving the carried node any other way puts it back; leaving "Link to…" cancels it. */
    const onRootBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
        onBlur?.(event);
        const left = keyAt(event.target);
        if (left === undefined) return;
        clearTimeout(blurTimer.current);
        blurTimer.current = setTimeout(() => {
            const active = document.activeElement;
            const moving = carryRef.current;
            if (
                moving?.by === 'key' &&
                moving.key === left &&
                active !== nodeEls.current.get(moving.key)
            )
                putBack(false);
            if (
                linkingRef.current !== null &&
                (keyAt(active) === undefined || !root.current?.contains(active))
            )
                setLinking(null);
        }, 0);
    };
    const onRootContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
        onContextMenu?.(event);
        const key = keyAt(event.target);
        if (key === undefined) return;
        event.preventDefault();
        openMenu(key, { x: event.clientX, y: event.clientY });
    };

    // ---- Editing (N-9) -----------------------------------------------------------------------------

    /** Every drawn node's centre under `free`, which the first change writes as its position. */
    const freeCentres = (): Record<string, GraphPoint> =>
        layoutName === 'free'
            ? centresOf
            : graphCentres(drawn.nodes, drawn.edges, {
                  positions: currentRef.current.positions,
                  layout: 'free',
                  seed,
              });
    const commit = (doc: GraphDocument, change: GraphChange) => {
        setDoc(doc);
        emitted.current = doc;
        onValueChange?.(doc, change);
        onEdit?.(change);
    };
    /** Applies an edit; `false` when it changes nothing. */
    const edit = (next: GraphEdit): boolean => {
        if (!editable) return false;
        const before = currentRef.current;
        const result = applyGraphEdit(before, next, freeCentres());
        if (result === null) return false;
        if (history) setHistory(graphHistoryRecord(historyRef.current, before, result.change));
        commit(result.doc, result.change);
        return true;
    };
    const canUndo = historyState.past.length > 0;
    const canRedo = historyState.future.length > 0;
    const undo = () => {
        const result = graphUndo(historyRef.current, currentRef.current);
        if (result === null) return;
        setHistory(result.history);
        commit(result.doc, result.change);
    };
    const redo = () => {
        const result = graphRedo(historyRef.current, currentRef.current);
        if (result === null) return;
        setHistory(result.history);
        commit(result.doc, result.change);
    };
    /** Ctrl or Meta with Z undoes, with Shift redoes, outside a text field and while nothing is carried. */
    const historyKeydown = (event: ReactKeyboardEvent<HTMLDivElement>): boolean => {
        if (!editable || !history || event.defaultPrevented) return false;
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;
        if (event.key.toLowerCase() !== 'z' || inTextField(event.target)) return false;
        event.preventDefault();
        if (event.repeat || carryRef.current !== null || linkingRef.current !== null) return true;
        if (event.shiftKey) redo();
        else undo();
        return true;
    };
    // A node the document no longer holds is no longer selected.
    useEffect(() => {
        const keep = selectedKeys.filter((key) => byKey.has(key));
        if (keep.length !== selectedKeys.length) writeSelected(keep);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- when the document changes
    }, [byKey]);

    /** A refusal: said at once, and shown under the graph for six seconds. */
    const [refusal, setRefusal] = useState<string | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const refuse = (text: string) => {
        say(text);
        clearTimeout(refusalTimer.current);
        setRefusal(text);
        refusalTimer.current = setTimeout(() => setRefusal(null), REFUSAL_MS);
    };

    // The carry: Space or "Move" lifts a node, the arrows move it, Space or Enter drops and pins it.
    const lift = (key: string) => {
        const from = centresOf[key];
        if (!editable || from === undefined || linkingRef.current !== null) return;
        setPicking(null);
        setCarry({ key, from, at: from, by: 'key' });
        say(labels.networkMoveHint);
        focusNode(key);
    };
    const drop = (focus: boolean) => {
        const moving = carryRef.current;
        if (moving === null) return;
        setCarry(null);
        const moved = moving.at.x !== moving.from.x || moving.at.y !== moving.from.y;
        const done = moved
            ? edit({ kind: 'move', key: moving.key, x: moving.at.x, y: moving.at.y })
            : edit({ kind: 'pin', key: moving.key, pinned: true, at: moving.from });
        if (done && moved) say(formatLabel(labels.networkMoved, { label: labelOf(moving.key) }));
        if (focus) focusNode(moving.key);
    };
    const putBack = (focus: boolean) => {
        const moving = carryRef.current;
        if (moving === null) return;
        setCarry(null);
        say(formatLabel(labels.networkPutBack, { label: labelOf(moving.key) }));
        if (focus) focusNode(moving.key);
    };
    const carryKeydown = (event: ReactKeyboardEvent<HTMLDivElement>, key: string) => {
        const moving = carryRef.current!;
        if (moving.by === 'pointer' || key !== moving.key) {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        if (isHeldCarryKey(event.nativeEvent)) {
            event.preventDefault();
            return;
        }
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            drop(true);
            return;
        }
        if (event.key === 'Tab') {
            drop(false);
            return;
        }
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            event.preventDefault();
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const direction = graphArrowDirection(event.key, dir);
        if (direction === null) {
            if (event.key.length === 1) event.preventDefault();
            return;
        }
        event.preventDefault();
        setCarry({ ...moving, at: graphCarryStep(moving.at, direction, event.shiftKey) });
        pendingReveal.current = moving.key;
    };
    /** A carried node kept in view once it is drawn where the carry has it. */
    const pendingReveal = useRef<string | null>(null);
    useLayoutEffect(() => {
        const key = pendingReveal.current;
        if (key === null) return;
        pendingReveal.current = null;
        reveal(key);
    });

    // "Link to…": the arrows walk the nodes not linked to it yet, Enter links.
    const [linking, setLinkingState] = useState<string | null>(null);
    const linkingRef = useRef<string | null>(null);
    const setLinking = (next: string | null) => {
        linkingRef.current = next;
        setLinkingState(next);
    };
    /** The nodes a link from `from` may reach: shown, not itself, not linked to it yet. */
    const linkTargets = (from: string) =>
        new Set(
            shownPlaces
                .map((place) => place.key)
                .filter((key) => key !== from && !graphLinked(drawn.edges, from, key)),
        );
    const startLink = (key: string) => {
        if (linkTargets(key).size === 0) {
            refuse(formatLabel(labels.networkLinkNone, { label: labelOf(key) }));
            return;
        }
        setPicking(null);
        setLinking(key);
        say(labels.networkLinkHint);
    };
    const linkNodes = (from: string, to: string): boolean => {
        if (graphLinked(currentRef.current.edges, from, to)) {
            refuse(formatLabel(labels.networkLinkExists, { from: labelOf(from), to: labelOf(to) }));
            return false;
        }
        if (!edit({ kind: 'link', from, to })) return false;
        say(formatLabel(labels.networkLinked, { from: labelOf(from), to: labelOf(to) }));
        return true;
    };
    const chooseLinkEnd = (key: string) => {
        const from = linkingRef.current;
        if (from === null || key === from || !linkTargets(from).has(key)) return;
        setLinking(null);
        linkNodes(from, key);
        focusNode(key);
    };
    /** The nodes the arrows and type-ahead walk: every shown one, or a link's targets and its start. */
    const walked = (() => {
        if (linking === null) return centres;
        const targets = linkTargets(linking);
        return centres.filter(
            (c) => targets.has(c.key) || c.key === linking || c.key === lastFocused,
        );
    })();
    const walkedOrder = (() => {
        if (linking === null) return readingOrder;
        const keys = new Set(walked.map((c) => c.key));
        return readingOrder.filter((key) => keys.has(key));
    })();

    const unlink = (edgeKey: string) => {
        const ends = endsOf(edgeKey);
        if (ends === undefined || !edit({ kind: 'unlink', key: edgeKey })) return;
        say(
            formatLabel(labels.networkUnlinked, { from: labelOf(ends.from), to: labelOf(ends.to) }),
        );
    };
    const remove = (key: string) => {
        const name = labelOf(key);
        const at = readingOrder.indexOf(key);
        const next = readingOrder[at + 1] ?? readingOrder[at - 1];
        if (!edit({ kind: 'remove', key })) return;
        returnTo.current = next;
        returnToAdd.current = next === undefined;
        say(formatLabel(labels.networkRemoved, { label: name }));
        if (next !== undefined) focusNode(next);
        else addButton()?.focus();
    };

    /** The node menu's editing rows, after the reading ones. */
    const editRows = (node: GraphNode): RowMenuAction[] => {
        const pinned = current.positions?.[node.key]?.pinned === true;
        const links = drawn.edges.filter((e) => e.from === node.key || e.to === node.key);
        const rows: RowMenuAction[] = [
            {
                label: labels.networkMove,
                testid: 'network-graph-move',
                // The lift waits for the menu to hand the focus back to the node (`returnFocus`).
                handler: () => (liftOnFocus.current = node.key),
            },
            {
                label: labels.networkLinkTo,
                testid: 'network-graph-link-to',
                handler: () => startLink(node.key),
            },
            {
                label: pinned ? labels.networkUnpin : labels.networkPin,
                testid: pinned ? 'network-graph-unpin' : 'network-graph-pin',
                // Pinned where it is drawn: a force or layered layout draws it off its stored point.
                handler: () =>
                    edit({ kind: 'pin', key: node.key, pinned: !pinned, at: centresOf[node.key] }),
            },
            {
                label: labels.networkRename,
                testid: 'network-graph-rename',
                // Opened once the menu has shut and handed the focus back, so the dialog keeps it.
                handler: () =>
                    setTimeout(() => openNameDialog({ mode: 'rename', key: node.key }), 0),
            },
        ];
        if (links.length > 0) {
            rows.push({
                label: labels.networkRemoveLink,
                testid: 'network-graph-remove-link',
                children: links.map((e) => ({
                    label: labelOf(e.from === node.key ? e.to : e.from),
                    testid: `network-graph-unlink-${e.key}`,
                    handler: () => unlink(e.key),
                })),
            });
        }
        rows.push({
            label: labels.networkRemoveNode,
            testid: 'network-graph-remove',
            danger: true,
            handler: () => remove(node.key),
        });
        return rows;
    };
    /** A node "Move" lifts once the closing menu has handed it the focus. */
    const liftOnFocus = useRef<string | null>(null);
    const onLinkClick = (event: ReactMouseEvent<SVGPathElement>, edgeKey: string) => {
        if (!editable) return;
        returnTo.current = undefined;
        returnToAdd.current = false;
        liftOnFocus.current = null;
        setMenuKey(endsOf(edgeKey)?.from);
        setMenuLink(edgeKey);
        setMenuPoint({ x: event.clientX, y: event.clientY });
        setMenuOpen(true);
    };

    // The name dialog: "Add a node" and "Rename".
    const [nameDialog, setNameDialog] = useState<NameRequest | null>(null);
    const [nameDraft, setNameDraft] = useState('');
    /** The node the dialog hands the focus to as it closes. */
    const nameReturn = useRef<string | undefined>(undefined);
    const openNameDialog = (request: NameRequest) => {
        // A cancelled "Add a node" hands the focus back to what opened it, the head's button.
        nameReturn.current = request.mode === 'rename' ? request.key : undefined;
        setNameDraft(request.mode === 'rename' ? labelOf(request.key) : '');
        setNameDialog(request);
    };
    const canvas = useRef<HTMLDivElement>(null);
    /** The middle of the box, as a stored point: where the head's "Add a node" puts a node. */
    const viewMiddle = (): GraphPoint => {
        const point = {
            x: (scroll.x + scroll.width / 2) / zoomValue,
            y: (scroll.y + scroll.height / 2) / zoomValue,
        };
        return graphStoredPoint(layoutResult, drawnCentres, point, dir);
    };
    const onBoxDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
        if (!editable || canvas.current === null) return;
        if (event.target instanceof Element && event.target.closest(PAN_SKIP) !== null) return;
        const rect = canvas.current.getBoundingClientRect();
        const point = {
            x: (event.clientX - rect.left) / zoomValue,
            y: (event.clientY - rect.top) / zoomValue,
        };
        openNameDialog({
            mode: 'add',
            at: graphStoredPoint(layoutResult, drawnCentres, point, dir),
        });
    };
    const saveName = () => {
        const request = nameDialog;
        const name = nameDraft.trim();
        if (request === null || name === '') return;
        setNameDialog(null);
        if (request.mode === 'rename') {
            if (edit({ kind: 'rename', key: request.key, label: name }))
                say(formatLabel(labels.networkRenamed, { label: name }));
            nameReturn.current = request.key;
            return;
        }
        const key = graphFreeKey(
            currentRef.current.nodes.map((node) => node.key),
            'node',
        );
        if (!edit({ kind: 'add', node: { key, label: name }, at: request.at })) return;
        say(formatLabel(labels.networkAdded, { label: name }));
        nameReturn.current = key;
    };
    const onNameClosed = (event: Event) => {
        const key = nameReturn.current;
        nameReturn.current = undefined;
        if (key === undefined) return;
        event.preventDefault();
        focusNode(key);
    };

    // The pointer: a drag on a node moves it; a drag from the end dot draws a link.
    const nodePress = useRef<{
        id: number;
        key: string;
        x: number;
        y: number;
        from: GraphPoint;
    } | null>(null);
    const [pointerMoving, setPointerMovingState] = useState(false);
    const pointerMovingRef = useRef(false);
    const setPointerMoving = (next: boolean) => {
        pointerMovingRef.current = next;
        setPointerMovingState(next);
    };
    /** A press that moved a node or drew a link: the click it ends presses nothing. */
    const dragged = useRef(false);
    const draggedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** The click that ends the gesture presses nothing: cleared a task after it, or after `ms`. */
    const endDrag = (ms = 0) => {
        dragged.current = true;
        clearTimeout(draggedTimer.current);
        draggedTimer.current = setTimeout(() => (dragged.current = false), ms);
    };
    /** A pointer whose drag Escape cancelled: its release, and the click after it, press nothing. */
    const cancelledPointer = useRef<number | null>(null);
    const swallowUntilUp = (pointerId: number) => {
        cancelledPointer.current = pointerId;
        endDrag(CANCELLED_RELEASE_MS);
    };
    const onNodePointerDown = (event: ReactPointerEvent<HTMLDivElement>, key: string) => {
        if (!editable || event.button !== 0 || event.pointerType === 'touch') return;
        const from = centresOf[key];
        if (from === undefined || carryRef.current !== null || linkingRef.current !== null) return;
        cancelledPointer.current = null;
        nodePress.current = { id: event.pointerId, key, x: event.clientX, y: event.clientY, from };
        event.currentTarget.setPointerCapture?.(event.pointerId);
    };
    const onNodePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const held = nodePress.current;
        if (held === null || event.pointerId !== held.id) return;
        const z = zoomRef.current;
        const dx = (event.clientX - held.x) / z;
        const dy = (event.clientY - held.y) / z;
        if (!pointerMovingRef.current) {
            if (Math.hypot(dx, dy) * z <= DRAG_SLOP) return;
            setPointerMoving(true);
            const kept = layoutResult.places.find((place) => place.key !== held.key);
            setAnchor(kept === undefined ? null : { key: kept.key, x: kept.cx, y: kept.cy });
        }
        const flip = dir === 'rtl' ? -1 : 1;
        setCarry({
            key: held.key,
            from: held.from,
            at: { x: Math.round(held.from.x + dx * flip), y: Math.round(held.from.y + dy) },
            by: 'pointer',
        });
    };
    const endPress = () => {
        nodePress.current = null;
        if (!pointerMovingRef.current) return;
        setPointerMoving(false);
        endDrag();
    };
    const onNodePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        const held = nodePress.current;
        if (held === null && cancelledPointer.current === event.pointerId) {
            cancelledPointer.current = null;
            endDrag();
            return;
        }
        if (held === null || event.pointerId !== held.id) return;
        const moving = pointerMovingRef.current;
        endPress();
        if (moving) drop(false);
    };
    const onNodePointerCancel = () => {
        const moving = pointerMovingRef.current;
        endPress();
        if (moving) setCarry(null);
    };

    /** A link a pointer draws from the selected node's end dot: the node it would reach, if any. */
    const [linkDrag, setLinkDragState] = useState<{
        id: number;
        from: string;
        over: string | null;
    } | null>(null);
    const linkDragRef = useRef<typeof linkDrag>(null);
    const setLinkDrag = (next: typeof linkDrag) => {
        linkDragRef.current = next;
        setLinkDragState(next);
    };
    /** The drawn node under a viewport point. */
    const placeAtPoint = (x: number, y: number) => {
        const el = canvas.current;
        if (el === null) return undefined;
        const rect = el.getBoundingClientRect();
        const z = zoomRef.current;
        const at = { x: (x - rect.left) / z, y: (y - rect.top) / z };
        return drawnPlaces.find(
            (p) => at.x >= p.x && at.x <= p.x + p.width && at.y >= p.y && at.y <= p.y + p.height,
        );
    };
    const onDotPointerDown = (event: ReactPointerEvent<HTMLSpanElement>, key: string) => {
        if (!editable || event.button !== 0) return;
        event.stopPropagation();
        event.preventDefault();
        setLinkDrag({ id: event.pointerId, from: key, over: null });
        event.currentTarget.setPointerCapture?.(event.pointerId);
    };
    const onDotPointerMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
        const drawing = linkDragRef.current;
        if (drawing === null || event.pointerId !== drawing.id) return;
        event.stopPropagation();
        const over = placeAtPoint(event.clientX, event.clientY)?.key ?? null;
        setLinkDrag({ ...drawing, over: over === drawing.from ? null : over });
    };
    const onDotPointerUp = (event: ReactPointerEvent<HTMLSpanElement>) => {
        const drawing = linkDragRef.current;
        if (drawing === null && cancelledPointer.current === event.pointerId) {
            event.stopPropagation();
            cancelledPointer.current = null;
            endDrag();
            return;
        }
        if (drawing === null || event.pointerId !== drawing.id) return;
        event.stopPropagation();
        setLinkDrag(null);
        endDrag();
        if (drawing.over !== null) linkNodes(drawing.from, drawing.over);
    };
    /** The line a drawn link would be: from its start to the node under the pointer, or the focus. */
    const linkFrom = linkDrag?.from ?? linking;
    const linkTo =
        linkDrag !== null
            ? linkDrag.over
            : linking !== null && lastFocused !== linking
              ? (lastFocused ?? null)
              : null;
    const linkPreview = (() => {
        if (linkFrom === null || linkTo === null || graphLinked(drawn.edges, linkFrom, linkTo))
            return null;
        const a = placeOf.get(linkFrom);
        const b = placeOf.get(linkTo);
        return a === undefined || b === undefined ? null : `M${a.cx} ${a.cy}L${b.cx} ${b.cy}`;
    })();
    /** The node a drawn link would reach, ringed as the carried one is. */
    const linkReach = linkPreview === null ? null : linkTo;
    /** The node whose end dot is drawn: the one selected node, while the graph can be edited. */
    const dotKey =
        editable && carry === null && selectedKeys.length === 1 ? selectedKeys[0] : undefined;

    // Escape puts a carried node back, or cancels "Link to…", cancelled for anything around.
    const escapeTo = useRef<(event: KeyboardEvent) => void>(() => {});
    useLayoutEffect(() => {
        escapeTo.current = (event: KeyboardEvent) => {
            const moving = carryRef.current;
            if (moving?.by === 'pointer') {
                const pointerId = nodePress.current?.id;
                endPress();
                putBack(false);
                if (pointerId !== undefined) swallowUntilUp(pointerId);
                return;
            }
            const drawing = linkDragRef.current;
            if (drawing !== null) {
                setLinkDrag(null);
                swallowUntilUp(drawing.id);
                return;
            }
            if (moving !== null) {
                putBack(event.target === nodeEls.current.get(moving.key));
                return;
            }
            const from = linkingRef.current;
            if (from === null) return;
            setLinking(null);
            focusNode(from);
        };
    });
    // A node that leaves the document ends its carry or its "Link to…", as Vue does.
    useEffect(() => {
        const moving = carryRef.current;
        if (moving !== null && !byKey.has(moving.key)) {
            if (moving.by === 'pointer') endPress();
            setCarry(null);
        }
        if (linkingRef.current !== null && !byKey.has(linkingRef.current)) setLinking(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- when the document changes
    }, [byKey]);
    // A pointer carry that ends lets the drawing start where it starts again: the box scrolls by
    // what that moved the kept node, so nothing jumps under the pointer.
    const wasPointerCarry = useRef(false);
    useLayoutEffect(() => {
        const was = wasPointerCarry.current;
        wasPointerCarry.current = pointerCarry;
        if (pointerCarry || !was) return;
        const kept = anchorRef.current;
        setAnchor(null);
        const place = kept === null ? undefined : placeOf.get(kept.key);
        const el = box.current;
        if (kept === null || place === undefined || el === null) return;
        const z = zoomRef.current;
        const dx = (place.cx - kept.x) * z;
        const dy = (place.cy - kept.y) * z;
        if (dx !== 0 || dy !== 0) scrollTo({ x: el.scrollLeft + dx, y: el.scrollTop + dy });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- when a pointer carry ends
    }, [pointerCarry]);
    const guard = useRef<CarryEscapeGuard | null>(null);
    const armed = carry?.by === 'key' || linking !== null || pointerMoving || linkDrag !== null;
    useEffect(() => {
        if (!armed) return;
        guard.current ??= carryEscapeGuard(
            () => root.current,
            (event) => escapeTo.current(event),
        );
        const now = guard.current;
        now.arm();
        return () => now.disarm();
    }, [armed]);
    useEffect(() => {
        const timers = { refusal: refusalTimer, blur: blurTimer };
        return () => {
            clearTimeout(timers.refusal.current);
            clearTimeout(timers.blur.current);
        };
    }, []);

    // ---- Pan, wheel, minimap and print -----------------------------------------------------------

    const pan = useRef<{
        id: number;
        x: number;
        y: number;
        left: number;
        top: number;
        held: boolean;
    } | null>(null);
    const onBoxPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0 || event.pointerType === 'touch') return;
        if (event.target instanceof Element && event.target.closest(PAN_SKIP) !== null) return;
        const el = box.current!;
        pan.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            left: el.scrollLeft,
            top: el.scrollTop,
            held: false,
        };
    };
    const onBoxPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const now = pan.current;
        if (now === null || event.pointerId !== now.id) return;
        if ((event.buttons & 1) === 0) {
            pan.current = null;
            return;
        }
        const dx = event.clientX - now.x;
        const dy = event.clientY - now.y;
        if (!now.held) {
            if (Math.hypot(dx, dy) <= PAN_SLOP) return;
            now.held = true;
            box.current?.setPointerCapture?.(event.pointerId);
        }
        scrollTo({ x: now.left - dx, y: now.top - dy });
    };
    const onBoxPointerUp = () => {
        pan.current = null;
    };
    const latest = useRef({ setZoom, fitTo, zoom });
    useLayoutEffect(() => {
        latest.current = { setZoom, fitTo, zoom };
    });
    const showContent = !loading && error === null && drawn.nodes.length > 0;
    /** An editable graph with no node yet keeps the head's editing buttons over its empty state. */
    const emptyEditable = editable && !loading && error === null && drawn.nodes.length === 0;
    const boxShown = showContent && view === 'chart';
    /**
     * Whether the first fit is done: it waits for a box that is still there a task later, which
     * loading, an error, no nodes or the table (a phone's, or the Table choice) hold back.
     */
    const fitted = useRef(false);
    /** Where the box was scrolled when the table took its place, so Chart brings the view back. */
    const kept = useRef<{ x: number; y: number } | null>(null);
    useEffect(() => {
        if (!boxShown) {
            if (fitted.current) kept.current = scrollNow.current;
            return;
        }
        readScroll();
        if (fitted.current) {
            const back = kept.current;
            kept.current = null;
            if (back !== null) scrollTo(back);
            return;
        }
        if (!fit) return;
        // A box gone before the task runs (a phone's first render is wide) cancels the fit.
        const timer = setTimeout(() => {
            if (box.current === null) return;
            fitted.current = true;
            latest.current.fitTo();
        }, 0);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- when the box appears or goes
    }, [boxShown]);
    // Another layout moves every node, so the view is fitted again: now, or, while the table
    // holds the box's place, when Chart brings it back, the scroll kept for the old layout dropped.
    const fittedLayout = useRef(layoutName);
    useEffect(() => {
        if (fittedLayout.current === layoutName) return;
        fittedLayout.current = layoutName;
        if (box.current === null) {
            kept.current = null;
            fitted.current = false;
            return;
        }
        if (fit) latest.current.fitTo();
    }, [layoutName, fit]);
    useEffect(() => {
        const el = box.current;
        if (el === null) return;
        const wheel = (event: WheelEvent) => {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            const rect = el.getBoundingClientRect();
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientHeight : 1;
            latest.current.setZoom(zoomRef.current * Math.exp(-event.deltaY * unit * WHEEL_RATE), {
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
            });
        };
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, [boxShown]);

    const minimapScale = Math.min(
        160 / Math.max(layoutResult.width, 1),
        100 / Math.max(layoutResult.height, 1),
    );
    const onMinimap = (event: ReactMouseEvent<SVGSVGElement>) => {
        const target = event.currentTarget;
        const rect = target.getBoundingClientRect();
        const style = getComputedStyle(target);
        const at = {
            x: (event.clientX - rect.left - (parseFloat(style.paddingLeft) || 0)) / minimapScale,
            y: (event.clientY - rect.top - (parseFloat(style.paddingTop) || 0)) / minimapScale,
        };
        scrollTo({
            x: Math.max(0, at.x * zoomValue - scroll.width / 2),
            y: Math.max(0, at.y * zoomValue - scroll.height / 2),
        });
    };

    useEffect(() => {
        mountedRef.current = true;
        const el = root.current;
        if (el !== null) {
            const read = getComputedStyle(el).direction || el.closest('[dir]')?.getAttribute('dir');
            // Read once the graph is in the document, which a server cannot know.
            if (read === 'rtl') setDir('rtl');
        }
        /** A print fits the drawing to the page's width, and the view comes back after it. */
        let before: { zoom: number; x: number; y: number } | null = null;
        const beforePrint = () => {
            const b = box.current;
            before = { zoom: latest.current.zoom, x: b?.scrollLeft ?? 0, y: b?.scrollTop ?? 0 };
            latest.current.fitTo(undefined, root.current?.clientWidth ?? 640);
        };
        const afterPrint = () => {
            if (before === null) return;
            const back = before;
            before = null;
            if (back.zoom === zoomRef.current) {
                const b = box.current;
                if (b !== null) {
                    b.scrollLeft = back.x;
                    b.scrollTop = back.y;
                }
                return;
            }
            pendingScroll.current = { x: back.x, y: back.y };
            zoomRef.current = back.zoom;
            setZoomState(back.zoom);
        };
        window.addEventListener('beforeprint', beforePrint);
        window.addEventListener('afterprint', afterPrint);
        // The timers live in refs and change after mount: the cleanup reads them as they are then.
        const timers = { type: typeTimer, say: sayTimer, frame: scrollFrame };
        return () => {
            mountedRef.current = false;
            window.removeEventListener('beforeprint', beforePrint);
            window.removeEventListener('afterprint', afterPrint);
            clearTimeout(timers.type.current);
            clearTimeout(timers.say.current);
            timers.frame.current?.();
        };
    }, []);

    // ---- Drawing helpers -------------------------------------------------------------------------

    const onCard = surface === 'card';
    const canvasStyle: CSSProperties = {
        width: `${Math.ceil(layoutResult.width * zoomValue)}px`,
        height: `${Math.ceil(layoutResult.height * zoomValue)}px`,
    };
    const svgWidth = Math.ceil(layoutResult.width * zoomValue);
    const svgHeight = Math.ceil(layoutResult.height * zoomValue);
    const placeStyle = (place: GraphPlace): CSSProperties => ({
        left: `${place.x * zoomValue}px`,
        top: `${place.y * zoomValue}px`,
        width: `${place.width * zoomValue}px`,
        height: `${place.height * zoomValue}px`,
    });
    const innerStyle = (place: GraphPlace): CSSProperties => ({
        width: `${place.width}px`,
        height: `${place.height}px`,
        transform: zoomValue === 1 ? undefined : `scale(${zoomValue})`,
    });
    const nodeClass = (key: string) =>
        cn(
            T.TREE_DIAGRAM_PILL,
            (selectedKeys.includes(key) || pathNodes.has(key)) && T.TREE_DIAGRAM_NODE_SELECTED,
            (carry?.key === key || linkReach === key) && C.NETWORK_NODE_LIFTED,
        );
    const toggleGroup = (group: string) =>
        setHiddenGroups((now) =>
            now.includes(group) ? now.filter((g) => g !== group) : [...now, group],
        );
    /** "Other" hides, and shows again, every group past the fifth at once. */
    const otherHidden =
        otherGroups.length > 0 && otherGroups.every((group) => hiddenGroups.includes(group));
    const toggleOther = () =>
        setHiddenGroups((now) =>
            otherHidden
                ? now.filter((g) => !otherGroups.includes(g))
                : [...new Set([...now, ...otherGroups])],
        );
    const layoutOptions = [
        { value: 'free', label: labels.networkLayoutFree },
        { value: 'force', label: labels.networkLayoutForce },
        { value: 'layered', label: labels.networkLayoutLayered },
    ];
    /** Drawn at 1/zoom, so the arrowhead keeps its size on screen at every zoom, as the line does. */
    const arrowOf = (link: GraphLinkDrawing) =>
        link.arrowTip === null
            ? undefined
            : graphArrowPath(link.arrowTip, link.width, 1 / zoomValue);
    const lastNode = pathResult?.nodes[pathResult.nodes.length - 1];

    return (
        <div
            ref={root}
            {...rest}
            data-slot="network-graph"
            className={cn(C.NETWORK_GRAPH, 'relative', className)}
            onKeyDown={onRootKeyDown}
            onFocus={onRootFocus}
            onBlur={onRootBlur}
            onContextMenu={onRootContextMenu}
        >
            {viewChoice && showContent ? (
                <div data-slot="network-graph-view" className={C.NETWORK_VIEW_HEAD}>
                    <SegmentedChoice
                        value={view}
                        groupLabel={labels.chartViewLabel}
                        options={[
                            { value: 'chart', label: labels.chartShowChart },
                            { value: 'table', label: labels.chartShowTable },
                        ]}
                        onValueChange={(next) =>
                            setChosenView(next === 'table' ? 'table' : 'chart')
                        }
                    />
                </div>
            ) : null}
            {toolbar && (showContent ? boxShown : emptyEditable) ? (
                <div data-slot="network-graph-head" className={T.TREE_DIAGRAM_HEAD}>
                    <span className={T.TREE_DIAGRAM_TITLE_HEAD}>{label}</span>
                    {showContent ? (
                        <>
                            <SegmentedChoice
                                value={layoutName}
                                groupLabel={labels.networkLayout}
                                options={layoutOptions}
                                onValueChange={(next) => setLayoutName(next as GraphLayoutName)}
                            />
                            <SearchField
                                value={query}
                                onValueChange={writeQuery}
                                data-slot="network-graph-filter"
                                label={labels.networkFilter}
                                placeholder={labels.networkFilter}
                                className={T.TREE_DIAGRAM_FIND}
                            />
                            {filtering ? (
                                <span
                                    data-slot="network-graph-count"
                                    aria-hidden="true"
                                    className={T.TREE_DIAGRAM_COUNT}
                                >
                                    {hitsLine}
                                </span>
                            ) : null}
                            <span
                                data-slot="network-graph-neighbours"
                                className={C.NETWORK_NEIGHBOURS}
                            >
                                <Checkbox
                                    id={`${id}-neighbours`}
                                    value={neighbours}
                                    onValueChange={setNeighbours}
                                />
                                <label htmlFor={`${id}-neighbours`}>
                                    {labels.networkNeighbours}
                                </label>
                            </span>
                        </>
                    ) : null}
                    {editable ? (
                        <span data-slot="network-graph-edit" className={C.NETWORK_EDIT}>
                            <Button
                                variant="outline"
                                size="sm"
                                data-testid="network-graph-add"
                                onClick={() => openNameDialog({ mode: 'add', at: viewMiddle() })}
                            >
                                <PlusIcon />
                                {labels.networkAddNode}
                            </Button>
                            {history ? (
                                <>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        data-testid="network-graph-undo"
                                        aria-label={labels.networkUndo}
                                        disabled={!canUndo}
                                        onClick={undo}
                                    >
                                        <Undo2Icon />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        data-testid="network-graph-redo"
                                        aria-label={labels.networkRedo}
                                        disabled={!canRedo}
                                        onClick={redo}
                                    >
                                        <Undo2Icon className="-scale-x-100" />
                                    </Button>
                                </>
                            ) : null}
                        </span>
                    ) : null}
                    {around !== null ? (
                        <button
                            type="button"
                            data-slot="network-graph-show-all"
                            className={LEGEND_BUTTON}
                            onClick={() => setAround(null)}
                        >
                            {labels.networkAroundClear}
                        </button>
                    ) : null}
                    {groups.length > 0 ? (
                        <div
                            role="group"
                            data-slot="network-graph-legend"
                            aria-label={labels.networkGroups}
                            className={C.NETWORK_LEGEND}
                        >
                            {groups.slice(0, GRAPH_GROUP_ROLES).map((group) => (
                                <button
                                    key={group}
                                    type="button"
                                    data-slot="network-graph-group"
                                    data-group={group}
                                    aria-pressed={hiddenGroups.includes(group) ? 'false' : 'true'}
                                    className={LEGEND_BUTTON}
                                    onClick={() => toggleGroup(group)}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            groupDotClass(group),
                                            hiddenGroups.includes(group) && C.NETWORK_LEGEND_OFF,
                                        )}
                                        style={groupDotStyle(group)}
                                    />
                                    {group}
                                </button>
                            ))}
                            {otherGroups.length > 0 ? (
                                <button
                                    type="button"
                                    data-slot="network-graph-group"
                                    data-group=""
                                    aria-pressed={otherHidden ? 'false' : 'true'}
                                    className={LEGEND_BUTTON}
                                    onClick={toggleOther}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            groupDotClass(otherGroups[0]),
                                            otherHidden && C.NETWORK_LEGEND_OFF,
                                        )}
                                    />
                                    {labels.chartOther}
                                </button>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            ) : null}

            {loading ? (
                <div
                    data-slot="network-graph-loading"
                    role="group"
                    aria-busy="true"
                    aria-label={labels.chartLoading}
                >
                    <Skeleton shape="block" className={C.NETWORK_LOADING} />
                </div>
            ) : error !== null ? (
                <div data-slot="network-graph-error" className={C.NETWORK_ERROR}>
                    <p role="alert" className={C.NETWORK_ERROR_TEXT}>
                        {error}
                    </p>
                    {onRetry ? (
                        <button
                            type="button"
                            data-slot="network-graph-retry"
                            className={C.NETWORK_RETRY}
                            onClick={() => onRetry()}
                        >
                            {labels.statTileRetry}
                        </button>
                    ) : null}
                </div>
            ) : drawn.nodes.length === 0 ? (
                <div data-slot="network-graph-empty" className={C.NETWORK_EMPTY}>
                    {/* Nothing (`false`, `null`, blank text) draws the fallback. */}
                    {hasContent(empty) ? empty : <EmptyState title={labels.chartEmptyTitle} />}
                </div>
            ) : view === 'chart' ? (
                <div className={T.TREE_DIAGRAM_WRAP}>
                    <div
                        ref={box}
                        dir="ltr"
                        data-slot="network-graph-box"
                        className={T.TREE_DIAGRAM_BOX}
                        onScroll={onScroll}
                        onPointerDown={onBoxPointerDown}
                        onPointerMove={onBoxPointerMove}
                        onPointerUp={onBoxPointerUp}
                        onPointerCancel={onBoxPointerUp}
                        onDoubleClick={onBoxDoubleClick}
                    >
                        <div
                            ref={canvas}
                            role="group"
                            data-slot="network-graph-canvas"
                            dir={dir}
                            aria-label={label}
                            aria-describedby={`${id}-summary`}
                            className={T.TREE_DIAGRAM_CANVAS}
                            style={canvasStyle}
                        >
                            <svg
                                aria-hidden="true"
                                className={C.NETWORK_LINKS}
                                width={svgWidth}
                                height={svgHeight}
                                viewBox={`0 0 ${svgWidth / zoomValue} ${svgHeight / zoomValue}`}
                                preserveAspectRatio="xMinYMin meet"
                            >
                                {shownLinks.map((link) => (
                                    <Fragment key={link.key}>
                                        <path
                                            data-slot="network-graph-link"
                                            data-edge={link.key}
                                            d={link.d}
                                            strokeWidth={link.width}
                                            className={C.NETWORK_LINK}
                                        />
                                        {link.arrowTip ? (
                                            <path d={arrowOf(link)} className={C.NETWORK_ARROW} />
                                        ) : null}
                                    </Fragment>
                                ))}
                                {shownLinks.map((link) =>
                                    pathEdges.has(link.key) ? (
                                        <Fragment key={`path-${link.key}`}>
                                            <path
                                                data-slot="network-graph-path"
                                                data-edge={link.key}
                                                d={link.d}
                                                className={C.NETWORK_PATH}
                                            />
                                            {link.arrowTip ? (
                                                <path
                                                    d={arrowOf(link)}
                                                    className={C.NETWORK_PATH_ARROW}
                                                />
                                            ) : null}
                                        </Fragment>
                                    ) : null,
                                )}
                                {linkPreview !== null ? (
                                    <path
                                        data-slot="network-graph-link-preview"
                                        d={linkPreview}
                                        className={C.NETWORK_PATH}
                                    />
                                ) : null}
                                {editable
                                    ? shownLinks.map((link) => (
                                          <path
                                              key={`hit-${link.key}`}
                                              data-slot="network-graph-link-hit"
                                              data-graph-link={link.key}
                                              d={link.d}
                                              className={C.NETWORK_LINK_HIT}
                                              onClick={(event) => onLinkClick(event, link.key)}
                                          />
                                      ))
                                    : null}
                                {shownLinks.map((link) => {
                                    const text = edgeLabel.get(link.key);
                                    if (!text) return null;
                                    return (
                                        <g
                                            key={`label-${link.key}`}
                                            data-slot="network-graph-link-label"
                                        >
                                            <rect
                                                x={link.labelAt.x - plateWidth(text) / 2}
                                                y={link.labelAt.y - 8}
                                                width={plateWidth(text)}
                                                height="16"
                                                rx="4"
                                                className={
                                                    onCard
                                                        ? C.NETWORK_LINK_PLATE_CARD
                                                        : C.NETWORK_LINK_PLATE
                                                }
                                            />
                                            <text
                                                x={link.labelAt.x}
                                                y={link.labelAt.y + 4}
                                                textAnchor="middle"
                                                className={C.NETWORK_LINK_LABEL}
                                            >
                                                {text}
                                            </text>
                                        </g>
                                    );
                                })}
                            </svg>
                            {drawnPlaces.map((place) => {
                                const node = byKey.get(place.key)!;
                                return (
                                    <div
                                        key={place.key}
                                        ref={(el) => {
                                            if (el) nodeEls.current.set(place.key, el);
                                            else nodeEls.current.delete(place.key);
                                        }}
                                        role="button"
                                        data-slot="network-graph-node"
                                        data-graph-key={place.key}
                                        data-path={pathNodes.has(place.key) ? '' : undefined}
                                        tabIndex={place.key === entry ? 0 : -1}
                                        aria-label={names.get(place.key)}
                                        aria-pressed={
                                            selection === 'none'
                                                ? undefined
                                                : selectedKeys.includes(place.key)
                                                  ? 'true'
                                                  : 'false'
                                        }
                                        className={nodeClass(place.key)}
                                        style={placeStyle(place)}
                                        onClick={(event) => {
                                            if (dragged.current) return;
                                            setLastFocused(place.key);
                                            press(place.key, event.ctrlKey || event.metaKey);
                                        }}
                                        onPointerDown={(event) =>
                                            onNodePointerDown(event, place.key)
                                        }
                                        onPointerMove={onNodePointerMove}
                                        onPointerUp={onNodePointerUp}
                                        onPointerCancel={onNodePointerCancel}
                                    >
                                        <span
                                            data-slot="network-graph-node-content"
                                            className={T.TREE_DIAGRAM_PILL_INNER}
                                            style={innerStyle(place)}
                                        >
                                            {node.group ? (
                                                <span
                                                    aria-hidden="true"
                                                    data-slot="network-graph-dot"
                                                    className={groupDotClass(node.group)}
                                                    style={groupDotStyle(node.group)}
                                                />
                                            ) : null}
                                            <span className={T.TREE_DIAGRAM_TITLE}>
                                                {marks(node.label).map((part, at) =>
                                                    part.hit ? (
                                                        <mark
                                                            key={at}
                                                            className={T.TREE_DIAGRAM_HIT}
                                                        >
                                                            {part.text}
                                                        </mark>
                                                    ) : (
                                                        <Fragment key={at}>{part.text}</Fragment>
                                                    ),
                                                )}
                                            </span>
                                        </span>
                                        {pathResult && pathResult.nodes[0] === place.key ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="network-graph-from"
                                                className={C.NETWORK_BADGE}
                                            >
                                                {labels.networkFrom}
                                            </span>
                                        ) : pathResult &&
                                          pathResult.nodes.length > 1 &&
                                          lastNode === place.key ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="network-graph-to"
                                                className={C.NETWORK_BADGE}
                                            >
                                                {labels.networkTo}
                                            </span>
                                        ) : null}
                                        {editable &&
                                        (carry?.key === place.key ||
                                            current.positions?.[place.key]?.pinned === true) ? (
                                            <PinIcon
                                                data-slot="network-graph-pin"
                                                className={C.NETWORK_NODE_PIN}
                                            />
                                        ) : null}
                                        {dotKey === place.key ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="network-graph-end-dot"
                                                className={C.NETWORK_NODE_END_DOT}
                                                onPointerDown={(event) =>
                                                    onDotPointerDown(event, place.key)
                                                }
                                                onPointerMove={onDotPointerMove}
                                                onPointerUp={onDotPointerUp}
                                                onPointerCancel={() => setLinkDrag(null)}
                                                onClick={(event) => event.stopPropagation()}
                                            />
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    {toolbar ? (
                        <div
                            data-slot="network-graph-zoom"
                            className={cn(
                                T.TREE_DIAGRAM_ZOOM_PLATE,
                                onCard && T.TREE_DIAGRAM_ON_CARD,
                                C.NETWORK_PRINT_HIDDEN,
                            )}
                        >
                            <button
                                type="button"
                                data-slot="network-graph-zoom-in"
                                aria-label={labels.locationMapZoomIn}
                                aria-disabled={
                                    zoomValue >= TREE_DIAGRAM_ZOOM_MAX ? 'true' : undefined
                                }
                                className={T.TREE_DIAGRAM_ZOOM}
                                onClick={() => {
                                    if (zoomValue < TREE_DIAGRAM_ZOOM_MAX)
                                        setZoom(zoomValue + TREE_DIAGRAM_ZOOM_STEP);
                                }}
                            >
                                <PlusIcon />
                            </button>
                            <button
                                type="button"
                                data-slot="network-graph-zoom-out"
                                aria-label={labels.locationMapZoomOut}
                                aria-disabled={
                                    zoomValue <= TREE_DIAGRAM_ZOOM_MIN ? 'true' : undefined
                                }
                                className={T.TREE_DIAGRAM_ZOOM}
                                onClick={() => {
                                    if (zoomValue > TREE_DIAGRAM_ZOOM_MIN)
                                        setZoom(zoomValue - TREE_DIAGRAM_ZOOM_STEP);
                                }}
                            >
                                <MinusIcon />
                            </button>
                            <button
                                type="button"
                                data-slot="network-graph-fit"
                                aria-label={labels.treeDiagramFit}
                                title={formatLabel(labels.treeDiagramZoom, {
                                    percent: Math.round(zoomValue * 100),
                                })}
                                className={T.TREE_DIAGRAM_ZOOM}
                                onClick={() => fitTo()}
                            >
                                <LocateIcon />
                            </button>
                        </div>
                    ) : null}
                    {minimap ? (
                        <svg
                            role="img"
                            data-slot="network-graph-minimap"
                            aria-label={labels.networkMinimap}
                            className={cn(
                                T.TREE_DIAGRAM_MINIMAP,
                                onCard && T.TREE_DIAGRAM_ON_CARD,
                                C.NETWORK_PRINT_HIDDEN,
                            )}
                            width={Math.ceil(layoutResult.width * minimapScale)}
                            height={Math.ceil(layoutResult.height * minimapScale)}
                            onClick={onMinimap}
                        >
                            {shownPlaces.map((place) => (
                                <rect
                                    key={place.key}
                                    x={place.x * minimapScale}
                                    y={place.y * minimapScale}
                                    width={place.width * minimapScale}
                                    height={place.height * minimapScale}
                                    className={T.TREE_DIAGRAM_MINIMAP_NODE}
                                />
                            ))}
                            <rect
                                x={(scroll.x / zoomValue) * minimapScale}
                                y={(scroll.y / zoomValue) * minimapScale}
                                width={(scroll.width / zoomValue) * minimapScale}
                                height={(scroll.height / zoomValue) * minimapScale}
                                className={T.TREE_DIAGRAM_MINIMAP_VIEW}
                            />
                        </svg>
                    ) : null}
                </div>
            ) : null}

            {picking !== null ? (
                <div
                    data-slot="network-graph-hint"
                    className={cn(T.TREE_DIAGRAM_HINT, C.NETWORK_PRINT_HIDDEN)}
                >
                    <span className={T.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        <Keycap keys={['Enter']} />
                        <Keycap keys={['Esc']} />
                        {labels.networkPathHint}
                    </span>
                </div>
            ) : carry?.by === 'key' ? (
                <div
                    data-slot="network-graph-hint"
                    className={cn(T.TREE_DIAGRAM_HINT, C.NETWORK_PRINT_HIDDEN)}
                >
                    <span className={T.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        <Keycap keys={['Esc']} />
                        {labels.networkMoveHint}
                    </span>
                </div>
            ) : linking !== null ? (
                <div
                    data-slot="network-graph-hint"
                    className={cn(T.TREE_DIAGRAM_HINT, C.NETWORK_PRINT_HIDDEN)}
                >
                    <span className={T.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        <Keycap keys={['Enter']} />
                        <Keycap keys={['Esc']} />
                        {labels.networkLinkHint}
                    </span>
                </div>
            ) : null}
            {refusal !== null ? (
                <p
                    data-slot="network-graph-refusal"
                    aria-hidden="true"
                    className={T.TREE_DIAGRAM_REFUSAL}
                >
                    {refusal}
                </p>
            ) : null}
            <span id={`${id}-summary`} className="sr-only">
                {summary}
            </span>
            {drawn.nodes.length > 0 ? (
                <div
                    data-slot="network-graph-table"
                    className={view === 'table' && showContent ? undefined : C.NETWORK_TABLE_HIDDEN}
                >
                    <Table>
                        <TableCaption>
                            {formatLabel(labels.chartTableCaption, { label })}
                        </TableCaption>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{labels.networkTableNode}</TableHead>
                                <TableHead>{labels.networkTableGroup}</TableHead>
                                <TableHead>{labels.networkLinks}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {tableRows.map((row) => (
                                <TableRow key={row.key}>
                                    <TableCell>{row.label}</TableCell>
                                    <TableCell>{row.group}</TableCell>
                                    <TableCell>{row.links}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : null}
            <span
                data-slot="network-graph-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {announcement || hitsLine}
            </span>
            <RowActionsMenu
                open={menuOpen}
                onOpenChange={(open) => {
                    setMenuOpen(open);
                    // "Move" lifts only on the focus the closing menu hands back, never later.
                    if (!open) setTimeout(() => (liftOnFocus.current = null), LIFT_ON_FOCUS_MS);
                }}
                point={menuPoint}
                onPointChange={setMenuPoint}
                kebab={false}
                // eslint-disable-next-line react-hooks/refs -- the rows' handlers read the latest state when a person chooses one, in an event; nothing reads it in render
                actions={menuActions()}
                menuLabel={menuLabel}
                returnFocus={returnFocus}
                dir={dir}
            />
            {editable ? (
                <Dialog
                    open={nameDialog !== null}
                    onOpenChange={(open) => {
                        if (!open) setNameDialog(null);
                    }}
                    size="sm"
                    initialFocus="first-field"
                    title={
                        nameDialog?.mode === 'rename' ? labels.networkRename : labels.networkAddNode
                    }
                    onCloseAutoFocus={onNameClosed}
                    footer={
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setNameDialog(null)}
                            >
                                {labels.cancel}
                            </Button>
                            <Button
                                type="button"
                                data-testid="network-graph-name-save"
                                disabledReason={
                                    nameDraft.trim() === '' ? labels.networkNameMissing : undefined
                                }
                                onClick={saveName}
                            >
                                {nameDialog?.mode === 'rename'
                                    ? labels.networkRename
                                    : labels.networkAddNode}
                            </Button>
                        </>
                    }
                >
                    <form
                        data-slot="network-graph-name"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveName();
                        }}
                    >
                        <FormField label={labels.networkNodeName}>
                            {({ id: fieldId, describedBy }) => (
                                <Input
                                    id={fieldId}
                                    value={nameDraft}
                                    aria-describedby={describedBy}
                                    onValueChange={(next) => setNameDraft(String(next))}
                                />
                            )}
                        </FormField>
                    </form>
                </Dialog>
            ) : null}
        </div>
    );
}
