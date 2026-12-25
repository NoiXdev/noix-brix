<script setup lang="ts" generic="S extends string | string[] | null = string | string[] | null">
import {
    TREE_DIAGRAM_CARD,
    TREE_DIAGRAM_LABELS,
    TREE_DIAGRAM_MARGIN,
    TREE_DIAGRAM_PILL,
    TREE_DIAGRAM_VIRTUAL_ABOVE,
    TREE_DIAGRAM_ZOOM_MAX,
    TREE_DIAGRAM_ZOOM_MIN,
    TREE_DIAGRAM_ZOOM_STEP,
    TREE_NAV_TYPEAHEAD_MS,
    carryEscapeGuard,
    dragCopyOf,
    formatLabel,
    holdKeyContextmenu,
    isHeldCarryKey,
    moveTreeRow,
    treeCarryHome,
    treeCarryKey,
    treeCarryResolve,
    treeCarryWords,
    treeDiagramBelow,
    treeDiagramBranch,
    treeDiagramClampZoom,
    treeDiagramDepth,
    treeDiagramDrawn,
    treeDiagramFit,
    treeDiagramInView,
    treeDiagramLayout,
    treeDiagramMarks,
    treeDiagramMatches,
    treeDiagramOpenTo,
    treeDiagramPath,
    treeDiagramPathSet,
    treeDiagramPointerPlace,
    treeDiagramReveal,
    treeDiagramScope,
    treeDiagramZoomAt,
    treeNavAncestors,
    treeNavEntry,
    treeNavKey,
    treeNavTypeAhead,
    type TreeCarryPlace,
    type TreeDiagramOrientation,
    type TreeDiagramPlace,
    type TreeDiagramPointerTarget,
    type TreeMoveEvent,
    type TreeNavMove,
    type TreeRow,
} from '@noix-dev/brix-core';
import type { HTMLAttributes, VNodeChild } from 'vue';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useAttrs,
    watch,
} from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { useBreakpoint } from '../../lib/useBreakpoint';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { stateToneDotClasses } from '../badge';
import Button from '../button/Button.vue';
import Dropdown from '../dropdown/Dropdown.vue';
import type { DropdownItem } from '../dropdown/dropdown';
import { ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon, LocateIcon } from '../icon';
import Keycap from '../keycap/Keycap.vue';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import SearchField from '../search-field/SearchField.vue';
import Spinner from '../spinner/Spinner.vue';
import * as C from './treeDiagramClasses';
import type {
    TreeDiagramAction,
    TreeDiagramMoveAnswer,
    TreeDiagramMoveRequest,
    TreeDiagramNode,
    TreeDiagramNodeSlotProps,
} from './types';

/**
 * A tree drawn as a diagram: an organisation chart, a breakdown, a family of parts. Nodes are given
 * flat, each naming its parent by `parentKey`, and laid out by core's tidy tree
 * (`treeDiagramLayout`) down, up, across or across in reverse, as cards or pills, joined by
 * orthogonal connectors. Below `compactBelow` it is drawn as an indented outline instead.
 *
 * ROLES. The canvas is a `tree` named by `label` (`aria-multiselectable` under `multiple`), and
 * every node a `treeitem` with its level, its place among its siblings and `aria-expanded` on a
 * node with children, in depth-first order with a roving tab stop. A node's name carries its
 * title, its second line and, on a shut branch, the count under it.
 *
 * THE KEYBOARD. The tree view's keys from core's `treeNavKey` (ArrowUp and ArrowDown walk the
 * drawn nodes and clamp, Home, End, ArrowRight opens and enters, ArrowLeft shuts and climbs, `*`
 * opens the siblings) and type-ahead; Space selects (toggles under `multiple`), Enter is
 * `node-open`, Shift+F10 or the ContextMenu key opens the node's menu. Under `multiple`, Shift with
 * an arrow extends, Shift+Space selects the range and Ctrl+A every drawn node. `+` or `=` and `-`
 * zoom by 25% about the focused node, `/` goes to the filter and PageUp and PageDown pan (with
 * Shift on the inline axis); none of these starts type-ahead outside a prefix.
 *
 * THE VIEW. The zoom plate's buttons come after the tree in the tab order and are `aria-disabled`
 * at the ends; Ctrl with the wheel zooms about the pointer, and a drag on the empty canvas pans.
 * A focused node is scrolled into view with 24px to spare. Above 200 drawn nodes (`virtual`) only
 * the nodes in view and the focused one are drawn.
 *
 * THE FILTER (`query`) hides every node that is not a hit or above one, opens what a hit needs and
 * shuts only that again when it is cleared; Enter and Shift+Enter step through the hits, ArrowDown
 * goes to the tree, and a polite line says "2 of 5" or "No match".
 *
 * MOVING NODES (`move`): from "Move" in the node's menu, the sortable tree's carry; or a pointer
 * drag past 4px (a held press on touch), with the "into" mark over a node's middle and a drop line
 * between two siblings. A locked node is not lifted and takes nothing into it; a drop into the
 * node's own branch is refused. The answer is the sortable tree's.
 *
 * @slot node { node: TreeDiagramNode, selected: boolean, open: boolean, matches: boolean } - A
 * card's content, in the card's box. It must hold nothing that can be pressed.
 * @slot empty - - What an empty tree draws.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The nodes, flat: a node names its parent by `parentKey`; siblings keep this order. */
            nodes: TreeDiagramNode[];
            /** The tree's name, as a screen reader hears it and as the head shows it. */
            label: string;
            /** Where the children go: `down` (the default), `up`, `across` or `across-reverse`. */
            orientation?: TreeDiagramOrientation;
            /** Stack the children of a node whose children are all leaves; down and up only. */
            compact?: boolean;
            /** `card` (200×64, the default) or `pill` (150×32). */
            template?: 'card' | 'pill';
            /**
             * The selected node (written `v-model:selected`): a key or `null` under `single`, a
             * list of keys under `multiple`. Its type is the value bound to it.
             */
            selected?: S;
            /** `single` (the default), `multiple` or `none`. */
            selection?: 'single' | 'multiple' | 'none';
            /** The deepest level open at first when `open` is not given: 2. */
            openDepth?: number;
            /** Draw the connectors from a selected node to the root in `--primary`. */
            highlightPath?: boolean;
            /** Draw the minimap in the box's bottom end corner. */
            minimap?: boolean;
            /** Draw only the nodes in view: on above 200 drawn nodes by default. */
            virtual?: boolean;
            /** Draw the head (the filter and "Levels") and the zoom plate. */
            toolbar?: boolean;
            /** Below this breakpoint the tree is an outline: `sm`, or `false` for never. */
            compactBelow?: 'sm' | 'md' | false;
            /** The ground the diagram sits on: on `card`, the zoom plate and the minimap take it. */
            surface?: 'page' | 'card';
            /** Fit the tree into the box when it is first drawn. */
            fit?: boolean;
            /** Asked for the children of an `unloaded` node as it opens. */
            load?: (key: string) => Promise<unknown>;
            /** A node was moved: the answer keeps it or puts it back. */
            move?: (move: TreeDiagramMoveRequest) => TreeDiagramMoveAnswer;
            /** A node's own menu rows, after the family's. */
            actions?: (node: TreeDiagramNode) => TreeDiagramAction[];
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        orientation: 'down',
        compact: false,
        template: 'card',
        selected: undefined,
        selection: 'single',
        openDepth: 2,
        highlightPath: true,
        minimap: false,
        virtual: undefined,
        toolbar: true,
        compactBelow: 'sm',
        surface: 'page',
        fit: false,
        load: undefined,
        move: undefined,
        actions: undefined,
    },
);

const emit = defineEmits<{
    /** Enter on a node, or "Open" in its menu. */
    (e: 'node-open', node: TreeDiagramNode): void;
    /** The selection changed. */
    (e: 'update:selected', value: S): void;
    /** The filter's current hit changed: its index from 1, the count and its key. */
    (e: 'match-change', match: { index: number; count: number; key: string | null }): void;
}>();

/** The open nodes; `openDepth` decides while it is not given. */
const open = defineModel<string[]>('open');
/** The selected node held here while the caller binds none. */
const ownSelected = shallowRef<string | string[] | null>(null);
const selected = computed<string | string[] | null>({
    get: () => (props.selected === undefined ? ownSelected.value : props.selected),
    set: (value) => {
        ownSelected.value = value;
        emit('update:selected', value as S);
    },
});
/** The node the tree is shown from, or `null` for its true root. */
const root = defineModel<string | null>('root', { default: null });
/** The filter's text. */
const query = defineModel<string>('query', { default: '' });
/** The zoom, from 0.25 to 2. */
const zoom = defineModel<number>('zoom', { default: 1 });

