<script setup lang="ts">
import {
    TREE_NAV_TYPEAHEAD_MS,
    applyWorkflowChange,
    carryEscapeGuard,
    dragCopyOf,
    formatLabel,
    holdKeyContextmenu,
    isHeldCarryKey,
    keepsBrowserMenu,
    registerMenuTarget,
    rowMenuPoint,
    treeCarryHome,
    treeCarryKey,
    treeCarryResolve,
    treeCarryWords,
    treeNavEntry,
    treeNavKey,
    treeNavTypeAhead,
    treeNavVisible,
    treePointerPlace,
    workflowAccepts,
    workflowCanRemoveBranch,
    workflowFind,
    workflowBranchBadge,
    workflowBranchText,
    workflowCarryRows,
    workflowLayoutOf,
    workflowProblemWords,
    workflowRows,
    workflowRunWords,
    workflowSlotsWithRoom,
    workflowStepSummary,
    workflowStepTitle,
    type DragPoint,
    type TreeCarryPlace,
    type TreePointerTarget,
    type TreeRow,
    type WorkflowBuilderLabels,
    type WorkflowCatalogue,
    type WorkflowDocument,
    type WorkflowEdit,
    type WorkflowProblem,
    type WorkflowRow,
    type WorkflowRun,
    type WorkflowWordsLabels,
} from '@noix-dev/brix-core';
import type { FunctionalComponent, VNode, VNodeChild } from 'vue';
import {
    computed,
    h,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    shallowRef,
    watch,
} from 'vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { usePointerDrag } from '../../lib/pointerDrag';
import Badge from '../badge/Badge.vue';
import { CopyIcon, EllipsisIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from '../icon';
import Keycap from '../keycap/Keycap.vue';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import type { WorkflowAddRequest, WorkflowBuilderAccepts, WorkflowStepSlotProps } from './types';
import {
    WORKFLOW_ACTION,
    WORKFLOW_ACTIONS,
    WORKFLOW_ACTIONS_FOLD,
    WORKFLOW_ADD,
    WORKFLOW_BADGES,
    WORKFLOW_COPY,
    WORKFLOW_COPY_SURFACE,
    WORKFLOW_DROP,
    WORKFLOW_DROP_EDGE,
    WORKFLOW_GHOST,
    WORKFLOW_GLYPH,
    WORKFLOW_HANDLE,
    WORKFLOW_HANDLE_SPACER,
    WORKFLOW_HINT,
    WORKFLOW_HINT_GROUP,
    WORKFLOW_LABEL,
    WORKFLOW_META,
    WORKFLOW_META_PROBLEM,
    WORKFLOW_MORE,
    WORKFLOW_OUTLINE,
    WORKFLOW_REFUSAL,
    WORKFLOW_ROW,
    WORKFLOW_ROW_DROP,
    WORKFLOW_ROW_LIFTED,
    WORKFLOW_ROW_OFF,
    WORKFLOW_ROW_SELECTED,
    WORKFLOW_RUN,
    WORKFLOW_RUN_DOT,
    WORKFLOW_RUN_TONE,
    WORKFLOW_TEXT,
    WORKFLOW_TILE,
    WORKFLOW_TILE_PROBLEM,
    WORKFLOW_TILE_TRIGGER,
    WORKFLOW_TOGGLE,
    WORKFLOW_TOGGLE_GLYPH,
    WORKFLOW_TOGGLE_OPEN,
    WORKFLOW_TOGGLE_SHUT,
    WORKFLOW_TOGGLE_SPACER,
    workflowIndent,
    workflowLineStart,
} from './workflowBuilderClasses';
import { workflowIconOf } from './workflowIcons';

/**
 * Private: the workflow builder's outline, the sortable tree's rows over the saved object (stage
 * 24, W-1 A and W-5 A). A `role="tree"` named by `label`, one tab stop with a roving `tabindex`,
 * the tree view's keys, type-ahead over the titles, Shift+F10 for a row's menu, and the carry:
 * Space on a step's row lifts it, the arrows walk only the places the structure and `accepts`
 * allow (core's `treeCarryKey` with `workflowAccepts`), Space or Enter drops, Tab drops and moves
 * on, Escape puts it back. A pointer drags a step by its handle. Every change is an edit the
 * builder applies.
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
    collapsed: readonly string[];
    accepts?: WorkflowBuilderAccepts;
    surface: 'card' | 'page';
    stepText?: (props: WorkflowStepSlotProps) => VNodeChild;
}>();

const emit = defineEmits<{
    /** A row was pressed, or Enter was pressed on it: select it and open its panel. */
    (e: 'select', key: string): void;
    /** An edit to apply. */
    (e: 'edit', edit: WorkflowEdit): void;
    /** The shut rows. */
    (e: 'collapse', collapsed: string[]): void;
    /** "Add a step" was asked for at a place. */
    (e: 'add', request: WorkflowAddRequest): void;
}>();

const root = shallowRef<HTMLElement | null>(null);

// ---- The rows ----------------------------------------------------------------------------------

