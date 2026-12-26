<script setup lang="ts">
import {
    GRAPH_GROUP_ROLES,
    NETWORK_GRAPH_LABELS,
    TREE_DIAGRAM_MARGIN,
    TREE_DIAGRAM_VIRTUAL_ABOVE,
    TREE_DIAGRAM_ZOOM_MAX,
    TREE_DIAGRAM_ZOOM_MIN,
    TREE_DIAGRAM_ZOOM_STEP,
    formatLabel,
    graphAdjacency,
    graphArrowDirection,
    graphArrowPath,
    graphCentres,
    graphDraw,
    graphDrawn,
    graphFilter,
    graphFit,
    graphGroupRole,
    graphGroups,
    graphLoadReport,
    graphNearest,
    graphPath,
    graphReadingOrder,
    graphReportEmpty,
    treeDiagramClampZoom,
    treeDiagramMarks,
    treeDiagramReveal,
    treeDiagramZoomAt,
    type GraphLayoutName,
    type GraphLoadReport,
    type GraphNode,
    type GraphPlace,
} from '@noix-dev/brix-core';
import type { VNodeChild } from 'vue';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
} from 'vue';
import { LEGEND_BUTTON } from '../../lib/chartReadout';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useBreakpoint } from '../../lib/useBreakpoint';
import Checkbox from '../checkbox/Checkbox.vue';
import EmptyState from '../empty-state/EmptyState.vue';
import Skeleton from '../empty-state/Skeleton.vue';
import { LocateIcon, MinusIcon, PlusIcon } from '../icon';
import Keycap from '../keycap/Keycap.vue';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import SearchField from '../search-field/SearchField.vue';
import SegmentedChoice from '../segmented-choice/SegmentedChoice.vue';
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
import type { NetworkGraphProps } from './props';

/**
 * A network of free nodes and links, read: a parts map, who works with whom, what feeds what. The
 * graph is one `GraphDocument` (`modelValue`), drawn on the tree diagram's canvas: every node is a pill with
 * its group's dot (five groups and "Other"), every link a straight line (bowed apart where two
 * nodes share several, an arrowhead when directed, 1.5, 2.5 or 4px by weight). The layout is a
 * model: `free` (the default) draws every stored position and places the rest by core's seeded
 * force layout; `force` and `layered` lay every node out again, keeping the pinned ones. The same
 * places are drawn on a server as in the page. The graph reads the document and never writes it.
 *
 * ROLES. The canvas is a `group` named by `label` and described by its summary; every node is a
 * `button` (`aria-pressed` while it can be selected) named by its label, its group, its count of
 * links and the nodes it links to, with a roving tab stop. A visually hidden table after the canvas
 * holds every node with its group and links; `table="toggle"` adds a Chart and Table choice that
 * draws it in the canvas's place. Under `md` (a phone) the table is drawn and the canvas waits
 * behind that choice.
 *
 * THE KEYBOARD. An arrow goes to the nearest node whose centre lies within 45 degrees of it (left
 * and right in the reading direction) and does nothing when none does; Home and End go to the first
 * and last node in reading order; a printable key is type-ahead over the names; Enter or Space
 * selects the node and calls `node-press`, once however long it is held. Shift+F10 or the
 * ContextMenu key opens the node's menu: "Go to a neighbour" (a submenu of its neighbours), "Path
 * from here…" and "Show its neighbours". `+` or `=` and `-` zoom while no type-ahead runs, and take
 * their place in a running prefix, as Space does. Alt, Ctrl or Meta with an arrow, Home or End are
 * the browser's.
 *
 * PATHS. "Path from here…" waits for the other end: the arrows move, Enter chooses, Escape cancels.
 * The fewest-links path (`pathBy="weight"`: the lightest) is drawn in `--primary` with its nodes
 * ringed and its ends badged From and To, and a polite line says its steps, or that there is none.
 *
 * THE FILTER hides every node whose name does not hold the query, its hits underlined; with "And
 * their neighbours" (on) their neighbours stay. "Show its neighbours" shows one node and its
 * neighbours by its key, whatever the query, until "Show every node" or a new query, and only while
 * the document holds that node. The node stays drawn while its own group is hidden; a neighbour in a hidden
 * group does not. The legend's toggles hide a group, and "Other" every group past the fifth.
 *
 * THE VIEW. The zoom plate, Ctrl with the wheel, a drag on the empty canvas, Fit, the minimap
 * (`minimap`) and, above 200 nodes, only the nodes in view drawn: the tree diagram's.
 *
 * @slot empty - - What a graph with no nodes draws.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<NetworkGraphProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        layout: undefined,
        orientation: 'down',
        seed: 1,
        selected: undefined,
        selection: 'single',
        path: undefined,
        pathBy: 'links',
        query: undefined,
        minimap: false,
        toolbar: true,
        table: 'hidden',
        fit: true,
        surface: 'page',
        loading: false,
        error: null,
    },
);

const emit = defineEmits<{
    /** Enter or Space on a node, or a press on it. */
    (e: 'node-press', node: GraphNode): void;
    /** The selection changed. */
    (e: 'update:selected', value: string[]): void;
    /** The drawn path changed: its two ends, or `null`. */
    (e: 'update:path', value: [string, string] | null): void;
    /** The filter's text changed. */
    (e: 'update:query', value: string): void;
    /** The head's layout choice changed. */
    (e: 'update:layout', value: GraphLayoutName): void;
    /** The document holds what is drawn nowhere: a missing end or a duplicate key. */
    (e: 'load-report', report: GraphLoadReport): void;
    /** Try again on the error line. */
    (e: 'retry'): void;
}>();

defineSlots<{ empty?: () => VNodeChild }>();

const attrs = useAttrs();
const labels = useFamilyLabels(NETWORK_GRAPH_LABELS);
const listened = useListened();
const id = useId();

// ---- The models ----------------------------------------------------------------------------------