const slots = defineSlots<{
    node?: (props: TreeDiagramNodeSlotProps) => VNodeChild;
    empty?: () => VNodeChild;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(TREE_DIAGRAM_LABELS);
const wide = useBreakpoint(() => (props.compactBelow === false ? 'sm' : props.compactBelow), {
    initial: true,
});
const outline = computed(() => props.compactBelow !== false && !wide.value);

const byKey = computed(() => new Map(props.nodes.map((node) => [node.key, node])));
/**
 * The open set while `open` is not given and nobody has opened or shut a node: `openDepth` deep,
 * and applied again to the nodes that arrive later (a load, the caller's new rows).
 */
const touched = ref(false);
/** The nodes the filter opened, shut again when it is cleared. */
const filterOpened = shallowRef<string[]>([]);
/** Untouched, the open set is `openDepth` deep (as it changes) and what the filter opened. */
const ownOpen = computed(() => [
    ...new Set([...treeDiagramOpenTo(props.nodes, props.openDepth), ...filterOpened.value]),
]);
// `defineModel` declares `open` as a prop, which the props object carries: undefined while unbound.
const untouched = computed(
    () => !touched.value && (props as { open?: string[] }).open === undefined,
);
const openKeys = computed(() => (untouched.value ? ownOpen.value : (open.value ?? [])));
/** Every change a person makes to the open set comes through here. */
function setOpenKeys(keys: string[]): void {
    touched.value = true;
    open.value = [...new Set(keys)];
}
function setOpen(key: string, value: boolean): void {
    const now = openKeys.value.includes(key);
    if (now === value) return;
    setOpenKeys(value ? [...openKeys.value, key] : openKeys.value.filter((k) => k !== key));
}
/** An `unloaded` node that is newly open asks for its children, whoever opened it. */
function loadOpened(keys: readonly string[], before: ReadonlySet<string>): void {
    for (const key of keys) {
        if (before.has(key)) continue;
        if (byKey.value.get(key)?.unloaded === true) startLoad(key);
    }
}
watch(openKeys, (next, previous) => loadOpened(next, new Set(previous)));

const selectedKeys = computed<string[]>(() => {
    const value = selected.value as string | string[] | null | undefined;
    if (value === null || value === undefined) return [];
    return Array.isArray(value) ? value : [value];
});
const selectedSet = computed(() => new Set(selectedKeys.value));

// ---- The nodes in scope: under `root`, and the filter's ----------------------------------------

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** The polite line: a carry's step, a zoom, a refusal under the pointer; else the filter's count. */
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

const scoped = computed<TreeDiagramNode[]>(() =>
    root.value === null ? props.nodes : treeDiagramScope(props.nodes, root.value),
);

const matches = computed(() => treeDiagramMatches(scoped.value, query.value));
const filtering = computed(() => query.value.trim() !== '');
const hitSet = computed(() => new Set(matches.value.keys));
const currentHit = ref(0);
/** A lift clears the filter itself, and keeps the line it says. */
let keepLine = false;
// The filter opens the paths to its hits, on every new set of rows too; untouched, what it
// opens is its own, so a filter given at mount does not count as a person opening a node.
watch(
    () => matches.value,
    (found) => {
        if (!filtering.value) return;
        const now = new Set(openKeys.value);
        const add = found.open.filter((key) => !now.has(key));
        if (add.length === 0) return;
        if (untouched.value) {
            filterOpened.value = [...filterOpened.value, ...add];
            // Said to the caller, but not a person's change: `openDepth` still applies.
            open.value = [...openKeys.value];
        } else {
            filterOpened.value = [...filterOpened.value, ...add];
            setOpenKeys([...openKeys.value, ...add]);
        }
    },
    { immediate: true },
);
// Only a new filter or a new set of hits starts at the first hit and speaks the count again: rows
// that change under the same hits (a drop, a load) keep the line they said.
watch(
    () => `${query.value.trim()}\n${matches.value.keys.join('\n')}`,
    () => {
        currentHit.value = 0;
        if (keepLine) keepLine = false;
        else announcement.value = '';
        if (!filtering.value) {
            if (filterOpened.value.length > 0) {
                const shut = new Set(filterOpened.value);
                if (untouched.value) {
                    filterOpened.value = [];
                    open.value = [...openKeys.value];
                } else {
                    setOpenKeys(openKeys.value.filter((key) => !shut.has(key)));
                    filterOpened.value = [];
                }
            }
            return;
        }
        emitMatch();
    },
    { immediate: true },
);
function emitMatch(): void {
    const keys = matches.value.keys;
    emit('match-change', {
        index: keys.length === 0 ? 0 : currentHit.value + 1,
        count: keys.length,
        key: keys[currentHit.value] ?? null,
    });
}
function stepHit(by: 1 | -1): void {
    const count = matches.value.keys.length;
    if (count === 0) return;
    currentHit.value = (currentHit.value + by + count) % count;
    emitMatch();
    const key = matches.value.keys[currentHit.value]!;
    void nextTick(() => reveal(key));
}
const matchLine = computed(() => {
    if (!filtering.value) return '';
    const count = matches.value.keys.length;
    if (count === 0) return labels.value.treeDiagramNoMatch;
    return formatLabel(labels.value.treeDiagramMatch, { index: currentHit.value + 1, count });
});
// An empty filter finds nothing, so there is no current hit without one.
const currentKey = computed(() => matches.value.keys[currentHit.value] ?? null);

// ---- Loading -----------------------------------------------------------------------------------

const loadState = shallowRef(new Map<string, 'loading' | 'failed'>());
function startLoad(key: string): void {
    if (props.load === undefined || loadState.value.get(key) === 'loading') return;
    const next = new Map(loadState.value);
    next.set(key, 'loading');
    loadState.value = next;
    let answer: Promise<unknown>;
    try {
        answer = props.load(key);
    } catch {
        answer = Promise.reject(new Error('load'));
    }
    answer.then(
        () => {
            const done = new Map(loadState.value);
            done.delete(key);
            loadState.value = done;
        },
        () => {
            const failed = new Map(loadState.value);
            failed.set(key, 'failed');
            loadState.value = failed;
        },
    );
}
const FAILED = '\u0000failed';
const failedKeyOf = (key: string): string => `${key}${FAILED}`;
const failedParent = (key: string): string | null =>
    key.endsWith(FAILED) ? key.slice(0, -FAILED.length) : null;

// ---- The carry ---------------------------------------------------------------------------------

interface Carry {
    key: string;
    label: string;
    by: 'key' | 'pointer';
    place: TreeCarryPlace;
    home: TreeCarryPlace;
    opened: string[];
    dir: 'ltr' | 'rtl';
}
const carry = shallowRef<Carry | null>(null);
const pending = shallowRef<TreeMoveEvent | null>(null);

function canMove(node: TreeDiagramNode): boolean {
    return props.move !== undefined && node.disabled !== true && node.locked !== true;
}

/** The nodes as drawn: the filter's, a keyboard carry where it would land, a waiting drop. */
const drawnNodes = computed<TreeDiagramNode[]>(() => {
    let rows = scoped.value;
    if (filtering.value && matches.value.keys.length > 0) {
        const keep = new Set([...matches.value.keys, ...matches.value.open]);
        rows = rows.filter((node) => keep.has(node.key));
    }
    const current = carry.value;
    const waiting = pending.value;
    if (current !== null && current.by === 'key' && byKey.value.has(current.key)) {
        const at = treeCarryResolve(rows, current.key, current.place);
        return moveTreeRow(rows, { key: current.key, ...at });
    }
    if (waiting !== null && byKey.value.has(waiting.key)) return moveTreeRow(rows, waiting);
    return rows;
});
const drawnOpen = computed(() => {
    const current = carry.value;
    if (current?.by !== 'key') return openKeys.value;
    const above = treeNavAncestors(drawnNodes.value, current.key);
    return [...openKeys.value.filter((key) => key !== current.key), ...above];
});

/** The rows laid out: the drawn nodes and a failed load's card under its node. */
const layoutRows = computed(() => {
    const rows: { key: string; label: string; parentKey?: string | null; unloaded?: boolean }[] = [
        ...drawnNodes.value,
    ];
    for (const [key, state] of loadState.value) {
        if (state === 'failed' && drawnOpen.value.includes(key)) {
            rows.push({ key: failedKeyOf(key), label: '', parentKey: key });
        }
    }
    return rows;
});

const visible = computed<TreeRow<{ key: string; label: string; parentKey?: string | null }>[]>(() =>
    treeDiagramDrawn(layoutRows.value, drawnOpen.value),
);
const visibleKeys = computed(() => visible.value.map((row) => row.row.key));

// ---- The layout --------------------------------------------------------------------------------

const dir = ref<'ltr' | 'rtl'>('ltr');
const across = computed(
    () => props.orientation === 'across' || props.orientation === 'across-reverse',
);
const gap = computed(() => {
    if (props.template === 'pill') return { sibling: 16, level: 32 };
    return across.value ? { sibling: 12, level: 48 } : { sibling: 24, level: 48 };
});
const layout = computed(() =>
    treeDiagramLayout(layoutRows.value, {
        orientation: props.orientation,
        compact: props.compact,
        size: props.template === 'pill' ? TREE_DIAGRAM_PILL : TREE_DIAGRAM_CARD,
        gap: gap.value,
        dir: dir.value,
        open: drawnOpen.value,
    }),
);
const placeOf = computed(() => new Map(layout.value.places.map((place) => [place.key, place])));

/** Every node's count of descendants in scope, for a shut branch's badge. */
const below = computed(() => treeDiagramBelow(scoped.value));

const pathKeys = computed(() =>
    !props.highlightPath || selectedKeys.value.length === 0
        ? new Set<string>()
        : treeDiagramPathSet(drawnNodes.value, selectedKeys.value),
);

// ---- The view ----------------------------------------------------------------------------------

const box = shallowRef<HTMLElement | null>(null);
const canvas = shallowRef<HTMLElement | null>(null);
const scroll = ref({ x: 0, y: 0, width: 1200, height: 800 });
function readScroll(): void {
    const el = box.value;
    if (el === null) return;
    scroll.value = {
        x: el.scrollLeft,
        y: el.scrollTop,
        width: el.clientWidth || 1200,
        height: el.clientHeight || 800,
    };
    boxPad.value = boxPadding();
}
/** The box's padding as last read, which the minimap's view starts after. */
const boxPad = shallowRef({ x: 0, y: 0 });
function scrollTo(to: { x: number; y: number }): void {
    const el = box.value;
    if (el === null) return;
    el.scrollLeft = to.x;
    el.scrollTop = to.y;
    readScroll();
}

const zoomValue = computed(() => treeDiagramClampZoom(zoom.value));
/** The box's padding, which the canvas starts after: the outset ring's 4px. */
function boxPadding(): { x: number; y: number } {
    const el = box.value;
    if (el === null) return { x: 0, y: 0 };
    const style = getComputedStyle(el);
    return { x: parseFloat(style.paddingLeft) || 0, y: parseFloat(style.paddingTop) || 0 };
}
/**
 * The zoom a gesture has reached, unrounded, so that a wheel or a pinch of small steps adds up
 * rather than rounding back to where it was on every event.
 */
let gestureZoom: number | null = null;
/** Zooms to `to` about `at`, a point of the box from its border edge (its middle by default). */
function setZoom(to: number, at?: { x: number; y: number }): void {
    const from = zoomValue.value;
    const next = treeDiagramClampZoom(to);
    if (next === from) return;
    const el = box.value;
    const point = at ?? { x: (el?.clientWidth ?? 0) / 2, y: (el?.clientHeight ?? 0) / 2 };
    const pad = boxPadding();
    const target = treeDiagramZoomAt(
        { x: scroll.value.x, y: scroll.value.y },
        { x: point.x - pad.x, y: point.y - pad.y },
        from,
        next,
    );
    zoom.value = next;
    void nextTick(() => {
        // A controlled zoom the caller kept as it was: the scroll was for a zoom that is not drawn.
        if (zoomValue.value === next) scrollTo(target);
        else gestureZoom = null;
    });
}
/** A gesture's zoom by `factor` about `at`, held unrounded between its events. */
function gestureBy(factor: number, at: { x: number; y: number }): void {
    const from = gestureZoom ?? zoomValue.value;
    const raw = Math.min(TREE_DIAGRAM_ZOOM_MAX, Math.max(TREE_DIAGRAM_ZOOM_MIN, from * factor));
    gestureZoom = raw;
    setZoom(raw, at);
}
/** Zooms by a step about the focused node, else about the box's middle, and says the zoom. */
function zoomStep(by: 1 | -1): void {
    const key = lastFocused.value;
    const place = key === undefined ? undefined : placeOf.value.get(key);
    const pad = boxPadding();
    const at =
        place === undefined
            ? undefined
            : {
                  x: (place.x + place.width / 2) * zoomValue.value + pad.x - scroll.value.x,
                  y: (place.y + place.height / 2) * zoomValue.value + pad.y - scroll.value.y,
              };
    const next = treeDiagramClampZoom(zoomValue.value + by * TREE_DIAGRAM_ZOOM_STEP);
    if (next === zoomValue.value) return;
    setZoom(next, at);
    say(formatLabel(labels.value.treeDiagramZoom, { percent: Math.round(next * 100) }));
}
function fitTo(key?: string): void {
    const el = box.value;
    if (el === null) return;
    const view = treeDiagramFit(
        layout.value.places,
        { width: el.clientWidth, height: el.clientHeight },
        key,
    );
    zoom.value = view.zoom;
    void nextTick(() => {
        // The scroll is for the fitted zoom; a refused one keeps its scroll, and the tab stop is
        // brought into view either way.
        if (zoomValue.value === view.zoom) scrollTo({ x: view.x, y: view.y });
        if (key === undefined) revealEntry();
    });
}
/** The plate's Fit the branch: the focused node's branch, else the selected one's, else the tree's. */
function fitBranch(): void {
    const key = [lastFocused.value, selectedKeys.value[0], entry.value].find(
        (k) => k !== undefined && placeOf.value.has(k),
    );
    fitTo(key);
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

const isVirtual = computed(
    () => props.virtual ?? layout.value.places.length > TREE_DIAGRAM_VIRTUAL_ABOVE,
);
const drawnPlaces = computed<TreeDiagramPlace[]>(() => {
    const places = layout.value.places;
    if (!isVirtual.value) return places;
    const z = zoomValue.value;
    const view = {
        x: scroll.value.x / z,
        y: scroll.value.y / z,
        width: scroll.value.width / z,
        height: scroll.value.height / z,
    };
    const keep = new Set(treeDiagramInView(places, view, TREE_DIAGRAM_MARGIN * 4));
    if (lastFocused.value !== undefined) keep.add(lastFocused.value);
    // The tab stop is always drawn, wherever it is, so the tree can be reached.
    if (entry.value !== undefined) keep.add(entry.value);
    return places.filter((place) => keep.has(place.key));
});
const drawnSet = computed(() => new Set(drawnPlaces.value.map((place) => place.key)));
const drawnLinks = computed(() =>
    layout.value.links.filter(
        (link) => drawnSet.value.has(link.key) || drawnSet.value.has(link.parent),
    ),
);

const minimapScale = computed(() => {
    const { width, height } = layout.value;
    return Math.min(160 / Math.max(width, 1), 100 / Math.max(height, 1));
});
function onMinimap(event: MouseEvent): void {
    const target = event.currentTarget as SVGElement;
    const rect = target.getBoundingClientRect();
    const style = getComputedStyle(target);
    const s = minimapScale.value;
    const z = zoomValue.value;
    const pad = boxPadding();
    // The point of the tree under the press, at the zoom, after the box's padding, in the middle.
    const at = {
        x: (event.clientX - rect.left - (parseFloat(style.paddingLeft) || 0)) / s,
        y: (event.clientY - rect.top - (parseFloat(style.paddingTop) || 0)) / s,
    };
    scrollTo({
        x: Math.max(0, at.x * z + pad.x - scroll.value.width / 2),
        y: Math.max(0, at.y * z + pad.y - scroll.value.height / 2),
    });
}

// Pan by a drag on the empty canvas, pinch with two fingers, and zoom with Ctrl and the wheel.
let pan: {
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
    held: boolean;
} | null = null;
/** What a press on the canvas leaves alone: a node, the "+n" count, a control. */
const PAN_SKIP = '[role="treeitem"], [data-slot="tree-diagram-more"], button, a, input, [tabindex]';
/** How far the pointer moves before a press is a pan and the box holds the pointer. */
const PAN_SLOP = 3;
/** The touch points on the box, for a pinch. */
const touches = new Map<number, { x: number; y: number }>();
let pinch: { distance: number } | null = null;
function boxPoint(x: number, y: number): { x: number; y: number } {
    const rect = box.value!.getBoundingClientRect();
    return { x: x - rect.left, y: y - rect.top };
}
function pinchSpan(): { distance: number; middle: { x: number; y: number } } {
    const [a, b] = [...touches.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        middle: boxPoint((a.x + b.x) / 2, (a.y + b.y) / 2),
    };
}
function onBoxPointerdown(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size === 2) {
            // A second finger is a pinch: a node drag the first one started stops.
            if (carry.value?.by === 'pointer') cancel(false);
            drag.cancel();
            pinch = { distance: pinchSpan().distance };
            gestureZoom = null;
        }
        return;
    }
    if (event.button !== 0) return;
    // A press on a node, the "+n" count or a control is theirs, not a pan.
    if (event.target instanceof Element && event.target.closest(PAN_SKIP) !== null) return;
    const el = box.value!;
    // A press on a scrollbar is the scrollbar's.
    const p = boxPoint(event.clientX, event.clientY);
    if (
        (el.clientWidth > 0 && p.x >= el.clientLeft + el.clientWidth) ||
        (el.clientHeight > 0 && p.y >= el.clientTop + el.clientHeight)
    )
        return;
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
    if (event.pointerType === 'touch' && touches.has(event.pointerId)) {
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch !== null && touches.size === 2) {
            const span = pinchSpan();
            if (pinch.distance > 0) gestureBy(span.distance / pinch.distance, span.middle);
            pinch = { distance: span.distance };
        }
        return;
    }
    if (pan === null || event.pointerId !== pan.id) return;
    // The button came up where no pointerup reached the box.
    if ((event.buttons & 1) === 0) {
        pan = null;
        return;
    }
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (!pan.held) {
        // Held only once it moves, so a press that does not move keeps its own click.
        if (Math.hypot(dx, dy) <= PAN_SLOP) return;
        pan.held = true;
        box.value?.setPointerCapture?.(event.pointerId);
    }
    scrollTo({ x: pan.left - dx, y: pan.top - dy });
}
function onBoxPointerup(event: PointerEvent): void {
    pan = null;
    touches.delete(event.pointerId);
    if (touches.size < 2) pinch = null;
}
/** How fast the wheel zooms: a notch of 100px takes the zoom by about a fifth. */
const WHEEL_RATE = 0.002;
let wheelEnd: ReturnType<typeof setTimeout> | undefined;
function onWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    // Lines and pages are turned into pixels, so every wheel zooms at the same rate.
    const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? (box.value?.clientHeight ?? 800) : 1;
    gestureBy(Math.exp(-event.deltaY * unit * WHEEL_RATE), boxPoint(event.clientX, event.clientY));
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(() => (gestureZoom = null), 200);
}
/** Safari's own pinch on a trackpad or a screen. */
let gestureFrom = 1;
function onGesturestart(event: Event): void {
    event.preventDefault();
    gestureFrom = zoomValue.value;
    gestureZoom = null;
}
function onGesturechange(event: Event): void {
    event.preventDefault();
    const { scale, clientX, clientY } = event as Event & {
        scale: number;
        clientX: number;
        clientY: number;
    };
    if (!Number.isFinite(scale) || scale <= 0) return;
    const raw = Math.min(
        TREE_DIAGRAM_ZOOM_MAX,
        Math.max(TREE_DIAGRAM_ZOOM_MIN, gestureFrom * scale),
    );
    gestureZoom = raw;
    setZoom(raw, boxPoint(clientX, clientY));
}
// The box comes and goes with the outline, so its gesture listeners follow it.
watch(box, (el, previous) => {
    previous?.removeEventListener('gesturestart', onGesturestart);
    previous?.removeEventListener('gesturechange', onGesturechange);
    previous?.removeEventListener('touchmove', onTouchmove);
    el?.addEventListener('gesturestart', onGesturestart);
    el?.addEventListener('gesturechange', onGesturechange);
    el?.addEventListener('touchmove', onTouchmove, { passive: false });
});
/** Two fingers are a pinch, not the browser's pan, which would cancel the pointers. */
function onTouchmove(event: TouchEvent): void {
    if (event.touches.length >= 2) event.preventDefault();
}

