<script setup lang="ts">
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import Badge from '../badge/Badge.vue';
import Keycap from '../keycap/Keycap.vue';
import { CopyIcon, LocateIcon, MinusIcon, PlusIcon, Trash2Icon } from '../icon';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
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

/**
 * Private: the workflow builder's canvas, a second view of the same object (stage 24, section C).
 * Blocks stand at their stored positions, a step with none placed beside its predecessor and
 * badged "Placed"; connectors are the structure, and a "+" at each one asks for "Add a step"
 * there. The blocks are a `role="tree"` in flow order with the outline's arrows (ArrowLeft climbs
 * to the step that holds a block), type-ahead and Enter; Shift+F10 or the ContextMenu key opens a
 * block's menu, which adds a step after it by keyboard. A branch's label is a treeitem too, whose
 * menu adds a step at the start of the branch, the keyboard's "+" between the branches. Space on a
 * block, or Move in its menu, carries it by the outline's rule (core's `treeCarryKey` with
 * `workflowAccepts`): the arrows walk the places the structure and `accepts` allow, the place it
 * would land is drawn as a slot on its connector, a direction `accepts` refuses says the caller's
 * reason, Space or Enter drops, Tab drops and moves on, Escape puts it back. Alt with an arrow
 * nudges the focused block by 8px, with Shift by 40px, and writes one place when the key is
 * released; a pointer moves a block, which only places it and selects nothing. Every place is drawn at the zoom, so a ring
 * keeps its 2px; the zoom plate zooms from 50% to 150% in steps of 25% and fits.
 */
const props = defineProps<{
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
}>();

const emit = defineEmits<{
    (e: 'select', key: string): void;
    (e: 'edit', edit: WorkflowEdit): void;
    (e: 'zoom', zoom: number): void;
    (e: 'add', request: WorkflowAddRequest): void;
}>();

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5];
const MARGIN = 40;

const frame = shallowRef<HTMLElement | null>(null);
const dir = ref<'ltr' | 'rtl'>('ltr');
onMounted(() => {
    const el = frame.value;
    if (el === null) return;
    // The outline's reading: the computed direction, else the nearest `dir` where none is computed.
    const value = getComputedStyle(el).direction;
    const read = value === '' ? el.closest('[dir]')?.getAttribute('dir') : value;
    dir.value = read === 'rtl' ? 'rtl' : 'ltr';
});

/** A block a pointer is moving, and where it is drawn meanwhile. */
const moving = shallowRef<{ key: string; at: WorkflowPoint } | null>(null);

const positions = computed(() => {
    const at = workflowPositions(props.doc, props.catalogue);
    if (moving.value !== null) at[moving.value.key] = moving.value.at;
    return at;
});
const stored = computed(() => props.doc.canvas?.positions ?? {});
const connectors = computed(() => workflowConnectors(props.doc, positions.value, props.catalogue));

const size = computed(() => {
    let width = 0;
    let height = 0;
    for (const point of Object.values(positions.value)) {
        width = Math.max(width, point.x + WORKFLOW_BLOCK.width);
        height = Math.max(height, point.y + WORKFLOW_BLOCK.height);
    }
    return { width: width + MARGIN * 2, height: height + MARGIN * 2 };
});
/** The drawing's size at the zoom. */
const drawn = computed(() => ({
    width: Math.ceil(size.value.width * props.zoom),
    height: Math.ceil(size.value.height * props.zoom),
}));

/** A canvas x in the drawing's own frame at the zoom, mirrored in a right-to-left page. */
function sx(x: number): number {
    const at = (x + MARGIN) * props.zoom;
    return dir.value === 'rtl' ? drawn.value.width - at : at;
}
function sy(y: number): number {
    return (y + MARGIN) * props.zoom;
}
function blockStyle(key: string) {
    const at = positions.value[key];
    const z = props.zoom;
    return {
        insetInlineStart: `${((at?.x ?? 0) + MARGIN) * z}px`,
        top: `${sy(at?.y ?? 0)}px`,
        width: `${WORKFLOW_BLOCK.width * z}px`,
        height: `${WORKFLOW_BLOCK.height * z}px`,
    };
}
/** A branch's label, above the end of the connector into it; the gap is in canvas units. */
function labelStyle(key: string) {
    const line = branchLines.value.get(key);
    const end = line?.points[line.points.length - 1];
    return { left: `${sx(end?.x ?? 0)}px`, top: `${sy((end?.y ?? 0) - 30)}px` };
}
const innerStyle = computed(() =>
    props.zoom === 1 ? undefined : { transform: `scale(${props.zoom})` },
);
/** The blocks that hold others: `aria-expanded`, and where ArrowLeft climbs to. */
const parents = computed(() => {
    const out = new Set<string>();
    for (const node of nodes.value) if (node.parentKey !== null) out.add(node.parentKey);
    return out;
});