const ownSelected = shallowRef<string[]>([]);
const selectedKeys = computed(() => props.selected ?? ownSelected.value);
function writeSelected(keys: string[]): void {
    ownSelected.value = keys;
    emit('update:selected', keys);
}
const ownPath = shallowRef<[string, string] | null>(null);
const pathEnds = computed(() => (props.path === undefined ? ownPath.value : props.path));
function writePath(ends: [string, string] | null): void {
    ownPath.value = ends;
    emit('update:path', ends);
}
const ownQuery = ref('');
const query = computed({
    get: () => props.query ?? ownQuery.value,
    set: (value: string) => {
        ownQuery.value = value;
        emit('update:query', value);
    },
});
const ownLayout = ref<GraphLayoutName>('free');
const layoutName = computed({
    get: () => props.layout ?? ownLayout.value,
    set: (value: GraphLayoutName) => {
        ownLayout.value = value;
        emit('update:layout', value);
    },
});
const neighbours = ref(true);
const hiddenGroups = shallowRef<string[]>([]);
/** The node "Show its neighbours" shows with its neighbours, by its key, or `null`. */
const aroundChosen = ref<string | null>(null);
watch(query, () => (aroundChosen.value = null));

/** A phone draws the table, and the canvas behind the Chart and Table choice (N-12). */
const wide = useBreakpoint('md', { initial: true });
const chosenView = ref<'chart' | 'table' | null>(null);
const view = computed(() => chosenView.value ?? (wide.value ? 'chart' : 'table'));
const viewChoice = computed(() => props.table === 'toggle' || !wide.value);

// ---- The drawing -----------------------------------------------------------------------------------

const drawn = computed(() => graphDrawn(props.modelValue));
const byKey = computed(() => new Map(drawn.value.nodes.map((node) => [node.key, node])));
/** The chosen node, while the document still holds it: a document without it shows every node. */
const around = computed(() =>
    aroundChosen.value !== null && byKey.value.has(aroundChosen.value) ? aroundChosen.value : null,
);
const edgeLabel = computed(
    () => new Map(drawn.value.edges.map((edge) => [edge.key, edge.label ?? ''])),
);
const groups = computed(() => graphGroups(drawn.value.nodes));
/** The legend: the first five groups, then "Other" for every group past them. */
const otherGroups = computed(() => groups.value.slice(GRAPH_GROUP_ROLES));
const adjacency = computed(() => graphAdjacency(drawn.value.edges));
const dir = ref<'ltr' | 'rtl'>('ltr');
// The layout runs once per document and choice; the reading direction only mirrors its result.
const centresOf = computed(() =>
    graphCentres(drawn.value.nodes, drawn.value.edges, {
        positions: props.modelValue.positions,
        layout: layoutName.value,
        orientation: props.orientation,
        seed: props.seed,
    }),
);
const layoutResult = computed(() =>
    graphDraw(drawn.value.nodes, drawn.value.edges, centresOf.value, { dir: dir.value }),
);
const filter = computed(() =>
    graphFilter(drawn.value.nodes, drawn.value.edges, query.value, {
        neighbours: neighbours.value,
        hiddenGroups: hiddenGroups.value,
        around: around.value,
    }),
);
const filtering = computed(() => around.value === null && query.value.trim() !== '');
const shownPlaces = computed(() =>
    layoutResult.value.places.filter((place) => filter.value.shown.has(place.key)),
);
const shownLinks = computed(() =>
    layoutResult.value.links.filter(
        (link) => filter.value.shown.has(link.from) && filter.value.shown.has(link.to),
    ),
);
const placeOf = computed(
    () => new Map(layoutResult.value.places.map((place) => [place.key, place])),
);
/** The shown nodes' centres in logical coordinates, which the arrows and reading order walk. */
const centres = computed(() =>
    shownPlaces.value.map((place) => ({
        key: place.key,
        x: dir.value === 'rtl' ? layoutResult.value.width - place.cx : place.cx,
        y: place.cy,
    })),
);
const readingOrder = computed(() => graphReadingOrder(centres.value));

const pathResult = computed(() => {
    const ends = pathEnds.value;
    if (ends === null || !byKey.value.has(ends[0]) || !byKey.value.has(ends[1])) return null;
    return graphPath(drawn.value.edges, ends[0], ends[1], props.pathBy);
});
const pathNodes = computed(() => new Set(pathResult.value?.nodes ?? []));
const pathEdges = computed(() => new Set(pathResult.value?.edges ?? []));

function labelOf(key: string): string {
    return byKey.value.get(key)?.label ?? key;
}
function neighboursOf(key: string): string[] {
    return adjacency.value.get(key) ?? [];
}
/** A node's name: its links counted as its neighbours are, loops and parallel links left out. */
function nameOf(node: GraphNode): string {
    const links = neighboursOf(node.key).length;
    const text = labels.value;
    const base =
        node.group === undefined || node.group === ''
            ? formatLabel(text.networkNodeNoGroup, { label: node.label, count: links })
            : formatLabel(text.networkNode, { label: node.label, group: node.group, count: links });
    const near = neighboursOf(node.key).map(labelOf);
    return near.length === 0
        ? base
        : formatLabel(text.networkNodeLinks, { node: base, labels: near.join(', ') });
}
const names = computed(() => new Map(drawn.value.nodes.map((node) => [node.key, nameOf(node)])));
const tableRows = computed(() =>
    drawn.value.nodes.map((node) => ({
        key: node.key,
        label: node.label,
        group: node.group ?? '',
        links: neighboursOf(node.key).map(labelOf).join(', '),
    })),
);
const summary = computed(() =>
    formatLabel(labels.value.networkSummary, {
        nodes: drawn.value.nodes.length,
        links: drawn.value.edges.length,
    }),
);
/** A group's dot: its series role as the fill, or Other's hollow ring past five groups. */
function groupDotStyle(group: string | undefined): Record<string, string> | undefined {
    const role = graphGroupRole(groups.value, group);
    return role === null ? undefined : { backgroundColor: `var(${role})` };
}
function groupDotClass(group: string | undefined): string {
    return cn(
        C.NETWORK_NODE_DOT,
        graphGroupRole(groups.value, group) === null && STATUS_DOT_HOLLOW,
    );
}
function marks(text: string) {
    return treeDiagramMarks(text, filtering.value ? query.value : '');
}
function plateWidth(text: string): number {
    // Core's estimate of a line's width in characters, never a measurement, so a server agrees.
    return Math.ceil(text.length * 6.2) + 10;
}