/** Brings the tab stop into view without focusing it, so a large tree shows where it starts. */
function revealEntry(): void {
    const key = entry.value;
    if (key !== undefined) reveal(key);
}
onMounted(() => {
    // A node open from the first render asks for its children too, once the tree is in a page.
    loadOpened(openKeys.value, new Set());
    // The box is written left to right, so the page's direction is read on the root.
    const el = rootEl.value;
    if (el !== null) {
        const computed = getComputedStyle(el).direction;
        const read = computed === '' ? el.closest('[dir]')?.getAttribute('dir') : computed;
        if (read === 'rtl') dir.value = 'rtl';
    }
    readScroll();
    void nextTick(() => {
        if (props.fit) fitTo();
        else revealEntry();
    });
});

// ---- Focus and selection -----------------------------------------------------------------------

const nodeEls = new Map<string, HTMLElement>();
function nodeRef(key: string) {
    return (el: unknown) => {
        if (el instanceof HTMLElement) nodeEls.set(key, el);
        else nodeEls.delete(key);
    };
}
function keyAt(target: EventTarget | null): string | undefined {
    if (!(target instanceof Element)) return undefined;
    const el = target.closest<HTMLElement>('[data-tree-key]');
    return el?.dataset.treeKey;
}
const lastFocused = ref<string>();
const entry = computed(() => treeNavEntry(visible.value, selectedKeys.value[0], lastFocused.value));
function focusNode(key: string): void {
    lastFocused.value = key;
    void nextTick(() => {
        reveal(key);
        void nextTick(() => nodeEls.get(key)?.focus());
    });
}

