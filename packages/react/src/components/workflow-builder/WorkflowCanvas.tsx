import {
    TREE_NAV_TYPEAHEAD_MS,
    WORKFLOW_BLOCK,
    carryEscapeGuard,
    formatLabel,
    isHeldCarryKey,
    treeCarryHome,
    treeCarryKey,
    treeCarryResolve,
    treeCarryWords,
    treeNavEntry,
    treeNavKey,
    treeNavTypeAhead,
    treeNavVisible,
    workflowAccepts,
    workflowBranchBadge,
    workflowCarryRows,
    workflowConnectors,
    workflowFind,
    workflowNudge,
    workflowPositions,
    workflowProblemWords,
    workflowRows,
    workflowRunWords,
    workflowStepSummary,
    workflowStepTitle,
    type CarryEscapeGuard,
    type TreeCarryPlace,
    type TreeRow,
    type WorkflowBranch,
    type WorkflowBuilderLabels,
    type WorkflowCatalogue,
    type WorkflowConnector,
    type WorkflowDocument,
    type WorkflowEdit,
    type WorkflowPoint,
    type WorkflowProblem,
    type WorkflowRun,
    type WorkflowStep,
    type WorkflowWordsLabels,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type FocusEvent,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import { Badge } from '../badge/Badge';
import { Keycap } from '../keycap/Keycap';
import { CopyIcon, LocateIcon, MinusIcon, PlusIcon, Trash2Icon } from '../icon';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import type { WorkflowAddRequest, WorkflowBuilderAccepts } from './types';
import {
    WORKFLOW_BLOCK as BLOCK,
    WORKFLOW_BLOCK_INNER,
    WORKFLOW_BLOCK_LIFTED,
    WORKFLOW_BLOCK_MOVING,
    WORKFLOW_BLOCK_OFF,
    WORKFLOW_BLOCK_PROBLEM,
    WORKFLOW_BLOCK_SELECTED,
    WORKFLOW_BRANCH_LABEL,
    WORKFLOW_CANVAS,
    WORKFLOW_CANVAS_FOOT,
    WORKFLOW_CANVAS_PLANE,
    WORKFLOW_LABEL,
    WORKFLOW_LINE,
    WORKFLOW_LINES,
    WORKFLOW_LINE_TAKEN,
    WORKFLOW_LINE_UNTAKEN,
    WORKFLOW_META,
    WORKFLOW_META_PROBLEM,
    WORKFLOW_HINT,
    WORKFLOW_HINT_GROUP,
    WORKFLOW_PLUS,
    WORKFLOW_REFUSAL,
    WORKFLOW_RUN,
    WORKFLOW_RUN_DOT,
    WORKFLOW_RUN_TONE,
    WORKFLOW_SLOT,
    WORKFLOW_SLOT_TEXT,
    WORKFLOW_TEXT,
    WORKFLOW_TILE,
    WORKFLOW_TILE_TRIGGER,
    WORKFLOW_ZOOM,
    WORKFLOW_ZOOM_PLATE,
} from './workflowBuilderClasses';
import { workflowIconOf } from './workflowIcons';

/** Private: what the builder may ask of the canvas. */
export interface WorkflowCanvasHandle {
    focus: (key: string) => void;
}

interface BlockNode {
    key: string;
    parentKey: string | null;
    label: string;
    step: WorkflowStep | null;
    /** A branch's label, drawn where its connector leaves its step. */
    branch?: WorkflowBranch;
}

/** A block the keyboard carries, and where it would land. */
interface Carry {
    key: string;
    label: string;
    place: TreeCarryPlace;
    home: TreeCarryPlace;
}

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long a refused direction's reason stays under the canvas. */
const REFUSAL_MS = 6000;
type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';

/** A connector of a run: on the taken path, or into a branch the run did not take. */
function runLine(
    doc: WorkflowDocument,
    run: WorkflowRun | undefined,
    connector: WorkflowConnector,
): 'taken' | 'untaken' | null {
    if (run === undefined || connector.branchKey === undefined) return null;
    const owner = workflowFind(doc, connector.branchKey)?.owner;
    const taken = owner === undefined || owner === null ? undefined : run.branches[owner.key];
    if (taken === undefined) return null;
    return taken === connector.branchKey ? 'taken' : 'untaken';
}

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5];
const MARGIN = 40;
const THRESHOLD = 4;