// ---- The load report -----------------------------------------------------------------------------

function report(): void {
    const found = graphLoadReport(props.modelValue);
    if (!graphReportEmpty(found)) emit('load-report', found);
}
watch(
    () => props.modelValue,
    () => report(),
);

// ---- The view ------------------------------------------------------------------------------------

const root = shallowRef<HTMLElement | null>(null);
const box = shallowRef<HTMLElement | null>(null);
const zoom = ref(1);
const zoomValue = computed(() => treeDiagramClampZoom(zoom.value));
const scroll = ref({ x: 0, y: 0, width: 1200, height: 800 });
/** Cancels the frame (or, without frames, the timer) that reads the box next, while one waits. */
let scrollFrame: (() => void) | null = null;
/** A scroll event reads the box once per frame, however many the browser sends. */
function onScroll(): void {
    if (scrollFrame !== null) return;
    const done = () => {
        scrollFrame = null;
        readScroll();
    };
    if (typeof requestAnimationFrame === 'function') {
        const frame = requestAnimationFrame(done);
        scrollFrame = () => cancelAnimationFrame(frame);
    } else {
        const timer = setTimeout(done, 16);
        scrollFrame = () => clearTimeout(timer);
    }
}
function readScroll(): void {
    const el = box.value;
    if (el === null) return;
    scroll.value = {
        x: el.scrollLeft,
        y: el.scrollTop,
        width: el.clientWidth || 1200,
        height: el.clientHeight || 800,
    };
}
function scrollTo(to: { x: number; y: number }): void {
    const el = box.value;
    if (el === null) return;
    el.scrollLeft = to.x;
    el.scrollTop = to.y;
    readScroll();
}
function setZoom(to: number, at?: { x: number; y: number }): void {
    const from = zoomValue.value;
    const next = treeDiagramClampZoom(to);
    if (next === from) return;
    const el = box.value;
    const point = at ?? { x: (el?.clientWidth ?? 0) / 2, y: (el?.clientHeight ?? 0) / 2 };
    const target = treeDiagramZoomAt({ x: scroll.value.x, y: scroll.value.y }, point, from, next);
    zoom.value = next;
    void nextTick(() => scrollTo(target));
}
function zoomStep(by: 1 | -1): void {
    const next = treeDiagramClampZoom(zoomValue.value + by * TREE_DIAGRAM_ZOOM_STEP);
    if (next === zoomValue.value) return;
    setZoom(next);
    say(formatLabel(labels.value.treeDiagramZoom, { percent: Math.round(next * 100) }));
}
function fitTo(keys?: string[], width?: number): void {
    const el = box.value;
    if (el === null) return;
    const view = graphFit(
        shownPlaces.value,
        { width: width ?? el.clientWidth, height: width === undefined ? el.clientHeight : 1e6 },
        keys,
    );
    zoom.value = view.zoom;
    void nextTick(() => scrollTo({ x: view.x, y: view.y }));
}
function reveal(key: string): void {
    const place = placeOf.value.get(key);
    const el = box.value;
    if (place === undefined || el === null) return;
    const to = treeDiagramReveal(
        place,
        { x: el.scrollLeft, y: el.scrollTop },
        { width: el.clientWidth, height: el.clientHeight },
        zoomValue.value,
        TREE_DIAGRAM_MARGIN,
    );
    if (to.x !== el.scrollLeft || to.y !== el.scrollTop) scrollTo(to);
}

/** Above 200 shown nodes only those in view, the tab stop and the focused one are drawn. */
const drawnPlaces = computed<GraphPlace[]>(() => {
    const places = shownPlaces.value;
    if (places.length <= TREE_DIAGRAM_VIRTUAL_ABOVE) return places;
    const z = zoomValue.value;
    const m = TREE_DIAGRAM_MARGIN * 4;
    const left = scroll.value.x / z - m;
    const top = scroll.value.y / z - m;
    const right = (scroll.value.x + scroll.value.width) / z + m;
    const bottom = (scroll.value.y + scroll.value.height) / z + m;
    return places.filter(
        (p) =>
            p.key === entry.value ||
            (p.x < right && p.x + p.width > left && p.y < bottom && p.y + p.height > top),
    );
});

const minimapScale = computed(() =>
    Math.min(
        160 / Math.max(layoutResult.value.width, 1),
        100 / Math.max(layoutResult.value.height, 1),
    ),
);
function onMinimap(event: MouseEvent): void {
    const target = event.currentTarget as SVGElement;
    const rect = target.getBoundingClientRect();
    const style = getComputedStyle(target);
    const s = minimapScale.value;
    const z = zoomValue.value;
    const at = {
        x: (event.clientX - rect.left - (parseFloat(style.paddingLeft) || 0)) / s,
        y: (event.clientY - rect.top - (parseFloat(style.paddingTop) || 0)) / s,
    };
    scrollTo({
        x: Math.max(0, at.x * z - scroll.value.width / 2),
        y: Math.max(0, at.y * z - scroll.value.height / 2),
    });
}

// A drag on the empty canvas pans; Ctrl or Meta with the wheel zooms about the pointer.
let pan: { id: number; x: number; y: number; left: number; top: number; held: boolean } | null =
    null;