// ---- The blocks, in flow order -----------------------------------------------------------------

interface BlockNode {
    key: string;
    parentKey: string | null;
    label: string;
    step: WorkflowStep | null;
    /** A branch's label, drawn where its connector leaves its step. */
    branch?: WorkflowBranch;
}

/** The connector into each branch that draws a label. */
const branchLines = computed(() => {
    const out = new Map<string, WorkflowConnector>();
    for (const connector of connectors.value) {
        if (connector.branchKey === undefined || connector.kind !== 'branch') continue;
        if (!out.has(connector.branchKey) && badgeOf(connector) !== '')
            out.set(connector.branchKey, connector);
    }
    return out;
});

/**
 * The trigger, the steps and the branches' labels in flow order, each branch under its step and
 * each step under its branch's label (under the step itself where the branch draws none).
 */
const nodes = computed<BlockNode[]>(() => {
    const out: BlockNode[] = [];
    for (const row of workflowRows(props.doc)) {
        if (row.type === 'branch' && row.branch !== undefined && !row.duplicate) {
            if (branchLines.value.has(row.key))
                out.push({
                    key: row.key,
                    parentKey: row.parentKey,
                    label: badgeOf(branchLines.value.get(row.key)!),
                    step: null,
                    branch: row.branch,
                });
            continue;
        }
        if (row.type === 'trigger') {
            if (row.step !== undefined)
                out.push({
                    key: row.key,
                    parentKey: null,
                    label: titleOf(row.step),
                    step: row.step,
                });
        } else if (row.type === 'step' && row.step !== undefined && !row.duplicate) {
            const owner =
                row.parentKey === null
                    ? null
                    : (workflowFind(props.doc, row.parentKey)?.owner ?? null);
            const labelled = row.parentKey !== null && branchLines.value.has(row.parentKey);
            out.push({
                key: row.key,
                parentKey: labelled ? row.parentKey : (owner?.key ?? null),
                label: titleOf(row.step),
                step: row.step,
            });
        }
    }
    return out;
});
const visible = computed<TreeRow<BlockNode>[]>(() => treeNavVisible(nodes.value, parents.value));

function titleOf(step: WorkflowStep): string {
    return workflowStepTitle(props.doc, step, props.catalogue, props.labels);
}

const blockEls = new Map<string, HTMLElement>();
function setBlock(key: string, el: unknown): void {
    if (el instanceof HTMLElement) blockEls.set(key, el);
    else blockEls.delete(key);
}
const lastFocused = ref<string>();
const entry = computed(() =>
    treeNavEntry(visible.value, props.selected ?? undefined, lastFocused.value),
);
function focusBlock(key: string): void {
    const el = blockEls.get(key);
    if (el === undefined) return;
    el.focus();
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}
defineExpose({ focus: (key: string) => void nextTick(() => focusBlock(key)) });

let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;

function zoomTo(next: number): void {
    const clamped = Math.min(1.5, Math.max(0.5, next));
    if (clamped !== props.zoom) emit('zoom', clamped);
}
function zoomStep(by: 1 | -1): void {
    const at = ZOOMS.findIndex((z) => z >= props.zoom - 0.001);
    const index = Math.min(ZOOMS.length - 1, Math.max(0, (at < 0 ? 2 : at) + by));
    zoomTo(ZOOMS[index]!);
}
function fit(): void {
    const el = frame.value;
    if (el === null) return;
    const scale = Math.min(el.clientWidth / size.value.width, el.clientHeight / size.value.height);
    const step = [...ZOOMS].reverse().find((z) => z <= scale) ?? ZOOMS[0]!;
    zoomTo(Number.isFinite(scale) && scale > 0 ? step : 1);
}