function rowLabel(doc: WorkflowDocument, row: Omit<WorkflowRow, 'label'>): string {
    const labels = props.labels;
    if (row.type === 'add') return labels.workflowBuilderAddStep;
    if (row.type === 'trigger') return workflowStepTitle(doc, row.step, props.catalogue, labels);
    if (row.type === 'branch' && row.branch !== undefined) {
        const badge = workflowBranchBadge(row.branch, row.owner, props.catalogue, labels);
        const text = workflowBranchText(doc, row.branch, props.catalogue, labels);
        return text === '' ? badge : `${badge}: ${text}`;
    }
    return workflowStepTitle(doc, row.step, props.catalogue, labels);
}

function rowsOf(doc: WorkflowDocument): WorkflowRow[] {
    return workflowRows(doc, {
        adds: !props.readonly,
        label: (row) => rowLabel(doc, row),
    });
}

const rows = computed(() => rowsOf(props.doc));
const carryRows = computed(() => workflowCarryRows(rows.value));
const byKey = computed(() => new Map(rows.value.map((row) => [row.key, row])));

/** Every row with children is open unless it is shut (`collapsed`). */
const openKeys = computed(() => {
    const parents = new Set<string>();
    for (const row of rows.value) if (row.parentKey !== null) parents.add(row.parentKey);
    return [...parents].filter((key) => !props.collapsed.includes(key));
});

function setOpen(key: string, value: boolean): void {
    const shut = props.collapsed.includes(key);
    if (shut === !value) return;
    emit('collapse', value ? props.collapsed.filter((k) => k !== key) : [...props.collapsed, key]);
}

// ---- The carry ---------------------------------------------------------------------------------

interface Carry {
    key: string;
    label: string;
    by: 'key' | 'pointer';
    place: TreeCarryPlace;
    home: TreeCarryPlace;
    dir: 'ltr' | 'rtl';
}
const carry = shallowRef<Carry | null>(null);

function acceptsFor(key: string) {
    return (parentKey: string | null) =>
        workflowAccepts(props.doc, parentKey, key, {
            catalogue: props.catalogue,
            accepts: props.accepts,
        }) === true;
}

/** What a refused drop on `over` says: the caller's own reason where it gave one. */
function reasonAt(over: WorkflowRow, key: string): string {
    for (const parentKey of [over.key, over.parentKey]) {
        const verdict = workflowAccepts(props.doc, parentKey, key, {
            catalogue: props.catalogue,
            accepts: props.accepts,
        });
        if (typeof verdict === 'string') return verdict;
    }
    return props.labels.workflowBuilderHoldsNothing;
}

/** The object as drawn: with a keyboard carry where it would land. */
const drawnDoc = computed<WorkflowDocument>(() => {
    const current = carry.value;
    if (current?.by !== 'key') return props.doc;
    const at = treeCarryResolve(carryRows.value, current.key, current.place);
    return (
        applyWorkflowChange(props.doc, { kind: 'move', key: current.key, ...at }, props.catalogue)
            ?.doc ?? props.doc
    );
});
const drawnRows = computed(() => (carry.value?.by === 'key' ? rowsOf(drawnDoc.value) : rows.value));

/** While a step is carried by the keyboard every row is drawn open, so it is always in sight. */
const visible = computed<TreeRow<WorkflowRow>[]>(() => {
    if (carry.value?.by !== 'key') return treeNavVisible(drawnRows.value, openKeys.value);
    const all = new Set<string>();
    for (const row of drawnRows.value) if (row.parentKey !== null) all.add(row.parentKey);
    return treeNavVisible(drawnRows.value, all);
});

function canMove(row: WorkflowRow | undefined): boolean {
    return !props.readonly && row !== undefined && row.type === 'step' && row.duplicate !== true;
}

// ---- Focus -------------------------------------------------------------------------------------

const rowEls = new Map<string, HTMLElement>();
function keyOf(el: Element): string | undefined {
    for (const [key, row] of rowEls) if (row === el) return key;
    return undefined;
}
function rowAt(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const row = target.closest<HTMLElement>('[data-slot="workflow-row"]');
    return row !== null && keyOf(row) !== undefined ? row : null;
}
function focusRow(key: string): void {
    rowEls.get(key)?.focus();
}
const lastFocused = ref<string>();
const entry = computed(() =>
    treeNavEntry(visible.value, props.selected ?? undefined, lastFocused.value),
);

/** Focuses a row, as the builder asks after a problem link or the panel's Escape. */
function focus(key: string): void {
    void nextTick(() => focusRow(key));
}
defineExpose({ focus });