const PAN_SKIP = '[data-graph-key], button, a, input, [tabindex]';
function onBoxPointerdown(event: PointerEvent): void {
    if (event.button !== 0 || event.pointerType === 'touch') return;
    if (event.target instanceof Element && event.target.closest(PAN_SKIP) !== null) return;
    const el = box.value!;
    pan = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        left: el.scrollLeft,
        top: el.scrollTop,
        held: false,
    };
}
function onBoxPointermove(event: PointerEvent): void {
    if (pan === null || event.pointerId !== pan.id) return;
    if ((event.buttons & 1) === 0) {
        pan = null;
        return;
    }
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (!pan.held) {
        if (Math.hypot(dx, dy) <= 3) return;
        pan.held = true;
        box.value?.setPointerCapture?.(event.pointerId);
    }
    scrollTo({ x: pan.left - dx, y: pan.top - dy });
}
function onBoxPointerup(): void {
    pan = null;
}
function onWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const rect = box.value!.getBoundingClientRect();
    const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? (box.value?.clientHeight ?? 800) : 1;
    setZoom(zoomValue.value * Math.exp(-event.deltaY * unit * 0.002), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
    });
}

/** A print fits the drawing to the page's width, and the view comes back after it. */
let beforePrint: { zoom: number; x: number; y: number } | null = null;
function onBeforeprint(): void {
    beforePrint = { zoom: zoom.value, x: scroll.value.x, y: scroll.value.y };
    fitTo(undefined, root.value?.clientWidth ?? 640);
}
function onAfterprint(): void {
    if (beforePrint === null) return;
    const back = beforePrint;
    beforePrint = null;
    zoom.value = back.zoom;
    void nextTick(() => scrollTo({ x: back.x, y: back.y }));
}

/**
 * Whether the first fit is done: it waits for a box that is still there a tick later, which
 * loading, an error, no nodes or the table (a phone's, or the Table choice) hold back.
 */
let fitted = false;
/** Where the box was scrolled when the table took its place, so Chart brings the view back. */
let kept: { x: number; y: number } | null = null;
watch(box, (el) => {
    if (el === null) {
        if (fitted) kept = { x: scroll.value.x, y: scroll.value.y };
        return;
    }
    readScroll();
    if (fitted) {
        const back = kept;
        kept = null;
        if (back !== null) void nextTick(() => scrollTo(back));
        return;
    }
    if (!props.fit) return;
    void nextTick(() => {
        if (fitted || box.value === null) return;
        fitted = true;
        fitTo();
    });
});
// Another layout moves every node, so the view is fitted again: now, or, while the table holds
// the box's place, when Chart brings it back, the scroll kept for the old layout dropped.
watch(layoutName, () => {
    if (box.value === null) {
        kept = null;
        fitted = false;
        return;
    }
    if (props.fit) void nextTick(() => fitTo());
});
onMounted(() => {
    const el = root.value;
    if (el !== null) {
        const read = getComputedStyle(el).direction || el.closest('[dir]')?.getAttribute('dir');
        if (read === 'rtl') dir.value = 'rtl';
    }
    window.addEventListener('beforeprint', onBeforeprint);
    window.addEventListener('afterprint', onAfterprint);
    report();
});
onBeforeUnmount(() => {
    window.removeEventListener('beforeprint', onBeforeprint);
    window.removeEventListener('afterprint', onAfterprint);
    clearTimeout(typeTimer);
    clearTimeout(sayTimer);
    scrollFrame?.();
});

// ---- Focus and selection -------------------------------------------------------------------------

const nodeEls = new Map<string, HTMLElement>();
function nodeRef(key: string) {
    return (el: unknown) => {
        if (el instanceof HTMLElement) nodeEls.set(key, el);
        else nodeEls.delete(key);
    };
}
const lastFocused = ref<string>();
const entry = computed(() => {
    const shown = filter.value.shown;
    const tried = [lastFocused.value, ...selectedKeys.value, readingOrder.value[0]];
    return tried.find((key) => key !== undefined && shown.has(key));
});
function focusNode(key: string): void {
    lastFocused.value = key;
    void nextTick(() => {
        reveal(key);
        nodeEls.get(key)?.focus();
    });
}
function keyAt(target: EventTarget | null): string | undefined {
    if (!(target instanceof Element)) return undefined;
    return target.closest<HTMLElement>('[data-graph-key]')?.dataset.graphKey;
}
function select(key: string, toggle: boolean): void {
    if (props.selection === 'none') return;
    if (props.selection === 'single') {
        writeSelected([key]);
        return;
    }
    const now = selectedKeys.value;
    if (toggle) writeSelected(now.includes(key) ? now.filter((k) => k !== key) : [...now, key]);
    else writeSelected([key]);
}
function press(key: string, toggle: boolean): void {
    const node = byKey.value.get(key);
    if (node === undefined) return;
    if (picking.value !== null) {
        choosePathEnd(key);
        return;
    }
    select(key, toggle);
    emit('node-press', node);
}
function onNodeClick(event: MouseEvent, key: string): void {
    lastFocused.value = key;
    press(key, event.ctrlKey || event.metaKey);
}

// ---- Paths ---------------------------------------------------------------------------------------

/** The node a path starts from while it waits for its other end. */
const picking = ref<string | null>(null);
function startPath(key: string): void {
    picking.value = key;
    say(labels.value.networkPathHint);
}
function choosePathEnd(key: string): void {
    const from = picking.value;
    picking.value = null;
    if (from === null || from === key) return;
    writePath([from, key]);
    focusNode(key);
}
/** The path's line as last said, so a new document with the same path is not said again. */
let pathSaid = '';
/** A first path given at mount is drawn, not said: the watch's first run only records its line. */
let pathMounted = false;
watch(
    pathResult,
    (found) => {
        const ends = pathEnds.value;
        if (ends === null) {
            pathSaid = '';
            return;
        }
        const words = { from: labelOf(ends[0]), to: labelOf(ends[1]) };
        const line =
            found === null
                ? formatLabel(labels.value.networkPathNone, words)
                : formatLabel(labels.value.networkPathSteps, {
                      ...words,
                      count: found.edges.length,
                  });
        if (line === pathSaid) return;
        pathSaid = line;
        if (pathMounted) say(line);
    },
    { immediate: true },
);
pathMounted = true;