/**
 * Where a Shift range starts (`anchor`) and the selection it adds to (`base`): both set by a plain
 * press, Space, a toggle and a move of the focus without Shift, so a range grows and shrinks from
 * its anchor and keeps what was chosen before it. A selection changed from outside clears them.
 */
let anchor: string | undefined;
let base: string[] = [];
let ownWrite: unknown = undefined;
function setAnchor(key: string, now: string[] = selectedKeys.value): void {
    anchor = key;
    base = now;
}
function writeSelected(value: string | string[] | null): void {
    ownWrite = value;
    selected.value = value;
}
watch(
    () => props.selected,
    (value) => {
        if (value !== ownWrite) {
            anchor = undefined;
            base = [];
        }
    },
);
function select(key: string, how: 'only' | 'toggle' | 'range' = 'only'): void {
    const node = byKey.value.get(key);
    if (node === undefined || node.disabled === true || props.selection === 'none') return;
    if (props.selection === 'single') {
        writeSelected(key);
        return;
    }
    const now = selectedKeys.value;
    if (how === 'toggle') {
        const next = now.includes(key) ? now.filter((k) => k !== key) : [...now, key];
        writeSelected(next);
        setAnchor(key, next);
    } else if (how === 'range') {
        if (anchor === undefined) setAnchor(lastAnchorFallback(key), now);
        const keys = visibleKeys.value;
        const a = keys.indexOf(anchor!);
        const b = keys.indexOf(key);
        if (a < 0 || b < 0) return;
        const range = keys
            .slice(Math.min(a, b), Math.max(a, b) + 1)
            .filter((k) => byKey.value.has(k) && byKey.value.get(k)?.disabled !== true);
        writeSelected([...new Set([...base, ...range])]);
    } else {
        writeSelected([key]);
        setAnchor(key, [key]);
    }
}
/** With no anchor yet, a range starts at the node the focus was on. */
function lastAnchorFallback(key: string): string {
    return rangeFrom ?? key;
}
let rangeFrom: string | undefined;

function onNodeClick(event: MouseEvent, key: string): void {
    const parent = failedParent(key);
    if (parent !== null) {
        retry(parent);
        return;
    }
    rangeFrom = lastFocused.value;
    lastFocused.value = key;
    if (event.shiftKey) select(key, 'range');
    else if (event.ctrlKey || event.metaKey) select(key, 'toggle');
    else select(key);
}
function retry(parent: string): void {
    const next = new Map(loadState.value);
    next.delete(parent);
    loadState.value = next;
    startLoad(parent);
    focusNode(parent);
}
function toggleBranch(key: string): void {
    setOpen(key, !openKeys.value.includes(key));
}

// ---- The menu ----------------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string>();
function branchKeys(key: string): string[] {
    return treeDiagramBranch(scoped.value, key);
}
function actionsOf(key: string | undefined): RowMenuAction[] {
    const node = key === undefined ? undefined : byKey.value.get(key);
    if (node === undefined) return [];
    const text = labels.value;
    const parent = (below.value.get(node.key) ?? 0) > 0 || node.unloaded === true;
    const rows: RowMenuAction[] = [
        {
            label: text.treeDiagramOpen,
            testid: 'tree-diagram-open',
            handler: () => emit('node-open', node),
        },
        {
            label: text.treeDiagramShowFrom,
            testid: 'tree-diagram-show-from',
            handler: () => (root.value = node.key),
        },
        {
            label: text.treeDiagramFitBranch,
            testid: 'tree-diagram-fit-branch',
            handler: () => fitTo(node.key),
        },
    ];
    if (parent) {
        rows.push(
            {
                label: text.treeDiagramOpenBranch,
                testid: 'tree-diagram-open-branch',
                handler: () => setOpenKeys([...openKeys.value, ...branchKeys(node.key)]),
            },
            {
                label: text.treeDiagramShutBranch,
                testid: 'tree-diagram-shut-branch',
                handler: () => {
                    const shut = new Set(branchKeys(node.key));
                    setOpenKeys(openKeys.value.filter((k) => !shut.has(k)));
                },
            },
        );
    }
    if (canMove(node)) {
        rows.push({
            label: text.treeNavMove,
            testid: 'tree-diagram-move',
            handler: () => liftByKey(node.key),
        });
    }
    if (node.disabled !== true) {
        for (const action of props.actions?.(node) ?? []) {
            rows.push({
                label: action.label,
                icon: action.icon,
                danger: action.danger,
                disabled: action.disabled,
                testid: `tree-diagram-action-${action.key}`,
                handler: () => action.onSelect(node),
            });
        }
    }
    return rows;
}
const menuActions = computed(() => actionsOf(menuKey.value));
const menuLabel = computed(() =>
    formatLabel(labels.value.treeDiagramMenu, {
        label: menuKey.value === undefined ? '' : (byKey.value.get(menuKey.value)?.label ?? ''),
    }),
);
function openMenu(key: string, at: { x: number; y: number }): void {
    menuKey.value = key;
    menuPoint.value = at;
    menuOpen.value = true;
}
function returnFocus(): HTMLElement | null {
    const el = menuKey.value === undefined ? undefined : nodeEls.get(menuKey.value);
    return el !== undefined && el.isConnected ? el : null;
}
function onContextmenu(event: Event): void {
    if (!(event instanceof MouseEvent)) return;
    const key = keyAt(event.target);
    if (key === undefined || failedParent(key) !== null) return;
    event.preventDefault();
    if (carry.value !== null) return;
    openMenu(key, { x: event.clientX, y: event.clientY });
}

const levels = computed<DropdownItem[]>(() => {
    const all = Math.max(1, treeDiagramDepth(scoped.value));
    const items: DropdownItem[] = [
        {
            kind: 'action',
            label: labels.value.treeDiagramOpenAll,
            handler: () => setOpenKeys(scoped.value.map((n) => n.key)),
        },
        { kind: 'action', label: labels.value.treeDiagramShutAll, handler: () => setOpenKeys([]) },
        { kind: 'separator' },
    ];
    for (let level = 1; level < all; level++) {
        items.push({
            kind: 'action',
            label: formatLabel(labels.value.treeDiagramToLevel, { level }),
            handler: () => setOpenKeys(treeDiagramOpenTo(scoped.value, level)),
        });
    }
    return items;
});

// ---- The keyboard ------------------------------------------------------------------------------

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;
function typeAhead(event: KeyboardEvent, at: string): void {
    event.preventDefault();
    prefix += event.key;
    clearTimeout(prefixTimer);
    prefixTimer = setTimeout(() => (prefix = ''), TREE_NAV_TYPEAHEAD_MS);
    const rows = visible.value;
    const found = treeNavTypeAhead(
        rows.map((row) => byKey.value.get(row.row.key)?.label ?? ''),
        rows.findIndex((row) => row.row.key === at),
        prefix,
    );
    if (found >= 0) {
        focusNode(rows[found]!.row.key);
        setAnchor(rows[found]!.row.key);
    }
}
function apply(move: TreeNavMove, held: boolean, extend: boolean): void {
    if (move.kind === 'focus') {
        rangeFrom = lastFocused.value;
        focusNode(move.key);
        if (extend) select(move.key, 'range');
        else setAnchor(move.key);
        return;
    }
    if (held) return;
    if (move.kind === 'open') {
        if (loadState.value.get(move.key) === 'loading') return;
        setOpen(move.key, true);
    } else if (move.kind === 'close') setOpen(move.key, false);
    else setOpenKeys([...openKeys.value, ...move.keys]);
}

function focusFilter(): void {
    rootEl.value?.querySelector<HTMLInputElement>('[data-slot="tree-diagram-head"] input')?.focus();
}