/**
 * Private: the workflow builder's canvas, a second view of the same object (stage 24, section C).
 * Blocks stand at their stored positions, a step with none placed beside its predecessor and
 * badged "Placed"; connectors are the structure, and a "+" at each one asks for "Add a step"
 * there. The blocks are a `role="tree"` in flow order with the outline's arrows, type-ahead and
 * Enter; Alt with an arrow nudges the focused block by 8px, with Shift by 40px; a pointer moves a
 * block, which only places it and selects nothing. Shift+F10 or the ContextMenu key opens a block's
 * menu, which adds a step after it by keyboard; ArrowLeft climbs to the step that holds a block;
 * Alt with an arrow writes one place when the key is released. A branch's label is a treeitem too,
 * whose menu adds a step at the start of the branch, the keyboard's "+" between the branches.
 * Space on a block, or Move in its menu, carries it by the outline's rule (core's `treeCarryKey`
 * with `workflowAccepts`): the arrows walk the places the structure and `accepts` allow, the place
 * it would land is drawn as a slot on its connector, a direction `accepts` refuses says the
 * caller's reason, Space or Enter drops, Tab drops and moves on, Escape puts it back. Every place is drawn at the zoom,
 * so a ring keeps its 2px; the zoom plate zooms from 50% to 150% in steps of 25% and fits.
 */