// ---- The status line -----------------------------------------------------------------------------

const announcement = ref('');
let sayTimer: ReturnType<typeof setTimeout> | undefined;
/** The line is emptied and written again a task later, so a line said twice is heard twice. */
function say(text: string): void {
    clearTimeout(sayTimer);
    announcement.value = '';
    sayTimer = setTimeout(() => (announcement.value = text), 0);
}
const hitsLine = computed(() =>
    filtering.value
        ? formatLabel(labels.value.networkFilterHits, { count: filter.value.hits.length })
        : '',
);

// ---- The keyboard --------------------------------------------------------------------------------

let typed = '';
let typeTimer: ReturnType<typeof setTimeout> | undefined;
function typeAhead(char: string, from: string): void {
    clearTimeout(typeTimer);
    typed += char.toLocaleLowerCase();
    typeTimer = setTimeout(() => (typed = ''), 500);
    const order = readingOrder.value;
    const start = order.indexOf(from);
    // A first letter looks past the focused node; a longer prefix may stay on it.
    const offset = typed.length === 1 ? 1 : 0;
    for (let i = 0; i < order.length; i += 1) {
        const key = order[(start + offset + i) % order.length]!;
        if (labelOf(key).toLocaleLowerCase().startsWith(typed)) {
            moveTo(key);
            return;
        }
    }
}
function moveTo(key: string): void {
    focusNode(key);
    if (picking.value !== null) {
        say(formatLabel(labels.value.networkPathTo, { label: labelOf(key) }));
    }
}
function onKeydown(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const key = keyAt(event.target);
    if (key === undefined || nodeEls.get(key) !== event.target) return;
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
        event.preventDefault();
        const rect = nodeEls.get(key)?.getBoundingClientRect();
        openMenu(key, {
            x: rect === undefined ? 0 : dir.value === 'rtl' ? rect.right : rect.left,
            y: rect?.bottom ?? 0,
        });
        return;
    }
    const direction = graphArrowDirection(event.key, dir.value);
    if (direction !== null) {
        if (modified) return;
        event.preventDefault();
        const next = graphNearest(centres.value, key, direction);
        if (next !== undefined) moveTo(next);
        return;
    }
    if (event.key === 'Home' || event.key === 'End') {
        if (modified) return;
        event.preventDefault();
        const order = readingOrder.value;
        const next = event.key === 'Home' ? order[0] : order[order.length - 1];
        if (next !== undefined && next !== key) moveTo(next);
        return;
    }
    if (event.key === 'Enter' || (event.key === ' ' && typed === '')) {
        event.preventDefault();
        if (event.repeat) return;
        press(key, props.selection === 'multiple');
        return;
    }
    if (event.key === 'Escape' && picking.value !== null) {
        event.preventDefault();
        picking.value = null;
        return;
    }
    if (modified) return;
    // The zoom keys zoom only while no type-ahead runs: inside a prefix they are letters ("E-bike").
    if (typed === '' && (event.key === '+' || event.key === '=')) {
        event.preventDefault();
        zoomStep(1);
        return;
    }
    if (typed === '' && event.key === '-') {
        event.preventDefault();
        zoomStep(-1);
        return;
    }
    if (event.key.length === 1 && (event.key.trim() !== '' || typed !== '')) {
        event.preventDefault();
        typeAhead(event.key, key);
    }
}
function onFocusin(event: Event): void {
    const key = keyAt(event.target);
    if (key !== undefined) lastFocused.value = key;
}

// ---- The menu ------------------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string>();
/** Where the menu hands the focus back, when a row moved it on. */
const returnTo = ref<string>();
function openMenu(key: string, at: { x: number; y: number }): void {
    returnTo.value = undefined;
    menuKey.value = key;
    menuPoint.value = at;
    menuOpen.value = true;
}
function shownNeighbours(key: string): string[] {
    return neighboursOf(key).filter((k) => filter.value.shown.has(k));
}
const menuActions = computed<RowMenuAction[]>(() => {
    const key = menuKey.value;
    const node = key === undefined ? undefined : byKey.value.get(key);
    if (node === undefined) return [];
    const text = labels.value;
    const rows: RowMenuAction[] = [];
    if (shownNeighbours(node.key).length > 0) {
        rows.push({
            label: text.networkGoToNeighbour,
            testid: 'network-graph-go-to-neighbour',
            children: shownNeighbours(node.key).map((near) => ({
                label: labelOf(near),
                testid: `network-graph-go-${near}`,
                // The menu hands the focus back as it shuts: to the neighbour, not to the node.
                handler: () => {
                    returnTo.value = near;
                    focusNode(near);
                },
            })),
        });
    }
    rows.push({
        label: text.networkPathFrom,
        testid: 'network-graph-path-from',
        handler: () => startPath(node.key),
    });
    if (pathEnds.value !== null) {
        rows.push({
            label: text.networkPathClear,
            testid: 'network-graph-path-clear',
            handler: () => writePath(null),
        });
    }
    rows.push(
        around.value === node.key
            ? {
                  label: text.networkAroundClear,
                  testid: 'network-graph-show-all',
                  handler: () => (aroundChosen.value = null),
              }
            : {
                  label: text.networkShowNeighbours,
                  testid: 'network-graph-show-neighbours',
                  handler: () => (aroundChosen.value = node.key),
              },
    );
    return rows;
});
const menuLabel = computed(() =>
    formatLabel(labels.value.networkMenu, {
        label: menuKey.value === undefined ? '' : labelOf(menuKey.value),
    }),
);
function returnFocus(): HTMLElement | null {
    const to = returnTo.value ?? menuKey.value;
    const el = to === undefined ? undefined : nodeEls.get(to);
    return el !== undefined && el.isConnected ? el : null;
}
function onContextmenu(event: Event): void {
    if (!(event instanceof MouseEvent)) return;
    const key = keyAt(event.target);
    if (key === undefined) return;
    event.preventDefault();
    openMenu(key, { x: event.clientX, y: event.clientY });
}