function readingDir(element: Element): 'ltr' | 'rtl' {
    const value = getComputedStyle(element).direction;
    const dir = value === '' ? element.closest('[dir]')?.getAttribute('dir') : value;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

// ---- The menu ----------------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string>();

function startOf(el: HTMLElement, edge: 'top' | 'bottom' = 'top'): { x: number; y: number } {
    const box = el.getBoundingClientRect();
    return { x: readingDir(el) === 'rtl' ? box.right : box.left, y: box[edge] };
}

function requestAdd(parentKey: string | null, index: number, el: HTMLElement | undefined): void {
    emit('add', {
        parentKey,
        index,
        at: el === undefined ? { x: 0, y: 0 } : startOf(el, 'bottom'),
        returnTo: () => (el !== undefined && el.isConnected ? el : null),
    });
}

/** Where a step sits: its list and its index there. */
function placeOf(row: WorkflowRow): { parentKey: string | null; index: number } {
    const siblings = rows.value.filter(
        (other) => other.parentKey === row.parentKey && other.type === 'step',
    );
    return { parentKey: row.parentKey, index: siblings.findIndex((s) => s.key === row.key) };
}

function actionsOf(key: string | undefined): RowMenuAction[] {
    const row = key === undefined ? undefined : byKey.value.get(key);
    if (row === undefined || props.readonly) return [];
    const labels = props.labels;
    const el = rowEls.get(row.key);
    if (row.type === 'trigger') {
        return [
            {
                label: labels.workflowBuilderChooseTrigger,
                testid: 'workflow-action-trigger',
                handler: () => requestAdd('$trigger', 0, el),
            },
        ];
    }
    if (row.type === 'branch') {
        const out: RowMenuAction[] = [
            {
                label: labels.workflowBuilderAddStep,
                testid: 'workflow-action-add',
                handler: () => requestAdd(row.key, row.branch?.steps.length ?? 0, el),
            },
        ];
        // A branch moves among its own slot's branches only (core's `moveBranch`).
        const found = workflowFind(props.doc, row.key);
        const run = (found?.owner?.branches ?? [])
            .map((b, at) => (b.slot === row.branch?.slot ? at : -1))
            .filter((at) => at >= 0);
        const index = found?.index ?? -1;
        // Up and down step to the slot's own neighbouring branch, which need not sit next to it.
        const at = run.indexOf(index);
        if (at > 0) {
            out.push({
                label: labels.workflowBuilderMoveUp,
                testid: 'workflow-action-up',
                handler: () =>
                    emit('edit', { kind: 'moveBranch', key: row.key, index: run[at - 1]! }),
            });
        }
        if (at >= 0 && at < run.length - 1) {
            out.push({
                label: labels.workflowBuilderMoveDown,
                testid: 'workflow-action-down',
                handler: () =>
                    emit('edit', { kind: 'moveBranch', key: row.key, index: run[at + 1]! }),
            });
        }
        // A branch its slot needs (an if, a loop's body, a parallel's second lane) is not offered.
        if (workflowCanRemoveBranch(props.doc, row.key, props.catalogue)) {
            out.push({
                label: labels.workflowBuilderDelete,
                danger: true,
                testid: 'workflow-action-delete',
                handler: () => emit('edit', { kind: 'remove', key: row.key }),
            });
        }
        return out;
    }
    if (row.type !== 'step' || row.step === undefined || row.duplicate) return [];
    const step = row.step;
    const at = placeOf(row);
    const out: RowMenuAction[] = [
        {
            label: labels.workflowBuilderAddBefore,
            testid: 'workflow-action-add-before',
            handler: () => requestAdd(at.parentKey, at.index, el),
        },
        {
            label: labels.workflowBuilderAddAfter,
            testid: 'workflow-action-add-after',
            handler: () => requestAdd(at.parentKey, at.index + 1, el),
        },
    ];
    for (const slot of workflowSlotsWithRoom(step, props.catalogue)) {
        if (workflowLayoutOf(step, props.catalogue) === 'body') continue;
        out.push({
            label: `${labels.workflowBuilderAddBranch}: ${workflowBranchBadge({ key: '', slot: slot.slot, steps: [] }, step, props.catalogue, labels)}`,
            testid: `workflow-action-branch-${slot.slot}`,
            handler: () => emit('edit', { kind: 'addBranch', key: step.key, slot: slot.slot }),
        });
    }
    out.push(
        {
            label: labels.treeNavMove,
            testid: 'workflow-action-move',
            handler: () => liftByKey(step.key),
        },
        {
            label: labels.workflowBuilderDuplicate,
            icon: CopyIcon,
            testid: 'workflow-action-duplicate',
            handler: () => emit('edit', { kind: 'duplicate', key: step.key }),
        },
        {
            label: step.disabled ? labels.workflowBuilderTurnOn : labels.workflowBuilderTurnOff,
            testid: 'workflow-action-toggle',
            handler: () => emit('edit', { kind: 'toggle', key: step.key }),
        },
        {
            label: labels.workflowBuilderDelete,
            icon: Trash2Icon,
            danger: true,
            testid: 'workflow-action-delete',
            handler: () => emit('edit', { kind: 'remove', key: step.key }),
        },
    );
    return out;
}
const menuActions = computed(() => actionsOf(menuKey.value));
const menuLabel = computed(() =>
    formatLabel(props.labels.workflowBuilderMenu, {
        label: menuKey.value === undefined ? '' : (byKey.value.get(menuKey.value)?.label ?? ''),
    }),
);
function openMenu(key: string, at: { x: number; y: number }): boolean {
    if (actionsOf(key).length === 0) return false;
    menuKey.value = key;
    menuPoint.value = at;
    menuOpen.value = true;
    return true;
}
function returnFocus(): HTMLElement | null {
    const el = menuKey.value === undefined ? undefined : rowEls.get(menuKey.value);
    return el !== undefined && el.isConnected ? el : null;
}

const registered = new Map<HTMLElement, () => void>();
function syncTargets(): void {
    const wanted = new Set<HTMLElement>();
    if (!props.readonly) {
        for (const el of rowEls.values()) {
            wanted.add(el);
            if (registered.has(el)) continue;
            registered.set(
                el,
                registerMenuTarget(el, (at) => {
                    const found = keyOf(el);
                    if (found === undefined || !openMenu(found, at)) return false;
                }),
            );
        }
    }
    for (const [el, release] of registered) {
        if (wanted.has(el)) continue;
        release();
        registered.delete(el);
    }
}
onMounted(syncTargets);
onUpdated(syncTargets);
onBeforeUnmount(() => {
    for (const release of registered.values()) release();
    registered.clear();
});

// ---- The keyboard ------------------------------------------------------------------------------

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;
function typeAhead(event: KeyboardEvent, at: string): void {
    event.preventDefault();
    prefix += event.key;
    clearTimeout(prefixTimer);
    prefixTimer = setTimeout(() => {
        prefix = '';
    }, TREE_NAV_TYPEAHEAD_MS);
    const drawn = visible.value;
    const found = treeNavTypeAhead(
        drawn.map((row) => row.row.label),
        drawn.findIndex((row) => row.row.key === at),
        prefix,
    );
    if (found >= 0) focusRow(drawn[found]!.row.key);
}

/** Enter or a press on a row: an "Add a step" row asks for the menu, any other row is selected. */
function activate(row: WorkflowRow): void {
    if (row.type === 'add') {
        if (props.readonly) return;
        const owner = row.list ?? null;
        const length =
            owner === null
                ? props.doc.steps.length
                : (rows.value.find((r) => r.key === owner)?.branch?.steps.length ?? 0);
        requestAdd(owner, length, rowEls.get(row.key));
        return;
    }
    if (row.duplicate) return;
    if (row.type === 'trigger' && !props.readonly && props.doc.trigger === null) {
        requestAdd('$trigger', 0, rowEls.get(row.key));
        return;
    }
    emit('select', row.key);
}

function onKeydown(event: KeyboardEvent): void {
    const el = rowAt(event.target);
    if (el === null || el !== event.target) return;
    const key = keyOf(el)!;
    const row = byKey.value.get(key) ?? drawnRows.value.find((r) => r.key === key);
    if (row === undefined) return;
    if (carry.value !== null) {
        carryKeydown(event, el);
        return;
    }
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
        if (actionsOf(key).length === 0) return;
        event.preventDefault();
        if (event.repeat) return;
        holdKeyContextmenu(el.ownerDocument);
        openMenu(key, startOf(el));
        return;
    }
    if (modified) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) activate(row);
        return;
    }
    if (event.key === ' ' && prefix === '') {
        event.preventDefault();
        if (!event.repeat && lift(key, 'key')) refocusCarried(key);
        return;
    }
    const move = treeNavKey(event.key, visible.value, key, readingDir(el));
    if (move !== null) {
        event.preventDefault();
        if (move.kind === 'focus') focusRow(move.key);
        else if (event.repeat) return;
        else if (move.kind === 'open') setOpen(move.key, true);
        else if (move.kind === 'close') setOpen(move.key, false);
        else
            emit(
                'collapse',
                props.collapsed.filter((k) => !move.keys.includes(k)),
            );
        return;
    }
    if (NAV_KEYS.has(event.key) || event.key === '*') {
        event.preventDefault();
        return;
    }
    if (event.key.length === 1) typeAhead(event, key);
}