export function WorkflowCanvas({
    doc,
    catalogue,
    labels,
    label,
    readonly,
    run,
    problems,
    selected,
    zoom,
    accepts,
    handle,
    onSelect,
    onEdit,
    onZoom,
    onAdd,
}: {
    doc: WorkflowDocument;
    catalogue?: WorkflowCatalogue<unknown>;
    labels: WorkflowWordsLabels & WorkflowBuilderLabels;
    label?: string;
    readonly: boolean;
    run?: WorkflowRun;
    problems: ReadonlyMap<string, WorkflowProblem[]>;
    selected: string | null;
    zoom: number;
    accepts?: WorkflowBuilderAccepts;
    handle?: Ref<WorkflowCanvasHandle>;
    onSelect: (key: string) => void;
    onEdit: (edit: WorkflowEdit) => void;
    onZoom: (zoom: number) => void;
    onAdd: (request: WorkflowAddRequest) => void;
}) {
    const frame = useRef<HTMLDivElement | null>(null);
    const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
    useLayoutEffect(() => {
        const el = frame.current;
        if (el === null) return;
        // The outline's reading: the computed direction, else the nearest `dir` where none is.
        const value = getComputedStyle(el).direction;
        const read = value === '' ? el.closest('[dir]')?.getAttribute('dir') : value;
        setDir(read === 'rtl' ? 'rtl' : 'ltr');
    }, []);

    /** A block a pointer is moving, and where it is drawn meanwhile. */
    const [moving, setMoving] = useState<{ key: string; at: WorkflowPoint } | null>(null);

    const positions = workflowPositions(doc, catalogue);
    if (moving !== null) positions[moving.key] = moving.at;
    const stored = doc.canvas?.positions ?? {};
    const connectors = workflowConnectors(doc, positions, catalogue);

    let width = 0;
    let height = 0;
    for (const point of Object.values(positions)) {
        width = Math.max(width, point.x + WORKFLOW_BLOCK.width);
        height = Math.max(height, point.y + WORKFLOW_BLOCK.height);
    }
    const size = { width: width + MARGIN * 2, height: height + MARGIN * 2 };

    /** The drawing's size at the zoom. */
    const drawn = {
        width: Math.ceil(size.width * zoom),
        height: Math.ceil(size.height * zoom),
    };
    /** A canvas x in the drawing's own frame at the zoom, mirrored in a right-to-left page. */
    const sx = (x: number) => {
        const at = (x + MARGIN) * zoom;
        return dir === 'rtl' ? drawn.width - at : at;
    };
    const sy = (y: number) => (y + MARGIN) * zoom;
    const innerStyle = zoom === 1 ? undefined : { transform: `scale(${zoom})` };

    const titleOf = (step: WorkflowStep) => workflowStepTitle(doc, step, catalogue, labels);

    // ---- The blocks, in flow order -------------------------------------------------------------

    function middleOf(connector: WorkflowConnector): WorkflowPoint {
        const points = connector.points;
        const a = points[Math.max(0, Math.floor((points.length - 1) / 2))]!;
        const b = points[Math.min(points.length - 1, Math.ceil(points.length / 2))]!;
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }

    function badgeOf(connector: WorkflowConnector): string {
        if (connector.kind !== 'branch' || connector.branchKey === undefined) return '';
        const found = workflowFind(doc, connector.branchKey);
        if (found?.type !== 'branch') return '';
        return workflowBranchBadge(
            found.node as WorkflowBranch,
            found.owner ?? undefined,
            catalogue,
            labels,
        );
    }

    function branchWords(branch: WorkflowBranch): string {
        const owner = workflowFind(doc, branch.key)?.owner ?? undefined;
        return workflowBranchBadge(branch, owner, catalogue, labels);
    }
    /** The connector into each branch that draws a label. */
    const branchLines = new Map<string, WorkflowConnector>();
    for (const connector of connectors) {
        if (connector.branchKey === undefined || connector.kind !== 'branch') continue;
        if (!branchLines.has(connector.branchKey) && badgeOf(connector) !== '')
            branchLines.set(connector.branchKey, connector);
    }

    /**
     * The trigger, the steps and the branches' labels in flow order, each branch under its step
     * and each step under its branch's label (under the step itself where the branch draws none).
     */
    const nodes: BlockNode[] = [];
    for (const row of workflowRows(doc)) {
        if (row.type === 'branch' && row.branch !== undefined && !row.duplicate) {
            if (branchLines.has(row.key))
                nodes.push({
                    key: row.key,
                    parentKey: row.parentKey,
                    label: badgeOf(branchLines.get(row.key)!),
                    step: null,
                    branch: row.branch,
                });
            continue;
        }
        if (row.type === 'trigger') {
            if (row.step !== undefined)
                nodes.push({
                    key: row.key,
                    parentKey: null,
                    label: titleOf(row.step),
                    step: row.step,
                });
        } else if (row.type === 'step' && row.step !== undefined && !row.duplicate) {
            const owner =
                row.parentKey === null ? null : (workflowFind(doc, row.parentKey)?.owner ?? null);
            const labelled = row.parentKey !== null && branchLines.has(row.parentKey);
            nodes.push({
                key: row.key,
                parentKey: labelled ? row.parentKey : (owner?.key ?? null),
                label: titleOf(row.step),
                step: row.step,
            });
        }
    }
    const parents = new Set<string>();
    for (const node of nodes) if (node.parentKey !== null) parents.add(node.parentKey);
    const visible: TreeRow<BlockNode>[] = treeNavVisible(nodes, parents);

    const blockEls = useRef(new Map<string, HTMLElement>());
    const [lastFocused, setLastFocused] = useState<string>();
    const entry = treeNavEntry(visible, selected ?? undefined, lastFocused);
    function focusBlock(key: string): void {
        const el = blockEls.current.get(key);
        if (el === undefined) return;
        el.focus();
        el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    useImperativeHandle(handle, () => ({ focus: (key: string) => focusBlock(key) }));

    const prefix = useRef('');
    const prefixTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(prefixTimer.current), []);

    function zoomTo(next: number): void {
        const clamped = Math.min(1.5, Math.max(0.5, next));
        if (clamped !== zoom) onZoom(clamped);
    }
    function zoomStep(by: 1 | -1): void {
        const at = ZOOMS.findIndex((z) => z >= zoom - 0.001);
        const index = Math.min(ZOOMS.length - 1, Math.max(0, (at < 0 ? 2 : at) + by));
        zoomTo(ZOOMS[index]!);
    }
    function fit(): void {
        const el = frame.current;
        if (el === null) return;
        const scale = Math.min(el.clientWidth / size.width, el.clientHeight / size.height);
        const step = [...ZOOMS].reverse().find((z) => z <= scale) ?? ZOOMS[0]!;
        zoomTo(Number.isFinite(scale) && scale > 0 ? step : 1);
    }

    /** A block Alt and the arrows are nudging: drawn where it goes, written as the key is released. */
    const nudging = useRef(false);
    function endNudge(): void {
        const at = movingRef.current;
        if (!nudging.current || at === null) return;
        nudging.current = false;
        movingRef.current = null;
        setMoving(null);
        const was = doc.canvas?.positions[at.key];
        if (was !== undefined && was.x === at.at.x && was.y === at.at.y) return;
        onEdit({ kind: 'place', key: at.key, x: at.at.x, y: at.at.y });
    }
    function onKeyUp(event: KeyboardEvent<HTMLDivElement>): void {
        if (nudging.current && (event.key.startsWith('Arrow') || event.key === 'Alt')) endNudge();
    }
    function onBlur(event: FocusEvent<HTMLDivElement>): void {
        const target = blockFrom(event.target);
        if (target === null) return;
        endNudge();
        const current = carryRef.current;
        if (current === null || target.dataset.key !== current.key) return;
        setTimeout(() => {
            if (
                carryRef.current === current &&
                document.activeElement !== blockEls.current.get(current.key)
            ) {
                cancel(false);
            }
        }, 0);
    }

    // ---- The carry: the outline's rule, over the same rows -------------------------------------

    const [carry, setCarryState] = useState<Carry | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const carryRows = workflowCarryRows(
        workflowRows(doc, {
            label: (row) =>
                row.step !== undefined
                    ? titleOf(row.step)
                    : row.branch !== undefined
                      ? branchWords(row.branch)
                      : '',
        }),
    );
    const [announcement, setAnnouncement] = useState('');
    const say = (text: string) =>
        setAnnouncement((was) => (was === text ? `${text}${NO_BREAK_SPACE}` : text));
    const [alertText, setAlertText] = useState('');
    const sayAlert = (text: string) =>
        setAlertText((was) => (was === text ? `${text}${NO_BREAK_SPACE}` : text));
    const [refusal, setRefusal] = useState<string | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function refuse(text: string): void {
        sayAlert(text);
        clearTimeout(refusalTimer.current);
        setRefusal(text);
        refusalTimer.current = setTimeout(() => setRefusal(null), REFUSAL_MS);
    }
    useEffect(() => () => clearTimeout(refusalTimer.current), []);
    const verdictOf = (parentKey: string | null, key: string) =>
        workflowAccepts(doc, parentKey, key, { catalogue, accepts });
    function carryLine(which: CarryLine, current: Carry, place: TreeCarryPlace): string {
        const words = treeCarryWords(carryRows, current.key, place);
        const template =
            words.folder === null ? labels[`treeNav${which}Top`] : labels[`treeNav${which}In`];
        return formatLabel(template, {
            label: current.label,
            folder: words.folder ?? '',
            position: words.position,
            count: words.count,
        });
    }
    function liftByKey(key: string): void {
        if (readonly || carryRows.find((row) => row.key === key)?.type !== 'step') return;
        const home = treeCarryHome(carryRows, key);
        const next = {
            key,
            label: nodes.find((node) => node.key === key)?.label ?? key,
            place: home,
            home,
        };
        setCarry(next);
        say(carryLine('PickedUp', next, home));
        setTimeout(() => focusBlock(key), 0);
    }
    function drop(): void {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        const at = treeCarryResolve(carryRows, current.key, current.place);
        const from = treeCarryResolve(carryRows, current.key, current.home);
        say(carryLine('Dropped', current, current.place));
        if (at.parentKey !== from.parentKey || at.index !== from.index) {
            onEdit({ kind: 'move', key: current.key, ...at });
        }
    }
    function cancel(focusAfter: boolean): void {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        say(carryLine('Cancelled', current, current.home));
        if (focusAfter) setTimeout(() => focusBlock(current.key), 0);
    }
    function carryKeyDown(event: KeyboardEvent<HTMLDivElement>, key: string): void {
        const current = carryRef.current!;
        if (key !== current.key) return;
        if (isHeldCarryKey(event.nativeEvent)) {
            event.preventDefault();
            return;
        }
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            drop();
            return;
        }
        if (event.key === 'Tab') {
            drop();
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey || event.key === 'Escape') return;
        const all = carryRows.map((row) => row.key);
        const allowed = (parentKey: string | null) => verdictOf(parentKey, current.key) === true;
        const step = treeCarryKey(
            carryRows,
            all,
            current.key,
            current.place,
            event.key,
            dir,
            allowed,
        );
        if (step === null) {
            if (event.key.length === 1) event.preventDefault();
            return;
        }
        event.preventDefault();
        const same = (a: TreeCarryPlace, b: TreeCarryPlace) => {
            const x = treeCarryResolve(carryRows, current.key, a);
            const y = treeCarryResolve(carryRows, current.key, b);
            return x.parentKey === y.parentKey && x.index === y.index;
        };
        if (same(step.place, current.place)) {
            // No place `accepts` allows that way: where the structure has one, say the reason.
            const free = treeCarryKey(carryRows, all, current.key, current.place, event.key, dir);
            if (free !== null && !same(free.place, current.place)) {
                const at = treeCarryResolve(carryRows, current.key, free.place);
                const verdict = verdictOf(at.parentKey, current.key);
                refuse(typeof verdict === 'string' ? verdict : labels.workflowBuilderHoldsNothing);
            }
            return;
        }
        const next = { ...current, place: step.place };
        setCarry(next);
        say(carryLine('Moved', current, step.place));
    }
    const onGuardEscape = useRef<(event: KeyboardEvent | globalThis.KeyboardEvent) => void>(
        () => {},
    );
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(event.target === blockEls.current.get(current.key));
        };
    });
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => frame.current,
            (event) => onGuardEscape.current(event),
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const carrying = carry !== null;
    useEffect(() => {
        if (carrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [carrying]);
    // The carried step leaving the object ends the carry, and says so.
    const gone = carry !== null && workflowFind(doc, carry.key) === undefined;
    useEffect(() => {
        const current = carryRef.current;
        if (!gone || current === null) return;
        setCarry(null);
        say(formatLabel(labels.sortableListRemoved, { label: current.label }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only a carried step leaving ends it
    }, [gone]);

    /** Where the carried block would land: the connector it would be added at, as the page's slot. */
    let slot: WorkflowPoint | null = null;
    if (carry !== null) {
        const at = treeCarryResolve(carryRows, carry.key, carry.place);
        const from = treeCarryResolve(carryRows, carry.key, carry.home);
        // The connectors are drawn with the block still at home, one place further on after it.
        const index =
            at.parentKey === from.parentKey && at.index > from.index ? at.index + 1 : at.index;
        const line = connectors.find(
            (each) => each.insert.parentKey === at.parentKey && each.insert.index === index,
        );
        if (line !== undefined) slot = middleOf(line);
        else {
            // The end of a list no connector leaves: below its last block.
            const last = carry.place.after === null ? undefined : positions[carry.place.after];
            if (last !== undefined)
                slot = {
                    x: last.x + WORKFLOW_BLOCK.width / 2,
                    y: last.y + WORKFLOW_BLOCK.height + 28,
                };
        }
    }

    function blockFrom(target: EventTarget | null): HTMLElement | null {
        return target instanceof HTMLElement &&
            (target.dataset.slot === 'workflow-block' ||
                target.dataset.slot === 'workflow-branch-label')
            ? target
            : null;
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const target = blockFrom(event.target);
        if (target === null) return;
        const key = target.dataset.key!;
        if (carryRef.current !== null) {
            carryKeyDown(event, key);
            return;
        }
        if (
            event.key === ' ' &&
            prefix.current === '' &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
        ) {
            event.preventDefault();
            if (!event.repeat) liftByKey(key);
            return;
        }
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            event.preventDefault();
            if (!event.repeat) openMenu(key, target);
            return;
        }
        if (event.altKey && !event.ctrlKey && !event.metaKey) {
            if (readonly) return;
            const at = positions[key];
            const next =
                at === undefined ? null : workflowNudge(at, event.key, event.shiftKey, dir);
            if (next === null) return;
            event.preventDefault();
            nudging.current = true;
            const moved = { key, at: next };
            movingRef.current = moved;
            setMoving(moved);
            return;
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) onSelect(key);
            return;
        }
        if (prefix.current === '' && (event.key === '+' || event.key === '=')) {
            event.preventDefault();
            zoomStep(1);
            return;
        }
        if (prefix.current === '' && event.key === '-') {
            event.preventDefault();
            zoomStep(-1);
            return;
        }
        if (event.key === (dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft')) {
            // Nothing on the canvas shuts, so ArrowLeft always climbs to the step that holds it.
            event.preventDefault();
            const parent = nodes.find((node) => node.key === key)?.parentKey ?? null;
            if (parent !== null) focusBlock(parent);
            return;
        }
        const move = treeNavKey(event.key, visible, key, dir);
        if (move !== null) {
            event.preventDefault();
            if (move.kind === 'focus') focusBlock(move.key);
            return;
        }
        if (event.key.length === 1 && event.key !== ' ') {
            event.preventDefault();
            prefix.current += event.key;
            clearTimeout(prefixTimer.current);
            prefixTimer.current = setTimeout(() => (prefix.current = ''), TREE_NAV_TYPEAHEAD_MS);
            const found = treeNavTypeAhead(
                visible.map((row) => row.row.label),
                visible.findIndex((row) => row.row.key === key),
                prefix.current,
            );
            if (found >= 0) focusBlock(visible[found]!.row.key);
        }
    }

    // ---- A block's menu --------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string | null>(null);
    function openMenu(key: string, el: HTMLElement): void {
        if (readonly) return;
        const box = el.getBoundingClientRect();
        setMenuKey(key);
        setMenuPoint({ x: box.left, y: box.bottom });
        setMenuOpen(true);
    }
    function addInBranch(key: string): void {
        const box = blockEls.current.get(key)?.getBoundingClientRect();
        onAdd({
            parentKey: key,
            index: 0,
            at: { x: box?.left ?? 0, y: box?.bottom ?? 0 },
            returnTo: () => {
                const near = blockEls.current.get(key);
                return near !== undefined && near.isConnected ? near : null;
            },
        });
    }
    function addAfter(key: string): void {
        const found = workflowFind(doc, key);
        if (found === undefined) return;
        const trigger = found.type === 'trigger';
        const box = blockEls.current.get(key)?.getBoundingClientRect();
        onAdd({
            parentKey: trigger ? null : found.parentKey,
            index: trigger ? 0 : found.index + 1,
            at: { x: box?.left ?? 0, y: box?.bottom ?? 0 },
            returnTo: () => {
                const near = blockEls.current.get(key);
                return near !== undefined && near.isConnected ? near : null;
            },
        });
    }
    const menuNode = menuKey === null ? undefined : nodes.find((n) => n.key === menuKey);
    const menuActions: RowMenuAction[] = [];
    if (menuKey !== null && menuNode?.branch !== undefined) {
        // A branch's label: the outline's branch row, its "Add a step" at the branch's start.
        const key = menuKey;
        menuActions.push({
            label: labels.workflowBuilderSettings,
            testid: 'workflow-action-open',
            handler: () => onSelect(key),
        });
        // eslint-disable-next-line react-hooks/refs -- the handler reads the labels when a person chooses the row, in an event; nothing reads them in render
        menuActions.push({
            label: labels.workflowBuilderAddStep,
            testid: 'workflow-action-add',
            handler: () => addInBranch(key),
        });
    }
    if (menuKey !== null && menuNode?.step) {
        const key = menuKey;
        const step = menuNode.step;
        menuActions.push({
            label: labels.workflowBuilderSettings,
            testid: 'workflow-action-open',
            handler: () => onSelect(key),
        });
        // eslint-disable-next-line react-hooks/refs -- the handler reads the blocks when a person chooses the row, in an event; nothing reads them in render
        menuActions.push({
            label: labels.workflowBuilderAddAfter,
            testid: 'workflow-action-add-after',
            handler: () => addAfter(key),
        });
        if (step.kind !== 'trigger') {
            // eslint-disable-next-line react-hooks/refs -- the handler reads the carry and the blocks when a person chooses the row, in an event; nothing reads them in render
            menuActions.push({
                label: labels.treeNavMove,
                testid: 'workflow-action-move',
                handler: () => liftByKey(key),
            });
            menuActions.push(
                {
                    label: labels.workflowBuilderDuplicate,
                    icon: CopyIcon,
                    testid: 'workflow-action-duplicate',
                    handler: () => onEdit({ kind: 'duplicate', key }),
                },
                {
                    label: step.disabled
                        ? labels.workflowBuilderTurnOn
                        : labels.workflowBuilderTurnOff,
                    testid: 'workflow-action-toggle',
                    handler: () => onEdit({ kind: 'toggle', key }),
                },
                {
                    label: labels.workflowBuilderDelete,
                    icon: Trash2Icon,
                    danger: true,
                    testid: 'workflow-action-delete',
                    handler: () => onEdit({ kind: 'remove', key }),
                },
            );
        }
    }
    const menuLabel = formatLabel(labels.workflowBuilderMenu, { label: menuNode?.label ?? '' });

    function onFocus(event: FocusEvent<HTMLDivElement>): void {
        const target = blockFrom(event.target);
        if (target !== null) setLastFocused(target.dataset.key);
    }

    // Ctrl with the wheel zooms; a native listener, because React's wheel listener is passive.
    const latestZoomStep = useRef(zoomStep);
    useLayoutEffect(() => {
        latestZoomStep.current = zoomStep;
    });
    useEffect(() => {
        const el = frame.current;
        if (el === null) return;
        const onWheel = (event: WheelEvent) => {
            if (!event.ctrlKey) return;
            event.preventDefault();
            latestZoomStep.current(event.deltaY < 0 ? 1 : -1);
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, []);

    // ---- A pointer moves a block ---------------------------------------------------------------

    const press = useRef<{
        key: string;
        x: number;
        y: number;
        from: WorkflowPoint;
        moved: boolean;
    } | null>(null);
    const movingRef = useRef(moving);
    useLayoutEffect(() => {
        movingRef.current = moving;
    });

    function onPointerDown(event: PointerEvent<HTMLDivElement>, key: string): void {
        if (readonly || event.button !== 0) return;
        const from = positions[key];
        if (from === undefined) return;
        press.current = { key, x: event.clientX, y: event.clientY, from, moved: false };
        event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
        const at = press.current;
        if (at === null) return;
        const dx = (event.clientX - at.x) / zoom;
        const dy = (event.clientY - at.y) / zoom;
        if (!at.moved && Math.hypot(dx, dy) < THRESHOLD) return;
        at.moved = true;
        const flip = dir === 'rtl' ? -1 : 1;
        setMoving({
            key: at.key,
            at: {
                x: Math.max(0, Math.round(at.from.x + dx * flip)),
                y: Math.max(0, Math.round(at.from.y + dy)),
            },
        });
    }
    /** A press that moved a block: the click it ends selects nothing. */
    const dragged = useRef(false);
    function onPointerUp(): void {
        const current = press.current;
        press.current = null;
        const at = movingRef.current;
        setMoving(null);
        if (current === null || !current.moved || at === null) return;
        dragged.current = true;
        setTimeout(() => (dragged.current = false), 0);
        onEdit({ kind: 'place', key: current.key, x: at.at.x, y: at.at.y });
    }
    function onClick(event: MouseEvent<HTMLDivElement>, key: string): void {
        if (event.defaultPrevented || dragged.current) return;
        onSelect(key);
    }

    // ---- Drawing -------------------------------------------------------------------------------

    const pathOf = (connector: WorkflowConnector) =>
        connector.points
            .map((point, index) => `${index === 0 ? 'M' : 'L'}${sx(point.x)} ${sy(point.y)}`)
            .join(' ');

    function addAt(connector: WorkflowConnector, event: MouseEvent<HTMLButtonElement>): void {
        event.stopPropagation();
        const box = event.currentTarget.getBoundingClientRect();
        onAdd({
            parentKey: connector.insert.parentKey,
            index: connector.insert.index,
            at: { x: box.left, y: box.bottom },
            returnTo: () => {
                const near = blockEls.current.get(connector.from);
                return near !== undefined && near.isConnected ? near : null;
            },
        });
    }

    const problemsOf = (key: string) => problems.get(key) ?? [];

    const zoomWords = formatLabel(labels.treeDiagramZoom, { percent: Math.round(zoom * 100) });

    return (
        <div ref={frame} data-slot="workflow-canvas" className={WORKFLOW_CANVAS}>
            <div
                role="tree"
                aria-label={label}
                className={WORKFLOW_CANVAS_PLANE}
                style={{ width: `${drawn.width}px`, height: `${drawn.height}px` }}
                onKeyDown={onKeyDown}
                onKeyUp={onKeyUp}
                onFocus={onFocus}
                onBlur={onBlur}
            >
                <svg
                    aria-hidden="true"
                    data-slot="workflow-lines"
                    className={WORKFLOW_LINES}
                    width={drawn.width}
                    height={drawn.height}
                >
                    {connectors.map((connector) => (
                        <path
                            key={connector.id}
                            d={pathOf(connector)}
                            data-id={connector.id}
                            data-run={runLine(doc, run, connector) ?? undefined}
                            className={cn(
                                WORKFLOW_LINE,
                                runLine(doc, run, connector) === 'taken' && WORKFLOW_LINE_TAKEN,
                                runLine(doc, run, connector) === 'untaken' && WORKFLOW_LINE_UNTAKEN,
                            )}
                        />
                    ))}
                </svg>
                {!readonly && carry === null
                    ? connectors.map((connector) => {
                          const middle = middleOf(connector);
                          return (
                              <button
                                  key={`plus-${connector.id}`}
                                  type="button"
                                  tabIndex={-1}
                                  aria-hidden="true"
                                  data-slot="workflow-plus"
                                  title={labels.workflowBuilderAddStep}
                                  className={WORKFLOW_PLUS}
                                  style={{ left: `${sx(middle.x)}px`, top: `${sy(middle.y)}px` }}
                                  onClick={(event) => addAt(connector, event)}
                              >
                                  <PlusIcon className="size-3" />
                              </button>
                          );
                      })
                    : null}
                {slot !== null ? (
                    <span
                        aria-hidden="true"
                        data-slot="workflow-slot"
                        className={WORKFLOW_SLOT}
                        style={{
                            left: `${sx(slot.x)}px`,
                            top: `${sy(slot.y)}px`,
                            width: `${200 * zoom}px`,
                            height: `${36 * zoom}px`,
                            fontSize: `${12 * zoom}px`,
                        }}
                    >
                        <span className={WORKFLOW_SLOT_TEXT}>{carry?.label}</span>
                    </span>
                ) : null}
                {visible.map((tree) => {
                    const key = tree.row.key;
                    const own = problemsOf(key);
                    const status = run?.steps[key];
                    if (tree.row.branch !== undefined) {
                        // A branch's label, above the end of its connector, the gap in canvas units.
                        const line = branchLines.get(key);
                        const end = line?.points[line.points.length - 1];
                        return (
                            <span
                                key={key}
                                ref={(el) => {
                                    if (el !== null) blockEls.current.set(key, el);
                                    else blockEls.current.delete(key);
                                }}
                                role="treeitem"
                                data-slot="workflow-branch-label"
                                data-key={key}
                                aria-level={tree.level}
                                aria-setsize={tree.setSize}
                                aria-posinset={tree.position}
                                aria-selected={selected === key ? 'true' : 'false'}
                                aria-expanded={parents.has(key) ? 'true' : undefined}
                                tabIndex={entry === key ? 0 : -1}
                                className={WORKFLOW_BRANCH_LABEL}
                                style={{
                                    left: `${sx(end?.x ?? 0)}px`,
                                    top: `${sy((end?.y ?? 0) - 30)}px`,
                                }}
                                onClick={() => onSelect(key)}
                            >
                                {tree.row.label}
                            </span>
                        );
                    }
                    return (
                        <div
                            key={key}
                            ref={(el) => {
                                if (el !== null) blockEls.current.set(key, el);
                                else blockEls.current.delete(key);
                            }}
                            role="treeitem"
                            data-slot="workflow-block"
                            data-key={key}
                            aria-level={tree.level}
                            aria-setsize={tree.setSize}
                            aria-posinset={tree.position}
                            aria-selected={selected === key ? 'true' : 'false'}
                            aria-expanded={parents.has(key) ? 'true' : undefined}
                            tabIndex={entry === key ? 0 : -1}
                            className={cn(
                                BLOCK,
                                selected === key && WORKFLOW_BLOCK_SELECTED,
                                own.length > 0 && WORKFLOW_BLOCK_PROBLEM,
                                tree.row.step?.disabled && WORKFLOW_BLOCK_OFF,
                                moving?.key === key && WORKFLOW_BLOCK_MOVING,
                                carry?.key === key && WORKFLOW_BLOCK_LIFTED,
                            )}
                            data-carried={carry?.key === key ? '' : undefined}
                            style={{
                                insetInlineStart: `${((positions[key]?.x ?? 0) + MARGIN) * zoom}px`,
                                top: `${sy(positions[key]?.y ?? 0)}px`,
                                width: `${WORKFLOW_BLOCK.width * zoom}px`,
                                height: `${WORKFLOW_BLOCK.height * zoom}px`,
                            }}
                            onPointerDown={(event) => onPointerDown(event, key)}
                            onPointerMove={onPointerMove}
                            onPointerUp={onPointerUp}
                            onPointerCancel={onPointerUp}
                            onClick={(event) => onClick(event, key)}
                        >
                            <span className={WORKFLOW_BLOCK_INNER} style={innerStyle}>
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        WORKFLOW_TILE,
                                        tree.row.step?.kind === 'trigger' && WORKFLOW_TILE_TRIGGER,
                                    )}
                                >
                                    {workflowIconOf(tree.row.step, catalogue)}
                                </span>
                                <span className={WORKFLOW_TEXT}>
                                    <span
                                        data-slot="workflow-block-title"
                                        className={WORKFLOW_LABEL}
                                    >
                                        {tree.row.label}
                                    </span>
                                    {own.length > 0 ? (
                                        <span className={cn(WORKFLOW_META, WORKFLOW_META_PROBLEM)}>
                                            {workflowProblemWords(doc, own[0]!, catalogue, labels)}
                                        </span>
                                    ) : status ? (
                                        <span className={WORKFLOW_RUN}>
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    WORKFLOW_RUN_DOT,
                                                    WORKFLOW_RUN_TONE[status.status],
                                                )}
                                            />
                                            {workflowRunWords(status, labels)}
                                        </span>
                                    ) : (
                                        <span className={WORKFLOW_META}>
                                            {workflowStepSummary(
                                                doc,
                                                tree.row.step,
                                                catalogue,
                                                labels,
                                            )}
                                        </span>
                                    )}
                                </span>
                                {!(key in stored) && !readonly ? (
                                    <Badge tone="neutral" data-testid="workflow-placed">
                                        {labels.workflowBuilderPlaced}
                                    </Badge>
                                ) : null}
                            </span>
                        </div>
                    );
                })}
            </div>
            {carry !== null || refusal !== null ? (
                <div data-slot="workflow-canvas-foot" className={WORKFLOW_CANVAS_FOOT}>
                    {carry !== null ? (
                        <div data-slot="workflow-hint" className={WORKFLOW_HINT}>
                            <span className={WORKFLOW_HINT_GROUP}>
                                <Keycap keys={['↑']} />
                                <Keycap keys={['↓']} />
                                {labels.treeNavHintPlace}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={WORKFLOW_HINT_GROUP}>
                                <Keycap keys={[dir === 'rtl' ? '←' : '→']} />
                                {labels.sortableTreeHintInto}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={WORKFLOW_HINT_GROUP}>
                                <Keycap keys={[dir === 'rtl' ? '→' : '←']} />
                                {labels.treeNavHintOut}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={WORKFLOW_HINT_GROUP}>
                                <Keycap keys={[labels.sortableListKeySpace]} />
                                {labels.sortableListHintDrop}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={WORKFLOW_HINT_GROUP}>
                                <Keycap keys={['Esc']} />
                                {labels.treeNavHintCancel}
                            </span>
                        </div>
                    ) : null}
                    {refusal !== null ? (
                        <div data-slot="workflow-refusal" className={WORKFLOW_REFUSAL}>
                            {refusal}
                        </div>
                    ) : null}
                </div>
            ) : null}
            <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {announcement}
            </span>
            <span role="alert" aria-atomic="true" className="sr-only">
                {alertText}
            </span>
            {!readonly ? (
                <RowActionsMenu
                    open={menuOpen}
                    onOpenChange={setMenuOpen}
                    point={menuPoint}
                    onPointChange={setMenuPoint}
                    kebab={false}
                    actions={menuActions}
                    menuLabel={menuLabel}
                    returnFocus={() =>
                        menuKey === null ? null : (blockEls.current.get(menuKey) ?? null)
                    }
                />
            ) : null}
            <div data-slot="workflow-zoom" className={WORKFLOW_ZOOM_PLATE}>
                <button
                    type="button"
                    className={WORKFLOW_ZOOM}
                    aria-label={labels.locationMapZoomIn}
                    aria-disabled={zoom >= 1.5 ? 'true' : undefined}
                    onClick={() => zoomStep(1)}
                >
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    className={WORKFLOW_ZOOM}
                    aria-label={labels.locationMapZoomOut}
                    aria-disabled={zoom <= 0.5 ? 'true' : undefined}
                    onClick={() => zoomStep(-1)}
                >
                    <MinusIcon />
                </button>
                <button
                    type="button"
                    className={WORKFLOW_ZOOM}
                    aria-label={labels.treeDiagramFit}
                    title={zoomWords}
                    onClick={fit}
                >
                    <LocateIcon />
                </button>
            </div>
        </div>
    );
}