/** A block Alt and the arrows are nudging: drawn where it goes, written as the key is released. */
let nudging = false;
function endNudge(): void {
    const at = moving.value;
    if (!nudging || at === null) return;
    nudging = false;
    moving.value = null;
    const was = props.doc.canvas?.positions[at.key];
    if (was !== undefined && was.x === at.at.x && was.y === at.at.y) return;
    emit('edit', { kind: 'place', key: at.key, x: at.at.x, y: at.at.y });
}
function onKeyup(event: KeyboardEvent): void {
    if (nudging && (event.key.startsWith('Arrow') || event.key === 'Alt')) endNudge();
}

function blockFrom(target: EventTarget | null): HTMLElement | null {
    return target instanceof HTMLElement &&
        (target.dataset.slot === 'workflow-block' ||
            target.dataset.slot === 'workflow-branch-label')
        ? target
        : null;
}

function onKeydown(event: KeyboardEvent): void {
    const target = blockFrom(event.target);
    if (target === null) return;
    const key = target.dataset.key!;
    if (carry.value !== null) {
        carryKeydown(event, key);
        return;
    }
    if (event.key === ' ' && prefix === '' && !event.ctrlKey && !event.metaKey && !event.altKey) {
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
        if (props.readonly) return;
        const at = positions.value[key];
        const next =
            at === undefined ? null : workflowNudge(at, event.key, event.shiftKey, dir.value);
        if (next === null) return;
        event.preventDefault();
        nudging = true;
        moving.value = { key, at: next };
        return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) emit('select', key);
        return;
    }
    if (prefix === '' && (event.key === '+' || event.key === '=')) {
        event.preventDefault();
        zoomStep(1);
        return;
    }
    if (prefix === '' && event.key === '-') {
        event.preventDefault();
        zoomStep(-1);
        return;
    }
    const back = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === back) {
        // Nothing on the canvas shuts, so ArrowLeft always climbs to the step that holds it.
        event.preventDefault();
        const parent = nodes.value.find((node) => node.key === key)?.parentKey ?? null;
        if (parent !== null) focusBlock(parent);
        return;
    }
    const move = treeNavKey(event.key, visible.value, key, dir.value);
    if (move !== null) {
        event.preventDefault();
        if (move.kind === 'focus') focusBlock(move.key);
        return;
    }
    if (event.key.length === 1 && event.key !== ' ') {
        event.preventDefault();
        prefix += event.key;
        clearTimeout(prefixTimer);
        prefixTimer = setTimeout(() => (prefix = ''), TREE_NAV_TYPEAHEAD_MS);
        const drawn = visible.value;
        const found = treeNavTypeAhead(
            drawn.map((row) => row.row.label),
            drawn.findIndex((row) => row.row.key === key),
            prefix,
        );
        if (found >= 0) focusBlock(drawn[found]!.row.key);
    }
}

function onFocusout(event: FocusEvent): void {
    if (blockFrom(event.target) === null) return;
    endNudge();
    const current = carry.value;
    if (current === null || (event.target as HTMLElement).dataset.key !== current.key) return;
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== blockEls.get(current.key)) {
            cancel(false);
        }
    }, 0);
}

// ---- The carry: the outline's rule, over the same rows -----------------------------------------