function onKeydown(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const key = keyAt(event.target);
    if (key === undefined || nodeEls.get(key) !== event.target) return;
    if (carry.value !== null) {
        carryKeydown(event, key);
        return;
    }
    const failed = failedParent(key);
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (
        failed === null &&
        (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified))
    ) {
        event.preventDefault();
        if (event.repeat) return;
        holdKeyContextmenu(nodeEls.get(key)!.ownerDocument);
        const rect = nodeEls.get(key)!.getBoundingClientRect();
        openMenu(key, { x: dir.value === 'rtl' ? rect.right : rect.left, y: rect.bottom });
        return;
    }
    if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'a' &&
        props.selection === 'multiple'
    ) {
        event.preventDefault();
        writeSelected(
            visibleKeys.value.filter(
                (k) => byKey.value.has(k) && byKey.value.get(k)?.disabled !== true,
            ),
        );
        return;
    }
    if (modified) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        if (event.repeat) return;
        if (failed !== null) retry(failed);
        else emit('node-open', byKey.value.get(key)!);
        return;
    }
    if (event.key === ' ' && prefix === '') {
        event.preventDefault();
        if (event.repeat || failed !== null) return;
        if (props.selection === 'multiple') {
            rangeFrom = key;
            select(key, event.shiftKey ? 'range' : 'toggle');
        } else select(key);
        return;
    }
    if (prefix === '' && (event.key === '+' || event.key === '=' || event.key === '-')) {
        event.preventDefault();
        zoomStep(event.key === '-' ? -1 : 1);
        return;
    }
    if (prefix === '' && event.key === '/' && props.toolbar) {
        event.preventDefault();
        focusFilter();
        return;
    }
    if (event.key === 'PageUp' || event.key === 'PageDown') {
        event.preventDefault();
        const by = event.key === 'PageUp' ? -1 : 1;
        const s = scroll.value;
        // On the inline axis PageUp goes towards the start, which is the right in right to left.
        const inline = dir.value === 'rtl' ? -by : by;
        scrollTo(
            event.shiftKey
                ? { x: Math.max(0, s.x + inline * s.width * 0.8), y: s.y }
                : { x: s.x, y: Math.max(0, s.y + by * s.height * 0.8) },
        );
        return;
    }
    const move = treeNavKey(event.key, visible.value, key, dir.value);
    if (move !== null) {
        event.preventDefault();
        apply(move, event.repeat, event.shiftKey && props.selection === 'multiple');
        return;
    }
    if (NAV_KEYS.has(event.key) || event.key === '*') {
        event.preventDefault();
        return;
    }
    if (event.key.length === 1) typeAhead(event, key);
}
function onFocusin(event: Event): void {
    const key = keyAt(event.target);
    if (key === undefined) return;
    lastFocused.value = key;
    reveal(key);
}

function onFilterKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
        event.preventDefault();
        stepHit(event.shiftKey ? -1 : 1);
    } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        const to = currentKey.value ?? entry.value;
        if (to !== undefined) focusNode(to);
    }
}

// ---- Moving nodes ------------------------------------------------------------------------------

const alertText = ref('');
const REFUSAL_MS = 6000;
const refusal = ref<string | null>(null);
let refusalTimer: ReturnType<typeof setTimeout> | undefined;
function refuse(label: string, reason: string): void {
    const text = formatLabel(labels.value.treeNavRefused, { label, reason });
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
    clearTimeout(refusalTimer);
    refusal.value = text;
    refusalTimer = setTimeout(() => (refusal.value = null), REFUSAL_MS);
}

type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
function carryLine(which: CarryLine, key: string, label: string, place: TreeCarryPlace): string {
    const words = treeCarryWords(scoped.value, key, place);
    const text = labels.value;
    const template = words.folder === null ? text[`treeNav${which}Top`] : text[`treeNav${which}In`];
    return formatLabel(template, {
        label,
        folder: words.folder ?? '',
        position: words.position,
        count: words.count,
    });
}

function lift(key: string, by: 'key' | 'pointer'): boolean {
    const node = byKey.value.get(key);
    if (node === undefined || !canMove(node) || pending.value !== null) return false;
    if (carry.value !== null) cancel(false);
    clearTimeout(refusalTimer);
    refusal.value = null;
    // The filter is cleared, so the place drawn is the place dropped; what it opened stays open,
    // so a branch the pointer is dragging is not shut under it.
    if (filtering.value) {
        setOpenKeys([...openKeys.value]);
        filterOpened.value = [];
        keepLine = true;
        query.value = '';
    }
    const home = treeCarryHome(scoped.value, key);
    carry.value = { key, label: node.label, by, place: home, home, opened: [], dir: dir.value };
    say(carryLine('PickedUp', key, node.label, home));
    // Kept for the filter's own clearing only, which runs before the next tick: a query the
    // caller does not pass back must not keep a later clearing from happening.
    if (keepLine) void nextTick(() => (keepLine = false));
    return true;
}
function liftByKey(key: string): void {
    if (lift(key, 'key')) focusNode(key);
}
function shutOpened(current: Carry, keepUnder: string | null): void {
    if (current.opened.length === 0) return;
    const keep = new Set<string>();
    for (let at = keepUnder; at !== null && !keep.has(at);) {
        keep.add(at);
        at = byKey.value.get(at)?.parentKey ?? null;
    }
    setOpenKeys(openKeys.value.filter((key) => !current.opened.includes(key) || keep.has(key)));
}
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}
function drop(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    pointerTarget.value = null;
    ownBranch = false;
    refusedHover.value = false;
    const node = byKey.value.get(current.key);
    if (node === undefined) return;
    const at = treeCarryResolve(scoped.value, current.key, current.place);
    const from = treeCarryResolve(scoped.value, current.key, current.home);
    const dropped = carryLine('Dropped', current.key, current.label, current.place);
    const cancelled = carryLine('Cancelled', current.key, current.label, current.home);
    if (at.parentKey === from.parentKey && at.index === from.index) {
        shutOpened(current, from.parentKey);
        say(dropped);
        if (focus) focusNode(current.key);
        return;
    }
    const lines = { dropped, cancelled };
    let answer: TreeDiagramMoveAnswer;
    try {
        answer = props.move?.({ key: current.key, ...at, node, by: current.by, from });
    } catch {
        settle(current, at.parentKey, lines, false, focus);
        return;
    }
    if (!isThenable(answer)) {
        settle(current, at.parentKey, lines, answer, focus);
        return;
    }
    pending.value = { key: current.key, ...at };
    answer.then(
        (value) => settle(current, at.parentKey, lines, value, focus),
        () => settle(current, at.parentKey, lines, false, focus),
    );
}
function settle(
    current: Carry,
    parentKey: string | null,
    lines: { dropped: string; cancelled: string },
    answer: boolean | string | void,
    focus: boolean,
): void {
    pending.value = null;
    if (answer === false || typeof answer === 'string') {
        if (current.opened.length > 0)
            setOpenKeys(openKeys.value.filter((k) => !current.opened.includes(k)));
        if (typeof answer === 'string') refuse(current.label, answer);
        else say(lines.cancelled);
    } else {
        shutOpened(current, parentKey);
        say(lines.dropped);
    }
    if (focus) focusNode(current.key);
}
function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    pointerTarget.value = null;
    ownBranch = false;
    refusedHover.value = false;
    if (current.by === 'pointer') drag.cancel();
    if (current.opened.length > 0)
        setOpenKeys(openKeys.value.filter((k) => !current.opened.includes(k)));
    say(carryLine('Cancelled', current.key, current.label, current.home));
    if (focus) focusNode(current.key);
}
watch(
    () => carry.value !== null && !byKey.value.has(carry.value.key),
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        if (current.by === 'pointer') drag.cancel();
        say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
    },
);
function carryKeydown(event: KeyboardEvent, key: string): void {
    const current = carry.value!;
    if (current.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    if (key !== current.key) return;
    if (isHeldCarryKey(event)) {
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
    const step = treeCarryKey(
        scoped.value,
        openKeys.value,
        current.key,
        current.place,
        event.key,
        current.dir,
    );
    if (step === null) {
        if (event.key.length === 1) event.preventDefault();
        return;
    }
    event.preventDefault();
    const into = treeCarryResolve(scoped.value, current.key, step.place).parentKey;
    const opens = into !== null && !openKeys.value.includes(into) ? into : undefined;
    if (event.repeat && opens !== undefined) return;
    if (opens !== undefined) {
        setOpen(opens, true);
        carry.value = { ...current, place: step.place, opened: [...current.opened, opens] };
    } else {
        carry.value = { ...current, place: step.place };
    }
    focusNode(current.key);
    say(carryLine('Moved', current.key, current.label, step.place));
}
let blurTimer: ReturnType<typeof setTimeout> | undefined;
function onFocusout(event: Event): void {
    const current = carry.value;
    if (current?.by !== 'key' || keyAt(event.target) !== current.key) return;
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
        if (carry.value === current && document.activeElement !== nodeEls.get(current.key))
            cancel(false);
    }, 0);
}

const rootEl = shallowRef<HTMLElement | null>(null);
const guard = carryEscapeGuard(
    () => rootEl.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === nodeEls.get(current.key));
    },
);
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);

// ---- The pointer -------------------------------------------------------------------------------