function onFocusin(event: FocusEvent): void {
    const el = rowAt(event.target);
    if (el !== null) lastFocused.value = keyOf(el);
}

function onContextmenu(event: MouseEvent): void {
    const el = rowAt(event.target);
    if (el === null) return;
    if (carry.value !== null) {
        event.preventDefault();
        return;
    }
    const key = keyOf(el)!;
    if (actionsOf(key).length === 0 || keepsBrowserMenu(event, el)) return;
    event.preventDefault();
    openMenu(key, rowMenuPoint(event, el) ?? startOf(el));
}

// ---- Moving steps ------------------------------------------------------------------------------

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const alertText = ref('');
function sayAlert(text: string): void {
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

const REFUSAL_MS = 6000;
const refusal = ref<string | null>(null);
let refusalTimer: ReturnType<typeof setTimeout> | undefined;
function refuse(text: string): void {
    sayAlert(text);
    clearTimeout(refusalTimer);
    refusal.value = text;
    refusalTimer = setTimeout(() => (refusal.value = null), REFUSAL_MS);
}

type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
function carryLine(which: CarryLine, key: string, label: string, place: TreeCarryPlace): string {
    const words = treeCarryWords(carryRows.value, key, place);
    const text = props.labels;
    const template = words.folder === null ? text[`treeNav${which}Top`] : text[`treeNav${which}In`];
    return formatLabel(template, {
        label,
        folder: words.folder ?? '',
        position: words.position,
        count: words.count,
    });
}

function refocusCarried(key: string): void {
    void nextTick(() => {
        const el = rowEls.get(key);
        if (el !== undefined && document.activeElement !== el) el.focus();
    });
}

function lift(key: string, by: 'key' | 'pointer'): boolean {
    const row = byKey.value.get(key);
    if (!canMove(row)) return false;
    if (carry.value !== null) cancel(false);
    clearTimeout(refusalTimer);
    refusal.value = null;
    const home = treeCarryHome(carryRows.value, key);
    carry.value = {
        key,
        label: row!.label,
        by,
        place: home,
        home,
        dir: root.value === null ? 'ltr' : readingDir(root.value),
    };
    say(carryLine('PickedUp', key, row!.label, home));
    return true;
}

function liftByKey(key: string): void {
    if (lift(key, 'key')) refocusCarried(key);
}

function drop(focusAfter: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    stopPointerWatch();
    const at = treeCarryResolve(carryRows.value, current.key, current.place);
    const from = treeCarryResolve(carryRows.value, current.key, current.home);
    say(carryLine('Dropped', current.key, current.label, current.place));
    if (at.parentKey !== from.parentKey || at.index !== from.index) {
        emit('edit', { kind: 'move', key: current.key, ...at });
    }
    if (focusAfter) refocusCarried(current.key);
}

function cancel(focusAfter: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    stopPointerWatch();
    if (current.by === 'pointer') drag.cancel();
    say(carryLine('Cancelled', current.key, current.label, current.home));
    if (focusAfter) refocusCarried(current.key);
}

// The carried step leaving the object ends the carry, and says so.
watch(
    () => carry.value !== null && !byKey.value.has(carry.value.key),
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        stopPointerWatch();
        if (current.by === 'pointer') drag.cancel();
        say(formatLabel(props.labels.sortableListRemoved, { label: current.label }));
    },
);