interface Carry {
    key: string;
    label: string;
    place: TreeCarryPlace;
    home: TreeCarryPlace;
}
const carry = shallowRef<Carry | null>(null);
const carryRows = computed(() =>
    workflowCarryRows(
        workflowRows(props.doc, {
            label: (row) =>
                row.step !== undefined
                    ? titleOf(row.step)
                    : row.branch !== undefined
                      ? branchWords(row.branch)
                      : '',
        }),
    ),
);
function branchWords(branch: WorkflowBranch): string {
    const owner = workflowFind(props.doc, branch.key)?.owner ?? undefined;
    return workflowBranchBadge(branch, owner, props.catalogue, props.labels);
}

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const alertText = ref('');
function sayAlert(text: string): void {
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
/** A refused direction's reason, said and drawn under the canvas for 6 seconds. */
const REFUSAL_MS = 6000;
const refusal = ref<string | null>(null);
let refusalTimer: ReturnType<typeof setTimeout> | undefined;
function refuse(text: string): void {
    sayAlert(text);
    clearTimeout(refusalTimer);
    refusal.value = text;
    refusalTimer = setTimeout(() => (refusal.value = null), REFUSAL_MS);
}

function verdictOf(parentKey: string | null, key: string): boolean | string {
    return workflowAccepts(props.doc, parentKey, key, {
        catalogue: props.catalogue,
        accepts: props.accepts,
    });
}
type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
function carryLine(which: CarryLine, current: Carry, place: TreeCarryPlace): string {
    const words = treeCarryWords(carryRows.value, current.key, place);
    const text = props.labels;
    const template = words.folder === null ? text[`treeNav${which}Top`] : text[`treeNav${which}In`];
    return formatLabel(template, {
        label: current.label,
        folder: words.folder ?? '',
        position: words.position,
        count: words.count,
    });
}
function canCarry(key: string): boolean {
    if (props.readonly) return false;
    const row = carryRows.value.find((each) => each.key === key);
    return row?.type === 'step';
}
function liftByKey(key: string): void {
    if (!canCarry(key)) return;
    const home = treeCarryHome(carryRows.value, key);
    const label = nodes.value.find((node) => node.key === key)?.label ?? key;
    carry.value = { key, label, place: home, home };
    say(carryLine('PickedUp', carry.value, home));
    void nextTick(() => focusBlock(key));
}
function drop(): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const at = treeCarryResolve(carryRows.value, current.key, current.place);
    const from = treeCarryResolve(carryRows.value, current.key, current.home);
    say(carryLine('Dropped', current, current.place));
    if (at.parentKey !== from.parentKey || at.index !== from.index) {
        emit('edit', { kind: 'move', key: current.key, ...at });
    }
}
function cancel(focusAfter: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    say(carryLine('Cancelled', current, current.home));
    if (focusAfter) void nextTick(() => focusBlock(current.key));
}
function carryKeydown(event: KeyboardEvent, key: string): void {
    const current = carry.value!;
    if (key !== current.key) return;
    if (isHeldCarryKey(event)) {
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
    const all = carryRows.value.map((row) => row.key);
    const accepts = (parentKey: string | null) => verdictOf(parentKey, current.key) === true;
    const step = treeCarryKey(
        carryRows.value,
        all,
        current.key,
        current.place,
        event.key,
        dir.value,
        accepts,
    );
    if (step === null) {
        if (event.key.length === 1) event.preventDefault();
        return;
    }
    event.preventDefault();
    const same = (a: TreeCarryPlace, b: TreeCarryPlace) => {
        const x = treeCarryResolve(carryRows.value, current.key, a);
        const y = treeCarryResolve(carryRows.value, current.key, b);
        return x.parentKey === y.parentKey && x.index === y.index;
    };
    if (same(step.place, current.place)) {
        // No place `accepts` allows that way: where the structure has one, say the reason.
        const free = treeCarryKey(
            carryRows.value,
            all,
            current.key,
            current.place,
            event.key,
            dir.value,
        );
        if (free !== null && !same(free.place, current.place)) {
            const at = treeCarryResolve(carryRows.value, current.key, free.place);
            const verdict = verdictOf(at.parentKey, current.key);
            refuse(
                typeof verdict === 'string' ? verdict : props.labels.workflowBuilderHoldsNothing,
            );
        }
        return;
    }
    carry.value = { ...current, place: step.place };
    say(carryLine('Moved', current, step.place));
}
const guard = carryEscapeGuard(
    () => frame.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === blockEls.get(current.key));
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(refusalTimer);
});
// The carried step leaving the object ends the carry, and says so.
watch(
    () => carry.value !== null && workflowFind(props.doc, carry.value.key) === undefined,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        say(formatLabel(props.labels.sortableListRemoved, { label: current.label }));
    },
);

/** Where the carried block would land: the connector it would be added at, as the page's slot. */
const slot = computed<{ x: number; y: number } | null>(() => {
    const current = carry.value;
    if (current === null) return null;
    const at = treeCarryResolve(carryRows.value, current.key, current.place);
    const from = treeCarryResolve(carryRows.value, current.key, current.home);
    // The connectors are drawn with the block still at home, one place further on after it.
    const index =
        at.parentKey === from.parentKey && at.index > from.index ? at.index + 1 : at.index;
    const line = connectors.value.find(
        (each) => each.insert.parentKey === at.parentKey && each.insert.index === index,
    );
    if (line !== undefined) return middleOf(line);
    // The end of a list no connector leaves: below its last block.
    const last = current.place.after === null ? undefined : positions.value[current.place.after];
    if (last === undefined) return null;
    return { x: last.x + WORKFLOW_BLOCK.width / 2, y: last.y + WORKFLOW_BLOCK.height + 28 };
});