// ---- The legend ----------------------------------------------------------------------------------

function toggleGroup(group: string): void {
    const now = hiddenGroups.value;
    hiddenGroups.value = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
}
/** "Other" hides, and shows again, every group past the fifth at once. */
const otherHidden = computed(
    () =>
        otherGroups.value.length > 0 &&
        otherGroups.value.every((group) => hiddenGroups.value.includes(group)),
);
function toggleOther(): void {
    const rest = otherGroups.value;
    hiddenGroups.value = otherHidden.value
        ? hiddenGroups.value.filter((g) => !rest.includes(g))
        : [...new Set([...hiddenGroups.value, ...rest])];
}
const layoutOptions = computed(() => [
    { value: 'free', label: labels.value.networkLayoutFree },
    { value: 'force', label: labels.value.networkLayoutForce },
    { value: 'layered', label: labels.value.networkLayoutLayered },
]);

// ---- Drawing helpers -----------------------------------------------------------------------------

const onCard = computed(() => props.surface === 'card');
const canvasStyle = computed(() => ({
    width: `${Math.ceil(layoutResult.value.width * zoomValue.value)}px`,
    height: `${Math.ceil(layoutResult.value.height * zoomValue.value)}px`,
}));
const svgBox = computed(() => {
    const z = zoomValue.value;
    const w = Math.ceil(layoutResult.value.width * z);
    const h = Math.ceil(layoutResult.value.height * z);
    return { width: w, height: h, viewBox: `0 0 ${w / z} ${h / z}` };
});
function placeStyle(place: GraphPlace) {
    const z = zoomValue.value;
    return {
        left: `${place.x * z}px`,
        top: `${place.y * z}px`,
        width: `${place.width * z}px`,
        height: `${place.height * z}px`,
    };
}
function innerStyle(place: GraphPlace) {
    const z = zoomValue.value;
    return {
        width: `${place.width}px`,
        height: `${place.height}px`,
        transform: z === 1 ? undefined : `scale(${z})`,
    };
}
function nodeClass(key: string): string {
    return cn(
        T.TREE_DIAGRAM_PILL,
        (selectedKeys.value.includes(key) || pathNodes.value.has(key)) &&
            T.TREE_DIAGRAM_NODE_SELECTED,
    );
}
const showContent = computed(
    () => !props.loading && (props.error ?? null) === null && drawn.value.nodes.length > 0,
);
function arrowOf(link: {
    arrowTip: { x: number; y: number; ux: number; uy: number } | null;
    width: number;
}): string | undefined {
    // Drawn at 1/zoom, so the arrowhead keeps its size on screen at every zoom, as the line does.
    return link.arrowTip === null
        ? undefined
        : graphArrowPath(link.arrowTip, link.width, 1 / zoomValue.value);
}
function rootAttrs(): Record<string, unknown> {
    return consumerFirst({ ...attrs }, { onKeydown, onFocusin, onContextmenu });
}
</script>