const pointerTarget = shallowRef<TreeDiagramPointerTarget | null>(null);
const refusedKeys = computed(
    () =>
        new Set(
            props.nodes
                .filter(
                    (node) =>
                        node.locked === true ||
                        (node.unloaded === true && below.value.get(node.key) === 0),
                )
                .map((node) => node.key),
        ),
);
let ownBranch = false;
/** The pointer is over the dragged node's own branch: the box shows it cannot go there. */
const refusedHover = ref(false);
/** The dragged node's branch, read once a drag, not on every move. */
const carriedKey = computed(() => carry.value?.key);
const dragBranch = computed(() =>
    carriedKey.value === undefined ? new Set<string>() : new Set(branchKeys(carriedKey.value)),
);
function aim(point: { x: number; y: number }): void {
    const current = carry.value;
    const el = canvas.value;
    if (current?.by !== 'pointer' || el === null) return;
    const rect = el.getBoundingClientRect();
    const z = zoomValue.value;
    const at = { x: (point.x - rect.left) / z, y: (point.y - rect.top) / z };
    const next = treeDiagramPointerPlace(scoped.value, layout.value, at, current.key, {
        orientation: props.orientation,
        dir: dir.value,
        // A stack's siblings sit 24px apart, so its drop zone is as wide.
        gap: gap.value.sibling + (props.compact && !across.value ? 24 : 0),
        refuse: refusedKeys.value,
    });
    const over = layout.value.places.find(
        (p) => at.x >= p.x && at.x <= p.x + p.width && at.y >= p.y && at.y <= p.y + p.height,
    );
    const own = next === null && over !== undefined && dragBranch.value.has(over.key);
    if (own && !ownBranch) say(labels.value.treeDiagramOwnBranch);
    ownBranch = own;
    refusedHover.value = own;
    pointerTarget.value = next;
    if (next !== null) carry.value = { ...current, place: next.place };
}
const drag = usePointerDrag(rootEl, {
    axis: 'both',
    containers: () => {
        const element = canvas.value;
        if (element === null) return [];
        const items = drawnPlaces.value.flatMap((place) => {
            const node = nodeEls.get(place.key);
            return node === undefined ? [] : [{ id: place.key, element: node }];
        });
        return [{ id: 'tree', element, items }];
    },
    onChange: (state, previous) => {
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging' && !lift(state.id, 'pointer')) {
            drag.cancel();
            return;
        }
        if (state.point !== null) aim(state.point);
    },
    onDrop: ({ id }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        if (pointerTarget.value === null) {
            const own = ownBranch;
            cancel(false);
            if (own) refuse(current.label, labels.value.treeDiagramOwnBranch);
        } else drop(false);
    },
    onCancel: ({ id, reason }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        if (reason === 'escape') guard.holdEscape();
        cancel(false);
    },
});
const pointerDragging = computed(
    () => carry.value?.by === 'pointer' && drag.state.value.phase === 'dragging',
);
const ghosts = computed(() => (pointerDragging.value ? dragBranch.value : new Set<string>()));
function onNodePointerdown(event: PointerEvent, key: string): void {
    const node = byKey.value.get(key);
    if (node === undefined || !canMove(node) || carry.value?.by === 'key' || pending.value !== null)
        return;
    drag.press(event, key);
}
const copyHost = shallowRef<HTMLElement | null>(null);
const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = rootEl.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    const outer = element.getBoundingClientRect();
    return {
        left: `${origin.left - outer.left + translate.x}px`,
        top: `${origin.top - outer.top + translate.y}px`,
        width: `${origin.width}px`,
        height: `${origin.height}px`,
    };
});
watch(
    copyHost,
    (host) => {
        const key = carry.value?.key;
        const source = key === undefined ? undefined : nodeEls.get(key);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.remove(...C.TREE_DIAGRAM_GHOST.split(' '));
        copy.classList.add(...C.TREE_DIAGRAM_NODE_LIFTED.split(' '));
        copy.style.left = '0px';
        copy.style.top = '0px';
        host.replaceChildren(copy);
    },
    { flush: 'post' },
);
const dropLine = computed(() => {
    const line = pointerTarget.value?.line;
    if (line === null || line === undefined) return null;
    // Placed and drawn long at the zoom, the line keeps its 2px.
    const z = zoomValue.value;
    const upright = line.width <= line.height;
    return {
        left: `${upright ? (line.x + 1) * z - 1 : line.x * z}px`,
        top: `${upright ? line.y * z : (line.y + 1) * z - 1}px`,
        width: `${upright ? 2 : line.width * z}px`,
        height: `${upright ? line.height * z : 2}px`,
    };
});

onBeforeUnmount(() => {
    box.value?.removeEventListener('gesturestart', onGesturestart);
    box.value?.removeEventListener('gesturechange', onGesturechange);
    box.value?.removeEventListener('touchmove', onTouchmove);
    guard.dispose();
    clearTimeout(blurTimer);
    clearTimeout(prefixTimer);
    clearTimeout(refusalTimer);
    clearTimeout(wheelEnd);
});

// ---- Drawing -----------------------------------------------------------------------------------

function nodeOf(key: string): TreeDiagramNode | undefined {
    return byKey.value.get(key);
}
function moreCount(key: string): number | null {
    const node = nodeOf(key);
    const count = below.value.get(key) ?? 0;
    if (count > 0) return count;
    return node?.unloaded === true ? null : 0;
}
function nameOf(place: TreeDiagramPlace): string {
    const node = nodeOf(place.key);
    if (node === undefined) return labels.value.treeDiagramLoadFailed;
    const parts = [node.label];
    if (node.detail !== undefined && node.detail !== '') parts.push(node.detail);
    const more = moreCount(place.key);
    if (place.hasChildren && !place.open && more !== null && more > 0) {
        parts.push(formatLabel(labels.value.treeDiagramMore, { count: more }));
    }
    if (pending.value?.key === place.key) {
        parts.push(formatLabel(labels.value.treeDiagramMoving, { label: node.label }));
    }
    return parts.join(', ');
}
function marks(text: string) {
    return filtering.value ? treeDiagramMarks(text, query.value) : [{ text, hit: false }];
}
function nodeClass(place: TreeDiagramPlace): string {
    const node = nodeOf(place.key);
    const base =
        slots.node !== undefined
            ? C.TREE_DIAGRAM_CUSTOM
            : props.template === 'pill'
              ? C.TREE_DIAGRAM_PILL
              : C.TREE_DIAGRAM_NODE;
    const target = pointerTarget.value;
    return cn(
        'group/tree-node',
        base,
        props.template === 'card' &&
            slots.node === undefined &&
            node?.tone !== undefined &&
            C.TREE_DIAGRAM_EDGE[node.tone],
        currentKey.value === place.key && C.TREE_DIAGRAM_CURRENT,
        selectedSet.value.has(place.key) && C.TREE_DIAGRAM_NODE_SELECTED,
        node?.disabled === true && C.TREE_DIAGRAM_NODE_DISABLED,
        pending.value?.key === place.key && C.TREE_DIAGRAM_NODE_BUSY,
        target?.into === place.key && C.TREE_DIAGRAM_NODE_INTO,
        carry.value?.by === 'key' && carry.value.key === place.key && C.TREE_DIAGRAM_NODE_LIFTED,
        ghosts.value.has(place.key) && C.TREE_DIAGRAM_GHOST,
    );
}
function linkClass(key: string): string {
    return cn(C.TREE_DIAGRAM_LINK, pathKeys.value.has(key) && C.TREE_DIAGRAM_LINK_PATH);
}
const trail = computed(() => {
    if (root.value === null || !byKey.value.has(root.value)) return [];
    return treeDiagramPath(props.nodes, root.value);
});
const zoomPercent = computed(() =>
    formatLabel(labels.value.treeDiagramZoom, { percent: Math.round(zoomValue.value * 100) }),
);
// Nothing is scaled but a node's content: every place is drawn at the zoom, so a ring keeps its
// 2px whatever the zoom.
const canvasStyle = computed(() => ({
    width: `${Math.ceil(layout.value.width * zoomValue.value)}px`,
    height: `${Math.ceil(layout.value.height * zoomValue.value)}px`,
}));
function placeStyle(place: TreeDiagramPlace) {
    const z = zoomValue.value;
    return {
        left: `${place.x * z}px`,
        top: `${place.y * z}px`,
        width: `${place.width * z}px`,
        height: `${place.height * z}px`,
    };
}
/** A card's start edge, which its content stands beside. */
const edge = computed(() => (props.template === 'card' && slots.node === undefined ? 4 : 0));
function innerStyle(place: TreeDiagramPlace) {
    const z = zoomValue.value;
    return {
        width: `${(place.width * z - edge.value) / z}px`,
        height: `${place.height}px`,
        transform: z === 1 ? undefined : `scale(${z})`,
    };
}
function stubAt(place: TreeDiagramPlace) {
    const z = zoomValue.value;
    return { left: `${place.stub.x2 * z}px`, top: `${place.stub.y2 * z}px` };
}
const onCard = computed(() => props.surface === 'card');
function innerClass(): string {
    if (slots.node !== undefined) return C.TREE_DIAGRAM_CUSTOM_INNER;
    return props.template === 'pill' ? C.TREE_DIAGRAM_PILL_INNER : C.TREE_DIAGRAM_NODE_INNER;
}
function outlineDepth(row: TreeRow<{ key: string; label: string }>): number {
    return row.level - 1;
}
function rootAttrs(): Record<string, unknown> {
    return consumerFirst(
        { ...attrs },
        {
            onKeydown,
            onFocusin,
            onFocusout,
            onContextmenu,
        },
    );
}
</script>

