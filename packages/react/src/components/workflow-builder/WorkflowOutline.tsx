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
    type CarryEscapeGuard,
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
import {
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type FocusEvent,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { Badge } from '../badge/Badge';
import { CopyIcon, EllipsisIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from '../icon';
import { Keycap } from '../keycap/Keycap';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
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

/** Private: what the builder may ask of the outline. */
export interface WorkflowOutlineHandle {
    focus: (key: string) => void;
}

interface Carry {
    key: string;
    label: string;
    by: 'key' | 'pointer';
    place: TreeCarryPlace;
    home: TreeCarryPlace;
    dir: 'ltr' | 'rtl';
}

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const REFUSAL_MS = 6000;

function readingDir(element: Element): 'ltr' | 'rtl' {
    const value = getComputedStyle(element).direction;
    const dir = value === '' ? element.closest('[dir]')?.getAttribute('dir') : value;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

function startOf(el: HTMLElement, edge: 'top' | 'bottom' = 'top'): RowMenuPoint {
    const box = el.getBoundingClientRect();
    return { x: readingDir(el) === 'rtl' ? box.right : box.left, y: box[edge] };
}

/**
 * Private: the workflow builder's outline, the sortable tree's rows over the saved object (stage
 * 24, W-1 A and W-5 A). A `role="tree"` named by `label`, one tab stop with a roving `tabIndex`,
 * the tree view's keys, type-ahead over the titles, Shift+F10 for a row's menu, and the carry:
 * Space on a step's row lifts it, the arrows walk only the places the structure and `accepts`
 * allow (core's `treeCarryKey` with `workflowAccepts`), Space or Enter drops, Tab drops and moves
 * on, Escape puts it back. A pointer drags a step by its handle. Every change is an edit the
 * builder applies.
 */
export function WorkflowOutline({
    doc,
    catalogue,
    labels,
    label,
    readonly,
    run,
    problems,
    selected,
    collapsed,
    accepts,
    surface,
    stepText,
    handle,
    onSelect,
    onEdit,
    onCollapse,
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
    collapsed: readonly string[];
    accepts?: WorkflowBuilderAccepts;
    surface: 'card' | 'page';
    stepText?: (props: WorkflowStepSlotProps) => ReactNode;
    handle?: Ref<WorkflowOutlineHandle>;
    onSelect: (key: string) => void;
    onEdit: (edit: WorkflowEdit) => void;
    onCollapse: (collapsed: string[]) => void;
    onAdd: (request: WorkflowAddRequest) => void;
}) {
    const rootEl = useRef<HTMLDivElement | null>(null);

    // ---- The rows ------------------------------------------------------------------------------

    function rowLabel(at: WorkflowDocument, row: Omit<WorkflowRow, 'label'>): string {
        if (row.type === 'add') return labels.workflowBuilderAddStep;
        if (row.type === 'trigger') return workflowStepTitle(at, row.step, catalogue, labels);
        if (row.type === 'branch' && row.branch !== undefined) {
            const badge = workflowBranchBadge(row.branch, row.owner, catalogue, labels);
            const text = workflowBranchText(at, row.branch, catalogue, labels);
            return text === '' ? badge : `${badge}: ${text}`;
        }
        return workflowStepTitle(at, row.step, catalogue, labels);
    }
    const rowsOf = (at: WorkflowDocument) =>
        workflowRows(at, { adds: !readonly, label: (row) => rowLabel(at, row) });

    const rows = rowsOf(doc);
    const carryRows = workflowCarryRows(rows);
    const byKey = new Map(rows.map((row) => [row.key, row]));

    /** Every row with children is open unless it is shut (`collapsed`). */
    const parentsAll = new Set<string>();
    for (const row of rows) if (row.parentKey !== null) parentsAll.add(row.parentKey);
    const openKeys = [...parentsAll].filter((key) => !collapsed.includes(key));

    function setOpen(key: string, value: boolean): void {
        const shut = collapsed.includes(key);
        if (shut === !value) return;
        onCollapse(value ? collapsed.filter((k) => k !== key) : [...collapsed, key]);
    }

    // ---- The carry -----------------------------------------------------------------------------

    const [carry, setCarryState] = useState<Carry | null>(null);
    /** The pointer drag, filled once it is made below; read from handlers only. */
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };

    const acceptsFor = (key: string) => (parentKey: string | null) =>
        workflowAccepts(doc, parentKey, key, { catalogue, accepts }) === true;
    /** What a refused drop on `over` says: the caller's own reason where it gave one. */
    const reasonAt = (over: WorkflowRow, key: string): string => {
        for (const parentKey of [over.key, over.parentKey]) {
            const verdict = workflowAccepts(doc, parentKey, key, { catalogue, accepts });
            if (typeof verdict === 'string') return verdict;
        }
        return labels.workflowBuilderHoldsNothing;
    };

    /** The object as drawn: with a keyboard carry where it would land. */
    let drawnDoc = doc;
    if (carry?.by === 'key') {
        const at = treeCarryResolve(carryRows, carry.key, carry.place);
        drawnDoc =
            applyWorkflowChange(doc, { kind: 'move', key: carry.key, ...at }, catalogue)?.doc ??
            doc;
    }
    const drawnRows = carry?.by === 'key' ? rowsOf(drawnDoc) : rows;

    /** While a step is carried by the keyboard every row is drawn open, so it is always in sight. */
    let visible: TreeRow<WorkflowRow>[];
    if (carry?.by !== 'key') visible = treeNavVisible(drawnRows, openKeys);
    else {
        const all = new Set<string>();
        for (const row of drawnRows) if (row.parentKey !== null) all.add(row.parentKey);
        visible = treeNavVisible(drawnRows, all);
    }
    const visibleNow = useRef(visible);
    useLayoutEffect(() => {
        visibleNow.current = visible;
    });

    const canMove = (row: WorkflowRow | undefined): boolean =>
        !readonly && row !== undefined && row.type === 'step' && row.duplicate !== true;

    // ---- Focus ---------------------------------------------------------------------------------

    const rowEls = useRef(new Map<string, HTMLElement>());
    const keyOf = (el: Element): string | undefined => {
        for (const [key, row] of rowEls.current) if (row === el) return key;
        return undefined;
    };
    const rowAt = (target: EventTarget | null): HTMLElement | null => {
        if (!(target instanceof Element)) return null;
        const row = target.closest<HTMLElement>('[data-slot="workflow-row"]');
        return row !== null && keyOf(row) !== undefined ? row : null;
    };
    const focusRow = (key: string) => rowEls.current.get(key)?.focus();
    const [lastFocused, setLastFocused] = useState<string>();
    const entry = treeNavEntry(visible, selected ?? undefined, lastFocused);

    // A row is focused again after it was drawn anew (a move to another level, a builder's ask).
    const pendingFocus = useRef<string | undefined>(undefined);
    const [focusTick, setFocusTick] = useState(0);
    const refocusCarried = (key: string) => {
        pendingFocus.current = key;
        setFocusTick((tick) => tick + 1);
    };
    useLayoutEffect(() => {
        const key = pendingFocus.current;
        if (key === undefined) return;
        pendingFocus.current = undefined;
        const el = rowEls.current.get(key);
        if (el !== undefined && document.activeElement !== el) el.focus();
    });
    void focusTick;
    useImperativeHandle(handle, () => ({ focus: (key: string) => refocusCarried(key) }));

    // ---- The live regions ----------------------------------------------------------------------

    const [announcement, setAnnouncement] = useState('');
    const say = (text: string) =>
        setAnnouncement((was) => (was === text ? `${text}${NO_BREAK_SPACE}` : text));
    const [alertText, setAlertText] = useState('');
    const [refusal, setRefusal] = useState<string | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function refuse(text: string): void {
        setAlertText((was) => (was === text ? `${text}${NO_BREAK_SPACE}` : text));
        clearTimeout(refusalTimer.current);
        setRefusal(text);
        refusalTimer.current = setTimeout(() => setRefusal(null), REFUSAL_MS);
    }

    type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
    function carryLine(which: CarryLine, key: string, name: string, place: TreeCarryPlace): string {
        const words = treeCarryWords(carryRows, key, place);
        const template =
            words.folder === null ? labels[`treeNav${which}Top`] : labels[`treeNav${which}In`];
        return formatLabel(template, {
            label: name,
            folder: words.folder ?? '',
            position: words.position,
            count: words.count,
        });
    }

    // ---- The pointer ---------------------------------------------------------------------------

    const [pointerTarget, setPointerTargetState] = useState<TreePointerTarget | null>(null);
    const pointerTargetRef = useRef<TreePointerTarget | null>(null);
    const setPointerTarget = (next: TreePointerTarget | null) => {
        pointerTargetRef.current = next;
        setPointerTargetState(next);
    };
    /** The row under the pointer that takes no step, for the refusal line at a drop there. */
    const pointerOver = useRef<string | null>(null);
    const lastPoint = useRef<DragPoint | null>(null);

    function stopPointerWatch(): void {
        setPointerTarget(null);
        pointerOver.current = null;
        lastPoint.current = null;
    }

    // ---- Moving steps --------------------------------------------------------------------------

    function lift(key: string, by: 'key' | 'pointer'): boolean {
        const row = byKey.get(key);
        if (!canMove(row)) return false;
        if (carryRef.current !== null) cancel(false);
        clearTimeout(refusalTimer.current);
        setRefusal(null);
        const home = treeCarryHome(carryRows, key);
        setCarry({
            key,
            label: row!.label,
            by,
            place: home,
            home,
            dir: rootEl.current === null ? 'ltr' : readingDir(rootEl.current),
        });
        say(carryLine('PickedUp', key, row!.label, home));
        return true;
    }

    function liftByKey(key: string): void {
        if (lift(key, 'key')) refocusCarried(key);
    }

    function drop(focusAfter: boolean): void {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        stopPointerWatch();
        const at = treeCarryResolve(carryRows, current.key, current.place);
        const from = treeCarryResolve(carryRows, current.key, current.home);
        say(carryLine('Dropped', current.key, current.label, current.place));
        if (at.parentKey !== from.parentKey || at.index !== from.index) {
            onEdit({ kind: 'move', key: current.key, ...at });
        }
        if (focusAfter) refocusCarried(current.key);
    }

    function cancel(focusAfter: boolean): void {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        stopPointerWatch();
        if (current.by === 'pointer') dragRef.current?.cancel();
        say(carryLine('Cancelled', current.key, current.label, current.home));
        if (focusAfter) refocusCarried(current.key);
    }

    // The carried step leaving the object ends the carry, and says so.
    const gone = carry !== null && !byKey.has(carry.key);
    useEffect(() => {
        const current = carryRef.current;
        if (!gone || current === null) return;
        setCarry(null);
        stopPointerWatch();
        if (current.by === 'pointer') dragRef.current?.cancel();
        say(formatLabel(labels.sortableListRemoved, { label: current.label }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- it runs when the carried step leaves, once; `say` and the labels are read as they are then
    }, [gone]);

    function carryKeyDown(event: KeyboardEvent, el: HTMLElement): void {
        const current = carryRef.current!;
        if (current.by === 'pointer') {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        if (keyOf(el) !== current.key) return;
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
            if (!event.repeat) holdKeyContextmenu(el.ownerDocument);
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const all = carryRows.map((row) => row.key);
        const step = treeCarryKey(
            carryRows,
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
        setCarry({ ...current, place: step.place });
        refocusCarried(current.key);
        say(carryLine('Moved', current.key, current.label, step.place));
    }

    const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function onBlur(event: FocusEvent<HTMLDivElement>): void {
        const current = carryRef.current;
        const el = rowAt(event.target);
        if (current?.by !== 'key' || el === null || keyOf(el) !== current.key) return;
        clearTimeout(blurTimer.current);
        blurTimer.current = setTimeout(() => {
            if (
                carryRef.current === current &&
                document.activeElement !== rowEls.current.get(current.key)
            ) {
                cancel(false);
            }
        }, 0);
    }

    function onClickCapture(event: MouseEvent<HTMLDivElement>): void {
        const current = carryRef.current;
        if (current?.by !== 'key') return;
        const el = rowAt(event.target);
        if (el === null) return;
        event.preventDefault();
        event.stopPropagation();
        if (keyOf(el) === current.key) drop(true);
    }

    const onGuardEscape = useRef<(event: KeyboardEvent | globalThis.KeyboardEvent) => void>(
        () => {},
    );
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(event.target === rowEls.current.get(current.key));
        };
    });
    const guard = useRef<CarryEscapeGuard | null>(null);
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

    // ---- The menu ------------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string>();

    function requestAdd(
        parentKey: string | null,
        index: number,
        el: HTMLElement | undefined,
    ): void {
        onAdd({
            parentKey,
            index,
            at: el === undefined ? { x: 0, y: 0 } : startOf(el, 'bottom'),
            returnTo: () => (el !== undefined && el.isConnected ? el : null),
        });
    }

    /** Where a step sits: its list and its index there. */
    function placeOf(row: WorkflowRow): { parentKey: string | null; index: number } {
        const siblings = rows.filter(
            (other) => other.parentKey === row.parentKey && other.type === 'step',
        );
        return { parentKey: row.parentKey, index: siblings.findIndex((s) => s.key === row.key) };
    }

    function actionsOf(key: string | undefined): RowMenuAction[] {
        const row = key === undefined ? undefined : byKey.get(key);
        if (row === undefined || readonly) return [];
        // Read when a row is chosen, never while drawing.
        const near = (): HTMLElement | undefined => rowEls.current.get(row.key);
        if (row.type === 'trigger') {
            return [
                {
                    label: labels.workflowBuilderChooseTrigger,
                    testid: 'workflow-action-trigger',
                    handler: () => requestAdd('$trigger', 0, near()),
                },
            ];
        }
        if (row.type === 'branch') {
            const out: RowMenuAction[] = [
                {
                    label: labels.workflowBuilderAddStep,
                    testid: 'workflow-action-add',
                    handler: () => requestAdd(row.key, row.branch?.steps.length ?? 0, near()),
                },
            ];
            // A branch moves among its own slot's branches only (core's `moveBranch`).
            const found = workflowFind(doc, row.key);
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
                        onEdit({ kind: 'moveBranch', key: row.key, index: run[at - 1]! }),
                });
            }
            if (at >= 0 && at < run.length - 1) {
                out.push({
                    label: labels.workflowBuilderMoveDown,
                    testid: 'workflow-action-down',
                    handler: () =>
                        onEdit({ kind: 'moveBranch', key: row.key, index: run[at + 1]! }),
                });
            }
            // A branch its slot needs (an if, a loop's body, a parallel's second lane) is not offered.
            if (workflowCanRemoveBranch(doc, row.key, catalogue)) {
                out.push({
                    label: labels.workflowBuilderDelete,
                    danger: true,
                    testid: 'workflow-action-delete',
                    handler: () => onEdit({ kind: 'remove', key: row.key }),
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
                handler: () => requestAdd(at.parentKey, at.index, near()),
            },
            {
                label: labels.workflowBuilderAddAfter,
                testid: 'workflow-action-add-after',
                handler: () => requestAdd(at.parentKey, at.index + 1, near()),
            },
        ];
        for (const slot of workflowSlotsWithRoom(step, catalogue)) {
            if (workflowLayoutOf(step, catalogue) === 'body') continue;
            out.push({
                label: `${labels.workflowBuilderAddBranch}: ${workflowBranchBadge({ key: '', slot: slot.slot, steps: [] }, step, catalogue, labels)}`,
                testid: `workflow-action-branch-${slot.slot}`,
                handler: () => onEdit({ kind: 'addBranch', key: step.key, slot: slot.slot }),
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
                handler: () => onEdit({ kind: 'duplicate', key: step.key }),
            },
            {
                label: step.disabled ? labels.workflowBuilderTurnOn : labels.workflowBuilderTurnOff,
                testid: 'workflow-action-toggle',
                handler: () => onEdit({ kind: 'toggle', key: step.key }),
            },
            {
                label: labels.workflowBuilderDelete,
                icon: Trash2Icon,
                danger: true,
                testid: 'workflow-action-delete',
                handler: () => onEdit({ kind: 'remove', key: step.key }),
            },
        );
        return out;
    }
    function openMenu(key: string, at: RowMenuPoint): boolean {
        if (actionsOf(key).length === 0) return false;
        setMenuKey(key);
        setMenuPoint(at);
        setMenuOpen(true);
        return true;
    }
    const latestOpenMenu = useRef(openMenu);
    useLayoutEffect(() => {
        latestOpenMenu.current = openMenu;
    });
    const returnFocus = () => {
        const el = menuKey === undefined ? undefined : rowEls.current.get(menuKey);
        return el !== undefined && el.isConnected ? el : null;
    };

    // Each row is a target of core's registry, so a second right-click switches to it.
    const registered = useRef(new Map<HTMLElement, () => void>());
    useEffect(() => {
        const wanted = new Set<HTMLElement>();
        if (!readonly) {
            for (const el of rowEls.current.values()) {
                wanted.add(el);
                if (registered.current.has(el)) continue;
                registered.current.set(
                    el,
                    registerMenuTarget(el, (at) => {
                        const found = keyOf(el);
                        if (found === undefined || !latestOpenMenu.current(found, at)) return false;
                    }),
                );
            }
        }
        for (const [el, release] of registered.current) {
            if (wanted.has(el)) continue;
            release();
            registered.current.delete(el);
        }
    });
    useEffect(() => {
        const held = registered.current;
        return () => {
            for (const release of held.values()) release();
            held.clear();
        };
    }, []);

    // ---- The keyboard --------------------------------------------------------------------------

    const prefix = useRef('');
    const prefixTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function typeAhead(event: KeyboardEvent, at: string): void {
        event.preventDefault();
        prefix.current += event.key;
        clearTimeout(prefixTimer.current);
        prefixTimer.current = setTimeout(() => {
            prefix.current = '';
        }, TREE_NAV_TYPEAHEAD_MS);
        const found = treeNavTypeAhead(
            visible.map((row) => row.row.label),
            visible.findIndex((row) => row.row.key === at),
            prefix.current,
        );
        if (found >= 0) focusRow(visible[found]!.row.key);
    }

    /** Enter or a press on a row: an "Add a step" row asks for the menu, any other row is selected. */
    function activate(row: WorkflowRow): void {
        if (row.type === 'add') {
            if (readonly) return;
            const owner = row.list ?? null;
            const length =
                owner === null
                    ? doc.steps.length
                    : (rows.find((r) => r.key === owner)?.branch?.steps.length ?? 0);
            requestAdd(owner, length, rowEls.current.get(row.key));
            return;
        }
        if (row.duplicate) return;
        if (row.type === 'trigger' && !readonly && doc.trigger === null) {
            requestAdd('$trigger', 0, rowEls.current.get(row.key));
            return;
        }
        onSelect(row.key);
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const el = rowAt(event.target);
        if (el === null || el !== event.target) return;
        const key = keyOf(el)!;
        const row = byKey.get(key) ?? drawnRows.find((r) => r.key === key);
        if (row === undefined) return;
        if (carryRef.current !== null) {
            carryKeyDown(event, el);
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
        if (event.key === ' ' && prefix.current === '') {
            event.preventDefault();
            if (!event.repeat && lift(key, 'key')) refocusCarried(key);
            return;
        }
        const move = treeNavKey(event.key, visible, key, readingDir(el));
        if (move !== null) {
            event.preventDefault();
            if (move.kind === 'focus') focusRow(move.key);
            else if (event.repeat) return;
            else if (move.kind === 'open') setOpen(move.key, true);
            else if (move.kind === 'close') setOpen(move.key, false);
            else onCollapse(collapsed.filter((k) => !move.keys.includes(k)));
            return;
        }
        if (NAV_KEYS.has(event.key) || event.key === '*') {
            event.preventDefault();
            return;
        }
        if (event.key.length === 1) typeAhead(event, key);
    }

    function onFocus(event: FocusEvent<HTMLDivElement>): void {
        const el = rowAt(event.target);
        if (el !== null) setLastFocused(keyOf(el));
    }

    function onContextMenu(event: MouseEvent<HTMLDivElement>): void {
        const el = rowAt(event.target);
        if (el === null) return;
        if (carryRef.current !== null) {
            event.preventDefault();
            return;
        }
        const key = keyOf(el)!;
        if (actionsOf(key).length === 0 || keepsBrowserMenu(event.nativeEvent, el)) return;
        event.preventDefault();
        openMenu(key, rowMenuPoint(event.nativeEvent, el) ?? startOf(el));
    }

    // ---- The pointer, aimed -------------------------------------------------------------------

    function aim(): void {
        const current = carryRef.current;
        const box = rootEl.current;
        const point = lastPoint.current;
        if (current?.by !== 'pointer' || point === null || box === null) {
            setPointerTarget(null);
            return;
        }
        const outer = box.getBoundingClientRect();
        if (point.x < outer.left || point.x > outer.right) {
            setPointerTarget(null);
            pointerOver.current = null;
            return;
        }
        const carried = new Set(carryRows.map((row) => row.key));
        const drawn = visibleNow.current.filter((tree) => carried.has(tree.row.key));
        const rects = drawn.map((tree) => {
            const rect = rowEls.current.get(tree.row.key)?.getBoundingClientRect();
            return { top: rect?.top ?? 0, bottom: rect?.bottom ?? 0 };
        });
        const y = point.y;
        const over = drawn.find(
            (_tree, index) => y >= rects[index]!.top && y < rects[index]!.bottom,
        );
        pointerOver.current = over?.row.key ?? null;
        const next = treePointerPlace(
            carryRows,
            drawn,
            rects,
            y,
            current.key,
            acceptsFor(current.key),
        );
        setPointerTarget(next);
        if (next === null) return;
        const was = current.place;
        const now = next.place;
        if (
            now.parentKey !== was.parentKey ||
            now.after !== was.after ||
            now.before !== was.before ||
            now.slot !== was.slot
        ) {
            setCarry({ ...current, place: now });
        }
    }

    const drag = usePointerDrag(rootEl, {
        containers: () => {
            const element = rootEl.current;
            if (element === null) return [];
            const items = visibleNow.current.flatMap((tree) => {
                const row = rowEls.current.get(tree.row.key);
                return row === undefined ? [] : [{ id: tree.row.key, element: row }];
            });
            return [{ id: 'outline', element, items }];
        },
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging' && !lift(state.id, 'pointer')) {
                dragRef.current?.cancel();
                return;
            }
            if (state.point !== null) {
                lastPoint.current = state.point;
                aim();
            }
        },
        onDrop: ({ id }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            aim();
            if (pointerTargetRef.current !== null) {
                drop(false);
                return;
            }
            const over = pointerOver.current === null ? undefined : byKey.get(pointerOver.current);
            cancel(false);
            if (over?.type === 'step' && over.key !== current.key) {
                refuse(reasonAt(over, current.key));
            }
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

    const ghosts = new Set<string>();
    if (pointerDragging && carry !== null) {
        for (const tree of visible) {
            if (tree.row.key === carry.key) ghosts.add(carry.key);
            else if (tree.parent !== null && ghosts.has(String(tree.parent)))
                ghosts.add(tree.row.key);
        }
    }

    const pressHandle = (key: string) => (event: ReactPointerEvent<HTMLElement>) => {
        if (carryRef.current?.by === 'key') return;
        drag.press(event, key);
    };

    const copyHost = useRef<HTMLDivElement | null>(null);
    const dragState = drag.state;
    const showCopy = pointerDragging && dragState.origin !== null;
    useLayoutEffect(() => {
        const { origin, translate } = dragState;
        const element = copyHost.current;
        const anchor = rootEl.current;
        if (element === null || anchor === null || origin === null) return;
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left + translate.x}px`;
        element.style.top = `${origin.top - box.top + translate.y}px`;
        element.style.width = `${origin.width}px`;
        element.style.height = `${origin.height}px`;
    }, [dragState, showCopy]);
    const copiedKey = showCopy ? (carry?.key ?? null) : null;
    useLayoutEffect(() => {
        const host = copyHost.current;
        const source = copiedKey === null ? undefined : rowEls.current.get(copiedKey);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.remove(...WORKFLOW_GHOST.split(' '));
        copy.classList.add(...WORKFLOW_ROW_LIFTED.split(' '));
        host.replaceChildren(copy);
    }, [copiedKey]);

    useEffect(
        () => () => {
            clearTimeout(blurTimer.current);
            clearTimeout(prefixTimer.current);
            clearTimeout(refusalTimer.current);
        },
        [],
    );

    // ---- Drawing -------------------------------------------------------------------------------

    const problemsOf = (key: string) => problems.get(key) ?? [];

    function toggleOf(tree: TreeRow<WorkflowRow>): ReactNode {
        if (!tree.hasChildren) {
            return <span aria-hidden="true" className={WORKFLOW_TOGGLE_SPACER} />;
        }
        const key = tree.row.key;
        return (
            <span
                aria-hidden="true"
                data-slot="workflow-toggle"
                className={WORKFLOW_TOGGLE}
                onClick={(event) => {
                    event.stopPropagation();
                    setOpen(key, !openKeys.includes(key));
                }}
            >
                <span
                    className={cn(
                        WORKFLOW_TOGGLE_GLYPH,
                        tree.open ? WORKFLOW_TOGGLE_OPEN : WORKFLOW_TOGGLE_SHUT,
                    )}
                >
                    <CaretGlyph direction="right" strokeWidth={2} className="size-3.5" />
                </span>
            </span>
        );
    }

    function handleOf(row: WorkflowRow): ReactNode {
        if (!canMove(row)) return <span aria-hidden="true" className={WORKFLOW_HANDLE_SPACER} />;
        return (
            <span
                aria-hidden="true"
                data-slot="workflow-handle"
                className={WORKFLOW_HANDLE}
                onPointerDown={pressHandle(row.key)}
                onClick={(event) => event.stopPropagation()}
            >
                <GripVerticalIcon className={WORKFLOW_GLYPH} />
            </span>
        );
    }

    function badgesOf(row: WorkflowRow): ReactNode[] {
        const out: ReactNode[] = [];
        if (row.type === 'trigger') {
            out.push(
                <Badge key="trigger" tone="neutral">
                    {labels.workflowBuilderTrigger}
                </Badge>,
            );
            return out;
        }
        const step = row.step;
        const own = problemsOf(row.key);
        if (step?.disabled)
            out.push(
                <Badge key="off" tone="neutral">
                    {labels.workflowBuilderOff}
                </Badge>,
            );
        if (own.some((p) => p.code === 'unknown')) {
            out.push(
                <Badge key="unknown" tone="warning">
                    {labels.workflowBuilderUnknown}
                </Badge>,
            );
        }
        if (own.some((p) => p.code === 'neverRuns')) {
            out.push(
                <Badge key="never" tone="warning">
                    {labels.workflowBuilderNeverRuns}
                </Badge>,
            );
        }
        if (step?.retry !== undefined && step.retry.attempts > 0) {
            out.push(
                <Badge key="retries" tone="neutral">
                    {formatLabel(labels.workflowBuilderRetries, { count: step.retry.attempts })}
                </Badge>,
            );
        }
        if (own.length > 0) {
            out.push(
                <Badge key="problems" tone="danger">
                    {formatLabel(labels.workflowBuilderProblems, { count: own.length })}
                </Badge>,
            );
        }
        return out;
    }

    function runOf(row: WorkflowRow): ReactNode {
        const status = run?.steps[row.key];
        if (status === undefined) return null;
        return (
            <span data-slot="workflow-run" className={WORKFLOW_RUN}>
                <span
                    aria-hidden="true"
                    className={cn(WORKFLOW_RUN_DOT, WORKFLOW_RUN_TONE[status.status])}
                />
                {workflowRunWords(status, labels)}
            </span>
        );
    }

    function textOf(row: WorkflowRow): ReactNode {
        const at = carry?.by === 'key' ? drawnDoc : doc;
        if (row.type === 'branch' && row.branch !== undefined) {
            const badge = workflowBranchBadge(row.branch, row.owner, catalogue, labels);
            const text = workflowBranchText(at, row.branch, catalogue, labels);
            const own = problemsOf(row.key);
            const ownerKey = row.owner?.key;
            const notTaken =
                run !== undefined && ownerKey !== undefined && run.branches[ownerKey] !== undefined
                    ? run.branches[ownerKey] !== row.branch.key
                    : false;
            return (
                <span data-slot="workflow-row-text" className={WORKFLOW_TEXT}>
                    <span className={cn(WORKFLOW_LABEL, 'flex items-center gap-1.5')}>
                        <Badge tone="neutral">{badge}</Badge>
                        <span data-slot="workflow-branch-text" className="truncate">
                            {text}
                        </span>
                    </span>
                    {own.length > 0 ? (
                        <span className={cn(WORKFLOW_META, WORKFLOW_META_PROBLEM)}>
                            {workflowProblemWords(at, own[0]!, catalogue, labels)}
                        </span>
                    ) : notTaken ? (
                        <span className={WORKFLOW_META}>{labels.workflowBuilderNotTaken}</span>
                    ) : null}
                </span>
            );
        }
        const step = row.step ?? null;
        const title = workflowStepTitle(at, step, catalogue, labels);
        const summary = workflowStepSummary(at, step, catalogue, labels);
        const own = problemsOf(row.key);
        const mine = step !== null ? stepText?.({ step, title, summary }) : undefined;
        const second =
            own.length > 0 ? (
                <span
                    data-slot="workflow-problem"
                    className={cn(WORKFLOW_META, WORKFLOW_META_PROBLEM)}
                >
                    {workflowProblemWords(at, own[0]!, catalogue, labels)}
                </span>
            ) : summary !== '' ? (
                <span data-slot="workflow-summary" className={WORKFLOW_META}>
                    {summary}
                </span>
            ) : null;
        return (
            <span data-slot="workflow-row-text" className={WORKFLOW_TEXT}>
                {mine !== undefined && mine !== null ? (
                    <span className={WORKFLOW_LABEL}>{mine}</span>
                ) : (
                    <span data-slot="workflow-title" className={WORKFLOW_LABEL}>
                        {title}
                    </span>
                )}
                {second}
            </span>
        );
    }

    function tileOf(row: WorkflowRow): ReactNode {
        return (
            <span
                aria-hidden="true"
                data-slot="workflow-tile"
                className={cn(
                    WORKFLOW_TILE,
                    row.type === 'trigger' && WORKFLOW_TILE_TRIGGER,
                    problemsOf(row.key).length > 0 && WORKFLOW_TILE_PROBLEM,
                )}
            >
                {workflowIconOf(row.step ?? null, catalogue)}
            </span>
        );
    }

    function endOf(row: WorkflowRow): ReactNode {
        if (readonly || row.type !== 'step' || row.duplicate) return null;
        const step = row.step!;
        const press = (fn: () => void) => ({
            onPointerDown: (event: ReactPointerEvent) => event.preventDefault(),
            onClick: (event: MouseEvent) => {
                event.stopPropagation();
                focusRow(row.key);
                fn();
            },
        });
        return (
            <>
                <span
                    aria-hidden="true"
                    data-slot="workflow-actions"
                    className={cn(WORKFLOW_ACTIONS, WORKFLOW_ACTIONS_FOLD)}
                >
                    <button
                        type="button"
                        tabIndex={-1}
                        title={labels.workflowBuilderAddAfter}
                        data-action="add-after"
                        className={WORKFLOW_ACTION}
                        {...press(() => {
                            const at = placeOf(row);
                            requestAdd(at.parentKey, at.index + 1, rowEls.current.get(row.key));
                        })}
                    >
                        <PlusIcon />
                    </button>
                    <button
                        type="button"
                        tabIndex={-1}
                        title={labels.workflowBuilderDuplicate}
                        data-action="duplicate"
                        className={WORKFLOW_ACTION}
                        {...press(() => onEdit({ kind: 'duplicate', key: step.key }))}
                    >
                        <CopyIcon />
                    </button>
                </span>
                <span
                    aria-hidden="true"
                    data-slot="workflow-more"
                    className={WORKFLOW_MORE}
                    onClick={(event) => {
                        event.stopPropagation();
                        openMenu(row.key, startOf(event.currentTarget, 'bottom'));
                    }}
                >
                    <EllipsisIcon />
                </span>
            </>
        );
    }

    let lineRow: string | undefined;
    const line = pointerTarget?.line;
    if (line == null || line.edge === 'before') lineRow = line?.key;
    else {
        const at = visible.findIndex((tree) => tree.row.key === line.key);
        if (at < 0) lineRow = line.key;
        else {
            let last = at;
            while (last + 1 < visible.length && visible[last + 1]!.level > visible[at]!.level)
                last += 1;
            lineRow = visible[last]!.row.key;
        }
    }

    function lineOf(key: string): ReactNode {
        if (!pointerDragging || line == null || lineRow !== key) return null;
        const tree = visible.find((each) => each.row.key === line.key);
        return (
            <span
                aria-hidden="true"
                data-slot="workflow-drop"
                className={cn(WORKFLOW_DROP, WORKFLOW_DROP_EDGE[line.edge])}
                style={{ insetInlineStart: workflowLineStart((tree?.level ?? 1) - 1) }}
            />
        );
    }

    function rowOf(tree: TreeRow<WorkflowRow>): ReactNode {
        const row = tree.row;
        const key = row.key;
        const isSelected = selected === key;
        const marked = pointerDragging && pointerTarget?.into === key;
        const lifted = carry?.by === 'key' && carry.key === key;
        const depth = Math.min(tree.level - 1, 7);
        return (
            <div
                key={key}
                ref={(el) => {
                    if (el !== null) rowEls.current.set(key, el);
                    else rowEls.current.delete(key);
                }}
                role="treeitem"
                data-slot="workflow-row"
                data-type={row.type}
                data-key={key}
                aria-level={tree.level}
                aria-setsize={tree.setSize}
                aria-posinset={tree.position}
                aria-expanded={tree.hasChildren ? tree.open : undefined}
                aria-selected={row.type === 'add' ? undefined : isSelected}
                data-selected={isSelected ? '' : undefined}
                data-drop={marked ? '' : undefined}
                data-off={row.step?.disabled ? '' : undefined}
                tabIndex={entry === key ? 0 : -1}
                style={{ paddingInlineStart: workflowIndent(depth) }}
                className={cn(
                    WORKFLOW_ROW,
                    row.type === 'add' && 'min-h-8',
                    isSelected && WORKFLOW_ROW_SELECTED,
                    row.step?.disabled && WORKFLOW_ROW_OFF,
                    marked && WORKFLOW_ROW_DROP,
                    lifted && WORKFLOW_ROW_LIFTED,
                    ghosts.has(key) && WORKFLOW_GHOST,
                )}
                onClick={() => activate(row)}
            >
                {row.type === 'add' ? (
                    <>
                        <span aria-hidden="true" className={WORKFLOW_HANDLE_SPACER} />
                        <span aria-hidden="true" className={WORKFLOW_TOGGLE_SPACER} />
                        <span className={WORKFLOW_ADD}>
                            <PlusIcon className="size-3.5" />
                            {labels.workflowBuilderAddStep}
                        </span>
                    </>
                ) : (
                    <>
                        {handleOf(row)}
                        {toggleOf(tree)}
                        {row.type === 'branch' ? null : tileOf(row)}
                        {textOf(row)}
                        {runOf(row)}
                        <span className={WORKFLOW_BADGES}>{badgesOf(row)}</span>
                        {endOf(row)}
                    </>
                )}
                {lineOf(key)}
            </div>
        );
    }

    return (
        <>
            <div
                ref={rootEl}
                role="tree"
                data-slot="workflow-outline"
                aria-label={label}
                className={WORKFLOW_OUTLINE}
                onKeyDown={onKeyDown}
                onFocus={onFocus}
                onBlur={onBlur}
                onContextMenu={onContextMenu}
                onClickCapture={onClickCapture}
            >
                {/* eslint-disable-next-line react-hooks/refs -- the rows' handlers read the latest state when a person acts, in an event; nothing reads it in render */}
                {visible.map(rowOf)}
                {showCopy ? (
                    <div
                        ref={copyHost}
                        aria-hidden="true"
                        data-slot="workflow-copy"
                        className={cn(WORKFLOW_COPY, WORKFLOW_COPY_SURFACE[surface])}
                    />
                ) : null}
            </div>
            {carry?.by === 'key' ? (
                <div data-slot="workflow-hint" className={WORKFLOW_HINT}>
                    <span className={WORKFLOW_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.treeNavHintPlace}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={WORKFLOW_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '←' : '→']} />
                        {labels.sortableTreeHintInto}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={WORKFLOW_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '→' : '←']} />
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
                    // eslint-disable-next-line react-hooks/refs -- the rows' handlers read the latest state when a person chooses one, in an event; nothing reads it in render
                    actions={actionsOf(menuKey)}
                    menuLabel={formatLabel(labels.workflowBuilderMenu, {
                        label: menuKey === undefined ? '' : (byKey.get(menuKey)?.label ?? ''),
                    })}
                    returnFocus={returnFocus}
                />
            ) : null}
        </>
    );
}