function carryKeydown(event: KeyboardEvent, el: HTMLElement): void {
    const current = carry.value!;
    if (current.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    if (keyOf(el) !== current.key) return;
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
        if (!event.repeat) holdKeyContextmenu(el.ownerDocument);
        return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const all = carryRows.value.map((row) => row.key);
    const step = treeCarryKey(
        carryRows.value,
        all,
        current.key,
        current.place,
        event.key,
        current.dir,
        acceptsFor(current.key),
    );
    if (step === null) {
        if (event.key.length === 1) event.preventDefault();
        return;
    }
    event.preventDefault();
    carry.value = { ...current, place: step.place };
    refocusCarried(current.key);
    say(carryLine('Moved', current.key, current.label, step.place));
}

let blurTimer: ReturnType<typeof setTimeout> | undefined;
function onFocusout(event: FocusEvent): void {
    const current = carry.value;
    const el = rowAt(event.target);
    if (current?.by !== 'key' || el === null || keyOf(el) !== current.key) return;
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
        if (carry.value === current && document.activeElement !== rowEls.get(current.key)) {
            cancel(false);
        }
    }, 0);
}

function onClickCapture(event: MouseEvent): void {
    const current = carry.value;
    if (current?.by !== 'key') return;
    const el = rowAt(event.target);
    if (el === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (keyOf(el) === current.key) drop(true);
}

const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === rowEls.get(current.key));
    },
);
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);

// ---- The pointer -------------------------------------------------------------------------------

const pointerTarget = shallowRef<TreePointerTarget | null>(null);
/** The row under the pointer that takes no step, for the refusal line at a drop there. */
const pointerOver = ref<string | null>(null);
let lastPoint: DragPoint | null = null;

function aim(): void {
    const current = carry.value;
    const box = root.value;
    if (current?.by !== 'pointer' || lastPoint === null || box === null) {
        pointerTarget.value = null;
        return;
    }
    const outer = box.getBoundingClientRect();
    if (lastPoint.x < outer.left || lastPoint.x > outer.right) {
        pointerTarget.value = null;
        pointerOver.value = null;
        return;
    }
    const carried = new Set(carryRows.value.map((row) => row.key));
    const drawn = visible.value.filter((tree) => carried.has(tree.row.key));
    const rects = drawn.map((tree) => {
        const rect = rowEls.get(tree.row.key)?.getBoundingClientRect();
        return { top: rect?.top ?? 0, bottom: rect?.bottom ?? 0 };
    });
    const y = lastPoint.y;
    const over = drawn.find((_tree, index) => y >= rects[index]!.top && y < rects[index]!.bottom);
    pointerOver.value = over?.row.key ?? null;
    const next = treePointerPlace(
        carryRows.value,
        drawn,
        rects,
        y,
        current.key,
        acceptsFor(current.key),
    );
    pointerTarget.value = next;
    if (next === null) return;
    const was = current.place;
    const now = next.place;
    if (
        now.parentKey !== was.parentKey ||
        now.after !== was.after ||
        now.before !== was.before ||
        now.slot !== was.slot
    ) {
        carry.value = { ...current, place: now };
    }
}