// ---- A block's menu ----------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string | null>(null);
function addInBranch(key: string): void {
    const el = blockEls.get(key);
    const box = el?.getBoundingClientRect();
    emit('add', {
        parentKey: key,
        index: 0,
        at: { x: box?.left ?? 0, y: box?.bottom ?? 0 },
        returnTo: () => {
            const near = blockEls.get(key);
            return near !== undefined && near.isConnected ? near : null;
        },
    });
}
function openMenu(key: string, el: HTMLElement): void {
    if (props.readonly) return;
    const box = el.getBoundingClientRect();
    menuKey.value = key;
    menuPoint.value = { x: box.left, y: box.bottom };
    menuOpen.value = true;
}
function addAfter(key: string): void {
    const found = workflowFind(props.doc, key);
    if (found === undefined) return;
    const trigger = found.type === 'trigger';
    const el = blockEls.get(key);
    const box = el?.getBoundingClientRect();
    emit('add', {
        parentKey: trigger ? null : found.parentKey,
        index: trigger ? 0 : found.index + 1,
        at: { x: box?.left ?? 0, y: box?.bottom ?? 0 },
        returnTo: () => {
            const near = blockEls.get(key);
            return near !== undefined && near.isConnected ? near : null;
        },
    });
}
const menuActions = computed<RowMenuAction[]>(() => {
    const key = menuKey.value;
    const node = key === null ? undefined : nodes.value.find((n) => n.key === key);
    if (key !== null && node?.branch !== undefined) {
        // A branch's label: the outline's branch row, its "Add a step" at the branch's start.
        return [
            {
                label: props.labels.workflowBuilderSettings,
                testid: 'workflow-action-open',
                handler: () => emit('select', key),
            },
            {
                label: props.labels.workflowBuilderAddStep,
                testid: 'workflow-action-add',
                handler: () => addInBranch(key),
            },
        ];
    }
    if (key === null || node?.step === null || node === undefined) return [];
    const step = node.step;
    const labels = props.labels;
    const out: RowMenuAction[] = [
        {
            label: labels.workflowBuilderSettings,
            testid: 'workflow-action-open',
            handler: () => emit('select', key),
        },
        {
            label: labels.workflowBuilderAddAfter,
            testid: 'workflow-action-add-after',
            handler: () => addAfter(key),
        },
    ];
    if (step.kind === 'trigger') return out;
    out.push(
        {
            label: labels.treeNavMove,
            testid: 'workflow-action-move',
            handler: () => liftByKey(key),
        },
        {
            label: labels.workflowBuilderDuplicate,
            icon: CopyIcon,
            testid: 'workflow-action-duplicate',
            handler: () => emit('edit', { kind: 'duplicate', key }),
        },
        {
            label: step.disabled ? labels.workflowBuilderTurnOn : labels.workflowBuilderTurnOff,
            testid: 'workflow-action-toggle',
            handler: () => emit('edit', { kind: 'toggle', key }),
        },
        {
            label: labels.workflowBuilderDelete,
            icon: Trash2Icon,
            danger: true,
            testid: 'workflow-action-delete',
            handler: () => emit('edit', { kind: 'remove', key }),
        },
    );
    return out;
});
const menuLabel = computed(() =>
    formatLabel(props.labels.workflowBuilderMenu, {
        label: nodes.value.find((n) => n.key === menuKey.value)?.label ?? '',
    }),
);

function onFocusin(event: FocusEvent): void {
    const target = event.target;
    const el = blockFrom(target);
    if (el !== null) lastFocused.value = el.dataset.key;
}

function onWheel(event: WheelEvent): void {
    if (!event.ctrlKey) return;
    event.preventDefault();
    zoomStep(event.deltaY < 0 ? 1 : -1);
}

// ---- A pointer moves a block -------------------------------------------------------------------

let press: { key: string; x: number; y: number; from: WorkflowPoint; moved: boolean } | null = null;
const THRESHOLD = 4;

