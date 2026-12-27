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
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import type {
    CSSProperties,
    HTMLAttributes,
    KeyboardEvent as ReactKeyboardEvent,
    MouseEvent as ReactMouseEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { hasContent } from '../../lib/slotContent';
import { stateToneDotClasses } from '../badge';
import { Button } from '../button/Button';
import { Dropdown } from '../dropdown/Dropdown';
import type { DropdownItem } from '../dropdown/dropdownItem';
import { ChevronDownIcon, ChevronUpIcon, LocateIcon, MinusIcon, PlusIcon } from '../icon';
import { Keycap } from '../keycap/Keycap';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import { SearchField } from '../search-field/SearchField';
import { Spinner } from '../spinner/Spinner';
import * as C from './treeDiagramClasses';
import type {
    TreeDiagramAction,
    TreeDiagramMoveAnswer,
    TreeDiagramMoveRequest,
    TreeDiagramNode,
    TreeDiagramNodeSlotProps,
} from './types';

type Selection = string | string[] | null;

export interface TreeDiagramProps<S extends Selection = Selection> extends Omit<
    HTMLAttributes<HTMLDivElement>,
    'onSelect' | 'children' | 'onLoad'
> {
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
    /** `single` (the default), `multiple` or `none`. */
    selection?: 'single' | 'multiple' | 'none';
    /** The open nodes, controlled; `openDepth` decides while neither is given. */
    open?: string[];
    /** The open nodes at first, while `open` is not given. */
    defaultOpen?: string[];
    /** The open nodes changed. */
    onOpenChange?: (open: string[]) => void;
    /** The deepest level open at first: 2. */
    openDepth?: number;
    /** The selected node (a list of keys under `multiple`), or `null`. */
    selected?: S;
    /** The selection at first, while `selected` is not given. */
    defaultSelected?: S;
    /** The selection changed. */
    onSelectedChange?: (selected: S) => void;
    /** The node the tree is shown from, or `null` for its true root. */
    root?: string | null;
    /** The node the tree is shown from at first, while `root` is not given. */
    defaultRoot?: string | null;
    /** The node the tree is shown from changed. */
    onRootChange?: (root: string | null) => void;
    /** The filter's text. */
    query?: string;
    /** The filter text at first, while `query` is not given. */
    defaultQuery?: string;
    /** The filter text changed. */
    onQueryChange?: (query: string) => void;
    /** The zoom, from 0.25 to 2. */
    zoom?: number;
    /** The zoom at first, while `zoom` is not given. */
    defaultZoom?: number;
    /** The zoom changed. */
    onZoomChange?: (zoom: number) => void;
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
    onLoad?: (key: string) => Promise<unknown>;
    /** A node was moved: the answer keeps it or puts it back. */
    onMove?: (move: TreeDiagramMoveRequest) => TreeDiagramMoveAnswer;
    /** A node's own menu rows, after the family's. */
    actions?: (node: TreeDiagramNode) => TreeDiagramAction[];
    /** Enter on a node, or "Open" in its menu. */
    onNodeOpen?: (node: TreeDiagramNode) => void;
    /** The filter's current hit changed: its index from 1, the count and its key. */
    onMatchChange?: (match: { index: number; count: number; key: string | null }) => void;
    /** A card's content, in the card's box. It must hold nothing that can be pressed. */
    renderNode?: (props: TreeDiagramNodeSlotProps) => ReactNode;
    /** What an empty tree draws. */
    empty?: ReactNode;
}

interface Carry {
    key: string;
    label: string;
    by: 'key' | 'pointer';
    place: TreeCarryPlace;
    home: TreeCarryPlace;
    opened: string[];
    dir: 'ltr' | 'rtl';
}

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const REFUSAL_MS = 6000;
/** How fast the wheel zooms: a notch of 100px takes the zoom by about a fifth. */
const WHEEL_RATE = 0.002;
/** What a press on the canvas leaves alone: a node, the "+n" count, a control. */
const PAN_SKIP = '[role="treeitem"], [data-slot="tree-diagram-more"], button, a, input, [tabindex]';
/** How far the pointer moves before a press is a pan and the box holds the pointer. */
const PAN_SLOP = 3;
const FAILED = '\u0000failed';
const failedKeyOf = (key: string): string => `${key}${FAILED}`;
const failedParent = (key: string): string | null =>
    key.endsWith(FAILED) ? key.slice(0, -FAILED.length) : null;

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
 * THE KEYBOARD. The tree view's keys from core's `treeNavKey` and type-ahead; Space selects
 * (toggles under `multiple`), Enter is `onNodeOpen`, Shift+F10 or the ContextMenu key opens the
 * node's menu. Under `multiple`, Shift with an arrow extends, Shift+Space selects the range and
 * Ctrl+A every drawn node. `+` or `=` and `-` zoom by 25% about the focused node, `/` goes to the
 * filter and PageUp and PageDown pan (with Shift on the inline axis).
 *
 * THE VIEW, THE FILTER AND MOVING NODES are the Vue family's: the zoom plate after the tree in the
 * tab order, Ctrl with the wheel, a drag on the empty canvas, `virtual` above 200 drawn nodes; a
 * filter that hides what it does not find and shuts only what it opened; the sortable tree's carry
 * from the menu's Move and a pointer drag with the "into" mark or a drop line, answered by
 * `onMove`.
 */
export function TreeDiagram<S extends Selection = Selection>({
    nodes,
    label,
    orientation = 'down',
    compact = false,
    template = 'card',
    selection = 'single',
    open: openProp,
    defaultOpen,
    onOpenChange,
    openDepth = 2,
    selected: selectedProp,
    defaultSelected,
    onSelectedChange,
    root: rootProp,
    defaultRoot,
    onRootChange,
    query: queryProp,
    defaultQuery,
    onQueryChange,
    zoom: zoomProp,
    defaultZoom,
    onZoomChange,
    highlightPath = true,
    minimap = false,
    virtual,
    toolbar = true,
    compactBelow = 'sm',
    surface = 'page',
    fit = false,
    onLoad,
    onMove,
    actions,
    onNodeOpen,
    onMatchChange,
    renderNode,
    empty,
    className,
    ...rest
}: TreeDiagramProps<S>) {
    const labels = useFamilyLabels(TREE_DIAGRAM_LABELS);
    const wide = useBreakpoint(compactBelow === false ? 'sm' : compactBelow, { initial: true });
    const outline = compactBelow !== false && !wide;

    const byKey = useMemo(() => new Map(nodes.map((node) => [node.key, node])), [nodes]);
    const [initialOpen] = useState(() => defaultOpen ?? treeDiagramOpenTo(nodes, openDepth));
    const [openState, writeOpen] = useControllableState<string[]>({
        value: openProp,
        defaultValue: initialOpen,
        onChange: onOpenChange,
    });
    /**
     * While `open` is not given and nobody has opened or shut a node (`touched`), the open set is
     * `openDepth` deep, as the prop and the rows change, and what the filter opened.
     */
    const [touched, setTouched] = useState(defaultOpen !== undefined);
    /** The nodes the filter opened, shut again when it is cleared. */
    const [filterOpened, setFilterOpened] = useState<string[]>([]);
    const filterRef = useRef<string[]>([]);
    const untouched = !touched && openProp === undefined;
    const ownOpen = useMemo(
        () => [...new Set([...treeDiagramOpenTo(nodes, openDepth), ...filterOpened])],
        [nodes, openDepth, filterOpened],
    );
    const openKeys = untouched ? ownOpen : openState;
    const openRef = useRef(openKeys);
    useLayoutEffect(() => {
        openRef.current = openKeys;
    });
    /** Every change a person makes to the open set comes through here. */
    const setOpenKeys = (keys: string[]) => {
        const next = [...new Set(keys)];
        openRef.current = next;
        setTouched(true);
        writeOpen(next);
    };
    const [selectedValue, writeSelected] = useControllableState<Selection>({
        value: selectedProp,
        defaultValue: defaultSelected ?? null,
        onChange: onSelectedChange as ((value: Selection) => void) | undefined,
    });
    const [root, setRoot] = useControllableState<string | null>({
        value: rootProp,
        defaultValue: defaultRoot ?? null,
        onChange: onRootChange,
    });
    const [query, setQuery] = useControllableState<string>({
        value: queryProp,
        defaultValue: defaultQuery ?? '',
        onChange: onQueryChange,
    });
    const [zoomRaw, writeZoom] = useControllableState<number>({
        value: zoomProp,
        defaultValue: defaultZoom ?? 1,
        onChange: onZoomChange,
    });
    const zoomValue = treeDiagramClampZoom(zoomRaw);

    const selectedKeys = useMemo<string[]>(() => {
        if (selectedValue === null || selectedValue === undefined) return [];
        return Array.isArray(selectedValue) ? selectedValue : [selectedValue];
    }, [selectedValue]);
    const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

    // ---- Loading -------------------------------------------------------------------------------

    const [loadState, setLoadState] = useState(() => new Map<string, 'loading' | 'failed'>());
    const loadRef = useRef(loadState);
    useLayoutEffect(() => {
        loadRef.current = loadState;
    });
    const startLoad = (key: string) => {
        if (onLoad === undefined || loadRef.current.get(key) === 'loading') return;
        const next = new Map(loadRef.current);
        next.set(key, 'loading');
        loadRef.current = next;
        setLoadState(next);
        let answer: Promise<unknown>;
        try {
            answer = onLoad(key);
        } catch {
            answer = Promise.reject(new Error('load'));
        }
        answer.then(
            () =>
                setLoadState((now) => {
                    const done = new Map(now);
                    done.delete(key);
                    return done;
                }),
            () =>
                setLoadState((now) => {
                    const failed = new Map(now);
                    failed.set(key, 'failed');
                    return failed;
                }),
        );
    };
    const setOpen = (key: string, value: boolean) => {
        const now = openRef.current.includes(key);
        if (now === value) return;
        setOpenKeys(value ? [...openRef.current, key] : openRef.current.filter((k) => k !== key));
    };
    // An `unloaded` node that is newly open asks for its children, whoever opened it: a key, `*`,
    // the menu, "Open everything", the filter or the caller's `open`.
    const latestLoad = useRef(startLoad);
    useLayoutEffect(() => {
        latestLoad.current = startLoad;
    });
    // Empty at first, so a node open from the first render asks for its children too.
    const loadedOpen = useRef<string[]>([]);
    useEffect(() => {
        const before = new Set(loadedOpen.current);
        loadedOpen.current = openKeys;
        for (const key of openKeys) {
            if (!before.has(key) && byKey.get(key)?.unloaded === true) latestLoad.current(key);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openKeys]);

    // ---- The nodes in scope ----------------------------------------------------------------------

    /** The polite line: a carry's step, a zoom, a refusal under the pointer; else the filter's count. */
    const [announcement, setAnnouncement] = useState('');

    const scoped = useMemo<TreeDiagramNode[]>(
        () => (root === null ? nodes : treeDiagramScope(nodes, root)),
        [nodes, root],
    );

    const matches = useMemo(() => treeDiagramMatches(scoped, query), [scoped, query]);
    const filtering = query.trim() !== '';
    const hitSet = useMemo(() => new Set(matches.keys), [matches]);
    const [currentHit, setCurrentHit] = useState(0);
    const latestMatch = useRef(onMatchChange);
    const latestOpenChange = useRef(onOpenChange);
    useLayoutEffect(() => {
        latestMatch.current = onMatchChange;
        latestOpenChange.current = onOpenChange;
    });
    /** A lift clears the filter itself, and keeps the line it says. */
    const keepLine = useRef(false);
    // The filter opens the paths to its hits, on every new set of rows too; untouched, what it
    // opens is its own, so a filter given at mount does not count as a person opening a node.
    useEffect(() => {
        if (query.trim() === '') return;
        const now = new Set(openRef.current);
        const add = matches.open.filter((key) => !now.has(key));
        if (add.length === 0) return;
        filterRef.current = [...filterRef.current, ...add];
        if (untouched) {
            setFilterOpened(filterRef.current);
            latestOpenChange.current?.([...openRef.current, ...add]);
        } else setOpenKeys([...openRef.current, ...add]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [matches]);
    // Only a new filter or a new set of hits starts at the first hit and speaks the count again:
    // rows that change under the same hits (a drop, a load) keep the line they said.
    const hitsKey = `${query.trim()}\n${matches.keys.join('\n')}`;
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- read once per set of hits
        setCurrentHit(0);
        if (keepLine.current) keepLine.current = false;
        else setAnnouncement('');
        if (query.trim() === '') {
            if (filterRef.current.length > 0) {
                const shut = new Set(filterRef.current);
                filterRef.current = [];
                if (untouched) {
                    setFilterOpened([]);
                    latestOpenChange.current?.(treeDiagramOpenTo(nodes, openDepth));
                } else setOpenKeys(openRef.current.filter((key) => !shut.has(key)));
            }
            return;
        }
        latestMatch.current?.({
            index: matches.keys.length === 0 ? 0 : 1,
            count: matches.keys.length,
            key: matches.keys[0] ?? null,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hitsKey]);
    // The line a lift keeps is for the filter's own clearing only, which the effect above reads in
    // the lift's render: a query the caller does not pass back must not keep a later clearing from
    // happening, so every commit lets it go.
    useEffect(() => {
        keepLine.current = false;
    });
    const stepHit = (by: 1 | -1) => {
        const count = matches.keys.length;
        if (count === 0) return;
        const next = (currentHit + by + count) % count;
        setCurrentHit(next);
        onMatchChange?.({ index: next + 1, count, key: matches.keys[next]! });
        revealWanted.current = matches.keys[next]!;
        // A single hit steps to itself, which changes no state: the reveal still has to run.
        bump();
    };
    const matchLine = !filtering
        ? ''
        : matches.keys.length === 0
          ? labels.treeDiagramNoMatch
          : formatLabel(labels.treeDiagramMatch, {
                index: currentHit + 1,
                count: matches.keys.length,
            });
    // An empty filter finds nothing, so there is no current hit without one.
    const currentKey = matches.keys[currentHit] ?? null;

    // ---- The carry -------------------------------------------------------------------------------

    const [carry, setCarryState] = useState<Carry | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const [pointerTarget, setPointerTarget] = useState<TreeDiagramPointerTarget | null>(null);
    const pointerTargetRef = useRef<TreeDiagramPointerTarget | null>(null);
    const [pending, setPending] = useState<TreeMoveEvent | null>(null);
    const pendingRef = useRef<TreeMoveEvent | null>(null);
    useLayoutEffect(() => {
        pendingRef.current = pending;
    });
    const canMove = (node: TreeDiagramNode) =>
        onMove !== undefined && node.disabled !== true && node.locked !== true;

    const drawnNodes = useMemo<TreeDiagramNode[]>(() => {
        let rows = scoped;
        if (filtering && matches.keys.length > 0) {
            const keep = new Set([...matches.keys, ...matches.open]);
            rows = rows.filter((node) => keep.has(node.key));
        }
        if (carry !== null && carry.by === 'key' && byKey.has(carry.key)) {
            const at = treeCarryResolve(rows, carry.key, carry.place);
            return moveTreeRow(rows, { key: carry.key, ...at });
        }
        if (pending !== null && byKey.has(pending.key)) return moveTreeRow(rows, pending);
        return rows;
    }, [scoped, filtering, matches, carry, pending, byKey]);
    const drawnOpen = useMemo(() => {
        if (carry?.by !== 'key') return openKeys;
        const above = treeNavAncestors(drawnNodes, carry.key);
        return [...openKeys.filter((key) => key !== carry.key), ...above];
    }, [carry, openKeys, drawnNodes]);
    const layoutRows = useMemo(() => {
        const rows: {
            key: string;
            label: string;
            parentKey?: string | null;
            unloaded?: boolean;
        }[] = [...drawnNodes];
        for (const [key, state] of loadState) {
            if (state === 'failed' && drawnOpen.includes(key)) {
                rows.push({ key: failedKeyOf(key), label: '', parentKey: key });
            }
        }
        return rows;
    }, [drawnNodes, loadState, drawnOpen]);
    const visible = useMemo(() => treeDiagramDrawn(layoutRows, drawnOpen), [layoutRows, drawnOpen]);
    const visibleKeys = visible.map((row) => row.row.key);

    // ---- The layout ------------------------------------------------------------------------------

    const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
    const across = orientation === 'across' || orientation === 'across-reverse';
    const gap =
        template === 'pill'
            ? { sibling: 16, level: 32 }
            : across
              ? { sibling: 12, level: 48 }
              : { sibling: 24, level: 48 };
    const layout = useMemo(
        () =>
            treeDiagramLayout(layoutRows, {
                orientation,
                compact,
                size: template === 'pill' ? TREE_DIAGRAM_PILL : TREE_DIAGRAM_CARD,
                gap,
                dir,
                open: drawnOpen,
            }),
        // `gap` follows `template` and `orientation`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [layoutRows, orientation, compact, template, dir, drawnOpen],
    );
    const placeOf = useMemo(
        () => new Map(layout.places.map((place) => [place.key, place])),
        [layout],
    );
    const below = useMemo(() => treeDiagramBelow(scoped), [scoped]);
    const pathKeys = useMemo(
        () =>
            !highlightPath || selectedKeys.length === 0
                ? new Set<string>()
                : treeDiagramPathSet(drawnNodes, selectedKeys),
        [highlightPath, selectedKeys, drawnNodes],
    );

    // ---- The view --------------------------------------------------------------------------------

    const rootEl = useRef<HTMLDivElement | null>(null);
    const box = useRef<HTMLDivElement | null>(null);
    const canvas = useRef<HTMLDivElement | null>(null);
    const [scroll, setScroll] = useState({ x: 0, y: 0, width: 1200, height: 800 });
    const readScroll = () => {
        const el = box.current;
        if (el === null) return;
        setScroll({
            x: el.scrollLeft,
            y: el.scrollTop,
            width: el.clientWidth || 1200,
            height: el.clientHeight || 800,
        });
        const style = getComputedStyle(el);
        const pad = {
            x: parseFloat(style.paddingLeft) || 0,
            y: parseFloat(style.paddingTop) || 0,
        };
        setBoxPad((now) => (now.x === pad.x && now.y === pad.y ? now : pad));
    };
    /** The box's padding as last read, which the minimap's view starts after. */
    const [boxPad, setBoxPad] = useState({ x: 0, y: 0 });
    const scrollTo = (to: { x: number; y: number }) => {
        const el = box.current;
        if (el === null) return;
        el.scrollLeft = to.x;
        el.scrollTop = to.y;
        readScroll();
    };
    const scrollWanted = useRef<{ x: number; y: number; zoom: number } | null>(null);
    /** A render for a scroll or a reveal that changes no state (a Fit at the zoom it has). */
    const [, bump] = useReducer((n: number) => n + 1, 0);
    /** After a fit of the whole tree, and once on mount, the tab stop is brought into view. */
    const revealEntryWanted = useRef(false);
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    /** The zoom as last written, which a gesture's next event starts from before a render. */
    const zoomRef = useRef(zoomValue);
    useLayoutEffect(() => {
        zoomRef.current = zoomValue;
    });
    /** The box's padding, which the canvas starts after: the outset ring's 4px. */
    const boxPadding = () => {
        const el = box.current;
        if (el === null) return { x: 0, y: 0 };
        const style = getComputedStyle(el);
        return { x: parseFloat(style.paddingLeft) || 0, y: parseFloat(style.paddingTop) || 0 };
    };
    /** Zooms to `to` about `at`, a point of the box from its border edge (its middle by default). */
    const setZoom = (to: number, at?: { x: number; y: number }) => {
        const from = zoomRef.current;
        const next = treeDiagramClampZoom(to);
        if (next === from) return;
        const el = box.current;
        const point = at ?? { x: (el?.clientWidth ?? 0) / 2, y: (el?.clientHeight ?? 0) / 2 };
        const pad = boxPadding();
        const start = scrollWanted.current ?? {
            x: el?.scrollLeft ?? scroll.x,
            y: el?.scrollTop ?? scroll.y,
        };
        scrollWanted.current = {
            ...treeDiagramZoomAt(start, { x: point.x - pad.x, y: point.y - pad.y }, from, next),
            zoom: next,
        };
        zoomRef.current = next;
        writeZoom(next);
        // A controlled zoom the caller keeps as it was renders nothing: the scroll is dropped then.
        bump();
    };
    /**
     * The zoom a gesture has reached, unrounded, so that a wheel or a pinch of small steps adds up
     * rather than rounding back to where it was on every event.
     */
    const gestureZoom = useRef<number | null>(null);
    const gestureBy = (factor: number, at: { x: number; y: number }) => {
        const from = gestureZoom.current ?? zoomRef.current;
        const raw = Math.min(TREE_DIAGRAM_ZOOM_MAX, Math.max(TREE_DIAGRAM_ZOOM_MIN, from * factor));
        gestureZoom.current = raw;
        setZoom(raw, at);
    };
    /** Zooms by a step about the focused node, else about the box's middle, and says the zoom. */
    const zoomStep = (by: 1 | -1) => {
        const key = lastFocused;
        const place = key === undefined ? undefined : placeOf.get(key);
        const pad = boxPadding();
        const at =
            place === undefined
                ? undefined
                : {
                      x: (place.x + place.width / 2) * zoomValue + pad.x - scroll.x,
                      y: (place.y + place.height / 2) * zoomValue + pad.y - scroll.y,
                  };
        const next = treeDiagramClampZoom(zoomValue + by * TREE_DIAGRAM_ZOOM_STEP);
        if (next === zoomValue) return;
        setZoom(next, at);
        say(formatLabel(labels.treeDiagramZoom, { percent: Math.round(next * 100) }));
    };
    const fitTo = (key?: string) => {
        const el = box.current;
        if (el === null) return;
        const view = treeDiagramFit(
            layout.places,
            { width: el.clientWidth, height: el.clientHeight },
            key,
        );
        scrollWanted.current = { x: view.x, y: view.y, zoom: view.zoom };
        if (key === undefined) revealEntryWanted.current = true;
        zoomRef.current = view.zoom;
        writeZoom(view.zoom);
        bump();
    };
    /** The plate's Fit the branch: the focused node's branch, else the selected one's, else the tree's. */
    const fitBranch = () =>
        fitTo([lastFocused, selectedKeys[0], entry].find((k) => k !== undefined && placeOf.has(k)));

    const reveal = (key: string) => {
        const place = placeOf.get(key);
        const el = box.current;
        if (place === undefined || el === null) return;
        const to = treeDiagramReveal(
            place,
            { x: el.scrollLeft, y: el.scrollTop },
            { width: el.clientWidth, height: el.clientHeight },
            zoomValue,
            TREE_DIAGRAM_MARGIN,
        );
        if (to.x !== el.scrollLeft || to.y !== el.scrollTop) scrollTo(to);
    };

    const [lastFocused, setLastFocused] = useState<string>();
    const entry = treeNavEntry(visible, selectedKeys[0], lastFocused);
    const isVirtual = virtual ?? layout.places.length > TREE_DIAGRAM_VIRTUAL_ABOVE;
    const drawnPlaces = ((): TreeDiagramPlace[] => {
        if (!isVirtual) return layout.places;
        const view = {
            x: scroll.x / zoomValue,
            y: scroll.y / zoomValue,
            width: scroll.width / zoomValue,
            height: scroll.height / zoomValue,
        };
        const keep = new Set(treeDiagramInView(layout.places, view, TREE_DIAGRAM_MARGIN * 4));
        if (lastFocused !== undefined) keep.add(lastFocused);
        // The tab stop is always drawn, wherever it is, so the tree can be reached.
        if (entry !== undefined) keep.add(entry);
        return layout.places.filter((place) => keep.has(place.key));
    })();
    const drawnSet = new Set(drawnPlaces.map((place) => place.key));
    const drawnLinks = layout.links.filter(
        (link) => drawnSet.has(link.key) || drawnSet.has(link.parent),
    );
    const minimapScale = Math.min(
        160 / Math.max(layout.width, 1),
        100 / Math.max(layout.height, 1),
    );
    const onMinimap = (event: ReactMouseEvent<SVGSVGElement>) => {
        const target = event.currentTarget;
        const rect = target.getBoundingClientRect();
        const style = getComputedStyle(target);
        const pad = boxPadding();
        // The point of the tree under the press, at the zoom, after the box's padding, in the middle.
        const at = {
            x: (event.clientX - rect.left - (parseFloat(style.paddingLeft) || 0)) / minimapScale,
            y: (event.clientY - rect.top - (parseFloat(style.paddingTop) || 0)) / minimapScale,
        };
        scrollTo({
            x: Math.max(0, at.x * zoomValue + pad.x - scroll.width / 2),
            y: Math.max(0, at.y * zoomValue + pad.y - scroll.height / 2),
        });
    };

    const pan = useRef<{
        id: number;
        x: number;
        y: number;
        left: number;
        top: number;
        held: boolean;
    } | null>(null);
    /** The touch points on the box, for a pinch. */
    const touches = useRef(new Map<number, { x: number; y: number }>());
    const pinch = useRef<{ distance: number } | null>(null);
    const boxPoint = (x: number, y: number) => {
        const rect = box.current!.getBoundingClientRect();
        return { x: x - rect.left, y: y - rect.top };
    };
    const pinchSpan = () => {
        const [a, b] = [...touches.current.values()] as [
            { x: number; y: number },
            { x: number; y: number },
        ];
        return {
            distance: Math.hypot(a.x - b.x, a.y - b.y),
            middle: boxPoint((a.x + b.x) / 2, (a.y + b.y) / 2),
        };
    };
    const onBoxPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'touch') {
            touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (touches.current.size === 2) {
                // A second finger is a pinch: a node drag the first one started stops.
                if (carryRef.current?.by === 'pointer') cancel(false);
                dragRef.current?.cancel();
                pinch.current = { distance: pinchSpan().distance };
                gestureZoom.current = null;
            }
            return;
        }
        if (event.button !== 0) return;
        // A press on a node, the "+n" count or a control is theirs, not a pan.
        if (event.target instanceof Element && event.target.closest(PAN_SKIP) !== null) return;
        const el = event.currentTarget;
        // A press on a scrollbar is the scrollbar's.
        const p = boxPoint(event.clientX, event.clientY);
        if (
            (el.clientWidth > 0 && p.x >= el.clientLeft + el.clientWidth) ||
            (el.clientHeight > 0 && p.y >= el.clientTop + el.clientHeight)
        )
            return;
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
        if (event.pointerType === 'touch' && touches.current.has(event.pointerId)) {
            touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (pinch.current !== null && touches.current.size === 2) {
                const span = pinchSpan();
                if (pinch.current.distance > 0) {
                    gestureBy(span.distance / pinch.current.distance, span.middle);
                }
                pinch.current = { distance: span.distance };
            }
            return;
        }
        const at = pan.current;
        if (at === null || event.pointerId !== at.id) return;
        // The button came up where no pointerup reached the box.
        if ((event.buttons & 1) === 0) {
            pan.current = null;
            return;
        }
        const dx = event.clientX - at.x;
        const dy = event.clientY - at.y;
        if (!at.held) {
            // Held only once it moves, so a press that does not move keeps its own click.
            if (Math.hypot(dx, dy) <= PAN_SLOP) return;
            at.held = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
        }
        scrollTo({ x: at.left - dx, y: at.top - dy });
    };
    const onBoxPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        pan.current = null;
        touches.current.delete(event.pointerId);
        if (touches.current.size < 2) pinch.current = null;
    };
    // Ctrl with the wheel zooms, smoothly: a native listener, because React's is passive. Lines and
    // pages are turned into pixels, so every wheel zooms at the same rate.
    const wheelEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const onWheel = (event: WheelEvent) => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const unit =
            event.deltaMode === 1
                ? 16
                : event.deltaMode === 2
                  ? (box.current?.clientHeight ?? 800)
                  : 1;
        gestureBy(
            Math.exp(-event.deltaY * unit * WHEEL_RATE),
            boxPoint(event.clientX, event.clientY),
        );
        clearTimeout(wheelEnd.current);
        wheelEnd.current = setTimeout(() => (gestureZoom.current = null), 200);
    };
    /** Safari's own pinch on a trackpad or a screen. */
    const gestureFrom = useRef(1);
    const onGestureStart = (event: Event) => {
        event.preventDefault();
        gestureFrom.current = zoomRef.current;
        gestureZoom.current = null;
    };
    const onGestureChange = (event: Event) => {
        event.preventDefault();
        const { scale, clientX, clientY } = event as Event & {
            scale: number;
            clientX: number;
            clientY: number;
        };
        if (!Number.isFinite(scale) || scale <= 0) return;
        const raw = Math.min(
            TREE_DIAGRAM_ZOOM_MAX,
            Math.max(TREE_DIAGRAM_ZOOM_MIN, gestureFrom.current * scale),
        );
        gestureZoom.current = raw;
        setZoom(raw, boxPoint(clientX, clientY));
    };
    const latestGesture = useRef({ onWheel, onGestureStart, onGestureChange });
    useLayoutEffect(() => {
        latestGesture.current = { onWheel, onGestureStart, onGestureChange };
    });
    const outlineNow = outline || nodes.length === 0;
    useEffect(() => {
        const el = box.current;
        if (el === null) return;
        const wheel = (event: WheelEvent) => latestGesture.current.onWheel(event);
        const start = (event: Event) => latestGesture.current.onGestureStart(event);
        const change = (event: Event) => latestGesture.current.onGestureChange(event);
        el.addEventListener('wheel', wheel, { passive: false });
        el.addEventListener('gesturestart', start);
        el.addEventListener('gesturechange', change);
        // Two fingers are a pinch, not the browser's pan, which would cancel the pointers.
        const touch = (event: TouchEvent) => {
            if (event.touches.length >= 2) event.preventDefault();
        };
        el.addEventListener('touchmove', touch, { passive: false });
        return () => {
            el.removeEventListener('touchmove', touch);
            el.removeEventListener('wheel', wheel);
            el.removeEventListener('gesturestart', start);
            el.removeEventListener('gesturechange', change);
            clearTimeout(wheelEnd.current);
        };
    }, [outlineNow]);

    const fitAsked = useRef(fit);
    useEffect(() => {
        // The reading direction is known once the tree is in the document. The box is written left
        // to right, so it is read on the root.
        const host = rootEl.current;
        if (host !== null) {
            const computed = getComputedStyle(host).direction;
            const read = computed === '' ? host.closest('[dir]')?.getAttribute('dir') : computed;
            if (read === 'rtl') setDir('rtl');
        }
        readScroll();
        if (fitAsked.current) fitTo();
        else revealEntryWanted.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---- Focus and selection ---------------------------------------------------------------------

    const nodeEls = useRef(new Map<string, HTMLElement>());
    const nodeRef = (key: string) => (el: HTMLElement | null) => {
        if (el !== null) nodeEls.current.set(key, el);
        else nodeEls.current.delete(key);
    };
    const keyAt = (target: EventTarget | null): string | undefined => {
        if (!(target instanceof Element)) return undefined;
        return target.closest<HTMLElement>('[data-tree-key]')?.dataset.treeKey;
    };
    const focusWanted = useRef<string | null>(null);
    const revealWanted = useRef<string | null>(null);
    const focusNode = (key: string) => {
        setLastFocused(key);
        focusWanted.current = key;
    };
    useLayoutEffect(() => {
        if (scrollWanted.current !== null) {
            const to = scrollWanted.current;
            scrollWanted.current = null;
            // The scroll was for a zoom the caller did not take; the gesture starts from theirs.
            if (to.zoom === zoomValue) scrollTo(to);
            else gestureZoom.current = null;
        }
        if (revealWanted.current !== null) {
            const key = revealWanted.current;
            revealWanted.current = null;
            reveal(key);
        }
        if (revealEntryWanted.current && entry !== undefined) {
            // Brought into view without the focus, so a large tree shows where it starts.
            revealEntryWanted.current = false;
            reveal(entry);
        }
        const key = focusWanted.current;
        if (key === null) return;
        const el = nodeEls.current.get(key);
        if (el === undefined) return;
        focusWanted.current = null;
        reveal(key);
        if (document.activeElement !== el) el.focus();
    });

    /**
     * Where a Shift range starts (`anchor`) and the selection it adds to (`base`): both set by a
     * plain press, Space, a toggle and a move of the focus without Shift, so a range grows and
     * shrinks from its anchor and keeps what was chosen before it. A selection changed from
     * outside clears them.
     */
    const anchor = useRef<string | undefined>(undefined);
    const base = useRef<string[]>([]);
    const ownWrite = useRef<unknown>(undefined);
    const latestKeys = useRef(selectedKeys);
    useLayoutEffect(() => {
        latestKeys.current = selectedKeys;
    });
    const rangeFrom = useRef<string | undefined>(undefined);
    const setAnchor = (key: string, now: string[] = latestKeys.current) => {
        anchor.current = key;
        base.current = now;
    };
    const writeChosen = (value: Selection) => {
        ownWrite.current = value;
        latestKeys.current = value === null ? [] : Array.isArray(value) ? value : [value];
        writeSelected(value);
    };
    useEffect(() => {
        if (selectedProp !== ownWrite.current) {
            anchor.current = undefined;
            base.current = [];
        }
    }, [selectedProp]);
    const select = (key: string, how: 'only' | 'toggle' | 'range' = 'only') => {
        const node = byKey.get(key);
        if (node === undefined || node.disabled === true || selection === 'none') return;
        if (selection === 'single') {
            writeChosen(key);
            return;
        }
        const now = latestKeys.current;
        if (how === 'toggle') {
            const next = now.includes(key) ? now.filter((k) => k !== key) : [...now, key];
            writeChosen(next);
            setAnchor(key, next);
        } else if (how === 'range') {
            // With no anchor yet, a range starts at the node the focus was on.
            if (anchor.current === undefined) setAnchor(rangeFrom.current ?? key, now);
            const a = visibleKeys.indexOf(anchor.current!);
            const b = visibleKeys.indexOf(key);
            if (a < 0 || b < 0) return;
            const range = visibleKeys
                .slice(Math.min(a, b), Math.max(a, b) + 1)
                .filter((k) => byKey.has(k) && byKey.get(k)?.disabled !== true);
            writeChosen([...new Set([...base.current, ...range])]);
        } else {
            writeChosen([key]);
            setAnchor(key, [key]);
        }
    };
    const retry = (parent: string) => {
        const next = new Map(loadRef.current);
        next.delete(parent);
        loadRef.current = next;
        setLoadState(next);
        startLoad(parent);
        focusNode(parent);
    };
    const onNodeClick = (event: ReactMouseEvent, key: string) => {
        const parent = failedParent(key);
        if (parent !== null) {
            retry(parent);
            return;
        }
        rangeFrom.current = lastFocused;
        setLastFocused(key);
        if (event.shiftKey) select(key, 'range');
        else if (event.ctrlKey || event.metaKey) select(key, 'toggle');
        else select(key);
    };
    const toggleBranch = (key: string) => setOpen(key, !openRef.current.includes(key));

    // ---- The menu --------------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string>();
    const branchKeys = (key: string): string[] => treeDiagramBranch(scoped, key);
    const [liftAsked, setLiftAsked] = useState<string | null>(null);
    const actionsOf = (key: string | undefined): RowMenuAction[] => {
        const node = key === undefined ? undefined : byKey.get(key);
        if (node === undefined) return [];
        const parent = (below.get(node.key) ?? 0) > 0 || node.unloaded === true;
        const rows: RowMenuAction[] = [
            {
                label: labels.treeDiagramOpen,
                testid: 'tree-diagram-open',
                handler: () => onNodeOpen?.(node),
            },
            {
                label: labels.treeDiagramShowFrom,
                testid: 'tree-diagram-show-from',
                handler: () => setRoot(node.key),
            },
            {
                label: labels.treeDiagramFitBranch,
                testid: 'tree-diagram-fit-branch',
                handler: () => fitTo(node.key),
            },
        ];
        if (parent) {
            rows.push(
                {
                    label: labels.treeDiagramOpenBranch,
                    testid: 'tree-diagram-open-branch',
                    handler: () => setOpenKeys([...openRef.current, ...branchKeys(node.key)]),
                },
                {
                    label: labels.treeDiagramShutBranch,
                    testid: 'tree-diagram-shut-branch',
                    handler: () => {
                        const shut = new Set(branchKeys(node.key));
                        setOpenKeys(openRef.current.filter((k) => !shut.has(k)));
                    },
                },
            );
        }
        if (canMove(node)) {
            rows.push({
                label: labels.treeNavMove,
                testid: 'tree-diagram-move',
                handler: () => setLiftAsked(node.key),
            });
        }
        if (node.disabled !== true) {
            for (const action of actions?.(node) ?? []) {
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
    };
    const openMenu = (key: string, at: RowMenuPoint) => {
        setMenuKey(key);
        setMenuPoint(at);
        setMenuOpen(true);
    };
    const returnFocus = () => {
        const el = menuKey === undefined ? undefined : nodeEls.current.get(menuKey);
        return el !== undefined && el.isConnected ? el : null;
    };
    const onContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
        const key = keyAt(event.target);
        if (key === undefined || failedParent(key) !== null) return;
        event.preventDefault();
        if (carryRef.current !== null) return;
        openMenu(key, { x: event.clientX, y: event.clientY });
    };

    const levels = useMemo<DropdownItem[]>(() => {
        const all = Math.max(1, treeDiagramDepth(scoped));
        const items: DropdownItem[] = [
            {
                kind: 'action',
                label: labels.treeDiagramOpenAll,
                handler: () => setOpenKeys(scoped.map((n) => n.key)),
            },
            { kind: 'action', label: labels.treeDiagramShutAll, handler: () => setOpenKeys([]) },
            { kind: 'separator' },
        ];
        for (let level = 1; level < all; level++) {
            // eslint-disable-next-line react-hooks/refs -- the handler reads the open nodes when a person chooses the row, in an event; nothing reads them in render
            items.push({
                kind: 'action',
                label: formatLabel(labels.treeDiagramToLevel, { level }),
                handler: () => setOpenKeys(treeDiagramOpenTo(scoped, level)),
            });
        }
        return items;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scoped, labels]);

    // ---- Moving nodes ----------------------------------------------------------------------------

    const say = (text: string) =>
        setAnnouncement((now) => (now === text ? `${text}${NO_BREAK_SPACE}` : text));
    const [alertText, setAlertText] = useState('');
    const [refusal, setRefusal] = useState<string | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const refuse = (name: string, reason: string) => {
        const text = formatLabel(labels.treeNavRefused, { label: name, reason });
        setAlertText((now) => (now === text ? `${text}${NO_BREAK_SPACE}` : text));
        clearTimeout(refusalTimer.current);
        setRefusal(text);
        refusalTimer.current = setTimeout(() => setRefusal(null), REFUSAL_MS);
    };
    type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
    const carryLine = (which: CarryLine, key: string, name: string, place: TreeCarryPlace) => {
        const words = treeCarryWords(scoped, key, place);
        const template =
            words.folder === null ? labels[`treeNav${which}Top`] : labels[`treeNav${which}In`];
        return formatLabel(template, {
            label: name,
            folder: words.folder ?? '',
            position: words.position,
            count: words.count,
        });
    };
    function cancel(focus: boolean) {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        pointerTargetRef.current = null;
        setPointerTarget(null);
        ownBranch.current = false;
        setRefusedHover(false);
        if (current.by === 'pointer') dragRef.current?.cancel();
        if (current.opened.length > 0)
            setOpenKeys(openRef.current.filter((k) => !current.opened.includes(k)));
        say(carryLine('Cancelled', current.key, current.label, current.home));
        if (focus) focusNode(current.key);
    }
    const lift = (key: string, by: 'key' | 'pointer'): boolean => {
        const node = byKey.get(key);
        if (node === undefined || !canMove(node) || pendingRef.current !== null) return false;
        if (carryRef.current !== null) cancel(false);
        clearTimeout(refusalTimer.current);
        setRefusal(null);
        // The filter is cleared, so the place drawn is the place dropped; what it opened stays
        // open, so a branch the pointer is dragging is not shut under it.
        if (query.trim() !== '') {
            setOpenKeys([...openRef.current]);
            filterRef.current = [];
            setFilterOpened([]);
            keepLine.current = true;
            setQuery('');
        }
        const home = treeCarryHome(scoped, key);
        setCarry({ key, label: node.label, by, place: home, home, opened: [], dir });
        say(carryLine('PickedUp', key, node.label, home));
        return true;
    };
    useEffect(() => {
        if (liftAsked === null) return;
        // The menu asks in its own handler; the lift runs once the menu has rendered shut.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the request is read once
        setLiftAsked(null);
        // The menu hands the focus back to the node as it shuts (`returnFocus`).
        lift(liftAsked, 'key');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [liftAsked]);
    const shutOpened = (current: Carry, keepUnder: string | null) => {
        if (current.opened.length === 0) return;
        const keep = new Set<string>();
        for (let at = keepUnder; at !== null && !keep.has(at);) {
            keep.add(at);
            at = byKey.get(at)?.parentKey ?? null;
        }
        setOpenKeys(
            openRef.current.filter((key) => !current.opened.includes(key) || keep.has(key)),
        );
    };
    const isThenable = (value: unknown): value is PromiseLike<boolean | string | void> =>
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function';
    const settle = (
        current: Carry,
        parentKey: string | null,
        lines: { dropped: string; cancelled: string },
        answer: boolean | string | void,
        focus: boolean,
    ) => {
        pendingRef.current = null;
        setPending(null);
        if (answer === false || typeof answer === 'string') {
            if (current.opened.length > 0)
                setOpenKeys(openRef.current.filter((k) => !current.opened.includes(k)));
            if (typeof answer === 'string') refuse(current.label, answer);
            else say(lines.cancelled);
        } else {
            shutOpened(current, parentKey);
            say(lines.dropped);
        }
        if (focus) focusNode(current.key);
    };
    function drop(focus: boolean) {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        pointerTargetRef.current = null;
        setPointerTarget(null);
        ownBranch.current = false;
        setRefusedHover(false);
        const node = byKey.get(current.key);
        if (node === undefined) return;
        const at = treeCarryResolve(scoped, current.key, current.place);
        const from = treeCarryResolve(scoped, current.key, current.home);
        const lines = {
            dropped: carryLine('Dropped', current.key, current.label, current.place),
            cancelled: carryLine('Cancelled', current.key, current.label, current.home),
        };
        if (at.parentKey === from.parentKey && at.index === from.index) {
            shutOpened(current, from.parentKey);
            say(lines.dropped);
            if (focus) focusNode(current.key);
            return;
        }
        let answer: TreeDiagramMoveAnswer;
        try {
            answer = onMove?.({ key: current.key, ...at, node, by: current.by, from });
        } catch {
            settle(current, at.parentKey, lines, false, focus);
            return;
        }
        if (!isThenable(answer)) {
            settle(current, at.parentKey, lines, answer, focus);
            return;
        }
        const waiting = { key: current.key, ...at };
        pendingRef.current = waiting;
        setPending(waiting);
        answer.then(
            (value) => settle(current, at.parentKey, lines, value, focus),
            () => settle(current, at.parentKey, lines, false, focus),
        );
    }
    useEffect(() => {
        const current = carryRef.current;
        if (current === null || byKey.has(current.key)) return;
        setCarry(null);
        if (current.by === 'pointer') dragRef.current?.cancel();
        say(formatLabel(labels.sortableListRemoved, { label: current.label }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [byKey]);
    const carryKeyDown = (event: ReactKeyboardEvent, key: string) => {
        const current = carryRef.current!;
        if (current.by === 'pointer') {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        if (key !== current.key) return;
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
        const step = treeCarryKey(
            scoped,
            openRef.current,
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
        const into = treeCarryResolve(scoped, current.key, step.place).parentKey;
        const opens = into !== null && !openRef.current.includes(into) ? into : undefined;
        if (event.repeat && opens !== undefined) return;
        if (opens !== undefined) {
            setOpen(opens, true);
            setCarry({ ...current, place: step.place, opened: [...current.opened, opens] });
        } else {
            setCarry({ ...current, place: step.place });
        }
        focusNode(current.key);
        say(carryLine('Moved', current.key, current.label, step.place));
    };
    const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const onBlurCarry = (event: { target: EventTarget | null }) => {
        const current = carryRef.current;
        if (current?.by !== 'key' || keyAt(event.target) !== current.key) return;
        clearTimeout(blurTimer.current);
        blurTimer.current = setTimeout(() => {
            if (
                carryRef.current === current &&
                document.activeElement !== nodeEls.current.get(current.key)
            )
                cancel(false);
        }, 0);
    };
    const onGuardEscape = useRef<(event: KeyboardEvent) => void>(() => {});
    const guardEscape = (event: KeyboardEvent) => {
        const current = carryRef.current;
        if (current !== null) cancel(event.target === nodeEls.current.get(current.key));
    };
    useLayoutEffect(() => {
        onGuardEscape.current = guardEscape;
    });
    const guard = useRef<ReturnType<typeof carryEscapeGuard> | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => rootEl.current,
            (event) => onGuardEscape.current(event),
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const keyCarrying = carry?.by === 'key';
    useEffect(() => {
        if (keyCarrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [keyCarrying]);

    // ---- The keyboard ----------------------------------------------------------------------------

    const prefix = useRef('');
    const prefixTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const typeAhead = (event: ReactKeyboardEvent, at: string) => {
        event.preventDefault();
        prefix.current += event.key;
        clearTimeout(prefixTimer.current);
        prefixTimer.current = setTimeout(() => (prefix.current = ''), TREE_NAV_TYPEAHEAD_MS);
        const found = treeNavTypeAhead(
            visible.map((row) => byKey.get(row.row.key)?.label ?? ''),
            visible.findIndex((row) => row.row.key === at),
            prefix.current,
        );
        if (found >= 0) {
            focusNode(visible[found]!.row.key);
            setAnchor(visible[found]!.row.key);
        }
    };
    const apply = (move: TreeNavMove, held: boolean, extend: boolean) => {
        if (move.kind === 'focus') {
            rangeFrom.current = lastFocused;
            focusNode(move.key);
            if (extend) select(move.key, 'range');
            else setAnchor(move.key);
            return;
        }
        if (held) return;
        if (move.kind === 'open') {
            if (loadRef.current.get(move.key) === 'loading') return;
            setOpen(move.key, true);
        } else if (move.kind === 'close') setOpen(move.key, false);
        else setOpenKeys([...openRef.current, ...move.keys]);
    };
    const focusFilter = () =>
        rootEl.current
            ?.querySelector<HTMLInputElement>('[data-slot="tree-diagram-head"] input')
            ?.focus();

    const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        const key = keyAt(event.target);
        if (key === undefined || nodeEls.current.get(key) !== event.target) return;
        if (carryRef.current !== null) {
            carryKeyDown(event, key);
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
            const el = nodeEls.current.get(key)!;
            holdKeyContextmenu(el.ownerDocument);
            const rect = el.getBoundingClientRect();
            openMenu(key, { x: dir === 'rtl' ? rect.right : rect.left, y: rect.bottom });
            return;
        }
        if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === 'a' &&
            selection === 'multiple'
        ) {
            event.preventDefault();
            writeChosen(visibleKeys.filter((k) => byKey.has(k) && byKey.get(k)?.disabled !== true));
            return;
        }
        if (modified) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (event.repeat) return;
            if (failed !== null) retry(failed);
            else onNodeOpen?.(byKey.get(key)!);
            return;
        }
        if (event.key === ' ' && prefix.current === '') {
            event.preventDefault();
            if (event.repeat || failed !== null) return;
            if (selection === 'multiple') {
                rangeFrom.current = key;
                select(key, event.shiftKey ? 'range' : 'toggle');
            } else select(key);
            return;
        }
        if (
            prefix.current === '' &&
            (event.key === '+' || event.key === '=' || event.key === '-')
        ) {
            event.preventDefault();
            zoomStep(event.key === '-' ? -1 : 1);
            return;
        }
        if (prefix.current === '' && event.key === '/' && toolbar) {
            event.preventDefault();
            focusFilter();
            return;
        }
        if (event.key === 'PageUp' || event.key === 'PageDown') {
            event.preventDefault();
            const by = event.key === 'PageUp' ? -1 : 1;
            // On the inline axis PageUp goes towards the start, which is the right in right to left.
            const inline = dir === 'rtl' ? -by : by;
            scrollTo(
                event.shiftKey
                    ? { x: Math.max(0, scroll.x + inline * scroll.width * 0.8), y: scroll.y }
                    : { x: scroll.x, y: Math.max(0, scroll.y + by * scroll.height * 0.8) },
            );
            return;
        }
        const move = treeNavKey(event.key, visible, key, dir);
        if (move !== null) {
            event.preventDefault();
            apply(move, event.repeat, event.shiftKey && selection === 'multiple');
            return;
        }
        if (NAV_KEYS.has(event.key) || event.key === '*') {
            event.preventDefault();
            return;
        }
        if (event.key.length === 1) typeAhead(event, key);
    };
    const onFocus = (event: { target: EventTarget | null }) => {
        const key = keyAt(event.target);
        if (key === undefined) return;
        setLastFocused(key);
        reveal(key);
    };
    const onFilterKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            stepHit(event.shiftKey ? -1 : 1);
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            const to = currentKey ?? entry;
            if (to !== undefined) focusNode(to);
        }
    };

    // ---- The pointer -----------------------------------------------------------------------------

    const ownBranch = useRef(false);
    /** The pointer is over the dragged node's own branch: the box shows it cannot go there. */
    const [refusedHover, setRefusedHover] = useState(false);
    /** The dragged node's branch, read once a drag, not on every move. */
    const carriedKey = carry?.key;
    const dragBranch = useMemo(
        () => (carriedKey === undefined ? new Set<string>() : new Set(branchKeys(carriedKey))),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [carriedKey, scoped],
    );
    const refusedKeys = new Set(
        nodes
            .filter(
                (node) =>
                    node.locked === true || (node.unloaded === true && below.get(node.key) === 0),
            )
            .map((node) => node.key),
    );
    const aim = (point: { x: number; y: number }) => {
        const current = carryRef.current;
        const el = canvas.current;
        if (current?.by !== 'pointer' || el === null) return;
        const rect = el.getBoundingClientRect();
        const at = { x: (point.x - rect.left) / zoomValue, y: (point.y - rect.top) / zoomValue };
        const next = treeDiagramPointerPlace(scoped, layout, at, current.key, {
            orientation,
            dir,
            // A stack's siblings sit 24px apart, so its drop zone is as wide.
            gap: gap.sibling + (compact && !across ? 24 : 0),
            refuse: refusedKeys,
        });
        const over = layout.places.find(
            (p) => at.x >= p.x && at.x <= p.x + p.width && at.y >= p.y && at.y <= p.y + p.height,
        );
        const own = next === null && over !== undefined && dragBranch.has(over.key);
        if (own && !ownBranch.current) say(labels.treeDiagramOwnBranch);
        ownBranch.current = own;
        setRefusedHover(own);
        pointerTargetRef.current = next;
        setPointerTarget(next);
        if (next !== null) setCarry({ ...current, place: next.place });
    };
    /** Where the root sat as a pointer drag began, which the dragged card's copy is drawn from. */
    const [copyOrigin, setCopyOrigin] = useState<{ left: number; top: number } | null>(null);
    const drag = usePointerDrag(rootEl, {
        axis: 'both',
        containers: () => {
            const element = canvas.current;
            if (element === null) return [];
            const items = drawnPlaces.flatMap((place) => {
                const node = nodeEls.current.get(place.key);
                return node === undefined ? [] : [{ id: place.key, element: node }];
            });
            return [{ id: 'tree', element, items }];
        },
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') {
                if (!lift(state.id, 'pointer')) {
                    dragRef.current?.cancel();
                    return;
                }
                const outer = rootEl.current?.getBoundingClientRect();
                setCopyOrigin(outer === undefined ? null : { left: outer.left, top: outer.top });
            }
            if (state.point !== null) aim(state.point);
        },
        onDrop: ({ id }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            if (pointerTargetRef.current === null) {
                const own = ownBranch.current;
                cancel(false);
                if (own) refuse(current.label, labels.treeDiagramOwnBranch);
            } else drop(false);
        },
        onCancel: ({ id, reason }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(false);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });
    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';
    const ghosts = pointerDragging ? dragBranch : new Set<string>();
    const onNodePointerDown = (event: ReactPointerEvent<HTMLDivElement>, key: string) => {
        const node = byKey.get(key);
        if (
            node === undefined ||
            !canMove(node) ||
            carryRef.current?.by === 'key' ||
            pendingRef.current !== null
        )
            return;
        drag.press(event, key);
    };
    const copyHost = useRef<HTMLDivElement | null>(null);
    let copyStyle: CSSProperties | null = null;
    {
        const { origin, translate } = drag.state;
        const outer = copyOrigin;
        if (pointerDragging && origin !== null && outer !== null) {
            copyStyle = {
                left: `${origin.left - outer.left + translate.x}px`,
                top: `${origin.top - outer.top + translate.y}px`,
                width: `${origin.width}px`,
                height: `${origin.height}px`,
            };
        }
    }
    const copied = useRef<string | null>(null);
    useLayoutEffect(() => {
        const host = copyHost.current;
        const key = carry?.key;
        if (host === null || key === undefined) {
            copied.current = null;
            return;
        }
        if (copied.current === key) return;
        const source = nodeEls.current.get(key);
        if (source === undefined) return;
        copied.current = key;
        const copy = dragCopyOf(source);
        copy.classList.remove(...C.TREE_DIAGRAM_GHOST.split(' '));
        copy.classList.add(...C.TREE_DIAGRAM_NODE_LIFTED.split(' '));
        copy.style.left = '0px';
        copy.style.top = '0px';
        host.replaceChildren(copy);
    });
    const line = pointerTarget?.line;
    // Placed and drawn long at the zoom, the line keeps its 2px.
    const upright = line !== null && line !== undefined && line.width <= line.height;
    const dropLine: CSSProperties | null =
        line === null || line === undefined
            ? null
            : {
                  left: `${upright ? (line.x + 1) * zoomValue - 1 : line.x * zoomValue}px`,
                  top: `${upright ? line.y * zoomValue : (line.y + 1) * zoomValue - 1}px`,
                  width: `${upright ? 2 : line.width * zoomValue}px`,
                  height: `${upright ? line.height * zoomValue : 2}px`,
              };

    useEffect(
        () => () => {
            clearTimeout(blurTimer.current);
            clearTimeout(prefixTimer.current);
            clearTimeout(refusalTimer.current);
        },
        [],
    );

    // ---- Drawing ---------------------------------------------------------------------------------

    const moreCount = (key: string): number | null => {
        const count = below.get(key) ?? 0;
        if (count > 0) return count;
        return byKey.get(key)?.unloaded === true ? null : 0;
    };
    const nameOf = (place: TreeDiagramPlace): string => {
        const node = byKey.get(place.key);
        if (node === undefined) return labels.treeDiagramLoadFailed;
        const parts = [node.label];
        if (node.detail !== undefined && node.detail !== '') parts.push(node.detail);
        const more = moreCount(place.key);
        if (place.hasChildren && !place.open && more !== null && more > 0) {
            parts.push(formatLabel(labels.treeDiagramMore, { count: more }));
        }
        if (pending?.key === place.key) {
            parts.push(formatLabel(labels.treeDiagramMoving, { label: node.label }));
        }
        return parts.join(', ');
    };
    const marked = (text: string): ReactNode =>
        (filtering ? treeDiagramMarks(text, query) : [{ text, hit: false }]).map((part, at) =>
            part.hit ? (
                <mark key={at} className={C.TREE_DIAGRAM_HIT}>
                    {part.text}
                </mark>
            ) : (
                <span key={at}>{part.text}</span>
            ),
        );
    const nodeClass = (place: TreeDiagramPlace): string => {
        const node = byKey.get(place.key);
        const base =
            renderNode !== undefined
                ? C.TREE_DIAGRAM_CUSTOM
                : template === 'pill'
                  ? C.TREE_DIAGRAM_PILL
                  : C.TREE_DIAGRAM_NODE;
        return cn(
            'group/tree-node',
            base,
            template === 'card' &&
                renderNode === undefined &&
                node?.tone !== undefined &&
                C.TREE_DIAGRAM_EDGE[node.tone],
            currentKey === place.key && C.TREE_DIAGRAM_CURRENT,
            selectedSet.has(place.key) && C.TREE_DIAGRAM_NODE_SELECTED,
            node?.disabled === true && C.TREE_DIAGRAM_NODE_DISABLED,
            pending?.key === place.key && C.TREE_DIAGRAM_NODE_BUSY,
            pointerTarget?.into === place.key && C.TREE_DIAGRAM_NODE_INTO,
            carry?.by === 'key' && carry.key === place.key && C.TREE_DIAGRAM_NODE_LIFTED,
            ghosts.has(place.key) && C.TREE_DIAGRAM_GHOST,
        );
    };
    const linkClass = (key: string) =>
        cn(C.TREE_DIAGRAM_LINK, pathKeys.has(key) && C.TREE_DIAGRAM_LINK_PATH);
    const trail = root === null || !byKey.has(root) ? [] : treeDiagramPath(nodes, root);
    const zoomPercent = formatLabel(labels.treeDiagramZoom, {
        percent: Math.round(zoomValue * 100),
    });
    // Nothing is scaled but a node's content: every place is drawn at the zoom, so a ring keeps
    // its 2px whatever the zoom.
    const canvasWidth = Math.ceil(layout.width * zoomValue);
    const canvasHeight = Math.ceil(layout.height * zoomValue);
    const canvasStyle = { width: `${canvasWidth}px`, height: `${canvasHeight}px` };
    const placeStyle = (place: TreeDiagramPlace): CSSProperties => ({
        left: `${place.x * zoomValue}px`,
        top: `${place.y * zoomValue}px`,
        width: `${place.width * zoomValue}px`,
        height: `${place.height * zoomValue}px`,
    });
    /** A card's start edge, which its content stands beside. */
    const edge = template === 'card' && renderNode === undefined ? 4 : 0;
    const innerStyle = (place: TreeDiagramPlace): CSSProperties => ({
        width: `${(place.width * zoomValue - edge) / zoomValue}px`,
        height: `${place.height}px`,
        transform: zoomValue === 1 ? undefined : `scale(${zoomValue})`,
    });
    const stubAt = (place: TreeDiagramPlace): CSSProperties => ({
        left: `${place.stub.x2 * zoomValue}px`,
        top: `${place.stub.y2 * zoomValue}px`,
    });
    const onCard = useMemo(() => surface === 'card', [surface]);
    const innerClass = (): string => {
        if (renderNode !== undefined) return C.TREE_DIAGRAM_CUSTOM_INNER;
        return template === 'pill' ? C.TREE_DIAGRAM_PILL_INNER : C.TREE_DIAGRAM_NODE_INNER;
    };
    const treeProps = {
        role: 'tree',
        'aria-label': label,
        'aria-multiselectable': selection === 'multiple' ? true : undefined,
    } as const;
    const busy = (key: string) =>
        loadState.get(key) === 'loading' || pending?.key === key ? true : undefined;
    const ariaSelected = (key: string) =>
        selection === 'none' || failedParent(key) !== null ? undefined : selectedSet.has(key);

    return (
        <div
            {...rest}
            ref={rootEl}
            data-slot="tree-diagram"
            className={cn(C.TREE_DIAGRAM, 'relative', className)}
            onKeyDown={(event) => {
                rest.onKeyDown?.(event);
                onKeyDown(event);
            }}
            onFocus={(event) => {
                rest.onFocus?.(event);
                onFocus(event);
            }}
            onBlur={(event) => {
                rest.onBlur?.(event);
                onBlurCarry(event);
            }}
            onContextMenu={(event) => {
                rest.onContextMenu?.(event);
                onContextMenu(event);
            }}
        >
            {toolbar || trail.length > 0 ? (
                <div data-slot="tree-diagram-head" className={C.TREE_DIAGRAM_HEAD}>
                    {trail.length > 0 ? (
                        <nav
                            aria-label={labels.treeDiagramShownFrom}
                            className={C.TREE_DIAGRAM_TRAIL}
                        >
                            <ol className={C.TREE_DIAGRAM_TRAIL_LIST}>
                                <li className={C.TREE_DIAGRAM_TRAIL_ITEM}>
                                    <button
                                        type="button"
                                        data-slot="tree-diagram-crumb"
                                        className={C.TREE_DIAGRAM_TRAIL_LINK}
                                        onClick={() => setRoot(null)}
                                    >
                                        {label}
                                    </button>
                                    <span
                                        aria-hidden="true"
                                        className={C.TREE_DIAGRAM_TRAIL_SEPARATOR}
                                    >
                                        <CaretGlyph direction="right" className="size-[13px]" />
                                    </span>
                                </li>
                                {trail.map((key, at) =>
                                    at < trail.length - 1 ? (
                                        <li key={key} className={C.TREE_DIAGRAM_TRAIL_ITEM}>
                                            <button
                                                type="button"
                                                data-slot="tree-diagram-crumb"
                                                className={C.TREE_DIAGRAM_TRAIL_LINK}
                                                onClick={() => setRoot(key)}
                                            >
                                                {byKey.get(key)?.label}
                                            </button>
                                            <span
                                                aria-hidden="true"
                                                className={C.TREE_DIAGRAM_TRAIL_SEPARATOR}
                                            >
                                                <CaretGlyph
                                                    direction="right"
                                                    className="size-[13px]"
                                                />
                                            </span>
                                        </li>
                                    ) : (
                                        <li key={key} className={C.TREE_DIAGRAM_TRAIL_ITEM}>
                                            <span
                                                aria-current="page"
                                                className={C.TREE_DIAGRAM_TRAIL_CURRENT}
                                            >
                                                {byKey.get(key)?.label}
                                            </span>
                                        </li>
                                    ),
                                )}
                            </ol>
                        </nav>
                    ) : (
                        <span className={C.TREE_DIAGRAM_TITLE_HEAD}>{label}</span>
                    )}
                    {toolbar ? (
                        <>
                            <SearchField
                                value={query}
                                onValueChange={setQuery}
                                data-slot="tree-diagram-find"
                                label={labels.treeDiagramFind}
                                placeholder={labels.treeDiagramFind}
                                className={C.TREE_DIAGRAM_FIND}
                                onKeyDown={onFilterKeyDown}
                            />
                            {filtering ? (
                                <>
                                    <span
                                        data-slot="tree-diagram-count"
                                        aria-hidden="true"
                                        className={C.TREE_DIAGRAM_COUNT}
                                    >
                                        {matchLine}
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        data-slot="tree-diagram-previous"
                                        aria-label={labels.treeDiagramPrevious}
                                        disabled={matches.keys.length === 0}
                                        onClick={() => stepHit(-1)}
                                    >
                                        <ChevronUpIcon />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        data-slot="tree-diagram-next"
                                        aria-label={labels.treeDiagramNext}
                                        disabled={matches.keys.length === 0}
                                        onClick={() => stepHit(1)}
                                    >
                                        <ChevronDownIcon />
                                    </Button>
                                </>
                            ) : null}
                            <Dropdown
                                label={labels.treeDiagramLevels}
                                items={levels}
                                data-slot="tree-diagram-levels"
                            />
                        </>
                    ) : null}
                </div>
            ) : null}

            {nodes.length === 0 ? (
                <div data-slot="tree-diagram-empty">
                    {hasContent(empty) ? (
                        empty
                    ) : (
                        <div className={C.TREE_DIAGRAM_EMPTY}>{labels.treeDiagramEmpty}</div>
                    )}
                </div>
            ) : outline ? (
                <div
                    {...treeProps}
                    data-slot="tree-diagram-outline"
                    className={C.TREE_DIAGRAM_OUTLINE}
                >
                    {visible.map((row) => {
                        const key = row.row.key;
                        const node = byKey.get(key);
                        const more = moreCount(key);
                        return (
                            <div
                                key={key}
                                ref={nodeRef(key)}
                                role="treeitem"
                                data-slot="tree-diagram-row"
                                data-tree-key={key}
                                data-selected={selectedSet.has(key) ? '' : undefined}
                                tabIndex={key === entry ? 0 : -1}
                                aria-level={row.level}
                                aria-setsize={row.setSize}
                                aria-posinset={row.position}
                                aria-expanded={row.hasChildren ? row.open : undefined}
                                aria-selected={ariaSelected(key)}
                                aria-disabled={node?.disabled ? true : undefined}
                                aria-busy={busy(key)}
                                className={cn(
                                    C.TREE_DIAGRAM_OUTLINE_ROW,
                                    selectedSet.has(key) && C.TREE_DIAGRAM_OUTLINE_SELECTED,
                                    node?.disabled && C.TREE_DIAGRAM_NODE_DISABLED,
                                )}
                                style={{ paddingInlineStart: C.treeDiagramIndent(row.level - 1) }}
                                onClick={(event) => onNodeClick(event, key)}
                            >
                                {failedParent(key) !== null ? (
                                    <span className={C.TREE_DIAGRAM_OUTLINE_TEXT}>
                                        <span className={C.TREE_DIAGRAM_FAILED_TEXT}>
                                            {labels.treeDiagramLoadFailed}
                                        </span>
                                        <span className={C.TREE_DIAGRAM_RETRY}>
                                            {labels.treeDiagramRetry}
                                        </span>
                                    </span>
                                ) : (
                                    <>
                                        <span
                                            className={cn(
                                                C.TREE_DIAGRAM_OUTLINE_TEXT,
                                                node?.tone && C.TREE_DIAGRAM_EDGE[node.tone],
                                            )}
                                        >
                                            <span className={C.TREE_DIAGRAM_TITLE}>
                                                {node?.label}
                                            </span>
                                            {node?.detail ? (
                                                <span className={C.TREE_DIAGRAM_OUTLINE_DETAIL}>
                                                    {node.detail}
                                                </span>
                                            ) : null}
                                        </span>
                                        {loadState.get(key) === 'loading' ? (
                                            <Spinner size="sm" />
                                        ) : row.hasChildren && !row.open && more !== 0 ? (
                                            <span
                                                aria-hidden="true"
                                                className={C.TREE_DIAGRAM_OUTLINE_MORE}
                                            >
                                                {more === null ? '+' : `+${more}`}
                                            </span>
                                        ) : null}
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className={C.TREE_DIAGRAM_WRAP}>
                    <div
                        ref={box}
                        dir="ltr"
                        data-slot="tree-diagram-box"
                        className={cn(
                            C.TREE_DIAGRAM_BOX,
                            refusedHover && C.TREE_DIAGRAM_BOX_REFUSED,
                        )}
                        onScroll={readScroll}
                        onPointerDown={onBoxPointerDown}
                        onPointerMove={onBoxPointerMove}
                        onPointerUp={onBoxPointerUp}
                        onPointerCancel={onBoxPointerUp}
                    >
                        <div
                            {...treeProps}
                            ref={canvas}
                            data-slot="tree-diagram-canvas"
                            dir={dir}
                            className={C.TREE_DIAGRAM_CANVAS}
                            style={canvasStyle}
                        >
                            <svg
                                aria-hidden="true"
                                className={C.TREE_DIAGRAM_LINKS}
                                width={canvasWidth}
                                height={canvasHeight}
                                viewBox={`0 0 ${canvasWidth / zoomValue} ${canvasHeight / zoomValue}`}
                                preserveAspectRatio="xMinYMin meet"
                            >
                                {drawnLinks.map((link) => (
                                    <path
                                        key={link.key}
                                        data-slot="tree-diagram-link"
                                        d={link.d}
                                        className={linkClass(link.key)}
                                    />
                                ))}
                                {drawnPlaces.map((place) =>
                                    place.hasChildren &&
                                    !place.open &&
                                    (moreCount(place.key) !== 0 ||
                                        loadState.get(place.key) === 'loading') ? (
                                        <line
                                            key={`stub-${place.key}`}
                                            x1={place.stub.x1}
                                            y1={place.stub.y1}
                                            x2={place.stub.x2}
                                            y2={place.stub.y2}
                                            className={C.TREE_DIAGRAM_STUB}
                                        />
                                    ) : null,
                                )}
                            </svg>
                            {drawnPlaces.map((place) => {
                                const key = place.key;
                                const node = byKey.get(key);
                                const more = moreCount(key);
                                return (
                                    <Fragment key={key}>
                                        <div
                                            ref={nodeRef(key)}
                                            role="treeitem"
                                            data-slot="tree-diagram-node"
                                            data-tree-key={key}
                                            data-drop={pointerTarget?.into === key ? '' : undefined}
                                            tabIndex={key === entry ? 0 : -1}
                                            aria-label={nameOf(place)}
                                            aria-level={place.level}
                                            aria-setsize={place.setSize}
                                            aria-posinset={place.position}
                                            aria-expanded={
                                                place.hasChildren ? place.open : undefined
                                            }
                                            aria-selected={ariaSelected(key)}
                                            aria-disabled={node?.disabled ? true : undefined}
                                            aria-busy={busy(key)}
                                            className={nodeClass(place)}
                                            style={placeStyle(place)}
                                            onClick={(event) => onNodeClick(event, key)}
                                            onPointerDown={(event) => onNodePointerDown(event, key)}
                                        >
                                            <span
                                                data-slot="tree-diagram-node-content"
                                                className={innerClass()}
                                                style={innerStyle(place)}
                                            >
                                                {failedParent(key) !== null ? (
                                                    <span className={C.TREE_DIAGRAM_TEXT}>
                                                        <span
                                                            className={C.TREE_DIAGRAM_FAILED_TEXT}
                                                        >
                                                            {labels.treeDiagramLoadFailed}
                                                        </span>
                                                        <span className={C.TREE_DIAGRAM_RETRY}>
                                                            {labels.treeDiagramRetry}
                                                        </span>
                                                    </span>
                                                ) : renderNode !== undefined &&
                                                  node !== undefined ? (
                                                    renderNode({
                                                        node,
                                                        selected: selectedSet.has(key),
                                                        open: place.open,
                                                        matches: hitSet.has(key),
                                                    })
                                                ) : template === 'pill' && node !== undefined ? (
                                                    <>
                                                        <span
                                                            aria-hidden="true"
                                                            className={cn(
                                                                C.TREE_DIAGRAM_DOT,
                                                                stateToneDotClasses[
                                                                    node.tone ?? 'neutral'
                                                                ],
                                                            )}
                                                        />
                                                        <span className={C.TREE_DIAGRAM_TITLE}>
                                                            {marked(node.label)}
                                                        </span>
                                                    </>
                                                ) : node !== undefined ? (
                                                    <>
                                                        {node.face ? (
                                                            <span
                                                                aria-hidden="true"
                                                                className={C.TREE_DIAGRAM_FACE}
                                                            >
                                                                {node.face.initials}
                                                                {node.face.src ? (
                                                                    <img
                                                                        alt=""
                                                                        src={node.face.src}
                                                                        className={
                                                                            C.TREE_DIAGRAM_FACE_PICTURE
                                                                        }
                                                                    />
                                                                ) : null}
                                                            </span>
                                                        ) : node.icon ? (
                                                            <span
                                                                aria-hidden="true"
                                                                className={C.TREE_DIAGRAM_ICON}
                                                            >
                                                                <node.icon />
                                                            </span>
                                                        ) : null}
                                                        <span className={C.TREE_DIAGRAM_TEXT}>
                                                            <span className={C.TREE_DIAGRAM_TITLE}>
                                                                {marked(node.label)}
                                                            </span>
                                                            {node.detail ? (
                                                                <span
                                                                    className={
                                                                        C.TREE_DIAGRAM_DETAIL
                                                                    }
                                                                >
                                                                    {marked(node.detail)}
                                                                </span>
                                                            ) : null}
                                                        </span>
                                                    </>
                                                ) : null}
                                            </span>
                                        </div>
                                        {place.hasChildren &&
                                        !place.open &&
                                        loadState.get(key) === 'loading' ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="tree-diagram-loading"
                                                className={C.TREE_DIAGRAM_LOADING}
                                                style={stubAt(place)}
                                            >
                                                <Spinner size="sm" />
                                            </span>
                                        ) : place.hasChildren && !place.open && more !== 0 ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="tree-diagram-more"
                                                className={C.TREE_DIAGRAM_MORE}
                                                style={stubAt(place)}
                                                onClick={() => toggleBranch(key)}
                                            >
                                                {more === null ? '+' : `+${more}`}
                                            </span>
                                        ) : null}
                                    </Fragment>
                                );
                            })}
                            {dropLine ? (
                                <div
                                    aria-hidden="true"
                                    data-slot="tree-diagram-drop-line"
                                    className={C.TREE_DIAGRAM_DROP_LINE}
                                    style={dropLine}
                                />
                            ) : null}
                        </div>
                    </div>
                    {toolbar ? (
                        <div
                            data-slot="tree-diagram-zoom"
                            className={cn(
                                C.TREE_DIAGRAM_ZOOM_PLATE,
                                onCard && C.TREE_DIAGRAM_ON_CARD,
                            )}
                        >
                            <button
                                type="button"
                                data-slot="tree-diagram-zoom-in"
                                aria-label={labels.locationMapZoomIn}
                                aria-disabled={
                                    zoomValue >= TREE_DIAGRAM_ZOOM_MAX ? true : undefined
                                }
                                className={C.TREE_DIAGRAM_ZOOM}
                                onClick={() => {
                                    if (zoomValue < TREE_DIAGRAM_ZOOM_MAX)
                                        setZoom(zoomValue + TREE_DIAGRAM_ZOOM_STEP);
                                }}
                            >
                                <PlusIcon />
                            </button>
                            <button
                                type="button"
                                data-slot="tree-diagram-zoom-out"
                                aria-label={labels.locationMapZoomOut}
                                aria-disabled={
                                    zoomValue <= TREE_DIAGRAM_ZOOM_MIN ? true : undefined
                                }
                                className={C.TREE_DIAGRAM_ZOOM}
                                onClick={() => {
                                    if (zoomValue > TREE_DIAGRAM_ZOOM_MIN)
                                        setZoom(zoomValue - TREE_DIAGRAM_ZOOM_STEP);
                                }}
                            >
                                <MinusIcon />
                            </button>
                            <button
                                type="button"
                                data-slot="tree-diagram-fit"
                                aria-label={labels.treeDiagramFit}
                                title={zoomPercent}
                                className={C.TREE_DIAGRAM_ZOOM}
                                onClick={() => fitTo()}
                            >
                                <LocateIcon />
                            </button>
                            <button
                                type="button"
                                data-slot="tree-diagram-fit-branch"
                                aria-label={labels.treeDiagramFitBranch}
                                className={C.TREE_DIAGRAM_ZOOM}
                                onClick={fitBranch}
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
                                        strokeWidth="1.3"
                                    />
                                    <path
                                        d="M8 5.5v3M4 8.5h8M4 8.5v2M12 8.5v2"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.3"
                                    />
                                    <rect
                                        x="1.5"
                                        y="10.5"
                                        width="5"
                                        height="4"
                                        rx="1"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.3"
                                    />
                                    <rect
                                        x="9.5"
                                        y="10.5"
                                        width="5"
                                        height="4"
                                        rx="1"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.3"
                                    />
                                </svg>
                            </button>
                        </div>
                    ) : null}
                    {minimap ? (
                        <svg
                            aria-hidden="true"
                            data-slot="tree-diagram-minimap"
                            className={cn(C.TREE_DIAGRAM_MINIMAP, onCard && C.TREE_DIAGRAM_ON_CARD)}
                            width={Math.ceil(layout.width * minimapScale)}
                            height={Math.ceil(layout.height * minimapScale)}
                            onClick={onMinimap}
                        >
                            <g>
                                {layout.places.map((place) => (
                                    <rect
                                        key={place.key}
                                        x={place.x * minimapScale}
                                        y={place.y * minimapScale}
                                        width={place.width * minimapScale}
                                        height={place.height * minimapScale}
                                        className={C.TREE_DIAGRAM_MINIMAP_NODE}
                                    />
                                ))}
                                <rect
                                    x={
                                        (Math.max(0, scroll.x - boxPad.x) / zoomValue) *
                                        minimapScale
                                    }
                                    y={
                                        (Math.max(0, scroll.y - boxPad.y) / zoomValue) *
                                        minimapScale
                                    }
                                    width={(scroll.width / zoomValue) * minimapScale}
                                    height={(scroll.height / zoomValue) * minimapScale}
                                    className={C.TREE_DIAGRAM_MINIMAP_VIEW}
                                />
                            </g>
                        </svg>
                    ) : null}
                    {copyStyle ? (
                        <div
                            ref={copyHost}
                            aria-hidden="true"
                            className={C.TREE_DIAGRAM_COPY}
                            style={copyStyle}
                        />
                    ) : null}
                </div>
            )}

            {carry?.by === 'key' ? (
                <div data-slot="tree-diagram-hint" className={C.TREE_DIAGRAM_HINT}>
                    <span className={C.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.treeNavHintPlace}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={C.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '←' : '→']} />
                        {labels.treeDiagramKeyInto}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={C.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '→' : '←']} />
                        {labels.treeNavHintOut}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={C.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={C.TREE_DIAGRAM_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.treeNavHintCancel}
                    </span>
                </div>
            ) : null}
            {refusal !== null ? (
                <div data-slot="tree-diagram-refusal" className={C.TREE_DIAGRAM_REFUSAL}>
                    {refusal}
                </div>
            ) : null}
            <span
                data-slot="tree-diagram-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {announcement || matchLine}
            </span>
            <span
                data-slot="tree-diagram-alert"
                role="alert"
                aria-atomic="true"
                className="sr-only"
            >
                {alertText}
            </span>
            <RowActionsMenu
                open={menuOpen}
                onOpenChange={setMenuOpen}
                point={menuPoint}
                onPointChange={setMenuPoint}
                kebab={false}
                // eslint-disable-next-line react-hooks/refs -- the rows' handlers read the latest state when a person chooses one, in an event; nothing reads it in render
                actions={actionsOf(menuKey)}
                menuLabel={formatLabel(labels.treeDiagramMenu, {
                    label: menuKey === undefined ? '' : (byKey.get(menuKey)?.label ?? ''),
                })}
                returnFocus={returnFocus}
            />
        </div>
    );
}