function stopPointerWatch(): void {
    pointerTarget.value = null;
    pointerOver.value = null;
    lastPoint = null;
}

const drag = usePointerDrag(root, {
    containers: () => {
        const element = root.value;
        if (element === null) return [];
        const items = visible.value.flatMap((tree) => {
            const row = rowEls.get(tree.row.key);
            return row === undefined ? [] : [{ id: tree.row.key, element: row }];
        });
        return [{ id: 'outline', element, items }];
    },
    onChange: (state, previous) => {
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging' && !lift(state.id, 'pointer')) {
            drag.cancel();
            return;
        }
        if (state.point !== null) {
            lastPoint = state.point;
            aim();
        }
    },
    onDrop: ({ id }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        aim();
        if (pointerTarget.value !== null) {
            drop(false);
            return;
        }
        const over = pointerOver.value === null ? undefined : byKey.value.get(pointerOver.value);
        cancel(false);
        if (over?.type === 'step' && over.key !== current.key) {
            refuse(reasonAt(over, current.key));
        }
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

const ghosts = computed(() => {
    const current = carry.value;
    if (!pointerDragging.value || current === null) return new Set<string>();
    const out = new Set<string>();
    for (const tree of visible.value) {
        if (tree.row.key === current.key) out.add(current.key);
        else if (tree.parent !== null && out.has(String(tree.parent))) out.add(tree.row.key);
    }
    return out;
});

function pressHandle(key: string): (event: PointerEvent) => void {
    return (event: PointerEvent) => {
        if (carry.value?.by === 'key') return;
        drag.press(event, key);
    };
}

const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = root.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left + translate.x}px`,
        top: `${origin.top - box.top + translate.y}px`,
        width: `${origin.width}px`,
        height: `${origin.height}px`,
    };
});

const copyHost = shallowRef<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const key = carry.value?.key;
        const source = key === undefined ? undefined : rowEls.get(key);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.remove(...WORKFLOW_GHOST.split(' '));
        copy.classList.add(...WORKFLOW_ROW_LIFTED.split(' '));
        host.replaceChildren(copy);
    },
    { flush: 'post' },
);

onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(blurTimer);
    clearTimeout(prefixTimer);
    clearTimeout(refusalTimer);
});

// ---- Drawing -----------------------------------------------------------------------------------

function toggleOf(tree: TreeRow<WorkflowRow>): VNode {
    if (!tree.hasChildren) {
        return h('span', { 'aria-hidden': 'true', class: WORKFLOW_TOGGLE_SPACER });
    }
    const key = tree.row.key;
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'workflow-toggle',
            class: WORKFLOW_TOGGLE,
            onClick: (event: MouseEvent) => {
                event.stopPropagation();
                setOpen(key, !openKeys.value.includes(key));
            },
        },
        h(
            'span',
            {
                class: cn(
                    WORKFLOW_TOGGLE_GLYPH,
                    tree.open ? WORKFLOW_TOGGLE_OPEN : WORKFLOW_TOGGLE_SHUT,
                ),
            },
            h(CaretGlyph, { direction: 'right', 'stroke-width': '2', class: 'size-3.5' }),
        ),
    );
}

function handleOf(row: WorkflowRow): VNode {
    if (!canMove(row)) return h('span', { 'aria-hidden': 'true', class: WORKFLOW_HANDLE_SPACER });
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'workflow-handle',
            class: WORKFLOW_HANDLE,
            onPointerdown: pressHandle(row.key),
            onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        h(GripVerticalIcon, { class: WORKFLOW_GLYPH }),
    );
}

function problemsOf(key: string): WorkflowProblem[] {
    return props.problems.get(key) ?? [];
}

function badgesOf(row: WorkflowRow): VNode[] {
    const labels = props.labels;
    const out: VNode[] = [];
    if (row.type === 'trigger') {
        out.push(h(Badge, { tone: 'neutral' }, () => labels.workflowBuilderTrigger));
        return out;
    }
    const step = row.step;
    const problems = problemsOf(row.key);
    if (step?.disabled) out.push(h(Badge, { tone: 'neutral' }, () => labels.workflowBuilderOff));
    if (problems.some((p) => p.code === 'unknown')) {
        out.push(h(Badge, { tone: 'warning' }, () => labels.workflowBuilderUnknown));
    }
    if (problems.some((p) => p.code === 'neverRuns')) {
        out.push(h(Badge, { tone: 'warning' }, () => labels.workflowBuilderNeverRuns));
    }
    if (step?.retry !== undefined && step.retry.attempts > 0) {
        out.push(
            h(Badge, { tone: 'neutral' }, () =>
                formatLabel(labels.workflowBuilderRetries, { count: step.retry!.attempts }),
            ),
        );
    }
    if (problems.length > 0) {
        out.push(
            h(Badge, { tone: 'danger' }, () =>
                formatLabel(labels.workflowBuilderProblems, { count: problems.length }),
            ),
        );
    }
    return out;
}

function runOf(row: WorkflowRow): VNode | null {
    const status = props.run?.steps[row.key];
    if (status === undefined) return null;
    return h('span', { 'data-slot': 'workflow-run', class: WORKFLOW_RUN }, [
        h('span', {
            'aria-hidden': 'true',
            class: cn(WORKFLOW_RUN_DOT, WORKFLOW_RUN_TONE[status.status]),
        }),
        workflowRunWords(status, props.labels),
    ]);
}

function textOf(row: WorkflowRow): VNode {
    const labels = props.labels;
    const doc = carry.value?.by === 'key' ? drawnDoc.value : props.doc;
    if (row.type === 'branch' && row.branch !== undefined) {
        const badge = workflowBranchBadge(row.branch, row.owner, props.catalogue, labels);
        const text = workflowBranchText(doc, row.branch, props.catalogue, labels);
        const problems = problemsOf(row.key);
        const run = props.run;
        const ownerKey = row.owner?.key;
        const notTaken =
            run !== undefined && ownerKey !== undefined && run.branches[ownerKey] !== undefined
                ? run.branches[ownerKey] !== row.branch.key
                : false;
        return h('span', { 'data-slot': 'workflow-row-text', class: WORKFLOW_TEXT }, [
            h('span', { class: cn(WORKFLOW_LABEL, 'flex items-center gap-1.5') }, [
                h(Badge, { tone: 'neutral' }, () => badge),
                h('span', { 'data-slot': 'workflow-branch-text', class: 'truncate' }, text),
            ]),
            problems.length > 0
                ? h(
                      'span',
                      { class: cn(WORKFLOW_META, WORKFLOW_META_PROBLEM) },
                      workflowProblemWords(doc, problems[0]!, props.catalogue, labels),
                  )
                : notTaken
                  ? h('span', { class: WORKFLOW_META }, labels.workflowBuilderNotTaken)
                  : null,
        ]);
    }
    const step = row.step ?? null;
    const title = workflowStepTitle(doc, step, props.catalogue, labels);
    const summary = workflowStepSummary(doc, step, props.catalogue, labels);
    const problems = problemsOf(row.key);
    const own = step !== null ? props.stepText?.({ step, title, summary }) : undefined;
    const second =
        problems.length > 0
            ? h(
                  'span',
                  {
                      'data-slot': 'workflow-problem',
                      class: cn(WORKFLOW_META, WORKFLOW_META_PROBLEM),
                  },
                  workflowProblemWords(doc, problems[0]!, props.catalogue, labels),
              )
            : summary !== ''
              ? h('span', { 'data-slot': 'workflow-summary', class: WORKFLOW_META }, summary)
              : null;
    return h('span', { 'data-slot': 'workflow-row-text', class: WORKFLOW_TEXT }, [
        own !== undefined && own !== null
            ? h('span', { class: WORKFLOW_LABEL }, [own] as VNodeChild[])
            : h('span', { 'data-slot': 'workflow-title', class: WORKFLOW_LABEL }, title),
        second,
    ]);
}

function tileOf(row: WorkflowRow): VNode {
    const icon = workflowIconOf(row.step ?? null, props.catalogue);
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'workflow-tile',
            class: cn(
                WORKFLOW_TILE,
                row.type === 'trigger' && WORKFLOW_TILE_TRIGGER,
                problemsOf(row.key).length > 0 && WORKFLOW_TILE_PROBLEM,
            ),
        },
        h(icon),
    );
}

function endOf(row: WorkflowRow): VNode[] {
    if (props.readonly || row.type !== 'step' || row.duplicate) return [];
    const step = row.step!;
    const press = (fn: () => void) => ({
        onPointerdown: (event: PointerEvent) => event.preventDefault(),
        onClick: (event: MouseEvent) => {
            event.stopPropagation();
            focusRow(row.key);
            fn();
        },
    });
    return [
        h(
            'span',
            {
                'aria-hidden': 'true',
                'data-slot': 'workflow-actions',
                class: cn(WORKFLOW_ACTIONS, WORKFLOW_ACTIONS_FOLD),
            },
            [
                h(
                    'button',
                    {
                        type: 'button',
                        tabindex: -1,
                        title: props.labels.workflowBuilderAddAfter,
                        'data-action': 'add-after',
                        class: WORKFLOW_ACTION,
                        ...press(() => {
                            const at = placeOf(row);
                            requestAdd(at.parentKey, at.index + 1, rowEls.get(row.key));
                        }),
                    },
                    [h(PlusIcon)],
                ),
                h(
                    'button',
                    {
                        type: 'button',
                        tabindex: -1,
                        title: props.labels.workflowBuilderDuplicate,
                        'data-action': 'duplicate',
                        class: WORKFLOW_ACTION,
                        ...press(() => emit('edit', { kind: 'duplicate', key: step.key })),
                    },
                    [h(CopyIcon)],
                ),
            ],
        ),
        h(
            'span',
            {
                'aria-hidden': 'true',
                'data-slot': 'workflow-more',
                class: WORKFLOW_MORE,
                onClick: (event: MouseEvent) => {
                    event.stopPropagation();
                    const target = event.currentTarget;
                    if (target instanceof HTMLElement) openMenu(row.key, startOf(target, 'bottom'));
                },
            },
            h(EllipsisIcon),
        ),
    ];
}

const lineRow = computed(() => {
    const line = pointerTarget.value?.line;
    if (line == null || line.edge === 'before') return line?.key;
    const drawn = visible.value;
    const at = drawn.findIndex((tree) => tree.row.key === line.key);
    if (at < 0) return line.key;
    let last = at;
    while (last + 1 < drawn.length && drawn[last + 1]!.level > drawn[at]!.level) last += 1;
    return drawn[last]!.row.key;
});

function lineOf(key: string): VNode | null {
    const line = pointerTarget.value?.line;
    if (!pointerDragging.value || line == null || lineRow.value !== key) return null;
    const tree = visible.value.find((each) => each.row.key === line.key);
    return h('span', {
        'aria-hidden': 'true',
        'data-slot': 'workflow-drop',
        class: cn(WORKFLOW_DROP, WORKFLOW_DROP_EDGE[line.edge]),
        style: { insetInlineStart: workflowLineStart((tree?.level ?? 1) - 1) },
    });
}

function rowOf(tree: TreeRow<WorkflowRow>): VNode {
    const row = tree.row;
    const key = row.key;
    const isSelected = props.selected === key;
    const marked = pointerDragging.value && pointerTarget.value?.into === key;
    const lifted = carry.value?.by === 'key' && carry.value.key === key;
    const depth = Math.min(tree.level - 1, 7);
    const children: VNodeChild[] =
        row.type === 'add'
            ? [
                  h('span', { 'aria-hidden': 'true', class: WORKFLOW_HANDLE_SPACER }),
                  h('span', { 'aria-hidden': 'true', class: WORKFLOW_TOGGLE_SPACER }),
                  h('span', { class: WORKFLOW_ADD }, [
                      h(PlusIcon, { class: 'size-3.5' }),
                      props.labels.workflowBuilderAddStep,
                  ]),
              ]
            : [
                  handleOf(row),
                  toggleOf(tree),
                  row.type === 'branch' ? null : tileOf(row),
                  textOf(row),
                  runOf(row),
                  h('span', { class: WORKFLOW_BADGES }, badgesOf(row)),
                  ...endOf(row),
              ];
    const line = lineOf(key);
    if (line !== null) children.push(line);
    let mine: HTMLElement | null = null;
    return h(
        'div',
        {
            key,
            ref: (value: unknown) => {
                if (value instanceof HTMLElement) {
                    mine = value;
                    rowEls.set(key, value);
                } else if (mine !== null && rowEls.get(key) === mine) {
                    rowEls.delete(key);
                }
            },
            role: 'treeitem',
            'data-slot': 'workflow-row',
            'data-type': row.type,
            'data-key': key,
            'aria-level': tree.level,
            'aria-setsize': tree.setSize,
            'aria-posinset': tree.position,
            'aria-expanded': tree.hasChildren ? String(tree.open) : undefined,
            'aria-selected': row.type === 'add' ? undefined : String(isSelected),
            'data-selected': isSelected ? '' : undefined,
            'data-drop': marked ? '' : undefined,
            'data-off': row.step?.disabled ? '' : undefined,
            tabindex: entry.value === key ? 0 : -1,
            style: { paddingInlineStart: workflowIndent(depth) },
            class: cn(
                WORKFLOW_ROW,
                row.type === 'add' && 'min-h-8',
                isSelected && WORKFLOW_ROW_SELECTED,
                row.step?.disabled && WORKFLOW_ROW_OFF,
                marked && WORKFLOW_ROW_DROP,
                lifted && WORKFLOW_ROW_LIFTED,
                ghosts.value.has(key) && WORKFLOW_GHOST,
            ),
            onClick: () => activate(row),
        },
        children,
    );
}

const Rows: FunctionalComponent = () => visible.value.map(rowOf);
</script>

<template>
    <div
        ref="root"
        role="tree"
        data-slot="workflow-outline"
        :aria-label="props.label"
        :class="WORKFLOW_OUTLINE"
        @keydown="onKeydown"
        @focusin="onFocusin"
        @focusout="onFocusout"
        @contextmenu="onContextmenu"
        @click.capture="onClickCapture"
    >
        <Rows />
        <div
            v-if="copyStyle !== null"
            ref="copyHost"
            aria-hidden="true"
            data-slot="workflow-copy"
            :class="cn(WORKFLOW_COPY, WORKFLOW_COPY_SURFACE[props.surface])"
            :style="copyStyle"
        />
    </div>
    <div v-if="carry?.by === 'key'" data-slot="workflow-hint" :class="WORKFLOW_HINT">
        <span :class="WORKFLOW_HINT_GROUP">
            <Keycap :keys="['↑']" />
            <Keycap :keys="['↓']" />
            {{ props.labels.treeNavHintPlace }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="WORKFLOW_HINT_GROUP">
            <Keycap :keys="[carry.dir === 'rtl' ? '←' : '→']" />
            {{ props.labels.sortableTreeHintInto }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="WORKFLOW_HINT_GROUP">
            <Keycap :keys="[carry.dir === 'rtl' ? '→' : '←']" />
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
        :return-focus="returnFocus"
    />
</template>