function onPointerdown(event: PointerEvent, key: string): void {
    if (props.readonly || event.button !== 0) return;
    const from = positions.value[key];
    if (from === undefined) return;
    press = { key, x: event.clientX, y: event.clientY, from, moved: false };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
}
function onPointermove(event: PointerEvent): void {
    if (press === null) return;
    const dx = (event.clientX - press.x) / props.zoom;
    const dy = (event.clientY - press.y) / props.zoom;
    if (!press.moved && Math.hypot(dx, dy) < THRESHOLD) return;
    press.moved = true;
    const flip = dir.value === 'rtl' ? -1 : 1;
    moving.value = {
        key: press.key,
        at: {
            x: Math.max(0, Math.round(press.from.x + dx * flip)),
            y: Math.max(0, Math.round(press.from.y + dy)),
        },
    };
}
/** A press that moved a block: the click it ends selects nothing. */
let dragged = false;
function onPointerup(): void {
    const current = press;
    press = null;
    const at = moving.value;
    moving.value = null;
    if (current === null || !current.moved || at === null) return;
    dragged = true;
    setTimeout(() => (dragged = false), 0);
    emit('edit', { kind: 'place', key: current.key, x: at.at.x, y: at.at.y });
}
function onClick(event: MouseEvent, key: string): void {
    if (event.defaultPrevented || dragged) return;
    emit('select', key);
}

// ---- Drawing -----------------------------------------------------------------------------------

function pathOf(connector: WorkflowConnector): string {
    return connector.points
        .map((point, index) => `${index === 0 ? 'M' : 'L'}${sx(point.x)} ${sy(point.y)}`)
        .join(' ');
}

/** A connector of a run: on the taken path, or into a branch the run did not take. */
function runLine(connector: WorkflowConnector): 'taken' | 'untaken' | null {
    const run = props.run;
    if (run === undefined || connector.branchKey === undefined) return null;
    const owner = workflowFind(props.doc, connector.branchKey)?.owner;
    const taken = owner === undefined || owner === null ? undefined : run.branches[owner.key];
    if (taken === undefined) return null;
    return taken === connector.branchKey ? 'taken' : 'untaken';
}