<template>
    <div
        ref="root"
        v-bind="rootAttrs()"
        data-slot="network-graph"
        :class="cn(C.NETWORK_GRAPH, 'relative', props.class)"
    >
        <div
            v-if="viewChoice && showContent"
            data-slot="network-graph-view"
            :class="C.NETWORK_VIEW_HEAD"
        >
            <SegmentedChoice
                :model-value="view"
                :group-label="labels.chartViewLabel"
                :options="[
                    { value: 'chart', label: labels.chartShowChart },
                    { value: 'table', label: labels.chartShowTable },
                ]"
                @update:model-value="chosenView = $event === 'table' ? 'table' : 'chart'"
            />
        </div>
        <div
            v-if="toolbar && showContent && view === 'chart'"
            data-slot="network-graph-head"
            :class="T.TREE_DIAGRAM_HEAD"
        >
            <span :class="T.TREE_DIAGRAM_TITLE_HEAD">{{ label }}</span>
            <SegmentedChoice
                :model-value="layoutName"
                :group-label="labels.networkLayout"
                :options="layoutOptions"
                @update:model-value="layoutName = $event as GraphLayoutName"
            />
            <SearchField
                v-model="query"
                data-slot="network-graph-filter"
                :label="labels.networkFilter"
                :placeholder="labels.networkFilter"
                :class="T.TREE_DIAGRAM_FIND"
            />
            <span
                v-if="filtering"
                data-slot="network-graph-count"
                aria-hidden="true"
                :class="T.TREE_DIAGRAM_COUNT"
                >{{ hitsLine }}</span
            >
            <span data-slot="network-graph-neighbours" :class="C.NETWORK_NEIGHBOURS">
                <!-- Named by reference: the engine copies a `<label for>` once, as it mounts, so
                     a later change of language would not reach the name. -->
                <Checkbox
                    :id="`${id}-neighbours`"
                    v-model="neighbours"
                    :aria-labelledby="`${id}-neighbours-label`"
                />
                <label :id="`${id}-neighbours-label`" :for="`${id}-neighbours`">{{
                    labels.networkNeighbours
                }}</label>
            </span>
            <button
                v-if="around !== null"
                type="button"
                data-slot="network-graph-show-all"
                :class="LEGEND_BUTTON"
                @click="aroundChosen = null"
            >
                {{ labels.networkAroundClear }}
            </button>
            <div
                v-if="groups.length > 0"
                role="group"
                data-slot="network-graph-legend"
                :aria-label="labels.networkGroups"
                :class="C.NETWORK_LEGEND"
            >
                <button
                    v-for="group in groups.slice(0, GRAPH_GROUP_ROLES)"
                    :key="group"
                    type="button"
                    data-slot="network-graph-group"
                    :data-group="group"
                    :aria-pressed="hiddenGroups.includes(group) ? 'false' : 'true'"
                    :class="LEGEND_BUTTON"
                    @click="toggleGroup(group)"
                >
                    <span
                        aria-hidden="true"
                        :class="
                            cn(
                                groupDotClass(group),
                                hiddenGroups.includes(group) && C.NETWORK_LEGEND_OFF,
                            )
                        "
                        :style="groupDotStyle(group)"
                    />{{ group }}
                </button>
                <button
                    v-if="otherGroups.length > 0"
                    type="button"
                    data-slot="network-graph-group"
                    data-group=""
                    :aria-pressed="otherHidden ? 'false' : 'true'"
                    :class="LEGEND_BUTTON"
                    @click="toggleOther"
                >
                    <span
                        aria-hidden="true"
                        :class="
                            cn(groupDotClass(otherGroups[0]), otherHidden && C.NETWORK_LEGEND_OFF)
                        "
                    />{{ labels.chartOther }}
                </button>
            </div>
        </div>

        <div
            v-if="loading"
            data-slot="network-graph-loading"
            role="group"
            aria-busy="true"
            :aria-label="labels.chartLoading"
        >
            <Skeleton shape="block" :class="C.NETWORK_LOADING" />
        </div>
        <div
            v-else-if="(error ?? null) !== null"
            data-slot="network-graph-error"
            :class="C.NETWORK_ERROR"
        >
            <p role="alert" :class="C.NETWORK_ERROR_TEXT">{{ error }}</p>
            <button
                v-if="listened('onRetry')"
                type="button"
                data-slot="network-graph-retry"
                :class="C.NETWORK_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <div
            v-else-if="drawn.nodes.length === 0"
            data-slot="network-graph-empty"
            :class="C.NETWORK_EMPTY"
        >
            <slot name="empty"><EmptyState :title="labels.chartEmptyTitle" /></slot>
        </div>

        <div v-else-if="view === 'chart'" :class="T.TREE_DIAGRAM_WRAP">
            <div
                ref="box"
                dir="ltr"
                data-slot="network-graph-box"
                :class="T.TREE_DIAGRAM_BOX"
                @scroll.passive="onScroll"
                @pointerdown="onBoxPointerdown"
                @pointermove="onBoxPointermove"
                @pointerup="onBoxPointerup"
                @pointercancel="onBoxPointerup"
                @wheel="onWheel"
            >
                <div
                    role="group"
                    data-slot="network-graph-canvas"
                    :dir="dir"
                    :aria-label="label"
                    :aria-describedby="`${id}-summary`"
                    :class="T.TREE_DIAGRAM_CANVAS"
                    :style="canvasStyle"
                >
                    <svg
                        aria-hidden="true"
                        :class="C.NETWORK_LINKS"
                        :width="svgBox.width"
                        :height="svgBox.height"
                        :viewBox="svgBox.viewBox"
                        preserveAspectRatio="xMinYMin meet"
                    >
                        <template v-for="link in shownLinks" :key="link.key">
                            <path
                                data-slot="network-graph-link"
                                :data-edge="link.key"
                                :d="link.d"
                                :stroke-width="link.width"
                                :class="C.NETWORK_LINK"
                            />
                            <path
                                v-if="link.arrowTip"
                                :d="arrowOf(link)"
                                :class="C.NETWORK_ARROW"
                            />
                        </template>
                        <template v-for="link in shownLinks" :key="`path-${link.key}`">
                            <template v-if="pathEdges.has(link.key)">
                                <path
                                    data-slot="network-graph-path"
                                    :data-edge="link.key"
                                    :d="link.d"
                                    :class="C.NETWORK_PATH"
                                />
                                <path
                                    v-if="link.arrowTip"
                                    :d="arrowOf(link)"
                                    :class="C.NETWORK_PATH_ARROW"
                                />
                            </template>
                        </template>
                        <template v-for="link in shownLinks" :key="`label-${link.key}`">
                            <g v-if="edgeLabel.get(link.key)" data-slot="network-graph-link-label">
                                <rect
                                    :x="link.labelAt.x - plateWidth(edgeLabel.get(link.key)!) / 2"
                                    :y="link.labelAt.y - 8"
                                    :width="plateWidth(edgeLabel.get(link.key)!)"
                                    height="16"
                                    rx="4"
                                    :class="
                                        onCard ? C.NETWORK_LINK_PLATE_CARD : C.NETWORK_LINK_PLATE
                                    "
                                />
                                <text
                                    :x="link.labelAt.x"
                                    :y="link.labelAt.y + 4"
                                    text-anchor="middle"
                                    :class="C.NETWORK_LINK_LABEL"
                                >
                                    {{ edgeLabel.get(link.key) }}
                                </text>
                            </g>
                        </template>
                    </svg>
                    <div
                        v-for="place in drawnPlaces"
                        :key="place.key"
                        :ref="nodeRef(place.key)"
                        role="button"
                        data-slot="network-graph-node"
                        :data-graph-key="place.key"
                        :data-path="pathNodes.has(place.key) ? '' : undefined"
                        :tabindex="place.key === entry ? 0 : -1"
                        :aria-label="names.get(place.key)"
                        :aria-pressed="
                            selection === 'none'
                                ? undefined
                                : selectedKeys.includes(place.key)
                                  ? 'true'
                                  : 'false'
                        "
                        :class="nodeClass(place.key)"
                        :style="placeStyle(place)"
                        @click="onNodeClick($event, place.key)"
                    >
                        <span
                            data-slot="network-graph-node-content"
                            :class="T.TREE_DIAGRAM_PILL_INNER"
                            :style="innerStyle(place)"
                        >
                            <span
                                v-if="byKey.get(place.key)!.group"
                                aria-hidden="true"
                                data-slot="network-graph-dot"
                                :class="groupDotClass(byKey.get(place.key)!.group)"
                                :style="groupDotStyle(byKey.get(place.key)!.group)"
                            />
                            <span :class="T.TREE_DIAGRAM_TITLE"
                                ><template
                                    v-for="(part, at) in marks(byKey.get(place.key)!.label)"
                                    :key="at"
                                    ><mark v-if="part.hit" :class="T.TREE_DIAGRAM_HIT">{{
                                        part.text
                                    }}</mark
                                    ><template v-else>{{ part.text }}</template></template
                                ></span
                            >
                        </span>
                        <span
                            v-if="pathResult && pathResult.nodes[0] === place.key"
                            aria-hidden="true"
                            data-slot="network-graph-from"
                            :class="C.NETWORK_BADGE"
                            >{{ labels.networkFrom }}</span
                        >
                        <span
                            v-else-if="
                                pathResult &&
                                pathResult.nodes.length > 1 &&
                                pathResult.nodes[pathResult.nodes.length - 1] === place.key
                            "
                            aria-hidden="true"
                            data-slot="network-graph-to"
                            :class="C.NETWORK_BADGE"
                            >{{ labels.networkTo }}</span
                        >
                    </div>
                </div>
            </div>
            <div
                v-if="toolbar"
                data-slot="network-graph-zoom"
                :class="
                    cn(
                        T.TREE_DIAGRAM_ZOOM_PLATE,
                        onCard && T.TREE_DIAGRAM_ON_CARD,
                        C.NETWORK_PRINT_HIDDEN,
                    )
                "
            >
                <button
                    type="button"
                    data-slot="network-graph-zoom-in"
                    :aria-label="labels.locationMapZoomIn"
                    :aria-disabled="zoomValue >= TREE_DIAGRAM_ZOOM_MAX ? 'true' : undefined"
                    :class="T.TREE_DIAGRAM_ZOOM"
                    @click="
                        zoomValue < TREE_DIAGRAM_ZOOM_MAX &&
                        setZoom(zoomValue + TREE_DIAGRAM_ZOOM_STEP)
                    "
                >
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    data-slot="network-graph-zoom-out"
                    :aria-label="labels.locationMapZoomOut"
                    :aria-disabled="zoomValue <= TREE_DIAGRAM_ZOOM_MIN ? 'true' : undefined"
                    :class="T.TREE_DIAGRAM_ZOOM"
                    @click="
                        zoomValue > TREE_DIAGRAM_ZOOM_MIN &&
                        setZoom(zoomValue - TREE_DIAGRAM_ZOOM_STEP)
                    "
                >
                    <MinusIcon />
                </button>
                <button
                    type="button"
                    data-slot="network-graph-fit"
                    :aria-label="labels.treeDiagramFit"
                    :title="
                        formatLabel(labels.treeDiagramZoom, {
                            percent: Math.round(zoomValue * 100),
                        })
                    "
                    :class="T.TREE_DIAGRAM_ZOOM"
                    @click="fitTo()"
                >
                    <LocateIcon />
                </button>
            </div>
            <svg
                v-if="minimap"
                role="img"
                data-slot="network-graph-minimap"
                :aria-label="labels.networkMinimap"
                :class="
                    cn(
                        T.TREE_DIAGRAM_MINIMAP,
                        onCard && T.TREE_DIAGRAM_ON_CARD,
                        C.NETWORK_PRINT_HIDDEN,
                    )
                "
                :width="Math.ceil(layoutResult.width * minimapScale)"
                :height="Math.ceil(layoutResult.height * minimapScale)"
                @click="onMinimap"
            >
                <rect
                    v-for="place in shownPlaces"
                    :key="place.key"
                    :x="place.x * minimapScale"
                    :y="place.y * minimapScale"
                    :width="place.width * minimapScale"
                    :height="place.height * minimapScale"
                    :class="T.TREE_DIAGRAM_MINIMAP_NODE"
                />
                <rect
                    :x="(scroll.x / zoomValue) * minimapScale"
                    :y="(scroll.y / zoomValue) * minimapScale"
                    :width="(scroll.width / zoomValue) * minimapScale"
                    :height="(scroll.height / zoomValue) * minimapScale"
                    :class="T.TREE_DIAGRAM_MINIMAP_VIEW"
                />
            </svg>
        </div>

        <div
            v-if="picking !== null"
            data-slot="network-graph-hint"
            :class="cn(T.TREE_DIAGRAM_HINT, C.NETWORK_PRINT_HIDDEN)"
        >
            <span :class="T.TREE_DIAGRAM_HINT_GROUP"
                ><Keycap :keys="['←']" /><Keycap :keys="['→']" /><Keycap :keys="['↑']" /><Keycap
                    :keys="['↓']"
                /><Keycap :keys="['Enter']" /><Keycap :keys="['Esc']" />{{
                    labels.networkPathHint
                }}</span
            >
        </div>
        <span :id="`${id}-summary`" class="sr-only">{{ summary }}</span>
        <div
            v-if="drawn.nodes.length > 0"
            data-slot="network-graph-table"
            :class="view === 'table' && showContent ? undefined : C.NETWORK_TABLE_HIDDEN"
        >
            <Table>
                <TableCaption>{{ formatLabel(labels.chartTableCaption, { label }) }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.networkTableNode }}</TableHead>
                        <TableHead>{{ labels.networkTableGroup }}</TableHead>
                        <TableHead>{{ labels.networkLinks }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="row in tableRows" :key="row.key">
                        <TableCell>{{ row.label }}</TableCell>
                        <TableCell>{{ row.group }}</TableCell>
                        <TableCell>{{ row.links }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </div>
        <span
            data-slot="network-graph-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement || hitsLine }}</span
        >
        <RowActionsMenu
            v-model:open="menuOpen"
            v-model:point="menuPoint"
            :kebab="false"
            :actions="menuActions"
            :menu-label="menuLabel"
            :return-focus="returnFocus"
            :dir="dir"
        />
    </div>
</template>