<template>
    <div
        ref="rootEl"
        v-bind="rootAttrs()"
        data-slot="tree-diagram"
        :class="cn(C.TREE_DIAGRAM, 'relative', props.class)"
    >
        <div
            v-if="toolbar || trail.length > 0"
            data-slot="tree-diagram-head"
            :class="C.TREE_DIAGRAM_HEAD"
        >
            <nav
                v-if="trail.length > 0"
                :aria-label="labels.treeDiagramShownFrom"
                :class="C.TREE_DIAGRAM_TRAIL"
            >
                <ol :class="C.TREE_DIAGRAM_TRAIL_LIST">
                    <li :class="C.TREE_DIAGRAM_TRAIL_ITEM">
                        <button
                            type="button"
                            data-slot="tree-diagram-crumb"
                            :class="C.TREE_DIAGRAM_TRAIL_LINK"
                            @click="root = null"
                        >
                            {{ label }}
                        </button>
                        <span aria-hidden="true" :class="C.TREE_DIAGRAM_TRAIL_SEPARATOR"
                            ><CaretGlyph direction="right" class="size-[13px]"
                        /></span>
                    </li>
                    <template v-for="(key, at) in trail" :key="key">
                        <li v-if="at < trail.length - 1" :class="C.TREE_DIAGRAM_TRAIL_ITEM">
                            <button
                                type="button"
                                data-slot="tree-diagram-crumb"
                                :class="C.TREE_DIAGRAM_TRAIL_LINK"
                                @click="root = key"
                            >
                                {{ nodeOf(key)?.label }}
                            </button>
                            <span aria-hidden="true" :class="C.TREE_DIAGRAM_TRAIL_SEPARATOR"
                                ><CaretGlyph direction="right" class="size-[13px]"
                            /></span>
                        </li>
                        <li v-else :class="C.TREE_DIAGRAM_TRAIL_ITEM">
                            <span aria-current="page" :class="C.TREE_DIAGRAM_TRAIL_CURRENT">{{
                                nodeOf(key)?.label
                            }}</span>
                        </li>
                    </template>
                </ol>
            </nav>
            <span v-else :class="C.TREE_DIAGRAM_TITLE_HEAD">{{ label }}</span>
            <template v-if="toolbar">
                <SearchField
                    v-model="query"
                    data-slot="tree-diagram-find"
                    :label="labels.treeDiagramFind"
                    :placeholder="labels.treeDiagramFind"
                    :class="C.TREE_DIAGRAM_FIND"
                    @keydown="onFilterKeydown"
                />
                <span
                    v-if="filtering"
                    data-slot="tree-diagram-count"
                    aria-hidden="true"
                    :class="C.TREE_DIAGRAM_COUNT"
                    >{{ matchLine }}</span
                >
                <Button
                    v-if="filtering"
                    variant="ghost"
                    size="icon-sm"
                    data-slot="tree-diagram-previous"
                    :aria-label="labels.treeDiagramPrevious"
                    :disabled="matches.keys.length === 0"
                    @click="stepHit(-1)"
                    ><ChevronUpIcon
                /></Button>
                <Button
                    v-if="filtering"
                    variant="ghost"
                    size="icon-sm"
                    data-slot="tree-diagram-next"
                    :aria-label="labels.treeDiagramNext"
                    :disabled="matches.keys.length === 0"
                    @click="stepHit(1)"
                    ><ChevronDownIcon
                /></Button>
                <Dropdown
                    :label="labels.treeDiagramLevels"
                    :items="levels"
                    data-slot="tree-diagram-levels"
                />
            </template>
        </div>

        <template v-if="nodes.length === 0">
            <div data-slot="tree-diagram-empty">
                <slot name="empty"
                    ><div :class="C.TREE_DIAGRAM_EMPTY">{{ labels.treeDiagramEmpty }}</div></slot
                >
            </div>
        </template>

        <div
            v-else-if="outline"
            role="tree"
            data-slot="tree-diagram-outline"
            :aria-label="label"
            :aria-multiselectable="selection === 'multiple' ? 'true' : undefined"
            :class="C.TREE_DIAGRAM_OUTLINE"
        >
            <div
                v-for="row in visible"
                :key="row.row.key"
                :ref="nodeRef(row.row.key)"
                role="treeitem"
                data-slot="tree-diagram-row"
                :data-tree-key="row.row.key"
                :data-selected="selectedSet.has(row.row.key) ? '' : undefined"
                :tabindex="row.row.key === entry ? 0 : -1"
                :aria-level="row.level"
                :aria-setsize="row.setSize"
                :aria-posinset="row.position"
                :aria-expanded="row.hasChildren ? row.open : undefined"
                :aria-selected="
                    selection === 'none' || failedParent(row.row.key) !== null
                        ? undefined
                        : selectedSet.has(row.row.key)
                "
                :aria-disabled="nodeOf(row.row.key)?.disabled ? 'true' : undefined"
                :aria-busy="
                    loadState.get(row.row.key) === 'loading' || pending?.key === row.row.key
                        ? 'true'
                        : undefined
                "
                :class="
                    cn(
                        C.TREE_DIAGRAM_OUTLINE_ROW,
                        selectedSet.has(row.row.key) && C.TREE_DIAGRAM_OUTLINE_SELECTED,
                        nodeOf(row.row.key)?.disabled && C.TREE_DIAGRAM_NODE_DISABLED,
                    )
                "
                :style="{ paddingInlineStart: C.treeDiagramIndent(outlineDepth(row)) }"
                @click="onNodeClick($event, row.row.key)"
            >
                <template v-if="failedParent(row.row.key) !== null">
                    <span :class="C.TREE_DIAGRAM_OUTLINE_TEXT">
                        <span :class="C.TREE_DIAGRAM_FAILED_TEXT">{{
                            labels.treeDiagramLoadFailed
                        }}</span>
                        <span :class="C.TREE_DIAGRAM_RETRY">{{ labels.treeDiagramRetry }}</span>
                    </span>
                </template>
                <template v-else>
                    <span
                        :class="
                            cn(
                                C.TREE_DIAGRAM_OUTLINE_TEXT,
                                nodeOf(row.row.key)?.tone &&
                                    C.TREE_DIAGRAM_EDGE[nodeOf(row.row.key)!.tone!],
                            )
                        "
                    >
                        <span :class="C.TREE_DIAGRAM_TITLE">{{ nodeOf(row.row.key)?.label }}</span>
                        <span
                            v-if="nodeOf(row.row.key)?.detail"
                            :class="C.TREE_DIAGRAM_OUTLINE_DETAIL"
                            >{{ nodeOf(row.row.key)?.detail }}</span
                        >
                    </span>
                    <Spinner v-if="loadState.get(row.row.key) === 'loading'" size="sm" />
                    <span
                        v-else-if="row.hasChildren && !row.open && moreCount(row.row.key) !== 0"
                        aria-hidden="true"
                        :class="C.TREE_DIAGRAM_OUTLINE_MORE"
                        >{{
                            moreCount(row.row.key) === null ? '+' : `+${moreCount(row.row.key)}`
                        }}</span
                    >
                </template>
            </div>
        </div>

        <div v-else :class="C.TREE_DIAGRAM_WRAP">
            <div
                ref="box"
                dir="ltr"
                data-slot="tree-diagram-box"
                :class="cn(C.TREE_DIAGRAM_BOX, refusedHover && C.TREE_DIAGRAM_BOX_REFUSED)"
                @scroll.passive="readScroll"
                @pointerdown="onBoxPointerdown"
                @pointermove="onBoxPointermove"
                @pointerup="onBoxPointerup"
                @pointercancel="onBoxPointerup"
                @wheel="onWheel"
            >
                <div
                    ref="canvas"
                    role="tree"
                    data-slot="tree-diagram-canvas"
                    :dir="dir"
                    :aria-label="label"
                    :aria-multiselectable="selection === 'multiple' ? 'true' : undefined"
                    :class="C.TREE_DIAGRAM_CANVAS"
                    :style="canvasStyle"
                >
                    <svg
                        aria-hidden="true"
                        :class="C.TREE_DIAGRAM_LINKS"
                        :width="Math.ceil(layout.width * zoomValue)"
                        :height="Math.ceil(layout.height * zoomValue)"
                        :viewBox="`0 0 ${Math.ceil(layout.width * zoomValue) / zoomValue} ${Math.ceil(layout.height * zoomValue) / zoomValue}`"
                        preserveAspectRatio="xMinYMin meet"
                    >
                        <path
                            v-for="link in drawnLinks"
                            :key="link.key"
                            data-slot="tree-diagram-link"
                            :d="link.d"
                            :class="linkClass(link.key)"
                        />
                        <template v-for="place in drawnPlaces" :key="`stub-${place.key}`">
                            <line
                                v-if="
                                    place.hasChildren &&
                                    !place.open &&
                                    (moreCount(place.key) !== 0 ||
                                        loadState.get(place.key) === 'loading')
                                "
                                :x1="place.stub.x1"
                                :y1="place.stub.y1"
                                :x2="place.stub.x2"
                                :y2="place.stub.y2"
                                :class="C.TREE_DIAGRAM_STUB"
                            />
                        </template>
                    </svg>
                    <template v-for="place in drawnPlaces" :key="place.key">
                        <div
                            :ref="nodeRef(place.key)"
                            role="treeitem"
                            data-slot="tree-diagram-node"
                            :data-tree-key="place.key"
                            :data-drop="pointerTarget?.into === place.key ? '' : undefined"
                            :tabindex="place.key === entry ? 0 : -1"
                            :aria-label="nameOf(place)"
                            :aria-level="place.level"
                            :aria-setsize="place.setSize"
                            :aria-posinset="place.position"
                            :aria-expanded="place.hasChildren ? place.open : undefined"
                            :aria-selected="
                                selection === 'none' || failedParent(place.key) !== null
                                    ? undefined
                                    : selectedSet.has(place.key)
                            "
                            :aria-disabled="nodeOf(place.key)?.disabled ? 'true' : undefined"
                            :aria-busy="
                                loadState.get(place.key) === 'loading' || pending?.key === place.key
                                    ? 'true'
                                    : undefined
                            "
                            :class="nodeClass(place)"
                            :style="placeStyle(place)"
                            @click="onNodeClick($event, place.key)"
                            @pointerdown="onNodePointerdown($event, place.key)"
                        >
                            <span
                                data-slot="tree-diagram-node-content"
                                :class="innerClass()"
                                :style="innerStyle(place)"
                            >
                                <template v-if="failedParent(place.key) !== null">
                                    <span :class="C.TREE_DIAGRAM_TEXT">
                                        <span :class="C.TREE_DIAGRAM_FAILED_TEXT">{{
                                            labels.treeDiagramLoadFailed
                                        }}</span>
                                        <span :class="C.TREE_DIAGRAM_RETRY">{{
                                            labels.treeDiagramRetry
                                        }}</span>
                                    </span>
                                </template>
                                <slot
                                    v-else-if="slots.node"
                                    name="node"
                                    :node="nodeOf(place.key)!"
                                    :selected="selectedSet.has(place.key)"
                                    :open="place.open"
                                    :matches="hitSet.has(place.key)"
                                />
                                <template v-else-if="template === 'pill'">
                                    <span
                                        aria-hidden="true"
                                        :class="
                                            cn(
                                                C.TREE_DIAGRAM_DOT,
                                                stateToneDotClasses[
                                                    nodeOf(place.key)?.tone ?? 'neutral'
                                                ],
                                            )
                                        "
                                    />
                                    <span :class="C.TREE_DIAGRAM_TITLE"
                                        ><template
                                            v-for="(part, at) in marks(nodeOf(place.key)!.label)"
                                            :key="at"
                                            ><mark v-if="part.hit" :class="C.TREE_DIAGRAM_HIT">{{
                                                part.text
                                            }}</mark
                                            ><template v-else>{{ part.text }}</template></template
                                        ></span
                                    >
                                </template>
                                <template v-else>
                                    <span
                                        v-if="nodeOf(place.key)?.face"
                                        aria-hidden="true"
                                        :class="C.TREE_DIAGRAM_FACE"
                                    >
                                        {{ nodeOf(place.key)!.face!.initials }}
                                        <img
                                            v-if="nodeOf(place.key)!.face!.src"
                                            alt=""
                                            :src="nodeOf(place.key)!.face!.src"
                                            :class="C.TREE_DIAGRAM_FACE_PICTURE"
                                        />
                                    </span>
                                    <span
                                        v-else-if="nodeOf(place.key)?.icon"
                                        aria-hidden="true"
                                        :class="C.TREE_DIAGRAM_ICON"
                                        ><component :is="nodeOf(place.key)!.icon"
                                    /></span>
                                    <span :class="C.TREE_DIAGRAM_TEXT">
                                        <span :class="C.TREE_DIAGRAM_TITLE"
                                            ><template
                                                v-for="(part, at) in marks(
                                                    nodeOf(place.key)!.label,
                                                )"
                                                :key="at"
                                                ><mark
                                                    v-if="part.hit"
                                                    :class="C.TREE_DIAGRAM_HIT"
                                                    >{{ part.text }}</mark
                                                ><template v-else>{{
                                                    part.text
                                                }}</template></template
                                            ></span
                                        >
                                        <span
                                            v-if="nodeOf(place.key)?.detail"
                                            :class="C.TREE_DIAGRAM_DETAIL"
                                            ><template
                                                v-for="(part, at) in marks(
                                                    nodeOf(place.key)!.detail!,
                                                )"
                                                :key="at"
                                                ><mark
                                                    v-if="part.hit"
                                                    :class="C.TREE_DIAGRAM_HIT"
                                                    >{{ part.text }}</mark
                                                ><template v-else>{{
                                                    part.text
                                                }}</template></template
                                            ></span
                                        >
                                    </span>
                                </template>
                            </span>
                        </div>
                        <span
                            v-if="
                                place.hasChildren &&
                                !place.open &&
                                loadState.get(place.key) === 'loading'
                            "
                            aria-hidden="true"
                            data-slot="tree-diagram-loading"
                            :class="C.TREE_DIAGRAM_LOADING"
                            :style="stubAt(place)"
                            ><Spinner size="sm"
                        /></span>
                        <span
                            v-else-if="
                                place.hasChildren && !place.open && moreCount(place.key) !== 0
                            "
                            aria-hidden="true"
                            data-slot="tree-diagram-more"
                            :class="C.TREE_DIAGRAM_MORE"
                            :style="stubAt(place)"
                            @click="toggleBranch(place.key)"
                            >{{
                                moreCount(place.key) === null ? '+' : `+${moreCount(place.key)}`
                            }}</span
                        >
                    </template>
                    <div
                        v-if="dropLine"
                        aria-hidden="true"
                        data-slot="tree-diagram-drop-line"
                        :class="C.TREE_DIAGRAM_DROP_LINE"
                        :style="dropLine"
                    />
                </div>
            </div>
            <div
                v-if="toolbar"
                data-slot="tree-diagram-zoom"
                :class="cn(C.TREE_DIAGRAM_ZOOM_PLATE, onCard && C.TREE_DIAGRAM_ON_CARD)"
            >
                <button
                    type="button"
                    data-slot="tree-diagram-zoom-in"
                    :aria-label="labels.locationMapZoomIn"
                    :aria-disabled="zoomValue >= TREE_DIAGRAM_ZOOM_MAX ? 'true' : undefined"
                    :class="C.TREE_DIAGRAM_ZOOM"
                    @click="
                        zoomValue < TREE_DIAGRAM_ZOOM_MAX &&
                        setZoom(zoomValue + TREE_DIAGRAM_ZOOM_STEP)
                    "
                >
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    data-slot="tree-diagram-zoom-out"
                    :aria-label="labels.locationMapZoomOut"
                    :aria-disabled="zoomValue <= TREE_DIAGRAM_ZOOM_MIN ? 'true' : undefined"
                    :class="C.TREE_DIAGRAM_ZOOM"
                    @click="
                        zoomValue > TREE_DIAGRAM_ZOOM_MIN &&
                        setZoom(zoomValue - TREE_DIAGRAM_ZOOM_STEP)
                    "
                >
                    <MinusIcon />
                </button>
                <button
                    type="button"
                    data-slot="tree-diagram-fit"
                    :aria-label="labels.treeDiagramFit"
                    :title="zoomPercent"
                    :class="C.TREE_DIAGRAM_ZOOM"
                    @click="fitTo()"
                >
                    <LocateIcon />
                </button>
                <button
                    type="button"
                    data-slot="tree-diagram-fit-branch"
                    :aria-label="labels.treeDiagramFitBranch"
                    :class="C.TREE_DIAGRAM_ZOOM"
                    @click="fitBranch()"
                >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                        <rect
                            x="5.5"
                            y="1.5"
                            width="5"
                            height="4"
                            rx="1"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.3"
                        />
                        <path
                            d="M8 5.5v3M4 8.5h8M4 8.5v2M12 8.5v2"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.3"
                        />
                        <rect
                            x="1.5"
                            y="10.5"
                            width="5"
                            height="4"
                            rx="1"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.3"
                        />
                        <rect
                            x="9.5"
                            y="10.5"
                            width="5"
                            height="4"
                            rx="1"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.3"
                        />
                    </svg>
                </button>
            </div>
            <svg
                v-if="minimap"
                aria-hidden="true"
                data-slot="tree-diagram-minimap"
                :class="cn(C.TREE_DIAGRAM_MINIMAP, onCard && C.TREE_DIAGRAM_ON_CARD)"
                :width="Math.ceil(layout.width * minimapScale)"
                :height="Math.ceil(layout.height * minimapScale)"
                @click="onMinimap"
            >
                <g>
                    <rect
                        v-for="place in layout.places"
                        :key="place.key"
                        :x="place.x * minimapScale"
                        :y="place.y * minimapScale"
                        :width="place.width * minimapScale"
                        :height="place.height * minimapScale"
                        :class="C.TREE_DIAGRAM_MINIMAP_NODE"
                    />
                    <rect
                        :x="(Math.max(0, scroll.x - boxPad.x) / zoomValue) * minimapScale"
                        :y="(Math.max(0, scroll.y - boxPad.y) / zoomValue) * minimapScale"
                        :width="(scroll.width / zoomValue) * minimapScale"
                        :height="(scroll.height / zoomValue) * minimapScale"
                        :class="C.TREE_DIAGRAM_MINIMAP_VIEW"
                    />
                </g>
            </svg>
            <div
                v-if="copyStyle"
                ref="copyHost"
                aria-hidden="true"
                :class="C.TREE_DIAGRAM_COPY"
                :style="copyStyle"
            />
        </div>

        <div v-if="carry?.by === 'key'" data-slot="tree-diagram-hint" :class="C.TREE_DIAGRAM_HINT">
            <span :class="C.TREE_DIAGRAM_HINT_GROUP"
                ><Keycap :keys="['↑']" /><Keycap :keys="['↓']" />{{ labels.treeNavHintPlace }}</span
            >
            <span aria-hidden="true">·</span>
            <span :class="C.TREE_DIAGRAM_HINT_GROUP"
                ><Keycap :keys="[carry.dir === 'rtl' ? '←' : '→']" />{{
                    labels.treeDiagramKeyInto
                }}</span
            >
            <span aria-hidden="true">·</span>
            <span :class="C.TREE_DIAGRAM_HINT_GROUP"
                ><Keycap :keys="[carry.dir === 'rtl' ? '→' : '←']" />{{
                    labels.treeNavHintOut
                }}</span
            >
            <span aria-hidden="true">·</span>
            <span :class="C.TREE_DIAGRAM_HINT_GROUP"
                ><Keycap :keys="[labels.sortableListKeySpace]" />{{
                    labels.sortableListHintDrop
                }}</span
            >
            <span aria-hidden="true">·</span>
            <span :class="C.TREE_DIAGRAM_HINT_GROUP"
                ><Keycap :keys="['Esc']" />{{ labels.treeNavHintCancel }}</span
            >
        </div>
        <div
            v-if="refusal !== null"
            data-slot="tree-diagram-refusal"
            :class="C.TREE_DIAGRAM_REFUSAL"
        >
            {{ refusal }}
        </div>
        <span
            data-slot="tree-diagram-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement || matchLine }}</span
        >
        <span data-slot="tree-diagram-alert" role="alert" aria-atomic="true" class="sr-only">{{
            alertText
        }}</span>
        <RowActionsMenu
            v-model:open="menuOpen"
            v-model:point="menuPoint"
            :kebab="false"
            :actions="menuActions"
            :menu-label="menuLabel"
            :return-focus="returnFocus"
        />
    </div>
</template>