function middleOf(connector: WorkflowConnector): WorkflowPoint {
    const points = connector.points;
    const a = points[Math.max(0, Math.floor((points.length - 1) / 2))]!;
    const b = points[Math.min(points.length - 1, Math.ceil(points.length / 2))]!;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function branchOf(connector: WorkflowConnector): WorkflowBranch | undefined {
    if (connector.kind !== 'branch' || connector.branchKey === undefined) return undefined;
    const found = workflowFind(props.doc, connector.branchKey);
    return found?.type === 'branch' ? (found.node as WorkflowBranch) : undefined;
}

function badgeOf(connector: WorkflowConnector): string {
    const branch = branchOf(connector);
    if (branch === undefined) return '';
    const owner = workflowFind(props.doc, branch.key)?.owner ?? undefined;
    return workflowBranchBadge(branch, owner, props.catalogue, props.labels);
}

function addAt(connector: WorkflowConnector, event: MouseEvent): void {
    event.stopPropagation();
    const el = event.currentTarget as HTMLElement;
    const box = el.getBoundingClientRect();
    emit('add', {
        parentKey: connector.insert.parentKey,
        index: connector.insert.index,
        at: { x: box.left, y: box.bottom },
        returnTo: () => {
            const near = blockEls.get(connector.from);
            return near !== undefined && near.isConnected ? near : null;
        },
    });
}

function problemsOf(key: string): WorkflowProblem[] {
    return props.problems.get(key) ?? [];
}

const zoomWords = computed(() =>
    formatLabel(props.labels.treeDiagramZoom, { percent: Math.round(props.zoom * 100) }),
);
</script>

<template>
    <div ref="frame" data-slot="workflow-canvas" :class="WORKFLOW_CANVAS" @wheel="onWheel">
        <div
            role="tree"
            :aria-label="props.label"
            :class="WORKFLOW_CANVAS_PLANE"
            :style="{ width: `${drawn.width}px`, height: `${drawn.height}px` }"
            @keydown="onKeydown"
            @keyup="onKeyup"
            @focusin="onFocusin"
            @focusout="onFocusout"
        >
            <svg
                aria-hidden="true"
                data-slot="workflow-lines"
                :class="WORKFLOW_LINES"
                :width="drawn.width"
                :height="drawn.height"
            >
                <path
                    v-for="connector in connectors"
                    :key="connector.id"
                    :d="pathOf(connector)"
                    :data-id="connector.id"
                    :data-run="runLine(connector) ?? undefined"
                    :class="
                        cn(
                            WORKFLOW_LINE,
                            runLine(connector) === 'taken' && WORKFLOW_LINE_TAKEN,
                            runLine(connector) === 'untaken' && WORKFLOW_LINE_UNTAKEN,
                        )
                    "
                />
            </svg>
            <template v-if="!props.readonly && carry === null">
                <button
                    v-for="connector in connectors"
                    :key="`plus-${connector.id}`"
                    type="button"
                    tabindex="-1"
                    aria-hidden="true"
                    data-slot="workflow-plus"
                    :title="props.labels.workflowBuilderAddStep"
                    :class="WORKFLOW_PLUS"
                    :style="{
                        left: `${sx(middleOf(connector).x)}px`,
                        top: `${sy(middleOf(connector).y)}px`,
                    }"
                    @click="addAt(connector, $event)"
                >
                    <PlusIcon class="size-3" />
                </button>
            </template>
            <span
                v-if="slot !== null"
                aria-hidden="true"
                data-slot="workflow-slot"
                :class="WORKFLOW_SLOT"
                :style="{
                    left: `${sx(slot.x)}px`,
                    top: `${sy(slot.y)}px`,
                    width: `${200 * props.zoom}px`,
                    height: `${36 * props.zoom}px`,
                    fontSize: `${12 * props.zoom}px`,
                }"
                ><span :class="WORKFLOW_SLOT_TEXT">{{ carry?.label }}</span></span
            >
            <template v-for="tree in visible" :key="tree.row.key">
                <span
                    v-if="tree.row.branch !== undefined"
                    :ref="(el) => setBlock(tree.row.key, el)"
                    role="treeitem"
                    data-slot="workflow-branch-label"
                    :data-key="tree.row.key"
                    :aria-level="tree.level"
                    :aria-setsize="tree.setSize"
                    :aria-posinset="tree.position"
                    :aria-selected="props.selected === tree.row.key ? 'true' : 'false'"
                    :aria-expanded="parents.has(tree.row.key) ? 'true' : undefined"
                    :tabindex="entry === tree.row.key ? 0 : -1"
                    :class="WORKFLOW_BRANCH_LABEL"
                    :style="labelStyle(tree.row.key)"
                    @click="emit('select', tree.row.key)"
                    >{{ tree.row.label }}</span
                >
                <div
                    v-else
                    :ref="(el) => setBlock(tree.row.key, el)"
                    role="treeitem"
                    data-slot="workflow-block"
                    :data-key="tree.row.key"
                    :aria-level="tree.level"
                    :aria-setsize="tree.setSize"
                    :aria-posinset="tree.position"
                    :aria-selected="props.selected === tree.row.key ? 'true' : 'false'"
                    :aria-expanded="parents.has(tree.row.key) ? 'true' : undefined"
                    :tabindex="entry === tree.row.key ? 0 : -1"
                    :class="
                        cn(
                            BLOCK,
                            props.selected === tree.row.key && WORKFLOW_BLOCK_SELECTED,
                            problemsOf(tree.row.key).length > 0 && WORKFLOW_BLOCK_PROBLEM,
                            tree.row.step?.disabled && WORKFLOW_BLOCK_OFF,
                            moving?.key === tree.row.key && WORKFLOW_BLOCK_MOVING,
                            carry?.key === tree.row.key && WORKFLOW_BLOCK_LIFTED,
                        )
                    "
                    :data-carried="carry?.key === tree.row.key ? '' : undefined"
                    :style="blockStyle(tree.row.key)"
                    @pointerdown="onPointerdown($event, tree.row.key)"
                    @pointermove="onPointermove"
                    @pointerup="onPointerup"
                    @pointercancel="onPointerup"
                    @click="onClick($event, tree.row.key)"
                >
                    <span :class="WORKFLOW_BLOCK_INNER" :style="innerStyle">
                        <span
                            aria-hidden="true"
                            :class="
                                cn(
                                    WORKFLOW_TILE,
                                    tree.row.step?.kind === 'trigger' && WORKFLOW_TILE_TRIGGER,
                                )
                            "
                        >
                            <component :is="workflowIconOf(tree.row.step, props.catalogue)" />
                        </span>
                        <span :class="WORKFLOW_TEXT">
                            <span data-slot="workflow-block-title" :class="WORKFLOW_LABEL">{{
                                tree.row.label
                            }}</span>
                            <span
                                v-if="problemsOf(tree.row.key).length > 0"
                                :class="cn(WORKFLOW_META, WORKFLOW_META_PROBLEM)"
                                >{{
                                    workflowProblemWords(
                                        props.doc,
                                        problemsOf(tree.row.key)[0]!,
                                        props.catalogue,
                                        props.labels,
                                    )
                                }}</span
                            >
                            <span v-else-if="props.run?.steps[tree.row.key]" :class="WORKFLOW_RUN">
                                <span
                                    aria-hidden="true"
                                    :class="
                                        cn(
                                            WORKFLOW_RUN_DOT,
                                            WORKFLOW_RUN_TONE[
                                                props.run.steps[tree.row.key]!.status
                                            ],
                                        )
                                    "
                                />
                                {{ workflowRunWords(props.run.steps[tree.row.key]!, props.labels) }}
                            </span>
                            <span v-else :class="WORKFLOW_META">{{
                                workflowStepSummary(
                                    props.doc,
                                    tree.row.step,
                                    props.catalogue,
                                    props.labels,
                                )
                            }}</span>
                        </span>
                        <Badge
                            v-if="!(tree.row.key in stored) && !props.readonly"
                            tone="neutral"
                            data-testid="workflow-placed"
                            >{{ props.labels.workflowBuilderPlaced }}</Badge
                        >
                    </span>
                </div>
            </template>
        </div>
        <div
            v-if="carry !== null || refusal !== null"
            data-slot="workflow-canvas-foot"
            :class="WORKFLOW_CANVAS_FOOT"
        >
            <div v-if="carry !== null" data-slot="workflow-hint" :class="WORKFLOW_HINT">
                <span :class="WORKFLOW_HINT_GROUP">
                    <Keycap :keys="['↑']" />
                    <Keycap :keys="['↓']" />
                    {{ props.labels.treeNavHintPlace }}
                </span>
                <span aria-hidden="true">·</span>
                <span :class="WORKFLOW_HINT_GROUP">
                    <Keycap :keys="[dir === 'rtl' ? '←' : '→']" />
                    {{ props.labels.sortableTreeHintInto }}
                </span>
                <span aria-hidden="true">·</span>
                <span :class="WORKFLOW_HINT_GROUP">
                    <Keycap :keys="[dir === 'rtl' ? '→' : '←']" />
                    {{ props.labels.treeNavHintOut }}
                </span>
                <span aria-hidden="true">·</span>
                <span :class="WORKFLOW_HINT_GROUP">
                    <Keycap :keys="[props.labels.sortableListKeySpace]" />
                    {{ props.labels.sortableListHintDrop }}
                </span>
                <span aria-hidden="true">·</span>
                <span :class="WORKFLOW_HINT_GROUP">
                    <Keycap :keys="['Esc']" />
                    {{ props.labels.treeNavHintCancel }}
                </span>
            </div>
            <div v-if="refusal !== null" data-slot="workflow-refusal" :class="WORKFLOW_REFUSAL">
                {{ refusal }}
            </div>
        </div>
        <span role="status" aria-live="polite" aria-atomic="true" class="sr-only">{{
            announcement
        }}</span>
        <span role="alert" aria-atomic="true" class="sr-only">{{ alertText }}</span>
        <RowActionsMenu
            v-if="!props.readonly"
            v-model:open="menuOpen"
            v-model:point="menuPoint"
            :kebab="false"
            :actions="menuActions"
            :menu-label="menuLabel"
            :return-focus="() => (menuKey === null ? null : (blockEls.get(menuKey) ?? null))"
        />
        <div data-slot="workflow-zoom" :class="WORKFLOW_ZOOM_PLATE">
            <button
                type="button"
                :class="WORKFLOW_ZOOM"
                :aria-label="props.labels.locationMapZoomIn"
                :aria-disabled="props.zoom >= 1.5 ? 'true' : undefined"
                @click="zoomStep(1)"
            >
                <PlusIcon />
            </button>
            <button
                type="button"
                :class="WORKFLOW_ZOOM"
                :aria-label="props.labels.locationMapZoomOut"
                :aria-disabled="props.zoom <= 0.5 ? 'true' : undefined"
                @click="zoomStep(-1)"
            >
                <MinusIcon />
            </button>
            <button
                type="button"
                :class="WORKFLOW_ZOOM"
                :aria-label="props.labels.treeDiagramFit"
                :title="zoomWords"
                @click="fit"
            >
                <LocateIcon />
            </button>
        </div>
    </div>
</template>
